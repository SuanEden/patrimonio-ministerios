# Patrimônio 2.0 — instruções para agentes

Siga o Padrão Mestre de Desenvolvimento SUAN 2.0 vigente (começar por AI-BOOT-001) e este arquivo.

- Stack: React + TypeScript + Vite (PWA) no GitHub Pages; Supabase (Postgres, Auth, Storage).
- Multi-ministério desde a base: toda tabela de domínio tem `ministerio_id`; o isolamento é feito por RLS
  em `supabase/migrations`. Nunca confiar só no frontend para permissão.
- Papéis: admin (tudo + membros), editor (cadastra, movimenta, orça), leitor (consulta e escaneia).
- Migrações são só de avanço: nova mudança = novo arquivo em `supabase/migrations`. Não editar migração já aplicada.
- Etiquetas: `SIGLA-NNNN`. Os links impressos do sistema 1.x (`?patrimonio=MID-XXXX`) precisam continuar funcionando
  (`src/lib/etiqueta.ts`).
- Identidade azul-marinho e dourado (escolhida em 29/12/2026) (`src/index.css`): tokens únicos, controles de 44 px, campos de 16 px, celular com barra
  inferior e computador com menu lateral (> 760 px).
- Antes de reformular telas, mostrar exemplos visuais (seção 19.2 do Padrão Mestre).
- Comandos: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Testes usam só dados fictícios.
- Não usar dados reais em testes, não publicar sem autorização, não commitar `.env.local` nem chaves `service_role`.
- Estados de entrega conforme DONE-001: implementado, testado, homologado, integrado, publicado, verificado.
