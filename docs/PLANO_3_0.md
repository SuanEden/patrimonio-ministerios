# Plano do Patrimônio 3.0

Sistema para organizar os ministérios da igreja: **equipamentos, orçamentos, membros, escalas e caixa**.

Sinais: ✅ já existe · 🔧 existe, precisa melhorar · 🆕 novo

## 1. Cargos

| Cargo | Vê | Pode mudar |
|---|---|---|
| **Pastor** (e quem ele escolher) | Todos os ministérios | Tudo. Só ele cria e apaga ministério |
| **Líder de ministério** | O ministério dele | Só o dele |
| **Liderado** | O ministério dele e um pouco dos outros | Nada, salvo permissão dada para uma função |

Ministérios iniciais: Louvor, Infantil, Jovens e Adolescentes, Mídia, Obreiros, Limpeza. O pastor pode acrescentar outros.

## 2. Equipamentos

- 🆕 Regra: acima de um valor definido, é obrigatório patrimoniar (etiqueta e foto)
- ✅ Foto, estado de conservação, observação, categorias, local na igreja
- ✅ Itens vinculados (TV + controle)
- ✅ Anexar documentos · 🔧 incluir o tipo "termo de doação"
- 🔧 Mostrar a data em que foi adicionado
- 🆕 Doado por quem
- 🔧 Manutenção a cada X tempo, com lembrete · 🆕 limpeza separada da manutenção
- 🔧 Empréstimo: pedir, aprovar e devolver (já existe entre ministérios)
- 🆕 Foto obrigatória antes de emprestar · 🆕 repassar para outra pessoa
- 🆕 Nomes prontos para escolher (Microfone, Cabo HDMI…), para não haver um nome para cada gosto
- ✅ Relatório · 🆕 com gráficos

## 3. Orçamentos

- ✅ Separados por projeto, com item, quantidade, valor e **total**
- ✅ Link de onde comprar · 🆕 link de um parecido
- 🆕 Observação em cada item
- ✅ Lista pronta para mandar no WhatsApp
- 🔧 Relatório bonito, com cara profissional

## 4. Membros e escalas

- ✅ Membros em cada ministério, com função
- 🆕 Permissões por função (ex.: quem cuida do áudio pode editar os equipamentos de áudio)
- 🆕 Organograma do ministério
- 🆕 Eventos e escalas: quem participa de cada evento
- 🆕 Cada pessoa vê os eventos em que está
- 🆕 Mensagem da escala pronta para o grupo
- 🆕 Gráfico de quem serviu mais e quem serviu pouco

## 5. Caixa do ministério (🆕)

- Quanto tem, o que entrou e o que foi gasto
- Comprovante em cada gasto
- Repasse
- Recomendação: lançamento não se apaga; erro se corrige com um lançamento de acerto, para a conta sempre fechar

## 6. Aparência

- Ícones e menu lateral com subpastas, como no NEXO Bank
- Celular mais simples: só o que se usa no dia a dia
- Gráficos fáceis de entender e polimento em tudo

## 7. "Fazer do zero"

Telas e organização serão refeitas, mantendo o que já funciona. **Os dados cadastrados ficam.** Nada é apagado sem você confirmar.

## 8. Limites (para não ter surpresa)

- WhatsApp: o site monta a mensagem e abre o WhatsApp; quem toca em enviar é a pessoa.
- Lembretes aparecem dentro do app e, desde a 4.0.0, também como aviso no celular (Mais → Avisos no celular), às 8h.
- O plano gratuito do Supabase tem limite de espaço para fotos e documentos e pausa quando fica sem uso.
- Mudanças no banco: eu preparo o arquivo e você roda no Supabase, como da outra vez.

## 9. Ordem de construção

1. **Base:** cargos, ministérios, entrada no site, menu novo
2. **Equipamentos** completos
3. **Membros, eventos e escalas**
4. **Caixa**
5. **Orçamentos, relatórios e gráficos**

Em cada etapa: mostro as telas, você aprova, eu construo e testo, e só publico quando você mandar.

## 10. Decisões (aprovadas em 27/12/2026)

| # | Pergunta | Decisão |
|---|---|---|
| 1 | Como é o e-mail oficial? | Um por ministério, que entra como líder e cadastra os liderados. O pastor usa o dele |
| 2 | Como entrar? | E-mail e senha (só e-mails já cadastrados) |
| 3 | O que o liderado vê dos outros? | Pede; o líder libera. Vê nome, categoria e se está disponível |
| 4 | A partir de que valor patrimoniar? | R$ 100, podendo mudar depois |
| 5 | Quem vê o caixa? | Pastor e líder daquele ministério |
| 6 | "Repassar" o caixa é o quê? | Transferir dinheiro de um ministério para outro, registrado nos dois |
| 7 | Quem passa equipamento de um ministério a outro? | Um líder pede, o líder dono libera; o pastor pode tudo |
