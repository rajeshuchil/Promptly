"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Clock, ExternalLink, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Project } from "@/lib/projects/types";
import { TEMPLATES } from "./build-data";

interface LibraryPanelProps {
  projects: Project[];
  selectedProjectId: string | null;
  isGenerating: boolean;
  onUseTemplate: (prompt: string) => void;
  onSelectProject: (id: string, html?: string | null) => void;
  onToggleFavorite: (id: string, current: boolean) => void;
  onDelete: (id: string) => void;
}

const STATUS_DOT: Record<string, string> = {
  deployed: "bg-emerald-400",
  deploying: "bg-sky-400 animate-pulse",
  generating: "bg-sky-400 animate-pulse",
  failed: "bg-rose-400",
  generated: "bg-indigo-400",
};

export function LibraryPanel({
  projects,
  selectedProjectId,
  isGenerating,
  onUseTemplate,
  onSelectProject,
  onToggleFavorite,
  onDelete,
}: LibraryPanelProps) {
  const [tab, setTab] = useState<"templates" | "recent">("templates");
  const recent = projects.slice(0, 8);

  const tabBtn = (id: "templates" | "recent", label: string, count?: number) => (
    <button
      type="button"
      role="tab"
      id={`library-tab-${id}`}
      aria-selected={tab === id}
      aria-controls={`library-panel-${id}`}
      onClick={() => setTab(id)}
      className={cn(
        "flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60",
        tab === id ? "bg-white/[0.08] text-white" : "text-neutral-400 hover:text-neutral-200"
      )}
    >
      {label}
      {count !== undefined && count > 0 && <span className="ml-1.5 text-neutral-500">{count}</span>}
    </button>
  );

  return (
    <section aria-label="Templates and recent projects">
      <div role="tablist" className="flex gap-1 rounded-lg border border-white/[0.06] bg-black/30 p-1">
        {tabBtn("templates", "Templates")}
        {tabBtn("recent", "Recent", recent.length)}
      </div>

      {tab === "templates" ? (
        <ul id="library-panel-templates" role="tabpanel" aria-labelledby="library-tab-templates" className="mt-3 space-y-1.5">
          {TEMPLATES.map((t) => {
            const Icon = t.icon;
            return (
              <li key={t.id}>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => onUseTemplate(`Generate a ${t.label.toLowerCase()} — ${t.desc}`)}
                  className="group flex w-full items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5 text-left transition hover:border-white/15 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.04]">
                    <Icon className="h-4 w-4 text-neutral-300 group-hover:text-white" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-medium text-neutral-100">{t.label}</span>
                      {t.popular && (
                        <span className="rounded-full border border-[#6ee7b7]/25 bg-[#6ee7b7]/10 px-1.5 text-[10px] font-medium text-[#6ee7b7]">Popular</span>
                      )}
                    </span>
                    <span className="block truncate text-[11px] text-neutral-500">{t.desc}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div id="library-panel-recent" role="tabpanel" aria-labelledby="library-tab-recent" className="mt-3">
          {recent.length === 0 ? (
            <p className="rounded-lg border border-dashed border-white/10 px-4 py-8 text-center text-xs text-neutral-500">
              Pages you generate will show up here.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {recent.map((p) => (
                <li
                  key={p.id}
                  className={cn(
                    "group flex items-center gap-2 rounded-lg border bg-white/[0.02] p-2.5 transition hover:bg-white/[0.05]",
                    p.id === selectedProjectId ? "border-[#6ee7b7]/40" : "border-white/[0.06] hover:border-white/15"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectProject(p.id, p.generatedHtml)}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60"
                  >
                    <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT[p.deploymentState ?? ""] ?? "bg-amber-400")} title={p.deploymentState ?? "idle"} aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-neutral-100">{p.name}</span>
                      <span className="flex items-center gap-1 text-[11px] text-neutral-500">
                        <Clock className="h-3 w-3" aria-hidden />
                        {new Date(p.updatedAt).toLocaleDateString()}
                      </span>
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(p.id, !!p.isFavorite)}
                      aria-label={p.isFavorite ? "Remove favorite" : "Mark as favorite"}
                      aria-pressed={!!p.isFavorite}
                      className="rounded p-1.5 text-neutral-500 transition hover:bg-white/5 hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60"
                    >
                      <Star className={cn("h-3.5 w-3.5", p.isFavorite && "fill-amber-400 text-amber-400")} aria-hidden />
                    </button>
                    <Link
                      href={`/projects/${p.id}`}
                      aria-label={`View details for ${p.name}`}
                      className="rounded p-1.5 text-neutral-500 transition hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]/60"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                    <button
                      type="button"
                      onClick={() => onDelete(p.id)}
                      aria-label={`Delete ${p.name}`}
                      className="rounded p-1.5 text-neutral-500 transition hover:bg-rose-500/10 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {projects.length > recent.length && (
            <Link href="/projects" className="mt-3 block text-center text-xs text-neutral-400 transition hover:text-white">
              View all projects →
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
