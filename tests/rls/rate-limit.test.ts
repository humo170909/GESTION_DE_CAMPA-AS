import { describe, expect, it } from "vitest";
import { HAS_DB, anonClient, loginAs } from "../helpers";

/** La función de límites solo debe poder usarla el servidor: ni anónimos ni usuarios logueados. */
describe.skipIf(!HAS_DB)("rate limit: inaccesible desde la API pública", () => {
  const args = { p_key: "test:no-debe-existir", p_max: 5, p_window_seconds: 60 };

  it("un anónimo no puede llamar hit_rate_limit", async () => {
    const { data, error } = await anonClient().rpc("hit_rate_limit", args);
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  it("un usuario autenticado tampoco (evita agotar los intentos de otros)", async () => {
    const { data, error } = await (await loginAs("adminA")).rpc("hit_rate_limit", args);
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  it("la tabla rate_limits no es legible por la API", async () => {
    const { data, error } = await (await loginAs("adminA")).from("rate_limits").select("*");
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });
});
