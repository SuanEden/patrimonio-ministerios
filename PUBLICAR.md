# Publicar a versão "Ministérios"

Fazer nesta ordem, num horário sem culto.

1. **SQL** – no Supabase, SQL Editor, colar todo o arquivo `supabase/ATUALIZACAO.sql` e rodar.
2. **Funções** – atualizar a função `avisos` (nome e endereço novos).
3. **Nome do repositório** – no GitHub, Settings → General, renomear `patrimonio-ministerios` para `ministerios`.
4. **Publicar** – juntar o branch na `main` e rodar o fluxo "Publicar". Conferir `https://suaneden.github.io/ministerios/`.
5. **Supabase** – Authentication → URL Configuration: trocar o endereço antigo pelo novo.
6. **Endereço antigo** – criar um repositório novo chamado `patrimonio-ministerios`, com os três arquivos da pasta `redirecionamento/`, e ligar o Pages (branch `main`, pasta raiz). Testar uma etiqueta impressa com a câmera do celular.
7. **Avisar a equipe** – quem instalou o app instala de novo pelo endereço novo e liga os avisos outra vez.
