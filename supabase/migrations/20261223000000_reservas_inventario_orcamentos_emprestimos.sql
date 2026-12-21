-- Etapa 3: reservas, inventário por QR, documentos em orçamentos e empréstimo entre ministérios.

-- ---------------------------------------------------------------- reservas
create table reservas (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  equipamento_id uuid not null references equipamentos(id) on delete cascade,
  titulo text not null check (length(trim(titulo)) between 2 and 120),
  inicio timestamptz not null,
  fim timestamptz not null,
  membro_id uuid references membros(id) on delete set null,
  cancelada boolean not null default false,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  check (fim > inicio),
  check (fim - inicio <= interval '60 days')
);
create index reservas_equipamento on reservas (equipamento_id, inicio);

create function checar_reserva() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  t tipo_equipamento;
begin
  if new.fim <= new.inicio then raise exception 'O fim da reserva precisa ser depois do início.'; end if;
  if new.fim - new.inicio > interval '60 days' then raise exception 'Uma reserva pode durar no máximo 60 dias.'; end if;
  select tipo into t from equipamentos where id = new.equipamento_id and ministerio_id = new.ministerio_id for update;
  if t is null then raise exception 'Equipamento de outro ministério.'; end if;
  if t <> 'patrimonio' then raise exception 'Só equipamentos com etiqueta podem ser reservados.'; end if;
  if new.membro_id is not null and not exists (select 1 from membros where id = new.membro_id and ministerio_id = new.ministerio_id) then
    raise exception 'Membro de outro ministério.';
  end if;
  if not new.cancelada and exists (
    select 1 from reservas r
    where r.equipamento_id = new.equipamento_id and not r.cancelada and r.id <> new.id
      and tstzrange(r.inicio, r.fim) && tstzrange(new.inicio, new.fim)
  ) then
    raise exception 'O equipamento já está reservado nesse período.';
  end if;
  return new;
end $$;
create trigger reservas_integridade before insert or update on reservas
  for each row execute function checar_reserva();
create trigger reservas_fixo before update on reservas for each row execute function bloquear_troca_ministerio();

alter table reservas enable row level security;
create policy reservas_ler on reservas for select using (pode_ler(ministerio_id));
create policy reservas_inserir on reservas for insert with check (pode_editar(ministerio_id) and criado_por = auth.uid());
create policy reservas_editar on reservas for update using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
create policy reservas_excluir on reservas for delete using (pode_editar(ministerio_id));

-- ---------------------------------------------------------------- inventário por QR
create table inventarios (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 2 and 120),
  local text check (local is null or length(local) <= 80),
  status text not null default 'aberto' check (status in ('aberto', 'concluido')),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  concluido_em timestamptz
);

create table inventario_itens (
  inventario_id uuid not null references inventarios(id) on delete cascade,
  equipamento_id uuid not null references equipamentos(id) on delete cascade,
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  conferido_por uuid default auth.uid(),
  conferido_em timestamptz not null default now(),
  primary key (inventario_id, equipamento_id)
);

create function checar_inventario_item() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from inventarios where id = new.inventario_id and ministerio_id = new.ministerio_id and status = 'aberto') then
    raise exception 'Inventário inexistente, de outro ministério ou já concluído.';
  end if;
  if not exists (select 1 from equipamentos where id = new.equipamento_id and ministerio_id = new.ministerio_id) then
    raise exception 'Equipamento de outro ministério.';
  end if;
  return new;
end $$;
create trigger inventario_itens_integridade before insert on inventario_itens
  for each row execute function checar_inventario_item();

create function concluir_inventario() returns trigger
language plpgsql as $$
begin
  if old.status = 'concluido' then raise exception 'Inventário já concluído não pode ser alterado.'; end if;
  if new.status = 'concluido' then new.concluido_em := now(); end if;
  return new;
end $$;
create trigger inventarios_concluir before update on inventarios for each row execute function concluir_inventario();
create trigger inventarios_fixo before update on inventarios for each row execute function bloquear_troca_ministerio();

alter table inventarios enable row level security;
alter table inventario_itens enable row level security;
create policy inventarios_ler on inventarios for select using (pode_ler(ministerio_id));
create policy inventarios_inserir on inventarios for insert with check (pode_editar(ministerio_id) and criado_por = auth.uid());
create policy inventarios_editar on inventarios for update using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
create policy inventarios_excluir on inventarios for delete using (e_admin(ministerio_id));
create policy inv_itens_ler on inventario_itens for select using (pode_ler(ministerio_id));
create policy inv_itens_inserir on inventario_itens for insert with check (pode_editar(ministerio_id) and conferido_por = auth.uid());
create policy inv_itens_excluir on inventario_itens for delete using (pode_editar(ministerio_id));

-- ---------------------------------------------------------------- documentos também em orçamentos
alter table documentos alter column equipamento_id drop not null;
alter table documentos add column orcamento_id uuid references orcamentos(id) on delete cascade;
alter table documentos add constraint documentos_um_dono check ((equipamento_id is null) <> (orcamento_id is null));

create or replace function checar_documento() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.equipamento_id is not null and not exists
     (select 1 from equipamentos where id = new.equipamento_id and ministerio_id = new.ministerio_id) then
    raise exception 'Equipamento de outro ministério.';
  end if;
  if new.orcamento_id is not null and not exists
     (select 1 from orcamentos where id = new.orcamento_id and ministerio_id = new.ministerio_id) then
    raise exception 'Orçamento de outro ministério.';
  end if;
  return new;
end $$;
create index documentos_orcamento on documentos (orcamento_id);

-- ---------------------------------------------------------------- empréstimo entre ministérios
alter table equipamentos add column emprestavel boolean not null default false;

create table emprestimos_ministerios (
  id uuid primary key default gen_random_uuid(),
  equipamento_id uuid not null references equipamentos(id) on delete cascade,
  origem_id uuid not null references ministerios(id) on delete cascade,
  destino_id uuid not null references ministerios(id) on delete cascade,
  origem_nome text, destino_nome text, equipamento_nome text, equipamento_codigo text,
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'recusado', 'devolvido', 'cancelado')),
  devolucao_prevista date,
  mensagem text check (mensagem is null or length(mensagem) <= 300),
  criado_por uuid default auth.uid(),
  respondido_por uuid,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (origem_id <> destino_id)
);
create unique index emprestimos_ministerios_aberto on emprestimos_ministerios (equipamento_id) where status in ('pendente', 'aprovado');

create function validar_emprestimo() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  e equipamentos%rowtype;
begin
  if tg_op = 'INSERT' then
    select * into e from equipamentos where id = new.equipamento_id;
    if e.id is null or e.ministerio_id <> new.origem_id then raise exception 'Equipamento não pertence ao ministério de origem.'; end if;
    if not e.emprestavel or e.tipo <> 'patrimonio' or e.anexado_a is not null then raise exception 'Este equipamento não está disponível para empréstimo.'; end if;
    if not public.pode_editar(new.destino_id) then raise exception 'Sem permissão para pedir em nome deste ministério.'; end if;
    new.status := 'pendente';
    new.origem_nome := (select nome from ministerios where id = new.origem_id);
    new.destino_nome := (select nome from ministerios where id = new.destino_id);
    new.equipamento_nome := e.nome;
    new.equipamento_codigo := e.codigo;
    return new;
  end if;
  -- atualização: só o status muda, e só por quem tem o papel certo
  if (new.equipamento_id, new.origem_id, new.destino_id, new.mensagem, new.devolucao_prevista, new.criado_por)
     is distinct from (old.equipamento_id, old.origem_id, old.destino_id, old.mensagem, old.devolucao_prevista, old.criado_por) then
    raise exception 'Só o andamento do pedido pode ser alterado.';
  end if;
  if new.status = old.status then return new; end if;
  if old.status = 'pendente' and new.status in ('aprovado', 'recusado') and public.pode_editar(old.origem_id) then null;
  elsif old.status = 'pendente' and new.status = 'cancelado' and public.pode_editar(old.destino_id) then null;
  elsif old.status = 'aprovado' and new.status = 'devolvido' and public.pode_editar(old.origem_id) then null;
  else raise exception 'Mudança de andamento não permitida.';
  end if;
  new.respondido_por := auth.uid();
  new.atualizado_em := now();
  return new;
end $$;
create trigger emprestimos_validar before insert or update on emprestimos_ministerios
  for each row execute function validar_emprestimo();

-- Aprovar retira o equipamento no ministério de origem; devolver registra a devolução.
create function efeito_emprestimo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = old.status then return new; end if;
  if new.status = 'aprovado' then
    insert into movimentacoes (ministerio_id, equipamento_id, tipo, motivo, termo_aceito, devolucao_prevista, criado_por)
    values (new.origem_id, new.equipamento_id, 'retirada', left('Empréstimo para ' || coalesce(new.destino_nome, 'outro ministério'), 200), true,
            case when new.devolucao_prevista is null then null else (new.devolucao_prevista + 1)::timestamptz - interval '1 minute' end, auth.uid());
  elsif new.status = 'devolvido' then
    insert into movimentacoes (ministerio_id, equipamento_id, tipo, motivo, criado_por)
    values (new.origem_id, new.equipamento_id, 'devolucao', left('Devolvido por ' || coalesce(new.destino_nome, 'outro ministério'), 200), auth.uid());
  end if;
  return new;
end $$;
create trigger emprestimos_efeito after update on emprestimos_ministerios
  for each row execute function efeito_emprestimo();

alter table emprestimos_ministerios enable row level security;
create policy emprestimos_ler on emprestimos_ministerios for select using (pode_ler(origem_id) or pode_ler(destino_id));
create policy emprestimos_inserir on emprestimos_ministerios for insert with check (pode_editar(destino_id) and criado_por = auth.uid());
create policy emprestimos_editar on emprestimos_ministerios for update
  using (pode_editar(origem_id) or pode_editar(destino_id)) with check (pode_editar(origem_id) or pode_editar(destino_id));

-- Catálogo: só nome, etiqueta e categoria dos equipamentos que outros ministérios marcaram como emprestáveis.
create function catalogo_emprestimo()
returns table (id uuid, ministerio_id uuid, ministerio_nome text, nome text, codigo text, categoria text, marca text, modelo text)
language sql stable security definer set search_path = public as $$
  select e.id, e.ministerio_id, m.nome, e.nome, e.codigo, e.categoria, e.marca, e.modelo
  from equipamentos e join ministerios m on m.id = e.ministerio_id
  where e.emprestavel and e.tipo = 'patrimonio' and e.situacao = 'disponivel' and e.anexado_a is null
    and not exists (select 1 from emprestimos_ministerios x where x.equipamento_id = e.id and x.status in ('pendente', 'aprovado'))
    and exists (select 1 from membros x where x.user_id = auth.uid() and x.ativo and x.papel in ('admin', 'editor') and x.ministerio_id <> e.ministerio_id)
$$;
revoke execute on function catalogo_emprestimo() from public;
grant execute on function catalogo_emprestimo() to authenticated;
revoke execute on function checar_reserva(), checar_inventario_item(), concluir_inventario(), validar_emprestimo(), efeito_emprestimo() from public;

-- Tabelas novas não herdam as permissões da migração anterior.
grant select, insert, update, delete on reservas, inventarios, inventario_itens to authenticated;
grant select, insert, update on emprestimos_ministerios to authenticated;
revoke all on reservas, inventarios, inventario_itens, emprestimos_ministerios from anon;
