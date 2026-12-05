import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cutout Studio — Hybrid WebGPU & Cloud AI Background Remover",
  description:
    "Remove image backgrounds locally in your browser with WebGPU/WASM AI (free, private, unlimited) or via Remove.bg Cloud HD API. Includes interactive comparison slider, batch queue, background replacement, drop shadows, and PNG/WebP/JPG export.",
  openGraph: {
    title: "Cutout Studio — Hybrid AI Background Remover",
    description:
      "On-device WebGPU/WASM neural background removal + Remove.bg Cloud HD proxy with real-time studio compositing.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased selection:bg-cyan-400/30 selection:text-cyan-100">
        {children}
      </body>
    </html>
  );
}
