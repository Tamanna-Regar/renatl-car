from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from config import CORS_ORIGINS, PORT, UPLOAD_DIR
from database import seed_initial_data
from routers.auth import router as auth_router
from routers.admin import router as admin_router
from routers.bookings import router as bookings_router
from routers.payments import router as payments_router
from routers.fleet import router as fleet_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup tasks: seed default promos and collections
    await seed_initial_data()
    yield
    # Shutdown tasks (if any)


app = FastAPI(
    title="Rental Car Platform API",
    description="Full-stack vehicle rental backend with modular architecture, secure payments, and live fleet telemetry.",
    version="2.0.0",
    lifespan=lifespan,
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=r"^https://[a-z0-9-]+(--[a-z0-9-]+)?\.netlify\.app$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Static files for document & photo uploads
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# Include modular routers
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(bookings_router)
app.include_router(payments_router)
app.include_router(fleet_router)


@app.get("/")
async def root():
    return {
        "success": True,
        "service": "Rental Car Platform API",
        "status": "online",
        "version": "2.0.0"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=PORT, reload=True)