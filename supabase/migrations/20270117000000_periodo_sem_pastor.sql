-- Na troca de pastor a igreja fica um tempo sem nenhum: o coordenador geral pode tirar o que saiu e segue cuidando de tudo. Só avança.
create or replace function tornar_pastor(p_email text, p_cargo text default 'pastor') returns void
language plpgsql security definer set search_path = public as $$
declare
  conta record; atual text;
begin
  if not (sou_coordenador_geral() or pastor_titular()) then raise exception 'Só o pastor ou o coordenador geral dão cargos gerais.'; end if;
  select id, email into conta from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if conta.id is null then raise exception 'Essa pessoa ainda não tem conta no sistema.'; end if;
  if conta.id = auth.uid() then raise exception 'Seu próprio cargo não muda por aqui.'; end if;
  select cargo into atual from pastores where user_id = conta.id;
  if not sou_coordenador_geral() and (p_cargo = 'pastor' or atual = 'pastor') then
    raise exception 'Só o coordenador geral cria ou muda um pastor.';
  end if;
  insert into pastores (user_id, nome, email, cargo)
    values (conta.id, coalesce((select nome from membros where user_id = conta.id or lower(email) = lower(conta.email) limit 1), case when length(split_part(conta.email, '@', 1)) > 1 then split_part(conta.email, '@', 1) else conta.email end), conta.email, p_cargo)
    on conflict (user_id) do update set cargo = excluded.cargo;
end $$;

create or replace function remover_pastor(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  atual text;
begin
  if not (sou_coordenador_geral() or pastor_titular()) then raise exception 'Só o pastor ou o coordenador geral tiram cargos gerais.'; end if;
  select cargo into atual from pastores where user_id = p_user;
  if p_user = auth.uid() then raise exception 'Seu próprio cargo não muda por aqui.'; end if;
  if atual = 'pastor' and not sou_coordenador_geral() then raise exception 'Só o coordenador geral tira um pastor.'; end if;
  delete from pastores where user_id = p_user;
end $$;
notify pgrst, 'reload schema';
