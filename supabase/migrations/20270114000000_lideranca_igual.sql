-- Coordenador do ministério faz tudo o que o líder faz. Coordenador geral faz tudo o que o pastor faz,
-- menos tirar, rebaixar ou trocar a senha de um pastor. Só avança.
create or replace function e_lider(m uuid) returns boolean
language sql stable as $$ select papel_no_ministerio(m) in ('admin', 'editor') $$;

drop trigger if exists membros_coordenador on membros;
drop function if exists checar_coordenador();

-- Dono (primeiro pastor) ou coordenador geral.
create or replace function manda_na_lideranca() returns boolean
language sql stable security definer set search_path = public as $$
  select sou_dono() or exists (select 1 from pastores where user_id = auth.uid() and cargo = 'coordenador')
$$;

create or replace function tornar_pastor(p_email text, p_cargo text default 'pastor') returns void
language plpgsql security definer set search_path = public as $$
declare
  conta record;
begin
  if not manda_na_lideranca() then raise exception 'Só o primeiro pastor ou o coordenador geral dão cargos gerais.'; end if;
  select id, email into conta from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if conta.id is null then raise exception 'Essa pessoa ainda não tem conta no sistema.'; end if;
  if conta.id = auth.uid() then raise exception 'Seu próprio cargo não muda por aqui.'; end if;
  if not sou_dono() and exists (select 1 from pastores where user_id = conta.id and cargo = 'pastor') then
    raise exception 'Só o primeiro pastor muda o cargo de um pastor.';
  end if;
  insert into pastores (user_id, nome, email, cargo)
    values (conta.id, coalesce((select nome from membros where user_id = conta.id or lower(email) = lower(conta.email) limit 1), case when length(split_part(conta.email, '@', 1)) > 1 then split_part(conta.email, '@', 1) else conta.email end), conta.email, p_cargo)
    on conflict (user_id) do update set cargo = excluded.cargo;
end $$;

create or replace function remover_pastor(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not manda_na_lideranca() then raise exception 'Só o primeiro pastor ou o coordenador geral tiram cargos gerais.'; end if;
  if p_user = auth.uid() then raise exception 'O sistema precisa ter ao menos um pastor.'; end if;
  if not sou_dono() and exists (select 1 from pastores where user_id = p_user and cargo = 'pastor') then
    raise exception 'Só o primeiro pastor tira um pastor.';
  end if;
  delete from pastores where user_id = p_user;
end $$;

create or replace function conta_para_resetar(p uuid) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare
  m membros; conta uuid; mail text; geral text;
begin
  select * into m from membros where id = p;
  if m.id is null or not coalesce(e_lider(m.ministerio_id), false) then
    raise exception 'Só o líder, o coordenador ou o pastor trocam a senha de alguém.';
  end if;
  select id, lower(email) into conta, mail from auth.users
    where id = m.user_id or (m.user_id is null and lower(email) = lower(m.email)) limit 1;
  if conta is null then raise exception 'Essa pessoa ainda não tem conta.'; end if;
  if conta = auth.uid() then raise exception 'A sua própria senha se troca em "Trocar senha".'; end if;
  select cargo into geral from pastores where user_id = conta;
  if geral is not null then
    if geral = 'pastor' and not sou_dono() then raise exception 'Só o primeiro pastor troca a senha de um pastor.'; end if;
    if not manda_na_lideranca() then raise exception 'Só o primeiro pastor ou o coordenador geral trocam a senha da liderança geral.'; end if;
  elsif not e_pastor() and exists (select 1 from membros x
      where (x.user_id = conta or lower(x.email) = mail) and not coalesce(e_lider(x.ministerio_id), false)) then
    raise exception 'Essa pessoa também está em outro ministério: peça ao pastor.';
  end if;
  return conta;
end $$;

-- Nome e cargo, para o organograma não chamar o coordenador geral de pastor.
create or replace function nomes_lideranca() returns table (nome text, cargo text)
language sql stable security definer set search_path = public as $$
  select p.nome, p.cargo from pastores p
  where e_pastor() or exists (select 1 from membros where user_id = auth.uid() and ativo)
  order by p.nome
$$;

revoke all on function manda_na_lideranca(), nomes_lideranca() from public;
grant execute on function manda_na_lideranca(), nomes_lideranca() to authenticated;
notify pgrst, 'reload schema';
