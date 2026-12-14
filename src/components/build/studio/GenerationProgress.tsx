"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PreviewStatus } from "@/components/preview";
import { PIPELINE_STEPS } from "./build-data";

interface GenerationProgressProps {
  state: PreviewStatus;
  message: string;
  isGenerating: boolean;
  plan?: { sections?: Array<{ type?: string }> } | null;
}

type StepState = "done" | "active" | "pending" | "failed";

/** Maps the SSE-driven status to the index of the step currently running. */
function activeIndex(state: PreviewStatus): number {
  const i = PIPELINE_STEPS.findIndex((s) => s.key === state);
  return i === -1 ? 0 : i;
}

export function GenerationProgress({ state, message, isGenerating, plan }: GenerationProgressProps) {
  // Remember how far we got so a failure marks the right step.
  const reached = useRef(0);
  if (state === "idle") reached.current = 0;
  else if (state !== "error" && state !== "success") reached.current = Math.max(reached.current, activeIndex(state));

  // Calm elapsed-time counter while a generation is running
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!isGenerating) return;
    setElapsed(0);
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [isGenerating]);

  if (state === "idle") return null;

  const done = state === "success";
  const failed = state === "error";
  const stepState = (i: number): StepState => {
    if (done) return "done";
    if (failed) return i < reached.current ? "done" : i === reached.current ? "failed" : "pending";
    return i < reached.current ? "done" : i === reached.current ? "active" : "pending";
  };

  const sections = (plan?.sections ?? []).map((s) => s?.type).filter(Boolean) as string[];

  return (
    <section
      aria-label="Generation progress"
      className={cn(
        "rounded-xl border p-4",
        done ? "border-emerald-500/25 bg-emerald-500/[0.04]" : failed ? "border-rose-500/25 bg-rose-500/[0.04]" : "border-white/[0.08] bg-white/[0.02]"
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xs font-semibold text-neutral-100">
          {done ? "Your page is ready" : failed ? "Generation stopped" : "Building your page"}
        </h2>
        {isGenerating && <span className="font-mono text-[11px] tabular-nums text-neutral-500">{elapsed}s</span>}
      </div>

      <ol className="mt-3 space-y-0.5">
        {PIPELINE_STEPS.map((step, i) => {
          const s = stepState(i);
          return (
            <li key={step.key} className="flex items-start gap-3 rounded-md px-1 py-1.5" aria-current={s === "active" ? "step" : undefined}>
              <span className="mt-0.5 shrink-0" aria-hidden>
                {s === "done" && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                {s === "active" && <Loader2 className="h-4 w-4 animate-spin text-[#6ee7b7]" />}
                {s === "failed" && <AlertTriangle className="h-4 w-4 text-rose-400" />}
                {s === "pending" && <Circle className="h-4 w-4 text-neutral-700" />}
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    "block text-[13px] leading-5",
                    s === "active" ? "font-medium text-white" : s === "done" ? "text-neutral-300" : s === "failed" ? "text-rose-300" : "text-neutral-500"
                  )}
                >
                  {step.label}
                </span>
                {/* Reserve the line so steps don't jump when the hint appears */}
                <span className={cn("block h-4 truncate text-[11px] leading-4", s === "active" ? "text-neutral-400" : "text-transparent")}>
                  {s === "active" ? message || step.hint : step.hint}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      {/* Screen-reader announcement of the current step message */}
      <p className="sr-only" role="status" aria-live="polite">
        {done ? "Generation complete" : failed ? "Generation failed" : message}
      </p>

      {sections.length > 0 && (
        <div className="mt-3 border-t border-white/[0.06] pt-3">
          <p className="mb-1.5 text-[11px] text-neutral-500">Planned sections</p>
          <div className="flex flex-wrap gap-1">
            {sections.map((type, i) => (
              <span key={`${type}-${i}`} className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[11px] text-neutral-300">
                {type}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
