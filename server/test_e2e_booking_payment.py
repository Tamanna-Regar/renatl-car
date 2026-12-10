"""
End-to-end automated test suite for Booking, Availability, Auth, Promo, Wallet, and Payment Security.
Run: python -m unittest discover -s server -p "test_*.py" -v
"""
from copy import deepcopy
from datetime import date, timedelta
import json
import os
from pathlib import Path
import re
import sys
import unittest
from urllib.parse import urlsplit

os.environ["MONGO_URI"] = "mongodb://localhost:27017"
os.environ["STRIPE_SECRET_KEY"] = ""
os.environ["STRIPE_WEBHOOK_SECRET"] = ""
os.environ.setdefault("AUTH_SECRET", "test_secret_key_for_e2e_unit_tests_32chars")

from bson import ObjectId
import fastapi.concurrency
import fastapi.dependencies.utils
import starlette.concurrency

SERVER_DIR = Path(__file__).resolve().parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

import auth_utils
import database
import main
import pricing_utils
import wallet_utils
from routers import admin as admin_router
from routers import auth as auth_router
from routers import bookings as bookings_router
from routers import fleet as fleet_router
from routers import payments as payments_router


def _get_nested(doc: dict, dotted_key: str):
    cur = doc
    for part in dotted_key.split("."):
        if isinstance(cur, list):
            values = []
            for item in cur:
                if isinstance(item, dict) and part in item:
                    values.append(item[part])
            return values
        if isinstance(cur, dict) and part in cur:
            cur = cur[part]
        else:
            return None
    return cur


def _matches_query(doc: dict, query: dict) -> bool:
    if not query:
        return True
    for key, condition in query.items():
        if key == "$or":
            if not any(_matches_query(doc, sub) for sub in condition):
                return False
            continue
        if key == "$and":
            if not all(_matches_query(doc, sub) for sub in condition):
                return False
            continue

        val = _get_nested(doc, key)
        if isinstance(condition, dict):
            for op, expected in condition.items():
                if op == "$in":
                    if isinstance(val, list):
                        if not any(v in expected for v in val):
                            return False
                    elif val not in expected:
                        return False
                elif op == "$nin":
                    if isinstance(val, list):
                        if any(v in expected for v in val):
                            return False
                    elif val in expected:
                        return False
                elif op == "$ne":
                    if val == expected:
                        return False
                elif op == "$gte":
                    if val is None or val < expected:
                        return False
                elif op == "$regex":
                    flags = re.IGNORECASE if "i" in str(condition.get("$options", "")) else 0
                    if val is None or not re.search(expected, str(val), flags):
                        return False
                elif op == "$options":
                    continue
        else:
            if isinstance(val, list):
                if condition not in val:
                    return False
            elif val != condition:
                return False
    return True


class _InsertResult:
    def __init__(self, inserted_id):
        self.inserted_id = inserted_id


class _UpdateResult:
    def __init__(self, matched_count: int):
        self.matched_count = matched_count


class _AsyncCursor:
    def __init__(self, docs: list[dict]):
        self._docs = docs

    def sort(self, field: str, direction: int = 1):
        self._docs.sort(key=lambda item: str(item.get(field, "")), reverse=(direction < 0))
        return self

    async def to_list(self, length: int = 100):
        return deepcopy(self._docs[:length])


class FakeAsyncCollection:
    def __init__(self, initial_docs: list[dict] | None = None):
        self.docs: list[dict] = []
        for item in initial_docs or []:
            copy = deepcopy(item)
            copy.setdefault("_id", ObjectId())
            self.docs.append(copy)

    def _project(self, doc: dict, projection: dict | None) -> dict:
        if not projection:
            return deepcopy(doc)
        copy = deepcopy(doc)
        for field, mode in projection.items():
            if mode == 0:
                copy.pop(field, None)
        return copy

    def find(self, query: dict | None = None, projection: dict | None = None):
        matched = [self._project(d, projection) for d in self.docs if _matches_query(d, query or {})]
        return _AsyncCursor(matched)

    async def find_one(self, query: dict | None = None, projection: dict | None = None):
        for doc in self.docs:
            if _matches_query(doc, query or {}):
                return self._project(doc, projection)
        return None

    async def count_documents(self, query: dict | None = None) -> int:
        return sum(1 for doc in self.docs if _matches_query(doc, query or {}))

    async def insert_one(self, doc: dict):
        copy = deepcopy(doc)
        copy.setdefault("_id", ObjectId())
        self.docs.append(copy)
        return _InsertResult(copy["_id"])

    def _apply_update(self, doc: dict, update: dict):
        if "$set" in update:
            for key, value in update["$set"].items():
                doc[key] = deepcopy(value)
        if "$inc" in update:
            for key, delta in update["$inc"].items():
                doc[key] = (doc.get(key, 0) or 0) + delta
        if "$push" in update:
            for key, entry in update["$push"].items():
                doc.setdefault(key, []).append(deepcopy(entry))

    async def update_one(self, query: dict, update: dict, upsert: bool = False):
        for doc in self.docs:
            if _matches_query(doc, query):
                self._apply_update(doc, update)
                return _UpdateResult(1)
        if upsert:
            new_doc = {"_id": ObjectId()}
            for k, v in query.items():
                if not k.startswith("$") and not isinstance(v, dict):
                    new_doc[k] = v
            self._apply_update(new_doc, update)
            self.docs.append(new_doc)
            return _UpdateResult(1)
        return _UpdateResult(0)

    async def update_many(self, query: dict, update: dict):
        matched = 0
        for doc in self.docs:
            if _matches_query(doc, query):
                self._apply_update(doc, update)
                matched += 1
        return _UpdateResult(matched)

    async def delete_many(self, query: dict):
        before = len(self.docs)
        self.docs = [d for d in self.docs if not _matches_query(d, query)]
        return type("DeleteResult", (), {"deleted_count": before - len(self.docs)})()


class FakeDB:
    def __init__(self, collections: dict[str, FakeAsyncCollection]):
        self._collections = collections
        for name, col in collections.items():
            setattr(self, name, col)

    def __getitem__(self, name: str):
        return self._collections[name]


async def _direct_run_in_threadpool(func, *args, **kwargs):
    return func(*args, **kwargs)


fastapi.concurrency.run_in_threadpool = _direct_run_in_threadpool
fastapi.dependencies.utils.run_in_threadpool = _direct_run_in_threadpool
starlette.concurrency.run_in_threadpool = _direct_run_in_threadpool


def _run_coro_sync(coro):
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        return stop.value


class _DirectResponse:
    def __init__(self, status_code: int, body: bytes):
        self.status_code = status_code
        self._body = body
        self.text = body.decode("utf-8", errors="replace")

    def json(self):
        return json.loads(self._body.decode("utf-8"))


class DirectASGITestClient:
    """In-process ASGI client that executes FastAPI apps without OS socketpair."""

    def __init__(self, app):
        self.app = app

    def request(self, method: str, url: str, headers: dict | None = None, json_data=None) -> _DirectResponse:
        parsed = urlsplit(url)
        body = b""
        hdrs = {k.lower(): str(v) for k, v in (headers or {}).items()}
        if json_data is not None:
            body = json.dumps(json_data).encode("utf-8")
            hdrs.setdefault("content-type", "application/json")
            hdrs["content-length"] = str(len(body))

        asgi_headers = [(k.encode("latin-1"), v.encode("latin-1")) for k, v in hdrs.items()]
        scope = {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": method.upper(),
            "scheme": "http",
            "path": parsed.path,
            "raw_path": parsed.path.encode("utf-8"),
            "query_string": parsed.query.encode("utf-8"),
            "headers": asgi_headers,
            "client": ("127.0.0.1", 0),
            "server": ("testserver", 80),
        }

        sent_request = False
        messages = []

        async def receive():
            nonlocal sent_request
            if sent_request:
                return {"type": "http.disconnect"}
            sent_request = True
            return {"type": "http.request", "body": body, "more_body": False}

        async def send(message):
            messages.append(message)

        _run_coro_sync(self.app(scope, receive, send))

        status_code = 500
        chunks = []
        for msg in messages:
            if msg["type"] == "http.response.start":
                status_code = int(msg["status"])
            elif msg["type"] == "http.response.body":
                chunks.append(msg.get("body", b""))
        return _DirectResponse(status_code, b"".join(chunks))

    def get(self, url: str, headers: dict | None = None):
        return self.request("GET", url, headers=headers)

    def post(self, url: str, headers: dict | None = None, json=None):
        return self.request("POST", url, headers=headers, json_data=json)

    def put(self, url: str, headers: dict | None = None, json=None):
        return self.request("PUT", url, headers=headers, json_data=json)

    def patch(self, url: str, headers: dict | None = None, json=None):
        return self.request("PATCH", url, headers=headers, json_data=json)

    def delete(self, url: str, headers: dict | None = None):
        return self.request("DELETE", url, headers=headers)


class BookingAndPaymentE2ETests(unittest.TestCase):
    def setUp(self):
        self.collections = {
            "admins": FakeAsyncCollection([
                {
                    "username": "admin",
                    "email": "admin@rideeasy.com",
                    "password": auth_utils.hash_password("SuperSecure99!"),
                    "role": "admin",
                }
            ]),
            "users": FakeAsyncCollection(),
            "otp_verifications": FakeAsyncCollection(),
            "vehicles": FakeAsyncCollection([
                {"id": "1", "name": "Maruti Swift", "type": "car", "price_per_day": 2500, "status": "available", "isBooked": False},
                {"id": "1", "name": "Royal Enfield Classic 350", "type": "bike", "price_per_day": 1200, "status": "available", "isBooked": False},
            ]),
            "bookings": FakeAsyncCollection(),
            "booking_inspections": FakeAsyncCollection(),
            "reviews": FakeAsyncCollection(),
            "promos": FakeAsyncCollection(database.DEFAULT_PROMOS),
            "marketplace_listings": FakeAsyncCollection(),
            "vehicle_telemetry": FakeAsyncCollection(),
            "vehicle_telemetry_history": FakeAsyncCollection(),
            "fleet_incidents": FakeAsyncCollection(),
            "maintenance_work_orders": FakeAsyncCollection(),
            "trip_events": FakeAsyncCollection(),
            "damage_reports": FakeAsyncCollection(),
            "wallets": FakeAsyncCollection(),
            "corporate_bookings": FakeAsyncCollection(),
        }
        self.fake_db = FakeDB(self.collections)
        self._originals = []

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
            (pricing_utils, "db", self.fake_db),
            (pricing_utils, "vehicles_collection", self.collections["vehicles"]),
            (pricing_utils, "bookings_collection", self.collections["bookings"]),
            (pricing_utils, "promos_collection", self.collections["promos"]),
            (wallet_utils, "bookings_collection", self.collections["bookings"]),
            (wallet_utils, "wallet_collection", self.collections["wallets"]),
            (admin_router, "db", self.fake_db),
            (admin_router, "bookings_collection", self.collections["bookings"]),
            (admin_router, "vehicles_collection", self.collections["vehicles"]),
            (admin_router, "users_collection", self.collections["users"]),
        ]
        for module, attr, value in targets:
            self._originals.append((module, attr, getattr(module, attr)))
            setattr(module, attr, value)

        self.client = DirectASGITestClient(main.app)

    def tearDown(self):
        for module, attr, original in reversed(self._originals):
            setattr(module, attr, original)

    def _register_and_login(self, name: str, email: str, password: str = "TestPass123!") -> tuple[str, dict]:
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
                "licenseNo": "DL0120260001",
                "password": password,
                "otp": dev_otp,
            },
        )
        self.assertEqual(reg.status_code, 200, reg.text)
        login = self.client.post("/api/login", json={"email": email, "password": password})
        self.assertEqual(login.status_code, 200, login.text)
        data = login.json()
        return data["token"], data["user"]

    def _future_dates(self, start_offset: int, duration_days: int) -> tuple[str, str]:
        start = date.today() + timedelta(days=start_offset)
        end = start + timedelta(days=duration_days - 1)
        return start.isoformat(), end.isoformat()

    def _create_booking(self, token: str, email: str, vehicle_id: str, vehicle_name: str, vehicle_type: str, start_date: str, end_date: str, promo_code: str | None = None):
        return self.client.post(
            "/api/bookings",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "user_email": email,
                "user_name": "Tester",
                "phone": "9876543210",
                "vehicle_id": vehicle_id,
                "vehicle_name": vehicle_name,
                "vehicle_type": vehicle_type,
                "start_date": start_date,
                "end_date": end_date,
                "pickup_location": "Delhi",
                "promo_code": promo_code,
            },
        )

    def test_01_registration_login_and_session_token(self):
        token_a, user_a = self._register_and_login("User A", "usera@example.com")
        self.assertEqual(user_a["email"], "usera@example.com")

        dup = self.client.post(
            "/api/register",
            json={"name": "User A", "email": "usera@example.com", "phone": "111", "licenseNo": "X", "password": "Password1!"},
        )
        self.assertEqual(dup.status_code, 400)

        bad_login = self.client.post("/api/login", json={"email": "usera@example.com", "password": "WrongPassword"})
        self.assertEqual(bad_login.status_code, 401)

        me_ok = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_a}"})
        self.assertEqual(me_ok.status_code, 200)
        self.assertEqual(me_ok.json()["identity"]["sub"], "usera@example.com")

        me_missing = self.client.get("/api/auth/me")
        self.assertEqual(me_missing.status_code, 401)

        token_b, _ = self._register_and_login("User B", "userb@example.com")
        cross_access = self.client.get("/api/users/usera@example.com/bookings", headers={"Authorization": f"Bearer {token_b}"})
        self.assertEqual(cross_access.status_code, 403)

    def test_02_availability_double_booking_and_cancel_release(self):
        token_a, _ = self._register_and_login("User A", "usera@example.com")
        token_b, _ = self._register_and_login("User B", "userb@example.com")
        d1, d2 = self._future_dates(10, 3)
        d3, d4 = self._future_dates(20, 2)

        avail_car_before = self.client.get(f"/api/vehicles/1/availability?start_date={d1}&end_date={d2}&vehicle_type=car")
        self.assertEqual(avail_car_before.status_code, 200)
        self.assertTrue(avail_car_before.json()["available"])

        b1 = self._create_booking(token_a, "usera@example.com", "1", "Maruti Swift", "car", d1, d2)
        self.assertEqual(b1.status_code, 200, b1.text)
        booking_id = b1.json()["booking_id"]

        # Same car on overlapping dates must be unavailable; bike #1 must remain available
        avail_car_during = self.client.get(f"/api/vehicles/1/availability?start_date={d1}&end_date={d2}&vehicle_type=car")
        self.assertEqual(avail_car_during.status_code, 200)
        self.assertFalse(avail_car_during.json()["available"])

        avail_bike_during = self.client.get(f"/api/vehicles/1/availability?start_date={d1}&end_date={d2}&vehicle_type=bike")
        self.assertEqual(avail_bike_during.status_code, 200)
        self.assertTrue(avail_bike_during.json()["available"])

        # User B cannot double-book Car #1 on overlapping dates
        b2_conflict = self._create_booking(token_b, "userb@example.com", "1", "Maruti Swift", "car", d1, d2)
        self.assertEqual(b2_conflict.status_code, 409)

        # User B can book Bike #1 on the same dates and Car #1 on non-overlapping dates
        b_bike = self._create_booking(token_b, "userb@example.com", "1", "Royal Enfield Classic 350", "bike", d1, d2)
        self.assertEqual(b_bike.status_code, 200, b_bike.text)
        b_car_other = self._create_booking(token_b, "userb@example.com", "1", "Maruti Swift", "car", d3, d4)
        self.assertEqual(b_car_other.status_code, 200, b_car_other.text)

        # Cancelling User A's unpaid booking releases Car #1 availability for d1..d2
        cancel_res = self.client.post(
            f"/api/bookings/{booking_id}/cancel",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"reason": "Change of plan"},
        )
        self.assertEqual(cancel_res.status_code, 200, cancel_res.text)
        self.assertEqual(cancel_res.json()["payment_status"], "Cancelled")
        self.assertEqual(cancel_res.json()["refund_amount"], 0.0)

        avail_after_cancel = self.client.get(f"/api/vehicles/1/availability?start_date={d1}&end_date={d2}&vehicle_type=car")
        self.assertTrue(avail_after_cancel.json()["available"])

        b2_now_ok = self._create_booking(token_b, "userb@example.com", "1", "Maruti Swift", "car", d1, d2)
        self.assertEqual(b2_now_ok.status_code, 200, b2_now_ok.text)

    def test_03_booking_extension_updates_dates_price_and_blocks_overlaps(self):
        token_a, _ = self._register_and_login("User A", "usera@example.com")
        token_b, _ = self._register_and_login("User B", "userb@example.com")
        d1, d2 = self._future_dates(10, 2)
        d3, d4 = self._future_dates(13, 2)
        overlap_end = (date.fromisoformat(d3) + timedelta(days=1)).isoformat()

        b1 = self._create_booking(token_a, "usera@example.com", "1", "Maruti Swift", "car", d1, d2)
        self.assertEqual(b1.status_code, 200)
        b1_id = b1.json()["booking_id"]
        old_price = b1.json()["total_price"]

        b2 = self._create_booking(token_b, "userb@example.com", "1", "Maruti Swift", "car", d3, d4)
        self.assertEqual(b2.status_code, 200)

        # Invalid earlier/same end date -> 400
        ext_bad = self.client.put(
            f"/api/bookings/{b1_id}/extend",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"new_end_date": d2, "extra_amount": 0},
        )
        self.assertEqual(ext_bad.status_code, 400)

        # Overlapping another booking -> 409
        ext_conflict = self.client.put(
            f"/api/bookings/{b1_id}/extend",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"new_end_date": overlap_end, "extra_amount": 0},
        )
        self.assertEqual(ext_conflict.status_code, 409)

        # Cancel b2, then extension succeeds and server recalculates higher price
        self.client.post(f"/api/bookings/{b2.json()['booking_id']}/cancel", headers={"Authorization": f"Bearer {token_b}"})
        ext_ok = self.client.put(
            f"/api/bookings/{b1_id}/extend",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"new_end_date": overlap_end, "extra_amount": 1},  # client tampering ignored by server
        )
        self.assertEqual(ext_ok.status_code, 200, ext_ok.text)
        ext_data = ext_ok.json()
        self.assertEqual(ext_data["new_end_date"], overlap_end)
        self.assertGreater(ext_data["total_days"], b1.json()["total_days"])
        self.assertGreater(ext_data["total_price"], old_price)
        self.assertEqual(ext_data["extra_amount"], round(ext_data["total_price"] - old_price, 2))

    def test_04_promo_codes_valid_and_invalid(self):
        d1, d2 = self._future_dates(10, 2)
        valid_promo = self.client.post("/api/promo/validate", json={"code": "festival20"})
        self.assertEqual(valid_promo.status_code, 200)
        self.assertEqual(valid_promo.json()["discount_percentage"], 20.0)

        invalid_promo = self.client.post("/api/promo/validate", json={"code": "NOTREAL99"})
        self.assertEqual(invalid_promo.status_code, 400)

        calc_valid = self.client.post(
            "/api/pricing/calculate",
            json={"vehicle_id": "1", "start_date": d1, "end_date": d2, "base_price": 2500, "promo_code": "FESTIVAL20"},
        )
        self.assertEqual(calc_valid.status_code, 200)
        self.assertEqual(calc_valid.json()["discount_percent"], 20.0)
        self.assertLess(calc_valid.json()["total_price"], calc_valid.json()["subtotal"])

        calc_invalid = self.client.post(
            "/api/pricing/calculate",
            json={"vehicle_id": "1", "start_date": d1, "end_date": d2, "base_price": 2500, "promo_code": "BADCODE"},
        )
        self.assertEqual(calc_invalid.status_code, 200)
        self.assertEqual(calc_invalid.json()["discount_percent"], 0.0)
        self.assertEqual(calc_invalid.json()["total_price"], calc_invalid.json()["subtotal"])

    def test_05_payment_security_success_failure_refund_and_wallet(self):
        token_a, _ = self._register_and_login("User A", "usera@example.com")
        token_b, _ = self._register_and_login("User B", "userb@example.com")
        d1, d2 = self._future_dates(10, 2)

        booking_res = self._create_booking(token_a, "usera@example.com", "1", "Maruti Swift", "car", d1, d2)
        self.assertEqual(booking_res.status_code, 200)
        booking_id = booking_res.json()["booking_id"]
        server_total = booking_res.json()["total_price"]

        # 1. Security: unauthenticated payment-intent rejected (401)
        no_auth = self.client.post(
            "/api/create-payment-intent",
            json={"booking_id": booking_id, "amount": server_total, "email": "usera@example.com"},
        )
        self.assertEqual(no_auth.status_code, 401)

        # 2. Security: another user rejected (403)
        wrong_owner = self.client.post(
            "/api/create-payment-intent",
            headers={"Authorization": f"Bearer {token_b}"},
            json={"booking_id": booking_id, "amount": server_total, "email": "userb@example.com"},
        )
        self.assertEqual(wrong_owner.status_code, 403)

        # 3. Security: tampered client amount rejected (400)
        tampered = self.client.post(
            "/api/create-payment-intent",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"booking_id": booking_id, "amount": 5.0, "email": "usera@example.com"},
        )
        self.assertEqual(tampered.status_code, 400)

        # 4. Valid intent creation returns server-computed payable amount
        intent_ok = self.client.post(
            "/api/create-payment-intent",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"booking_id": booking_id, "amount": server_total, "email": "usera@example.com"},
        )
        self.assertEqual(intent_ok.status_code, 200, intent_ok.text)
        self.assertEqual(intent_ok.json()["payable_amount"], server_total)

        # 5. Failed payment MUST NOT confirm booking
        fail_spoof = self.client.put(
            f"/api/bookings/{booking_id}/payment",
            headers={"Authorization": f"Bearer {token_a}"},
            json={
                "payment_status": "Failed",
                "booking_status": "Confirmed",
                "payment_id": "pi_failed_1",
                "paid_at": "2026-12-03T12:00:00Z",
            },
        )
        self.assertEqual(fail_spoof.status_code, 400)

        fail_record = self.client.put(
            f"/api/bookings/{booking_id}/payment",
            headers={"Authorization": f"Bearer {token_a}"},
            json={
                "payment_status": "Failed",
                "booking_status": "Pending Payment",
                "payment_id": "pi_failed_1",
                "paid_at": "2026-12-03T12:00:00Z",
            },
        )
        self.assertEqual(fail_record.status_code, 200)
        self.assertEqual(fail_record.json()["status"], "Pending Payment")
        self.assertEqual(fail_record.json()["points_earned"], 0)

        # 6. Successful payment updates booking status & credits wallet points once (idempotent)
        pay_ok = self.client.put(
            f"/api/bookings/{booking_id}/payment",
            headers={"Authorization": f"Bearer {token_a}"},
            json={
                "payment_status": "Paid",
                "booking_status": "Payment Received",
                "payment_id": intent_ok.json()["payment_intent_id"],
                "paid_at": "2026-12-03T12:05:00Z",
            },
        )
        self.assertEqual(pay_ok.status_code, 200, pay_ok.text)
        self.assertEqual(pay_ok.json()["paymentStatus"], "Paid")
        self.assertEqual(pay_ok.json()["status"], "Confirmed")
        self.assertEqual(pay_ok.json()["points_earned"], 100)

        # Re-submitting payment update for the same booking must NOT double-credit points
        pay_repeat = self.client.put(
            f"/api/bookings/{booking_id}/payment",
            headers={"Authorization": f"Bearer {token_a}"},
            json={
                "payment_status": "Paid",
                "booking_status": "Payment Received",
                "payment_id": intent_ok.json()["payment_intent_id"],
                "paid_at": "2026-12-03T12:05:00Z",
            },
        )
        self.assertEqual(pay_repeat.status_code, 200)
        self.assertEqual(pay_repeat.json()["points_earned"], 0)

        wallet_after_earn = self.client.get(
            "/api/users/usera@example.com/wallet",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        self.assertEqual(wallet_after_earn.json()["points"], 100)

        # 7. Refund flow on paid booking (>=7 days ahead -> 100% refund)
        cancel_paid = self.client.post(
            f"/api/bookings/{booking_id}/cancel",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"reason": "Plan changed"},
        )
        self.assertEqual(cancel_paid.status_code, 200, cancel_paid.text)
        self.assertEqual(cancel_paid.json()["payment_status"], "Refunded")
        self.assertEqual(cancel_paid.json()["refund_percent"], 100)
        self.assertEqual(cancel_paid.json()["refund_amount"], server_total)

        # 8. Second booking redeeming 50 wallet points + earning 100 new points -> final balance 150
        d3, d4 = self._future_dates(15, 2)
        b2 = self._create_booking(token_a, "usera@example.com", "1", "Maruti Swift", "car", d3, d4)
        b2_id = b2.json()["booking_id"]
        b2_total = b2.json()["total_price"]

        # Exceeding wallet balance -> 400
        too_many_pts = self.client.post(
            "/api/create-payment-intent",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"booking_id": b2_id, "amount": b2_total - 500, "wallet_points_used": 500, "email": "usera@example.com"},
        )
        self.assertEqual(too_many_pts.status_code, 400)

        intent_wallet = self.client.post(
            "/api/create-payment-intent",
            headers={"Authorization": f"Bearer {token_a}"},
            json={
                "booking_id": b2_id,
                "amount": b2_total - 50,
                "wallet_points_used": 50,
                "email": "usera@example.com",
            },
        )
        self.assertEqual(intent_wallet.status_code, 200, intent_wallet.text)
        self.assertEqual(intent_wallet.json()["payable_amount"], round(b2_total - 50, 2))

        pay_wallet = self.client.put(
            f"/api/bookings/{b2_id}/payment",
            headers={"Authorization": f"Bearer {token_a}"},
            json={
                "payment_status": "Paid",
                "booking_status": "Payment Received",
                "payment_id": intent_wallet.json()["payment_intent_id"],
                "paid_at": "2026-12-03T12:10:00Z",
                "wallet_points_used": 50,
            },
        )
        self.assertEqual(pay_wallet.status_code, 200, pay_wallet.text)
        wallet_final = self.client.get(
            "/api/users/usera@example.com/wallet",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        # 100 initial - 50 redeemed + 100 earned = 150
        self.assertEqual(wallet_final.json()["points"], 150)

    def test_06_stripe_object_metadata_verification(self):
        import stripe
        from unittest.mock import patch

        token_a, _ = self._register_and_login("User Stripe", "stripeuser@example.com")
        d1, d2 = self._future_dates(25, 2)
        booking_res = self._create_booking(token_a, "stripeuser@example.com", "1", "Maruti Swift", "car", d1, d2)
        self.assertEqual(booking_res.status_code, 200)
        booking_id = booking_res.json()["booking_id"]

        stripe_obj = stripe.StripeObject.construct_from(
            {"id": "pi_real_123", "status": "succeeded", "metadata": {"booking_id": booking_id}},
            None,
        )
        with patch.object(payments_router, "STRIPE_SECRET_KEY", "sk_test_dummy"), \
             patch.object(stripe.PaymentIntent, "retrieve", return_value=stripe_obj):
            res = self.client.put(
                f"/api/bookings/{booking_id}/payment",
                headers={"Authorization": f"Bearer {token_a}"},
                json={
                    "payment_status": "Paid",
                    "booking_status": "Payment Received",
                    "payment_id": "pi_real_123",
                    "paid_at": "2026-12-10T11:30:00Z",
                },
            )
            self.assertEqual(res.status_code, 200, res.text)
            self.assertEqual(res.json()["paymentStatus"], "Paid")


if __name__ == "__main__":
    unittest.main()
