import React from "react";
import { getThemeClasses } from "@/lib/utils";

interface MinimalFooterProps {
  copyrightText?: string;
  tokens?: any;
}

export const MinimalFooter: React.FC<MinimalFooterProps> = ({
  copyrightText = "© 2026 All rights reserved.",
  tokens
}) => {
  const theme = getThemeClasses(tokens);

  return (
    <footer className={`border-t py-12 ${theme.bg} ${theme.border} ${theme.textMuted}`}>
      <div className="mx-auto max-w-7xl px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-center">
        <p className="text-xs">
          {copyrightText}
        </p>
        <div className="flex gap-6 text-xs">
          <a href="#" className="transition-opacity hover:opacity-70">Privacy Policy</a>
          <a href="#" className="transition-opacity hover:opacity-70">Terms of Service</a>
        </div>
      </div>
    </footer>
  );
};
