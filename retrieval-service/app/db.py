"""Direct psycopg access to Neon. Schema is owned by Drizzle (see
src/lib/db/schema/design-system-embeddings.ts); this module never runs DDL."""
from psycopg_pool import ConnectionPool

from .config import Settings


def make_pool(settings: Settings) -> ConnectionPool:
    return ConnectionPool(
        settings.database_url,
        # Keep one connection open: a fresh Neon connection costs ~3s (TLS + auth over the
        # WAN), which on its own nearly exhausts the caller's request timeout.
        min_size=1,
        max_size=5,
        open=False,
        check=ConnectionPool.check_connection,
        # Neon's pooled endpoint (PgBouncer, transaction mode) can't keep
        # server-side prepared statements.
        # autocommit: every endpoint is a single statement (or uses an explicit
        # transaction), and without it each request pays extra BEGIN/COMMIT round trips.
        kwargs={"prepare_threshold": None, "connect_timeout": 10, "autocommit": True},
    )
