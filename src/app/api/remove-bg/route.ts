import { NextResponse } from "next/server";
import {
  detectImageMimeFromBytes,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGE_SIZE_LABEL,
  REMOVE_BG_SIZES,
  REMOVE_BG_TYPES,
  sanitizeOutputBaseName,
} from "@/lib/image-validation";

const UPSTREAM_URL = "https://api.remove.bg/v1.0/removebg";
const UPSTREAM_TIMEOUT_MS = 30_000;

// Lightweight sliding-window rate limiter per IP (in-memory for edge/node instances)
const WINDOW_MS = 60_000;
const rateBuckets = new Map<string, number[]>();

function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "unknown";
  return "unknown";
}

function checkRateLimit(ip: string): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const parsed = Number(process.env.REMOVE_BG_RATE_LIMIT_PER_MIN ?? 20);
  const limit = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 20;
  const now = Date.now();
  const windowStart = now - WINDOW_MS;

  const history = (rateBuckets.get(ip) ?? []).filter((ts) => ts > windowStart);

  // Prevent unbounded memory growth on long-lived servers
  if (rateBuckets.size > 2000) {
    for (const [key, timestamps] of rateBuckets.entries()) {
      if (!timestamps.some((ts) => ts > windowStart)) {
        rateBuckets.delete(key);
      }
    }
  }

  if (history.length >= limit) {
    const oldest = history[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    rateBuckets.set(ip, history);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  history.push(now);
  rateBuckets.set(ip, history);
  return { allowed: true, remaining: Math.max(0, limit - history.length), retryAfterSec: 0 };
}

function parseUpstreamError(rawText: string, status: number): string {
  try {
    const parsed = JSON.parse(rawText) as {
      errors?: Array<{ title?: string; detail?: string; code?: string }>;
      error?: string;
    };
    const first = parsed.errors?.[0];
    if (first?.title) {
      return first.detail ? `${first.title}: ${first.detail}` : first.title;
    }
    if (parsed.error) return parsed.error;
  } catch {
    // Upstream returned plain text or HTML
  }
  if (status === 402) return "Remove.bg API credits exhausted. Switch to Local AI mode or use your own API key.";
  if (status === 403) return "Invalid Remove.bg API key. Check your key and try again.";
  if (status === 429) return "Remove.bg rate limit exceeded. Please wait a moment and retry.";
  return `Remove.bg API request failed (HTTP ${status}).`;
}

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please retry in ${rate.retryAfterSec}s or use Local AI mode.` },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  const byokKey = request.headers.get("x-remove-bg-key")?.trim();
  const envKey = process.env.REMOVE_BG_API_KEY?.trim();
  const apiKey = byokKey || envKey;

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Cloud Remove.bg API key is not configured on this server. Use the built-in Local AI (WebGPU/WASM) engine for free, or supply your own Remove.bg API key in Cloud settings.",
      },
      { status: 400 }
    );
  }

  try {
    const formData = await request.formData();
    const imageFile = formData.get("image");

    if (!imageFile || !(imageFile instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    if (imageFile.size === 0) {
      return NextResponse.json({ error: "Uploaded image file is empty." }, { status: 400 });
    }

    if (imageFile.size > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json(
        { error: `Image exceeds the ${MAX_IMAGE_SIZE_LABEL} maximum size.` },
        { status: 413 }
      );
    }

    const buffer = await imageFile.arrayBuffer();
    const detectedMime = detectImageMimeFromBytes(new Uint8Array(buffer));
    if (!detectedMime) {
      return NextResponse.json(
        { error: "Invalid image signature. Supported formats: JPG, PNG, WebP, BMP." },
        { status: 415 }
      );
    }

    const requestedSize = String(formData.get("size") ?? "auto").toLowerCase();
    const size = (REMOVE_BG_SIZES as readonly string[]).includes(requestedSize)
      ? requestedSize
      : "auto";

    const requestedType = String(formData.get("type") ?? "auto").toLowerCase();
    const type = (REMOVE_BG_TYPES as readonly string[]).includes(requestedType)
      ? requestedType
      : "auto";

    const crop = String(formData.get("crop") ?? "false") === "true";

    const upstreamFormData = new FormData();
    const cleanFile = new Blob([buffer], { type: detectedMime });
    upstreamFormData.append("image_file", cleanFile, imageFile.name || "upload.png");
    upstreamFormData.append("size", size);
    upstreamFormData.append("type", type);
    upstreamFormData.append("format", "png");
    if (crop) {
      upstreamFormData.append("crop", "true");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    let upstreamRes: Response;
    try {
      upstreamRes = await fetch(UPSTREAM_URL, {
        method: "POST",
        headers: { "X-Api-Key": apiKey },
        body: upstreamFormData,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!upstreamRes.ok) {
      const errorText = await upstreamRes.text();
      return NextResponse.json(
        { error: parseUpstreamError(errorText, upstreamRes.status) },
        { status: upstreamRes.status >= 400 && upstreamRes.status < 600 ? upstreamRes.status : 502 }
      );
    }

    const outputBytes = await upstreamRes.arrayBuffer();
    const outName = `${sanitizeOutputBaseName(imageFile.name || "image")}-nobg.png`;
    const headers = new Headers({
      "Content-Type": "image/png",
      "Content-Disposition": `inline; filename="${outName}"`,
      "Cache-Control": "no-store",
      "X-RateLimit-Remaining": String(rate.remaining),
      "X-Engine": "remove-bg",
    });

    const creditsCharged = upstreamRes.headers.get("x-credits-charged");
    if (creditsCharged) {
      headers.set("X-Credits-Charged", creditsCharged);
    }

    return new NextResponse(outputBytes, { status: 200, headers });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        { error: "Cloud API timed out after 30s. Try a smaller image or switch to Local AI mode." },
        { status: 504 }
      );
    }
    const message = err instanceof Error ? err.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
