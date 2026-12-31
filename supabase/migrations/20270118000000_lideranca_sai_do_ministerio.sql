-- O pastor e o coordenador geral podem se tirar de um ministério: o acesso deles não depende desse cadastro.
-- Líder e coordenador de ministério continuam sem poder apagar a si mesmos. Só avança.
drop policy if exists membros_excluir on membros;
create policy membros_excluir on membros for delete
  using (pode_gerir_papel(ministerio_id, papel) and (user_id is distinct from auth.uid() or e_pastor()));

-- Nome corrigido no cadastro vale também para a liderança geral (organograma e lista).
create or replace function nome_na_lideranca() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null and new.nome is distinct from old.nome then
    update pastores set nome = new.nome where user_id = new.user_id;
  end if;
  return new;
end $$;
drop trigger if exists membros_nome_lideranca on membros;
create trigger membros_nome_lideranca after update on membros for each row execute function nome_na_lideranca();
notify pgrst, 'reload schema';
