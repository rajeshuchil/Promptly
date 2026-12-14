# Promptly

**Describe a website in plain English and get a themed, editable landing page, planned by an LLM that is grounded in a retrieved design-system catalog.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-retrieval%20service-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![pgvector](https://img.shields.io/badge/Postgres-pgvector-336791?style=flat-square&logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)

[Live demo](https://promptly-seven-mu.vercel.app/) · [Retrieval service health](https://promptly-nsxf.onrender.com/health) · [Issues](https://github.com/rajeshuchil/Promptly/issues)

> Promptly was previously named FastApp; some internal strings and prompts still use the old name.
> **Status:** a working portfolio/prototype. Authentication is a demo (see [Limitations](#limitations-and-known-issues)), and in-app deployment is simulated.

---

## What it does

1. You write a prompt (max 2,000 characters) in the `/build` workspace.
2. The server retrieves the most relevant design-system entries (RAG), builds a planner prompt, and asks an LLM for a **structured JSON page specification**.
3. The spec is validated with Zod, checked for completeness, saved to Postgres, and streamed back as progress events.
4. The browser renders the spec with **React components from a fixed library** inside a preview iframe (desktop, tablet, mobile).
5. You can edit the page in natural language, browse and restore revisions, and export it as a standalone HTML file or ZIP.

**The LLM does not write HTML or JSX.** It produces a JSON spec (theme, design tokens, and an ordered list of sections with a `type`, `variant` and `props`). The page is rendered by `PageRenderer`, which maps each section to one of 13 prebuilt components.

## Features

| Feature | Status |
|---|---|
| Prompt → structured page spec (planner), React rendering, responsive preview | Working |
| Retrieval-augmented planning (FastAPI + pgvector) with full-catalog fallback | Working (warm path verified in production) |
| Multi-provider LLM routing with fallback chain | Working; individual free models are unreliable (see below) |
| SSE progress events (`planning`, `generating`, `validating`, `saving`, `complete`) | Working |
| Natural-language edits with plan diffing, revision history, restore | Working (edits use the full catalog, not RAG) |
| Export: single HTML file, ZIP (`index.html`, empty `assets/`, `README.md`) | Working; output loads Tailwind and fonts from CDNs at view time |
| Projects: list, favorite, duplicate, delete, timeline | Working |
| Usage log and plan quota (Free 10 / Pro 100 / Enterprise 10,000 per month) | Working in production mode; token and cost figures are estimates |
| Templates / blueprints that constrain the planner | Working |
| Deploy button | **Simulated**: mock provider by default; the "vercel" provider also fakes the deployment and returns a placeholder URL |
| Stripe billing | **Demo/mock mode** unless real keys are configured; not production-hardened |
| Authentication | **Demo**: email-only credentials login with auto-registration (no password check) |

## Architecture

```
 Browser (React 19, Next.js App Router)
   │  /build  →  useGenerationStream → POST /api/generate   (SSE response)
   │
   ▼
 Next.js on Vercel ─── /api/generate ──────────────────────────────────────────┐
   │ 1 auth (Auth.js session) + quota (EntitlementsService) + Zod request check │
   │ 2 PlannerService.generatePlanWithRetry (up to 3 attempts)                  │
   │      ├─ retrieval (once per request, memoized across attempts)             │
   │      │     POST {RETRIEVAL_SERVICE_URL}/retrieve  X-Internal-API-Key       │
   │      │     8 s timeout → on any failure: full design catalog               │
   │      └─ RoutingProvider.generateStructured(PlanSchema)                     │
   │            Groq / Gemini / OpenAI / Anthropic → OpenRouter → Gemini        │
   │ 3 completeness check (assessPlan); keep best plan if retries run out       │
   │ 4 save project + timeline events + usage log (Drizzle → Neon Postgres)    │
   └─ SSE events back to the browser ◄──────────────────────────────────────────┘
        │
        ▼
 PreviewFrame: PageRenderer(spec) rendered via a React portal into an iframe

 Retrieval (separate service)
 Render web service (FastAPI, Python 3.11)       Neon Postgres + pgvector
   POST /retrieve ── embed query (Gemini, 768-d) ──▶ design_system_embeddings
                     cosine search, ORDER BY embedding <=> query, LIMIT top_k
```

The Next.js app and the retrieval service are deployed separately and may use different `DATABASE_URL` values. The retrieval service only needs the database that holds `design_system_embeddings`; the Next.js app needs the database that holds users and projects. In local development both use the same Neon database.

## How generation works

Traced from `src/app/api/generate/route.ts`:

1. **Request:** `useGenerationStream.generate()` POSTs `{prompt, style?, templateId?}`. The route requires a session (401 otherwise), checks the monthly quota (403 `LIMIT_EXCEEDED`), and validates the body with `GenerateRequestSchema`.
2. **Plan:** `PlannerService.generatePlanWithRetry(prompt, 2)` builds the prompt: system prompt, user prompt, a detected or selected blueprint (landing, dashboard, CRM, portfolio, …), optional template constraints, and the design context from retrieval. A template with a preset skips the LLM entirely.
3. **Structured output:** `generateStructured` asks the model for JSON matching `PlanSchema` and validates the result with Zod. How the schema is enforced differs by provider (Gemini `responseSchema`, OpenAI `json_schema`, Groq/OpenRouter JSON mode with the schema in the prompt, Anthropic prompt-only).
4. **Completeness:** `assessPlan` requires at least 3 sections and the key props per section type (for example hero `headline`, `subheadline`, `primaryCTA`). Incomplete plans are retried with 1 s and 2 s backoff, and the best attempt is returned if all fail.
5. **Persist:** a `projects` row stores the prompt and `generatedMeta.plan` (the JSON spec), and a timeline event and usage log are written. `generatedHtml` holds only a small placeholder document; the real page is rendered from the plan.
6. **Render:** the `complete` event carries the plan; `PreviewFrame` renders `PageRenderer` into the iframe. Export and deploy compile the same spec to a static HTML string using server-side rendering.

### Streaming

`/api/generate` streams **progress events**, not LLM tokens. Event names emitted by the route: `planning`, `generating` (carries the plan), `validating`, `saving`, `complete`, `warning` (provider fallback notice) and `error`. The browser reads them with `fetch` + `ReadableStream`, buffers on blank lines, and parses `event:`/`data:` lines. Starting a new stream aborts the previous one client-side; there is no cancel button and no reconnection.

### Legacy modules

`src/lib/ai/generator` (HTML generation) and the HTML repair/quality scoring in `src/lib/ai/validator` are **not part of the active generation path**: the route imports `GeneratorService` but never calls it, and the validator only runs on a placeholder document. Code in the repo for HTML streaming, accessibility or layout scoring should be treated as inactive.

## RAG implementation

Source: `src/lib/ai/retrieval/` (client) and `retrieval-service/app/` (FastAPI).

| Aspect | Implementation |
|---|---|
| What is indexed | The design catalog (`src/lib/design-system`): sections, components, layouts and style patterns. 28 entries: 11 section, 5 component, 7 layout, 5 pattern |
| Chunking | None. Each catalog entry is one document |
| Embedding | Gemini `gemini-embedding-2` (service default, override with `EMBEDDING_MODEL`), 768 dimensions requested explicitly via `outputDimensionality` |
| Document / query format | `title: {name} \| text: {content}` for documents; `task: search result \| query: {query}` for queries |
| Storage | `design_system_embeddings` (`entry_id` unique, `name`, `category`, `content`, `metadata` jsonb, `content_hash`, `embedding vector(768)`, timestamps) |
| Index | HNSW with `vector_cosine_ops`, created by the migration. Whether the planner uses it at runtime has **not** been verified with `EXPLAIN` (with 28 rows a sequential scan is likely) |
| Query | `1 - (embedding <=> query)` as similarity, `ORDER BY embedding <=> query LIMIT top_k`, optional `category` filter |
| Top-K and filtering | `top_k = 8`; entries with similarity ≥ 0.55 are kept; fewer than 3 survivors → full catalog |
| Always included | Global rules (spacing, shadows, typography) are appended to the planner context whether or not retrieval succeeds |
| Timeout | 8,000 ms (`RETRIEVAL_TIMEOUT_MS`) |
| Memoization | One retrieval per request; planner retries reuse the result or the fallback |
| Failure handling | Any error, timeout, non-2xx, non-JSON or malformed payload, or missing config → full catalog, logged. Retrieval never fails a generation |
| Service auth | `X-Internal-API-Key`, constant-time comparison (`secrets.compare_digest`); no CORS; `/health` is public and returns no secrets |
| Ingestion | `npm run ingest:catalog` POSTs the catalog to `/ingest` in batches. Entries are hashed (model, dimensions, name, category, content, metadata) and only new or changed ones are re-embedded. Entries **removed** from the catalog are not deleted from the table |
| Embedding errors | 20 s timeout and 2 retries with backoff; 429/5xx mapped to service errors |

What retrieval influences: the design context in the **planner prompt**. The rendered output is still limited to the fixed component library, so RAG shapes the planner's choices (sections, theme, tokens, copy), not new component code.

**Telling RAG from fallback** (server logs only; the UI does not show it):
- Vercel: `[Retrieval] Injecting N entries into planner (retrieved in …ms)` → RAG.
- Vercel: `[Retrieval] Failed (…)`, `Only X/Y entries ≥ 0.55`, or `Not configured` → full-catalog fallback.
- Render: `retrieve ok results=… embed_ms=… db_connect_ms=… db_query_ms=… total_ms=…` (timings only).

### Verified in production

- `GET /health` returned `status: ok`, `gemini-embedding-2`, 768 dimensions, with database, pgvector and table checks all true.
- An authenticated `POST /retrieve` returned HTTP 200 with 8 results; the `Server-Timing` header showed about 522 ms embedding, 52 ms DB connect, 85 ms query, 659 ms total.
- A real generation on the live site logged `Injecting 8 entries into planner (retrieved in 945ms)` and rendered a page.

This shows the **warm** path works. It does not show that every generation uses RAG, that cold starts use RAG, or that retrieval quality has been evaluated.

## LLM provider routing

Source: `src/lib/ai/router.ts`, `src/lib/ai/providers/routing-provider.ts`, `src/lib/ai/models/catalog.ts`.

- **Selection:** the planner uses `AI_DEFAULT_PLANNER_MODEL` (default Groq `llama-3.3-70b-versatile`). Free-plan users and requests without a user are forced to that Groq model. Pro users may use the catalog models Gemini 2.5 Flash/Pro, GPT-4o, Claude 3.5 Sonnet, OpenRouter Llama 3.1 70B or Groq Llama; Enterprise is unrestricted.
- **Fallback (when the primary is Groq or Gemini):** OpenRouter `meta-llama/llama-3.3-70b-instruct:free` → `google/gemma-4-31b-it:free` → `openrouter/free` → Gemini 2.5 Flash (skipped if Gemini was the primary). The UI receives a `warning` event ("switching to backup model"). Any provider error triggers this: missing key, rate limit, unavailable model, or output that fails schema validation.
- **Usage:** each call is logged to `usage_logs`. Token counts are `characters / 4` estimates and fallback costs are recorded as 0, so the figures are approximations, not provider billing.
- **Observed in production logs (historical, not a guarantee):** Groq `llama-3.3-70b-versatile` reported the model unavailable, OpenRouter `meta-llama/llama-3.3-70b-instruct:free` reported the free model unavailable, and `google/gemma-4-31b-it:free` returned a provider error. The generation still succeeded. **Which provider completed it is unconfirmed** (the remaining candidates are `openrouter/free` and Gemini 2.5 Flash). Availability of the configured free models is not guaranteed.
- Provider implementations exist for Groq, Gemini, OpenAI, Anthropic and OpenRouter. Only Groq, OpenRouter and Gemini are in the default planner path; the others are used only if selected for a Pro/Enterprise user.

## Tech stack

| Area | Technology |
|---|---|
| App | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion |
| API / streaming | Route handlers, Server-Sent Events |
| Database | Neon PostgreSQL, Drizzle ORM and Drizzle Kit migrations, pgvector |
| Auth | Auth.js (next-auth v5 beta), credentials provider, JWT sessions |
| Validation | Zod |
| LLM | Groq, Gemini, OpenAI, Anthropic, OpenRouter over plain `fetch` |
| Retrieval | FastAPI, Uvicorn, psycopg 3 (connection pool), httpx, pydantic-settings |
| Billing / export | Stripe SDK (mock mode by default), JSZip |
| Hosting | Vercel (app), Render free web service (retrieval) |

## Project structure

```
src/
├── app/
│   ├── (dashboard)/           # auth-gated pages: build, projects, templates, settings, help
│   ├── api/
│   │   ├── generate/          # POST: SSE generation pipeline
│   │   ├── projects/[id]/     # edit (SSE), revisions, timeline, export, deploy (simulated), duplicate
│   │   ├── billing/ webhooks/ # Stripe checkout, portal, webhook
│   │   └── planner/           # standalone planner endpoint (not used by the UI)
│   └── page.tsx               # public landing page
├── components/
│   ├── build/                 # /build workspace (prompt panel, progress, preview stage)
│   ├── builder/               # PageRenderer + section registry
│   ├── library/               # the 13 renderable section components
│   └── preview/               # iframe preview, toolbar, device modes
├── lib/
│   ├── ai/                    # planner, providers + routing, retrieval client, models
│   │                          # (generator/, validator/ are legacy, see above)
│   ├── design-system/         # catalog source for RAG and the full-catalog fallback
│   ├── iterations/            # AI edits, plan diffing, revisions
│   ├── export/ deployments/ billing/ usage/ projects/ templates/ db/
retrieval-service/             # FastAPI service deployed on Render
scripts/ingest-catalog.ts      # catalog → /ingest
drizzle/migrations/            # SQL migrations (include CREATE EXTENSION vector)
```

## Local development

**Requirements:** Node.js 20+, npm, Python 3.11 with [`uv`](https://docs.astral.sh/uv/), a Neon Postgres database, a Gemini API key and a Groq API key.

```bash
git clone https://github.com/rajeshuchil/Promptly.git
cd Promptly
npm ci
```

Create `.env.local` (gitignored; there is no root env template). Fill in your own values (never commit this file):

```env
DATABASE_URL=...              # pooled Neon URL
DATABASE_URL_UNPOOLED=...     # direct Neon URL
AUTH_SECRET=...               # e.g. openssl rand -hex 32
AUTH_URL=http://localhost:3000
GROQ_API_KEY=...              # required by the env schema
GEMINI_API_KEY=...
OPENROUTER_API_KEY=...        # optional, used for fallback
OPENAI_API_KEY=...            # optional
ANTHROPIC_API_KEY=...         # optional
RETRIEVAL_SERVICE_URL=http://127.0.0.1:8000   # optional; unset → full catalog
RETRIEVAL_API_KEY=...         # >= 16 chars; must match the service
```

```bash
# 1. Database (creates tables and the pgvector extension)
npm run db:migrate

# 2. Retrieval service (second terminal)
cd retrieval-service
uv venv --python 3.11 && source .venv/bin/activate
uv pip install -r requirements.txt
cp .env.example .env          # set DATABASE_URL, GEMINI_API_KEY, RETRIEVAL_API_KEY
uvicorn app.main:app --port 8000

# 3. Ingest the catalog (repo root; `-- --dry` previews without sending)
npm run ingest:catalog

# 4. App
npm run dev                   # http://localhost:3000
```

Sign-in at `/login` accepts any email address and creates the account if it doesn't exist. **This is demo behaviour; do not use it for real users.**

Checks: `npx tsc --noEmit`, `npm run lint`, `npm run build`. The repository has no automated test suite, and `npm run lint` currently reports pre-existing errors (mostly `no-explicit-any`).

## Production deployment

| Part | Where | Notes |
|---|---|---|
| Frontend + API | Vercel, <https://promptly-seven-mu.vercel.app/> | Environment variables as above, plus `RETRIEVAL_SERVICE_URL=https://promptly-nsxf.onrender.com` and `RETRIEVAL_API_KEY` |
| Retrieval service | Render web service, <https://promptly-nsxf.onrender.com> | Root directory `retrieval-service`; build `pip install -r requirements.txt`; start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`; health check `/health`; Python pinned by `retrieval-service/.python-version` (3.11.13) |

Render environment variables: `DATABASE_URL` (the Neon database containing `design_system_embeddings`), `GEMINI_API_KEY`, `RETRIEVAL_API_KEY`. `RETRIEVAL_API_KEY` must be identical on Render and Vercel and is server-only (never `NEXT_PUBLIC_`). Changes to Vercel variables take effect after a redeploy. Set secrets only in the dashboards.

Verify:

```bash
curl https://promptly-nsxf.onrender.com/health
curl -s https://promptly-nsxf.onrender.com/retrieve \
  -H "Content-Type: application/json" -H "X-Internal-API-Key: $RETRIEVAL_API_KEY" \
  -d '{"query":"modern SaaS landing page with pricing","top_k":8}'
```

Then run a generation in the app and look for `[Retrieval] Injecting N entries…` in the Vercel logs.

## Troubleshooting

| Symptom | Check |
|---|---|
| Render build fails | Root Directory must be `retrieval-service`; confirm Python 3.11 from `.python-version` |
| Service exits at startup | `DATABASE_URL`, `GEMINI_API_KEY`, `RETRIEVAL_API_KEY` (≥ 16 chars) must all be set |
| `/health` returns 503 | The `checks` object shows which of `database`, `pgvector`, `table` failed; run `npm run db:migrate` against that database |
| `/retrieve` returns empty or irrelevant results | Table not populated: run `npm run ingest:catalog` against the right service URL |
| Embedding dimension errors | The column is `vector(768)` and the service is fixed to 768; changing models means re-ingesting |
| `401` from `/retrieve` | `RETRIEVAL_API_KEY` differs between Vercel and Render |
| Logs say "using full catalog" | Not configured, timeout (8 s), HTTP error, or fewer than 3 entries ≥ 0.55; the log line names the cause |
| First request after idle is slow or falls back | Render free-tier cold start (see below) |
| Generation fails or warns about backup models | A provider is unavailable or rate-limited; check `[RoutingProvider]` log lines and which API keys are set |
| `Planner generation failed` / schema errors | The model returned JSON that failed `PlanSchema`; the planner retries incomplete plans but rethrows schema failures once every provider has failed |
| Neon connection timeouts on Node 20 | `npm run dev`/`start` already pass `--network-family-autoselection-attempt-timeout=5000` |

## Limitations and known issues

- **Cold starts are unverified.** Render's free tier spins a service down after about 15 minutes without traffic and takes roughly a minute to wake it, far above the 8 s retrieval timeout. A first request after idle will likely fall back to the full catalog, which is a working but non-RAG generation. This has not been measured in production.
- **No retrieval evaluation.** There is no Recall@K or relevance benchmark; top-K 8 and the 0.55 threshold were tuned by hand on a 28-entry catalog.
- **The HNSW index is configured, not proven in use.** No `EXPLAIN` plan has been captured.
- **Catalog content is partly legacy.** Entries still contain HTML/Tailwind guidance written for an earlier HTML generator, while the planner now emits a JSON spec limited to the component library.
- **Edits don't use RAG.** `IterationService` sends the full catalog.
- **Provider availability.** The default and fallback chain relies on free models, and several were observed unavailable. The model that actually completed the observed run is unknown.
- **Recorded model name is not always accurate.** The project's `generatorMeta.model` is hard-coded to `gemini-2.5-flash` regardless of which provider answered; use `usage_logs` for real provider names.
- **Usage and cost are estimates**, not provider billing.
- **Simulated features:** Deploy, and Stripe unless configured with real keys.
- **Demo authentication and billing paths are not secure** (see below). Do not expose real user data or payments on this code as-is.
- **Exports are not self-contained.** The HTML loads Tailwind (CDN) and Google Fonts at view time; React/Next.js export formats return 501.
- **No automated tests**, and lint currently fails on pre-existing issues.

### Security notes

Email-only login with auto-registration means anyone who knows an email address can sign in as that user. The Stripe webhook accepts unsigned events when it is in mock mode or when no webhook secret is configured. Both are intended for local demos and must be replaced (real credentials or OAuth, mandatory webhook signature verification) before handling real users or payments.

## Roadmap

- [ ] Replace demo auth (OAuth or password hashing) and require Stripe webhook signatures
- [ ] Verify and document cold-start behaviour; add a retrieval-source indicator
- [ ] Retrieval evaluation (Recall@K) and an `EXPLAIN` check on the HNSW index
- [ ] Remove or revive the legacy generator/validator modules
- [ ] Real deployment integration, self-contained exports
- [ ] Automated tests

## License

No license file is currently included in this repository.
