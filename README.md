# Patrimônio 2.0 (multi-ministério)

Controle de equipamentos dos ministérios da igreja: etiquetas QR, estoque, retirada e devolução,
orçamentos de projetos e membros com papéis. Sucessor do
[patrimonio-midia-igreja](https://github.com/SuanEden/patrimonio-midia-igreja) (1.x, Apps Script + planilha).

## Estado

Etapas 0 a 3 implementadas e testadas (banco em PGlite, telas contra um Supabase simulado). Nada publicado ainda e nada de
Etapas 1–3 foi validado no Supabase real nem em celular real (câmera, impressão, iPhone).

Etapa 1: cadastro, edição e lista de equipamentos com filtros e busca global; kits (um nível); fotos;
documentos anexados (PDF ou imagem, até 5 MB) com nota fiscal, manual, garantia e laudo; garantia com aviso
(30 dias) no Início e na lista; estoque baixo para consumíveis; leitor de QR (câmera, foto ou digitação,
aceita os links `?patrimonio=MID-XXXX` já impressos); impressão de etiquetas QR.

Etapa 2: membros e papéis (admin/editor/leitor, nunca fica sem administrador); retirada e devolução com termo de
responsabilidade, foto de dano e estado de conservação; empréstimos em aberto e atrasos; histórico de alterações;
manutenção programada.

Etapa 3: reservas para eventos (sem sobreposição, máx. 60 dias); inventário por QR; orçamentos com itens do estoque,
equipe, anexos, impressão/PDF e texto para WhatsApp; relatórios em CSV; empréstimo entre ministérios (o outro ministério vê só
nome, etiqueta e categoria); importação de planilha CSV da versão 1.x (confere antes de gravar); cópia offline somente
leitura (apagada ao sair; sem fila de gravação); service worker que guarda só os arquivos do app.

Ainda não existe: aviso por WhatsApp/e-mail fora do app, gravação offline, publicação (o workflow
`.github/workflows/pages.yml` só roda manualmente).

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha com URL e chave anon do Supabase
npm run dev
```

## Configurar o Supabase (uma vez)

1. Crie o projeto no [Supabase](https://supabase.com) (plano gratuito atende).
2. Aplique as migrações em ordem, pelo SQL Editor ou pela CLI (`supabase db push`):
   `supabase/migrations/*.sql` (ordem dos prefixos 20261220, 20261221, 20261222, 20261223, 20261227, 20261228, 20261229, 20261230, 20261231, 20270101, 20270102, 20270103, 20270104, 20270105, 20270106).
3. Em Authentication → Sign In / Providers, **desative "Allow new users to sign up"**. Novos membros entram por
   convite (Authentication → Users → Invite) e são cadastrados no ministério pelo administrador com o mesmo e-mail.
4. Em Authentication → URL Configuration, adicione o endereço do app (local e GitHub Pages) em Redirect URLs.
5. Copie URL e chave `anon` para `.env.local` (e para os segredos do deploy quando ele existir).
   Nunca use a chave `service_role` no frontend.

## Testes

`npm test` roda os testes do leitor de etiquetas e os testes do banco: as migrações reais são aplicadas num
Postgres em memória (PGlite) e as regras de acesso são verificadas com usuários fictícios
(isolamento entre ministérios, papéis, etiquetas, anexos, movimentações e orçamentos).
Os arquivos de armazenamento (`*_fotos.sql` e `*_storage_documentos.sql`) dependem do Supabase e são verificados no projeto real.

## Modelo de dados

| Tabela | Para quê |
| --- | --- |
| `ministerios` | Nome, sigla das etiquetas (MID, LOU…), cor |
| `membros` | Pessoas de cada ministério, função e papel (admin, editor, leitor) |
| `equipamentos` | Patrimônio (com etiqueta, unitário) ou consumível (com quantidade); pode estar anexado a um kit; data da compra e fim da garantia |
| `documentos` | Notas fiscais, manuais, garantias e laudos anexados a um equipamento (arquivo no bucket privado `documentos`) |
| `movimentacoes` | Retirada, devolução, manutenção, entrada e saída; atualizam a situação e o estoque |
| `orcamentos`, `orcamento_itens`, `orcamento_membros` | Projeto ou evento, itens do estoque ou a comprar, equipe |
