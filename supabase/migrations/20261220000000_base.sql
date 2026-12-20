-- Patrimônio 2.0 — base multi-ministério.
-- Tudo que pertence a um ministério carrega ministerio_id; as políticas RLS
-- liberam cada linha só para membros ativos daquele ministério.


-- ---------------------------------------------------------------- tipos
create type papel_membro as enum ('admin', 'editor', 'leitor');
create type tipo_equipamento as enum ('patrimonio', 'consumivel');
create type conservacao as enum ('novo', 'bom', 'regular', 'danificado', 'nao_informado');
create type situacao_equipamento as enum ('disponivel', 'em_uso', 'manutencao', 'baixado');
create type tipo_movimentacao as enum ('retirada', 'devolucao', 'manutencao', 'retorno_manutencao', 'entrada', 'saida', 'baixa');
create type status_orcamento as enum ('rascunho', 'aprovado', 'concluido', 'cancelado');
create type origem_item as enum ('estoque', 'compra', 'reposicao');
create type prioridade as enum ('alta', 'media', 'baixa');

-- ---------------------------------------------------------------- tabelas
create table ministerios (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 80),
  sigla text not null unique check (sigla ~ '^[A-Z]{2,4}$'),
  cor text not null default '#5145a8' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  criado_em timestamptz not null default now()
);

create table membros (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  nome text not null check (length(trim(nome)) between 2 and 120),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  telefone text check (telefone is null or length(telefone) <= 30),
  funcao text check (funcao is null or length(funcao) <= 60),
  papel papel_membro not null default 'leitor',
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (ministerio_id, user_id)
);
create unique index membros_email_unico on membros (ministerio_id, lower(email)) where email is not null;

create table equipamentos (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  tipo tipo_equipamento not null default 'patrimonio',
  codigo text check (codigo is null or codigo ~ '^[A-Z]{2,4}-[0-9]{4,6}$'),
  nome text not null check (length(trim(nome)) between 1 and 160),
  categoria text check (categoria is null or length(categoria) <= 60),
  marca text check (marca is null or length(marca) <= 80),
  modelo text check (modelo is null or length(modelo) <= 80),
  numero_serie text check (numero_serie is null or length(numero_serie) <= 80),
  conservacao conservacao not null default 'nao_informado',
  situacao situacao_equipamento not null default 'disponivel',
  local text check (local is null or length(local) <= 80),
  responsavel_id uuid references membros(id) on delete set null,
  anexado_a uuid references equipamentos(id) on delete set null,
  quantidade integer not null default 1 check (quantidade >= 0 and quantidade <= 1000000),
  quantidade_minima integer check (quantidade_minima is null or quantidade_minima >= 0),
  valor_centavos bigint check (valor_centavos is null or valor_centavos >= 0),
  foto_path text check (foto_path is null or length(foto_path) <= 300),
  link text check (link is null or link ~* '^https?://\S+$'),
  observacoes text check (observacoes is null or length(observacoes) <= 2000),
  legado_id text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (ministerio_id, codigo),
  check (anexado_a is null or anexado_a <> id),
  -- item patrimoniado é unitário; consumível não recebe etiqueta
  check (tipo <> 'patrimonio' or quantidade = 1),
  check (tipo <> 'consumivel' or codigo is null)
);
create index equipamentos_ministerio on equipamentos (ministerio_id);
create index equipamentos_anexado on equipamentos (anexado_a);

create table movimentacoes (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  equipamento_id uuid not null references equipamentos(id) on delete cascade,
  tipo tipo_movimentacao not null,
  membro_id uuid references membros(id) on delete set null,
  quantidade integer not null default 1 check (quantidade > 0),
  motivo text check (motivo is null or length(motivo) <= 200),
  devolucao_prevista timestamptz,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index movimentacoes_equipamento on movimentacoes (equipamento_id, criado_em desc);

create table orcamentos (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 2 and 120),
  data_projeto date,
  responsavel_id uuid references membros(id) on delete set null,
  status status_orcamento not null default 'rascunho',
  observacoes text check (observacoes is null or length(observacoes) <= 2000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table orcamento_itens (
  id uuid primary key default gen_random_uuid(),
  orcamento_id uuid not null references orcamentos(id) on delete cascade,
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  origem origem_item not null,
  equipamento_id uuid references equipamentos(id) on delete set null,
  descricao text not null check (length(trim(descricao)) between 1 and 160),
  quantidade integer not null default 1 check (quantidade between 1 and 100000),
  valor_unit_centavos bigint not null default 0 check (valor_unit_centavos >= 0),
  prioridade prioridade not null default 'media',
  link text check (link is null or link ~* '^https?://\S+$'),
  comprado boolean not null default false,
  ordem integer not null default 0,
  check (origem <> 'estoque' or equipamento_id is not null)
);

create table orcamento_membros (
  orcamento_id uuid not null references orcamentos(id) on delete cascade,
  membro_id uuid not null references membros(id) on delete cascade,
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  funcao text check (funcao is null or length(funcao) <= 60),
  primary key (orcamento_id, membro_id)
);

-- ---------------------------------------------------------------- acesso
-- Papel do usuário atual no ministério (null = não é membro ativo).
create function papel_no_ministerio(m uuid) returns papel_membro
language sql stable security definer set search_path = public as $$
  select papel from membros
  where ministerio_id = m and user_id = auth.uid() and ativo
  limit 1
$$;

create function pode_ler(m uuid) returns boolean
language sql stable as $$ select papel_no_ministerio(m) is not null $$;

create function pode_editar(m uuid) returns boolean
language sql stable as $$ select papel_no_ministerio(m) in ('admin', 'editor') $$;

create function e_admin(m uuid) returns boolean
language sql stable as $$ select papel_no_ministerio(m) = 'admin' $$;

-- ---------------------------------------------------------------- integridade
-- Linhas filhas precisam ficar no mesmo ministério das referências.
create function checar_mesmo_ministerio() returns trigger
language plpgsql set search_path = public as $$
declare
  pai record;
begin
  if tg_table_name = 'equipamentos' then
    if new.anexado_a is not null then
      select ministerio_id, anexado_a into pai from equipamentos where id = new.anexado_a;
      if pai.ministerio_id is distinct from new.ministerio_id then
        raise exception 'O item principal pertence a outro ministério.';
      end if;
      if pai.anexado_a is not null then
        raise exception 'Só é possível anexar a um item principal (um nível).';
      end if;
      if exists (select 1 from equipamentos where anexado_a = new.id) then
        raise exception 'Este item já tem itens anexados e não pode ser anexado a outro.';
      end if;
    end if;
    if new.codigo is not null and split_part(new.codigo, '-', 1) <>
       (select sigla from ministerios where id = new.ministerio_id) then
      raise exception 'O código da etiqueta não corresponde à sigla do ministério.';
    end if;
    if new.responsavel_id is not null and not exists
       (select 1 from membros where id = new.responsavel_id and ministerio_id = new.ministerio_id) then
      raise exception 'Responsável de outro ministério.';
    end if;
    new.atualizado_em := now();
  elsif tg_table_name = 'movimentacoes' then
    if not exists (select 1 from equipamentos where id = new.equipamento_id and ministerio_id = new.ministerio_id) then
      raise exception 'Equipamento de outro ministério.';
    end if;
    if new.membro_id is not null and not exists
       (select 1 from membros where id = new.membro_id and ministerio_id = new.ministerio_id) then
      raise exception 'Membro de outro ministério.';
    end if;
  elsif tg_table_name = 'orcamento_itens' then
    if not exists (select 1 from orcamentos where id = new.orcamento_id and ministerio_id = new.ministerio_id) then
      raise exception 'Orçamento de outro ministério.';
    end if;
    if new.equipamento_id is not null and not exists
       (select 1 from equipamentos where id = new.equipamento_id and ministerio_id = new.ministerio_id) then
      raise exception 'Equipamento de outro ministério.';
    end if;
  elsif tg_table_name = 'orcamento_membros' then
    if not exists (select 1 from orcamentos where id = new.orcamento_id and ministerio_id = new.ministerio_id)
       or not exists (select 1 from membros where id = new.membro_id and ministerio_id = new.ministerio_id) then
      raise exception 'Vínculo entre ministérios diferentes.';
    end if;
  elsif tg_table_name = 'orcamentos' then
    if new.responsavel_id is not null and not exists
       (select 1 from membros where id = new.responsavel_id and ministerio_id = new.ministerio_id) then
      raise exception 'Responsável de outro ministério.';
    end if;
    new.atualizado_em := now();
  end if;
  return new;
end $$;

create trigger equipamentos_integridade before insert or update on equipamentos
  for each row execute function checar_mesmo_ministerio();
create trigger movimentacoes_integridade before insert on movimentacoes
  for each row execute function checar_mesmo_ministerio();
create trigger orcamentos_integridade before insert or update on orcamentos
  for each row execute function checar_mesmo_ministerio();
create trigger orcamento_itens_integridade before insert or update on orcamento_itens
  for each row execute function checar_mesmo_ministerio();
create trigger orcamento_membros_integridade before insert or update on orcamento_membros
  for each row execute function checar_mesmo_ministerio();

-- ministerio_id não muda depois de criado
create function bloquear_troca_ministerio() returns trigger
language plpgsql as $$
begin
  if new.ministerio_id <> old.ministerio_id then
    raise exception 'Não é possível mover registros entre ministérios.';
  end if;
  return new;
end $$;
create trigger equipamentos_fixo before update on equipamentos for each row execute function bloquear_troca_ministerio();
create trigger membros_fixo before update on membros for each row execute function bloquear_troca_ministerio();
create trigger orcamentos_fixo before update on orcamentos for each row execute function bloquear_troca_ministerio();
create trigger orcamento_itens_fixo before update on orcamento_itens for each row execute function bloquear_troca_ministerio();

-- Movimentação atualiza situação/quantidade do equipamento na mesma transação.
create function aplicar_movimentacao() returns trigger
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
        update equipamentos set situacao = 'em_uso', responsavel_id = coalesce(new.membro_id, responsavel_id)
          where id = e.id or anexado_a = e.id;
      when 'devolucao' then
        if e.situacao <> 'em_uso' then raise exception 'O equipamento não está em uso.'; end if;
        update equipamentos set situacao = 'disponivel' where id = e.id or (anexado_a = e.id and situacao = 'em_uso');
      when 'manutencao' then
        update equipamentos set situacao = 'manutencao' where id = e.id;
      when 'retorno_manutencao' then
        if e.situacao <> 'manutencao' then raise exception 'O equipamento não está em manutenção.'; end if;
        update equipamentos set situacao = 'disponivel' where id = e.id;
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
create trigger movimentacoes_aplicar after insert on movimentacoes
  for each row execute function aplicar_movimentacao();

-- ---------------------------------------------------------------- funções
-- Cria um ministério e torna quem criou o primeiro administrador.
create function criar_ministerio(p_nome text, p_sigla text, p_nome_membro text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  novo uuid;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  insert into ministerios (nome, sigla) values (trim(p_nome), upper(trim(p_sigla))) returning id into novo;
  insert into membros (ministerio_id, user_id, nome, email, papel)
    values (novo, auth.uid(), trim(p_nome_membro), auth.email(), 'admin');
  return novo;
end $$;

-- Vincula convites pendentes (membro cadastrado pelo e-mail) à conta que entrou.
create function aceitar_convites() returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  if auth.uid() is null or auth.email() is null then return 0; end if;
  update membros set user_id = auth.uid()
    where user_id is null and lower(email) = lower(auth.email())
      and not exists (select 1 from membros m2 where m2.ministerio_id = membros.ministerio_id and m2.user_id = auth.uid());
  get diagnostics n = row_count;
  return n;
end $$;

-- Próximo código livre de etiqueta do ministério (ex.: MID-0101).
create function proxima_etiqueta(m uuid) returns text
language sql stable set search_path = public as $$
  select s.sigla || '-' || lpad((coalesce(max(split_part(e.codigo, '-', 2)::int), 0) + 1)::text, 4, '0')
  from ministerios s left join equipamentos e on e.ministerio_id = s.id and e.codigo is not null
  where s.id = m and pode_ler(m)
  group by s.sigla
$$;

-- ---------------------------------------------------------------- RLS
alter table ministerios enable row level security;
alter table membros enable row level security;
alter table equipamentos enable row level security;
alter table movimentacoes enable row level security;
alter table orcamentos enable row level security;
alter table orcamento_itens enable row level security;
alter table orcamento_membros enable row level security;

create policy ministerios_ler on ministerios for select using (pode_ler(id));
create policy ministerios_editar on ministerios for update using (e_admin(id)) with check (e_admin(id));

create policy membros_ler on membros for select using (pode_ler(ministerio_id));
create policy membros_inserir on membros for insert with check (e_admin(ministerio_id));
create policy membros_editar on membros for update using (e_admin(ministerio_id)) with check (e_admin(ministerio_id));
create policy membros_excluir on membros for delete using (e_admin(ministerio_id) and user_id is distinct from auth.uid());

create policy equipamentos_ler on equipamentos for select using (pode_ler(ministerio_id));
create policy equipamentos_inserir on equipamentos for insert with check (pode_editar(ministerio_id));
create policy equipamentos_editar on equipamentos for update using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
create policy equipamentos_excluir on equipamentos for delete using (e_admin(ministerio_id));

create policy movimentacoes_ler on movimentacoes for select using (pode_ler(ministerio_id));
create policy movimentacoes_inserir on movimentacoes for insert
  with check (pode_editar(ministerio_id) and criado_por = auth.uid());

create policy orcamentos_ler on orcamentos for select using (pode_ler(ministerio_id));
create policy orcamentos_inserir on orcamentos for insert with check (pode_editar(ministerio_id));
create policy orcamentos_editar on orcamentos for update using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
create policy orcamentos_excluir on orcamentos for delete using (e_admin(ministerio_id));

create policy itens_ler on orcamento_itens for select using (pode_ler(ministerio_id));
create policy itens_inserir on orcamento_itens for insert with check (pode_editar(ministerio_id));
create policy itens_editar on orcamento_itens for update using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
create policy itens_excluir on orcamento_itens for delete using (pode_editar(ministerio_id));

create policy om_ler on orcamento_membros for select using (pode_ler(ministerio_id));
create policy om_inserir on orcamento_membros for insert with check (pode_editar(ministerio_id));
create policy om_editar on orcamento_membros for update using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
create policy om_excluir on orcamento_membros for delete using (pode_editar(ministerio_id));

-- Somente as funções públicas ficam expostas a usuários logados.
revoke all on function papel_no_ministerio(uuid), criar_ministerio(text, text, text), aceitar_convites(), proxima_etiqueta(uuid) from public;
grant execute on function papel_no_ministerio(uuid), criar_ministerio(text, text, text), aceitar_convites(), proxima_etiqueta(uuid) to authenticated;
