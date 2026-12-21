-- Etapa 1: garantia com aviso e documentos anexados a equipamentos.

alter table equipamentos
  add column data_compra date,
  add column garantia_ate date,
  add constraint equipamentos_garantia_check check (garantia_ate is null or data_compra is null or garantia_ate >= data_compra);

create table documentos (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  equipamento_id uuid not null references equipamentos(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 160),
  categoria text not null default 'outro' check (categoria in ('nota_fiscal', 'manual', 'garantia', 'laudo', 'outro')),
  path text not null check (length(path) <= 300 and path like ministerio_id::text || '/%'),
  mime text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  tamanho integer not null check (tamanho between 1 and 5242880),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index documentos_equipamento on documentos (equipamento_id);

-- O documento precisa pertencer ao mesmo ministério do equipamento.
create function checar_documento() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from equipamentos where id = new.equipamento_id and ministerio_id = new.ministerio_id) then
    raise exception 'Equipamento de outro ministério.';
  end if;
  return new;
end $$;
create trigger documentos_integridade before insert or update on documentos
  for each row execute function checar_documento();
create trigger documentos_fixo before update on documentos
  for each row execute function bloquear_troca_ministerio();

alter table documentos enable row level security;
create policy documentos_ler on documentos for select using (pode_ler(ministerio_id));
create policy documentos_inserir on documentos for insert
  with check (pode_editar(ministerio_id) and criado_por = auth.uid());
create policy documentos_editar on documentos for update
  using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
create policy documentos_excluir on documentos for delete using (pode_editar(ministerio_id));

-- Tabelas novas não herdam as permissões da migração anterior.
grant select, insert, update, delete on documentos to authenticated;
revoke all on documentos from anon;
