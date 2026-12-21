import { PageHeader, Table } from "@/components/ui/primitives";
import { SimpleForm } from "@/components/forms/SimpleForm";
import { createClient } from "@/lib/supabase/server";
import { getBusinessOrNotFound } from "@/modules/businesses/queries";
import { addMemberAction, createBranchAction } from "@/modules/team/actions";

type Member = {
  role: string;
  branch_id: string | null;
  profiles: { full_name: string | null } | null;
};

export default async function EquipoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getBusinessOrNotFound(slug);
  const supabase = await createClient();

  const [branches, members] = await Promise.all([
    supabase.from("business_branches").select("id, name, city").eq("business_id", biz.id),
    supabase.from("business_members").select("role, branch_id, profiles(full_name)").eq("business_id", biz.id),
  ]);

  const branchName = new Map((branches.data ?? []).map((b) => [b.id, b.name]));
  const team = (members.data ?? []) as unknown as Member[];
  const branchOptions = [
    { value: "", label: "Todas las sucursales" },
    ...(branches.data ?? []).map((b) => ({ value: b.id, label: b.name })),
  ];

  return (
    <>
      <PageHeader title="Sucursales y equipo" />

      <SimpleForm
        title="Nueva sucursal"
        action={createBranchAction}
        hidden={{ slug }}
        submitLabel="Crear sucursal"
        fields={[
          { name: "name", label: "Nombre", required: true },
          { name: "city", label: "Ciudad (opcional)" },
        ]}
      />
      <Table
        head={["Sucursal", "Ciudad"]}
        rows={(branches.data ?? []).map((b) => [b.name, b.city ?? "—"])}
      />

      <h2 className="mb-3 mt-10 font-medium text-brand-900">Equipo</h2>
      <SimpleForm
        title="Agregar empleado"
        action={addMemberAction}
        hidden={{ slug }}
        submitLabel="Agregar"
        fields={[
          { name: "email", label: "Correo de su cuenta", type: "email", required: true, placeholder: "La persona debe tener cuenta" },
          { name: "role", label: "Rol", type: "select", required: true, options: [
            { value: "staff", label: "Trabajador" }, { value: "admin", label: "Administrador" },
          ] },
          { name: "branch", label: "Sucursal", type: "select", options: branchOptions },
        ]}
      />
      <Table
        head={["Nombre", "Rol", "Sucursal"]}
        rows={team.map((m) => [
          m.profiles?.full_name ?? "—",
          m.role === "admin" ? "Administrador" : "Trabajador",
          m.branch_id ? (branchName.get(m.branch_id) ?? "—") : "Todas",
        ])}
      />
    </>
  );
}
