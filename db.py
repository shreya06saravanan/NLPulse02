"""PostgreSQL access. One short transaction per request; always parameterised queries."""
import time
from contextlib import contextmanager
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from . import config

@contextmanager
def tx():
    conn = psycopg.connect(config.DATABASE_URL, row_factory=dict_row)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def init_schema(retries: int = 30) -> None:
    """Wait for the database container, then create any missing tables."""
    sql = (Path(__file__).parent / "schema.sql").read_text()
    for attempt in range(retries):
        try:
            with tx() as db:
                for statement in sql.split(";"):
                    if statement.strip():
                        db.execute(statement)
            return
        except psycopg.OperationalError:
            if attempt == retries - 1:
                raise
            time.sleep(2)

def notify(db, user_id: int, title: str, body: str, link: str = "") -> None:
    db.execute("INSERT INTO notifications (user_id, title, body, link) VALUES (%s,%s,%s,%s)",
               (user_id, title, body, link))
