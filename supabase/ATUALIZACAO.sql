-- Atualização completa: rodar uma vez no SQL Editor do Supabase, antes de publicar.

-- ===== 20270119000000_tesoureiros.sql =====
-- Cargos acumulados. Tesoureiro ministerial (um caixa) e tesoureiro geral (todos). Mexem no caixa eles e os superiores. Só avança.
create table if not exists tesoureiros_ministeriais (membro_id uuid primary key references membros(id) on delete cascade);
create table if not exists tesoureiros_gerais (user_id uuid primary key references auth.users(id) on delete cascade);
alter table tesoureiros_ministeriais enable row level security;
alter table tesoureiros_gerais enable row level security;
revoke all on tesoureiros_ministeriais, tesoureiros_gerais from anon, authenticated;

create or replace function pode_caixa(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(e_admin(m), false)
    or exists (select 1 from tesoureiros_gerais where user_id = auth.uid())
    or exists (select 1 from tesoureiros_ministeriais t join membros x on x.id = t.membro_id
               where x.ministerio_id = m and x.user_id = auth.uid() and x.ativo)
$$;

-- O líder também pode marcar que é coordenador.
alter table membros add column if not exists coordena boolean not null default false;

-- Quem mexe nos cargos internos de uma pessoa: o líder e acima. Num líder, só ele mesmo ou a liderança geral.
create or replace function pode_cargo_interno(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select pode_gerir_papel(m.ministerio_id, 'editor')
    and (m.papel <> 'admin' or m.user_id = auth.uid() or pode_gerir_papel(m.ministerio_id, 'admin'))
    from membros m where m.id = p), false)
$$;

-- Quem nomeia o tesoureiro ministerial: o líder e acima, ou o tesoureiro geral; o geral, o pastor ou o coordenador geral.
create or replace function definir_tesoureiro(p_membro uuid, p_sim boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (pode_cargo_interno(p_membro)
      or (exists (select 1 from tesoureiros_gerais where user_id = auth.uid()) and exists (select 1 from membros where id = p_membro))) then
    raise exception 'Só quem está acima nomeia o tesoureiro.';
  end if;
  if p_sim then insert into tesoureiros_ministeriais values (p_membro) on conflict do nothing;
  else delete from tesoureiros_ministeriais where membro_id = p_membro; end if;
end $$;

-- O tesoureiro fica no mesmo nível do coordenador: um não muda nem apaga o outro.
create or replace function e_tesoureiro(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tesoureiros_ministeriais where membro_id = p)
$$;

create or replace function proteger_tesoureiro() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' and e_tesoureiro(old.id) and old.user_id is distinct from auth.uid()
     and not pode_gerir_papel(old.ministerio_id, 'editor') then
    if tg_op = 'DELETE' then raise exception 'Você só muda cargos abaixo do seu.'; end if;
    if (new.papel, new.permissoes, new.ativo, new.email, new.user_id, new.ministerio_id) is distinct from (old.papel, old.permissoes, old.ativo, old.email, old.user_id, old.ministerio_id) then
      raise exception 'Você só muda cargos abaixo do seu.';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists membros_tesoureiro on membros;
create trigger membros_tesoureiro before update or delete on membros for each row execute function proteger_tesoureiro();

drop trigger if exists membros_tesoureiro_sai on membros;
drop function if exists tirar_tesoureiro();

create or replace function proteger_coordena() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' and new.coordena is distinct from (case when tg_op = 'INSERT' then false else old.coordena end)
     and not (case when tg_op = 'INSERT' then pode_gerir_papel(new.ministerio_id, 'admin') else pode_cargo_interno(old.id) end) then
    raise exception 'Você só muda cargos abaixo do seu.';
  end if;
  return new;
end $$;
drop trigger if exists membros_coordena on membros;
create trigger membros_coordena before insert or update on membros for each row execute function proteger_coordena();

create or replace function definir_tesoureiro_geral(p_membro uuid, p_sim boolean) returns void
language plpgsql security definer set search_path = public as $$
declare conta uuid;
begin
  if not e_pastor() then raise exception 'Só o pastor ou o coordenador geral nomeiam o tesoureiro geral.'; end if;
  select user_id into conta from membros where id = p_membro;
  if conta is null then raise exception 'Essa pessoa precisa entrar no sistema uma vez antes.'; end if;
  if p_sim then insert into tesoureiros_gerais values (conta) on conflict do nothing;
  else delete from tesoureiros_gerais where user_id = conta; end if;
end $$;

create or replace function tesoureiros() returns table (membro_id uuid, user_id uuid, geral boolean, eu boolean)
language sql stable security definer set search_path = public as $$
  select x.id, x.user_id, false, coalesce(x.user_id = auth.uid(), false)
    from tesoureiros_ministeriais t join membros x on x.id = t.membro_id and x.ativo
    where e_pastor() or exists (select 1 from membros y where y.ministerio_id = x.ministerio_id and y.user_id = auth.uid() and y.ativo)
  union all
  select null::uuid, g.user_id, true, g.user_id = auth.uid()
    from tesoureiros_gerais g
    where e_pastor() or exists (select 1 from membros y where y.user_id = auth.uid() and y.ativo)
$$;

drop policy if exists caixa_ler on caixa_lancamentos;
create policy caixa_ler on caixa_lancamentos for select using (pode_caixa(ministerio_id));
drop policy if exists caixa_lancar on caixa_lancamentos;
create policy caixa_lancar on caixa_lancamentos for insert with check (pode_caixa(ministerio_id));

create or replace function caixa_preparar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.criado_por := auth.uid();
  new.autor := coalesce(
    (select nome from membros where ministerio_id = new.ministerio_id and user_id = auth.uid() limit 1),
    (select nome from pastores where user_id = auth.uid()),
    (select nome from membros where user_id = auth.uid() limit 1));
  new.criado_em := now();
  return new;
end $$;

create or replace function caixa_saldos() returns table (ministerio_id uuid, nome text, saldo bigint)
language sql stable security definer set search_path = public as $$
  select m.id, m.nome, coalesce(sum(case when c.tipo in ('entrada', 'repasse_entrada') then c.valor_centavos else -c.valor_centavos end), 0)::bigint
  from ministerios m left join caixa_lancamentos c on c.ministerio_id = m.id
  where pode_caixa(m.id)
  group by m.id, m.nome order by m.nome
$$;


create or replace function caixa_destinos(origem uuid) returns table (id uuid, nome text)
language sql stable security definer set search_path = public as $$
  select m.id, m.nome from ministerios m where pode_caixa(origem) and m.id <> origem order by m.nome
$$;


create or replace function caixa_repassar(origem uuid, destino uuid, valor bigint, motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare
  o text; d text; saldo bigint; junto uuid := gen_random_uuid();
begin
  if not pode_caixa(origem) then raise exception 'Só o líder, o coordenador ou o tesoureiro repassa.'; end if;
  select nome into o from ministerios where id = origem for update;
  select nome into d from ministerios where id = destino;
  if d is null or destino = origem then raise exception 'Escolha outro ministério.'; end if;
  if valor is null or valor <= 0 then raise exception 'Informe o valor.'; end if;
  select coalesce(sum(case when tipo in ('entrada', 'repasse_entrada') then valor_centavos else -valor_centavos end), 0)
    into saldo from caixa_lancamentos where ministerio_id = origem;
  if valor > saldo then raise exception 'O caixa não tem esse valor.'; end if;
  insert into caixa_lancamentos (ministerio_id, tipo, valor_centavos, descricao, par)
    values (origem, 'repasse_saida', valor, left('Repasse para ' || d || coalesce(' · ' || nullif(trim(motivo), ''), ''), 200), junto),
           (destino, 'repasse_entrada', valor, left('Repasse de ' || o || coalesce(' · ' || nullif(trim(motivo), ''), ''), 200), junto);
end $$;

create or replace function caixa_acertar(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  alvo caixa_lancamentos; l caixa_lancamentos; junto uuid;
begin
  select * into alvo from caixa_lancamentos where id = p;
  if alvo.id is null or not pode_caixa(alvo.ministerio_id) then raise exception 'Lançamento não encontrado.'; end if;
  if alvo.estorno_de is not null then raise exception 'Um acerto não se desfaz: faça um novo lançamento.'; end if;
  if alvo.tipo = 'repasse_entrada' then raise exception 'Quem repassou é que desfaz o repasse.'; end if;
  if exists (select 1 from caixa_lancamentos where estorno_de = p) then raise exception 'Esse lançamento já foi desfeito.'; end if;
  junto := case when alvo.par is not null then gen_random_uuid() end;
  for l in select * from caixa_lancamentos where id = p or (alvo.par is not null and par = alvo.par and estorno_de is null and id <> p) loop
    insert into caixa_lancamentos (ministerio_id, tipo, valor_centavos, descricao, categoria, estorno_de, par)
    values (l.ministerio_id,
      case l.tipo when 'entrada' then 'gasto' when 'gasto' then 'entrada' when 'repasse_saida' then 'repasse_entrada' else 'repasse_saida' end,
      l.valor_centavos, left('Acerto: ' || l.descricao, 200), l.categoria, l.id, junto);
  end loop;
end $$;

create or replace function conta_para_resetar(p uuid) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare
  m membros; conta uuid; mail text; geral text;
begin
  select * into m from membros where id = p;
  if m.user_id = auth.uid() then raise exception 'A sua própria senha se troca em "Trocar senha".'; end if;
  if m.id is null or not pode_gerir_papel(m.ministerio_id, m.papel) then
    raise exception 'Só quem está acima troca a senha de alguém.';
  end if;
  select id, lower(email) into conta, mail from auth.users
    where id = m.user_id or (m.user_id is null and lower(email) = lower(m.email)) limit 1;
  if conta is null then raise exception 'Essa pessoa ainda não tem conta.'; end if;
  if conta = auth.uid() then raise exception 'A sua própria senha se troca em "Trocar senha".'; end if;
  -- Senão um líder trocaria a senha do tesoureiro geral e entraria em todos os caixas.
  if not e_pastor() and exists (select 1 from tesoureiros_gerais where user_id = conta) then
    raise exception 'Só quem está acima troca a senha do tesoureiro geral.';
  end if;
  if not pode_gerir_papel(m.ministerio_id, 'editor') and e_tesoureiro(m.id) then
    raise exception 'Só quem está acima troca a senha do tesoureiro.';
  end if;
  select cargo into geral from pastores where user_id = conta;
  if geral is not null then
    if not (sou_coordenador_geral() or (geral = 'coordenador' and pastor_titular())) then
      raise exception 'Só quem está acima troca a senha da liderança geral.';
    end if;
  elsif exists (select 1 from membros x
      where (x.user_id = conta or lower(x.email) = mail) and not pode_gerir_papel(x.ministerio_id, x.papel)) then
    raise exception 'Essa pessoa também está em outro ministério: peça ao pastor.';
  end if;
  return conta;
end $$;

revoke all on function pode_cargo_interno(uuid), e_tesoureiro(uuid), pode_caixa(uuid), definir_tesoureiro(uuid, boolean), definir_tesoureiro_geral(uuid, boolean), tesoureiros() from public;
grant execute on function pode_cargo_interno(uuid), e_tesoureiro(uuid), pode_caixa(uuid), definir_tesoureiro(uuid, boolean), definir_tesoureiro_geral(uuid, boolean), tesoureiros() to authenticated;
notify pgrst, 'reload schema';

-- ===== 20270119000100_storage_tesoureiros.sql =====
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


-- ===== 20270120000000_escalas_resposta.sql =====
-- Confirmar presença na escala e horário de chegada de quem organiza. Só avança.
alter table escalas add column if not exists resposta text check (resposta in ('vai', 'nao'));
alter table eventos add column if not exists chegada text check (chegada is null or length(chegada) <= 120);

-- Cada um responde só pela própria escala, mesmo sem poder mexer na escala dos outros.
create or replace function responder_escala(p_evento uuid, p_vai boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update escalas set resposta = case when p_vai then 'vai' else 'nao' end
  where evento_id = p_evento and membro_id in (select id from membros where user_id = auth.uid() and ativo);
  if not found then raise exception 'Você não está nessa escala.'; end if;
end $$;
revoke all on function responder_escala(uuid, boolean) from public;
grant execute on function responder_escala(uuid, boolean) to authenticated;
notify pgrst, 'reload schema';

-- ===== 20270121000000_lista_convidado_grupos.sql =====
-- Lista de nomes do evento, convidado com aprovação do líder e grupos de WhatsApp por ministério. Só avança.
alter table eventos
  add column if not exists local text check (local is null or length(local) <= 120),
  add column if not exists endereco text check (endereco is null or length(endereco) <= 200),
  add column if not exists saida text check (saida is null or length(saida) <= 20),
  add column if not exists abertura text check (abertura is null or length(abertura) <= 20),
  add column if not exists retorno text check (retorno is null or length(retorno) <= 20),
  add column if not exists valor_centavos integer check (valor_centavos is null or valor_centavos between 1 and 100000000),
  add column if not exists vagas integer check (vagas is null or vagas between 1 and 2000),
  add column if not exists turma text check (turma is null or turma in ('Jovens', 'Adolescentes', 'Todos')),
  add column if not exists enviado_em timestamptz;

-- Quem só participa ou é convidado não tem cadastro: fica apenas o nome neste evento.
create table if not exists evento_nomes (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references eventos(id) on delete cascade,
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  tipo text not null default 'lista' check (tipo in ('lista', 'convidado')),
  nome text not null check (length(trim(nome)) between 1 and 80),
  instrumento text check (instrumento is null or length(instrumento) <= 60),
  telefone text check (telefone is null or length(telefone) <= 30),
  estado text not null default 'ok' check (estado in ('ok', 'aguardando')),
  pago boolean not null default false,
  pedido_por text,
  criado_em timestamptz not null default clock_timestamp(),
  saiu_em timestamptz
);
create index if not exists evento_nomes_evento on evento_nomes (evento_id, criado_em);

create or replace function checar_nome_evento() returns trigger
language plpgsql security definer set search_path = public as $$
declare lider boolean;
begin
  if not exists (select 1 from eventos where id = new.evento_id and ministerio_id = new.ministerio_id) then
    raise exception 'Evento de outro ministério.';
  end if;
  if auth.uid() is null then return new; end if;
  lider := pode_gerir_papel(new.ministerio_id, 'editor');
  if tg_op = 'INSERT' then
    new.criado_em := clock_timestamp();
    new.pedido_por := coalesce((select nome from membros where ministerio_id = new.ministerio_id and user_id = auth.uid() limit 1),
      (select nome from pastores where user_id = auth.uid()));
    if new.tipo = 'convidado' and not lider then new.estado := 'aguardando'; end if;
  elsif not lider and (new.estado, new.tipo, new.evento_id) is distinct from (old.estado, old.tipo, old.evento_id) then
    raise exception 'Só o líder aprova convidado.';
  end if;
  return new;
end $$;
drop trigger if exists evento_nomes_checar on evento_nomes;
create trigger evento_nomes_checar before insert or update on evento_nomes for each row execute function checar_nome_evento();

alter table evento_nomes enable row level security;
drop policy if exists en_ler on evento_nomes;
create policy en_ler on evento_nomes for select using (pode_ler(ministerio_id));
drop policy if exists en_mudar on evento_nomes;
create policy en_mudar on evento_nomes for all
  using (pode_editar(ministerio_id) or tem_permissao(ministerio_id, 'escalas') or pode_gerir_papel(ministerio_id, 'editor'))
  with check (pode_editar(ministerio_id) or tem_permissao(ministerio_id, 'escalas') or pode_gerir_papel(ministerio_id, 'editor'));
-- Qualquer pessoa do ministério pede um convidado; entra como "aguardando".
drop policy if exists en_convidar on evento_nomes;
create policy en_convidar on evento_nomes for insert with check (tipo = 'convidado' and pode_ler(ministerio_id));

create table if not exists grupos (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 60),
  link text not null check (link ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]+')
);
alter table grupos enable row level security;
drop policy if exists grupos_ler on grupos;
create policy grupos_ler on grupos for select using (pode_ler(ministerio_id));
drop policy if exists grupos_mudar on grupos;
create policy grupos_mudar on grupos for all
  using (pode_editar(ministerio_id) or pode_gerir_papel(ministerio_id, 'editor'))
  with check (pode_editar(ministerio_id) or pode_gerir_papel(ministerio_id, 'editor'));

grant select, insert, update, delete on evento_nomes, grupos to authenticated;
revoke all on evento_nomes, grupos from anon;
notify pgrst, 'reload schema';

-- ===== 20270122000000_rotinas.sql =====
-- Rotinas de cada ministério: conferência, compras, validades, visitas e ocorrências. Só avança.
create table if not exists registros (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  tipo text not null check (tipo in ('conferencia', 'compra', 'validade', 'visita', 'ocorrencia', 'aviso')),
  texto text not null check (length(trim(texto)) between 1 and 500),
  detalhe text check (detalhe is null or length(detalhe) <= 200),
  data date,
  feito_em date,
  autor text,
  criado_em timestamptz not null default clock_timestamp()
);
create index if not exists registros_ministerio on registros (ministerio_id, tipo, criado_em);

create or replace function registro_autor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.autor := coalesce((select nome from membros where ministerio_id = new.ministerio_id and user_id = auth.uid() limit 1),
    (select nome from pastores where user_id = auth.uid()));
  return new;
end $$;
drop trigger if exists registros_autor on registros;
create trigger registros_autor before insert on registros for each row execute function registro_autor();

alter table registros enable row level security;
drop policy if exists registros_ler on registros;
-- Ocorrência do culto: só a liderança lê.
create policy registros_ler on registros for select
  using (case when tipo = 'ocorrencia' then pode_editar(ministerio_id) else pode_ler(ministerio_id) end);
drop policy if exists registros_mudar on registros;
create policy registros_mudar on registros for all
  using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
-- Quem está no culto anota a ocorrência; qualquer pessoa da equipe acrescenta item de compra.
drop policy if exists registros_anotar on registros;
create policy registros_anotar on registros for insert
  with check (tipo in ('ocorrencia', 'compra') and pode_ler(ministerio_id));
grant select, insert, update, delete on registros to authenticated;
revoke all on registros from anon;

-- Marcar como feito é de qualquer pessoa da equipe; o texto continua só com quem cuida.
create or replace function marcar_registro(p_id uuid, p_dia date) returns void
language plpgsql security definer set search_path = public as $$
begin
  update registros set feito_em = p_dia
  where id = p_id and tipo in ('conferencia', 'compra') and pode_ler(ministerio_id);
  if not found then raise exception 'Sem permissão para marcar.'; end if;
end $$;

-- O Financeiro vê quem ficou escalado para recolher o dízimo, para registrar o valor no caixa.
create or replace function recolhimentos() returns table (inicio timestamptz, evento text, nomes text)
language sql stable security definer set search_path = public as $$
  select e.inicio, e.nome, string_agg(m.nome, ', ' order by m.nome)
  from escalas s join eventos e on e.id = s.evento_id join membros m on m.id = s.membro_id
  where s.funcao in ('Recolhimento de dízimo', 'Dízimos')
    and e.inicio between now() - interval '45 days' and now() + interval '1 day'
    and (e_pastor()
      or exists (select 1 from tesoureiros_gerais where user_id = auth.uid())
      or exists (select 1 from membros x join ministerios n on n.id = x.ministerio_id
                 where x.user_id = auth.uid() and x.ativo and n.nome ilike '%financeiro%'))
  group by e.id, e.inicio, e.nome
  order by e.inicio desc
$$;
revoke all on function marcar_registro(uuid, date), recolhimentos() from public;
grant execute on function marcar_registro(uuid, date), recolhimentos() to authenticated;
notify pgrst, 'reload schema';

-- ===== 20270123000000_mudancas.sql =====
-- Histórico legível de cargos, liderança geral, convidados e datas de evento. Quem grava são os gatilhos. Só avança.
create table if not exists mudancas (
  id bigint generated always as identity primary key,
  ministerio_id uuid, -- vazio = vale para a igreja; sem chave estrangeira para o histórico sobreviver
  texto text not null,
  autor text,
  criado_em timestamptz not null default clock_timestamp()
);
create index if not exists mudancas_data on mudancas (criado_em desc);
alter table mudancas enable row level security;
drop policy if exists mudancas_ler on mudancas;
create policy mudancas_ler on mudancas for select
  using (e_pastor() or (ministerio_id is not null and pode_editar(ministerio_id)));
grant select on mudancas to authenticated;
revoke all on mudancas from anon;

create or replace function anotar(m uuid, t text) returns void
language sql security definer set search_path = public as $$
  insert into mudancas (ministerio_id, texto, autor) values (m, t, coalesce(
    (select nome from pastores where user_id = auth.uid()),
    (select nome from membros where user_id = auth.uid() and (m is null or ministerio_id = m) limit 1)))
$$;

create or replace function nome_cargo(p papel_membro) returns text
language sql immutable as $$ select case p when 'admin' then 'líder' when 'editor' then 'coordenador' else 'liderado' end $$;

create or replace function anotar_membro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform anotar(new.ministerio_id, new.nome || ' entrou como ' || nome_cargo(new.papel));
  elsif tg_op = 'DELETE' then perform anotar(old.ministerio_id, old.nome || ' saiu do ministério');
  else
    if new.papel is distinct from old.papel then perform anotar(new.ministerio_id, new.nome || ': de ' || nome_cargo(old.papel) || ' para ' || nome_cargo(new.papel)); end if;
    if new.coordena is distinct from old.coordena then perform anotar(new.ministerio_id, new.nome || case when new.coordena then ' também é coordenador' else ' deixou de coordenar' end); end if;
    if new.ativo is distinct from old.ativo then perform anotar(new.ministerio_id, new.nome || case when new.ativo then ' foi reativado' else ' foi desativado' end); end if;
  end if;
  return null;
end $$;
drop trigger if exists membros_mudancas on membros;
create trigger membros_mudancas after insert or update or delete on membros for each row execute function anotar_membro();

create or replace function anotar_tesoureiro() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select nome, ministerio_id into m from membros where id = case when tg_op = 'DELETE' then old.membro_id else new.membro_id end;
  if found then perform anotar(m.ministerio_id, m.nome || case when tg_op = 'DELETE' then ' deixou de ser tesoureiro' else ' virou tesoureiro' end); end if;
  return null;
end $$;
drop trigger if exists tesoureiros_mudancas on tesoureiros_ministeriais;
create trigger tesoureiros_mudancas after insert or delete on tesoureiros_ministeriais for each row execute function anotar_tesoureiro();

create or replace function anotar_tesoureiro_geral() returns trigger
language plpgsql security definer set search_path = public as $$
declare n text; u uuid := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
begin
  select coalesce((select nome from pastores where user_id = u), (select nome from membros where user_id = u limit 1), 'Alguém') into n;
  perform anotar(null, n || case when tg_op = 'DELETE' then ' deixou de ser tesoureiro geral' else ' virou tesoureiro geral' end);
  return null;
end $$;
drop trigger if exists tesoureiros_gerais_mudancas on tesoureiros_gerais;
create trigger tesoureiros_gerais_mudancas after insert or delete on tesoureiros_gerais for each row execute function anotar_tesoureiro_geral();

create or replace function anotar_lideranca() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then perform anotar(null, old.nome || ' deixou o cargo geral de ' || case old.cargo when 'pastor' then 'pastor' else 'coordenador geral' end);
  elsif tg_op = 'INSERT' or new.cargo is distinct from old.cargo then
    perform anotar(null, new.nome || ' recebeu o cargo de ' || case new.cargo when 'pastor' then 'pastor' else 'coordenador geral' end);
  end if;
  return null;
end $$;
drop trigger if exists pastores_mudancas on pastores;
create trigger pastores_mudancas after insert or update or delete on pastores for each row execute function anotar_lideranca();

create or replace function anotar_convidado() returns trigger
language plpgsql security definer set search_path = public as $$
declare e text;
begin
  if new.tipo <> 'convidado' then return null; end if;
  select nome into e from eventos where id = new.evento_id;
  if tg_op = 'INSERT' then perform anotar(new.ministerio_id, 'Convidado ' || new.nome || case when new.estado = 'ok' then ' colocado' else ' pedido' end || ' em ' || e);
  elsif old.estado = 'aguardando' and new.estado = 'ok' then perform anotar(new.ministerio_id, 'Convidado ' || new.nome || ' aprovado em ' || e);
  elsif old.saiu_em is null and new.saiu_em is not null then
    perform anotar(new.ministerio_id, 'Convidado ' || new.nome || case when old.estado = 'aguardando' then ' recusado' else ' retirado' end || ' em ' || e);
  end if;
  return null;
end $$;
drop trigger if exists evento_nomes_mudancas on evento_nomes;
create trigger evento_nomes_mudancas after insert or update on evento_nomes for each row execute function anotar_convidado();

create or replace function anotar_data() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.inicio is distinct from old.inicio then
    perform anotar(new.ministerio_id, new.nome || ': data mudou de ' || to_char(old.inicio at time zone 'America/Fortaleza', 'DD/MM HH24:MI') || ' para ' || to_char(new.inicio at time zone 'America/Fortaleza', 'DD/MM HH24:MI'));
  end if;
  return null;
end $$;
drop trigger if exists eventos_mudancas on eventos;
create trigger eventos_mudancas after update on eventos for each row execute function anotar_data();

revoke all on function anotar(uuid, text), anotar_membro(), anotar_tesoureiro(), anotar_tesoureiro_geral(), anotar_lideranca(), anotar_convidado(), anotar_data() from public, anon, authenticated;
notify pgrst, 'reload schema';
