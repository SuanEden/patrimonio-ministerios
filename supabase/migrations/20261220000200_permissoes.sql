-- Permissões da API para usuários logados. Não depende da opção
-- "Grant API access to new tables automatically" do painel.
-- Quem decide o que cada um vê são as políticas RLS; o papel anon não recebe nada.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;
