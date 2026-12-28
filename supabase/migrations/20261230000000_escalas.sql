-- Etapa 3: área e permissões por pessoa, eventos e escalas. Só avança.
alter table membros
  add column if not exists area text check (area is null or length(area) <= 60),
  add column if not exists permissoes text[] not null default '{}';

-- Permissões extras de um liderado: 'equip:*', 'equip:<categoria>', 'escalas', 'orcamentos'.
-- Só o líder e o pastor gravam (a política de edição de membros já exige isso).
create or replace function tem_permissao(m uuid, p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where ministerio_id = m and user_id = auth.uid() and ativo and p = any(permissoes))
$$;

-- Item de um kit segue a categoria do item principal.
create or replace function categoria_do_kit(principal uuid, propria text) returns text
language sql stable security definer set search_path = public as $$
  select case when principal is null then propria else (select categoria from equipamentos where id = principal) end
$$;

create or replace function pode_equipamento(m uuid, categoria text) returns boolean
language sql stable security definer set search_path = public as $$
  select tem_permissao(m, 'equip:*') or (categoria is not null and tem_permissao(m, 'equip:' || categoria))
$$;

create or replace function pode_item(item uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select pode_equipamento(ministerio_id, categoria_do_kit(anexado_a, categoria)) from equipamentos where id = item), false)
$$;

drop policy if exists equipamentos_inserir_perm on equipamentos;
create policy equipamentos_inserir_perm on equipamentos for insert
  with check (pode_equipamento(ministerio_id, categoria_do_kit(anexado_a, categoria)));
drop policy if exists equipamentos_editar_perm on equipamentos;
create policy equipamentos_editar_perm on equipamentos for update
  using (pode_equipamento(ministerio_id, categoria_do_kit(anexado_a, categoria)))
  with check (pode_equipamento(ministerio_id, categoria_do_kit(anexado_a, categoria)));
drop policy if exists movimentacoes_inserir_perm on movimentacoes;
create policy movimentacoes_inserir_perm on movimentacoes for insert
  with check (criado_por = auth.uid() and pode_item(equipamento_id));
drop policy if exists documentos_inserir_perm on documentos;
create policy documentos_inserir_perm on documentos for insert
  with check (criado_por = auth.uid() and equipamento_id is not null and pode_item(equipamento_id));

drop policy if exists orcamentos_inserir_perm on orcamentos;
create policy orcamentos_inserir_perm on orcamentos for insert with check (tem_permissao(ministerio_id, 'orcamentos'));
drop policy if exists orcamentos_editar_perm on orcamentos;
create policy orcamentos_editar_perm on orcamentos for update
  using (tem_permissao(ministerio_id, 'orcamentos')) with check (tem_permissao(ministerio_id, 'orcamentos'));
drop policy if exists itens_perm on orcamento_itens;
create policy itens_perm on orcamento_itens for all
  using (tem_permissao(ministerio_id, 'orcamentos')) with check (tem_permissao(ministerio_id, 'orcamentos'));
drop policy if exists om_perm on orcamento_membros;
create policy om_perm on orcamento_membros for all
  using (tem_permissao(ministerio_id, 'orcamentos')) with check (tem_permissao(ministerio_id, 'orcamentos'));

create table if not exists eventos (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 2 and 120),
  inicio timestamptz not null,
  recado text check (recado is null or length(recado) <= 500),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists eventos_ministerio on eventos (ministerio_id, inicio);

create table if not exists escalas (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references eventos(id) on delete cascade,
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  membro_id uuid not null references membros(id) on delete cascade,
  funcao text not null check (length(trim(funcao)) between 1 and 60),
  unique (evento_id, membro_id, funcao)
);

-- Evento, pessoa e escala têm de ser do mesmo ministério.
create or replace function checar_escala() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from eventos where id = new.evento_id and ministerio_id = new.ministerio_id)
     or not exists (select 1 from membros where id = new.membro_id and ministerio_id = new.ministerio_id) then
    raise exception 'Escala entre ministérios diferentes.';
  end if;
  return new;
end $$;
drop trigger if exists escalas_integridade on escalas;
create trigger escalas_integridade before insert or update on escalas for each row execute function checar_escala();
drop trigger if exists eventos_fixo on eventos;
create trigger eventos_fixo before update on eventos for each row execute function bloquear_troca_ministerio();

alter table eventos enable row level security;
alter table escalas enable row level security;
drop policy if exists eventos_ler on eventos;
create policy eventos_ler on eventos for select using (pode_ler(ministerio_id));
drop policy if exists eventos_mudar on eventos;
create policy eventos_mudar on eventos for all
  using (pode_editar(ministerio_id) or tem_permissao(ministerio_id, 'escalas'))
  with check (pode_editar(ministerio_id) or tem_permissao(ministerio_id, 'escalas'));
drop policy if exists escalas_ler on escalas;
create policy escalas_ler on escalas for select using (pode_ler(ministerio_id));
drop policy if exists escalas_mudar on escalas;
create policy escalas_mudar on escalas for all
  using (pode_editar(ministerio_id) or tem_permissao(ministerio_id, 'escalas'))
  with check (pode_editar(ministerio_id) or tem_permissao(ministerio_id, 'escalas'));
grant select, insert, update, delete on eventos, escalas to authenticated;
revoke all on eventos, escalas from anon;

-- Só o nome dos pastores, para o organograma.
create or replace function nomes_pastores() returns setof text
language sql stable security definer set search_path = public as $$
  select nome from pastores
  where e_pastor() or exists (select 1 from membros where user_id = auth.uid() and ativo)
  order by nome
$$;

revoke all on function tem_permissao(uuid, text), categoria_do_kit(uuid, text), pode_equipamento(uuid, text), pode_item(uuid), nomes_pastores() from public;
grant execute on function tem_permissao(uuid, text), categoria_do_kit(uuid, text), pode_equipamento(uuid, text), pode_item(uuid), nomes_pastores() to authenticated;
