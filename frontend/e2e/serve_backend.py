"""Launch the real API on a disposable, migrated SQLite database for browser tests."""

from os import environ
from pathlib import Path
from tempfile import TemporaryDirectory


def main() -> None:
    with TemporaryDirectory(prefix="tastera-browser-") as directory:
        database = (Path(directory) / "catalog.db").as_posix()
        environ["TASTERA_DATABASE_URL"] = f"sqlite:///{database}"
        environ["TASTERA_AUTH_SECRET"] = "tastera-local-browser-test-key-only-32-bytes"
        environ["TASTERA_CORS_ORIGINS"] = "http://127.0.0.1:5181"

        import uvicorn
        from alembic import command
        from app.core.database import engine
        from app.main import app, migration_config
        from app.seed_catalog import seed_catalog

        command.upgrade(migration_config(), "head")
        seed_catalog()
        try:
            uvicorn.run(app, host="127.0.0.1", port=8101)
        finally:
            engine.dispose()


if __name__ == "__main__":
    main()
