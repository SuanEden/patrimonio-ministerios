-- Confirmar presença na escala e horário de chegada de quem organiza. Só avança.
alter table escalas add column if not exists resposta text check (resposta in ('vai', 'nao'));
alter table eventos add column if not exists chegada text check (chegada is null or length(chegada) <= 120);

-- Cada um responde só pela própria escala, mesmo sem poder mexer na escala dos outros.
create or replace function responder_escala(p_evento uuid, p_vai boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update escalas set resposta = case when p_vai then 'vai' else 'nao' end
  where evento_id = p_evento and membro_id in (select id from membros where user_id = auth.uid() and ativo);
  if not found then raise exception 'Você não está nessa escala.'; end if;
end $$;
revoke all on function responder_escala(uuid, boolean) from public;
grant execute on function responder_escala(uuid, boolean) to authenticated;
notify pgrst, 'reload schema';
