# Cutout Studio — Hybrid WebGPU & Cloud AI Background Remover

A modern, privacy-first image background remover built with **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4**, and a **dual-engine architecture**:

- **Local On-Device AI (Default, Free & Private):** Runs ISNet neural segmentation directly in the browser via **WebGPU** (with automatic **WASM** fallback) powered by `@imgly/background-removal` & ONNX Runtime Web. Zero API keys required, unlimited usage, and images never leave the user's device.
- **Cloud HD Proxy (Optional):** Hardened Next.js API route (`/api/remove-bg`) proxying to the Remove.bg API with magic-byte verification, rate limiting, timeout control, and optional **BYOK (Bring Your Own Key)** support.

---

## Features

| Category | Highlights |
| :--- | :--- |
| **Dual AI Engines** | Switch anytime between **Local AI** (`isnet_quint8` / `isnet_fp16` / `isnet` full precision, WebGPU → WASM fallback) and **Remove.bg Cloud HD** (`size`, `type`, `crop` controls + BYOK). |
| **Interactive Preview** | Drag **Before / After Split Slider**, **Result-only**, and **Side-by-Side** views on a dark transparency checkerboard. |
| **Background Studio** | Real-time client-side Canvas compositing: transparent, solid presets + custom color picker, 6 studio gradients, custom background photo upload, drop shadow, canvas padding, and aspect ratio presets (`Original`, `1:1`, `4:5`, `16:9`). |
| **Productivity** | Drag-and-drop, **`Ctrl/Cmd + V` clipboard paste**, multi-image **batch queue** (`Process All` & `Download All`), built-in offline sample images, and one-click **Copy PNG to Clipboard**. |
| **Flexible Export** | Lossless **PNG**, compact transparent **WebP**, or white-backed **JPG** with adjustable compression quality. |
| **Security & Edge Hygiene** | Zero hardcoded credentials, binary magic-byte image sniffing (`JPEG` / `PNG` / `WebP` / `BMP`), 12 MB payload cap, per-IP sliding-window rate limiting, 30s upstream timeout, and strict HTTP security headers. |

---

## Tech Stack

- **Framework:** Next.js 16.2 (Turbopack, App Router) + React 19 + TypeScript 5
- **Styling:** Tailwind CSS v4 + Lucide Icons
- **On-Device ML:** `@imgly/background-removal` (ONNX Runtime Web · WebGPU / WASM)
- **Compositing:** Native HTML5 Canvas 2D API (zero server round-trips for styling & export)
- **Cloud API:** Remove.bg v1.0 REST proxy (`/api/remove-bg` + `/api/health`)

---

## Getting Started

```bash
# 1. Clone the repository
git clone https://github.com/pinkandy77/image-background-remover.git
cd image-background-remover

# 2. Install dependencies
npm install

# 3. (Optional) Configure Remove.bg for server-side Cloud HD mode
cp .env.example .env.local
# Edit .env.local and set REMOVE_BG_API_KEY if you want server-side cloud processing.
# Leave empty to run 100% locally in the browser or via UI BYOK.

# 4. Run locally
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Local AI works immediately out of the box—no API key needed.

---

## Environment Variables

| Variable | Required | Description |
| :--- | :--- | :--- |
| `REMOVE_BG_API_KEY` | No | Server-side Remove.bg API key. If omitted, Local AI remains fully functional and Cloud mode supports per-request BYOK keys via the `x-remove-bg-key` header. |
| `REMOVE_BG_RATE_LIMIT_PER_MIN` | No | Sliding-window max cloud requests per client IP per minute (default: `20`). |

---

## API Reference

### `GET /api/health`
Returns available engines (`localAi`, `cloudRemoveBg`, `byokSupported`) and upload limits.

### `POST /api/remove-bg`
Multipart `FormData` proxy to Remove.bg:
- `image` *(required)*: Binary image file (`JPG`, `PNG`, `WebP`, `BMP`, max `12 MB`, verified by magic bytes)
- `size` *(optional)*: `preview` | `auto` | `full` | `hd` | `4k`
- `type` *(optional)*: `auto` | `person` | `product` | `car`
- `crop` *(optional)*: `true` | `false`
- Header `x-remove-bg-key` *(optional)*: Per-request BYOK override (never persisted)

---

## Deployment

Works cleanly on **Vercel**, **Cloudflare Workers (OpenNext)**, or any Node.js 20+ host:

```bash
npm run build
npm run start
```

---

## License

MIT
