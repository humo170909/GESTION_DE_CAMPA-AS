import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";

/** Comprobación rápida: GET /api/health. No expone ningún valor secreto. */
export async function GET() {
  const env = getPublicEnv();
  let supabase: "no-configurado" | "ok" | "error" = "no-configurado";

  if (env) {
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
        headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
        cache: "no-store",
      });
      supabase = res.ok ? "ok" : "error";
    } catch {
      supabase = "error";
    }
  }

  return NextResponse.json({ app: "vjc-loyalty", supabase });
}
