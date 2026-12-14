"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Sparkles, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { MAX_PROMPT_LENGTH, QUICK_CHIPS } from "./build-data";

interface PromptPanelProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  onSubmit: () => void;
  isGenerating: boolean;
  /** True when the plan's generation limit is used up. */
  limitReached?: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

export function PromptPanel({
  prompt,
  onPromptChange,
  onSubmit,
  isGenerating,
  limitReached,
  textareaRef,
}: PromptPanelProps) {
  const [modKey, setModKey] = useState("Ctrl");
  useEffect(() => {
    if (/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)) setModKey("⌘");
  }, []);

  // Auto-grow between 7.5rem and 16rem
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(Math.max(ta.scrollHeight, 120), 256)}px`;
  }, [prompt, textareaRef]);

  const trimmed = prompt.trim();
  const overLimit = prompt.length > MAX_PROMPT_LENGTH;
  const canSubmit = !!trimmed && !isGenerating && !overLimit && !limitReached;

  return (
    <section aria-labelledby="build-prompt-label">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) onSubmit();
        }}
      >
        <label id="build-prompt-label" htmlFor="build-prompt" className="mb-2 block text-xs font-semibold text-neutral-200">
          Describe your page
        </label>

        <div
          className={cn(
            "rounded-xl border bg-[#0c0c0f] transition-colors",
            "focus-within:border-[#6ee7b7]/70 focus-within:ring-2 focus-within:ring-[#6ee7b7]/15",
            isGenerating ? "border-white/[0.06] opacity-80" : "border-white/10 hover:border-white/20",
            overLimit && "border-rose-500/60 focus-within:border-rose-500/70 focus-within:ring-rose-500/15"
          )}
        >
          <textarea
            ref={textareaRef}
            id="build-prompt"
            rows={5}
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            disabled={isGenerating}
            placeholder={"A landing page for a specialty coffee roaster — warm colors, menu highlights, and a visit-us section…"}
            aria-describedby="build-prompt-help"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                if (canSubmit) onSubmit();
              }
            }}
            className="block w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-sm leading-relaxed text-white placeholder:text-neutral-500 focus:outline-none disabled:cursor-not-allowed"
          />
          <div id="build-prompt-help" className="flex items-center justify-between gap-3 px-3.5 pb-2.5 text-[11px] text-neutral-500">
            <span>Mention the audience, style and sections you want.</span>
            <span className={cn("tabular-nums shrink-0", overLimit && "text-rose-400")}>
              {prompt.length.toLocaleString()}/{MAX_PROMPT_LENGTH.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <button
            type="submit"
            disabled={!canSubmit}
            className="group inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#6ee7b7] px-4 text-sm font-semibold text-[#06140e] transition hover:bg-[#86efc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#08080a] disabled:cursor-not-allowed disabled:bg-white/[0.07] disabled:text-neutral-500"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Generating…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden /> Generate website
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </>
            )}
          </button>
          <kbd className="hidden shrink-0 select-none rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-neutral-400 sm:inline-block" aria-hidden>
            {modKey} + Enter
          </kbd>
        </div>

        {limitReached && (
          <p role="status" className="mt-2 text-xs text-amber-400">
            You&apos;ve used all generations on your plan. Upgrade in Settings to keep building.
          </p>
        )}
      </form>

      <div className="mt-5">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-neutral-500">Try an idea</p>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_CHIPS.map((chip) => {
            const Icon = chip.icon;
            return (
              <button
                key={chip.label}
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  onPromptChange(chip.prompt);
                  textareaRef.current?.focus();
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-neutral-300 transition hover:border-[#6ee7b7]/40 hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Icon className="h-3.5 w-3.5 text-[#6ee7b7]" aria-hidden />
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
