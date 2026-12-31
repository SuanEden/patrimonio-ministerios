-- O pastor e o coordenador geral podem se tirar de um ministério: o acesso deles não depende desse cadastro.
-- Líder e coordenador de ministério continuam sem poder apagar a si mesmos. Só avança.
drop policy if exists membros_excluir on membros;
create policy membros_excluir on membros for delete
  using (pode_gerir_papel(ministerio_id, papel) and (user_id is distinct from auth.uid() or e_pastor()));
notify pgrst, 'reload schema';
