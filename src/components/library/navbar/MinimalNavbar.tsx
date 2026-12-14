import React from "react";
import { getThemeClasses } from "@/lib/utils";

interface LinkItem {
  label: string;
  href: string;
}

interface MinimalNavbarProps {
  logoText?: string;
  links?: LinkItem[];
  tokens?: any;
}

export const MinimalNavbar: React.FC<MinimalNavbarProps> = ({
  logoText = "Your Brand",
  links = [
    { label: "About", href: "#about" },
    { label: "Work", href: "#work" },
    { label: "Contact", href: "#contact" }
  ],
  tokens
}) => {
  const theme = getThemeClasses(tokens);

  return (
    <header className={`w-full ${theme.bg} ${theme.text}`}>
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <div className="text-lg font-semibold tracking-wider uppercase">{logoText}</div>
        <nav className="flex gap-4 sm:gap-8">
          {links.map((link, idx) => (
            <a
              key={idx}
              href={link.href}
              className={`text-xs font-semibold uppercase tracking-widest transition-opacity hover:opacity-70 ${theme.textMuted}`}
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
};
