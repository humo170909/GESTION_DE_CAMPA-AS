import "server-only";

/**
 * Capa Wallet (Apple Wallet / Google Wallet) — MODULAR y APAGADA por defecto.
 *
 * No se simula nada: un proveedor solo se considera disponible si su flag está activo Y están
 * presentes TODAS sus credenciales oficiales. Hasta entonces, `issuePass` devuelve
 * { ok:false, reason:"not_configured" } y la interfaz debe ocultar el botón «Agregar a Wallet».
 * Las credenciales viven solo en variables de entorno del servidor, nunca en el navegador.
 */

export type WalletProviderId = "apple" | "google";

export type PassRequest = {
  businessId: string;
  customerId: string;
  cardId: string;
};

export type PassResult =
  | { ok: true; url: string }
  | { ok: false; reason: "disabled" | "not_configured" | "not_implemented" };

type ProviderSpec = {
  id: WalletProviderId;
  flag: string;
  required: string[];
};

const PROVIDERS: ProviderSpec[] = [
  {
    id: "apple",
    flag: "WALLET_APPLE_ENABLED",
    required: ["APPLE_PASS_TYPE_ID", "APPLE_TEAM_ID", "APPLE_PASS_CERT_BASE64", "APPLE_PASS_CERT_PASSWORD", "APPLE_WWDR_CERT_BASE64"],
  },
  {
    id: "google",
    flag: "WALLET_GOOGLE_ENABLED",
    required: ["GOOGLE_WALLET_ISSUER_ID", "GOOGLE_WALLET_SERVICE_ACCOUNT_JSON"],
  },
];

const spec = (id: WalletProviderId) => PROVIDERS.find((p) => p.id === id)!;

export function walletStatus(id: WalletProviderId): "disabled" | "not_configured" | "ready" {
  const p = spec(id);
  if (process.env[p.flag] !== "true") return "disabled";
  return p.required.every((k) => Boolean(process.env[k])) ? "ready" : "not_configured";
}

/** Proveedores realmente utilizables (para decidir qué botones mostrar). */
export function availableWalletProviders(): WalletProviderId[] {
  return PROVIDERS.filter((p) => walletStatus(p.id) === "ready").map((p) => p.id);
}

/**
 * Punto de extensión. La firma real del pase (.pkpass firmado / JWT de Google) se implementará
 * cuando existan credenciales oficiales para probarla de verdad.
 */
export async function issuePass(id: WalletProviderId, _req: PassRequest): Promise<PassResult> {
  const status = walletStatus(id);
  if (status !== "ready") return { ok: false, reason: status };
  return { ok: false, reason: "not_implemented" };
}
