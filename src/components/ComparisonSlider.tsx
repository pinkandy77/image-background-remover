"use client";

import { useState, useRef, useCallback } from "react";
import { Columns2, Eye, SlidersHorizontal, Sparkles } from "lucide-react";

export type ViewMode = "split" | "result" | "side-by-side";

interface ComparisonSliderProps {
  originalUrl: string;
  resultUrl: string;
  aspectStyle?: string;
  metaBadge?: string;
}

export function ComparisonSlider({
  originalUrl,
  resultUrl,
  metaBadge,
}: ComparisonSliderProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [position, setPosition] = useState<number>(50);
  const [dragging, setDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(2, Math.min(98, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      setDragging(false);
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center rounded-lg bg-zinc-900/90 p-1 border border-zinc-800">
          <button
            type="button"
            onClick={() => setViewMode("split")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === "split"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Split
          </button>
          <button
            type="button"
            onClick={() => setViewMode("result")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === "result"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Result
          </button>
          <button
            type="button"
            onClick={() => setViewMode("side-by-side")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === "side-by-side"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            Side by Side
          </button>
        </div>

        {metaBadge && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            {metaBadge}
          </div>
        )}
      </div>

      {/* Stage */}
      {viewMode === "side-by-side" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 flex items-center justify-center min-h-[320px] max-h-[540px] p-3">
            <span className="absolute top-3 left-3 z-10 px-2 py-0.5 rounded-md bg-zinc-950/80 border border-zinc-700/80 text-[11px] font-medium text-zinc-300">
              Original
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={originalUrl}
              alt="Original input"
              className="max-h-[480px] max-w-full object-contain rounded-lg"
            />
          </div>
          <div className="relative rounded-xl overflow-hidden border border-zinc-800 checkerboard-bg flex items-center justify-center min-h-[320px] max-h-[540px] p-3">
            <span className="absolute top-3 left-3 z-10 px-2 py-0.5 rounded-md bg-zinc-950/80 border border-emerald-500/40 text-[11px] font-medium text-emerald-300">
              Cutout
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resultUrl}
              alt="Processed cutout"
              className="max-h-[480px] max-w-full object-contain rounded-lg"
            />
          </div>
        </div>
      ) : viewMode === "result" ? (
        <div className="relative rounded-xl overflow-hidden border border-zinc-800 checkerboard-bg flex items-center justify-center min-h-[360px] max-h-[560px] p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resultUrl}
            alt="Processed cutout"
            className="max-h-[510px] max-w-full object-contain rounded-lg"
          />
        </div>
      ) : (
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="slider"
          aria-label="Before and after comparison slider"
          aria-valuemin={2}
          aria-valuemax={98}
          aria-valuenow={Math.round(position)}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setPosition((p) => Math.max(2, p - 4));
            if (e.key === "ArrowRight") setPosition((p) => Math.min(98, p + 4));
          }}
          className="relative select-none touch-none cursor-ew-resize rounded-xl overflow-hidden border border-zinc-800 checkerboard-bg flex items-center justify-center min-h-[360px] max-h-[560px]"
        >
          {/* Underlying full result image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resultUrl}
            alt="Background removed result"
            draggable={false}
            className="max-h-[540px] w-auto max-w-full object-contain pointer-events-none block"
          />

          {/* Clipped original overlay */}
          <div
            className="absolute inset-0 flex items-center justify-center bg-zinc-950/95 pointer-events-none"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={originalUrl}
              alt="Original image"
              draggable={false}
              className="max-h-[540px] w-auto max-w-full object-contain pointer-events-none block"
            />
          </div>

          {/* Labels */}
          <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-zinc-950/75 backdrop-blur-sm border border-zinc-700/70 text-[11px] font-medium text-zinc-200 pointer-events-none">
            Original
          </span>
          <span className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-md bg-zinc-950/75 backdrop-blur-sm border border-emerald-500/40 text-[11px] font-medium text-emerald-300 pointer-events-none">
            Cutout
          </span>

          {/* Divider line & handle */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.8)] pointer-events-none z-20"
            style={{ left: `${position}%` }}
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-zinc-950/90 border-2 border-white text-white shadow-xl flex items-center justify-center text-xs font-bold">
              ↔
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
