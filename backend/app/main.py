import math
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import json


class _SafeEncoder(json.JSONEncoder):
    """Replace NaN/Inf floats with null so FastAPI never 500s on bad ML outputs."""
    def iterencode(self, o, _one_shot=False):
        return super().iterencode(self._sanitize(o), _one_shot)

    def _sanitize(self, obj):
        if isinstance(obj, float):
            return None if not math.isfinite(obj) else obj
        if isinstance(obj, dict):
            return {k: self._sanitize(v) for k, v in obj.items()}
        if isinstance(obj, list):
            return [self._sanitize(v) for v in obj]
        return obj

from backend.app.api.routes.routes import analytics, ml, races
from backend.app.core.config import CORS_ORIGINS

app = FastAPI(title="F1 Race Intelligence API",
             default_response_class=JSONResponse)


@app.middleware("http")
async def sanitize_nan(request, call_next):
    """Catch ValueError from NaN serialisation and return a clean 500."""
    try:
        return await call_next(request)
    except ValueError as exc:
        if "out of range float" in str(exc).lower():
            return JSONResponse({"detail": "Response contained non-finite float values"}, status_code=500)
        raise
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS,
                   allow_methods=["*"], allow_headers=["*"])

app.include_router(races)
app.include_router(analytics)
app.include_router(ml)


@app.get("/health")
def health():
    return {"status": "ok"}