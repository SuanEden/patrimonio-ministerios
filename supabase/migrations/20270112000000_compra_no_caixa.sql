-- Liga o item do orçamento ao gasto lançado no caixa, para não lançar duas vezes. Só avança.
alter table orcamento_itens add column if not exists caixa_id uuid references caixa_lancamentos(id) on delete set null;
grant update (caixa_id) on orcamento_itens to authenticated;
notify pgrst, 'reload schema';
