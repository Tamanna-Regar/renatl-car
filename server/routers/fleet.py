import asyncio
from datetime import datetime
import hmac
import json
from math import asin, cos, radians, sin, sqrt
import urllib.error
import urllib.parse
import urllib.request
from uuid import uuid4

from fastapi import APIRouter, Body, Depends, Header, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from bson import ObjectId

from auth_utils import require_admin
from config import DEVICE_API_KEY, MAPBOX_ACCESS_TOKEN
from database import (
    vehicles_collection,
    telemetry_collection,
    telemetry_history_collection,
    incidents_collection,
    bookings_collection,
    trip_events_collection,
    marketplace_collection,
    reviews_collection,
)
from pricing_utils import parse_booking_date, get_vehicle_booking_conflicts
from wallet_utils import credit_wallet_points

router = APIRouter(tags=["fleet"])


# ── WEBSOCKET CONNECTION MANAGER ─────────────────────────────────

class LiveFleetConnections:
    def __init__(self):
        self.connections = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.connections:
            self.connections.remove(websocket)

    async def broadcast(self, payload: dict):
        disconnected = []
        for connection in self.connections:
            try:
                await connection.send_json(payload)
            except Exception:
                disconnected.append(connection)
        for connection in disconnected:
            self.disconnect(connection)

live_fleet_connections = LiveFleetConnections()


# ── UTILITIES ────────────────────────────────────────────────────

def haversine_distance(latitude_one: float, longitude_one: float, latitude_two: float, longitude_two: float) -> float:
    earth_radius_km = 6371.0
    delta_latitude = radians(latitude_two - latitude_one)
    delta_longitude = radians(longitude_two - longitude_one)
    haversine = (
        sin(delta_latitude / 2) ** 2
        + cos(radians(latitude_one))
        * cos(radians(latitude_two))
        * sin(delta_longitude / 2) ** 2
    )
    return earth_radius_km * 2 * asin(sqrt(haversine))

def distance_in_km(latitude_one: float, longitude_one: float, latitude_two: float, longitude_two: float):
    return haversine_distance(latitude_one, longitude_one, latitude_two, longitude_two)

async def fetch_mapbox_route(
    latitude: float,
    longitude: float,
    destination_latitude: float,
    destination_longitude: float,
):
    if not MAPBOX_ACCESS_TOKEN:
        return None
    coordinates = f"{longitude},{latitude};{destination_longitude},{destination_latitude}"
    query = urllib.parse.urlencode({
        "access_token": MAPBOX_ACCESS_TOKEN,
        "overview": "false",
        "annotations": "duration",
    })
    url = f"https://api.mapbox.com/directions/v5/mapbox/driving-traffic/{coordinates}?{query}"

    def request_route():
        request = urllib.request.Request(url, headers={"Accept": "application/json"})
        with urllib.request.urlopen(request, timeout=5) as response:
            return json.loads(response.read().decode())

    try:
        data = await asyncio.to_thread(request_route)
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        return None
    routes = data.get("routes") or []
    if not routes:
        return None
    route = routes[0]
    return {
        "distance_km": round(float(route.get("distance", 0)) / 1000, 1),
        "duration_minutes": round(float(route.get("duration", 0)) / 60),
        "traffic_label": "Live traffic",
        "traffic_source": "Mapbox driving-traffic",
    }

def get_vehicle_health(vehicle: dict):
    odometer = float(vehicle.get("odometer") or vehicle.get("mileage") or 0)
    last_service_km = float(vehicle.get("lastServiceKm") or max(0, odometer - 2000))
    service_interval_km = float(vehicle.get("serviceIntervalKm") or vehicle.get("service_interval_km") or 5000)
    next_service_date = str(vehicle.get("nextServiceDate") or "").strip()

    usage_ratio = 0.0
    if service_interval_km > 0:
        usage_ratio = max(0.0, min(1.2, (odometer - last_service_km) / service_interval_km))

    days_remaining = 999
    if next_service_date:
        try:
            target_date = datetime.strptime(next_service_date, "%Y-%m-%d").date()
            today = datetime.utcnow().date()
            days_remaining = (target_date - today).days
        except ValueError:
            days_remaining = 999

    status = "healthy"
    risk_label = "Good"
    if str(vehicle.get("status") or "").lower() == "maintenance" or usage_ratio >= 0.85 or days_remaining <= 7:
        status = "critical"
        risk_label = "Service due"
    elif usage_ratio >= 0.6 or days_remaining <= 20:
        status = "warning"
        risk_label = "Monitor"

    health_score = 100
    issues = []
    if usage_ratio >= 0.85:
        health_score -= 35
        issues.append("Service interval nearly reached")
    elif usage_ratio >= 0.6:
        health_score -= 18
        issues.append("Service interval needs monitoring")
    if days_remaining <= 7:
        health_score -= 35
        issues.append("Service date is due soon")
    elif days_remaining <= 20:
        health_score -= 18
        issues.append("Upcoming service date")
    if str(vehicle.get("status") or "").lower() == "maintenance":
        health_score -= 25
        issues.append("Vehicle currently in maintenance")

    return {
        "name": vehicle.get("name", "Vehicle"),
        "type": vehicle.get("type") or "car",
        "odometer": round(odometer, 2),
        "lastServiceKm": round(last_service_km, 2),
        "serviceIntervalKm": round(service_interval_km, 2),
        "nextServiceDate": next_service_date,
        "daysRemaining": days_remaining,
        "usageRatio": round(usage_ratio, 3),
        "status": status,
        "risk_label": risk_label,
        "health_score": max(0, min(100, health_score)),
        "issues": issues or ["No immediate maintenance risks detected"],
        "recommended_action": "Remove from rental inventory until serviced" if status == "critical" else "Schedule preventive maintenance" if status == "warning" else "Keep in active rental rotation",
    }


# ── MODELS ───────────────────────────────────────────────────────

class LiveTelemetryModel(BaseModel):
    vehicle_id: str
    powertrain: str = "petrol"
    latitude: float | None = None
    longitude: float | None = None
    destination_latitude: float | None = None
    destination_longitude: float | None = None
    speed_kmh: float = 0
    fuel_level: float | None = None
    battery_level: float | None = None
    ignition: bool = False
    geofence_status: str = "unknown"
    recorded_at: str | None = None
    traffic_factor: float = 1.0

class MarketplaceListingRequest(BaseModel):
    owner_name: str
    owner_email: str
    vehicle_name: str
    vehicle_type: str = "car"
    city: str
    price_per_day: float
    seats: int = 4
    image: str | None = None
    features: list[str] = []

class RecommendationRequest(BaseModel):
    trip_type: str = "family"
    passengers: int = 4
    duration_days: int = 3
    city: str = "Delhi"
    budget_per_day: float | None = None

class FraudRiskRequest(BaseModel):
    email: str
    phone: str | None = None
    city: str | None = None
    vehicle_id: str | None = None
    booking_amount: float | None = None
    booking_days: int | None = None
    duplicate_attempts: int = 0
    verification_status: str = "pending"

class GeofenceCheckRequest(BaseModel):
    city: str
    state: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    vehicle_id: str | None = None

class SOSRequest(BaseModel):
    user_email: str = ""
    message: str = "Customer requested emergency assistance."
    latitude: float | None = None
    longitude: float | None = None
    emergency_type: str = "general"

class ReviewModel(BaseModel):
    vehicle_name: str
    user_name: str
    user_email: str | None = None
    rating: int
    comment: str

SERVICE_CITIES = {
    "delhi", "mumbai", "bangalore", "hyderabad", "pune",
    "chennai", "jaipur", "goa", "kolkata", "ahmedabad"
}

RESTRICTED_ZONES = [
    {"name": "Airport restricted operations zone", "latitude": 28.5562, "longitude": 77.1000, "radius_km": 1.5},
    {"name": "Port and cargo restricted zone", "latitude": 19.0760, "longitude": 72.8777, "radius_km": 1.0},
]


# ── VEHICLE AVAILABILITY ─────────────────────────────────────────

@router.get("/api/vehicles/booked-status")
async def get_vehicles_booked_status(vehicle_type: str | None = None):
    """Return active non-PII booking date windows per vehicle for catalog availability badges."""
    today_iso = datetime.utcnow().date().isoformat()
    query: dict = {
        "status": {"$nin": ["cancelled", "Cancelled", "rejected", "Rejected", "completed", "Completed"]},
    }
    if vehicle_type:
        clean_type = vehicle_type.strip().lower()
        query["$or"] = [
            {"vehicle_type": {"$regex": f"^{clean_type}$", "$options": "i"}},
            {"vehicleType": {"$regex": f"^{clean_type}$", "$options": "i"}},
        ]

    active_docs = await bookings_collection.find(query).to_list(length=300)
    booked_windows = []
    for doc in active_docs:
        start_d = str(doc.get("start_date") or doc.get("startDate") or "")
        end_d = str(doc.get("end_date") or doc.get("endDate") or "")
        if not start_d or not end_d or end_d < today_iso:
            continue
        booked_windows.append({
            "vehicle_id": str(doc.get("vehicle_id") or doc.get("vehicleId") or ""),
            "vehicle_name": str(doc.get("vehicle_name") or doc.get("vehicleName") or ""),
            "vehicle_type": str(doc.get("vehicle_type") or doc.get("vehicleType") or "car").lower(),
            "start_date": start_d,
            "end_date": end_d,
            "status": str(doc.get("status") or doc.get("bookingStatus") or "Booked"),
            "is_booked_today": start_d <= today_iso <= end_d,
        })

    return {"success": True, "booked": booked_windows}


@router.get("/api/vehicles/{vehicle_id}/availability")
async def check_vehicle_availability(
    vehicle_id: str,
    start_date: str,
    end_date: str,
    vehicle_type: str | None = None,
):
    if not start_date or not end_date:
        raise HTTPException(status_code=400, detail="Both start_date and end_date are required.")

    if parse_booking_date(start_date) > parse_booking_date(end_date):
        raise HTTPException(status_code=400, detail="End date cannot be earlier than start date.")

    conflicts = await get_vehicle_booking_conflicts(
        vehicle_id,
        start_date,
        end_date,
        vehicle_type=vehicle_type,
    )
    safe_conflicts = [
        {
            "booking_id": str(item.get("_id", "")),
            "start_date": item.get("start_date") or item.get("startDate"),
            "end_date": item.get("end_date") or item.get("endDate"),
            "status": item.get("status") or item.get("bookingStatus"),
        }
        for item in conflicts
    ]
    return {
        "success": True,
        "available": len(safe_conflicts) == 0,
        "conflicts": safe_conflicts,
    }


# ── FLEET HEALTH & TELEMETRY ─────────────────────────────────────

@router.get("/api/fleet-health")
async def get_fleet_health():
    vehicles = await vehicles_collection.find({}, {"_id": 0}).to_list(length=200)
    fleet_data = [get_vehicle_health(vehicle) for vehicle in vehicles]
    if not fleet_data:
        return {
            "success": True,
            "summary": {"healthy": 0, "warning": 0, "critical": 0, "total": 0},
            "vehicles": []
        }

    summary = {
        "healthy": sum(1 for v in fleet_data if v["status"] == "healthy"),
        "warning": sum(1 for v in fleet_data if v["status"] == "warning"),
        "critical": sum(1 for v in fleet_data if v["status"] == "critical"),
        "total": len(fleet_data),
    }

    return {
        "success": True,
        "summary": summary,
        "vehicles": fleet_data,
    }


@router.get("/api/fleet-health/alerts")
async def get_fleet_health_alerts():
    vehicles = await vehicles_collection.find({}, {"_id": 0}).to_list(length=200)
    alerts = []
    for vehicle in vehicles:
        health = get_vehicle_health(vehicle)
        if health["status"] == "healthy":
            continue
        alerts.append({
            "vehicle": health["name"],
            "severity": health["status"],
            "health_score": health["health_score"],
            "issues": health["issues"],
            "recommended_action": health["recommended_action"],
            "next_service_date": health["nextServiceDate"],
            "days_remaining": health["daysRemaining"],
        })

    alerts.sort(key=lambda alert: (0 if alert["severity"] == "critical" else 1, alert["health_score"]))
    return {"success": True, "total": len(alerts), "alerts": alerts}


@router.post("/api/fleet-live/telemetry")
async def receive_live_telemetry(
    telemetry: LiveTelemetryModel,
    x_device_key: str | None = Header(default=None),
):
    if DEVICE_API_KEY and not hmac.compare_digest(x_device_key or "", DEVICE_API_KEY):
        raise HTTPException(status_code=401, detail="Invalid device API key")

    recorded_at = telemetry.recorded_at or datetime.utcnow().isoformat()
    payload = telemetry.model_dump()
    payload["recorded_at"] = recorded_at
    payload["updated_at"] = datetime.utcnow().isoformat()

    safety_events = []
    if telemetry.speed_kmh > 100:
        safety_events.append({"type": "overspeed", "severity": "critical", "message": "Speed exceeded 100 km/h"})
    if telemetry.fuel_level is not None and telemetry.fuel_level <= 15:
        safety_events.append({"type": "low_fuel", "severity": "warning", "message": "Fuel level is 15% or below"})
    if telemetry.battery_level is not None and telemetry.battery_level <= 15:
        safety_events.append({"type": "low_battery", "severity": "warning", "message": "Battery level is 15% or below"})
    if telemetry.geofence_status == "outside":
        safety_events.append({"type": "geofence_breach", "severity": "critical", "message": "Vehicle left the approved geofence"})

    eco_score = 100
    if telemetry.speed_kmh > 80:
        eco_score -= min(35, int((telemetry.speed_kmh - 80) * 0.7))
    if telemetry.speed_kmh > 100:
        eco_score -= 15
    if telemetry.geofence_status == "outside":
        eco_score -= 10
    payload["eco_score"] = max(0, min(100, eco_score))
    payload["eco_label"] = "Excellent" if eco_score >= 85 else "Efficient" if eco_score >= 65 else "Needs improvement"

    base_carbon_intensity = {
        "electric": 0,
        "hybrid": 90,
        "diesel": 170,
        "petrol": 192,
    }.get(telemetry.powertrain.lower(), 192)
    speed_penalty = max(0, telemetry.speed_kmh - 70) * 0.35
    payload["carbon_intensity_g_per_km"] = round(base_carbon_intensity + speed_penalty, 1)
    payload["carbon_label"] = (
        "Zero tailpipe" if telemetry.powertrain.lower() == "electric"
        else "Low carbon" if base_carbon_intensity <= 100
        else "Standard"
    )

    powertrain = telemetry.powertrain.lower()
    if powertrain == "electric":
        estimated_range_km = (telemetry.battery_level or 0) * 3.5
    elif powertrain == "hybrid":
        estimated_range_km = (telemetry.fuel_level or 0) * 5.5 + (telemetry.battery_level or 0) * 1.5
    else:
        estimated_range_km = (telemetry.fuel_level or 0) * 6
    payload["estimated_range_km"] = round(max(0, estimated_range_km), 1)
    payload["energy_status"] = (
        "Critical" if estimated_range_km < 30
        else "Refuel/charge soon" if estimated_range_km < 100
        else "Ready for trip"
    )

    if (
        telemetry.latitude is not None
        and telemetry.longitude is not None
        and telemetry.destination_latitude is not None
        and telemetry.destination_longitude is not None
    ):
        remaining_distance = haversine_distance(
            telemetry.latitude,
            telemetry.longitude,
            telemetry.destination_latitude,
            telemetry.destination_longitude,
        )
        payload["remaining_distance_km"] = round(remaining_distance, 1)
        traffic_factor = max(0.5, min(3.0, telemetry.traffic_factor))
        payload["traffic_factor"] = traffic_factor
        payload["traffic_label"] = (
            "Heavy traffic" if traffic_factor >= 1.5
            else "Moderate traffic" if traffic_factor >= 1.15
            else "Clear traffic"
        )
        payload["eta_minutes"] = round((remaining_distance / max(telemetry.speed_kmh, 25)) * 60 * traffic_factor)
        payload["trip_status"] = "Arriving soon" if remaining_distance <= 3 else "En route"
    else:
        payload["remaining_distance_km"] = None
        payload["eta_minutes"] = None
        payload["traffic_factor"] = None
        payload["traffic_label"] = "Traffic unavailable"

    if (
        MAPBOX_ACCESS_TOKEN
        and telemetry.latitude is not None
        and telemetry.longitude is not None
        and telemetry.destination_latitude is not None
        and telemetry.destination_longitude is not None
    ):
        live_route = await fetch_mapbox_route(
            telemetry.latitude,
            telemetry.longitude,
            telemetry.destination_latitude,
            telemetry.destination_longitude,
        )
        if live_route:
            payload["remaining_distance_km"] = live_route["distance_km"]
            payload["eta_minutes"] = live_route["duration_minutes"]
            payload["traffic_label"] = live_route["traffic_label"]
            payload["traffic_source"] = live_route["traffic_source"]

    payload["safety_events"] = safety_events
    await telemetry_history_collection.insert_one({**payload})
    await telemetry_collection.update_one(
        {"vehicle_id": telemetry.vehicle_id},
        {"$set": payload},
        upsert=True,
    )

    for event in safety_events:
        if event["severity"] != "critical":
            continue
        existing = await incidents_collection.find_one({
            "vehicle_id": telemetry.vehicle_id,
            "type": event["type"],
            "status": {"$in": ["open", "acknowledged"]},
        })
        if existing:
            continue
        incident = {
            "incident_id": str(uuid4()),
            "vehicle_id": telemetry.vehicle_id,
            "type": event["type"],
            "severity": event["severity"],
            "message": event["message"],
            "status": "open",
            "created_at": recorded_at,
            "updated_at": recorded_at,
        }
        await incidents_collection.insert_one(incident)
        await live_fleet_connections.broadcast({"type": "incident_created", "data": incident})

    await live_fleet_connections.broadcast({"type": "telemetry", "data": payload})
    for event in safety_events:
        await live_fleet_connections.broadcast({
            "type": "safety_event",
            "data": {"vehicle_id": telemetry.vehicle_id, **event, "recorded_at": recorded_at},
        })

    return {"success": True, "telemetry": payload}


@router.get("/api/fleet-live/route")
async def get_live_route(
    latitude: float,
    longitude: float,
    destination_latitude: float,
    destination_longitude: float,
):
    route = await fetch_mapbox_route(
        latitude,
        longitude,
        destination_latitude,
        destination_longitude,
    )
    if route:
        return {"success": True, **route}
    return {
        "success": False,
        "traffic_source": "unavailable",
        "message": "Configure MAPBOX_ACCESS_TOKEN for live traffic routing.",
    }


@router.get("/api/fleet-live/history")
async def get_live_fleet_history(vehicle_id: str | None = None, limit: int = 30):
    safe_limit = max(1, min(limit, 200))
    query = {"vehicle_id": vehicle_id} if vehicle_id else {}
    history = await telemetry_history_collection.find(
        query,
        {"_id": 0},
    ).sort("recorded_at", -1).to_list(length=safe_limit)
    return {"success": True, "history": history}


@router.get("/api/fleet-live/incidents")
async def get_live_incidents():
    incidents = await incidents_collection.find(
        {"status": {"$in": ["open", "acknowledged"]}},
        {"_id": 0},
    ).sort("created_at", -1).to_list(length=100)
    return {"success": True, "incidents": incidents}


class IncidentStatusUpdate(BaseModel):
    status: str


@router.patch("/api/fleet-live/incidents/{incident_id}", dependencies=[Depends(require_admin)])
@router.patch("/api/fleet-live/incidents/{incident_id}/status", dependencies=[Depends(require_admin)])
async def update_live_incident(
    incident_id: str,
    status: str | None = None,
    payload_body: IncidentStatusUpdate | None = Body(default=None),
):
    resolved_status = (status or (payload_body.status if payload_body else "")).strip().lower()
    if resolved_status not in {"acknowledged", "resolved"}:
        raise HTTPException(status_code=400, detail="Invalid incident status")
    result = await incidents_collection.update_one(
        {"incident_id": incident_id},
        {"$set": {"status": resolved_status, "updated_at": datetime.utcnow().isoformat()}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Incident not found")
    payload = {"incident_id": incident_id, "status": resolved_status}
    await live_fleet_connections.broadcast({"type": "incident_updated", "data": payload})
    return {"success": True, **payload}


@router.get("/api/fleet-live/snapshot")
async def get_live_fleet_snapshot():
    telemetry = await telemetry_collection.find({}, {"_id": 0}).to_list(length=500)
    return {"success": True, "vehicles": telemetry}


@router.get("/api/bookings/{booking_id}/live-trip")
async def get_booking_live_trip(booking_id: str):
    try:
        booking = await bookings_collection.find_one({"_id": ObjectId(booking_id)}, {"_id": 0})
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid booking ID") from exc
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    vehicle_id = str(booking.get("vehicle_id") or booking.get("vehicleId") or "")
    vehicle_name = str(booking.get("vehicle_name") or booking.get("vehicleName") or "")
    query = {"vehicle_id": vehicle_id} if vehicle_id else {"vehicle_id": {"$exists": True}}
    if not vehicle_id and vehicle_name:
        query = {"$or": [{"vehicle_id": vehicle_name}, {"vehicle_name": vehicle_name}]}
    telemetry = await telemetry_collection.find_one(query, {"_id": 0})
    sos_events = await trip_events_collection.find(
        {"booking_id": booking_id, "event_type": "sos"},
        {"_id": 0},
    ).sort("created_at", -1).to_list(length=10)

    return {
        "success": True,
        "tracking_available": bool(telemetry),
        "booking_id": booking_id,
        "telemetry": telemetry,
        "sos_events": sos_events,
    }


@router.post("/api/bookings/{booking_id}/sos")
async def create_booking_sos(booking_id: str, request: SOSRequest):
    try:
        booking = await bookings_collection.find_one({"_id": ObjectId(booking_id)}, {"_id": 0})
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid booking ID") from exc
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    event = {
        "event_id": str(uuid4()),
        "event_type": "sos",
        "booking_id": booking_id,
        "vehicle_name": booking.get("vehicle_name") or booking.get("vehicleName", ""),
        "user_email": request.user_email.strip().lower(),
        "message": request.message.strip() or "Customer requested emergency assistance.",
        "emergency_type": request.emergency_type.strip().lower() or "general",
        "latitude": request.latitude,
        "longitude": request.longitude,
        "status": "open",
        "created_at": datetime.utcnow().isoformat(),
    }
    await trip_events_collection.insert_one(event)
    await live_fleet_connections.broadcast({"type": "sos_alert", "data": event})
    return {"success": True, "event": event}


@router.get("/api/fleet-live/sos", dependencies=[Depends(require_admin)])
async def get_live_sos_alerts(status: str | None = "open"):
    query: dict = {"event_type": "sos"}
    if status:
        query["status"] = status.strip().lower()
    events = await trip_events_collection.find(query, {"_id": 0}).sort("created_at", -1).to_list(length=50)
    return {"success": True, "alerts": events}


@router.patch("/api/fleet-live/sos/{event_id}", dependencies=[Depends(require_admin)])
async def resolve_sos_alert(event_id: str, status: str = "resolved"):
    clean_status = status.strip().lower()
    if clean_status not in {"acknowledged", "resolved"}:
        raise HTTPException(status_code=400, detail="Invalid SOS alert status.")
    result = await trip_events_collection.update_one(
        {"event_id": event_id, "event_type": "sos"},
        {"$set": {"status": clean_status, "updated_at": datetime.utcnow().isoformat()}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="SOS alert not found.")
    payload = {"event_id": event_id, "status": clean_status}
    await live_fleet_connections.broadcast({"type": "sos_updated", "data": payload})
    return {"success": True, **payload}


@router.websocket("/ws/fleet-live")
async def fleet_live_socket(websocket: WebSocket):
    await live_fleet_connections.connect(websocket)
    try:
        snapshot = await telemetry_collection.find({}, {"_id": 0}).to_list(length=500)
        await websocket.send_json({"type": "snapshot", "data": snapshot})
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, RuntimeError, OSError):
        live_fleet_connections.disconnect(websocket)


# ── MARKETPLACE PUBLIC LISTINGS ──────────────────────────────────

@router.get("/api/marketplace/listings")
async def get_marketplace_listings(city: str | None = None, vehicle_type: str | None = None):
    query = {"status": "approved"}
    if city and city.strip():
        query["city"] = {"$regex": f"^{city.strip()}$", "$options": "i"}
    if vehicle_type and vehicle_type.strip():
        query["vehicle_type"] = vehicle_type.strip().lower()

    listings = await marketplace_collection.find(query, {"_id": 0}).sort("created_at", -1).to_list(length=50)
    return {"success": True, "listings": listings}


@router.post("/api/marketplace/listings")
async def create_marketplace_listing(payload: MarketplaceListingRequest):
    owner_name = payload.owner_name.strip()
    owner_email = payload.owner_email.strip().lower()
    vehicle_name = payload.vehicle_name.strip()
    city = payload.city.strip()

    if not owner_name or not owner_email or not vehicle_name or not city:
        raise HTTPException(status_code=400, detail="Owner, vehicle, and city details are required.")
    if payload.price_per_day <= 0:
        raise HTTPException(status_code=400, detail="Daily price must be greater than zero.")
    if payload.seats < 1 or payload.seats > 50:
        raise HTTPException(status_code=400, detail="Seats must be between 1 and 50.")

    listing = {
        "owner_name": owner_name,
        "owner_email": owner_email,
        "vehicle_name": vehicle_name,
        "vehicle_type": payload.vehicle_type.strip().lower(),
        "city": city,
        "price_per_day": round(payload.price_per_day, 2),
        "seats": payload.seats,
        "image": payload.image,
        "features": [feature.strip() for feature in payload.features if feature.strip()][:8],
        "status": "pending_review",
        "created_at": datetime.utcnow().isoformat(),
    }
    result = await marketplace_collection.insert_one(listing)
    return {
        "success": True,
        "message": "Listing submitted for admin approval.",
        "listing_id": str(result.inserted_id),
        "status": listing["status"],
    }


# ── RECOMMENDATIONS, FRAUD, GEOFENCE, REVIEWS ────────────────────

@router.post("/api/recommendations")
async def get_vehicle_recommendations(request: RecommendationRequest):
    trip_type = (request.trip_type or "family").strip().lower()
    passengers = max(1, int(request.passengers or 1))
    duration_days = max(1, int(request.duration_days or 1))
    city = (request.city or "Delhi").strip() or "Delhi"
    budget_per_day = request.budget_per_day or 3000

    fallback_vehicles = [
        {"id": 1, "name": "Maruti Swift", "type": "car", "price_per_day": 2500, "seats": 5, "fuel_type": "Petrol", "transmission": "Manual", "features": ["Fuel efficient", "City friendly"]},
        {"id": 2, "name": "Hyundai Creta", "type": "car", "price_per_day": 3800, "seats": 5, "fuel_type": "Petrol", "transmission": "Automatic", "features": ["Comfort ride", "Spacious cabin"]},
        {"id": 3, "name": "Toyota Innova Crysta", "type": "car", "price_per_day": 4800, "seats": 7, "fuel_type": "Diesel", "transmission": "Manual", "features": ["Family trip ready", "Large luggage space"]},
        {"id": 4, "name": "Mahindra Thar", "type": "car", "price_per_day": 4500, "seats": 4, "fuel_type": "Diesel", "transmission": "Manual", "features": ["Off-road capable", "Adventure style"]},
        {"id": 5, "name": "Honda City", "type": "car", "price_per_day": 3000, "seats": 5, "fuel_type": "Petrol", "transmission": "Manual", "features": ["Executive comfort", "Smooth highway drive"]},
        {"id": 6, "name": "Kia Seltos", "type": "car", "price_per_day": 3700, "seats": 5, "fuel_type": "Petrol", "transmission": "Automatic", "features": ["Premium feel", "High safety score"]},
        {"id": 7, "name": "Royal Enfield Classic", "type": "bike", "price_per_day": 1800, "seats": 1, "fuel_type": "Petrol", "transmission": "Manual", "features": ["Easy city riding", "Retro cruiser"]},
        {"id": 8, "name": "TVS Apache RTR 160", "type": "bike", "price_per_day": 2200, "seats": 1, "fuel_type": "Petrol", "transmission": "Manual", "features": ["Sporty comfort", "Great mileage"]},
    ]

    db_vehicles = await vehicles_collection.find({}, {"_id": 0}).to_list(length=50)
    candidates = db_vehicles if db_vehicles else fallback_vehicles

    scored = []
    for vehicle in candidates:
        name = str(vehicle.get("name", "Unknown vehicle"))
        vehicle_type = str(vehicle.get("type") or vehicle.get("vehicle_type") or "car").lower()
        seats = int(vehicle.get("seats") or vehicle.get("capacity") or 4)
        price = float(vehicle.get("price_per_day") or vehicle.get("price") or 0)
        features = vehicle.get("features") or []

        base_score = 50

        if trip_type in {"business", "executive"}:
            if vehicle_type == "car":
                base_score += 15
            if seats >= 4:
                base_score += 10
            if price <= budget_per_day * 1.2:
                base_score += 10
            if "Automatic" in str(vehicle.get("transmission", "")):
                base_score += 8
        elif trip_type in {"family", "vacation"}:
            if seats >= 5:
                base_score += 20
            if vehicle_type == "car":
                base_score += 12
            if price <= budget_per_day * 1.4:
                base_score += 8
        elif trip_type in {"weekend", "city"}:
            if price <= budget_per_day:
                base_score += 18
            if vehicle_type == "car":
                base_score += 10
            if vehicle.get("fuel_type") == "Petrol":
                base_score += 4
        elif trip_type in {"adventure", "offroad"}:
            if "SUV" in name or "Thar" in name or "Fortuner" in name or "XUV" in name:
                base_score += 24
            if seats >= 4:
                base_score += 8
        elif trip_type in {"longtrip", "roadtrip"}:
            if seats >= 5:
                base_score += 15
            if price <= budget_per_day * 1.3:
                base_score += 10
            if len(features) > 0:
                base_score += 5

        if passengers > seats:
            base_score -= 12
        if price > budget_per_day * 1.8:
            base_score -= 15
        if duration_days >= 7 and price <= budget_per_day * 1.1:
            base_score += 10

        if city.lower() in {"delhi", "mumbai", "bangalore", "hyderabad", "pune"} and vehicle_type == "car":
            base_score += 6

        reason = "Balanced for your trip"
        if trip_type == "family":
            reason = "Comfortable option for family travel" if seats >= 5 else "Compact and easy to drive"
        elif trip_type == "business":
            reason = "Premium and efficient for work travel"
        elif trip_type == "adventure":
            reason = "Strong for road trip and rugged routes"
        elif trip_type == "city":
            reason = "Easy parking and lower running cost"
        elif trip_type == "weekend":
            reason = "Great mix of comfort and value"

        score = max(1, min(99, round(base_score)))
        scored.append({
            "id": vehicle.get("id") or name,
            "name": name,
            "type": vehicle_type,
            "price_per_day": price,
            "seats": seats,
            "transmission": vehicle.get("transmission") or "Manual",
            "fuel_type": vehicle.get("fuel_type") or "Petrol",
            "features": features[:3] or [reason],
            "score": score,
            "reason": reason,
        })

    top_recommendations = sorted(scored, key=lambda item: item["score"], reverse=True)[:3]

    return {
        "success": True,
        "trip_type": trip_type,
        "city": city,
        "recommendations": top_recommendations,
    }


@router.post("/api/fraud/risk")
async def assess_fraud_risk(payload: FraudRiskRequest):
    email = (payload.email or "").strip().lower()
    phone = (payload.phone or "").strip()
    city = (payload.city or "").strip().lower()
    amount = float(payload.booking_amount or 0)
    days = int(payload.booking_days or 1)
    duplicate_attempts = int(payload.duplicate_attempts or 0)
    verification_status = (payload.verification_status or "pending").strip().lower()

    risk_score = 0
    reasons = []

    if not email or "@" not in email:
        risk_score += 15
        reasons.append("Invalid email format")
    if not phone or len(phone) < 10:
        risk_score += 10
        reasons.append("Phone not verified")
    if duplicate_attempts >= 2:
        risk_score += 25
        reasons.append("Multiple booking attempts detected")
    if verification_status in {"pending", "unverified"}:
        risk_score += 20
        reasons.append("Verification not complete")
    if city in {"delhi", "mumbai", "bangalore"} and amount > 20000:
        risk_score += 10
        reasons.append("High-value booking in active city")
    if days > 14 and amount > 15000:
        risk_score += 10
        reasons.append("Long high-value rental pattern")
    if payload.vehicle_id and not str(payload.vehicle_id).strip():
        risk_score += 5
        reasons.append("Missing vehicle reference")

    if risk_score >= 60:
        verdict = "high"
        action = "Manual review required"
    elif risk_score >= 35:
        verdict = "medium"
        action = "Extra verification recommended"
    else:
        verdict = "low"
        action = "Proceed normally"

    return {
        "success": True,
        "risk_score": min(100, risk_score),
        "verdict": verdict,
        "action": action,
        "reasons": reasons or ["No obvious risk factors detected"],
    }


@router.post("/api/geofence/check")
async def check_geofence(payload: GeofenceCheckRequest):
    city = (payload.city or "").strip().lower()
    if not city:
        raise HTTPException(status_code=400, detail="City is required for geofence validation.")

    if payload.latitude is not None and not -90 <= payload.latitude <= 90:
        raise HTTPException(status_code=400, detail="Latitude must be between -90 and 90.")
    if payload.longitude is not None and not -180 <= payload.longitude <= 180:
        raise HTTPException(status_code=400, detail="Longitude must be between -180 and 180.")

    warnings = []
    restricted_zone = None
    if payload.latitude is not None and payload.longitude is not None:
        for zone in RESTRICTED_ZONES:
            if distance_in_km(
                payload.latitude,
                payload.longitude,
                zone["latitude"],
                zone["longitude"],
            ) <= zone["radius_km"]:
                restricted_zone = zone
                break

    if restricted_zone:
        return {
            "success": True,
            "allowed": False,
            "status": "blocked",
            "service_area": city in SERVICE_CITIES,
            "message": f"Pickup is not allowed inside the {restricted_zone['name']}.",
            "zone": restricted_zone["name"],
        }

    if city not in SERVICE_CITIES:
        warnings.append("This city is outside the standard service area and may require manual approval.")

    if payload.latitude is None or payload.longitude is None:
        warnings.append("Select the pickup point on the map for a more accurate location check.")

    return {
        "success": True,
        "allowed": True,
        "status": "review" if warnings else "approved",
        "service_area": city in SERVICE_CITIES,
        "message": warnings[0] if warnings else "Pickup location is inside the supported rental network.",
        "warnings": warnings,
    }


@router.post("/api/reviews")
async def add_review(review: ReviewModel):
    review_data = review.model_dump()
    await reviews_collection.insert_one(review_data)
    reward_result = {"credited": False, "points": 0}
    if review.user_email:
        clean_email = review.user_email.strip().lower()
        reward_result = await credit_wallet_points(
            clean_email,
            20,
            f"Review submitted ({review.vehicle_name})",
            reference_id=f"review_{clean_email}_{review.vehicle_name.strip().lower()}",
        )
    return {
        "success": True,
        "message": "Review added successfully",
        "points_earned": reward_result.get("points", 0),
    }


@router.get("/api/reviews/{vehicle_name}")
async def get_reviews(vehicle_name: str):
    reviews = await reviews_collection.find({"vehicle_name": vehicle_name}, {"_id": 0}).to_list(length=100)
    return {"success": True, "reviews": reviews}
