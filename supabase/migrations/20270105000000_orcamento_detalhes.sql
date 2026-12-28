-- Etapa 5: justificativa do projeto e, em cada item, parecido, observação e motivo. Só avança.
alter table orcamentos add column if not exists justificativa text check (justificativa is null or length(justificativa) <= 2000);
alter table orcamento_itens add column if not exists link_similar text check (link_similar is null or link_similar ~* '^https?://\S+$');
alter table orcamento_itens add column if not exists observacao text check (observacao is null or length(observacao) <= 500);
alter table orcamento_itens add column if not exists motivo text check (motivo is null or length(motivo) <= 500);
notify pgrst, 'reload schema';
