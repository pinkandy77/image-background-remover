import { NextResponse } from "next/server";
import {
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_SIZE_BYTES,
} from "@/lib/image-validation";

export async function GET() {
  const cloudConfigured = Boolean(process.env.REMOVE_BG_API_KEY?.trim());

  return NextResponse.json(
    {
      status: "ok",
      engines: {
        localAi: true,
        cloudRemoveBg: cloudConfigured,
        byokSupported: true,
      },
      limits: {
        maxFileSizeBytes: MAX_IMAGE_SIZE_BYTES,
        supportedMimeTypes: ALLOWED_IMAGE_MIMES,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
