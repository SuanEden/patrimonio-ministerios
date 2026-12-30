-- Anotação curta do que fazer em cada manutenção programada.
alter table equipamentos add column if not exists manutencao_o_que text check (manutencao_o_que is null or length(manutencao_o_que) <= 200);
notify pgrst, 'reload schema';
