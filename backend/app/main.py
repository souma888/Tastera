"""TASTERA FastAPI application entry point."""

from contextlib import asynccontextmanager
import logging
from os import getenv
from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy.exc import SQLAlchemyError

from app.api.v1.auth import router as auth_router
from app.api.v1.ai import router as ai_router
from app.api.v1.evaluation import router as evaluation_router
from app.api.v1.media import router as media_router
from app.api.v1.recommendations import router as recommendations_router
from app.api.v1.saved import router as saved_router
from app.api.v1.social import router as social_router
from app.core.database import engine
from app.core.rate_limit import limiter

logger = logging.getLogger("tastera")


def migration_config() -> Config:
    backend_dir = Path(__file__).resolve().parents[1]
    config = Config(str(backend_dir / "alembic.ini"))
    config.set_main_option("script_location", str(backend_dir / "alembic"))
    return config


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Apply pending migrations before serving on a configured database."""
    if getenv("TASTERA_DATABASE_URL"):
        command.upgrade(migration_config(), "head")
        logger.info("Database schema is up to date.")
    yield

app = FastAPI(
    title="TASTERA API",
    description="Personalized discovery across movies, books, and music.",
    version="0.1.0",
    lifespan=lifespan,
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

cors_origins = tuple(
    origin.strip()
    for origin in getenv(
        "TASTERA_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
    ).split(",")
    if origin.strip()
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(media_router, prefix="/api/v1")
app.include_router(ai_router, prefix="/api/v1")
app.include_router(evaluation_router, prefix="/api/v1")
app.include_router(auth_router, prefix="/api/v1")
app.include_router(saved_router, prefix="/api/v1")
app.include_router(recommendations_router, prefix="/api/v1")
app.include_router(social_router, prefix="/api/v1")


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    """Return a lightweight service health response."""
    return {"status": "ok", "service": "tastera-api"}


@app.get("/ready", tags=["health"])
def readiness_check() -> dict[str, str]:
    """Check that the database is reachable and the schema is at Alembic head."""
    expected = set(ScriptDirectory.from_config(migration_config()).get_heads())
    try:
        with engine.connect() as connection:
            current = set(MigrationContext.configure(connection).get_current_heads())
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database unavailable.") from None
    if current != expected:
        raise HTTPException(status_code=503, detail="Database schema is not ready.")
    return {"status": "ready", "service": "tastera-api"}
