/* Tela · Compra de amostras (update 23 · Q11: reimaginada). Duas abas (na URL: tab=pendentes|pedidos), em segmentos com a contagem:
   · Sugestões de compra: DES/R-D com «Pendente compras», sem amostra comprada e fora do catálogo (purchases.pending), uma linha-cartão por item
     com a referência cruzada, o menor preço na web e «Criar pedido» à direita.
   · Pedidos de amostra: kanban por etapa (queries.samples), cartões compactos com o fornecedor em cor e o total em R$ de cada etapa.
     Arrastar o cartão muda a etapa; no teclado, Enter abre e ←/→ muda a etapa. Atalhos «Para enviar» / «Pendente fornecedor», fornecedor, mês e lado.
   O pedido abre num painel lateral (Item, Pedido, Cotações, Envio e peso, Observações). Filtros na URL e lembrados (PSDTW.filtros). */
(function () {
  const { $, $$, esc, J, post, qs, root, fail, dwBlocks, dwFill, NEW } = PSD;
  const TW = window.PSDTW, { nf, brl, badge, kpi, notice, empty, ico } = TW;
  const ABA = { pendentes: ["q"], pedidos: ["q", "supplier", "month", "side", "flag"] };
  const SDL = { direito: "LD", esquerdo: "LE", ambos: "LD/LE" };
  const usd = v => "US$ " + Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const pager = (pg, pages) => pages > 1 ? `<button type="button" data-p="${pg - 1}" class="psd-btn" ${pg < 2 ? "disabled" : ""} aria-label="Página anterior">‹</button> Página ${pg} de ${pages} <button type="button" data-p="${pg + 1}" class="psd-btn" ${pg >= pages ? "disabled" : ""} aria-label="Próxima página">›</button>` : "";
  const mlUrl = (brand, code) => "https://lista.mercadolivre.com.br/" + encodeURIComponent(`${brand && brand !== "OEM" ? brand + " " : ""}${code} amortecedor`.trim().toLowerCase().replace(/\s+/g, "-")) + "_OrderId_PRICE*ASC_ITEM*CONDITION_2230284";
  const topRefs = cross => { const com = (cross || []).filter(c => c.brand && !["OEM", "PERFECT"].includes(c.brand)); return (com.length ? com : cross || []).slice(0, 2); };
  const link = (href, t) => `<a class="am-lk" href="${esc(href)}" target="_blank" rel="noopener">${t}</a>`;
  /* fornecedor em cor: ZS, E-WIN e XGM (hífen e espaço não contam); os demais em cinza com o nome */
  const FORN = { ZS: "zs", EWIN: "ew", XGM: "xg" }, fornCls = f => FORN[String(f || "").toUpperCase().replace(/[\s-]/g, "")] || "no";
  const escolhida = r => r.quotes.find(q => q.chosen && q.price != null);

  async function amostras() {
    const F = TW.filtros("amostras", ["tab", ...new Set([...ABA.pendentes, ...ABA.pedidos])]);
    let data = null, rows = [], pg = 1, timer, nPend = null, arrasto = null;
    const aba = () => F.get().tab === "pedidos" ? "pedidos" : "pendentes", filtrosDa = () => { const s = F.get(); return Object.fromEntries(ABA[aba()].filter(k => s[k]).map(k => [k, s[k]])); };
    root.innerHTML = `<div class="flex flex-col gap-5">
      <div id="atab" class="am-cab"></div>
      <div id="ak" class="grid grid-cols-2 gap-4 lg:grid-cols-4"></div>
      <div id="af"></div>
      <div id="ameta" class="text-sm text-mute"></div>
      <div id="abody"></div><div id="ap" class="flex items-center justify-center gap-3 text-sm text-mute"></div>
    </div>`;
    const meta = async () => data || (data = await J("/api/samples?" + qs(filtrosDa())));     /* etapas e fornecedores (formulário) mesmo vindo da aba de sugestões */

    const desenharAbas = () => { const a = aba(), b = (k, l, n) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${a === k}" aria-pressed="${a === k}">${l}${n != null ? `<span class="n">${nf(n)}</span>` : ""}</button>`;
      $("#atab").innerHTML = `<div class="am-seg" role="tablist" aria-label="Compra de amostras">${b("pendentes", "Sugestões de compra", nPend) + b("pedidos", "Pedidos de amostra", data && aba() === "pedidos" ? data.totals.n : null)}</div>`; };
    /* barra (etapa 19 · Q6): Sugestões = busca; Pedidos = Fornecedor, Mês e Lado à vista + atalhos «Para enviar» e «Pendente fornecedor» */
    const SIDEL = { direito: "Direito (LD)", esquerdo: "Esquerdo (LE)", ambos: "Ambos (LD/LE)" }, FLAGL = { enviar: "Para enviar", pendente_fornecedor: "Pendente fornecedor" };
    const desenharFiltros = () => {
      const s = filtrosDa(), excel = xlsx => TW.botao("Baixar Excel", { href: `/api/export/${xlsx}.xlsx?${new URLSearchParams(s)}`, icone: "download" });
      if (aba() === "pendentes") {
        TW.pintarBarra($("#af"), { busca: { valor: s.q, ph: "Código, descrição, veículo…" }, etiquetas: TW.etiquetas(s, { q: "Busca" }), acoes: excel("pendente_compras") });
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
      if (!s.q) nPend = sm.total; desenharAbas();
      $("#ak").innerHTML = kpi("Sugestões de compra", nf(sm.total), "sem amostra comprada", "amber") + kpi("Com referência cruzada", nf(sm.com_referencia), "dá para cotar já", "green") +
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
    const cartao = (r, etapa) => {
      const ch = escolhida(r);
      const det = [r.sample_code ? "Amostra " + esc(r.sample_code) : "", r.ship_code ? esc(r.ship_code) : "", r.credit_note && r.credit_note !== "-" ? "Credit note " + esc(r.credit_note) : "", r.net_weight != null ? "Líq. " + nf(r.net_weight, 2) + " kg" : "", r.gross_weight != null ? "Bruto " + nf(r.gross_weight, 2) + " kg" : "",
        r.best_price != null ? "Melhor preço " + brl(r.best_price) : "", r.price_usd != null ? usd(r.price_usd) : ""].filter(Boolean).join(", ");
      const envio = r.ship_status ? `<a class="am-tag ${r.ship_status === "enviada" ? "ok" : r.ship_status === "pendente_projeto" ? "env" : ""}" href="/envio?q=${encodeURIComponent(r.perfect_code || "")}&status=todos" title="Envio de amostra">${esc({ pendente_projeto: "Pendente projeto", enviada: "Enviada" + (r.ship_ex ? ` (${r.ship_ex})` : ""), finalizada: "Envio finalizado" }[r.ship_status] || r.ship_status)}</a>` : "";
      const sub = [r.sc_number && r.sc_number !== "-" ? "SC " + esc(r.sc_number) : "", r.month && r.month !== "-" ? esc(r.month) : ""].filter(Boolean).join(", ");
      return `<article class="am-card" draggable="true" tabindex="0" data-id="${r.id}" aria-label="${esc(r.perfect_code || r.sample_code || "sem código")}, ${esc(etapa)}. Enter abre, setas mudam a etapa" ${det ? `title="${det.replace(/"/g, "&quot;")}"` : ""}>
        <div class="l1">${r.product_id ? PSD.fcod(r.product_id, r.perfect_code) : `<b>${esc(r.perfect_code || "(sem código)")}</b>`}<span class="am-for ${fornCls(r.supplier)}">${esc(r.supplier || "sem fornecedor")}</span></div>
        ${r.application ? `<div class="ap">${esc(r.application)}</div>` : ""}${sub ? `<div class="am-sub">${sub}</div>` : ""}
        <div class="l3"><span class="pr">${ch ? brl(ch.price) : '<span class="sem">sem preço</span>'}${r.quotes.length > 1 ? `<small>${r.quotes.length} cotações</small>` : ""}</span></div>
        <div class="fl">${r.side ? `<span class="am-tag">${SDL[r.side]}</span>` : ""}${r.to_send ? '<span class="am-tag env">Enviar</span>' : ""}${r.pending_supplier ? '<span class="am-tag pf">Pend. fornecedor</span>' : ""}${r.tracking && r.tracking !== "-" ? `<span class="am-tag" title="Código de rastreio">${esc(r.tracking)}</span>` : ""}${envio}${r.perfect_code ? `<span data-dw="${esc(r.perfect_code)}" data-dwk="projeto" data-chip="1"></span>` : ""}</div></article>`;
    };
    const carregarPedidos = async () => {
      const s = filtrosDa(); data = await J("/api/samples?" + qs(s)); const t = data.totals; desenharAbas(); desenharFiltros();
      $("#ak").innerHTML = kpi("Amostras", nf(t.n), `${nf(t.to_send)} para enviar`, "blue") + kpi("Total (preço escolhido)", brl(t.chosen), `menor cotação ${brl(t.best)}`, "green") +
        kpi("Melhor preço (planilha)", brl(t.best_sheet), usd(t.usd), "slate") + kpi("Pendente fornecedor", nf(t.pending_supplier), "aguardando resposta", "red");
      metaLinha(t.n, "pedido(s) de amostra"); $("#ap").innerHTML = "";
      $("#abody").innerHTML = t.n ? `<div class="am-kb" style="grid-template-columns:repeat(${data.stages.length},minmax(232px,1fr))">${data.stages.map(([k, l]) => { const rs = data.rows.filter(r => r.stage === k), tot = rs.reduce((a, r) => a + ((escolhida(r) || {}).price || 0), 0);
        return `<section class="am-col" data-st="${k}" aria-label="${esc(l)}"><h4><span>${esc(l)}<small class="tot">${rs.length ? brl(tot) : "vazia"}</small></span><span class="n">${nf(rs.length)}</span></h4>${rs.map(r => cartao(r, l)).join("")}</section>`; }).join("")}</div>`
        : empty("Nenhum pedido de amostra com esses filtros.");
      dwFill($("#abody"));
    };
    const mudarEtapa = async (id, st) => { const r = data.rows.find(x => x.id == id); if (!r || !st || r.stage === st) return false;
      try { await post("/api/samples", { ...r, stage: st }); await carregar(); TW.toast(`${r.perfect_code || "Pedido"} foi para «${(data.stages.find(s => s[0] === st) || [, st])[1]}».`); return true; } catch (er) { PSDTW.erro(er); return false; } };

    const carregar = async () => {
      $("#abody").innerHTML = PSDTW.carregando("Carregando amostras…"); $("#ap").innerHTML = "";
      try { await (aba() === "pendentes" ? carregarPendentes() : carregarPedidos()); } catch (e) { $("#abody").innerHTML = notice(esc(e.message), "red"); }
    };
    const aplicar = (logo = false) => { pg = 1; clearTimeout(timer); timer = setTimeout(carregar, logo ? 0 : 300); };
    const trocarAba = t => { F.set({ tab: t === "pedidos" ? "pedidos" : "" }); pg = 1; $("#ak").innerHTML = ""; desenharAbas(); desenharFiltros(); carregar(); };

    $("#atab").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b && b.dataset.tab !== aba()) trocarAba(b.dataset.tab); });
    TW.ligarBarra($("#af"), { set: (k, v) => { F.set({ [k]: v }); desenharFiltros(); aplicar(true); }, busca: t => { F.set({ q: t }); aplicar(true); },
      limpar: () => { F.set(Object.fromEntries(ABA[aba()].map(k => [k, ""]))); desenharFiltros(); aplicar(true); } });
    $("#af").addEventListener("click", e => { if (e.target.closest("#anew")) form({ stage: "cotacao", quotes: [{ price: "", link: "", chosen: 1 }] }); });
    $("#ap").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b && !b.disabled) { pg = +b.dataset.p; carregar(); scrollTo(0, 0); } });
    const body = $("#abody");
    body.addEventListener("click", e => {
      const bp = e.target.closest("[data-bp]"), np = e.target.closest("[data-np]"), card = e.target.closest(".am-card");
      if (bp) menorPreco(+bp.dataset.bp, bp);
      if (np) { const r = rows[+np.dataset.np], q = r._best ? [{ price: r._best.price, link: r._best.url, chosen: 1 }] : [{ price: "", link: "", chosen: 1 }];
        form({ autoSearch: false, stage: "cotacao", perfect_code: r.code, quotes: q, notes: r.cross.length ? "Referência cruzada: " + r.cross.slice(0, 8).map(c => (c.brand || "") + " " + c.code).join(", ") : "" }); }
      if (card && !e.target.closest("a")) form(data.rows.find(x => x.id == card.dataset.id));      /* o código abre a ficha; o resto do cartão, o pedido */
    });
    body.addEventListener("keydown", async e => {
      const card = e.target.closest(".am-card"); if (!card || e.target !== card) return;
      const r = data.rows.find(x => x.id == card.dataset.id), ks = data.stages.map(s => s[0]), i = ks.indexOf(r.stage);
      if (e.key === "Enter") { e.preventDefault(); form(r); return; }
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d || !ks[i + d]) return;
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
    const fechar = () => { pl.classList.remove("on"); fundo.classList.remove("on"); pl.setAttribute("aria-hidden", "true"); setTimeout(() => { if (!pl.classList.contains("on")) pl.innerHTML = ""; }, 300); if (volta && volta.isConnected) volta.focus(); };
    fundo.onclick = fechar; pl.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); fechar(); } });

    async function form(o) {
      const md = await meta(); volta = document.activeElement;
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
        <footer>${o.id ? `<button type="button" class="psd-btn psd-vrepr" id="del">${ico("trash-2", "sm")}Excluir</button>` : ""}<span class="sp"></span><button type="button" class="psd-btn" data-fx>Cancelar</button><button type="submit" class="psd-btn prim">Salvar pedido</button></footer>`;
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
        try { await post("/api/samples", body); PSDTW.toast(`Pedido de amostra ${v.perfect_code || v.sample_code || ""} ${o.id ? "atualizado" : "incluído"}.`); volta = null; fechar(); data = null; nPend = null; if (aba() === "pedidos") desenharFiltros(); carregar(); } catch (er) { PSDTW.erro(er); } };
      const del = $("#del", pl); if (del) del.onclick = async () => { const nome = [o.perfect_code || o.sample_code, o.supplier, o.sc_number && "SC " + o.sc_number].filter(Boolean).join(", ");
        if (!await PSDTW.confirmar({ titulo: "Excluir este pedido de amostra?", texto: nome, nota: "Não dá para desfazer: o pedido e as cotações saem do banco.", botao: "Excluir", perigo: true })) return;
        try { await J("/api/samples/" + o.id, { method: "DELETE" }); PSDTW.toast(`Pedido de amostra ${nome} excluído.`); volta = null; fechar(); data = null; carregar(); } catch (er) { PSDTW.erro(er); } };
      pl.setAttribute("aria-hidden", "false"); fundo.classList.add("on"); setTimeout(() => pl.classList.add("on"), 16); setTimeout(() => pc.focus(), 60);
    }

    desenharAbas(); desenharFiltros(); await carregar();
  }
  PSD.tela("amostras", () => amostras().catch(fail));
})();
