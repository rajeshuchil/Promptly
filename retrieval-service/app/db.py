"""Direct psycopg access to Neon. Schema is owned by Drizzle (see
src/lib/db/schema/design-system-embeddings.ts); this module never runs DDL."""
from psycopg_pool import ConnectionPool

from .config import Settings


def make_pool(settings: Settings) -> ConnectionPool:
    return ConnectionPool(
        settings.database_url,
        min_size=0,  # Neon scales to zero; do not hold idle connections
        max_size=5,
        max_idle=60,
        open=False,
        check=ConnectionPool.check_connection,
        # Neon's pooled endpoint (PgBouncer, transaction mode) can't keep
        # server-side prepared statements.
        kwargs={"prepare_threshold": None, "connect_timeout": 10},
    )
