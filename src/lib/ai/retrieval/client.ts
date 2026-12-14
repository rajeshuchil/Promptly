/**
 * Server-only client for the Python retrieval service (/retrieval-service).
 *
 * Never import from client components: it reads RETRIEVAL_API_KEY. Both env
 * vars are intentionally NOT prefixed NEXT_PUBLIC_ so Next.js never inlines
 * them into browser bundles. Read from process.env directly (like the AI
 * providers) so a missing value degrades to fallback instead of throwing.
 */

export interface RetrievedEntry {
  entry_id: string;
  name: string;
  category: string;
  content: string;
  metadata: Record<string, unknown>;
  similarity_score: number;
}

export class RetrievalNotConfiguredError extends Error {
  constructor() {
    super("RETRIEVAL_SERVICE_URL or RETRIEVAL_API_KEY is not set");
    this.name = "RetrievalNotConfiguredError";
  }
}

/**
 * Hard cap so a cold-starting or down service never stalls website generation.
 * Measured against Neon: a warm request takes ~1-2s (Gemini query embedding ~0.5-0.7s +
 * database round trips), but a cold one (idle connection reopened, or Neon waking from
 * scale-to-zero, ~3s) plus embedding approaches 4-5s — so 4s timed out on cold starts.
 * Generation itself takes many seconds, so a bounded 8s wait is a good trade.
 */
export const RETRIEVAL_TIMEOUT_MS = 8000;

export async function retrieveEntries(
  query: string,
  topK: number,
  category?: string,
): Promise<RetrievedEntry[]> {
  const baseUrl = process.env.RETRIEVAL_SERVICE_URL?.trim();
  const apiKey = process.env.RETRIEVAL_API_KEY?.trim();
  if (!baseUrl || !apiKey) throw new RetrievalNotConfiguredError();

  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/retrieve`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Internal-API-Key": apiKey },
    body: JSON.stringify({ query, top_k: topK, ...(category ? { category } : {}) }),
    signal: AbortSignal.timeout(RETRIEVAL_TIMEOUT_MS),
    cache: "no-store",
  });

  if (!res.ok) {
    // Status only: never echo the body/URL/headers into logs.
    throw new Error(`retrieval service responded HTTP ${res.status}`);
  }

  // Don't surface JSON parse errors: they quote the start of the response body.
  const data = (await res.json().catch(() => {
    throw new Error("retrieval service returned a non-JSON response");
  })) as { results?: RetrievedEntry[] };
  if (!Array.isArray(data.results)) throw new Error("retrieval service returned an unexpected payload");
  return data.results;
}
