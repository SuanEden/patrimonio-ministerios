-- Cada um só cria, muda ou apaga cargos abaixo do seu. O coordenador geral é o TI do sistema: pode tudo,
-- inclusive trocar o pastor. Só avança.
create or replace function sou_coordenador_geral() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pastores where user_id = auth.uid() and cargo = 'coordenador')
$$;

create or replace function pode_gerir_papel(m uuid, p papel_membro) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(e_pastor()
    or (papel_no_ministerio(m) = 'admin' and p in ('editor', 'leitor'))
    or (papel_no_ministerio(m) = 'editor' and p = 'leitor'), false)
$$;

drop policy if exists membros_inserir on membros;
create policy membros_inserir on membros for insert with check (pode_gerir_papel(ministerio_id, papel));
drop policy if exists membros_excluir on membros;
create policy membros_excluir on membros for delete using (pode_gerir_papel(ministerio_id, papel) and user_id is distinct from auth.uid());

create or replace function checar_cargo() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Descer o próprio cargo pode (ex.: passar a liderança); subir, não.
  if old.user_id = auth.uid() and new.papel >= old.papel and (new.user_id, new.ministerio_id) is not distinct from (old.user_id, old.ministerio_id) then
    return new;
  end if;
  if current_user = 'authenticated'
     and (new.papel, new.permissoes, new.ativo, new.email, new.user_id, new.ministerio_id) is distinct from (old.papel, old.permissoes, old.ativo, old.email, old.user_id, old.ministerio_id)
     and not (pode_gerir_papel(old.ministerio_id, old.papel) and pode_gerir_papel(new.ministerio_id, new.papel)) then
    raise exception 'Você só muda cargos abaixo do seu.';
  end if;
  return new;
end $$;
drop trigger if exists membros_cargo on membros;
create trigger membros_cargo before update on membros for each row execute function checar_cargo();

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
  if atual = 'pastor' and p_cargo <> 'pastor' and (select count(*) from pastores where cargo = 'pastor') = 1 then
    raise exception 'O sistema precisa ter ao menos um pastor.';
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
  if atual = 'pastor' and (select count(*) from pastores where cargo = 'pastor') = 1 then
    raise exception 'O sistema precisa ter ao menos um pastor.';
  end if;
  if p_user = auth.uid() then raise exception 'Seu próprio cargo não muda por aqui.'; end if;
  if atual = 'pastor' and not sou_coordenador_geral() then raise exception 'Só o coordenador geral tira um pastor.'; end if;
  delete from pastores where user_id = p_user;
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

drop function if exists manda_na_lideranca();
revoke all on function sou_coordenador_geral(), pode_gerir_papel(uuid, papel_membro) from public;
grant execute on function sou_coordenador_geral(), pode_gerir_papel(uuid, papel_membro) to authenticated;
notify pgrst, 'reload schema';
