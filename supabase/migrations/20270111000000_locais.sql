-- Locais prontos de cada ministério, editáveis. Só avança.
create table if not exists locais (
  id uuid primary key default gen_random_uuid(),
  ministerio_id uuid not null references ministerios(id) on delete cascade,
  nome text not null check (nome = btrim(nome) and length(nome) between 1 and 80),
  criado_em timestamptz not null default now()
);
create unique index if not exists locais_nome_unico on locais (ministerio_id, lower(nome));

alter table locais enable row level security;
drop policy if exists locais_ler on locais;
create policy locais_ler on locais for select using (pode_ler(ministerio_id));
drop policy if exists locais_criar on locais;
create policy locais_criar on locais for insert with check (pode_editar(ministerio_id));
drop policy if exists locais_mudar on locais;
create policy locais_mudar on locais for update using (pode_editar(ministerio_id)) with check (pode_editar(ministerio_id));
drop policy if exists locais_tirar on locais;
create policy locais_tirar on locais for delete using (pode_editar(ministerio_id));
grant select, insert, delete on locais to authenticated;
grant update (nome) on locais to authenticated;

-- Trocar o nome de um local troca também nos itens que estão nele.
create or replace function locais_renomear() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.nome <> old.nome then
    update equipamentos set local = new.nome where ministerio_id = new.ministerio_id and local = old.nome;
  end if;
  return new;
end $$;
drop trigger if exists locais_renomear on locais;
create trigger locais_renomear after update of nome on locais for each row execute function locais_renomear();

-- A lista começa com os locais que os itens já usam.
insert into locais (ministerio_id, nome)
select distinct on (ministerio_id, lower(btrim(local))) ministerio_id, btrim(local) from equipamentos
where local is not null and length(btrim(local)) between 1 and 80
order by ministerio_id, lower(btrim(local)), btrim(local)
on conflict do nothing;

notify pgrst, 'reload schema';
