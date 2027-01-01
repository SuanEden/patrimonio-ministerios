-- Rotinas de cada ministério: conferência, compras, validades, visitas e ocorrências. Só avança.
create table if not exists registros (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  tipo text not null check (tipo in ('conferencia', 'compra', 'validade', 'visita', 'ocorrencia', 'aviso')),
  texto text not null check (length(trim(texto)) between 1 and 500),
  detalhe text check (detalhe is null or length(detalhe) <= 200),
  data date,
  feito_em date,
  autor text,
  criado_em timestamptz not null default clock_timestamp()
);
create index if not exists registros_ministerio on registros (ministerio_id, tipo, criado_em);

create or replace function registro_autor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.autor := coalesce((select nome from membros where ministerio_id = new.ministerio_id and user_id = auth.uid() limit 1),
    (select nome from pastores where user_id = auth.uid()));
  return new;
end $$;
drop trigger if exists registros_autor on registros;
create trigger registros_autor before insert on registros for each row execute function registro_autor();

alter table registros enable row level security;
drop policy if exists registros_ler on registros;
-- Ocorrência do culto: só a liderança lê.
create policy registros_ler on registros for select
  using (case when tipo = 'ocorrencia' then pode_editar(ministerio_id) else pode_ler(ministerio_id) end);
drop policy if exists registros_mudar on registros;
create policy registros_mudar on registros for all
  using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
-- Quem está no culto anota a ocorrência; qualquer pessoa da equipe acrescenta item de compra.
drop policy if exists registros_anotar on registros;
create policy registros_anotar on registros for insert
  with check (tipo in ('ocorrencia', 'compra') and pode_ler(ministerio_id));
grant select, insert, update, delete on registros to authenticated;
revoke all on registros from anon;

-- Marcar como feito é de qualquer pessoa da equipe; o texto continua só com quem cuida.
create or replace function marcar_registro(p_id uuid, p_dia date) returns void
language plpgsql security definer set search_path = public as $$
begin
  update registros set feito_em = p_dia
  where id = p_id and tipo in ('conferencia', 'compra') and pode_ler(ministerio_id);
  if not found then raise exception 'Sem permissão para marcar.'; end if;
end $$;

-- O Financeiro vê quem ficou escalado para recolher o dízimo, para registrar o valor no caixa.
create or replace function recolhimentos() returns table (inicio timestamptz, evento text, nomes text)
language sql stable security definer set search_path = public as $$
  select e.inicio, e.nome, string_agg(m.nome, ', ' order by m.nome)
  from escalas s join eventos e on e.id = s.evento_id join membros m on m.id = s.membro_id
  where s.funcao in ('Recolhimento de dízimo', 'Dízimos')
    and e.inicio between now() - interval '45 days' and now() + interval '1 day'
    and (e_pastor()
      or exists (select 1 from tesoureiros_gerais where user_id = auth.uid())
      or exists (select 1 from membros x join ministerios n on n.id = x.ministerio_id
                 where x.user_id = auth.uid() and x.ativo and n.nome ilike '%financeiro%'))
  group by e.id, e.inicio, e.nome
  order by e.inicio desc
$$;
revoke all on function marcar_registro(uuid, date), recolhimentos() from public;
grant execute on function marcar_registro(uuid, date), recolhimentos() to authenticated;
notify pgrst, 'reload schema';
