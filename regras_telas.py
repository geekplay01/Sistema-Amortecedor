"""Regras das telas (etapa 21): os textos que explicavam cada tela («como é calculado», «o que entra») saíram das telas e ficam aqui, num lugar só,
mostrados em Configurações › Regras das telas. Cada tela leva só um link «Regras da tela» ao lado do título (templates/page.html).
Os números (meta de lead time, mínimo de casos, horizonte…) vêm do código e das Configurações, então o texto acompanha quando eles mudam.
O detalhe técnico, com o arquivo que implementa cada regra, segue em REGRAS_DE_NEGOCIO.md."""


def _ctx():
    import rules, leadtime, estoque
    try: meta = leadtime.meta_dias()
    except Exception: meta = 180
    return {"meta": meta, "meta_m": round(meta / 30), "min_n": leadtime.MIN_N, "hist": leadtime.HIST_MESES, "excesso": estoque.EXCESSO, "horiz": estoque.HORIZONTE,
            "user": rules.valid_user(), "linha": rules.only_desc().title() or "Amortecedor"}


def _des_rd(c, tipo):
    o = ("DESENVOLVIMENTO = item novo em desenvolvimento." if tipo == "des" else "REDESENVOLVIMENTO = item do catálogo com outro fornecedor.")
    marca = ("Marca: o padrão é <b>PERFECT</b>, como no sistema PERFECT (as marcas próprias de clientes — BPROAUTO, MOTORCRAFT, MOTRIO — ficam fora); "
             "«Todas as marcas» e cada marca ficam em «Mais filtros».") if tipo == "des" else "Marca: sem filtro (no servidor a MARCA do redesenvolvimento quase sempre vem vazia); dá para escolher uma em «Mais filtros»."
    return [o + " Tudo vem do servidor SQL (DESENVOLVIMENTO_PRODUTOS), atualizado a cada sincronização.",
            "<b>Chave de linha</b>: a FAMILIA do servidor — Amortecedor (padrão), Amortecedor de moto ou Linha pesada. É o que o sistema PERFECT usa.",
            "<b>Itens</b> = linhas do servidor (cada ID), como o sistema PERFECT conta; a lista agrupa por <b>código</b> (um código pode ter várias aplicações) e mostra os dois números.",
            marca,
            "Abre <b>em andamento</b>: o que ainda não é ITEM RECEBIDO. Os estágios trocam o recorte; «Todos» tira o filtro. Cada estágio mostra os itens e, "
            "quando diferem, os códigos.",
            "<b>Falta</b>: os chips abaixo da busca filtram pelo que está pendente no estágio escolhido; «Compra da amostra» conta códigos (no Desenvolvimento, a mesma conta de Compra de amostras); os outros contam itens. O chip só aparece quando há item. «Curtidos» fica ao lado.",
            "<b>O que falta</b> (coluna): um selo por sub status pendente ou reprovado; os finalizados aparecem somados, com os nomes ao passar o mouse.",
            "<b>Colunas</b>: escolha quais aparecem; a escolha fica neste navegador e vale para Desenvolvimento e Redesenvolvimento. O código fica sempre preso à esquerda. O Excel traz todas.",
            "<b>Validar desenhos (N)</b> abre a tela Validação com os itens deste tipo pendentes de validação.",
            "Item <b>bloqueado ou inativo no ERP</b> (ESTOQUE_ANALISE_REPOSICAO) sai das listas e contadores — por isso o número pode ficar um abaixo do sistema PERFECT. As metas não mudam.",
            "<b>Inmetro</b> («Mais filtros», coluna e ficha): <b>em aprovação</b> = sub status PENDENTE INMETRO ou descrição Inmetro «PENDENTE INCLUSÃO NO CERTIFICADO»; "
            "<b>com nº Inmetro</b> = código nas planilhas de certificado ou nº Inmetro no servidor; <b>fora do certificado</b> = nenhum dos dois. O código vale pela situação mais forte entre as aplicações.",
            "<b>Sub status</b>: só o que o servidor manda, por coluna; um valor composto («A / B») conta em cada parte. Todos ficam em «Mais filtros»" + (", com «Pendente controladoria» (o texto CONTROLADORIA em qualquer status)" if tipo == "des" else "") + ".",
            "<b>Curtidos</b> aparecem primeiro; desempate pelo status mais avançado. Nada é marcado à mão.",
            "<b>FOB</b> (só em " + ("PEDIDO CONFIRMADO e FINALIZANDO CIT" if tipo == "des" else "FINALIZANDO CIT e PENDENTE PARTNUMBER FORNECEDOR") + "): em verde o FOB do "
            "fornecedor do item — o FOB_FINAL do servidor (o menor, se varia entre as aplicações); sem ele, o preço desse fornecedor na planilha FOB; «planilha» aparece quando "
            "ela difere do servidor. Em branco, para comparar, o preço na planilha FOB do fornecedor da última compra do código (vigente) ou, sem compra, dos outros fornecedores."]


def lista():
    """[{slug, titulo, itens: [html]}] na ordem do menu."""
    c = _ctx()
    R = [
        ("dashboard", "Dashboard", [
            "Os cartões de Desenvolvimento e Redesenvolvimento contam os itens em andamento da família Amortecedor, com a mesma regra das telas (marca PERFECT no desenvolvimento).",
            "<b>Pendências por controle de status</b>: itens com cada pendência marcada pelo servidor (um item pode ter mais de uma). Clique numa linha para abrir a lista filtrada.",
            "<b>Funil</b>: códigos distintos por status, do início ao recebimento. Clique num status para abrir a lista."]),
        ("metas", "Metas & Validação", [
            f"Validações: USER_VALID = <b>{c['user']}</b> · LINHA «{c['linha']}» (inclui a linha pesada) · contagem por código distinto · tipo pela SUGESTÃO do servidor (DES / R-D), no ano da data de aprovação.",
            "<b>Redesenvolvimento</b>: entram todas as validações do usuário no ano, inclusive as que estão com validação pendente da qualidade ou reprovada; o item entra na meta do ano quando chegar a ITEM RECEBIDO, mesmo que chegue depois.",
            "Itens em PENDENTE CONFIRMAÇÃO com validação enviada entram na meta sozinhos quando o servidor mostrar ITEM RECEBIDO.",
            "Como as metas contam (validações ou itens recebidos) se escolhe em Configurações › Regras de negócio.",
            "<b>Anel da meta</b>: o tracinho marca o ritmo de hoje (meta × parte do ano que já passou); ao lado, quanto falta ou sobra em relação a esse ritmo.",
            "<b>Validações item a item</b>: DES e R-D, um código por linha. Clicar numa barra de «Validações por mês» mostra as validações daquele mês e tipo; "
            "o código validado em dois meses aparece nos dois, por isso a soma das barras pode passar do total de códigos do ano."]),
        ("pedidos-aberto", "Pedidos em Aberto", [
            "Pedidos de compra de <b>amortecedor</b> com código iniciado em <b>MP-</b> e saldo em aberto. O fornecedor vem do código EX do ERP (EX0002116 = ZS · EX0002110 = E-WIN · EX008042 = XGM); outro código aparece como <b>VERIFICAR</b>.",
            f"<b>Previsão de chegada</b>: cada linha em aberto é prevista a partir de onde ela está hoje, somando as etapas que faltam com o prazo típico (<b>mediana</b>) daquele fornecedor; "
            f"a faixa é <b>p25–p75</b> (metade dos casos históricos cai nela). No mar, usa o <b>ETA do servidor</b>. Fornecedor com menos de <b>{c['min_n']} casos</b> usa a base geral. "
            f"Base: embarques entregues nos últimos {c['hist']} meses.",
            "<b>Parado — verificar saldo</b>: linha sem embarque há mais de 2× o p90 da produção do fornecedor; não entra como «a caminho» no Estoque.",
            "<b>Vai atrasar</b>: previsão mais de 15 dias depois da promessa. <b>Vencida</b>: a previsão já passou (cobrar o fornecedor).",
            "<b>Previsão × realizado</b>: a previsão é fotografada a cada sincronização e comparada com a chegada real. Erro + = chegou depois do previsto; «na faixa» = dentro do p25–p75. Vale a 1ª previsão de cada etapa.",
            f"<b>Lead time</b> (meta {c['meta']} dias = {c['meta_m']} meses, em Configurações): Prometido = previsão − emissão · Pedido→embarque = embarque − emissão · "
            "Embarque→chegada = previsão de chegada − embarque · Real = recebimento − emissão (só entregues) · Atraso = recebimento − previsão. Média e p90 (9 de cada 10 pedidos levam até esse prazo)."]),
        ("vendas", "Vendas (Curva A)", [
            "Faturamento do servidor com IPI (VALOR_TOTAL_CIPI, data de faturamento). Universo padrão = o do BI: LINHA exatamente «AMORTECEDOR»; linha pesada e kit só pelo seletor da tela.",
            "Curva ABC: A até 80% do valor acumulado, B até 95%, o resto C. O resumo mostra o último mês fechado, o mês atual (parcial) e o acumulado do ano com o mesmo período do ano anterior.",
            "<b>Busca</b>: filtra a tela inteira (cartões, gráficos, mapa, curva, CSV e Excel do estado). O código exato mostra só ele; parte do código soma todos os que a contêm. A lista que abre ao digitar também "
            "acha por descrição e veículo, em ordem do faturado no ano. A posição, o % e a classe do item são os da curva inteira do período, e «Parte do faturamento» é sobre as linhas escolhidas na tela.",
            "Com um item só: <b>preço médio por peça</b> = faturado com IPI ÷ peças do mês (mês sem venda não entra); «Quem está em volta na curva» mostra os 7 mais próximos em faturado; no mapa, o estado mostra as vendas do item ali.",
            "Se a tela avisar que as vendas chegaram sem data, sincronize: a carga lê <code>DATA_FATUR</code> e <code>VALOR_TOTAL_CIPI</code> da view de vendas, já somados por mês no servidor.",
            "Conferência com o BI: o export do BI traz os filtros (ano, mês, LINHA) na linha «Filtros aplicados», e eles são aplicados também aos dados do servidor.",
            "<b>Vendas por estado</b>: o mesmo faturamento, somado no servidor por mês, estado (UF do faturamento), código e linha; segue o ano, o mês e as linhas escolhidos na tela. "
            "Os tons do mapa dividem os estados em cinco faixas iguais. Clicar num estado mostra os 10 códigos mais vendidos ali (em peças) e o Excel traz todos os códigos do estado. "
            "Venda sem estado ou para o exterior entra só no total."]),
        ("garantia", "Garantia", [
            "Só do servidor (ANALITICO_GARANTIA_DEVOLUCAO), FAMILIA AMORTECEDOR ou AMORTECEDOR LINHA PESADA, todos os anos. Valor com IPI.",
            "Padrão da tela: tipos GARANTIA, GARANTIA AUTOMATICA, CRÉDITO GARANTIA e GARANTIA EM DEVOLUÇÃO, sem ocorrência cancelada, no ano atual (data de cadastro). Defeito agrupado sem o prefixo AM-xxx/O-xxx.",
            "<b>Índice por UF</b> = peças em garantia ÷ peças de amortecedor vendidas no estado no mesmo ano. «Mesmo período do ano anterior» = 1/jan até o dia do último cadastro filtrado.",
            "% procedente = peças procedentes ÷ (procedentes + improcedentes). O CNPJ do cliente não é guardado.",
            "<b>Mês a mês</b>: o ano filtrado em azul e o ano anterior em cinza, lado a lado. <b>Pareto de defeitos</b>: defeitos do maior para o menor; a linha vertical "
            "marca onde os defeitos à esquerda somam 80% das peças, e a dica de cada barra mostra o % dela e o acumulado. Clicar numa barra filtra a tela pelo defeito."]),
        ("fob", "FOB (preços de compra)", ["Chave = PartNumber; sem PartNumber, o «Codigo» quando é código PERFECT (AMD…), porque a linha é o próprio item; "
                                           "1BP… sem PartNumber entra pelo item PERFECT relativo do Brands (só quando há um só e ele não tem linha própria).",
                                           "Item em várias linhas: os fornecedores se juntam, cada um com o seu menor preço.",
                                           "<b>FOB = o menor valor</b> entre E-WIN, ZS e XGM, e o «Melhor preço» é o fornecedor desse valor (empate: os dois), em verde — mesmo quando o "
                                           "«Mínimo» da planilha indica outro. Origem e data só quando a planilha indica esse mesmo fornecedor. Sem preço por fornecedor vale o «Mínimo».",
                                           "A lista mostra os produtos do catálogo. A busca acha também os itens da tabela FOB que só existem em DES/R-D, "
                                           "marcados «DES» e/ou «R-D»; códigos da planilha que não são PERFECT nem DES/R-D não aparecem.",
                                           "Reenviar a tabela substitui a anterior.",
                                           "<b>Mudar o valor</b> (só administrador): clique no preço do fornecedor (ou em «+ incluir») e digite. O FOB mínimo e o «Melhor preço» se refazem; "
                                           "o preço fica com o selo «manual» (quem mudou, quando e o valor da planilha) e a origem «MANUAL». O valor manual vale até «Voltar ao da planilha», "
                                           "mesmo depois de reenviar a tabela. Cada mudança fica no histórico."]),
        ("cobertura", "Cobertura de concorrentes", [
            "<b>Catálogo</b>: só itens do catálogo; referência pela regra dos concorrentes (CrossCatalogo; o servidor quando a planilha não tem o item); OEM fora. Curva ABC pelas vendas dos 12 meses fechados (A até 80%, B até 95%).",
            "<b>Desenvolvimento</b>: DES em andamento (sem ITEM RECEBIDO, sem cancelado, não bloqueado, só código AMD). Frota da Fraga pelo veículo e anos da aplicação (o mesmo veículo × ano conta uma vez); sem casamento, COFAP × Fraga e depois a FROTA do servidor. Lançamento = início de produção a partir de 2024.",
            "<b>COFAP</b>: códigos da planilha COFAP × frota sem motos; «Temos · catálogo», «Em desenvolvimento» ou «Não temos» pelo nosso cross; item de montadora nunca conta como «temos».",
            "«Nosso código» corrigido na tela vale sobre o CrossCatalogo e o servidor, e aparece em Anomalias › Cross corrigido para levar à planilha."]),
        ("desenhos", "Desenhos", [
            "Código e revisão pelo nome do arquivo (RED = redesenvolvimento, DES = desenvolvimento); os cadastros mostram a maior revisão; arquivo idêntico é ignorado.",
            "«Sem desenho» = produto do catálogo sem desenho técnico. «Sem projeto» = DESENVOLVIMENTO em andamento fora do catálogo (não bloqueado, sem ITEM RECEBIDO, sem cancelado) sem Projeto PERFECT.",
            "<b>Projetos montados no app</b> (update 40, aba Projeto PERFECT; lista no molde da Validação no update 42): os números Gerados e Rascunhos filtram a tabela; «DES sem projeto» mostra os itens em "
            "desenvolvimento sem projeto e clicar num cria o rascunho; «Amostras para projetar» (update 48) mostra os pedidos em «Chegou» na Compra de amostras que ainda não têm projeto. Busca por código, nome ou referência, filtros Família, Origem e Situação e «Baixar Excel»; clicar na linha abre a ficha do projeto gerado ou a bancada do rascunho. "
            "«Novo projeto» lista os itens DES em andamento (os sem projeto primeiro) e aceita outro código. Código com rascunho abre o rascunho; "
            "com projeto gerado, abre a próxima revisão. A bancada tem 4 passos e salva sozinha: <b>1 · Item e dados</b> (veículo, modelo, aplicação, descrição em inglês e anos vêm do Desenvolvimento em itálico azul e, onde falta, do pedido de amostra, que traz também o peso, a referência e a origem; "
            "notas e System são digitados; a Origem (PERFECT, OEM ou uma marca do cross de amortecedor; as marcas do cross do item vêm primeiro e trazem o código) e o código de referência entram no nome); "
            "<b>2 · Desenho e família</b> (o desenho de referência; «Abrir no editor» abre o editor de tela cheia, com seleção, pincel, balde, texto, formas, girar e virar; «Salvar e fechar» guarda o editado e o arquivo enviado fica; "
            "«Voltar ao original» descarta a edição; as medidas são as do F-008 "
            "da família, na mesma ordem, e dá para acrescentar outras; «Com prato» só no Semi-estrutural); <b>3 · Medidas</b> (o desenho à esquerda: roda do mouse = zoom, espaço ou botão do meio = mover, «Ajustar» e «Tela cheia»; "
            "a lista das medidas à direita: clique numa linha para escolher a medida, clique na cota para pôr o número, digite o valor e Enter passa para a próxima sem número; «×» tira o número do desenho; "
            "arraste um número para mudar o lugar; «Reaproveitar posições» traz os números do último projeto da mesma família; com a leitura pelo Claude ligada, ele lê valores e lugares das linhas vazias); "
            "<b>4 · Fotos e gerar</b> (até 30 fotos, na mesma altura e sem cortar, na ordem em que você arrastar: até 16 numa fileira, de 17 a 30 em duas; o botão de girar vira a foto 90°; <b>Damping force</b>, opcional: a foto do ensaio e os valores encontrados Pf e Py. "
            "Com valores, a tabela «Damping force in hydraulic» vai no canto inferior direito do desenho (se ali houver traço, o desenho sobe e diminui) e a foto do ensaio em GENERAL NOTES, abaixo das notas; ao gerar, valores e foto "
            "vão para a validação DES em andamento só onde estiverem vazios).",
            "<b>Gerar projeto</b> preenche o modelo <code>bases_exemplo\\PROJETO</code> (título «PERFECT PRODUCT (DRAWING)», data do dia da geração, medidas, peso, notas, Reference/Code/System, o desenho com as edições "
            "e os números em vermelho, sem forma, e as fotos centradas) e grava «PROJ - &lt;código&gt; - &lt;origem&gt; - &lt;referência&gt; - REV.nn» em xlsx e pdf (pelo Excel do PC; sem ele, só o xlsx, com os números pintados). "
            "Os dois vão para «1 - Projetos e validacoes\\&lt;nº&gt;- &lt;código&gt;\\PROJETO» (a pasta do item ou do par LD/LE; sem ela, uma nova com o próximo número). O projeto entra aqui como o Projeto PERFECT vigente, na revisão dele, "
            "e vira o anexo PERFECT da validação DES em andamento do código (as fotos dela saem; a coluna PERFECT é preenchida só nas linhas vazias, pelo nome da medida). Validação concluída não muda. "
            "Projeto gerado não muda: «Nova revisão» abre a próxima REV com tudo do anterior.",
            "<b>Excluir</b> (update 44): a lixeira da medida (passos 2 e 3) tira qualquer medida só deste projeto, com «Desfazer», e renumera. Ao gerar, a medida que ficou sem número no desenho sai do documento e o total diminui; "
            "a prévia da folha já mostra como vai sair. A lixeira do projeto (lista, bancada e ficha) vale para rascunho e gerado: o projeto e as fotos saem do app; o documento em Desenhos e os arquivos no G: ficam.",
            "<b>Ficha do projeto</b> (update 43): a página de leitura, só no app. O amortecedor do topo está em escala com LMAX, LMIN, corpo e diâmetros do projeto (sem LMAX e LMIN, não aparece). "
            "Nas medidas, apontar um número ou uma linha lê a medida e clicar aproxima o desenho. No gráfico do damping, Pf (extensão) fica acima do zero e Py (compressão) abaixo. A faixa aceita é a regra de aprovação da "
            "família na Validação (30, 25, 15, 20 e 15% nas cinco velocidades; Cartucho tem a própria) em volta do encontrado. Com valores do fornecedor numa validação DES, os da mais nova aparecem em verde (dentro) ou vermelho (fora)."]),
        ("envio", "Envio de amostra", [
            "<b>O que entra</b> (update 49): só a amostra que você leva da Compra de amostras (pedido em «Aprovado» › «Levar para o envio»). As outras em «Pendente projeto» ficam em <b>Aguardando aprovação</b>, fora dos lotes. "
            "A amostra sem pedido na Compra tem «Levar para…» na própria faixa.",
            "<b>Envios</b>: a trilha mostra os 12 meses do ano escolhido, e o mês mostra os lotes, com a rota, os passos, os dias em cada etapa e as caixas. O ano vale nas três abas. A busca procura código, aplicação, SC ou 1Z em todos os anos; "
            "nela, «Editar» muda o cadastro do envio e «Incluir amostra» fica em Montar lote.",
            "<b>Montar lote</b>: só amortecedor. Lote = fornecedor + mês; o 2º lote do mesmo mês vira «Parte 2» (pasta «Parte 2», «PART II» no e-mail em inglês).",
            "<b>Valor</b> = preço pago em real ÷ <b>dólar do dia</b> (Banco Central, venda; em dia sem cotação vale o último dia útil). Sem preço em real, vale o preço em US$ do pedido. <b>Pesos</b> vêm da Compra; sem peso líquido, do cadastro do Protheus (código D-AMD); "
            "sem peso bruto, bruto = líquido + 0,5 kg. Cada caixa soma 0,8 kg de contenção; a medida sugerida é a da última caixa usada. Tudo pode ser corrigido na tela.",
            "<b>Pedidos</b> de até US$ 1.000: o app começa pelo item de maior valor e põe cada um no 1º pedido em que couber (item acima de US$ 1.000 fica sozinho). "
            "Mudar o pedido de um item mantém a divisão; «Dividir de novo» refaz. Caixa sem pedidos marcados recebe os que sobrarem.",
            "<b>Gerar lote</b> grava 3 planilhas, uma por destinatário, com os preços em dólar: ENVIO (Erik e Mariana, para cotar o frete), PEDIDO (Adriana, para lançar os pedidos) e SAMPLES (fornecedor, em inglês, com as colunas amarelas para ele preencher) "
            "em 7 - ENVIO DE AMOSTRA\\&lt;ano&gt;\\AMORTECEDOR\\&lt;fornecedor&gt;\\&lt;mês&gt;, usando a pasta do mês que já existir, e cria Arquivos e PROJETOS vazias. "
            "Refazer o lote grava a REV seguinte. Faltando valor, peso ou medida da caixa, o botão não grava.",
            "<b>Passos antes de sair</b>: Cotar o frete → Pendente pedido → Pendente faturamento → Pendente informar fornecedor → Aguardando coleta. O app abre os rascunhos no Gmail (nada é enviado por ele) e, com os números dos pedidos, copia a resposta para a conversa da "
            "Adriana pedindo o faturamento. Os números e as notas também entram sozinhos quando os e-mails são lidos. «Voltar um passo» desfaz o último.",
            "<b>Saída</b>: o recibo da UPS («Shipment Receipt») salvo na pasta do lote traz o 1Z, o peso, o frete e a data, e tira o lote da preparação. O app lê as pastas deste ano e do anterior ao abrir a tela (no máximo a cada 10 minutos) ou em «Ler os recibos agora», e nunca altera nada nelas. "
            "Sem recibo, use «Marcar a saída».",
            "<b>Chegada na China</b>, nesta ordem: a data marcada à mão, o aviso de entrega da UPS no Gmail ou a API da UPS (se houver chave). Sem nenhum deles, a data é <b>estimada</b> (≈): saída + a média das viagens confirmadas. Depois de 45 dias sem aviso nem exceção da UPS, a viagem é encerrada nessa data. "
            "A posição do caminhão e do avião também vem dessa média; com a chave da UPS, do rastreio.",
            "<b>Horários da rota</b>: clique numa parada (PERFECT, centro logístico, alfândega, fornecedor) para anotar a data e a hora. Mudar a data da coleta muda a saída de todas as caixas e amostras do lote. «Agendada» = a janela de coleta que está no recibo da UPS, não a hora em que ela passou. "
            "Arraste o caminhão ou o avião por toda a rota; ao soltar, ele volta para onde o lote está.",
            "<b>Caixa à parte</b>: quando a UPS avisa a entrega menos de 5 dias depois da coleta, ou num endereço fora da China, a caixa sai do lote e fica «a verificar». O lote segue e se encerra com as outras; os 30 dias das amostras dela só contam quando ela chegar. "
            "Às 8h dos dias úteis a leitura dos e-mails procura a resposta do Erik ou da UPS. Rastreio novo (no e-mail ou num recibo salvo na pasta do lote) aparece na caixa e vale depois de «Usar o novo rastreio»; um aviso de entrega na China traz a caixa de volta sozinho. "
            "«Registrar a resposta» anota à mão: segue para a China, ficou no Brasil ou chegou.",
            "<b>Dias em cada etapa</b>: preparação, viagem e resposta do fornecedor. Lote montado no app só conta como resposta o FOB e o desenho que chegaram depois da saída; os que já existiam de um envio anterior ficam de fora.",
            "<b>Números do topo</b>: «Aguardando aprovação» = fora dos lotes; «Em preparação» = em lote que não saiu; «A caminho da China» = saíram e não chegaram (as de caixa à parte são contadas ao lado); «Na China» = as do ano que já chegaram.",
            "<b>Acompanhamento</b> (o endereço antigo /acompanhamento-envios abre esta aba): amostras de amortecedor enviadas desde 01/01/2026, no ano escolhido; no ano atual entram também as de antes que ainda esperam resposta, fora das médias. "
            "<b>Os dias contam da chegada na China</b> (update 49), não do envio. Quem ainda viaja aparece «a caminho», sem dias e sem atraso; resposta antes da chegada conta 0.",
            "<b>FOB recebido</b> = 1º dia em que a sincronização vê o FOB_FINAL no Desenvolvimento. <b>Desenho recebido</b> = a data real: a criação do 1º arquivo «DES - …»/«RED - …» "
            "ou F-008 com o código e o fornecedor no nome, na pasta do item no G: (projetos da Desenvolvimento ou controle do redesenvolvimento; a pasta de fotos não conta); sem ele, "
            "a DATA APROV do servidor; sem ela, o 1º dia em que o sub status do desenho deixa de ser «PENDENTE DESENHO FORNECEDOR». Data anterior ao envio não conta. O G: é lido uma vez por dia.",
            "Etapas: <b>Aguardando FOB</b> → <b>Aguardando desenho</b> (já tem o FOB) → <b>Retorno completo</b>. Metas: 30 dias para o FOB e 30 para o desenho "
            "(Configurações › Regras de negócio). <b>Passaram da meta</b> = amostra ainda aguardando além da meta da etapa (bolinha vermelha): cobrar o fornecedor.",
            "<b>Datas dos e-mails</b>: o Claude lê no Gmail, nos dias úteis às 8h ou quando você pedir, os e-mails «Samples to …» dos lotes, os avisos de entrega e de exceção da UPS, as respostas sobre caixa à parte, os números dos pedidos e as notas. Do fornecedor ele grava a data do "
            "<b>desenho</b> (1º anexo com o código no nome; revisão depois não muda) e a do <b>FOB</b> (1º preço do código, no texto ou na planilha preenchida). "
            "O app não acessa o Gmail. Ordem das fontes: à mão &gt; e-mail &gt; pasta G: &gt; servidor &gt; app. O FOB do e-mail tira o «antes do acompanhamento». "
            "O e-mail só vale para o envio do mesmo código (ou do outro lado do par, LD × LE, quando só um lado foi enviado) e fornecedor, com data no dia do envio ou depois; "
            "o resto aparece em <b>Para corrigir no cadastro</b> com o motivo. "
            "Amortecedor que está no e-mail e não no Envio de amostra (update 39) entra no estudo com o selo «só no e-mail» e a data de envio das amostras do mesmo e-mail de lote "
            "que estão no app; conta nas médias e no gráfico, sem SC e sem marcação à mão, e o cadastro não muda. Sem essa data, fica em «Para corrigir». "
            "Código do e-mail que o app não conhece com um zero a mais (AMD02445) vale como o código sem o zero (AMD2445), quando esse existe; a lista mostra «no e-mail como AMD02445».",
            "<b>Quanto cada fornecedor demora</b>: duas barras por fornecedor com a média simples de dias desde a chegada até o FOB e até o desenho. A barra é azul até "
            "a meta e vermelha no que passou dela; o número está escrito ao lado. Entram só as datas já recebidas: as amostras que aguardam aparecem na linha "
            "«n aguardando» do fornecedor, e a amostra que já tinha FOB na 1ª foto fica fora da média do FOB. Clicar no fornecedor filtra a lista. As mesmas barras "
            "vão para o Dashboard.",
            "<b>Retorno por mês de envio</b>: uma linha por fornecedor; cada ponto é a média de dias das amostras do lote daquele mês. Mostra se o "
            "fornecedor está melhorando: a frase de cima compara o 1º e o último lote. «Até o desenho» / «Até o FOB» troca a medida; clicar no nome do fornecedor "
            "esconde a linha dele; passar o mouse no ponto mostra o lote, a média e quantas amostras entraram.",
            "<b>Lista</b>: agrupada por lote (lotes com amostra que passou da meta primeiro, depois os mais recentes); a seta recolhe o lote e «E-mail do lote» abre a conversa no Gmail. "
            "Lote = o do app; o que foi enviado antes dele vira fornecedor + mês da saída (2ª data de envio no mesmo mês = parte 2). A faixa vai até 120 dias com o traço "
            "da meta: até o desenho, quando chegou; até hoje, quando espera. Cada data mostra de onde veio (e-mail, pasta G:, servidor, à mão, app). Clique na linha para marcar à mão a data do FOB "
            "(e o valor) e a do desenho; vazio apaga a data. Fica registrado quem marcou, e a data à mão não é trocada por nenhuma outra fonte. FOB marcado à mão não fecha o desenho sozinho."]),
        ("damping", "Damping force", [
            "Faixa = DRAWING × (1 ± tolerância); se DRAWING for menor que 1.000 N, o mínimo ganha e o máximo perde 30 N. Ponto aprovado se mín ≤ FOUND ≤ máx.",
            "Regra fixa (padrão do app, Pf e Py): velocidades 0,079 / 0,157 / 0,314 / 0,52 / 0,75 m/s com tolerâncias 30 / 25 / 15 / 15 / 15 %. Ela não muda pela tela nem por planilha: só no código.",
            "Ensaio <b>reprovado</b> se algum ponto reprovou; <b>aprovado</b> só se todo ponto com DRAWING foi aprovado; senão <b>incompleto</b>.",
            "<b>Gráfico força × velocidade</b> de cada tabela: faixa mín–máx, linha do DRAWING e o FOUND em verde (dentro) ou vermelho (fora). Acompanha a digitação; passar o mouse num ponto destaca a linha da tabela. O gráfico não vai para o F-008."]),
        ("estoque", "Estoque", [
            "Itens do catálogo (CatalogoAMD). Estoque = <b>ESTOQUE_ANALISE_REPOSICAO</b>, total PRIVATE + FECT (PA + MP). «Contar no estoque» (Mais filtros) troca para só PA ou só MP.",
            "Venda média = peças dos <b>12 meses fechados</b> ÷ 12 (o mês atual fica de fora). A caminho = pedidos em aberto, sem os «Parado — verificar saldo».",
            f"Cobertura (meses) = (estoque + a caminho) ÷ venda média. <b>Risco</b> abaixo da meta de lead time ({c['meta_m']} meses) · <b>Excesso</b> acima de {c['excesso']} meses · "
            "<b>Ruptura</b> = vende e está sem estoque · <b>Sem giro</b> = estoque sem venda em 12 meses.",
            f"Projeção mês a mês ({c['horiz']} meses): saldo = estoque + chegadas previstas − venda média. «Falta em» = 1º mês com saldo negativo; «antes de chegar» = tem pedido a caminho, mas falta antes de ele cobrir.",
            "<b>Qtd. em falta</b> (update 49): peças de pedidos de cliente que o estoque não atende (QTD_BO do servidor). O atalho «Pedidos em falta» mostra só esses itens, do maior para o menor.",
            "Cada número dos atalhos = linhas da lista ao clicar."]),
        ("brands", "Brands", [
            "Itens agrupados pelo código: <b>AMD…</b> = PERFECT · <b>1BP…</b> = BPROAUTO · <b>somente números</b> = MOTRIO · itens da base ItensMotorcraft (PN Ford e a mesma família de código) = MOTORCRAFT.",
            "Reúne catálogo, desenvolvimento, redesenvolvimento, base de marcas e pedidos de amostra.",
            "<b>Código PERFECT</b>: vem do cross, da base de marcas e das amostras. O lápis da célula vincula manualmente o item PERFECT relativo "
            "(um ou mais códigos AMD… do catálogo ou de DES/R-D; vazio = sem relação); o vínculo vale sobre a base, aparece como «vinculado no app» e tem «Desfazer».",
            "Item de montadora sem relação na base recebe o código PERFECT pelo <b>OEM do servidor</b> (Concorrentes › OEM), com o selo «OEM». Ordem: vínculo no app, depois a base, depois o OEM.",
            "<b>PERFECT</b> (lista e cartão): só os itens que estão no catálogo <b>e</b> em Desenvolvimento ao mesmo tempo."]),
        ("desenvolvimento", "Desenvolvimento", _des_rd(c, "des")),
        ("redesenvolvimento", "Redesenvolvimento", _des_rd(c, "rd")),
        ("validacao", "Validação", [
            "Validação de desenho que gera o F-008: o desenho PERFECT (referência) contra o desenho do fornecedor, para itens de Redesenvolvimento e de Desenvolvimento. "
            "A faixa do alto troca a lista.",
            "<b>Pendentes</b> (a lista que abre): itens que o servidor marca «Pendente validação», «Validação reprovada» ou «Pendente desenho do fornecedor», nessa ordem, ainda sem validação no app, mais o outro lado (LD/LE) de cada um, "
            "com o selo «par de …». O número conta só os itens marcados no servidor; os pares aparecem ao lado. Com busca, a lista procura em <b>todos</b> os itens em andamento (menos os cancelados), para começar a validação de qualquer um. "
            "«Validar» abre a bancada; quem já tem rascunho mostra «Continuar» e a concluída, «Abrir».",
            "<b>Em andamento, Reprovadas, Aprovadas e Todas</b>: as validações feitas no app, uma linha por item (a revisão mais nova), com fornecedor e família em «Mais filtros».",
            "<b>1 · Desenhos</b>: os dois são enviados na hora (PDF, PNG ou JPG; o PDF vale pela 1ª página). <b>Editar imagem</b> (update 40, no PERFECT e no fornecedor) é um editor simples: seleção "
            "(«Apagar seleção» ou Delete pinta de branco, «Manter só a seleção» apaga o resto), pincel, linha (Shift = reta), retângulo, texto e borracha; preto, vermelho ou azul, três espessuras e três tamanhos de texto "
            "(a última escolha fica). Ctrl+Z / Ctrl+Y sem limite; «Voltar ao original» tira tudo. As edições ficam por cima: o arquivo original não muda, e o F-008, a leitura e o recorte usam o desenho editado.",
            "<b>2 · Família</b>: os modelos F-008 de <code>bases_exemplo\\VALIDATION</code> (Cartucho, Convencional, Estrutural, Semi-estrutural, Semi-estrutural interferência). "
            "As medidas são as da coluna B do modelo, na mesma ordem; até 25 linhas, as extras com nome em inglês. Trocar a família guarda os valores das medidas de mesmo nome.",
            "<b>Carimbo conferido</b> (update 39, DES e R-D): com a leitura pelo Claude ligada, ao enviar o desenho do fornecedor o app lê só o carimbo, numa chamada curta: código PERFECT, fornecedor e código do fornecedor. "
            "A caixa «Lido no desenho» mostra o que foi lido, e os campos dizem «confere com o desenho» ou «diferente do desenho». Código PERFECT diferente do da validação aparece em vermelho, mas não trava: "
            "o mesmo desenho pode valer para o par (LD/LE); a aprovação pede «Aprovar mesmo assim». Se a leitura falhar, o desenho continua enviado; use «Ler o carimbo». "
            "<b>Baixar desenho renomeado</b>: baixa o desenho do fornecedor sempre em PDF (PNG ou JPG vira PDF), com o nome que vai para Desenhos e para o G: e a revisão que Desenhos vai dar; o arquivo original fica na validação como chegou. "
            "As ferramentas da máscara ficam em «Editar imagem».",
            "<b>3 · Medidas</b>: «Marcar no desenho» começa pela primeira linha sem número. Em «Só marcar» (padrão), cada clique na cota põe o número e passa para a próxima linha; "
            "Ctrl+Z tira o último; duplo clique num número abre o valor. Em «Marcar e digitar», o clique abre o campo ali mesmo (no PERFECT, «553±3» ou «12.1 +0.15/0» já separa as tolerâncias). "
            "O nome da cota pode ser trocado na tabela (só nesta validação). Roda do mouse aproxima, arrastar (ou a rodinha apertada) move, «Tela cheia» abre o desenho grande; arrastar um número muda o lugar dele. "
            "Cada linha preenchida precisa ser marcada «Conferida». Nos campos de número (medidas e damping) dá para fazer conta começando com «=»: «=400+300» vira 700 ao apertar Enter ou sair do campo "
            "(vírgula ou ponto; + − × ÷ e parênteses). A Tol. − já tem o «−» no campo: digite 3 para gravar −3.",
            "O fornecedor e o código do fornecedor saem do nome do arquivo do desenho («RED - AMD0128 - ZS - DQ32713 - REV.06») ou, sem eles, do carimbo do desenho na leitura pelo Claude; o que você digita vale sobre os dois. Preenchido pelo app, fica em itálico azul com a origem embaixo. A coluna PERFECT já vem preenchida (itálico azul) da última "
            "validação do mesmo código, do par ou do catálogo; confira. «Reaproveitar posições» traz os números de uma validação anterior do mesmo código ou do mesmo fornecedor e família. "
            "Na tabela, Enter desce na coluna e colar uma coluna do Excel preenche para baixo.",
            "<b>Itens com lados</b> (LD × LE na planilha Lados): ao concluir um lado, o outro fica pronto — família, medidas, conferência, posições, damping e o desenho PERFECT vigente dele. "
            "Falta enviar o desenho do fornecedor do outro lado e concluir; o botão da mesma decisão fica em destaque. «Espelhar posições» vira os números se o desenho for espelhado.",
            "«Item com mola» (passo 2) acrescenta a medida LMAX2 logo abaixo do LMAX; «Com prato» (só Semi-estrutural) acrescenta SPRING SEAT LENGTH e SPRING SEAT DIAMETER logo depois do Body Length. "
            "No F-008, o projeto (ou as fotos) fica centrado no espaço, no maior tamanho que cabe, e os números das medidas são só o número vermelho em negrito, sem forma. «Sobrepor» mostra os dois desenhos juntos (PERFECT vermelho, fornecedor azul, coincidência escura); com "
            "2 ou mais linhas marcadas nos dois desenhos, alinha sozinho; arraste para mover o desenho do fornecedor e use a roda do mouse para mudar o tamanho dele. No passo 1, cada desenho tem zoom na roda do mouse (arraste com espaço ou botão do meio), «Ajustar» e «Tela cheia» (update 41). Damping: Enter passa para o valor ao lado; colar vários números preenche a linha.",
            "Leitura pelo Claude: desligada por padrão (Configurações › Regras de negócio). Ligada, o Claude (Opus 5.5, pela API, com a chave ANTHROPIC_API_KEY do ~/.perfect_shock_data/.env) "
            "lê os dois desenhos e preenche valor, tolerância e lugar de cada cota; não aprova nada. As imagens dos desenhos saem do PC para a API da Anthropic.",
            "<b>Ap</b> (A/R) é a fórmula do modelo: tolerância «OK» aprova e «N» reprova; roscas (M…), ângulos e textos comparam como texto; números aprovam dentro da tolerância "
            "(fornecedor ≤ PERFECT + Tol.+ e ≥ PERFECT + Tol.−). A Melhoria sugere «CHANGE TO <valor PERFECT>» na linha R e pode ser trocada. Damping: a fórmula do modelo da família — Cartucho: cada velocidade "
            "dentro de ±30/25/15/15/15 % do PERFECT (com ±30 N a menos abaixo de 1000 N); os outros: diferença de até 30/25/15/20/15 %, e sem valor do PERFECT numa velocidade o Ap fica vazio.",
            "<b>Ap à mão</b>: clique no Ap (faixa da medida, tabela ou damping) e escolha Automático, Aprovar ou Reprovar. A decisão vale sobre a conta, marca a medida como "
            "conferida, entra na contagem A/R e vai para o F-008 no lugar da fórmula do Ap (só nessa linha). Fica o selo «manual» com quem decidiu e quando; «Automático» volta à conta.",
            "<b>4 · Revisão e aprovação</b>: a lista «Antes de aprovar» mostra o que falta, com o link para o lugar. Medida sem conferir trava a aprovação; código PERFECT ou fornecedor diferente do desenho e "
            "damping do fornecedor vazio (em âmbar) só pedem «Aprovar mesmo assim». Só com todas as linhas conferidas. Aprovar ou Reprovar preenche o modelo da família (Dados, medidas, damping, as duas imagens e o X da conclusão) e grava "
            "«F-008 - Validation Test - Rev.00 - <código> - <fornecedor> - <código do fornecedor> - REV.nn» (nn = revisão da validação) em xlsx e pdf (o pdf pelo Excel do PC) em <code>data\\validacoes</code>. "
            "Só Aprovar sobe o desenho do fornecedor para Desenhos, sempre em PDF de 1 página (imagem vira PDF; «RED - AMD0128 - ZS - DQ32713 - REV.02.pdf», fonte «Validação»; DES em Desenvolvimento; a REV é a que Desenhos dá, a maior do código + 1; sem código do fornecedor, esse trecho sai), como a revisão vigente, e o copia com o mesmo nome para a pasta do G:. Reprovar não sobe nada e, se uma "
            "revisão anterior do mesmo item foi aprovada, tira de Desenhos o desenho que ela mandou (o original continua na pasta da validação; a revisão aprovada mostra quando saiu).",
            "<b>Gerar gráficos</b> (passo 4): grava «Curvas - <código> - <fornecedor> - <código do fornecedor> - REV.nn.pdf», uma página A4 deitada com as curvas Pf e Py: linha PERFECT, faixa de tolerância da regra da família, "
            "pontos do fornecedor (verde dentro, vermelho fora) e a tabela dos valores. Vai para a pasta do G: junto do F-008 e sai de novo ao concluir, com os valores finais. O F-008 não muda; a nova revisão começa sem ele.",
            "<b>Pasta do redesenvolvimento</b> (ZS, E-WIN e XGM): ao concluir, o F-008 (xlsx e pdf) e, na aprovação, o desenho do fornecedor são copiados para "
            "<code>G:\\Drives compartilhados\\DESENVOLVIMENTO\\EQUIPE\\ITALO CUELLAS\\Amortecedores\\Redesenvolvimento</code>, na pasta «ControleRedesenvolvimento - <fornecedor>», "
            "dentro da pasta do item «<nº>- <código>» (o número é o maior que já existe + 1; item que já tem pasta usa a dele). Reprovada vai na subpasta REPROVA. "
            "Antes do clique, a faixa acima dos botões mostra o caminho e se a pasta é nova; os botões dizem «Aprovar, gerar F-008 e salvar na pasta» e «Reprovar, gerar F-008 e salvar na pasta». "
            "Ao concluir, o progresso mostra as etapas e a caixa de mensagem lista os arquivos, com «Abrir pasta». Outro fornecedor: só «Aprovar e gerar F-008», sem cópia. "
            "Se o G: não abrir, o F-008 sai igual e a validação concluída mostra «Copiar para a pasta» para tentar de novo.",
            "<b>Desenvolvimento (DES)</b>, no molde do Redesenvolvimento: o passo 1 pede o <b>desenho do fornecedor</b> (obrigatório; recebe os números das medidas) e, à esquerda, o <b>projeto PERFECT ou as fotos</b>, um anexo só: "
            "pôr o projeto tira as fotos e pôr fotos tira o projeto (o app pergunta antes; sai só desta revisão). Fotos: até 25, solte os arquivos ou cole com Ctrl+V, legenda curta opcional. "
            "O Claude lê valores e posições no desenho do fornecedor; com o projeto, lê também os valores PERFECT; com fotos, os valores PERFECT são digitados. No passo 3, com fotos, só o desenho do fornecedor aparece. "
            "No passo 4, a faixa da aba de damping mostra a <b>foto do damping force</b> (uma; solte, clique ou cole com Ctrl+V; vai inteira em cima, em «picture of OEM/Reference») e a seleção da tabela no desenho do fornecedor (vai embaixo; sem seleção, o desenho inteiro com os números); os gráficos das curvas ficam abaixo dela. "
            "No damping da DES, a linha de cima (<b>Pf/Py encontrado</b>, colunas «OEM or Reference» do F-008) recebe os valores encontrados no ensaio, digitados a partir da foto; a do fornecedor recebe a tabela do desenho dele (o Claude lê). "
            "Os encontrados aparecem numa tabela no formato da do fornecedor ao lado da foto, na tela e no F-008. Uma nova revisão de DES concluída antes desta regra já vem com o damping invertido. "
            "O fornecedor é obrigatório e o código dele, opcional (sem ele, sai do nome do F-008). Na 1ª aba do F-008, «Drawing image and/or picture of OEM/Reference» (S10:AJ34) leva o projeto inteiro, sem números, ou as fotos em grade que enche o quadro "
            "(cada uma na proporção, com a legenda embaixo), e «Drawing image and/or Sample received» (A37:R57) leva o desenho do fornecedor com os números. Aprovar manda o desenho do fornecedor para Desenhos e para a pasta VALIDAÇÃO como «DES - …». "
            "Pasta: <code>…\\Amortecedores\\DESENVOLVIMENTO\\1 - Projetos e validacoes\\&lt;nº&gt;- &lt;código&gt;\\VALIDAÇÃO</code> (o item ou o par LD/LE que já tem pasta usa a dela; senão o nº é o maior + 1; reprovada em REPROVA).",
            "<b>Conclusão do F-008</b>: a 1ª aba recebe o X de APPROVED ou DISAPPROVED pelo botão (Aprovar ou Reprovar). A aba de damping conclui pelo Ap do próprio damping "
            "(Pf e Py, com o Ap à mão valendo): algum R = DISAPPROVED, sem R e com algum A = APPROVED; sem valores de damping, segue o botão. O X fica verde no APPROVED e vermelho no DISAPPROVED.",
            "Aba de damping do F-008: arraste sobre a tabela de damping de cada desenho e use «Manter só a seleção»; sem recorte, vai o desenho inteiro. "
            "A roda do mouse aproxima e a rodinha apertada move. As imagens entram inteiras dentro da área de cada uma, sem passar das linhas. "
            "Com o Excel no PC, os números das medidas entram como caixas de texto («Medida n») sobre o desenho do fornecedor e podem ser movidos no Excel; sem Excel, são pintados no desenho.",
            "Concluída, a validação não muda mais; «Nova revisão» abre a Rev.01, Rev.02… com tudo da anterior (troque o que mudou), e as anteriores ficam guardadas. "
            "Em andamento, clique no selo «Rev.nn» do topo para trocar o número da revisão (0 a 99, sem repetir no mesmo item): vai no «Test revision» e no nome do F-008. "
            "Uma validação por código: validar de novo um item já validado abre a próxima revisão, nunca outra Rev.00. "
            "A lixeira exclui a revisão com os arquivos dela (o desenho já enviado para Desenhos fica). O status do item no servidor não muda (o servidor só é lido).",
            "<b>Par LD/LE</b>: pela planilha Lados; sem par ali (por exemplo, item fora do catálogo), pelo item do servidor com a mesma montadora, veículo, aplicação, "
            "anos e eixo e o lado oposto (só quando há um único). Ao concluir um lado, o par que já tem validação concluída não é mexido; o que não tem fica pronto. "
            "Validação concluída antes disso mostra «Preparar o par».",
            "<b>Excluir cota</b>: o ✕ da linha tira a medida desta validação (com «Desfazer»); no F-008 a linha fica vazia. A lixeira na lista da tela Validação exclui a validação daquela linha, com confirmação. No desenho, clique no número e aperte Delete "
            "(ou botão direito › «Tirar o número») para tirar só a posição; Ctrl+Z devolve."]),
        ("monitoramento-ipi", "Monitoramento de IPI", [
            "Itens de DESENVOLVIMENTO em andamento das famílias Amortecedor e Linha pesada, de todas as marcas; um item = uma linha do servidor (ID). Tudo vem do servidor (DESENVOLVIMENTO_PRODUTOS).",
            "<b>Lista</b>: os itens com status <b>FINALIZANDO CIT</b> no servidor. Até o servidor trazer a etapa, você muda o status de cada item à mão (marque os itens ou «Selecionar todos»; a barra de ações sobe de baixo com o número; Esc desmarca): "
            "<b>Aguardando liberação</b>, <b>Liberar para aprovação</b> ou <b>Marcar como já aprovado</b>. Na primeira abertura, só os 13 itens da planilha de 24/11/2026 ficaram "
            "aguardando; os demais FINALIZANDO CIT entraram como já aprovados. Item que sai de FINALIZANDO CIT no meio da aprovação continua na lista até ser aprovado.",
            "<b>Aprovação</b>: item liberado aparece para a Mariana e o Gabriel Santos, que assinam pela tela deles (Aprovação de IPI), em qualquer ordem («1 de 2»). "
            "Com as duas assinaturas o item passa ao Gabriel Gusmão; só a assinatura dele aprova. A assinatura vale para o IPI assinado: se o IPI do servidor mudar, ela perde a validade. "
            "«Outro IPI» pedido por qualquer um dos três apaga as assinaturas e devolve o item a você com ressalva; «Liberar» manda de novo para aprovação.",
            "<b>Avisar</b>: «Liberar para aprovação» e os botões «Avisar» abrem um rascunho no Gmail para os aprovadores da etapa, com a lista dos itens e o link da tela deles. "
            "Nada é enviado sozinho. Na tela deles aparece «N itens novos desde a sua última visita».",
            "<b>Recentemente aprovados</b>: os aprovados pelo Gabriel Gusmão no mês corrente; na virada do mês passam para <b>Já aprovados</b>.",
            "<b>Prexx</b> (só você e a Mariana veem): a Prexx vem <b>antes</b> da assinatura da Mariana. Na 1ª etapa, selecione os itens que faltam enviar e use "
            "<b>Enviar para a Prexx</b> na barra de baixo: o sistema baixa a planilha (modelo de IPI) e abre o rascunho no Gmail de quem clica, Para a Bruna e a Maria (Prexx), "
            "Cópia você (o e-mail de administrador cadastrado em Configurações › Usuários) e um texto básico; anexe a planilha e envie. Depois, ele pergunta se marca os itens "
            "como <b>Pendente aprovação Prexx</b> (tem «Desfazer»). Quando a Prexx aprova, marque <b>Aprovado Prexx</b> (dá também sem passar por pendente): só então a "
            "assinatura da Mariana libera. O Gabriel Santos assina sem esperar a Prexx, e os Gabriels não veem esta etapa. Se a Prexx recusar, a Mariana usa «Outro IPI». "
            "Se o IPI do servidor mudar, a aprovação da Prexx vence e o item volta a «falta enviar». Nada é enviado sozinho.",
            "<b>Sugestão de IPI</b> (10,4 = leve e passeio; 2,6 = utilitário e pesado), nesta ordem: família Linha pesada; linha do catálogo (Leve; Pick-up e utilitários ou Pesada); "
            "Fraga (caminhões e ônibus); palavras da aplicação (pick-up, furgão, cargo, van, caminhão, cabine, ônibus; «exceto …» não conta); o IPI que o mesmo veículo já teve no servidor "
            "(sem o próprio código; «misto» quando teve os dois); senão 10,4 para conferir.",
            "<b>Anomalias</b> (fora os já aprovados): IPI do servidor diferente da sugestão; IPI do cadastro do Protheus diferente do servidor; veículo com os dois IPIs; "
            "Pedido confirmado ou Finalizando CIT sem IPI; IPI diferente de 10,4 e 2,6; e-mail de aprovação antigo confirmado há mais de 7 dias sem resposta.",
            "<b>Próximos cadastros</b>: os itens em andamento ainda sem negociação finalizada (Em cotação e Pedido confirmado), com a sugestão. Na tela dos aprovadores "
            "(os três veem, só para consulta) aparecem no fim, separados por IPI (pela regra), com o motivo («padrão, conferir» em laranja), o filtro Em cotação / Pedido confirmado "
            "e «Mostrar mais»; a busca do topo vale também ali. Ficam ocultos para eles até você ligar «Mostrar na tela dos aprovadores» na aba Próximos cadastros.",
            "<b>Aprovadores</b> (perfil «Aprovador IPI»; logins mariana, gabriel.santos e gabriel.gusmao): veem só a tela deles, com os itens da etapa deles. O login identifica quem assina: "
            "o e-mail, a parte antes do @ ou um nome que comece por «mariana», «gabriel.santos» ou «gabriel.gusmao» («gabriel» sozinho não assina). A sessão deles dura 7 dias (celular); "
            "a dos demais, 12 horas. Com o acesso pela rede ligado, o sistema não fecha sozinho ao fechar a aba.",
            "<b>Contas dos aprovadores</b>: as três contas nascem sozinhas na primeira abertura com login ligado, sem senha. Em Configurações › Usuários, "
            "o «Convite» de cada um gera um link de uso único (vale 7 dias) para mandar por WhatsApp, e-mail ou copiar: o link abre direto em «Crie a sua senha». "
            "O link usa o IP atual deste computador e só abre na rede da empresa; se o computador trocar de rede, envie o convite de novo. "
            "A mensagem sai formatada para o WhatsApp (negrito, cada link na sua linha, passos numerados); «Copiar e-mail formatado» copia um cartão com o botão "
            "«Criar minha senha» para colar no rascunho do Gmail.",
            "<b>Link pessoal</b>: cada aprovador tem o seu, <b>/ipi/&lt;usuário&gt;</b> (em Configurações › Usuários, com «Copiar link» e «Enviar no WhatsApp», e no convite). "
            "Quem já entrou cai direto na aprovação; quem não entrou vai ao login com o usuário preenchido e, depois, à aprovação.",
            "<b>Na tela dos aprovadores</b>: «Selecionar todos» no topo (preso ao rolar), caixa por grupo de IPI e caixa em cada item em que a pessoa pode agir "
            "(falta a assinatura dela; para a Mariana, também os que faltam enviar ou esperam a Prexx). Ao marcar, a barra sobe de baixo com o número e «Assinar N», "
            "«Enviar para a Prexx» e «Aprovado Prexx». Para a Mariana, os filtros «Enviar para a Prexx», «Esperando a Prexx» e «Pode assinar». "
            "Assinar em lote pede confirmação e tem «Desfazer»."]),
        ("eco", "ECO", [
            "ECO = notificação de alteração de engenharia de um desenho vigente, no formulário <b>F-101</b> (modelo REV.02 em <code>bases_exemplo\\ECO</code>): "
            "aba «ECO - PERFECT» em português para a aprovação do Douglas e aba «ECO - SUPPLIER» em inglês para o fornecedor. As abas «F-101» e «ECO rápida» editam o mesmo rascunho.",
            "<b>ECO rápida</b>: solte o desenho novo do fornecedor. O nome do arquivo dá código, fornecedor, código do fornecedor e revisão (como «AMD0128 - EWIN - DYF51676 - REV.05»); "
            "o desenho vigente vem de Desenhos: o de maior revisão entre os do código cujo nome traz o mesmo fornecedor («Desenhos» troca por outro, «Trocar» envia um arquivo). "
            "Descrição, posição em inglês (TRAS. LD/LE → REAR RH/LH) e código do fornecedor vêm do catálogo; o que já foi escrito fica.",
            "<b>Nº da ECO</b>: o maior número das pastas «ECO &lt;ano&gt;» deste ano e do anterior (e das ECOs geradas no app) + 1; pode ser trocado. Ao gerar, o app confere de novo: se outro "
            "arquivo usou o número nesse meio-tempo, propõe o seguinte livre antes de gravar.",
            "<b>Impactos</b> (colunas I–N, legenda do F-101): nenhum vem marcado. Ao lado de cada um, os dados do app: estoque (Situação), vendas de 12 meses, embarques em trânsito sem chegada, "
            "pedidos em aberto (pendente ou em trânsito), fornecedores cadastrados e garantias procedentes de 12 meses. Trânsito e Pedidos sugerem S ou N pelos dados («Marcar S»). "
            "Estoque A sugere «No need to stop the current production» e «You can ship the stock from the old project»; B, «Stop the production immediately» e «Rework them». "
            "<b>Last order</b> = o último pedido em aberto do item com esse fornecedor.",
            "<b>Par LD/LE</b>: se o código do item 1 é lado direito ou esquerdo e tem par (planilha Lados; sem ela, a aplicação do servidor, como na Validação), o par entra como 2º item "
            "com o desenho vigente dele (de Desenhos) e as revisões e impactos do item 1. O desenho novo do par é enviado na área dele ou «Usar o mesmo desenho do LD» (cópia; nada é espelhado). "
            "«Incluir o par» desligado tira o par desta ECO.",
            "<b>Medida alterada</b>: a família vem da última validação do código (ou do par); sem validação, escolha. Marque uma ou mais medidas da família (ou «+ Medida fora da lista») e "
            "informe atual e nova; números ganham «mm». A primeira frase da descrição («Alteração da medida LMAX: 455 → 460 mm.») e o resumo do e-mail saem delas enquanto não forem "
            "reescritos à mão; o texto depois da primeira frase fica. Cada medida pode ser marcada no desenho vigente e no novo («Marcar» em cada coluna): "
            "arraste sobre a medida para desenhar a região (borda vermelha, com o número acima). A roda do mouse aproxima (até 8×); «+ − Ajustar Tela cheia» ficam no alto de cada desenho; "
            "sem «Marcar», arrastar move o desenho ampliado. Clique numa região e Delete a tira; Esc cancela. As regiões vão no F-101 e nos dois anexos (em PNG); Desenhos recebe o arquivo limpo.",
            "<b>Textos</b>: a descrição vai na aba PERFECT. O overview em inglês e o resumo do e-mail podem vir do Claude (Opus 5.5, Configurações › Regras de negócio, padrão ligada; só o texto da "
            "descrição sai do PC). Sem o Claude (ou se ele falhar), o overview vem do <b>Google Tradutor</b> (só o texto da descrição vai ao Google); se a tradução falhar, «Traduzir no Google» "
            "abre a página com o texto pronto. Enquanto o overview for o traduzido, ele acompanha a descrição. Tudo continua editável.",
            "<b>Gerar ECO</b> só com tudo preenchido (a lista do que falta fica ao lado do botão). Grava <b>F-101 ECO - &lt;nº&gt; - &lt;códigos&gt; - &lt;FORN&gt; - &lt;cód. fornecedor novo&gt; - REV.&lt;rr&gt;</b> "
            "em .xlsx e .pdf (o PDF pelo Excel do PC, uma página por aba) na pasta do mês do dia da geração: <code>ECO - Control\\ECO &lt;ano&gt;\\&lt;AAAA.MM - Mês&gt;</code>, criada se faltar. "
            "Arquivo de mesmo nome na pasta: o app pergunta antes de substituir. A ECO sai com X em «Aprovado».",
            "Ao gerar, o desenho novo sobe para Desenhos (fonte «ECO», uma revisão acima da maior do código; desmarque «Subir o desenho novo para Desenhos» para não subir) e os anexos do e-mail "
            "ficam numa pasta do app: o desenho novo e o anterior com o nome do padrão (<b>RED - AMD0128 - EWIN - DYF51676 - REV.05.pdf</b>; DES ou RED pela origem do desenho em Desenhos ou, sem ela, pelo tipo do item em DES/R-D com esse fornecedor; sem nada, RED) e o PDF da ECO. Só o xlsx e o pdf vão para o G:.",
            "<b>E-mail</b>: «Abrir rascunho no Gmail» abre a janela de escrever com Para (douglas.jose@perfectbrasil.com.br), Cc (Time da ECO, em Configurações › Regras de negócio), "
            "assunto «ECO Nº &lt;n&gt; - &lt;código&gt; (&lt;resumo&gt;) - &lt;FORN&gt;» e o texto (Bom dia, Boa tarde ou Boa noite pela hora); a pasta dos anexos abre junto para arrastar. "
            "Nada é enviado pelo app. Ao gerar, a barra que sobe de baixo traz o nº da ECO, «Anexos» e «Abrir rascunho no Gmail»; depois de abrir o Gmail, ela pergunta se você já enviou: "
            "«Marcar enviada» muda a situação para <b>Enviada</b> (com «Desfazer»).",
            "<b>Rejeitada</b>: «Marcar como rejeitada» refaz o xlsx e o pdf com X em «Rejeitado», no mesmo lugar e com o mesmo nome; o assunto ganha «REJEITADA». "
            "Para uma nova alteração, «Nova ECO a partir desta»: mesmos itens e fornecedor, e o desenho novo de lá vira o vigente daqui.",
            "<b>ECOs de &lt;ano&gt;</b>: os F-101 das pastas do mês (o xlsx e o pdf de mesmo nome viram uma linha) e os rascunhos do app. Situação: «Rascunho» (no app), «Aguardando o Doug» "
            "(gerada pelo app), «Enviada» (gerada e marcada como enviada ao Douglas), «Na pasta» (feita fora do app) e «Rejeitada».",
            "<b>Itens alterados</b>: histórico dos itens alterados pelas ECOs <b>feitas no app</b> (as feitas fora dele ficam só em ECO › «ECOs do ano»). Uma linha por item: o par LD/LE aparece com «par do …».",
            "Contadores (clicar filtra): <b>Rascunho</b> (ECO não gerada), <b>Aguardando o Doug</b> (gerada, e-mail não marcado), <b>Enviadas</b> (marcada como enviada ao Douglas) e "
            "<b>Rejeitadas</b>. Os números seguem os outros filtros.",
            "Filtros: busca (código, descrição, fornecedor, medida, nº da ECO), Fornecedor, Medida (as da lista das famílias; «Fora da lista» para as livres) e Ano (da geração; do rascunho, a última "
            "alteração). «Baixar Excel» leva a lista com os filtros. A linha abre a ECO; xlsx e pdf abrem os arquivos gerados."]),
        ("amostras", "Compra de amostras", [
            "<b>Sugestões</b>: itens PERFECT em DESENVOLVIMENTO marcados PENDENTE COMPRAS, sem amostra comprada, fora do catálogo e com status diferente de ITEM RECEBIDO (só Amortecedor). "
            "Redesenvolvimento não tem sugestão: para comprar amostra de um item já desenvolvido, use «Nova amostra». Cada referência abre a consulta do menor preço.",
            "<b>Sugestões</b> em linhas: código e DES/R-D, descrição e veículos com o status, a referência cruzada (cada uma abre a consulta do menor preço no Mercado Livre), «Buscar menor preço» e «Criar pedido», que já leva o preço achado e a referência cruzada para o pedido.",
            "<b>Pedidos de amostra</b> em quadro por etapa, com o total em R$ (cotação escolhida) de cada etapa. Arraste o cartão para outra etapa, ou com o cartão em foco use ← →; Enter abre o pedido. "
            "Cor do fornecedor: ZS azul, E-WIN verde, XGM violeta; os outros em cinza.",
            "Dentro de «Cotação»: <b>Pronta para enviar</b> (tem preço escolhido), <b>Falta preço</b> e <b>Aguardando SC</b> (já foi ao Douglas). «Lista» mostra os mesmos pedidos em tabela; clique no cabeçalho para ordenar.",
            "<b>Seleção</b>: marque o cartão, o grupo ou a etapa; Shift + clique marca o intervalo. A barra que sobe traz a ação da etapa e leva só os itens dela: «Enviar cotação» (Cotação), «Marcar chegada» (SC aberta), «Projetar agora» (Chegou), «Levar para o envio» (Aprovado). Esc ou «Limpar» desmarcam.",
            "<b>Levar para o envio</b> (update 49): só o pedido em «Aprovado» e com código PERFECT. Você escolhe o fornecedor e a amostra entra em Envio de amostra › Montar lote; nada vai sozinho. O cartão passa a mostrar «No envio» e o aviso tem «Desfazer».",
            "<b>Datas</b> (update 49): a compra e a chegada vêm do pedido de compra do servidor (nº da SC e código D-AMD), só onde o app não tinha a data. A etapa do pedido não muda.",
            "<b>Projetar agora</b> (update 48): abre a bancada do Projeto PERFECT do código, já com a referência, a origem, o peso e o veículo do pedido onde estavam vazios. Projeto já gerado abre a ficha; com vários itens, cada um ganha o rascunho e a tela Projetos abre só com eles. "
            "Quando o projeto é gerado, o pedido em «Chegou» vai sozinho para «Projeto finalizado» (o aviso tem «Desfazer»). O cartão mostra «Projeto em rascunho» ou «Projeto REV.nn».",
            "<b>Pedido</b> (painel ao lado): Item, Pedido, Cotações, Envio e peso, Observações. O código PERFECT preenche «D-código» no código de envio e traz aplicação e lado de Desenvolvimento (ou do catálogo); "
            "«Escolhida» marca a cotação que vale no total. Esc ou Cancelar fecham sem gravar.",
            "<b>Arquivar</b> (no pedido, ou em massa pelas caixas do cartão e da etapa) tira o pedido do quadro, dos totais e do Excel. O item continua como amostra comprada: não volta às sugestões, aparece na ficha com «arquivado» "
            "e mantém o envio; a planilha Compra_de_amostra não o recria. Em «Arquivados» dá para restaurar (volta para a mesma etapa) ou excluir de vez, que não tem volta.",
            "<b>Enviar cotação</b>: no alto, entram os itens em «Cotação» com preço escolhido e ainda não enviados; na barra da seleção, só os marcados (os sem preço ou fora de «Cotação» ficam de fora, e o já enviado vai como reenvio). O app gera a planilha «Cotacao - AMD - dd.mm - REV.nn» em data\\cotacoes, abre a pasta e um rascunho no Gmail para o Douglas "
            "com cópia ao time da ECO; o app não envia nada: anexe e envie. «Marcar enviada» põe «Enviada em dd/mm» no cartão.",
            "<b>Registrar SCs</b>: digite ou cole a coluna de SCs da planilha do Douglas (linha vazia ou «-» fica sem SC). Os preenchidos vão para «SC aberta», com o mês e o ano da compra.",
            "<b>Resumo</b>: <b>Comprado</b> soma o preço escolhido dos pedidos que já saíram de «Cotação», arquivados incluídos. <b>Economia ao comparar</b> é a diferença para o maior preço cotado, nos itens com mais de uma cotação. "
            "Clique numa loja, montadora, fornecedor ou mês para filtrar todos os blocos e o Excel; clique de novo para tirar. «Dar nome» troca o número do WhatsApp pelo nome da loja em todos os pedidos do contato. "
            "Compras antigas não têm o ano, e as sem mês aparecem em «Sem mês»."]),
        ("pesquisa", "Pesquisa de amortecedores", [
            "Aceita código PERFECT, OEM ou de concorrente (com ou sem ponto/hífen: 16.470 = 16470) ou uma aplicação (ex.: strada 2012 dianteiro). Procura no catálogo e nos itens em DESENVOLVIMENTO e REDESENVOLVIMENTO."]),
        ("produtos", "Produtos e códigos", [
            "Na ordem do catálogo (planilha CatalogoAMD, que prevalece). A busca aceita código PERFECT, OEM ou de concorrente — a linha mostra qual referência casou.",
            "<b>Caixa</b>: a busca também acha o código da caixa («PP025» traz PP025, PP025M e PP025B). O filtro Caixa, em «Mais filtros», é pela caixa-base (M = versão Motorcraft, "
            "B = BPROAUTO entram junto), com a quantidade de itens. A coluna Caixa mostra o código; passar o mouse mostra as medidas (C × L × A mm).",
            "Ficha do item: peso e código de barras do cadastro do Protheus quando ele tem o item; IPI do servidor. «—» = não consta nas bases.",
            "<b>Etiqueta do código</b> (em todas as telas): o clique abre a ficha; Ctrl+clique abre em outra aba. Passar o mouse (ou chegar com Tab) mostra a prévia: "
            "silhueta com o comprimento mínimo e máximo, linha, IPI, haste, sistema, peso, estoque em meses e até 3 aplicações. No celular o toque abre a ficha direto. "
            "Código fora do catálogo: a prévia diz se está em DES/R-D. Etiqueta de <b>borda tracejada</b> = item de DES/R-D: o clique abre a janela de Desenvolvimento ou "
            "Redesenvolvimento, sem prévia. O ↗ ao lado do código (Pedidos, Vendas, Estoque, Anomalias) abre o mesmo código nas outras telas.",
            "<b>Aba Inmetro</b>: os certificados das planilhas «Inmetro… Certificado» de cada fornecedor (ZS e E-WIN) contra o catálogo. Catálogo: nos dois fornecedores, só ZS, "
            "só E-WIN ou sem certificado. «Só no certificado» = código que está no certificado e não está no catálogo. DES/R-D: itens em andamento, contados em códigos — "
            "<b>em aprovação</b> (sub status PENDENTE INMETRO ou descrição «PENDENTE INCLUSÃO»), <b>com nº Inmetro</b> (código no certificado ou nº vindo do servidor) e <b>fora do certificado</b>.",
            "Um código pode estar em mais de um certificado do mesmo fornecedor (famílias diferentes): vale o da família do catálogo; os outros aparecem ao passar o mouse e no Excel.",
            "<b>Divergências</b>: família (algum certificado de outra família, como em Anomalias), Ø da haste (diferença maior que 0,05 mm) e código de barras do catálogo fora dos do certificado.",
            "<b>Descrição padronizada</b>: material, categoria, tratamento térmico e Ø da haste escritos de um jeito só para os dois fornecedores; o texto original aparece ao passar o mouse. "
            "O código de barras e a marca de cada certificado entram ao reimportar as planilhas Inmetro (Dados e importação)."]),
        ("aplicacoes", "Aplicações veiculares", ["Veículos em que cada amortecedor do catálogo é aplicado (um produto pode ter várias aplicações). Clique no código para abrir a ficha.",
            "<b>Ano final</b>: quando o servidor não traz (ou traz um ano antes do inicial), vale o ano pesquisado na internet e aprovado por você (clique no ano para abrir a fonte); sem ele, vem da Fraga pelo mesmo veículo (marca + veículo, início ±2 anos): fora de linha = fim da Fraga; ainda em linha = ano corrente («em produção»); "
            "sem casamento = ano corrente. O ano derivado aparece sublinhado; passar o mouse diz a origem. O do servidor sempre prevalece.",
            "<b>Eixo</b>: amortecedor de cabine e de direção não fica em eixo; aparece como «Cabine» ou «Direção», pela descrição do item. "
            "Aplicação da planilha Motorcraft que o servidor já traz não se repete aqui.",
            "<b>Posição no veículo</b>: clique numa linha para ver, em 3D, onde fica o amortecedor (eixo × lado) no carro da aplicação, desenhado com as medidas reais "
            "do modelo e da geração que cobre os anos da linha (comprimento, largura, altura, entre-eixos; a fonte aparece no rodapé). Medida que a pesquisa não achou usa a típica "
            "da carroceria e aparece com «≈»; modelo sem medida vira um sedã típico; moto não desenha carro. Laranja = este item; cinza = as outras posições. Arraste para girar, "
            "a roda aproxima; botões Foco, 3/4, Lateral e De cima (de cima, a frente fica para cima), Repetir a animação e Tela cheia (Esc fecha). Um arquivo "
            "<code>static/modelos3d/&lt;montadora&gt;-&lt;modelo&gt;-&lt;ano de início da geração&gt;.glb</code> (ex.: honda-civic-2011.glb) troca a carroceria desenhada pelo modelo 3D real "
            "daquela geração, sem as rodas desenhadas; o rodapé cita o autor do modelo. A pílula «Pintura | Raio-X» no alto à direita troca a aparência: "
            "Pintura (o padrão) mostra o carro com as cores do modelo num estúdio claro e o amortecedor do item em laranja através da lataria; "
            "Raio-X mostra a carroceria em vidro. A ficha do item mostra o mesmo painel; "
            "em DES/R-D o eixo e o lado saem da descrição (DIANT/TRAS, LD/LE)."]),
        ("comparacao", "Comparação técnica", ["Escolha de 2 a 4 produtos para comparar os dados lado a lado. As linhas que diferem ficam destacadas; dimensões parecidas não bastam para afirmar intercambialidade."]),
        ("lados", "Lados", ["Amortecedores do catálogo (CatalogoAMD.xlsx). O par LD × LE vem da planilha «Lados - Amortecedores.xlsx»; se ela não cobrir, dos Produtos Relacionados ou da aplicação."]),
        ("anomalias", "Anomalias", [
            "<b>Sugestões de equivalência</b>: a pontuação (0–100%) mede a similaridade dos dados (códigos, aplicação, medidas, sistema). Não comprova intercambialidade e nenhuma sugestão é aprovada automaticamente.",
            "<b>Os três grupos</b>: «Você decide» tem as listas que esperam uma escolha sua; «Corrigir na planilha ou no servidor» mostra os dois valores e qual vale no app até a fonte ser corrigida; «Já corrigido no app» lista o que foi trocado aqui.",
            "<b>Família</b>: o CatalogoAMD prevalece. Aparecem os produtos com algum certificado Inmetro de família diferente; confira o certificado (ou o catálogo) e corrija na origem.",
            "<b>EAN</b>: EAN do catálogo diferente do que veio na planilha. Nada é sobrescrito: escolha usar o da planilha ou manter o do catálogo.",
            "<b>Peso e EAN</b>: o cadastro do Protheus (do servidor, a cada sincronização) prevalece no peso líquido e no código de barras; aparecem os itens em que a planilha CatalogoAMD diz outra coisa.",
            "<b>Pendente cadastro Protheus</b>: DES e R-D em andamento (sem ITEM RECEBIDO, sem cancelado) que ainda não estão no cadastro do Protheus como amortecedor acabado (PA).",
            "<b>Cross</b>: no catálogo vale o CrossCatalogo.xlsx; em desenvolvimento, o servidor (DESENVOLVIMENTO_CONCORRENTES). Aparecem os itens em que o mesmo concorrente tem referência diferente nas duas fontes.",
            "<b>Repetidos</b>: a mesma referência de um concorrente ligada a vários códigos PERFECT, ou o mesmo código com várias referências do mesmo concorrente.",
            "<b>Corrigido</b>: «nosso código» corrigido na Cobertura de concorrentes; leve a correção para o CrossCatalogo.xlsx.",
            "<b>Ano final pesquisado</b>: o servidor está sem o ano final (ou traz um ano antes do inicial) e no app vale o ano pesquisado na internet e aprovado por você. «Antes» é o ano que o app mostrava. Quando o ano for corrigido no servidor, o veículo sai da lista.",
            "<b>Conflitos de importação</b>: o banco e a planilha trazem valores diferentes; o valor do banco foi mantido. «Usar o da planilha» grava no produto (caixa, família ou EAN); ou resolva na origem e marque como resolvida, ou ignore. Também entram aqui campos ausentes e inválidos.",
            "<b>Possíveis duplicidades</b>: mesmo código (OEM, concorrente, EAN…) ligado a mais de um produto PERFECT. Pode ser correto (aplicações em comum) ou erro de cadastro. Nada é unido ou excluído automaticamente."]),
        ("dados", "Dados e importação", [
            "<b>Atualizar</b>: planilhas com o nome de sempre (CatalogoAMD, CrossCatalogo, Inmetro…). O app lê, compara com o banco e mostra o que falta; só «Aplicar» grava, com backup antes. Nada é apagado.",
            "<b>Importar escolhendo colunas</b>: uma planilha qualquer, com a categoria e as colunas escolhidas por você; primeiro a simulação, depois a confirmação.",
            "<b>Histórico</b>: as últimas 200 leituras. «Só verificação» foi lida e comparada, sem gravar nada.",
            "<b>Fontes</b>: prioridade de 1 (maior) a 9; indica qual fonte prevalece quando você analisa um conflito em Anomalias. O sistema nunca sobrescreve um valor sozinho."]),
    ]
    return [{"slug": s, "titulo": t, "itens": i} for s, t, i in R]


def slugs():
    return {r["slug"] for r in lista()}
