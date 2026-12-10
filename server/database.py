from motor.motor_asyncio import AsyncIOMotorClient
from config import ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_USERNAME, MONGO_URI, DB_NAME

client = AsyncIOMotorClient(MONGO_URI, serverSelectionTimeoutMS=5000)
db = client[DB_NAME]

# Collections
admins_collection = db["admins"]
users_collection = db["users"]
otp_collection = db["otp_verifications"]
vehicles_collection = db["vehicles"]
bookings_collection = db["bookings"]
inspection_collection = db["booking_inspections"]
reviews_collection = db["reviews"]
promos_collection = db["promos"]
marketplace_collection = db["marketplace_listings"]
telemetry_collection = db["vehicle_telemetry"]
telemetry_history_collection = db["vehicle_telemetry_history"]
incidents_collection = db["fleet_incidents"]
maintenance_collection = db["maintenance_work_orders"]
trip_events_collection = db["trip_events"]
damage_collection = db["damage_reports"]
wallet_collection = db["wallets"]
corporate_bookings_collection = db["corporate_bookings"]

DEFAULT_PROMOS = [
    {"code": "FESTIVAL20", "discount_percentage": 20, "discount_percent": 20, "description": "Festival 20% Discount"},
    {"code": "WELCOME10", "discount_percentage": 10, "discount_percent": 10, "description": "Welcome 10% Discount"},
    {"code": "SUMMER15", "discount_percentage": 15, "discount_percent": 15, "description": "Summer 15% Discount"},
]

async def seed_initial_data():
    """Ensure essential promos, admin user, and indexes exist in MongoDB."""
    try:
        promo_count = await promos_collection.count_documents({})
        if promo_count == 0:
            for promo in DEFAULT_PROMOS:
                await promos_collection.update_one(
                    {"code": promo["code"]},
                    {"$set": promo},
                    upsert=True
                )
        
        # Bootstrap initial admin account only when none exists and ADMIN_PASSWORD is configured
        from auth_utils import hash_password
        admin_count = await admins_collection.count_documents({})
        if admin_count == 0:
            if len(ADMIN_PASSWORD) >= 8:
                await admins_collection.insert_one({
                    "username": ADMIN_USERNAME,
                    "password": hash_password(ADMIN_PASSWORD),
                    "email": ADMIN_EMAIL,
                    "role": "admin"
                })
            else:
                print(
                    "Admin bootstrap notice: No admin account exists yet. "
                    "Set ADMIN_PASSWORD (min 8 chars) in server/.env or run 'python reset_admin.py'."
                )
    except Exception as e:
        print(f"Database seed notice: {e}")