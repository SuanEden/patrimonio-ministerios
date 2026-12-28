-- Etapa 4: caixa dos ministérios. Lançamento não se altera nem se apaga; erro se corrige com acerto. Só avança.
create table caixa_lancamentos (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  tipo text not null check (tipo in ('entrada', 'gasto', 'repasse_saida', 'repasse_entrada')),
  valor_centavos bigint not null check (valor_centavos between 1 and 100000000000),
  descricao text not null check (length(trim(descricao)) between 1 and 200),
  categoria text check (categoria is null or length(categoria) <= 40),
  data date not null default current_date,
  comprovante text check (comprovante is null or comprovante like ministerio_id::text || '/caixa/%'),
  estorno_de uuid unique references caixa_lancamentos(id) on delete cascade,
  -- as duas pontas de um repasse têm o mesmo "par"
  par uuid,
  criado_por uuid default auth.uid(),
  autor text,
  criado_em timestamptz not null default now()
);
create index caixa_por_ministerio on caixa_lancamentos (ministerio_id, data desc);

create function caixa_preparar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.criado_por := auth.uid();
  new.autor := coalesce(
    (select nome from membros where ministerio_id = new.ministerio_id and user_id = auth.uid() limit 1),
    (select nome from pastores where user_id = auth.uid()));
  new.criado_em := now();
  return new;
end $$;
create trigger caixa_preparar before insert on caixa_lancamentos for each row execute function caixa_preparar();

-- Lançado direto pela tela: só entrada ou gasto, e gasto sempre com comprovante.
create function caixa_checar() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' then
    if new.tipo not in ('entrada', 'gasto') or new.estorno_de is not null or new.par is not null then
      raise exception 'Repasse e acerto têm botão próprio.';
    end if;
    if new.tipo = 'gasto' and new.comprovante is null then
      raise exception 'Todo gasto precisa de comprovante.';
    end if;
  end if;
  return new;
end $$;
create trigger caixa_checar before insert on caixa_lancamentos for each row execute function caixa_checar();

alter table caixa_lancamentos enable row level security;
create policy caixa_ler on caixa_lancamentos for select using (e_admin(ministerio_id));
create policy caixa_lancar on caixa_lancamentos for insert with check (e_admin(ministerio_id));
revoke all on caixa_lancamentos from anon, authenticated;
grant select, insert on caixa_lancamentos to authenticated;

create function caixa_saldos() returns table (ministerio_id uuid, nome text, saldo bigint)
language sql stable security definer set search_path = public as $$
  select m.id, m.nome, coalesce(sum(case when c.tipo in ('entrada', 'repasse_entrada') then c.valor_centavos else -c.valor_centavos end), 0)::bigint
  from ministerios m left join caixa_lancamentos c on c.ministerio_id = m.id
  where papel_no_ministerio(m.id) in ('admin', 'editor')
  group by m.id, m.nome order by m.nome
$$;

-- Para escolher o destino de um repasse (só nomes, sem valores).
create function caixa_destinos(origem uuid) returns table (id uuid, nome text)
language sql stable security definer set search_path = public as $$
  select m.id, m.nome from ministerios m where e_admin(origem) and m.id <> origem order by m.nome
$$;

create function caixa_repassar(origem uuid, destino uuid, valor bigint, motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare
  o text; d text; saldo bigint; junto uuid := gen_random_uuid();
begin
  if not coalesce(e_admin(origem), false) then raise exception 'Só o líder ou coordenador repassa.'; end if;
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

-- Acerto: desfaz um lançamento com outro ao contrário. Num repasse, desfaz os dois lados (só quem repassou).
create function caixa_acertar(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  alvo caixa_lancamentos; l caixa_lancamentos; junto uuid;
begin
  select * into alvo from caixa_lancamentos where id = p;
  if alvo.id is null or not coalesce(e_admin(alvo.ministerio_id), false) then raise exception 'Lançamento não encontrado.'; end if;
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

-- Ministério com dinheiro lançado não é apagado.
create or replace function apagar_ministerio(m uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not e_pastor() then raise exception 'Só o pastor apaga ministérios.'; end if;
  if exists (select 1 from equipamentos where ministerio_id = m)
     or exists (select 1 from orcamentos where ministerio_id = m)
     or exists (select 1 from caixa_lancamentos where ministerio_id = m)
     or exists (select 1 from emprestimos_ministerios where origem_id = m or destino_id = m) then
    raise exception 'O ministério ainda tem equipamentos, orçamentos, caixa ou empréstimos.';
  end if;
  delete from ministerios where id = m;
end $$;

revoke all on function caixa_saldos(), caixa_destinos(uuid), caixa_repassar(uuid, uuid, bigint, text), caixa_acertar(uuid) from public;
grant execute on function caixa_saldos(), caixa_destinos(uuid), caixa_repassar(uuid, uuid, bigint, text), caixa_acertar(uuid) to authenticated;
notify pgrst, 'reload schema';
