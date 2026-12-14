# Promptly retrieval service

FastAPI + pgvector service that embeds and retrieves design-system catalog entries.
Schema is owned by Drizzle in the root app (`design_system_embeddings`); this service never runs DDL.

- Embeddings: Gemini `gemini-embedding-2`, 768 dims, task given via text prefix (no `task_type`).
- Auth: `X-Internal-API-Key` must equal `RETRIEVAL_API_KEY` (for `/ingest`, `/retrieve`). No CORS.

## Run locally
```bash
cd retrieval-service
uv venv --python 3.11 && source .venv/bin/activate
uv pip install -r requirements.txt
cp .env.example .env   # or reuse the root .env.local (read as a fallback)
uvicorn app.main:app --port 8000
```
Ingest the catalog from the repo root (after the Drizzle migration is applied): `npm run ingest:catalog`.

Endpoints: `GET /health`, `POST /ingest`, `POST /retrieve`.
