-- Etapa 2: membros protegidos, movimentações completas, histórico de alterações e manutenção programada.

-- ---------------------------------------------------------------- membros
-- Todo ministério precisa manter ao menos um administrador ativo.
create function proteger_ultimo_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.papel = 'admin' and old.ativo
     and (tg_op = 'DELETE' or new.papel <> 'admin' or not new.ativo)
     and exists (select 1 from ministerios where id = old.ministerio_id)   -- exclusão do ministério em cascata segue livre
     and not exists (select 1 from membros where ministerio_id = old.ministerio_id and papel = 'admin' and ativo and id <> old.id) then
    raise exception 'O ministério precisa ter ao menos um administrador ativo.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger membros_ultimo_admin before update or delete on membros
  for each row execute function proteger_ultimo_admin();

-- ---------------------------------------------------------------- manutenção programada
alter table equipamentos
  add column manutencao_cada_dias integer check (manutencao_cada_dias is null or manutencao_cada_dias between 1 and 3650),
  add column ultima_manutencao date;

-- ---------------------------------------------------------------- movimentações
alter table movimentacoes
  add column termo_aceito boolean not null default false,
  add column foto_path text,
  add column conservacao_apos conservacao,
  add constraint movimentacoes_foto_check check (foto_path is null or (length(foto_path) <= 300 and foto_path like ministerio_id::text || '/%'));

create or replace function aplicar_movimentacao() returns trigger
language plpgsql set search_path = public as $$
declare
  e equipamentos%rowtype;
begin
  select * into e from equipamentos where id = new.equipamento_id for update;
  if e.tipo = 'patrimonio' then
    if new.quantidade <> 1 then raise exception 'Item patrimoniado movimenta uma unidade.'; end if;
    case new.tipo
      when 'retirada' then
        if e.situacao <> 'disponivel' then raise exception 'O equipamento não está disponível.'; end if;
        if not new.termo_aceito then raise exception 'É preciso aceitar o termo de responsabilidade para retirar.'; end if;
        update equipamentos set situacao = 'em_uso', responsavel_id = coalesce(new.membro_id, responsavel_id)
          where id = e.id or anexado_a = e.id;
      when 'devolucao' then
        if e.situacao <> 'em_uso' then raise exception 'O equipamento não está em uso.'; end if;
        update equipamentos set situacao = 'disponivel' where id = e.id or (anexado_a = e.id and situacao = 'em_uso');
        if new.conservacao_apos is not null then
          update equipamentos set conservacao = new.conservacao_apos where id = e.id;
        end if;
      when 'manutencao' then
        update equipamentos set situacao = 'manutencao' where id = e.id;
      when 'retorno_manutencao' then
        if e.situacao <> 'manutencao' then raise exception 'O equipamento não está em manutenção.'; end if;
        update equipamentos set situacao = 'disponivel', ultima_manutencao = current_date where id = e.id;
        if new.conservacao_apos is not null then
          update equipamentos set conservacao = new.conservacao_apos where id = e.id;
        end if;
      when 'baixa' then
        update equipamentos set situacao = 'baixado' where id = e.id;
      else
        raise exception 'Entrada/saída de quantidade vale só para consumíveis.';
    end case;
  else
    case new.tipo
      when 'entrada' then
        update equipamentos set quantidade = quantidade + new.quantidade where id = e.id;
      when 'saida', 'retirada' then
        if e.quantidade < new.quantidade then raise exception 'Quantidade insuficiente no estoque.'; end if;
        update equipamentos set quantidade = quantidade - new.quantidade where id = e.id;
      when 'devolucao' then
        update equipamentos set quantidade = quantidade + new.quantidade where id = e.id;
      when 'baixa' then
        if e.quantidade < new.quantidade then raise exception 'Quantidade insuficiente no estoque.'; end if;
        update equipamentos set quantidade = quantidade - new.quantidade where id = e.id;
      else
        raise exception 'Manutenção vale só para itens patrimoniados.';
    end case;
  end if;
  return new;
end $$;

-- Empréstimos em aberto: última retirada dos patrimônios que estão em uso.
create view emprestimos_abertos with (security_invoker = true) as
select distinct on (m.equipamento_id)
  m.equipamento_id, m.ministerio_id, m.membro_id, m.devolucao_prevista, m.criado_em as retirado_em
from movimentacoes m
join equipamentos e on e.id = m.equipamento_id
where m.tipo = 'retirada' and e.tipo = 'patrimonio' and e.situacao = 'em_uso'
order by m.equipamento_id, m.criado_em desc;

-- ---------------------------------------------------------------- histórico de alterações
create table historico (
  id bigint generated always as identity primary key,
  ministerio_id uuid not null,            -- sem FK: o histórico não impede excluir um ministério
  tabela text not null,
  registro_id uuid not null,
  acao text not null check (acao in ('insert', 'update', 'delete')),
  usuario uuid,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);
create index historico_registro on historico (ministerio_id, registro_id, criado_em desc);

create function registrar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  antes jsonb;
  depois jsonb;
  reg uuid;
  min uuid;
begin
  if tg_op = 'INSERT' then
    depois := to_jsonb(new); reg := new.id; min := new.ministerio_id;
  elsif tg_op = 'DELETE' then
    antes := to_jsonb(old); reg := old.id; min := old.ministerio_id;
    -- exclusão em cascata do ministério não gera histórico
    if not exists (select 1 from ministerios where id = min) then return null; end if;
  else
    reg := new.id; min := new.ministerio_id;
    select coalesce(jsonb_object_agg(n.key, o.value), '{}'), coalesce(jsonb_object_agg(n.key, n.value), '{}')
      into antes, depois
      from jsonb_each(to_jsonb(new)) n
      join jsonb_each(to_jsonb(old)) o on o.key = n.key
      where n.value is distinct from o.value and n.key <> 'atualizado_em';
    if depois = '{}'::jsonb then return null; end if;
  end if;
  insert into historico (ministerio_id, tabela, registro_id, acao, usuario, antes, depois)
  values (min, tg_table_name, reg, lower(tg_op), auth.uid(), antes, depois);
  return null;
end $$;

create trigger equipamentos_historico after insert or update or delete on equipamentos
  for each row execute function registrar_historico();
create trigger membros_historico after insert or update or delete on membros
  for each row execute function registrar_historico();
create trigger documentos_historico after insert or update or delete on documentos
  for each row execute function registrar_historico();

alter table historico enable row level security;
create policy historico_ler on historico for select using (pode_ler(ministerio_id));

-- Somente leitura para usuários logados; quem grava é o gatilho.
grant select on historico, emprestimos_abertos to authenticated;
revoke all on historico, emprestimos_abertos from anon;
revoke execute on function registrar_historico(), proteger_ultimo_admin() from public;
