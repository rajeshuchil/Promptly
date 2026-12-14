import type { Plan } from "./schemas";

/**
 * Props each section type must carry for the rendered page to show model-written
 * copy rather than component defaults. A schema can't express "required for hero
 * only" (Gemini's responseSchema has no unions), so completeness is checked here
 * and incomplete plans are retried by PlannerService.generatePlanWithRetry.
 */
const REQUIRED_PROPS: Record<string, string[]> = {
  navbar: ["logoText"],
  hero: ["headline", "subheadline", "primaryCTA"],
  features: ["title", "items"],
  "feature-grid": ["title", "items"],
  testimonials: ["title", "items"],
  pricing: ["title", "tiers"],
  "call-to-action": ["headline", "description"],
  footer: ["copyrightText"],
};

/** A navbar-only (or near-empty) page is not a usable result. */
export const MIN_USEFUL_SECTIONS = 3;

export interface PlanAssessment {
  /** Human-readable problems; empty means the plan is complete. */
  issues: string[];
  /** Lower is better — used to pick the best plan when retries are exhausted. */
  score: number;
}

export function assessPlan(plan: Plan): PlanAssessment {
  const issues: string[] = [];
  if (plan.sections.length < MIN_USEFUL_SECTIONS) {
    issues.push(`only ${plan.sections.length} section(s)`);
  }
  for (const s of plan.sections) {
    const props = (s.props ?? {}) as Record<string, unknown>;
    for (const key of REQUIRED_PROPS[s.type] ?? []) {
      if (props[key] === undefined) issues.push(`${s.type}.${key} missing`);
    }
    if (s.type === "pricing" && Array.isArray(props.tiers) && props.tiers.length < 2) {
      issues.push("pricing.tiers has fewer than 2 tiers");
    }
  }
  // Fewer sections is a bigger problem than a missing prop.
  const score = issues.length + Math.max(0, MIN_USEFUL_SECTIONS - plan.sections.length) * 5;
  return { issues, score };
}
