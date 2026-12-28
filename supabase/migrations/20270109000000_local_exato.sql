-- Lugar exato do item dentro do local (ex.: "Armário A, prateleira 2"). Só avança.
alter table equipamentos add column if not exists ponto text check (ponto is null or length(ponto) <= 80);
notify pgrst, 'reload schema';
