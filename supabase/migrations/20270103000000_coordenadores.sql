-- Coordenador geral faz o que o pastor faz (nomear cargos gerais continua só com o primeiro pastor).
-- Coordenador do ministério ('editor') ajuda o líder em tudo, menos colocar e apagar pessoas. Só avança.
create or replace function pode_criar_ministerio() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (e_pastor() or not exists (select 1 from pastores))
$$;

create or replace function apagar_ministerio(m uuid) returns void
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

create or replace function e_lider(m uuid) returns boolean
language sql stable as $$ select papel_no_ministerio(m) = 'admin' $$;

-- Tudo o que era "só do líder" passa a valer também para o coordenador...
create or replace function e_admin(m uuid) returns boolean
language sql stable as $$ select papel_no_ministerio(m) in ('admin', 'editor') $$;

-- ...menos colocar e apagar pessoas.
drop policy if exists membros_inserir on membros;
create policy membros_inserir on membros for insert with check (e_lider(ministerio_id));
drop policy if exists membros_excluir on membros;
create policy membros_excluir on membros for delete using (e_lider(ministerio_id) and user_id is distinct from auth.uid());

-- O coordenador edita dados da pessoa, sem mexer em quem entra nem no que cada um pode.
create or replace function checar_coordenador() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' and papel_no_ministerio(old.ministerio_id) = 'editor'
     and (new.papel, new.permissoes, new.ativo, new.email, new.user_id) is distinct from (old.papel, old.permissoes, old.ativo, old.email, old.user_id) then
    raise exception 'Só o líder muda cargo, permissões, e-mail ou desativa pessoas.';
  end if;
  return new;
end $$;
drop trigger if exists membros_coordenador on membros;
create trigger membros_coordenador before update on membros for each row execute function checar_coordenador();
notify pgrst, 'reload schema';
