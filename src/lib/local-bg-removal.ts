"use client";

export type LocalModelTier = "isnet_quint8" | "isnet_fp16" | "isnet";
export type ComputeBackend = "gpu" | "cpu";

export interface LocalProgressEvent {
  stage: "downloading" | "computing" | "finalizing";
  label: string;
  percent: number;
  device: ComputeBackend;
}

export interface LocalRemovalResult {
  blob: Blob;
  deviceUsed: ComputeBackend;
  durationMs: number;
}

export async function detectWebGpuSupport(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & {
    gpu?: { requestAdapter: () => Promise<unknown | null> };
  };
  if (!nav.gpu) return false;
  try {
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

/**
 * Convert BMP or exotic image formats into a standard PNG Blob via HTMLCanvasElement
 * so the browser ONNX runtime always receives a clean decodable image.
 */
async function normalizeInputForBrowserAi(file: File): Promise<Blob> {
  if (file.type !== "image/bmp") return file;
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise<Blob>((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? file), "image/png");
  });
}

function formatProgressLabel(key: string): { stage: LocalProgressEvent["stage"]; label: string } {
  const normalized = key.toLowerCase();
  if (normalized.includes("fetch") || normalized.includes("model") || normalized.includes("onnx")) {
    return { stage: "downloading", label: "Loading AI model weights (cached after first run)..." };
  }
  if (normalized.includes("compute") || normalized.includes("inference")) {
    return { stage: "computing", label: "Running neural foreground segmentation..." };
  }
  return { stage: "finalizing", label: "Refining alpha mask..." };
}

export async function removeBackgroundLocally(
  file: File,
  options: {
    model: LocalModelTier;
    preferGpu: boolean;
    onProgress?: (event: LocalProgressEvent) => void;
  }
): Promise<LocalRemovalResult> {
  const start = performance.now();
  const hasWebGpu = options.preferGpu ? await detectWebGpuSupport() : false;
  const primaryDevice: ComputeBackend = hasWebGpu ? "gpu" : "cpu";

  const { removeBackground } = await import("@imgly/background-removal");
  const normalizedBlob = await normalizeInputForBrowserAi(file);

  const runWithDevice = async (device: ComputeBackend): Promise<Blob> => {
    return removeBackground(normalizedBlob, {
      device,
      model: options.model,
      output: {
        format: "image/png",
        quality: 1,
      },
      progress: (key: string, current: number, total: number) => {
        const { stage, label } = formatProgressLabel(key);
        const rawPercent = total > 0 ? Math.round((current / total) * 100) : 0;
        const percent = Math.max(0, Math.min(100, rawPercent));
        options.onProgress?.({ stage, label, percent, device });
      },
    });
  };

  try {
    const blob = await runWithDevice(primaryDevice);
    return {
      blob,
      deviceUsed: primaryDevice,
      durationMs: Math.round(performance.now() - start),
    };
  } catch (gpuError) {
    // Gracefully fall back from WebGPU to WASM CPU if a GPU driver/adapter fails at inference time
    if (primaryDevice === "gpu") {
      options.onProgress?.({
        stage: "computing",
        label: "WebGPU unavailable for this shader — falling back to WASM CPU...",
        percent: 15,
        device: "cpu",
      });
      const blob = await runWithDevice("cpu");
      return {
        blob,
        deviceUsed: "cpu",
        durationMs: Math.round(performance.now() - start),
      };
    }
    throw gpuError;
  }
}
