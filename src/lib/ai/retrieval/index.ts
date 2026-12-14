import { compileDesignSystemKnowledge, compileGlobalDesignRules } from "@/lib/design-system";
import { retrieveEntries, RetrievalNotConfiguredError, type RetrievedEntry } from "./client";

export * from "./client";

/** Entries requested per planner call. 8 of 28 keeps the prompt ~70% smaller while covering several categories. */
export const PLANNER_TOP_K = 8;
/**
 * Minimum cosine similarity for an entry to be injected. gemini-embedding-2 scores
 * on this catalog cluster in ~0.5–0.8 (clearly relevant ≈ 0.68+, tangential ≈ 0.6,
 * unrelated prompts ≈ 0.53–0.58), so 0.55 drops only the weakest matches.
 */
export const PLANNER_MIN_SIMILARITY = 0.55;
/** If fewer entries than this pass the threshold, context is too thin → use the full catalog. */
export const PLANNER_MIN_ENTRIES = 3;

export interface PlannerDesignContext {
  text: string;
  source: "retrieval" | "full-catalog";
  entryIds: string[];
}

function fullCatalog(): PlannerDesignContext {
  return { text: compileDesignSystemKnowledge(), source: "full-catalog", entryIds: [] };
}

/** Formats retrieved entries using the exact `content` serialized at ingest time, grouped by category. */
function formatRetrieved(entries: RetrievedEntry[]): string {
  const group = (category: string) =>
    entries.filter((e) => e.category === category).map((e) => e.content);
  const blocks: [string, string[], string][] = [
    ["SUPPORTED LAYOUT TYPES (most relevant)", group("layout"), "\n"],
    ["DESIGN PRESET STYLES (most relevant)", group("pattern"), "\n\n"],
    ["STANDARD SECTION BLUEPRINTS (most relevant)", group("section"), "\n\n"],
    ["STANDARD COMPONENT SYSTEM (most relevant)", group("component"), "\n\n"],
  ];
  const catalog = blocks
    .filter(([, items]) => items.length > 0)
    .map(([title, items, sep]) => `${title}:\n${items.join(sep)}`)
    .join("\n\n");

  return `
=============================================
FASTAPP SYSTEM DESIGN CATALOG & GUIDELINES
=============================================

This catalog defines the design standard for websites built using FastApp. The entries below were selected as the most relevant to this request. Match this styling to generate production-ready code.

${catalog}

GLOBAL DESIGN RULES (always apply):
${compileGlobalDesignRules()}`;
}

/**
 * Builds the design-system context for the planner prompt.
 * Never throws: any retrieval problem falls back to the full catalog.
 */
export async function getPlannerDesignContext(userPrompt: string): Promise<PlannerDesignContext> {
  const startedAt = Date.now();
  const elapsed = () => `${Date.now() - startedAt}ms`;
  try {
    const results = await retrieveEntries(userPrompt, PLANNER_TOP_K);
    const usable = results.filter((r) => r.similarity_score >= PLANNER_MIN_SIMILARITY);

    if (usable.length < PLANNER_MIN_ENTRIES) {
      console.warn(
        `[Retrieval] Only ${usable.length}/${results.length} entries ≥ ${PLANNER_MIN_SIMILARITY} (${elapsed()}); falling back to full catalog`,
      );
      return fullCatalog();
    }

    console.info(
      `[Retrieval] Injecting ${usable.length} entries into planner (retrieved in ${elapsed()}): ` +
        usable.map((r) => `${r.entry_id}(${r.similarity_score.toFixed(3)})`).join(", "),
    );
    return { text: formatRetrieved(usable), source: "retrieval", entryIds: usable.map((r) => r.entry_id) };
  } catch (err) {
    if (err instanceof RetrievalNotConfiguredError) {
      console.warn("[Retrieval] Not configured (RETRIEVAL_SERVICE_URL / RETRIEVAL_API_KEY); using full catalog");
    } else {
      const reason =
        err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")
          ? "timed out"
          : err instanceof Error
            ? err.message.replace(/https?:\/\/\S+/g, "<url>")
            : "unknown error";
      console.warn(`[Retrieval] Failed (${reason} after ${elapsed()}); using full catalog`);
    }
    return fullCatalog();
  }
}
