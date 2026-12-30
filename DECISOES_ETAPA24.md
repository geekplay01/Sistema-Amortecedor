# Etapa 24 — Excel da Pesquisa e módulo Validação (25/11/2026)

Pedido: (1) o Excel da Pesquisa de amortecedores com todos os dados, inclusive caixa e medidas da caixa, e o item selecionado no nome do arquivo;
(2) preparar o módulo **Validação** e a aba «Validar itens» em Desenvolvimento e Redesenvolvimento (primeiro Redesenvolvimento): desenho PERFECT
(com limpeza da máscara) × desenho do fornecedor, família do amortecedor, medidas lidas e nomeadas em inglês, aprovação e o F-008 em xlsx e pdf;
desenho aprovado sobe para Desenhos.

## Fatos levantados

- Excel da Pesquisa = o mesmo de Produtos (24 colunas), sem caixa, curso, Ø tubo, fixações nem NCM, e sem os itens de DES/R-D que a busca acha.
- Modelos F-008 em `bases_exemplo\VALIDATION`, um por família: Cartucho (10 medidas), Convencional (16), Estrutural (21), Semi-estrutural (14) e
  Semi-estrutural interferência (19). Cabine não tem modelo. Abas: «T. Validação - Validation test» (Nº, Note, OEM or Reference = F, Drawing or
  supplier = I, Tol.(+) = L, Tol.(−) = M, Ap = fórmula N, Improve = O; imagem da referência em S10:AJ34 e do fornecedor abaixo de A35;
  conclusão X em S50/S52), «Validation test - DampingForce», «Dados» (B9 código … B26 tipo), «Certificado», «Embalagem».
- Os PDFs de desenho não têm texto (imagem ou traço). O OCR do Windows (offline) leu mal («Lmax:553t3», «0189» por Ø189) e não leu cotas verticais.
- O Excel do PC gera PDF (COM). DES/R-D vêm só do servidor (somente leitura): o status da validação no servidor não muda pelo app.

## Decisões (grill, rodada 1)

| # | Tema | Decisão |
|---|---|---|
| Q1 | Colunas da Pesquisa | Caixa + «Medidas da caixa (C x L x A, mm)» em outra coluna; curso, comprimento do corpo, Ø tubo, fixações (com medidas), NCM, descrições em inglês e espanhol, nº Inmetro; abas «Aplicações» e «DES e R-D» |
| Q2 | Nome do arquivo | Na Pesquisa, o item selecionado (código buscado; montadora, modelo e ano) entra no nome; as outras telas seguem a etapa 17 |
| Q3 | Leitura das medidas | **API do Claude**: lê os dois desenhos e lista as medidas; não aprova nada, a aprovação é do usuário |
| Q4 | Desenho PERFECT | Enviado na hora; abre numa ferramenta de seleção para apagar (Delete) ou limpar a máscara |
| Q5 | Família | Os 5 modelos de `bases_exemplo\VALIDATION`, medidas da coluna B na ordem; linhas livres com nome digitado |
| Q6 | F-008 | Como a foto de referência do usuário: desenho PERFECT em «Drawing image and/or picture of OEM/Reference», do fornecedor em «Drawing image and/or Sample received»; PERFECT na coluna F, fornecedor na I; texto compara como texto |
| Q7 | Damping force | Entra no mesmo fluxo (aba DampingForce do modelo) |
| Q8 | Aprovação | A/R por linha como no modelo (OK/N força); Aprovar ou Reprovar marca o X; as duas geram xlsx e pdf; só Aprovar sobe o desenho |
| Q9 | Nome e dados | `F-008 - Validation Test - Rev.00 - <CÓD PERFECT> - <FORNECEDOR> - <CÓD FORNECEDOR> - REV.00`, sem alterar; aba Dados preenchida; PDF pelo Excel; arquivos em `data\validacoes\` |
| Q10 | Desenhos | Sobe o PDF original do fornecedor (`RED - <cód> - <forn> - <cód forn> - REV.00.pdf`), origem «Validação» |
| Q11 | Aba em R-D | «Validar itens» com «Iniciar validação», que abre a bancada; rascunho salvo; DES depois que o fluxo de R-D for aprovado |
| Q12 | Menu | Tela «Validação» no menu com todas as validações, controles no padrão das outras telas; clicar abre a mesma bancada (skill `frontend-design`) |
| Q13 | Maquete | Antes de programar: `maquetes/etapa24_validacao_{claro,escuro}.png` |

## Decisões (grill, rodada 2 — «Sim, aprovo tudo», com a maquete)

| # | Tema | Decisão |
|---|---|---|
| R1 | Chave da API | `ANTHROPIC_API_KEY` no `~/.perfect_shock_data/.env` (o usuário coloca); Claude Opus 5.5; sem chave, medidas digitadas |
| R2 | Marcas | Na tela, número nos dois desenhos e nome em inglês na tabela/ao passar o mouse; no F-008 como a foto: números no desenho do fornecedor, PERFECT só com a máscara limpa |
| R3 | Posição | O Claude devolve a posição aproximada; arrastar corrige; clicar no número da linha e depois no desenho cria a marca |
| R4 | Improve | Linha R recebe «CHANGE TO <valor PERFECT>», editável |
| R5 | Máscara | Seleção retangular; Delete apaga; «Manter só a seleção»; Desfazer; versão limpa só na validação |
| R6 | Cabeçalho | Data de recebimento informada (hoje por padrão); revisões 0; departamento e assinaturas como no modelo |

Decididos na implementação (registrados aqui):
- Desenho aprovado entra em Desenhos como **revisão vigente** (uma acima da maior do código), mantendo o nome «… - REV.00» pedido; senão um desenho novo REV.00 ficaria atrás da revisão antiga do fornecedor anterior.
- Os modelos têm **duas fórmulas de damping** (Cartucho = faixa; demais = diferença relativa); a tela usa a do modelo da família.
- Texto diferente sem tolerância (ex.: PA6 × PLASTIC) vai ao F-008 com «N» na Tol.(+), porque a fórmula do modelo daria #VALOR!.
- A máscara é guardada como lista de operações e aplicada no servidor sobre o desenho original (o «Desfazer» funciona depois de reabrir).
- Instalar o SDK `anthropic` no .venv ficou com o usuário (a instalação automática foi bloqueada aqui); o app avisa na bancada o que falta.

## Checkpoints

- [x] Excel da Pesquisa (Q1–Q2): `exporter._pesquisa` e `_selecao`; teste `test_27b`; conferido na cópia (AMD0128: caixa PP014, «610 x 130 x 75»; FIAT TORO: 5 produtos, 14 DES/R-D, nome com «FIAT TORO»). Suíte de integração verde.
- [x] Maquete da Validação (tela do menu, aba de R-D, passos 1 a 4) nos dois temas; aprovada.
- [x] `validacao.py` (tabela `validacoes`, SCHEMA_V8), rotas `/api/validacao…`, tela `telas/validacao.js`, aba no R-D, menu, Excel da lista, CSS (`.psd-banc` …), ícones (clipboard-check, eraser, crop, square-dashed), regras das telas, DESIGN.md §3/§6.4c/§7, REGRAS §13.
- [x] Testes: `tests/test_validacao.py` (regras A/R e damping, famílias, fluxo completo com dublê do Claude, máscara, F-008, Desenhos) e `test_38` (rotas). Suíte 5/5 verde.
- [x] Conferido na cópia (porta 5055): aba Validar itens (65 pendentes), bancada AMD0100 com os desenhos reais (E-WIN como PERFECT, ZS DQ41746), máscara por arrastar + Delete + Ctrl+Z, linha ↔ cotas, Ap ao digitar, passo 4, lista e Excel. PDF pelo Excel do PC: 2 páginas, layout como a foto (`maquetes/etapa24_F-008_exemplo.pdf`).
- [x] Commit `1a155c2`, push conferido (origin/etapa-16).

## Ajuste (25/11/2026) — sem a API

O usuário instalou o SDK, mas não tem chave da API e perguntou se dava para não usar a API. Teste do OCR do Windows (offline) em 15 recortes ampliados das cotas reais:
não leu «Lmax=553±3» (nem com traço engrossado), trocou «S=157» por «S:151», «Lmax=577±3» por «Lmox-577*3» e «365±3» (ZS) por «55±3»; acertou só 3 cotas do desenho vetorial.

| # | Pergunta | Decisão («Sim para todas») |
|---|---|---|
| Q1 | Como entram as medidas sem API | Digitação no desenho: linha marcada, clique na cota abre o campo ali, Enter grava e passa à próxima; sem OCR |
| Q2 | Zoom | Roda do mouse, arrastar para mover, «+ − Ajustar» e tela cheia |
| Q3 | Leitura pelo Claude | Fica, mas desligada por padrão: chave em Configurações › Regras de negócio («Ler medidas com o Claude (API) na Validação») |
| Q4 | SDK e LEIA-ME | `anthropic` opcional no requirements; LEIA-ME com os passos da API só como opcionais |

- [x] `rules.validacao_ia` + `/api/settings` + Configurações; `validacao.ia_disponivel` desligada não oferece nem chama a API (teste garante que `_chamar_claude` não é chamado).
- [x] Passo 3: «Digitar no desenho», campo no ponto (`.psd-vpop`, «553±3» separa as tolerâncias), avanço de linha, zoom/arrastar, tela cheia (bloco vai para o `<body>`), Esc em camadas.
- [x] Conferido na cópia: LMAX digitado no PERFECT com zoom (553 / 3 / −3, número no desenho, avançou para LMIN); LMIN do fornecedor em tela cheia (gravado com a posição); Esc fechou a tela cheia; Configurações mostra a opção desligada. Testes verdes.
- [x] Commit `24ab28b`, push conferido.

## Ajuste 2 (25/11/2026) — mola, marcação rápida, animação das chaves, damping e velocidade

Medido na cópia antes: bancada 20 ms; contagem «Validar itens» 0,5–0,9 s a cada abertura do R-D; lista da Validação 0,7 s (3,9 s na 1ª); desenhos de 800 KB
baixados de novo a cada gravação que redesenha. Achado na conferência: o ouvinte de cliques do passo 3 ficava em `#vbc` e se acumulava a cada troca de passo
(«Pular linha» pulava várias linhas, «Sobrepor» abria duas vezes) — provável parte dos «bugs» sentidos.

| # | Pergunta | Decisão («Sim para todas») |
|---|---|---|
| Q1 | Item com mola | Chave no passo 2; LMAX2 logo abaixo do LMAX; sai ao desligar |
| Q2 | Marcar mais rápido | «Só marcar» (padrão) \| «Marcar e digitar»; Ctrl+Z; duplo clique abre o valor |
| Q3 | Nome da cota | Editável na tabela, só nesta validação, vai para o F-008 |
| Q4 | Animação das chaves | Destaque desliza (0,2 s) em toda `.psd-seg`/`.psd-linha` do app; abas do R-D sem recarregar |
| Q5 | Damping | Enter → valor ao lado; Shift+Enter volta; colar preenche a linha; «±» guarda o nominal |
| Q6 | Velocidade | Pendentes guardados até o banco mudar (e calculados ao abrir); imagem leve 1600 px com chave estável |
| Q7 | Seguir | «Sobrepor» agora; teste do PaddleOCR depois (instalação pelo usuário); DXF com os fornecedores |

- [x] Feito e conferido na cópia: mola (LMAX, LMAX2, LMIN), só marcar + Ctrl+Z, nome trocado gravado, duplo clique → 553/3/−3, damping (Enter, colar, ±),
  sobrepor (abre, fecha com Esc, um só), abas sem recarregar com o destaque deslizando, ouvinte do passo 3 corrigido. Testes verdes.
- Node.js 26.13.1 portátil instalado em `%LOCALAPPDATA%\nodejs` (sem administrador; fora do PATH) para o `npx skills find`.
- [x] Commit `4b7126c`.

## Ajuste 3 (25/11/2026) — par LD/LE, lançamento mais rápido, skills e sugestões

Fatos (cópia): 65 pendentes de validação no R-D; 26 com lados e par (todos pela planilha Lados), 33 LD/LE num item só, 6 fora do catálogo; nos exemplos o par
também está pendente (AMD0138/0139, AMD0928/0929, AMD1714/1715).

| # | Pergunta | Decisão |
|---|---|---|
| Q1 | O que o par recebe | Tudo (família, mola, medidas, tolerâncias, melhorias, damping, conferência, fornecedor) e a decisão |
| Q2 | Desenhos do par | PERFECT do vigente do par em Desenhos; fornecedor enviado; posições copiadas, «Espelhar posições» |
| Q3 | Quando conclui | Convite «Validar também …?» ao concluir; o usuário conclui o par (mesma decisão em destaque) |
| Q4 | Código do fornecedor | **Do nome do arquivo do desenho, nos dois lados** (resposta do usuário) |
| Q5 | Lançamento | PERFECT já preenchido, posições reaproveitadas, tabela como planilha |
| Q6 | Skills | `refactoring-ui` e `database-schema-designer` instaladas em `.claude/skills` (fora do Git; só texto) |
| Q7 | Arquitetura e design | Etapa 25 (abaixo) |

- [x] `ler_nome`, `_preencher_perfect`, `par`, `preparar_par`, `_fonte_posicoes` (reaproveitar), espelhar; bancada com aviso do par, link no cabeçalho, convite ao concluir,
  decisão em destaque; tabela como planilha. Correção: validação nova começa com a pasta vazia (o SQLite reaproveita o número de uma apagada).
- [x] Conferido na cópia: AMD0138 (LD) com código lido do nome (ZS, DQ41746) e PERFECT do catálogo; concluída → AMD0139 (LE) pronta, com o PERFECT vigente dela,
  aviso e «Espelhar»; Enter desce na coluna; colar coluna; «Abrir AMD0139» no lado concluído. Testes verdes.

### Sugestões para a etapa 25 (levantadas pelo mapa do código)
- Arquitetura: `app.py` (716 linhas, quase todas as rotas) em Blueprints por módulo; `validacao.js` (≈ 500 linhas) em um arquivo por passo; `q()`/`q1()` (130 e 80 ligações) com consultas por domínio.
- Dados: medidas da validação em tabela própria (hoje JSON) para o painel de reprovações; visão «item» (catálogo + DES/R-D + desenhos + validações pelo código, hoje texto solto em ~8 tabelas); FTS5 na busca rápida.
- Design: painel da Validação (reprovação por fornecedor, medidas que mais falham, tempo por validação); Ctrl+K; terminar a migração do `style.css` antigo.
- Lançamento (ficaram para depois): botões «= PERFECT» e «OK» por linha; importar a tabela de medidas do fornecedor (Excel/CSV); ler DXF; teste do PaddleOCR.

- [ ] Usuário: validar o fluxo de R-D na prática (inclusive um par LD/LE); depois, liberar a aba em Desenvolvimento.

## Update 4 (25/11/2026) — «Sim para todas» (Q1–Q9)

| # | Pedido | Decisão |
|---|---|---|
| Q1 | Abrir sem o cmd | `pythonw`; atalho `PERFECT Shock Data.vbs`; botão «Fechar o sistema»; uma instância; log em `data\app_log.txt` |
| Q2 | Damping no F-008 | Recorte da tabela de damping de cada desenho (passo 4) para a aba DampingForce |
| Q3 | Rodinha | Rodinha apertada arrasta o desenho; rodinha gira = zoom; clique esquerdo marca |
| Q4 | Excluir | Qualquer validação; o arquivo em Desenhos fica |
| Q5 | Revisões | «Nova revisão» Rev.01… no lugar de duplicar; último REV do nome e TEST REVISION (B25); lista agrupada |
| Q6 | Marcadores no Excel | Caixas de texto («Medida n») pelo Excel do PC; sem Excel, pintados |
| Q7 | Anomalias | Descrição e aplicação em todas as abas e no Excel |
| Q8 | Planilhas | Arrastar e soltar + Ctrl+V em todos os módulos que recebem planilha |
| Q9 | Gráficos | Revisão com a skill `dataviz`; maquete antes/depois para aprovação |

- [x] Q1, Q4/Q5, Q3, Q2 (recorte; CSS do passo 4), Q6 (conferido no Excel do PC: 7 caixas, PDF gerado). Testes de validação verdes.
- [x] **Incidente (25/11/2026):** a prévia com o banco de cópia gravava em `data\validacoes` (mesmos números) e a limpeza da demonstração apagou as pastas
  das validações reais 1 (AMD0453) e 3 (AMD0456). Restauradas a partir dos originais em Downloads (desenhos, máscara refeita pelo banco, F-008 xlsx/pdf
  refeitos; o banco não foi tocado). Correção: `database.DATA_DIR` = pasta do banco; validações, desenhos e fotos ficam ao lado dele (teste novo).
- [x] Q7: `anomalias.itens`/`com_itens` (catálogo; sem catálogo, DES/R-D) — descrição e aplicação em todas as abas (repetidos e corrigido: por código) e no Excel. Teste.
- [x] Q8: `PSDTW.zonaPlanilha` + `ligarPlanilha` (clique, arrastar, Ctrl+V de arquivo, filtro de extensão) em Atualização de dados, FOB, Vendas (BI),
  Damping (regra) e Importação de Excel (a página carrega o `tw.js`). Conferido no navegador (colar .txt recusa; soltar .xlsx envia).
- [x] Q9 (26/11/2026): maquete aprovada («Aprovo, aplicar») e aplicada. Paleta nova em `--chart-1..7` + `--chart-1s` + `--chart-trilho` (validada nos dois
  temas); padrões em `PSDTW.grafico` (barra ≤ 24 px e ponta de 4 px, pilha com vão de 2 px, linha de 2 px monótona com bolinha só no fim, grade só no eixo
  dos valores, legenda só com 2+ séries, rótulo seletivo, cursor, divisória); `PSDTW.segmentos` (rosca → barra segmentada) e `PSDTW.medidor` (meia-rosca →
  medidor). Telas: Dashboard, Metas, Vendas (+ tabela por classe), Pedidos (cor do fornecedor = selo da tabela; trio ZS/E-WIN/XGM validado), Garantia
  (Pareto com um eixo e divisória 80%; ano anterior em cinza), Item, Cobertura (curva em degraus de azul + legenda), Guia visual. Achados na conferência:
  as cores dos eixos não trocavam com o tema (agora lidas do token a cada desenho), linha suavizada furava o zero (monótona), rótulo da última barra
  cortado (preso ao quadro), nomes pulados no ranking deitado. Conferido no navegador (cópia, porta 5055), claro e escuro, e a troca de tema ao vivo.
- [x] Documentação do Update 4 (commit 7c5a1c5): DESIGN.md (§3, §6.1 botão Fechar, §6.4 item identificado, §6.4c rodinha/recorte/revisões, §6.5 envio de planilha,
  §6.6 gráficos reescrita, §10), REGRAS_DE_NEGOCIO (§2 Anomalias, §12 gráficos, §13 Update 4, abertura, planilhas), `regras_telas.py` (Garantia, Validação), LEIA-ME.

## Update 5 (26/11/2026) — «Sim» (Q1–Q11) e Q12 ajustada pelo usuário

| # | Pedido | Decisão |
|---|---|---|
| Q1 | Ícone da aba mudava por módulo | Um só. **Ajuste do usuário (26/11):** o `ShockAbsorberData.ico` (logo colorido), em `/favicon.ico`, ligado em todas as páginas e no login; o `favicon.svg` não é mais ligado (o `.ico` gerado do SVG e `tools/favicon_ico.py` saíram) |
| Q2 | Dashboard: volta a rosca do Sistema | Só no Dashboard; rosca fina com o total no centro e nome, quantidade e % ao lado (exceção ao §6.6 no DESIGN.md) |
| Q3 | Indicador de metas mais moderno | Anel de progresso com o % no centro, «x de meta» e o ritmo do ano (tracinho no anel + «n abaixo/acima do ritmo») |
| Q4 | Onde | Dashboard e cartões da tela Metas |
| Q5 | Clique no gráfico de Metas | Lista única DES + R-D («Validações item a item»), filtrada por mês e tipo da barra; etiquetas com ×; rola até a lista |
| Q6 | Filtros de sub status | Uma faixa por grupo com chips; zerados em «+n sem itens»; escolhido cheio em azul-marinho |
| Q7 | Fechar o sistema | Sai do topo; seção «Sistema» em Configurações (aberto desde, endereço, log) com botão de contorno vermelho |
| Q8 | Maquete antes | Sim (`maquetes/proximo_update_maquete.html`, fora do Git) |
| Q9 | Excluir cotas | ✕ em toda linha (com «Desfazer»); número no desenho: clique + Delete ou botão direito › «Tirar o número»; F-008 limpa a linha que sobrar |
| Q10 | Par pela aplicação | Sem par na planilha Lados: mesma montadora, veículo, aplicação, anos e eixo, lado oposto; desempate por prefixo (AMD) e tipo; ambíguo = sem par |
| Q11 | Lista «Validar itens» | Todos em andamento (pendentes primeiro); atalhos «Todos» / «Pendentes» (pendentes + o par de cada um, selo «par de …») |
| Q12 | Sem duplicar | Concluir um lado não cria validação nova do par já validado (só avisa); validar de novo um código = Rev.01 da mesma série; «Preparar o par» na validação concluída |

Fatos (cópia): 239 itens de R-D em andamento, 65 pendentes; 100 com lado: 84 pares pela planilha Lados e 16 (8 pares, fora do catálogo) pela aplicação,
todos recíprocos. 3 pares tinham só um lado pendente (AMD0190, AMD2401, AMD4754). Banco real (leitura): 7 validações, nenhuma duplicada; AMD2523 reprovada
em 26/11 sem o par AMD2524 preparado (fora do catálogo) → botão «Preparar o par». Metas: 6 códigos R-D validados em dois meses (barras somam 192, KPI 186):
a lista guarda os meses de cada código e o filtro de mês bate com cada barra (22 de 22 conferidas).

- [x] Q1, Q5, Q9–Q12 no app; conferidos no navegador (cópia): lista com 239/68 e os selos de par, excluir/desfazer linha, Delete e botão direito no número,
  arrastar ainda move, clique na barra jul/26 R-D = 64 linhas. Testes novos em `test_validacao` (par pela aplicação, lista com pares, sem duplicar, F-008 limpo). 5/5 verdes.
- [x] Q2/Q3/Q4/Q6/Q7: maquete aprovada («Aprovo, aplicar») e aplicada — `PSDTW.rosca` (Dashboard › Sistema), `PSDTW.anel` (`PSDCharts.gauge`: Dashboard,
  um embaixo do outro, e cartões de Metas), faixas `.psd-subfs` (DES e R-D; CSS dos cartões antigos `.psd-sub` removido), Configurações › Sistema
  (primeira seção; `/api/sistema`; botão `.psd-btn-sair`; saiu do topo). Achados: a classe `.sub` do anel pegava o estilo «SHOCK DATA» da tela inicial
  (renomeada); os dois anéis lado a lado ficavam espremidos no cartão do Dashboard (empilhados); atalhos «Contam/Aguardando» da lista de Metas ganharam
  «R-D:» quando a lista tem DES e R-D. Conferido no navegador (cópia), claro e escuro; confirmação de «Fechar o sistema» aberta e cancelada.
- [x] Ícone (pedido do usuário depois do commit 33f6de7): volta o `ShockAbsorberData.ico`, único em todas as páginas e no login.

## Update 6 (26/11/2026) — gráficos «painel de instrumento» e onda na troca de tema (skill `frontend-design`; Q1–Q6 aceitas)

| # | Decisão |
|---|---|
| Q1 | Direção A, «painel de instrumento», mantendo a paleta e as regras do update 4: visor no topo de cada gráfico (último mês por padrão; ao passar o mouse, o mês sob o cursor; valor e cor de cada série = legenda), mês marcado no eixo, faixa do mês nas barras / linha do cursor nas linhas, o resto apagado; degradê leve só em linha de uma série |
| Q2 | Entrada só na 1ª vez que a tela abre (barras sobem da base, linha se desenha da esquerda), < 0,5 s; filtro não reanima; «reduzir movimento» = nada |
| Q3 | Os 16 gráficos, pelo `PSDTW.grafico`, rosca e anel |
| Q4 | Maquete antes (`maquetes/graficos_instrumento_maquete.html`) |
| Q5 | Onda: View Transitions, círculo do centro do botão clicado cobrindo a tela em ~0,6 s; nos dois sentidos e nos botões de Configurações › Aparência; sem o recurso ou com «reduzir movimento», instantâneo |
| Q6 | Sem skill nova (o /find-skills precisa do Node, que não está instalado); `dataviz` + `frontend-design` |

- [x] Maquete pronta e conferida (claro, escuro, visor ao passar o mouse, onda no meio da animação). Aprovada («Aprovo, aplicar»).
- [x] Aplicado: `PSDTW.grafico` (visor `.psd-vis` + quadro `.psd-ch-q`; plugins `psdPonteiro` e `psdRevela`; `envolve` = barras apagadas / degradê; entrada só
  na 1ª vez por página e título), anel e rosca varrem na entrada, onda em `app.js` (`psdTheme.set(t, origem)`) + `html.psd-onda` em marca.css; tema repinta com
  `update("none")`. Achados na conferência: Vendas abria no mês parcial («▼ -80%») → `visor.parcial`/`padrao`; ranking mostrava «Quantidade» em reais;
  Garantia abria em dez (só o ano anterior) e Pedidos no «depois» zerado → leitura padrão = último ponto com dado em todas as séries e com valor; Pareto abre
  no 1º defeito; formatos misturados no visor (um formato por leitura); Metas: o clique trocava o `onHover` do visor (encadeado) e, com o modo índice,
  sempre pegava a série DES (agora a barra sob o cursor); o Chart.js não chama `onHover` ao sair do gráfico (`mouseleave`/`pointerleave`); nomes longos
  das séries (DES/R-D, base no título); a marca de Aparência lia o tema antigo durante a onda. Conferido na cópia: Dashboard, Metas, Vendas, Garantia,
  Pedidos, Item, Cobertura, Guia; onda pelo topo e por Aparência, claro ↔ escuro.

## Update 7 (26/11/2026) — metas e Sistema dinâmicos

| # | Decisão do usuário |
|---|---|
| Q1 | **B, anel mais rico**: o anel continua, com o realizado de cada mês em barrinhas embaixo; passar o mouse/Tab num mês rebobina o anel até ali (mês, acumulado e ideal até aquele mês) |
| Q2 | «Não precisa alterar nada»: o anel fica onde já está (Dashboard e cartões de Metas), sem mudar a disposição das telas (interpretação; a confirmar na maquete) |
| Q3 | Rosca do Sistema: fatia sob o mouse/teclado (ou a linha dela) engrossa, as outras se apagam, o centro mostra a parte; clique abre Produtos filtrado |
| Q4 | Projeção: arco tracejado até o fim do ano no ritmo atual (realizado ÷ parte do ano que passou) e a frase «no ritmo atual, fecha 2026 com 58; faltariam 67»; só no ano corrente |
| Q5 | Maquete antes (`maquetes/metas_sistema_maquete.html`, números da cópia: DES 52/125, R-D 156/150; GAS 772, OIL 142) |

- [x] Maquete pronta e conferida (rebobinar em jul/26 R-D = 59,3%, 89 acumulado; rosca FORCE OIL = 142, 15,5%). Aprovada («Aprovo, aplicar»).
- [x] Aplicado: `PSDTW.anel` (serie, inicio, projeção, meses, `_anelLer`), `PSDTW.rosca` (data-ri, centro com 3 linhas, `_roscaFoco`, linhas = links), interação
  delegada no documento; Dashboard (rosca com href; botões «Ver …» saíram) e Metas passam `serie`/`inicio`. Conferido na cópia: Dashboard — os dois anéis com
  a frase de projeção, rebobinar jul/26 R-D = 59,3% / 89 / ideal 88, rosca FORCE OIL = 142 / 15,5% → /produtos?system=oleo; Metas com os anéis novos.
  Achados: dois comentários `//` no meio da linha engoliam código (Aparência em configuracoes.js; o clique de Metas perdia `const k`) — corrigidos e varridos.
  Com o painel do navegador escondido o Chart.js não processa clique/hover (eventos dentro de requestAnimationFrame, que o navegador pausa): o clique de
  Metas foi conferido chamando o onClick com o evento (filtra jul/26 R-D).
- [x] Commit 86db4f6 (updates 6 e 7 + ícone). App real reiniciado pelo atalho (porta 5000).
- [x] Update 7b (pedido: «o texto em negrito deixa meio amador»): maquete curta `maquetes/tipografia_metas_maquete.html` aprovada e aplicada — sem negrito
  no meio do texto; selo na linha do número; a frase da projeção virou indicadores curtos («Ritmo de hoje», «Fecha o ano com»); lendo um mês, os mesmos
  indicadores mostram o mês; centros do anel e da rosca com rótulo em letra normal cinza; números da tabela da rosca em Barlow 500. Pesos conferidos no
  navegador (400 nos rótulos, 500/600 nos números); Dashboard e Metas sem erros.
- [x] Commit 2320e46 (update 7b), enviado ao GitHub no branch etapa-16 (o main segue 72 commits atrás; avançar o main é decisão do usuário).
- [x] Update 7c (pedido: «os gráficos continuam em negrito»): o 7b só tinha mexido no anel e na rosca. Medido no navegador: visor com 700, rótulos
  do canvas, chip do eixo e título da dica com 600, «de 125» com 800 (herdado da classe global `.num` do style.css), quadrinhos de Metas e números do
  funil em negrito. Regra nova (DESIGN §6.6): nada acima de 500 dentro de um gráfico. Conferido: Dashboard e Metas sem texto ≥ 600 nos gráficos;
  Vendas e Garantia idem.
- [x] Documentação: DESIGN.md (§6.1 ícone e Sistema, §6.3 sub status e gráfico que filtra, §6.4c excluir cota/lista/preparar par, §6.6 anel e exceção
  da rosca, §10), REGRAS (§4 lista e anel, §13 update 5, abertura), `regras_telas.py` (Metas, Redesenvolvimento, Validação), LEIA-ME.

## Update 8 (27/11/2026) — menu, fechamento automático, mapa de Vendas, Inmetro
Pedido: fixar/desfixar o menu; tirar as bolinhas dos grupos; tirar «vem de / alimenta»; mapa em Vendas; fechar o app ao fechar a aba; outra API para
ler desenhos; aba Inmetro em Produtos e códigos. Respostas: Q1–Q3 e Q8 sim; Q4 mapa **com** os códigos por estado; Q5 sim + travar a tela/suspender
não fecha (uso pelo celular); Q6 (outra API) adiada; Q7 + mostrar o que está no catálogo e não no Inmetro, o que está num fornecedor e não no outro,
DES/R-D fora do certificado, dados do certificado (código de barras, Ø da haste, descrição padronizada) e «em aprovação» aqui e no DES/R-D.
Rodada 2 (Q4b, Q5b, Q5c, Q7b–d): «sim para todas». Maquete `maquetes/update8_maquete.html` aprovada, com a animação do alfinete pedida depois.
- [x] Menu: alfinete `#psd-pin` (fixado/desfixado no navegador, `html.psd-mini`), faixa de ícones que abre por cima; animação só no ícone.
  Saíram o trilho com bolinhas (`.flowg`) e a faixa `.relbar` (CSS, `RELATED`/`FLOW_GROUPS` do app.py e o template).
- [x] Fecha sozinho (`abas.py`, `/api/aba`): só pelo atalho (pythonw). Conferido com uma cópia sem janela na porta 5057: sem aviso de saída ficou
  aberta; depois do aviso, fechou em 17 s. Acesso pelo celular em Configurações › Sistema (desligado; vale ao reabrir; mostra o endereço).
- [x] Vendas: `ds_vendas_uf_cod` (mês × UF × código × linha, ~190 mil linhas em 3 anos, 104 s na 1ª carga) e o mapa azul com os 10 códigos do estado e
  o Excel do estado. Conferido na cópia: set e out/2026 batem com a Curva A (out = R$ 25.467.648).
- [x] Inmetro (`inmetro.py`): certificados guardam código de barras e marca (reimportar completa os antigos). Achado: o mesmo código pode estar em
  dois certificados do mesmo fornecedor (AMD0107: Convencional e Semi-estrutural) — referência = o da família do catálogo; divergência de família = regra
  de Anomalias (43 na cópia). Cópia: 904 com certificado (902 nos dois, 2 só E-WIN), 10 sem, 288 só no certificado, divergências 43 família + 4 código
  de barras, DES/R-D em andamento: 46 códigos em aprovação, 130 fora. Faixa «Inmetro» do DES/R-D = as três situações; R-D: 43 itens em aprovação
  na faixa = 43 na lista.
- [x] Testes: `test_abas`, `test_inmetro` e `test_12b` (integração); integração verde.
- [ ] Commit, à espera do usuário. No banco real o código de barras dos certificados só aparece depois de reimportar as planilhas Inmetro.
- [x] 27/11 16:2x · Sincronização travada: a das 15:56 foi cortada por «Fechar o sistema» (15:58:46) no meio da 1ª carga de `ds_vendas_uf_cod`
  (> 1 min), e ficou `data\sincronizacao.lock` de um processo morto (pid 18348) — o app só ignorava a trava depois de 45 min. Trava apagada;
  `data_pipeline._take_file_lock` descarta trava de processo que não existe (`_pid_vivo`), e «Fechar o sistema» espera a sincronização terminar
  (até 15 min; a página avisa). Teste `test_trava`. Update 9 (IPI) pausado a pedido do usuário.

## Update 9 (27/11/2026) — Monitoramento de IPI
Pedido: controlar a aprovação de IPI dos itens em desenvolvimento (indicadores, tabela do servidor no modelo IPI.xlsx, anomalias, e-mail para a Mariana
e o Gabriel Santos, tela para os aprovadores, regra 10,4 leve e passeio × 2,6 utilitário e pesado pela aplicação). Grilling em 2 rodadas:
- IPI do servidor = sugestão (cadastrada pelo Douglas); aprovação só pelo corpo do e-mail da Mariana; Gusmão fora por enquanto; módulo novo
  «Monitoramento de IPI» no grupo 1; aprovadores só leitura; com acesso pela rede, não fecha sozinho.
- Fatos levantados: «pendente precificação» não existe no servidor; «PENDENTE CONTROLADORIA» aparece 1 vez (sub status CIT); IPI 10,4 em 438 e 2,6 em
  134 linhas; e-mails anteriores para marianaagostinho@ com cópia gabrielsantos@; a Mariana responde em texto livre («Aprovei na sexta…»).
- Maquetes: 1ª (prévia do e-mail na tela) → 2ª pedida: só o botão, que abre o Gmail; filtros refeitos; anomalias em aba; tela dos aprovadores em
  azul-petróleo; depois azul mais escuro no tema escuro e IDs. Aprovada.
- [x] `ipi.py` (sugestão, situação, envios, respostas, anomalias, planilha), rotas `/api/ipi*`, `/aprovacao-ipi`, perfil `aprovador_ipi` (auth),
  `telas/ipi.js`, `aprovacao_ipi.js`, Excel `ipi.xlsx`. Conferido na cópia: 47 em FINALIZANDO CIT (35 → 10,4; 12 → 2,6), 2 anomalias; fluxo
  preparar → planilha → confirmar → resposta «Aprovei…, exceto o X» → 46 aprovados e 1 com ressalva, bolinha da Mariana verde.
- [x] Testes: `test_ipi` e `test_12c` (integração, com o login ligado só no trecho do aprovador); 9/9 verdes.
- [ ] Commit, à espera do usuário. O primeiro envio real: o usuário clica «Enviar para aprovação», arrasta a planilha no Gmail e confirma.

## Update 10 (30/11/2026) — aprovação pelo próprio sistema e Prexx
Pedido: reimaginar a Aprovação de IPI (skill `frontend-design`, sem textos de instrução), mostrar melhor IPI e itens, cada aprovador aprova pelo
sistema, só itens em pendente precificação (double check no servidor), vínculo com a Prexx, preparar mais logins, celular e acesso fora da empresa.
- Fatos do servidor (só leitura, 30/11): DES Amortecedor + Linha pesada = ITEM RECEBIDO 805, EM COTAÇÃO 288, PEDIDO CONFIRMADO 90, FINALIZANDO CIT 47.
  Negociação finalizada só nos 47 (validação: PENDENTE COMPRAS 39, vazio 8; Inmetro: vazio 25, PENDENTE INMETRO 22; validador preenchido em 28).
  Não há campo de quem assina o IPI, nem «validação finalizada», nem o status «PENDENTE INFORMAÇÃO DO ITEM».
- Decisões (rodadas 1 e 2, «Restante sim»):
  - Pendente precificação = negociação finalizada e status ainda não ITEM RECEBIDO nem PENDENTE INFORMAÇÃO DO ITEM; Inmetro e validação não
    contam (hoje 47). EM COTAÇÃO / PEDIDO CONFIRMADO ficam como «Próximos» só no Monitoramento; a tela dos aprovadores mostra só os pendentes.
  - Cada aprovador (Mariana e Gabriel Santos) tem uma chave por item; «IPI aprovado» só com as duas, senão «1 de 2». «Aprovar todos» com
    confirmação; pode desfazer a própria chave; «Pedir outro IPI» → com ressalva, volta para o Italo. O e-mail continua como aviso e a resposta
    ainda conta. A assinatura guarda ID, IPI assinado, quem e quando; se o IPI mudar no servidor, perde a validade.
  - Prexx: sem e-mail. Com o IPI aprovado, a Mariana seleciona os itens e marca «Pendente aprovação Prexx»; quando a Prexx aprova, ela volta e
    marca «Aprovado Prexx». Indicador «Pendente aprovação Prexx» nos dois lados.
  - Logins: cada aprovador com o próprio login (papel Aprovador IPI), criado pelo usuário; no celular sessão de 7 dias e botão Sair. Acesso fora
    da empresa: VPN da empresa, senão Tailscale; nunca abrir porta no roteador; o PC fica ligado e sem suspender (configuração do usuário).
  - Cancelar pelo app o envio não confirmado de 27/11 (id 1) depois de aplicar.
- [x] 30/11 · Maquete `maquetes/aprovacao_ipi_v2_maquete.html` (47 itens reais, estados de exemplo, ver como Mariana/Gabriel): etapas que filtram,
  grupos 10,4/2,6 com «Aprovar todos», linha com as duas assinaturas (chave + nome + hora sobre a linha), «Outro IPI», seleção da Mariana para a
  Prexx, Desfazer; claro, escuro e celular conferidos no navegador.
- [x] 30/11 · Maquete aprovada («Aprovo, aplicar»). Aplicado: `ipi.py` (pendente, _passou, aprovador_de, _estados, acao; tabelas ipi_assinaturas,
  ipi_pedidos, ipi_prexx, ipi_eventos; o e-mail vale como assinatura da Mariana no IPI enviado), rota `POST /api/ipi/aprovador/acao`, sessão de 7 dias
  do aprovador (`auth.SESSAO`), tela `/aprovacao-ipi` nova (marca.css `.ap-*`), Monitoramento com 5 etapas e as assinaturas na Situação, Excel com
  as assinaturas, seed e fake_server com SUB STATUS NEGOCIAÇÃO, testes (`test_ipi`, `test_12c`).
- [x] Envio de 27/11 (id 1): o usuário o **confirmou** em 30/11 às 10:44, então não foi cancelado (nada gravado no banco real). No banco real a
  regra nova dá os mesmos 47 (FINALIZANDO CIT com NEGOCIAÇÃO FINALIZADA). Conferido na cópia com login de teste: Gabriel assina pela chave → IPI
  aprovado; Mariana seleciona e marca Pendente Prexx com Desfazer; celular; Monitoramento com 5 etapas. Testes 9/9.
- [x] App real reiniciado e commit 5fe3e16. Logins da Mariana e do Gabriel: o usuário cria (perfil Aprovador IPI).

## Update 11 (01/12/2026) — Validação maior, números redondos, celular, FOB editável, acesso master aos aprovadores
Regra do usuário para este e os próximos: usar o código atual como referência para não mudar o que não foi pedido, e consultar o graphify antes de editar.
- Rodada 1 (respostas): Q2 (desenhos lado a lado e grandes, uma medida por vez, tabela recolhida), Q3 (números redondos com cor pela situação)
  e Q5 (FOB por fornecedor, valor manual vale até voltar ao da planilha, histórico, só administrador, Excel com a origem) aceitas.
  Q4 aceita com /ui-ux-pro-max, uma versão só e **sem mudar nada no app do computador** (só telas pequenas). Q1 mudou: o botão fica no sistema
  principal para o usuário ver o que os aprovadores usam; o acesso dele é master (ver, alterar e aprovar).
- /ui-ux-pro-max: nesta instalação só há o SKILL.md (sem a ferramenta de busca); valem as regras de prioridade dele (toque 44 px, sem rolagem
  lateral da página, texto ≥ 12 px).
- [x] Maquete `maquetes/update11_maquete.html` (desenhos e medidas reais do AMD2441, validação 11): Validação e números, FOB, Celular, Aprovadores (Q1).
- [x] Rodada 2 e maquete aprovadas («Sim, aprovo»): botão «Aprovação de IPI» no topo (admin, com o número do que falta assinar); na tela deles o
  master escolhe «Como Mariana | Como Gabriel» e a assinatura fica «por <login>».
- [x] Aplicado: `app.py` (/api/ipi/resumo, `como`, PUT /api/fob/<código>), `ipi._estados` (por), `fob_merge` (editar, _recalc, _aplicar_manuais,
  manuais; tabelas fob_manual e fob_hist), `page.html`/`app.js` (botão do topo, aviso do celular), `aprovacao_ipi.*` (master), `pages_exec.js` (FOB),
  `telas/validacao.js` (passo 3 novo: desenhos lado a lado, faixa de uma medida, números redondos por situação, tabela recolhida), `tw.js` (data-l nas
  células, botão «Filtros»), `marca.css` (tudo isso + bloco do celular até 767 px), `base.html` + `static/manifest.json` + ícones (tela inicial).
  Conferido na cópia: computador igual (Pedidos, Desenvolvimento), celular (Desenvolvimento, Monitoramento em cartões, Validação só consulta), Validação
  (clique pôs o número e avançou), FOB (11,75 manual, origem MANUAL). Ajustes achados no teste: `.psd-banc` overflow:clip (a faixa grudar), contorno
  do desenho armado discreto, mudança de modo na legenda, altura fixa das células nos cartões, «+ incluir» só ao passar o mouse.
- [x] Testes 9/9, app reiniciado e commit 6751b75.

## Update 12 (01/12/2026) — aprovar ou reprovar a medida à mão (medidas e damping)
- Grilling (Q1–Q5, «Sim para todas»): Ap à mão (Automático | Aprovar | Reprovar) nas medidas e nas duas linhas do damping, só em andamento (concluída
  = «Nova revisão»); botão no selo do Ap (faixa, tabela, damping) com «manual», quem e quando; decidir = conferida, R põe «CHANGE TO»; contagem A/R
  usa a decisão; F-008 recebe A/R na célula do Ap (N da medida, M do damping) no lugar da fórmula só nas linhas decididas; «OK»/«N» continuam.
- [x] `validacao.py` (ap/ap_auto/_manual, salvar com `por`, damping_manual, F-008), `app.py` (passa o login), `telas/validacao.js` (apBtn, menuAp,
  faixa/tabela/damping), `marca.css` (.psd-apbtn, .psd-apman, .psd-apmenu), teste em `test_validacao`. Conferido na cópia (validação 3): SYSTEM
  reprovada à mão (conferida, gravada com hora) e Pf do damping aprovado à mão; a conclusão contou a R.
- [x] Testes completos 9/9 (o alerta do banco real foi o uso do usuário na validação 11, gravada às 11:37 e 11:41).
- [ ] Reiniciar o app e commit, à espera do usuário.

## Update 13 (01/12/2026) — recorte do damping grande, com zoom
- Grilling (Q1–Q3, «Sim para todas»): imagens do damping numa faixa própria na largura toda, lado a lado e grandes; zoom (roda, + − Ajustar, Tela
  cheia) e mover (rodinha apertada); arrastar com o botão esquerdo seleciona e a seleção acompanha o zoom; «Manter só a seleção» / «Desenho inteiro» iguais.
- [x] `telas/validacao.js` (passo 4: bloco `.psd-vrecs` fora da grade, zoom e mover, seleção na camada `.psd-zoom`, tela cheia volta ao lugar antes de
  gravar), `marca.css` (.psd-vrecs-g em duas colunas, título do bloco). Conferido na cópia (validação 3): zoom 2,25×, seleção gravada [0,41 0,40 0,21 0,22]
  só a tabela, «Desenho inteiro» aparece.
- [ ] Reiniciar o app e commit, à espera do usuário (junto com o update 12).

## Update 14 (01/12/2026) — antes do commit: F-008 polido, cor do Ap à mão, próximos para a Mariana
- Grilling (Q1–Q3, «Sim para todas»): números do F-008 com o mesmo desenho e cerca de metade do tamanho (xlsx, PDF e imagem pintada); contorno do Ap
  à mão verde quando aprovado e vermelho quando reprovado (faixa, tabela e damping); «Próximos cadastros» recolhidos e só para ver na tela dos
  aprovadores (Mariana, Gabriel e master) e aba «Próximos» na planilha.
- [x] `validacao.py` (PS_PDF: caixa máx(8 pt, 1,3 %), fonte ≥ 6, borda 0,75; `marcar`: máx(14 px, 0,9 %)), `telas/validacao.js` + `marca.css`
  (.mA/.mR), `app.py` (proximos na API do aprovador), `ipi.planilha_atual` (aba Próximos), `aprovacao_ipi.js` + `marca.css` (.ap-prox).
  Conferido: F-008 do AMD2441 montado no rascunho com o código novo, sem gravar em banco (antes × depois mostrado ao usuário); na cópia, Pf A verde e
  Py R vermelho; 377 próximos na tela dos aprovadores.
- [x] Testes 9/9, app reiniciado e commit ca54752 (updates 12–14).

## Update 15 (01/12/2026) — tela de entrada: logo, celular, fundo e festividade do mês (/frontend-design + /ui-ux-pro-max)
- Grilling (Q1–Q5, «Sim para todas»): logo branco direto no azul-marinho (40 px computador, 32 px celular, nunca passa da largura); painel da marca
  com as quatro faixas e o desenho técnico do amortecedor em corte (prancheta), formulário ao lado (computador) ou embaixo (celular, campos de 48 px);
  festividade de cada mês (Ano Novo, Carnaval e Páscoa pela data, Dia das Mães, Junina/Julina, Dia dos Pais, Independência, Outubro Rosa, Novembro
  Azul, Natal) com desenho fixo + animação curta de ~5 s ao abrir/atualizar, depois parada; movimento reduzido = já parada; ?festa=… para conferir;
  vale na tela de entrada e na de primeiro acesso; claro/escuro pelo tema do app.
- Montado direto no código e conferido só na cópia (psd-copia-login): `templates/login.html`, `static/css/login.css`, `static/js/festas.js`.
  Ajustes achados no teste: neve/partículas já espalhadas no quadro final, densidade por tipo (balões demais na Junina), enfeite do topo empurra o
  logo, laço de campanha redesenhado, no celular o desenho fica entre o logo e o texto.
- [x] Aprovado («Aprovo, aplicar»). DESIGN §6.4g e LEIA-ME atualizados; teste da tela de entrada em `test_integration`.
- [x] Testes 9/9 (o alerta do banco real foi o login do usuário às 15:21), app reiniciado (a tela nova já responde) e commit 9736811.

## Update 16/17 (01/12/2026) — login a cada reinício, carregamento padrão, animações contínuas, gorro e folha de projeto
- Grilling (Q1–Q5, «Sim para todas»): sessões caem a cada reinício (`auth.BOOT`); carregamento padrão = faixas da marca (telas, botão «Entrar»,
  «Reiniciando…» pelo service worker); animações contínuas e leves; gorro novo (skill `design:design`, regras de ícone; o gerador dela pede API externa
  e não foi usado) na tela de entrada e no logo do app em dezembro; folha de projeto com carimbo PERFECT e amortecedor 2D.
- Revisão do usuário: folha só com o traçado azul bem sutil no fundo; gorro menor, minimalista com volume, só no P de PERFECT (o da tela dos aprovadores
  saiu); no celular sem a folha; carregamento aprovado.
- [x] `auth.py` (BOOT, /sw.js aberto), `app.py` (/sw.js), `static/sw.js`, `templates/login.html` (folha, botão), `base.html` (registro do SW),
  `login.css`, `festas.js`, `static/img/gorro.svg`, `app.js` + `marca.css` (gorro no menu), telas com o carregamento padrão (pages_exec, amostras,
  desenvolvimento, envio, lados, produtos, dashboard). Conferido na cópia: computador, celular, menu e «Reiniciando» com o app parado.
- [x] Aprovação das imagens (01/12/2026); app reiniciado e commit c3d56be.

## Update 18 (01/12/2026) — folha de projeto sem textos, inclinada e mais clara
- Pedido: tirar os textos e números da folha, deixá-la inclinada e diminuir em 75 % a transparência na mesma cor (lido como opacidade ×0,25).
- Revisão: 7,5 % ficou apagado; o usuário pediu «aumente para 80%» → --tr .80 e --tr2 .48 (mesma proporção forte/fino).
- Revisão 2: «Mantenha os 75% e deixe-a para trás» → --tr .75, --tr2 .45 e z-index −2 (as faixas da marca passam por cima da folha).
- Revisão 3: «deixe agora com 60%» → --tr .60, --tr2 .36. Revisão 4: «um pouco menor uns 45%» → --tr .45, --tr2 .27.
- [x] `templates/login.html` (todos os `<text>` da folha removidos), `login.css` (rotate(−8°), --tr .45, --tr2 .27, z-index −2; regras de texto removidas).
  Conferido na cópia (5057): 0 textos na folha, inclinação e cor aplicadas.
- [x] Aprovado em 45 % (01/12/2026); testes 9/9, app reiniciado e commit feito.
## Update 19 (03/12/2026) — Monitoramento de IPI: lista FINALIZANDO CIT, status manual e três aprovadores
- Pedido: usar a planilha 20261124 - APROVACAOIPI.xlsx como os itens em monitoramento (os demais já aprovados); status mudado à mão no app; liberado aparece para a Mariana; aprovação atualiza o principal e fica em «Recentemente aprovados» até a virada do mês.
- Grill (respondido pelo usuário): universo = status FINALIZANDO CIT; Mariana e Gabriel Santos aprovam juntos (qualquer ordem), depois Gabriel Gusmão (só vê depois dos dois); rotina da Mariana para a Prexx = planilha + rascunho no Gmail dela (nunca envia), Cópia bruna.quirino@ e maria.rodrigues@prexx.com.br; etapa Prexx só para o Italo e a Mariana; um usuário e senha para cada um (o usuário cria em Configurações › Usuários, perfil «Aprovador IPI», logins mariana, gabriel.santos, gabriel.gusmao); Próximos escondido com «ainda não há itens»; aviso de liberação em teste = rascunho no Gmail + contador «N itens novos».
- Aceitos como recomendado: status Aguardando liberação / Liberado / Já aprovado; «Outro IPI» volta ao Italo; Recentes = mês corrente; envio por e-mail escondido; item que sai de FINALIZANDO CIT no meio continua até aprovar; os outros FINALIZANDO CIT começam como «Já aprovado».
- Assumido (a confirmar): e-mail do Gusmão gabrielgusmao@perfectbrasil.com.br.
- [x] `ipi.py` (ipi_status, ipi_meta, ipi_vistos, semente única, etapas, aviso, Prexx), `app.py` (/api/ipi/status, /api/ipi/aviso, /api/ipi/aprovador/prexx[.xlsx]), `exporter.py`, `ipi.js`, `aprovacao_ipi.js`, `marca.css`, testes (test_ipi, test_12c), regras_telas, REGRAS_DE_NEGOCIO, DESIGN.
- [x] Conferido na cópia (5055): faixa de etapas, barra de seleção, abas Recentes/Já aprovados, tela dos aprovadores como master (três assinaturas, caixa Prexx, «itens novos», «ainda não há itens»), celular.
- [x] Aprovado (03/12/2026): app real reiniciado e commit. A semente já tinha rodado no banco real em 02/12/2026 10:46 (34 marcados «Já aprovado»);
  em 03/12 entraram mais 18 itens em FINALIZANDO CIT, que ficam «Aguardando liberação» até o usuário decidir.

## Update 20 (03/12/2026) — vários usuários (3 aprovadores), etiqueta da ficha, QR code do celular e seleção em lote
- Pedido: vários usuários, com os 3 aprovadores criados no primeiro acesso; novo formato de acesso às fichas (hoje hiperlink, /frontend-design); QR code
  com IP único para o celular, sem mexer na rede; na tela da Mari «marcar todos» com botão animado ao selecionar (/ui-ux-pro-max + /frontend-design) e,
  depois da aprovação, o mesmo padrão em todo o app onde houver seleção.
- Grill (respostas do usuário): Q1 o Claude não define senha — as 3 contas nascem sem senha e com «trocar no 1º acesso»; o Italo digita a provisória
  (ex.: 123456; mínimo 6) em Configurações › Usuários; cada um cria a sua (mínimo 8). Q2 «Criar acesso» no login → conta «pendente», só entra depois
  que o administrador libera (escolhe o perfil); o administrador é avisado; e vários de uma vez em Configurações. Q3 endereço fixo 192.168.11.107:5000
  (QR, convites, Gmail), sem mudar a rede do Windows; reserva no DHCP fica com a TI. Q4 QR em Configurações › Sistema (com download) e no convite de
  cada usuário. Q5 `segno` (puro Python, sem admin) — instalado. Q6 etiqueta com a folhinha (dobra vermelha) e prévia ao passar o mouse; clique abre
  como hoje; Ctrl+clique em outra aba; sem prévia no toque — maquete aprovada. Q7 faixa «Selecionar todos» presa no topo, caixa de 3 estados por grupo,
  caixa em todo item em que a pessoa age, doca animada (mola, número que rola, «✓ Assinar N» com brilho, Pendente/Aprovado Prexx, Limpar/Esc);
  saem «Aprovar todos» e «Selecionar aprovados»; celular com doca na largura toda — maquete aprovada. Q8 o mesmo padrão onde há seleção em lote,
  cada tela com as suas ações (nenhuma ação nova).
- Achado ao aplicar Q8: só **Monitoramento de IPI** e **Envio de amostra** têm seleção em lote com ações. As outras caixas (Validação «Conferida»,
  Amostras «Enviar/Pendente fornecedor», Desenhos «Só diferenças», Pesquisa de preço, chave do celular) são campos, e ficaram como estavam.
- [x] `auth.py` (trocar_senha/sem_senha, pendente, /cadastro, /trocar-senha, lote, garantir_aprovadores, pendentes no /api/auth/me), `login.html`,
  `login.css`, `rules.py` (endereco_celular), `app.py` (_celular com IP fixo, PUT ip, /api/sistema/qr.svg|png, /api/item-id/<id>/previa,
  garantir_aprovadores ao abrir), `item.py` (previa), `requirements.txt` (segno), `configuracoes.js` (QR, Usuários: vários, provisória, convite,
  liberar pedido), `app.js` (aviso de pedidos), `core.js` (fcod + prévia), 10 telas com `PSD.fcod`, `tw.js` (seltopo/meio/doca), `ipi.js` e
  `envio.js` (doca), `aprovacao_ipi.js` (maquete aprovada, mantendo o «Enviar para a Prexx» real com planilha + diálogo), `marca.css`.
- [x] Conferido nas cópias: 5057 (login ligado) — 3 contas criadas na abertura «sem senha», criar 2 de uma vez, convite com QR, 1º acesso →
  «Crie a sua senha» (API 403 até trocar), «Criar acesso» → recusado até liberar, aviso ao administrador, liberação pelo perfil; prévia da ficha;
  tela dos aprovadores (master) com seleção, doca, Esc e celular; Monitoramento e Envio com faixa, doca, Esc e diálogo; celular sem rolagem lateral.
- [x] Testes: test_10 (provisória → trocar, lote, pedido de acesso, 3 aprovadores, QR, IP) e test_31 (prévia).
- [x] Aprovado em 03/12/2026: app real reiniciado; as 3 contas (mariana, gabriel.santos, gabriel.gusmao) criadas no banco real como aprovador_ipi, sem senha e com troca obrigatória. Commit feito.
- [ ] Usuário: digitar a senha provisória dos 3 em Configurações › Usuários, mandar os convites (QR) e dar o push.

## Update 21 — etiqueta da ficha no app todo (03/12/2026)

pedido: «Precisa estender o formato da ficha para todo o sistema». Grill (Q1–Q6) aceito com «sim para todos»:
- Q1 escopo: todo código PERFECT em tabela/lista vira etiqueta (Cobertura, Garantia, par na página do item, Pesquisa, Pedidos, Vendas, Estoque,
  Anomalias, FOB, alertas de Pedidos, top de vendas do Dashboard). Fora: concorrente/OEM/fornecedor, gráficos, Excel, avisos, código do topo do item.
- Q2 DES/R-D: mesma etiqueta com borda tracejada (`PSD.fcodrd`), abre a janela de DES/R-D, sem prévia.
- Q3 menu ↗ fica ao lado da etiqueta. Q4 código fora do catálogo: etiqueta também; prévia por código diz «Em DES/R-D» ou «Fora do catálogo e de DES/R-D».
- Q5 tela dos aprovadores continua em texto. Q6 «abrir ficha»/«ficha» viram a etiqueta; botão «Ficha» do desenho continua.
- Arquivos: `core.js` (fcod sem id + `ref`, fcodrd, prévia por código), `item.py` (`previa_codigo`), `app.py` (`/api/item-previa/<código>` — prefixo
  próprio para não colidir com `/api/item/<path:code>`), `marca.css` (`.rd`, `.nada`), `pages_exec.js` e 16 telas, docs e test_31.
- Não mexido: o par colorido da tela Lados (pílula própria com o lado) e o link da lista de Validação (`/validacao?v=`, abre a validação, não a ficha).
- [x] Conferido na cópia (5055): 18 telas sem erro e sem link antigo de código; prévia de catálogo e de «fora do catálogo»; clique na tracejada abre a
  janela de R-D; celular sem rolagem lateral.
- [x] Testes 9/9 (200 s, banco real intacto). Aprovado em 03/12/2026: commit feito e app real reiniciado. Falta o push (usuário).

## Update 22 — Validação: conclusão do damping, número da revisão, desenho que sai, imagens do F-008 (03/12/2026)

pedido: conclusão do damping igual à das medidas mesmo aprovado; trocar a revisão; aprovado vai a Desenhos, reprovado não; imagens sem passar das
linhas; textos de ajuda da tela para Regras. Diagnóstico no banco real (só leitura): AMD2441 Rev.00 aprovada (desenho 9 em Desenhos), Rev.01/02
reprovadas e o desenho ficou; Rev.02 com damping A/A à mão saiu DISAPPROVED na folha DampingForce. Grill (Q1–Q6) aceito com «sim para todos»:
- Q1 o X da folha DampingForce segue o Ap do damping (Pf e Py, Ap à mão conta): algum R → DISAPPROVED (R43); sem R e algum A → APPROVED (R41);
  sem Ap → a decisão do botão. A 1ª folha segue o botão Aprovar/Reprovar (`decisao_damping`).
- Q2 cor do X no arquivo gerado: APPROVED verde, DISAPPROVED vermelho, nas duas folhas (o modelo tinha as duas regras em cada célula e a verde
  ganhava em R43); só as regras da cor certa ficam (`_cor_conclusao`). Modelo intocado.
- Q3 Rev.nn trocável só em andamento: 0–99, sem repetir na mesma série; vai em B25 e no nome do F-008. Concluída continua por «Nova revisão».
- Q4 aprovado → Desenhos; reprovado não. Reprovar uma revisão posterior tira de Desenhos o desenho que a anterior aprovada mandou (fonte
  «Validação»), marca `dados.desenho_retirado` na anterior; o original fica na pasta da validação (`tirar_desenhos_anteriores`).
- Q5 imagens: largura da coluna procurada no grupo min..max do openpyxl (`_dim_coluna`; era a causa de a imagem passar da área) e imagem presa nas
  duas pontas (`TwoCellAnchor`), na proporção, nas duas folhas.
- Q6 saíram da tela (vão só em Regras da tela): dica do damping, «No PERFECT, «553±3»…» e «Arraste para mover…» do Sobrepor.
- Arquivos: `validacao.py`, `static/js/telas/validacao.js`, `static/js/tw.js` (campo do confirmar com `valor`/`attrs`), `static/css/marca.css`
  (`button.psd-vrevn`), `regras_telas.py`, `REGRAS_DE_NEGOCIO.md` §13, `DESIGN.md` 6.4c, `tests/test_validacao.py`.
- [x] F-008 gerado com o Excel e conferido no PDF: as 4 imagens dentro das áreas (fornecedor termina 5 px antes da borda); DampingForce com X verde
  em APPROVED e 1ª folha com X vermelho em DISAPPROVED.
- [x] Cópia (5055): botão Rev.nn abre o diálogo, 150 barrado, troca para Rev.02 com aviso, servidor recusa 150 e «x»; textos de ajuda fora da tela.
- [x] Testes 9/9 (160 s, banco real intacto). Aprovado em 03/12/2026: commit 3ac9422 e app real reiniciado. Falta o push (usuário).

## Update 23 — pasta do redesenvolvimento no G:, ficha na Validação, ícones no menu, Compra de amostras, curva do damping (04/12/2026)

pedido (/mattpocock-skills:grilling + /frontend-design): ao concluir a validação, salvar no G: em «ControleRedesenvolvimento - <fornecedor>» com
«nº seguinte - item»; botão novo com animação e caixa de mensagem; etiqueta da ficha nos itens em validação; ícones nos grupos do menu sem «1.»;
Compra de amostras reimaginada; damping com gráfico de curva e regra só no código; 3D em Aplicações só pesquisa. Grill Q1–Q15 aprovado
(«Não precisa usar essa parte de Kit ainda, somente ZS, EWIN E XGM; o RESTANTE SIM» e «Sim, aprovo tudo» com a maquete `maquetes/update23`):
- Q1 copia ao aprovar **e** ao reprovar; reprovada na subpasta REPROVA da pasta do item.
- Q2 só ZS, E-WIN e XGM (nome sem hífen/espaço). A numeração conta onde estão as pastas numeradas: E-WIN tem a subpasta «Controle-redesenvolvimento - EWIN».
- Q3 nº = maior existente + 1, formato «81- AMD2442»; repetidos existentes ficam. Q4 item que já tem pasta usa a mais recente (maior nº).
- Q5 copia xlsx e pdf e, aprovado, o desenho do fornecedor com o nome RED/DES; mesmo nome = substitui.
- Q6 G: fora → F-008 sai igual, a mensagem avisa e aparece «Copiar para a pasta». Q7 caminho fixo no código (`validacao.G_REAL`), documentado em
  REGRAS §13 e nas Regras da tela; cópia/teste (`PSD_DB`) grava em `<pasta da cópia>\redesenvolvimento`, `PSD_REDES_DIR` troca a raiz.
- Q8 botões «Aprovar/Reprovar, gerar F-008 e salvar na pasta», faixa do destino antes do clique, progresso em etapas com a pasta animada e caixa de
  mensagem com «Abrir pasta». Q15 outro fornecedor: aviso antes, botão só «Aprovar e gerar F-008», nada copiado.
- Q9 `PSD.fcod` nas listas da Validação e da aba R-D e no topo da bancada; a linha e «Abrir» continuam abrindo a validação.
- Q10 ícones dos grupos: gauge, eye, lightbulb, caixa-amortecedor, layers, ship, database; menu recolhido igual.
- Q11 Compra de amostras: segmentos com contagem, sugestões em linha-cartão, kanban arrastável (Enter abre, ←/→ muda a etapa), painel lateral; nada saiu.
- Q12 regra do damping só no código (`damping.REGRA`, `LIMITE`, `AJUSTE`), sem envio de planilha (`POST /api/damping/rules` → 405; a planilha na
  Atualização de dados é ignorada com aviso), tela com os componentes do app. Q13 curva força × velocidade ao vivo, fora do F-008.
- Q14 **3D em Aplicações: só ideia, para maturar.** Achados: skills de Three.js no ecossistema (find-skills) e modelos CC0 de carro (Kenney Car Kit);
  posição do amortecedor no carro como esquema (dianteiro/traseiro, LD/LE). Nada instalado nem baixado.
- Arquivos: `validacao.py` (pasta_destino, copiar_para_pasta, abrir_pasta, nome_desenho), `app.py` (rotas /pasta, MENU com ícone, sem upload da regra),
  `damping.py`, `updater.py`, `carregar_exemplos.py`, `templates/page.html`, `static/js/telas/validacao.js`, `static/js/telas/damping.js`,
  `static/js/telas/amostras.js` (reescrita), `static/js/tw.js` (`curvaDamping`), `static/css/marca.css`, `static/icons/lucide` (folder*, file,
  grip-vertical) + `static/img/icones.svg`, `regras_telas.py`, `REGRAS_DE_NEGOCIO.md` §9/§12/§13, `DESIGN.md` 6.1/6.4c/6.4k/6.6,
  `tests/test_validacao.py`, `tests/test_integration.py`.
- [x] Cópia (5055, G: falso no temporário): faixa do destino, reprovar com PDF real → REPROVA, mensagem com 2 arquivos «novo», concluída com «Salvo em…»;
  «Copiar para a pasta» na validação 4; curvas Pf/Py ao vivo (revisão de teste apagada). «Abrir pasta» não clicado (abriria o Explorer).
- [x] Amostras (5055): kanban com totais por etapa, arrastar e ←/→ gravam a etapa (e voltam), painel abre com prefill/D-código/busca de preço,
  pedido novo salvo com 2 cotações (a escolhida certa) e excluído com confirmação; 1024, 1440, escuro e celular conferidos.
- [x] Testes completos e graphify; app real reiniciado e commit e7bfdce (04/12/2026).

## Update 24 (04/12/2026) — login por convite: WhatsApp, e-mail e endereço automático
- Pedido: enviar o acesso por WhatsApp ou e-mail; o link `http://192.168.11.107:5000/login?u=Stephani` não abriu no navegador.
- Causa: o endereço era fixo (192.168.11.107, o IP do Wi-Fi em 03/12). Em 04/12 o notebook estava com 192.168.0.179 (outra rede; o DNS da
  empresa ainda dava 192.168.1.86 para PRI01NOT103.perfect.local). O app atendia a rede (0.0.0.0:5000), o firewall do domínio está desligado e a conta
  Stephani existia com a provisória: só o IP estava errado.
- Grill (aprovado «Sim, aprovo tudo»):
  - Q1 endereço automático (IP atual), com aviso quando mudar; «Trocar o endereço» fica como ajuste.
  - Q2 convite de uso único, 7 dias, abre em «Crie a sua senha».
  - Q3 WhatsApp, e-mail (Gmail) e «Copiar mensagem», sem envio automático. Q4 celular e e-mail opcionais por conta.
  - Q5 texto aprovado (Wi-Fi da empresa, link, «vale até», usuário).
  - Q6 o convite aparece depois de criar, em cada linha e nos aprovadores de IPI.
  - Q7 nada do que existe deixa de funcionar: provisória e `/login?u=` continuam.
- Arquivos:
  - `auth.py`: tabela `convites` (hash), `criar_convite`, `convite_valido`, `usar_convite`, `set_contato`, colunas `telefone`/`email`, rota
    `/convite/<token>`, provisória opcional.
  - `app.py`: `_ip_atual`, `_celular` automático com `anterior`/`manual_ausente`, `{"ip": "auto"}`, `POST /api/admin/users/<id>/convite`,
    `_convite_msg`.
  - `rules.py`: sem o IP padrão.
  - Front e estilo: `templates/login.html` (modos convite e convite_ruim), `static/js/telas/configuracoes.js`, `static/css/marca.css`
    (`.psd-cv-*`), ícones lucide message-circle, mail e copy.
  - Documentos e testes: `REGRAS_DE_NEGOCIO.md` §13, `regras_telas.py`, `DESIGN.md` 6.4j, `tests/test_integration.py` (test_10).
- [x] Cópia (5055): criar usuário sem provisória abre o convite com o IP 192.168.0.179; celular e e-mail salvos preenchem WhatsApp e Gmail;
  «Copiar mensagem» funciona; selo «convite até 11/12» e contato na lista; o link cria a senha e entra; reaberto → «Este convite não vale mais»
  (410); celular 375 px sem rolagem lateral; Sistema mostra «(automático)».
- [ ] Usuário: reiniciar o app real, mandar o convite novo da Stephani (o link antigo com 192.168.11.107 não serve) e, com a TI, reservar o IP
  ou o nome do PC no DHCP/DNS para os links não mudarem com a rede.

### Revisão visual antes do commit (04/12/2026)
Pedido: «o gorro de natal está bugado e o ícone de fixar também; revise todo o design».
- [x] Alfinete: sumira do sprite na reconstrução do update 23 → `static/icons/lucide/pin.svg` + sprite refeito; `test_12a` confere todo ícone usado.
- [x] Menu recolhido: `.nav-top` com 64 px (o alfinete ficava fora da faixa).
- [x] Gorro do menu (`app.js`): medido de novo no `load` do logo, `ResizeObserver`, abrir/fechar o menu e troca de classe no `<html>`; escondido enquanto o
  logo não tem tamanho. Gorro da entrada (`festas.js`): refeito quando o logo e as fontes chegam.
- [x] `items-baseline` sem estilo offline → `tools/tw_fallback.py`.
- [x] Celular 375 px: página inicial rolava 63 px de lado (hero e números) → coluna `minmax(0,1fr)`; abas do Monitoramento de IPI cortavam o texto →
  rolam dentro da pílula; topo da tela dos aprovadores (modo master) rolava 188 px → «Ver como» desce de linha.
- [x] Auditoria automática (iframe, 30 telas): 1440 claro, 375 claro e 375 escuro.

## Update 25 (04/12/2026) — envio para a Prexx, link pessoal, convite formatado, próximos cadastros e planilhas
Pedido: a Mariana não achou o envio do e-mail para a Prexx com a planilha; link só do subsistema de IPI por usuário; convite com link clicável e
estilizado no WhatsApp e no e-mail; no subsistema de IPI, os itens em desenvolvimento com o IPI pela regra; planilhas Excel revisadas em design.
Causa do «não existe»: `.ap-pxbox` só aparece com item «IPI aprovado» (no banco real: 13 liberados, 0 assinaturas válidas, 0 aprovados).
Decisões (grilling, todas «sim»):
- Q1 quadro da Prexx sempre visível (Mariana e master): número esperando, últimos envios; com 0, o motivo. Sai do Gmail dela.
- Q2 envio guiado em 3 passos: baixar a planilha → abrir o rascunho → marcar «Pendente aprovação Prexx». Nada é enviado sozinho.
- Q3 Para: Bruna e Maria (Prexx); Cópia: Italo.
- Q4 link pessoal `/ipi/<usuário>` (logado → aprovação; senão entrada com o usuário preenchido) em Configurações › Usuários e no convite dos aprovadores.
- Q5 WhatsApp com negrito e link em linha própria; e-mail com texto limpo + «Copiar e-mail formatado» (cartão HTML com «Criar minha senha»).
- Q6 «Próximos cadastros» na tela dos aprovadores: DES em Em cotação e Pedido confirmado com o IPI pela regra e o motivo; só consulta.
  (Cópia do banco: 377 itens, 287 Em cotação e 90 Pedido confirmado; 327 a 10,4 e 50 a 2,6; 189 caem em «padrão, conferir».)
- Q7 padrão único das planilhas (faixa de título, cabeçalho, zebra, formatos, larguras, filtro, impressão, aba de filtros).
- Q8 planilhas de IPI: só estilo (cabeçalho na linha 1, mesmas colunas); F-008 não muda.
- Q9 maquete antes de implementar: `maquetes/update25/` (5 abas).
- [x] Maquete pronta (04/12/2026). As 5 abas aprovadas («Sim para todos», rodada 2 · Q8).

### Planilha de Produtos e códigos (rodada 2, «Sim para todos»)
Pedido: «a planilha precisa listar tudo, tudo mesmo, IPI, aplicações, cross, deixe num formato bonito».
- Q1 quatro abas: **Produtos** (uma linha por produto, todos os campos, e uma coluna por marca do cross: OEM, COFAP, NAKATA, MONROE,
  CORVEN, ISAPA, KAYABA, «Outros concorrentes» com a marca antes do código, Fornecedor), **Aplicações** (uma por veículo),
  **Cross** (uma por referência: código PERFECT, tipo, marca, código) e **Filtros aplicados**.
- Q2 IPI do Protheus (`bi03`) ao lado do NCM, no grupo Fiscal.
- Q3 respeita o filtro da tela (sem filtro = os 914); a faixa do título diz os filtros.
- Q4 Aplicações repete código, descrição, IPI, linha e sistema ao lado de montadora, modelo, versão, aplicação, anos, eixo e lado.
- Q5 Produtos no padrão + linha de grupos de colunas em cores suaves (Identificação, Fiscal, Medidas, Embalagem, Aplicações, Cross, Comercial),
  Código e Descrição congelados ao rolar para a direita, códigos do cross um por linha na célula (altura até 12 linhas).
- Q6 a Pesquisa de amortecedores usa o mesmo construtor e mantém a aba «DES e R-D».
- Q7 6ª aba na maquete + `.xlsx` real gerado da cópia do banco (`maquetes/update25/PerfectAmortecedores - Produtos e códigos - 04-12.xlsx`):
  Produtos 914 × 46 colunas, Aplicações 963, Cross 5.870. `features` fica de fora (só repete o Sistema).
- [x] 6ª aba e planilha real prontas (04/12/2026). [x] Formato aprovado («Approve, implement», 04/12/2026).

### Implementação do update 25 (04/12/2026) — checkpoint
- [x] Planilhas: `xlsx_estilo.py` ligado em `exporter.build` (todas as telas, com quem gerou e os filtros), Anomalias, Equivalências, Dados avulsos,
  Damping (`test_workbook`, mesmo layout) e IPI (`ipi._xlsx`, só estilo). `exporter._catalogo` em Produtos e códigos e na Pesquisa. Testes leem o
  cabeçalho pelo `freeze_panes` (`tests/xl.py`).
- [x] Prexx: `ipi.prexx_quadro`, `prexx_marcar`, `prexx_desfazer`, `prexx_envio_planilha`, `_copia_master` (Cópia = e-mail do administrador cadastrado;
  nada fixo no código), tabela `ipi_prexx_envios`; rotas `POST …/prexx/marcar`, `DELETE …/prexx/envio/<id>`, `GET …/prexx/envio/<id>.xlsx`.
  Front: quadro `.ap-px` em `aprovacao_ipi.js` (3 passos, estado vazio com o caminho, últimos envios, desfazer). Saiu o diálogo antigo.
- [x] Link pessoal: rota `/ipi/<usuário>` em `auth.py` (aberta no portão); faixa `.psd-ulk` em Usuários; ícone lucide `link`.
- [x] Convite: `app._convite_msg` (WhatsApp), `_convite_txt_email`, `_convite_html` (cartão), `_link_pessoal`; «Copiar e-mail formatado».
- [x] Próximos: `ipi.proximos` (EM COTAÇÃO / PEDIDO CONFIRMADO, IPI da regra); `.ap-pr` com filtros e «Mostrar mais»; a faixa «Selecionar todos»
  ficou dentro de `.ap-lista`.
- [x] Documentos: REGRAS_DE_NEGOCIO.md, DESIGN.md (6.4d, 6.4j, 6.7), regras_telas.py.
- [x] Cópia (5055): quadro com 2 aprovados → passos 1–2 (planilha 200, rascunho Para Bruna e Maria) → «Marcar 2 itens» → estado vazio com o
  histórico → «Desfazer» devolve os 2; próximos 377 (287 / 90), filtro e «Mostrar mais»; celular 375 claro sem rolagem lateral; Usuários com o link
  dos 3 aprovadores; convite com a mensagem formatada e o cartão HTML.
- [ ] Usuário: cadastrar o e-mail do administrador em Configurações › Usuários (é a Cópia do e-mail da Prexx); aprovar commit e reinício do app real.

### Ajuste do update 25 (04/12/2026, pedido do usuário depois de usar)
- Q1/Q2: sai o quadro `.ap-px` do topo (3 passos, caminho com 0 itens, «Últimos envios»). Volta o envio pela seleção, como no sistema principal:
  doca «Enviar para a Prexx (n)» (só «IPI aprovado») → baixa a planilha + rascunho no Gmail (Para Bruna e Maria, Cópia administrador, texto básico
  `TEXTO_PREXX`; sem cartão HTML) → diálogo «Marcar n itens como Pendente aprovação Prexx?» com «Desfazer». Saiu o botão «Pendente aprovação Prexx».
- Q4: o registro em `ipi_prexx_envios` fica no banco (para o «Desfazer»), sem tela. Saíram `ipi.prexx_quadro`, `prexx_envio_planilha` e a rota
  `GET …/prexx/envio/<id>.xlsx`.
- Q5: próximos ocultos por padrão na tela dos aprovadores; chave «Mostrar na tela dos aprovadores» em Monitoramento › Próximos cadastros
  (`rules.ipi_proximos_aprovadores`, `PUT /api/ipi/proximos-aprovadores`, só administrador). A aba do Monitoramento continua.
- [x] Código, testes (`test_integration` reescrito para a seleção e a chave), REGRAS_DE_NEGOCIO.md, DESIGN.md 6.4d, regras_telas.py.
- [x] Conferido na cópia (5055); commit 5651c65; app real reiniciado.

### Regra nova da Prexx (04/12/2026): a Prexx vem antes da assinatura da Mariana
Pedido: «Aprovação da Prexx vem antes, a mariana precisa deles para aprovar, não todos eles». Respostas (todas as recomendadas):
- Q1 só a Mariana espera a Prexx; o Gabriel Santos assina sem esperar; o Gabriel Gusmão continua depois das duas. Todos os itens passam pela Prexx.
- Q2 1ª etapa: falta enviar → Enviar para a Prexx (planilha + rascunho) → Pendente → Aprovado Prexx → a chave dela libera. «Aprovado Prexx» direto vale.
- Q3 dois cliques separados (Prexx aprova, ela assina). Q4 recusa = «Outro IPI» (apaga a marcação). Q5 vale pelo IPI (coluna `ipi_prexx.ipi`; vence se mudar).
- Q6 os Gabriels não veem a Prexx. Q7 «IPI aprovado» é o fim; cartões Pendente/Aprovado Prexx contam a 1ª etapa; chips da Mariana: Enviar para a Prexx,
  Esperando a Prexx, Pode assinar.
- [x] `ipi.py`: `na_prexx`, `prexx_estado`, `prexx_ok`, `_kpi_prexx` (pxenv/pxp/pxok), `assinar` exige «ok» para a Mariana, `prexx` só na etapa,
  `prexx_itens` = falta enviar; saíram `pxp`/`pxok` de `sit`; `ensure` cria a coluna `ipi`. Texto do e-mail: «novos itens da PERFECT».
- [x] Telas: `aprovacao_ipi.js` (r.px, chips, pílula, célula dela) e `telas/ipi.js` (linha da Prexx, cartão, ações em Em aprovação).
- [x] Testes (`test_integration`), REGRAS_DE_NEGOCIO.md, DESIGN.md 6.4d, regras_telas.py.
- [x] Conferido na cópia (5055); commit 52c4b4f; app real reiniciado (coluna `ipi` criada no banco real).

## Update 26 (08/12/2026) — módulo ECO (F-101, alteração de desenho vigente)

Pedido: módulo novo para ECO, na base da Validação, gerando Excel e PDF do F-101 na pasta do mês em
`G:\Drives compartilhados\DESENVOLVIMENTO\CONTROLE\10 - PROJETOS (DESENHOS)\ECO - Control\ECO <ano>`; uma aba no formato atual e outra
mais rápida (skills grilling e frontend-design).

### Fatos levantados
- Modelo: `ECO - Control\F-101 ECO MODEL - REV.02.xlsx`, abas «ECO - PERFECT» (área A1:N34, paisagem) e «ECO - SUPPLIER» (inglês, com fórmulas
  ligadas à PERFECT). PERFECT: C3 nº, G3 prioridade (S/A/B/C, os arquivos usam D), C4 elaborador, G4 `=TODAY()`, C5 revisor, N4/N5 X
  Aprovado/Rejeitado, C6 descrição, E7 fornecedor; linha 10 código/descrição, D Rv, E novo, H `=D+1`, I Estoque A/B, J Mercado D/E/F,
  K Trânsito S/N, L Pedidos S/N, M Fornecedor S/N, N Garantia 1/2/3; Atual A13 / Proposto I13, imagens da linha 14; legenda 15–29; rodapé I34.
  SUPPLIER: G3 Serious/High/Normal/Low; E6 visão geral em inglês; E7 Production (2 frases), E8 Stock (3 frases), E9 último pedido, H9 data;
  linha 12 código/posição, C cód. fornecedor atual, E rev, H cód. novo, J `=E12+1`, K Observation; Current/New da linha 15.
- Nomes reais: `F-101 ECO - <nº> - <códigos> - <FORN> - <cód forn> - REV.<rr>.xlsx/.pdf`; pastas `2026.01 - Janeiro` … `2026.12 - Dezembro`.
  Última: 19608 (dezembro) → próxima 19609. ECOs com par LD/LE têm dois pares de imagens (ex.: 19594).
- E-mail real da 19598 (25/11): assunto «ECO 19598 - AMD0128 (Medida entre o suporte e a capa protetora) - EWIN», para o Douglas Shiraishi
  (`douglas.jose@`), 6 pessoas em cópia. Não há marcador «TIME» no Gmail (é grupo de contatos; o conector não lê contatos).

### Decisões (grill, rodadas 1–3, todas aceitas)
| # | Tema | Decisão |
|---|---|---|
| Q1 | Itens | Qualquer código (amortecedor, PP, FECT, BDJ…); preenche o que o app conhece, o resto digitado |
| Q2 | Pessoas | Elaborador em lista com «Italo Cuellas» primeiro (Kenzo Kian, Ana Júlia Barreto, Pedro Morais, Leticia Lemos); revisor sempre Douglas Shiraishi |
| Q3 | Número | Maior nº nas pastas do ano + 1, editável; confere de novo antes de gravar |
| Q4 | Modelo | Gerado do F-101 REV.02 real, fiel (duas abas, fórmulas, listas, legenda) |
| Q5 | Desenhos | «Atual» = revisão vigente em Desenhos (trocável); «Proposto» enviado (PDF/imagem); um par, «+ outro par» |
| Q6 | Inglês | Descrição traduzida pela IA (como a Validação), editável; posição do catálogo (TRAS. LD/LE → REAR RH/LH); Production/Stock pelas frases do modelo; último pedido = último em Pedidos em aberto daquele item com aquele fornecedor (`MP-<código>`) |
| Q7 | Impactos | Nada pré-marcado; cada impacto em branco com as opções da legenda; o app mostra dicas dos dados (pedidos em aberto, trânsito, estoque); gerar exige todos marcados |
| Q8 | Pasta | `ECO <ano>\<AAAA.MM - Mês>` do dia em que gera; cria pasta se faltar; pergunta antes de sobrescrever; PDF pelo Excel do PC; testes redirecionam a pasta |
| Q9 | Desenhos | O Proposto sobe para Desenhos como revisão nova (marcado por padrão); a ECO fica no histórico do app |
| Q10 | Abas | «F-101» = formulário que imita o papel; «ECO rápida» = arrastar desenho atual e novo, o app reconhece código/rev/fornecedor e preenche tudo, descrição em uma linha, impactos, gerar. Mesmos arquivos. Lógica da rápida revista ao máximo |
| Q11 | Lista | ECOs do ano (lidas da pasta) com busca, abrir PDF e «Nova ECO a partir desta», junto das duas abas |
| Q12 | Menu | «ECO» no menu lateral, ícone de dois documentos com seta de troca |
| Q13 | E-mail | Gmail: o app abre o rascunho (texto) e a pasta com os 3 arquivos para arrastar; nada é enviado sozinho |
| Q14/Q19 | Para | Douglas Shiraishi, `douglas.jose@perfectbrasil.com.br` |
| Q15/Q21 | Assunto | «ECO Nº <nº> - <código> (<resumo>) - <FORN>», fornecedor como nos arquivos (EWIN, ZS, XGM); resumo sugerido pela IA e editável; saudação pela hora |
| Q16 | Anexos | Desenho novo `AMD0128 - EWIN - DYF51676 - REV.05.pdf`, anterior `… - REV.04.pdf`, guardados numa pasta do app (não no G:); no G: só o xlsx e o pdf da ECO |
| Q17 | Aprovação | Gerada com X em Aprovado; se o Doug rejeitar, marca «Rejeitada» no histórico e gera de novo com X em Rejeitado |
| Q20 | Cópia («TIME») | As 6 pessoas da cópia da ECO 19598 (sem o Kleber), gravadas como «Time da ECO», editáveis em Configurações |
| Q22 | Marcador | O app não mexe no Gmail; o usuário aplica o marcador «ECO» depois de enviar |

### Checkpoints
- [x] Grill fechado (rodadas 1–3).
- [x] Maquete das telas (lista, F-101, ECO rápida, menu) nos dois temas, aprovada («Aprovo, pode programar», `maquetes/eco_maquete.html`).
- [x] `eco.py` (tabela `ecos`), rotas `/api/eco…`, tela `telas/eco.js` (abas F-101 · ECO rápida · ECOs do ano), menu com o ícone `eco`, `.psd-eco*` em marca.css,
  Configurações › Regras de negócio («Sugerir textos da ECO com o Claude» e «Time da ECO»). Tabela `ecos` criada sob demanda (`eco.ensure`).
- [x] `tests/test_eco.py` (regras, fluxo completo com dublê do Claude e G: falso); REGRAS §14, DESIGN §6.4l, regras_telas «eco».
- [x] Suíte inteira verde (10/10), mapa do código, conferido na cópia: ECO 19609 (AMD0128, E-WIN) gerada com xlsx + PDF pelo Excel do PC em «2026.12 - Dezembro», anexos, link do Gmail (Para, 6 em Cc, assunto), Rejeitar (X em Rejeitado, assunto «REJEITADA»), «Nova ECO a partir desta» (19610, REV.05→06), lista com busca, F-101 e rápida no claro e no escuro. Corrigido na conferência: logo da folha (classe `.logo` colidia com a do app → `.flogo`), folha cabendo na coluna, selects da folha sem a seta nativa que cortava a letra, «Forn.» no cabeçalho, resumo em minúscula no meio da frase do e-mail (`meio_frase`).
- [x] Commit `1d62d5a` e app real reiniciado (08/12/2026).

## Update 27 (08/12/2026) — ECO etapa 2: Google Tradutor, par LD/LE, medida alterada, «Itens alterados», envio como no IPI

Pedido: overview pelo Google Tradutor; a ECO ver se o item tem lado e alterar o par também, como a Validação, e deixar selecionar a medida
alterada; um menu como Validações com todos os itens alterados por ECO do app; a animação do envio do e-mail como no subsistema de IPI, com
as cores do app (skill grilling; «Sim, todas»).

### Fatos levantados
- Par LD/LE: `validacao.par(code)` — planilha Lados (`side_pairs`) e, sem par ali, a aplicação do servidor (`_par_aplicacao`, só com um código
  único); item com LD/LE num código só (ex.: AMD0128) não tem par.
- Medidas: `validacao.familias()` lê a lista de cada família dos modelos F-008 (coluna B, linhas 10–34); a Validação marca o número em
  quadrado vermelho na posição da medida no desenho (`dados.linhas[].pp/pf`, `marcar()`).
- Histórico da Validação: contadores por situação, filtros (busca, fornecedor, família, tipo), tabela e «Baixar Excel».
- IPI: não há animação de envio própria; o roteiro é a doca que sobe (`ap-doca`, número que rola, brilho no botão principal) → rascunho no
  Gmail → «Depois de enviar, marcar…?» → aviso com «Desfazer».

### Decisões (grill, rodada 1, todas aceitas)
| # | Tema | Decisão |
|---|---|---|
| Q1 | Tradução | Google Tradutor automático pelo endereço gratuito (sem chave); se falhar, botão «Traduzir no Google» abre a página com o texto. Claude continua primeiro quando houver chave; texto editável |
| Q2 | Par LD/LE | Código LD ou LE com par (Lados ou aplicação) → o app avisa e põe o par como 2º item da mesma ECO, marcado (dá para tirar); descrição, medidas, revisões e cód. fornecedor vêm do item 1 |
| Q3 | Desenhos do par | Vigente do par achado em Desenhos; novo enviado na área do par, ou «um desenho só para os dois lados»; nada espelhado |
| Q4 | Medida alterada | Lista da família do item (família da última validação do código; sem ela, escolhida), uma ou mais, valor atual → novo, e medida livre; a 1ª frase da descrição e o resumo saem delas |
| Q5 | Marcação | Clique no desenho novo põe o quadrado vermelho numerado (opcional); F-101 e anexo com a marcação; Desenhos recebe o arquivo limpo |
| Q6 | Menu | «Itens alterados» no Desenvolvimento, abaixo de «ECO»: contadores (Rascunho, Aguardando o Doug, Enviada, Rejeitada), filtros (busca, Fornecedor, Medida, Ano), uma linha por item (par incluído), Baixar Excel; só ECOs do app; linha abre a ECO |
| Q7 | Envio | Roteiro do IPI com as cores do app: ao gerar, a doca sobe («ECO nº gerada», número que rola, «Abrir rascunho no Gmail» com brilho) → «Depois de enviar, marcar como enviada ao Douglas?» → situação «Enviada» + aviso com «Desfazer». Maquete antes |
| Q8 | Ficha | Sem seção na ficha do item por ora |

### Checkpoints
- [x] Grill fechado (rodada 1).
- [x] Maquete (medida alterada + par, doca do envio, «Itens alterados») nos dois temas, aprovada (08/12/2026).
- [x] Programar; testes; docs (REGRAS §14.1, DESIGN §6.4l «Etapa 2», regras_telas «eco» e «itens-alterados»).
  - [x] Servidor (eco.py): Google Tradutor (`_traduzir_google`, `link_google`), par LD/LE (`_sync_par`, `copiar_desenho`), família e medidas
    (`familia_do_item`, `_limpar_medidas`, `textos_medidas`, `_textos_auto`), marcas no F-101 e no anexo (`_png_proposto`), «Enviada»
    (`marcar_enviada`, `situacao`), lista `itens_alterados`; rotas `/api/eco/itens`, `/api/eco/<id>/enviada` e `.../proposto {copiar_de}`;
    Excel `itens-alterados`; menu «Itens alterados» em app.py; `salvar` aceita `resumo_sug` e mantém a medida livre sem nome.
    Teste `test_par_medidas_envio_e_itens_alterados` verde.
  - [x] Tela eco.js: faixa do par com a chave, rótulos LD/LE, «Usar o mesmo desenho do LD», bloco «Medida alterada» com marcação no desenho,
    origem do overview e «Traduzir no Google», `sugerir` automático sem redesenhar, doca do envio + «Enviou ao Douglas?», «Marcar como enviada»/desfazer.
  - [x] Tela nova `static/js/telas/eco_itens.js`, CSS em marca.css, ícone `languages`, `tw_fallback.py`.
- [x] Suíte verde (10/10, banco real intacto), mapa atualizado, conferido na cópia (ECO 3: AMD0138 + par AMD0139, LMAX 455 → 460,
  Google, marca no desenho e no anexo, «Usar o mesmo desenho do LD», gerar → doca → «Enviou ao Douglas?» → Enviada → Desfazer,
  Itens alterados com filtro Medida e Excel; claro e escuro). Ajuste achado na conferência: o overview traduzido sem redesenhar
  não ficava em itálico azul e a tela ainda perguntava «Não traduziu?» (`vivos` + `ovLead` em eco.js).
- [x] Commit e reinício do app real aprovados («Sim, commit e reinicie», 08/12/2026).

## Update 28 (08/12/2026) — ECO: região com zoom nos dois desenhos · Validação para Desenvolvimento · caixas em Produtos

Pedido: na ECO, selecionar a medida como na Validação (aproximar e selecionar a região nos dois desenhos, quadrado de borda vermelha sem
preenchimento); Validação também para itens em desenvolvimento; pesquisar as caixas dos itens em Produtos. Grill: «Sim, todas».

### Fatos levantados (agentes `explorador`)
- Validação: zoom 1–8× (roda no cursor, «+ − Ajustar Tela cheia», arrastar move com zoom > 1, rodinha apertada sempre); ponto `[x,y]` por
  desenho (`pp`/`pf`); retângulo `[x,y,w,h]` só na máscara e no recorte do damping. Não há componente reutilizável: o zoom vive dentro de
  `validacao.js` (passo 3).
- DES: o servidor já aceita `kind="des"` (`validacao.aba`, `criar`, nomes «DES»); o R-D está preso na tela (`validacao.js` manda `kind:"rd"`,
  aba só no R-D em `desenvolvimento.js`). «Em andamento» só tira ITEM RECEBIDO; a cópia não tem CANCEL%.
- Caixas: `products.package_code` (texto, com sufixo M/B) + `packaging_boxes(code, raw_dims…)`; busca `queries._where` não usa caixa; a lista
  não tem filtro nem coluna. Cópia: 25 caixas, 913 de 914 produtos com caixa.

### Decisões
| # | Tema | Decisão |
|---|---|---|
| Q1 | Gesto na ECO | Zoom da Validação nos dois desenhos; com a medida armada, arrastar desenha o retângulo; sem medida, arrastar move (rodinha sempre); Esc cancela, Delete tira |
| Q2 | Dois desenhos | Região por medida no vigente e no novo, independentes; F-101 e os dois anexos marcados; Desenhos recebe limpo; «Usar o mesmo desenho do LD» copia as regiões |
| Q3 | Marca | Retângulo de borda vermelha 2 px sem preenchimento, nº numa etiqueta acima do canto esquerdo, por fora; marca de ponto antiga vira quadrado pequeno |
| Q4 | Validação | Não muda (ponto + quadradinho no F-008) |
| Q5 | Validação DES | Desenvolvimento ganha a aba «Validar itens» igual à do R-D; tela Validação: «Pendentes» conta os dois, filtro Tipo separa |
| Q6 | Cancelados | Fora da lista «Validar itens» (status CANCEL%), no R-D e no DES |
| Q7 | Caixas | Busca geral acha pelo código da caixa (base acha M/B); filtro «Caixa»; coluna «Caixa» com as medidas no title |

### Checkpoints
- [x] Grill (rodada 1, todas aceitas).
- [x] Maquete (região na ECO, aba no Desenvolvimento, caixa em Produtos) nos dois temas, aprovada.
- [x] Programar; testes; docs (REGRAS §2/§13/§14.1, DESIGN §6.4l, regras_telas). ECO: `eco.py` (`_regiao`, `_png_marcado`) + `eco.js` (zoom e região no document, porque a tela cheia tira o desenho do `#ecoc`). DES e caixas feitos pelo `executor`, conferidos aqui.
- [x] Conferido na cópia: região no vigente e no novo (com zoom), tela cheia, Esc, Delete, anexos marcados; aba DES (261 pendentes); Pendentes «R-D 61 · Desenv. 261»; Produtos `q=pp025`, `caixa=PP041` (151) e a coluna com as medidas.
- [x] Suíte verde, mapa; commit `4f76d72` e reinício (09/12/2026).

## Update 29 (09/12/2026) — anos finais · Brands pelo OEM · Validação DES com fotos · menu · posição 3D no veículo

Pedido: revisar os anos de aplicação (ano final vazio não pode) em Aplicações e Produtos; Brands com o item PERFECT pelo OEM do servidor;
validação de Desenvolvimento só com o projeto PERFECT e imagens (diferenças, fotos) arrumadas na região do Excel; Compra e Envio de amostra
no grupo Desenvolvimento; a ideia do update 23 (Q14) do 3D com a posição do item no veículo em Aplicações. Grill em 2 rodadas.

### Fatos levantados (agentes `explorador` + cópia de 27/11)
- Anos: só o servidor deixa ANO_FINAL vazio — 315 de 963 `applications` (304 produtos) e 678 de 2.985 `rd_projects`; os 1.898
  `catalog_vehicles` (CatalogoAMD) estão completos. A Fraga (`fraga_veiculos`, 75.850) casa 301 das 315 por marca + veículo + início ±2
  (270 Inativo com fim, 31 Ativo); 14 sem casamento. `applications.year_note` existe e está vazio.
- Brands: o servidor liga montadora → PERFECT em DESENVOLVIMENTO_CONCORRENTES, CONCORRENTE='OEM' (ID → DESENVOLVIMENTO_PRODUTOS.ID cujo
  CODIGO é AMD; REFERENCIA = código da montadora), já em `ds_concorrentes`. MOTORCRAFT: 4 dos 6 sem PERFECT ganham, 33 confirmados, 0
  divergências; BPROAUTO (todos já têm) e MOTRIO (10 sem) não têm OEM. Lista PERFECT: 1.286; catálogo **e** DES = 517.
- Validação: DES e R-D exigem PERFECT + fornecedor (`gerar`); F-008 aba 1 PERFECT em S10:AJ34, fornecedor em A37:R57 (≈ 900×380 px);
  aba 2 PERFECT R11:AI25, fornecedor A28:Q48. Não há fotos extras. G: do DES: `Amortecedores\DESENVOLVIMENTO\1 - Projetos e validacoes`,
  78 pastas «Nº- AMD…» (última 77), F-008 na subpasta `VALIDAÇÃO`, par LD/LE na mesma pasta.
- Menu: grupo «Amostras» (amostras, envio) em `app.MENU`.
- 3D: sem modelos livres de carro por marca na web (os nomeados são pagos ou sem licença clara); livres e genéricos: Kenney Car Kit e
  Quaternius (CC0). Veículo mais frequente por montadora: Toyota Corolla, Honda Civic, Citroën C3, Fiat Uno, Ford Ka, Jeep Compass,
  Chevrolet Tracker, VW Saveiro, Renault Sandero, Mercedes Sprinter, Scania R124… Eixo/lado em 931 das 963 aplicações.

### Decisões
| # | Tema | Decisão |
|---|---|---|
| Q1 | Ano final | Servidor vazio → Fraga: Inativo = fim da Fraga; Ativo = ano corrente («em produção»); sem casamento = ano corrente («sem ano final no servidor nem na Fraga»). Servidor com valor prevalece. Vale em Aplicações, Produtos, ficha, Excel e DES/R-D; refeito a cada sincronização |
| Q2 | Brands | OEM do servidor como 3ª fonte do Código PERFECT (vínculo manual > base de marcas > OEM), dica «pelo OEM do servidor». **Lista e cartão PERFECT: só itens no catálogo E no DES ao mesmo tempo** (517) |
| Q3 | Validação DES | Passo 1 só com o projeto PERFECT + quadro «Fotos e diferenças» (soltar ou Ctrl+V); fornecedor obrigatório, código do fornecedor opcional; aprovar não sobe nada a Desenhos. R-D não muda |
| Q4 | Fotos no F-008 | Até 6, na região do fornecedor (A37:R57): 1 inteira · 2 lado a lado · 3–4 em 2×2 · 5–6 em 3×2; proporção mantida, centradas, legenda curta opcional; aba 2 sem a região do fornecedor; números das medidas no desenho PERFECT |
| Q5 | G: do DES | `DESENVOLVIMENTO\1 - Projetos e validacoes\<Nº>- <AMD>\VALIDAÇÃO`: nº = maior + 1; item ou par com pasta usa a dela; reprovada em `REPROVA`; G: fora = aviso + «Copiar para a pasta»; copia xlsx e pdf |
| Q6 | Menu | Sai o grupo Amostras; Desenvolvimento: Desenvolvimento, Redesenvolvimento, Compra de amostras, Envio de amostra, Validação, ECO, Itens alterados, Desenhos, Damping force, Monitoramento de IPI (contadores ficam) |
| Q7 | Posição 3D | Three.js em Aplicações e na ficha: carroceria semitransparente, 4 rodas, amortecedores do item em azul na posição (eixo × lado), outros cinza; girar com o mouse; vistas lateral, de cima e 3/4. **Base por montadora** = o veículo dela mais frequente no app, com a carroceria do kit livre (hatch, sedã, SUV, picape, van, caminhão), «Base: Toyota Corolla»; sem base = sedã; `static/modelos3d/<montadora>.glb` troca o genérico por um modelo real |
| Q8 | Download | Three.js (MIT, npm) + GLTFLoader em `static/vendor/`; Kenney Car Kit (CC0) — só as 6 carrocerias em `static/modelos3d/`; tamanhos informados |

### Checkpoints
- [x] Grill (2 rodadas; Q2 mudou para «catálogo e DES ao mesmo tempo», Q5 pasta do projeto no G:, Q7 base por montadora).
- [x] Downloads conferidos (09/12): three 0.187.0 (npm, MIT; tgz 4,57 MB; usados `three.module.js` 643 KB + `three.core.js` 1.440 KB +
  GLTFLoader 117 KB + BufferGeometryUtils 38 KB + SkeletonUtils + OrbitControls 40 KB) e Kenney Car Kit 3.1 (CC0; zip 4,59 MB; 7 .glb de
  168–235 KB + `Textures/colormap.png` 12 KB). Rodas nomeadas `wheel-(front|back)-(left|right)`, frente +Z, esquerda +X (lado do motorista,
  conferido). Cópia só da maquete em `maquetes/update29/` (3,56 MB).
- [x] Maquete `maquetes/update29_maquete.html` (dois temas) aprovada («Aprovada, programe», 09/12/2026).
- [x] Programar; testes; docs (REGRAS §15, DESIGN §6.4m, regras_telas «aplicacoes», «brands», «validacao»).
  - [x] Q1 `anos.py` (+ database, data_pipeline, fraga, loaders; `yrH`/`ANO_NOTA` em core.js). Q2 `brands._oem_index` + selo OEM; PERFECT = catálogo e DES.
  - [x] Q3–Q5 `validacao.py` (fotos, `_grade_fotos`, `_pasta_projeto`, `G_DES_RAIZ`), rota `/api/validacao/<id>/foto`, `validacao.js` (quadro de fotos, Ctrl+V). Q6 `app.MENU`.
  - [x] Q7 `static/js/posicao3d.js` (`PSD3D.painel`, tabela `BASE`), import map em page.html (só carrega em Aplicações e na ficha), `/api/modelos3d`,
    ganchos em `catalogo.js` e `item.js`, `.psd-3d` / `.psd-apl3d` e tokens `--palco` `--amort` `--amort-out` em marca.css. A classe do painel da ficha
    é `.psd-3d-mini` (`.mini` colidia com `.mini div{display:flex}` antigo e empilhava o cabeçalho).
  - [x] Testes: `test_validacao.test_desenvolvimento_projeto_e_fotos`; `test_integration.test_39_update29_ano_final_oem_menu_e_3d`. Seed: DES de 1 em 25
    códigos usa um produto do catálogo (sem isso a lista PERFECT ficava vazia).
- [x] Suíte verde (10/10; o «banco real alterado» da rodada foi o app real aberto às 17:13 durante os testes), mapa, conferido na cópia
  (3D em Aplicações e na ficha nos dois temas, DES AMD01113 «Dianteiro, lado direito» pela descrição, quadro de fotos com 3 fotos).
- [x] Commit `c1e522e` e app real reiniciado («Sim, commit e reinicie», 09/12/2026).


## Update 30 (09/12/2026) — o carro da aplicação em 3D, GSAP e o painel «Raio-X»

Pedido: «use o /ui-ux-pro-max e um motor de animação melhor para mostrar exatamente o carro da aplicação e melhore o design para ficar
surpreendente». A skill ui-ux-pro-max está instalada só com o SKILL.md (sem o script de busca nem as referências): valem as regras da tabela
de prioridades dela (acessibilidade, movimento reduzido, contraste nos dois temas, desempenho). Grill em 1 rodada, todas aceitas.

### Fatos levantados
- 963 aplicações em 277 modelos (catálogo); com DES/R-D, 380 modelos. Cauda longa: 25 modelos = 28 %, 100 = 64 %.
- Modelos 3D livres de carros reais não existem para quase nenhum (os nomeados são pagos ou sem licença clara; Sketchfab CC-BY exige login).
- GSAP 3.15.1 (npm): licença Standard «no charge» (gratuita, inclusive plugins); pacote descompactado 5,98 MB, usado só o `gsap.min.js`.

### Decisões
| # | Tema | Decisão |
|---|---|---|
| Q1 | Carro exato | Carroceria gerada pelo app com as medidas reais do modelo **e da geração** (comprimento, largura, altura, entre-eixos, carroceria), pesquisadas na web para os 380 modelos, em tabela no app com a fonte; rótulo «Honda Civic 2017–2021 · 4,64 m · sedã». `static/modelos3d/<montadora>-<modelo>.glb` (modelo real baixado pelo usuário) troca a gerada |
| Q2 | Motor | Three.js (fica) + **GSAP 3** para a animação; iluminação de estúdio com reflexos, sombra macia, brilho no amortecedor do item; desenha só enquanto algo se move |
| Q3 | Visual | **Raio-X**: carroceria de vidro com bordas acesas (fresnel), suspensão inteira à vista, amortecedor do item em azul aceso, fundo azul-marinho com grade no piso; cotas da planta técnica no chão (comprimento e entre-eixos); dois temas |
| Q4 | Animação | Ao escolher a linha: câmera voa até o canto do item, a carroceria nasce das linhas do piso, o amortecedor faz um curso completo (comprime e estende, a roda acompanha) e uma etiqueta ancorada aponta «AMD3301 · Traseiro esquerdo»; depois repouso com pulso lento. «Reduzir movimento» do Windows = tudo aparece sem movimento |
| Q5 | Onde | Aplicações e ficha (como hoje) + botão «Tela cheia» (Esc fecha), vistas 3/4, Lateral, De cima |

### Checkpoints
- [x] Grill (1 rodada, todas aceitas: «Sim, todas»).
- [x] Medidas pesquisadas em 3 rodadas (18 agentes; todo número de página aberta, URL na fonte; 1ª tentativa «de memória» descartada). 545 linhas de geração (`scratchpad\dimensoes_todas.csv`). 374 modelos (6 de montadora vazia eram duplicatas): 309 completos, 25 parciais, 40 sem nada (quase todos caminhões/ônibus antigos, fichas só em PDF ou «N/I») = 94% das aplicações com as 4 medidas, 97% com alguma. Descartadas larguras impossíveis (Monza/Opala no carzin, Silverado com retrovisores); Logus = sedã. Amostra conferida (Strada, Gol, Onix, Focus, Hilux, Tracker, Polo): plausível. Lacunas: medida que faltar usa a típica da carroceria, rotulada «medida típica»; geração sem linha usa a geração mais próxima; moto (CG 150) não desenha carro.
- [x] Download do GSAP aprovado («Sim, baixe»): gsap-3.15.1.tgz 1,62 MB, sha1 conferido com o npm; no app só `static/vendor/gsap/gsap.min.js` (72 KB) + LICENCA.txt.
- [x] Maquete `maquetes/update30_maquete.html` (dois temas) aprovada («Aprovo, programe», 09/12/2026).
- [x] Programar; testes; docs (10/12/2026): `posicao3d.js` reescrito (cartão Raio-X, achar/geracao/medida típica, moto, fonte, Tela cheia/Esc), GSAP em page.html,
  CSS `.psd-3d`/`.rx-*` + tokens `--rx-*` (saíram `--palco/--amort`), kit Kenney apagado, `/api/modelos3d` lista `<montadora>-<modelo>.glb`, test_39 estendido,
  DESIGN §6.4n, REGRAS §16, regras_telas. Conferido na cópia: EcoSport sem montadora, Corolla E210 traseiro esquerdo, City na ficha (escuro), Tela cheia/Esc.
  Histórico: addons em `static/vendor/three/addons/{environments,postprocessing,shaders}`; `static/modelos3d/dimensoes.json`
  (374 modelos, 545 gerações; chave «MONTADORA|MODELO»; valor [ano_ini, ano_fim, geração, carroceria, [C,L,A,EE] mm|null, fonte]; casa 942/963 aplicações da cópia;
  montadora vazia → procurar por «|MODELO»); `static/js/raiox.js` (módulo ES, motor portado da maquete; `painel(raiz)` → mostrar(c,{axle,side,code,texto}),
  irPara, repetir; c = {id,tipo,L,W,H,WB em m, tip:[bool×4] medida típica, glb?}). Falta: reescrever `posicao3d.js` (marcação .rx-palco/.rx-hud/.rx-ctl/.rx-pe da
  maquete, geração pelos anos, medida típica por carroceria, moto sem carro, fonte no rodapé, Tela cheia/Esc, import dinâmico de raiox.js mantendo o ?v),
  `<script>` do GSAP em page.html, CSS `.psd-3d` + tokens --rx-*, apagar o kit Kenney, testes (test_39 + novo), REGRAS/DESIGN §6.4n/regras_telas.
- [x] Suíte verde, mapa, conferido na cópia; commit `620ef9d` e reinício (10/12/2026).

#### Update 30 · piloto de modelos 3D reais (10/12/2026)
Decisões (Q1–Q7 aceitas): 20 veículos mais usados; um `.glb` por geração (`<montadora>-<modelo>-<ano_ini>.glb`), senão desenho; download pela API com
`SKETCHFAB_TOKEN` no `.env` (o usuário cria a conta); folha de aprovação `maquetes/piloto3d_candidatos.html` (27 escolhas aprovadas; Mobi, Fiorino, Novo Uno,
Palio 2011, EcoSport 1ª, Fit 2ª e Fusion 2006 ficam desenhados); redução por `tools/modelo3d.py` (pygltflib + fast-simplification no .venv, ≤ 80 mil triângulos,
sem texturas); rodas/chassi desenhados somem com modelo real; `.glb` fora do Git, `creditos.json` no Git, autor no rodapé.
Lista aprovada (uid de cada escolha): scratchpad `lista_aprovada.json` (gerada da folha).
- [x] Código: `tools/modelo3d.py`, `posicao3d.js` (arquivo por geração, créditos), `raiox.js` (vidro mais fraco, rodas somem; correção: outra linha do mesmo
  carro durante o «nascer» deixava a carroceria presa no piso), `.gitignore`, `creditos.json` vazio, test_39, REGRAS §16, DESIGN §6.4n, regras_telas.
- [x] Token gravado pelo usuário; 27 baixados (download agora confere o tamanho e tenta de novo: o Sentra veio cortado na 1ª vez).
- [x] Conferência (silhueta de lado de todos + painel na cópia): `_limpar` no `reduzir` (piso, cenário, peças soltas, estepe abaixo do chão, chão
  escaneado), triângulos repetidos fora (Hilux tinha metade em dobro e estourava no branco), vidro proporcional às camadas (`uK` no raiox.js).
  Girados 180°: Palio, Civic 2011, Fit, Compass, Fiesta 2002; Pajero 1999 vinha com Z para cima. Saíram: Ka 2008 (Forza Horizon 2) e Sentra 2007
  (rodas fora do lugar). Focus 2014 = cópia do 2013 (duas linhas da mesma geração na tabela). Lista aprovada em `tools/modelo3d_lista.json`.
- [ ] Suíte, mapa, commit e reinício com aprovação.

### Update 31: carro pintado (pedido de 10/12/2026, antes do commit do piloto)

«Deixe com as cores, não nesse formato de luz, faça um polimento». Perguntas Q1–Q6 aceitas («Sim, todas»): estúdio claro (grafite no escuro), sombra no piso,
sem grade nem brilho; pílula «Pintura | Raio-X» (Pintura é o padrão; o amortecedor do item em laranja através da lataria); cores do próprio arquivo,
carro desenhado em prata perolada; imagens até 1024 px, até 80 mil triângulos, até 5 MB por modelo; cotas escuras com rótulo branco; laranja só no
amortecedor e no anel; o carro pousa no piso em vez de subir do corte. Maquete antes do app.
- [x] `tools/modelo3d.py` reduz material a material: guarda cor, metal, rugosidade, emissão, transparência e a imagem de cor (Pillow, 1024 px, JPEG ou PNG);
  leva a coordenada de textura na simplificação (`replay_simplification` dá o mapa vértice antigo → novo); normais com vinco de 50°; faces dos dois lados
  (a Hilux tinha lataria virada para dentro); sai também a face deitada rente ao piso (resto de chão escaneado). 4º argumento: pasta de saída.
  Corolla 3,8 MB, Hilux 2016 2,9 MB, Fusion 2,4 MB, Focus 2,5 MB.
- [x] Maquete `maquetes/update31_maquete.html` (motor real copiado em `maquetes/update31/`): Corolla, Hilux 2016, Fusion e Onix desenhado, nos dois temas e modos.
  Cotas do lado da câmera (o rótulo não cai em cima do carro) e o do comprimento mais à frente (não cobre o do entre-eixos na lateral).
  Testado e descartado: vidro escuro no carro desenhado por cor de vértice (borda serrilhada).
- [x] Maquete aprovada (10/12/2026). No app: raiox.js e posicao3d.js da maquete, estilos `.rx-pint` em marca.css, DESIGN §6.4n, REGRAS §16, regras_telas.
  Ajuste no app: o painel real tem ~490 px e a pílula não cabia no pé do palco; foi para o alto à direita (medidas a 56 px, etiqueta abaixo de 100 px).
  Palco que ficou transparente uma vez (esmaecer interrompido, não reproduzido): cada `mostrar` agora zera o esmaecer antes de começar.
- [x] Os 26 modelos refeitos com cor: todos até 5 MB (o redutor aperta e refaz até caber); Compass 130 mil e Ranger 1998 104 mil triângulos (peças soltas).
- [x] Suíte verde (10/10, 252 s), mapa, commit 0238207 (piloto + carro pintado) e app real iniciado na porta 5000 (10/12/2026).

### Update 32: Envio de amostra em lotes e «Acompanhamento dos envios» (pedido de 10/12/2026)

Pedido: novo módulo «Acompanhamento dos envios» (lead time do preço FOB e do desenho do fornecedor depois da amostra enviada, ligado à Compra e ao Envio);
Envio de amostra refeito no molde da ECO/IPI; planilhas visuais; 3 rascunhos de e-mail (frete para o Erik, pedido para a Adriana, fornecedor em inglês),
sempre com o time em cópia; contatos de ZS, E-WIN e XGM no banco; arquivos em `G:\...\7 - ENVIO DE AMOSTRA` seguindo a lógica das pastas.
Exploração: as 3 planilhas de dezembro/ZS (ENVIO: cliente, pedidos 1–3 com total e aviso de US$ 1.000, informação de exportação, aba PACOTES e FORN.;
PEDIDO: igual em pedidos; SAMPLES: lista em inglês com «ZS NO» e «FOB PRICE» para o fornecedor preencher, aba PACKAGES). A busca da skill ui-ux-pro-max não
está instalada (só o SKILL.md): direção pelas regras de prioridade dela e pelo DESIGN.md.
- [x] Perguntas 1ª rodada (10/12/2026): Q1 só amortecedor (AMD; ZS, E-WIN, XGM; outras linhas ficam na lista sem lote) · Q2 lote = fornecedor + mês,
  2º lote do mês vira «Parte 2» (pasta `Parte N`, «PART II») · Q3 pedidos de até US$ 1.000 divididos pelo app (dá para mover item) · Q4 valor = `price_usd`
  da Compra, pesos da Compra (sem bruto: líquido + 0,5), caixas digitadas (sugere a última), contenção 0,8 kg por caixa, tudo editável · Q5 rascunhos no
  Gmail, nada enviado · Q6 «Time do envio de amostra» em Regras de negócio (começa igual ao Time da ECO) em cópia nos 3 e-mails · Q7 saudação pela hora,
  «Dear» + 1º contato do fornecedor, assuntos do modelo, textos editáveis · **Q8 sim, mas as 3 planilhas ganham um desenho novo, personalizado e bonito,
  com o logo PERFECT e todos os dados para fazer o pedido e cotar o frete** (nomes, pasta e REV como hoje) · **Q9 só criar a pasta PROJETOS (e Arquivos)
  por enquanto** · Q10 tabela de fornecedores com contatos; EX da ZS = EX0002117 (o da planilha) · **Q11 o preço e o desenho vêm dos dados de
  Desenvolvimento do servidor (Power BI): ao lançar o preço o FOB aparece lá e o item passa a «PENDENTE DESENHO FORNECEDOR»**; manual e metas sim ·
  Q12 histórico de 2026, menu abaixo de Envio, links SC/lote, «Retorno completo» próprio.
- [x] 2ª rodada (10/12/2026, «Aceito todas»): Q13 FOB recebido = 1ª sincronização com `FOB_FINAL` (extra do rd_projects) no código; desenho recebido =
  1ª sincronização em que «PENDENTE DESENHO FORNECEDOR» sai, depois do FOB; entre os dois a linha diz «Pendente desenho fornecedor» (laranja); marcação
  manual para o resto · Q14 quem já tem FOB na 1ª leitura = «Retorno antes do acompanhamento», sem dias, data manual, fora das médias · Q15 três planilhas
  novas (ENVIO para cotar o frete, PEDIDO para lançar, SAMPLES em inglês com «<FORN> NO» e «FOB PRICE» destacados), logo PERFECT, dados do cadastro do
  fornecedor (sai a aba FORN.), exportação junto do item · Q16 maquete com as 3 planilhas de exemplo (itens de dezembro/ZS) para abrir no Excel.
- [x] Maquete `maquetes/update32_maquete.html` (porta 5070) + 3 planilhas de exemplo em `maquetes/update32/` (gerador protótipo no rascunho:
  `proto32/planilhas32.py`, vira o construtor do app). Dados da E-WIN conferidos na aba FORN. (EX0002110, Yuhuan, 317602); XGM não está na aba.
- [x] Aprovação da maquete pelo usuário (11/12/2026, «Aprovar e construir»; antes, «No acompanhamento dos envios utilize algo parecido com o que tem em
  lead time», já na maquete).
- [x] Construção (11/12/2026): `envios.py` (cadastro dos fornecedores em `supplier_ex`, `envio_lotes`, `envio_retornos`, lotes, pastas, e-mails, fotos do
  Desenvolvimento), `envios_xlsx.py` (as 3 planilhas, do protótipo), rotas `/api/envios/*` e settings `envio_time` / `envio_meta_fob` / `envio_meta_desenho`
  em `app.py`, Excel `acompanhamento-envios` em `exporter.py`, telas `telas/envio.js` (refeita; a lista antiga é «Todos os envios») e
  `telas/acompanhamento.js`, Configurações (time, metas, cartões dos fornecedores), CSS `.psd-env*` / `.psd-acp`, `regras_telas.py`, REGRAS §17, DESIGN §6.4o,
  `tests/test_envios.py`. ZS: EX0002116 → EX0002117 uma vez (setting `envio_ex_zs`), também no seed do `database.py`.
  Decisão de 11/12/2026: os envios antigos da ZS (393, já migrados no banco real) ficam na EX0002117; não voltam para a EX0002116.
- [x] Conferência na cópia (porta 5055): montar lote com itens sem fornecedor, divisão automática que se refaz ao mudar valor (até mover um item à mão),
  gerar (3 planilhas + Arquivos/PROJETOS no rascunho, nunca no G:), parte 2 sugerida, marcar enviadas → Acompanhamento → desfazer, refazer com REV.01,
  marcação manual de FOB, Excel, Todos os envios com seleção em lote, cadastro do fornecedor e regras salvas.
- [x] Testes completos (11/11), mapa e commit `25901c1` (11/12/2026, «Commit e reiniciar»); app real reiniciado. O app real aberto às 09:11 com o código novo já
  tinha criado as tabelas, a 1ª foto (58 amostras) e o EX0002117 da ZS (também nos 393 envios antigos da ZS).
### Update 33: nome do desenho (DES/RED) na Validação e na ECO · 10 fotos e foto do damping (pedido de 11/12/2026)

Pedido: na Validação de Desenvolvimento e de Redesenvolvimento, analisar o desenho e nomear «DES|RED - CÓD ITEM PERFECT - FORNECEDOR - CÓD FORNECEDOR - REV.00»;
o mesmo na ECO (os arquivos saem sem DES/RED). Validação de Desenvolvimento com 10 imagens e, na aba de damping, a foto do damping force.
Fatos (agente `explorador`): `validacao.nome_desenho` já faz «RED|DES - …» mas a REV é sempre 00 (a real vem de `drawings.apply`); em DES o desenho do
fornecedor não vai para o G: (`copiar_para_pasta`); fornecedor e código vêm de `ler_nome` (nome do arquivo) ou digitados, a leitura pelo Claude não os extrai;
ECO: `nome_anexo` «CÓD - FORN - CÓD FORN - REV.rr», `nome_eco` «F-101 ECO - …», sem DES/RED e sem saber a origem do item; fotos `MAX_FOTOS = 6` só em DES,
grade 3×2 em A37:R57 do F-008; aba de damping só com o recorte do desenho (DES: PERFECT em R11:AI25; A28:Q48 vazia).
- [x] Perguntas (11/12/2026, «Aceito todas»): Q1 o nome novo é do desenho do fornecedor, em Desenhos e no G: (em DES passa a ir para a pasta VALIDAÇÃO) ·
  Q2 REV real (a de Desenhos) · Q3 a leitura do desenho também extrai fornecedor e código do fornecedor do carimbo; vale digitado > nome do arquivo > leitura;
  sem código do fornecedor o trecho sai do nome e a tela avisa · Q4 ECO: prefixo pela origem do desenho vigente; sem ele, pelo tipo em DES/R-D; senão RED ·
  Q5 ECO: anexos e o desenho para Desenhos no padrão novo; F-101 mantém o nome; EWIN como hoje · Q6 F-008 mantém o nome · Q7 10 fotos em DES, F-008 em 5×2 ·
  Q8 1 foto do ensaio de damping (DES), em A28:Q48 da aba DampingForce · Q9 arquivos antigos não mudam; maquete antes.
- [x] Maquete `maquetes/update33_maquete.html` (aprovada: «Aprovar e construir»).
- [x] Validação (`validacao.py`): `nome_desenho` com a revisão real (`proxima_rev`), `dados.desenho_nome`, leitura do carimbo (`_carimbo`, schema `carimbo`), prioridade digitado > nome > carimbo (`dados.origem_forn`), `MAX_FOTOS = 10` e grade até 5 × 2, `foto_damping` (rota `/api/validacao/<id>/foto-damping`; A28:Q48 da aba DampingForce).
- [x] **Interpretação** (avisar o usuário): o passo 1 da DES não tinha upload do desenho do fornecedor; para cumprir Q1, ganhou «Desenho do fornecedor (opcional)». Sem ele, nada vai para Desenhos (como antes).
- [x] ECO (`eco.py`): `prefixo_origem` e anexos/Desenhos com «DES|RED - …». Na cópia do banco, AMD0128 está em DES (ZS) e em R-D (E-WIN): o tipo vem da linha do fornecedor da ECO; sem ela, só se todas concordam; sem nada, RED.
- [x] Testes: `test_update33_desenho_do_fornecedor_em_des_carimbo_e_foto_damping`, 10 fotos e grade 5 × 2, `test_prefixo_des_red`, nomes da ECO com «RED - ».
- [x] Docs: REGRAS_DE_NEGOCIO, DESIGN §6.4c, `regras_telas.py`.
- [x] Conferido na cópia (5055): passo 1 DES (8 de 10, desenho opcional, origem embaixo dos campos), passo 4 (foto do damping: soltar, tirar, trocar), aprovar → Desenhos «DES - AMD0217 - ZS - DQ41746 - REV.00.png», VALIDAÇÃO com xlsx + pdf + desenho, PDF com fotos 4 × 2 e foto do ensaio na aba 2; prévia da ECO «RED - AMD0128 - EWIN - … - REV.06».

### Update 34: desenhos em PDF · Acompanhamento como aba do Envio · média no Dashboard · data real do desenho · gráficos de curva · F-008 da DES (pedido de 11/12/2026)

Pedido: desenhos da ECO e da Validação sempre em PDF; «Acompanhamento dos envios» vira aba do Envio de amostra, com uma média no Dashboard; conferir as amostras
da E-WIN e a data em que o desenho foi subido; prazo do desenho em até 1 mês; gerar os gráficos de comparação de curva na Validação; na DES, desenho do fornecedor
embaixo e fotos em cima; melhorar o layout do Acompanhamento com /ui-ux-pro-max.

Fatos (11/12/2026): as 6 amostras E-WIN enviadas em 24/06 apareciam «antes do acompanhamento» com desenho em 11/12 (dia da 1ª foto). No G: (pasta do item em
«1 - Projetos e validacoes») o desenho/F-008 da E-WIN apareceu 61 a 98 dias depois do envio (média 86); o servidor não tem data de upload do desenho, só
`DATA_APROVACAO`. Curvas Pf/Py só na tela (passo 4); os modelos F-008 não têm gráfico. F-008 DES: PERFECT em cima, fotos embaixo, desenho do fornecedor fora.

Decisões (aceitas em bloco, «Aceito todas»):
- **Q1** imagem (png/jpg/marcada) vira PDF de 1 página ao sair do app: Desenhos, G: e anexos da ECO; o original fica na pasta da validação/ECO; já salvos não mudam.
- **Q2** «Acompanhamento» = 4ª visão do Envio de amostra; sai do menu; `/acompanhamento-envios` e o número «Enviadas em <ano>» abrem a aba.
- **Q3** Dashboard: cartão «Retorno das amostras» com a média de dias envio → FOB e envio → desenho contra a meta, uma linha por fornecedor e quantas passaram da meta; clicar abre a aba.
- **Q4** a aba passa a usar média (sai mediana, p25–p75 e p90).
- **Q5** data do desenho: (1) a mais antiga em que «DES/RED - …» ou o F-008 daquele fornecedor aparece na pasta do item no G:; (2) `DATA_APROVACAO` do servidor; (3) a foto da sincronização. Com data real, entra na média envio → desenho mesmo com FOB «antes».
- **Q6** meta do desenho = 30 dias do envio (era 45); muda o padrão e o valor salvo; FOB continua 30.
- **Q7** botão «Gerar gráficos» no passo 4: PDF com as curvas Pf e Py «Curvas - AMD… - FORN - CÓD - REV.rr.pdf», copiado para o G: junto do F-008 ao concluir; o F-008 não muda.
- **Q8** F-008 DES com desenho do fornecedor: embaixo («Sample received») o desenho do fornecedor; em cima («OEM/Reference») PERFECT numerado à esquerda e fotos à direita. Sem desenho do fornecedor, como hoje.

- [x] Maquete `maquetes/update34_maquete.html` (/ui-ux-pro-max sem a base do plugin: regras de prioridade + DESIGN.md); aprovada («Aprovar e construir»).
- [x] PDF: `validacao.pdf_de_imagem` em `subir_desenho`, `copiar_para_pasta` e `eco._anexos`/`_subir` (JPEG 95 sem subamostragem). test_eco, test_validacao.
- [x] Acompanhamento: `envios.datas_g` (G: 1×/dia) + `DATA APROV` + foto; coluna `desenho_fonte`; meta 30 (migração `envio_meta_v34`); `_estat` = média e acima da meta; aba `PSDACOMP.view` no Envio; redirect da rota antiga; Excel com «Data do desenho vem de». test_envios.
- [x] Dashboard: cartão `#dret` «Retorno das amostras» (`.psd-ret`).
- [x] Curvas: `gerar_curvas` / `_desenhar_curvas` (PIL, A4 deitada) + `POST /api/validacao/<id>/curvas` + botão no passo 4; refeito ao concluir; vai ao G:; nova revisão sem ele.
- [x] F-008 DES com desenho do fornecedor: A37:R57 = fornecedor inteiro; S10:AJ34 = `_perfect_e_fotos`. test_validacao `test_update34_f008_des_e_curvas`.
- [x] REGRAS §17/§18, DESIGN §6.4c/§6.4o/§6.6, `regras_telas.py`.

### Update 35: F-008 da Desenvolvimento com as regiões fixas e até 25 fotos (pedido de 11/12/2026)

Pedido: «Drawing image and/or Sample received» é sempre o dado do fornecedor e «Drawing image and/or picture of OEM/Reference» sempre as fotos; até 25 fotos.
Fato: no modelo, S8 = «picture of OEM/Reference» (região S10:AJ34) e A35 = «Sample received» (A37:R57). O update 34 punha o PERFECT numerado + fotos em S10 e,
sem fornecedor, as fotos em A37; a tela dizia o mesmo. Decisões (perguntas aceitas): o PERFECT sai da 1ª aba (fica na aba de damping); sem desenho do fornecedor
A37 fica vazio; grade automática (as colunas que deixam as fotos maiores).
- [x] `_montar_f008` (DES): fotos em S10:AJ34, fornecedor em A37:R57; `_perfect_e_fotos` removida; `_grade_fotos` automática; `MAX_FOTOS` 25 (tela `MAXF` 25).
- [x] Textos da bancada (passo 1), REGRAS §18, DESIGN §6.4c, `regras_telas.py`; test_validacao (25 fotos, 2 imagens sem fornecedor, 3 com).

### Update 36: validação de Desenvolvimento no molde do Redesenvolvimento (pedido de 11/12/2026)

Pedido: em DES ou anexamos o nosso desenho ou as fotos; as medidas são marcadas no desenho do fornecedor, como no R-D; na aba de damping a foto do damping
force em cima e a seleção do desenho do fornecedor embaixo; na tela, os gráficos abaixo da seleção.
Fatos: R-D marca os números no fornecedor (A37 numerado; damping: seleção PERFECT em R11:AI25, seleção fornecedor em A28:Q48). DES hoje: números no projeto
PERFECT, fornecedor opcional e só pelo carimbo, damping com seleção PERFECT em cima e foto do damping embaixo. Única DES aberta no banco real: AMD5803 Rev.01
(ZS, projeto + 18 fotos, 21 posições no PERFECT, nenhuma no fornecedor). No passo 4 as curvas ficam acima das seleções.

Decisões (grilling, aceitas):
- **Q1/Q7/Q10** projeto PERFECT **ou** fotos = um anexo só (anexar um tira o outro, com confirmação «Trocar…»); vai no F-008 em S10:AJ34 (projeto inteiro e sem números, ou a grade de até 25 fotos). Sem o controle «Projeto | Fotos».
- **Q2** desenho do fornecedor obrigatório em DES; código do fornecedor continua opcional; vai para Desenhos ao aprovar.
- **Q3** medidas como no R-D: números no fornecedor (A37:R57 numerado, caixas no Excel); o Claude lê valores e posições do fornecedor; conferidas ficam; «Reaproveitar posições» vale para DES.
- **Q7** o Claude lê o projeto PERFECT quando ele é o anexo (valores PERFECT e damping PERFECT); com fotos, os valores PERFECT são digitados. Damping do fornecedor lido do desenho dele.
- **Q4** aba de damping: R11:AI25 = foto do damping force inteira; A28:Q48 = seleção da tabela no desenho do fornecedor (sem seleção, o fornecedor numerado inteiro). A seleção do PERFECT sai da DES.
- **Q5** passo 4 (DES e R-D): tabela do damping e conclusão → seleções → gráficos Pf/Py com «Gerar gráficos».
- **Q8** passo 3: com projeto, igual ao R-D (dois desenhos, números nos dois, Sobrepor); só com fotos, só o fornecedor grande.
- **Q9** passo 1: esquerda «Projeto PERFECT ou fotos» (uma área), direita o desenho do fornecedor obrigatório com fornecedor e código; pronto = fornecedor + projeto ou ≥ 1 foto.
- **Q6/Q11** AMD5803 Rev.01: ficam as 18 fotos, o projeto sai desta revisão; para concluir, marcar as posições no fornecedor. Concluídas não mudam.

- [x] Maquete `maquetes/update36_maquete.html`, aprovada em 11/12/2026.
- [x] Construído: `validacao.py` (`desenho`/`foto` trocam um anexo pelo outro com `_tirar_fotos`/`_tirar_perfect`; `obter` deixa só as fotos na DES em andamento que tiver os dois; `ler` mede o fornecedor e o PERFECT só com projeto; `gerar` exige o fornecedor e numera o PDF pelo `pf`; `_montar_f008` no arranjo novo), `validacao.js` (passo 1 com «Projeto PERFECT ou fotos» e `TW.confirmar` na troca; passo 3 só com o fornecedor quando há fotos, `.psd-vpilha.um`; passo 4 com foto do damping + seleção do fornecedor e as curvas numa faixa abaixo, em DES e R-D), `marca.css`, `regras_telas.py`, REGRAS §18, DESIGN §6.4c. Testes: os 3 de DES reescritos (`test_update36_des_fotos_ou_projeto_e_fornecedor_numerado`); `testes.py validacao` verde.


### Update 37: damping da Desenvolvimento (pedido de 11/12/2026)

Pedido: «Testei a validação de desenvolvimento, tá quase lá em damping force só os valores ainda estão trocados, verifique e realize a troca, crie também uma tabela ao lado da foto da mesma forma que a do fornecedor porém com os valores encontrados.»

Fato: na AMD5803 Rev.01 (id 32) as colunas «OEM or Reference» (C:G) levaram 120/270/555/770/985 (tabela do desenho do fornecedor) e «SUPPLIER» (H:L) 95/179/446/756/944 (ensaio da foto), herdados da Rev.00 lida no arranjo antigo. Pelo update 36 a foto é a «OEM/Reference» e o fornecedor é o «Sample received».

Decisões (todas aceitas):
- Q1: em DES, C:G e a linha de cima da bancada = valores encontrados no ensaio (foto); H:L = valores do desenho do fornecedor. O Ap segue a fórmula do modelo (fornecedor contra o encontrado). R-D não muda.
- Q2: na bancada DES, «Pf/Py PERFECT» vira «Pf/Py encontrado»; legenda dos gráficos «PERFECT» vira «Encontrado».
- Q3: em DES o Claude lê o damping só no desenho do fornecedor (vai para H:L); o damping do projeto PERFECT não é lido; os encontrados são digitados pela foto.
- Q4: tabela no formato da do desenho do fornecedor («Damping force in hydraulic», V(m/s), Pf(N), Py(N), 5 velocidades, preto no branco) com os encontrados: no F-008 em R11:AI25, foto à esquerda e tabela à direita (metade cada; sem foto, só a tabela; sem valores, só a foto); no passo 4 ao lado da foto, atualizando ao digitar.
- Q5: concluídas não mudam; «Nova revisão» de uma DES concluída antes deste ajuste copia o damping já invertido.
- [x] Maquete `maquetes/update37_maquete.html`, aprovada em 11/12/2026.
- [x] Construído: `validacao.py` (`ler` sem o damping do projeto em DES; `_tabela_damping` + `_lado_a_lado` em R11:AI25; `gerar` marca `damping_ordem`; `nova` inverte o damping de DES sem a marca; curvas com «Encontrado»), `validacao.js` (rótulos «encontrado», quadro «Valores encontrados» `.psd-vdft` que se refaz ao digitar), `marca.css`, REGRAS §18, DESIGN §6.4c, `regras_telas.py`. Teste `test_update37_damping_des_encontrado_e_tabela`; `testes.py validacao` verde.

### Update 38: datas do Gmail no Acompanhamento e página redesenhada (pedido de 14/12/2026)
Pedido: ler no Gmail os e-mails dos lotes («Samples to <fornecedor> - <mês> - <ano>») com as datas em que o fornecedor mandou o FOB e o desenho, para medir melhor
os envios anteriores e os novos; e revisar a página com /frontend-design (mais visual, direta e interativa).
Fatos: 39 threads «Samples to …» desde 2024. ZS manda o desenho anexado com o código no nome (`AMD0607-D45201353.png`) e o FOB na planilha do lote com o mesmo
nome da nossa (`SAMPLES TO ZS - OCTOBER PART I - REV.00.xlsx`; em 20/10 ela voltou sem preço). E-WIN manda o preço no texto («AMD0225: $13.3») e o desenho anexado.
O app marca datas atrasadas (AMD0607: desenho 27/11 no e-mail × 14/12 no app) ou nenhuma (AMD0608), e o FOB «antes do acompanhamento» fica fora da média.
Decisões (Q1–Q8 aceitas):
- Q1: o app não acessa o Gmail; o Claude lê (conector) e grava `data/envio_emails.json`, que o app importa; fonte «e-mail» com o link da mensagem. Novos
  envios: tarefa agendada no app Claude (segunda 8h) ou quando pedir.
- Q2: desenho = 1ª mensagem do fornecedor com anexo que tem o código no nome (revisão posterior não muda a data).
- Q3: FOB = 1ª mensagem do fornecedor com o preço do código (texto ou planilha do lote com o preço preenchido); o valor em US$ entra.
- Q4: prioridade manual > e-mail > G: > servidor > foto, para FOB e desenho; com a data do e-mail o FOB «antes» entra na média.
- Q5: os dias contam da data de envio do app.
- Q6: só amostras do Acompanhamento, pelo código e e-mail depois do envio; itens do e-mail fora do app ou sem fornecedor vão numa lista para corrigir.
- Q7: fonte «e-mail de dd/mm» com «abrir no Gmail» na lista e na janela; maquete antes.
- Q8: o Acompanhamento continua desde 01/01/2026.
- Faixa da lista como a de Pedidos em Aberto (pedido de 14/12, Q1–Q5 aceitas): bolinha da situação (relógio no cabeçalho) + barra 120 × 7 px em
  escala de 120 d com traço na meta de 30, cor da situação (verde completo, laranja no prazo, vermelho passou da meta); dias = envio → desenho (completo)
  ou envio → hoje; coluna «Dias» à direita; sai a linha do tempo. Pedidos em Aberto não muda.
- [x] Maquete `maquetes/update38_maquete.html` aprovada («Aprovar e construir», 14/12/2026).
- [x] Backend: `envios._emails` / `_casar_emails` / passo do e-mail em `fotografar`; colunas `fob_fonte`, `desenho_fonte`, `fob_link`, `desenho_link`; `marcar_retorno` acumula `manual.campos`; Excel «Data do FOB vem de»; teste `test_update38_datas_do_email`. Envio de antes de 2026 não vai para «Para corrigir».
- [x] Tela: pista por fornecedor, lista com a faixa de Pedidos em Aberto, fontes com ícone, «Para corrigir no cadastro». Conferida na cópia (psd-copia) com um JSON de teste: claro, escuro, 422 px, clique no ponto, filtro, recolher lote, marcação à mão. Corrigido: o anel da legenda usava `.psd-anel` (anel de meta do Dashboard/Metas) → `.psd-aro`.
- [x] Tarefa agendada `psd-envio-emails` (segunda 8h02, modo Auto) que lê o Gmail e grava `data\envio_emails.json`. A 1ª execução «agora» foi barrada pelo modo automático: o usuário roda pelo botão «Executar agora» da tarefa.
- [x] `data\envio_emails.json` real (1ª leitura do Gmail, 14/12 11:03): 11 lotes, 92 itens, 91 FOB, 92 desenhos. Após a sincronização: 35 amostras ligadas (28 com fonte e-mail; 7 ficam com a marcação à mão).
- [x] «Sim, ligar o par»: código fora do acompanhamento vale pelo outro lado do par (`validacao.par`). Simulação no banco real (só leitura): ~22 itens de «Para corrigir» eram o par; quase todos acham o lado enviado. Os pares dos lotes E-WIN jan/mar/abr continuam em «Para corrigir» (o lado enviado está como ZS).
- [x] «Aplique a correção» (14/12): fornecedor de 22 envios corrigido no banco real por `shipments.update_one` (EX junto), conferido na Compra de amostras (pedido/SC com o mesmo fornecedor do e-mail): 20 → E-WIN (lotes jan/mar/abr, AMD0225, AMD2424), AMD0408 XGM → ZS, AMD5808 vazio → ZS. Backup `antes_update38_fornecedor_20261214_122347.db`. Depois: 49 amostras com datas do e-mail.
- Gráficos «muito difíceis de entender» (Q1–Q5 aceitas): gráficos respondem «quantos dias cada fornecedor leva, em média, e se melhora»; a pista de pontos sai, entram barras por fornecedor (FOB e desenho, azul até a meta e vermelho além, número escrito) e «Retorno por mês de envio» (linha por fornecedor, alternar desenho/FOB, frase-resumo); Dashboard com os dois números e as mesmas barras, sem o gráfico por mês; regra da média sem mudança.
- [x] Maquete `maquetes/update38b_maquete.html` aprovada («Aprovar e construir», 14/12) e construída: `PSDTW.retornoBarras` (tw.js) nas duas telas, gráfico por mês
  em `acompanhamento.js` (SVG próprio), CSS `.psd-rb`/`.psd-rtr` no lugar de `.psd-pista`/`.psd-trilho`/`.psd-aro`/`.psd-ret .mini`. DESIGN §6.4o e
  `regras_telas.py` atualizados. Conferido na cópia (claro, escuro, 375 px, dica, alternar FOB, esconder linha, filtro).

## Update 39 (pedido de 15/12/2026; Q1–Q8 aceitas, Q3 com dois acréscimos)

- Q1: os itens dos e-mails que não estão no Envio de amostra (hoje AMD6304, AMD2519, AMD2520, AMD7612 da E-WIN e AMD0622 da ZS, «Pendente projeto») entram nas médias e na lista do Acompanhamento com a data de envio dos outros itens do mesmo e-mail de lote. Marca «só no e-mail» na lista; o cadastro do Envio de amostra não muda; «Para corrigir» fica só para o que não tiver data de lote.
- Q2: código do e-mail que não existe no app → tenta sem o zero depois de «AMD» (AMD02445 → AMD2445) e só usa se esse existir. AMD08100 é real e fica. Regra no app (o JSON do Gmail é refeito toda segunda).
- Q3: Validação (/ui-ux-pro-max sem a base de dados do plugin, regras de prioridade): checklist do que falta acima de «Aprovar»; etapa 1 com «✓ confere com o desenho» / «⚠ diferente»; ferramentas de máscara recolhidas em «Editar imagem»; botões de zoom/Ajustar/Tela cheia com 32 px; etapa 3 com «mm», rótulo no lugar do «Ap» solto e dica dos modos; etapa 4 com o damping acima e a decisão à direita. Acréscimos do usuário: Tol. − com o «−» fixo (digita 3, grava -3) e campos numéricos que aceitam conta («=400+300» → 700).
- Q4: logo depois de enviar o desenho do fornecedor, o app lê o arquivo (código PERFECT, fornecedor, código do fornecedor), compara com a validação e oferece «Baixar desenho renomeado» com o nome padrão, sempre em PDF.
- Q5: essa leitura é automática ao enviar (uma chamada curta ao Claude, só carimbo e código); a leitura das medidas continua no botão.
- Q6: código PERFECT diferente → aviso vermelho na etapa 1 e a aprovação pede confirmação (não trava: par LD/LE pode ter um desenho só).
- Q7: o original fica como chegou; o PDF sai na hora de baixar, aprovar e copiar para o G: pelo motor atual (`pdf_de_imagem`); a revisão do nome é a mesma que vai para Desenhos.
- Q8: vale para Desenvolvimento e Redesenvolvimento.
- [x] Maquete `maquetes/update39_maquete.html` (aprovada em 15/12/2026, «Aprovar e construir»).
- [x] Acompanhamento: `envios._codigo_email` (AMD0 + 4 dígitos → sem o zero, se existir) e «só no e-mail» em `_casar_emails`/`acompanhamento` (data mais comum do
  lote no app; id negativo, sem SC, sem marcação à mão; Excel com a coluna «Só no e-mail»). Com os dados reais: AMD6304, AMD2519, AMD2520 (19/03), AMD7612 (24/06) e
  AMD0622 (17/09) entram no estudo; «Para corrigir» fica vazio; AMD02445 liga ao envio 292 (AMD2445). Tela: selo `.psd-so`, «no e-mail como …».
- [x] Validação: `ler_carimbo` (chamada curta ao enviar, esforço baixo, `SCHEMA_CARIMBO`; falha vira `carimbo_erro`), `conferencia` (code/supplier/supplier_code),
  `desenho_renomeado` (rota `arquivo/desenho`, PDF com `nome_desenho` + `proxima_rev`), `codigo_perfect` no `SCHEMA`, rota POST `/carimbo`.
- [x] Tela (`validacao.js` + `marca.css`): «Editar imagem», «Lido no desenho», confere/diferente, aviso vermelho do código, «Baixar desenho renomeado»; faixa com mm,
  «+»/«−» fixos, «Situação», dica do modo, zoom 32 px; Tol. − com «−» fixo também na tabela e no campo do desenho; conta com «=» (Enter ou ao sair); lista
  «Antes de aprovar» e «Aprovar mesmo assim» (medida sem conferir continua travando no servidor); damping do fornecedor vazio em âmbar.
- [x] Conferido na cópia (porta 5055): passo 1 claro e escuro, download (PDF, nome «DES - AMD0217 - ZS - DQ41746 - REV.01.pdf»), «=400+300» → 700, «-5» → 5 (grava −5),
  checklist e confirmação, Acompanhamento com AMD0622 «só no e-mail» e AMD2445 «no e-mail como AMD02445».
- [x] Testes novos: `test_envios.test_update39_codigo_do_email` e o trecho do update 39 em `test_update38_datas_do_email`; `test_validacao.test_update39_carimbo_ao_enviar_e_desenho_renomeado`.
- [x] Documentos: REGRAS_DE_NEGOCIO §17 e §18, DESIGN §6.4c e §6.4o, `regras_telas.py` (Validação e Envio de amostra).
## Update 40 (pedido de 17/12/2026; rodada 1 · Q1–Q11 aceitas)

Pedido: refazer a aba Projetos de Desenhos (bancada como a Validação: imagens, família com modelo pronto, medidas nas posições, documento no molde dos projetos anexados e renomeado); na Validação, Semi-estrutural «com prato» (SPRING SEAT LENGTH e SPRING SEAT DIAMETER), projetos mais bem alinhados no F-008 e números do Excel só em vermelho, sem forma. Modelos lidos: `G:\...\CONTROLE\10 - PROJETOS (DESENHOS)\PROJETO PERFECT\PROJECT - PERFECT CODE - PERFECT - REV.01.xlsx` e 8 projetos (AMD0824, 0170, 0453, 0608, 0607, 7615, 2170, 0456).
- Q1: a aba Projeto PERFECT vira lista (gerados + enviados; a galeria atual continua) com «Novo projeto» → bancada em 4 passos (item e dados · desenho e família · medidas · fotos e gerar).
- Q2: medidas = lista do F-008 da família (mesmos nomes e ordem), editável, com linhas extras.
- Q3: «Reaproveitar posições» do último projeto da mesma família sempre; leitura pelo Claude (valores e posições) quando ligada.
- Q4: RESPONSIBLE = usuário; DATE fixa (data da geração, não `=TODAY()`); FAMILY = «Amortecedor»; veículo, modelo, aplicação, descrição e anos do Desenvolvimento, editáveis; peso, notas e System digitados.
- Q5: nome «PROJ - <AMD> - <PERFECT|OEM> - <código de referência> - REV.nn» (seletor Origem, padrão PERFECT; REV = próxima de projeto do código).
- Q6: xlsx + pdf (Excel) na pasta do item no G: (lógica da Validação DES) e registrado em Desenhos como Projeto PERFECT vigente.
- Q7: aba «Damping force» opcional (só com Pf/Py digitados).
- Q8: o projeto gerado vira o anexo PERFECT da validação DES do código em andamento, com a coluna PERFECT preenchida; concluída não muda.
- Q9: chave «Com prato» na Semi-estrutural (não na interferência): SPRING SEAT LENGTH e SPRING SEAT DIAMETER logo depois de Body Length; também no Novo projeto.
- Q10: no F-008, projeto e grade das fotos centrados, na maior proporção, com margens iguais.
- Q11: números do F-008 (DES e R-D) só o número vermelho em negrito, sem fundo e sem borda, no tamanho atual; projetos novos também em vermelho. F-008 já gerados não mudam.
- Rodada 2 (17/12/2026): Q12 «Novo projeto» lista as DES em andamento (servidor), sem projeto primeiro, e aceita código digitado. Q13 rascunho no app → gerar conclui → «Nova revisão» abre a REV seguinte. Q14 até 13 fotos numa linha, mesma altura, sem corte, ordem arrastando. Q15 (resposta do usuário): os arquivos gerados vão para `1 - Projetos e validacoes\<nº>- <código>\PROJETO`; usa a pasta do código se existir, senão cria a pasta com o próximo número da sequência (mesma lógica da VALIDAÇÃO). O modelo REV.01 fica copiado em `bases_exemplo\PROJETO\` (fora do Git). Q16 título corrigido para «PERFECT PRODUCT (DRAWING)» só nos gerados. Q17 o relatório das curvas vai num commit separado, antes do update 40.
- [x] Maquete `maquetes/update40_maquete.html` (/frontend-design + /ui-ux-pro-max), aprovada em 17/12/2026 («Aprovar e construir»).
- Rodada 3 (17/12/2026, editor «Paint», Q18–Q22 aceitas): Q18 o mesmo editor no passo 2 do Novo projeto e no passo 1 da Validação (PERFECT e fornecedor), dentro de «Editar imagem». Q19 ferramentas: seleção (apagar / manter só a seleção, já existente), pincel, linha (Shift = reta), retângulo, texto e borracha (pinta de branco); sem balde, seta, camadas ou filtros. Q20 três cores (preto, vermelho, azul da marca), três espessuras e três tamanhos de texto; a última escolha fica guardada. Q21 edições guardadas à parte, por cima do desenho; o original nunca muda; Ctrl+Z / Ctrl+Y sem limite na sessão; «Voltar ao original»; ao gerar, desenho + edições viram uma imagem só. Q22 só os desenhos (fotos não).
- [x] Construído (17/12/2026), sem commit:
  - Validação: «Com prato» (Semi-estrutural), números do F-008 só vermelhos, projeto/fotos centrados em S10:AJ34, editor do desenho nos dois lados (`editor_desenho.js`, `ops_edicao`/`editar`).
  - Projetos: `projetos.py` (tabela `projetos`, SCHEMA_V9), rotas `/api/projetos*`, `telas/projetos.js` (lista + bancada), ligado em `desenhos.js` (aba Projeto PERFECT, `?p=<id>`).
  - Ajustes do teste no navegador: passo 3 mantém a rolagem (o painel `#psd-main` rola) e o clique deixa o cursor no valor da mesma medida; a tabela do modelo tinha fonte branca 22 nos valores → fonte 10 negrito preta e AH = 35, como nos projetos à mão; números vermelhos maiores (2,4% da largura do desenho).
  - Testes: `tests/test_projetos.py` (3). Conferido na cópia (porta 5055): Novo projeto → 4 passos → xlsx + pdf pelo Excel na pasta de teste, REV.01 pela «Nova revisão»; Validação: editor no fornecedor e «Com prato».
  - Docs: REGRAS §19, DESIGN §6.4p, `regras_telas.py` (desenhos e validação).
- [x] Correção pós-commit (17/12/2026, varredura de design das 33 telas, computador e celular): `.psd-pn` do update 40 colidia com a classe-gancho dos itens do Painel executivo (`page.html`), que se empilhavam → números do projeto viram `.psd-pmk`; `.psd-ed` do editor colidia com a célula editável de Brands/Cobertura → `.psd-edarea`. Envio (e ECO) no celular: grade `1fr` abaixo de 1180 px não encolhia com a tabela → `minmax(0,1fr)`. `inline-block` e `transition` entraram no `tw_fallback.py`. Sem commit.

## Update 41 (pedido de 17/12/2026; Q1–Q9 aceitas)

Pedido: no Projeto, editor do desenho no molde do Paint.NET (imagem anexa); damping force como na Validação DES e a tabela dos encontrados no canto inferior direito do documento.
- Q1: o editor novo só no Projeto (passo 2); a Validação fica com a barra simples. Acréscimo do usuário: «tela cheia e zoom com o mouse» (no editor novo; na maquete também na barra simples da Validação, a confirmar na aprovação).
- Q2: ferramentas: seleção retangular e laço (apagar, manter só, recortar na seleção, mover a seleção), mão e zoom, pincel, lápis, borracha, balde, conta-gotas, texto, linha/seta, formas (retângulo, elipse, arredondado), girar 90° e virar. Fora: varinha, carimbo, gradiente, recolorir, camadas, ajustes e efeitos.
- Q3: edição em imagem no navegador; «Salvar» grava o PNG editado e guarda o original à parte; reabrir edita a versão salva; «Voltar ao original» descarta; o histórico vale enquanto o editor está aberto (substitui, no Projeto, a lista de traços do update 40 · Q21).
- Q4: barra de opções: tamanho 1–50, estilo do traço (contínuo, tracejado, pontilhado), preenchimento (contorno, cheio, os dois), suavização, tamanho/negrito do texto; cor principal e secundária (botões esquerdo/direito), paleta de 24 e seletor do sistema; últimas escolhas guardadas.
- Q5: tela cheia por cima do app («Abrir no editor» no passo 2), disposição do Paint.NET (ferramentas à esquerda, opções no topo, Histórico clicável à direita, Cores embaixo à esquerda, barra de status com tamanho, posição e zoom); atalhos; «Salvar e fechar» / «Cancelar»; só computador.
- Q6: passo 4: bloco «Damping force» como o da Validação DES: foto do ensaio (uma), Pf/Py encontrados nas 5 velocidades e prévia da tabela.
- Q7: com Pf ou Py, a faixa REFERENCE SAMPLE (A41:AK57) divide: fotos à esquerda e, no canto inferior direito (~35%), a tabela «Damping force in hydraulic» (V, Pf, Py; bordas pretas) como imagem em alta resolução; sem valores, as fotos ocupam a faixa toda.
- Q8: a aba «Damping force» vira a do F-008 da DES: foto à esquerda e tabela dos encontrados à direita; só com foto ou valores.
- Q9: ao gerar, o damping vai para a validação DES em andamento só onde estiver vazio (encontrados na linha de cima e a foto do damping); concluída não muda.
- [x] Maquete `maquetes/update41_maquete.html` (aprovada em 17/12).
- [x] Construído: `static/js/editor_pintura.js` (editor de tela cheia, PNG via `POST /api/projetos/<id>/desenho-editado`), ícones novos (`tools/icones.py`), CSS `.psd-pnt*` e `.psd-pdmp`; `editor_desenho.js` com zoom na roda, «Ajustar» e «Tela cheia» (Validação); `projetos.py`: `editado`, `foto_damping` (`POST .../foto-damping`), `original` no PATCH, `_faixa` (tabela no canto inferior direito), aba «Damping force» com `_lado_a_lado`, `_ligar_validacao` copia damping/foto só onde vazio; `projetos.js` passos 2 e 4. `test_projetos` verde; conferido na cópia (5055): editor, salvar, passo 4 e geração com PDF.
- [x] PDF do projeto 3 da cópia conferido (tabela no canto inferior direito da faixa; aba Damping force na página 2). Documentos escritos junto com o update 42.

## Update 42 (pedido de 17/12/2026; Q1–Q5 aceitas, «sim para todas»)

Pedido: «nos itens em projetos deixe a forma de acessar de acordo com os modelos padrão do sistema. deixe mais opções de origem, de acordo com os cross de amortecedor; mude a forma de organização de medidas, deixe em lista na parte direita da tela e o desenho manipulável a esquerda».

- Q1: lista de projetos no molde da Validação: KPIs que filtram (Gerados, Rascunhos, DES sem projeto), busca (código, nome, referência), filtros Família/Origem/Situação, «Baixar Excel», código com a etiqueta padrão (`PSD.fcod`), coluna Arquivos (xlsx/pdf), clique na linha abre a bancada. «DES sem projeto» lista os candidatos; clique cria o rascunho. «Novo projeto» fica. Continua em Desenhos › Projeto PERFECT.
- Q2: Origem = PERFECT, OEM e as marcas do cross (tabela `codes`, concorrentes, nome normalizado por `concorrentes.nome`); as marcas com código para o item vêm primeiro e preenchem a Referência com o código do cross (editável). Marca no nome do arquivo e no «Reference». Sem «Outra».
- Q3: passo 3 do Projeto: desenho à esquerda com zoom na roda, arrastar (espaço/botão do meio), «Ajustar», «Tela cheia»; à direita (~360 px, fixa) a lista de todas as medidas (número vermelho, nome, Valor mm, ponto «no desenho»), atual em destaque; clique na linha escolhe, clique no desenho põe o número e foca o Valor, Enter vai à próxima sem posição; número arrastável; «Reaproveitar posições» e «Adicionar medida» na coluna. Sai a barra flutuante e o «Ver todas». Em tela estreita a lista desce.
- Q4: só no Projeto; a Validação fica como está.
- Q5: um ciclo com o update 41: maquete, construção, testes, documentos dos dois e um commit único «update 41 e 42».
- [x] Maquete `maquetes/update42_maquete.html` (aprovada em 17/12, «Aprovar e construir»).
- [x] Construído: `projetos.marcas`/`origens` (origem validada contra o cross), `listagem` com xlsx/pdf e fornecedor dos candidatos, `exporter._projetos` (`/api/export/projetos.xlsx`); `projetos.js`: lista no molde da Validação (filtros só na memória, porque a URL é de `desenhos.js`), origem em lista com grupos e chips do cross, passo 3 com `.psd-pmed2` (zoom guardado em `vz`, atualização no lugar). CSS `.psd-psel`, `.psd-pcross`, `.psd-pmed2`, `.psd-pdw` (`.zbar`: `.bar` é classe global), `.psd-pml`. Teste `test_origem_do_cross_e_excel_da_lista`. DESIGN §6.4q, REGRAS §19 (updates 41 e 42), `regras_telas.py`. Conferido na cópia (5055): lista, KPIs, Excel, criar rascunho, origem do cross, passo 3 (pôr número, Enter, zoom, mover, tirar), tema escuro.
- [x] `tools/testes.py` completo (12/13; só `test_relatorio_curvas`, que já falhava e fica fora), graphify, commit «update 41 e 42» (17/12).

## Update 43 (pedido de 17/12/2026; Q1–Q8 aceitas, «sim para todas»)
Pedido: verificar o projeto do AMD0219 (ajustado à mão no G:, «COFAP … REV.00») e gerar da mesma forma; mais de 13 fotos; página nova, só no app, sem se basear no Excel nem no design atual, com a curva do damping force em gráfico.
- Q1 documento como o do AMD0219: tabela do damping dentro do desenho, canto inferior direito, acima de «Notes» (V25:AD32); foto do ensaio na coluna da esquerda abaixo de GENERAL NOTES (A25:H37); fotos da amostra cada uma como imagem própria, mesma altura, na faixa toda.
- Q2 sai a aba «Damping force» do xlsx e do PDF (1 página).
- Q3 até 30 fotos: até 16 numa fileira; de 17 a 30, duas fileiras.
- Q4 acertar os registros do AMD0219 para ficarem iguais ao G: (com backup antes): projeto 2 vira REV.00 com os arquivos ajustados; projeto 1 (PERFECT REV.00) e a entrada dele em Desenhos saem. A regra da revisão não muda.
- Q5 página nova = ficha do projeto, só de leitura, aberta pela lista e pela bancada (a bancada continua sendo o lugar de editar): identidade e cross, desenho com as medidas ligadas à tabela, galeria, gráfico do damping, revisões e arquivos.
- Q6 gráfico força (N) × velocidade (m/s), linhas Pf e Py nos 5 pontos, valores ao passar o mouse, tabela ao lado; faixa de tolerância quando a validação DES tiver o nominal com ±.
- Q7 composição e linguagem próprias, mantendo menu, topo, cores da marca e tema escuro; regra nova no DESIGN.md.
- Q8 maquete → construir → testes e documentos → commit «update 43».
- [x] Maquete `maquetes/update43_maquete.html` (ficha, documento novo e fotos na bancada) aprovada em 17/12.
- Correção da Q6: nenhuma validação guarda «±» (o app fica só com o nominal). A faixa é a regra de aprovação da família (`ap_damping`: 30/25/15/20/15 % nas 5 velocidades; Cartucho tem a própria) em volta do encontrado; com fornecedor na validação, os pontos dele entram em verde (dentro) ou vermelho (fora). Pf = extensão, acima do zero; Py = compressão, abaixo.
- Na maquete, além do pedido: botão de girar a foto (no AMD0219 duas fotos foram viradas à mão no Excel); na lista, projeto gerado abre a ficha e rascunho abre a bancada.
- Achado no AMD0219 (app e arquivo do G:): os números 5 a 7 e 9 a 21 do desenho não apontam a medida de mesmo número da tabela (ex.: o 5 está na cota 366,79, que é a linha 6, BODY DISTANCE), e SPRING SEAT DIAMETER está vazio, com 174,12 no desenho. Perguntado ao usuário se corrige (Q9).
- [x] Documento (`_montar`): tabela, foto do ensaio e fotos soltas como na Q1; gerado pelo Excel com 13 e com 30 fotos, 1 página cada.
- [x] Ficha (`telas/ficha.js`, `projetos.ficha`): conferida em claro, escuro, 1440 e 375 px, com projeto vazio e com fornecedor dentro e fora da faixa.
- [x] Bancada: girar foto, até 30 fotos, prévia da folha igual ao documento (o tamanho dos textos agora acompanha a largura da folha; antes a tabela de medidas empurrava as fotos para fora); a lista abre a ficha do projeto gerado.
- [x] Q4 aplicada no banco real em 17/12 15:58: projeto 2 = COFAP REV.00 com os arquivos do G: (Desenhos, arquivo 27); saíram o projeto 1 e os arquivos 25 e 26 de Desenhos. Cópia em `backups\antes_amd0219_20261217_155814` (.db e pasta).
- [x] Q9 («sim», 17/12 16:05): AMD0219 REV.00 regravada no app, em Desenhos (arquivo 28) e no G:. Cada número foi para a cota da própria linha (os antigos pulavam SYSTEM e trocavam 7 e 8); SYSTEM ficou sem número, porque não tem cota; DUST COVER MATERIAL = 5, na peça Ø52,15; SPRING SEAT DIAMETER = 174,12.
  As fotos são as 15 do arquivo ajustado à mão (8 não estavam no app), na mesma ordem, com as duas viradas, pelas originais da pasta do item. Cópia em `backups\antes_q9_amd0219_20261217_160504` (.db e pasta, com os dois arquivos ajustados à mão).
  Feita por script, porque `gerar` exige número no desenho também para medida de texto (SYSTEM); essa regra não mudou.

## Update 44 (pedido de 23/12/2026; Q1–Q10 aceitas, Q6 com outra resposta)
Pedido: planilhas baixadas com o logo do Perfect Shock Data e as cores do app; excluir validações e projetos; excluir medidas do projeto sem ter que pôr no desenho; pesquisar na internet os anos finais em branco; procurar modelos 3D de todos os veículos.
- Q1 faixa da planilha com o logo PERFECT + «SHOCK DATA», linha fina com as cores da marca e a tabela nas cores do app; maquete no Excel de verdade antes.
- Q2 todas as planilhas mudam, menos o F-008, o documento de envio ao fornecedor (já tem logo) e as de IPI para a Prexx (cabeçalho na linha 1).
- Q3 lixeira na lista da Validação, com confirmação; o desenho já enviado a Desenhos fica.
- Q4 projeto gerado também pode ser excluído (lista e dentro dele); documento em Desenhos e arquivos no G: ficam.
- Q5 excluir qualquer medida só daquele projeto, com «Desfazer» e renumeração; o modelo da família não muda.
- Q6 (resposta do usuário): «Deixar retirar a medida, diminuindo o total, sem nenhuma mensagem extra, caso o usuário não inclua a medida.» Aplicado assim: ao gerar, a medida sem número no desenho sai, com ou sem valor (vale também para SYSTEM, que é texto: para ficar, precisa de um número no desenho).
- Q7 pesquisar os «sem fim», os «em produção», Pajero sem anos e WR-V 2025–2023, e conferir os da Fraga; vale a geração vendida no Brasil.
- Q8 guardar à parte com o link da fonte; ordem servidor, pesquisa, Fraga, ano corrente; o servidor só perde quando o fim vem antes do início. O usuário aprova a lista antes de entrar.
- Q9 procurar 3D para os 363 veículos sem modelo, no Sketchfab e em outros sites: grátis, licença que permita uso e adaptação, nada extraído de jogo, geração certa; o resto fica com o carro desenhado.
- Q10 folha com foto, autor, licença e tamanho para aprovar antes de baixar qualquer modelo, em lotes, dos mais usados para os menos.
- [x] Medidas e exclusões (Q3–Q6): código, testes e conferência na cópia (lista, bancada, ficha, 1440 e 375 px).
- [x] Anos (Q8): `anos.py` lê `anos_pesquisados.json` (arquivo no repositório em vez de tabela: é dado público, versionado e não se perde ao restaurar o banco); sem o arquivo, nada muda.
- [x] Maquete da planilha (`maquetes/update44/exemplo_*.xlsx`) aprovada em 23/12 e aplicada: `xlsx_estilo.py`, `static/img/logo-planilha.png`, `damping.test_workbook`, DESIGN §6.7.
- [x] Lista dos anos (`maquetes/update44/anos_para_aprovar.xlsx`) aprovada em 23/12, com o pedido «mostre-os em anomalias»: aba «Ano final pesquisado» com os 74. De 163 pesquisados: 53 a aplicar, 21 de facelift sem conflito (aplicar), 33 de facelift em que o catálogo já tem outra aplicação com outros códigos para a fase nova (sugestão: não mudar), 52 confirmados e 4 sem fonte. Os aprovados estão em `anos_pesquisados.json`.
- [x] Folha dos modelos 3D (`maquetes/update44/modelos3d_para_aprovar.html`): 340 gerações com candidato (170 «certa», 170 «provável») e 109 sem. Aprovado em 23/12 («Baixar e retirar»): baixar as 170 «certa» (165 arquivos) e retirar do app 4 em uso com licença em dúvida.
- [x] Retirados: `ford-focus-2013`, `ford-focus-2014`, `ford-fiesta-2011` (autor tangwang920) e `peugeot-208-2013` (FreshCanidae1571): publicados como CC BY, mas repetem nome e faces (iguais ou quase) de modelos anteriores de ddiaz-design e luizantonix em licença NonCommercial. Saíram da lista, dos créditos e da pasta; voltam ao carro desenhado.
- [x] Modelos 3D (28/12): 165 baixados, reduzidos numa pasta de trabalho e conferidos pela imagem (lado e 3/4); entraram 135 arquivos em 140 gerações, 30 ficaram fora (REGRAS §16). Só foram para `static/modelos3d` depois de conferidos, porque o app em uso lê direto dela. O Sketchfab limita os downloads (erro 429): um por vez, com espera.
- [x] `tools/testes.py` completo (28/12) e commit «update 44».
- Ficou para outra vez: as 170 gerações com candidato «provável» e as 109 sem candidato (Toro e Mobi entre elas) seguem com o carro desenhado.

## Update 45 (pedido de 28/12/2026; Q1–Q5 aceitas, «sim para todas»)
Pedido: ver pela descrição se os itens sem eixo são dianteiros ou traseiros; corrigir os veículos divergentes, começando pelas principais montadoras (Fiat, Toyota, GWM, BYD, Renault, Nissan), pelos itens curva A e pelos mais recentes.
- Q1 as 21 aplicações da Motorcraft que o servidor já tem saem; os códigos OEM ficam.
- Q2 os outros 11 sem eixo (9 de cabine, 2 de direção) mostram «Cabine» e «Direção».
- Q3 pesquisar, com fonte, as gerações que faltavam nas 193 aplicações divergentes e conferir a carroceria.
- Q4 procurar modelos 3D dos veículos prioritários sem modelo, com as regras do update 44; folha com fotos antes de baixar.
- Q5 sem modelo grátis: a folha mostra os pagos com preço, só para decidir; nada é comprado.
- [x] Q1 e Q2: `aplicacoes.py`, `queries.AXLE`, telas, Excel e testes.
- [x] Q3: tabela de 374/545 para 377 modelos / 643 gerações; divergentes de 193 para 19. Três modelos reais mudaram de nome com o ano de início (Celer 2013, Veloster 2011, Grand Cherokee 2011). Aplicações com modelo real caíram porque o modelo de outra geração deixou de aparecer (ex.: Corolla 1998 a 2014 com o carro de 2019).
- [x] Q4 e Q5, busca: `maquetes/update45/modelos3d_para_aprovar.html` com 96 modelos grátis (43 marcados, 823 MB), 15 pagos com preço e 42 gerações sem modelo. Fora: republicações com licença livre de modelos que outra pessoa publicou antes como não comerciais (Versa 2015, Saveiro 2022, Focus ST 2006, Polo GTI 2023) e outro do mesmo autor.
- [x] Q4, download: aprovado em 28/12 («Baixar os 43»); 41 arquivos baixados e conferidos pela imagem, de lado e em 3/4. Entraram 30 arquivos em 32 gerações; fora 10 com sinal de jogo (Toro, Kicks, Montana, Civic 2015, Corolla 2008, Sentra 2007, Santa Fe 2012, Freemont, Logan 2013 e Astra), 1 sem rodas (L200 Triton 2015). Total: 194 gerações com modelo real.
- Achado: a Journey 2009, no app desde o update 44, é o mesmo arquivo do Freemont recusado (peças `ttntraffic_*`). Decisão do usuário em 28/12/2026: deixar como está; a Journey fica no app.
- Testes de 28/12: 13 de 13 módulos verdes. O aviso «banco real alterado» veio do uso do app durante a suíte (exclusões de amostras pela tela, registradas em `data/app_log.txt`), não dos testes.

## Update 46 (pedido de 28/12/2026; Q1–Q10 aceitas, «sim para todos», com Vendas por item)

- Q1 recuperar os 59 pedidos de amostra excluídos (57 em 28/12, mais AMD0416 e AMD0418) em «Arquivados», com cotações e com o vínculo do envio (42 envios perderam o pedido). Fontes: `backups/antes_update44_20261228_090751.db` (57) e `backups/pre_atualizacao_20261119_123926.db` (ids 89 e 90); os ids originais estão livres.
- Q2 «Excluir» do pedido vira «Arquivar»; em «Arquivados», «Restaurar» e «Excluir de vez» (com confirmação).
- Q3 seleção em massa por cartão e por etapa, com a doca do rodapé e «Desfazer»; restaurar em massa também.
- Q4 arquivado sai do quadro, dos totais e do Excel; continua como amostra comprada (não volta às sugestões), aparece na ficha do item, mantém o envio e não é recriado pela planilha `Compra_de_amostra`.
- Q5 e-mail da cotação para o Douglas com cópia ao time da ECO, texto de 23/10, rascunho no Gmail e pasta com o anexo; o app não envia nada. Planilha `Cotacao - AMD - dd.mm - REV.00.xlsx`, com a revisão subindo.
- Q6 entram os itens em «Cotação» com preço escolhido, já marcados; sem preço ficam fora com aviso.
- Q7 colunas copiadas da REV.01 de 23/10 (aba «Amostras», 15 colunas): Código PERFECT, Lado, Código amostra, Nº SC, Cód. envio, Aplicação, Mês, Preço escolhido, Preço 1, Link 1, Preço 2, Link 2, Preço 3, Link 3, Observações; cabeçalho #243242, filtro, linha 1 congelada e «Total:» com a soma do preço escolhido no fim.
- Q8 depois do envio, «Enviou ao Douglas?» põe «Enviada em dd/mm» no cartão; a lista de SCs aceita colar a coluna inteira e move para «SC aberta».
- Q9 três abas (Sugestões, Pedidos, Arquivados), etapas vazias estreitas e quatro cartões de próxima ação no lugar dos totais.
- Q10 Strada: modelos gratuitos 2004 a 2020 (grupogreen) e 2020 em diante (Hortamat), CC BY; 1996 a 2004 fica com o carro desenhado.
- Vendas por item: a busca vai para o alto e filtra a tela toda. Proposta na maquete: código exato = só ele; parte do código = soma dos que contêm o texto; com um item, «Top 15» vira preço médio por mês e «Participação por classe» vira os vizinhos na curva.
- [x] Strada baixada, reduzida (80 mil faces, 2,5 e 3,6 MB) e conferida em seis vistas; veio com a frente para trás (`girar` 180) e sem pintura (entra em prata). Copiada para o app (196 modelos) e vista na ficha: AMD0121 (2004), AMD0127 (2020).
- [x] Maquete: `maquetes/update46_maquete.html`. **Aprovada em 28/12/2026 («Aprovar e construir»).**
- [x] Construído e conferido na cópia (claro, escuro, 390 px): `amostras.py`, tela Compra de amostras, busca de Vendas (`curva_abc.py`, `pages_exec.js`), Strada. Testes: `test_amostras`, `test_modulos` (busca por item) e rotas em `test_integration`.
- Diferenças da maquete: «Cód. envio» da planilha sai como valor (fórmula aparece 0 no Modo Protegido do Excel); na curva ABC o código continua a etiqueta da ficha e a lupa ao lado filtra a tela; buscar por veículo não esvazia a tela.
- [x] Recuperar os 59 pedidos no banco real junto com a reabertura do app (o código antigo mostraria os arquivados no quadro).
- [x] Commit, recuperação e reabertura autorizados em 28/12/2026 («Pode fazer tudo»).

## Update 47 (28/12/2026) — cotação dos selecionados, marcador novo, quadro organizado e Resumo das compras

Pedido: enviar o e-mail só dos selecionados direto pela barra; marcador com cara de sistema bem feito (/frontend-design); quadro mais organizado; módulo com o resumo dos valores,
links e onde se compra mais. Fatos (28/12): 93 amostras compradas (fora de «Cotação», com as arquivadas) = R$ 68.678,57; WhatsApp 49 itens / R$ 48.691,92 (13 números), Mercado Livre
38 / R$ 18.103,15, Mercadocar 4 / R$ 1.181,01, sem link 2 / R$ 702,50; em cotação com preço 15 = R$ 10.972,96; 37 compras sem mês e nenhuma com ano.

| # | Tema | Decisão («Deixe como está mas acrescente a opção e a planilha estilizada como a do exportar excel. O restante sim») |
|---|---|---|
| Q1 | E-mail dos selecionados | O fluxo da cotação fica como está (painel, planilha, rascunho no Gmail; o app não envia). A barra ganha «Enviar cotação», que abre o painel só com os selecionados. A planilha passa ao padrão do «Baixar Excel» (`xlsx_estilo`) |
| Q2 | Seleção misturada | Vão só os que estão em «Cotação» com preço; a barra diz quais ficam de fora. Já enviado pode ir de novo, marcado como reenvio |
| Q3 | Marcador | Caixa própria (cartão, etapa) e barra do rodapé mais baixa e sóbria, com os códigos e o total; Shift + clique marca um intervalo |
| Q4 | Alcance | O app todo (IPI, Envio de amostra, Compra de amostras); a tela dos aprovadores não muda |
| Q5 | Quadro | «Cotação» em «Falta preço», «Pronta para enviar» e «Aguardando SC»; cartões enxutos; Quadro / Lista com ordem por preço, código, montadora ou fornecedor |
| Q6 | Resumo | 4ª aba; «Comprado» = passou de «Cotação», com as arquivadas; em cotação à parte; por loja, montadora, fornecedor e mês; lista de links; Excel |
| Q7 | WhatsApp | Nome da loja por número, digitado uma vez, vale para todos os pedidos daquele contato |
| Q8 | Mês em branco | Aparece como «sem mês»; daqui em diante registrar a SC grava o mês e o ano da compra |

- [x] Maquete `maquetes/update47_maquete.html` aprovada («Aprovar e construir», 28/12/2026)
- [x] Construção, testes, documentação: `amostras.py` (seleção, mês da compra, lojas, `compras`), `exporter._compras_amostras`, `tw.js` (`doca`, `docaHTML`), `telas/amostras.js`, `ipi.js`, `envio.js`,
  `eco.js`, `marca.css`; no «Baixar Excel» de todas as telas, preço acima de mil não sai mais «####» e link comprido não aumenta a linha. Conferido na cópia: claro, escuro, 1600 px e 375 px
- [x] Commit e reinício do app (OK do usuário em 28/12/2026)

## Update 48 (28/12/2026) — da amostra comprada ao projeto, e a barra de seleção anterior de volta

Pedido: integrar Compra de amostras com Projetos (quando a amostra chega, a barra oferece projetar) e voltar a barra de seleção ao desenho anterior, para manter o padrão.
Fatos (28/12, banco real): 18 pedidos em «Cotação», 24 em «Projeto finalizado» (8 com projeto no app, 16 sem), nenhum em «SC aberta» ou «Chegou»; 13 projetos. O código da amostra
existe em 101 dos 111 pedidos e bate com um cross do item em 66; há peso líquido em 58.

| # | Tema | Decisão («quando o usuario arrastar para chegou, e ao clicar no botão de selecionar somente ali ele mostra projetar agora, na mesma barra de enviar para cotação. Restante sim») |
|---|---|---|
| Q1 | Quando aparece | Arrastar para «Chegou» não abre barra. «Projetar agora» aparece ao selecionar itens em «Chegou», e só ali, na mesma barra do «Enviar cotação». Seleção misturada: cada ação leva só os seus |
| Q2 | O que abre | A bancada do código: rascunho existente continua, projeto gerado abre a ficha (revisão nova é decisão do usuário). Vários: um rascunho para cada e a lista de Projetos só com eles |
| Q3 | O que o projeto recebe | Código da amostra → referência; marca do cross → origem; peso líquido → peso. Veículo, lado e anos do Desenvolvimento e, quando faltam lá, da aplicação do pedido. Só preenche campo vazio |
| Q4 | Gerar o projeto | O pedido em «Chegou» vai para «Projeto finalizado» sozinho, com aviso e «Desfazer». O envio segue «Pendente projeto» até entrar no lote |
| Q5 | Onde se vê | Cartão com «Projeto em rascunho» ou «Projeto REV.00». Em Projetos, o número «Amostras para projetar». Os 16 «Projeto finalizado» sem projeto ficam como estão |
| Q6 | «SC aberta» | Selecionar ali dá «Marcar chegada»; a seleção continua e a barra passa a oferecer «Projetar agora» |
| Q7 | Barra | Volta o desenho anterior ao update 47 no app todo (IPI, Envio, Compra de amostras, ECO). Ficam «Enviar cotação», o aviso dos que ficam fora e o marcador novo com Shift. Saem a gaveta com os códigos e o total |

- [x] Maquete `maquetes/update48_maquete.html` aprovada
- [x] Construção, testes, documentação. Conferido na cópia do banco (claro, escuro, 375 px): marcar chegada com «Desfazer», projetar um e vários, lista «Da compra», barras de IPI, Envio, cotação e ECO.
  Na cópia, a geração do projeto foi simulada para não gravar no G:; o caminho inteiro está em `test_da_amostra_ao_projeto`
- [x] Commit e reinício do app (28/12/2026)

## Update 49 (29/12/2026): refazer o Envio de amostra (levantamento, antes das respostas)

Pedido: levar o pedido em «Aprovado» para o Envio, por escolha, como em Projetos; todos os meses em abas, com rastreio e tempo; manter o acompanhamento pelos e-mails; planilhas do lote refeitas a partir do modelo, só com o logo PERFECT (sem «Shock Data»). Em paralelo, dois agentes Sonnet só de leitura: bancos do servidor e design do app.

Fatos medidos (só leitura):
- `envio_lotes` tem 0 linhas: nenhum lote foi montado pelo app; `sample_shipments.tracking` vazio nas 1.069 linhas. 12 em «Pendente projeto», todas sem fornecedor.
- **Rastreio**: «Shipment Receipt _ UPS*.pdf» em `<mês>[\\Parte N]\\Arquivos` (G:). O texto sai só com zlib + ToUnicode, sem biblioteca nova: 1Z, nº da fatura (AMnnn-26), «Recibo da Remessa» = data real de saída, peso, valor declarado e «Contrato de preços» = frete. A etiqueta não tem o 1Z como texto. 24 pacotes em 2026; falta o recibo de ZS julho.
- **Entrega**: e-mail de pkginfo@ups.com «Notificação de Entrega UPS, Número de Rastreamento 1Z…» (19 em 2026) e «Notificação de Exceção UPS» (alfândega). Transporte medido em 18 pacotes: média de 14 dias, de 9 a 26.
- A data de envio do app fica em média 6,6 dias antes da saída real (11 lotes; dezembro: 10/12 no app, 28/12 no recibo).
- Planilhas de dezembro (ZS): AMD0464 e AMD0217 com 100 e 192 em AMOSTRAS e SAMPLES, 192 e 99,88 em PACOTES, PEDIDO, invoice e recibo; peso bruto com +0,2 / +0,25 / +0,65 conforme a aba. O modelo SAMPLES lista os dois lados do par (AMD0386 e AMD0387); o do app lista só o enviado.
- `sample_orders.tracking` (o pedido) já tem o 1Z em 47 dos 111 pedidos, 14 códigos: é a ligação item × caixa. Vazio é só o do envio.
- Servidor (agente, contas refeitas aqui): `PEDIDOS_COMPRA_DETALHADO`, já em `ds_compras.extra.NUM_SC`, casa SC (sem zeros à esquerda) + `D-AMD…` em 60 de 82 pedidos com SC, todos sem data de compra no app, 56 com data de chegada; e em 45 de 61 envios com SC. `CADASTRO_PRODUTOS` (`D-AMD…`) dá o peso líquido de 43 dos 53 pedidos sem peso (até 100 g em 51 dos 58 que têm os dois). `TABELA_DE_PRECOS_FORNECEDOR_REDUZIDA` tem preço para 124 dos 147 produtos sem FOB (sem data nem moeda).
- EX da ZS: no servidor, EX0002117 = DEQING XINYUAN (16 linhas, só nov/2017) e EX0002116 = ZHEJIANG ZHENGSHENG (8.575 linhas, até 03/11/2026). A decisão de 11/12/2026 foi EX0002117 (o da planilha): perguntar com esse fato novo, sem mudar nada antes.
- Razão social nos modelos, na invoice e na UPS: PRIVATE BRASIL INDUSTRIA… (mesmo CNPJ); `envios_xlsx.PERFECT` diz PERFECT BRASIL.

Auditoria de design (agente, na cópia do banco). **Conferidos aqui**: (1) Dashboard «Pendente compras» 447 (258 DES + 189 R-D) abre lista de 250; (2) Metas junta validações com o % da meta de itens: DES 106 com 48% (60/125), R-D 198 com 144% (216/150), `metas.js:41`; (3) Envio «Enviadas» 162 abre 66 (`envios.py:214` sem o filtro de amortecedor da `:447`); (4) Retorno das amostras: 39 e 58 acima de 30 dias e o selo «nenhuma passou da meta» (`dashboard.js:107` só conta quem espera); (5) `#pbc` sem o padding de `#vbc` (`marca.css:467`); (6) Validação passo 4: Aprovar/Reprovar só desligam por medida sem conferir, não pela falta do desenho do fornecedor (`validacao.js:557` contra `:535`); (7) IPI sem aplicação sai «, 2014–2019» (`telas/ipi.js:33`). **Só do agente**: dezembro diferente entre os gráficos do Dashboard e de Metas; em 375 px o valor em R$ quebra no meio; contraste do selo do IPI e de «Criar acesso»; engrenagem de 22×25 px no celular; visor de Pedidos abre em abr/27; «Compra de amostr…» cortado no menu; botões «CSV» e «⬇» fora do §10; abas sublinhadas em Anomalias, Cobertura e Pendências. **Organização**: menu de 32 links; lista de DES/R-D começa em y=777; Dashboard sem «o que fazer hoje»; quatro telas de Dados. «E-mail lido em 14/12» era da cópia: no app real, 28/12.

**Respostas (29/12/2026):**
1. O item entra no Envio só por escolha: selecionar em «Aprovado» (Compra de amostras) mostra «Levar para o envio» e pede o fornecedor. Nada entra sozinho em «Chegou».
2. Os pendentes de hoje ficam na faixa «Aguardando aprovação», fora dos lotes, até o pedido ser aprovado.
3. Uma aba por mês (lotes, pacotes, rastreio, dias por etapa, com caminhão até o centro logístico e avião até a China); «Montar lote» numa aba só; «Acompanhamento» continua; «Todos os envios» vira busca por código. Troca de ano em todas as abas.
4. O app lê os recibos do G:; a tarefa dos e-mails passa a rodar nos dias úteis e lê também os avisos da UPS; cada 1Z abre o site da UPS. Ver a API da UPS. Status do lote: Pendente pedido (depois do e-mail com a planilha), Pendente faturamento (depois que a Adriana cria os pedidos; o app prepara a resposta na mesma conversa), Pendente informar fornecedor (e-mail e planilha com os itens em dólar). O real vira dólar pela cotação do dia. A cotação do frete vai para Erik e Mariana.
5. Os 30 dias contam da entrega na China, não do envio.
6. Importar os lotes de 2026 lendo pastas e recibos, sem alterar nada no G:.
7. Três planilhas, uma por destinatário, em formato novo e com a mesma lógica; sem «Shock Data», menos a do fornecedor, que pode manter; a do fornecedor em inglês; todos os preços em dólar.
8. Razão social «PRIVATE BRASIL INDUSTRIA…» (planilhas).
9. O app não gera invoice.
10. EX0002117 da ZS é só para o envio; no resto do app, EX0002116.
11. Cruzamentos nesta entrega: compras do servidor (SC + D-AMD), peso do cadastro, cadastro do Protheus no lugar da BI03, quantidade em falta na análise de estoque.
12. Sem resposta (defeitos da auditoria): proposta de corrigir agora os conferidos e deixar a organização para o próximo update; confirmar na maquete.

**Apurado depois das respostas:**
- API da UPS (especificação oficial `UPS-API/api-documentation`, `Tracking.yaml`): `GET https://onlinetools.ups.com/api/track/v1/details/{1Z}`, cabeçalhos `transId` e `transactionSrc`, OAuth client credentials. **A UPS só guarda 120 dias.** Precisa de conta e app em developer.ups.com, criados pelo usuário; as chaves vão no `.env`. Sem elas o módulo funciona com recibos e e-mails.
- Dólar do dia: PTAX do Banco Central (Olinda, `CotacaoDolarDia`, `MM-DD-AAAA`), sem cadastro; 28/12 = 5,6691 (venda). Dia sem cotação volta lista vazia: usar o último dia útil. Hoje `price_usd` vem da planilha com 5,13 fixo.
- A Adriana responde «Nº PEDIDO 1 * 637565»: dá para ler. O app não responde dentro de uma conversa do Gmail: copia o texto e abre a conversa.
- AMD0217 está nas planilhas de dezembro, mas o app o mantém em «Pendente projeto» (envio 1071): a importação de dezembro resolve.

- [x] Respostas às perguntas
- [x] Maquete aprovada em 29/12/2026 (`maquetes/update49_maquete.html`; dados em `maquetes/update49/dados.js`)
  - Rota do lote (pedido em 29/12): uma linha só com quatro paradas, sem prédios nem mar; caminhão e avião próprios em três tons (volume sem degradê) com as faixas da PERFECT, andando sobre a linha. Avião só entre o centro logístico e a alfândega.
- [x] Construção, testes, documentação (29/12/2026)
  - Módulos novos: `viagens.py` (etapas, pacotes, chegada, posição), `recibos_ups.py` (leitura do PDF) e `dolar.py` (PTAX). Regras em REGRAS §17, visual em DESIGN §6.4o.
  - Sincronização conferida numa cópia, com o servidor real: datas da SC em 61 compras e 40 chegadas; cadastro do Protheus com 1.867 produtos (a planilha BI03 tinha 1.743) e 958 amostras `D-…`; «Pendente cadastro Protheus» caiu de 95 para 0, porque os 95 foram cadastrados a partir de 24/11 e a planilha era anterior; «Qtd. em falta» em 170 itens da análise de estoque.
  - Auditoria de design, conferido na tela: «Pendente compras» do Dashboard agora é 250, igual à lista. Dezembro diferente entre Dashboard e Metas **não é erro de conta**: o velocímetro de DES conta item recebido e o gráfico de Metas conta validação; a legenda do Dashboard dizia «validações ITALOC» para DES e foi corrigida.
  - Tarefa «PSD: datas de FOB e desenho nos e-mails dos lotes»: dias úteis às 8h, lê também avisos da UPS, números de pedido e notas.
- [x] Commit e reinício do app, aprovados em 29/12/2026. No reinício, depois do backup: criar o lote de dezembro de 2026 da ZS (enviado, 9 amostras em 3 caixas) e gravar as 19 entregas da UPS lidas no Gmail em `data\envio_emails.json`.
- [ ] Usuário: se quiser a posição real da UPS, criar o app em developer.ups.com e pôr `UPS_CLIENT_ID` e `UPS_CLIENT_SECRET` no `.env`.
- [ ] Próximo update: organização das telas (auditoria de design), com maquete própria; as nove abas de Anomalias entram aí.

## Update 50 (pedido de 29/12/2026): organização das telas

Pedido: «organização das telas, pode fazer a maquete com o retorno dos agentes que havia dito para verificar». Base: auditoria de design do update 49. Maquete: `maquetes/update50_maquete.html` (fora do Git), **aprovada em 29/12/2026 com as sete recomendações** («Aprovar e construir»).

Proposta (a 1440 × 900, já sem a faixa da maquete):
- **Menu:** «Hoje» no topo; FOB entra no Painel executivo; Desenvolvimento na ordem do fluxo; Brands no Catálogo; «Dados e importação» no rodapé. 30 links viram 26; à vista, de 12 para 21.
- **Hoje (Dashboard):** faixa das seis etapas, lista «Parado há mais tempo» (7 dias ou mais), metas, faixa de vendas e estoque, Cadastros recolhido com a rosca FORCE GAS × FORCE OIL. Altura de 2.866 para 1.166 px.
- **DES/R-D:** o que falta em uma linha; código fixo e botão «Colunas»; a tabela passa de 2.076 (DES) e 2.437 (R-D) para 1.088 px, sem rolar de lado; a primeira linha sobe de 810 para 497 px.
- **Anomalias:** três grupos (você decide, corrigir na fonte, já corrigido), com Pendências de dados dentro. **Validação:** pendentes listados na própria tela. **Dados:** uma tela com quatro abas. **ECO:** «Itens alterados» vira aba.
- Defeitos do app achados na conferência, a corrigir na construção: texto no meio dos anéis com contorno de 1,8 px (`.psd-anel svg text` herda o `stroke` dos ícones) e selo cinza apagado no tema escuro (`text-slate-600` sem cor própria).

Decisões: **Q1** menu novo, Início só pelo logo · **Q2** saem do Dashboard o funil, as pendências por controle, a evolução mensal, vendas de 12 meses, mais vendidos, o cartão de estoque e o retorno das amostras · **Q3** «Parado há mais tempo» com 7 dias, vermelho acima de 30 · **Q4** oito colunas em DES/R-D e o botão «Colunas» também em Garantia e Produtos · **Q5** «Validar itens» vira link para a Validação · **Q6** Pendências dentro de Anomalias · **Q7** Dados em uma tela com quatro abas.

Construção (29/12/2026), checkpoint:
- Novos: `hoje.py`, `telas/dados.js`, `PSDTW.colunas`, `validacao.pendentes`. Apagados: `telas/atualizacao.js`, `telas/fontes.js`, `telas/pendencias.js`, `import.js`, `import_panel.html`. `telas/eco_itens.js` virou `PSD.ecoItens` (aba da ECO).
- A rota `/api/validacao/aba/<tipo>` saiu; no lugar, `/api/validacao/pendentes`. `/api/dashboard` devolve só o que a tela Hoje usa.
- Os dois defeitos achados na maquete foram corrigidos (texto dos anéis e selo cinza no tema escuro).
- CSS sem uso retirado: atalhos do Dashboard antigo, `.psd-ret`, `.psd-rb.sm`, `.psd-subz`.
- Pendentes da Validação em 0,5 s (eram 6,2 s): `validacao.par(code, con)` aceita uma conexão aberta, e `aba` usa uma só para a lista inteira.
- Conferido na cópia do banco: tema claro e escuro, 1440 px e 375 px.

## Update 51 (pedido de 29/12/2026): Dashboard antigo de volta

Pedido: «Este navegador não mostra 3D (WebGL desligado). O app está travado em Hoje, deixe como estava o dashboard antigo.»

- **Dashboard:** voltou inteiro ao que era antes do update 50 (números do topo, atalhos, metas, retorno das amostras, evolução, funis, pendências por controle, vendas, mais vendidos, estoque e rosca). `hoje.py` e o CSS só dele saíram. Os atalhos levam direto às telas novas (`anomalias?tab=dup`, `anomalias?tab=pend`, `dados?aba=historico`). O resto do update 50 fica: menu (com «Dashboard» no topo), Anomalias, Validação, Dados, ECO e «Colunas».
- **3D e lentidão, causa:** o Chrome desligou a aceleração gráfica (`--use-gl=disabled` às 15:26:24) depois de o processo de vídeo dele cair. No log, a tela aberta naquela hora era a Início; o 3D só foi aberto às 15:29, então não foi ele. O servidor respondeu a tudo. O Windows registra travas da placa Intel UHD 620 desde julho de 2026, a última antes do app abrir (29/12, 13:59). O que derrubou o vídeo às 15:26 não foi provado.
- **Para voltar:** fechar todas as janelas do Chrome e abrir de novo; se repetir, atualizar o driver da Intel. O aviso no palco do 3D agora diz isso.

## Update 52 (pedido de 29/12/2026): 3D bloqueado e varredura de bugs

Pedido: «O 3D n está funcionando e verifique bugs no app novamente».

- **Causa provada:** a animação da tela inicial (`static/js/amortecedor.js`, etapa 20) redesenhava o amortecedor na placa de vídeo a cada quadro e derrubava o processo gráfico do Chrome (`SharedContextState context lost via Skia`). O Chrome então nega WebGL ao app por 2 minutos («Web page caused context loss and was blocked»), e o 3D não abria. Nas duas quedas do dia (15:26:24 e 16:08:06) a Início tinha acabado de abrir. A hipótese do update 51 (só driver) estava incompleta.
- **Medição** num Chrome separado, repetindo entrada → Início → Dashboard: como estava, 2 quedas em 4 voltas, 2 em 6 e queda na 3ª; sem a animação, 0 em 6; com a correção, 0 em 12.
- **Correção:** os quatro `<canvas>` da animação usam `willReadFrequently: true` (desenho no processador, 6 ms por quadro). Aparência igual.
- **3D:** se o navegador negar o WebGL, o palco avisa e tenta de novo a cada 15 s; o aviso de fechar as janelas só aparece depois de 3 minutos.
- **Painel 3D:** o subtítulo não encosta mais na pílula Pintura | Raio-X; «Caminhao leve» virou «Caminhão leve»; sombra `PCFShadowMap` (o tipo antigo saiu da biblioteca e gerava aviso no console).
- **Varredura:** 28 telas e suas abas em 1440 px, 375 px e tema escuro; fichas, filtros, ordenação, linhas e paginação; 72 endereços de leitura. Nenhum erro de código, de servidor nem tela mais larga que a janela.

## Update 53 · Rota do envio: voltar com o mouse e horários (30/12/2026)

- **Pedido:** voltar a animação com o mouse; horários da coleta na PERFECT, do centro logístico, da alfândega e do fornecedor; data da coleta para 29.
- **Feito:** `arrastar` em `telas/envio.js`; `viagens.marcar_parada` + `POST /api/envios/parada`; tabela `envio_horas` e colunas `coleta_hora` e `entregue_hora`; teste `test_update53_horario_das_paradas_e_data_da_coleta`.
- **Banco real (30/12):** coleta do lote ZS de dezembro de 28 para 29/12 (lote, 3 caixas e 9 amostras), com backup `backups/antes_update53_20261230_092853.db`; janela agendada lida de 5 recibos.
- **Não há hora guardada** para o centro logístico nem para a alfândega sem a chave da UPS: entram à mão. A tarefa `psd-envio-emails` grava a `hora` dos avisos desde 30/12 e completa os antigos na execução seguinte.
- **1Z01X06A6738752925:** a UPS avisou entrega em 29/12 às 15:26 na «RECEPTION», destino BR, mas o recibo é para a ZS. O app ignora esse aviso como chegada.
- **Ajuste (30/12):** o arraste vale na rota inteira. Com a coleta em 29/12, o lote está no centro logístico no dia 30, e o limite «até onde o lote está» escondia o avião.
- **API da UPS deixada de lado (30/12):** ligar a conta ao login exige uma fatura de cobrança da UPS dos últimos 45 dias. Seguem os avisos por e-mail.

## Update 54 · Caixa à parte no Envio de amostra (30/12/2026)

- **Pedido:** separar a caixa cujo aviso de entrega não bate com a viagem, com exclamação e «verificar» (1Z01X06A6738752925).
- **Q1 e Q3 aceitas:** menos de 5 dias da coleta ou fora da China; o lote não espera por ela, e os 30 dias dela contam da chegada real.
- **Q2 mudada:** o app busca a resposta do Erik ou da UPS com o novo rastreio ou alteração. A tarefa `psd-envio-emails` ganhou `pais`, `local` e `respostas`; o registro à mão continua como reserva.
- **Fatos dos e-mails:** o Erik responde na conversa «Envio de amostra (Amortecedores)» e manda o recibo em PDF, sem o 1Z no texto; a tarefa lê o anexo. Avisos bons dizem CN; o da caixa 2 diz BR. «Unable to notify your customer» é cópia do mesmo aviso.
- **Feito:** `viagens._entrega`, `_pacotes`, `_recibo_novo` e `responder`; painel e ramal em `telas/envio.js`; «caixa à parte» no Acompanhamento, na busca e no Excel; testes `test_update54_*`.
- **Sem desfazer:** a troca de rastreio pede confirmação; as outras respostas têm «Desfazer» ou podem ser mudadas.
- **Notas na conversa do frete (30/12):** pedido sem nota faz a leitura das 8h procurar também em «Envio de amostra (Amortecedores)», pelo nome dos PDFs («000267849.pdf»; as «-cce» ficam de fora). Quantidade diferente da de pedidos ou nota cancelada: fica vazio e vai para o resumo.
