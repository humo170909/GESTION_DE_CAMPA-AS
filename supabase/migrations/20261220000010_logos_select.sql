-- 0010 · Storage exige permiso de LECTURA para borrar/reemplazar objetos.
-- La lectura pública por URL no pasa por RLS, así que esta política solo habilita al ADMIN
-- del negocio a listar/borrar/reemplazar archivos dentro de SU carpeta (<business_id>/...).

create policy logos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'logos'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['admin']::public.member_role[])
  );
