-- Documentos dos equipamentos: bucket privado, caminho "<ministerio_id>/<equipamento_id>/<arquivo>".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy documentos_ler_arquivo on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.pode_ler(((storage.foldername(name))[1])::uuid));
create policy documentos_enviar_arquivo on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.pode_editar(((storage.foldername(name))[1])::uuid));
create policy documentos_excluir_arquivo on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and public.pode_editar(((storage.foldername(name))[1])::uuid));
