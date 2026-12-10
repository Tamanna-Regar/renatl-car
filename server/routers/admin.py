from datetime import datetime
from uuid import uuid4
import re
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from bson import ObjectId

from database import (
    db,
    vehicles_collection,
    maintenance_collection,
    marketplace_collection,
    users_collection,
    bookings_collection,
    damage_collection,
)
from auth_utils import require_admin
from pricing_utils import normalize_booking_status

router = APIRouter(tags=["admin"])

class VehicleModel(BaseModel):
    name: str
    brand: str = "Ride Easy"
    price_per_day: float | None = None
    pricePerDay: float | None = None
    car_number: str = "N/A"
    type: str = "car"
    category: str | None = None
    status: str = "available"
    model: str | None = None
    year: int | None = None
    fuel_type: str | None = None
    fuelType: str | None = None
    transmission: str | None = None
    seating_capacity: int | None = None
    image: str | None = None
    description: str | None = None
    odometer: float | None = None
    lastServiceKm: float | None = None
    serviceIntervalKm: float | None = None
    nextServiceDate: str | None = None
    engineCc: float | None = None
    mileageKmpl: float | None = None
    helmetIncluded: bool | None = None
    helmetCount: int | None = None
    batteryRangeKm: float | None = None


class VehicleUpdateModel(BaseModel):
    name: str | None = None
    brand: str | None = None
    price_per_day: float | None = None
    pricePerDay: float | None = None
    car_number: str | None = None
    type: str | None = None
    category: str | None = None
    status: str | None = None
    model: str | None = None
    year: int | None = None
    fuel_type: str | None = None
    fuelType: str | None = None
    transmission: str | None = None
    seating_capacity: int | None = None
    image: str | None = None
    description: str | None = None
    odometer: float | None = None
    lastServiceKm: float | None = None
    serviceIntervalKm: float | None = None
    nextServiceDate: str | None = None
    engineCc: float | None = None
    mileageKmpl: float | None = None
    helmetIncluded: bool | None = None
    helmetCount: int | None = None
    batteryRangeKm: float | None = None

class MaintenanceWorkOrderModel(BaseModel):
    vehicle_id: str
    vehicle_name: str
    vehicle_type: str = "car"
    issue: str
    mechanic: str = ""
    scheduled_date: str
    parts_cost: float = 0
    labour_cost: float = 0
    notes: str = ""

class MarketplaceStatusRequest(BaseModel):
    status: str

class DocVerifyModel(BaseModel):
    docStatus: str | None = None
    status: str | None = None


def parse_amount(value):
    if isinstance(value, (int, float)):
        return float(value)
    cleaned = re.sub(r"[^0-9.-]", "", str(value or ""))
    try:
        return float(cleaned or 0)
    except ValueError:
        return 0.0


def _serialize_vehicle(doc: dict) -> dict:
    item = {k: v for k, v in doc.items() if k != "_id"}
    if "_id" in doc:
        item["_id"] = str(doc["_id"])
        item.setdefault("id", str(doc["_id"]))
    price = item.get("price_per_day") if item.get("price_per_day") is not None else item.get("pricePerDay", 0)
    item["price_per_day"] = float(price or 0)
    item["pricePerDay"] = float(price or 0)
    return item


# ── VEHICLES MANAGEMENT ──────────────────────────────────────────

@router.get("/api/vehicles")
async def get_public_vehicles():
    vehicles = await vehicles_collection.find({}).to_list(length=200)
    return {"success": True, "vehicles": [_serialize_vehicle(v) for v in vehicles]}


@router.post("/api/admin/vehicles", dependencies=[Depends(require_admin)])
async def add_vehicle(vehicle: VehicleModel):
    vehicle_data = vehicle.model_dump()
    resolved_price = vehicle.price_per_day if vehicle.price_per_day is not None else vehicle.pricePerDay
    if resolved_price is None or resolved_price <= 0:
        raise HTTPException(status_code=400, detail="Vehicle price_per_day must be greater than zero.")
    vehicle_data["price_per_day"] = float(resolved_price)
    vehicle_data["pricePerDay"] = float(resolved_price)
    vehicle_data["fuel_type"] = vehicle.fuel_type or vehicle.fuelType or "Petrol"
    vehicle_data["type"] = (vehicle.type or "car").lower()
    vehicle_data["status"] = vehicle.status or "available"
    vehicle_data["isBooked"] = str(vehicle_data["status"]).lower() == "booked"
    result = await vehicles_collection.insert_one(vehicle_data)
    vehicle_data["_id"] = str(result.inserted_id)
    vehicle_data["id"] = str(result.inserted_id)
    return {
        "success": True,
        "message": "Vehicle added successfully!",
        "id": str(result.inserted_id),
        "vehicle": vehicle_data,
    }


@router.get("/api/admin/vehicles", dependencies=[Depends(require_admin)])
async def get_vehicles():
    vehicles = await vehicles_collection.find({}).to_list(length=200)
    serialized = [_serialize_vehicle(v) for v in vehicles]
    return {
        "success": True,
        "cars": serialized,
        "vehicles": serialized,
    }


@router.put("/api/admin/vehicles/{vehicle_id}", dependencies=[Depends(require_admin)])
async def update_vehicle(vehicle_id: str, payload: VehicleUpdateModel):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "pricePerDay" in updates and "price_per_day" not in updates:
        updates["price_per_day"] = updates["pricePerDay"]
    if "price_per_day" in updates and "pricePerDay" not in updates:
        updates["pricePerDay"] = updates["price_per_day"]
    if "fuelType" in updates and "fuel_type" not in updates:
        updates["fuel_type"] = updates["fuelType"]
    if "type" in updates and updates["type"]:
        updates["type"] = str(updates["type"]).lower()

    if not updates:
        raise HTTPException(status_code=400, detail="No vehicle fields provided to update.")

    query = {"_id": ObjectId(vehicle_id)} if ObjectId.is_valid(vehicle_id) else {"id": vehicle_id}
    result = await vehicles_collection.update_one(query, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Vehicle not found.")
    updated = await vehicles_collection.find_one(query)
    return {
        "success": True,
        "message": "Vehicle updated successfully!",
        "vehicle": _serialize_vehicle(updated) if updated else updates,
    }


@router.delete("/api/admin/vehicles/{vehicle_id}", dependencies=[Depends(require_admin)])
async def delete_vehicle(vehicle_id: str):
    query = {"_id": ObjectId(vehicle_id)} if ObjectId.is_valid(vehicle_id) else {"id": vehicle_id}
    result = await vehicles_collection.delete_one(query)
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Vehicle not found.")
    return {"success": True, "message": "Vehicle deleted successfully!", "id": vehicle_id}


# ── MAINTENANCE WORK ORDERS ──────────────────────────────────────

@router.post("/api/admin/maintenance", dependencies=[Depends(require_admin)])
async def create_maintenance_work_order(work_order: MaintenanceWorkOrderModel):
    if not work_order.issue.strip():
        raise HTTPException(status_code=400, detail="Maintenance issue is required.")
    if work_order.parts_cost < 0 or work_order.labour_cost < 0:
        raise HTTPException(status_code=400, detail="Maintenance costs cannot be negative.")

    data = work_order.model_dump()
    data.update({
        "work_order_id": str(uuid4()),
        "status": "open",
        "total_cost": round(work_order.parts_cost + work_order.labour_cost, 2),
        "created_at": datetime.utcnow().isoformat(),
        "updated_at": datetime.utcnow().isoformat(),
    })
    await maintenance_collection.insert_one(data)
    await vehicles_collection.update_one(
        {"name": work_order.vehicle_name},
        {"$set": {"status": "maintenance", "isBooked": False}},
    )
    return {"success": True, "work_order": data}


@router.get("/api/admin/maintenance", dependencies=[Depends(require_admin)])
async def get_maintenance_work_orders(status: str | None = None):
    query = {"status": status} if status else {}
    orders = await maintenance_collection.find(query, {"_id": 0}).sort("created_at", -1).to_list(length=200)
    return {"success": True, "work_orders": orders}


@router.patch("/api/admin/maintenance/{work_order_id}", dependencies=[Depends(require_admin)])
async def update_maintenance_work_order(work_order_id: str, status: str):
    if status not in {"open", "in_progress", "completed", "cancelled"}:
        raise HTTPException(status_code=400, detail="Invalid maintenance status.")
    order = await maintenance_collection.find_one({"work_order_id": work_order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Work order not found.")
    await maintenance_collection.update_one(
        {"work_order_id": work_order_id},
        {"$set": {"status": status, "updated_at": datetime.utcnow().isoformat()}},
    )
    if status == "completed":
        await vehicles_collection.update_one(
            {"$or": [{"name": order.get("vehicle_name")}, {"id": order.get("vehicle_id")}]},
            {"$set": {"status": "available", "isBooked": False}},
        )
    return {"success": True, "status": status}


# ── MARKETPLACE APPROVALS ────────────────────────────────────────

@router.get("/api/admin/marketplace/listings", dependencies=[Depends(require_admin)])
async def get_admin_marketplace_listings():
    listings = await marketplace_collection.find({}, {"_id": 0}).sort("created_at", -1).to_list(length=200)
    return {"success": True, "listings": listings}


@router.patch("/api/admin/marketplace/listings/{listing_id}/status", dependencies=[Depends(require_admin)])
async def update_marketplace_listing_status(listing_id: str, payload: MarketplaceStatusRequest):
    status = payload.status.strip().lower()
    if status not in {"approved", "rejected", "pending_review"}:
        raise HTTPException(status_code=400, detail="Unsupported marketplace listing status.")

    try:
        listing_object_id = ObjectId(listing_id)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid marketplace listing ID.") from exc

    result = await marketplace_collection.update_one(
        {"_id": listing_object_id},
        {"$set": {"status": status, "updated_at": datetime.utcnow().isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Listing not found.")
    return {"success": True, "status": status}


# ── USERS MANAGEMENT ─────────────────────────────────────────────

@router.get("/api/admin/users", dependencies=[Depends(require_admin)])
async def get_users():
    raw_users = await users_collection.find({}, {"password": 0}).to_list(length=200)
    users = []
    for doc in raw_users:
        item = {k: v for k, v in doc.items() if k not in {"_id", "password"}}
        item["id"] = str(doc["_id"])
        item["driverName"] = item.get("name", "N/A")
        item["docStatus"] = item.get("docStatus") or item.get("verificationStatus") or "Unverified"
        item["verificationStatus"] = item["docStatus"]
        users.append(item)
    return {
        "success": True,
        "users": users
    }


@router.put("/api/admin/users/{user_identifier}/verify", dependencies=[Depends(require_admin)])
async def verify_user_doc(user_identifier: str, doc: DocVerifyModel):
    status_value = (doc.status or doc.docStatus or "Pending Review").strip()

    user = None
    try:
        user = await users_collection.find_one({"_id": ObjectId(user_identifier)})
    except Exception:
        user = None

    if user is None:
        user = await users_collection.find_one({"email": user_identifier.strip().lower()})

    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    await users_collection.update_one(
        {"_id": user["_id"]},
        {"$set": {"docStatus": status_value, "verificationStatus": status_value}}
    )
    return {"success": True, "message": f"Document status updated to {status_value}", "verificationStatus": status_value}


# ── BOOKINGS & ANALYTICS ─────────────────────────────────────────

def _serialize_booking(doc: dict) -> dict:
    item = dict(doc)
    raw_id = item.pop("_id", None)
    resolved_id = str(item.get("bookingId") or item.get("booking_id") or raw_id or "")
    if resolved_id:
        item["_id"] = resolved_id
        item["id"] = resolved_id
        item["bookingId"] = resolved_id
        item["booking_id"] = resolved_id
    return item


@router.get("/api/admin/bookings", dependencies=[Depends(require_admin)])
async def get_bookings():
    raw_bookings = await bookings_collection.find({}).sort("_id", -1).to_list(length=500)
    return {
        "success": True,
        "bookings": [_serialize_booking(b) for b in raw_bookings]
    }


@router.get("/api/bookings", dependencies=[Depends(require_admin)])
async def get_all_bookings_alias():
    """Alias for /api/admin/bookings for dashboard callers."""
    raw_bookings = await bookings_collection.find({}).sort("_id", -1).to_list(length=500)
    return {
        "success": True,
        "bookings": [_serialize_booking(b) for b in raw_bookings]
    }


@router.get("/api/admin/branch-analytics", dependencies=[Depends(require_admin)])
async def get_branch_analytics():
    bookings = await bookings_collection.find({}, {"_id": 0}).to_list(length=1000)
    branches = {}
    for booking in bookings:
        pickup = str(booking.get("pickup_branch") or booking.get("pickupBranch") or "Unassigned")
        dropoff = str(booking.get("dropoff_branch") or booking.get("dropoffBranch") or pickup)
        amount = float(booking.get("total_price") or booking.get("totalAmount") or booking.get("total_amount") or 0)
        status = normalize_booking_status(booking.get("status")).lower()
        if status in {"cancelled", "rejected"}:
            amount = 0
        for branch, role in ((pickup, "pickup"), (dropoff, "dropoff")):
            row = branches.setdefault(branch, {"branch": branch, "pickup_bookings": 0, "dropoff_bookings": 0, "one_way_bookings": 0, "revenue": 0})
            row[f"{role}_bookings"] += 1
            if role == "pickup":
                row["revenue"] += amount
                if booking.get("one_way"):
                    row["one_way_bookings"] += 1
    rows = sorted(branches.values(), key=lambda row: row["revenue"], reverse=True)
    for row in rows:
        row["revenue"] = round(row["revenue"], 2)
    return {"success": True, "branches": rows, "total_revenue": round(sum(row["revenue"] for row in rows), 2)}


# ── DASHBOARD STATS ──────────────────────────────────────────────

@router.get("/api/dashboard-stats")
async def get_dashboard_stats():
    total_vehicles = await db.vehicles.count_documents({})
    total_bookings = await db.bookings.count_documents({})
    total_users = await db.users.count_documents({})
    extensions_used = await db.bookings.count_documents({"extended": True})

    booking_cursor = db.bookings.find({})
    bookings = await booking_cursor.to_list(length=1000)

    active_rentals = 0
    pending_requests = 0
    overdue_returns = 0
    cancelled_bookings = 0
    completed_bookings = 0
    revenue_total = 0.0
    monthly_revenue = {
        "Jan": 0, "Feb": 0, "Mar": 0, "Apr": 0, "May": 0, "Jun": 0,
        "Jul": 0, "Aug": 0, "Sep": 0, "Oct": 0, "Nov": 0, "Dec": 0
    }
    vehicle_revenue = {}
    status_breakdown = {
        "Pending": 0,
        "Pending Payment": 0,
        "Payment Received": 0,
        "Confirmed": 0,
        "Active": 0,
        "Completed": 0,
        "Cancelled": 0,
        "Overdue": 0,
        "Rejected": 0,
    }

    for booking in bookings:
        raw_status = booking.get("status") or booking.get("bookingStatus") or "Pending"
        status = normalize_booking_status(raw_status)
        status_breakdown[status] = status_breakdown.get(status, 0) + 1

        if status in {"Confirmed", "Active"}:
            active_rentals += 1
        elif status in {"Pending", "Pending Payment"}:
            pending_requests += 1
        elif status == "Overdue":
            overdue_returns += 1
        elif status in {"Cancelled", "Rejected"}:
            cancelled_bookings += 1
            continue
        elif status == "Completed":
            completed_bookings += 1

        total_price = parse_amount(
            booking.get("total_price")
            or booking.get("totalPrice")
            or booking.get("totalAmount")
            or 0
        )
        revenue_total += total_price

        start_date = booking.get("start_date") or booking.get("startDate")
        if start_date:
            try:
                month_index = datetime.strptime(str(start_date), "%Y-%m-%d").month - 1
                month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
                month_key = month_names[month_index]
                monthly_revenue[month_key] += total_price
            except Exception:
                pass

        vehicle_name = booking.get("vehicle_name") or booking.get("vehicleName") or "Unknown"
        vehicle_revenue[vehicle_name] = vehicle_revenue.get(vehicle_name, 0) + total_price

    top_vehicles = [
        {"name": name, "revenue": round(value, 2), "bookings": sum(1 for booking in bookings if (booking.get("vehicle_name") or booking.get("vehicleName") or "Unknown") == name)}
        for name, value in sorted(vehicle_revenue.items(), key=lambda item: item[1], reverse=True)[:5]
    ]

    utilization_rate = f"{(active_rentals / total_vehicles) * 100:.2f}%" if total_vehicles > 0 else "0.00%"

    return {
        "totalVehicles": total_vehicles,
        "activeRentals": active_rentals,
        "pendingRequests": pending_requests,
        "overdueReturns": overdue_returns,
        "cancelledBookings": cancelled_bookings,
        "completedBookings": completed_bookings,
        "utilizationRate": utilization_rate,
        "extensionsUsed": extensions_used,
        "totalBookings": total_bookings,
        "totalUsers": total_users,
        "revenueTotal": round(revenue_total, 2),
        "monthlyRevenue": [
            {"name": key, "revenue": round(value, 2)}
            for key, value in monthly_revenue.items()
        ],
        "statusBreakdown": status_breakdown,
        "topVehicles": top_vehicles,
    }


# ── DAMAGE REPORTS MANAGEMENT ────────────────────────────────────

class DamageReportStatusModel(BaseModel):
    status: str
    admin_notes: str | None = None
    repair_cost: float | None = None


@router.get("/api/admin/damage-reports", dependencies=[Depends(require_admin)])
async def get_admin_damage_reports(status: str | None = None):
    query = {"status": status} if status else {}
    raw_reports = await damage_collection.find(query).sort("_id", -1).to_list(length=100)
    reports = []
    for doc in raw_reports:
        item = dict(doc)
        raw_id = item.pop("_id", None)
        if raw_id is not None:
            item["id"] = str(raw_id)
            item["report_id"] = str(raw_id)
        reports.append(item)
    return {"success": True, "reports": reports}


@router.patch("/api/admin/damage-reports/{report_id}", dependencies=[Depends(require_admin)])
async def update_damage_report_status(report_id: str, payload: DamageReportStatusModel):
    clean_status = payload.status.strip()
    if clean_status not in {"Pending Review", "In Review", "Repair Scheduled", "Resolved"}:
        raise HTTPException(status_code=400, detail="Unsupported damage report status.")

    try:
        report_oid = ObjectId(report_id)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid damage report ID.") from exc

    existing = await damage_collection.find_one({"_id": report_oid})
    if not existing:
        raise HTTPException(status_code=404, detail="Damage report not found.")

    update_fields = {
        "status": clean_status,
        "updated_at": datetime.utcnow().isoformat(),
    }
    if payload.admin_notes is not None:
        update_fields["admin_notes"] = payload.admin_notes.strip()
    if payload.repair_cost is not None:
        update_fields["repair_cost"] = max(0.0, float(payload.repair_cost))

    await damage_collection.update_one({"_id": report_oid}, {"$set": update_fields})

    booking_id = str(existing.get("booking_id") or "")
    if booking_id and ObjectId.is_valid(booking_id):
        await bookings_collection.update_one(
            {"_id": ObjectId(booking_id)},
            {"$set": {"damageStatus": clean_status, "damageReport.status": clean_status}},
        )

    return {
        "success": True,
        "message": f"Damage report marked as {clean_status}.",
        "status": clean_status,
    }
