-- Valor do patrimônio ajustável pelo pastor e avisos no celular. Só avança.
create table ajustes (
  id boolean primary key default true check (id),
  limite_patrimonio_centavos bigint not null default 10000 check (limite_patrimonio_centavos between 100 and 100000000)
);
insert into ajustes default values;
alter table ajustes enable row level security;
create policy ajustes_ler on ajustes for select using (auth.uid() is not null);
create policy ajustes_mudar on ajustes for update using (e_pastor()) with check (e_pastor());
revoke all on ajustes from anon, authenticated;
grant select, update on ajustes to authenticated;

-- ---------------------------------------------------------------- avisos no celular
create table push_inscricoes (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) <= 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  criado_em timestamptz not null default now()
);
-- Chaves dos avisos: só a função do servidor lê (ninguém pelo site).
create table push_config (
  id boolean primary key default true check (id),
  publica text not null,
  privada text not null,
  segredo_cron text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
-- Evita mandar o mesmo aviso duas vezes no dia.
create table push_enviados (
  user_id uuid not null references auth.users(id) on delete cascade,
  chave text not null,
  dia date not null,
  primary key (user_id, chave, dia)
);
alter table push_inscricoes enable row level security;
alter table push_config enable row level security;
alter table push_enviados enable row level security;
create policy push_minhas on push_inscricoes for select using (user_id = auth.uid());
create policy push_tirar on push_inscricoes for delete using (user_id = auth.uid());
revoke all on push_inscricoes, push_config, push_enviados from anon, authenticated;
grant select, delete on push_inscricoes to authenticated;

-- O aparelho passa a avisar quem está logado nele agora.
create function inscrever_aviso(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  insert into push_inscricoes (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
revoke all on function inscrever_aviso(text, text, text) from public, anon;
grant execute on function inscrever_aviso(text, text, text) to authenticated;

-- O que avisar em um dia (horário de Fortaleza). Atrasados repetem só de 7 em 7 dias.
create function avisos_do_dia(hoje date) returns table (user_id uuid, chave text, titulo text, corpo text)
language sql stable security definer set search_path = public as $$
  select m.user_id, 'escala-' || e.id::text,
    case when (e.inicio at time zone 'America/Fortaleza')::date = hoje then 'Hoje você está na escala' else 'Amanhã você está na escala' end,
    left(e.nome || ' · ' || to_char(e.inicio at time zone 'America/Fortaleza', 'HH24:MI') || ' · ' || string_agg(distinct s.funcao, ', '), 180)
  from eventos e join escalas s on s.evento_id = e.id join membros m on m.id = s.membro_id and m.ativo and m.user_id is not null
  where (e.inicio at time zone 'America/Fortaleza')::date in (hoje, hoje + 1)
  group by m.user_id, e.id
  union all
  select m.user_id, lower(q.tipo) || '-' || q.ministerio_id::text, q.tipo || ' de equipamento',
    left(string_agg(q.nome, ', ' order by q.nome), 180)
  from (
    select ministerio_id, nome, 'Limpeza' as tipo, coalesce(ultima_limpeza, (criado_em at time zone 'America/Fortaleza')::date) + limpeza_cada_dias as vence
      from equipamentos where limpeza_cada_dias is not null and situacao <> 'baixado'
    union all
    select ministerio_id, nome, 'Manutenção', coalesce(ultima_manutencao, data_compra) + manutencao_cada_dias
      from equipamentos where manutencao_cada_dias is not null and situacao <> 'baixado'
  ) q join membros m on m.ministerio_id = q.ministerio_id and m.ativo and m.user_id is not null and m.papel in ('admin', 'editor')
  where q.vence <= hoje and (hoje - q.vence) % 7 = 0
  group by m.user_id, q.ministerio_id, q.tipo
$$;
revoke all on function avisos_do_dia(date) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function avisos_do_dia(date) to service_role;
    grant all on push_inscricoes, push_config, push_enviados to service_role;
  end if;
end $$;
notify pgrst, 'reload schema';
