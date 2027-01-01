-- Histórico legível de cargos, liderança geral, convidados e datas de evento. Quem grava são os gatilhos. Só avança.
create table if not exists mudancas (
  id bigint generated always as identity primary key,
  ministerio_id uuid, -- vazio = vale para a igreja; sem chave estrangeira para o histórico sobreviver
  texto text not null,
  autor text,
  criado_em timestamptz not null default clock_timestamp()
);
create index if not exists mudancas_data on mudancas (criado_em desc);
alter table mudancas enable row level security;
drop policy if exists mudancas_ler on mudancas;
create policy mudancas_ler on mudancas for select
  using (e_pastor() or (ministerio_id is not null and pode_editar(ministerio_id)));
grant select on mudancas to authenticated;
revoke all on mudancas from anon;

create or replace function anotar(m uuid, t text) returns void
language sql security definer set search_path = public as $$
  insert into mudancas (ministerio_id, texto, autor) values (m, t, coalesce(
    (select nome from pastores where user_id = auth.uid()),
    (select nome from membros where user_id = auth.uid() and (m is null or ministerio_id = m) limit 1)))
$$;

create or replace function nome_cargo(p papel_membro) returns text
language sql immutable as $$ select case p when 'admin' then 'líder' when 'editor' then 'coordenador' else 'liderado' end $$;

create or replace function anotar_membro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform anotar(new.ministerio_id, new.nome || ' entrou como ' || nome_cargo(new.papel));
  elsif tg_op = 'DELETE' then perform anotar(old.ministerio_id, old.nome || ' saiu do ministério');
  else
    if new.papel is distinct from old.papel then perform anotar(new.ministerio_id, new.nome || ': de ' || nome_cargo(old.papel) || ' para ' || nome_cargo(new.papel)); end if;
    if new.coordena is distinct from old.coordena then perform anotar(new.ministerio_id, new.nome || case when new.coordena then ' também é coordenador' else ' deixou de coordenar' end); end if;
    if new.ativo is distinct from old.ativo then perform anotar(new.ministerio_id, new.nome || case when new.ativo then ' foi reativado' else ' foi desativado' end); end if;
  end if;
  return null;
end $$;
drop trigger if exists membros_mudancas on membros;
create trigger membros_mudancas after insert or update or delete on membros for each row execute function anotar_membro();

create or replace function anotar_tesoureiro() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select nome, ministerio_id into m from membros where id = case when tg_op = 'DELETE' then old.membro_id else new.membro_id end;
  if found then perform anotar(m.ministerio_id, m.nome || case when tg_op = 'DELETE' then ' deixou de ser tesoureiro' else ' virou tesoureiro' end); end if;
  return null;
end $$;
drop trigger if exists tesoureiros_mudancas on tesoureiros_ministeriais;
create trigger tesoureiros_mudancas after insert or delete on tesoureiros_ministeriais for each row execute function anotar_tesoureiro();

create or replace function anotar_tesoureiro_geral() returns trigger
language plpgsql security definer set search_path = public as $$
declare n text; u uuid := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
begin
  select coalesce((select nome from pastores where user_id = u), (select nome from membros where user_id = u limit 1), 'Alguém') into n;
  perform anotar(null, n || case when tg_op = 'DELETE' then ' deixou de ser tesoureiro geral' else ' virou tesoureiro geral' end);
  return null;
end $$;
drop trigger if exists tesoureiros_gerais_mudancas on tesoureiros_gerais;
create trigger tesoureiros_gerais_mudancas after insert or delete on tesoureiros_gerais for each row execute function anotar_tesoureiro_geral();

create or replace function anotar_lideranca() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then perform anotar(null, old.nome || ' deixou o cargo geral de ' || case old.cargo when 'pastor' then 'pastor' else 'coordenador geral' end);
  elsif tg_op = 'INSERT' or new.cargo is distinct from old.cargo then
    perform anotar(null, new.nome || ' recebeu o cargo de ' || case new.cargo when 'pastor' then 'pastor' else 'coordenador geral' end);
  end if;
  return null;
end $$;
drop trigger if exists pastores_mudancas on pastores;
create trigger pastores_mudancas after insert or update or delete on pastores for each row execute function anotar_lideranca();

create or replace function anotar_convidado() returns trigger
language plpgsql security definer set search_path = public as $$
declare e text;
begin
  if new.tipo <> 'convidado' then return null; end if;
  select nome into e from eventos where id = new.evento_id;
  if tg_op = 'INSERT' then perform anotar(new.ministerio_id, 'Convidado ' || new.nome || case when new.estado = 'ok' then ' colocado' else ' pedido' end || ' em ' || e);
  elsif old.estado = 'aguardando' and new.estado = 'ok' then perform anotar(new.ministerio_id, 'Convidado ' || new.nome || ' aprovado em ' || e);
  elsif old.saiu_em is null and new.saiu_em is not null then
    perform anotar(new.ministerio_id, 'Convidado ' || new.nome || case when old.estado = 'aguardando' then ' recusado' else ' retirado' end || ' em ' || e);
  end if;
  return null;
end $$;
drop trigger if exists evento_nomes_mudancas on evento_nomes;
create trigger evento_nomes_mudancas after insert or update on evento_nomes for each row execute function anotar_convidado();

create or replace function anotar_data() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.inicio is distinct from old.inicio then
    perform anotar(new.ministerio_id, new.nome || ': data mudou de ' || to_char(old.inicio at time zone 'America/Fortaleza', 'DD/MM HH24:MI') || ' para ' || to_char(new.inicio at time zone 'America/Fortaleza', 'DD/MM HH24:MI'));
  end if;
  return null;
end $$;
drop trigger if exists eventos_mudancas on eventos;
create trigger eventos_mudancas after update on eventos for each row execute function anotar_data();

revoke all on function anotar(uuid, text), anotar_membro(), anotar_tesoureiro(), anotar_tesoureiro_geral(), anotar_lideranca(), anotar_convidado(), anotar_data() from public, anon, authenticated;
notify pgrst, 'reload schema';
