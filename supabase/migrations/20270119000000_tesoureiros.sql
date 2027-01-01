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
