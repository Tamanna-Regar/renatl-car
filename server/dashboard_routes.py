# Compatibility shim: routes are now maintained in routers/admin.py
from routers.admin import router

__all__ = ["router"]