import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { availableWalletProviders, issuePass, walletStatus } from "@/modules/wallet";

const req = { businessId: "b", customerId: "c", cardId: "k" };

describe("wallet (apagado por defecto, sin simulación)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sin flags no hay proveedores y issuePass dice 'disabled'", async () => {
    expect(availableWalletProviders()).toEqual([]);
    expect(walletStatus("apple")).toBe("disabled");
    expect(await issuePass("google", req)).toEqual({ ok: false, reason: "disabled" });
  });

  it("flag activo pero sin credenciales => not_configured (nunca 'ready')", async () => {
    vi.stubEnv("WALLET_APPLE_ENABLED", "true");
    expect(walletStatus("apple")).toBe("not_configured");
    expect(availableWalletProviders()).toEqual([]);
    expect(await issuePass("apple", req)).toEqual({ ok: false, reason: "not_configured" });
  });

  it("con credenciales completas queda listo, pero no emite un pase falso", async () => {
    vi.stubEnv("WALLET_GOOGLE_ENABLED", "true");
    vi.stubEnv("GOOGLE_WALLET_ISSUER_ID", "x");
    vi.stubEnv("GOOGLE_WALLET_SERVICE_ACCOUNT_JSON", "{}");
    expect(walletStatus("google")).toBe("ready");
    expect(await issuePass("google", req)).toEqual({ ok: false, reason: "not_implemented" });
  });
});
