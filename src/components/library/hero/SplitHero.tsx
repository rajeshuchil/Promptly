import React from "react";
import { getThemeClasses } from "@/lib/utils";

interface SplitHeroProps {
  headline?: string;
  subheadline?: string;
  primaryCTA?: string;
  secondaryCTA?: string;
  imageSrc?: string;
  tokens?: any;
}

export const SplitHero: React.FC<SplitHeroProps> = ({
  headline = "Engage your audience with intelligence",
  subheadline = "The smart workspace built to design, deploy, and scale high-converting user interfaces without writing code.",
  primaryCTA = "Get Started Free",
  secondaryCTA = "Schedule Demo",
  imageSrc = "",
  tokens
}) => {
  const theme = getThemeClasses(tokens);
  

  return (
    <div className={`relative overflow-hidden py-20 lg:py-32 ${theme.bg} ${theme.text}`}>
      <div className="mx-auto max-w-7xl px-6 lg:grid lg:grid-cols-12 lg:gap-x-8">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <h1 className="text-4xl font-extrabold tracking-tight leading-[1.1] text-balance sm:text-5xl lg:text-6xl">
            {headline}
          </h1>
          <p className={`mt-6 text-lg leading-8 ${theme.textMuted}`}>
            {subheadline}
          </p>
          <div className="mt-10 flex items-center gap-x-6">
            <button className={`inline-flex h-12 items-center justify-center px-6 text-sm font-semibold ${theme.primaryFg} shadow-sm transition-colors ${theme.primaryBg} ${theme.primaryHoverBg} ${theme.radius}`}>
              {primaryCTA}
            </button>
            {secondaryCTA && (
              <button className={`inline-flex h-12 items-center justify-center border bg-transparent px-6 text-sm font-semibold transition-colors hover:bg-slate-500/10 ${theme.border} ${theme.text} ${theme.radius}`}>
                {secondaryCTA}
              </button>
            )}
          </div>
        </div>
        <div className="mt-16 sm:mt-24 lg:col-span-6 lg:mt-0 flex items-center justify-center">
          <div className={`relative w-full max-w-lg lg:max-w-none aspect-[4/3] overflow-hidden shadow-2xl border ${theme.border} ${theme.radius}`}>
            {imageSrc ? (
              <img src={imageSrc} alt={headline} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <>
                <div className={`absolute inset-0 ${theme.primaryBg} opacity-20`} />
                <div className={`absolute inset-0 ${theme.cardBg}`} style={{ backgroundImage: "radial-gradient(circle at 30% 20%, rgba(148,163,184,0.25), transparent 55%), radial-gradient(circle at 80% 80%, rgba(148,163,184,0.15), transparent 50%)" }} />
              </>
            )}
            <div className={`absolute inset-0 bg-gradient-to-t ${theme.isLight ? "from-white/20" : "from-slate-950/50"} via-transparent to-transparent opacity-50`} />
          </div>
        </div>
      </div>
    </div>
  );
};
