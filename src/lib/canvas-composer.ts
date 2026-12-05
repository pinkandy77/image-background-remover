"use client";

export type BackgroundMode = "transparent" | "solid" | "gradient" | "image";
export type ExportFormat = "image/png" | "image/webp" | "image/jpeg";
export type AspectPreset = "original" | "1:1" | "4:5" | "16:9";

export interface GradientPreset {
  id: string;
  name: string;
  stops: [string, string];
  angleDeg: number;
  css: string;
}

export const SOLID_PRESETS: Array<{ label: string; color: string }> = [
  { label: "Pure White", color: "#ffffff" },
  { label: "Studio Gray", color: "#f1f5f9" },
  { label: "Charcoal", color: "#0f172a" },
  { label: "ID Blue", color: "#2563eb" },
  { label: "ID Red", color: "#dc2626" },
  { label: "Warm Sand", color: "#fef3c7" },
  { label: "Mint", color: "#d1fae5" },
];

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    id: "aurora",
    name: "Aurora",
    stops: ["#0ea5e9", "#6366f1"],
    angleDeg: 135,
    css: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)",
  },
  {
    id: "sunset",
    name: "Sunset",
    stops: ["#f97316", "#ec4899"],
    angleDeg: 135,
    css: "linear-gradient(135deg, #f97316 0%, #ec4899 100%)",
  },
  {
    id: "studio-silver",
    name: "Studio Silver",
    stops: ["#f8fafc", "#cbd5e1"],
    angleDeg: 180,
    css: "linear-gradient(180deg, #f8fafc 0%, #cbd5e1 100%)",
  },
  {
    id: "midnight",
    name: "Midnight",
    stops: ["#0f172a", "#312e81"],
    angleDeg: 135,
    css: "linear-gradient(135deg, #0f172a 0%, #312e81 100%)",
  },
  {
    id: "emerald",
    name: "Emerald",
    stops: ["#10b981", "#0f766e"],
    angleDeg: 135,
    css: "linear-gradient(135deg, #10b981 0%, #0f766e 100%)",
  },
  {
    id: "peach",
    name: "Soft Peach",
    stops: ["#fde68a", "#fda4af"],
    angleDeg: 135,
    css: "linear-gradient(135deg, #fde68a 0%, #fda4af 100%)",
  },
];

export interface CompositionConfig {
  backgroundMode: BackgroundMode;
  solidColor: string;
  gradientId: string;
  customBgUrl: string | null;
  paddingPercent: number; // 0 to 25
  shadowStrength: number; // 0 to 100
  aspectPreset: AspectPreset;
  exportFormat: ExportFormat;
  exportQuality: number; // 0.5 to 1.0
}

export const DEFAULT_COMPOSITION: CompositionConfig = {
  backgroundMode: "transparent",
  solidColor: "#ffffff",
  gradientId: "studio-silver",
  customBgUrl: null,
  paddingPercent: 0,
  shadowStrength: 0,
  aspectPreset: "original",
  exportFormat: "image/png",
  exportQuality: 0.92,
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image for composition."));
    img.src = src;
  });
}

function computeCanvasDimensions(
  srcW: number,
  srcH: number,
  aspect: AspectPreset
): { width: number; height: number } {
  if (aspect === "original") {
    return { width: srcW, height: srcH };
  }
  const base = Math.max(srcW, srcH, 1024);
  if (aspect === "1:1") {
    return { width: base, height: base };
  }
  if (aspect === "4:5") {
    return { width: Math.round(base * 0.8), height: base };
  }
  // 16:9
  return { width: base, height: Math.round((base * 9) / 16) };
}

export async function renderComposedCanvas(
  foregroundUrl: string,
  config: CompositionConfig
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const fgImg = await loadImage(foregroundUrl);
  const { width, height } = computeCanvasDimensions(
    fgImg.naturalWidth || fgImg.width,
    fgImg.naturalHeight || fgImg.height,
    config.aspectPreset
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context is unavailable.");

  // 1. Background layer
  if (config.backgroundMode === "solid") {
    ctx.fillStyle = config.solidColor;
    ctx.fillRect(0, 0, width, height);
  } else if (config.backgroundMode === "gradient") {
    const preset =
      GRADIENT_PRESETS.find((g) => g.id === config.gradientId) ?? GRADIENT_PRESETS[0];
    const rad = (preset.angleDeg * Math.PI) / 180;
    const x1 = width / 2 - (Math.cos(rad) * width) / 2;
    const y1 = height / 2 - (Math.sin(rad) * height) / 2;
    const x2 = width / 2 + (Math.cos(rad) * width) / 2;
    const y2 = height / 2 + (Math.sin(rad) * height) / 2;
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, preset.stops[0]);
    grad.addColorStop(1, preset.stops[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (config.backgroundMode === "image" && config.customBgUrl) {
    try {
      const bgImg = await loadImage(config.customBgUrl);
      const scale = Math.max(width / bgImg.width, height / bgImg.height);
      const drawW = bgImg.width * scale;
      const drawH = bgImg.height * scale;
      ctx.drawImage(bgImg, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
    } catch {
      // Keep transparent if custom background fails to decode
    }
  } else if (config.exportFormat === "image/jpeg") {
    // JPEG does not support alpha; fill white so transparent pixels don't turn black
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Foreground placement with padding + contain scaling
  const padX = (width * config.paddingPercent) / 100;
  const padY = (height * config.paddingPercent) / 100;
  const availW = Math.max(1, width - padX * 2);
  const availH = Math.max(1, height - padY * 2);
  const fgW = fgImg.naturalWidth || fgImg.width;
  const fgH = fgImg.naturalHeight || fgImg.height;
  const fitScale = Math.min(availW / fgW, availH / fgH);
  const targetW = fgW * fitScale;
  const targetH = fgH * fitScale;
  const dx = (width - targetW) / 2;
  const dy = (height - targetH) / 2;

  ctx.save();
  if (config.shadowStrength > 0) {
    const ratio = config.shadowStrength / 100;
    const blur = Math.round(Math.max(width, height) * 0.035 * ratio);
    const offsetY = Math.round(Math.max(width, height) * 0.015 * ratio);
    ctx.shadowColor = `rgba(15, 23, 42, ${(0.48 * ratio).toFixed(2)})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = offsetY;
  }
  ctx.drawImage(fgImg, dx, dy, targetW, targetH);
  ctx.restore();

  return { canvas, width, height };
}

export async function exportComposedBlob(
  foregroundUrl: string,
  config: CompositionConfig
): Promise<{ blob: Blob; width: number; height: number }> {
  const { canvas, width, height } = await renderComposedCanvas(foregroundUrl, config);
  const quality = config.exportFormat === "image/png" ? undefined : config.exportQuality;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Browser failed to encode the composed image."));
      },
      config.exportFormat,
      quality
    );
  });

  return { blob, width, height };
}

export function getExtensionForFormat(format: ExportFormat): string {
  if (format === "image/webp") return "webp";
  if (format === "image/jpeg") return "jpg";
  return "png";
}

export async function copyPngToClipboard(foregroundUrl: string, config: CompositionConfig): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Clipboard image copy is not supported in this browser.");
  }
  const pngConfig: CompositionConfig = { ...config, exportFormat: "image/png" };
  const { blob } = await exportComposedBlob(foregroundUrl, pngConfig);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}
