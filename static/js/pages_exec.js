/* Telas executivas em TailwindCSS: Pedidos em Aberto · Vendas (Curva A) · FOB. (Garantia: telas/garantia.js.)
   (Metas & Validação usa o bloco PSDTW.validationBlock dentro de pages_new.js.) Recebe os utilitários do core.js (window.PSD_EXEC(ctx)). */
window.PSD_EXEC = ctx => {
  const { J, $, root, fail } = ctx, TW = window.PSDTW, { esc, nf, brl, brl0, dmy } = TW;
  const MONTHS = ["", "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const FORN = { "ZS": "blue", "E-WIN": "green", "XGM": "violet", "VERIFICAR": "amber" };
  const debounce = (f, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
  const waiting = t => TW.carregando(t);          // update 16: carregamento padrão do app (faixas da marca + frase)
  /* update 21: o código é a etiqueta da ficha (PSD.fcod, pelo código; «MP-» fica de fora do link) e o ↗ ao lado abre o menu das outras telas */
  const pc = c => (window.PSD ? PSD.fcod(null, c, String(c).replace(/^MP-/i, "")) : `<b>${esc(c)}</b>`) + (window.psdCode ? " " + window.psdCode(c, "↗") : "");
  const nodata = (obj, extra = "") => TW.empty(`Os dados ainda não chegaram do servidor${obj ? ` (<code>${obj}</code>)` : ""}. Clique em <b>Sincronizar</b> no topo da tela${extra}.`);

  // ───────────────────────── Lead time (pedido → embarque → previsão) ─────────────────────────
  const dd = v => v == null ? "–" : nf(v, 0) + " d";
  function leadtimeBlock(L) {
    if (!L || !L.available) return "";
    const G = L.geral, M = L.meta_dias, over = x => x != null && x > M;
    const avail = [];
    if (!L.tem_embarques) avail.push("A view de <b>embarques</b> (EMBARQUES_DETALHADO) ainda não trouxe dados: sem ela não há como medir <b>pedido → embarque</b> nem <b>embarque → previsão de chegada</b>. Sincronize com o servidor.");
    if (!L.tem_historico || !G.adiadas) avail.push("O sistema passou a <b>gravar a data prevista a cada sincronização</b>; as previsões empurradas aparecerão a partir da 2ª sincronização com datas diferentes.");
    const cell = (o, tone) => `<span class="${tone ? "font-semibold text-red-600" : ""}">${o && o.media != null ? `${nf(o.media, 0)} d` : "–"}</span>${o && o.p90 != null ? `<span class="text-xs text-mute">&nbsp;· p90 ${nf(o.p90, 0)}</span>` : ""}`;
    const rows = [...L.por_fornecedor, { fornecedor: "Geral", ...G }].map(f => [`<b>${esc(f.fornecedor)}</b>`, nf(f.linhas), cell(f.prazo_prometido, over(f.prazo_prometido.media)), cell(f.ate_embarque), cell(f.transito), cell(f.prazo_real, over(f.prazo_real.media)),
      f.atraso.media == null ? "–" : `<span class="${f.atraso.media > 0 ? "font-semibold text-red-600" : ""}">${f.atraso.media > 0 ? "+" : ""}${nf(f.atraso.media, 0)} d</span>`,
      f.pct_acima_meta ? TW.badge(`${nf(f.acima_meta)} (${nf(f.pct_acima_meta, 0)}%)`, "red") : TW.badge("0", "green"), f.vencidas ? TW.badge(nf(f.vencidas), "red") : "0", f.adiadas ? TW.badge(`${nf(f.adiadas)}, +${nf(f.adiamento_medio_dias, 0)} d`, "amber") : "0"]);
    const al = L.linhas.filter(r => r.alertas.length).slice(0, 60);
    return TW.card(`Lead time por fornecedor <span class="ml-2 text-sm font-normal text-mute">meta ${nf(M)} dias (${nf(M / 30, 0)} meses)</span>`,
      `<div class="flex flex-col gap-4">
        ${avail.map(t => TW.notice(t, "amber")).join("")}
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">${TW.kpi("Prazo prometido (médio)", dd(G.prazo_prometido.media), `mediana ${dd(G.prazo_prometido.mediana)} · meta ${M} d`, over(G.prazo_prometido.media) ? "red" : "green")}
          ${TW.kpi("Pedido → embarque", dd(G.ate_embarque.media), G.ate_embarque.n ? `${nf(G.ate_embarque.n)} linhas com embarque` : "sem dados de embarque", "blue")}
          ${TW.kpi("Embarque → chegada prevista", dd(G.transito.media), G.transito.n ? `${nf(G.transito.n)} linhas` : "sem dados de embarque", "slate")}
          ${TW.kpi("Prometido acima da meta", nf(G.acima_meta), `${nf(G.pct_acima_meta, 0)}% das linhas · ${nf(G.vencidas)} com previsão vencida`, G.acima_meta || G.vencidas ? "red" : "green")}</div>
        ${TW.table([{ h: "Fornecedor" }, { h: "Linhas", r: 1 }, { h: "Prometido", r: 1 }, { h: "Pedido→embarque", r: 1 }, { h: "Embarque→chegada", r: 1 }, { h: "Real (entregues)", r: 1 }, { h: "Atraso médio", r: 1 }, { h: "Acima da meta", r: 1 }, { h: "Vencidas", r: 1 }, { h: "Previsão empurrada", r: 1 }], rows, { h: "max-h-[40vh]" })}
        ${al.length ? `<details class="rounded-xl border border-line bg-card"><summary class="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">Linhas com alerta (${nf(L.linhas.filter(r => r.alertas.length).length)}) — onde o fornecedor pode estar enrolando</summary><div class="p-3">${TW.table([{ h: "Código" }, { h: "Pedido" }, { h: "Fornecedor" }, { h: "Emissão" }, { h: "Previsão" }, { h: "Prometido", r: 1 }, { h: "Alertas", nw: false }],
          al.map(r => [pc(r.codigo), esc(r.numero_pedido), TW.badge(r.fornecedor, FORN[r.fornecedor]), dmy(r.DATA_EMISSAO_PC), dmy(r.DATA_PREV_ENT), dd(r.prazo_prometido), r.alertas.map(a => TW.badge(a, "red")).join(" ")]), { h: "max-h-[50vh]" })}</div></details>` : ""}
      </div>`);
  }

  // ───────────────────────── Previsão de embarques e chegadas (etapas medidas no histórico) ─────────────────────────
  const ETAPAS = ["Aguardando embarque", "No mar", "No porto / desembaraço"], PARADO = "Parado — verificar saldo";
  // cor fixa por fornecedor, a mesma do selo da tabela (FORN): filtrar não troca as cores; VERIFICAR é o resto, em cinza. Trio validado (DESIGN.md §6.6)
  const FCLR = { "ZS": "--chart-1", "E-WIN": "--chart-6", "XGM": "--chart-5", "VERIFICAR": "--chart-7" };
  async function previsaoBlock(el, PF) {
    let F; try { F = await J("/api/pedidos/previsao"); } catch (e) { el.innerHTML = ""; return; }
    if (!F.available) { el.innerHTML = ""; return; }
    const M = F.modelo, G = M.Geral;
    const by = Object.fromEntries(F.por_etapa.map(x => [x.etapa, x]));
    const stg = (k, l, sub, cls = "") => `<div class="st ${cls}" data-et="${esc(k)}"><small>${l}</small><b>${nf((by[k] || {}).quantidade || 0)}</b><span>${nf((by[k] || {}).linhas || 0)} linha(s), ${sub}</span></div>`;
    const cn = t => `<i class="cn"><em>${t}</em></i>`;
    const md = s => s && s.mediana != null ? `${nf(s.mediana)} d` : "–";
    const fornList = Object.keys(M).filter(k => k !== "Geral");
    el.innerHTML = TW.card(`Previsão de embarques e chegadas <span class="ml-2 text-sm font-normal text-mute">base: ${nf(F.historico_embarques)} embarques entregues nos últimos ${F.historico_meses} meses</span>`, `<div class="flex flex-col gap-5">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">${TW.kpi("Chegam em 30 dias", nf(F.proximos_30), "peças previstas na filial", "blue")}${TW.kpi("Chegam em 90 dias", nf(F.proximos_90), "peças", "green")}
        ${TW.kpi("Vão atrasar (> 15 d da promessa)", nf(F.risco.quantidade), `${nf(F.risco.linhas)} linhas · atraso previsto mediano ${F.risco.atraso_mediano == null ? "–" : nf(F.risco.atraso_mediano) + " d"}`, F.risco.linhas ? "red" : "green")}
        ${TW.kpi("Parados — verificar saldo", nf(F.parados.quantidade), `${nf(F.parados.linhas)} linhas em ${nf(F.parados.pedidos)} pedidos sem embarque há mais de 2× o p90 da produção${F.parados.linhas ? ` · <a class="font-semibold text-blue-600" href="/api/export/parados.xlsx">${TW.ico("download", "sm")}Excel por pedido × código</a>` : ""}`, F.parados.linhas ? "amber" : "green")}</div>
      <div class="flowx">${stg("Aguardando embarque", "1 · Em produção", `típico ${md(G.producao)} até embarcar`)}${cn("produção")}${stg("No mar", "2 · No mar", `típico ${md(G.mar)} até o porto`)}${cn("mar")}${stg("No porto / desembaraço", "3 · No porto", `típico ${md(G.desembaraco)} até a filial`)}${cn("desembaraço")}<div class="st" data-et=""><small>4 · Filial</small><b>${md(G.total)}</b><span>total típico pedido → filial</span></div>${stg(PARADO, "Parado", "verificar saldo no ERP", "warn")}</div>
      <div class="grid grid-cols-1 gap-6 xl:grid-cols-2">${TW.card("Chegadas previstas por mês (peças)", '<div id="pvc" class="chart"></div>')}${TW.card("Embarques previstos por mês (peças ainda não embarcadas)", '<div id="pve" class="chart"></div>')}</div>
      ${TW.card("Etapas por fornecedor (dias: mediana e faixa p25–p75)", TW.table([{ h: "Fornecedor" }, { h: "Produção", r: 1 }, { h: "Mar", r: 1 }, { h: "Desembaraço", r: 1 }, { h: "Total", r: 1 }, { h: "p90 total", r: 1 }, { h: "Chegou até a promessa", r: 1 }, { h: "Atraso mediano", r: 1 }, { h: "Embarques", r: 1 }],
        [...fornList, "Geral"].map(f => { const m = M[f], c = m.confiabilidade || {}, rg = s => s && s.mediana != null ? `<b>${nf(s.mediana)}</b> <span class="rng">${nf(s.p25)}–${nf(s.p75)}</span>` : "–";
          return [f === "Geral" ? "<b>Geral</b>" : TW.badge(f, FORN[f]), rg(m.producao), rg(m.mar), rg(m.desembaraco), rg(m.total), m.total.p90 == null ? "–" : nf(m.total.p90), c.no_prazo_pct == null ? "–" : TW.badge(nf(c.no_prazo_pct, 0) + "%", c.no_prazo_pct >= 70 ? "green" : c.no_prazo_pct >= 40 ? "amber" : "red"), c.atraso_mediano == null ? "–" : (c.atraso_mediano > 0 ? "+" : "") + nf(c.atraso_mediano) + " d", nf(m.total.n)]; }), { h: "max-h-[40vh]" }))}
      <div id="pacc"></div>
      ${TW.card("Linhas previstas", `<div id="pva" class="mb-4"></div><div id="pvt"></div><div id="pvp" class="mt-3 flex items-center justify-center gap-3 text-sm text-mute"></div>`, `<span id="pvn" class="text-sm text-mute"></span>`)}</div>`);
    const cal = (id, C) => PSDCharts.bars($("#" + id), { x: C.meses.map(m => m === "depois" ? "depois" : m), stacked: true, series: C.series.map(s => ({ name: s.fornecedor, y: s.qtd, color: FCLR[s.fornecedor] })), visor: { padrao: Math.max(0, C.meses.findIndex((_m, i) => C.series.some(s => +s.qtd[i]))) } });          /* o visor abre no próximo mês com chegada */
    cal("pvc", F.calendario); cal("pve", F.calendario_embarques);
    // lista filtrada no servidor (leadtime.previsao_linhas): etapa · fornecedor · alerta (vai atrasar / vencida) · busca; filtros na URL (PF, compartilhado com a lista de pedidos)
    let pg = 1, seq = 0, d;
    /* lista no formato pedido (etapa 19 · Q8): bolinha · código (sem MP-) · fornecedor · pedido · pedido em · barra (dias ÷ média do fornecedor) · dias · média
       do fornecedor (pedido → filial, mediana) · previsão de chegada. Etapa, promessa, embarque, ETA, faixa, atraso e confiança: ao passar o mouse e no Excel. */
    const HOJE = new Date(new Date().toISOString().slice(0, 10));
    const diasDesde = s => s ? Math.max(0, Math.round((HOJE - new Date(s.slice(0, 10))) / 864e5)) : null;
    const mediaForn = f => ((M[f] || G).total || {}).mediana;
    const situ = r => r.etapa === PARADO ? ["parado", "Parado — verificar saldo"] : r.dias_para_chegar < 0 ? ["vencida", "Previsão vencida: cobrar o fornecedor"] : r.atraso_previsto > 15 ? ["atrasar", `Vai atrasar: +${nf(r.atraso_previsto)} d da promessa`] : ["ok", "No prazo"];
    const dica = r => [situ(r)[1], `Etapa: ${r.etapa}`, `Quantidade: ${nf(r.quantidade)}`, `Promessa: ${dmy(r.prometido)}`, `Embarque: ${r.embarque ? dmy(r.embarque) : r.embarque_previsto ? "~" + dmy(r.embarque_previsto) : "–"}`,
      `ETA do servidor: ${dmy(r.eta_servidor)}`, r.etapa === PARADO ? "" : `Faixa: ${dmy(r.faixa_de)} – ${dmy(r.faixa_ate)}`, `Confiança: ${r.confianca}`].filter(Boolean).join("\n");
    const linhaPv = r => { const dias = diasDesde(r.emissao), med = mediaForn(r.fornecedor), [st] = situ(r), pct = med && dias != null ? Math.min(100, 100 * dias / med) : 0;
      return `<tr class="psd-pv" title="${esc(dica(r))}"><td><span class="psd-dot ${st}"></span></td><td>${PSD.fcod(null, String(r.codigo).replace(/^MP-/i, ""))}</td><td>${esc(r.fornecedor)}</td><td class="tabular-nums">${esc(r.pedido)}</td>
        <td class="tabular-nums">${dmy(r.emissao)}</td><td><span class="psd-pvbar" title="${med ? `${nf(dias)} de ${nf(med)} dias típicos do fornecedor` : ""}"><i style="width:${pct}%"></i></span></td>
        <td class="text-right tabular-nums">${dias == null ? "–" : nf(dias)}</td><td class="text-right tabular-nums text-mute">${med == null ? "–" : nf(med) + " d"}</td>
        <td class="tabular-nums">${r.etapa === PARADO ? '<span class="text-mute">verificar saldo</span>' : dmy(r.chegada_prevista)}</td></tr>`; };
    const desenhar = () => {
      const s = PF.get(), c = d.counts, todos = [{ v: "", l: "Todos" }];
      el.querySelectorAll(".flowx .st").forEach(x => x.classList.toggle("on", !!s.etapa && x.dataset.et === s.etapa));
      const ALR = { atrasar: "Vão atrasar (> 15 d)", vencida: "Previsão vencida (cobrar)" };
      TW.pintarBarra($("#pva"), {
        busca: { valor: s.pvq, ph: "Código ou pedido…" },
        principais: [{ k: "pvforn", rotulo: "Fornecedor", tipo: "lista", atual: s.pvforn || "", opcoes: [...todos, ...Object.entries(c.fornecedor).map(([v, n]) => ({ v, l: v, n }))] },
                     { k: "etapa", rotulo: "Etapa", tipo: "lista", atual: s.etapa || "", opcoes: [...todos, ...Object.entries(c.etapa).map(([v, n]) => ({ v, l: v, n }))] },
                     { k: "alerta", rotulo: "Alerta", tipo: "lista", atual: s.alerta || "", opcoes: [...todos, { v: "atrasar", l: ALR.atrasar, n: c.alerta.atrasar }, { v: "vencida", l: ALR.vencida, n: c.alerta.vencida }] }],
        atalhos: [{ k: "alerta", v: "vencida", l: ALR.vencida, n: c.alerta.vencida, on: s.alerta === "vencida", forte: true }, { k: "alerta", v: "atrasar", l: ALR.atrasar, n: c.alerta.atrasar, on: s.alerta === "atrasar" }],
        etiquetas: TW.etiquetas(s, { pvforn: "Fornecedor", etapa: "Etapa", alerta: "Alerta", pvq: "Busca" }, (k, v) => k === "alerta" ? ALR[v] : v),
        acoes: TW.botao("Baixar Excel", { href: "/api/export/previsao.xlsx?" + new URLSearchParams(Object.fromEntries(Object.entries({ etapa: s.etapa, fornecedor: s.pvforn, alerta: s.alerta, q: s.pvq }).filter(x => x[1]))), icone: "download" })
      });
      const n = ["etapa", "pvforn", "alerta", "pvq"].filter(k => s[k]).length;
      $("#pvn").innerHTML = `${nf(d.total)} linha(s)${n ? `, ${n} filtro(s)` : ""}, <span class="psd-dot ok"></span> no prazo <span class="psd-dot atrasar"></span> vai atrasar <span class="psd-dot vencida"></span> vencida <span class="psd-dot parado"></span> parado`;
      $("#pvt").innerHTML = `<div class="max-h-[60vh] overflow-y-auto overflow-x-auto rounded-xl border border-line bg-card"><table class="psd-tbl psd-pvt w-full border-collapse text-sm">
        <thead class="sticky top-0 z-10 bg-thead"><tr class="border-b border-line"><th title="Situação">${TW.ico("clock", "sm")}</th><th>Código</th><th>Fornecedor</th><th>Pedido</th><th>Pedido em</th><th></th><th class="text-right">Dias</th><th class="text-right">Média forn.</th><th>Previsão</th></tr></thead>
        <tbody class="divide-y divide-line">${d.rows.length ? d.rows.map(linhaPv).join("") : '<tr><td colspan="9" class="px-4 py-10 text-center text-mute">Nada encontrado com estes filtros.</td></tr>'}</tbody></table></div>`;
      const pages = Math.max(1, Math.ceil(d.total / d.size));
      $("#pvp").innerHTML = pages > 1 ? `<button type="button" data-pp="${pg - 1}" class="rounded-lg border border-line bg-card px-3 py-1.5 text-ink" ${pg < 2 ? "disabled" : ""}>‹</button> Página ${pg} de ${pages} <button type="button" data-pp="${pg + 1}" class="rounded-lg border border-line bg-card px-3 py-1.5 text-ink" ${pg >= pages ? "disabled" : ""}>›</button>` : "";
    };
    const carregar = async () => { const meu = ++seq, s = PF.get();
      let r; try { r = await J("/api/pedidos/previsao/linhas?" + new URLSearchParams({ etapa: s.etapa || "", fornecedor: s.pvforn || "", alerta: s.alerta || "", q: s.pvq || "", page: pg })); } catch (e) { $("#pvt").innerHTML = TW.notice(esc(e.message), "red"); return; }
      if (meu === seq) { d = r; desenhar(); } };
    el.querySelector(".flowx").onclick = e => { const s = e.target.closest(".st[data-et]"); if (!s || !s.dataset.et) return; PF.toggle("etapa", s.dataset.et); pg = 1; carregar(); };
    TW.ligarBarra($("#pva"), { set: (k, v) => { PF.set({ [k]: v }); pg = 1; carregar(); }, busca: t => { PF.set({ pvq: t }); pg = 1; carregar(); },
      limpar: () => { PF.set({ etapa: "", pvforn: "", alerta: "", pvq: "" }); pg = 1; carregar(); } });
    $("#pvp").onclick = e => { const b = e.target.closest("[data-pp]"); if (b && !b.disabled) { pg = +b.dataset.pp; carregar(); } };
    carregar(); acerto($("#pacc"));
  }

  // previsão × realizado (etapa 16 · A2): a previsão é fotografada a cada sincronização e comparada com a chegada real
  async function acerto(el) {
    let a; try { a = await J("/api/pedidos/previsao/acerto"); } catch (e) { el.innerHTML = ""; return; }
    const sg = v => v == null ? "–" : `${v > 0 ? "+" : ""}${nf(v, Number.isInteger(v) ? 0 : 1)} d`, pc_ = v => v == null ? "–" : nf(v, 0) + "%";
    const linha = (rot, s) => [rot, nf(s.n), sg(s.erro_mediano), s.erro_medio_abs == null ? "–" : nf(s.erro_medio_abs, 1) + " d", pc_(s.pct_faixa), pc_(s.pct_7d)];
    const corpo = !a.desde ? TW.notice("A previsão passa a ser fotografada a cada sincronização a partir de hoje. Quando os embarques previstos chegarem, aqui aparece o acerto por fornecedor e por etapa.", "blue")
      : !a.geral.n ? TW.notice(`Fotos da previsão desde ${dmy(a.desde)}; ${nf(a.aguardando)} linha(s) previstas aguardando chegar. O acerto aparece quando as primeiras chegarem.`, "blue")
      : `<p class="mb-3 mt-0 text-sm text-mute">Desde ${dmy(a.desde)}: ${nf(a.geral.n)} previsões já conferidas com a chegada real, ${nf(a.aguardando)} aguardando.</p>`
        + TW.table([{ h: "Grupo" }, { h: "Previsões", r: 1 }, { h: "Erro mediano", r: 1 }, { h: "Erro médio (absoluto)", r: 1 }, { h: "Na faixa", r: 1 }, { h: "Até 7 dias", r: 1 }],
            [linha("<b>Geral</b>", a.geral), ...a.por_fornecedor.map(f => linha(TW.badge(f.fornecedor, FORN[f.fornecedor]), f)), ...a.por_etapa.map(e => linha(`<span class="text-mute">etapa</span> ${esc(e.etapa)}`, e))], { h: "max-h-[40vh]" });
    el.innerHTML = TW.card("Previsão × realizado", corpo);
  }

  // ───────────────────────── Pedidos em Aberto ─────────────────────────
  async function pedidos() {
    root.innerHTML = waiting("Carregando pedidos em aberto…");
    // filtros na URL e lembrados (etapa 16 · A3): lista de pedidos (q, forn, st, rec, tipo) + lista da previsão (etapa, pvforn, alerta, pvq) num só estado
    const PF = TW.filtros("pedidos-aberto", ["q", "forn", "st", "rec", "tipo", "etapa", "pvforn", "alerta", "pvq"]), s0 = PF.get();
    const st0 = { q: (s0.q || "").trim(), forn: s0.forn || "", st: s0.st || "", rec: s0.rec || "0", tipo: s0.tipo || "compra", page: 1 };
    const guarda = () => PF.set({ q: st0.q, forn: st0.forn, st: st0.st, rec: st0.rec === "0" ? "" : st0.rec, tipo: st0.tipo === "compra" ? "" : st0.tipo });
    const get = () => J("/api/pedidos-em-aberto?" + new URLSearchParams({ q: st0.q, fornecedor: st0.forn, status: st0.st, recebidos: st0.rec, tipo: st0.tipo, page: st0.page, size: 200 }).toString());
    let d, lt; try { [d, lt] = await Promise.all([get(), J("/api/pedidos/leadtime").catch(() => ({ available: false }))]); } catch (e) { root.innerHTML = ""; return fail(e); }
    if (!d.available) { root.innerHTML = nodata("PEDIDOS_COMPRA_DETALHADO"); return; }
    const today = new Date().toISOString().slice(0, 10), months = s => { if (!s) return null; const a = new Date(s), b = new Date(); return Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()); };
    const S = d.summary;
    root.innerHTML = `<div class="flex flex-col gap-6">
      <div id="pprev">${waiting("Calculando a previsão de embarques e chegadas…")}</div>
      ${leadtimeBlock(lt)}
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">${TW.kpi("Pedidos em aberto", nf(S.pedidos), `${nf(S.linhas)} linhas`, "blue")}${TW.kpi("Itens (códigos)", nf(S.itens), "", "green")}
        ${TW.kpi("Quantidade em aberto", nf(S.quantidade), "peças aguardando entrega", "slate")}${TW.kpi("Com previsão vencida", nf(S.vencidas), S.verificar ? `${nf(S.verificar)} linha(s) com fornecedor a VERIFICAR` : "entrega após a previsão", S.vencidas ? "red" : "green")}</div>
      ${TW.card("Pedidos", `<div id="pf" class="mb-4"></div><div id="ptab"></div><div id="ppg" class="mt-3 flex items-center justify-between text-sm text-mute"></div>`, `<span id="pcount" class="text-sm text-mute"></span>`)}</div>`;
    /* barra (etapa 19 · Q6): Fornecedor, Status do pedido e Tipo à vista; «Incluir já recebidos» em «Mais filtros»; CSV da página à direita */
    const TIPOL = { compra: "Compra (servidor)", amostra: "Amostra", todos: "Compra + amostra" };
    const chips = () => { const todos = [{ v: "", l: "Todos" }];
      TW.pintarBarra($("#pf"), {
        busca: { valor: st0.q, ph: "Código ou nº do pedido…" },
        principais: [{ k: "forn", rotulo: "Fornecedor", tipo: "lista", atual: st0.forn, opcoes: [{ v: "", l: "Todos", n: S.linhas }, ...S.por_fornecedor.map(f => ({ v: f.fornecedor, l: f.fornecedor }))] },
                     { k: "st", rotulo: "Status do pedido", tipo: "lista", atual: st0.st, opcoes: [...todos, ...(d.status_pc || []).map(x => ({ v: x.status, l: x.status, n: x.linhas }))] },
                     { k: "tipo", rotulo: "Tipo", tipo: "seg", atual: st0.tipo, opcoes: [{ v: "compra", l: "Compra" }, { v: "amostra", l: `Amostra ${nf(d.n_amostras || 0)}` }, { v: "todos", l: "Ambos" }] }],
        mais: [{ k: "rec", rotulo: "Recebimento", atual: st0.rec === "1" ? "1" : "", opcoes: [{ v: "1", l: "Incluir já recebidos" }] }],
        etiquetas: [...(st0.q ? [{ k: "q", l: "Busca: " + st0.q }] : []), ...(st0.forn ? [{ k: "forn", l: "Fornecedor: " + st0.forn }] : []), ...(st0.st ? [{ k: "st", l: "Status: " + st0.st }] : []),
                    ...(st0.tipo !== "compra" ? [{ k: "tipo", l: "Tipo: " + TIPOL[st0.tipo] }] : []), ...(st0.rec === "1" ? [{ k: "rec", l: "Inclui recebidos" }] : [])],
        acoes: `<button type="button" id="pcsv" class="psd-btn">${TW.ico("download", "sm")}Baixar página (CSV)</button>`
      }); };
    const draw = () => { const pages = Math.max(1, Math.ceil(d.total / d.size)); chips(); $("#pcount").textContent = `${nf(d.total)} linha(s)` + ((d.busca && d.busca.perfect.length) ? `, «${d.busca.termo}» é código de concorrente → PERFECT: ${d.busca.perfect.slice(0, 5).join(", ")}` : "");
      $("#ptab").innerHTML = TW.table([{ h: "Código" }, { h: "Pedido" }, { h: "Abertura" }, { h: "Meses em aberto", r: 1 }, { h: "Quantidade", r: 1 }, { h: "Previsão" }, { h: "Fornecedor" }, { h: "Tipo" }, { h: "STATUS_PC" }, { h: "Prazo" }],
        d.rows.map(r => { const m = months(r.DATA_EMISSAO_PC), late = !!r.DATA_PREV_ENT && r.DATA_PREV_ENT < today;
          return [pc(r.codigo), esc(r.numero_pedido), dmy(r.DATA_EMISSAO_PC), m == null ? "–" : nf(m), nf(r.quantidade), dmy(r.DATA_PREV_ENT), TW.badge(r.fornecedor, FORN[r.fornecedor]), TW.badge(r.TIPO_PEDIDO || "Compra", r.TIPO_PEDIDO === "Amostra" ? "amber" : "slate"), TW.badge(r.STATUS_PC, r.em_aberto ? "blue" : "slate"),
            !r.em_aberto ? TW.badge("Recebido", "slate") : late ? TW.badge("Atrasado", "red") : r.DATA_PREV_ENT ? TW.badge("No prazo", "green") : TW.badge("Sem previsão", "slate")]; }));
      $("#ppg").innerHTML = pages > 1 ? `<span>Página ${d.page} de ${pages}</span><span class="flex gap-2">${TW.btn("ppv", "‹ Anterior")}${TW.btn("pnx", "Próxima ›")}</span>` : "";
      if (pages > 1) { $("#ppv").disabled = d.page <= 1; $("#pnx").disabled = d.page >= pages; $("#ppv").onclick = () => reload(d.page - 1); $("#pnx").onclick = () => reload(d.page + 1); } };
    const reload = async (pg = 1) => { st0.page = pg; guarda(); $("#ptab").style.opacity = .5; try { d = await get(); } catch (e) { return fail(e); } $("#ptab").style.opacity = 1; draw(); };
    previsaoBlock($("#pprev"), PF);
    const PAD = { forn: "", st: "", tipo: "compra", rec: "0", q: "" };
    TW.ligarBarra($("#pf"), { set: (k, v) => { st0[k] = v === "" ? PAD[k] : v; reload(); }, busca: t => { st0.q = t; reload(); }, limpar: () => { Object.assign(st0, PAD); reload(); } });
    $("#pf").addEventListener("click", e => { if (e.target.closest("#pcsv")) TW.csv(TW.nome("Pedidos em Aberto"), [...d.columns, "TIPO_PEDIDO"], d.rows.map(r => [...d.columns, "TIPO_PEDIDO"].map(c => r[c]))); }); draw();
  }

  // ───────────────────────── Vendas · Curva A ─────────────────────────
  // «Conferir com o BI»: envia o export VENDA_POR_SKU do Power BI e compara com o servidor e com o catálogo (POST /api/vendas/conciliar). Nada é gravado.
  function conciliar(el) {
    el.innerHTML = `<details class="rounded-2xl border border-line bg-card shadow-sm"><summary class="cursor-pointer px-5 py-4 text-base font-semibold text-ink">Conferir com o BI (export VENDA_POR_SKU)</summary><div class="flex flex-col gap-4 px-5 pb-5">
      ${TW.zonaPlanilha({ id: "cfile", titulo: "Enviar o export do BI (PRODUTO, QTD e VALOR)", aceita: ".xlsx,.xls,.csv,.txt", dica: "XLSX ou CSV; arraste para cá, cole com Ctrl+V ou clique. Os filtros do BI (linha «Filtros aplicados») valem também para o servidor." })}
      <div id="cres"></div></div></details>`;
    TW.ligarPlanilha(el.querySelector("#cfile"), { aceita: ".xlsx,.xls,.csv,.txt", receber: async ([f]) => { const out = el.querySelector("#cres"), fd = new FormData(); fd.append("file", f); out.innerHTML = waiting(`Comparando ${esc(f.name)}…`);
      let r; try { r = await J("/api/vendas/conciliar", { method: "POST", body: fd }); } catch (er) { out.innerHTML = TW.notice(esc(er.message), "red"); return; }
      const S = r.servidor || {}, C = r.catalogo, F = r.filtros || {};
      const lst = (t, rows) => rows && rows.length ? TW.card(t, TW.table([{ h: "Produto" }, { h: "Qtd BI", r: 1 }, { h: "Valor BI", r: 1 }, { h: "Qtd servidor", r: 1 }, { h: "Valor servidor", r: 1 }, { h: "Dif. valor", r: 1 }],
        rows.map(x => [pc(x.produto), nf(x.qtd_bi), brl(x.valor_bi), nf(x.qtd_srv), brl(x.valor_srv), x.dv ? `<span class="${Math.abs(x.dv) > 1 ? "font-semibold text-red-600" : ""}">${brl(x.dv)}</span>` : "–"]), { h: "max-h-[40vh]" })) : "";
      out.innerHTML = `<div class="flex flex-col gap-4">${TW.notice(`Filtros do BI: ano <b>${F.ano || "todos"}</b>, mês <b>${F.mes ? MONTHS[F.mes] : "todos"}</b>, linha <b>${esc((F.incluidos || []).join(", ") || "AMORTECEDOR")}</b>${(F.excluidos || []).length ? `, exceto ${esc(F.excluidos.join(", "))}` : ""}`, "blue")}
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">${TW.kpi("BI", brl0(r.bi.valor), `${nf(r.bi.skus)} SKUs · ${nf(r.bi.qtd)} peças`, "blue")}${S.disponivel ? TW.kpi("Servidor", brl0(S.valor), `${nf(S.skus)} SKUs · ${nf(S.qtd)} peças`, "green") + TW.kpi("SKUs iguais", nf(S.iguais), `${nf(S.diferentes)} com diferença · ${nf(S.n_so_bi)} só no BI · ${nf(S.n_so_srv)} só no servidor`, S.diferentes ? "amber" : "green") : TW.kpi("Servidor", "–", esc(S.motivo || ""), "amber")}
          ${C ? TW.kpi("Fora do catálogo", `${nf(C.skus_fora)} SKUs`, `${nf(C.pct_valor_fora, 1)}% do valor · ${nf(C.resolvidos_por_equivalencia)} resolvidos por equivalência`, C.skus_fora ? "amber" : "green") : ""}</div>
        ${lst("Diferenças BI × servidor", S.diferencas)}${lst("Só no BI", S.so_no_bi)}${lst("Só no servidor", S.so_no_servidor)}
        ${C && C.rows.length ? TW.card("Vendidos fora do catálogo (CatalogoAMD)", TW.table([{ h: "Produto" }, { h: "Qtd", r: 1 }, { h: "Valor", r: 1 }, { h: "Equivalente no catálogo" }], C.rows.slice(0, 200).map(x => [pc(x.produto), nf(x.qtd), brl(x.valor), x.equivalente ? esc(x.equivalente) : '<span class="text-mute">–</span>']), { h: "max-h-[40vh]" })) : ""}</div>`; } });
  }

  // universo de vendas (etapa 16 · C1/Q10): padrão = BI (LINHA = AMORTECEDOR exata); linha pesada e kit entram só pelo seletor
  const LIN = [["amortecedor", "Amortecedor"], ["pesada", "Linha pesada"], ["kit", "Kit de amortecedor"]];
  const mesAno = m => m ? `${MONTHS[+m.slice(5, 7)].slice(0, 3)}/${m.slice(0, 4)}` : "–";
  /* o = /api/vendas/resumo; busca = a tela está filtrada por item (update 46): o 4º cartão vira a parte dele no faturamento e saem os totais por linha */
  function vendasResumo(el, o, busca) {
    if (!o || !o.available) { el.innerHTML = ""; return; }
    if (o.sem_data) { el.innerHTML = TW.notice("As vendas do servidor chegaram <b>sem data de faturamento</b>. Clique em <b>Sincronizar</b> no topo: a nova carga lê <code>DATA_FATUR</code> e os valores (<code>VALOR_TOTAL_CIPI</code>) já somados por mês no servidor.", "amber"); return; }
    const R = o.resumo, Y = R.ytd, pct = v => v == null ? "" : `<span class="${v >= 0 ? "text-emerald-600" : "text-red-600"} font-semibold">${v >= 0 ? "▲" : "▼"} ${nf(Math.abs(v), 1)}%</span>`;
    el.innerHTML = `<div class="flex flex-col gap-6">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">${TW.kpi(`Último mês fechado: ${mesAno(R.fechado.mes)}`, brl0(R.fechado.valor), `${nf(R.fechado.qtd)} peças${busca ? "" : ` · ${nf(R.fechado.skus)} SKUs`}`, "blue")}
        ${TW.kpi(`Mês atual (parcial): ${mesAno(R.parcial.mes)}`, R.parcial.tem_dados ? brl0(R.parcial.valor) : "–", R.parcial.tem_dados ? `${nf(R.parcial.qtd)} peças até a última sincronização` : "ainda sem faturamento sincronizado", "slate")}
        ${TW.kpi(`Acumulado ${Y.ano} (até ${MONTHS[Y.ate_mes]})`, brl0(Y.valor), Y.var_valor_pct == null ? `sem venda no mesmo período de ${Y.ano - 1}` : `${pct(Y.var_valor_pct)} vs. ${brl0(Y.valor_ant)} no mesmo período de ${Y.ano - 1}`, "green")}
        ${busca && o.parte ? TW.kpi(`Parte do faturamento de ${Y.ano}`, o.parte.pct == null ? "–" : nf(o.parte.pct, 2) + "%", `de ${brl0(o.parte.total)} nas linhas da tela`, "amber") : TW.kpi("Faturamento de SKUs do catálogo", o.catalogo.pct_valor_catalogo == null ? "–" : nf(o.catalogo.pct_valor_catalogo, 1) + "%", `${nf(o.catalogo.skus_fora)} SKU(s) vendidos fora do CatalogoAMD em ${o.catalogo.ano}`, o.catalogo.pct_valor_catalogo >= 90 ? "green" : "amber")}</div>
      ${TW.card("Faturamento mensal (últimos 24 meses, com IPI)", '<div id="vmes" class="chart"></div>', `<span class="text-sm text-mute">servidor: ${mesAno(o.primeiro_mes)} → ${mesAno(o.ultimo_mes)}, atualizado ${dmy(o.atualizado_em)}${busca ? "" : `, ano ${o.catalogo.ano} por linha: ${o.por_linha.map(l => `${esc(l.linha)} ${brl0(l.v)}`).join(", ")}`}</span>`)}</div>`;
    // visor (update 6): variação sobre o mesmo mês do ano anterior; o mês em andamento (parcial) não é comparado e o visor abre no último mês fechado
    const n = o.meses.length, parc = n && R.parcial.tem_dados && o.meses[n - 1].mes === R.parcial.mes ? n - 1 : null;
    PSDCharts.bars($("#vmes"), { x: o.meses.map(m => m.mes), series: [{ name: "faturado, com IPI", y: o.meses.map(m => Math.round(m.valor)) }], fmt: v => "R$ " + TW.curto(v),
      visor: { anoAnterior: 12, parcial: parc, padrao: parc != null && n > 1 ? n - 2 : null } });
  }
  /* update 8: mapa de vendas por estado (contornos do IBGE em brasil_uf.js) — segue o ano, o mês e as linhas da tela; azul (vendas não é alerta);
     clicar num estado mostra os 10 códigos mais vendidos ali e o Excel do estado inteiro */
  const RAMPA_V = [14, 30, 48, 68, 90];
  const corV = i => i == null ? "var(--thead)" : `color-mix(in srgb, var(--chart-1) ${RAMPA_V[i]}%, var(--card))`;
  const quebrasV = vals => { const v = vals.filter(x => x != null).sort((a, b) => a - b); return v.length ? [0.2, 0.4, 0.6, 0.8].map(p => v[Math.min(v.length - 1, Math.floor(p * v.length))]) : []; };
  let vufSeq = 0;
  const VUF = { med: "pecas", uf: null };          /* medida e estado escolhidos: continuam ao trocar de item */
  async function vendasMapa(el, filtro, item) {
    const B = window.PSD_BRASIL; if (!el) return; if (!B) { el.innerHTML = TW.card("Vendas por estado", TW.notice("Mapa indisponível: static/js/brasil_uf.js não foi carregado.", "amber")); return; }
    const meu = ++vufSeq; let d;
    try { d = await J("/api/vendas/uf?" + new URLSearchParams(filtro).toString()); } catch (e) { el.innerHTML = ""; return; }
    if (meu !== vufSeq) return;
    if (!d.available || d.sem_dados) { el.innerHTML = TW.card("Vendas por estado", nodata("VENDAS_FATURAMENTO_DETALHADO", ": as vendas por estado chegam na próxima sincronização")); return; }
    if (!d.por_uf.length) { el.innerHTML = TW.card("Vendas por estado", TW.empty("Sem vendas por estado neste período.")); return; }
    let med = VUF.med, sel = d.por_uf.some(r => r.uf === VUF.uf) ? VUF.uf : null; const titulo = item ? `Onde o ${esc(item)} vende` : "Vendas por estado";
    const por = Object.fromEntries(d.por_uf.map(r => [r.uf, r])), noMapa = d.por_uf.filter(r => B.uf[r.uf]);
    const fmt = v => med === "pecas" ? nf(v) : "R$ " + TW.curto(v), uni = med === "pecas" ? "peças" : "";
    const periodo = filtro.month ? `${MONTHS[+filtro.month].slice(0, 3)}/${filtro.year || "todos"}` : filtro.year || "todo o período";
    const desenha = () => {
      const val = u => por[u] ? por[u][med] : null, qb = quebrasV(Object.keys(B.uf).map(val)), cl = x => x == null ? null : qb.filter(t => x > t).length;
      const tot = noMapa.reduce((a, r) => a + r[med], 0), fora = d.por_uf.filter(r => !B.uf[r.uf]);
      const paths = Object.entries(B.uf).map(([u, g]) => `<path d="${g.d}" data-uf="${u}" tabindex="0" role="button" aria-pressed="${sel === u}" aria-label="${TW.UFN[u] || u}: ${val(u) == null ? "sem venda" : fmt(val(u)) + (uni ? " " + uni : "")}" fill="${corV(cl(val(u)))}" stroke="${sel === u ? "var(--tx)" : "var(--card)"}" stroke-width="${sel === u ? 4 : 1.2}"><title>${TW.UFN[u] || u}: ${val(u) == null ? "sem venda" : fmt(val(u))}</title></path>`).join("");
      const rot = Object.entries(B.uf).map(([u, g]) => `<text x="${g.x}" y="${g.y}" text-anchor="middle" dominant-baseline="central" font-size="${["DF", "SE", "AL", "RN", "PB", "ES", "RJ"].includes(u) ? 20 : 28}" font-weight="500" fill="${cl(val(u)) >= 3 ? "#fff" : "var(--tx)"}">${u}</text>`).join("");
      const leg = qb.length ? [null, ...qb].map((t, i) => `<span><i style="background:${corV(i)}"></i>${i === 0 ? "até " + fmt(qb[0]) : i === qb.length ? "acima de " + fmt(qb[i - 1]) : fmt(qb[i])}</span>`).join("") + '<span><i class="vazio"></i>sem venda</span>' : "";
      const R = sel && por[sel];
      const vis = R ? `<span class="m">${sel}</span><span class="n">${fmt(R[med])}</span><span class="u">${uni ? uni + ", " : ""}${nf(tot ? 100 * R[med] / tot : 0, 1)}% do total no mapa</span>`
        : `<span class="m">${esc(periodo)}</span><span class="n">${fmt(tot)}</span><span class="u">${med === "pecas" ? "peças vendidas" : "faturados, com IPI"} em ${nf(noMapa.length)} estados${fora.length ? `; sem estado ou exterior: ${fmt(fora.reduce((a, r) => a + r[med], 0))}` : ""}</span>`;
      let lado;
      if (R && item) lado = `<div class="psd-uftop"><h4>${esc(item)} em ${esc(TW.UFN[sel] || sel)}</h4><table class="vd-viz"><tbody><tr><td>Peças</td><td>${nf(R.pecas)}</td></tr><tr><td>Faturado, com IPI</td><td>${brl0(R.valor)}</td></tr><tr><td>Preço médio por peça</td><td>${R.pecas > 0 ? brl(R.valor / R.pecas) : "–"}</td></tr><tr><td>Parte das peças do item</td><td>${nf(100 * R.pecas / Math.max(1, d.por_uf.reduce((a, r) => a + r.pecas, 0)), 1)}%</td></tr></tbody></table><div class="ac"><button type="button" class="psd-btn" data-vuf-limpa>Ver regiões</button></div></div>`;
      else if (R) { const mx = Math.max(1, ...R.top.map(x => x[med]));
        lado = `<div class="psd-uftop"><h4>Mais vendidos em ${esc(TW.UFN[sel] || sel)}</h4><div class="qt">${nf(R.n_codigos)} códigos vendidos no estado</div>
          <table><tbody>${R.top.map((x, i) => `<tr><td class="r mu">${i + 1}</td><td>${pc(x.code)}${x.desc ? `<span class="d" title="${esc(x.desc)}">${esc(x.desc)}</span>` : ""}<div class="bar" style="width:${Math.max(4, 100 * x[med] / mx)}%"></div></td><td class="r">${nf(x.pecas)} pç</td><td class="r">R$ ${TW.curto(x.valor)}</td><td class="r mu">${nf(x.pct, 1)}%</td></tr>`).join("")}</tbody></table>
          <div class="ac">${TW.botao(`Baixar Excel de ${sel}`, { href: "/api/export/vendas_uf.xlsx?" + new URLSearchParams({ ...filtro, uf: sel }).toString(), icone: "download" })}<button type="button" class="psd-btn" data-vuf-limpa>Ver regiões</button></div></div>`; }
      else { const ac = {}; noMapa.forEach(r => { const g = B.uf[r.uf].regiao, a = ac[g] ||= { v: 0, ufs: [] }; a.v += r[med]; a.ufs.push(r); });
        const rows = Object.entries(ac).sort((a, b) => b[1].v - a[1].v), mx = Math.max(1, ...rows.map(r => r[1].v));
        lado = `<div class="psd-vreg">${rows.map(([g, a]) => { const t = a.ufs.slice().sort((x, y) => y[med] - x[med])[0];
          return `<div><div class="l"><span>${esc(B.regioes[g])}</span><b>${fmt(a.v)}</b></div><div class="tr"><div style="width:${100 * a.v / mx}%"></div></div><div class="s">maior estado: <button type="button" data-uf="${t.uf}">${t.uf}</button>, ${fmt(t[med])}</div></div>`; }).join("")}</div>`; }
      el.innerHTML = TW.card(titulo, `<div class="psd-vmapa"><div><div class="psd-vis">${vis}</div><svg viewBox="0 0 ${B.w} ${B.h}" class="psd-mapa mx-auto block h-auto max-h-[30rem] w-full" role="img" aria-label="Mapa do Brasil: vendas por estado">${paths}${rot}</svg><div class="psd-mleg">${leg}</div></div><div>${lado}</div></div>`,
        `<span class="text-sm text-mute">clique num estado para ver ${item ? "as vendas do item ali" : "os códigos mais vendidos"}</span><span class="psd-seg sm" role="group" aria-label="Medida do mapa"><button type="button" data-vmed="pecas" aria-pressed="${med === "pecas"}">Peças</button><button type="button" data-vmed="valor" aria-pressed="${med === "valor"}">R$</button></span>`);
    };
    const escolhe = u => { sel = VUF.uf = sel === u ? null : u; desenha(); };
    el.onclick = e => { const m = e.target.closest("[data-vmed]"); if (m) { med = VUF.med = m.dataset.vmed; desenha(); return; }
      if (e.target.closest("[data-vuf-limpa]")) { escolhe(sel); return; }
      const p = e.target.closest("[data-uf]"); if (p) escolhe(p.dataset.uf); };
    el.onkeydown = e => { const p = e.target.closest("path[data-uf]"); if (p && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); escolhe(p.dataset.uf); } };
    desenha(); return d;
  }
  async function vendas() {
    const P = new URLSearchParams(location.search), hoje = new Date();
    let year = P.has("year") ? P.get("year") : String(hoje.getFullYear()), month = "", cls = "", q = (P.get("q") || "").trim(), d, seq = 0, sseq = 0, anoAuto = !P.has("year");
    let linhas = (P.get("linhas") || "").split(",").filter(x => LIN.some(l => l[0] === x)); if (!linhas.length) linhas = ["amortecedor"];
    const VS = "text-sm text-mute", soBI = () => linhas.length === 1 && linhas[0] === "amortecedor";
    root.innerHTML = `<div class="flex flex-col gap-6"><div class="flex flex-col gap-3"><div class="vd-bar"><div class="vd-bus">${TW.ico("search")}<input id="vq" type="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="vsug" aria-autocomplete="list" aria-label="Buscar item" placeholder="Buscar item: a tela inteira passa a mostrar só ele" value="${esc(q)}"><button type="button" class="lp" data-vlimpa aria-label="Limpar a busca" ${q ? "" : "hidden"}>${TW.ico("x", "sm")}</button><div class="vd-sug" id="vsug" role="listbox" aria-label="Itens encontrados" hidden></div></div>
        <span id="vper" class="flex flex-wrap items-center gap-3"></span><div class="am-seg" id="vlin" role="group" aria-label="Linha"></div></div><div id="vaviso" class="${VS}" hidden></div></div>
      <div id="vitem" hidden></div><div id="vres"></div><div id="vbody">${waiting("Calculando a Curva A…")}</div><div id="vcon"></div></div>`;
    const seletor = () => { $("#vlin").innerHTML = LIN.map(([k, l]) => `<button type="button" data-lin="${k}" aria-pressed="${linhas.includes(k)}">${l}</button>`).join("");
      $("#vaviso").hidden = soBI(); $("#vaviso").textContent = "Com linha pesada ou kit, o total não bate com o BI."; };
    const url = () => { const u = new URLSearchParams(location.search); soBI() ? u.delete("linhas") : u.set("linhas", linhas.join(",")); q ? u.set("q", q) : u.delete("q"); history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : "")); };
    const liga = k => { linhas = linhas.includes(k) ? linhas.filter(x => x !== k) : [...linhas, k]; if (!linhas.length) linhas = ["amortecedor"]; seletor(); load(); };
    $("#vlin").onclick = e => { const b = e.target.closest("[data-lin]"); if (b) liga(b.dataset.lin); };

    /* a busca: a lista abre ao digitar; a tela muda depois de uma pausa, com Enter ou com o clique. Texto que só acha veículo não esvazia a tela: fica a lista para escolher */
    const inp = $("#vq"), sug = $("#vsug");
    const fecha = () => { sug.hidden = true; inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); };
    const aplica = t => { t = t.trim(); if (inp.value.trim() !== t) inp.value = t; $(".vd-bus .lp").hidden = !t; if (t === q) return; q = t; load(); };
    const escolhe = c => { sseq++; fecha(); aplica(c); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
    const sugere = async t => { const meu = ++sseq; let r; try { r = await J("/api/vendas/busca?" + new URLSearchParams({ q: t, linhas: linhas.join(",") })); } catch (e) { return null; }
      if (meu !== sseq) return null;
      sug.innerHTML = r.itens.map((x, i) => `<button type="button" role="option" id="vs${i}" tabindex="-1" data-vc="${esc(x.code)}"><b>${esc(x.code)}</b><span class="d">${esc([x.desc, x.veiculos].filter(Boolean).join(", "))}</span><span class="v">${brl0(x.valor)}</span></button>`).join("")
        + (r.n > 1 ? `<button type="button" role="option" id="vsn" tabindex="-1" class="so" data-vsoma>Somar os ${nf(r.n)} códigos com «${esc(t.toUpperCase())}»</button>` : "") + (r.itens.length ? "" : `<div class="nada">Nenhum item vendido com «${esc(t)}».</div>`);
      sug.hidden = false; inp.setAttribute("aria-expanded", "true"); return r; };
    const digitou = debounce(async () => { const t = inp.value.trim(); if (t.length < 3) return; const r = await sugere(t); if (!r) return;
      if (r.n === 1 && (!r.itens.length || r.itens[0].code === t.replace(/\s/g, "").toUpperCase())) {          /* sem sugestão = código exato de uma linha desligada: a faixa avisa */
        fecha(); aplica(t); return; }
      if (r.n && t.length >= 5) setTimeout(() => { if (inp.value.trim() === t) aplica(t); }, 200); }, 250);
    inp.oninput = () => { const t = inp.value.trim(); $(".vd-bus .lp").hidden = !t; if (t.length < 3) { sseq++; fecha(); } if (!t) aplica(""); digitou(); };
    inp.onkeydown = async e => { const l = [...sug.querySelectorAll("button")], i = l.findIndex(b => b.classList.contains("on"));
      if (e.key === "Escape" && !sug.hidden) { e.preventDefault(); fecha(); return; }
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !sug.hidden && l.length) { e.preventDefault(); const n = e.key === "ArrowDown" ? (i + 1) % l.length : (i <= 0 ? l.length : i) - 1; l.forEach((b, k) => b.classList.toggle("on", k === n)); inp.setAttribute("aria-activedescendant", l[n].id); return; }
      if (e.key !== "Enter") return; e.preventDefault(); if (!sug.hidden && i >= 0) { l[i].click(); return; }
      const t = inp.value.trim(); if (!t) return aplica(""); const r = await sugere(t); if (r && r.n) { fecha(); aplica(t); } };
    root.addEventListener("click", e => { const c = e.target.closest("[data-vc]"); if (c) return escolhe(c.dataset.vc); if (e.target.closest("[data-vsoma]")) return escolhe(inp.value);
      if (e.target.closest("[data-vlimpa]")) { sseq++; fecha(); aplica(""); inp.focus(); return; } const g = e.target.closest("[data-vliga]"); if (g) return liga(g.dataset.vliga); if (!e.target.closest(".vd-bus")) fecha(); });

    const load = async () => {
      const meu = ++seq, f = { year, month, linhas: linhas.join(","), q }; url(); $("#vbody").setAttribute("aria-busy", "true");
      let r, o; try { [r, o] = await Promise.all([J("/api/vendas/curva-a?" + new URLSearchParams(f)), J("/api/vendas/resumo?" + new URLSearchParams({ months: 24, linhas: f.linhas, q })).catch(() => null)]); } catch (e) { if (meu === seq) { $("#vbody").innerHTML = ""; fail(e); } return; }
      if (meu !== seq) return; d = r; $("#vbody").removeAttribute("aria-busy");
      if (!d.available) { $("#vbody").innerHTML = nodata("VENDAS_FATURAMENTO_DETALHADO"); return; }
      if (anoAuto && d.years.length && !d.years.includes(year)) { anoAuto = false; year = d.years[0]; return load(); }          /* virada do ano: sem venda ainda, abre no último ano com venda */
      anoAuto = false;
      if (!$("#vy")) { $("#vper").innerHTML = `<label class="flex items-center gap-2 ${VS}">Ano ${TW.select("vy", [["", "Todos"], ...d.years.map(y => [y, y])], year)}</label><label class="flex items-center gap-2 ${VS}">Mês ${TW.select("vm", [["", "Todos"], ...MONTHS.slice(1).map((m, i) => [i + 1, m])], month)}</label>`;
        $("#vy").onchange = e => { year = e.target.value; load(); }; $("#vm").onchange = e => { month = e.target.value; load(); }; }
      desenha(o, f);
    };
    const desenha = (o, f) => {
      const B = d.busca, um = B && B.item, per = month ? `${MONTHS[+month]} de ${year || "todos os anos"}` : year || "todo o período", grade = 'class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"', E = $("#vitem"), corpo = $("#vbody");
      if (B && !B.codigos.length) { E.hidden = true; $("#vres").innerHTML = ""; corpo.innerHTML = TW.empty(`Nenhum código vendido com «${esc(q)}».<div class="mt-3"><button type="button" class="psd-btn" data-vlimpa>Ver todas as vendas</button></div>`); return; }
      const volta = `<button type="button" class="psd-btn" data-vlimpa>${TW.ico("x", "sm")}Ver todas as vendas</button>`, foraLinha = um && !linhas.includes(um.linha) && LIN.find(l => l[0] === um.linha)[1];
      E.hidden = !B; E.innerHTML = !B ? "" : um ? `<div class="vd-item"><span class="c">${esc(um.code)}</span><span class="d"><b>${esc(um.desc || "Sem descrição no catálogo")}</b>${um.veiculos ? esc(um.veiculos) + "<br>" : ""}${foraLinha ? `É da linha «${esc(foraLinha)}», desligada no filtro` : um.n ? `Classe ${um.classe}, ${nf(um.n)}º de ${nf(B.de)} em ${per}` : `Sem venda em ${per}`}</span>${foraLinha ? `<button type="button" class="psd-btn" data-vliga="${um.linha}">Ligar ${esc(foraLinha)}</button>` : ""}<a class="psd-btn" href="/item/${encodeURIComponent(um.code.replace(/^MP-/, ""))}">Abrir a ficha</a>${volta}</div>`
        : `<div class="vd-item"><span class="c">${nf(B.codigos.length)} códigos</span><span class="d"><b>com «${esc(B.texto)}», somados</b>${esc(B.codigos.slice(0, 9).join(", "))}${B.codigos.length > 9 ? "…" : ""}</span>${volta}</div>`;
      vendasResumo($("#vres"), o, !!B);
      const C = d.classes, sk = ["A", "B", "C"].map(c => [c, C.n[c], C.valor_pct[c]]);
      corpo.innerHTML = `<div class="flex flex-col gap-6"><div ${grade}>${TW.kpi("Faturado", brl0(d.total_valor), per, "blue")}${TW.kpi("Quantidade", nf(d.total_qtd), "peças faturadas", "green")}
        ${um ? TW.kpi("Preço médio por peça", d.total_qtd > 0 ? brl(d.total_valor / d.total_qtd) : "–", "faturado ÷ peças, com IPI", "slate") + TW.kpi("Estados com venda", '<span id="vnuf">–</span>', `de 27 em ${per}`, "amber") : TW.kpi("SKUs", nf(d.skus), "códigos com faturamento", "slate") + TW.kpi("Curva A", `${nf(C.n.A)} SKUs`, `${nf(C.valor_pct.A, 1)}% do faturamento`, "amber")}</div>
        <div class="grid grid-cols-1 gap-6 xl:grid-cols-3"><div class="xl:col-span-2">${TW.card(um ? "Preço médio por peça, mês a mês" : B ? "Maiores entre os encontrados" : "Top 15 SKUs por valor faturado", '<div id="vh" class="chart"></div>')}</div>${um ? TW.card("Quem está em volta na curva", '<div id="vd"></div>') : TW.card("Participação por classe", '<div id="vd"></div><div class="mt-4">' + TW.table([{ h: "Classe" }, { h: "SKUs", r: true }, { h: "Faturado", r: true }, { h: "% do valor", r: true }],
          sk.map(([c, n, p]) => [`Classe ${c}`, nf(n), brl0((p || 0) * d.total_valor / 100), nf(p || 0, 1) + "%"]), { h: "" }) + "</div>")}</div>
        <div id="vuf"></div>
        ${TW.card("Curva ABC por produto", '<div id="vt"></div>', `<span class="flex flex-wrap items-center gap-3"><span id="vcount" class="${VS}"></span><span id="vc" class="flex gap-2"></span>${TW.botao("Baixar CSV", { attrs: 'id="vcsv"', icone: "download", secundario: true })}</span>`)}</div>`;
      if (B) for (const x of [$("#vres"), corpo]) { x.classList.remove("vd-troca"); void x.offsetWidth; x.classList.add("vd-troca"); }
      $("#vc").onclick = e => { const b = e.target.closest("[data-c]"); if (b) { cls = b.dataset.c; table(); } };
      $("#vcsv").onclick = () => TW.csv(TW.nome("Vendas (Curva A)" + (B ? " " + B.texto.replace(/[^\w-]/g, "") : "")), ["PRODUTO", "QTD", "VALOR", "pct", "acum_pct", "classe"], d.rows.map(r => [r.PRODUTO, r.QTD, r.VALOR, r.pct, r.acum_pct, r.classe]));
      vendasMapa($("#vuf"), f, um && um.code).then(m => { const n = $("#vnuf"); if (n && m && m.por_uf) n.textContent = nf(m.por_uf.filter(r => r.pecas > 0 && window.PSD_BRASIL.uf[r.uf]).length); });
      const vazio = t => `<div class="ch-empty">${t}</div>`;
      if (um) {
        const pm = ((o && o.meses) || []).filter(m => m.qtd > 0 && m.valor > 0);
        pm.length ? PSDCharts.line($("#vh"), { x: pm.map(m => m.mes), series: [{ name: "preço médio, com IPI", y: pm.map(m => Math.round(100 * m.valor / m.qtd) / 100) }], fmt: v => "R$ " + nf(v, 2), height: 290 }) : $("#vh").innerHTML = vazio("Sem vendas nos últimos 24 meses.");
        $("#vd").innerHTML = um.n ? `<table class="vd-viz"><tbody>${um.vizinhos.map(v => `<tr class="${v.PRODUTO === um.code ? "eu" : ""}"><td>${nf(v.n)}º</td><td>${v.PRODUTO === um.code ? esc(v.PRODUTO) : `<button type="button" class="psd-link" data-vc="${esc(v.PRODUTO)}">${esc(v.PRODUTO)}</button>`}</td><td>${v.classe}</td><td>${brl0(v.VALOR)}</td></tr>`).join("")}</tbody></table>` : vazio(`Sem venda em ${per}.`);
      } else {
        const top = d.rows.slice(0, 15);
        top.length ? PSDCharts.hbars($("#vh"), { labels: top.map(r => r.PRODUTO), values: top.map(r => r.VALOR), name: "faturado no período", fmt: v => "R$ " + TW.curto(v) }) : $("#vh").innerHTML = vazio("Sem vendas no período.");
        PSDCharts.donut($("#vd"), { labels: sk.map(([c, n]) => `Classe ${c}, ${nf(n)} SKUs`), values: sk.map(s => s[2] || 0), colors: ["--chart-1", "--chart-2", "--chart-3"], fmtParte: p => `${p.l.slice(7, 8)} ${nf(p.v, 1)}%` });
      }
      table();
    };
    const table = () => {
      const v = d.rows.filter(r => !cls || r.classe === cls), TONE = { A: "blue", B: "green", C: "slate" };
      $("#vc").innerHTML = [["", "Todas"], ["A", "A"], ["B", "B"], ["C", "C"]].map(([k, l]) => `<button type="button" data-c="${k}" aria-pressed="${cls === k}" class="rounded-full border px-3 py-1.5 text-xs font-semibold ${cls === k ? "border-blue-500 bg-blue-500 text-white" : "border-line bg-card text-ink hover:bg-slate-500/10"}">${l}</button>`).join("");
      $("#vcount").textContent = `${nf(v.length)} de ${nf(d.busca ? d.busca.de : d.rows.length)} SKUs`;
      const filtra = c => d.busca && d.busca.item ? "" : `<button type="button" class="vd-so" data-vc="${esc(c)}" title="Ver só o ${esc(c)} na tela inteira" aria-label="Ver só o ${esc(c)} na tela inteira">${TW.ico("search", "sm")}</button>`;
      $("#vt").innerHTML = TW.table([{ h: "#", r: 1 }, { h: "Produto" }, { h: "Qtd", r: 1 }, { h: "Valor faturado", r: 1 }, { h: "%", r: 1 }, { h: "% acumulado" }, { h: "Classe" }],
        v.map(r => [nf(r.n), pc(r.PRODUTO) + filtra(r.PRODUTO), nf(r.QTD), brl(r.VALOR), nf(r.pct, 2) + "%", `<div class="flex items-center gap-2"><div class="h-1.5 w-24 overflow-hidden rounded-full bg-slate-500/20"><div class="h-full rounded-full bg-blue-500" style="width:${Math.min(100, r.acum_pct)}%"></div></div><span class="tabular-nums text-mute">${nf(r.acum_pct, 1)}%</span></div>`, TW.badge(r.classe, TONE[r.classe])]));
    };
    seletor(); conciliar($("#vcon")); load();
  }

  // (Garantia: telas/garantia.js — servidor, view ANALITICO_GARANTIA_DEVOLUCAO, etapa 18)
  // ───────────────────────── FOB (preços de compra em US$) ─────────────────────────
  async function fob() {
    const st = { q: "", filtro: "", page: 1 }; let msg = "", d;
    root.innerHTML = `<div class="flex flex-col gap-6"><div id="fup"></div><div id="fbody">${waiting("Carregando FOB…")}</div></div>`;
    const money = v => v == null ? "–" : Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const upload = () => { $("#fup").innerHTML = TW.card("Planilha FOB", `${TW.zonaPlanilha({ id: "ffile", titulo: "Enviar a tabela FOB (TABELA-PRECO)", dica: "XLSX; arraste para cá, cole com Ctrl+V ou clique. Reenviar substitui a versão anterior. Só administrador." })}
        <div class="mt-4">${msg}</div>`);
      TW.ligarPlanilha("#ffile", { receber: async ([f]) => { const fd = new FormData(); fd.append("file", f); msg = waiting(`Importando ${esc(f.name)}…`); upload();
        try { const r = await J("/api/fob/import", { method: "POST", body: fd });
          msg = TW.notice(`FOB importado: <b>${nf(r.itens_fob)}</b> itens (de ${nf(r.linhas_fob)} linhas; ${nf(r.codigo_como_chave || 0)} pelo próprio código AMD, ${nf(r.via_relativo || 0)} pelo item PERFECT relativo, ${nf(r.sem_partnumber)} sem código PERFECT, ${nf(r.partnumber_repetido)} repetidos juntados). <b>${nf(r.com_fob)}</b> produtos receberam FOB; ${nf(r.sem_fob)} ficaram sem; ${nf(r.fob_sem_produto)} itens do FOB não existem no catálogo.`, "blue"); upload(); load(); }
        catch (er) { msg = TW.notice(esc(er.message), "red"); upload(); } } });
    };
    // etapa 22 · 3ª rodada: só a resposta da ÚLTIMA busca é desenhada (as antigas chegavam depois e tomavam o lugar), e a barra de busca é desenhada uma vez
    // só — a resposta troca os cartões e a tabela, não o que está sendo digitado.
    let seq = 0, casca = false;
    const load = async () => {
      const meu = ++seq; if (casca) $("#ftab").style.opacity = .5;
      let r; try { r = await J("/api/fob?" + new URLSearchParams({ q: st.q, filtro: st.filtro, page: st.page, size: 100 }).toString()); } catch (e) { if (meu === seq) { if (casca) $("#ftab").style.opacity = 1; fail(e); } return; }
      if (meu !== seq) return;
      d = r;
      if (!d.available) { casca = false; $("#fbody").innerHTML = TW.empty("Nenhuma tabela FOB importada ainda. Envie a planilha acima."); return; }
      if (!casca) {
        $("#fbody").innerHTML = `<div class="flex flex-col gap-6"><div id="fkpi" class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"></div>
          ${TW.card("FOB por produto", `<div class="mb-4 flex flex-wrap items-center gap-3"><div class="min-w-[220px] flex-1">${TW.input("fq", "Buscar código, descrição ou código do fornecedor…")}</div>${TW.select("ff", [["", "Todos"], ["com", "Só com FOB"], ["sem", "Só sem FOB"]], st.filtro)}${TW.botao("Baixar página (CSV)", { attrs: 'id="fcsv"', icone: "download", secundario: true })}</div><div id="ftab"></div>`)}</div>`;
        const fq = $("#fq"); fq.value = st.q; fq.oninput = debounce(e => { st.q = e.target.value.trim(); st.page = 1; load(); }, 300);
        $("#ff").onchange = e => { st.filtro = e.target.value; st.page = 1; load(); };
        $("#fcsv").onclick = () => TW.csv(TW.nome("FOB (preços de compra)"), ["codigo", "descricao", "fob", "fob_ewin", "fob_zs", "fob_xgm", "melhor_fornecedor", "origem", "data", "cod_fornecedor", "fora_do_catalogo"], d.rows.map(r => [r.perfect_code, r.description, r.fob, r.fob_ewin, r.fob_zs, r.fob_xgm, r.fob_fornecedor, r.fob_origem, r.fob_data, r.fob_cod_fornecedor, [r.des && "DES", r.rd && "R-D"].filter(Boolean).join(" / ")]));
        casca = true;
      }
      const S = d.summary, pages = Math.max(1, Math.ceil(d.total / d.size));
      $("#fkpi").innerHTML = `${TW.kpi("Produtos do catálogo", nf(S.catalogo), `${nf(S.itens_fob)} itens na tabela FOB`, "blue")}${TW.kpi("Com FOB", nf(S.com_fob), `${nf(S.catalogo ? 100 * S.com_fob / S.catalogo : 0, 0)}% do catálogo`, "green")}
        ${TW.kpi("Sem FOB", nf(S.sem_fob), "produtos sem preço na tabela", S.sem_fob ? "amber" : "green")}${TW.kpi("FOB médio", S.fob_medio == null ? "–" : "US$ " + money(S.fob_medio), `importado em ${dmy(S.carregado_em)} · ${nf(S.fob_sem_produto)} do FOB fora do catálogo`, "slate")}`;
      const tab = $("#ftab"); tab.style.opacity = 1;
      tab.innerHTML = `${TW.table([{ h: "Código" }, { h: "Descrição", nw: false }, { h: "FOB mín. (US$)", r: 1 }, { h: "Melhor preço" }, { h: "E-WIN", r: 1 }, { h: "ZS", r: 1 }, { h: "XGM", r: 1 }, { h: "Cód. fornecedor" }],
            d.rows.map(r => { const v = [r.fob_ewin, r.fob_zs, r.fob_xgm].filter(x => x != null), mn = v.length ? Math.min(...v) : null;
              const cel0 = x => x == null ? "–" : Math.abs(x - mn) < 1e-9 ? `<span class="psd-fob-min" title="Melhor preço">${money(x)}</span>` : money(x);          // etapa 22 · Q6: o menor em verde (empate: os dois)
              /* update 11: o administrador clica no preço para mudar (ou incluir); «manual» = mudado à mão, vale até voltar ao da planilha */
              const cel = (x, forn) => { const m = (r.manual || {})[forn], tag = m ? ` <span class="psd-fob-man" title="Mudado por ${esc(m.por || "–")} em ${esc(dmy(m.em))}; na planilha: ${m.valor_planilha == null ? "sem preço" : money(m.valor_planilha)}">manual</span>` : "";
                return admin ? `<button type="button" class="psd-fob-ed" data-fed="${esc(r.perfect_code)}" data-forn="${forn}">${x == null ? '<span class="vz">–</span><span class="inc">+ incluir</span>' : cel0(x)}${tag}</button>` : cel0(x) + tag; };
              const fora = [r.des && TW.badge("DES", "violet"), r.rd && TW.badge("R-D", "green")].filter(Boolean).join(" ");   // item só de DES/R-D (fora do catálogo), achado pela busca
              const cod = r.des ? PSD.fcodrd("des", r.perfect_code) : r.rd ? PSD.fcodrd("rd", r.perfect_code) : PSD.fcod(null, r.perfect_code);          // update 21: etiqueta (DES/R-D abre a janela deles)
              return [`${cod}${fora ? " " + fora : ""}`, esc(r.description || ""), r.fob == null ? TW.badge("sem FOB", "amber") : `<b>${money(r.fob)}</b>`,
                r.fob_fornecedor ? `${String(r.fob_fornecedor).split(" / ").map(f => TW.badge(f, FORN[f] || "slate")).join(" ")} ${esc(r.fob_origem || "")} ${r.fob_data ? dmy(r.fob_data) : ""}` : "–",
                cel(r.fob_ewin, "E-WIN"), cel(r.fob_zs, "ZS"), cel(r.fob_xgm, "XGM"), esc(r.fob_cod_fornecedor || "–")]; }))}
          <div class="mt-3 flex items-center justify-between text-sm text-mute"><span>${nf(d.total)} produto(s), página ${d.page} de ${pages}</span>${pages > 1 ? `<span class="flex gap-2">${TW.btn("fpv", "‹ Anterior")}${TW.btn("fnx", "Próxima ›")}</span>` : ""}</div>`;
      if (pages > 1) { $("#fpv").disabled = d.page <= 1; $("#fnx").disabled = d.page >= pages; $("#fpv").onclick = () => { st.page--; load(); }; $("#fnx").onclick = () => { st.page++; load(); }; }
    };
    /* update 11: editor do preço (caixinha ao lado da célula): Enter salva, Esc fecha; «Voltar ao da planilha» quando o valor é manual */
    let admin = false; try { admin = !!(await J("/api/auth/me")).admin; } catch (e) { }
    const fechaEd = () => { const p = document.getElementById("psd-fobpop"); if (p) p.remove(); };
    const salva = async (code, forn, valor) => {
      try { const r = await J("/api/fob/" + encodeURIComponent(code), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fornecedor: forn, valor }) });
        fechaEd(); TW.toast(valor == null ? `${code}, ${forn}: voltou ao preço da planilha` : `${code}, ${forn}: FOB ${money(r.valor)} salvo`, { tom: "ok" }); load(); } catch (er) { TW.erro(er); } };
    root.addEventListener("click", e => { const b = e.target.closest(".psd-fob-ed"); if (!b) { if (!e.target.closest("#psd-fobpop")) fechaEd(); return; }
      fechaEd(); const r = d.rows.find(x => x.perfect_code === b.dataset.fed) || {}, forn = b.dataset.forn, col = { "E-WIN": "fob_ewin", ZS: "fob_zs", XGM: "fob_xgm" }[forn], m = (r.manual || {})[forn];
      const pl = m ? m.valor_planilha : r[col], box = b.getBoundingClientRect(), pop = document.createElement("div");
      pop.id = "psd-fobpop"; pop.className = "psd-fobpop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", `FOB ${forn} do ${b.dataset.fed}`);
      pop.innerHTML = `<b>${esc(forn)}, ${esc(b.dataset.fed)}</b><p>Na planilha: <b>${pl == null ? "sem preço" : money(pl)}</b>${m ? `. Mudado por ${esc(m.por || "–")} em ${esc(dmy(m.em))}` : ""}</p>
        <input type="text" inputmode="decimal" value="${r[col] == null ? "" : r[col]}" aria-label="Novo FOB (US$)" placeholder="US$">
        <div class="bt">${m ? '<button type="button" class="psd-btn" data-pl>Voltar ao da planilha</button>' : ""}<button type="button" class="psd-btn" data-x>Cancelar</button><button type="button" class="psd-btn prim" data-ok>Salvar</button></div>`;
      document.body.appendChild(pop);
      pop.style.top = Math.min(innerHeight - pop.offsetHeight - 8, box.bottom + 6) + "px"; pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, box.right - pop.offsetWidth)) + "px";
      const inp = pop.querySelector("input"); inp.focus(); inp.select();
      const ok = () => { const t = inp.value.trim(); if (!t) return TW.toast("Digite o valor em US$.", { tom: "aviso" }); salva(b.dataset.fed, forn, t); };
      inp.onkeydown = ev => { if (ev.key === "Enter") ok(); if (ev.key === "Escape") fechaEd(); };
      pop.onclick = ev => { if (ev.target.closest("[data-ok]")) ok(); else if (ev.target.closest("[data-x]")) fechaEd(); else if (ev.target.closest("[data-pl]")) salva(b.dataset.fed, forn, null); };
    });
    upload(); load();
  }

  return { pages: { "pedidos-aberto": pedidos, vendas, fob } };
};
