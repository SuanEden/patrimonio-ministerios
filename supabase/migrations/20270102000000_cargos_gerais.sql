-- Coordenador geral (vê e muda todos os ministérios) e nomeação só pelo primeiro pastor. Só avança.
alter table pastores add column if not exists cargo text not null default 'pastor' check (cargo in ('pastor', 'coordenador'));

-- Pastor de verdade (o coordenador geral também está na tabela, mas não cria nem apaga ministério).
create or replace function pastor_titular() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pastores where user_id = auth.uid() and cargo = 'pastor')
$$;

-- Dono: o primeiro pastor do sistema. Só ele nomeia e tira pastores e coordenadores gerais.
create or replace function sou_dono() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select user_id = auth.uid() from pastores where cargo = 'pastor' order by criado_em, user_id limit 1), false)
$$;

create or replace function pode_criar_ministerio() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (pastor_titular() or not exists (select 1 from pastores))
$$;

create or replace function apagar_ministerio(m uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not pastor_titular() then raise exception 'Só o pastor apaga ministérios.'; end if;
  if exists (select 1 from equipamentos where ministerio_id = m)
     or exists (select 1 from orcamentos where ministerio_id = m)
     or exists (select 1 from emprestimos_ministerios where origem_id = m or destino_id = m) then
    raise exception 'O ministério ainda tem equipamentos, orçamentos ou empréstimos.';
  end if;
  delete from ministerios where id = m;
end $$;

drop function if exists tornar_pastor(text);
create or replace function tornar_pastor(p_email text, p_cargo text default 'pastor') returns void
language plpgsql security definer set search_path = public as $$
declare
  conta record;
begin
  if not sou_dono() then raise exception 'Só o primeiro pastor nomeia pastor ou coordenador geral.'; end if;
  select id, email into conta from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if conta.id is null then raise exception 'Essa pessoa ainda não tem conta no sistema.'; end if;
  if conta.id = auth.uid() then raise exception 'Seu próprio cargo não muda por aqui.'; end if;
  insert into pastores (user_id, nome, email, cargo)
    values (conta.id, coalesce((select nome from membros where user_id = conta.id or lower(email) = lower(conta.email) limit 1), case when length(split_part(conta.email, '@', 1)) > 1 then split_part(conta.email, '@', 1) else conta.email end), conta.email, p_cargo)
    on conflict (user_id) do update set cargo = excluded.cargo;
end $$;

create or replace function remover_pastor(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not sou_dono() then raise exception 'Só o primeiro pastor tira pastor ou coordenador geral.'; end if;
  if p_user = auth.uid() then raise exception 'O sistema precisa ter ao menos um pastor.'; end if;
  delete from pastores where user_id = p_user;
end $$;

-- Para mostrar o cargo na tela e no organograma.
create or replace function lideranca_geral() returns table (user_id uuid, cargo text, eu boolean)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.cargo, p.user_id = auth.uid() from pastores p
  where e_pastor() or exists (select 1 from membros where user_id = auth.uid() and ativo)
  order by p.cargo desc, p.criado_em
$$;

revoke all on function pastor_titular(), sou_dono(), tornar_pastor(text, text), lideranca_geral() from public;
grant execute on function pastor_titular(), sou_dono(), tornar_pastor(text, text), lideranca_geral() to authenticated;
notify pgrst, 'reload schema';
