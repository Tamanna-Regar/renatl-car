from datetime import datetime, date
from fastapi import HTTPException
from bson import ObjectId
from database import db, vehicles_collection, bookings_collection, promos_collection

FALLBACK_CATALOG = {
    "maruti swift": 2500.0,
    "hyundai creta": 3800.0,
    "tata nexon": 3200.0,
    "toyota innova crysta": 4800.0,
    "mahindra thar": 4500.0,
    "honda city": 3000.0,
    "kia seltos": 3700.0,
    "royal enfield classic": 1800.0,
    "tvs apache rtr 160": 2200.0,
    "yamaha r15": 2000.0,
    "honda activa": 800.0,
    "ktm duke 390": 2800.0,
}

ADDON_DAILY_RATES = {
    "helmet": 50.0,
    "gps": 100.0,
    "insurance": 200.0,
}

def parse_booking_date(date_value: str) -> date:
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%Y/%m/%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(str(date_value).strip(), fmt).date()
        except (ValueError, TypeError):
            continue
    raise HTTPException(status_code=400, detail=f"Invalid date format: {date_value}. Use YYYY-MM-DD.")

def normalize_booking_status(value):
    val = str(value or "").strip().lower()
    if val in {"payment received", "payment_received", "confirmed"}:
        return "Confirmed"
    if val in {"pending payment", "pending_payment", "pending"}:
        return "Pending Payment"
    if val in {"active", "ongoing"}:
        return "Active"
    if val in {"cancelled", "canceled"}:
        return "Cancelled"
    if val in {"completed", "closed"}:
        return "Completed"
    return str(value or "Pending").capitalize()

def dates_overlap(start1, end1, start2, end2):
    return start1 <= end2 and start2 <= end1

async def get_vehicle_booking_conflicts(
    vehicle_id: str,
    start_date: str,
    end_date: str,
    exclude_booking_id: str | None = None,
    vehicle_type: str | None = None,
):
    new_start = parse_booking_date(start_date)
    new_end = parse_booking_date(end_date)

    id_candidates: list[str | int] = [str(vehicle_id)]
    if str(vehicle_id).isdigit():
        id_candidates.append(int(vehicle_id))

    and_clauses: list[dict] = [
        {
            "$or": [
                {"vehicle_id": {"$in": id_candidates}},
                {"vehicleId": {"$in": id_candidates}},
            ]
        }
    ]
    if vehicle_type:
        clean_type = str(vehicle_type).strip().lower()
        and_clauses.append({
            "$or": [
                {"vehicle_type": {"$regex": f"^{clean_type}$", "$options": "i"}},
                {"vehicleType": {"$regex": f"^{clean_type}$", "$options": "i"}},
            ]
        })

    query: dict = {
        "$and": and_clauses,
        "status": {"$nin": ["cancelled", "Cancelled", "rejected", "Rejected"]},
    }
    if exclude_booking_id:
        try:
            query["_id"] = {"$ne": ObjectId(exclude_booking_id)}
        except Exception:
            pass

    existing_bookings = await bookings_collection.find(query).to_list(length=200)
    conflicts = []
    for b in existing_bookings:
        ex_start = b.get("start_date") or b.get("startDate")
        ex_end = b.get("end_date") or b.get("endDate")
        if not ex_start or not ex_end:
            continue
        try:
            parsed_start = parse_booking_date(ex_start)
            parsed_end = parse_booking_date(ex_end)
            if dates_overlap(new_start, new_end, parsed_start, parsed_end):
                conflicts.append(b)
        except Exception:
            continue
    return conflicts

def get_day_pricing_breakdown(base_price: float, start_date: str, end_date: str):
    start = parse_booking_date(start_date)
    end = parse_booking_date(end_date)
    total_days = (end - start).days + 1
    if total_days <= 0:
        raise HTTPException(status_code=400, detail="Booking duration must be at least 1 day.")

    weekend_surcharge = 0.0
    peak_surcharge = 0.0

    for offset in range(total_days):
        day = start.fromordinal(start.toordinal() + offset)
        weekday = day.weekday()
        month = day.month

        if weekday >= 5:  # Saturday / Sunday
            weekend_surcharge += base_price * 0.10

        if month in {10, 11, 12, 1, 2}:  # Oct - Feb
            peak_surcharge += base_price * 0.15

    base_subtotal = base_price * total_days
    subtotal = base_subtotal + weekend_surcharge + peak_surcharge

    return {
        "days": total_days,
        "base_subtotal": round(base_subtotal, 2),
        "weekend_surcharge": round(weekend_surcharge, 2),
        "peak_surcharge": round(peak_surcharge, 2),
        "subtotal": round(subtotal, 2),
    }

def calculate_predictive_price(base_price: float, start_date: str, end_date: str, city: str = "Delhi", vehicle_type: str = "car"):
    if base_price <= 0:
        raise HTTPException(status_code=400, detail="Base price must be greater than zero.")

    breakdown = get_day_pricing_breakdown(base_price, start_date, end_date)
    start = parse_booking_date(start_date)
    end = parse_booking_date(end_date)
    total_days = (end - start).days + 1
    weekend_days = 0
    peak_days = 0

    current_day = start
    for _ in range(total_days):
        if current_day.weekday() >= 5:
            weekend_days += 1
        if current_day.month in {10, 11, 12, 1, 2}:
            peak_days += 1
        current_day = current_day.fromordinal(current_day.toordinal() + 1)

    city_name = (city or "Delhi").strip().lower()
    city_multiplier = {
        "delhi": 1.18,
        "mumbai": 1.22,
        "bangalore": 1.2,
        "hyderabad": 1.14,
        "pune": 1.1,
        "chennai": 1.12,
        "jaipur": 1.08,
        "goa": 1.16,
    }.get(city_name, 1.05)

    vehicle_multiplier = 1.0 if str(vehicle_type).lower() == "car" else 1.08
    weekend_multiplier = 1.0 + (weekend_days / max(1, total_days)) * 0.12
    season_multiplier = 1.0 + (peak_days / max(1, total_days)) * 0.18
    demand_multiplier = city_multiplier * vehicle_multiplier * weekend_multiplier * season_multiplier

    recommended_rate_per_day = round(base_price * demand_multiplier, 2)
    recommended_total = round(breakdown["subtotal"] * demand_multiplier, 2)
    adjustment_percent = round(((demand_multiplier - 1) * 100), 2)

    if adjustment_percent > 18:
        forecast_label = "High demand"
    elif adjustment_percent > 8:
        forecast_label = "Moderate surge"
    else:
        forecast_label = "Standard pricing"

    return {
        "base_price": base_price,
        "recommended_rate_per_day": recommended_rate_per_day,
        "total_days": total_days,
        "weekend_days": weekend_days,
        "peak_days": peak_days,
        "subtotal": breakdown["subtotal"],
        "recommended_total": recommended_total,
        "demand_multiplier": round(demand_multiplier, 2),
        "adjustment_percent": adjustment_percent,
        "forecast_label": forecast_label,
        "city": city.title(),
        "breakdown": breakdown,
    }

async def recalculate_booking_price(
    vehicle_id: str,
    vehicle_name: str,
    vehicle_type: str,
    start_date: str,
    end_date: str,
    addons: dict | None = None,
    promo_code: str | None = None,
    fallback_rate: float | None = None
) -> dict:
    """Recalculate booking price entirely on the server to prevent client-side tampering."""
    # 1. Determine vehicle base daily rate
    base_rate = None
    vehicle_doc = None

    try:
        if ObjectId.is_valid(str(vehicle_id)):
            vehicle_doc = await vehicles_collection.find_one({"_id": ObjectId(str(vehicle_id))})
    except Exception:
        pass

    if not vehicle_doc:
        try:
            vehicle_doc = await vehicles_collection.find_one({
                "name": {"$regex": f"^{vehicle_name}$", "$options": "i"}
            })
            if not vehicle_doc:
                id_candidates_lookup: list[str | int] = [str(vehicle_id)]
                if str(vehicle_id).isdigit():
                    id_candidates_lookup.append(int(vehicle_id))
                type_filter = (
                    {"type": {"$regex": f"^{str(vehicle_type).strip()}$", "$options": "i"}}
                    if vehicle_type
                    else {}
                )
                vehicle_doc = await vehicles_collection.find_one({
                    "$or": [
                        {"id": {"$in": id_candidates_lookup}},
                    ],
                    **type_filter,
                })
        except Exception:
            vehicle_doc = None

    if vehicle_doc:
        rate = vehicle_doc.get("price_per_day") or vehicle_doc.get("price")
        if rate is not None:
            try:
                base_rate = float(str(rate).replace("Rs", "").replace("/day", "").replace(",", "").strip())
            except ValueError:
                pass

    if base_rate is None or base_rate <= 0:
        clean_name = str(vehicle_name).strip().lower()
        if clean_name in FALLBACK_CATALOG:
            base_rate = FALLBACK_CATALOG[clean_name]
        elif fallback_rate and fallback_rate > 0:
            base_rate = float(fallback_rate)
        else:
            base_rate = 3000.0 if str(vehicle_type).lower() == "car" else 1500.0

    # 2. Compute date breakdown
    breakdown = get_day_pricing_breakdown(base_rate, start_date, end_date)
    days = breakdown["days"]

    # 3. Add-ons
    addons_cost = 0.0
    if addons and isinstance(addons, dict):
        for addon_key, addon_enabled in addons.items():
            if addon_enabled and addon_key in ADDON_DAILY_RATES:
                addons_cost += ADDON_DAILY_RATES[addon_key] * days

    subtotal = breakdown["subtotal"] + addons_cost

    # 4. Promo validation from DB
    discount_amount = 0.0
    discount_percent = 0.0
    if promo_code:
        code = str(promo_code).strip().upper()
        promo = None
        try:
            promo = await promos_collection.find_one({"code": code})
        except Exception:
            pass

        # If DB is not connected, check standard promos
        if not promo:
            fallback_promos = {"FESTIVAL20": 20.0, "WELCOME10": 10.0, "SUMMER15": 15.0}
            if code in fallback_promos:
                discount_percent = fallback_promos[code]
        else:
            discount_percent = float(promo.get("discount_percentage") or promo.get("discount_percent") or 0)

        if discount_percent > 0:
            discount_amount = round(subtotal * (discount_percent / 100), 2)

    total_price = max(0.0, round(subtotal - discount_amount, 2))

    return {
        "rate_per_day": base_rate,
        "total_days": days,
        "base_subtotal": breakdown["base_subtotal"],
        "weekend_surcharge": breakdown["weekend_surcharge"],
        "peak_surcharge": breakdown["peak_surcharge"],
        "addons_cost": round(addons_cost, 2),
        "discount_percent": discount_percent,
        "discount_amount": discount_amount,
        "subtotal": round(subtotal, 2),
        "total_price": total_price,
    }
