import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";

// Vite empaqueta esta config en node_modules/.vite-temp, así que import.meta.url NO sirve
// para ubicar el proyecto: se usa la carpeta desde donde se lanza (la raíz del proyecto).
const root = process.cwd();

/** Lee .env.local (KEY=VALUE, # comentarios). Las variables ya definidas en el entorno tienen prioridad. */
function readEnvFile(file: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith("#")) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
}

const fileEnv = readEnvFile(path.join(root, ".env.local"));
const pick = (k: string) => process.env[k] ?? fileEnv[k] ?? "";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(root, "src") } },
  test: {
    environment: "node",
    // Solo las variables que las pruebas necesitan (la clave secreta NO se pasa a los tests).
    env: {
      NEXT_PUBLIC_SUPABASE_URL: pick("NEXT_PUBLIC_SUPABASE_URL"),
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: pick("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
      TEST_PASSWORD: pick("TEST_PASSWORD"), // contraseña de las cuentas de prueba (solo en .env.local)
    },
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Los archivos de integración comparten el mismo proyecto Supabase: se ejecutan uno tras otro.
    fileParallelism: false,
  },
});
