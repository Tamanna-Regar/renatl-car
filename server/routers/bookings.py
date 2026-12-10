from datetime import datetime
from uuid import uuid4
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from bson import ObjectId

from database import (
    bookings_collection,
    corporate_bookings_collection,
    vehicles_collection,
    damage_collection,
    inspection_collection,
)
from auth_utils import require_admin, require_user_ownership, verify_access_token
from wallet_utils import credit_wallet_points
from pricing_utils import (
    parse_booking_date,
    normalize_booking_status,
    get_vehicle_booking_conflicts,
    recalculate_booking_price,
)

router = APIRouter(tags=["bookings"])

INSPECTION_TYPES = {"check_in", "check_out"}

BOOKING_STATUS_FLOW = {
    "Pending": {"Pending Payment", "Confirmed", "Cancelled", "Rejected"},
    "Pending Payment": {"Payment Received", "Confirmed", "Cancelled", "Rejected"},
    "Payment Received": {"Confirmed", "Active", "Cancelled", "Rejected"},
    "Confirmed": {"Active", "Cancelled", "Overdue", "Rejected"},
    "Active": {"Completed", "Overdue", "Cancelled"},
    "Overdue": {"Completed", "Cancelled"},
    "Completed": set(),
    "Cancelled": set(),
    "Rejected": set()
}


# ── MODELS ───────────────────────────────────────────────────────

class BookingModel(BaseModel):
    user_email: str = "guest@gmail.com"
    user_name: str | None = None
    phone: str | None = None
    vehicle_id: str
    vehicle_name: str
    vehicle_type: str = "car"
    image: str | None = None
    start_date: str
    end_date: str
    total_days: int = 1
    total_price: float = 0.0
    rate_per_day: float | None = None
    pickup_location: str | None = None
    city: str | None = None
    state: str | None = None
    zip_code: str | None = None
    pickup_latitude: float | None = None
    pickup_longitude: float | None = None
    geofence_status: str | None = None
    geofence_message: str | None = None
    pickup_branch: str | None = None
    dropoff_branch: str | None = None
    pickup_time: str | None = None
    return_time: str | None = None
    one_way: bool = False
    late_fee: float = 0.0
    addons: dict | None = None
    promo_code: str | None = None
    discount_percent: float | None = None

class CorporateBookingRequest(BaseModel):
    company_name: str
    company_email: str
    contact_person: str
    gst_number: str | None = None
    vehicle_id: str
    vehicle_name: str
    vehicle_type: str = "car"
    start_date: str
    end_date: str
    passengers: int = 4
    billing_cycle: str = "monthly"
    invoice_required: bool = True
    notes: str | None = None

class BookingStatusUpdateModel(BaseModel):
    status: str
    payment_status: str | None = None
    booking_status: str | None = None
    rejection_reason: str | None = None

class CancellationPolicyModel(BaseModel):
    reason: str = "Customer requested cancellation"
    policy: str = "standard"

class DamageReportModel(BaseModel):
    booking_id: str
    vehicle_name: str
    user_email: str
    report_type: str = "post_ride"
    description: str
    damage_spots: list = []
    photo_url: str | None = None

class BookingInspectionModel(BaseModel):
    booking_id: str
    user_email: str
    inspection_type: str = "check_in"
    odometer: float
    fuel_level: int
    condition_notes: str = ""
    photo_urls: list[str] = []
    confirmed: bool = False
    helmet_count_issued: int = 0
    helmet_count_returned: int = 0
    helmet_condition: str = "good"
    safety_confirmed: bool = True

class ExtendBookingModel(BaseModel):
    new_end_date: str
    extra_amount: float = 0.0

class NotificationModel(BaseModel):
    booking_id: str | None = None
    user_email: str | None = None
    type: str
    title: str
    message: str
    channel: str = "email"


def _assert_booking_owner_or_admin(booking: dict, identity: dict) -> str:
    booking_email = str(booking.get("user_email") or booking.get("userEmail") or "").strip().lower()
    if identity.get("role") != "admin":
        token_sub = str(identity.get("sub") or "").strip().lower()
        if not booking_email or token_sub != booking_email:
            raise HTTPException(
                status_code=403,
                detail="Access denied: Cannot modify another user's booking.",
            )
    return booking_email


async def _release_vehicle_if_idle(vehicle_id: str | None, vehicle_name: str | None, exclude_booking_id: str | None = None):
    clauses = []
    if vehicle_id:
        clauses.extend([{"vehicle_id": str(vehicle_id)}, {"vehicleId": str(vehicle_id)}])
    if vehicle_name:
        clauses.extend([{"vehicle_name": vehicle_name}, {"vehicleName": vehicle_name}])
    if not clauses:
        return

    query: dict = {
        "$or": clauses,
        "status": {"$nin": ["cancelled", "Cancelled", "rejected", "Rejected", "completed", "Completed"]},
    }
    if exclude_booking_id and ObjectId.is_valid(exclude_booking_id):
        query["_id"] = {"$ne": ObjectId(exclude_booking_id)}

    remaining_active = await bookings_collection.count_documents(query)
    if remaining_active == 0:
        veh_filter = []
        if vehicle_name:
            veh_filter.append({"name": vehicle_name})
        if vehicle_id:
            veh_filter.append({"id": str(vehicle_id)})
        if veh_filter:
            await vehicles_collection.update_many(
                {"$or": veh_filter},
                {"$set": {"status": "available", "isBooked": False}},
            )


# ── CREATE BOOKING WITH SERVER-SIDE RECALCULATION ────────────────

@router.post("/api/bookings")
async def create_booking(
    booking: BookingModel,
    authorization: str | None = Header(default=None),
):
    booking_data = booking.model_dump()
    clean_email = booking.user_email.strip().lower()
    identity = verify_access_token(authorization)
    if identity.get("role") != "admin" and identity.get("sub", "").strip().lower() != clean_email:
        raise HTTPException(
            status_code=403,
            detail="Access denied: Cannot create a booking under another user's email.",
        )
    booking_data["user_email"] = clean_email

    start = parse_booking_date(booking.start_date)
    end = parse_booking_date(booking.end_date)
    if start > end:
        raise HTTPException(
            status_code=400,
            detail="End date cannot be earlier than start date."
        )

    conflicts = await get_vehicle_booking_conflicts(
        booking.vehicle_id,
        booking.start_date,
        booking.end_date,
        vehicle_type=booking.vehicle_type,
    )
    if conflicts:
        raise HTTPException(
            status_code=409,
            detail="Vehicle is already booked for the selected dates. Please choose a different date range."
        )

    # Recalculate price strictly on server side to prevent client tampering
    pricing = await recalculate_booking_price(
        vehicle_id=booking.vehicle_id,
        vehicle_name=booking.vehicle_name,
        vehicle_type=booking.vehicle_type,
        start_date=booking.start_date,
        end_date=booking.end_date,
        addons=booking.addons,
        promo_code=booking.promo_code,
        fallback_rate=booking.rate_per_day,
    )

    booking_data["total_price"] = pricing["total_price"]
    booking_data["original_total_price"] = pricing["total_price"]
    booking_data["total_days"] = pricing["total_days"]
    booking_data["rate_per_day"] = pricing["rate_per_day"]
    booking_data["pricing_breakdown"] = pricing

    booking_data["status"] = "Pending Payment"
    booking_data["paymentStatus"] = "Pending"
    booking_data["bookingStatus"] = "Pending Payment"
    booking_data["paymentId"] = None
    booking_data["paidAt"] = None
    booking_data["extended"] = False
    booking_data["created_at"] = datetime.utcnow().isoformat()

    result = await bookings_collection.insert_one(booking_data)

    await vehicles_collection.update_one(
        {"$or": [{"name": booking.vehicle_name}, {"id": str(booking.vehicle_id)}]},
        {"$set": {"status": "booked", "isBooked": True}}
    )

    return {
        "success": True,
        "message": "Booking saved successfully!",
        "booking_id": str(result.inserted_id),
        "total_price": pricing["total_price"],
        "total_days": pricing["total_days"],
        "rate_per_day": pricing["rate_per_day"],
    }


# ── CORPORATE BOOKINGS (PERSISTED IN DATABASE) ───────────────────

@router.post("/api/corporate/bookings")
async def create_corporate_booking(payload: CorporateBookingRequest):
    if not payload.company_name.strip():
        raise HTTPException(status_code=400, detail="Company name is required.")
    if not payload.company_email.strip():
        raise HTTPException(status_code=400, detail="Company email is required.")
    if not payload.contact_person.strip():
        raise HTTPException(status_code=400, detail="Contact person is required.")

    start_date = parse_booking_date(payload.start_date)
    end_date = parse_booking_date(payload.end_date)
    if start_date > end_date:
        raise HTTPException(status_code=400, detail="End date cannot be earlier than start date.")

    total_days = (end_date - start_date).days + 1
    estimated_daily_price = 3500.0 if payload.vehicle_type.lower() == "car" else 1800.0
    subtotal = estimated_daily_price * total_days
    gst_amount = subtotal * 0.18
    total_amount = subtotal + gst_amount

    invoice_number = f"CORP-{datetime.utcnow().strftime('%Y%m%d')}-{abs(hash(payload.company_name.lower())) % 10000:04d}"

    record = {
        "company_name": payload.company_name.strip(),
        "company_email": payload.company_email.strip(),
        "contact_person": payload.contact_person.strip(),
        "gst_number": payload.gst_number.strip() if payload.gst_number else "",
        "vehicle_id": payload.vehicle_id,
        "vehicle_name": payload.vehicle_name,
        "vehicle_type": payload.vehicle_type,
        "start_date": payload.start_date,
        "end_date": payload.end_date,
        "passengers": payload.passengers,
        "billing_cycle": payload.billing_cycle,
        "invoice_required": payload.invoice_required,
        "notes": payload.notes or "",
        "status": "Approved",
        "estimated_daily_price": round(estimated_daily_price, 2),
        "subtotal": round(subtotal, 2),
        "gst_amount": round(gst_amount, 2),
        "total_amount": round(total_amount, 2),
        "invoice_number": invoice_number,
        "created_at": datetime.utcnow().isoformat(),
    }

    # Persist in DB corporate_bookings collection
    result = await corporate_bookings_collection.insert_one(record)
    record["_id"] = str(result.inserted_id)
    record["id"] = str(result.inserted_id)

    return {
        "success": True,
        "message": "Corporate rental request approved and saved successfully.",
        "booking": record,
    }


# ── USER'S BOOKINGS (OWNERSHIP CHECKED) ──────────────────────────

@router.get("/api/users/{email}/bookings")
async def get_user_bookings(
    email: str,
    identity: dict = Depends(require_user_ownership),
):
    user_email = email.strip().lower()
    raw_bookings = await bookings_collection.find(
        {"$or": [{"user_email": user_email}, {"userEmail": user_email}]}
    ).sort("_id", -1).to_list(length=100)
    bookings = []
    for item in raw_bookings:
        doc = dict(item)
        raw_id = doc.pop("_id", None)
        resolved_id = str(doc.get("booking_id") or doc.get("bookingId") or raw_id or "")
        if resolved_id:
            doc["id"] = resolved_id
            doc["booking_id"] = resolved_id
        bookings.append(doc)
    return {"success": True, "bookings": bookings}


# ── UNIFIED DAMAGE REPORT ROUTES ─────────────────────────────────

@router.post("/api/bookings/{booking_id}/damage")
async def create_damage_report(booking_id: str, report: DamageReportModel):
    damage_data = report.model_dump()
    damage_data["booking_id"] = booking_id
    damage_data["created_at"] = datetime.utcnow().isoformat()
    damage_data["createdAt"] = damage_data["created_at"]
    damage_data["status"] = "Pending Review"

    # 1. Save in dedicated damage_reports collection
    ins_result = await damage_collection.insert_one(damage_data)
    damage_data["_id"] = str(ins_result.inserted_id)

    # 2. Also attach report to the booking in bookings collection
    try:
        if ObjectId.is_valid(booking_id):
            await bookings_collection.update_one(
                {"_id": ObjectId(booking_id)},
                {"$set": {"damageReport": damage_data, "damageStatus": "Pending Review"}}
            )
    except Exception:
        pass

    return {
        "success": True,
        "message": "Damage report submitted successfully",
        "status": "Pending Review",
        "report": {k: v for k, v in damage_data.items() if k != "_id"}
    }


@router.get("/api/bookings/{booking_id}/damage")
async def get_damage_reports(booking_id: str):
    reports = await damage_collection.find({"booking_id": booking_id}, {"_id": 0}).to_list(length=50)

    booking_report = None
    try:
        if ObjectId.is_valid(booking_id):
            b = await bookings_collection.find_one({"_id": ObjectId(booking_id)}, {"damageReport": 1})
            if b:
                booking_report = b.get("damageReport")
    except Exception:
        pass

    return {
        "success": True,
        "damage_report": booking_report if booking_report else (reports[0] if reports else None),
        "reports": reports
    }


# ── VEHICLE INSPECTION ROUTES ────────────────────────────────────

@router.post("/api/bookings/{booking_id}/inspection")
async def create_booking_inspection(booking_id: str, inspection: BookingInspectionModel):
    if inspection.inspection_type not in INSPECTION_TYPES:
        raise HTTPException(status_code=400, detail="Inspection type must be check_in or check_out.")
    if inspection.odometer < 0:
        raise HTTPException(status_code=400, detail="Odometer cannot be negative.")
    if inspection.fuel_level < 0 or inspection.fuel_level > 100:
        raise HTTPException(status_code=400, detail="Fuel level must be between 0 and 100.")
    if not inspection.confirmed:
        raise HTTPException(status_code=400, detail="Please confirm the inspection details.")

    try:
        booking_object_id = ObjectId(booking_id)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid booking ID.") from exc

    booking = await bookings_collection.find_one(
        {"_id": booking_object_id},
        {"vehicle_name": 1, "vehicle_id": 1, "vehicle_type": 1},
    )
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    vehicle_type = str(booking.get("vehicle_type") or "").lower()
    if vehicle_type == "bike":
        if inspection.helmet_count_issued < 0 or inspection.helmet_count_returned < 0:
            raise HTTPException(status_code=400, detail="Helmet counts cannot be negative.")
        if inspection.helmet_count_returned > inspection.helmet_count_issued:
            raise HTTPException(status_code=400, detail="Returned helmets cannot exceed issued helmets.")
        if not inspection.safety_confirmed:
            raise HTTPException(status_code=400, detail="Please confirm the bike safety checklist.")

    inspection_data = inspection.model_dump()
    inspection_data["booking_id"] = booking_id
    inspection_data["vehicle_name"] = booking.get("vehicle_name", "Vehicle")
    inspection_data["vehicle_id"] = booking.get("vehicle_id")
    inspection_data["created_at"] = datetime.utcnow().isoformat()

    await inspection_collection.insert_one(inspection_data)
    await bookings_collection.update_one(
        {"_id": booking_object_id},
        {"$set": {f"inspection_{inspection.inspection_type}": inspection_data}},
    )

    return {
        "success": True,
        "message": f"{inspection.inspection_type.replace('_', ' ').title()} inspection saved.",
        "inspection": {key: value for key, value in inspection_data.items() if key != "_id"},
    }


@router.get("/api/bookings/{booking_id}/inspection/comparison")
async def compare_booking_inspections(booking_id: str):
    inspections = await inspection_collection.find(
        {"booking_id": booking_id},
        {"_id": 0},
    ).sort("created_at", 1).to_list(length=10)

    check_in = next((item for item in inspections if item.get("inspection_type") == "check_in"), None)
    check_out = next((item for item in reversed(inspections) if item.get("inspection_type") == "check_out"), None)
    if not check_in or not check_out:
        return {"success": True, "comparison_available": False, "message": "Pickup and return inspections are both required."}

    baseline_words = {word.strip(".,:;!?").lower() for word in str(check_in.get("condition_notes", "")).split() if len(word) > 3}
    return_words = {word.strip(".,:;!?").lower() for word in str(check_out.get("condition_notes", "")).split() if len(word) > 3}
    new_damage = sorted(return_words - baseline_words)
    missing_helmets = max(0, int(check_out.get("helmet_count_issued", 0)) - int(check_out.get("helmet_count_returned", 0)))
    fuel_delta = round(float(check_out.get("fuel_level", 0)) - float(check_in.get("fuel_level", 0)), 1)
    odometer_delta = round(float(check_out.get("odometer", 0)) - float(check_in.get("odometer", 0)), 1)
    adjustment = round(max(0, missing_helmets * 750) + max(0, -fuel_delta) * 12 + len(new_damage) * 500, 2)

    return {
        "success": True,
        "comparison_available": True,
        "booking_id": booking_id,
        "fuel_delta_percent": fuel_delta,
        "distance_travelled_km": max(0, odometer_delta),
        "new_damage_indicators": new_damage,
        "missing_helmets": missing_helmets,
        "deposit_adjustment_estimate": adjustment,
        "recommendation": "Manual review required" if new_damage or missing_helmets else "No new damage indicators found",
    }


@router.get("/api/bookings/{booking_id}/inspection")
async def get_booking_inspections(booking_id: str):
    inspections = await inspection_collection.find(
        {"booking_id": booking_id},
        {"_id": 0},
    ).sort("created_at", -1).to_list(length=10)
    return {"success": True, "inspections": inspections}


# ── STATUS, LATE FEE, EXTEND, CANCEL, NOTIFY ─────────────────────

@router.put("/api/bookings/{booking_id}/status", dependencies=[Depends(require_admin)])
async def update_booking_status(booking_id: str, payload: BookingStatusUpdateModel):
    try:
        booking_object_id = ObjectId(booking_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid booking ID")

    booking = await bookings_collection.find_one({"_id": booking_object_id})
    if booking is None:
        raise HTTPException(status_code=404, detail="Booking not found")

    current_status = normalize_booking_status(booking.get("status", "Pending"))
    next_status = normalize_booking_status(payload.status)

    if current_status in BOOKING_STATUS_FLOW and next_status not in BOOKING_STATUS_FLOW.get(current_status, set()):
        if current_status != next_status:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status transition from {current_status} to {next_status}."
            )

    update_fields = {
        "status": next_status,
        "bookingStatus": next_status,
    }

    if payload.payment_status is not None:
        update_fields["paymentStatus"] = normalize_booking_status(payload.payment_status)

    if payload.booking_status is not None:
        update_fields["bookingStatus"] = normalize_booking_status(payload.booking_status)

    if payload.rejection_reason is not None:
        update_fields["rejectionReason"] = payload.rejection_reason

    if next_status == "Confirmed":
        update_fields["confirmedAt"] = datetime.utcnow().isoformat()
    elif next_status == "Rejected":
        update_fields["rejectedAt"] = datetime.utcnow().isoformat()

    result = await bookings_collection.update_one({"_id": booking_object_id}, {"$set": update_fields})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Booking not found")

    if next_status in {"Cancelled", "Rejected", "Completed"}:
        await _release_vehicle_if_idle(
            str(booking.get("vehicle_id") or booking.get("vehicleId") or ""),
            booking.get("vehicle_name") or booking.get("vehicleName"),
            exclude_booking_id=booking_id,
        )

    reward_result = {"credited": False, "points": 0}
    if next_status in {"Confirmed", "Completed"}:
        user_email = (booking.get("user_email") or booking.get("userEmail") or "").strip().lower()
        vehicle_name = booking.get("vehicle_name") or booking.get("vehicleName") or "Vehicle"
        if user_email:
            reward_result = await credit_wallet_points(
                user_email,
                100,
                f"Booking {next_status.lower()} ({vehicle_name})",
                reference_id=f"booking_reward_{booking_id}",
            )

    return {
        "success": True,
        "message": "Booking status updated successfully",
        "booking_id": booking_id,
        "status": next_status,
        "bookingStatus": update_fields.get("bookingStatus", next_status),
        "paymentStatus": update_fields.get("paymentStatus"),
        "points_earned": reward_result.get("points", 0),
    }


@router.get("/api/bookings/{booking_id}/late-fee")
async def calculate_late_fee(booking_id: str, returned_at: str):
    try:
        booking = await bookings_collection.find_one({"_id": ObjectId(booking_id)})
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid booking ID") from exc
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    try:
        due = datetime.fromisoformat(f"{booking['end_date']}T{booking.get('return_time') or '10:00'}")
        actual = datetime.fromisoformat(returned_at)
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Invalid booking or return time") from exc
    late_hours = max(0, (actual - due).total_seconds() / 3600)
    hourly_rate = float(booking.get("rate_per_day") or booking.get("total_price", 0)) / 8
    return {"success": True, "late_hours": round(late_hours, 2), "late_fee": round(late_hours * hourly_rate, 2)}


@router.get("/api/bookings/{booking_id}/refund-policy")
async def get_refund_policy(booking_id: str):
    try:
        booking_obj_id = ObjectId(booking_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid booking ID")

    booking = await bookings_collection.find_one({"_id": booking_obj_id})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    start_date = parse_booking_date(booking.get("start_date", ""))
    today = datetime.utcnow().date()
    days_until_pickup = (start_date - today).days

    if days_until_pickup >= 7:
        refund_percent = 100
        policy = "Full refund"
    elif days_until_pickup >= 3:
        refund_percent = 75
        policy = "75% refund"
    elif days_until_pickup >= 1:
        refund_percent = 50
        policy = "50% refund"
    else:
        refund_percent = 0
        policy = "No refund"

    return {
        "success": True,
        "booking_id": booking_id,
        "days_until_pickup": days_until_pickup,
        "refund_percent": refund_percent,
        "policy": policy,
        "currency": "INR"
    }


@router.post("/api/bookings/{booking_id}/cancel")
async def cancel_booking(
    booking_id: str,
    payload: CancellationPolicyModel | None = None,
    authorization: str | None = Header(default=None),
):
    identity = verify_access_token(authorization)
    try:
        booking_obj_id = ObjectId(booking_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid booking ID")

    booking = await bookings_collection.find_one({"_id": booking_obj_id})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    _assert_booking_owner_or_admin(booking, identity)

    current_status = normalize_booking_status(booking.get("status") or booking.get("bookingStatus") or "Pending")
    if current_status in {"Cancelled", "Rejected", "Completed"}:
        raise HTTPException(status_code=400, detail=f"Cannot cancel a {current_status.lower()} booking.")

    is_paid = str(booking.get("paymentStatus") or "").strip().lower() == "paid"
    start_date = booking.get("start_date") or booking.get("startDate")
    total_price = float(booking.get("total_price") or booking.get("totalPrice") or 0)

    if is_paid:
        if start_date:
            days_until_pickup = (parse_booking_date(start_date) - datetime.utcnow().date()).days
        else:
            days_until_pickup = 0

        if days_until_pickup >= 7:
            refund_percent = 100
        elif days_until_pickup >= 3:
            refund_percent = 75
        elif days_until_pickup >= 1:
            refund_percent = 50
        else:
            refund_percent = 0

        refund_amount = round(total_price * (refund_percent / 100), 2)
        new_payment_status = "Refunded" if refund_amount > 0 else "Paid"
    else:
        refund_percent = 0
        refund_amount = 0.0
        new_payment_status = "Cancelled"

    await bookings_collection.update_one(
        {"_id": booking_obj_id},
        {"$set": {
            "status": "Cancelled",
            "bookingStatus": "Cancelled",
            "paymentStatus": new_payment_status,
            "refundPercent": refund_percent,
            "refundAmount": refund_amount,
            "cancelReason": payload.reason if payload else "Customer requested cancellation",
            "cancelledAt": datetime.utcnow().isoformat()
        }}
    )

    await _release_vehicle_if_idle(
        str(booking.get("vehicle_id") or booking.get("vehicleId") or ""),
        booking.get("vehicle_name") or booking.get("vehicleName"),
        exclude_booking_id=booking_id,
    )

    return {
        "success": True,
        "message": "Booking cancelled successfully.",
        "refund_percent": refund_percent,
        "refund_amount": refund_amount,
        "payment_status": new_payment_status,
        "status": "Cancelled"
    }


@router.put("/api/bookings/{booking_id}/extend")
async def extend_booking(
    booking_id: str,
    data: ExtendBookingModel,
    authorization: str | None = Header(default=None),
):
    identity = verify_access_token(authorization)
    try:
        booking_obj_id = ObjectId(booking_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid booking ID")

    booking = await bookings_collection.find_one({"_id": booking_obj_id})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    _assert_booking_owner_or_admin(booking, identity)

    current_status = normalize_booking_status(booking.get("status") or booking.get("bookingStatus") or "Pending")
    if current_status in {"Cancelled", "Rejected", "Completed"}:
        raise HTTPException(status_code=400, detail=f"Cannot extend a {current_status.lower()} booking.")

    start_date_str = str(booking.get("start_date") or booking.get("startDate") or "")
    current_end_str = str(booking.get("end_date") or booking.get("endDate") or "")
    if not start_date_str or not current_end_str:
        raise HTTPException(status_code=400, detail="Booking dates are missing.")

    current_end = parse_booking_date(current_end_str)
    new_end = parse_booking_date(data.new_end_date)
    if new_end <= current_end:
        raise HTTPException(status_code=400, detail="New end date must be later than current return date.")

    vehicle_id = str(booking.get("vehicle_id") or booking.get("vehicleId") or "")
    vehicle_type = str(booking.get("vehicle_type") or booking.get("vehicleType") or "") or None
    conflicts = await get_vehicle_booking_conflicts(
        vehicle_id,
        start_date_str,
        data.new_end_date,
        exclude_booking_id=booking_id,
        vehicle_type=vehicle_type,
    )
    if conflicts:
        raise HTTPException(
            status_code=409,
            detail="Vehicle is already booked for the extended dates.",
        )

    pricing = await recalculate_booking_price(
        vehicle_id=vehicle_id,
        vehicle_name=str(booking.get("vehicle_name") or booking.get("vehicleName") or ""),
        vehicle_type=str(booking.get("vehicle_type") or booking.get("vehicleType") or "car"),
        start_date=start_date_str,
        end_date=data.new_end_date,
        addons=booking.get("addons"),
        promo_code=booking.get("promo_code"),
        fallback_rate=booking.get("rate_per_day"),
    )

    wallet_discount = float(booking.get("walletDiscount") or booking.get("walletPointsUsed") or 0)
    new_original_total = pricing["total_price"]
    new_total_price = max(1.0, round(new_original_total - wallet_discount, 2)) if wallet_discount > 0 else new_original_total
    old_total_price = float(booking.get("total_price") or booking.get("totalPrice") or 0)
    extra_amount = max(0.0, round(new_total_price - old_total_price, 2))

    await bookings_collection.update_one(
        {"_id": booking_obj_id},
        {
            "$set": {
                "end_date": data.new_end_date,
                "total_days": pricing["total_days"],
                "total_price": new_total_price,
                "original_total_price": new_original_total,
                "pricing_breakdown": pricing,
                "extended": True,
                "updated_at": datetime.utcnow().isoformat(),
            }
        }
    )
    return {
        "success": True,
        "message": "Booking extended successfully",
        "new_end_date": data.new_end_date,
        "total_days": pricing["total_days"],
        "extra_amount": extra_amount,
        "total_price": new_total_price,
    }


@router.post("/api/notifications/send")
async def send_notification(notification: NotificationModel):
    target_email = notification.user_email.strip().lower() if notification.user_email else "guest@gmail.com"
    return {
        "success": True,
        "message": "Notification sent successfully",
        "type": notification.type,
        "channel": notification.channel,
        "user_email": target_email
    }


@router.post("/api/bookings/{booking_id}/notify")
async def send_booking_notification(booking_id: str, notification: NotificationModel):
    target_email = notification.user_email.strip().lower() if notification.user_email else "guest@gmail.com"
    payload = {
        "booking_id": booking_id,
        "user_email": target_email,
        "type": notification.type,
        "title": notification.title,
        "message": notification.message,
        "channel": notification.channel
    }
    return {"success": True, "notification": payload}
