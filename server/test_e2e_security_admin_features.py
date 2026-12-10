"""
End-to-end automated tests for Security/Auth/Uploads, Admin/Fleet Management, and Extra Features.
Run: python -m unittest discover -s server -p "test_*.py" -v
"""
from copy import deepcopy
from datetime import date, timedelta
import json
import os
from pathlib import Path
import sys
import unittest

os.environ["MONGO_URI"] = "mongodb://localhost:27017"
os.environ["STRIPE_SECRET_KEY"] = ""
os.environ["STRIPE_WEBHOOK_SECRET"] = ""
os.environ.setdefault("AUTH_SECRET", "test_secret_key_for_e2e_unit_tests_32chars")

from bson import ObjectId

SERVER_DIR = Path(__file__).resolve().parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

import auth_utils
import config
import database
import main
import pricing_utils
import wallet_utils
from routers import admin as admin_router
from routers import auth as auth_router
from routers import bookings as bookings_router
from routers import fleet as fleet_router
from routers import payments as payments_router
from test_e2e_booking_payment import DirectASGITestClient, FakeAsyncCollection, FakeDB, _matches_query, _run_coro_sync


class ExtendedFakeCollection(FakeAsyncCollection):
    async def delete_one(self, query: dict):
        for idx, doc in enumerate(self.docs):
            if _matches_query(doc, query):
                self.docs.pop(idx)
                return type("DeleteResult", (), {"deleted_count": 1})()
        return type("DeleteResult", (), {"deleted_count": 0})()


class _FakeUploadFile:
    def __init__(self, filename: str, content: bytes):
        self.filename = filename
        self._content = content

    async def read(self) -> bytes:
        return self._content


class SecurityAdminAndFeaturesE2ETests(unittest.TestCase):
    def setUp(self):
        self.collections = {
            "admins": ExtendedFakeCollection([
                {
                    "username": "admin",
                    "email": "admin@rideeasy.com",
                    "password": auth_utils.hash_password("AdminVault#2026"),
                    "role": "admin",
                }
            ]),
            "users": ExtendedFakeCollection(),
            "otp_verifications": ExtendedFakeCollection(),
            "vehicles": ExtendedFakeCollection([
                {"id": "1", "name": "Maruti Swift", "brand": "Maruti", "type": "car", "price_per_day": 2500, "status": "available", "isBooked": False, "odometer": 12000},
                {"id": "2", "name": "Royal Enfield Classic 350", "brand": "Royal Enfield", "type": "bike", "price_per_day": 1200, "status": "available", "isBooked": False, "odometer": 6000},
            ]),
            "bookings": ExtendedFakeCollection(),
            "booking_inspections": ExtendedFakeCollection(),
            "reviews": ExtendedFakeCollection(),
            "promos": ExtendedFakeCollection(database.DEFAULT_PROMOS),
            "marketplace_listings": ExtendedFakeCollection(),
            "vehicle_telemetry": ExtendedFakeCollection(),
            "vehicle_telemetry_history": ExtendedFakeCollection(),
            "fleet_incidents": ExtendedFakeCollection(),
            "maintenance_work_orders": ExtendedFakeCollection(),
            "trip_events": ExtendedFakeCollection(),
            "damage_reports": ExtendedFakeCollection(),
            "wallets": ExtendedFakeCollection(),
            "corporate_bookings": ExtendedFakeCollection(),
        }
        self.fake_db = FakeDB(self.collections)
        self._originals = []
        self._created_uploads: list[Path] = []

        targets = [
            (database, "db", self.fake_db),
            (database, "admins_collection", self.collections["admins"]),
            (database, "users_collection", self.collections["users"]),
            (database, "otp_collection", self.collections["otp_verifications"]),
            (database, "vehicles_collection", self.collections["vehicles"]),
            (database, "bookings_collection", self.collections["bookings"]),
            (database, "promos_collection", self.collections["promos"]),
            (database, "wallet_collection", self.collections["wallets"]),
            (auth_router, "admins_collection", self.collections["admins"]),
            (auth_router, "users_collection", self.collections["users"]),
            (auth_router, "otp_collection", self.collections["otp_verifications"]),
            (bookings_router, "bookings_collection", self.collections["bookings"]),
            (bookings_router, "vehicles_collection", self.collections["vehicles"]),
            (bookings_router, "corporate_bookings_collection", self.collections["corporate_bookings"]),
            (bookings_router, "damage_collection", self.collections["damage_reports"]),
            (bookings_router, "inspection_collection", self.collections["booking_inspections"]),
            (payments_router, "bookings_collection", self.collections["bookings"]),
            (payments_router, "vehicles_collection", self.collections["vehicles"]),
            (payments_router, "promos_collection", self.collections["promos"]),
            (payments_router, "wallet_collection", self.collections["wallets"]),
            (fleet_router, "vehicles_collection", self.collections["vehicles"]),
            (fleet_router, "bookings_collection", self.collections["bookings"]),
            (fleet_router, "telemetry_collection", self.collections["vehicle_telemetry"]),
            (fleet_router, "telemetry_history_collection", self.collections["vehicle_telemetry_history"]),
            (fleet_router, "incidents_collection", self.collections["fleet_incidents"]),
            (fleet_router, "trip_events_collection", self.collections["trip_events"]),
            (fleet_router, "marketplace_collection", self.collections["marketplace_listings"]),
            (fleet_router, "reviews_collection", self.collections["reviews"]),
            (pricing_utils, "db", self.fake_db),
            (pricing_utils, "vehicles_collection", self.collections["vehicles"]),
            (pricing_utils, "bookings_collection", self.collections["bookings"]),
            (pricing_utils, "promos_collection", self.collections["promos"]),
            (wallet_utils, "bookings_collection", self.collections["bookings"]),
            (wallet_utils, "wallet_collection", self.collections["wallets"]),
            (admin_router, "db", self.fake_db),
            (admin_router, "vehicles_collection", self.collections["vehicles"]),
            (admin_router, "maintenance_collection", self.collections["maintenance_work_orders"]),
            (admin_router, "marketplace_collection", self.collections["marketplace_listings"]),
            (admin_router, "users_collection", self.collections["users"]),
            (admin_router, "bookings_collection", self.collections["bookings"]),
            (admin_router, "damage_collection", self.collections["damage_reports"]),
        ]
        for module, attr, value in targets:
            self._originals.append((module, attr, getattr(module, attr)))
            setattr(module, attr, value)

        self.client = DirectASGITestClient(main.app)

    def tearDown(self):
        for file_path in self._created_uploads:
            if file_path.exists():
                file_path.unlink(missing_ok=True)
        for module, attr, original in reversed(self._originals):
            setattr(module, attr, original)

    def _admin_token(self) -> str:
        res = self.client.post("/api/admin/login", json={"username": "admin", "password": "AdminVault#2026"})
        self.assertEqual(res.status_code, 200, res.text)
        return res.json()["token"]

    def _register_and_login(self, email: str, name: str = "Customer One") -> str:
        otp_send = self.client.post("/api/auth/send-otp", json={"email": email, "name": name})
        self.assertEqual(otp_send.status_code, 200, otp_send.text)
        dev_otp = otp_send.json()["dev_otp"]
        otp_verify = self.client.post("/api/auth/verify-otp", json={"email": email, "otp": dev_otp})
        self.assertEqual(otp_verify.status_code, 200, otp_verify.text)

        reg = self.client.post(
            "/api/register",
            json={
                "name": name,
                "email": email,
                "phone": "9876543210",
                "licenseNo": "DL0520261234",
                "password": "UserPass#2026",
                "otp": dev_otp,
            },
        )
        self.assertEqual(reg.status_code, 200, reg.text)
        login = self.client.post("/api/login", json={"email": email, "password": "UserPass#2026"})
        self.assertEqual(login.status_code, 200, login.text)
        return login.json()["token"]

    def test_01_registration_validation_hashing_rbac_and_uploads(self):
        # Registration without OTP must be rejected
        no_otp_reg = self.client.post(
            "/api/register",
            json={"name": "No Otp", "email": "nootp@example.com", "phone": "9876543210", "licenseNo": "DL1234", "password": "UserPass1"},
        )
        self.assertEqual(no_otp_reg.status_code, 400)

        # OTP generate, wrong OTP lockout (5 tries -> 429), and expiry validation
        otp_req = self.client.post("/api/auth/send-otp", json={"email": "otpcheck@example.com", "name": "Otp Check"})
        self.assertEqual(otp_req.status_code, 200)
        for _ in range(5):
            bad_verify = self.client.post("/api/auth/verify-otp", json={"email": "otpcheck@example.com", "otp": "000000"})
            self.assertEqual(bad_verify.status_code, 400)
        locked_verify = self.client.post("/api/auth/verify-otp", json={"email": "otpcheck@example.com", "otp": otp_req.json()["dev_otp"]})
        self.assertEqual(locked_verify.status_code, 429)

        # Expired OTP rejected
        self.collections["otp_verifications"].docs[0]["expires_at"] = "2020-01-01T00:00:00"
        self.collections["otp_verifications"].docs[0]["attempts"] = 0
        expired_verify = self.client.post("/api/auth/verify-otp", json={"email": "otpcheck@example.com", "otp": otp_req.json()["dev_otp"]})
        self.assertEqual(expired_verify.status_code, 400)
        # Invalid email / short phone / short password
        bad_email = self.client.post(
            "/api/register",
            json={"name": "Ab", "email": "not-an-email", "phone": "9876543210", "licenseNo": "DL1234", "password": "UserPass1"},
        )
        self.assertEqual(bad_email.status_code, 400)

        bad_phone = self.client.post(
            "/api/register",
            json={"name": "Ab", "email": "ok@example.com", "phone": "123", "licenseNo": "DL1234", "password": "UserPass1"},
        )
        self.assertEqual(bad_phone.status_code, 400)

        bad_pw = self.client.post(
            "/api/register",
            json={"name": "Ab", "email": "ok@example.com", "phone": "9876543210", "licenseNo": "DL1234", "password": "123"},
        )
        self.assertEqual(bad_pw.status_code, 400)

        user_token = self._register_and_login("alice@example.com", "Alice")
        stored_user = self.collections["users"].docs[0]
        self.assertTrue(stored_user["password"].startswith("pbkdf2_sha256$"))

        # Customer blocked from admin endpoints (403); unauthenticated gets 401
        self.assertEqual(self.client.get("/api/admin/users").status_code, 401)
        self.assertEqual(
            self.client.get("/api/admin/users", headers={"Authorization": f"Bearer {user_token}"}).status_code,
            403,
        )

        # File upload validation (auth required + magic bytes + extension)
        with self.assertRaises(auth_router.HTTPException) as unauth_ctx:
            _run_coro_sync(auth_router.upload_document(_FakeUploadFile("kyc.png", b"\x89PNG\r\n\x1a\n123"), authorization=None))
        self.assertEqual(unauth_ctx.exception.status_code, 401)

        with self.assertRaises(auth_router.HTTPException) as bad_ext_ctx:
            _run_coro_sync(auth_router.upload_document(_FakeUploadFile("shell.exe", b"MZ\x90\x00"), authorization=f"Bearer {user_token}"))
        self.assertEqual(bad_ext_ctx.exception.status_code, 400)

        with self.assertRaises(auth_router.HTTPException) as spoof_ctx:
            _run_coro_sync(auth_router.upload_document(_FakeUploadFile("fake.png", b"<script>alert(1)</script>"), authorization=f"Bearer {user_token}"))
        self.assertEqual(spoof_ctx.exception.status_code, 400)

        ok_upload = _run_coro_sync(
            auth_router.upload_document(_FakeUploadFile("license.png", b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"), authorization=f"Bearer {user_token}")
        )
        self.assertTrue(ok_upload["success"])
        self._created_uploads.append(config.UPLOAD_DIR / ok_upload["filename"])

    def test_02_admin_vehicle_crud_kyc_maintenance_analytics_and_incidents(self):
        admin_token = self._admin_token()
        user_token = self._register_and_login("driver@example.com", "Driver One")

        # 1. Vehicle Add / Edit / Delete
        added = self.client.post(
            "/api/admin/vehicles",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"name": "Tata Harrier", "brand": "Tata", "type": "car", "price_per_day": 4200},
        )
        self.assertEqual(added.status_code, 200, added.text)
        veh_id = added.json()["id"]

        updated = self.client.put(
            f"/api/admin/vehicles/{veh_id}",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"price_per_day": 4600, "status": "available"},
        )
        self.assertEqual(updated.status_code, 200, updated.text)
        self.assertEqual(updated.json()["vehicle"]["price_per_day"], 4600.0)

        public_vehicles = self.client.get("/api/vehicles")
        self.assertEqual(public_vehicles.status_code, 200)
        self.assertTrue(any(v["name"] == "Tata Harrier" for v in public_vehicles.json()["vehicles"]))

        # 2. Users & KYC Approve/Reject (no password hashes leaked!)
        users_res = self.client.get("/api/admin/users", headers={"Authorization": f"Bearer {admin_token}"})
        self.assertEqual(users_res.status_code, 200)
        self.assertNotIn("password", users_res.json()["users"][0])

        verify_res = self.client.put(
            "/api/admin/users/driver@example.com/verify",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"status": "Verified"},
        )
        self.assertEqual(verify_res.status_code, 200)
        self.assertEqual(verify_res.json()["verificationStatus"], "Verified")

        # 3. Maintenance Create -> Complete
        maint_create = self.client.post(
            "/api/admin/maintenance",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"vehicle_id": veh_id, "vehicle_name": "Tata Harrier", "issue": "Brake pad service", "parts_cost": 1200, "labour_cost": 500, "scheduled_date": date.today().isoformat()},
        )
        self.assertEqual(maint_create.status_code, 200)
        wo_id = maint_create.json()["work_order"]["work_order_id"]

        maint_done = self.client.patch(
            f"/api/admin/maintenance/{wo_id}?status=completed",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(maint_done.status_code, 200)

        # 4. Delete Vehicle
        deleted = self.client.delete(
            f"/api/admin/vehicles/{veh_id}",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(deleted.status_code, 200)

        # 5. Live Telemetry + Incident Acknowledge & Resolve
        tel = self.client.post(
            "/api/fleet-live/telemetry",
            json={
                "vehicle_id": "Maruti Swift",
                "latitude": 28.6139,
                "longitude": 77.2090,
                "speed_kmh": 115,
                "fuel_level": 72,
                "ignition": True,
                "geofence_status": "outside",
            },
        )
        self.assertEqual(tel.status_code, 200, tel.text)
        incidents_res = self.client.get("/api/fleet-live/incidents")
        self.assertGreaterEqual(len(incidents_res.json()["incidents"]), 1)
        inc_id = incidents_res.json()["incidents"][0]["incident_id"]

        ack = self.client.patch(
            f"/api/fleet-live/incidents/{inc_id}",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"status": "acknowledged"},
        )
        self.assertEqual(ack.status_code, 200, ack.text)
        resolved = self.client.patch(
            f"/api/fleet-live/incidents/{inc_id}?status=resolved",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(resolved.status_code, 200, resolved.text)

        # Revenue & Branch Analytics excluding cancelled
        d1 = (date.today() + timedelta(days=5)).isoformat()
        d2 = (date.today() + timedelta(days=6)).isoformat()
        b_res = self.client.post(
            "/api/bookings",
            headers={"Authorization": f"Bearer {user_token}"},
            json={
                "user_email": "driver@example.com",
                "vehicle_id": "1",
                "vehicle_name": "Maruti Swift",
                "vehicle_type": "car",
                "start_date": d1,
                "end_date": d2,
                "pickup_branch": "Delhi",
            },
        )
        self.assertEqual(b_res.status_code, 200)
        stats_res = self.client.get("/api/dashboard-stats")
        self.assertEqual(stats_res.status_code, 200)
        self.assertGreater(stats_res.json()["revenueTotal"], 0)

        branch_res = self.client.get("/api/admin/branch-analytics", headers={"Authorization": f"Bearer {admin_token}"})
        self.assertEqual(branch_res.status_code, 200)
        self.assertEqual(branch_res.json()["branches"][0]["branch"], "Delhi")

    def test_03_extra_features_inspection_damage_geofence_sos_reviews_corp_mkt_recs_fraud(self):
        admin_token = self._admin_token()
        user_token = self._register_and_login("extra@example.com", "Extra User")
        d1 = (date.today() + timedelta(days=4)).isoformat()
        d2 = (date.today() + timedelta(days=6)).isoformat()

        b_res = self.client.post(
            "/api/bookings",
            headers={"Authorization": f"Bearer {user_token}"},
            json={
                "user_email": "extra@example.com",
                "vehicle_id": "1",
                "vehicle_name": "Maruti Swift",
                "vehicle_type": "car",
                "start_date": d1,
                "end_date": d2,
            },
        )
        booking_id = b_res.json()["booking_id"]

        # 1. Vehicle inspection check_in + check_out + comparison
        self.assertEqual(
            self.client.post(
                f"/api/bookings/{booking_id}/inspection",
                json={"booking_id": booking_id, "user_email": "extra@example.com", "inspection_type": "check_in", "odometer": 1000, "fuel_level": 80, "condition_notes": "Clean exterior", "confirmed": True},
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.post(
                f"/api/bookings/{booking_id}/inspection",
                json={"booking_id": booking_id, "user_email": "extra@example.com", "inspection_type": "check_out", "odometer": 1150, "fuel_level": 60, "condition_notes": "Clean exterior scratch", "confirmed": True},
            ).status_code,
            200,
        )
        cmp_res = self.client.get(f"/api/bookings/{booking_id}/inspection/comparison")
        self.assertTrue(cmp_res.json()["comparison_available"])
        self.assertEqual(cmp_res.json()["distance_travelled_km"], 150.0)
        self.assertIn("scratch", cmp_res.json()["new_damage_indicators"])

        # 2. Damage report
        dmg = self.client.post(
            f"/api/bookings/{booking_id}/damage",
            json={"booking_id": booking_id, "vehicle_name": "Maruti Swift", "user_email": "extra@example.com", "description": "Rear bumper scuff", "photo_url": "https://example.com/dmg.jpg"},
        )
        self.assertEqual(dmg.status_code, 200)
        self.assertEqual(self.client.get(f"/api/bookings/{booking_id}/damage").json()["damage_report"]["description"], "Rear bumper scuff")
        admin_dmg_list = self.client.get("/api/admin/damage-reports", headers={"Authorization": f"Bearer {admin_token}"})
        self.assertEqual(admin_dmg_list.status_code, 200, admin_dmg_list.text)
        self.assertEqual(len(admin_dmg_list.json()["reports"]), 1)
        report_id = admin_dmg_list.json()["reports"][0]["id"]
        admin_dmg_upd = self.client.patch(
            f"/api/admin/damage-reports/{report_id}",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"status": "Resolved", "repair_cost": 1500, "admin_notes": "Polished bumper"},
        )
        self.assertEqual(admin_dmg_upd.status_code, 200, admin_dmg_upd.text)
        self.assertEqual(admin_dmg_upd.json()["status"], "Resolved")

        # 3. Geofence restricted vs supported
        blocked_geo = self.client.post("/api/geofence/check", json={"city": "Delhi", "latitude": 28.5562, "longitude": 77.1000})
        self.assertFalse(blocked_geo.json()["allowed"])
        ok_geo = self.client.post("/api/geofence/check", json={"city": "Delhi", "latitude": 28.6139, "longitude": 77.2090})
        self.assertTrue(ok_geo.json()["allowed"])

        # 4. SOS -> Admin list -> Resolve
        sos_res = self.client.post(f"/api/bookings/{booking_id}/sos", json={"user_email": "extra@example.com", "message": "Flat tyre on highway"})
        self.assertEqual(sos_res.status_code, 200)
        event_id = sos_res.json()["event"]["event_id"]

        admin_sos = self.client.get("/api/fleet-live/sos?status=open", headers={"Authorization": f"Bearer {admin_token}"})
        self.assertEqual(len(admin_sos.json()["alerts"]), 1)
        self.assertEqual(
            self.client.patch(f"/api/fleet-live/sos/{event_id}?status=resolved", headers={"Authorization": f"Bearer {admin_token}"}).status_code,
            200,
        )

        # 5. Reviews + wallet reward
        rev = self.client.post(
            "/api/reviews",
            json={"vehicle_name": "Maruti Swift", "user_name": "Extra", "user_email": "extra@example.com", "rating": 5, "comment": "Smooth ride"},
        )
        self.assertEqual(rev.json()["points_earned"], 20)
        self.assertEqual(len(self.client.get("/api/reviews/Maruti Swift").json()["reviews"]), 1)

        # 6. Corporate booking with 18% GST
        corp = self.client.post(
            "/api/corporate/bookings",
            json={"company_name": "Acme Pvt Ltd", "company_email": "ops@acme.in", "contact_person": "Riya", "vehicle_id": "1", "vehicle_name": "Maruti Swift", "vehicle_type": "car", "start_date": d1, "end_date": d2},
        )
        self.assertEqual(corp.status_code, 200)
        self.assertGreater(corp.json()["booking"]["gst_amount"], 0)

        # 7. Marketplace submit -> pending -> admin approve -> public list
        mkt = self.client.post(
            "/api/marketplace/listings",
            json={"owner_name": "Owner", "owner_email": "owner@x.com", "vehicle_name": "Kia Carens", "vehicle_type": "car", "city": "Jaipur", "price_per_day": 3200, "seats": 7},
        )
        listing_id = mkt.json()["listing_id"]
        self.assertEqual(len(self.client.get("/api/marketplace/listings").json()["listings"]), 0)
        self.assertEqual(
            self.client.patch(f"/api/admin/marketplace/listings/{listing_id}/status", headers={"Authorization": f"Bearer {admin_token}"}, json={"status": "approved"}).status_code,
            200,
        )
        self.assertEqual(len(self.client.get("/api/marketplace/listings").json()["listings"]), 1)

        # 8. Recommendations & Fraud risk
        recs = self.client.post("/api/recommendations", json={"trip_type": "family", "passengers": 5, "duration_days": 3, "city": "Delhi", "budget_per_day": 3500})
        self.assertGreaterEqual(len(recs.json()["recommendations"]), 1)

        high_risk = self.client.post(
            "/api/fraud/risk",
            json={"email": "bad-email", "phone": "123", "city": "Delhi", "booking_amount": 25000, "booking_days": 20, "duplicate_attempts": 3, "verification_status": "unverified"},
        )
        self.assertEqual(high_risk.json()["verdict"], "high")
        self.assertGreaterEqual(high_risk.json()["risk_score"], 60)


if __name__ == "__main__":
    unittest.main()
