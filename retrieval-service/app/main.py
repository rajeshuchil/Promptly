import hashlib
import json
import logging
import time
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg.types.json import Jsonb

from .config import EMBEDDING_DIMENSIONS, get_settings
from .db import make_pool
from .embeddings import Embedder, to_pgvector
from .errors import ServiceError
from .schemas import (
    IngestRequest,
    IngestResponse,
    RetrieveRequest,
    RetrieveResponse,
    RetrieveResult,
)
from .security import require_internal_key

log = logging.getLogger("retrieval")
if not log.handlers:  # uvicorn only configures its own loggers; make our INFO timings visible
    _h = logging.StreamHandler()
    _h.setFormatter(logging.Formatter("%(levelname)s:     [retrieval] %(message)s"))
    log.addHandler(_h)
    log.setLevel(logging.INFO)
    log.propagate = False


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()  # fails fast if required env vars are missing
    app.state.pool = make_pool(settings)
    app.state.pool.open()
    try:  # warm the first connection so the first real request isn't a cold start
        t0 = time.perf_counter()
        with app.state.pool.connection(timeout=15) as conn:
            conn.execute("SELECT 1")
        log.info("db warm-up ok in %.0f ms", (time.perf_counter() - t0) * 1000)
    except Exception as e:  # never block startup; /health reports the real state
        log.warning("db warm-up failed: %s", type(e).__name__)
    app.state.embedder = Embedder(settings)
    yield
    app.state.embedder.close()
    app.state.pool.close()


# No CORS middleware: callers are server-to-server (Next.js), never browsers.
app = FastAPI(title="Promptly Retrieval Service", lifespan=lifespan)


@app.exception_handler(ServiceError)
async def service_error_handler(_: Request, exc: ServiceError):
    headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after else None
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": exc.message}},
        headers=headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError):
    errors = [{"loc": list(e["loc"]), "msg": e["msg"]} for e in exc.errors()]
    return JSONResponse(
        status_code=422,
        content={"error": {"code": "invalid_request", "message": "Invalid request body", "details": errors}},
    )


def content_hash(model: str, name: str, category: str, content: str, metadata: dict) -> str:
    """sha256 over content + metadata, plus name/category (both are embedded or
    returned) and the model/dimensions so a model change forces re-embedding."""
    payload = json.dumps(
        {
            "model": model,
            "dims": EMBEDDING_DIMENSIONS,
            "name": name,
            "category": category,
            "content": content,
            "metadata": metadata,
        },
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return hashlib.sha256(payload.encode()).hexdigest()


@app.get("/health")
def health(request: Request):
    checks = {"database": False, "pgvector": False, "table": False}
    try:
        with request.app.state.pool.connection(timeout=10) as conn:
            conn.execute("SELECT 1")
            checks["database"] = True
            checks["pgvector"] = conn.execute(
                "SELECT 1 FROM pg_extension WHERE extname = 'vector'"
            ).fetchone() is not None
            checks["table"] = conn.execute(
                "SELECT to_regclass('public.design_system_embeddings') IS NOT NULL"
            ).fetchone()[0]
    except Exception as e:  # report, never leak connection details
        log.warning("health check failed: %s", type(e).__name__)
    ok = all(checks.values())
    return JSONResponse(
        status_code=200 if ok else 503,
        content={
            "status": "ok" if ok else "degraded",
            "embedding_model": get_settings().embedding_model,
            "dimensions": EMBEDDING_DIMENSIONS,
            "checks": checks,
        },
    )


@app.post("/ingest", response_model=IngestResponse, dependencies=[Depends(require_internal_key)])
def ingest(body: IngestRequest, request: Request):
    pool, embedder = request.app.state.pool, request.app.state.embedder
    model = embedder.model
    hashes = {
        e.entry_id: content_hash(model, e.name, e.category, e.content, e.metadata)
        for e in body.entries
    }

    try:
        with pool.connection(timeout=10) as conn:
            rows = conn.execute(
                "SELECT entry_id, content_hash FROM design_system_embeddings WHERE entry_id = ANY(%s)",
                (list(hashes),),
            ).fetchall()
    except Exception as e:
        log.error("ingest read failed: %s", e)
        raise ServiceError(503, "database_unavailable", "Database unavailable")
    existing = dict(rows)

    todo = [e for e in body.entries if existing.get(e.entry_id) != hashes[e.entry_id]]
    skipped = len(body.entries) - len(todo)
    calls_before = embedder.calls

    if todo:
        vectors = embedder.embed_documents([(e.name, e.content) for e in todo])
        try:
            with pool.connection(timeout=10) as conn, conn.transaction():
                for e, vec in zip(todo, vectors):
                    conn.execute(
                        """
                        INSERT INTO design_system_embeddings
                          (entry_id, name, category, content, metadata, content_hash, embedding)
                        VALUES (%s, %s, %s, %s, %s, %s, %s::vector)
                        ON CONFLICT (entry_id) DO UPDATE SET
                          name = EXCLUDED.name,
                          category = EXCLUDED.category,
                          content = EXCLUDED.content,
                          metadata = EXCLUDED.metadata,
                          content_hash = EXCLUDED.content_hash,
                          embedding = EXCLUDED.embedding,
                          updated_at = now()
                        """,
                        (e.entry_id, e.name, e.category, e.content, Jsonb(e.metadata),
                         hashes[e.entry_id], to_pgvector(vec)),
                    )
        except Exception as e:
            log.error("ingest write failed: %s", e)
            raise ServiceError(503, "database_unavailable", "Database write failed")

    return IngestResponse(
        received=len(body.entries),
        skipped=skipped,
        upserted=len(todo),
        embedding_calls=embedder.calls - calls_before,
        model=model,
        dimensions=EMBEDDING_DIMENSIONS,
    )


@app.post("/retrieve", response_model=RetrieveResponse, dependencies=[Depends(require_internal_key)])
def retrieve(body: RetrieveRequest, request: Request, response: Response):
    pool, embedder = request.app.state.pool, request.app.state.embedder
    t0 = time.perf_counter()
    vec = to_pgvector(embedder.embed_query(body.query))
    t_embed = time.perf_counter()
    try:
        with pool.connection(timeout=10) as conn:
            t_conn = time.perf_counter()
            rows = conn.execute(
                """
                SELECT entry_id, name, category, content, metadata,
                       1 - (embedding <=> %(q)s::vector) AS similarity_score
                FROM design_system_embeddings
                WHERE (%(cat)s::text IS NULL OR category = %(cat)s)
                ORDER BY embedding <=> %(q)s::vector
                LIMIT %(k)s
                """,
                {"q": vec, "cat": body.category, "k": body.top_k},
            ).fetchall()
    except Exception as e:
        log.error("retrieve failed: %s", e)
        raise ServiceError(503, "database_unavailable", "Database unavailable")
    t_end = time.perf_counter()
    embed_ms, conn_ms, query_ms, total_ms = (
        (t_embed - t0) * 1000, (t_conn - t_embed) * 1000, (t_end - t_conn) * 1000, (t_end - t0) * 1000,
    )
    # Timings only — never the query text, key or connection details.
    log.info("retrieve ok results=%d embed_ms=%.0f db_connect_ms=%.0f db_query_ms=%.0f total_ms=%.0f",
             len(rows), embed_ms, conn_ms, query_ms, total_ms)
    response.headers["Server-Timing"] = (
        f"embed;dur={embed_ms:.0f}, db_connect;dur={conn_ms:.0f}, db_query;dur={query_ms:.0f}, total;dur={total_ms:.0f}"
    )
    return RetrieveResponse(
        query=body.query,
        results=[
            RetrieveResult(entry_id=r[0], name=r[1], category=r[2], content=r[3],
                           metadata=r[4], similarity_score=float(r[5]))
            for r in rows
        ],
    )
