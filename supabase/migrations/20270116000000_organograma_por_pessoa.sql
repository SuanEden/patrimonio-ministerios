-- O organograma reconhece a liderança geral pela pessoa, não pelo nome (homônimos sumiam). Não expõe e-mails. Só avança.
create or replace function lideranca_organograma() returns table (nome text, cargo text, membros uuid[])
language sql stable security definer set search_path = public as $$
  select p.nome, p.cargo,
    array(select x.id from membros x where x.user_id = p.user_id or (x.user_id is null and lower(x.email) = lower(p.email)))
  from pastores p
  where e_pastor() or exists (select 1 from membros where user_id = auth.uid() and ativo)
  order by p.nome
$$;
revoke all on function lideranca_organograma() from public;
grant execute on function lideranca_organograma() to authenticated;
notify pgrst, 'reload schema';
