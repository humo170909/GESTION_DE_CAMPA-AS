"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SLUG_RE } from "@/lib/slug";
import { requireUser } from "@/modules/auth/guards";

const schema = z.object({ slug: z.string().regex(SLUG_RE), value: z.enum(["true", "false"]) });

/** El cliente activa o desactiva las promociones de un negocio. Solo afecta a SU propio registro (SQL). */
export async function setMarketingConsentAction(fd: FormData): Promise<void> {
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return;
  await requireUser();
  const supabase = await createClient();
  await supabase.rpc("set_marketing_consent", { p_slug: parsed.data.slug, p_value: parsed.data.value === "true" });
  revalidatePath("/c");
}
