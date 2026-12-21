import { z } from "zod";

/**
 * Variables PÚBLICAS: se incluyen en el bundle del navegador.
 * Next.js solo sustituye accesos literales `process.env.NEXT_PUBLIC_X`,
 * por eso se leen una a una (no con un spread de process.env).
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
});

/** Devuelve la config pública, o null si aún no está configurada. */
export function getPublicEnv() {
  const parsed = publicSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  });
  return parsed.success ? parsed.data : null;
}

/** Igual que getPublicEnv pero lanza un error claro si falta algo. */
export function requirePublicEnv() {
  const env = getPublicEnv();
  if (!env) {
    throw new Error(
      "Faltan variables de Supabase. Copia .env.example a .env.local y complétalo.",
    );
  }
  return env;
}
