"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Loader2, LogIn, RotateCcw, Sparkles, Wand2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { LandingPageSkeleton } from "@/components/preview/preview-skeletons";

export type StageStatus = "empty" | "generating" | "ready" | "error";

const STATUS_CHIP: Record<StageStatus, { label: string; className: string }> = {
  empty: { label: "Waiting for prompt", className: "border-white/10 text-neutral-400" },
  generating: { label: "Generating", className: "border-sky-500/30 bg-sky-500/10 text-sky-300" },
  ready: { label: "Ready", className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" },
  error: { label: "Failed", className: "border-rose-500/30 bg-rose-500/10 text-rose-300" },
};

/** Browser-style frame. The body is `flex-1 min-h-0` so the preview keeps its full height chain. */
export function StageFrame({
  title,
  status,
  children,
}: {
  title: string;
  status: StageStatus;
  children: React.ReactNode;
}) {
  const chip = STATUS_CHIP[status];
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0b0b0d] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]">
      <div className="flex h-10 shrink-0 items-center gap-3 border-b border-white/[0.07] bg-[#101013] px-3">
        <div className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
        </div>
        <div className="mx-auto flex h-6 min-w-0 max-w-md flex-1 items-center justify-center rounded-md border border-white/[0.06] bg-black/40 px-3">
          <span className="truncate font-mono text-[11px] text-neutral-400">{title}</span>
        </div>
        <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium", chip.className)}>{chip.label}</span>
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  );
}

export function StageEmpty({ onFocusPrompt }: { onFocusPrompt: () => void }) {
  const steps = [
    { n: "1", title: "Describe it", body: "Say what the page is for, who it's for, and the look you want." },
    { n: "2", title: "Watch it build", body: "FastApp plans the layout, writes the copy and validates the result." },
    { n: "3", title: "Refine & ship", body: "Preview on any device, edit with AI, export a ZIP or deploy." },
  ];
  return (
    <div className="absolute inset-0 overflow-y-auto">
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
      <div className="relative mx-auto flex min-h-full max-w-xl flex-col items-center justify-center px-6 py-10 text-center">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-[#6ee7b7]/25 bg-[#6ee7b7]/10">
          <Sparkles className="h-5 w-5 text-[#6ee7b7]" aria-hidden />
        </div>
        <h2 className="text-lg font-semibold tracking-tight text-white sm:text-xl">Your website will appear here</h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-400">Write a prompt or pick an idea to generate a live, responsive preview.</p>
        <ol className="mt-8 grid w-full gap-3 text-left sm:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3.5">
              <span className="mb-2 flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.07] text-[10px] font-semibold text-neutral-300">{s.n}</span>
              <p className="text-[13px] font-medium text-neutral-100">{s.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">{s.body}</p>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={onFocusPrompt}
          className="mt-6 inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 px-4 text-xs font-medium text-neutral-200 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60 lg:hidden"
        >
          Start writing a prompt <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function StageGenerating({ message }: { message: string }) {
  return (
    <div className="absolute inset-0 overflow-hidden" aria-busy="true">
      <div className="h-full w-full opacity-60">
        <LandingPageSkeleton />
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-black/20 via-black/40 to-black/20 p-4">
        <div className="flex max-w-full items-center gap-2.5 rounded-full border border-white/10 bg-[#0c0c0f]/95 px-4 py-2 shadow-xl backdrop-blur">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#6ee7b7]" aria-hidden />
          <span className="truncate text-xs text-neutral-200">{message || "Building your page…"}</span>
        </div>
      </div>
    </div>
  );
}

interface ErrorInfo {
  title: string;
  body: string;
  action?: { href: string; label: string; icon: "login" | "plan" };
}

/** Turns raw API/SSE error text into something a person can act on. */
export function describeError(raw: string): ErrorInfo & { retryable: boolean } {
  const msg = raw || "Generation failed.";
  if (/unauthori[sz]ed|authentication required|not signed in|\b401\b/i.test(msg)) {
    return { title: "You're signed out", body: "Your session has expired. Sign in again, then retry — your prompt is kept.", action: { href: "/login", label: "Sign in", icon: "login" }, retryable: false };
  }
  if (/limit|quota|LIMIT_EXCEEDED|rate.?limit|\b429\b|too many/i.test(msg)) {
    return { title: "Generation limit reached", body: msg, action: { href: "/settings", label: "View plan & usage", icon: "plan" }, retryable: /rate.?limit|\b429\b|too many/i.test(msg) };
  }
  if (/failed to fetch|network|ECONN|timed? ?out|ETIMEDOUT|HTTP 5\d\d/i.test(msg)) {
    return { title: "Connection problem", body: "We couldn't reach the generator. Check your connection and try again.", retryable: true };
  }
  return { title: "Generation failed", body: msg, retryable: true };
}

export function StageError({
  error,
  onRetry,
  onEditPrompt,
  canRetry,
}: {
  error: string;
  onRetry: () => void;
  onEditPrompt: () => void;
  canRetry: boolean;
}) {
  const info = describeError(error);
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto p-6" role="alert">
      <div className="w-full max-w-md rounded-xl border border-rose-500/25 bg-rose-500/[0.05] p-6 text-center">
        <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/15">
          <AlertTriangle className="h-5 w-5 text-rose-400" aria-hidden />
        </div>
        <h2 className="text-base font-semibold text-white">{info.title}</h2>
        <p className="mt-2 break-words text-sm leading-relaxed text-neutral-300">{info.body}</p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {info.action && (
            <Link
              href={info.action.href}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#6ee7b7] px-4 text-xs font-semibold text-[#06140e] transition hover:bg-[#86efc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]"
            >
              {info.action.icon === "login" ? <LogIn className="h-3.5 w-3.5" aria-hidden /> : <Sparkles className="h-3.5 w-3.5" aria-hidden />}
              {info.action.label}
            </Link>
          )}
          {info.retryable && canRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#6ee7b7] px-4 text-xs font-semibold text-[#06140e] transition hover:bg-[#86efc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Try again
            </button>
          )}
          <button
            type="button"
            onClick={onEditPrompt}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/10 px-4 text-xs font-medium text-neutral-200 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden /> Edit prompt
          </button>
        </div>
      </div>
    </div>
  );
}
