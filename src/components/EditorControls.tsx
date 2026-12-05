"use client";

import { useState } from "react";
import {
  Cloud,
  Copy,
  Check,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Loader2,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  AspectPreset,
  BackgroundMode,
  CompositionConfig,
  ExportFormat,
  GRADIENT_PRESETS,
  SOLID_PRESETS,
} from "@/lib/canvas-composer";
import { LocalModelTier } from "@/lib/local-bg-removal";
import { RemoveBgSize, RemoveBgType } from "@/lib/image-validation";

export type EngineMode = "local" | "cloud";

interface EditorControlsProps {
  engine: EngineMode;
  onEngineChange: (engine: EngineMode) => void;
  webGpuAvailable: boolean | null;
  cloudServerConfigured: boolean;
  localModel: LocalModelTier;
  onLocalModelChange: (model: LocalModelTier) => void;
  preferGpu: boolean;
  onPreferGpuChange: (prefer: boolean) => void;
  cloudSize: RemoveBgSize;
  onCloudSizeChange: (size: RemoveBgSize) => void;
  cloudType: RemoveBgType;
  onCloudTypeChange: (type: RemoveBgType) => void;
  cloudCrop: boolean;
  onCloudCropChange: (crop: boolean) => void;
  byokApiKey: string;
  onByokApiKeyChange: (key: string) => void;
  composition: CompositionConfig;
  onCompositionChange: (next: CompositionConfig) => void;
  onCustomBgUpload: (file: File) => void;
  canProcess: boolean;
  processing: boolean;
  hasResult: boolean;
  onProcessActive: () => void;
  onDownloadActive: () => void;
  onCopyActive: () => Promise<void>;
  outputDims: { width: number; height: number } | null;
}

const ASPECT_OPTIONS: Array<{ value: AspectPreset; label: string }> = [
  { value: "original", label: "Original" },
  { value: "1:1", label: "1:1" },
  { value: "4:5", label: "4:5" },
  { value: "16:9", label: "16:9" },
];

const EXPORT_OPTIONS: Array<{ value: ExportFormat; label: string }> = [
  { value: "image/png", label: "PNG" },
  { value: "image/webp", label: "WebP" },
  { value: "image/jpeg", label: "JPG" },
];

export function EditorControls({
  engine,
  onEngineChange,
  webGpuAvailable,
  cloudServerConfigured,
  localModel,
  onLocalModelChange,
  preferGpu,
  onPreferGpuChange,
  cloudSize,
  onCloudSizeChange,
  cloudType,
  onCloudTypeChange,
  cloudCrop,
  onCloudCropChange,
  byokApiKey,
  onByokApiKeyChange,
  composition,
  onCompositionChange,
  onCustomBgUpload,
  canProcess,
  processing,
  hasResult,
  onProcessActive,
  onDownloadActive,
  onCopyActive,
  outputDims,
}: EditorControlsProps) {
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  const patchComposition = (partial: Partial<CompositionConfig>) => {
    onCompositionChange({ ...composition, ...partial });
  };

  const handleCopy = async () => {
    setCopyError("");
    try {
      await onCopyActive();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err: unknown) {
      setCopyError(err instanceof Error ? err.message : "Copy failed");
    }
  };

  return (
    <aside className="flex flex-col gap-5 rounded-2xl bg-zinc-900/80 border border-zinc-800/90 p-5 shadow-2xl">
      {/* 1. AI Engine Selection */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            Inference Engine
          </h2>
          {engine === "local" && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-cyan-500/10 text-cyan-300 border border-cyan-500/25">
              <ShieldCheck className="w-3 h-3" />
              {webGpuAvailable ? "WebGPU Ready" : "WASM Local"}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onEngineChange("local")}
            className={`flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition-all ${
              engine === "local"
                ? "bg-cyan-500/10 border-cyan-400/60 text-white shadow-[0_0_20px_rgba(34,211,238,0.12)]"
                : "bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              Local AI
            </div>
            <span className="text-[11px] text-zinc-400">Free · On-Device</span>
          </button>

          <button
            type="button"
            onClick={() => onEngineChange("cloud")}
            className={`flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition-all ${
              engine === "cloud"
                ? "bg-violet-500/10 border-violet-400/60 text-white shadow-[0_0_20px_rgba(167,139,250,0.12)]"
                : "bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Cloud className="w-3.5 h-3.5 text-violet-400" />
              Cloud HD
            </div>
            <span className="text-[11px] text-zinc-400">
              {cloudServerConfigured ? "Remove.bg Ready" : "Remove.bg BYOK"}
            </span>
          </button>
        </div>

        {/* Engine-specific controls */}
        {engine === "local" ? (
          <div className="flex flex-col gap-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3.5">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="local-model-select"
                className="text-[11px] font-medium text-zinc-400"
              >
                Model Precision (cached locally after first run)
              </label>
              <select
                id="local-model-select"
                value={localModel}
                onChange={(e) => onLocalModelChange(e.target.value as LocalModelTier)}
                className="w-full rounded-lg bg-zinc-900 border border-zinc-700/80 px-2.5 py-2 text-xs text-zinc-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="isnet_quint8">Fast · Quantized (~40 MB)</option>
                <option value="isnet_fp16">Balanced · FP16 (~80 MB, Recommended)</option>
                <option value="isnet">Studio · Full Precision (~160 MB)</option>
              </select>
            </div>

            <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
              <span>Prefer WebGPU acceleration</span>
              <input
                type="checkbox"
                checked={preferGpu}
                onChange={(e) => onPreferGpuChange(e.target.checked)}
                className="accent-cyan-400 w-4 h-4 rounded"
              />
            </label>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="cloud-size" className="text-[11px] text-zinc-400">
                  Resolution
                </label>
                <select
                  id="cloud-size"
                  value={cloudSize}
                  onChange={(e) => onCloudSizeChange(e.target.value as RemoveBgSize)}
                  className="rounded-lg bg-zinc-900 border border-zinc-700/80 px-2 py-1.5 text-xs text-zinc-100"
                >
                  <option value="auto">Auto</option>
                  <option value="preview">Preview (0.25 MP)</option>
                  <option value="full">Full HD</option>
                  <option value="4k">4K</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="cloud-type" className="text-[11px] text-zinc-400">
                  Subject Hint
                </label>
                <select
                  id="cloud-type"
                  value={cloudType}
                  onChange={(e) => onCloudTypeChange(e.target.value as RemoveBgType)}
                  className="rounded-lg bg-zinc-900 border border-zinc-700/80 px-2 py-1.5 text-xs text-zinc-100"
                >
                  <option value="auto">Auto Detect</option>
                  <option value="person">Person / Portrait</option>
                  <option value="product">Product</option>
                  <option value="car">Vehicle</option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
              <span>Auto-crop empty margins</span>
              <input
                type="checkbox"
                checked={cloudCrop}
                onChange={(e) => onCloudCropChange(e.target.checked)}
                className="accent-violet-400 w-4 h-4 rounded"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="byok-input"
                className="text-[11px] text-zinc-400 flex items-center gap-1"
              >
                <KeyRound className="w-3 h-3 text-violet-400" />
                {cloudServerConfigured
                  ? "Custom Remove.bg Key (optional override)"
                  : "Remove.bg API Key (BYOK — sent per-request, never stored)"}
              </label>
              <div className="relative">
                <input
                  id="byok-input"
                  type={showKey ? "text" : "password"}
                  value={byokApiKey}
                  onChange={(e) => onByokApiKeyChange(e.target.value)}
                  placeholder="Paste your Remove.bg X-Api-Key"
                  autoComplete="off"
                  className="w-full rounded-lg bg-zinc-900 border border-zinc-700/80 pl-2.5 pr-8 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? "Hide API key" : "Show API key"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
                >
                  {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onProcessActive}
          disabled={!canProcess || processing}
          className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm text-zinc-950 bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-300 hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/15"
        >
          {processing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Removing Background...
            </>
          ) : hasResult ? (
            <>
              <RefreshCw className="w-4 h-4" />
              Re-run Extraction
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Remove Background
            </>
          )}
        </button>
      </section>

      <hr className="border-zinc-800/80" />

      {/* 2. Background & Studio Post-Processing */}
      <section className={`flex flex-col gap-3.5 ${!hasResult ? "opacity-50 pointer-events-none" : ""}`}>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-emerald-400" />
            Background Studio
          </h2>
          {outputDims && (
            <span className="text-[11px] font-mono text-zinc-500">
              {outputDims.width} × {outputDims.height}
            </span>
          )}
        </div>

        {/* Background mode tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
          {(
            [
              { id: "transparent", label: "None" },
              { id: "solid", label: "Solid" },
              { id: "gradient", label: "Gradient" },
              { id: "image", label: "Photo" },
            ] as Array<{ id: BackgroundMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => patchComposition({ backgroundMode: tab.id })}
              className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                composition.backgroundMode === tab.id
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Mode-specific swatch pickers */}
        {composition.backgroundMode === "solid" && (
          <div className="flex flex-wrap items-center gap-2">
            {SOLID_PRESETS.map((preset) => (
              <button
                key={preset.color}
                type="button"
                title={preset.label}
                onClick={() => patchComposition({ solidColor: preset.color })}
                className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${
                  composition.solidColor.toLowerCase() === preset.color.toLowerCase()
                    ? "border-cyan-400 scale-110"
                    : "border-zinc-700"
                }`}
                style={{ backgroundColor: preset.color }}
              />
            ))}
            <label
              title="Custom color"
              className="w-7 h-7 rounded-full border-2 border-dashed border-zinc-600 flex items-center justify-center cursor-pointer overflow-hidden relative hover:border-zinc-400"
            >
              <input
                type="color"
                value={composition.solidColor}
                onChange={(e) => patchComposition({ solidColor: e.target.value })}
                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
              />
              <span className="text-[10px] text-zinc-300 font-bold">+</span>
            </label>
          </div>
        )}

        {composition.backgroundMode === "gradient" && (
          <div className="grid grid-cols-6 gap-2">
            {GRADIENT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                title={preset.name}
                onClick={() => patchComposition({ gradientId: preset.id })}
                className={`h-8 rounded-lg border-2 transition-transform hover:scale-105 ${
                  composition.gradientId === preset.id
                    ? "border-cyan-400 scale-105"
                    : "border-zinc-700"
                }`}
                style={{ background: preset.css }}
              />
            ))}
          </div>
        )}

        {composition.backgroundMode === "image" && (
          <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-zinc-700 bg-zinc-950/60 hover:border-cyan-400/60 text-xs text-zinc-300 cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            {composition.customBgUrl ? "Replace background photo" : "Upload background photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const bg = e.target.files?.[0];
                if (bg) onCustomBgUpload(bg);
              }}
            />
          </label>
        )}

        {/* Sliders: Padding & Shadow */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px] text-zinc-400">
              <span>Canvas Padding</span>
              <span className="font-mono text-zinc-300">{composition.paddingPercent}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={25}
              step={1}
              value={composition.paddingPercent}
              onChange={(e) => patchComposition({ paddingPercent: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px] text-zinc-400">
              <span>Studio Drop Shadow</span>
              <span className="font-mono text-zinc-300">{composition.shadowStrength}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={composition.shadowStrength}
              onChange={(e) => patchComposition({ shadowStrength: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
        </div>

        {/* Aspect Ratio */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] text-zinc-400 flex items-center gap-1">
            <Layers className="w-3 h-3" />
            Aspect Ratio
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {ASPECT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => patchComposition({ aspectPreset: opt.value })}
                className={`py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                  composition.aspectPreset === opt.value
                    ? "bg-zinc-100 text-zinc-950 border-zinc-100"
                    : "bg-zinc-950/60 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <hr className="border-zinc-800/80" />

      {/* 3. Export & Clipboard */}
      <section className={`flex flex-col gap-3 ${!hasResult ? "opacity-50 pointer-events-none" : ""}`}>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
            Export
          </h2>
          <div className="inline-flex gap-1">
            {EXPORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => patchComposition({ exportFormat: opt.value })}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                  composition.exportFormat === opt.value
                    ? "bg-sky-400/20 text-sky-300 border border-sky-400/40"
                    : "text-zinc-400 hover:text-zinc-200 border border-transparent"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {composition.exportFormat !== "image/png" && (
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px] text-zinc-400">
              <span>Compression Quality</span>
              <span className="font-mono text-zinc-300">
                {Math.round(composition.exportQuality * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={100}
              step={2}
              value={Math.round(composition.exportQuality * 100)}
              onChange={(e) => patchComposition({ exportQuality: Number(e.target.value) / 100 })}
              className="w-full accent-sky-400"
            />
          </div>
        )}

        <div className="grid grid-cols-5 gap-2">
          <button
            type="button"
            onClick={onDownloadActive}
            disabled={!hasResult}
            className="col-span-3 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!hasResult}
            className="col-span-2 py-2.5 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium text-xs flex items-center justify-center gap-1.5 border border-zinc-700 transition-colors disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy PNG
              </>
            )}
          </button>
        </div>

        {copyError && <p className="text-[11px] text-amber-400">{copyError}</p>}
      </section>
    </aside>
  );
}
