# Planejamento

**Planejamento fechado.** Implementar só quando o usuário autorizar; uma publicação só, para evitar remendos.

## 1. Cargos — FECHADO

### Ordem de poder
1. Pastor
2. Lideranças: líderes de ministério; Coordenador Geral (ministério à parte, líder dos coordenadores); Tesoureiro Geral (ministério à parte, líder dos tesoureiros)
3. Cargos internos de cada ministério: Coordenador, Tesoureiro, Liderado

### Quem faz o quê
| Cargo | Alcance | Poder | Caixa | Nomeado por |
|---|---|---|---|---|
| Pastor | igreja | tudo | todos | como hoje |
| Coordenador Geral | igreja | controle total (TI do sistema) | todos | como hoje |
| Tesoureiro Geral | igreja | financeiro; nomeia e muda os tesoureiros | todos | Pastor, Coordenador Geral |
| Líder | ministério | tudo no ministério | do ministério | liderança geral |
| Coordenador | ministério | ajuda o líder; muda só liderados | do ministério | Líder, Coordenador Geral |
| Tesoureiro | ministério | só o caixa | do ministério | Líder, Tesoureiro Geral, Coordenador Geral, Pastor |
| Liderado | ministério | quem não tem cargo | nenhum | — |

### Regras
- Uma pessoa pode ter 2 ou mais cargos; os poderes se somam e vale a proteção do mais alto
- Várias pessoas podem ter o mesmo cargo (Jovens e Adolescentes é um ministério só, com 4 líderes)
- Mesmo nível não muda um ao outro
- Coordenador Geral, Pastor e Líder podem dar cargo a si mesmos (só os que já podem dar a outros)
- Sem coordenador ou tesoureiro, os líderes assumem o cargo
- Na tela, os cargos são caixinhas de marcar

## 2. Ministérios específicos — FECHADO
Regra geral: só é cadastrado quem faz parte do ministério (líderes, equipe e apoio, como liderados). Quem é atendido (ex.: as crianças) não tem cadastro.
Ao planejar cada ministério, sempre sugerir ideias possíveis.

- [ ] Música: músicos podem colocar um convidado
  - Convidado entra só na escala do dia (nome, instrumento e número de telefone), sem cadastro nem acesso ao sistema
  - Um líder precisa aprovar; até lá aparece como "aguardando"
  - Desenho aprovado: músico envia, líder aprova ou recusa, aparece como "Convidado" com WhatsApp e Ligar
- [x] Música/Louvor: lista de conferência dos microfones antes do culto
- [x] Juventude (Jovens e Adolescentes): sem regra especial; um ministério só, mas pode ter dois eventos no mesmo dia, em horas e locais diferentes
  - Inscrição em evento só com o número de vagas ocupadas, sem cadastrar quem participa
  - Cada evento leva a etiqueta Jovens, Adolescentes ou Todos
  - Uma escala por evento; avisar se a pessoa estiver em dois no mesmo horário (sugestão, confirmar)
- [x] Infantil: cadastra só a equipe; as crianças não são cadastradas
- [x] Cozinha: escala por evento; lista de compras ligada ao caixa; estoque de mantimentos com validade
- [x] Zeladoria (antes "Limpeza"): escala por dia e área; lista de tarefas; estoque de produtos com aviso de acabando
- [x] Obreiros: 3 escalas — Portaria frente, Portaria lateral e Recolhimento de dízimo
  - Obreiros só recolhem; o Financeiro registra o valor do dízimo (e vê quem estava escalado)
  - Ocorrências do culto, visíveis só para a liderança; sem contagem de presença
- [x] Financeiro: é o ministério do Tesoureiro Geral (ele é o líder; os membros são os tesoureiros; vê o caixa de todos)
- [x] Coordenação: ministério do Coordenador Geral; os membros são os coordenadores; sem regra especial
- [x] Família: agenda de encontros (casais, pais e filhos); agenda de visitas; inscrição em evento só com vagas ocupadas, sem cadastro
- [x] Mídia: escala por posto; conferência antes do culto com a internet (microfones são do Louvor, não da Mídia); sem pedidos de arte

### Lista de evento — modelo APROVADO (sem nomes reais no repositório)
- Campos: título, dia, local, endereço, saída, abertura, retorno, valor, vagas, observação; só o preenchido vai para a mensagem
- Avisar nome possivelmente repetido; numerar sozinho; contar vagas
- Vagas e valor desligados por padrão (a maioria dos eventos não tem)
- Com limite: a mensagem mostra os números até o total, com os vagos em branco; sem limite: só os nomes
- Mensagem no formato do WhatsApp (*negrito*, _itálico_); numerar como "1- " para o WhatsApp não mexer
- Com endereço, a mensagem leva um link para abrir no mapa
- Colocar pessoa só pelo nome, sem número e sem cargo
- Colocar várias pessoas de uma vez, colando uma lista
- Área que mostra quem entrou e quem saiu da lista
- Gerar a mensagem da escala, com texto melhorado, e facilitar o envio nos grupos

## Eventos fixos (a agenda cria sozinha; dá para mudar cada um)
- 1º domingo do mês: Missões
- 2º domingo: Família
- 3º domingo: Santa Ceia
- 4º domingo: Juventude ou Celebração (pode mudar)
- Segunda: Oração, só um obreiro na portaria
- Quinta: Culto de Ensino
- Horários: domingo 18h; segunda e quinta 19h30
- 5º domingo: Culto Especial (o nome de cada um é definido na hora)

## Escala, lista e grupos do WhatsApp
- A escala também gera mensagem formatada, como a lista de evento
- Na lista/escala, dá para selecionar pessoas do ministério (marcar), além de digitar ou colar
- Cada ministério guarda o link do(s) seu(s) grupo(s); sem link, o sistema pede na hora de enviar
- Mais de um grupo: escolher um ou vários (Juventude: Jovens e Adolescentes)
- Limite do WhatsApp: o link do grupo não aceita texto pronto. O botão copia a mensagem e abre o grupo; a pessoa cola e envia
- Os links dos grupos ficam só no banco, nunca no repositório

## Escala do evento da Juventude (4º domingo) — desenho APROVADO
- Saudação: 2 (1ª e 2ª), uma pessoa em cada
- Dízimos: 4 (o Financeiro registra o valor)
- Recepção: 6
- Venda: 6
- Organização da igreja: 4, com dia e horário próprios para arrumar
- A mesma pessoa pode ter 2 postos; o sistema só informa, não bloqueia

## 3. Telas — A PLANEJAR
- [ ] "Cargos e funções" em Membros (há um exemplo enviado)
- [ ] Organograma igual à ordem de poder
- [ ] Botão "Ligar" (membros e convidados) pelo WhatsApp: o link abre a conversa e a pessoa toca no telefone
- [ ] Novidades só com as mais recentes
- [x] Início: minha próxima escala; próximos eventos; "esperando você" (aprovações); atalhos do cargo; equipamentos só para quem cuida
- [ ] Busca única (item, pessoa, evento)
- [ ] Caixa e Orçamentos no visual novo
- [x] Novo nome: "Ministérios"
- [x] Novo link: suaneden.github.io/ministerios/ (trocar junto com a implementação, avisando todos; conferir o endereço no Supabase)

## 4. Dia a dia — FECHADO
- [x] Confirmar presença na escala ("Vou" / "Não posso"); o líder vê quem falta
- [x] Avisos por ministério: aparecem no Início e saem prontos para o WhatsApp
- [x] Primeiro acesso guiado, conforme o cargo

## 5. Segurança — FECHADO
- [x] Cópia de segurança: o Coordenador Geral baixa os dados
- [x] Troca de pastor passo a passo
- [x] Histórico de mudanças: cargos e aprovações de convidado, com data
- Na implementação: organizar o código do visual e testar as telas

## Sugestões — TODAS APROVADAS
- [x] Tela "Cargos e funções"
- [x] Busca única (item, pessoa, evento)
- [x] Organograma pela ordem de poder
- [x] Novidades só com as mais recentes
- [x] Caixa e Orçamentos no visual novo
- [x] Marcar quem pagou na lista de evento (só a equipe vê; total para o Financeiro)
- [x] Lista de espera quando o evento lota
- [x] Aviso de pessoa em dois eventos no mesmo horário

## Ordem sugerida de implementação (uma publicação só)
1. Banco: cargos acumulados, tesoureiros, eventos fixos, convidados, histórico
2. Telas: Início, cargos, escalas e lista de evento, ministérios
3. Nome e link novos, testes, exemplos para aprovar, SQL e publicação

## Já pronto no branch, sem publicar (5.43.0)
Topo que muda conforme a aba e uma versão parcial do tesoureiro. Os SQL dos tesoureiros **não devem ser rodados**: serão refeitos conforme a seção 1.

## Andamento da implementação (nada publicado)
- [x] Cargos acumulados no banco e na ficha da pessoa (caixinhas); tesoureiros; líder ocupa cargo vago
- [x] Cargos: escolher vários já no cadastro; organograma pela ordem de poder; tela "Cargos e funções"; Financeiro e Coordenação (e os outros) nas sugestões de ministério
- [x] Eventos fixos, postos por ministério, confirmar presença, mensagem formatada
- [x] Convidado, lista de evento (pagamento, espera, quem entrou e saiu), grupos e "Ligar" pelo WhatsApp
- [x] Rotinas de cada ministério: conferência, compras (com lançamento no caixa), validade, visitas, ocorrências, recolhimento de dízimo (estoque com "acabando" já existe nos consumíveis)
- [x] Início, busca única, avisos, primeiro acesso, novidades só com as mais recentes
- [x] Histórico, cópia de segurança (sem as fotos e anexos), troca de pastor
- [ ] Nome e link novos, SQL e publicação
