from datetime import datetime
from fastapi import HTTPException
from database import bookings_collection, wallet_collection


async def get_loyalty_tier_info(email: str) -> dict:
    clean_email = (email or "").strip().lower()
    wallet = await wallet_collection.find_one({"email": clean_email}, {"_id": 0}) or {}
    completed = await bookings_collection.count_documents({
        "$or": [{"user_email": clean_email}, {"userEmail": clean_email}],
        "status": {"$in": ["Confirmed", "confirmed", "Completed", "completed"]},
    })
    points = int(wallet.get("points", 0) or 0)
    if completed >= 10 or points >= 2000:
        tier, next_target, multiplier = "Platinum", 0, 2.0
    elif completed >= 5 or points >= 750:
        tier, next_target, multiplier = "Gold", 10, 1.5
    elif completed >= 2 or points >= 250:
        tier, next_target, multiplier = "Silver", 5, 1.25
    else:
        tier, next_target, multiplier = "Explorer", 2, 1.0

    benefit_map = {
        "Explorer": "Earn standard points on completed car and bike rentals.",
        "Silver": "25% bonus points and priority support.",
        "Gold": "50% bonus points and early access to vehicle offers.",
        "Platinum": "2x points and priority vehicle upgrades.",
    }

    return {
        "tier": tier,
        "completed_bookings": completed,
        "points": points,
        "points_multiplier": multiplier,
        "next_tier_booking_target": next_target,
        "benefits": benefit_map[tier],
    }


async def credit_wallet_points(
    email: str,
    base_points: int,
    reason: str,
    reference_id: str | None = None,
    apply_multiplier: bool = True,
) -> dict:
    clean_email = (email or "").strip().lower()
    if not clean_email or clean_email == "guest@gmail.com" or base_points <= 0:
        return {"credited": False, "points": 0}

    if reference_id:
        already_credited = await wallet_collection.find_one({
            "email": clean_email,
            "history.reference_id": reference_id,
        })
        if already_credited:
            return {"credited": False, "points": 0, "reason": "already_credited"}

    multiplier = 1.0
    if apply_multiplier:
        tier_info = await get_loyalty_tier_info(clean_email)
        multiplier = float(tier_info.get("points_multiplier", 1.0))

    earned_points = max(1, int(round(base_points * multiplier)))
    entry = {
        "type": "credit",
        "points": earned_points,
        "reason": reason,
        "date": datetime.utcnow().isoformat(),
    }
    if reference_id:
        entry["reference_id"] = reference_id

    existing = await wallet_collection.find_one({"email": clean_email})
    if existing:
        await wallet_collection.update_one(
            {"email": clean_email},
            {"$inc": {"points": earned_points}, "$push": {"history": entry}},
        )
    else:
        await wallet_collection.insert_one({
            "email": clean_email,
            "points": earned_points,
            "history": [entry],
        })

    return {"credited": True, "points": earned_points}


async def redeem_wallet_points(email: str, points: int, reason: str = "Points redeemed") -> int:
    clean_email = (email or "").strip().lower()
    if not clean_email or points <= 0:
        raise HTTPException(status_code=400, detail="Invalid wallet points amount")

    entry = {
        "type": "debit",
        "points": points,
        "reason": reason,
        "date": datetime.utcnow().isoformat(),
    }
    res = await wallet_collection.update_one(
        {"email": clean_email, "points": {"$gte": points}},
        {"$inc": {"points": -points}, "$push": {"history": entry}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=400, detail="Insufficient points")
    return points
