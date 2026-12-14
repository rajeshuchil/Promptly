/**
 * Serializes the design-system catalog (single source of truth:
 * src/lib/design-system) and POSTs it to the retrieval service's /ingest.
 *
 *   npm run ingest:catalog            # ingest
 *   npm run ingest:catalog -- --dry   # print entries, send nothing
 *
 * Env (from .env.local): RETRIEVAL_SERVICE_URL (default http://127.0.0.1:8000),
 * RETRIEVAL_API_KEY (shared secret, sent as X-Internal-API-Key).
 * The service skips entries whose content hash is unchanged.
 */
import * as dotenv from "dotenv";
import { getCatalogEntries } from "../src/lib/design-system";

dotenv.config({ path: ".env.local", quiet: true });

const BATCH_SIZE = 25;

async function main() {
  const entries = getCatalogEntries();

  if (process.argv.includes("--dry")) {
    for (const e of entries) console.log(`${e.entry_id.padEnd(32)} ${e.category.padEnd(10)} ${e.content.length} chars`);
    console.log(`\n${entries.length} entries (dry run, nothing sent)`);
    return;
  }

  const baseUrl = (process.env.RETRIEVAL_SERVICE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
  const apiKey = process.env.RETRIEVAL_API_KEY;
  if (!apiKey) throw new Error("RETRIEVAL_API_KEY is not set (add it to .env.local)");

  const totals = { received: 0, skipped: 0, upserted: 0, embedding_calls: 0 };
  for (let i = 0; i < entries.length; i += BATCH_SIZE) {
    const res = await fetch(`${baseUrl}/ingest`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Internal-API-Key": apiKey },
      body: JSON.stringify({ entries: entries.slice(i, i + BATCH_SIZE) }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`/ingest failed (${res.status}): ${JSON.stringify(body)}`);
    for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += body[k] ?? 0;
  }
  console.log(`Ingest complete: ${JSON.stringify(totals)}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
