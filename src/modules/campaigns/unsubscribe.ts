"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, allowed } from "@/lib/rate-limit";
import { readUnsubToken } from "@/lib/unsubscribe";

/** Baja de promociones desde el enlace del correo. Solo actúa con un token firmado válido. */
export async function unsubscribeAction(fd: FormData): Promise<void> {
  const id = readUnsubToken(String(fd.get("t") ?? ""));
  if (!id) redirect("/baja?r=invalid");
  if (!(await allowed([{ key: `unsub:ip:${await clientIp()}`, max: 20, windowSeconds: 3600 }]))) {
    redirect("/baja?r=invalid");
  }
  const { error } = await createAdminClient()
    .from("customers").update({ marketing_consent: false }).eq("id", id);
  redirect(error ? "/baja?r=invalid" : "/baja?r=ok");
}
