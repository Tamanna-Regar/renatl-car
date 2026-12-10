import asyncio
from datetime import datetime, timedelta
from email.message import EmailMessage
import os
from pathlib import Path
import re
import secrets
import smtplib
from uuid import uuid4
from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile
from pydantic import BaseModel
from database import admins_collection, otp_collection, users_collection
from auth_utils import (
    hash_password,
    verify_password,
    create_access_token,
    verify_access_token,
    require_admin,
    require_user_ownership,
)
from config import (
    OTP_EXPIRY_MINUTES,
    SMTP_FROM_EMAIL,
    SMTP_HOST,
    SMTP_PASSWORD,
    SMTP_PORT,
    SMTP_USER,
    UPLOAD_DIR,
)

router = APIRouter(tags=["auth"])

class AdminLogin(BaseModel):
    username: str
    password: str


class AdminPasswordChange(BaseModel):
    current_password: str
    new_password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserModel(BaseModel):
    name: str
    email: str
    phone: str
    licenseNo: str
    password: str
    otp: str | None = None


class OtpSendRequest(BaseModel):
    email: str
    name: str = ""


class OtpVerifyRequest(BaseModel):
    email: str
    otp: str

class UserVerificationModel(BaseModel):
    documentUrl: str | None = None
    verificationStatus: str | None = None
    name: str | None = None
    phone: str | None = None
    address: str | None = None


@router.get("/api/auth/me")
async def get_current_user(authorization: str | None = Header(default=None)):
    return {"success": True, "identity": verify_access_token(authorization)}


@router.post("/api/admin/login")
async def admin_login(data: AdminLogin):
    identifier = data.username.strip()
    admin = await admins_collection.find_one({
        "$or": [
            {"username": identifier},
            {"email": identifier.lower()},
        ]
    })

    if admin and verify_password(data.password, str(admin.get("password", ""))):
        if not str(admin.get("password", "")).startswith("pbkdf2_sha256$"):
            await admins_collection.update_one(
                {"_id": admin["_id"]},
                {"$set": {"password": hash_password(data.password)}},
            )

        admin_username = str(admin.get("username") or identifier)
        return {
            "success": True,
            "message": "Login successful",
            "role": "admin",
            "token": create_access_token(admin_username, "admin"),
        }

    raise HTTPException(
        status_code=401,
        detail="Invalid username or password"
    )


@router.post("/api/admin/change-password")
async def change_admin_password(
    data: AdminPasswordChange,
    identity: dict = Depends(require_admin),
):
    new_password = data.new_password.strip()
    if len(new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters long.")

    admin_sub = str(identity.get("sub") or "").strip()
    admin = await admins_collection.find_one({
        "$or": [{"username": admin_sub}, {"email": admin_sub.lower()}]
    })
    if not admin:
        raise HTTPException(status_code=404, detail="Admin account not found")

    if not verify_password(data.current_password, str(admin.get("password", ""))):
        raise HTTPException(status_code=401, detail="Current password is incorrect")

    await admins_collection.update_one(
        {"_id": admin["_id"]},
        {"$set": {"password": hash_password(new_password)}},
    )
    return {"success": True, "message": "Admin password updated successfully"}


@router.post("/api/login")
async def user_login(data: UserLogin):
    email = data.email.strip().lower()
    password = data.password

    user = await users_collection.find_one({"email": email})
    if user is None:
        user = await users_collection.find_one({
            "email": {
                "$regex": f"^{email}$",
                "$options": "i"
            }
        })

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    stored_password = str(user.get("password", ""))
    if not verify_password(password, stored_password):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not stored_password.startswith("pbkdf2_sha256$"):
        await users_collection.update_one(
            {"_id": user["_id"]},
            {"$set": {"password": hash_password(password)}},
        )

    verification_status = user.get("verificationStatus") or user.get("docStatus") or "Unverified"

    return {
        "success": True,
        "message": "Login successful",
        "role": "user",
        "token": create_access_token(email, "user"),
        "user": {
            "id": str(user["_id"]),
            "name": user.get("name", ""),
            "email": user.get("email", ""),
            "phone": user.get("phone", ""),
            "licenseNo": user.get("licenseNo", ""),
            "verificationStatus": verification_status,
            "docStatus": verification_status,
            "documentUrl": user.get("documentUrl", "")
        }
    }


EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _matches_magic_bytes(suffix: str, content: bytes) -> bool:
    if suffix == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if suffix in {".jpg", ".jpeg"}:
        return content.startswith(b"\xff\xd8\xff")
    if suffix == ".webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if suffix == ".pdf":
        return content.startswith(b"%PDF-")
    return False


def _send_otp_email_sync(recipient: str, otp: str, recipient_name: str):
    msg = EmailMessage()
    msg["Subject"] = "Ride Easy Registration OTP"
    msg["From"] = SMTP_FROM_EMAIL
    msg["To"] = recipient
    greeting = f"Hi {recipient_name}," if recipient_name else "Hi,"
    msg.set_content(
        f"{greeting}\n\nYour Ride Easy verification code is: {otp}\n"
        f"This code expires in {OTP_EXPIRY_MINUTES} minutes.\n"
    )
    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as server:
        server.starttls()
        server.login(SMTP_USER, SMTP_PASSWORD)
        server.send_message(msg)


@router.post("/api/auth/send-otp")
async def send_registration_otp(payload: OtpSendRequest):
    email = payload.email.strip().lower()
    if not EMAIL_REGEX.match(email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    existing_user = await users_collection.find_one({
        "email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}
    })
    if existing_user:
        raise HTTPException(status_code=400, detail="User with this email already exists")

    otp = f"{secrets.randbelow(900000) + 100000}"
    expires_at = (datetime.utcnow() + timedelta(minutes=OTP_EXPIRY_MINUTES)).isoformat()

    await otp_collection.update_one(
        {"email": email},
        {
            "$set": {
                "email": email,
                "otp_hash": hash_password(otp),
                "expires_at": expires_at,
                "verified": False,
                "attempts": 0,
                "updated_at": datetime.utcnow().isoformat(),
            }
        },
        upsert=True,
    )

    if SMTP_HOST and SMTP_USER and SMTP_PASSWORD:
        try:
            await asyncio.to_thread(_send_otp_email_sync, email, otp, payload.name.strip())
        except Exception as exc:
            raise HTTPException(status_code=500, detail="Unable to send verification OTP email.") from exc
        return {
            "success": True,
            "message": f"OTP sent to {email}. Valid for {OTP_EXPIRY_MINUTES} minutes.",
            "delivery": "email",
            "expires_in_minutes": OTP_EXPIRY_MINUTES,
        }

    return {
        "success": True,
        "message": f"OTP generated for {email}. Valid for {OTP_EXPIRY_MINUTES} minutes.",
        "delivery": "dev_preview",
        "dev_otp": otp,
        "expires_in_minutes": OTP_EXPIRY_MINUTES,
    }


@router.post("/api/auth/verify-otp")
async def verify_registration_otp(payload: OtpVerifyRequest):
    email = payload.email.strip().lower()
    otp = payload.otp.strip()
    if not EMAIL_REGEX.match(email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if not otp or len(otp) != 6 or not otp.isdigit():
        raise HTTPException(status_code=400, detail="Please enter a valid 6-digit OTP.")

    record = await otp_collection.find_one({"email": email})
    if not record:
        raise HTTPException(status_code=400, detail="No OTP found for this email. Please request a new OTP.")

    if int(record.get("attempts", 0) or 0) >= 5:
        raise HTTPException(status_code=429, detail="Too many incorrect OTP attempts. Please request a new OTP.")

    try:
        expires_at = datetime.fromisoformat(str(record.get("expires_at", "")))
    except ValueError:
        expires_at = datetime.min

    if datetime.utcnow() > expires_at:
        raise HTTPException(status_code=400, detail="OTP has expired. Please request a new OTP.")

    if not verify_password(otp, str(record.get("otp_hash", ""))):
        await otp_collection.update_one({"email": email}, {"$inc": {"attempts": 1}})
        raise HTTPException(status_code=400, detail="Invalid OTP code.")

    await otp_collection.update_one(
        {"email": email},
        {"$set": {"verified": True, "verified_at": datetime.utcnow().isoformat()}},
    )
    return {"success": True, "message": "Email OTP verified successfully.", "verified": True}


@router.post("/api/register")
async def register_user(user: UserModel):
    name = user.name.strip()
    email = user.email.strip().lower()
    phone = user.phone.strip()
    license_no = user.licenseNo.strip()
    password = user.password

    if len(name) < 2:
        raise HTTPException(status_code=400, detail="Please enter a valid full name.")
    if not EMAIL_REGEX.match(email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    digits_only = re.sub(r"\D", "", phone)
    if len(digits_only) < 10:
        raise HTTPException(status_code=400, detail="Phone number must contain at least 10 digits.")
    if len(license_no) < 4:
        raise HTTPException(status_code=400, detail="Please provide a valid driver license number.")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long.")

    existing_user = await users_collection.find_one({
        "email": {
            "$regex": f"^{re.escape(email)}$",
            "$options": "i"
        }
    })

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="User with this email already exists"
        )

    otp_record = await otp_collection.find_one({"email": email})
    if not otp_record:
        raise HTTPException(status_code=400, detail="Please verify your email with an OTP before registering.")

    try:
        otp_expires_at = datetime.fromisoformat(str(otp_record.get("expires_at", "")))
    except ValueError:
        otp_expires_at = datetime.min
    if datetime.utcnow() > otp_expires_at:
        raise HTTPException(status_code=400, detail="OTP has expired. Please request and verify a new OTP.")

    otp_is_verified = bool(otp_record.get("verified"))
    if not otp_is_verified and user.otp:
        otp_is_verified = verify_password(user.otp.strip(), str(otp_record.get("otp_hash", "")))

    if not otp_is_verified:
        raise HTTPException(status_code=400, detail="Email OTP is not verified yet.")

    new_user = {
        "name": name,
        "email": email,
        "phone": phone,
        "licenseNo": license_no,
        "password": hash_password(password),
        "role": "user",
        "emailVerified": True,
        "verificationStatus": "Unverified",
        "docStatus": "Unverified",
        "documentUrl": ""
    }

    result = await users_collection.insert_one(new_user)
    await otp_collection.delete_many({"email": email})

    return {
        "success": True,
        "message": "Registration successful",
        "user_id": str(result.inserted_id)
    }


@router.post("/api/uploads")
async def upload_document(
    file: UploadFile = File(...),
    authorization: str | None = Header(default=None),
):
    verify_access_token(authorization)
    filename = file.filename or "upload.bin"
    suffix = Path(filename).suffix.lower()
    allowed_suffixes = {".png", ".jpg", ".jpeg", ".webp", ".pdf"}
    if suffix not in allowed_suffixes:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, JPEG, WEBP, and PDF files are allowed.")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Maximum allowed size is 10MB.")
    if not _matches_magic_bytes(suffix, content):
        raise HTTPException(
            status_code=400,
            detail="File content does not match the declared image or PDF format.",
        )

    stored_name = f"{uuid4().hex}{suffix}"
    target_path = UPLOAD_DIR / stored_name
    target_path.write_bytes(content)
    return {
        "success": True,
        "url": f"/uploads/{stored_name}",
        "filename": stored_name,
    }


@router.get("/api/users/{user_identifier}/verification")
async def get_user_verification(
    user_identifier: str,
    identity: dict = Depends(require_user_ownership),
):
    clean_id = user_identifier.strip().lower()
    user = await users_collection.find_one({
        "$or": [
            {"email": clean_id},
            {"email": {"$regex": f"^{clean_id}$", "$options": "i"}}
        ]
    })
    if not user:
        return {
            "success": True,
            "verificationStatus": "Unverified",
            "documentUrl": ""
        }
    status = user.get("verificationStatus") or user.get("docStatus") or "Unverified"
    return {
        "success": True,
        "verificationStatus": status,
        "docStatus": status,
        "documentUrl": user.get("documentUrl", ""),
        "name": user.get("name", ""),
        "phone": user.get("phone", ""),
        "address": user.get("address", ""),
    }


@router.put("/api/users/{user_identifier}/verification")
async def save_user_verification(
    user_identifier: str,
    data: UserVerificationModel,
    identity: dict = Depends(require_user_ownership),
):
    clean_id = user_identifier.strip().lower()
    status = data.verificationStatus or "Pending"
    doc_url = data.documentUrl or ""
    update_data = {
        "verificationStatus": status,
        "docStatus": status
    }
    if doc_url:
        update_data["documentUrl"] = doc_url
    if data.name is not None and data.name.strip():
        update_data["name"] = data.name.strip()
    if data.phone is not None and data.phone.strip():
        update_data["phone"] = data.phone.strip()
    if data.address is not None:
        update_data["address"] = data.address.strip()

    res = await users_collection.update_one(
        {
            "$or": [
                {"email": clean_id},
                {"email": {"$regex": f"^{clean_id}$", "$options": "i"}}
            ]
        },
        {"$set": update_data}
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"success": True, "message": "Verification status updated", "status": status}
