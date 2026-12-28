-- Comprovantes do caixa (bucket 'documentos', pasta "<ministerio>/caixa/"): só líder e coordenador, e não se apagam.
drop policy if exists caixa_ler_arquivo on storage.objects;
create policy caixa_ler_arquivo on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'documentos' or coalesce((storage.foldername(name))[2], '') <> 'caixa' or public.e_admin(((storage.foldername(name))[1])::uuid));
drop policy if exists caixa_enviar_arquivo on storage.objects;
create policy caixa_enviar_arquivo on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'documentos' or coalesce((storage.foldername(name))[2], '') <> 'caixa' or public.e_admin(((storage.foldername(name))[1])::uuid));
drop policy if exists caixa_guardar_arquivo on storage.objects;
create policy caixa_guardar_arquivo on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'documentos' or coalesce((storage.foldername(name))[2], '') <> 'caixa');
