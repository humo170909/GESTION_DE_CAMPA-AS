import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireBusinessRole } from "@/modules/auth/guards";

export type Business = {
  id: string;
  slug: string;
  name: string;
  brand_color: string;
  status: string;
};

/**
 * Negocio por slug, con guarda de rol incluida. Las páginas se renderizan en paralelo con
 * sus layouts, así que NO pueden depender de la guarda del layout. RLS es la segunda barrera.
 */
export async function getBusinessOrNotFound(
  slug: string,
  roles: ("admin" | "staff")[] = ["admin"],
): Promise<Business> {
  await requireBusinessRole(slug, roles);
  const supabase = await createClient();
  const { data } = await supabase
    .from("businesses")
    .select("id, slug, name, brand_color, status")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) notFound();
  return data;
}
