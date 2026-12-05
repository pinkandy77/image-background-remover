"use client";

import { CheckCircle2, Download, Loader2, Play, Plus, Trash2, X, AlertCircle } from "lucide-react";

export interface QueueItem {
  id: string;
  file: File;
  originalUrl: string;
  resultUrl: string | null;
  status: "idle" | "processing" | "done" | "error";
  error?: string;
  engineLabel?: string;
  durationMs?: number;
}

interface QueueStripProps {
  items: QueueItem[];
  activeId: string | null;
  batchRunning: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onAddMore: () => void;
  onProcessAll: () => void;
  onDownloadAll: () => void;
  onClearAll: () => void;
}

export function QueueStrip({
  items,
  activeId,
  batchRunning,
  onSelect,
  onRemove,
  onAddMore,
  onProcessAll,
  onDownloadAll,
  onClearAll,
}: QueueStripProps) {
  if (items.length === 0) return null;

  const pendingCount = items.filter((i) => i.status === "idle" || i.status === "error").length;
  const doneCount = items.filter((i) => i.status === "done").length;

  return (
    <div className="rounded-2xl bg-zinc-900/75 border border-zinc-800/90 p-3.5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span className="font-semibold text-zinc-200">Batch Queue</span>
          <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 font-mono text-[11px]">
            {doneCount}/{items.length} done
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddMore}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Images
          </button>

          {pendingCount > 0 && (
            <button
              type="button"
              onClick={onProcessAll}
              disabled={batchRunning}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/40 text-cyan-200 text-xs font-medium disabled:opacity-40 transition-colors"
            >
              {batchRunning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              Process All ({pendingCount})
            </button>
          )}

          {doneCount > 1 && (
            <button
              type="button"
              onClick={onDownloadAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download All ({doneCount})
            </button>
          )}

          <button
            type="button"
            onClick={onClearAll}
            disabled={batchRunning}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-zinc-400 hover:text-red-300 hover:bg-red-500/10 text-xs transition-colors disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <div
              key={item.id}
              onClick={() => onSelect(item.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") onSelect(item.id);
              }}
              className={`group relative shrink-0 w-24 h-20 rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                isActive
                  ? "border-cyan-400 ring-2 ring-cyan-400/25"
                  : "border-zinc-800 hover:border-zinc-600"
              } ${item.resultUrl ? "checkerboard-bg" : "bg-zinc-950"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.resultUrl ?? item.originalUrl}
                alt={item.file.name}
                className="w-full h-full object-contain p-1"
              />

              {/* Status badge */}
              <div className="absolute bottom-1 left-1">
                {item.status === "processing" && (
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-950/90 text-cyan-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  </span>
                )}
                {item.status === "done" && (
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-950/90 text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                )}
                {item.status === "error" && (
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-950/90 text-red-400">
                    <AlertCircle className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>

              {/* Remove button */}
              <button
                type="button"
                aria-label={`Remove ${item.file.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(item.id);
                }}
                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-zinc-950/85 text-zinc-300 hover:text-white hover:bg-red-500/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
