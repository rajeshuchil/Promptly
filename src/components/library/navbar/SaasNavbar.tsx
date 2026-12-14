import React from "react";
import { getThemeClasses } from "@/lib/utils";

interface LinkItem {
  label: string;
  href: string;
}

interface SaasNavbarProps {
  logoText?: string;
  links?: LinkItem[];
  ctaLabel?: string;
  tokens?: any;
}

export const SaasNavbar: React.FC<SaasNavbarProps> = ({
  logoText = "Your Brand",
  links = [
    { label: "Features", href: "#features" },
    { label: "Pricing", href: "#pricing" },
    { label: "FAQ", href: "#faq" }
  ],
  ctaLabel = "Get Started",
  tokens
}) => {
  const theme = getThemeClasses(tokens);

  return (
    <header className={`sticky top-0 z-40 w-full border-b backdrop-blur-xl ${theme.navBg} ${theme.border} ${theme.text}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <div className="flex items-center gap-8">
          <div className="text-xl font-extrabold tracking-tight">{logoText}</div>
          <nav className="hidden gap-6 md:flex">
            {links.map((link, idx) => (
              <a
                key={idx}
                href={link.href}
                className={`text-sm font-medium transition-opacity hover:opacity-70 ${theme.textMuted}`}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
        <div>
          <button className={`inline-flex h-9 items-center justify-center px-4 text-xs font-semibold transition-colors ${theme.primaryBg} ${theme.primaryHoverBg} ${theme.primaryFg} ${theme.radius}`}>
            {ctaLabel}
          </button>
        </div>
      </div>
    </header>
  );
};
