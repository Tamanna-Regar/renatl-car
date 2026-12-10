"""
Secure admin account setup / password reset script.
Usage:
  python reset_admin.py
  python reset_admin.py --username <name> --email <email> --password <password>
Or set ADMIN_USERNAME, ADMIN_EMAIL, and ADMIN_PASSWORD in server/.env or environment.
"""
import argparse
import asyncio
import getpass
from motor.motor_asyncio import AsyncIOMotorClient
from auth_utils import hash_password, verify_password
from config import ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_USERNAME, DB_NAME, MONGO_URI


async def reset_admin(username: str, email: str, new_password: str):
    if len(new_password) < 8:
        raise ValueError("Password must be at least 8 characters long.")

    client = AsyncIOMotorClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    db = client[DB_NAME]
    admins = db["admins"]

    hashed = hash_password(new_password)
    await admins.update_one(
        {"username": username},
        {
            "$set": {
                "username": username,
                "email": email.strip().lower(),
                "password": hashed,
                "role": "admin",
            }
        },
        upsert=True,
    )

    admin = await admins.find_one({"username": username})
    ok = bool(admin and verify_password(new_password, str(admin.get("password", ""))))
    print(f"Admin account '{username}' ({email}) updated. Verification: {'PASS' if ok else 'FAIL'}")
    client.close()


def main():
    parser = argparse.ArgumentParser(description="Create or reset the admin account securely.")
    parser.add_argument("--username", default=ADMIN_USERNAME, help="Admin username")
    parser.add_argument("--email", default=ADMIN_EMAIL, help="Admin email")
    parser.add_argument("--password", default="", help="Admin password (min 8 chars)")
    args = parser.parse_args()

    password = (args.password or ADMIN_PASSWORD).strip()
    if not password:
        password = getpass.getpass("Enter new admin password (min 8 chars): ").strip()

    asyncio.run(reset_admin(args.username.strip(), args.email.strip(), password))


if __name__ == "__main__":
    main()
