import { describe, expect, it } from "vitest";
import { slugify, SLUG_RE, logoUrl } from "@/lib/slug";
import { loginSchema, registerSchema } from "@/modules/auth/schemas";

describe("slugify", () => {
  it("normaliza acentos, mayúsculas y símbolos", () => {
    expect(slugify("Café Aurora Centro!")).toBe("cafe-aurora-centro");
    expect(slugify("  Barbería  El   Corte ")).toBe("barberia-el-corte");
  });
  it("solo produce slugs válidos", () => {
    for (const s of ["Ñandú & Co.", "123", "a--b", "Spa Lotus 2.0", "../../etc/passwd", "<script>"]) {
      const out = slugify(s);
      if (out) expect(out).toMatch(SLUG_RE);
    }
  });
  it("corta a 40 caracteres sin terminar en guion", () => {
    const out = slugify("a".repeat(39) + " b".repeat(10));
    expect(out.length).toBeLessThanOrEqual(40);
    expect(out.endsWith("-")).toBe(false);
  });
  it("rechaza slugs con rutas o caracteres peligrosos", () => {
    for (const bad of ["../x", "a/b", "A-b", "a b", "-a", "a-", "a--b", ""]) {
      expect(SLUG_RE.test(bad)).toBe(false);
    }
  });
});

describe("logoUrl", () => {
  it("devuelve null sin ruta", () => {
    expect(logoUrl(null)).toBeNull();
    expect(logoUrl(undefined)).toBeNull();
  });
});

describe("esquemas de autenticación", () => {
  it("login exige correo válido y contraseña de 8+", () => {
    expect(loginSchema.safeParse({ email: "x", password: "12345678" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.com", password: "1234567" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.com", password: "12345678" }).success).toBe(true);
  });
  it("registro exige nombre", () => {
    expect(registerSchema.safeParse({ email: "a@b.com", password: "12345678", fullName: "A" }).success).toBe(false);
    expect(registerSchema.safeParse({ email: "a@b.com", password: "12345678", fullName: "Ana" }).success).toBe(true);
  });
});
