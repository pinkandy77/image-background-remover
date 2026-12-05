"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  ClipboardPaste,
  Cpu,
  ImagePlus,
  Loader2,
  Scissors,
  Shield,
  Sparkles,
  Upload,
} from "lucide-react";
import { ComparisonSlider } from "@/components/ComparisonSlider";
import { EditorControls, EngineMode } from "@/components/EditorControls";
import { QueueItem, QueueStrip } from "@/components/QueueStrip";
import {
  CompositionConfig,
  DEFAULT_COMPOSITION,
  copyPngToClipboard,
  exportComposedBlob,
  getExtensionForFormat,
} from "@/lib/canvas-composer";
import {
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_SIZE_LABEL,
  RemoveBgSize,
  RemoveBgType,
  formatBytes,
  sanitizeOutputBaseName,
  validateClientImageFile,
} from "@/lib/image-validation";
import {
  LocalModelTier,
  LocalProgressEvent,
  detectWebGpuSupport,
  removeBackgroundLocally,
} from "@/lib/local-bg-removal";
import { SAMPLE_SPECS, generateSampleFile } from "@/lib/sample-images";

interface HealthResponse {
  engines?: {
    localAi?: boolean;
    cloudRemoveBg?: boolean;
    byokSupported?: boolean;
  };
}

export default function Home() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const [batchRunning, setBatchRunning] = useState(false);

  // Engine & capabilities state
  const [engine, setEngine] = useState<EngineMode>("local");
  const [webGpuAvailable, setWebGpuAvailable] = useState<boolean | null>(null);
  const [cloudServerConfigured, setCloudServerConfigured] = useState(false);
  const [localModel, setLocalModel] = useState<LocalModelTier>("isnet_fp16");
  const [preferGpu, setPreferGpu] = useState(true);
  const [localProgress, setLocalProgress] = useState<LocalProgressEvent | null>(null);

  // Cloud Remove.bg options
  const [cloudSize, setCloudSize] = useState<RemoveBgSize>("auto");
  const [cloudType, setCloudType] = useState<RemoveBgType>("auto");
  const [cloudCrop, setCloudCrop] = useState(false);
  const [byokApiKey, setByokApiKey] = useState("");

  // Post-processing studio state
  const [composition, setComposition] = useState<CompositionConfig>(DEFAULT_COMPOSITION);
  const [composedPreviewUrl, setComposedPreviewUrl] = useState<string | null>(null);
  const [outputDims, setOutputDims] = useState<{ width: number; height: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<QueueItem[]>(items);
  itemsRef.current = items;

  const activeItem = items.find((i) => i.id === activeId) ?? null;

  // Detect WebGPU & check server health on mount
  useEffect(() => {
    let cancelled = false;
    detectWebGpuSupport().then((supported) => {
      if (!cancelled) setWebGpuAvailable(supported);
    });
    fetch("/api/health")
      .then((res) => (res.ok ? (res.json() as Promise<HealthResponse>) : null))
      .then((data) => {
        if (!cancelled && data?.engines?.cloudRemoveBg) {
          setCloudServerConfigured(true);
        }
      })
      .catch(() => {
        // Keep default local-only mode if health check fails
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Revoke all queue object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.originalUrl);
        if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);
      }
    };
  }, []);

  // Revoke custom background URL when replaced or unmounted
  useEffect(() => {
    const url = composition.customBgUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [composition.customBgUrl]);

  // Live Canvas composition preview whenever active result or studio controls change
  useEffect(() => {
    let cancelled = false;
    let nextUrl: string | null = null;

    if (!activeItem?.resultUrl) {
      setComposedPreviewUrl(null);
      setOutputDims(null);
      return;
    }

    const needsComposition =
      composition.backgroundMode !== "transparent" ||
      composition.paddingPercent > 0 ||
      composition.shadowStrength > 0 ||
      composition.aspectPreset !== "original";

    if (!needsComposition) {
      setComposedPreviewUrl(activeItem.resultUrl);
      const img = new Image();
      img.onload = () => {
        if (!cancelled) {
          setOutputDims({ width: img.naturalWidth, height: img.naturalHeight });
        }
      };
      img.src = activeItem.resultUrl;
      return () => {
        cancelled = true;
      };
    }

    exportComposedBlob(activeItem.resultUrl, {
      ...composition,
      exportFormat: "image/png",
    })
      .then(({ blob, width, height }) => {
        if (cancelled) return;
        nextUrl = URL.createObjectURL(blob);
        setComposedPreviewUrl(nextUrl);
        setOutputDims({ width, height });
      })
      .catch(() => {
        if (!cancelled) {
          setComposedPreviewUrl(activeItem.resultUrl);
        }
      });

    return () => {
      cancelled = true;
      if (nextUrl) URL.revokeObjectURL(nextUrl);
    };
  }, [activeItem?.resultUrl, composition]);

  const enqueueFiles = useCallback((fileList: File[] | FileList) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const validItems: QueueItem[] = [];
    const errors: string[] = [];

    for (const file of incoming) {
      const validationError = validateClientImageFile(file);
      if (validationError) {
        errors.push(`${file.name}: ${validationError}`);
        continue;
      }
      validItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        originalUrl: URL.createObjectURL(file),
        resultUrl: null,
        status: "idle",
      });
    }

    setGlobalError(errors.length > 0 ? errors[0] : "");

    if (validItems.length > 0) {
      setItems((prev) => [...prev, ...validItems]);
      setActiveId(validItems[0].id);
    }
  }, []);

  // Global clipboard Ctrl+V / Cmd+V paste support
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;

      const pastedFiles: File[] = [];
      for (const item of Array.from(clipboardItems)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            const ext = blob.type.split("/")[1] || "png";
            pastedFiles.push(
              new File([blob], `clipboard-${Date.now()}.${ext}`, { type: blob.type })
            );
          }
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        enqueueFiles(pastedFiles);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [enqueueFiles]);

  const processItem = useCallback(
    async (item: QueueItem) => {
      setGlobalError("");
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, status: "processing", error: undefined } : i))
      );

      try {
        let outputBlob: Blob;
        let engineLabel: string;
        let durationMs: number;

        if (engine === "local") {
          setLocalProgress({
            stage: "downloading",
            label: "Initializing local ONNX runtime...",
            percent: 5,
            device: preferGpu && webGpuAvailable ? "gpu" : "cpu",
          });

          const localRes = await removeBackgroundLocally(item.file, {
            model: localModel,
            preferGpu,
            onProgress: (evt) => setLocalProgress(evt),
          });
          outputBlob = localRes.blob;
          durationMs = localRes.durationMs;
          engineLabel = `Local AI (${localRes.deviceUsed === "gpu" ? "WebGPU" : "WASM"})`;
        } else {
          const start = performance.now();
          const formData = new FormData();
          formData.append("image", item.file);
          formData.append("size", cloudSize);
          formData.append("type", cloudType);
          formData.append("crop", String(cloudCrop));

          const headers: Record<string, string> = {};
          if (byokApiKey.trim()) {
            headers["x-remove-bg-key"] = byokApiKey.trim();
          }

          const res = await fetch("/api/remove-bg", {
            method: "POST",
            headers,
            body: formData,
          });

          if (!res.ok) {
            let errMsg = `Cloud API failed (HTTP ${res.status})`;
            try {
              const data = (await res.json()) as { error?: string };
              if (data.error) errMsg = data.error;
            } catch {
              // Non-JSON error response
            }
            throw new Error(errMsg);
          }

          outputBlob = await res.blob();
          durationMs = Math.round(performance.now() - start);
          engineLabel = "Remove.bg Cloud HD";
        }

        const newResultUrl = URL.createObjectURL(outputBlob);

        setItems((prev) =>
          prev.map((i) => {
            if (i.id !== item.id) return i;
            if (i.resultUrl) URL.revokeObjectURL(i.resultUrl);
            return {
              ...i,
              resultUrl: newResultUrl,
              status: "done",
              error: undefined,
              engineLabel,
              durationMs,
            };
          })
        );
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Background removal failed.";
        setItems((prev) =>
          prev.map((i) => (i.id === item.id ? { ...i, status: "error", error: message } : i))
        );
        setGlobalError(message);
      } finally {
        setLocalProgress(null);
      }
    },
    [engine, localModel, preferGpu, webGpuAvailable, cloudSize, cloudType, cloudCrop, byokApiKey]
  );

  const handleProcessActive = async () => {
    if (!activeItem || batchRunning) return;
    setBatchRunning(true);
    try {
      await processItem(activeItem);
    } finally {
      setBatchRunning(false);
    }
  };

  const handleProcessAll = async () => {
    if (batchRunning) return;
    const targets = items.filter((i) => i.status === "idle" || i.status === "error");
    if (targets.length === 0) return;

    setBatchRunning(true);
    try {
      for (const item of targets) {
        setActiveId(item.id);
        await processItem(item);
      }
    } finally {
      setBatchRunning(false);
    }
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadItem = async (item: QueueItem) => {
    if (!item.resultUrl) return;
    const { blob } = await exportComposedBlob(item.resultUrl, composition);
    const ext = getExtensionForFormat(composition.exportFormat);
    const base = sanitizeOutputBaseName(item.file.name);
    triggerBlobDownload(blob, `${base}-cutout.${ext}`);
  };

  const handleDownloadAll = async () => {
    const finished = items.filter((i) => i.status === "done" && i.resultUrl);
    for (const item of finished) {
      await handleDownloadItem(item);
      await new Promise((r) => setTimeout(r, 180));
    }
  };

  const handleCopyActive = async () => {
    if (!activeItem?.resultUrl) return;
    await copyPngToClipboard(activeItem.resultUrl, composition);
  };

  const handleRemoveItem = (id: string) => {
    const target = items.find((i) => i.id === id);
    if (target) {
      URL.revokeObjectURL(target.originalUrl);
      if (target.resultUrl) URL.revokeObjectURL(target.resultUrl);
    }
    const remaining = items.filter((i) => i.id !== id);
    setItems(remaining);
    if (activeId === id) {
      setActiveId(remaining[0]?.id ?? null);
    }
  };

  const handleClearAll = () => {
    for (const item of items) {
      URL.revokeObjectURL(item.originalUrl);
      if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);
    }
    setItems([]);
    setActiveId(null);
    setGlobalError("");
  };

  const handleLoadSample = async (sampleId: string) => {
    try {
      const sampleFile = await generateSampleFile(sampleId);
      enqueueFiles([sampleFile]);
    } catch (err: unknown) {
      setGlobalError(err instanceof Error ? err.message : "Failed to load sample image.");
    }
  };

  const handleCustomBgUpload = (file: File) => {
    const validationError = validateClientImageFile(file);
    if (validationError) {
      setGlobalError(validationError);
      return;
    }
    const bgUrl = URL.createObjectURL(file);
    setComposition((prev) => ({
      ...prev,
      backgroundMode: "image",
      customBgUrl: bgUrl,
    }));
  };

  const metaBadge =
    activeItem?.status === "done" && activeItem.engineLabel
      ? `${activeItem.engineLabel}${
          activeItem.durationMs ? ` · ${(activeItem.durationMs / 1000).toFixed(1)}s` : ""
        }`
      : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-900 via-zinc-950 to-zinc-950">
      {/* Hidden shared file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ALLOWED_IMAGE_MIMES.join(",")}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            enqueueFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 text-zinc-950 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-2">
                Cutout Studio
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  WebGPU + Cloud Hybrid
                </span>
              </h1>
              <p className="text-[11px] text-zinc-400">
                AI Background Remover · Private On-Device & Remove.bg Proxy
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              Zero Server Storage
            </span>
            <a
              href="https://github.com/pinkandy77/image-background-remover"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition-colors"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="w-3.5 h-3.5 fill-current"
              >
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.756-1.333-1.756-1.09-.745.083-.729.083-.729 1.205.084 1.84 1.236 1.84 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.418-1.305.762-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.468-2.382 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23a11.5 11.5 0 0 1 3.003-.404c1.02.005 2.047.138 3.006.404 2.29-1.552 3.297-1.23 3.297-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.43.372.823 1.102.823 2.222 0 1.606-.015 2.898-.015 3.293 0 .322.216.694.825.576C20.565 21.795 24 17.298 24 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Canvas & Queue Column */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Error Banner */}
          {(globalError || activeItem?.error) && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{activeItem?.error || globalError}</div>
            </div>
          )}

          {/* Main Stage Card */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                enqueueFiles(e.dataTransfer.files);
              }
            }}
            className={`relative rounded-2xl border transition-all p-5 ${
              isDragging
                ? "border-cyan-400 bg-cyan-500/10 shadow-[0_0_40px_rgba(34,211,238,0.15)]"
                : "border-zinc-800/90 bg-zinc-900/60"
            }`}
          >
            {!activeItem ? (
              /* Empty Upload Dropzone */
              <div className="flex flex-col items-center justify-center text-center py-14 px-4 gap-5">
                <div className="w-16 h-16 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center shadow-inner">
                  <ImagePlus className="w-8 h-8 text-cyan-400" />
                </div>

                <div className="space-y-1.5 max-w-md">
                  <h2 className="text-lg sm:text-xl font-semibold text-white">
                    Drop images here, or paste from clipboard
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                    Runs <strong className="text-zinc-200">ISNet Neural Segmentation</strong>{" "}
                    locally via WebGPU/WASM with zero API keys required—or switch to Remove.bg Cloud
                    HD anytime.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-sm font-semibold transition-colors shadow-lg"
                  >
                    <Upload className="w-4 h-4" />
                    Choose Images
                  </button>
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950/80 border border-zinc-800 text-xs text-zinc-400">
                    <ClipboardPaste className="w-3.5 h-3.5 text-zinc-500" />
                    Ctrl / Cmd + V
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-zinc-500">
                  <span>JPG, PNG, WebP, BMP</span>
                  <span>•</span>
                  <span>Up to {MAX_IMAGE_SIZE_LABEL} per image</span>
                  <span>•</span>
                  <span>Batch queue supported</span>
                </div>

                {/* Built-in Sample Images */}
                <div className="pt-4 border-t border-zinc-800/80 w-full max-w-md flex flex-col items-center gap-2.5">
                  <span className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                    Or try an instant sample
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {SAMPLE_SPECS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => handleLoadSample(sample.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : activeItem.status === "done" && composedPreviewUrl ? (
              /* Interactive Before/After Comparison Stage */
              <ComparisonSlider
                originalUrl={activeItem.originalUrl}
                resultUrl={composedPreviewUrl}
                metaBadge={metaBadge}
              />
            ) : (
              /* Ready / Processing Preview Stage */
              <div className="relative flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="truncate font-medium text-zinc-200 max-w-[70%]">
                    {activeItem.file.name}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {formatBytes(activeItem.file.size)}
                  </span>
                </div>

                <div className="relative rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 flex items-center justify-center min-h-[360px] max-h-[540px] p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeItem.originalUrl}
                    alt={activeItem.file.name}
                    className={`max-h-[490px] max-w-full object-contain rounded-lg transition-all ${
                      activeItem.status === "processing" ? "opacity-40 blur-[2px]" : ""
                    }`}
                  />

                  {activeItem.status === "processing" && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-zinc-950/60 backdrop-blur-sm">
                      <div className="w-full max-w-sm rounded-2xl bg-zinc-900/95 border border-zinc-700/80 p-5 shadow-2xl flex flex-col gap-3">
                        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-white">
                          <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                          {engine === "local" ? "Running Local Neural Model" : "Calling Remove.bg API"}
                        </div>

                        <p className="text-xs text-zinc-400">
                          {localProgress?.label ??
                            "Uploading securely and extracting foreground mask..."}
                        </p>

                        {engine === "local" && (
                          <div className="flex flex-col gap-1.5">
                            <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                                style={{ width: `${Math.max(8, localProgress?.percent ?? 12)}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-zinc-500">
                              <span className="inline-flex items-center gap-1">
                                <Cpu className="w-3 h-3 text-cyan-400" />
                                {localProgress?.device === "gpu" ? "WebGPU" : "WASM CPU"}
                              </span>
                              <span className="font-mono">{localProgress?.percent ?? 0}%</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Batch Queue Strip */}
          <QueueStrip
            items={items}
            activeId={activeId}
            batchRunning={batchRunning}
            onSelect={setActiveId}
            onRemove={handleRemoveItem}
            onAddMore={() => fileInputRef.current?.click()}
            onProcessAll={handleProcessAll}
            onDownloadAll={handleDownloadAll}
            onClearAll={handleClearAll}
          />
        </div>

        {/* Right Controls Sidebar */}
        <div className="lg:col-span-4 lg:sticky lg:top-22">
          <EditorControls
            engine={engine}
            onEngineChange={setEngine}
            webGpuAvailable={webGpuAvailable}
            cloudServerConfigured={cloudServerConfigured}
            localModel={localModel}
            onLocalModelChange={setLocalModel}
            preferGpu={preferGpu}
            onPreferGpuChange={setPreferGpu}
            cloudSize={cloudSize}
            onCloudSizeChange={setCloudSize}
            cloudType={cloudType}
            onCloudTypeChange={setCloudType}
            cloudCrop={cloudCrop}
            onCloudCropChange={setCloudCrop}
            byokApiKey={byokApiKey}
            onByokApiKeyChange={setByokApiKey}
            composition={composition}
            onCompositionChange={setComposition}
            onCustomBgUpload={handleCustomBgUpload}
            canProcess={Boolean(activeItem)}
            processing={batchRunning || activeItem?.status === "processing"}
            hasResult={Boolean(activeItem?.status === "done" && activeItem.resultUrl)}
            onProcessActive={handleProcessActive}
            onDownloadActive={() => {
              if (activeItem) void handleDownloadItem(activeItem);
            }}
            onCopyActive={handleCopyActive}
            outputDims={outputDims}
          />
        </div>
      </main>
    </div>
  );
}
