-- Arquivos para quem tem permissão de equipamentos (bucket privado; caminho começa pelo ministério).
create or replace function public.alguma_permissao_equip(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros, unnest(permissoes) p where ministerio_id = m and user_id = auth.uid() and ativo and p like 'equip:%')
$$;
revoke all on function public.alguma_permissao_equip(uuid) from public;
grant execute on function public.alguma_permissao_equip(uuid) to authenticated;

drop policy if exists fotos_enviar_perm on storage.objects;
create policy fotos_enviar_perm on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.alguma_permissao_equip(((storage.foldername(name))[1])::uuid));
-- Trocar a foto de um item só quem pode mexer naquele item.
drop policy if exists fotos_trocar_perm on storage.objects;
create policy fotos_trocar_perm on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and public.pode_item(case when storage.filename(name) ~ '^[0-9a-f-]{36}\.jpg$' then left(storage.filename(name), 36)::uuid end));
drop policy if exists documentos_enviar_perm on storage.objects;
create policy documentos_enviar_perm on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.alguma_permissao_equip(((storage.foldername(name))[1])::uuid));
