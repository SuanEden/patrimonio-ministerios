-- Lista de nomes do evento, convidado com aprovação do líder e grupos de WhatsApp por ministério. Só avança.
alter table eventos
  add column if not exists local text check (local is null or length(local) <= 120),
  add column if not exists endereco text check (endereco is null or length(endereco) <= 200),
  add column if not exists saida text check (saida is null or length(saida) <= 20),
  add column if not exists abertura text check (abertura is null or length(abertura) <= 20),
  add column if not exists retorno text check (retorno is null or length(retorno) <= 20),
  add column if not exists valor_centavos integer check (valor_centavos is null or valor_centavos between 1 and 100000000),
  add column if not exists vagas integer check (vagas is null or vagas between 1 and 2000),
  add column if not exists turma text check (turma is null or turma in ('Jovens', 'Adolescentes', 'Todos')),
  add column if not exists enviado_em timestamptz;

-- Quem só participa ou é convidado não tem cadastro: fica apenas o nome neste evento.
create table if not exists evento_nomes (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references eventos(id) on delete cascade,
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  tipo text not null default 'lista' check (tipo in ('lista', 'convidado')),
  nome text not null check (length(trim(nome)) between 1 and 80),
  instrumento text check (instrumento is null or length(instrumento) <= 60),
  telefone text check (telefone is null or length(telefone) <= 30),
  estado text not null default 'ok' check (estado in ('ok', 'aguardando')),
  pago boolean not null default false,
  pedido_por text,
  criado_em timestamptz not null default clock_timestamp(),
  saiu_em timestamptz
);
create index if not exists evento_nomes_evento on evento_nomes (evento_id, criado_em);

create or replace function checar_nome_evento() returns trigger
language plpgsql security definer set search_path = public as $$
declare lider boolean;
begin
  if not exists (select 1 from eventos where id = new.evento_id and ministerio_id = new.ministerio_id) then
    raise exception 'Evento de outro ministério.';
  end if;
  if auth.uid() is null then return new; end if;
  lider := pode_gerir_papel(new.ministerio_id, 'editor');
  if tg_op = 'INSERT' then
    new.criado_em := clock_timestamp();
    new.pedido_por := coalesce((select nome from membros where ministerio_id = new.ministerio_id and user_id = auth.uid() limit 1),
      (select nome from pastores where user_id = auth.uid()));
    if new.tipo = 'convidado' and not lider then new.estado := 'aguardando'; end if;
  elsif not lider and (new.estado, new.tipo, new.evento_id) is distinct from (old.estado, old.tipo, old.evento_id) then
    raise exception 'Só o líder aprova convidado.';
  end if;
  return new;
end $$;
drop trigger if exists evento_nomes_checar on evento_nomes;
create trigger evento_nomes_checar before insert or update on evento_nomes for each row execute function checar_nome_evento();

alter table evento_nomes enable row level security;
drop policy if exists en_ler on evento_nomes;
create policy en_ler on evento_nomes for select using (pode_ler(ministerio_id));
drop policy if exists en_mudar on evento_nomes;
create policy en_mudar on evento_nomes for all
  using (pode_editar(ministerio_id) or tem_permissao(ministerio_id, 'escalas') or pode_gerir_papel(ministerio_id, 'editor'))
  with check (pode_editar(ministerio_id) or tem_permissao(ministerio_id, 'escalas') or pode_gerir_papel(ministerio_id, 'editor'));
-- Qualquer pessoa do ministério pede um convidado; entra como "aguardando".
drop policy if exists en_convidar on evento_nomes;
create policy en_convidar on evento_nomes for insert with check (tipo = 'convidado' and pode_ler(ministerio_id));

create table if not exists grupos (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 60),
  link text not null check (link ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]+')
);
alter table grupos enable row level security;
drop policy if exists grupos_ler on grupos;
create policy grupos_ler on grupos for select using (pode_ler(ministerio_id));
drop policy if exists grupos_mudar on grupos;
create policy grupos_mudar on grupos for all
  using (pode_editar(ministerio_id) or pode_gerir_papel(ministerio_id, 'editor'))
  with check (pode_editar(ministerio_id) or pode_gerir_papel(ministerio_id, 'editor'));

grant select, insert, update, delete on evento_nomes, grupos to authenticated;
revoke all on evento_nomes, grupos from anon;
notify pgrst, 'reload schema';
