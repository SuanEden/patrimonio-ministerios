-- Itens de orçamento separados em pastas (ex.: Periféricos, Pilhas). Só avança.
alter table orcamento_itens add column if not exists grupo text check (grupo is null or length(grupo) <= 60);
