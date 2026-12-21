"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireSuperadmin } from "@/modules/auth/guards";

const statusSchema = z.object({ id: z.uuid(), status: z.enum(["trial", "active", "suspended"]) });
const planSchema = z.object({ id: z.uuid(), plan: z.string().regex(/^[a-z0-9_-]{1,30}$/) });

/** Cambiar estado de un negocio. La autorización real la hace la función SQL (solo superadmin). */
export async function setBusinessStatusAction(fd: FormData): Promise<void> {
  const parsed = statusSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return;
  await requireSuperadmin();
  const supabase = await createClient();
  await supabase.rpc("set_business_status", { p_business: parsed.data.id, p_status: parsed.data.status });
  revalidatePath("/superadmin", "layout");
}

export async function setBusinessPlanAction(fd: FormData): Promise<void> {
  const parsed = planSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return;
  await requireSuperadmin();
  const supabase = await createClient();
  await supabase.rpc("set_business_plan", { p_business: parsed.data.id, p_plan_code: parsed.data.plan });
  revalidatePath("/superadmin", "layout");
}
