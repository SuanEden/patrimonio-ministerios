-- Quem pode dar uma senha nova a quem. A função do servidor "adicionar-pessoa" pergunta aqui. Só avança.
create or replace function conta_para_resetar(p uuid) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare
  m membros; conta uuid; mail text;
begin
  select * into m from membros where id = p;
  if m.id is null or not coalesce(papel_no_ministerio(m.ministerio_id) = 'admin', false) then
    raise exception 'Só o líder ou o pastor trocam a senha de alguém.';
  end if;
  select id, lower(email) into conta, mail from auth.users
    where id = m.user_id or (m.user_id is null and lower(email) = lower(m.email)) limit 1;
  if conta is null then raise exception 'Essa pessoa ainda não tem conta.'; end if;
  if conta = auth.uid() then raise exception 'A sua própria senha se troca em "Trocar senha".'; end if;
  if exists (select 1 from pastores where user_id = conta) then
    if not sou_dono() then raise exception 'Só o primeiro pastor troca a senha da liderança geral.'; end if;
  elsif not e_pastor() and exists (select 1 from membros x
      where (x.user_id = conta or lower(x.email) = mail) and papel_no_ministerio(x.ministerio_id) is distinct from 'admin') then
    raise exception 'Essa pessoa também está em outro ministério: peça ao pastor.';
  end if;
  return conta;
end $$;
revoke all on function conta_para_resetar(uuid) from public;
grant execute on function conta_para_resetar(uuid) to authenticated;
notify pgrst, 'reload schema';
