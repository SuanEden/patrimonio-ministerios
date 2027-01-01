-- Rodar depois de 20270119000000_tesoureiros.sql. Só avança.
-- Comprovantes: quem mexe no caixa lê e envia, mesmo sendo liderado.
drop policy if exists caixa_ler_arquivo on storage.objects;
create policy caixa_ler_arquivo on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'documentos' or coalesce((storage.foldername(name))[2], '') <> 'caixa' or public.pode_caixa(((storage.foldername(name))[1])::uuid));
drop policy if exists caixa_enviar_arquivo on storage.objects;
create policy caixa_enviar_arquivo on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'documentos' or coalesce((storage.foldername(name))[2], '') <> 'caixa' or public.pode_caixa(((storage.foldername(name))[1])::uuid));
drop policy if exists caixa_tesoureiro_ler on storage.objects;
create policy caixa_tesoureiro_ler on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[2] = 'caixa' and public.pode_caixa(((storage.foldername(name))[1])::uuid));
drop policy if exists caixa_tesoureiro_enviar on storage.objects;
create policy caixa_tesoureiro_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[2] = 'caixa' and public.pode_caixa(((storage.foldername(name))[1])::uuid));

