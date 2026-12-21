import "server-only";

/**
 * Envío de correo por Resend (API REST, sin dependencias). La clave vive solo en el servidor.
 * Sin RESEND_API_KEY no se envía nada y se informa "not_configured" (no se simula el envío).
 */
export type EmailResult =
  | { ok: true }
  | { ok: false; reason: "not_configured" | "rejected" | "network"; detail?: string };

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(input: {
  to: string; subject: string; html: string; text: string; unsubscribeUrl?: string;
}): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, reason: "not_configured" };
  const from = process.env.RESEND_FROM || "VJC Loyalty <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from, to: [input.to], subject: input.subject, html: input.html, text: input.text,
        ...(input.unsubscribeUrl
          ? { headers: { "List-Unsubscribe": `<${input.unsubscribeUrl}>` } } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return { ok: false, reason: "rejected", detail: String(body?.message ?? res.status).slice(0, 200) };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "network" };
  }
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
