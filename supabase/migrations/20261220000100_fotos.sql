-- Fotos dos equipamentos: bucket privado, caminho "<ministerio_id>/<equipamento_id>.jpg".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 300000, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.pode_ler(((storage.foldername(name))[1])::uuid));
create policy fotos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.pode_editar(((storage.foldername(name))[1])::uuid));
create policy fotos_trocar on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and public.pode_editar(((storage.foldername(name))[1])::uuid));
create policy fotos_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and public.pode_editar(((storage.foldername(name))[1])::uuid));
