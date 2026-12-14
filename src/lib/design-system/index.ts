import { COLOR_SYSTEMS, SPACING, BORDER_RADIUS, SHADOWS } from "./tokens";
import { FONT_PAIRINGS, TYPOGRAPHY_SCALE, TYPOGRAPHY_RULES } from "./typography";
import { LAYOUT_BLUEPRINTS, type LayoutBlueprint } from "./layouts";
import { SECTION_BLUEPRINTS, type SectionSpec } from "./sections";
import { COMPONENT_CATALOG, type ComponentSpec } from "./components";
import { DESIGN_PATTERNS, type DesignPattern } from "./patterns";

export * from "./tokens";
export * from "./typography";
export * from "./layouts";
export * from "./sections";
export * from "./components";
export * from "./patterns";

/** Per-entry formatters — shared by the full-catalog compiler and the retrieval catalog export. */
function formatSection(key: string, value: SectionSpec): string {
  return `### SECTION: ${value.name} (${key})
- Description: ${value.description}
- Recommended Classes: "${value.recommendedClasses}"
- Included Subcomponents: ${value.subComponents.join(", ")}
- Structural HTML/Tailwind rules:
${value.htmlGuidance.trim()}`;
}

function formatComponent(value: ComponentSpec): string {
  return `### COMPONENT: ${value.name}
- Description: ${value.description}
- Base Tailwind classes: "${value.tailwindSpecs.base}"
- Variants: ${JSON.stringify(value.tailwindSpecs.variants)}
- States: ${value.tailwindSpecs.states}
- Accessibility rules: ${value.accessibilityGuidelines}`;
}

function formatLayout(key: string, value: LayoutBlueprint): string {
  return `- ${key}: ${value.name}. Grid: ${value.gridStructure}. Flow structure: ${value.structureSequence.join(" -> ")}`;
}

function formatPattern(key: string, value: DesignPattern): string {
  return `### Preset style: "${key}"
- Mood: ${value.visualMood}
- Background: ${value.backgroundEffect}
- Accent Gradients: bg-gradient-to-r ${value.gradientFlow}
- Card Style: "${value.cardStyle}"
- Global styling rules:
${value.tailwindGlobalRules.trim()}`;
}

export type CatalogCategory = "section" | "component" | "layout" | "pattern";

export interface CatalogEntry {
  entry_id: string;
  name: string;
  category: CatalogCategory;
  content: string;
  metadata: Record<string, unknown>;
}

/**
 * Serializes the retrievable parts of the catalog (sections, components,
 * layouts, patterns) into one entry each. Tokens/typography stay global
 * prompt rules and are not part of the retrieval index.
 * Used by scripts/ingest-catalog.ts → retrieval-service POST /ingest.
 */
export function getCatalogEntries(): CatalogEntry[] {
  return [
    ...Object.entries(SECTION_BLUEPRINTS).map(([key, v]): CatalogEntry => ({
      entry_id: `section:${key}`,
      name: v.name,
      category: "section",
      content: formatSection(key, v),
      metadata: { key, subComponents: v.subComponents, recommendedClasses: v.recommendedClasses },
    })),
    ...Object.entries(COMPONENT_CATALOG).map(([key, v]): CatalogEntry => ({
      entry_id: `component:${key}`,
      name: v.name,
      category: "component",
      content: formatComponent(v),
      metadata: { key, variants: Object.keys(v.tailwindSpecs.variants) },
    })),
    ...Object.entries(LAYOUT_BLUEPRINTS).map(([key, v]): CatalogEntry => ({
      entry_id: `layout:${key}`,
      name: v.name,
      category: "layout",
      content: formatLayout(key, v),
      metadata: { key, type: v.type, structureSequence: v.structureSequence },
    })),
    ...Object.entries(DESIGN_PATTERNS).map(([key, v]): CatalogEntry => ({
      entry_id: `pattern:${key}`,
      name: v.name,
      category: "pattern",
      content: formatPattern(key, v),
      metadata: { key, visualMood: v.visualMood },
    })),
  ];
}

/**
 * Global (non-retrievable) design rules: spacing, shadows, typography.
 * Always included in prompts, whether the catalog entries are retrieved or full.
 */
export function compileGlobalDesignRules(): string {
  return `5. SPACING TOKENS:
- Extra Small (xs): ${SPACING.xs}
- Small (sm): ${SPACING.sm}
- Medium (md): ${SPACING.md}
- Large (lg): ${SPACING.lg}
- Extra Large (xl): ${SPACING.xl}
- Layout Margin: ${SPACING.layout}

6. SHADOW DEPTHS:
- Subtle: "${SHADOWS.subtle}"
- Medium: "${SHADOWS.medium}"
- Strong: "${SHADOWS.strong}"
- Glow: "${SHADOWS.glow}"

7. TYPOGRAPHY RULES:
${TYPOGRAPHY_RULES.trim()}
`;
}

/**
 * Compiles the design system knowledge base into an formatted guidelines string.
 * This is injected into the AI planner & generator prompts.
 */
export function compileDesignSystemKnowledge(): string {
  const sectionsText = Object.entries(SECTION_BLUEPRINTS)
    .map(([key, value]) => formatSection(key, value))
    .join("\n\n");

  const componentsText = Object.values(COMPONENT_CATALOG)
    .map((value) => formatComponent(value))
    .join("\n\n");

  const layoutsText = Object.entries(LAYOUT_BLUEPRINTS)
    .map(([key, value]) => formatLayout(key, value))
    .join("\n");

  const patternsText = Object.entries(DESIGN_PATTERNS)
    .map(([key, value]) => formatPattern(key, value))
    .join("\n\n");

  return `
=============================================
FASTAPP SYSTEM DESIGN CATALOG & GUIDELINES
=============================================

This catalog defines the design standard for websites built using FastApp. You MUST match this exact styling to generate production-ready code.

1. SUPPORTED LAYOUT TYPES:
${layoutsText}

2. DESIGN PRESET STYLES (THEMES):
${patternsText}

3. STANDARD SECTION BLUEPRINTS:
${sectionsText}

4. STANDARD COMPONENT SYSTEM:
${componentsText}

${compileGlobalDesignRules()}`;
}
