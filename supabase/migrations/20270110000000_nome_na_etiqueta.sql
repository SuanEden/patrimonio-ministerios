-- Nome que sai no topo das etiquetas (unidade da igreja). Só avança.
alter table ajustes add column if not exists nome_etiqueta text check (nome_etiqueta is null or length(nome_etiqueta) <= 30);
notify pgrst, 'reload schema';
