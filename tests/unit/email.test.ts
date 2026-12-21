import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { escapeHtml } from "@/lib/email";
import { makeUnsubToken, readUnsubToken } from "@/lib/unsubscribe";

const ID = "bd8b32fe-b822-46f5-90ba-235f65d0f453";

describe("baja de promociones: token firmado", () => {
  beforeAll(() => { vi.stubEnv("SUPABASE_SECRET_KEY", "clave-de-prueba-solo-tests"); });

  it("un token propio se acepta y devuelve el id", () => {
    expect(readUnsubToken(makeUnsubToken(ID))).toBe(ID);
  });
  it("rechaza firma alterada, id cambiado y basura", () => {
    const [, sig] = makeUnsubToken(ID).split(".");
    expect(readUnsubToken(`${ID.replace("b", "c")}.${sig}`)).toBeNull();
    expect(readUnsubToken(`${ID}.${sig.slice(0, -2)}xx`)).toBeNull();
    expect(readUnsubToken(ID)).toBeNull();
    expect(readUnsubToken("")).toBeNull();
    expect(readUnsubToken("x.y")).toBeNull();
  });
});

describe("correo: el texto del negocio no puede inyectar HTML", () => {
  it("escapa etiquetas y comillas", () => {
    expect(escapeHtml(`<script>alert("x")</script>`)).toBe("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  });
});