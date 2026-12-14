import {
  LayoutDashboard, Sparkles, Briefcase, Users, BarChart3, Cpu, BookOpen, Shield,
  type LucideIcon,
} from "lucide-react";

/** Max prompt length accepted by POST /api/generate (see GenerateRequestSchema). */
export const MAX_PROMPT_LENGTH = 2000;

export interface QuickChip {
  label: string;
  icon: LucideIcon;
  prompt: string;
}

export const QUICK_CHIPS: QuickChip[] = [
  { label: "Startup landing", icon: Sparkles, prompt: "Generate a stunning AI startup landing page with a hero section, features bento grid, and pricing" },
  { label: "SaaS dashboard", icon: LayoutDashboard, prompt: "Generate a modern SaaS dashboard page with metrics, charts, and a clean sidebar navigation" },
  { label: "Portfolio", icon: Briefcase, prompt: "Generate a minimalist developer portfolio page with project showcase, skills, and contact form" },
  { label: "AI product", icon: Cpu, prompt: "Generate an AI product landing page with feature highlights, demo section, and pricing" },
  { label: "CRM platform", icon: Users, prompt: "Generate a CRM platform dashboard page with client list, activity feed, and deal pipeline" },
  { label: "Analytics", icon: BarChart3, prompt: "Generate an analytics page with charts, metrics cards, tables, and filtering" },
  { label: "Docs page", icon: BookOpen, prompt: "Generate a documentation page with sidebar navigation, search, and code examples" },
  { label: "Security", icon: Shield, prompt: "Generate a cybersecurity page dashboard with threat detection, logs, and security scores" },
];

export interface TemplateItem {
  id: string;
  label: string;
  icon: LucideIcon;
  desc: string;
  category: string;
  popular?: boolean;
}

export const TEMPLATES: TemplateItem[] = [
  { id: "saas-landing", label: "AI Startup Landing", icon: Sparkles, desc: "Landing page with a bento feature grid", category: "Landing page", popular: true },
  { id: "saas-dashboard", label: "SaaS Dashboard", icon: LayoutDashboard, desc: "Metrics, charts, and sidebar navigation", category: "Dashboard", popular: true },
  { id: "portfolio-page", label: "Portfolio Page", icon: Briefcase, desc: "Project showcase and contact section", category: "Portfolio" },
  { id: "pricing-page", label: "Pricing Page", icon: BarChart3, desc: "Plan tiers with an FAQ", category: "Pricing" },
  { id: "login-page", label: "Login Page", icon: Shield, desc: "Clean, secure sign-in form", category: "Authentication" },
];

/** Generation pipeline steps, in the order the SSE events arrive. */
export const PIPELINE_STEPS = [
  { key: "planning", label: "Plan the page", hint: "Choosing layout, sections and style" },
  { key: "generating", label: "Write the sections", hint: "Drafting copy and mapping components" },
  { key: "validating", label: "Validate", hint: "Checking the page specification" },
  { key: "saving", label: "Render & save", hint: "Compiling the final page" },
] as const;
