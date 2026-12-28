-- Item disponível pode estar guardado ou em uso no próprio lugar (ex.: TV instalada). Só avança.
alter table equipamentos add column if not exists no_uso boolean not null default false;
notify pgrst, 'reload schema';
