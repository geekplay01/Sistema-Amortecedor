/* Tela · Compra de amostras (update 23 · Q11; update 46: arquivo, cotação e SCs; update 47: seleção, Lista e Resumo). Quatro abas (na URL: tab=pendentes|pedidos|arquivados|resumo):
   · Sugestões: DES/R-D com «Pendente compras», sem amostra comprada e fora do catálogo (purchases.pending), uma linha-cartão por item
     com a referência cruzada, o menor preço na web e «Criar pedido» à direita.
   · Pedidos: a faixa das próximas ações e o quadro por etapa (queries.samples), ou a Lista (vista=lista), na mesma ordem (ord). «Cotação» se divide em
     Pronta para enviar, Falta preço e Aguardando SC. Caixa no cartão, no grupo e na etapa (Shift marca o intervalo) → barra com a ação da etapa (update 48):
     «Enviar cotação», «Marcar chegada» ou «Projetar agora», e «Arquivar».
     Arrastar o cartão muda a etapa; no teclado, Enter abre e ←/→ muda a etapa. Atalhos «Para enviar» / «Pendente fornecedor», fornecedor, mês e lado.
   · Arquivados: fora do quadro, dos totais e do Excel; «Restaurar» volta na mesma etapa e «Excluir de vez» pede confirmação.
   · Resumo: o que foi comprado (amostras.compras, com os arquivados) por loja, montadora, fornecedor e mês; clicar numa linha filtra o resto.
   As ações em massa vão para /api/samples/lote (amostras.py). O pedido abre num painel lateral (Item, Pedido, Cotações, Envio e peso, Observações). Filtros na URL e lembrados (PSDTW.filtros). */
(function () {
  const { $, $$, esc, J, post, qs, root, fail, dwBlocks, dwFill, NEW } = PSD;
  const TW = window.PSDTW, { nf, brl, badge, kpi, notice, empty, ico } = TW;
  const ABA = { pendentes: ["q"], pedidos: ["q", "supplier", "month", "side", "flag"], arquivados: ["q"], resumo: ["q", "loja", "mk", "forn", "mes"] };
  const plural = (n, um, varios) => `${nf(n)} ${n === 1 ? um : varios}`, soma = rs => rs.reduce((a, r) => a + ((escolhida(r) || {}).price || 0), 0), diaMes = d => String(d || "").slice(5, 10).split("-").reverse().join("/");
  const urlProj = p => `/desenhos?kind=projeto&${p.status === "rascunho" ? "p" : "ficha"}=${p.id}`;
  const usd = v => "US$ " + Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const pager = (pg, pages) => pages > 1 ? `<button type="button" data-p="${pg - 1}" class="psd-btn" ${pg < 2 ? "disabled" : ""} aria-label="Página anterior">‹</button> Página ${pg} de ${pages} <button type="button" data-p="${pg + 1}" class="psd-btn" ${pg >= pages ? "disabled" : ""} aria-label="Próxima página">›</button>` : "";
  const mlUrl = (brand, code) => "https://lista.mercadolivre.com.br/" + encodeURIComponent(`${brand && brand !== "OEM" ? brand + " " : ""}${code} amortecedor`.trim().toLowerCase().replace(/\s+/g, "-")) + "_OrderId_PRICE*ASC_ITEM*CONDITION_2230284";
  const topRefs = cross => { const com = (cross || []).filter(c => c.brand && !["OEM", "PERFECT"].includes(c.brand)); return (com.length ? com : cross || []).slice(0, 2); };
  const link = (href, t) => `<a class="am-lk" href="${esc(href)}" target="_blank" rel="noopener">${t}</a>`;
  /* fornecedor em cor: ZS, E-WIN e XGM (hífen e espaço não contam); os demais em cinza com o nome */
  const FORN = { ZS: "zs", EWIN: "ew", XGM: "xg" }, fornCls = f => FORN[String(f || "").toUpperCase().replace(/[\s-]/g, "")] || "no";
  const escolhida = r => r.quotes.find(q => q.chosen && q.price != null), preco = r => { const q = escolhida(r); return q ? q.price : null; };
  const tagForn = f => f ? `<span class="am-for ${fornCls(f)}">${fornCls(f) === "ew" ? "E-WIN" : esc(f)}</span>` : "", sc = r => r.sc_number && r.sc_number !== "-" ? r.sc_number : "", codTxt = r => r.perfect_code || r.sample_code || "sem código";
  /* dentro de «Cotação»: pronta (tem preço), falta preço ou aguardando a SC (já foi ao Douglas) */
  const GRUPO = { ok: ["Pronta para enviar", "az"], sp: ["Falta preço", "la"], ag: ["Aguardando SC", ""] }, grupo = r => r.stage !== "cotacao" ? "" : r.quoted_at ? "ag" : preco(r) == null ? "sp" : "ok";
  const motivo = r => r.stage !== "cotacao" ? "já passou da cotação" : preco(r) == null ? "sem preço" : "";      /* por que não entra na planilha do Douglas */
  const MESES = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"], nomeMes = m => m && m !== "-" ? m.charAt(0).toUpperCase() + m.slice(1).toLowerCase() : "";

  async function amostras() {
    const F = TW.filtros("amostras", ["tab", ...new Set([...ABA.pedidos, ...ABA.resumo]), "vista", "ord"]);
    let data = null, rows = [], pg = 1, timer, nPend = null, arrasto = null, AC = null, docaCot = null, R = null, ult = null, editando = null, todasMk = false; const sel = new Set(), chegou = new Set();     /* selecionados e recém-chegados (entram com a animação) */
    const aba = () => ABA[F.get().tab] ? F.get().tab : "pendentes", filtrosDa = () => { const s = F.get(); return Object.fromEntries(ABA[aba()].filter(k => s[k]).map(k => [k, s[k]])); };
    root.innerHTML = `<div class="flex flex-col gap-5">
      <div class="am-cab"><div id="atab"></div><div id="avis" class="am-fim"></div></div>
      <div id="ak"></div>
      <div id="af"></div>
      <div id="ameta" class="text-sm text-mute"></div>
      <div id="abody"></div><div id="ap" class="flex items-center justify-center gap-3 text-sm text-mute"></div>
    </div>`;
    const meta = async () => data || (data = await J("/api/samples?" + qs(filtrosDa())));     /* etapas e fornecedores (formulário) mesmo vindo da aba de sugestões */

    const desenharAbas = () => { const a = aba(), b = (k, l, n) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${a === k}" aria-pressed="${a === k}">${l}${n != null ? `<span class="n">${nf(n)}</span>` : ""}</button>`;
      $("#atab").innerHTML = `<div class="am-seg" role="tablist" aria-label="Compra de amostras">${b("pendentes", "Sugestões", nPend) + b("pedidos", "Pedidos", AC && AC.pedidos) + b("arquivados", "Arquivados", AC && AC.arquivados) + b("resumo", "Resumo")}</div>`;
      const v = vista(), o = ordem().k; $("#avis").hidden = a !== "pedidos";
      $("#avis").innerHTML = a !== "pedidos" ? "" : `<select id="aord" aria-label="Ordenar os pedidos">${[["c", "Ordenar por código"], ["-pr", "Maior preço"], ["ve", "Montadora"], ["f", "Fornecedor"]].map(([k, l]) => `<option value="${k}" ${k.replace("-", "") === o ? "selected" : ""}>${l}</option>`).join("")}</select><div class="psd-linha" role="group" aria-label="Vista">${[["", "Quadro"], ["lista", "Lista"]].map(([k, l]) => `<button type="button" data-vis="${k}" aria-pressed="${v === k}">${l}</button>`).join("")}</div>`; };
    const vista = () => F.get().vista === "lista" ? "lista" : "", ordem = () => { const o = F.get().ord || "c"; return { k: o.replace("-", ""), d: o[0] === "-" ? -1 : 1 }; };
    const VAL = { c: codTxt, ve: r => (r.mk || "~") + r.ve, pr: r => preco(r) ?? -1, f: r => (r.supplier || "~").toUpperCase(), et: r => data.stages.findIndex(e => e[0] === r.stage) + grupo(r), sc: r => sc(r) || "~", m: r => r.bought_at || String(MESES.indexOf((r.month || "").trim().toUpperCase()) + 1).padStart(2, "0") };
    const ordenados = () => { const { k, d } = ordem(), v = VAL[k] || VAL.c; return [...data.rows].sort((a, b) => { const x = v(a), y = v(b); return x === y ? (codTxt(a) < codTxt(b) ? -1 : 1) : (x < y ? -1 : 1) * d; }); };
    /* barra (etapa 19 · Q6): Sugestões = busca; Pedidos = Fornecedor, Mês e Lado à vista + atalhos «Para enviar» e «Pendente fornecedor» */
    const SIDEL = { direito: "Direito (LD)", esquerdo: "Esquerdo (LE)", ambos: "Ambos (LD/LE)" }, FLAGL = { enviar: "Para enviar", pendente_fornecedor: "Pendente fornecedor" };
    const desenharFiltros = () => {
      const s = filtrosDa(), excel = xlsx => TW.botao("Baixar Excel", { href: `/api/export/${xlsx}.xlsx?${new URLSearchParams(s)}`, icone: "download" });
      if (aba() === "pendentes") {
        TW.pintarBarra($("#af"), { busca: { valor: s.q, ph: "Código, descrição, veículo…" }, etiquetas: TW.etiquetas(s, { q: "Busca" }), acoes: excel("pendente_compras") });
      } else if (aba() === "arquivados") {
        TW.pintarBarra($("#af"), { busca: { valor: s.q, ph: "Buscar nos arquivados…" }, etiquetas: TW.etiquetas(s, { q: "Busca" }) });
      } else if (aba() === "resumo") {
        TW.pintarBarra($("#af"), { busca: { valor: s.q, ph: "Código, veículo, loja, SC…" }, etiquetas: TW.etiquetas(s, { loja: "Loja", mk: "Montadora", forn: "Fornecedor", mes: "Mês", q: "Busca" }, (k, v) => k === "q" ? v : rotulo(k, v)), acoes: excel("compras_amostras") });
      } else {
        const d = data || { suppliers: [], months: [], totals: {} }, t = d.totals || {}, todos = [{ v: "", l: "Todos" }];
        TW.pintarBarra($("#af"), {
          busca: { valor: s.q, ph: "Código, SC, aplicação, fornecedor…" },
          principais: [{ k: "supplier", rotulo: "Fornecedor", tipo: "lista", atual: s.supplier || "", opcoes: [...todos, ...d.suppliers.map(x => ({ v: x, l: x }))] },
                       { k: "month", rotulo: "Mês", tipo: "lista", atual: s.month || "", opcoes: [...todos, ...d.months.map(x => ({ v: x, l: x }))] },
                       { k: "side", rotulo: "Lado", tipo: "lista", atual: s.side || "", opcoes: [...todos, ...Object.entries(SIDEL).map(([v, l]) => ({ v, l }))] }],
          atalhos: [{ k: "flag", v: "enviar", l: FLAGL.enviar, n: s.flag && s.flag !== "enviar" ? null : t.to_send, on: s.flag === "enviar", forte: true },
                    { k: "flag", v: "pendente_fornecedor", l: FLAGL.pendente_fornecedor, n: s.flag && s.flag !== "pendente_fornecedor" ? null : t.pending_supplier, on: s.flag === "pendente_fornecedor", forte: true }],
          etiquetas: TW.etiquetas(s, { supplier: "Fornecedor", month: "Mês", side: "Lado", flag: "Atalho", q: "Busca" }, (k, v) => k === "side" ? SIDEL[v] : k === "flag" ? FLAGL[v] : v),
          acoes: `<button type="button" id="anew" class="psd-btn">${ico("plus", "sm")}Nova amostra</button>` + excel("amostras")
        });
      }
    };
    const metaLinha = (total, rotulo) => { const n = Object.keys(filtrosDa()).length;
      $("#ameta").innerHTML = `<b class="text-ink">${nf(total)}</b> ${rotulo}${n ? `, ${n} filtro(s) ativo(s)` : ""}`; };

    /* ---------- Sugestões de compra: uma linha-cartão por item ---------- */
    const carregarPendentes = async () => {
      const s = filtrosDa(), d = await J("/api/purchases/pending?" + qs({ ...s, page: pg })), sm = d.summary, pages = Math.max(1, Math.ceil(d.total / d.size)); rows = d.rows;
      if (!s.q) nPend = sm.total; AC = d.acoes; desenharAbas();
      $("#ak").className = "grid grid-cols-2 gap-4 lg:grid-cols-4"; $("#ak").hidden = false; $("#ak").innerHTML = kpi("Sugestões de compra", nf(sm.total), "sem amostra comprada", "amber") + kpi("Com referência cruzada", nf(sm.com_referencia), "dá para cotar já", "green") +
        kpi("Sem referência", nf(sm.total - sm.com_referencia), "buscar a referência antes de cotar", "slate") + kpi("Marcadas «Pendente compras»", nf(sm.pend_compras), "sub status do servidor ou marcação manual", "blue");
      desenharFiltros(); metaLinha(d.total, "sugestão(ões)");
      $("#abody").innerHTML = d.rows.length ? `<div class="am-sugs">${d.rows.map((r, i) => {
        const k = r.suggestion === "DESENVOLVIMENTO" ? "des" : "rd", refs = topRefs(r.cross);
        const cr = r.cross.slice(0, 6).map(c => `<a class="am-ref" target="_blank" rel="noopener" href="${mlUrl(c.brand, c.code)}" title="Abrir a consulta no Mercado Livre, do menor preço">${c.brand ? `<b>${esc(c.brand)}</b>` : ""}${esc(c.code)}${ico("external-link", "sm")}</a>`).join("") +
          (r.cross.length > 6 ? `<span class="am-mais" title="${esc(r.cross.slice(6).map(c => (c.brand || "") + " " + c.code).join(", "))}">+${r.cross.length - 6}</span>` : "");
        const pts = [r.pend_compras ? `<span class="am-pt"><i></i>Pendente compras</span>` : "", r.statuses ? `<span class="am-pt az"><i></i>${esc(r.statuses)}</span>` : "", r.state === "cotacao" ? `<span class="am-pt az"><i></i>Em cotação</span>` : ""].join("");
        return `<div class="am-sug">
          <div class="cod">${PSD.fcodrd(k, r.code)}${badge(k === "des" ? "DES" : "R-D", k === "des" ? "blue" : "green")}</div>
          <div class="de"><b title="${esc(r.description || "")}">${esc(r.description || "")}</b><small title="${esc(r.vehicles || "")}">${esc(r.vehicles || "")}</small>${pts ? `<div class="st">${pts}</div>` : ""}</div>
          <div class="am-refs">${cr || '<span class="text-mute text-sm">sem referência cruzada</span>'}</div>
          <div class="am-preco"><div id="pc-${i}">${refs.length ? "" : '<span class="text-mute text-sm">sem referência</span>'}</div>${refs.length ? `<button type="button" class="psd-btn" data-bp="${i}">${ico("search", "sm")}<span>Buscar menor preço</span></button>` : ""}</div>
          <div class="ac"><button type="button" class="psd-btn prim" data-np="${i}">${ico("plus", "sm")}Criar pedido</button></div></div>`; }).join("")}</div>`
        : empty("Nenhuma sugestão de compra com esses filtros.");
      $("#ap").innerHTML = pager(pg, pages);
    };
    const menorPreco = async (i, btn) => {     /* nunca quebra: se a busca falhar, mostra o link da consulta */
      const r = rows[i], refs = topRefs(r.cross), cell = $("#pc-" + i), lk = refs[0] ? mlUrl(refs[0].brand, refs[0].code) : null; btn.disabled = true; cell.innerHTML = '<span class="text-mute text-sm">buscando…</span>';
      try {
        const d = await post("/api/prices/search", { refs: refs.map(x => ({ brand: x.brand, code: x.code })), limit: 3, strict: true }); r._best = d.best;
        cell.innerHTML = d.best ? `<small>Menor preço na web</small><a class="am-vl" href="${esc(d.best.url || lk)}" target="_blank" rel="noopener" title="${esc(d.best.title)}">${brl(d.best.price)}</a>${d.best.pair ? " " + badge("par/kit", "amber") : ""}<small>${esc(d.best.ref || "")}, ${esc(d.best.source)}${d.best.seller ? ", " + esc(d.best.seller) : ""}</small>${link(d.refs[0].links.mercado_livre, "ver consulta")}`
          : `<small>sem resposta automática</small>${link(d.refs[0].links.mercado_livre, "abrir consulta no Mercado Livre")}`;
      } catch (e) { cell.innerHTML = `<small>busca indisponível</small>${lk ? link(lk, "abrir consulta") : ""}`; }
      btn.disabled = false; $("span", btn).textContent = "Buscar de novo";
    };

    /* ---------- Pedidos de amostra: kanban arrastável ---------- */
    const codigo = r => r.product_id ? PSD.fcod(r.product_id, r.perfect_code) : `<b>${esc(r.perfect_code || r.sample_code || "(sem código)")}</b>`;
    const cartao = (r, etapa) => {
      const p = preco(r);
      const det = [r.application ? esc(r.application) : "", r.sample_code ? "Amostra " + esc(r.sample_code) : "", r.ship_code ? esc(r.ship_code) : "", nomeMes(r.month) ? "Mês " + esc(nomeMes(r.month)) : "", r.credit_note && r.credit_note !== "-" ? "Credit note " + esc(r.credit_note) : "", r.net_weight != null ? "Líq. " + nf(r.net_weight, 2) + " kg" : "", r.gross_weight != null ? "Bruto " + nf(r.gross_weight, 2) + " kg" : "",
        r.best_price != null ? "Melhor preço " + brl(r.best_price) : "", r.price_usd != null ? usd(r.price_usd) : ""].filter(Boolean).join(", ");
      const envio = r.ship_status ? `<a class="am-tag ${r.ship_status === "enviada" ? "ok" : r.ship_status === "pendente_projeto" ? "env" : ""}" href="/envio?q=${encodeURIComponent(r.perfect_code || "")}" title="Envio de amostra">${esc({ pendente_projeto: r.liberado ? "No envio" : "Pendente projeto", enviada: "Enviada" + (r.ship_ex ? ` (${r.ship_ex})` : ""), finalizada: "Envio finalizado" }[r.ship_status] || r.ship_status)}</a>` : "";
      return `<article class="am-card${chegou.has(r.id) ? " chega" : ""}" draggable="true" tabindex="0" data-id="${r.id}" aria-label="${esc(codTxt(r))}, ${esc(etapa)}. Enter abre, setas mudam a etapa" ${det ? `title="${det.replace(/"/g, "&quot;")}"` : ""}>
        ${ckb(`data-ck="${r.id}"`, `Selecionar ${codTxt(r)}`)}<span class="co">${codigo(r)}</span><span class="pr${p == null ? " sem" : ""}">${p == null ? "sem preço" : brl(p)}</span>
        <span class="ve">${esc(r.ve || "sem aplicação")}</span><span class="po">${esc(r.po)}</span>
        <div class="rd">${tagForn(r.supplier)}${sc(r) ? `<span>SC ${esc(sc(r))}</span>` : ""}${r.stage === "cotacao" && r.quoted_at ? `<span>enviada em ${diaMes(r.quoted_at)}</span>` : ""}${r.quotes.length > 1 ? `<span>${r.quotes.length} cotações</span>` : ""}${r.to_send ? '<span class="am-tag env">Enviar</span>' : ""}${r.pending_supplier ? '<span class="am-tag pf">Pend. fornecedor</span>' : ""}${r.tracking && r.tracking !== "-" ? `<span class="am-tag" title="Código de rastreio">${esc(r.tracking)}</span>` : ""}${envio}${r.projeto ? `<a class="am-tag ${r.projeto.status === "rascunho" ? "env" : "pj"}" href="${urlProj(r.projeto)}" title="Abrir o projeto">Projeto ${r.projeto.status === "rascunho" ? "em rascunho" : `REV.${String(r.projeto.revisao || 0).padStart(2, "0")}`}</a>` : r.perfect_code ? `<span data-dw="${esc(r.perfect_code)}" data-dwk="projeto" data-chip="1"></span>` : ""}</div></article>`;
    };
    /* próximas ações (update 46; numa faixa só desde o 47): os números valem para todos os pedidos, sem os filtros da tela */
    const proximas = () => { const c = (n, t, d, bt = "") => `<div><span class="n">${nf(n)}</span><span class="t"><b>${t}</b><span>${d}</span></span>${bt}</div>`, bt = (ac, l, icone, cls = "") => `<button type="button" class="psd-btn ${cls}" data-ac="${ac}">${icone ? ico(icone, "sm") : ""}${l}</button>`, sp = AC.sem_preco;
      $("#ak").className = "am-fx"; $("#ak").hidden = false;
      $("#ak").innerHTML = c(AC.prontas, "Prontas para o Douglas", AC.prontas ? brl(AC.prontas_valor) : "nada novo para enviar", AC.prontas ? bt("cotar", "Enviar cotação", "mail", "prim") : "")
        + c(AC.aguardando, "Aguardando a SC", AC.aguardando ? "enviadas ao Douglas" : "nenhuma enviada ainda", AC.aguardando ? bt("scs", "Registrar SCs") : "")
        + c(sp.length, "Falta preço", sp.length ? esc(sp.join(", ")) : "todas cotadas")
        + c(AC.finalizado, "Projeto finalizado", AC.finalizado ? "podem sair do quadro" : "quadro limpo", data.rows.some(r => r.stage === "finalizado") ? bt("fim", "Selecionar") : ""); };
    const topoDados = async f => { const s = filtrosDa(); data = await J("/api/samples?" + qs({ ...s, ...f })); AC = data.acoes; desenharAbas(); desenharFiltros(); $("#ap").innerHTML = "";
      if (Object.keys(s).length) metaLinha(data.totals.n, "pedido(s) de amostra"); else $("#ameta").innerHTML = ""; };
    const ckb = (attr, rotulo) => `<input type="checkbox" class="psd-ck" ${attr} aria-label="${esc(rotulo)}">`;
    const quadro = rs => `<div class="am-kb">${data.stages.map(([k, l]) => { const x = rs.filter(r => r.stage === k), cs = y => `<div class="cs">${y.map(r => cartao(r, l)).join("")}</div>`;
      if (!x.length) return `<section class="am-col vazia" data-st="${k}" aria-label="${esc(l)}, vazia"><h4>${esc(l)}</h4></section>`;
      return `<section class="am-col${k === "cotacao" ? "" : " larga"}" data-st="${k}" aria-label="${esc(l)}"><div class="am-ca">${ckb(`data-ckg="${k}"`, `Selecionar toda a etapa ${l}`)}<h4>${esc(l)}</h4><span class="r">${nf(x.length)}${k === "cotacao" ? "" : ", " + brl(soma(x))}</span></div>${k !== "cotacao" ? cs(x)
        : Object.entries(GRUPO).map(([g, [n, cor]]) => { const y = x.filter(r => grupo(r) === g); return y.length ? `<div class="am-gp"><div class="gh">${ckb(`data-ckg="cotacao:${g}"`, `Selecionar ${n}`)}<i class="${cor}"></i>${n}<span class="r">${nf(y.length)}</span></div>${cs(y)}</div>` : ""; }).join("")}</section>`; }).join("")}</div>`;
    const lista = rs => { const o = ordem(), EL = Object.fromEntries(data.stages), th = (k, l, c = "") => `<th class="${c}" ${o.k === k ? `aria-sort="${o.d > 0 ? "ascending" : "descending"}"` : ""}><button type="button" data-ord="${k}">${l}${ico("chevron-down")}</button></th>`;
      return `<div class="am-tbx"><table class="am-tb"><thead><tr><th class="cx"><span>${ckb('data-ckg="*"', "Selecionar todos")}</span></th>${th("c", "Código")}${th("ve", "Veículo")}<th class="es"><span>Posição</span></th>${th("et", "Etapa", "es")}${th("f", "Fornecedor", "es")}${th("sc", "Nº SC", "es")}${th("m", "Mês", "es")}<th class="r es"><span>Cotações</span></th>${th("pr", "Preço", "r")}</tr></thead>
        <tbody>${rs.map(r => `<tr data-id="${r.id}" tabindex="0" aria-label="${esc(codTxt(r))}. Enter abre"><td>${ckb(`data-ck="${r.id}"`, `Selecionar ${codTxt(r)}`)}</td><td>${codigo(r)}</td><td class="ve" title="${esc(r.application || "")}">${esc(r.ve)}<small>${esc(EL[r.stage] || r.stage)}</small></td><td class="es mu ve" title="${esc(r.po)}">${esc(r.po)}</td><td class="es">${esc(EL[r.stage] || r.stage)}${grupo(r) ? `<span class="mu">, ${GRUPO[grupo(r)][0].replace(/^./, x => x.toLowerCase())}</span>` : ""}</td><td class="es">${tagForn(r.supplier)}</td><td class="es">${esc(sc(r))}</td><td class="es mu">${esc(nomeMes(r.month))}</td><td class="r es mu">${r.quotes.length || ""}</td><td class="r">${preco(r) == null ? '<span class="sem">sem preço</span>' : brl(preco(r))}</td></tr>`).join("")}</tbody></table></div>`; };
    /* só troca o corpo: a vista e a ordem não buscam de novo no servidor */
    const desenharPedidos = () => { const rol = Object.fromEntries($$(".am-col", $("#abody")).map(c => [c.dataset.st, c.scrollTop]));
      $("#abody").innerHTML = data.totals.n ? (vista() ? lista : quadro)(ordenados()) : empty("Nenhum pedido de amostra com esses filtros.");
      $$(".am-col", $("#abody")).forEach(c => { c.scrollTop = rol[c.dataset.st] || 0; }); chegou.clear(); marcarSel(); dwFill($("#abody")); };
    const carregarPedidos = async () => { await topoDados(); proximas(); desenharPedidos(); };
    const carregarArquivados = async () => {
      await topoDados({ arquivados: 1 }); $("#ak").hidden = true; const EL = Object.fromEntries(data.stages);
      $("#abody").innerHTML = data.rows.length ? `<div class="am-arq"><div class="ln cb">${ckb('data-ckg="*"', "Selecionar todos")}<span>Código</span><span class="ap">Aplicação</span><span class="esc2 soc">Etapa ao arquivar</span><span class="r soc">Preço</span><span class="esc2 soc">Arquivado em</span><span></span></div>
        ${data.rows.map(r => { const p = escolhida(r), n = esc(r.perfect_code || r.sample_code || "sem código"); return `<div class="ln" data-id="${r.id}">${ckb(`data-ck="${r.id}"`, `Selecionar ${r.perfect_code || r.sample_code || "sem código"}`)}<span>${codigo(r)}</span><span class="ap" title="${esc(r.application || "")}">${esc(r.application || "")}</span><span class="esc2 soc">${esc(EL[r.stage] || r.stage)}</span><span class="r soc">${p ? brl(p.price) : "–"}</span><span class="esc2 soc">${TW.dmy(r.archived_at)}</span><span class="bt"><button type="button" class="psd-btn" data-volta="${r.id}">${ico("rotate-ccw", "sm")}Restaurar</button><button type="button" class="psd-btn" data-apaga="${r.id}" aria-label="Excluir ${n} de vez" title="Excluir de vez">${ico("trash-2", "sm")}</button></span></div>`; }).join("")}</div>`
        : empty(filtrosDa().q ? "Nenhum pedido arquivado com essa busca." : "Nada arquivado. No quadro, marque os pedidos e escolha «Arquivar».");
      marcarSel();
    };
    /* seleção: marca no lugar (sem redesenhar o quadro) e mostra a barra embaixo */
    const doGrupo = g => { const [e, s] = g.split(":"); return data.rows.filter(r => g === "*" || (r.stage === e && (!s || grupo(r) === s))).map(r => r.id); };
    const marcarSel = () => { const b = $("#abody"), arq = aba() === "arquivados";
      $$("[data-ck]", b).forEach(c => { const on = sel.has(+c.dataset.ck); c.checked = on; c.closest("[data-id]").classList.toggle("sel", on); });
      if (data) $$("[data-ckg]", b).forEach(c => { const ids = doGrupo(c.dataset.ckg), n = ids.filter(i => sel.has(i)).length; c.checked = !!n && n === ids.length; c.indeterminate = n > 0 && n < ids.length; });
      if (!sel.size) { ult = null; return TW.doca({ n: 0 }); }
      const rs = data.rows.filter(r => sel.has(r.id)).sort((x, y) => codTxt(x) < codTxt(y) ? -1 : 1), da = e => rs.filter(r => r.stage === e), limpar = () => { sel.clear(); marcarSel(); }, bt = (ac, icone, t, prim) => `<button type="button" class="psd-btn${prim ? " prim psd-dprim" : ""}" data-d="${ac}">${ico(icone, "sm")}${t}</button>`;
      if (arq) return TW.doca({ n: rs.length, aoLimpar: limpar, botoes: bt("volta", "rotate-ccw", "Restaurar", true) + bt("apaga", "trash-2", "Excluir de vez"), aoClicar: e => { const x = e.target.closest("[data-d]"); if (x) (x.dataset.d === "volta" ? restaurar : excluir)([...sel]); } });
      /* update 48: cada etapa tem a sua ação e cada ação leva só os seus; a 1ª é a principal */
      const cot = rs.filter(r => !motivo(r)), A = [[cot, "cota", "mail", "Enviar cotação", "da cotação"], [da("sc_aberta"), "chega", "package", "Marcar chegada", "da chegada"], [da("chegou"), "projeta", "drafting-compass", "Projetar agora", "do projeto"], [da("aprovado").filter(r => !r.liberado), "envia", "send", "Levar para o envio", "do envio"]].filter(a => a[0].length), fora = rs.length - A.reduce((n, a) => n + a[0].length, 0);
      TW.doca({ n: rs.length, aoLimpar: limpar, nota: !A.length ? (da("cotacao").length ? "sem preço para cotar" : "") : fora ? `${fora === 1 ? "1 fica" : `${nf(fora)} ficam`} ${A.length > 1 ? "de fora" : "fora " + A[0][4]}` : "",
        botoes: A.map(([x, ac, icone, t], i) => bt(ac, icone, t + (x.length < rs.length ? ` (${nf(x.length)})` : ""), !i)).join("") + bt("arquiva", "archive", "Arquivar", !A.length),
        aoClicar: e => { const x = e.target.closest("[data-d]"), ids = r => r.map(y => y.id); if (!x) return; ({ cota: () => cotacao(ids(cot), rs.filter(motivo)), arquiva: () => arquivar([...sel]), chega: () => chegada(ids(da("sc_aberta"))), projeta: () => projetar(ids(da("chegou")), x), envia: () => levar(ids(da("aprovado").filter(r => !r.liberado)), da("aprovado")) })[x.dataset.d](); } }); };
    /* a seleção continua depois da chegada: a mesma barra passa a oferecer «Projetar agora» */
    const chegada = async ids => { try { const n = nome(ids), r = await post("/api/samples/lote", { acao: "chegada", ids }); ids.forEach(i => chegou.add(i)); await carregarPedidos();
      const t = TW.toast(`${esc(n)} ${ids.length === 1 ? "foi" : "foram"} para «Chegou». <button type="button" data-undo class="psd-link">Desfazer</button>`, { html: true, ms: 9000 }); $("[data-undo]", t).onclick = () => { t.remove(); lote({ acao: "desfazer_chegada", itens: r.antes }); };
    } catch (e) { TW.erro(e); await recarregar(); } };
    /* update 49: aprovado o projeto, a amostra vai para «Montar lote» do fornecedor escolhido (o do pedido já vem marcado) */
    const levar = async (ids, rs) => { const fs = await J("/api/envios/fornecedores").catch(e => { TW.erro(e); return []; }); if (!fs.length) return;
      const seus = new Set(rs.map(r => r.supplier).filter(Boolean)); let f = seus.size === 1 && fs.find(x => x.fornecedor === [...seus][0]) ? [...seus][0] : fs[0].fornecedor;
      const d = Object.assign(document.createElement("dialog"), { className: "psd-confirm" }), fim = () => { d.close(); d.remove(); };
      d.innerHTML = `<form method="dialog"><div class="c-body"><span class="c-ico">${ico("send", "lg")}</span><div class="min-w-0 flex-1"><h3>Levar ${esc(nome(ids))} para o envio</h3><p>${ids.length === 1 ? "A amostra entra" : "As amostras entram"} em «Montar lote» do fornecedor.</p>
        <div class="psd-seg mt-3" role="group" aria-label="Fornecedor">${fs.map(x => `<button type="button" data-f="${esc(x.fornecedor)}" aria-pressed="${x.fornecedor === f}">${esc(x.fornecedor)}</button>`).join("")}</div></div></div>
        <div class="c-acts"><button type="button" class="psd-btn" data-r>Cancelar</button><button type="submit" class="psd-btn prim">Levar</button></div></form>`;
      d.addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) { f = b.dataset.f; $$("[data-f]", d).forEach(x => x.setAttribute("aria-pressed", x === b)); } else if (e.target === d || e.target.closest("[data-r]")) fim(); });
      d.addEventListener("cancel", e => { e.preventDefault(); fim(); });
      $("form", d).addEventListener("submit", async e => { e.preventDefault(); fim(); const n = nome(ids);
        try { const r = await post("/api/samples/lote", { acao: "envio", ids, fornecedor: f }); sel.clear(); TW.doca({ n: 0 }); await recarregar();
          const t = TW.toast(`${esc(n)} no envio da ${esc(f)}. <a class="psd-link" href="/envio?vista=montar">Montar o lote</a> <button type="button" data-undo class="psd-link">Desfazer</button>`, { html: true, ms: 9000 }); $("[data-undo]", t).onclick = () => { t.remove(); lote({ acao: "desfazer_envio", itens: r.antes }); };
        } catch (er) { TW.erro(er); await recarregar(); } });
      document.body.appendChild(d); d.showModal(); $(".prim", d).focus(); };
    /* um item abre o projeto dele (a bancada, ou a ficha do que já foi gerado); vários abrem a lista de Projetos só com eles */
    const projetar = async (ids, b) => { b.disabled = true; try { const { projetos: ps } = await post("/api/projetos/amostras", { ids }); location.href = ps.length === 1 ? urlProj(ps[0]) : `/desenhos?kind=projeto&so=${ps.map(p => p.id).join(",")}`; } catch (e) { b.disabled = false; TW.erro(e); } };
    const recarregar = () => aba() === "resumo" ? carregarResumo() : aba() === "arquivados" ? carregarArquivados() : aba() === "pedidos" ? carregarPedidos() : carregar();
    /* ação em massa: o que sai da tela some animado enquanto grava; «desfaz» recebe a resposta e desfaz pelo aviso do canto */
    const lote = async (corpo, texto, desfaz, some) => {
      try { sel.clear(); TW.doca({ n: 0 });
        if (some) corpo.ids.forEach(i => { const c = $(`#abody [data-id="${i}"]`); if (c) c.classList.add("sai"); });
        const [r] = await Promise.all([post("/api/samples/lote", corpo), new Promise(ok => setTimeout(ok, some ? 240 : 0))]); await recarregar(); if (!texto) return;
        const t = TW.toast(esc(texto) + (desfaz ? ' <button type="button" data-undo class="psd-link">Desfazer</button>' : ""), { html: true, ms: desfaz ? 9000 : undefined });
        if (desfaz) $("[data-undo]", t).onclick = () => { t.remove(); desfaz(r); };
      } catch (e) { TW.erro(e); await recarregar(); } };
    const nome = ids => { const r = ids.length === 1 && data && data.rows.find(x => x.id === ids[0]); return r ? r.perfect_code || r.sample_code || "Pedido" : plural(ids.length, "pedido", "pedidos"); };
    const arquivar = (ids, quieto) => lote({ acao: "arquivar", ids }, quieto ? "" : `${nome(ids)} ${ids.length === 1 ? "arquivado" : "arquivados"}.`, () => { ids.forEach(i => chegou.add(i)); restaurar(ids, true); }, true);
    const restaurar = (ids, quieto) => lote({ acao: "restaurar", ids }, quieto ? "" : `${nome(ids)} ${ids.length === 1 ? "voltou" : "voltaram"} para os pedidos, na mesma etapa.`, () => arquivar(ids, true), aba() === "arquivados");
    const excluir = async ids => { const n = nome(ids); if (!await TW.confirmar({ titulo: `Excluir ${n} de vez?`, texto: ids.length === 1 ? "O pedido e as cotações saem do banco." : "Os pedidos e as cotações saem do banco.", nota: "Não dá para desfazer.", botao: "Excluir de vez", perigo: true })) return;
      lote({ acao: "excluir", ids }, ids.length === 1 ? `${n} excluído.` : `${n} excluídos.`, null, true); };
    const mudarEtapa = async (id, st) => { const r = data.rows.find(x => x.id == id); if (!r || !st || r.stage === st) return false;
      try { await post("/api/samples", { ...r, stage: st }); chegou.add(r.id); await carregarPedidos(); TW.toast(`${r.perfect_code || "Pedido"} foi para «${(data.stages.find(s => s[0] === st) || [, st])[1]}».`); return true; } catch (er) { PSDTW.erro(er); return false; } };

    /* ---------- cotação para o Douglas: painel → planilha → rascunho no Gmail → «Enviou ao Douglas?» ---------- */
    const pessoa = m => `<span title="${esc(m)}">${esc(m.split("@")[0].split(".").map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(" "))}</span>`;
    /* ids = só os selecionados (fora = os que ficaram de fora, com o motivo); sem ids = todos os que ainda não foram */
    async function cotacao(ids, fora = []) {
      let c; try { c = await J("/api/samples/cotacao" + (ids ? "?ids=" + ids.join(",") : "")); } catch (e) { return TW.erro(e); }
      fecharDocaCot(); volta = document.activeElement; limparPainel(true);
      const ap = r => `<span class="ap" title="${esc(r.application || "")}">${esc(r.application || "")}</span>`;
      const fica = (cod, r, por) => `<div class="am-it fora"><span></span><b>${esc(cod || "sem código")}</b>${ap(r)}<span class="r">${por}</span></div>`;
      pl.innerHTML = `<header><h3 id="am-plt">Cotação para o Douglas</h3><button type="button" class="psd-btn x" data-fx aria-label="Fechar">${ico("x", "sm")}</button></header><div class="corpo">
        <fieldset><legend>Itens da planilha</legend><div>${c.itens.map(r => r.preco != null ? `<label class="am-it"><input type="checkbox" class="psd-ck" value="${r.id}" checked><b>${esc(r.code || "sem código")}</b>${ap(r)}<span class="r">${r.quoted_at ? `<small title="Enviada em ${diaMes(r.quoted_at)}">reenvio</small>` : ""}${brl(r.preco)}</span></label>`
          : fica(r.code, r, "sem preço")).join("")}${fora.map(r => fica(codTxt(r), r, motivo(r))).join("")}</div></fieldset>
        <fieldset><legend>E-mail</legend><p class="am-ass">${esc(c.assunto)}</p><div class="am-pq"><span title="${esc(c.para)}"><b>Para</b> ${esc(c.para_nome)}</span></div><div class="am-pq"><span><b>Cc</b></span>${c.cc.map(pessoa).join("")}</div>
          <textarea rows="12" aria-label="Texto do e-mail">${esc(c.corpo)}</textarea></fieldset>
        <fieldset class="fim"><legend>Planilha</legend><div class="am-pq"><span>${ico("file-spreadsheet", "sm")} ${esc(c.arquivo)}</span></div></fieldset></div>
        <footer><span class="am-ptot"></span><span class="sp"></span><button type="button" class="psd-btn" data-fx>Cancelar</button><button type="submit" class="psd-btn prim">${ico("file-spreadsheet", "sm")}Gerar planilha</button></footer>`;
      const conta = () => { const ids = $$(".am-it input:checked", pl).map(i => +i.value), v = c.itens.filter(r => ids.includes(r.id)).reduce((a, r) => a + r.preco, 0); $(".am-ptot", pl).textContent = `${plural(ids.length, "item", "itens")}, ${brl(v)}`; $("[type=submit]", pl).disabled = !ids.length; return ids; };
      conta(); pl.onchange = conta; pl.onclick = e => { if (e.target.closest("[data-fx]")) fechar(); };
      pl.onsubmit = async e => { e.preventDefault(); const ids = conta(), corpo = $(".corpo", pl), rod = $("footer", pl); corpo.hidden = rod.hidden = true; if (!ids.length) return;
        corpo.insertAdjacentHTML("beforebegin", `<div class="am-gera" role="status"><b>Montando a planilha…</b><i></i><span>${$(".am-ptot", pl).textContent}</span></div>`);
        try { const [r] = await Promise.all([post("/api/samples/cotacao", { ids, corpo: $("textarea", pl).value }), new Promise(ok => setTimeout(ok, 1150))]); volta = null; fechar(); sel.clear(); marcarSel(); docaCotacao(r, ids); }
        catch (er) { $(".am-gera", pl).remove(); corpo.hidden = rod.hidden = false; TW.erro(er); } };
      mostrar($(".corpo input", pl));
    }
    const fecharDocaCot = () => { if (docaCot) { docaCot.remove(); docaCot = null; document.body.classList.remove("psd-com-doca"); } };
    const pastaCot = async quieto => { try { await post("/api/samples/cotacao/pasta", {}); } catch (e) { if (!quieto) TW.erro(e); } };
    /* a mesma barra da ECO: rascunho e pasta abrem juntos (o anexo é arrastado) e depois a pergunta se já enviou */
    function docaCotacao(r, ids) {
      fecharDocaCot(); const el = docaCot = Object.assign(document.createElement("div"), { className: "psd-doca psd-eco-doca" }); el.setAttribute("role", "region");
      const vai = p => { el.setAttribute("aria-label", p === 1 ? "Planilha pronta" : "Enviou ao Douglas?");
        el.innerHTML = p === 1 ? TW.docaHTML({ n: nf(r.n), q: "Planilha pronta", inf: esc(r.arquivo), fecha: "data-dfecha", x: "Fechar", botoes: `<button type="button" class="psd-btn" data-dpasta>${ico("folder-open", "sm")}Pasta</button><button type="button" class="psd-btn prim psd-dprim" data-dgmail>${ico("mail", "sm")}Abrir rascunho no Gmail</button>` })
          : TW.docaHTML({ q: "Enviou ao Douglas?", inf: `${plural(r.n, "item vai", "itens vão")} para «Aguardando SC»`, fecha: "data-dfecha", x: "Agora não", botoes: `<button type="button" class="psd-btn prim psd-dprim" data-denviada>${ico("check", "sm")}Marcar enviada</button>` });
        $(".prim", el).focus(); };
      el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
        if (b.hasAttribute("data-dfecha")) return fecharDocaCot(); if (b.hasAttribute("data-dpasta")) return pastaCot();
        if (b.hasAttribute("data-dgmail")) { window.open(r.gmail, "_blank", "noopener"); pastaCot(true); return vai(2); }
        if (b.hasAttribute("data-denviada")) { fecharDocaCot(); lote({ acao: "enviada", ids }, `${plural(ids.length, "item marcado como enviado", "itens marcados como enviados")} ao Douglas.`, r => lote({ acao: "desfazer_enviada", itens: r.antes })); } });
      el.addEventListener("keydown", e => { if (e.key === "Escape") fecharDocaCot(); });
      document.body.appendChild(el); document.body.classList.add("psd-com-doca"); vai(1);
    }

    /* ---------- registrar as SCs: na ordem da planilha enviada; colar a coluna inteira preenche de cima para baixo ---------- */
    async function scs() {
      let w; try { w = (await J("/api/samples?stage=cotacao")).rows.filter(r => r.quoted_at); } catch (e) { return TW.erro(e); }
      const cod = r => String(r.perfect_code || "").trim().toUpperCase(), ordem = r => r.quoted_at + cod(r); w.sort((a, b) => ordem(a) < ordem(b) ? -1 : 1);
      fecharDocaCot(); volta = document.activeElement; limparPainel(true);
      pl.innerHTML = `<header><h3 id="am-plt">Registrar as SCs</h3><button type="button" class="psd-btn x" data-fx aria-label="Fechar">${ico("x", "sm")}</button></header><div class="corpo"><fieldset class="fim"><legend>Digite o Nº ou cole a coluna da planilha do Douglas no primeiro campo</legend><div>${w.map((r, i) => `<div class="am-it sc"><b>${esc(cod(r))}</b><span class="ap" title="${esc(r.application || "")}">${esc(r.application || "")}</span><input data-sc="${i}" placeholder="Nº SC" autocomplete="off" aria-label="Nº SC de ${esc(cod(r))}"></div>`).join("")}</div></fieldset></div>
        <footer><span class="text-sm text-mute" data-scn></span><span class="sp"></span><button type="button" class="psd-btn" data-fx>Cancelar</button><button type="submit" class="psd-btn prim">Mover para SC aberta</button></footer>`;
      const cs = $$("[data-sc]", pl), conta = () => { const n = cs.filter(c => c.value.trim()).length; $("[data-scn]", pl).textContent = `${n} de ${w.length} preenchidas`; $("[type=submit]", pl).disabled = !n; };
      conta(); pl.oninput = conta; pl.onclick = e => { if (e.target.closest("[data-fx]")) fechar(); };
      /* linha em branco na coluna = item sem SC: a posição é mantida */
      pl.onpaste = e => { const i = cs.indexOf(e.target), ls = e.clipboardData.getData("text").replace(/\r/g, "").replace(/\n+$/, "").split("\n"); if (i < 0 || ls.length < 2) return;
        e.preventDefault(); ls.forEach((l, k) => { const v = l.split("\t").pop().trim(); if (cs[i + k]) cs[i + k].value = v === "-" ? "" : v; }); conta(); };
      pl.onsubmit = e => { e.preventDefault(); const itens = w.map((r, i) => ({ id: r.id, sc: cs[i].value.trim() })).filter(x => x.sc); if (!itens.length) return;
        itens.forEach(x => chegou.add(x.id)); volta = null; fechar(); lote({ acao: "sc", itens }, `${plural(itens.length, "item foi", "itens foram")} para «SC aberta».`, r => lote({ acao: "desfazer_sc", itens: r.antes })); };
      mostrar(cs[0]);
    }

    /* ---------- Resumo: o que foi comprado (com os arquivados); clicar numa linha filtra todos os blocos ---------- */
    const DIM = { loja: r => r.loja.k, mk: r => r.mk, forn: r => r.forn, mes: r => r.mes }, dim = (k, r) => DIM[k](r) || "-", ILO = { ml: "shopping-cart", wa: "message-circle", site: "external-link", sem: "minus" }, CORF = { ZS: "--chart-1", "E-WIN": "--chart-6", XGM: "--chart-5" };
    const rotulo = (k, v) => { if (k === "loja") { const r = R && R.rows.find(x => x.loja.k === v); return r ? r.loja.n : v; } if (k === "mes") { const m = R && R.meses.find(x => (x.k || "-") === v); return m ? m.l : v; } return v !== "-" ? v : k === "mk" ? "Sem aplicação" : "Sem fornecedor"; };
    const passa = (r, menos) => { const s = filtrosDa(), t = (s.q || "").toUpperCase().split(/\s+/).filter(Boolean), tx = [r.code, r.application, r.loja.n, r.loja.num, r.sc].join(" ").toUpperCase(); return t.every(x => tx.includes(x)) && Object.keys(DIM).every(k => k === menos || !s[k] || dim(k, r) === s[k]); };
    const somaR = rs => rs.reduce((a, r) => a + r.preco, 0), agrupa = (rs, k) => { const o = new Map(); rs.forEach(r => { const c = dim(k, r), g = o.get(c) || { k: c, n: 0, v: 0, loja: r.loja }; g.n++; g.v += r.preco; o.set(c, g); }); return [...o.values()].sort((a, b) => b.v - a.v); };
    const carregarResumo = async () => { R = await J("/api/samples/compras"); AC = R.acoes; desenharAbas(); resumo(); };
    const resumo = () => { const s = filtrosDa(), comp = R.rows.filter(r => r.comprada), C = comp.filter(r => passa(r)), cot = R.rows.filter(r => !r.comprada && passa(r)), tot = somaR(C), eco = C.filter(r => r.cotacoes > 1), cod = r => r.product_id ? PSD.fcod(r.product_id, r.code) : `<b>${esc(r.code || "sem código")}</b>`;
      desenharFiltros(); $("#ameta").innerHTML = "";
      $("#ak").className = "grid grid-cols-2 gap-4 lg:grid-cols-4"; $("#ak").hidden = false;
      $("#ak").innerHTML = kpi("Comprado", brl(tot), plural(C.length, "amostra", "amostras")) + kpi("Preço médio", C.length ? brl(tot / C.length) : "–", "por amostra") + kpi("Economia ao comparar", brl(eco.reduce((a, r) => a + r.maior - r.preco, 0)), `frente ao maior preço, em ${plural(eco.length, "item", "itens")}`) + kpi("Ainda em cotação", brl(somaR(cot)), plural(cot.length, "item com preço", "itens com preço"));
      if (!C.length && !cot.length) { $("#abody").innerHTML = empty("Nenhuma compra com esses filtros."); return; }
      const linhas = (k, max) => { const g = agrupa(comp.filter(r => passa(r, k)), k), t = g.reduce((a, x) => a + x.v, 0) || 1, mx = g.length ? g[0].v : 1; if (k === "mes") g.sort((a, b) => R.meses.findIndex(m => (m.k || "-") === a.k) - R.meses.findIndex(m => (m.k || "-") === b.k));
        return g.length ? g.slice(0, max || g.length).map(x => { const n = rotulo(k, x.k), wa = k === "loja" && x.loja.t === "wa", ed = wa && editando === x.k, cor = k === "forn" && CORF[x.k];
          return `<div class="l${s[k] === x.k ? " on" : s[k] ? " ap" : ""}${x.k === "-" || x.k === "sem" ? " cz" : ""}">${ed ? "" : `<button type="button" class="fi" data-fr="${k}" data-v="${esc(x.k)}" aria-pressed="${s[k] === x.k}" aria-label="Filtrar por ${esc(n)}, ${brl(x.v)}"></button>`}<span class="no">${k === "loja" ? ico(ILO[x.loja.t], "sm") : ""}${ed ? `<span class="am-ed"><input value="${esc(n === x.loja.num ? "" : n)}" placeholder="Nome da loja de ${esc(x.loja.num)}" aria-label="Nome da loja de ${esc(x.loja.num)}" maxlength="60"><button type="button" class="psd-btn sm prim" data-salva>Salvar</button></span>` : `<b title="${esc(wa ? `${n}, ${x.loja.num}` : n)}">${esc(n)}</b><small>${plural(x.n, "item", "itens")}</small>${wa ? `<button type="button" class="dn" data-dn="${esc(x.k)}">${n === x.loja.num ? "Dar nome" : "Mudar nome"}</button>` : ""}`}</span><span class="vl">${brl(x.v)}</span><span class="pc">${nf(100 * x.v / t)}%</span><span class="ba"><i style="width:${100 * x.v / mx}%${cor ? `;background:var(${cor})` : ""}"></i></span></div>`; }).join("") : '<p class="text-sm text-mute px-2.5">Nenhuma compra com esses filtros.</p>'; };
      const canal = { wa: 0, ml: 0, site: 0, sem: 0 }; comp.filter(r => passa(r, "loja")).forEach(r => { canal[r.loja.t] += r.preco; });
      const L = [...C].sort((a, b) => b.preco - a.preco), caros = [...C, ...cot].filter(r => r.menor < r.preco).sort((a, b) => (b.preco - b.menor) - (a.preco - a.menor)), nMk = agrupa(comp.filter(r => passa(r, "mk")), "mk").length;
      const pn = (t, r, corpo) => `<section class="am-pn"><div class="ti"><h3>${t}</h3>${r ? `<span class="r">${r}</span>` : ""}</div>${corpo}</section>`, rol = ($(".am-lks") || {}).scrollTop || 0;
      $("#abody").innerHTML = `<div class="flex flex-col gap-5"><div class="am-re2">${pn("Onde compramos", "", `<div id="aseg" class="mb-3.5"></div><div class="am-rk">${linhas("loja")}</div>`)}
        ${pn(s.loja ? "Compras em " + esc(rotulo("loja", s.loja)) : "Links das compras", `${plural(L.length, "item", "itens")}, do maior preço`, `<div class="am-lks">${L.map(r => { const t = r.loja.t === "wa" ? "Abrir a conversa" : "Abrir o anúncio"; return `<div class="l"><span>${cod(r)}</span><div class="d"><span title="${esc(r.application || "")}">${esc(r.ve || "sem aplicação")}</span><small>${esc(r.loja.n)}${r.sc ? ", SC " + esc(r.sc) : ""}${r.arquivada ? ", arquivada" : ""}</small></div><span class="v">${brl(r.preco)}</span>${r.loja.u ? `<a class="ir" href="${esc(r.loja.u)}" target="_blank" rel="noopener" aria-label="${t} de ${esc(r.code || "")}" title="${t}">${ico(ILO[r.loja.t === "wa" ? "wa" : "site"], "sm")}</a>` : "<span></span>"}</div>`; }).join("")}</div>`)}</div>
        <div class="am-re3">${pn("Por montadora", "", `<div class="am-rk">${linhas("mk", todasMk ? 0 : 8)}</div>${nMk > 8 ? `<button type="button" class="psd-btn sm mt-2.5" data-tmk>${todasMk ? "Mostrar menos" : `Ver as ${nf(nMk)}`}</button>` : ""}`)}${pn("Por fornecedor da amostra", "", `<div class="am-rk">${linhas("forn")}</div>`)}${pn("Por mês da compra", "", `<div class="am-rk">${linhas("mes")}</div>`)}</div>
        ${caros.length ? pn("Escolhida mais cara que outra cotação", plural(caros.length, "item para conferir", "itens para conferir"), `<div class="am-cf">${caros.map(r => `<div class="l"><span>${cod(r)}</span><span>${esc(r.ve)}<small>${esc(r.po)}</small></span><span><b>${brl(r.preco)}</b><small>escolhida, ${esc(r.loja.n)}</small></span><span><b>${brl(r.menor)}</b><small>a menor, ${esc(r.menor_loja)}</small></span><span class="df"><b>+ ${brl(r.preco - r.menor)}</b></span></div>`).join("")}</div>`) : ""}</div>`;
      TW.segmentos($("#aseg"), [["WhatsApp", "wa", 1], ["Mercado Livre", "ml", 2], ["Outros sites", "site", 3], ["Sem link", "sem", 7]].map(([l, k, c]) => ({ l, v: canal[k], cor: `--chart-${c}`, txt: brl(canal[k]) })));
      if ($(".am-lks")) $(".am-lks").scrollTop = rol; const i = $(".am-ed input"); if (i) i.focus(); };
    const salvarNome = async () => { const i = $(".am-ed input"), numero = editando; if (!i) return; editando = null;
      try { const r = await post("/api/samples/loja", { numero, nome: i.value }); await carregarResumo(); TW.toast(r.nome ? `«${r.nome}» vale para todos os pedidos desse contato.` : "O contato voltou a aparecer pelo número."); } catch (e) { editando = numero; TW.erro(e); } };
    const cliqueResumo = e => { const f = e.target.closest("[data-fr]"), d = e.target.closest("[data-dn]");
      if (e.target.closest("[data-salva]")) return salvarNome();
      if (e.target.closest("[data-tmk]")) { todasMk = !todasMk; resumo(); return $("[data-tmk]").focus(); }
      if (d) { editando = d.dataset.dn; return resumo(); }
      if (f) { const { fr, v } = f.dataset; F.set({ [fr]: filtrosDa()[fr] === v ? "" : v }); resumo(); const n = $$(`[data-fr="${fr}"]`, $("#abody")).find(x => x.dataset.v === v); if (n) n.focus(); } };

    const carregar = async () => {
      $("#abody").innerHTML = PSDTW.carregando("Carregando amostras…"); $("#ap").innerHTML = "";
      sel.clear(); marcarSel(); try { await (aba() === "resumo" ? carregarResumo() : aba() === "pendentes" ? carregarPendentes() : aba() === "arquivados" ? carregarArquivados() : carregarPedidos()); } catch (e) { $("#abody").innerHTML = notice(esc(e.message), "red"); }
    };
    const aplicar = (logo = false) => { pg = 1; clearTimeout(timer); if (aba() === "resumo" && R) return resumo(); timer = setTimeout(carregar, logo ? 0 : 300); };
    const trocarAba = t => { F.set({ tab: t === "pendentes" ? "" : t }); pg = 1; data = R = editando = null; fecharDocaCot(); $("#ak").innerHTML = $("#ameta").innerHTML = ""; desenharAbas(); desenharFiltros(); carregar(); };

    $("#atab").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b && b.dataset.tab !== aba()) trocarAba(b.dataset.tab); });
    const reordenar = o => { F.set({ ord: o === "c" ? "" : o }); desenharAbas(); desenharPedidos(); };
    $("#avis").addEventListener("click", e => { const b = e.target.closest("[data-vis]"); if (!b || !data) return; F.set({ vista: b.dataset.vis }); desenharAbas(); desenharPedidos(); $(`#avis [data-vis="${b.dataset.vis}"]`).focus(); });
    $("#avis").addEventListener("change", e => { if (data) { reordenar(e.target.value); $("#aord").focus(); } });
    TW.ligarBarra($("#af"), { set: (k, v) => { F.set({ [k]: v }); desenharFiltros(); aplicar(true); }, busca: t => { F.set({ q: t }); aplicar(true); },
      limpar: () => { F.set(Object.fromEntries(ABA[aba()].map(k => [k, ""]))); desenharFiltros(); aplicar(true); } });
    $("#af").addEventListener("click", e => { if (e.target.closest("#anew")) form({ stage: "cotacao", quotes: [{ price: "", link: "", chosen: 1 }] }); });
    $("#ap").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b && !b.disabled) { pg = +b.dataset.p; carregar(); scrollTo(0, 0); } });
    const body = $("#abody");
    body.addEventListener("click", e => {
      const bp = e.target.closest("[data-bp]"), np = e.target.closest("[data-np]"), card = e.target.closest(".am-card, .am-tb tr[data-id]"), cx = e.target.closest(".psd-ck"), od = e.target.closest("[data-ord]");
      if (aba() === "resumo") return cliqueResumo(e);
      if (cx) return marcarCaixa(cx, e.shiftKey);
      if (od) { const k = od.dataset.ord, o = ordem(); reordenar(o.k === k ? (o.d > 0 ? "-" : "") + k : k === "pr" ? "-pr" : k); return $(`[data-ord="${k}"]`, body).focus(); }
      if (bp) menorPreco(+bp.dataset.bp, bp);
      if (np) { const r = rows[+np.dataset.np], q = r._best ? [{ price: r._best.price, link: r._best.url, chosen: 1 }] : [{ price: "", link: "", chosen: 1 }];
        form({ autoSearch: false, stage: "cotacao", perfect_code: r.code, quotes: q, notes: r.cross.length ? "Referência cruzada: " + r.cross.slice(0, 8).map(c => (c.brand || "") + " " + c.code).join(", ") : "" }); }
      const v = e.target.closest("[data-volta]"), x = e.target.closest("[data-apaga]");
      if (v) return restaurar([+v.dataset.volta]); if (x) return excluir([+x.dataset.apaga]);
      if (card && !e.target.closest("a")) form(data.rows.find(x => x.id == card.dataset.id));      /* o código abre a ficha; o resto do cartão, o pedido */
    });
    /* cartão, grupo, etapa inteira ou todos; Shift marca o intervalo desde a última caixa, na ordem da tela */
    const marcarCaixa = (c, shift) => { fecharDocaCot(); const por = ids => ids.forEach(i => c.checked ? sel.add(i) : sel.delete(i));
      if (c.dataset.ckg) { ult = null; por(doGrupo(c.dataset.ckg)); return marcarSel(); }
      const id = +c.dataset.ck, seq = $$("[data-ck]", body).map(x => +x.dataset.ck), i = seq.indexOf(ult), j = seq.indexOf(id);
      por(shift && i >= 0 ? seq.slice(Math.min(i, j), Math.max(i, j) + 1) : [id]); marcarSel(); ult = id; };
    $("#ak").addEventListener("click", e => { const b = e.target.closest("[data-ac]"); if (!b) return;
      if (b.dataset.ac === "cotar") cotacao(); if (b.dataset.ac === "scs") scs();
      if (b.dataset.ac === "fim") { fecharDocaCot(); data.rows.filter(r => r.stage === "finalizado").forEach(r => sel.add(r.id)); marcarSel(); } });
    body.addEventListener("keydown", async e => {
      if (e.target.closest(".am-ed")) { if (e.key === "Enter") { e.preventDefault(); salvarNome(); } if (e.key === "Escape") { e.preventDefault(); editando = null; resumo(); } return; }
      const card = e.target.closest(".am-card, .am-tb tr[data-id]"); if (!card || e.target !== card) return;
      const r = data.rows.find(x => x.id == card.dataset.id), ks = data.stages.map(s => s[0]), i = ks.indexOf(r.stage);
      if (e.key === "Enter") { e.preventDefault(); form(r); return; }
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d || !ks[i + d] || !card.matches(".am-card")) return;
      e.preventDefault(); if (await mudarEtapa(r.id, ks[i + d])) { const c = $(`.am-card[data-id="${r.id}"]`); if (c) c.focus(); }
    });
    body.addEventListener("dragstart", e => { const c = e.target.closest(".am-card"); if (!c) return; arrasto = c.dataset.id; c.classList.add("arrasta"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", arrasto); });
    body.addEventListener("dragend", () => { arrasto = null; $$(".am-card.arrasta", body).forEach(c => c.classList.remove("arrasta")); $$(".am-col.sobre", body).forEach(c => c.classList.remove("sobre")); });
    body.addEventListener("dragover", e => { const col = e.target.closest(".am-col"); if (!col || arrasto == null) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; $$(".am-col", body).forEach(c => c.classList.toggle("sobre", c === col)); });
    body.addEventListener("drop", e => { const col = e.target.closest(".am-col"); if (!col || arrasto == null) return; e.preventDefault(); const id = arrasto; arrasto = null; col.classList.remove("sobre"); mudarEtapa(id, col.dataset.st); });

    /* ---------- painel lateral do pedido (substitui o diálogo antigo; todos os campos e comportamentos mantidos) ---------- */
    const velho = document.getElementById("am-pl"); if (velho) velho.remove(); const velhoF = document.getElementById("am-plf"); if (velhoF) velhoF.remove();
    document.body.insertAdjacentHTML("beforeend", '<div id="am-plf" class="am-plfundo"></div><form id="am-pl" class="am-pl" role="dialog" aria-modal="true" aria-labelledby="am-plt" aria-hidden="true" autocomplete="off"></form>');
    const pl = $("#am-pl"), fundo = $("#am-plf"); let volta = null;
    const limparPainel = largo => { $$(".psd-toast").forEach(x => x.remove()); pl.classList.toggle("lgx", !!largo); pl.onclick = pl.onsubmit = pl.onchange = pl.oninput = pl.onpaste = null; };     /* o aviso do canto cobriria os botões do rodapé */
    const mostrar = foco => { pl.setAttribute("aria-hidden", "false"); fundo.classList.add("on"); setTimeout(() => pl.classList.add("on"), 16); setTimeout(() => foco && foco.focus(), 60); };
    const fechar = () => { pl.classList.remove("on"); fundo.classList.remove("on"); pl.setAttribute("aria-hidden", "true"); setTimeout(() => { if (!pl.classList.contains("on")) pl.innerHTML = ""; }, 300); if (volta && volta.isConnected) volta.focus(); };
    fundo.onclick = fechar; pl.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); fechar(); } });

    async function form(o) {
      const md = await meta(); volta = document.activeElement; limparPainel(false);
      const q = (o.quotes && o.quotes.length) ? o.quotes : [{ price: "", link: "", chosen: 1 }];
      const fld = (n, l, ex = "", cls = "") => `<label class="${cls}">${l}<input name="${n}" value="${esc(o[n] ?? "")}" ${ex}></label>`;
      const sel = (n, l, opts, cur) => `<label>${l}<select name="${n}">${opts.map(([k, t]) => `<option value="${esc(k)}" ${String(cur ?? "") === String(k) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
      const chk = (n, l) => `<label class="ck"><input type="checkbox" name="${n}" ${o[n] ? "checked" : ""}> ${l}</label>`;
      pl.innerHTML = `<header>${o.perfect_code ? (o.product_id ? PSD.fcod(o.product_id, o.perfect_code) : `<b>${esc(o.perfect_code)}</b>`) : ""}<h3 id="am-plt">${o.id ? "Pedido de amostra" : "Nova amostra"}</h3><button type="button" class="psd-btn x" data-fx aria-label="Fechar">${ico("x", "sm")}</button></header>
        <div class="corpo">
          <fieldset><legend>Item</legend><div class="gr">${fld("perfect_code", "Código PERFECT", 'list="pl" autocomplete="off"')}<datalist id="pl"></datalist>
            ${sel("side", "Lado", [["", "—"], ["direito", "Direito (LD)"], ["esquerdo", "Esquerdo (LE)"], ["ambos", "Ambos (LD/LE)"]], o.side || "")}
            <label class="lg">Aplicação<input name="application" value="${esc(o.application ?? "")}" list="al" autocomplete="off"><small class="dica" id="am-hint"></small></label><datalist id="al"></datalist></div>
            <div id="xref"></div><div id="xproj" data-dwblock="" data-dwkind="projeto"></div></fieldset>
          <fieldset><legend>Pedido</legend><div class="gr">${sel("stage", "Etapa", md.stages, o.stage)}${fld("supplier", "Fornecedor", 'list="sl"')}<datalist id="sl">${md.suppliers.map(s => `<option value="${esc(s)}">`).join("")}</datalist>
            ${fld("sc_number", "Nº SC")}${fld("month", "Mês")}${fld("sample_code", "Código da amostra")}${fld("ship_code", "Código de envio")}</div>
            <div class="cks">${chk("to_send", "Enviar")}${chk("pending_supplier", "Pendente fornecedor")}</div></fieldset>
          <fieldset><legend>Cotações</legend><div id="qs"></div>
            <div class="cks"><button type="button" class="psd-btn" id="aq2">${ico("plus", "sm")}Cotação</button></div><div id="psearch"></div></fieldset>
          <fieldset><legend>Envio e peso</legend><div class="gr">${fld("tracking", "Cód. rastreio")}${fld("credit_note", "Credit note")}${fld("net_weight", "Peso líquido (kg)", 'inputmode="decimal"')}${fld("gross_weight", "Peso bruto (kg)", 'inputmode="decimal"')}</div></fieldset>
          <fieldset class="fim"><legend>Observações</legend><textarea name="notes" rows="3" aria-label="Observações">${esc(o.notes || "")}</textarea></fieldset></div>
        <footer>${o.id ? `<button type="button" class="psd-btn" id="del">${ico("archive", "sm")}Arquivar</button>` : ""}<span class="sp"></span><button type="button" class="psd-btn" data-fx>Cancelar</button><button type="submit" class="psd-btn prim">Salvar pedido</button></footer>`;
      const qrow = x => `<div class="am-cot"><input class="qp" placeholder="Preço" aria-label="Preço" inputmode="decimal" value="${esc(x.price ?? "")}"><input class="ql" placeholder="Link ou contato" aria-label="Link ou contato" value="${esc(x.link || "")}"><button type="button" class="esc" aria-pressed="${!!x.chosen}">${x.chosen ? "Escolhida" : "Escolher"}</button><button type="button" class="psd-btn" data-rq aria-label="Tirar esta cotação">${ico("trash-2", "sm")}</button></div>`;
      const marcar = b => $$(".am-cot .esc", pl).forEach(x => { const on = x === b; x.setAttribute("aria-pressed", on); x.textContent = on ? "Escolhida" : "Escolher"; });
      $("#qs", pl).innerHTML = q.map(qrow).join("");
      $("#aq2", pl).onclick = () => $("#qs", pl).insertAdjacentHTML("beforeend", qrow({ price: "", link: "", chosen: 0 }));
      $("#qs", pl).onclick = e => { if (e.target.closest("[data-rq]")) e.target.closest(".am-cot").remove(); const b = e.target.closest(".esc"); if (b) marcar(b); };
      /* Ao preencher o código PERFECT: "D-" + código no código de envio, e aplicação/lado importados de Desenvolvimento (ou do catálogo). */
      const addQuote = r => { $$(".am-cot", pl).forEach(x => { if (!$(".qp", x).value && !$(".ql", x).value) x.remove(); }); $("#qs", pl).insertAdjacentHTML("beforeend", qrow({ price: r.price, link: r.url, chosen: 1 })); marcar($$(".am-cot .esc", pl).pop()); };
      const ps = NEW.priceSearch($("#psearch", pl), { refs: [], onUse: addQuote }); let autoDone = false;
      const pc = $("[name=perfect_code]", pl), ship = $("[name=ship_code]", pl), ap = $("[name=application]", pl), sd = $("[name=side]", pl), hint = $("#am-hint", pl);
      let auto = { ship: o.ship_code || "", app: o.application || "", side: o.side || "" }, seq = 0;   /* só sobrescreve o que ainda é automático (ou vazio) */
      const setIf = (el, key, val) => { if (val != null && (!el.value || el.value === auto[key])) { el.value = val; auto[key] = val; } };
      const fill = async () => {
        const code = pc.value.trim().toUpperCase().replace(/^D-/, ""), my = ++seq;
        if (!code) return;
        setIf(ship, "ship", "D-" + code);                     /* imediato, sem esperar o servidor */
        if (code.length < 4) return;
        try {
          const d = await J("/api/samples/prefill?code=" + encodeURIComponent(code)); if (my !== seq) return;
          $("#al", pl).innerHTML = d.options.map(x => `<option value="${esc(x.text)}">${esc(x.source)}</option>`).join("");
          setIf(ap, "app", d.application); setIf(sd, "side", d.side);
          const com = (d.cross || []).filter(c => c.brand && !["OEM", "PERFECT"].includes(c.brand)), oth = (d.cross || []).filter(c => !com.includes(c)); ps.setRefs([...com, ...oth].map(c => ({ brand: c.brand, code: c.code })));
          if (o.autoSearch && !autoDone) { autoDone = true; ps.search(); }
          const xp = $("#xproj", pl); xp.dataset.dwblock = d.code || code; xp.innerHTML = ""; dwBlocks(pl);   /* Projeto PERFECT do item */
          $("#xref", pl).innerHTML = (d.problem ? `<div class="notice">${esc(d.problem)}</div>` : "") + (d.pending && d.pending.length ? `<div class="notice">Este código está <b>pendente de compra</b> em ${d.pending.map(x => x === "DESENVOLVIMENTO" ? "Desenvolvimento" : "Redesenvolvimento").join(" e ")}${d.state === "sem" ? " e ainda <b>não tem pedido de amostra</b>" : d.state === "andamento" ? " (já há pedido em andamento)" : " (já foi comprado)"}.</div>` : "")
            + (d.cross && d.cross.length ? `<div class="xref"><b>Referência cruzada, o que cotar:</b> ${d.cross.map(c => `<span class="xchip"><b>${esc(c.brand || "")}</b> ${esc(c.code)}</span>`).join("")}</div>` : "");
          hint.textContent = d.application ? `Aplicação importada de ${d.source === "Catálogo" ? "Catálogo" : "Desenvolvimento"}${d.options.length > 1 ? ` (${d.options.length} opções na lista)` : ""}.` : (d.in_catalog ? "Sem aplicação cadastrada para este código." : "Código não encontrado em Desenvolvimento nem no catálogo.");
        } catch (e) { hint.textContent = ""; }
      };
      let tt; pc.addEventListener("input", async () => {
        clearTimeout(tt); tt = setTimeout(fill, 200);
        if (pc.value.length < 3) return; const d = await J("/api/samples/codes?q=" + encodeURIComponent(pc.value)); /* só códigos PERFECT em desenvolvimento */ $("#pl", pl).innerHTML = d.rows.map(r => `<option value="${esc(r.perfect_code)}">${esc(r.description || "")}</option>`).join(""); });
      pc.addEventListener("change", fill); if (o.perfect_code) fill();
      pl.onclick = e => { if (e.target.closest("[data-fx]")) fechar(); };
      pl.onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(pl));
        const body = { ...v, id: o.id, to_send: !!v.to_send, pending_supplier: !!v.pending_supplier, quotes: $$(".am-cot", pl).map(r => ({ price: $(".qp", r).value, link: $(".ql", r).value, chosen: $(".esc", r).getAttribute("aria-pressed") === "true" })) };
        try { const salvo = await post("/api/samples", body); PSDTW.toast(`Pedido de amostra ${v.perfect_code || v.sample_code || ""} ${o.id ? "atualizado" : "incluído"}.`); volta = null; fechar(); if (aba() === "pedidos") { if (!o.id || o.stage !== v.stage) chegou.add(o.id || salvo.id); await carregarPedidos(); } else { data = null; nPend = null; carregar(); } } catch (er) { PSDTW.erro(er); } };
      const del = $("#del", pl); if (del) del.onclick = () => { volta = null; fechar(); arquivar([o.id]); };
      mostrar(pc);
    }

    desenharAbas(); desenharFiltros(); await carregar();
  }
  PSD.tela("amostras", () => amostras().catch(fail));
})();
