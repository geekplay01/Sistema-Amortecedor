# DESIGN.md — PERFECT Shock Data

Referência de design do app. **Toda mudança visual começa aqui**: siga o que está escrito; se a mudança pedir algo que não está aqui, decida, faça e
registre neste arquivo no mesmo commit. Tokens e componentes moram em `static/css/marca.css` (vale sobre `style.css` e `tw-fallback.css`) e em
`static/js/tw.js` (`window.PSDTW`). A tela `/guia-visual` mostra os componentes vivos.

## 1. Natureza do produto

- **Ferramenta de trabalho** (modo *Operate*): um usuário, um PC Windows, monitor de mesa. Sucesso = achar o número certo rápido e confiar nele.
  Leitura rápida, consistência entre telas e precisão valem mais que expressão. A marca aparece nos detalhes, não em enfeite.
- **Desktop primeiro** (1366–1920 px). O celular precisa funcionar sem rolagem lateral, mas não é o caso principal.
- A **tela inicial** (`home.html`) é a única vitrine: logo grande, animação do amortecedor (`_amortecedor.html` + `static/js/amortecedor.js`), busca rápida.
- Português do Brasil em tudo: interface, textos, nomes de classe novos quando fizer sentido, commits.

## 2. Princípios (ordem de prioridade)

1. **O número que a tela mostra é o número que abre ao clicar.** Contagem, atalho, estágio e cartão levam à lista com o mesmo total. Nunca mostre
   o mesmo conceito com dois números diferentes na mesma tela (ver §10).
2. **Uma pergunta por bloco.** Fileira de destaque (KPIs) → filtros → lista. Não repita no bloco seguinte o que o anterior já disse.
3. **A tela não explica regra.** Textos de «como calcula / o que entra» ficam em `regras_telas.py` (Configurações › Regras das telas); a tela leva só
   o link «Regras da tela» ao lado do título. Na tela ficam apenas avisos de estado (falta sincronizar, planilha não carregada) e instruções de envio de arquivo.
4. **Mesmo padrão em todas as telas**: barra de filtros única (§6.3), «Baixar Excel» com os filtros, filtros na URL.
5. **Os dois temas são de primeira classe**: toda cor vem de token; nada de cor fixa que só funciona no claro.
6. **Zero e vazio recuam**: valor zerado fica discreto; vazio tem mensagem curta que diz o que fazer.

## 3. Cor

Paleta do logo (as quatro faixas inclinadas): azul-marinho `#202D56` · vermelho `#E72B3B` · laranja `#F6A019` · azul-claro `#64C4E9`.

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--bg` | `#F4F6FA` | `#0C111C` | fundo da página |
| `--card` | `#FFFFFF` | `#141A28` | cartões, tabelas, menus |
| `--bar` | `#FFFFFF` | `#0F1522` | barra do topo |
| `--line` | `#DCE2EC` | `#252E42` | bordas (1 px) |
| `--tx` | `#1B2238` | `#E8EBF2` | texto |
| `--mut` | `#5A6378` | `#9AA4B8` | texto secundário, rótulos (≈ 7:1 no escuro) |
| `--thead` / `--zebra` / `--hover` | `#EEF2F8` / `#F8FAFD` / `#EEF3FB` | `#192132` / `#161D2B` / `#1D2638` | tabela e hover |
| `--navy` | `#202D56` | `#16204A` | menu lateral (azul-marinho nos dois temas) |
| `--b500` / `--b600` / `--b700` | `#2F4A8C` / `#202D56` / `#162042` | `#6C8BE0` / `#3E5FC2` / `#3352AE` | ação principal, selecionado, foco de marca |
| `--cobalt` | = `--b500` | `#8FA9EE` | azul de **texto** dos estilos antigos (códigos `.pcx`, números dos cartões, links) |

**Tema escuro (etapa 22):** superfícies neutras e pouco saturadas, em degraus que clareiam com a elevação (página → barra → cartão → cabeçalho/hover →
menu suspenso); o azul-marinho fica só no menu lateral, que assim se separa da página. Azul usado como **texto** é claro (`--cobalt`, `--t-blue-*`,
≥ 7:1 sobre o cartão); azul usado como **fundo** com texto branco é o da marca (`--b600`, ≈ 5,8:1). Nunca use `--b500` como cor de texto no escuro.
| `--pf-sky` | `#64C4E9` | igual | destaque, item atual do menu (gráficos têm paleta própria, §6.6) |
| `--focus` | `#2F8FCB` | `#64C4E9` | anel de foco |
| `--ok` | `#0E9F6E` | `#34D399` | só «OK / atingido / recebido» |
| `--t-{blue,red,amber,emerald,violet}-*` | | | texto colorido legível sobre o fundo de cada tema |

**Significado fixo das cores** (não reutilize para outra coisa):
- vermelho = ruptura, erro, vencida, reprovada · laranja = risco, aviso, pendente, atalho «forte» · verde = OK, atingido, aprovado, recebido
  · **exceção (etapa 22): preço FOB destacado** (`.psd-fob-min`, `.psd-fobrd-c.on`) — o menor na ficha e na aba FOB; o do fornecedor do item em DES/R-D
  (o de comparação fica neutro, «em branco»)
- azul-marinho/`--b600` = selecionado, ação principal · azul-claro = destaque · cinza (`--mut`) = neutro, zerado, parado. Séries de gráfico: paleta
  própria `--chart-*` (§6.6).
- Bolinha de sub status (`.psd-sd`): laranja = pendente, verde = finalizado/aprovado, vermelho = reprovado.
- **Faixa inclinada do logo (etapa 23 · Q7)** — `--inc` (paralelogramo) em azul-claro `--pf-sky`: o **único** destaque de marca dentro das telas. Marca só
  o que está selecionado: estágio (`.psd-est`), item atual do menu (`.nav-item.is-cur`), opção do seletor de linha (`.psd-linha`) e do segmentado (`.psd-seg`)
  e o passo atual da bancada de validação (`.psd-passos`, etapa 24). Não usar como enfeite em outro lugar.
- **Desenho técnico (etapa 24)**: `--papel` (branco nos dois temas) — desenho é preto sobre branco e não se inverte no escuro. `--cota` (= vermelho da marca)
  só para a **marca de cota** do F-008 na tabela (`.psd-num`). **Update 11:** no desenho o número é **redondo e cheio** (`.psd-mk`, 24 px, anel branco e sombra
  leve para não sumir sobre o traço) e a cor é a situação da linha: azul `--b500` = falta conferir, verde `--ok` = conferida, vermelho `--pf-red` = reprovada;
  a medida atual fica maior (30 px) com halo (pulsa uma vez; sem movimento reduzido não pulsa).

Selo/etiqueta: `PSDTW.badge(texto, tom)` com tons `blue · green · amber · red · violet · slate`. Fundo com `color-mix(... 12–15%, transparent)` do tom e texto no tom.

## 4. Tipografia

- **Barlow** (500/600/700, `static/fonts`, OFL) = `--fontd`: títulos, números grandes, rótulos, cabeçalho de tabela.
- **Segoe UI** (sistema): texto corrido, tabelas, formulários.
- Escala: título da tela 28 px/700 · título de cartão 16 px/600 · número de KPI 30 px/700 (encolhe até 22 px em cartão estreito; nunca quebra no meio) · número de estágio 24 px/700 · texto 14 px ·
  tabela 14 px · rótulo 13 px/600 Barlow **em caixa normal** (`.psd-rot`; etapa 23 · Q2 — nada de caixa-alta espaçada) · mínimo 11 px.
- Números sempre `font-variant-numeric: tabular-nums`; formatação `PSDTW.nf` (pt-BR), dinheiro `brl0`/`brl`, data `dmy` (dd/mm/aaaa).

## 5. Espaço, forma e densidade

- Grade de 4 px. Entre blocos da tela: 20 px (`gap-5`); dentro de cartão: 16–20 px.
- Densidade «compacta confortável»: linha de tabela 36 px; campo 40 px com texto 16 px; botão 40 px (32 px na versão pequena).
- Raios: cartão 16 px · faixa de números, estágios e lista de atalhos 12 px · menus/painéis 14 px · botão 10 px · pílula/busca/chip 999 px.
- Sombra só `--shadow` (discreta). Menu suspenso e diálogo têm sombra própria; nada de brilho, desfoque decorativo ou gradiente em componente
  (etapa 23 · Q6: a barra de prazo é laranja lisa e o avatar do escuro é `--b600`; só a tela inicial tem fundo em degradê, por ser a vitrine).
- Hover muda o fundo ou a borda; nada «pula» (`translateY`) ao passar o mouse.
- Ícones: `static/img/icones.svg` via `PSDTW.ico(nome, "sm"|""|"lg")` (18 px padrão, 16 px `sm`). Traço, sem preenchimento. Sem emoji como ícone
  (exceção histórica: ▲ ▼ das curtidas).

## 6. Componentes

Use o que existe antes de criar. Componente novo entra em `marca.css` com prefixo `psd-` e é descrito aqui.

### 6.1 Estrutura de toda tela (`templates/page.html`)
Menu lateral azul-marinho · barra do topo (título do app, sincronização, tema, configurações) · `h2.ptitle` + link «Regras da tela» (`.ptitle-regras`)
· conteúdo da tela em `#panel` (um arquivo por tela em `static/js/telas/`).
- **Menu lateral (update 8, maquete aprovada):** alfinete `.psd-pin` no topo, ao lado do logo. Fixado (padrão) = como sempre; desfixado (`html.psd-mini`,
  lembrado no navegador em `psd-menu-fixo`, aplicado no `base.html` antes de desenhar) = faixa de 64 px só com os ícones, que abre por cima da tela (sombra,
  sem empurrar o conteúdo) ao passar o mouse ou ao chegar pelo teclado (`#psd-side.abre`) e fecha ao sair; Esc fecha. Na faixa, os títulos dos grupos viram
  uma linha fina e os contadores viram um ponto laranja. O ícone anima só ele (0,32 s): fixar = o alfinete desce e fica em pé; desfixar = sobe e fica
  inclinado 40°. Só no computador (≥ 768 px); no celular continua o ☰. **Saíram** as bolinhas e a linha vertical dos grupos 1 a 4 (a numeração já dá a
  ordem) e a faixa «vem de / alimenta» (`.relbar`) de todas as telas.
- **Menu (update 50, maquete `maquetes/update50_maquete.html` aprovada em 29/12/2026; `app.MENU` = (título, ícone, telas), `app.MENU_PE`):** Dashboard em cima, sem grupo
  (`.psd-n1`); três grupos com o ícone à esquerda (`.gi`, 15 px, não gira) e a seta à direita (`.ch`): **Painel executivo** `gauge` (o que se acompanha, com FOB),
  **Desenvolvimento** `lightbulb` na ordem do fluxo (DES, R-D, compra, envio, desenhos, validação, ECO, damping, IPI) e **Catálogo** `layers` (com Brands e Anomalias);
  no pé, «Dados e importação» e «Configurações». 26 links, linha de 30 px, 21 à vista a 900 px de altura. O logo leva ao Início. Tela nova entra no grupo do que
  se faz nela; variação de uma tela vira aba. Endereço que sai do menu redireciona, com os filtros (`app.ANTIGAS`).
- **Uma tela, uma pergunta (update 50):** o que a tela precisa dizer aparece sem rolar a 1440 × 900. Conteúdo de tela em `.psd-pilha` (14 px entre blocos);
  `.psd-topol` põe o seletor de linha à esquerda e o link da tela vizinha (`.psd-lk`) à direita.
- **Revisão visual (04/12/2026):** o alfinete tem fonte própria (`static/icons/lucide/pin.svg`); a reconstrução do sprite do update 23 o tinha perdido, e o
  teste `test_12a` agora acusa qualquer ícone usado que falte no sprite. No menu recolhido o topo (`.nav-top`) fica nos 64 px da faixa, com o alfinete
  dentro dela. O gorro do menu é medido de novo quando o logo carrega, o menu abre/fecha ou a janela muda (antes ficava solto ao abrir com o menu
  recolhido); na tela de entrada, de novo quando o logo e as fontes chegam.
- **Ícone da aba (update 5, ajustado em 26/11/2026 a pedido do usuário):** um só em todas as páginas e no login — o logo `static/img/ShockAbsorberData.ico`
  (P colorido com o amortecedor), servido em `/favicon.ico` e ligado só por ele (`base.html`, `login.html`). O `favicon.svg` fica no projeto, mas não é
  ligado: antes os dois se alternavam de uma tela para outra. Para trocar o ícone, troque esse arquivo e suba o `?v=` do link.
- **«Fechar o sistema» (update 5):** saiu da barra do topo (era fácil clicar sem querer). Fica em Configurações › **Sistema**, a primeira seção e a que
  abre: faixa com «Aberto desde», «Endereço» e «Mensagens do sistema» (`.psd-sis`) e o botão de contorno vermelho `.psd-btn-sair` (destrutivo, mas não
  a ação principal), com a confirmação `perigo` de sempre (`app.js`, `#psd-fechar`).

### 6.2 Números
- **KPI** `PSDTW.kpi(rótulo, valor, sub, tom, ícone)` → `.psd-kpi`. **Etapa 23 · Q4:** KPIs vizinhos formam **uma faixa só** (o contêiner que só tem
  KPIs vira uma superfície com divisórias finas — `marca.css`, sem classe extra na tela); sem linha colorida embaixo. O tom só muda a cor do número
  quando é alerta: `red` (ruptura/erro) e `amber` (risco); `blue · green · slate · sky` ficam neutros. Fileira de 4 (`grid-cols-2 lg:grid-cols-4`).
  Rótulo diz *o que* é; `sub` diz o recorte — cada « · » do `sub` vira uma linha (uma informação por linha).
- **Estágios** `.psd-est`: uma faixa de botões que filtram (número grande + linha de apoio); o escolhido leva a faixa inclinada (§3); `fim` (fim do
  ciclo) com o número em verde. No DES/R-D os estágios **são** a fileira de números (não há KPI repetindo o estágio). A linha de apoio mostra os
  códigos só quando diferem dos itens.
- **Seletor segmentado** `.psd-linha` (escolha excludente com contagem em pílula) e `.psd-seg` (dentro da barra de filtros).
- **Atalhos do Dashboard** `.cards.psd-atl` (servidor, `app.CARDS`): **lista em duas colunas** (número, nome, descrição curta), primeiro o que pede
  ação, depois os cadastros; zerado ganha `.zero`, recua e vai para o fim (`app.js`).

### 6.3 Barra de filtros — padrão único
`PSDTW.pintarBarra(el, {busca, principais, mais, atalhos, etiquetas, acoes, aberto})` + `PSDTW.ligarBarra(el, handlers)`.
- Busca em pílula à esquerda · até **3 filtros principais** (`tipo: "lista"` com contagem por opção, ou `"seg"`) · «Mais filtros» para o resto ·
  ação à direita (`PSDTW.botao("Baixar Excel", {href, icone: "download"})`).
- **Atalhos** (chips com número) logo abaixo; `forte: true` (laranja) só para o atalho que pede ação (Ruptura, Pendente compras, Vencida).
- **Etiquetas** dos filtros ativos com × e «Limpar tudo».
- Estado em `PSDTW.filtros(tela, chaves)` (URL + lembrado). Contagem de cada opção = linhas da lista ao escolher (ignora o próprio filtro).
- **Atalhos com título (update 50):** `atalhos` aceita `{t: "Falta"}` como rótulo de um grupo de chips (sem ele, «Atalhos»). No DES/R-D: «Falta» (compra da amostra, em
  laranja, desenho do fornecedor, projeto, vendas, negociação, nº Inmetro; só os que têm item) e «Atalho» (▲ Curtidos). O quadro de sub status saiu da tela: cada
  coluna do servidor é um grupo de chips em «Mais filtros» (`sub=coluna:valor`; o Inmetro com as três situações `@APROVACAO|@COM_NUM|@FORA`).
- **Faixas por grupo** `.psd-subfs` › `.psd-subf` (nome do grupo à esquerda, em Barlow cinza) com chips `.psd-subc` (bolinha, valor, número em pílula): só na aba Inmetro
  de Produtos. Abaixo de 640 px o nome vai para cima.
- **Selo Inmetro** `.psd-inm` (update 8): pílula pequena — cinza = nº do certificado («Inmetro 002533/2018»), âmbar `.am` = «Inmetro em aprovação, nº»,
  verde `.ok` = «Com nº Inmetro» (ficha). Na lista do DES/R-D é uma coluna própria («Inmetro»); fora do certificado mostra «–». Divergência numa célula:
  linha de apoio âmbar `.psd-dv` («certificado: Semi-estrutural», «catálogo: Ø 12,4 mm»).
- **Abas dentro de uma tela** (ECO: F-101 | ECO rápida | ECOs do ano | Itens alterados; Dados e importação: Atualizar | Importar escolhendo colunas | Histórico | Fontes; Produtos e códigos: Catálogo | Inmetro, update 8; Monitoramento de IPI: Itens | Anomalias | Próximos cadastros, update 9): seletor `.psd-seg` com
  `role="tablist"` acima do conteúdo; a aba fica na URL (`?aba=`), a troca não recarrega a página.
- **Cartões de família (aba Inmetro, update 8)** `.psd-ifam`: botão que filtra a lista (nome, «447 de 448 com certificado», barrinha nos dois / num só /
  sem — `--chart-1`, `--chart-3`, laranja — e os números do certificado de cada fornecedor); escolhido com borda `--b600`.
- **Gráfico que filtra (update 5, Metas):** clicar numa barra filtra a lista da mesma tela (mês e tipo da barra), põe as etiquetas com × no cartão da
  lista e rola até ela; clicar de novo na mesma barra tira o filtro. O cartão do gráfico diz «clique numa barra para ver …» à direita do título.

### 6.4 Listas e tabelas
`PSDTW.table(colunas, linhas, {h})`: cabeçalho fixo em Barlow 13 px, caixa normal, zebra, hover, altura máxima com rolagem interna (`max-h-[65vh]`).
Código do item é link (ficha ou detalhe). Texto longo: `truncate` com `title`. Paginação centralizada (‹ Página n de N ›). Linha de resumo acima da
tabela: `<b>N</b> item(ns), k filtro(s) ativo(s)`.
- **Tabela larga (update 50, `PSDTW.colunas(tela, colunas, redesenhar)`):** a tabela cabe na tela com as colunas que respondem à pergunta; o resto fica no botão
  «Colunas» (`.psd-pill` com `.psd-colm`, caixas de marcar; a escolha fica em `localStorage`, `psd-colunas-<tela>`). O código é a 1ª coluna, nunca sai e fica preso
  ao rolar de lado (`.psd-fixa`, com o fundo da linha). Vale em DES/R-D (uma escolha só para os dois), Produtos/Pesquisa e Garantia. O Excel traz todas.
- **O que falta (DES/R-D):** um selo por sub status pendente ou reprovado, em caixa normal e sem a palavra «Pendente»; os finalizados somados («+2 finalizados»), com os
  nomes na dica. FOB: só o preço do fornecedor do item, com os outros na dica.
- **Muitas listas numa tela (update 50, Anomalias):** `.psd-agrup`, três colunas pelo que a pessoa faz com a lista («Você decide», «Corrigir na planilha ou no servidor»,
  «Já corrigido no app»), cada uma com uma linha de explicação e os botões com a contagem; zerado recua (`.z`); a escolhida leva a faixa inclinada (§3).
- **Ano final pesquisado (update 44, Anomalias):** a linha é o veículo, que já é a aplicação; os códigos ficam em etiquetas lado a lado, com a descrição na dica e no Excel. O ano que vale em azul, o de antes apagado, a fonte como link com o nome do site.
- **Item identificado (etapa 24 · Q7, Anomalias):** onde a linha traz um código PERFECT, vêm junto a descrição e a aplicação (coluna «Aplicação» em
  texto pequeno, `min-w-[12rem] max-w-[24rem]`, quebra linha). Linha com vários códigos (Concorrentes repetidos, Cross corrigido) lista cada código com a
  sua descrição e aplicação embaixo; a coluna de referências quebra linha (`max-w-[16rem]`) para a tabela caber.

### 6.4b Campos com sugestão e célula editável
- **Sugestões ao digitar**: use `<input list="id">` + `<datalist id="id">` e preencha o datalist; o `tw.js` troca a lista nativa (que segue a cor
  do Windows, não o tema) pela `.psd-sug` do app — ↑/↓ marcam, Enter usa a marcada, Esc fecha. Não desenhe lista de sugestão própria na tela.
- Campos de busca ficam sem o histórico do navegador (`autocomplete=off`, posto pelo `tw.js` ao focar).
- **Busca rápida da tela inicial** (`#quick-results`, `app.js`): mesmo visual da `.psd-sug` (fundo do cartão, cores do tema, ↑/↓/Enter/Esc), selos
  como no Brands (Catálogo azul, DESENVOLVIMENTO violeta, REDESENVOLVIMENTO verde); só a resposta da última busca é desenhada (etapa 23).
- **Célula editável** (`.psd-ed` + lápis `.psd-ed-btn`, `PSDTW.editarCodigos`): Cobertura («Nosso código») e Brands («Código PERFECT»). Enter salva,
  Esc cancela, aviso com «Desfazer»; o que foi mudado no app ganha selo laranja («corrigido», «vinculado no app»). `.psd-ed.nw` não quebra linha.

### 6.4c Bancada de validação (etapa 24, `telas/validacao.js`)
Um cartão (`.psd-banc`): cabeçalho com o código, a descrição e os dados do par (fornecedor, código, família, tipo) em `dl.psd-par`; faixa de **passos** numerados
(`.psd-passos`, sequência real: «1 · Desenhos» … «4 · Revisão e aprovação»; o atual leva a faixa inclinada, o concluído tem a linha de apoio em verde); corpo do passo.
- **Desenhos lado a lado** em papel (`.psd-papel`); envio por área tracejada (`.psd-drop`, clique ou arrastar). Máscara: arrastar seleciona (`.psd-sel`),
  Delete apaga, Ctrl+Z desfaz.
- **Medidas (update 11, /frontend-design, maquete aprovada em 01/12/2026)**: os **dois desenhos lado a lado e grandes** (`.psd-vpilha`, duas colunas,
  largura toda) e a legenda dos números (`.psd-vleg`, com «Só marcar | Marcar e digitar» à direita). Embaixo, a **faixa de uma medida por vez**
  (`.psd-vfaixa`, gruda no pé da tela ao rolar): ‹ › (`.psd-vnav`), o número grande e o nome («Medida n de N»), PERFECT, Tol. +, Tol. −, Fornecedor, Ap,
  onde o número já está (PERFECT/Fornecedor) e «Conferida» (`.psd-vconf`, verde quando ligada). A medida da faixa fica sempre armada: clicar a cota põe
  o número (ou abre o campo) e passa para a próxima; Enter grava e anda. A tabela completa (`.psd-vtab`) fica recolhida em «Ver todas as medidas (n)»
  (`details.psd-vtodas`) e continua editável como planilha. Desenho armado tem contorno azul discreto. Ap em selo A (verde) / R (vermelho) (`.psd-ap`).
- **Digitação no desenho** (padrão, sem API): o clique na cota abre o campo no ponto (`.psd-vpop`, cartão pequeno com sombra de menu; abre acima quando não
  cabe embaixo). Enter grava e passa para a próxima.
- **Só marcar** (padrão) | **Marcar e digitar**: no primeiro, cada clique põe o número e passa para a próxima linha; Ctrl+Z tira o último; duplo clique num
  número abre o campo; clicar num número leva a faixa para aquela medida. O nome da cota é um campo na tabela (maiúsculas, vai para o F-008).
- **Ap à mão (update 12)**: o selo do Ap é um botão discreto (`.psd-apbtn`, borda tracejada só ao passar o mouse) na faixa, na tabela e no damping; abre o
  menu `.psd-apmenu` (Automático com o valor da conta · Aprovar · Reprovar). Decidido à mão = contorno e texto «manual» (`.psd-apman`) na cor da
  decisão (**update 14**: verde `--ok` aprovado, vermelho `--pf-red` reprovado; antes era azul para os dois); quem e quando no título. Só leitura
  (concluída) mostra o selo e «manual», sem botão.
- **F-008 (update 14)**: os números no desenho do fornecedor mantêm o desenho do modelo (quadrado branco, borda vermelha, número vermelho em negrito),
  mas pequenos para não cobrir as cotas: caixa do Excel com ~1,3 % da largura da imagem (mín. 8 pt), número ≥ 6 pt, borda 0,75 pt; na imagem pintada
  (sem Excel) ~0,9 % da largura (mín. 14 px). Ficam logo acima do ponto marcado (ou abaixo, sem espaço em cima).
- **F-008 da Desenvolvimento (update 36, substitui os updates 34 · Q8 e 35):** em cima (S10:AJ34, «picture of OEM/Reference») o projeto PERFECT inteiro, sem números, ou
  as fotos; embaixo (A37:R57, «Sample received») o desenho do fornecedor com os números, como no R-D. Aba de damping: a foto do damping force em cima (R11:AI25) e a seleção
  no desenho do fornecedor embaixo (A28:Q48; sem seleção, o fornecedor numerado inteiro). Grade das fotos (`_grade_fotos`): as colunas que
  deixam as fotos maiores na proporção da região (até 25: 25 fotos = 7 × 4 no quadro de cima, 7 = 4 × 2), cada foto centrada na célula, legenda embaixo.
- **Sobrepor** (`.psd-vsob`, tela inteira): PERFECT em vermelho `--sob-p`, fornecedor em azul `--sob-f`, coincidência escura `--sob-e` (cores do desenho,
  iguais nos dois temas), legenda no topo; arrastar move e a roda muda o tamanho do desenho do fornecedor.
- **Item com mola** no passo 2: chave liga/desliga `.psd-switch` (rótulo em negrito + linha de apoio).
- **Avisos da bancada** (`.psd-vaviso`, faixa azul discreta com ícone, texto e uma ação à direita): «copiado do outro lado» (com «Espelhar posições») e «dá para reaproveitar posições».
  Valor já preenchido pelo app (PERFECT do catálogo ou de validação anterior) fica em itálico azul (`input.pre`) até ser mexido. O par aparece no cabeçalho
  («Lado: LE, par AMD0138 (LD)», link). No passo 4, a decisão do outro lado fica em destaque (Reprovar cheio em vermelho quando o par foi reprovado).
- **Tabela como planilha**: Enter/↓ desce na coluna, Shift+Enter/↑ sobe, colar uma coluna do Excel preenche para baixo.
- **Damping**: Enter vai para o valor ao lado (no fim, a linha de baixo), Shift+Enter volta, colar vários números preenche a linha.
- **Zoom**: roda do mouse sobre o ponto, botões «+ − Ajustar» e «Tela cheia» no título do desenho (`.psd-zctl`); os números mantêm o tamanho (`--z`).
  **Rodinha apertada** (botão do meio) arrasta o desenho, em qualquer modo; o clique esquerdo continua marcando (etapa 24 · Q3).
- **Recorte do damping** (passo 4, `.psd-vrecs`; **update 13**: faixa própria na largura toda, embaixo do damping e da conclusão, PERFECT e fornecedor
  lado a lado e grandes como no passo 3, cada um com «+ − Ajustar» e «Tela cheia» (`.psd-zctl`), roda do mouse aproxima e a rodinha apertada move; a
  seleção é medida na camada com zoom; «só a tabela» / «desenho inteiro» ao lado do nome): arrastar seleciona
  sobre a tabela de damping e «Manter só a seleção» (ícone `crop`) guarda o retângulo (`.psd-recorte`: borda vermelha da marca, o resto escurecido); só esse
  pedaço vai para a aba DampingForce do F-008. «Desenho inteiro» desfaz.
- **Revisões** (Q5): concluída, a bancada oferece «Nova revisão (Rev.0n)» no lugar de duplicar; a faixa `.psd-vrevs` lista as revisões da validação (a atual
  marcada) e a lista da tela Validação mostra uma linha por validação (a revisão mais nova) com a contagem de revisões. Excluir (Q4): lixeira `.psd-vx` ao
  lado da revisão, em qualquer situação, com confirmação `perigo`.
- **Número da revisão (update 22):** em andamento, o selo `.psd-vrevn` do topo vira botão (borda tracejada azul e lápis; hover mais forte; foco com anel)
  e abre a caixa `TW.confirmar` com campo numérico já preenchido (0 a 99). Concluída, volta a ser só selo. As dicas de uso da bancada (tolerância, roda do
  mouse, arrastar, recorte do damping, «Arraste para mover» do Sobrepor) **não ficam na tela**: estão em Regras da tela. Fica só o rótulo de unidade
  «Valores nominais em N, por velocidade (m/s)».
- **Excluir cota (update 5):** ✕ (`.psd-vx`) em toda linha da tabela de medidas, inclusive as da família; o aviso traz «Desfazer» (8 s). No desenho, clicar
  num número o seleciona (`.psd-mk.sel`: cheio em vermelho com anel de foco) e Delete o tira; o botão direito abre um menu pequeno (`.psd-vctx`, mesmo
  visual do `.psd-menu`) com «Tirar o número n deste desenho». Arrastar continua movendo o número; Esc desfaz a seleção; Ctrl+Z devolve.
- **Lista da tela Validação (update 50):** a faixa de estágios troca a lista: Pendentes (abre nela; DES e R-D juntos, tipo em selo e no seletor), Em andamento, Reprovadas,
  Aprovadas e Todas. Uma linha por item, a ação («Validar», «Continuar», «Abrir») em `.psd-lk` no fim; o outro lado de um pendente leva o selo azul «par de AMD…». Validação concluída cujo par ainda não tem validação mostra o aviso `.psd-vaviso` com «Preparar o par (AMD… LE)».
  Em tela cheia o bloco vai para o `<body>` (fora do recorte do cartão) e Esc volta (Esc fecha antes o campo aberto).
- **Revisão**: tabela de damping, faixa de três números (A, R em vermelho quando houver, conferidas em laranja enquanto faltar), duas ações (Aprovar = principal;
  Reprovar = contorno vermelho, não preenchido) e os arquivos do F-008. Concluída, a bancada fica só leitura.
- **Update 39 (/ui-ux-pro-max, maquete `maquetes/update39_maquete.html` aprovada em 15/12/2026):**
  - **Passo 1:** os botões da máscara ficam recolhidos em «Editar imagem» (`.psd-ferr-ed`, borda tracejada; fechado, arrastar no projeto não seleciona e o
    cursor é o normal). Embaixo do desenho do fornecedor, a caixa `.psd-vlido` «Lido no desenho» (código PERFECT, fornecedor e código do fornecedor, cada um
    com rótulo pequeno; hora da leitura e «Ler de novo» à direita; `.erro` em laranja quando a leitura falhou). Nos campos, `small.ok` verde «confere com o
    desenho» ou `small.dif` laranja «diferente do desenho: X». Código PERFECT diferente = faixa vermelha `.psd-vavc` (ícone, texto, sem botão). Embaixo, a
    caixa `.psd-vbaixa` com o nome do PDF e «Baixar desenho renomeado».
  - **Passo 3:** os campos da faixa levam a unidade «mm» dentro (`.psd-vin.suf`, só quando a medida é número) e o sinal fixo nas tolerâncias (`.psd-vin.pre`,
    «+» e «−»); na tabela e no campo aberto no desenho a Tol. − tem o «−» fixo (`.psd-neg`). O «Ap» solto vira «Situação». O seletor de modo ganha o rótulo
    «Clique no desenho:» e a linha de apoio com o que o modo faz (`.psd-vmodo-d`). Botões de zoom com 32 px.
  - **Passo 4:** lista «Antes de aprovar» (`.psd-vfalta`) acima dos botões: ícone verde (ok), laranja (aviso, pede «Aprovar mesmo assim») ou vermelho (trava),
    com o link para o lugar («Ver os desenhos», «Ver as medidas», «Preencher»). Campo vazio do damping do fornecedor em âmbar (`input.vazio`).
  - Conta com «=» nos campos de número (`=400+300` → 700): sem marca visual; conta inválida dá aviso.
- **Pasta do redesenvolvimento (update 23, maquete aprovada):** acima dos botões, a faixa `.psd-vdest` diz para onde o F-008 vai antes do clique — ícone
  de pasta, «Vai para», o caminho em trechos separados por › (`.cam`) e o selo «pasta nova» (azul) ou «pasta do item» (cinza); variações `.sem` (fornecedor
  fora de ZS/E-WIN/XGM: aviso neutro, sem cópia), `.erro` (G: fora: laranja, «o F-008 é gerado mesmo assim») e `.feito` (concluída: «Salvo em …» com
  «Abrir pasta»). Os botões ganharam o rótulo longo «Aprovar, gerar F-008 e salvar na pasta» (ícone `folder-check`) só quando há pasta.
  Ao concluir, o painel `.psd-vsalva` substitui os botões: a pasta animada (`.psd-vpasta`: abre e os arquivos caem nela quando a cópia volta, `psd-cai`;
  vermelha ao reprovar) e as **etapas em sequência** («Gerar o F-008 em Excel», «Gerar o PDF», «Salvar na pasta 81- AMD… › REPROVA»; sem pasta, só as duas
  primeiras), cada uma com o seu estado (em andamento, feita, erro). Depois, a caixa de mensagem `dialog.psd-vmsg` (sobe 12 px,
  `psd-sobe`): ícone em círculo verde (aprovada) ou vermelho (`.rep`), título, o caminho, a lista dos arquivos com «novo» ou «substituído» e os botões
  «Abrir pasta» (principal) e «Fechar»; G: fora vira `.av` (laranja) com «Tentar de novo». Com «reduzir movimento», sem a queda nem a subida.
- **Etiqueta da ficha (update 23):** o código no topo da bancada e nas listas da tela Validação e da aba R-D usa `PSD.fcod` (maior no topo,
  `.psd-banc-top .id .psd-fcod`). A linha da lista continua abrindo a validação (`tr:has([data-vrow])` com cursor de mão); só a etiqueta abre a ficha.
- Abaixo de 1100 px as colunas viram uma (no passo 3 os desenhos continuam lado a lado até 767 px).

### 6.4e Acesso master e FOB editável (update 11)
- **Botão «Aprovação de IPI»** na barra do topo (`.psd-ipibtn`, pílula como o chip de sincronização), só para administrador, com o número do que falta
  assinar em verde; no celular só o ícone. Na tela dos aprovadores o administrador vê «Como Mariana | Como Gabriel» (`.ap-como`) e «Voltar ao sistema»;
  a assinatura feita por ele mostra «…, por <login>».
- **FOB**: o preço de cada fornecedor é um botão discreto (`.psd-fob-ed`, borda só ao passar o mouse; «+ incluir» aparece no vazio ao passar o mouse);
  o clique abre a caixinha `.psd-fobpop` (valor da planilha, campo, «Voltar ao da planilha» / «Cancelar» / «Salvar»). Mudado à mão = selo `.psd-fob-man`.

### 6.4f Celular (update 11, /ui-ux-pro-max; só até 767 px — o computador não muda)
- Menu em gaveta (já existia); topo só com ícones (sincronização, IPI, tema, configurações); itens do menu com 44 px.
- Indicadores 2 por linha; filtros atrás do botão **«Filtros»** (`.psd-fmobbtn`, com o número de filtros ativos; no computador `.psd-fgrupo` é
  `display:contents` e o botão não aparece); pílulas, chips e botões com 40 px.
- Tabelas: primeira coluna fixa e o resto rola de lado. Nas telas de consulta (Pedidos em Aberto, Vendas, página do item, Monitoramento de IPI e Metas)
  cada linha vira um **cartão** (primeira coluna como título; rótulo da coluna, `data-l`, em cima de cada valor).
- Validação, Damping, Desenhos e Dados e importação: aviso `.psd-mobaviso` «só para consulta» e sem edição.
- Nada rola de lado na página (revisão de 04/12/2026): a página inicial vira uma coluna `minmax(0,1fr)` com os números em 2 colunas iguais; abas
  `.psd-seg` que não cabem rolam de lado dentro da pílula, sem cortar o texto; no topo da tela dos aprovadores o «Ver como» desce para a linha de baixo e a
  última etapa sozinha ocupa a linha inteira. Tudo em `@media (max-width:900px)`: o computador não muda.
- «Adicionar à tela inicial»: `static/manifest.json`, ícones `app-192/512` (e versões com fundo azul-marinho para ícone recortado) e `apple-touch-icon`.

### 6.4g Tela de entrada e de primeiro acesso (update 15, /frontend-design + /ui-ux-pro-max; aprovada em 01/12/2026)
`templates/login.html` + `static/css/login.css` (classes `.lg-*`) + `static/js/festas.js`. Não carrega `style.css` nem `marca.css`: tokens próprios
(claro/escuro pelo tema do app).
- **Painel da marca** `.lg-marca` (sempre azul-marinho, gradiente para `#16204A`): grade de prancheta azul-claro a 7 %, as quatro faixas inclinadas da
  marca (`.lg-faixas`), o **desenho técnico do amortecedor em corte** (`.lg-amort`, SVG em linhas azul-claro, com as cotas LMAX e Ø em branco — o elemento
  marcante) e, embaixo, «Shock Data», «Central de Dados de Amortecedores» e a frase do mês (`#lg-frase`, Barlow 500).
- **Logo** branco (`logo-perfect-branca.png`) direto no azul-marinho: 40 px no computador, 32 px no celular, `max-width` para nunca passar da borda.
- **Formulário** `.lg-form` limpo: título Barlow 600 32 px («Entrar» / «Primeiro acesso»), campos e botão de 48 px, raio 12 px; botão azul-marinho
  (escuro: `#3E5FC2`). Computador: painel 1,15 fr × formulário 1 fr. Celular (≤ 767 px): o painel vira faixa no topo (logo, desenho, texto, nessa ordem).
- **Festividade do mês** (`festas.js`): Janeiro Ano Novo (fogos), Carnaval e Páscoa pela data do ano (Carnaval = Páscoa − 47 dias), Maio Dia das Mães,
  Junho–Julho Festa Junina, Agosto Dia dos Pais, Setembro Independência, Outubro Rosa, Novembro Azul, Dezembro Natal; meses sem festividade = só a marca.
  Desenho fixo em SVG (`.fx-*`: bandeirinhas, luzinhas, gorro no logo, fogueira, ovos, laço, fitas, serpentinas, flor, gravata, estouros) + animação de
  ~5 s no `canvas` (`.lg-festa`) ao abrir ou atualizar; depois tudo fica parado. Densidade por tipo para não poluir; enfeite no alto empurra o logo
  (`[data-festa]`). Movimento reduzido = um quadro parado. `?festa=<nome>` (ou `nenhuma`) mostra qualquer festividade. Nada de biblioteca externa.
- **Update 16/17 (01/12/2026)**: o desenho do painel virou uma **folha de projeto** (`.lg-folha`: margem com zonas 1–8/A–D, amortecedor em 2D com
  cotas LMAX/LMIN/Ø, corte A-A hachurado, notas e o carimbo PERFECT com as faixas), só o **traçado em azul-claro bem sutil** (30 % / 18 %) sobre o
  fundo, sem papel nem sombra; **no celular a folha não aparece**. Animações **contínuas** (canvas a ~30 quadros/s, pausa com a aba escondida;
  enfeites em CSS `infinite`). **Gorro** (`static/img/gorro.svg`, minimalista com volume: degradê no cone, barra lisa e pompom esférico) pequeno, só
  sobre o **P de PERFECT** (posição calculada na imagem do logo, ~17,5 % da largura): balança na tela de entrada; parado no logo do menu do app, em
  dezembro (`app.js` + `.psd-gorro`). **Carregamento padrão**: as quatro faixas da marca (`.psd-load`/`PSDTW.carregando` no app; `.lg-load` no botão
  «Entrar»); com o app fora do ar, o service worker (`/sw.js`) mostra «Reiniciando o Shock Data…» e volta sozinho (no PC/localhost).
- **Update 18 (01/12/2026)**: a folha de projeto fica **sem nenhum texto ou número** (zonas, cotas, notas, «A», «CORTE A-A» e os campos do
  carimbo saíram; o carimbo fica só com a grade e as faixas), **inclinada −8°**, com **opacidade de 45 %** na mesma cor (traço forte 45 %, fino 27 %, mantendo a proporção) e **atrás de tudo** no painel
  (`z-index:-2`: abaixo das faixas da marca, da grade, da neve e do logo).
- **Sessão (update 16)**: a cada vez que o app abre, as sessões anteriores deixam de valer (`auth.BOOT`): todos entram de novo pela tela de entrada.

### 6.4d Monitoramento de IPI (update 9, `telas/ipi.js`; maquete aprovada em 27/11/2026)
- **Faixa do fluxo** `.psd-fluxo`: os 5 números são o caminho do item, da esquerda para a direita (update 10: Pendente precificação → Aguardando aprovação →
  IPI aprovado → Pendente aprovação Prexx → Aprovado Prexx); cada um é um botão que filtra a lista (o escolhido ganha a linha azul-clara embaixo). Os
  aprovadores ficam dentro de «Aguardando» (`.psd-pes`), com «assinou n de N» e a bolinha `.psd-dot`: amarela = falta assinar, verde = assinou todos.
  Na coluna Situação, embaixo do selo, as duas assinaturas (nome e hora, ou «–») ou o pedido de outro IPI com «Retirar pedido».
- **Uma ação principal**: «Enviar para aprovação» (com o número de itens) no topo, à direita; «Baixar Excel» é secundário. O e-mail **não** aparece na tela:
  o botão baixa a planilha e abre o Gmail numa nova aba. Envio preparado = faixa `.psd-envio` (azul-claro) com «Confirmar envio» / «Cancelar».
- **Resposta** `.psd-resp`: a resposta da Mariana como chegou; verde com o trecho da aprovação marcado (`mark`) quando o corpo aprova; neutra quando não.
- **Selo de IPI** `.psd-ipi`: 10,4 em azul (`--chart-1`, leve e passeio), 2,6 em roxo (`--chart-5`, utilitário e pesado), contorno laranja (`.dv`) quando o
  IPI do servidor diverge da sugestão. A regra que gerou a sugestão vai embaixo, em texto pequeno.
- **Anomalias** em aba própria: cartões `.psd-anc` (3 colunas), um por tipo, com o número em laranja (cinza se zero) e a lista de códigos.
- **Tela do aprovador** (`templates/aprovacao_ipi.html` + `static/js/aprovacao_ipi.js`, perfil «Aprovador IPI»; repaginada com `/frontend-design`, maquete
  aprovada em 27/11/2026): **abre escura** e o botão de tema do topo troca como no sistema (mesma onda e mesma escolha gravada; tema claro com os mesmos
  tokens `--ap-*` clareados); no topo também «Baixar planilha» (os itens de agora no modelo IPI.xlsx, com a situação). Título sem envio: «47 itens
  pendentes de aprovação de IPI». em azul-petróleo profundo próprio (`body.psd-aprov`: fundo `#071820`, superfície `#0C2430`; 10,4% em
  azul-céu `#64C4E9`, 2,6% em lilás `#A890F2`, aguardando em laranja, aprovado em verde), sem menu, ícone do PERFECT Shock Data no topo
  (`static/img/shock-data-128.png`). **Update 10 (30/11/2026, maquete «livro de assinaturas» aprovada; substitui as colunas `.ap-pista`):** sem
  textos de instrução; só os itens pendentes de precificação. Ordem: o título com o que falta para quem está logado («30 itens esperam sua
  assinatura»), as **etapas** `.ap-etapas` (Faltam assinaturas → IPI aprovado → Pendente aprovação Prexx → Aprovado Prexx; cada uma filtra; bolinha
  e traço embaixo na cor da etapa), a busca e os filtros (`.ap-chip`: Todos, Falta a sua, 1 de 2, Outro IPI pedido) e os **dois grupos** `.ap-grupo`
  (10,4% e 2,6%), cada um com o número grande (58 px), a barra de progresso (verde aprovados, laranja uma assinatura, linha sem) e «Aprovar todos (n)»
  (verde, uma ação por grupo, com confirmação `.ap-dlg`). **Elemento memorável:** cada item é uma linha do livro (`.ap-linha`): o IPI, código com ID e
  marca, veículo com posição, aplicação e a regra da sugestão, e as **duas assinaturas** `.ap-ass` — a de quem está logado é uma chave
  (`.ap-chave`, role switch), a do outro é um selo; nome e hora sobre a linha de assinatura, que fica verde e **se desenha** da esquerda para a
  direita ao assinar (o único movimento da tela; some com movimento reduzido). Situação `.ap-sit` à direita e «Outro IPI» (diálogo com 10,4/2,6 e
  observação; a linha vira o quadro laranja `.ap-ressalva`). A Mariana vê uma caixa de seleção nos itens aprovados e «Selecionar aprovados» no grupo; a
  barra flutuante `.ap-barra` traz «Pendente aprovação Prexx» e «Aprovado Prexx». Toda ação em lote mostra o aviso `.ap-aviso` com «Desfazer».
  No celular (≤ 900 px) a linha empilha: IPI, código e situação; veículo; as duas assinaturas lado a lado; «Outro IPI».
  **Update 14:** no fim, «Próximos cadastros» recolhido (`details.ap-prox`), só para ver: separados por IPI (10,4 / 2,6, com o número na cor do grupo),
  uma linha por item (`.ap-plin`: IPI, código e ID, veículo, status); a busca vale também aqui. A planilha da tela ganha a aba «Próximos».
  **Update 19 (03/12/2026):** **três assinaturas** na linha (Mariana, Gabriel Santos, Gabriel Gusmão; colunas de 10,5rem; `.ap-ressalva` ocupa as
  três; no celular a área `gu` fica embaixo das duas primeiras). Etapas `.ap-etapas` com número variável (`--n`): Mariana e Gabriel Santos →
  Gabriel Gusmão → Recentemente aprovados, e as duas da Prexx só para a Mariana e o master. Situação nova `.ap-sit.etapa2` (laranja, «Falta
  Gabriel Gusmão»). Faixa `.ap-novos` (bolinha laranja + «N itens novos desde a sua última visita») sob o título. Caixa `.ap-pxbox` «Enviar
  para a Prexx» (superfície com borda, botão verde) só para a Mariana. «Próximos cadastros» vira só a frase «ainda não há itens».
  No Monitoramento de IPI: faixa de etapas no topo (Aguardando liberação, Mariana e Gabriel Santos, Gabriel Gusmão, Outro IPI pedido,
  Recentemente aprovados), botões «Avisar …» (ícone `bell`), coluna de seleção e barra `#isel` com as ações da aba (Liberar para aprovação,
  Voltar para aguardando, Marcar como já aprovado; na aba Recentes, as marcas da Prexx). **[update 20: a barra `#isel` virou a doca, §6.4h]**
  **Update 20 (03/12/2026, /ui-ux-pro-max + /frontend-design, maquete aprovada):** a seleção vale para tudo em que a pessoa pode agir (falta a
  assinatura dela; para a Mariana, também aprovados e pendentes da Prexx). **Faixa `.ap-seltopo`** antes dos grupos, presa no alto ao rolar
  (borda verde quando há seleção): «Selecionar todos» (caixa de três estados, 44 px de alvo) e o resumo («3 para assinar e 2 aprovados para a Prexx»).
  Cada grupo ganha a caixa de três estados `.ap-gsel` antes do número; a linha marcada fica `.ap-linha.marcada` (verde a 7 %). **Doca `.ap-doca`**
  no lugar de `.ap-barra`, de «Aprovar todos» e de «Selecionar aprovados»: sobe de baixo com mola (0,42 s; sai em 0,18 s), o número em Barlow 32 px
  verde **rola** para cima ao somar e para baixo ao tirar (`aria-live`), «✓ Assinar N» verde com **um brilho** que atravessa ao aparecer,
  «Pendente aprovação Prexx (n)», «Aprovado Prexx (n)» e «Limpar». Esc limpa; trocar «Como …» limpa. Assinar em lote confirma com a conta por IPI
  («2 a 10,4% e 1 a 2,6%») e o aviso tem «Desfazer»; o aviso sobe acima da doca (`.ap-aviso.sobe`). Celular (≤ 900 px): doca na largura toda,
  «✕» no canto, rótulos curtos («Pendente Prexx»), «Assinar» ocupa a linha. Movimento reduzido: sem mola, rolagem nem brilho.
  **Update 25 (04/12/2026, /ui-ux-pro-max + /frontend-design, maquete aprovada):**
  - **Prexx pela seleção (ajuste do mesmo dia, pedido do usuário):** sem quadro no topo (saíram `.ap-px`, os 3 passos, o caminho com 0 itens e
    «Últimos envios»). Com itens selecionados, a doca mostra **«Enviar para a Prexx (n)»** (`prim` quando há item que falta enviar na seleção; celular:
    «Enviar Prexx») e **«Aprovado Prexx (n)»**; saiu «Pendente aprovação Prexx». O clique baixa a planilha e abre o rascunho; em seguida o diálogo
    `#ap-dlg` «Rascunho para a Prexx aberto» pergunta se marca os n itens como Pendente aprovação Prexx; o aviso traz «Desfazer».
  - **Prexx antes da Mariana (regra de 04/12/2026; prevalece onde o texto acima fala de «IPI aprovado» na Prexx):** os cartões «Pendente aprovação
    Prexx» e «Aprovado Prexx» contam itens da 1ª etapa. Na linha, para a Mariana e o master, a pílula da situação vira `.ap-sit.pxp` «Pendente Prexx» ou
    `.ap-sit.pxok` «Aprovado Prexx» enquanto ela não assinou; na célula dela, `.qd` diz «falta enviar à Prexx», «esperando a Prexx» ou, laranja (`.venc`),
    «o IPI mudou, enviar à Prexx de novo», e a chave só aparece com «Aprovado Prexx». «Outro IPI» fica para ela mesmo sem a Prexx (recusa). Chips dela:
    «Enviar para a Prexx», «Esperando a Prexx», «Pode assinar» (no lugar de «Falta …»). Sem nada para assinar, o título diz «N itens para enviar à Prexx».
    O resumo da faixa diz «N na etapa da Prexx». Os Gabriels não veem nada disso. Monitoramento: linha «Prexx: falta enviar / pendente desde … /
    aprovou …» (laranja até aprovar) sobre as assinaturas; o cartão «Mariana e Gabriel Santos» mostra «Prexx: n pendente, n aprovado»; as ações da
    Prexx saíram da aba Recentes e foram para Em aprovação.
  - **Próximos cadastros `.ap-pr`** no lugar de `details.ap-prox` (ocultos por padrão desde o ajuste; aparecem só com a chave `.psd-switch`
    «Mostrar na tela dos aprovadores» ligada, acima da lista em Monitoramento de IPI › Próximos cadastros): aberto, título e linha de apoio; chips `.ap-pr-ch` (Todos, Em cotação, Pedido
    confirmado, com o número) ; grupos por IPI (`.ap-pr-gh`, número de 30 px na cor do grupo); linha `.ap-pr-l` = IPI, código e ID, veículo, motivo da
    regra (`.rg`; «padrão, conferir» com bolinha laranja `.conf`), situação em pílula. 8 por grupo e «Mostrar mais 20 de N». Celular: IPI, código e
    situação; veículo; motivo.
  - A faixa «Selecionar todos» fica dentro de `.ap-lista` (com os grupos), para não ficar presa sobre os próximos.
### 6.4h Seleção em lote no app todo (update 20, mesmo padrão da tela dos aprovadores, nas cores do app)
`PSDTW.seltopo({n, total, rotulo, resumo})` + `PSDTW.meio(el)`, `PSDTW.doca({n, nota, botoes, aoClicar, aoLimpar})` e `PSDTW.docaHTML(…)` em `tw.js`; CSS
`.psd-seltopo`, `.psd-ck`, `.psd-doca` em `marca.css`. **Onde:** Monitoramento de IPI, Envio de amostra, Compra de amostras e ECO. A caixa é a do update 47; a **barra voltou no
update 48 ao desenho do update 20**, a pedido do usuário, para manter o padrão (maquete `maquetes/update48_maquete.html` aprovada em 28/12/2026). Regras:
- **Caixa** `.psd-ck` (e as caixas de seleção das tabelas): 18 px, raio 5 px, borda cinza de 1,5 px, visto branco desenhado sobre `--b600`; traço quando a seleção é parcial; o alvo do
  clique tem 36 px. Shift + clique marca o intervalo na Compra de amostras.
- A faixa «Selecionar todos» fica **acima da tabela** (não no cabeçalho da coluna), presa ao rolar, borda `--b600` quando há seleção; a coluna de caixas
  fica sem título. Com paginação, o rótulo diz «Selecionar todos desta página». Linha marcada `tr.psd-marcada` (azul a 8 %).
- **Barra** (a doca; uma só por tela, no `body`): fundo do cartão, borda `--line`, raio 18 px, centrada embaixo; o **número** em Barlow que rola para cima ou para baixo, «itens selecionados»,
  as ações com os botões do app (a principal `prim psd-dprim`, com um brilho ao aparecer) e «Limpar». Marcar mais itens não redesenha botões iguais. Quantos ficam fora da ação aparece embaixo,
  em `--t-amber-700` (`.psd-dfora`). Um só botão principal: a ação da etapa. Esc ou «Limpar» desmarcam quando não há diálogo aberto; os avisos (`.psd-toasts`) sobem.
  Celular (≤ 767 px): largura toda, botões embaixo com 44 px.
- **Passos depois de gerar** (ECO, lote de envio, cotação) usam a mesma barra com a faixa azul-claro inclinada à esquerda (`.psd-eco-doca`): o número, o que ficou pronto e a próxima ação; depois do Gmail, «Enviou…?».
### 6.4i Etiqueta do código e prévia da ficha (update 20, /frontend-design, maquete aprovada)
- `PSD.fcod(id, código)` (`core.js`) → `a.psd-fcod`: pílula de 26 px (borda `--line`, raio 7 px, Barlow 600 13 px, números tabulares) com a
  **folhinha da ficha** (SVG 12 × 15: página, três linhas e a **dobra vermelha** `--pf-red`, o detalhe da marca). Hover/aberta: borda e texto `--blue`,
  fundo `--hover`, a dobra cresce 1,35×. Foco visível com o anel `--focus`. Usada onde o link era o próprio código (Produtos, Catálogo, Anomalias,
  Brands, Damping, Desenhos, Envio, Lados, Pendências, Amostras, lista de produtos). «Ficha»/«abrir ficha» e o par da tela Lados continuam como eram.
- **Prévia** `.psd-fprev` (340 px, raio 14 px, sombra longa): cabeçalho com código (Barlow 19 px), descrição e selo «No catálogo» (verde) / «Fora do
  catálogo» (âmbar); corpo com a **silhueta proporcional** do amortecedor (corpo, haste e olhais; cota vermelha = LMAX, cinza = LMIN; sem texto
  dentro do desenho) e a lista Linha, IPI, Comprimento, Haste, Sistema, Peso, Estoque; embaixo, até 3 aplicações e «e mais N aplicações».
  Abre 280 ms depois do mouse parar (na hora com Tab), fecha 160 ms depois de sair, com Esc ou ao rolar; vira para cima quando não cabe embaixo.
  `@media (hover:none)`: sem prévia. Movimento reduzido: sem transição.
- **Update 21: a etiqueta vale no app todo.** Todo código PERFECT em tabela ou lista é etiqueta; ficam em texto só a tela dos aprovadores (o aprovador
  não abre a ficha), o código grande do topo da página do item, códigos de concorrente/OEM/fornecedor, rótulos de gráfico, textos de aviso e o par
  colorido da tela Lados. Três formas:
  - `PSD.fcod(id, código)`: item do catálogo com id (como antes).
  - `PSD.fcod(null, código, ref?)`: telas que só têm o código (Pedidos, Vendas, FOB, Estoque, Anomalias, Cobertura, Garantia, Dashboard, par na página
    do item, Pesquisa). Link `/item/<código>`; prévia por `/api/item-previa/<código>`; fora do catálogo a prévia mostra só o cabeçalho com o selo âmbar
    «Em DES»/«Em R-D»/«Fora do catálogo» e uma linha `.nada`. `ref` = código da ficha quando o mostrado difere («MP-» dos pedidos).
  - `PSD.fcodrd(des|rd, código)` → `.psd-fcod.rd`: mesma pílula com **borda tracejada** (ainda não é item de catálogo); abre a janela de DES/R-D, sem prévia.
  O menu ↗ (`psdCode`, outras telas) fica **ao lado** da etiqueta, nunca no lugar dela. «abrir ficha»/«ficha» em texto viraram a etiqueta do código;
  o botão «Ficha» da janela do desenho continua botão.
### 6.4j Usuários, convite e QR code (update 20)
- Tela de entrada ganha os modos **«Criar acesso»** (`/cadastro`, com o aviso verde `.lg-ok` depois de enviar) e **«Crie a sua senha»** (`/trocar-senha`,
  sem o campo de usuário, «Olá, fulano…»), com o link discreto `.lg-alt` embaixo do botão («Ainda não tem acesso? Criar acesso», «Voltar para entrar», «Sair»).
- **QR code** `.psd-qr`: sempre em **fundo branco** com 8 px de respiro e raio 14 px (a câmera lê também no tema escuro), 168 px; ao lado o endereço em
  Barlow 18 px e as ações («Baixar QR code», «Trocar o endereço»). Aviso âmbar `.psd-qr-av` (ícone `triangle-alert`) quando o PC não está com o IP fixo.
  O mesmo bloco aparece no **Convite** (diálogo `.psd-confirm.psd-convite`, 520 px).
- Configurações › Usuários: selos de estado («pediu acesso» âmbar, «sem senha: defina a provisória» vermelho, «cria a senha no 1º acesso» cinza);
  pedidos de acesso no topo (aviso âmbar); «Novos usuários» com linhas usuário + perfil (`.psd-unovo`), «Outra pessoa» e uma senha provisória só.
- **Update 24: convite que se envia** (`.psd-convite`, 560 px; estilos `.psd-cv-*` em marca.css):
  - Ordem de cima para baixo: título «Convite de fulano»; linha cinza «Link de uso único, vale até **dd/mm**…»; avisos; QR de 132 px ao lado da
    **mensagem** (`.psd-cv-msg`, caixa cinza clara, seleciona tudo com um clique); Celular e E-mail lado a lado (`.psd-cv-ct`, opcionais, salvam ao
    sair do campo, com a linha de estado verde/vermelha embaixo).
  - Envio em uma linha (`.psd-cv-env`): **WhatsApp** é o primário (`prim`, ícone `message-circle`); E-mail (`mail`) e «Copiar mensagem» (`copy`) em
    contorno. Sem a marca verde do WhatsApp: o app não usa cor de terceiros.
  - Rodapé com divisória (`.psd-cv-pe`): «Baixar QR code» em link azul à esquerda; «Pronto» (ou «Fechar» + primário «Próximo: fulano (2 de 3)») à direita.
  - Avisos `.psd-cv-av` em faixa: âmbar (IP mudou, IP escolhido ausente) e vermelho `.erro` (acesso pela rede desligado).
  - Até 520 px: contato em uma coluna e botões de envio em largura total.
  - A lista mostra o selo azul «convite até dd/mm» e o contato em cinza embaixo do nome. Na tela de entrada, o modo «convite» é igual a «Crie a sua
    senha» (sem o campo de usuário, «Olá, fulano…»); o link sem validade mostra «Este convite não vale mais», sem formulário, com «Ir para entrar».
  - Em Sistema, o rótulo do endereço diz «(automático)» ou «(escolhido)», e «Usar o automático» aparece ao lado de «Trocar o endereço» quando há IP escolhido.
  Ao abrir qualquer tela, o administrador vê o aviso «N pedidos de acesso» (toast `info`, fixo, uma vez por sessão do navegador) com o link para Usuários.
- **Update 25 (04/12/2026, maquete aprovada):**
  - A mensagem `.psd-cv-msg` mostra o texto como o WhatsApp: quebras de linha, `*negrito*` em negrito, links em azul na sua linha (até 16rem, rola).
  - «Copiar e-mail formatado» (contorno, ícone `mail`) depois de «Copiar mensagem». O cartão do e-mail: faixa azul-marinho #202D56 com «PERFECT» em
    branco (texto, não imagem: o Gmail não busca imagem na rede da empresa) e «Shock Data»; as quatro cores da marca em quatro células de 4 px; corpo
    branco com «Olá, fulano!» (20 px), o texto, o botão azul-marinho «Criar minha senha» (raio 10 px), a validade, a tabela Usuário / Próximos acessos
    e o endereço para copiar em cinza. Tudo em tabela com estilo na tag (é o que sobrevive ao colar).
  - Na lista de Usuários, cada «Aprovador IPI» ganha embaixo do nome a faixa `.psd-ulk` (fundo `--hover`, borda `--line`, raio 10 px): ícone `link`,
    «Link da aprovação», o endereço `/ipi/<usuário>` em link azul e os botões pequenos «Copiar link» e «Enviar no WhatsApp». A coluna Usuário quebra linha.

### 6.4k Compra de amostras (update 23, /frontend-design, maquete aprovada; `telas/amostras.js`, `.am-*` em marca.css)
- **Abas em segmentos** `.am-seg` (fundo do cartão, raio 12 px, botão ativo `--b600` com a contagem em pílula `.n`), não os botões soltos de antes.
- **Sugestões em linha-cartão** `.am-sugs` / `.am-sug`, uma superfície com divisórias (não um cartão por item): código `PSD.fcodrd` + selo DES/R-D ·
  descrição em uma linha (cortada, com `title`) e veículos em cinza, com o status em pontos (`.am-pt`: laranja = pendente compras, azul = status do
  servidor) · referências em pílulas `.am-ref` (marca em Barlow cinza, ícone `external-link`) · preço achado em Barlow 500 19 px com a fonte embaixo ·
  «Criar pedido» (principal) à direita. Abaixo de 1000 px de largura da lista (container query) vira duas linhas; no celular, uma coluna.
- **Kanban** `.am-kb`: colunas `--thead` com o nome, o **total em R$** da etapa (cotação escolhida) e a contagem; cartão `.am-card` compacto — etiqueta
  do código e o fornecedor em pílula de cor (`.am-for`: ZS `--chart-1`, E-WIN verde, XGM violeta, outros cinza; é identidade, não alerta), aplicação em
  até 2 linhas, «SC …, mês», preço escolhido em Barlow 500 com «n cotações», etiquetas `.am-tag` (lado; Enviar laranja; Pend. fornecedor vermelho;
  envio verde/laranja; rastreio; Projeto PERFECT). Detalhes (código da amostra, envio, credit note, pesos, melhor preço) ficam no `title`.
  **Arrastar** muda a etapa (coluna de destino com borda tracejada azul `.sobre`; cartão arrastado a 45 %); **teclado**: Tab chega no cartão (anel de foco
  3 px), Enter abre, ← → muda a etapa e o foco volta ao cartão. Toast «AMD… foi para «etapa»». Clique na etiqueta abre a ficha; no resto do cartão, o pedido.
- **Painel lateral** `.am-pl` (560 px, desliza da direita 0,28 s, fundo `.am-plfundo` escurecido; no celular ocupa a tela): cabeçalho com a etiqueta do
  código e «Pedido de amostra»/«Nova amostra»; grupos Item · Pedido · Cotações · Envio e peso · Observações (`fieldset` com divisória); campos em
  2 colunas (1 no celular); cotação `.am-cot` com «Escolhida» em pílula verde (uma só); rodapé fixo com «Arquivar» (à esquerda; até o update 45, Excluir),
  Cancelar e «Salvar pedido» (principal). Esc, Cancelar ou clique no fundo fecham e devolvem o foco. Substitui o diálogo antigo (`dlg`) só nesta tela.
- **Update 46 (maquete `maquetes/update46_maquete.html` aprovada em 28/12/2026)**: três abas (Sugestões, Pedidos, Arquivados). Acima do quadro, quatro **próximas ações**
  no lugar dos totais: número, o que é e um botão (desde o update 47 numa faixa só, `.am-fx`, com fios entre elas; só «Enviar cotação» é botão principal).
- **Quadro**: etapa vazia encolhe para uma faixa com o nome na vertical (`.vazia`); etapa cheia rola por dentro (72vh) e põe os cartões em grade. Caixa de seleção no cartão e na etapa
  (três estados); a seleção abre a doca do rodapé com «Arquivar», e a ação sai com toast e «Desfazer». Só «Excluir de vez» pede confirmação.
- **Cotação e SCs** no mesmo painel lateral `.am-pl`; a barra depois de gerar é a da ECO (§6.4h: planilha pronta, rascunho no Gmail, Pasta, «Enviou ao Douglas?»).
- **Update 47 (maquete `maquetes/update47_maquete.html` aprovada em 28/12/2026)**, vale sobre o que está acima:
  - **Quadro**: «Cotação» se divide em «Pronta para enviar» (azul), «Falta preço» (laranja) e «Aguardando SC» (cinza), cada grupo com caixa e contagem. O total em R$ aparece no cabeçalho
    das etapas seguintes. **Cartão** enxuto: caixa, código e preço na 1ª linha (sem preço em laranja); veículo; posição e anos em cinza; fornecedor, SC, envio e etiquetas na última. O resto
    fica no `title`. Selecionado = borda `--b500`, sem fundo.
  - **Quadro / Lista** (`.psd-linha`) e a ordem (código, maior preço, montadora, fornecedor) à direita das abas. A **Lista** `.am-tb` ordena pelo cabeçalho; no celular ficam código, veículo
    com a etapa embaixo e preço.
  - **Resumo** (4ª aba): 4 `kpi`; «Onde compramos» (canais em `PSDTW.segmentos` + linhas `.am-rk` com barra de 5 px, valor e %) ao lado dos links; montadora, fornecedor (cor da identidade) e
    mês; «Escolhida mais cara que outra cotação». Clicar numa linha filtra os outros blocos: a escolhida ganha fundo azul claro e as barras vizinhas clareiam, sem sumir. «Dar nome» edita no
    lugar. «Sem link», «Sem fornecedor» e «Sem mês» em `--chart-7`.
- **Update 48 (maquete `maquetes/update48_maquete.html` aprovada em 28/12/2026)**: a barra mostra a ação da etapa («Enviar cotação», «Marcar chegada», «Projetar agora»), com «(n)» quando ela leva só parte
  da seleção; a primeira é a principal. O cartão ganha a etiqueta-link do projeto: `.am-tag.env` «Projeto em rascunho» e `.am-tag.pj` (azul) «Projeto REV.nn». Em **Projetos**, o número «Amostras para projetar»
  vem primeiro (laranja quando há alguma) e abre a lista com «Projetar agora» em cada linha; vindo da compra com vários itens, a lista abre com o filtro «Da compra».

### 6.4l ECO (update 26, /frontend-design, maquete `maquetes/eco_maquete.html` aprovada em 08/12/2026; `telas/eco.js`, `.psd-eco*` em marca.css)
- **Menu**: «ECO» em Desenvolvimento, entre Validação e Desenhos, com o ícone próprio `eco` (dois documentos e setas de troca, traço 1,75 como os Lucide).
- **Abas** `.psd-seg` com `?aba=` (F-101 · ECO rápida · ECOs de &lt;ano&gt; com a contagem `.psd-vn`); a ECO rápida é a padrão. O rascunho aberto vai em `?e=<id>`.
- **A troca** é o elemento que marca o módulo, e só ela tem ênfase: `.psd-eco-troca` = desenho vigente | meio | desenho novo. Cada lado é `.psd-eco-dz`
  (rótulo + selo «de Desenhos»/«enviado», o desenho em `.psd-papel` 220 px com `object-fit:contain`, rodapé com código do fornecedor, REV e
  «Desenhos»/«Trocar»/×); o novo tem a borda azul. O meio `.psd-eco-meio`: revisão antiga em cinza, seta num círculo `--b600`, revisão nova em Barlow 700 30 px
  e o código do fornecedor «antigo → novo». Sem desenho, o lado é um `.psd-drop`.
- **Cabeçalho** `.psd-eco-cab`: «ECO Nº» com o número em Barlow 700 26 px sobre um tracejado (é editável), prioridade em fichas S/A/B/C/D `.psd-eco-chips`
  (marcada = `--b600`), elaborador em lista e o revisor em texto.
- **Impactos** `.psd-eco-op`: um grupo de opções por coluna do F-101 (letra numa caixinha + rótulo curto; a legenda inteira no `title`). Vazio = borda tracejada
  laranja. A dica dos dados `.psd-eco-dica` fica ao lado, em cinza; quando sugere um valor que ainda não foi marcado, fica âmbar com «Marcar S».
- **Texto sugerido** (IA ou regra) fica em itálico azul (`.sug`) até ser editado.
- **Coluna da direita** `.psd-eco-saida` (360 px, presa ao rolar): o que vai sair antes do clique — caminho no G:, os dois arquivos (`.psd-eco-arq` com a
  etiqueta XLSX verde / PDF vermelha), os desenhos do e-mail e o rascunho do Gmail (Para, Cc «Time da ECO (n)», assunto e o texto editável). Embaixo, a chave
  «Subir o desenho novo para Desenhos» (`.psd-switch`), «Gerar ECO &lt;nº&gt;» (principal, desabilitado enquanto falta algo) e o que falta em âmbar ao lado.
- **Ao gerar**: os botões dão lugar às etapas e à pasta animada da Validação (`.psd-vsalva` + `.psd-vpasta`); no fim, a caixa `.psd-vmsg` com os arquivos
  e «Abrir rascunho no Gmail» (principal), «Abrir pasta dos anexos» e «Fechar». Gerada, a coluna da direita vira os links dos arquivos e as ações
  (Gmail, pastas, «Marcar como rejeitada», «Nova ECO a partir desta»); os campos ficam travados, só o texto do e-mail continua editável.
- **F-101** `.psd-eco-folha`: a folha do modelo em papel branco nos dois temas (`--papel`, texto `#1B2238`), grade de 14 colunas com bordas `#9AA3B5`,
  cabeçalhos `#E9EDF5`, células para escrever em azul-claro `#F3F7FF` com texto azul; impacto vazio = célula laranja-clara com «?». «ECO - PERFECT |
  ECO - SUPPLIER» troca a folha (`.psd-seg sm`); na SUPPLIER, o que vem da PERFECT aparece como texto (espelho), como as fórmulas do modelo.
- **Lista** `.psd-eco-tab`: barra de filtros padrão (busca, Fornecedor, Situação, Ano, «Nova ECO»), linhas agrupadas por mês (`tr.mes` em Barlow cinza),
  nº em Barlow 700, situação em selo (Rascunho âmbar, Aguardando o Doug azul, Na pasta cinza, Rejeitada vermelho) e ações em botões-ícone `.psd-eco-ib`
  32 px (abrir no app, abrir arquivo, abrir pasta, nova a partir desta).
- **Começo** `.psd-eco-ini`: sem rascunho aberto, um `.psd-drop` grande «Solte o desenho novo do fornecedor», «Começar em branco» e os rascunhos do app.
- Abaixo de 1180 px a coluna da direita desce; no celular (só consulta, aviso `.psd-mobaviso`) a troca e os impactos viram uma coluna.
- **Etapa 2 (update 27, maquete aprovada em 08/12/2026):**
  - **Par LD/LE** `.psd-eco-par`: faixa azul-clara (`--b500` a 6 %) abaixo do cabeçalho, ícone em quadrado `--b600`, «&lt;código&gt; é o … (LD). O par … (LE)
    entrou como 2º item.» e a chave `.psd-switch` à direita. Cada troca ganha o rótulo `.psd-eco-itemrot` (etiqueta LD/LE em `--thead`, código, «Tirar o par» no par).
    Desenho novo do par vazio = `.psd-eco-dzv`: o `.psd-drop`, um divisor «ou» (`.psd-eco-ou`) e o botão «Usar o mesmo desenho do LD».
  - **Medida alterada** (bloco abaixo dos itens): família em lista `.psd-eco-fam` com a origem em cinza; as medidas da família em fichas `.psd-eco-mchips`
    (marcada = `--b600` com o número no quadradinho vermelho; «Medida fora da lista» tracejada); a tabela `.psd-eco-mtab` com nº, nome, atual → nova e
    «Marcar no desenho». A marca é o **mesmo quadrado da Validação**: branco, borda e número `#E72B3B`, Barlow 700 11 px (no update 28 virou a
    etiqueta da região, `.psd-eco-reg .n`). Marcando, o desenho novo fica com o cursor de mira e o aviso azul `.psd-eco-armado`; Esc cancela.
  - **Overview**: acima do campo, `.psd-eco-trad` com a etiqueta da origem `.psd-eco-fonte` (quadradinho de 4 cores = Google; «Claude»; nada = digitado)
    e o link «Traduzir no Google». Sem IA, o botão é «Traduzir e resumir» (ícone `languages`).
  - **Envio**: depois de gerar, a **barra** do app (`PSDTW.docaHTML`, §6.4h) sobe do rodapé com o nº da ECO, «Abrir rascunho no Gmail» (principal) e «Anexos».
    Abrir o Gmail troca a barra pela pergunta «Enviou ao Douglas?» («Agora não» · «Marcar enviada»); marcada = aviso com «Desfazer» e a
    linha «Enviada ao Douglas em …» (`.psd-eco-st.env`). Selo de situação: Enviada verde.
  - **Itens alterados** (`telas/eco_itens.js`, menu Desenvolvimento abaixo de ECO, ícone `history`): no molde da Validação — contadores `.psd-est`
    (Rascunho âmbar, Aguardando o Doug azul `.blu`, Enviadas verde, Rejeitadas vermelho; clicar filtra), a barra padrão (busca, Fornecedor, Medida, Ano,
    «Baixar Excel») e a tabela: código `PSD.fcod` com «par do X» (`.psd-eco-parde`) embaixo, medida em `.psd-eco-medt` (nome em etiqueta + «atual → nova»),
    revisão «00 → 01» (`.psd-eco-rvs`), nº, data, selo e os arquivos `.psd-vfile`. A linha inteira abre a ECO.
- **Update 28 (maquete aprovada em 08/12/2026):**
  - **Região da medida, nos dois desenhos:** cada desenho (vigente e novo) tem no cabeçalho os controles da Validação `.psd-zctl` («1,5×» em `.psd-eco-zv`,
    «+ − Ajustar Tela cheia»). A camada `.psd-eco-zl` tem o tamanho da imagem e recebe o zoom (roda 1–8×, `transform-origin:0 0`); a região
    `.psd-eco-reg` é **borda `#E72B3B` de 2 px sem preenchimento**, com o nº numa etiqueta branca de borda vermelha acima do canto superior esquerdo,
    fora da região (o mesmo quadradinho do update 27, Barlow 700 11 px). Borda e etiqueta não engrossam com o zoom (`--z`). Selecionada = contorno
    tracejado; Delete a tira. A tabela de medidas tem as colunas «No vigente» e «No novo» («Marcar» · «✓ marcada Tirar» · «Marcando… Cancelar»).
    Tela cheia = `.psd-eco-dz.cheio` (fixo a 12 px da borda, raio 16, sombra da Validação). Os PNGs dos anexos seguem o mesmo desenho.
  - **Produtos:** coluna «Caixa» (código em texto normal, medidas no `title`) e o filtro «Caixa» em «Mais filtros».

### 6.4m Update 29 (maquete `maquetes/update29_maquete.html` aprovada em 09/12/2026)
- **Ano derivado** (`.psd-ano`): o ano final que não veio do servidor sai com sublinhado pontilhado `--mut`, cursor de ajuda e a origem no `title`
  (`ANO_NOTA` em core.js: pela Fraga, em produção, sem ano final). Não muda cor nem peso; o do servidor fica como sempre.
- **Brands:** selo `badge("OEM", "slate")` ao lado do Código PERFECT que veio do OEM do servidor (dica «Pelo OEM do servidor»), no lugar do «vinculado no app».
- **Validação DES · Fotos e diferenças** (`.psd-vfotos`): grade de **4 colunas** (update 33, para até 10 fotos; eram 3) de cartões `.psd-vfoto` (foto de **96 px** de altura em `object-fit:cover`, nº no
  canto, «×» de 28 px para tirar, legenda em campo de 34 px) e, enquanto couber, o cartão de soltar `.psd-drop` em 2 colunas (ícone `image`, «Soltar fotos aqui» · «ou Ctrl+V; cabem mais n»).
  **Update 33 (maquete aprovada em 11/12/2026):** embaixo, «Desenho do fornecedor (opcional)» (`.psd-vforn-des`: `.psd-drop-p` ou a linha do arquivo com «Trocar arquivo»). Fornecedor e código
  preenchidos pelo app ficam em itálico azul (`input.pre`) com a origem embaixo («do nome do arquivo» ou, em azul com `sparkles`, «lido no carimbo do desenho»). No passo 4, a faixa
  «Imagens da aba de damping do F-008» ganha o quadro **Foto do damping force** («vai inteira»; `.psd-vfd`, sem cursor de seleção; «Trocar foto» e «Tirar»; sem foto, `.psd-drop`
  «Soltar a foto do damping force» · «ou clicar, ou Ctrl+V; PNG ou JPG»). A linha «Ao aprovar» mostra o nome em negrito com a revisão real; sem código do fornecedor, aviso laranja.
  Título com o contador `.psd-vsub-n` («3 de 6»).
  **Update 36 (maquete aprovada em 11/12/2026), substitui o arranjo acima:** passo 1 igual ao R-D, com a esquerda «Projeto PERFECT ou fotos» (o projeto com máscara e «Trocar pelas
  fotos», ou a grade com «Trocar pelo projeto PERFECT»; sem nada, o `.psd-drop` do projeto e a grade de soltar embaixo) e a direita «Desenho do fornecedor» obrigatória. A troca pede
  `TW.confirmar` («Trocar as n fotos pelo projeto PERFECT?» / «Trocar o projeto PERFECT pelas fotos?», botão «Trocar»). Passo 3 com fotos: só o papel do fornecedor, a toda a largura
  (`.psd-vpilha.um`); com projeto, os dois papéis. Passo 4 (DES e R-D): tabela do damping e Conclusão, depois a faixa `.psd-vrecs` das imagens da aba de damping (DES: foto do
  damping, depois a seleção do fornecedor; R-D: PERFECT e fornecedor) e, por último, outra faixa `.psd-vrecs` «Curvas força por velocidade» com Pf/Py e «Gerar gráficos».
  **Update 37 (maquete aprovada em 11/12/2026):** em DES a faixa das imagens tem 3 colunas (`.psd-vrecs-g.tres`): foto do damping, «Valores encontrados» e a seleção do fornecedor.
  O quadro do meio (`.psd-vdft`, papel branco) imita a tabela do desenho do fornecedor: título «Damping force in hydraulic», linhas V(m/s), Pf(N), Py(N), bordas pretas de 1,5 px,
  e se refaz a cada valor digitado. Na tabela do damping as linhas de cima viram «Pf/Py encontrado»; nos gráficos, «Encontrado». No F-008, o quadro R11:AI25 leva a foto e essa tabela
  lado a lado (metade cada).
- **Posição no veículo**: substituída pelo Raio-X do update 30 (§6.4n). Em Aplicações a linha escolhida segue com `.psd-sel3d` (fundo `--hover` e filete de 3 px
  `--b600` à esquerda), `cursor:pointer`, `tabindex` e Enter/Espaço.

### 6.4n Posição no veículo em «Raio-X» (update 30, /ui-ux-pro-max; maquete `maquetes/update30_maquete.html` aprovada em 09/12/2026)
- **Onde**: Aplicações (grade `.psd-apl3d`: tabela + painel `clamp(420px, 40%, 600px)` fixo ao rolar; uma coluna abaixo de 1280 px) e a ficha do item (`.psd-3d-mini`).
  Arquivos: `static/js/posicao3d.js` (cartão, escolha do carro) e `static/js/raiox.js` (módulo ES: Three.js 0.187 + GSAP 3.15.1 em `static/vendor/gsap`, só nessas duas telas).
- **Palco** `.rx-palco` de 380 px (270 px na ficha), fundo azul-marinho `--rx-fundo` nos **dois temas** (`#1A2650`; escuro `#080E20`) com vinheta radial. Grade de piso
  em `--rx-grade` que some na distância. Carroceria de **vidro** (fresnel aditivo: miolo `--rx-vidro` quase transparente, bordas acesas `--rx-aresta`), linhas de planta
  técnica `--rx-linha` a 20 %, pneus de vidro `--rx-pneu`, aros e chassi em linha. Luz de estúdio (RoomEnvironment), ACES e brilho (bloom .5) só no que é claro.
- **Amortecedor do item** em `--rx-amort` (laranja PERFECT `#F6A019`, emissivo, com halo e anel no piso sob a roda); os outros em `--rx-amort-out` a 50 %. É o único
  laranja do painel. Etiqueta `.rx-rot` presa à peça (código em branco 15 px, posição em laranja), fio tracejado `.rx-fio` até ela.
- **HUD**: nome (Barlow 700, 20 px, branco) e «geração · anos · carroceria» em `--rx-linha` no alto à esquerda; C × L × A no alto à direita (some na ficha). Cotas
  no piso: comprimento e entre-eixos (`.cota`, «≈» quando é a medida típica). Controles no pé do palco em pílulas de vidro: Foco · 3/4 · Lateral · De cima
  (`aria-pressed`, selecionada em branco com texto `--navy`), Repetir e Tela cheia (`.cheio`: fixo, 12 px da borda; Esc ou «Fechar» sai).
- **Rodapé** `.rx-pe`: planta 30×52 com as 4 rodas (as do item em `--rx-amort`), «Traseiro · lado esquerdo» (Barlow 700, 15 px), código e a fonte das medidas
  (link para o site; «medida típica de <carroceria>» quando não há medida), legenda «este item / outras posições» (some na ficha).
- **Movimento** (GSAP): o carro nasce do piso subindo um plano de corte (1 s) → as cotas se estendem → a câmera voa até o canto do item (1,5 s, power3) → halo e
  anel acendem → o amortecedor faz um curso (comprime power2.in, volta elastic) e a roda acompanha → etiqueta aparece → pulso lento do brilho. Trocar de
  linha no mesmo carro: só o voo e o curso. `prefers-reduced-motion`: tudo já no lugar, sem voo, curso nem pulso. Desenha só quando algo mexe; fora da
  tela para; ao sair da página libera a placa de vídeo. Sem WebGL (depois de uma falha da placa de vídeo o Chrome nega o 3D por 2 minutos): o palco avisa e tenta de novo sozinho a cada 15 s; passando de 3 minutos, pede para fechar todas as janelas do navegador. Moto: aviso e só o rodapé.
- **Animação contínua em `<canvas>` 2D com imagem ou mistura de cores** (hoje, só a da tela inicial) é desenhada no processador: `getContext("2d", { willReadFrequently: true })`. Na placa de vídeo ela derrubava o processo gráfico do Chrome e o 3D das outras telas ficava bloqueado (update 52).
- **Modelo real** (piloto, 10/12/2026): a carroceria do arquivo entra no mesmo vidro, mais fraco (base .005, força .4), porque o modelo tem várias camadas
  (interior, motor) que somariam até o branco; acima de 1,6 camada (área dos triângulos ÷ área da caixa, o Corolla de referência) o vidro enfraquece
  na mesma proporção (`uK`), para a Hilux e o Pajero não estourarem. As rodas e o chassi desenhados somem. O rodapé ganha «modelo 3D: <nome com link>, <autor> (<licença>)».
- **Pintura** (update 31; maquete `maquetes/update31_maquete.html` aprovada em 10/12/2026): é o modo padrão; o vidro acima vira o modo «Raio-X». Pílula
  `.rx-modo` «Pintura | Raio-X» no alto à direita do palco (as medidas C × L × A descem para 56 px; a etiqueta do item nunca sobe acima de 100 px).
  O motor põe `.rx-pint` no painel e desenha sem bloom e com fundo transparente: o **estúdio** é do CSS (`--rx-p-fundo`, radial branco → `#D8DDE5`; no tema
  escuro grafite `#3D424B` → `#1A1C21`, vinheta leve), sem grade. Sombra real no piso (luz direcional, `ShadowMaterial` .26) mais a sombra de contato a 45 %.
  Modelo real com as **cores do arquivo** (lataria, faróis, emblemas, pneus, vidros); carro desenhado em prata perolada `--rx-perola` (clearcoat) com pneus
  borracha e rodas de alumínio. **Amortecedor do item** sólido em `--rx-amort` (emissivo .35, pulso até .9) e uma cópia a 50 % desenhada por cima de tudo
  (vê-se através da lataria); anel no piso em laranja normal (não aditivo). O laranja continua só no amortecedor e no anel. Texto do HUD escuro
  (`--rx-p-tx` / `--rx-p-mut`); cotas em linha fina `--rx-cota-p` com rótulo em pílula branca (`--rx-p-vidro`), do lado da câmera, o do comprimento
  mais à frente (não cobre o do entre-eixos na lateral). Etiqueta `.rx-rot` branca com filete laranja de 3 px à esquerda e texto escuro; pílulas brancas com a
  selecionada em `--rx-p-tx`. **Entrada**: o carro pousa no piso (desce 45 cm, 1,2 s, power3.out) enquanto o palco aparece (.5 s) e a sombra firma; o resto
  da sequência é a do Raio-X. Trocar de modo: o palco esmaece e volta (.18 s + .35 s).

### 6.4o Envio de amostra em lotes e Acompanhamento dos envios (update 32, /ui-ux-pro-max; maquete `maquetes/update32_maquete.html` aprovada em 11/12/2026)
- **Update 49 (/frontend-design; maquete `maquetes/update49_maquete.html` aprovada em 29/12/2026)**, `.ea-*` em marca.css. Substitui o topo de estágios, as visões «Lotes do ano» e «Todos os envios» e a doca do lote abaixo; «Montar lote» segue o molde da ECO.
  - Topo: quatro números que levam à aba certa. Uma linha só com `.psd-seg` (Envios, Montar lote, Acompanhamento), o ano (vale nas três) e a busca por código ou 1Z.
  - **Trilha dos meses** `.ea-meses`: 12 botões; o mês com lote diz quantas amostras e a situação com ícone, o vazio diz «sem envio».
  - **Assinatura do módulo: a rota** `.ea-rota` de cada lote: uma linha com quatro paradas (PERFECT, centro logístico, alfândega, fornecedor na China) e um arco no trecho aéreo. **Caminhão e avião próprios, em três tons da mesma cor** (volume sem degradê nem brilho), com as faixas da PERFECT; andam até a posição ao abrir e ficam parados com movimento reduzido. Sem prédios, mar ou mapa.
    Update 53: **arrastar na rota** (cursor de mão) leva o veículo por toda a rota, com o avião no trecho aéreo; a linha azul para onde o lote está e, ao soltar, o veículo volta para lá; o clique repete a viagem. Cada parada de um lote que saiu é um **botão** com a data e a hora embaixo do nome; sem dado, «anotar horário» sublinhado, e o clique abre a janela de data e hora.
  - Antes de sair, os passos `.ea-pas` (verde feito, laranja o atual) e **um** cartão com a ação do momento (`.ea-agora`). Depois, a barra dos dias `.ea-dias` (preparação, viagem, resposta) com o número escrito, e a tabela de caixas `.ea-pk` com o 1Z, que abre o site da UPS.
  - **Caixa à parte** (update 54, /frontend-design; maquete `maquetes/update54_maquete.html` aprovada em 30/12/2026): na rota, um **ramal laranja** sai da linha e termina numa caixa em três tons, como o caminhão, com o triângulo de exclamação e o rótulo `.ea-fora` («Caixa 2 verificar»), que leva ao painel. O painel `.ea-parte` fica entre os dias e a tabela, com o motivo, a resposta encontrada nos e-mails e **uma** ação principal: «Registrar a resposta» ou, com rastreio novo, «Usar o novo rastreio». A caixa sai da tabela. «Ficou no Brasil»: fundo neutro, sem exclamação. No topo, «3 a verificar» em âmbar; na trilha, o triângulo no mês.
  - Data estimada leva «≈» e a palavra «estimada»; a confirmada, não.
  - **Aguardando aprovação** `.ea-esp`: faixa recolhida acima de «Montar lote», com a etapa de cada pedido na Compra.
  - Acompanhamento: a barra e a régua contam da chegada; tabela «Retorno por lote» `.ea-rl`; quem viaja mostra «a caminho».
- **Envio de amostra** (`telas/envio.js`, `.psd-env*` em marca.css; topo e visões até o update 48): topo com os estágios `.psd-est` (Pendente projeto, Lote em montagem, Enviadas no ano → Acompanhamento,
  Finalizadas) e o `.psd-seg` das 3 visões (Montar lote, Lotes do ano, Todos os envios). «Montar lote» é o **molde da ECO** (§6.4l): `.psd-eco-rap` com o trabalho
  à esquerda e a saída fixa à direita (título do lote, mês/ano/parte, pasta, as 3 planilhas como `.psd-eco-arq`, os 3 e-mails em `<details>` numerados com o texto
  editável) e o botão «Gerar lote» com o que falta embaixo. À esquerda: chips do fornecedor, a tabela de amostras (código com SC e projeto, aplicação com lado,
  valor, pesos, amostra e marca), os **cartões de pedido** e a grade das caixas.
- **Assinatura do módulo: a barra do limite** `.psd-env-lim` em cada pedido (US$ 1.000): azul até 90 %, laranja perto, vermelha acima, com um traço no limite.
- **Doca do lote** = a da ECO: «Abrir pasta» e os 3 e-mails em ordem (o próximo é o primário, o aberto ganha ✓; o 1º abre também a pasta para arrastar o anexo);
  depois do 3º, «Amostras enviadas?» com a data, «Agora não» e «Marcar enviadas»; toast com «Desfazer».
- **Acompanhamento dos envios** (`telas/acompanhamento.js`, `.psd-acp`): **o molde do Lead time** de Pedidos em aberto: 4 `kpi` (Envio → FOB, FOB → desenho,
  Envio → retorno completo, Passaram da meta), a esteira `.flowx` clicável que filtra a lista (Aguardando FOB → Pendente desenho fornecedor → Retorno completo,
  mais «Passaram da meta» com borda vermelha e «Antes do acompanhamento» em cinza), etapas por fornecedor com mediana e `.rng` p25–p75, e a lista `.psd-pvt` com a
  bolinha da situação (`.psd-dot` ok / atrasar / vencida / parado), a barra dias ÷ meta pintada pela mesma situação, FOB e desenho («aguardando» vermelho
  quando passou da meta, âmbar no prazo). Linha clicável abre a marcação manual (`dialog.psd-confirm`). Passaram da meta primeiro na ordem.
- **Update 34 (/ui-ux-pro-max sem a base de dados do plugin, regras de prioridade + este documento; maquete `maquetes/update34_maquete.html` aprovada em 11/12/2026):
  o Acompanhamento vira a **4ª visão** do `.psd-seg` de Envio de amostra (sai do menu; `/acompanhamento-envios` e «Enviadas no ano» abrem a aba) e substitui o
  molde do Lead time acima: estágios `.psd-est` (Aguardando FOB, Aguardando desenho, Retorno completo, Passaram da meta em vermelho) que filtram a lista;
  **assinatura = a régua** `.psd-regua` «Prazo do retorno por fornecedor»: por fornecedor, duas barras `.psd-trilho` (FOB e desenho, média em dias) com o traço
  da meta (`>i`), barra e número vermelhos acima da meta, escala comum (mín. 120 d, de 30 em 30); o fornecedor é botão que filtra. Lista `.psd-acp` agrupada
  por lote (lote com atraso primeiro) com a **linha do tempo** `.psd-tl` por amostra (envio → FOB → desenho, tracejado enquanto espera, vermelho passado da meta,
  traço da meta). Só média; sem mediana nem faixas.
- **Update 38 (/frontend-design + /ui-ux-pro-max pelas regras de prioridade; maquete `maquetes/update38_maquete.html` aprovada em 14/12/2026)**, substitui a régua
  e a linha do tempo do update 34:
  - **Barras do retorno** `.psd-rb` «Quanto cada fornecedor demora» (update 38b, maquete `maquetes/update38b_maquete.html` aprovada em 14/12/2026; substitui a
    pista de pontos, «muito difícil de entender»): o gráfico responde «quantos dias cada fornecedor leva, em média, e se melhora»; amostra individual só na lista.
    Por fornecedor (selo que filtra, n amostras, «n aguardando, n passaram da meta» ou «todas com retorno completo»), duas barras «até o FOB» e «até o desenho»:
    `.a` azul (`--chart-1`) até a meta, `.x` vermelho (`--chart-4`) no excesso, traço `.m` da meta, número escrito ao lado («70 dias» + «40 acima da meta»).
    Escala comum mín. 90 d, de 30 em 30. Uma função só, `PSDTW.retornoBarras(A, {fo, sm})`, para o Acompanhamento e o Dashboard (`.sm`).
  - **«Retorno por mês de envio»** `.psd-rtr` (SVG, sem Chart.js): x = mês de envio, y = média de dias; uma linha por fornecedor na cor do selo (ZS `--chart-1`,
    E-WIN `--chart-6`, XGM `--chart-5`), meta tracejada, rótulo no fim de cada linha (afastado 16 px quando se cruzam) + legenda-botão que esconde a linha,
    frase de cima com o 1º e o último lote («piorou» vermelho, «melhorou» verde), `.psd-seg.sm` «Até o desenho | Até o FOB», dica no ponto (lote, média, n).
    No celular o gráfico rola de lado (mín. 640 px).
  - **Lista**: a faixa é a de Pedidos em Aberto (`.psd-pvbar.psd-faixa`, 120 dias, traço da meta 30), pintada pela situação; colunas bolinha (relógio no cabeçalho),
    Código, SC, Enviada em, faixa, «Dias» à direita, FOB, Desenho. Cabeçalho do lote recolhível (`.tg`), progresso `.psd-prog` (FOB e desenho «n de N») e «E-mail do lote».
  - **Fonte de cada data** `.psd-src` com ícone: e-mail (link para o Gmail), pasta G:, servidor, à mão, app. Legenda das fontes abaixo da lista; legenda das cores
    nunca só cor (texto ao lado).
  - **«Para corrigir no cadastro»** `.psd-corr`: itens dos e-mails que o app não liga a um envio, com o motivo e o link do e-mail.
  - **Update 39 (maquete `maquetes/update39_maquete.html`):** amostra que só está no e-mail entra na lista, no lote do e-mail, com o selo laranja `.psd-so`
    «só no e-mail» ao lado do código (motivo no título) e sem SC; a linha não abre a marcação à mão (`tr.so`, cursor normal). Código corrigido do e-mail
    aparece embaixo do código em texto pequeno: «no e-mail como AMD02445».
- **Cartão «Retorno das amostras» no Dashboard** (`.psd-ret`, ao lado de Metas): dois números-link (Envio → FOB, Envio → desenho; vermelho acima da meta, «média ·
  média de N amostras, n passaram de 30 dias»), as mesmas barras do Acompanhamento em tamanho menor (`.psd-rb.sm`, número escrito; sem o gráfico por mês), e no rodapé o selo «N passaram da meta» e «Abrir o acompanhamento ›».
  Tudo abre a aba (fornecedor e atraso já filtrados).
- Fornecedores (Configurações › Regras de negócio): um cartão por fornecedor (EX, endereço, CEP, telefone, contatos; o 1º com o selo «Dear»), campo vazio em âmbar «preencher».

- **Defeitos corrigidos no update 49** (auditoria de design): número em cartão estreito encolhe pela largura do cartão (`cqi`) e nunca quebra no meio do valor; engrenagem do topo com 40 × 40 px no celular; selo do IPI em verde escuro `#0B7A55` (branco com 4,5:1 ou mais nos dois temas); link da tela de entrada em `#1F6F9E` no claro; o visor do gráfico de Pedidos abre no próximo mês com chegada; «Baixar …» sempre com o ícone `download`, nunca «⬇»; abas de Cobertura e Pendências em `.psd-seg` (as nove de Anomalias não cabem na pílula e continuam sublinhadas); botão principal que é link usa `psd-btn prim`, sem sublinhado; item do menu com contador tem folga menor (`gap` 9 px) para o nome não ser cortado; no Dashboard, o velocímetro de DES diz «itens recebidos» e o de R-D «validações», e o cartão «Retorno das amostras» conta da chegada na China no ano corrente.

### 6.4p Projeto PERFECT e editor do desenho (update 40, /frontend-design e /ui-ux-pro-max; maquete `maquetes/update40_maquete.html` aprovada em 17/12/2026)
- **Lista** (`.psd-plista`, aba Projeto PERFECT de Desenhos, acima da galeria): título «Projetos montados no app», botão primário «Novo projeto» que abre a caixa `.psd-pnovo`
  (campo com a lista dos DES, sem projeto primeiro, e «Abrir a bancada»), três números (gerados, rascunhos, DES sem projeto) e a tabela padrão. A bancada abre em
  `/desenhos?kind=projeto&p=<id>` (`telas/projetos.js`).
- **Bancada**: o molde da Validação (§6.4c): topo `.psd-banc-top` (voltar, código, REV editável, origem/referência/família, situação, excluir) e os 4 passos `.psd-passos`.
  1 · dados em duas colunas (`.psd-pdados`, itálico azul `pre` no que veio do Desenvolvimento; o nome do documento `.psd-pnome` atualiza ao vivo);
  2 · desenho com o editor + família e lista de medidas (prato em destaque com brilho curto `.psd-pnova`; medidas acrescentadas em itálico; lixeira `.psd-pxm` em todas, update 44);
  3 · desenho grande com os números `.psd-pmk` (só o número vermelho com halo branco, como no documento; a medida atual tem contorno tracejado) e a faixa fixa embaixo `.psd-pfaixa`
  (número grande vermelho, nome, valor com «mm», «Tirar do desenho»); o redesenho não anima nem mexe na rolagem;
  4 · fotos `.psd-ptira` (84×150, quebra linha, número no canto, girar e tirar em 32 px, arrastar ou setas do teclado), «Aba Damping force (opcional)» recolhida, e a **prévia da folha** `.psd-pfolha`
  (a peça principal: a folha A4 deitada se montando com cabeçalho, desenho numerado, tabela e fotos), os dois arquivos `.psd-pdoc`, o destino `.psd-pdest` (selo «pasta nova» âmbar
  ou «pasta do item» verde) e «Gerar projeto (xlsx e pdf)» largo. Gerado: links de download, «Abrir a pasta» e «Nova revisão».
- **Editor do desenho** (`static/js/editor_desenho.js`, `PSD.editor`; Validação passo 1 nos dois desenhos e Projeto passo 2): recolhido em «Editar imagem»; aberto, a barra
  `.psd-edbar` entra deslizando: ferramentas (seleção, pincel, linha, retângulo, texto, borracha), três cores `.psd-edcor` (preto, vermelho, azul da marca), três espessuras,
  desfazer/refazer, «Voltar ao original», e «Apagar seleção»/«Manter só a seleção» só com seleção. Contador «N edições, o original não muda». Só desenhos, nunca as fotos.
- **Números das medidas no F-008 e no projeto**: só o número vermelho em negrito, sem caixa e sem borda (substitui a caixa branca com borda vermelha).
- Movimento: entrada curta dos passos (`.psd-pentra`, 0,2 s) e do número posto (`psd-ppop`); `prefers-reduced-motion` desliga tudo.

### 6.4q Editor de tela cheia, damping force, lista e medidas do Projeto (updates 41 e 42; maquetes `maquetes/update41_maquete.html` e `maquetes/update42_maquete.html` aprovadas em 17/12/2026)
- **Editor de tela cheia** (`static/js/editor_pintura.js`, `PSD.pintura.abrir`; só no Projeto passo 2, botão «Abrir no editor»; substitui o `PSD.editor` lá): camada `.psd-pnt` por cima do app (z 80),
  no arranjo do Paint.NET: barra de cima `.psd-pnt-t1` (desfazer/refazer, girar 90°, virar, recortar à seleção, «Voltar ao original», ajustar, tela cheia, «Cancelar», «Salvar e fechar»),
  barra de opções da ferramenta `.psd-pnt-t2`, coluna de ferramentas e cores à esquerda (cor principal e secundária, troca, paleta de 24 e «Outra cor»), área cinza-azulada
  `#3F4757` (escuro `#262C3A`) com o desenho, Histórico à direita e barra de estado (dica, tamanho, posição, zoom). Só no computador (abaixo de 900 px avisa). Atalhos de teclado e espaço para mover.
- **Validação**: o editor simples ganhou zoom na roda do mouse, «Ajustar» e «Tela cheia» (`.psd-edw:fullscreen`).
- **Damping force** no passo 4 (`.psd-pdmp`): foto do ensaio à esquerda (180 px), à direita a tabela dos valores encontrados e «Como sai no documento» (`.psd-vdft`, preto no branco).
  Na prévia da folha (update 43), a tabela fica no canto inferior direito do desenho (`.psd-pfolha .des .dmp`), a foto do ensaio em GENERAL NOTES (`.nt`) e as fotos em uma ou duas fileiras (`.fx`).
- **Lista dos projetos** no molde da Validação (§6.4c): números `.psd-est` que filtram (Gerados verde, Rascunhos âmbar, DES sem projeto vermelho), barra padrão (`TW.pintarBarra`:
  busca, Família, Origem, Situação, «Baixar Excel»), tabela com a etiqueta da ficha no código (`PSD.fcod`), REV, nome do documento, arquivos `.psd-vfile`; a linha inteira abre a ficha do projeto gerado ou a bancada do rascunho.
  Em «DES sem projeto» a tabela vira a dos itens sem projeto, com «Criar rascunho» na linha.
- **Origem** (passo 1): lista `.psd-psel` com grupos «Do cross deste item» (marca · código), «Base» e «Outras marcas do cross», e os códigos do cross do item em chips `.psd-pcross`.
- **Medidas** (passo 3, `.psd-pmed2`): desenho à esquerda (`.psd-pdw`: barra `.zbar` com −, zoom, +, «Ajustar», «Tela cheia»; área com zoom na roda no ponto do mouse e mover
  com espaço ou botão do meio; o número `.psd-pmk` mantém o tamanho na tela em qualquer zoom; dica da medida atual embaixo) e a lista fixa de 360 px à direita (`.psd-pml`:
  resumo e barra de progresso, «Reaproveitar», uma linha por medida com o número vermelho, o nome, o valor em mm, o ponto verde «no desenho», «×» para tirar o número e a lixeira para excluir a medida, com «Desfazer» de 8 s (update 44); a atual com
  fundo azul claro e filete). «Tela cheia» leva o desenho e a lista. Abaixo de 1024 px a lista desce. Sai a faixa presa embaixo e o «Ver todas as medidas».

- **Lixeira na linha da lista (update 44):** Validação e Projeto PERFECT têm a lixeira `.psd-vx.psd-vx32` (32 px) na última coluna, sem título, presa à direita quando a tabela rola para o lado
  (`.psd-tbl:has(td .psd-vx32)`). Sempre com confirmação `perigo`, que diz o que sai e o que fica. O clique nela não abre a linha.

### 6.4r Ficha do projeto (update 43, /frontend-design; maquete `maquetes/update43_maquete.html` aprovada em 17/12/2026; `telas/ficha.js`, `.psd-fic` e `.fic-*` em marca.css)
A página de leitura de um projeto PERFECT, só no app. Tem composição própria, a pedido do usuário: **uma página contínua**, sem cartões, sem KPIs e sem repetir a folha do Excel. Guarda do app o menu, a
barra de cima, as cores da marca, a Barlow e os dois temas. Abre em `/desenhos?kind=projeto&ficha=<id>`, pela lista, pela bancada («Ver a ficha») e pelas revisões.
- **Topo** `.fic-topo`: faixa azul-marinho com o código em 40 a 68 px, veículo, posição, referência e revisão; ações à direita (a principal em branco). É o único bloco escuro no tema claro.
- **Amortecedor em escala** (o elemento da página): corpo, haste, rosca e prato desenhados com as medidas do projeto sobre uma régua em mm; a haste abre uma vez de LMIN a LMAX ao entrar (1,1 s) e depois
  segue a barra. Suporte só no Estrutural, olhal no Convencional e no Semi-estrutural. Sem LMAX e LMIN, não aparece. Com `prefers-reduced-motion`, já nasce aberto.
- **Medidas** `.fic-med`: o desenho em papel branco (também no escuro), sem a margem da folha, e a lista de 340 px ligados nos dois sentidos: apontar lê (os outros números esmaecem, leitura grande embaixo),
  clicar aproxima 2,1×. O número escolhido ganha só um anel, para não cobrir a cota.
- **Damping force** `.fic-dmp`: gráfico em SVG próprio, porque as duas curvas dividem o mesmo eixo de velocidade: Pf (`--chart-1`) acima do zero e Py (`--chart-2`) abaixo, rótulo na ponta, sem legenda separada. Faixa
  aceita na cor da série a 14%; fornecedor em losango verde (dentro) ou vermelho (fora), sempre com a palavra na leitura. Mouse ou setas leem cada velocidade; a tabela ao lado acende a mesma linha.
- **Fotos** `.fic-gal`: 212 px de altura, na proporção de cada uma; clicar amplia em tela cheia (`.fic-amp`), setas trocam, Esc fecha.
- Sem dado, a parte some ou diz em uma frase o que falta. Abaixo de 1150 px o desenho fica em cima da lista (em duas colunas) e o gráfico em cima da tabela; até 767 px, uma coluna.

### 6.4s Vendas por item (update 46, maquete aprovada em 28/12/2026; `pages_exec.js` · `vendas`, `.vd-*` em marca.css)
- **Barra** `.vd-bar` no alto: busca de 46 px `.vd-bus` (a maior peça, porque governa a tela toda), Ano, Mês e as linhas em `.am-seg`. As classes A/B/C e o CSV ficam no cartão da curva.
- **Sugestões** `.vd-sug`: código, descrição com veículos e faturado no ano; ↑ ↓ e Enter escolhem, Esc fecha; a última linha soma os códigos com o texto. Texto que só acha veículo
  deixa a tela como está: a lista é a resposta.
- **Faixa do item** `.vd-item` em `--b600`, a única superfície escura da tela: código em Barlow 700 30 px, descrição, veículos, classe e posição, «Abrir a ficha» e «Ver todas as vendas».
- Com um item, os gráficos que comparam itens dão lugar aos que falam dele: preço médio por mês (linha) e vizinhos na curva `.vd-viz` (a linha dele em destaque, os outros clicáveis).
  A troca é um esmaecer de 0,24 s; sem animação com movimento reduzido.
- Sigla do estado no mapa sem contorno (`.psd-mapa text{stroke:none}`): herdava o traço dos ícones e ficava ilegível nos azuis fortes.

### 6.5 Retorno e estados
- Carregando: `PSDTW.esqueleto(linhas, kpis)` no lugar do conteúdo (preferir a texto «Carregando…»); `carregando()` para blocos pequenos.
- Vazio: `PSDTW.empty(texto)` — frase curta com o que fazer.
- Aviso de estado: `PSDTW.notice(html, "blue"|"amber"|"red")`. Não usar para explicar regra (ver §2.3).
- Resultado de ação: `PSDTW.toast(msg, {tom})`; erro: `PSDTW.erro(e)`. Confirmação de exclusão: `PSDTW.confirmar({..., perigo: true})`.
- Botões: `.psd-btn` (`.prim` = ação principal, uma por bloco; `.perigo` = destrutiva). Componentes antigos usam `.btn` — mesmo visual.
- **Envio de planilha (etapa 24 · Q8):** todo módulo que recebe planilha usa a área tracejada de Desenhos em versão compacta —
  `PSDTW.zonaPlanilha({id, titulo, dica, multiplo, aceita})` (`.psd-drop.psd-drop-p`, ícone `file-spreadsheet` em cobalto) + `PSDTW.ligarPlanilha(alvo,
  {aceita, multiplo, receber})`: clique, Enter/Espaço, arrastar e soltar (`.sobre` enquanto passa por cima) e **Ctrl+V** de arquivo copiado no Explorer
  (vale enquanto a área está na tela). Extensão fora de `aceita` → aviso «Arquivo não aceito». Em Dados e importação, FOB, Vendas (BI), Damping e
  Importação de Excel. Não desenhe `<input type=file>` solto.

### 6.6 Gráficos (etapa 24 · Q9, skill `dataviz`; maquete aprovada em 26/11/2026)
`PSDCharts.{bars, line, hbars, donut, gauge, funnel}` e `PSDTW.grafico(el, cfg)` (Chart.js salvo no app). Os padrões abaixo vêm de `PSDTW.grafico`;
a tela só passa dados, rótulos e, quando precisa, a cor por token. **A forma vem antes da cor.**

**Paleta** (validada pelo script da skill: faixa de claridade, croma mínimo, separação para daltonismo, contraste ≥ 3:1, nos dois temas — o escuro
tem degraus próprios sobre o cartão `#141A28`, não uma inversão):

| Ordem | Token | Claro | Escuro |
|---|---|---|---|
| 1 azul | `--chart-1` | `#3A57A3` | `#6F8EE6` |
| 2 laranja | `--chart-2` | `#D27800` | `#CC7E12` |
| 3 azul-claro | `--chart-3` | `#2E9FD0` | `#2493C6` |
| 4 vermelho | `--chart-4` | `#D62E3D` | `#E8505C` |
| 5 violeta | `--chart-5` | `#7B5CE0` | `#9479EE` |
| 6 verde | `--chart-6` | `#0E9F6E` | `#1FAE7E` |
| cinza de fundo (não é série) | `--chart-7` | `#A3AEC2` | `#4A5468` |
| degrau claro do azul (escala) | `--chart-1s` | `#93A3CC` | `#465A90` |
| trilho do medidor | `--chart-trilho` | `#DCE4F5` | `#26324F` |

- **Ordem fixa, nunca ciclada.** A 1ª série é azul, a 2ª laranja… Vermelho e verde só a partir da 4ª. Passou de 6 séries: junte em «Outros» ou divida o gráfico.
- **A cor segue a coisa, não a posição:** DES = azul, R-D = laranja (Dashboard e Metas); fornecedor = a cor do selo dele na tabela (ZS azul, E-WIN verde,
  XGM violeta, VERIFICAR cinza — trio validado). Filtrar não repinta.
- **Cinza = o resto:** ano anterior ao lado do atual (Garantia), «Sem dado», as barras não escolhidas quando uma está em destaque (laranja).
- **Escala ordenada** (curva A > B > C, Cobertura): um azul em degraus (`--chart-1`, `--chart-1s`, `--chart-7`) com legenda em HTML (`PSDTW.legenda`), nunca
  cores de identidade.
- **Status não é série:** verde = atingido/OK, vermelho = crítico. Gráfico de estado (OK, risco, ruptura…) usa as cores de status, com o nome na legenda.
- Cor pedida pela tela: token (`"--chart-2"` ou `"var(--chart-2)"`). Hex antigo ainda cai no slot equivalente (`ANTIGAS` em `tw.js`), mas não use em código novo.

**Marcas e eixos:**
- Barra ≤ **24 px**, ponta arredondada de **4 px** e base reta; duas séries lado a lado (ano atual × anterior) com 12 px cada.
- Pilha: **vão de 2 px** na cor do cartão entre os blocos (borda de cima), só o bloco do topo arredondado. Nunca contorno em volta da marca.
- Linha de **2 px**, interpolação monótona (não passa do valor nem fura o zero), sem área embaixo com 2 séries ou mais (uma série pode lavar a 10 %);
  só o **último ponto** tem bolinha (8 px, anel de 2 px na cor do cartão).
- Grade fina e sólida **só no eixo dos valores**, sem linha de eixo; até 5 marcas com número curto (`PSDTW.curto`: 950 · 12,5 mil · 2,3 mi).
  Barras deitadas (ranking) mostram todos os nomes.
- **Um eixo só.** Dois eixos Y inventam uma relação entre as escalas: o Pareto mostra o acumulado como a divisória «80% em N defeitos» (plugin
  `psdDivisa`) e o % de cada um na dica.

**«Painel de instrumento» (update 6, maquete aprovada em 26/11/2026; skill `frontend-design`):** o elemento memorável dos gráficos é o **visor** — o número
reage ao cursor como um mostrador de ensaio. Vale para todo gráfico de barras ou linhas desenhado num contêiner (`PSDTW.grafico`; `cfg.visor = false` desliga).
- **Visor** `.psd-vis`, acima do quadro (`.psd-ch-q`): o rótulo lido em chip (`.m`, Barlow) e a leitura. **Uma série:** número grande (`.n`, Barlow 26 px) +
  o nome da série; com `visor.anoAnterior: 12`, a variação sobre o mesmo mês do ano anterior (`.d`, verde «▲ +x%» / laranja «▼ x%»); `visor.parcial` marca o
  mês em andamento (sem variação). **Pilha:** total grande + cada parte. **Várias séries:** cada uma com a bolinha da cor e o valor (`.k`) — **o visor é a
  legenda**, por isso a legenda do Chart.js e a caixinha da dica saem. Se a tela já define as dicas (`tooltip.callbacks.title/label/afterLabel`), o visor usa
  esses textos (nada se perde: Pareto, Garantia em R$, participação no ranking, aplicações da Cobertura).
- **Leitura sem cursor:** `visor.padrao` (a tela escolhe: 1º defeito do Pareto, último mês fechado de Vendas); senão o último ponto com dado em todas as
  séries e com algum valor (Garantia: dez/26 só tem o ano anterior → nov; Pedidos: «depois» zerado → o último mês com chegada); no ranking deitado, o 1º.
  Um formato de número por leitura (passou de 100 mil, tudo em «mil/mi»).
- **Ponteiro** (`psdPonteiro`, índice em `chart.$at`): barras = faixa de fundo `--chart-banda` na categoria e as **outras barras apagadas a 32%**; linhas = linha
  vertical do cursor e a bolinha (8 px, anel de 2 px da cor do cartão) só no ponto lido. O rótulo lido fica **destacado no eixo** (chip `--tx` com texto `--card`;
  no ranking deitado, à esquerda). Sair do gráfico volta a leitura ao padrão.
- **Linha única:** degradê leve embaixo (16% → 0, a cor da série). Rótulos diretos (`psdRotulos`) e legenda continuam só nos gráficos sem visor.
- Gráfico desenhado direto num `<canvas>` (sem contêiner) fica no modo anterior: legenda com 2+ séries, rótulo seletivo e dica.

**Formas que substituem a rosca e a meia-rosca:**
- **Parte de um todo** → barra segmentada alta (`PSDTW.segmentos(el, [{l, v, cor}])`, `.psd-segbar`): 28 px, 2 px entre as partes, cantos de 4 px, a fatia
  escrita dentro em branco ou quase-preto (o que contrastar mais) **só se couber**; a que não cabe vai para a legenda ao lado do nome. Legenda na ordem
  dos blocos. Embaixo, a tabela com os números (Vendas por classe). `PSDCharts.donut` já desenha assim.
- **Meta** → **anel de progresso** (update 5, maquete aprovada em 26/11/2026; substituiu o medidor reto): `PSDTW.anel({value, target, title, subtitle, year})`,
  `.psd-anel`. Anel de 9 px no trilho `--chart-trilho`, o % no centro em Barlow, preenchido em `--chart-1` e em `--ok` só quando bate a meta. Um
  **tracinho** no anel marca o ritmo de hoje (meta × parte do ano já passada; ano encerrado = 1, ano futuro = 0). Ao lado: título, «n de meta», a linha
  do ritmo («ritmo de hoje: 113», «meta atingida em 2026», «ano encerrado») e o selo da distância `.psd-anel-d` — laranja «▼ n abaixo do ritmo»,
  verde «▲ n acima do ritmo / da meta». Dashboard: um anel embaixo do outro; Metas: um por cartão. `PSDCharts.gauge` já desenha assim.
  (`PSDTW.medidor` continua disponível para barras de progresso simples.)
  **Update 7 (maquete aprovada em 26/11/2026), anel mais rico e dinâmico:** com `serie` (o realizado de cada mês) e `inicio`, embaixo do anel vem uma
  faixa `.ms` com uma barrinha por mês (altura proporcional, cor do anel; meses que ainda não chegaram = trilho, desligados). **Mouse ou teclado num
  mês rebobina o anel** até o acumulado daquele mês (o traço anda em 0,45 s; o centro diz «até jul»); o tracinho e a projeção somem enquanto se lê
  um mês; sair volta ao ano. **Projeção** (só no ano corrente): arco tracejado do realizado até o fim do ano no ritmo atual (realizado ÷ parte do ano
  que passou). Tracejado só para projeção. A interação é delegada no documento (`tw.js`).
  **Texto (update 7b, maquete aprovada): sem negrito no meio do texto** — o número pesa pelo tamanho e pela fonte, as palavras ficam em cinza. Linha do
  número: «52» (Barlow 500, 28 px) + «de 125» (13 px, letra normal, cinza) + o selo. Embaixo, **indicadores curtos** `.st` (rótulo 11,5 px cinza em cima, número em
  Barlow 500, 17 px, embaixo): «Ritmo de hoje 113» (ou «Atingida em 2026») e «Fecha o ano com 58 no ritmo atual». Lendo um mês, os mesmos indicadores
  mostram o mês: chip «jul/26» (como o do visor) + «No mês 60», «Acumulado 89», «Ideal até aqui 88»; o selo some enquanto isso. No centro, o % em
  Barlow 500, 20 px, e «da meta» em letra normal, 10 px, cinza. Rosca: no centro, o número em Barlow 500 e o nome (letra normal) e o % (Barlow 500)
  menores e cinza; na tabela, os números em Barlow 500, alinhados.
  **Peso dos gráficos (update 7c): nada acima de 500 dentro de um gráfico.** Números em Barlow 500 (visor, anel, rosca, medidor, selos, quadrinhos
  `.psd-stn` de Metas, números das barras do funil, rótulos e chip do eixo e título da dica no canvas); palavras em letra normal (400), incluindo as
  letras dos meses do anel. Número citado numa frase abaixo do gráfico: `font-medium`, nunca `<b>` puro. O título do cartão (h3) não é texto do gráfico
  e segue a regra dos títulos. Atenção: a classe global `.num` (style.css) põe peso 800; contêiner de gráfico que usa `.num` fixa o próprio peso.
- **Mapa do Brasil por estado (update 8: Vendas; Garantia desde a etapa 18):** contornos do IBGE (`brasil_uf.js`), 5 tons em quintis misturados ao fundo
  do cartão — **vendas em azul `--chart-1`** (não é alerta), garantia em vermelho (índice de garantia é alerta) —, «sem venda» em `--thead`; sigla em Barlow
  500 (branca nos dois tons mais escuros). Vendas: seletor Peças | R$ (`.psd-seg sm`) no título, visor acima do mapa (período e total, ou o estado
  escolhido e sua parte do total), legenda dos tons embaixo; à direita as regiões (barra + maior estado, `.psd-vreg`) ou, com um estado escolhido (clique
  ou Enter; clicar de novo solta), os 10 códigos mais vendidos ali (`.psd-uftop`: código, descrição, barrinha, peças, R$, % do estado) e «Baixar Excel de
  UF» com todos os códigos do estado. Segue o ano, o mês e as linhas da tela.
- **Exceção à regra da rosca — Sistema no Dashboard (update 5, pedido do usuário):** `PSDTW.rosca(partes, {rotulo, acoes})`, `.psd-rosca`. Rosca **fina**
  (12 px, 2 px de vão entre as fatias), o total no centro e, ao lado, nome, quantidade e % de cada parte — os números se leem sem passar o mouse, o que
  tira o defeito da rosca (comparar fatias pelo ângulo). Só para parte de um todo com 2 ou 3 partes de tamanhos bem diferentes; «Sem dado» em cinza.
  Nas outras telas continua a barra segmentada. **Update 7, dinâmica:** mouse ou teclado numa fatia ou na linha dela → a fatia engrossa (12 → 18 px), as
  outras e as outras linhas se apagam e o centro troca o total pela parte («142, FORCE OIL, 15,5%»); a linha é o link (`href` da parte: Produtos
  filtrado pelo sistema, com «abrir» ao passar) e a fatia também abre. Sem foco, o centro volta ao total. Os botões «Ver …» embaixo saíram.

- **Curva do damping — força × velocidade (update 23, maquete aprovada):** `PSDTW.curvaDamping(el, {vel, faixa, ref, med, …})`, na tela Damping force
  (uma por ensaio, ao lado da tabela a partir de 1280 px, `.psd-dm`) e no passo 4 da Validação (Pf e Py, `.psd-vdcurvas`). Eixo x linear 0–0,8 m/s, y em
  N a partir de 0; faixa mín–máx em `--chart-1` a 15 % (área, sem borda), DRAWING/PERFECT em linha de 2 px `--chart-1`, FOUND/fornecedor em pontos de
  5 px com anel da cor do cartão — **verde `--ok` dentro, vermelho `--pf-red` fora** (a cor é o resultado, não a série; o visor escreve «dentro»/«fora»).
  Visor `.psd-vis` acima (velocidade, referência, faixa e medido do ponto sob o mouse; sem mouse, o último ponto com valor) e legenda `.psd-dmleg`
  embaixo. Passar o mouse num ponto destaca a linha da tabela (`tr.lido`). Atualiza a cada valor digitado (`atualizar()`), sem animação. Não vai para o F-008.

Trocar o tema repinta **na hora, sem animação** (`update("none")` — a onda fotografa a tela logo depois): as cores dos eixos são lidas do token a cada
desenho e o cache de opções do Chart.js é limpo. Gráfico leva `aria-label` (`titulo`); barra segmentada, anel e rosca têm nome acessível com todos os valores.

- **PDF das curvas da validação** (update 34 · Q7, `validacao._desenhar_curvas`, PIL): A4 deitada, Pf e Py lado a lado; faixa de tolerância azul-clara, linha
  PERFECT azul 6 px, fornecedor em traço cinza fino com pontos verde (dentro) / vermelho (fora) de contorno branco; selo Aprovada/Reprovada no canto; tabela
  m/s · PERFECT · Mín. · Máx. · Fornecedor (fornecedor em negrito, colorido pelo mesmo critério); legenda e data no rodapé. Fica no passo 4 da bancada como
  «Gerar gráficos» (`.psd-vcurvas-a`) com o arquivo para baixar ao lado.

### 6.7 Planilhas Excel (update 25 · Q7/Q8, maquete aprovada em 04/12/2026; `xlsx_estilo.py`)
Um padrão só para todo «Baixar Excel» (`exporter.build`, Anomalias, Equivalências, Dados avulsos), em `xlsx_estilo.folha(wb, nome, cab, linhas, faixa, grupos, congela)`:
- **Faixa de título** nas linhas 1–2 (azul-marinho #202D56, texto branco, Segoe UI), com o **logo PERFECT + «SHOCK DATA»** à esquerda (update 44, maquete aprovada em 23/12/2026;
  `static/img/logo-planilha.png`, 190 × 38 px) e o título ao lado; linha 3 = linha fina de 4 pt com azul-claro, vermelho e laranja da marca. Texto: «Tela › Aba» e a linha «Gerado em dd/mm/aaaa às HH:MM por fulano.
  Filtros: ….  N linhas.» (`subtitulo`). Opcional: a **linha de grupos** de colunas em cores suaves (Identificação #E8EDF6, Fiscal #FCEBD9, Medidas
  #E2F2E7, Embalagem #EFE9FA, Aplicações #DDF0F8, Cross #FBE4E9, Comercial #FFF4CC).
- **Cabeçalho** azul do app #2F4A8C com texto branco em negrito, alinhado como a coluna; **situação** (Situação, Status, Resultado) em cor de selo: verde #DFF5EA, vermelho #FDE5E7,
  laranja #FFF1D6, azul #E3EDFB (`TOM`). Sem faixa (IPI), o cabeçalho segue #E8EDF6 em azul-marinho com borda de baixo. **Zebra** #F6F8FC; linhas finas #DDE3EC; sem linhas de grade.
- Formatos pelo nome da coluna: IPI `0.0` centralizado, R$ `#,##0.00`, kg `0.000`, % `0.0`, inteiros `#,##0`; datas ISO viram dd/mm/aaaa. Código PERFECT em
  negrito azul-marinho. Texto com várias linhas quebra na célula (altura até 12 linhas); link comprido fica em uma
  linha, cortado na borda (update 47). Larguras automáticas até 52.
- Congela até o cabeçalho (e as colunas pedidas: Código e Descrição no catálogo), **filtro** no cabeçalho, impressão paisagem ajustada à largura,
  título repetido em cada página e «Página N de M» no rodapé; abas nas cores da marca, em rodízio.
- Última aba **«Filtros aplicados»** (Campo / Valor, aba cinza).
- **Planilhas de IPI** (`ipi._xlsx`: aprovação, Prexx, envio) só ganham o estilo: o cabeçalho continua na **linha 1** e as colunas não mudam (modelo IPI.xlsx).
  O **F-008** da Validação não muda. O teste de ensaio do Damping (`damping.test_workbook`) mantém o layout e ganha faixa com logo, cabeçalho e zebra. O documento de envio ao fornecedor (`envios_xlsx.py`) tem o próprio modelo.
  A **cotação do Douglas** (`amostras._planilha`) segue este padrão desde o update 47, com o «Nº SC», que ele preenche, em amarelo #FFF9E3 e o total embaixo.
- **Produtos e códigos / Pesquisa**: abas Produtos (46 colunas em 7 grupos; cross um código por linha na célula), Aplicações, Cross (e «DES e R-D» na Pesquisa).

## 7. Movimento

- Entrada da tela 0,18 s (fade + 4 px); troca de tela por View Transition (o menu fica parado); toasts 0,2 s; hover 0,15 s.
- Botão de tema (etapa 23): o ícone que entra gira e cresce em 0,35 s (sol gira, lua balança).
- **Onda da troca de tema (update 6):** o tema novo entra num **círculo que nasce do centro do botão clicado** (topo ou Claro/Escuro de Configurações ›
  Aparência) e cobre a tela em 0,6 s, `cubic-bezier(.2,.8,.2,1)`. View Transitions (`psdTheme.set(t, origem)` em `app.js`): o navegador fotografa a tela
  antes e depois e só o recorte `clip-path: circle()` da foto nova cresce — nada é recalculado por quadro. Durante a onda, `html.psd-onda` tira o nome de
  transição do menu e da barra do topo (senão escapariam do círculo) e desliga o esmaecer da troca de página. Sem o recurso no navegador, com «reduzir
  movimento» ou numa onda já em curso, a troca é instantânea. Os gráficos repintam dentro da troca, sem animação.
- **Entrada dos gráficos (update 6):** só na **1ª vez que o gráfico aparece na tela** (por página e título): barras sobem da base em 0,48 s (`easeOutCubic`),
  a linha se desenha da esquerda para a direita em 0,65 s (`psdRevela`), o anel e a rosca varrem do zero em 0,7 s. Filtro, troca de tema e redesenho não
  reanimam. Os números nunca se mexem.
- Ação demorada (ler os desenhos com o Claude, gerar o F-008): o botão troca o texto e mostra o ícone girando (`.psd-gira`) até terminar.
- **Chaves de escolha (etapa 24)**: em toda `.psd-seg` e `.psd-linha` o destaque **desliza** até a opção escolhida em 0,2 s (`.psd-ind`, posto pelo
  `tw.js`; a posição anterior fica guardada pelo `id`/`aria-label` da chave, então desliza também quando a tela redesenha a chave). Vale para todos os
  módulos, sem código na tela. Troca de aba dentro da mesma tela não recarrega a página. Chave liga/desliga (`.psd-switch`):
  a bolinha corre em 0,2 s.
- Nada de animação em número ou tabela. A única animação longa é a da tela inicial (13 s em ciclo, pausa fora da tela).
- `prefers-reduced-motion: reduce` desliga tudo (`marca.css`, fim do arquivo); a animação inicial fica parada, em pé.

## 8. Texto na interface

- Português, frases curtas, sem ponto final em rótulo e botão. Verbo no começo do botão: «Baixar Excel», «Editar meta», «Abrir lista».
- **Sem «·» emendando informações** (etapa 23 · Q3): uma informação por linha ou vírgula numa lista («1.870.034 peças, até 01/11/2026»); título com
  recorte usa «em», «de» ou dois-pontos («Vendas em 12 meses», «Funil de DESENVOLVIMENTO»). O «·» só fica na numeração de etapas («1 · Em produção»)
  e no título da aba do navegador.
- Aspas angulares «» para nomes de filtro, status e telas citados no texto.
- Status e sub status do servidor aparecem **como o servidor manda** (caixa-alta) na lista, nas etiquetas e nos filtros; rótulos do app em caixa
  normal. Exceção: o nome do estágio no botão da faixa de estágios vai em caixa normal com siglas («Finalizando CIT»).
- Unidades explícitas: «itens» = linhas do servidor, «códigos» = códigos distintos, «peças», «meses», «d» (dias).
- Erro diz o que aconteceu e o que fazer; nunca mostrar exceção crua sem contexto.

## 9. Acessibilidade e tamanho de tela

- Foco visível (`:focus-visible`, 2 px `--focus`). Alvo de clique ≥ 32 px (40 px em controles principais).
- Contraste: texto ≥ 4,5:1 nos dois temas; não usar opacidade para apagar texto (exceção: `.zero`, que é decorativo e mantém o número legível).
- Ícone sem texto leva `aria-label`; ícone decorativo `aria-hidden`. Gráfico com `aria-label` (`titulo`).
- Sem rolagem lateral na página até 375 px. Tabela larga rola dentro do próprio contêiner.
- Ao usar classe Tailwind nova, rodar `tools/tw_fallback.py` (o app funciona sem internet).

## 10. Não fazer

- Mostrar o mesmo número com valores diferentes na mesma tela (aconteceu no Dashboard: 337 × 864).
- Explicar regra de cálculo na tela (vai para `regras_telas.py`).
- Barra de filtros própria de uma tela, ou «Exportar CSV» em vez de «Baixar Excel».
- Cor fixa (hex) em componente novo; verde para qualquer coisa que não seja «OK».
- Gráfico com dois eixos Y, rosca/pizza (exceção: Sistema no Dashboard, §6.6), meia-rosca de meta, número em todo ponto, legenda de uma série só,
  barra grossa (> 24 px) ou cor de série escolhida pela posição (§6.6).
- Cartões grandes para escolha simples (use seletor segmentado); mais de uma ação principal por bloco.
- Fonte abaixo de 11 px, emoji como ícone, gradiente/brilho decorativo.
- Sinais de design genérico (etapa 23, skill `frontend-design`): caixas iguais para tudo, rótulo em CAIXA ALTA espaçada, informações emendadas com «·»,
  número repetido em dois blocos, cartão que «pula» no hover, enfeite de marca fora do que está selecionado.

## 11. Pendências de design conhecidas

- **Estoque**: 11 colunas; «Cobertura» só aparece rolando em telas < ~1600 px.
- `style.css` ainda carrega estilos antigos (`.btn`, `.dlg`, `.cards`, `.tbl`); `marca.css` os alinha à marca. Ao mexer num deles, prefira migrar
  para o componente `psd-` equivalente.

## 12. Como mudar o design

1. Leia a seção deste arquivo que cobre o que vai mudar.
2. Use token e componente existentes; cor nova só como token em `:root` **e** `[data-theme="dark"]`.
3. Confira a tela renderizada nos dois temas (e em 375 px se mexer em layout).
4. Se a decisão é nova ou muda uma regra daqui, atualize este arquivo no mesmo commit.
