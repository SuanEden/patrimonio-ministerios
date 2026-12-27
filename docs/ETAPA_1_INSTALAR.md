# Instalar a etapa 1 (cargos e entrada com senha)

Faça antes de publicar a versão 3.0.0. A versão que está no ar continua funcionando depois do passo 1.

1. **Banco:** no Supabase, SQL Editor, rode `supabase/migrations/20261227000000_cargos.sql` (uma vez).
2. **Primeiro pastor:** no mesmo lugar, trocando o nome e o e-mail:

   ```sql
   insert into pastores (user_id, nome, email)
   select id, 'Nome do pastor', email from auth.users where lower(email) = lower('email@exemplo.test');
   ```

3. **Senha inicial (opcional):** em Edge Functions, crie pelo editor a função `adicionar-pessoa`
   com o conteúdo de `supabase/functions/adicionar-pessoa/index.ts` e publique.
   Sem ela, o líder cadastra a pessoa, mas a conta precisa ser convidada no Supabase.
4. Mantenha o cadastro aberto **desligado** (Authentication).

Cargos no banco: `admin` = Líder, `editor` = Liderado que edita, `leitor` = Liderado.
