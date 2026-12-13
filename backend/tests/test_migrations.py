"""Exercise the clean-clone database path with the real Alembic history."""

import os
from pathlib import Path
import subprocess
import sys

from sqlalchemy import create_engine, text


def test_fresh_sqlite_database_can_migrate_and_seed(tmp_path: Path) -> None:
    database_url = f"sqlite:///{(tmp_path / 'catalog.db').as_posix()}"
    env = {**os.environ, "TASTERA_DATABASE_URL": database_url}
    backend = Path(__file__).resolve().parents[1]
    for args in (("alembic", "upgrade", "head"), ("app.seed_catalog",)):
        subprocess.run([sys.executable, "-m", *args], cwd=backend, env=env, check=True)

    engine = create_engine(database_url)
    try:
        with engine.connect() as connection:
            assert connection.execute(text("SELECT title FROM media_items WHERE id = 'arrival'")).scalar_one() == "Arrival"
            assert connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    finally:
        engine.dispose()
