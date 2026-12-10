import os
from datetime import datetime
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from bson import ObjectId
import stripe

from config import STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
from database import (
    bookings_collection,
    vehicles_collection,
    promos_collection,
    wallet_collection,
    DEFAULT_PROMOS,
)
from auth_utils import require_user_ownership, verify_access_token
from wallet_utils import (
    get_loyalty_tier_info,
    credit_wallet_points,
    redeem_wallet_points,
)
from pricing_utils import (
    parse_booking_date,
    normalize_booking_status,
    get_day_pricing_breakdown,
    calculate_predictive_price,
)

if STRIPE_SECRET_KEY:
    stripe.api_key = STRIPE_SECRET_KEY

router = APIRouter(tags=["payments"])


# ── MODELS ───────────────────────────────────────────────────────

class PaymentIntentModel(BaseModel):
    booking_id: str
    amount: float
    currency: str = "inr"
    email: str = ""
    security_deposit: float = 0.0
    wallet_points_used: int = 0

class PaymentUpdateModel(BaseModel):
    payment_status: str
    booking_status: str
    payment_id: str
    paid_at: str
    wallet_points_used: int = 0

class PromoModel(BaseModel):
    code: str

class DynamicPricingRequest(BaseModel):
    vehicle_id: str
    vehicle_type: str = "car"
    start_date: str
    end_date: str
    base_price: float
    promo_code: str | None = None

class PredictivePricingRequest(BaseModel):
    vehicle_id: str
    vehicle_type: str = "car"
    start_date: str
    end_date: str
    base_price: float
    city: str = "Delhi"

class WalletCreditModel(BaseModel):
    points: int
    reason: str = "Booking completed"

class WalletRedeemModel(BaseModel):
    points: int


def _assert_booking_owner(booking: dict, identity: dict) -> str:
    booking_email = str(booking.get("user_email") or booking.get("userEmail") or "").strip().lower()
    if identity.get("role") != "admin":
        token_sub = str(identity.get("sub") or "").strip().lower()
        if not booking_email or token_sub != booking_email:
            raise HTTPException(
                status_code=403,
                detail="Access denied: You can only manage payments for your own booking.",
            )
    return booking_email


def _extract_stripe_metadata(obj, key: str, default=None):
    """Read metadata safely from either a StripeObject (SDK v15+) or a plain dict."""
    metadata = getattr(obj, "metadata", None)
    if metadata is None and isinstance(obj, dict):
        metadata = obj.get("metadata")
    if metadata is None:
        return default
    if hasattr(metadata, "to_dict"):
        metadata = metadata.to_dict()
    if isinstance(metadata, dict):
        return metadata.get(key, default)
    return getattr(metadata, key, default)


# ── STRIPE PAYMENT INTENTS & WEBHOOKS ────────────────────────────

@router.post("/api/create-payment-intent")
async def create_payment_intent(
    payment: PaymentIntentModel,
    authorization: str | None = Header(default=None),
):
    identity = verify_access_token(authorization)

    try:
        booking_object_id = ObjectId(payment.booking_id)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid booking ID") from exc

    booking = await bookings_collection.find_one({"_id": booking_object_id})
    if booking is None:
        raise HTTPException(status_code=404, detail="Booking not found")

    booking_email = _assert_booking_owner(booking, identity)

    booking_status = normalize_booking_status(booking.get("status") or booking.get("bookingStatus") or "Pending")
    if booking_status in {"Cancelled", "Rejected"}:
        raise HTTPException(status_code=400, detail=f"Cannot create payment for a {booking_status.lower()} booking.")
    if str(booking.get("paymentStatus") or "").strip().lower() == "paid":
        raise HTTPException(status_code=400, detail="Booking is already paid.")

    base_total = float(
        booking.get("original_total_price")
        or booking.get("total_price")
        or booking.get("totalPrice")
        or 0
    )
    if base_total <= 0:
        raise HTTPException(status_code=400, detail="Invalid server booking total.")

    wallet_points_to_use = max(0, int(payment.wallet_points_used or 0))
    if wallet_points_to_use > 0:
        wallet = await wallet_collection.find_one({"email": booking_email})
        available_points = int(wallet.get("points", 0) or 0) if wallet else 0
        if available_points < wallet_points_to_use:
            raise HTTPException(status_code=400, detail="Insufficient wallet points")
        max_discount = max(0, int(base_total) - 1)
        if wallet_points_to_use > max_discount:
            raise HTTPException(status_code=400, detail="Wallet redemption exceeds maximum payable discount.")
        payable_amount = max(1.0, round(base_total - wallet_points_to_use, 2))
    else:
        payable_amount = round(base_total, 2)

    if payment.amount <= 0:
        raise HTTPException(status_code=400, detail="Invalid payment amount")
    if abs(float(payment.amount) - payable_amount) > 1.0:
        raise HTTPException(
            status_code=400,
            detail="Payable amount mismatch with server calculation.",
        )

    amount_paise = int(round(payable_amount * 100))

    try:
        if STRIPE_SECRET_KEY:
            intent = stripe.PaymentIntent.create(
                amount=amount_paise,
                currency=payment.currency.lower(),
                receipt_email=booking_email or (payment.email if payment.email else None),
                metadata={
                    "booking_id": payment.booking_id,
                    "vehicle_name": str(booking.get("vehicle_name", "")),
                    "user_email": booking_email,
                }
            )
            intent_id = intent.id
            client_secret = intent.client_secret
        else:
            # Fallback mock intent when running offline / without Stripe keys
            intent_id = f"pi_mock_{payment.booking_id}"
            client_secret = f"pi_mock_secret_{payment.booking_id}"
    except Exception as e:
        print("STRIPE ERROR:", str(e))
        raise HTTPException(status_code=500, detail="Unable to create Stripe payment")

    await bookings_collection.update_one(
        {"_id": booking_object_id},
        {
            "$set": {
                "stripePaymentIntentId": intent_id,
                "paymentStatus": "Pending",
                "original_total_price": base_total,
                "expectedPayableAmount": payable_amount,
                "pendingWalletPointsUsed": wallet_points_to_use,
                "securityDeposit": round(max(0, payment.security_deposit), 2),
                "depositStatus": "authorized" if payment.security_deposit > 0 else "not_required",
                "ledger": [{
                    "type": "rental_charge",
                    "amount": payable_amount,
                    "status": "pending",
                    "created_at": datetime.utcnow().isoformat(),
                }]
            }
        }
    )

    return {
        "success": True,
        "client_secret": client_secret,
        "payment_intent_id": intent_id,
        "payable_amount": payable_amount,
    }


@router.post("/api/stripe/webhook")
async def stripe_webhook(request: Request):
    if not STRIPE_WEBHOOK_SECRET:
        raise HTTPException(status_code=503, detail="Stripe webhook secret is not configured.")

    payload = await request.body()
    signature = request.headers.get("stripe-signature", "")
    try:
        event = stripe.Webhook.construct_event(payload, signature, STRIPE_WEBHOOK_SECRET)
    except (ValueError, stripe.error.SignatureVerificationError) as exc:
        raise HTTPException(status_code=400, detail="Invalid Stripe webhook signature.") from exc

    if event["type"] == "payment_intent.succeeded":
        intent = event["data"]["object"]
        booking_id = _extract_stripe_metadata(intent, "booking_id")
        intent_id = getattr(intent, "id", None) or (intent.get("id") if isinstance(intent, dict) else None)
        if booking_id:
            try:
                await bookings_collection.update_one(
                    {"_id": ObjectId(booking_id)},
                    {"$set": {"paymentStatus": "Paid", "paymentId": intent_id, "paidAt": datetime.utcnow().isoformat()}},
                )
            except Exception:
                pass

    return {"received": True}


@router.get("/api/bookings/{booking_id}/deposit-ledger")
async def get_deposit_ledger(
    booking_id: str,
    authorization: str | None = Header(default=None),
):
    identity = verify_access_token(authorization)
    try:
        booking = await bookings_collection.find_one({"_id": ObjectId(booking_id)}, {"_id": 0})
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid booking ID") from exc
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    _assert_booking_owner(booking, identity)
    return {
        "success": True,
        "security_deposit": booking.get("securityDeposit", 0),
        "deposit_status": booking.get("depositStatus", "not_required"),
        "ledger": booking.get("ledger", []),
    }


@router.put("/api/bookings/{booking_id}/payment")
async def update_booking_payment(
    booking_id: str,
    payment: PaymentUpdateModel,
    authorization: str | None = Header(default=None),
):
    identity = verify_access_token(authorization)
    try:
        booking_object_id = ObjectId(booking_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid booking ID")

    current_booking = await bookings_collection.find_one({"_id": booking_object_id})
    if current_booking is None:
        raise HTTPException(status_code=404, detail="Booking not found")

    user_email = _assert_booking_owner(current_booking, identity)

    normalized_payment_status = normalize_booking_status(payment.payment_status)
    normalized_booking_status = normalize_booking_status(payment.booking_status)

    if normalized_payment_status != "Paid":
        if normalized_booking_status in {"Payment Received", "Confirmed", "Active", "Completed"}:
            raise HTTPException(
                status_code=400,
                detail="Cannot confirm booking when payment has not succeeded.",
            )
        failed_status = "Failed" if str(payment.payment_status or "").strip().lower() in {"failed", "declined", "error", "canceled", "cancelled"} else normalized_payment_status
        await bookings_collection.update_one(
            {"_id": booking_object_id},
            {
                "$set": {
                    "paymentStatus": failed_status,
                    "bookingStatus": "Pending Payment",
                    "status": "Pending Payment",
                    "paymentId": payment.payment_id,
                    "lastPaymentAttemptAt": payment.paid_at,
                }
            },
        )
        return {
            "success": True,
            "message": "Payment was not completed; booking remains Pending Payment.",
            "booking_id": booking_id,
            "paymentStatus": failed_status,
            "bookingStatus": "Pending Payment",
            "status": "Pending Payment",
            "paymentId": payment.payment_id,
            "points_earned": 0,
        }

    if STRIPE_SECRET_KEY and payment.payment_id and not str(payment.payment_id).startswith("pi_mock_"):
        try:
            intent = stripe.PaymentIntent.retrieve(payment.payment_id)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Unable to verify Stripe payment intent.") from exc
        if getattr(intent, "status", None) != "succeeded":
            raise HTTPException(status_code=400, detail="Stripe payment has not succeeded.")
        intent_booking_id = _extract_stripe_metadata(intent, "booking_id")
        if intent_booking_id and str(intent_booking_id) != str(booking_id):
            raise HTTPException(status_code=403, detail="Payment intent does not belong to this booking.")

    if normalized_booking_status == "Payment Received":
        final_status = "Payment Received"
    elif normalized_booking_status in {"Confirmed", "Active", "Completed"}:
        final_status = normalized_booking_status
    else:
        final_status = "Payment Received"

    vehicle_name = current_booking.get("vehicle_name") or current_booking.get("vehicleName") or "Vehicle"
    wallet_points_used = max(0, int(payment.wallet_points_used or 0))
    original_total = float(
        current_booking.get("original_total_price")
        or current_booking.get("total_price")
        or current_booking.get("totalPrice")
        or 0
    )

    update_fields = {
        "paymentStatus": "Paid",
        "bookingStatus": final_status,
        "status": final_status,
        "paymentId": payment.payment_id,
        "paidAt": payment.paid_at,
        "original_total_price": original_total,
    }

    if wallet_points_used > 0 and not current_booking.get("walletPointsUsed"):
        max_discount = max(0, int(original_total) - 1) if original_total > 0 else wallet_points_used
        if wallet_points_used > max_discount:
            raise HTTPException(status_code=400, detail="Wallet redemption exceeds maximum payable discount.")
        await redeem_wallet_points(
            user_email,
            wallet_points_used,
            reason=f"Booking checkout discount ({vehicle_name})",
        )
        discounted_total = max(1.0, round(original_total - wallet_points_used, 2)) if original_total > 0 else original_total
        update_fields["walletPointsUsed"] = wallet_points_used
        update_fields["walletDiscount"] = wallet_points_used
        update_fields["total_price"] = discounted_total

    result = await bookings_collection.update_one(
        {"_id": booking_object_id},
        {"$set": update_fields}
    )

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Booking not found")

    booking = await bookings_collection.find_one({"_id": booking_object_id})
    if booking and vehicle_name:
        await vehicles_collection.update_one(
            {"$or": [{"name": vehicle_name}, {"id": str(booking.get("vehicle_id") or "")}]},
            {"$set": {"status": "booked", "isBooked": True}}
        )

    reward_result = {"credited": False, "points": 0}
    if user_email:
        reward_result = await credit_wallet_points(
            user_email,
            100,
            f"Booking payment ({vehicle_name})",
            reference_id=f"booking_reward_{booking_id}",
        )

    return {
        "success": True,
        "message": "Payment status updated successfully",
        "booking_id": booking_id,
        "paymentStatus": "Paid",
        "bookingStatus": final_status,
        "status": final_status,
        "paymentId": payment.payment_id,
        "paidAt": payment.paid_at,
        "points_earned": reward_result.get("points", 0),
    }


# ── PRICING CALCULATIONS ─────────────────────────────────────────

@router.post("/api/pricing/calculate")
async def calculate_dynamic_pricing(payload: DynamicPricingRequest):
    if payload.base_price <= 0:
        raise HTTPException(status_code=400, detail="Base price must be greater than zero.")

    breakdown = get_day_pricing_breakdown(payload.base_price, payload.start_date, payload.end_date)
    discount_percent = 0.0

    if payload.promo_code:
        code = payload.promo_code.strip().upper()
        promo = await promos_collection.find_one({"code": code})
        if promo:
            discount_percent = float(promo.get("discount_percentage") or promo.get("discount_percent") or 0)

    total_after_discount = breakdown["subtotal"] * (1 - (discount_percent / 100))

    return {
        "success": True,
        "days": breakdown["days"],
        "base_subtotal": breakdown["base_subtotal"],
        "weekend_surcharge": breakdown["weekend_surcharge"],
        "peak_surcharge": breakdown["peak_surcharge"],
        "subtotal": breakdown["subtotal"],
        "discount_percent": discount_percent,
        "discount_amount": round(breakdown["subtotal"] * (discount_percent / 100), 2),
        "total_price": round(total_after_discount, 2),
    }


@router.post("/api/pricing/predictive")
async def calculate_predictive_pricing(payload: PredictivePricingRequest):
    if not payload.start_date or not payload.end_date:
        raise HTTPException(status_code=400, detail="Start date and end date are required.")

    if parse_booking_date(payload.start_date) > parse_booking_date(payload.end_date):
        raise HTTPException(status_code=400, detail="End date cannot be earlier than start date.")

    result = calculate_predictive_price(
        base_price=payload.base_price,
        start_date=payload.start_date,
        end_date=payload.end_date,
        city=payload.city,
        vehicle_type=payload.vehicle_type,
    )

    return {
        "success": True,
        **result,
    }


# ── PROMO CODE VALIDATION (SINGLE DATABASE COLLECTION SOURCE) ───

@router.post("/api/promo/validate")
async def validate_promo(promo: PromoModel):
    code = promo.code.strip().upper()
    found = await promos_collection.find_one({"code": code})

    # If database not yet seeded with this default promo, seed and return
    if not found:
        for dp in DEFAULT_PROMOS:
            if dp["code"] == code:
                await promos_collection.update_one({"code": code}, {"$set": dp}, upsert=True)
                found = dp
                break

    if not found:
        raise HTTPException(status_code=400, detail="Invalid promo code")

    discount = float(found.get("discount_percentage") or found.get("discount_percent") or 0)
    return {
        "success": True,
        "discount_percentage": discount,
        "code": code,
        "description": found.get("description", "")
    }


# ── WALLET & LOYALTY (OWNERSHIP PROTECTED) ───────────────────────

@router.get("/api/users/{email}/wallet")
async def get_wallet(
    email: str,
    identity: dict = Depends(require_user_ownership),
):
    clean_email = email.strip().lower()
    wallet = await wallet_collection.find_one({"email": clean_email}, {"_id": 0})
    if not wallet:
        return {"success": True, "points": 0, "history": []}
    return {
        "success": True,
        "points": wallet.get("points", 0),
        "history": wallet.get("history", [])
    }


@router.get("/api/users/{email}/loyalty")
async def get_loyalty_summary(
    email: str,
    identity: dict = Depends(require_user_ownership),
):
    info = await get_loyalty_tier_info(email)
    return {"success": True, **info}


@router.post("/api/users/{email}/wallet/credit")
async def credit_wallet(
    email: str,
    data: WalletCreditModel,
    identity: dict = Depends(require_user_ownership),
):
    result = await credit_wallet_points(email, data.points, data.reason, apply_multiplier=False)
    return {"success": True, "message": f"{result.get('points', 0)} points credited!"}


@router.post("/api/users/{email}/wallet/redeem")
async def redeem_wallet(
    email: str,
    data: WalletRedeemModel,
    identity: dict = Depends(require_user_ownership),
):
    redeemed = await redeem_wallet_points(email, data.points, reason="Points redeemed")
    return {
        "success": True,
        "message": f"{redeemed} points redeemed!",
        "discount": redeemed
    }
