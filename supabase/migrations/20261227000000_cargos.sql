-- Plano 3.0, etapa 1: Pastor acima dos ministérios, líder, liderado e pedidos de acesso.
-- Só avança: nenhum dado existente é alterado ou apagado.
-- admin = Líder · editor = Liderado que pode editar · leitor = Liderado.

-- ---------------------------------------------------------------- pastores
create table pastores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 2 and 120),
  email text,
  criado_em timestamptz not null default now()
);

create function e_pastor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pastores where user_id = auth.uid())
$$;

-- Todas as políticas de acesso passam por aqui: o pastor vale como líder em qualquer ministério.
create or replace function papel_no_ministerio(m uuid) returns papel_membro
language sql stable security definer set search_path = public as $$
  select case
    when e_pastor() and exists (select 1 from ministerios where id = m) then 'admin'::papel_membro
    else (select papel from membros where ministerio_id = m and user_id = auth.uid() and ativo limit 1)
  end
$$;

-- Enquanto nenhum pastor foi definido, continua como antes (primeiro acesso do sistema).
create function pode_criar_ministerio() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (e_pastor() or not exists (select 1 from pastores))
$$;

create or replace function criar_ministerio(p_nome text, p_sigla text, p_nome_membro text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  novo uuid;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if not pode_criar_ministerio() then raise exception 'Só o pastor cria ministérios.'; end if;
  insert into ministerios (nome, sigla) values (trim(p_nome), upper(trim(p_sigla))) returning id into novo;
  insert into membros (ministerio_id, user_id, nome, email, papel)
    values (novo, auth.uid(), trim(p_nome_membro), auth.email(), 'admin');
  return novo;
end $$;

-- Apaga apenas ministério vazio: equipamentos, orçamentos e empréstimos nunca somem junto.
create function apagar_ministerio(m uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not e_pastor() then raise exception 'Só o pastor apaga ministérios.'; end if;
  if exists (select 1 from equipamentos where ministerio_id = m)
     or exists (select 1 from orcamentos where ministerio_id = m)
     or exists (select 1 from emprestimos_ministerios where origem_id = m or destino_id = m) then
    raise exception 'O ministério ainda tem equipamentos, orçamentos ou empréstimos.';
  end if;
  delete from ministerios where id = m;
end $$;

create function tornar_pastor(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare
  conta record;
begin
  if not e_pastor() then raise exception 'Só um pastor escolhe outro pastor.'; end if;
  select id, email into conta from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if conta.id is null then raise exception 'Essa pessoa ainda não tem conta no sistema.'; end if;
  insert into pastores (user_id, nome, email)
    values (conta.id, coalesce((select nome from membros where user_id = conta.id limit 1), split_part(conta.email, '@', 1)), conta.email)
    on conflict (user_id) do nothing;
end $$;

create function remover_pastor(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not e_pastor() then raise exception 'Só um pastor remove outro pastor.'; end if;
  lock table pastores in exclusive mode;
  if (select count(*) from pastores) <= 1 then raise exception 'O sistema precisa ter ao menos um pastor.'; end if;
  delete from pastores where user_id = p_user;
end $$;

create function resumo_ministerios()
returns table (id uuid, itens bigint, pessoas bigint)
language sql stable security definer set search_path = public as $$
  select m.id,
         (select count(*) from equipamentos e where e.ministerio_id = m.id),
         (select count(*) from membros p where p.ministerio_id = m.id and p.ativo)
  from ministerios m where e_pastor()
$$;

-- ---------------------------------------------------------------- pedidos para ver outro ministério
create table pedidos_acesso (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null,
  de_ministerio text not null,
  status text not null default 'pendente' check (status in ('pendente', 'liberado', 'recusado')),
  criado_em timestamptz not null default now(),
  unique (ministerio_id, user_id)
);

create function participa_de_algum() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where user_id = auth.uid() and ativo)
$$;

create function outros_ministerios()
returns table (id uuid, nome text, status text)
language sql stable security definer set search_path = public as $$
  select m.id, m.nome, p.status
  from ministerios m
  left join pedidos_acesso p on p.ministerio_id = m.id and p.user_id = auth.uid()
  where participa_de_algum() and not e_pastor()
    and not exists (select 1 from membros x where x.ministerio_id = m.id and x.user_id = auth.uid() and x.ativo)
  order by m.nome
$$;

create function pedir_acesso(m uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  eu record;
begin
  select x.nome, s.nome as ministerio into eu from membros x join ministerios s on s.id = x.ministerio_id
    where x.user_id = auth.uid() and x.ativo order by x.criado_em limit 1;
  if eu.nome is null then raise exception 'Só quem participa de um ministério pode pedir.'; end if;
  insert into pedidos_acesso (ministerio_id, user_id, nome, de_ministerio) values (m, auth.uid(), eu.nome, eu.ministerio)
    on conflict (ministerio_id, user_id) do update set status = 'pendente', criado_em = now(), nome = excluded.nome, de_ministerio = excluded.de_ministerio
    where pedidos_acesso.status = 'recusado';
end $$;

create function responder_pedido(p uuid, liberar boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from pedidos_acesso where id = p and e_admin(ministerio_id)) then
    raise exception 'Só o líder responde a esse pedido.';
  end if;
  update pedidos_acesso set status = case when liberar then 'liberado' else 'recusado' end where id = p;
end $$;

-- Visão limitada: nome, categoria e situação. Sem valores, fotos ou documentos.
create function itens_liberados(m uuid)
returns table (nome text, categoria text, situacao situacao_equipamento)
language sql stable security definer set search_path = public as $$
  select e.nome, e.categoria, e.situacao from equipamentos e
  where e.ministerio_id = m and e.situacao <> 'baixado' and participa_de_algum()
    and exists (select 1 from pedidos_acesso p where p.ministerio_id = m and p.user_id = auth.uid() and p.status = 'liberado')
  order by e.nome
$$;

-- ---------------------------------------------------------------- acesso
alter table pastores enable row level security;
alter table pedidos_acesso enable row level security;
create policy pastores_ler on pastores for select using (e_pastor());
create policy pedidos_ler on pedidos_acesso for select using (user_id = auth.uid() or e_admin(ministerio_id));
-- Escrita somente pelas funções acima.
revoke all on pastores, pedidos_acesso from anon, authenticated;
grant select on pastores, pedidos_acesso to authenticated;

revoke all on function e_pastor(), pode_criar_ministerio(), apagar_ministerio(uuid), tornar_pastor(text), remover_pastor(uuid),
  resumo_ministerios(), participa_de_algum(), outros_ministerios(), pedir_acesso(uuid), responder_pedido(uuid, boolean), itens_liberados(uuid) from public;
grant execute on function e_pastor(), pode_criar_ministerio(), apagar_ministerio(uuid), tornar_pastor(text), remover_pastor(uuid),
  resumo_ministerios(), participa_de_algum(), outros_ministerios(), pedir_acesso(uuid), responder_pedido(uuid, boolean), itens_liberados(uuid) to authenticated;
