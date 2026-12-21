import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** Token de baja firmado: "<customerId>.<firma>". La firma impide dar de baja a otros adivinando ids. */
const secret = () => {
  const s = process.env.SUPABASE_SECRET_KEY;
  if (!s) throw new Error("Falta SUPABASE_SECRET_KEY");
  return s;
};
const sign = (id: string) => createHmac("sha256", secret()).update("unsub:" + id).digest("base64url");

export const makeUnsubToken = (customerId: string) => `${customerId}.${sign(customerId)}`;

export function readUnsubToken(token: string): string | null {
  const [id, sig] = token.split(".");
  if (!id || !sig || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const a = Buffer.from(sig), b = Buffer.from(sign(id));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}
