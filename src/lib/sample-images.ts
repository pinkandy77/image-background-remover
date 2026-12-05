"use client";

export interface SampleSpec {
  id: string;
  label: string;
  fileName: string;
}

export const SAMPLE_SPECS: SampleSpec[] = [
  { id: "camera", label: "Studio Camera", fileName: "sample-studio-camera.png" },
  { id: "coffee", label: "Ceramic Mug", fileName: "sample-ceramic-mug.png" },
];

/**
 * Generates clean, self-contained high-contrast studio sample images via Canvas
 * so users can test background removal instantly without broken external URLs or CORS errors.
 */
export async function generateSampleFile(sampleId: string): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");

  if (sampleId === "coffee") {
    // Warm sunlit café backdrop
    const bg = ctx.createLinearGradient(0, 0, 960, 720);
    bg.addColorStop(0, "#dbeafe");
    bg.addColorStop(0.55, "#e0e7ff");
    bg.addColorStop(1, "#fef3c7");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 960, 720);

    // Table surface
    const table = ctx.createLinearGradient(0, 500, 0, 720);
    table.addColorStop(0, "#d6b892");
    table.addColorStop(1, "#b08968");
    ctx.fillStyle = table;
    ctx.fillRect(0, 500, 960, 220);

    // Soft cast shadow
    ctx.fillStyle = "rgba(30, 20, 10, 0.22)";
    ctx.beginPath();
    ctx.ellipse(490, 562, 165, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mug handle
    ctx.strokeStyle = "#ea580c";
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.arc(628, 390, 78, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    // Mug body
    const bodyGrad = ctx.createLinearGradient(320, 230, 620, 230);
    bodyGrad.addColorStop(0, "#fb923c");
    bodyGrad.addColorStop(0.35, "#f97316");
    bodyGrad.addColorStop(1, "#c2410c");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(320, 235, 300, 325, [18, 18, 86, 86]);
    ctx.fill();

    // Specular highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.roundRect(352, 265, 34, 240, 17);
    ctx.fill();

    // Top rim & dark coffee
    ctx.fillStyle = "#ffedd5";
    ctx.beginPath();
    ctx.ellipse(470, 238, 150, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#451a03";
    ctx.beginPath();
    ctx.ellipse(470, 240, 132, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Latte foam heart dot
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.ellipse(470, 240, 42, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Studio gradient backdrop with bokeh circles
    const bg = ctx.createLinearGradient(0, 0, 960, 720);
    bg.addColorStop(0, "#1e293b");
    bg.addColorStop(0.5, "#334155");
    bg.addColorStop(1, "#0f172a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 960, 720);

    // Subtle colored studio lights in background
    const glow1 = ctx.createRadialGradient(180, 160, 10, 180, 160, 260);
    glow1.addColorStop(0, "rgba(56, 189, 248, 0.45)");
    glow1.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, 960, 720);

    const glow2 = ctx.createRadialGradient(780, 560, 10, 780, 560, 280);
    glow2.addColorStop(0, "rgba(168, 85, 247, 0.4)");
    glow2.addColorStop(1, "rgba(168, 85, 247, 0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, 960, 720);

    // Desk line
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 535, 960, 185);

    // Camera shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(480, 558, 250, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top prism & shutter button
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.roundRect(380, 185, 200, 68, [22, 22, 4, 4]);
    ctx.fill();

    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.roundRect(625, 205, 58, 32, 8);
    ctx.fill();

    // Main camera body (retro silver + matte leather)
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.roundRect(230, 232, 500, 315, 34);
    ctx.fill();

    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.roundRect(230, 312, 500, 190, 0);
    ctx.fill();

    // Viewfinder window
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.roundRect(275, 256, 56, 34, 8);
    ctx.fill();

    // Outer lens barrel
    const lensOuter = ctx.createRadialGradient(480, 405, 30, 480, 405, 138);
    lensOuter.addColorStop(0, "#475569");
    lensOuter.addColorStop(0.7, "#1e293b");
    lensOuter.addColorStop(1, "#cbd5e1");
    ctx.fillStyle = lensOuter;
    ctx.beginPath();
    ctx.arc(480, 405, 136, 0, Math.PI * 2);
    ctx.fill();

    // Inner lens ring
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(480, 405, 108, 0, Math.PI * 2);
    ctx.stroke();

    // Glass optics
    const glass = ctx.createRadialGradient(455, 380, 12, 480, 405, 92);
    glass.addColorStop(0, "#38bdf8");
    glass.addColorStop(0.35, "#1d4ed8");
    glass.addColorStop(0.75, "#0f172a");
    glass.addColorStop(1, "#020617");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(480, 405, 92, 0, Math.PI * 2);
    ctx.fill();

    // Lens reflection glint
    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    ctx.beginPath();
    ctx.ellipse(446, 368, 22, 12, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const spec = SAMPLE_SPECS.find((s) => s.id === sampleId) ?? SAMPLE_SPECS[0];
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Failed to create sample."))), "image/png");
  });
  return new File([blob], spec.fileName, { type: "image/png" });
}
