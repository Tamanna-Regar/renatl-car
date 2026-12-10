# 🚗 Ride Easy — Vehicle Rental & Fleet Management Platform

[![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-61dafb?logo=react)](https://reactjs.org/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20Python-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB%20Async%20Motor-47A248?logo=mongodb)](https://www.mongodb.com/)
[![WebSockets](https://img.shields.io/badge/RealTime-WebSockets%20Telemetry-010101?logo=socketdotio)](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
[![Stripe](https://img.shields.io/badge/Payments-Stripe%20API-6772E5?logo=stripe)](https://stripe.com/)

A full-stack, enterprise-grade vehicle rental platform built with **React**, **FastAPI**, and **MongoDB**. Featuring server-side dynamic pricing, digital pre/post inspections, live GPS fleet tracking with WebSockets, in-app wallet and loyalty rewards, and role-based access control.

---

## 📑 Table of Contents

- [Key Features](#-key-features)
- [Security & Architecture Hardening](#-security--architecture-hardening)
- [Project Architecture](#-project-architecture)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup (FastAPI)](#backend-setup-fastapi)
  - [Frontend Setup (React + Vite)](#frontend-setup-react--vite)
- [Environment Configuration](#-environment-configuration)
- [API Reference](#-api-reference)
- [Author](#-author)

---

## ✨ Key Features

- **🔐 Role-Based Access Control (RBAC):** Cryptographically signed JWT tokens with strict admin route enforcement and ownership-validated user endpoints.
- **🛡️ Server-Side Dynamic Pricing:** Base daily rates, weekend surcharges (10%), seasonal peak surcharges (15%), add-ons, and promo discounts calculated securely on the server.
- **📡 Real-Time Fleet Telemetry:** WebSocket-powered live vehicle tracking, driving telemetry ingestion, overspeed alerts, and geofence monitoring.
- **🔍 Digital Vehicle Inspection:** Pre-trip and post-trip digital inspection reports with odometer readings, fuel levels, helmet checks, and automated damage delta detection.
- **💳 Payments & Deposit Ledger:** Stripe payment intent processing with automated security deposit tracking, deposit authorization, and refund management.
- **💰 In-App Wallet & Loyalty Program:** Multi-tiered loyalty system (Explorer, Silver, Gold, Platinum) with booking rewards, credit accrual, and discounts.
- **🏢 Corporate Rentals:** Dedicated corporate rental workflow with automated GST calculations, invoice generation, and database persistence.
- **🏷️ Database-Backed Promo Engine:** Single source of truth in MongoDB for promotional codes with automatic seeding and validation.
- **📊 Admin Operations Dashboard:** Real-time analytics, vehicle fleet management, branch performance tracking, and customer KYC document verification.

---

## 🔒 Security & Architecture Hardening

1. **Environment Isolation & Secret Rotation:** `.env` files are excluded from Git version control via `.gitignore`. Leaked credentials are rotated with cryptographically secure random secrets (`secrets.token_hex(32)`).
2. **Protected Admin Endpoints:** All `/api/admin/*` routes strictly require the `require_admin` dependency. Unauthorized callers receive `401 Unauthorized` or `403 Forbidden`.
3. **User Ownership Verification:** User endpoints (`/api/users/{email}/bookings`, `/api/users/{email}/wallet/credit`, `/api/users/{email}/wallet/redeem`, and verification) verify caller identity against the token subject (`sub`), preventing account tampering.
4. **Server-Side Price Authority:** `create_booking` recalculates the total price directly from verified catalog rates and rules, preventing client-side price manipulation.
5. **Unified Damage Reporting:** Deduplicated damage models and routes into a single unified endpoint saving to both the dedicated `damage_reports` collection and the active booking.
6. **Modular Clean Backend:** Refactored a 2,700-line monolithic file into clean, maintainable routers (`auth`, `admin`, `bookings`, `payments`, `fleet`).

---

## 🏗️ Project Architecture

```
rental-car/
├── public/                    # Static public assets (car & bike photos)
├── src/                       # React frontend source
│   ├── components/            # Reusable UI components (Navbar, ProtectedRoute, admin tabs)
│   ├── config/api.js          # Centralized API & WebSocket base URL config
│   ├── pages/                 # Application views (PascalCase)
│   │   ├── AdminDashboard.jsx # Admin management console
│   │   ├── Bikes.jsx          # Bike catalog & search
│   │   ├── Booking.jsx        # Booking form & date selector
│   │   ├── Cars.jsx           # Car catalog & search
│   │   ├── DamageReport.jsx   # Vehicle damage submission
│   │   ├── Home.jsx           # Landing & discovery page
│   │   ├── Inspection.jsx     # Pre/post rental checklist
│   │   ├── Login.jsx          # User & admin authentication
│   │   ├── MyBookings.jsx     # Booking history & management
│   │   ├── Payment.jsx        # Payment checkout & confirmation
│   │   ├── Profile.jsx        # User account & KYC verification
│   │   ├── Register.jsx       # Customer signup with email OTP verification
│   │   └── Wallet.jsx         # In-app wallet & loyalty rewards
│   ├── App.jsx                # Router configuration & navigation layout
│   └── main.jsx               # React DOM entry point
├── server/                    # FastAPI backend service
│   ├── routers/               # Modular API routers
│   │   ├── admin.py           # Fleet, maintenance, users & branch analytics
│   │   ├── auth.py            # Login, OTP register, admin login & uploads
│   │   ├── bookings.py        # Booking lifecycle, inspections, corporate & damage
│   │   ├── fleet.py           # Telemetry, WebSockets, routes & geofencing
│   │   └── payments.py        # Stripe, dynamic pricing, promos & wallet
│   ├── auth_utils.py          # Password hashing, JWT token creation & RBAC dependencies
│   ├── config.py              # Environment configuration & CORS constants
│   ├── database.py            # Async Motor MongoDB client & collection definitions
│   ├── pricing_utils.py       # Server pricing engine & date calculation helpers
│   ├── reset_admin.py         # Secure admin password bootstrap/reset CLI
│   ├── wallet_utils.py        # Wallet points earn/redeem & loyalty tier utilities
│   ├── test_e2e_*.py          # Automated FastAPI end-to-end test suites
│   ├── .env.example           # Backend environment template
│   ├── requirements.txt       # UTF-8 Python dependencies
│   └── main.py                # FastAPI application setup & router mounting
├── .env.example               # Frontend environment template
├── .gitignore                 # Git ignore rules (secrets, build, cache, archives)
├── package.json               # Frontend dependencies & scripts
├── vite.config.js             # Vite bundler configuration
└── README.md                  # Project documentation
```

---

## 🛠️ Tech Stack

- **Frontend:** React 18, Vite, React Router DOM, Leaflet, React-Leaflet, Lucide Icons, Recharts
- **Backend:** Python 3.10+, FastAPI, Starlette, Motor (Async MongoDB), Pydantic v2
- **Database:** MongoDB Atlas / Local MongoDB
- **Security:** HMAC-SHA256 JWT, PBKDF2-SHA256 password hashing
- **Payments:** Stripe API (Payment Intents & Webhooks)
- **Real-Time:** WebSockets for live fleet telemetry
- **Maps:** Leaflet & OpenStreetMap, optional Mapbox Traffic Directions

---

## 🚀 Getting Started

### Prerequisites

- Node.js (v18 or higher) & npm
- Python (v3.10 or higher) & pip
- MongoDB (running locally or MongoDB Atlas connection string)

---

### Backend Setup (FastAPI)

1. Navigate to the server folder:
   ```bash
   cd server
   ```

2. Create and activate a Python virtual environment:
   ```bash
   # Windows (PowerShell)
   python -m venv venv
   .\venv\Scripts\Activate.ps1

   # Linux / macOS
   python3 -m venv venv
   source venv/bin/activate
   ```

3. Install required packages:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure your `.env` file:
   ```bash
   cp .env.example .env
   ```
   *Edit `.env` to configure your MongoDB connection string and generate a secure auth secret.*

5. Run the FastAPI development server:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
   Interactive API documentation will be available at:
   - Swagger UI: `http://localhost:8000/docs`
   - ReDoc: `http://localhost:8000/redoc`

6. Configure an admin account (optional if `ADMIN_PASSWORD` is already set in `server/.env`):
   ```bash
   python reset_admin.py
   ```

7. Run the automated backend tests (from project root):
   ```bash
   python -m unittest discover -s server -p "test_*.py" -v
   ```

---

### Frontend Setup (React + Vite)

1. Open a new terminal in the project root:
   ```bash
   cd .. # from server directory
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure frontend environment variables:
   ```bash
   cp .env.example .env
   ```
   *Set `VITE_API_URL=http://localhost:8000` and (for live Stripe checkout) `VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...`.*

4. Start the Vite development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## 🔐 Environment Configuration

Create a `.env` file in the `server/` directory:

```env
# Server Port
PORT=8000

# Allowed frontend origins (comma-separated, never '*' when credentials are enabled)
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# MongoDB URI and Database Name
MONGO_URI=mongodb://localhost:27017
DB_NAME=rental_car_db

# Initial Admin Account Setup (min 8 chars)
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@rideeasy.com
ADMIN_PASSWORD=replace_with_a_strong_admin_password

# JWT & Authentication Secret (at least 32 random characters)
AUTH_SECRET=your_super_secret_auth_key_replace_this
JWT_SECRET=your_super_secret_auth_key_replace_this

# Stripe API Keys (optional for mock testing, required for live payments)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# IoT / Telemetry Device Key for GPS ingestion
DEVICE_API_KEY=your_device_telemetry_key

# Optional Mapbox Access Token for live traffic ETA
MAPBOX_ACCESS_TOKEN=pk....
```

---

## 📡 API Reference

### 🔐 Authentication (`routers/auth.py`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/auth/me` | User / Admin | Validate token and retrieve identity |
| `POST` | `/api/admin/login` | Public | Authenticate administrator and issue token |
| `POST` | `/api/login` | Public | Authenticate customer and issue token |
| `POST` | `/api/auth/send-otp` | Public | Generate and send 6-digit registration OTP (with expiry) |
| `POST` | `/api/auth/verify-otp` | Public | Verify registration OTP code |
| `POST` | `/api/register` | Public | Register new OTP-verified customer account |
| `POST` | `/api/uploads` | Authenticated | Upload verification or inspection documents |
| `GET` | `/api/users/{id}/verification` | Owner / Admin | Retrieve document verification status |
| `PUT` | `/api/users/{id}/verification` | Owner / Admin | Submit KYC documents for verification |

### 🚗 Vehicle Bookings (`routers/bookings.py`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/bookings` | Authenticated | Create booking with server-side price recalculation |
| `POST` | `/api/corporate/bookings` | Authenticated | Submit and persist corporate rental booking |
| `GET` | `/api/users/{email}/bookings` | Owner / Admin | Retrieve all bookings for a user |
| `PUT` | `/api/bookings/{id}/status` | Admin | Update booking lifecycle status |
| `GET` | `/api/bookings/{id}/late-fee` | Authenticated | Calculate late return fee |
| `GET` | `/api/bookings/{id}/refund-policy` | Authenticated | Calculate cancellation refund percentage |
| `POST` | `/api/bookings/{id}/cancel` | Authenticated | Cancel booking and release vehicle |
| `PUT` | `/api/bookings/{id}/extend` | Authenticated | Extend rental duration |
| `POST` | `/api/bookings/{id}/damage` | Authenticated | Submit unified vehicle damage report |
| `GET` | `/api/bookings/{id}/damage` | Authenticated | Get damage reports for booking |
| `POST` | `/api/bookings/{id}/inspection` | Authenticated | Submit check-in / check-out inspection |
| `GET` | `/api/bookings/{id}/inspection/comparison` | Authenticated | Compare pickup vs drop-off condition |

### 💳 Payments & Wallet (`routers/payments.py`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/create-payment-intent` | Authenticated | Initialize Stripe payment intent with deposit |
| `POST` | `/api/stripe/webhook` | Stripe | Webhook listener for payment completion |
| `PUT` | `/api/bookings/{id}/payment` | Authenticated | Record payment confirmation on booking |
| `GET` | `/api/bookings/{id}/deposit-ledger` | Authenticated | View security deposit breakdown |
| `POST` | `/api/pricing/calculate` | Public | Calculate subtotal with dynamic surcharges |
| `POST` | `/api/pricing/predictive` | Public | Calculate predictive demand pricing |
| `POST` | `/api/promo/validate` | Public | Validate promotional code in database |
| `GET` | `/api/users/{email}/wallet` | Owner / Admin | Retrieve in-app wallet balance |
| `GET` | `/api/users/{email}/loyalty` | Owner / Admin | Retrieve user loyalty tier and benefits |
| `POST` | `/api/users/{email}/wallet/credit` | Owner / Admin | Credit loyalty points to wallet |
| `POST` | `/api/users/{email}/wallet/redeem` | Owner / Admin | Redeem wallet points for discount |

### 🛠️ Admin Management (`routers/admin.py`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/admin/vehicles` | **Admin Only** | Add new vehicle to fleet |
| `GET` | `/api/admin/vehicles` | **Admin Only** | List vehicles for management |
| `GET` | `/api/admin/users` | **Admin Only** | List registered users |
| `PUT` | `/api/admin/users/{id}/verify` | **Admin Only** | Approve or reject user KYC document |
| `GET` | `/api/admin/bookings` | **Admin Only** | List all bookings across users |
| `GET` | `/api/admin/branch-analytics` | **Admin Only** | Get revenue and trip statistics by branch |
| `POST` | `/api/admin/maintenance` | **Admin Only** | Create fleet maintenance work order |
| `GET` | `/api/admin/maintenance` | **Admin Only** | List maintenance work orders |
| `PATCH` | `/api/admin/maintenance/{id}` | **Admin Only** | Update maintenance work order status |
| `GET` | `/api/admin/marketplace/listings` | **Admin Only** | Review peer-to-peer vehicle listings |
| `PATCH` | `/api/admin/marketplace/listings/{id}/status` | **Admin Only** | Approve or reject marketplace listing |
| `GET` | `/api/dashboard-stats` | Public / Admin | Aggregated dashboard KPI statistics |

### 🛰️ Live Fleet & IoT Telemetry (`routers/fleet.py`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/fleet-live/telemetry` | Device Key | Ingest live GPS, fuel, battery & speed telemetry |
| `GET` | `/api/fleet-live/route` | Public | Query Mapbox driving route with traffic |
| `GET` | `/api/fleet-live/history` | Public | Telemetry time-series history |
| `GET` | `/api/fleet-live/incidents` | Public | Active safety incidents (overspeed, geofence) |
| `PATCH` | `/api/fleet-live/incidents/{id}` | Authenticated | Acknowledge or resolve fleet incident |
| `GET` | `/api/fleet-live/snapshot` | Public | Current snapshot of all fleet coordinates |
| `GET` | `/api/bookings/{id}/live-trip` | Authenticated | Live trip status for active rental |
| `POST` | `/api/bookings/{id}/sos` | Authenticated | Trigger emergency SOS alert |
| `WS` | `/ws/fleet-live` | Public | WebSocket stream of live vehicle movements |
| `POST` | `/api/recommendations` | Public | Trip-tailored vehicle recommendation engine |
| `POST` | `/api/fraud/risk` | Public | Automated fraud risk assessment |
| `POST` | `/api/geofence/check` | Public | Validate pickup coordinate against geofence |

---

## 👤 Author

**Tamanna Regar**  
- GitHub: [@Tamanna-Regar](https://github.com/Tamanna-Regar)  
- LinkedIn: [Tamanna Regar](https://linkedin.com/in/tamanna-regar-139a21382)
-   backend:  https://renatl-car-ie8p.onrender.com
- frontend : https://ride-easy-app.netlify.app/
