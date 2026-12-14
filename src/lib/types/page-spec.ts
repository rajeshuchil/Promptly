import { z } from "zod";

export const ThemeTypeSchema = z.enum([
  "modern-dark",
  "glassmorphism",
  "sleek-light",
  "neo-brutalism",
  "minimalist",
]);

export type ThemeType = z.infer<typeof ThemeTypeSchema>;

export const DesignTokensSchema = z.object({
  primaryColor: z.string(),
  secondaryColor: z.string(),
  backgroundColor: z.string(),
  textColor: z.string(),
  borderRadius: z.enum(["none", "sm", "md", "lg", "full"]),
  fontFamily: z.string(),
});

export type DesignTokens = z.infer<typeof DesignTokensSchema>;

/**
 * Concrete section props — the union of every prop the registry components in
 * src/components/library read. Each section type uses only its own subset (see
 * the per-field descriptions) and leaves the rest empty.
 *
 * Why every key is REQUIRED in the JSON schema the model sees: with optional
 * keys, Gemini (responseSchema) emits terse objects and silently drops arrays
 * such as pricing tiers, testimonials and hero CTAs. Requiring the keys makes it
 * write them; unused keys come back as "" / [] / false.
 *
 * Why the Zod layer is nevertheless lenient: `fillMissingProps` supplies blanks
 * before validation (providers that ignore `required` still pass), and
 * `cleanSectionProps` strips blank values afterwards, so an unused or empty key
 * can never overwrite a component default.
 *
 * Gemini constraints (strict OpenAPI-3.0 subset): only flat objects/arrays/
 * primitives — no anyOf/oneOf unions, no additionalProperties, no type arrays.
 */
const SectionItemShape = z
  .object({
    title: z.string().describe("features/feature-grid: card title"),
    desc: z.string().describe("features: card text"),
    description: z.string().describe("feature-grid: card text"),
    icon: z.string().describe("feature-grid icon: sparkles | layers | shield | zap | globe | cpu"),
    quote: z.string().describe("testimonials: illustrative sample quote written for this product (no real endorsements)"),
    name: z.string().describe("testimonials: fictional first name + last initial"),
    role: z.string().describe("testimonials: generic role"),
  })
  .passthrough();

const SectionTierShape = z
  .object({
    name: z.string().describe("pricing tier name"),
    price: z.string().describe('price text, e.g. "$19", "Free" or "Custom"'),
    features: z.array(z.string()).describe("3-5 short bullet features for this tier"),
    cta: z.string().describe("tier button label"),
    popular: z.boolean().describe("true for exactly one highlighted tier"),
  })
  .passthrough();

const SectionLinkShape = z
  .object({
    label: z.string().describe("link text"),
    href: z.string().describe('anchor like "#features" or "#pricing"'),
  })
  .passthrough();

const SectionPropsShape = z
  .object({
    // navbar
    logoText: z.string().describe("navbar: the brand name for THIS product (never 'SaaSApp'/'Acme')"),
    links: z.array(SectionLinkShape).describe("navbar: 3-4 nav links pointing at section anchors"),
    ctaLabel: z.string().describe("navbar: short button label"),
    // hero
    badge: z.string().describe("hero spotlight-v1: optional short pill text above the headline"),
    headline: z.string().describe("hero/call-to-action: main headline specific to this product"),
    subheadline: z.string().describe("hero: 1-2 sentence supporting copy"),
    primaryCTA: z.string().describe("hero: main button label (REQUIRED for hero)"),
    secondaryCTA: z.string().describe("hero: secondary button label"),
    imageSrc: z.string().describe("hero split: image URL only if a real one is known; otherwise empty"),
    // features / feature-grid / testimonials / pricing
    title: z.string().describe("features/feature-grid/testimonials/pricing: section heading"),
    subtitle: z.string().describe("features/feature-grid/pricing: section subheading"),
    items: z.array(SectionItemShape).describe("features/feature-grid: 3-6 cards; testimonials: 3 items"),
    tiers: z.array(SectionTierShape).describe("pricing: exactly 3 tiers"),
    effect: z.string().describe("feature-grid / newsletter CTA background: 'grid' or 'none'"),
    // call-to-action
    description: z.string().describe("call-to-action: supporting sentence"),
    buttonText: z.string().describe("call-to-action newsletter-v1: subscribe button label"),
    primaryButton: z.string().describe("call-to-action minimal-v1: main button label"),
    secondaryButton: z.string().describe("call-to-action minimal-v1: optional second button label"),
    // footer
    copyrightText: z.string().describe("footer: copyright line with the brand name"),
  })
  .passthrough()
  .describe("Fill the keys your section type uses; use \"\" or [] for keys it does not use.");

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/** Supplies blanks for missing keys so validation passes however much the model omitted. */
function fillShape(value: unknown, shape: z.ZodObject<z.ZodRawShape>): Obj {
  const src = isObj(value) ? value : {};
  const out: Obj = { ...src };
  for (const [key, def] of Object.entries(shape.shape)) {
    const inner = def as z.ZodTypeAny;
    const kind = inner._def.typeName;
    if (out[key] === undefined || out[key] === null) {
      out[key] = kind === "ZodArray" ? [] : kind === "ZodBoolean" ? false : "";
    }
  }
  return out;
}

function fillMissingProps(value: unknown): Obj {
  const out = fillShape(value, SectionPropsShape);
  const fillEach = (arr: unknown, shape: z.ZodObject<z.ZodRawShape>) =>
    Array.isArray(arr) ? arr.map((x) => fillShape(x, shape)) : arr;
  out.items = fillEach(out.items, SectionItemShape);
  out.tiers = fillEach(out.tiers, SectionTierShape);
  out.links = fillEach(out.links, SectionLinkShape);
  return out;
}

/**
 * Drops null / empty-string / empty-array values (recursively). Runs after
 * validation so blanks never reach components (which would then skip their defaults).
 * `false` is kept (meaningful for a tier's `popular`).
 */
export function cleanSectionProps(value: unknown): unknown {
  if (Array.isArray(value)) {
    const arr = value.map(cleanSectionProps).filter((v) => v !== undefined);
    return arr.length ? arr : undefined;
  }
  if (isObj(value)) {
    const out: Obj = {};
    for (const [k, v] of Object.entries(value)) {
      const c = cleanSectionProps(v);
      if (c !== undefined) out[k] = c;
    }
    return out;
  }
  if (value === null || value === "") return undefined;
  return value;
}

/** Untyped-on-purpose: runtime shape is the cleaned, partial object. */
export type SectionProps = Record<string, unknown>;
export const SectionPropsSchema = SectionPropsShape;

export const SectionSpecSchema = z.object({
  id: z.string(),
  type: z.string(),
  variant: z.string(),
  // Runtime: fill blanks → validate → strip blanks. JSON-schema generators use the inner
  // (all-required) shape. The cast keeps input === output so the schema satisfies
  // ZodSchema<T> (generateStructured) — effects would otherwise make input `unknown`.
  props: z
    .preprocess(fillMissingProps, SectionPropsShape)
    .transform((v) => (cleanSectionProps(v) ?? {}) as SectionProps) as unknown as z.ZodType<SectionProps, z.ZodTypeDef, SectionProps>,
});

export type SectionSpec = z.infer<typeof SectionSpecSchema>;

export const PageSpecSchema = z.object({
  pageType: z.string(),
  theme: ThemeTypeSchema,
  layout: z.string(),
  designStyle: z.enum([
    "modern-saas",
    "glassmorphism",
    "minimal-light",
    "neo-brutalism",
    "luxury",
    "startup",
    "corporate",
    "fintech",
    "creative-agency",
    "futuristic-ai"
  ]).optional(),
  designTokens: DesignTokensSchema,
  sections: z.array(SectionSpecSchema),
});

export type PageSpec = z.infer<typeof PageSpecSchema>;
