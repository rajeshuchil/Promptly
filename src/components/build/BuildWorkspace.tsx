"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, PanelLeft, RotateCcw } from "lucide-react";
import { PreviewPanel } from "@/components/preview";
import { useGenerationStream } from "@/components/dashboard/hooks/use-generation-stream";
import { useProjects } from "@/components/dashboard/hooks/use-projects";
import { useUsage } from "@/components/dashboard/hooks/use-usage";
import { cn } from "@/lib/utils";
import { PromptPanel } from "./studio/PromptPanel";
import { GenerationProgress } from "./studio/GenerationProgress";
import { LibraryPanel } from "./studio/LibraryPanel";
import {
  StageEmpty,
  StageError,
  StageFrame,
  StageGenerating,
  type StageStatus,
} from "./studio/PreviewStage";

/**
 * /build — a two-pane studio: prompt + progress + library on the left,
 * a browser-framed preview stage on the right. On narrow screens the two panes
 * become "Studio" / "Preview" tabs.
 *
 * Generation, SSE and project logic are unchanged (same hooks and API calls);
 * only the presentation and flow around them changed.
 */
export function BuildWorkspace() {
  const [prompt, setPrompt] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"studio" | "preview">("studio");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const searchParams = useSearchParams();

  const { usageStats, loadUsage } = useUsage();
  const { projects, loadProjects, deleteProject, toggleFavorite } = useProjects();

  // Pre-fill from the template gallery (?prompt=…)
  useEffect(() => {
    const templatePrompt = searchParams.get("prompt");
    if (templatePrompt) {
      setPrompt(decodeURIComponent(templatePrompt));
      textareaRef.current?.focus();
    }
  }, [searchParams]);

  const {
    isGenerating,
    generationState,
    generationMessage,
    activeHtml,
    activePlan,
    generationError,
    generate,
    setActiveHtml,
    setGenerationState,
    setGenerationError,
  } = useGenerationStream({
    onComplete: (projectId) => {
      setSelectedProjectId(projectId);
      setMobileTab("preview");
    },
    onError: (msg) => console.error("Generation error:", msg),
    onLoadProjects: loadProjects,
    onLoadUsage: loadUsage,
  });

  useEffect(() => {
    loadProjects();
    loadUsage();
  }, [loadProjects, loadUsage]);

  const startGeneration = useCallback(async () => {
    if (!prompt.trim() || isGenerating) return;
    setSelectedProjectId(null);
    setMobileTab("preview"); // show progress where the result will land
    await generate(prompt, undefined, undefined);
    // The prompt is kept so it can be tweaked and regenerated.
  }, [prompt, isGenerating, generate]);

  const resetStage = useCallback(() => {
    setSelectedProjectId(null);
    setActiveHtml(null);
    setGenerationError(null);
    setGenerationState("idle");
  }, [setActiveHtml, setGenerationError, setGenerationState]);

  const focusPrompt = useCallback(() => {
    setMobileTab("studio");
    // wait for the studio pane to be visible before focusing
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  const handleSelectProject = (id: string, html?: string | null) => {
    setSelectedProjectId(id);
    if (html) setActiveHtml(html);
    setGenerationError(null);
    setGenerationState("idle");
    setMobileTab("preview");
  };

  const handleDelete = async (id: string) => {
    const selectedWasDeleted = await deleteProject(id, selectedProjectId);
    if (selectedWasDeleted) resetStage();
  };

  // ── Derived stage mode ──────────────────────────────────────────────────────
  const hasError = generationState === "error" && !!generationError;
  const hasResult = !!activeHtml || !!selectedProjectId;
  const inProgress = isGenerating || (generationState !== "idle" && generationState !== "success" && generationState !== "error");

  const stageMode: "error" | "preview" | "progress" | "empty" = hasError
    ? "error"
    : hasResult
      ? "preview"
      : inProgress
        ? "progress"
        : "empty";

  const stageStatus: StageStatus =
    stageMode === "error" ? "error" : stageMode === "empty" ? "empty" : isGenerating ? "generating" : stageMode === "progress" ? "generating" : "ready";

  const selectedProject = useMemo(() => projects.find((p) => p.id === selectedProjectId), [projects, selectedProjectId]);
  const frameTitle = selectedProject
    ? selectedProject.name
    : stageMode === "empty"
      ? "fastapp.preview"
      : stageMode === "error"
        ? "generation failed"
        : isGenerating
          ? "building…"
          : "fastapp.preview";

  const plan = usageStats?.plan;
  const limitReached = !!plan && plan.generationLimit > 0 && plan.generationsUsed >= plan.generationLimit;
  const usagePct = plan && plan.generationLimit > 0 ? Math.min(100, (plan.generationsUsed / plan.generationLimit) * 100) : 0;
  const showProgress = generationState !== "idle";

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#050506]">
      {/* Narrow screens: switch between controls and preview */}
      <div role="tablist" aria-label="Build view" className="flex shrink-0 gap-1 border-b border-white/[0.06] bg-[#08080a] p-1.5 lg:hidden">
        {([
          { id: "studio", label: "Studio", icon: PanelLeft },
          { id: "preview", label: "Preview", icon: Eye },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mobileTab === id}
            onClick={() => setMobileTab(id)}
            className={cn(
              "relative flex h-9 flex-1 items-center justify-center gap-2 rounded-md text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60",
              mobileTab === id ? "bg-white/[0.08] text-white" : "text-neutral-400 hover:text-neutral-200"
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {label}
            {id === "preview" && (isGenerating || stageMode === "preview") && mobileTab !== "preview" && (
              <span className={cn("absolute right-3 top-2.5 h-1.5 w-1.5 rounded-full", isGenerating ? "animate-pulse bg-sky-400" : "bg-emerald-400")} aria-hidden />
            )}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* ── Left: controls ─────────────────────────────────────────────── */}
        <aside
          aria-label="Prompt and project controls"
          className={cn(
            "min-h-0 flex-1 flex-col border-white/[0.06] bg-[#08080a] lg:w-[400px] lg:flex-none lg:border-r xl:w-[440px]",
            mobileTab === "studio" ? "flex" : "hidden lg:flex"
          )}
        >
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-5 sm:px-5">
            <header>
              <h1 className="text-lg font-semibold tracking-tight text-white">Build a page</h1>
              <p className="mt-1 text-[13px] leading-relaxed text-neutral-400">
                Describe it and FastApp plans, writes and validates a responsive page you can preview, edit and export.
              </p>
              {plan && plan.generationLimit > 0 && (
                <div className="mt-3" title={`${plan.generationsUsed} of ${plan.generationLimit} generations used on the ${plan.plan} plan`}>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-neutral-500">
                    <span>
                      {plan.generationsUsed}/{plan.generationLimit} generations used
                    </span>
                    <span className="capitalize">{plan.plan}</span>
                  </div>
                  <div
                    className="h-1 overflow-hidden rounded-full bg-white/[0.07]"
                    role="progressbar"
                    aria-label="Generations used"
                    aria-valuemin={0}
                    aria-valuemax={plan.generationLimit}
                    aria-valuenow={plan.generationsUsed}
                  >
                    <div className={cn("h-full rounded-full transition-all", usagePct >= 100 ? "bg-rose-400" : usagePct >= 80 ? "bg-amber-400" : "bg-[#6ee7b7]")} style={{ width: `${usagePct}%` }} />
                  </div>
                </div>
              )}
            </header>

            <PromptPanel
              prompt={prompt}
              onPromptChange={setPrompt}
              onSubmit={startGeneration}
              isGenerating={isGenerating}
              limitReached={limitReached}
              textareaRef={textareaRef}
            />

            {showProgress && (
              <>
                <GenerationProgress state={generationState} message={generationMessage} isGenerating={isGenerating} plan={activePlan} />
                {!isGenerating && (
                  <button
                    type="button"
                    onClick={resetStage}
                    className="-mt-3 inline-flex items-center gap-1.5 text-xs text-neutral-400 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden /> Clear preview
                  </button>
                )}
              </>
            )}

            <LibraryPanel
              projects={projects}
              selectedProjectId={selectedProjectId}
              isGenerating={isGenerating}
              onUseTemplate={(p) => {
                setPrompt(p);
                textareaRef.current?.focus();
              }}
              onSelectProject={handleSelectProject}
              onToggleFavorite={toggleFavorite}
              onDelete={handleDelete}
            />

            <p className="pb-2 text-[11px] text-neutral-600">
              Looking for more? <Link href="/templates" className="text-neutral-400 underline-offset-2 hover:text-white hover:underline">Browse all templates</Link>
            </p>
          </div>
        </aside>

        {/* ── Right: preview stage ───────────────────────────────────────── */}
        <section
          aria-label="Preview"
          className={cn("min-h-0 min-w-0 flex-1 flex-col p-3 sm:p-4 lg:flex lg:p-5", mobileTab === "preview" ? "flex" : "hidden")}
        >
          <StageFrame title={frameTitle} status={stageStatus}>
            {stageMode === "empty" && <StageEmpty onFocusPrompt={focusPrompt} />}
            {stageMode === "progress" && <StageGenerating message={generationMessage} />}
            {stageMode === "error" && (
              <StageError
                error={generationError ?? ""}
                canRetry={!!prompt.trim() && !limitReached}
                onRetry={startGeneration}
                onEditPrompt={() => {
                  setGenerationError(null);
                  setGenerationState("idle");
                  focusPrompt();
                }}
              />
            )}
            {stageMode === "preview" && (
              /* Wrapper keeps the height chain intact; PreviewPanel's own border/radius are
                 flattened because the stage frame already provides them. */
              <div className="absolute inset-0 overflow-y-auto [&>div]:h-full [&>div]:rounded-none! [&>div]:border-0! [&>div]:shadow-none!">
                <PreviewPanel
                  projectId={selectedProjectId}
                  generatedHtml={activeHtml}
                  plan={activePlan}
                  isLoading={isGenerating}
                  error={generationError}
                  onRefresh={loadProjects}
                  // "idle" would force PreviewPanel back to its empty state even with HTML loaded
                  generationState={generationState === "idle" ? undefined : generationState}
                  generationMessage={generationMessage}
                />
              </div>
            )}
          </StageFrame>
        </section>
      </div>
    </div>
  );
}
