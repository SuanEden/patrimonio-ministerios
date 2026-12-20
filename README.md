# Patrimônio 2.0 (multi-ministério)

Controle de equipamentos dos ministérios da igreja: etiquetas QR, estoque, retirada e devolução,
orçamentos de projetos e membros com papéis. Sucessor do
[patrimonio-midia-igreja](https://github.com/SuanEden/patrimonio-midia-igreja) (1.x, Apps Script + planilha).

## Estado

Etapa 0 (base) em desenvolvimento: banco com regras de acesso por ministério, leitor de etiquetas,
login por link no e-mail e estrutura das telas. As telas de estoque, QR, orçamentos e membros vêm nas
próximas etapas. Nada publicado ainda.

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha com URL e chave anon do Supabase
npm run dev
```

## Configurar o Supabase (uma vez)

1. Crie o projeto no [Supabase](https://supabase.com) (plano gratuito atende).
2. Aplique as migrações em ordem, pelo SQL Editor ou pela CLI (`supabase db push`):
   `supabase/migrations/*.sql`.
3. Em Authentication → Sign In / Providers, **desative "Allow new users to sign up"**. Novos membros entram por
   convite (Authentication → Users → Invite) e são cadastrados no ministério pelo administrador com o mesmo e-mail.
4. Em Authentication → URL Configuration, adicione o endereço do app (local e GitHub Pages) em Redirect URLs.
5. Copie URL e chave `anon` para `.env.local` (e para os segredos do deploy quando ele existir).
   Nunca use a chave `service_role` no frontend.

## Testes

`npm test` roda os testes do leitor de etiquetas e os testes do banco: as migrações reais são aplicadas num
Postgres em memória (PGlite) e as regras de acesso são verificadas com usuários fictícios
(isolamento entre ministérios, papéis, etiquetas, anexos, movimentações e orçamentos).
O armazenamento de fotos (`20261220000100_fotos.sql`) depende do Supabase e é verificado no projeto real.

## Modelo de dados

| Tabela | Para quê |
| --- | --- |
| `ministerios` | Nome, sigla das etiquetas (MID, LOU…), cor |
| `membros` | Pessoas de cada ministério, função e papel (admin, editor, leitor) |
| `equipamentos` | Patrimônio (com etiqueta, unitário) ou consumível (com quantidade); pode estar anexado a um kit |
| `movimentacoes` | Retirada, devolução, manutenção, entrada e saída; atualizam a situação e o estoque |
| `orcamentos`, `orcamento_itens`, `orcamento_membros` | Projeto ou evento, itens do estoque ou a comprar, equipe |
