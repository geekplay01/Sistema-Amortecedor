/* Tela · Desenvolvimento e Redesenvolvimento (etapa 20 · Q2/Q3/Q4; etapa 21: chave de linha, marca, itens = linhas do servidor).
   Chave de linha no topo (família do servidor: amortecedor · moto · linha pesada). Abre «em andamento» (aplicações que ainda não são ITEM RECEBIDO);
   a esteira de estágios troca o estágio; «Falta» filtra pelo que está pendente e todo sub status do servidor fica em «Mais filtros» (update 50).
   Itens = linhas do servidor (como o sistema PERFECT conta); a lista agrupa por código. Nada é marcado à mão. As colunas à vista são escolha da pessoa.
   Curtidos primeiro (desempate: status mais avançado). Filtros na URL. Detalhe do item: clique no código (data-rd → PSD.rdOpen, no núcleo).
   As regras da tela ficam em Configurações › Regras das telas. */
(function () {
  const { $, esc, J, root, fail, dwFill } = PSD;
  const TW = window.PSDTW, { nf, badge, kpi, notice } = TW;
  const CHAVES = ["linha", "q", "status", "sub", "flag", "curtiu", "supplier", "marca", "negociacao", "vendas", "controladoria", "catalog", "sample", "ordem"];
  const MAIS_SUBS = ["negociacao", "vendas"];         // sub status com chave própria na URL; os outros vão em `sub` (coluna:valor)
  /* update 50: os chips «Falta» [rótulo, coluna do servidor, valor]; a compra usa a pendência `pend_compras`, a mesma da Compra de amostras */
  const FALTA = [["Desenho do fornecedor", "desenho", "PENDENTE DESENHO FORNECEDOR"], ["Projeto", "projeto", "PENDENTE PROJETO"], ["Vendas", "vendas", "PENDENTE VENDAS"], ["Negociação", "negociacao", "PENDENTE NEGOCIAÇÃO"], ["Nº Inmetro", "inmetro", "Em aprovação"]];
  const COLS = [["curt", "Curtidas", 1], ["st", "Status", 1], ["falta", "O que falta", 1], ["fob", "FOB (US$)", 1], ["vei", "Veículo", 1], ["forn", "Fornecedor", 1], ["amo", "Amostra", 1], ["inm", "Inmetro", 0], ["apl", "Aplicações", 0], ["des", "Descrição", 0], ["cat", "Catálogo", 0], ["dw", "Desenho", 0]];
  const STATUS_ORDEM = ["PENDENTE COD. PERFECT", "PENDENTE PARTNUMBER FORNECEDOR", "PENDENTE CONFIRMAÇÃO", "EM COTAÇÃO", "PEDIDO CONFIRMADO", "FINALIZANDO CIT", "ITEM RECEBIDO"];
  const TOM = { "ITEM RECEBIDO": "green", "FINALIZANDO CIT": "blue", "PEDIDO CONFIRMADO": "violet", "EM COTAÇÃO": "amber" };
  const ANDAMENTO = "andamento", TODOS = "todos", RECEBIDO = "ITEM RECEBIDO";
  const curtidas = r => `<span class="whitespace-nowrap tabular-nums"><span class="${r.curtiu ? "font-bold text-emerald-600" : "text-mute"}" title="Curtiu">▲ ${r.curtiu || 0}</span> <span class="${r.nao_curtiu ? "font-bold text-red-600" : "text-mute"}" title="Não curtiu">▼ ${r.nao_curtiu || 0}</span></span>`;
  /* etapa 23 · Q2: caixa normal («Em cotação»); siglas ficam em maiúsculas. Nos filtros o status continua como o servidor manda */
  const frase = s => { const t = String(s || "").toLowerCase().replace(/\b(cit|pn|oem|erp)\b/g, m => m.toUpperCase()); return t.charAt(0).toUpperCase() + t.slice(1); };
  const statusCell = s => (s || "").split(" · ").filter(Boolean).map(x => badge(frase(x.replace(" FORNECEDOR", "")), TOM[x] || "slate")).join("<br>") || "–";
  const clip = (t, w = "max-w-[16rem]") => t ? `<span class="block truncate ${w}" title="${esc(t)}">${esc(t)}</span>` : '<span class="text-mute">–</span>';
  /* bolinha do sub status: finalizado = verde · reprovado = vermelho · o resto (pendente…) = laranja */
  const tom = v => /REPROVAD/.test(v) ? "no" : /FINALIZAD|CONCLU|APROVAD/.test(v) ? "ok" : "";
  /* update 8: situação Inmetro — selo âmbar «Inmetro em aprovação», o nº em cinza, nada quando fora do certificado */
  const inmCell = m => !m || m.sit === "fora" ? '<span class="text-mute">–</span>' : `<span class="psd-inm${m.sit === "aprovacao" ? " am" : ""}">${m.sit === "aprovacao" ? "Inmetro em aprovação" : "Inmetro"}${m.num ? (m.sit === "aprovacao" ? ", " : " ") + esc(m.num) : ""}</span>`;
  /* update 50 «O que falta»: um pendente (ou reprovado) por linha; os finalizados somados, com os nomes na dica */
  const faltaCell = subs => { const vs = [...new Map((subs || []).map(x => [x.v, x])).values()], ok = vs.filter(x => tom(x.v) === "ok"), f = vs.filter(x => tom(x.v) !== "ok");
    return vs.length ? `<div class="psd-sublist">${f.map(x => `<span title="Sub status ${esc(x.l.toLowerCase())}: ${esc(x.v)}"><i class="psd-sd ${tom(x.v)}"></i>${esc(frase(x.v.replace(/^PENDENTE /, "")))}</span>`).join("")}${ok.length ? `<span title="${esc(ok.map(x => x.v).join(", "))}"><i class="psd-sd ok"></i>${f.length ? "+" : ""}${ok.length} ${ok.length === 1 ? "finalizado" : "finalizados"}</span>` : ""}</div>` : '<span class="text-mute">–</span>'; };
  /* só o preço do fornecedor do item; planilha, variação e os outros fornecedores na dica (o detalhe do item mostra os cartões) */
  const fobCell = f => { const it = (f || {}).item || {}, dica = f ? [it.fornecedor, it.planilha != null ? `planilha ${nf(it.planilha, 2)}` : "", it.varia ? `varia de ${nf(it.varia[0], 2)} a ${nf(it.varia[1], 2)}` : "", ...(f.comparar || []).map(c => `${c.rotulo === "vigente" ? "vigente " : ""}${c.fornecedor}: ${c.preco != null ? nf(c.preco, 2) : "sem FOB"}`)].filter(Boolean).join(", ") : "";
    return it.preco != null ? `<span class="psd-fob-min" title="${esc(dica)}">${nf(it.preco, 2)}</span>` : `<span class="text-mute" title="${esc(dica)}">–</span>`; };
  const curto = d => { const x = TW.dmy(d); return x.slice(0, 6) + x.slice(8); };          /* 05/12/26 */

  function rdPage(k) {
    const slug = k === "des" ? "desenvolvimento" : "redesenvolvimento";
    const F = TW.filtros(slug, CHAVES); let pg = 1, fc = null, d = null, timer;
    root.innerHTML = `<div class="flex flex-col gap-4">
      <div class="psd-topol"><div id="rlin" class="psd-est psd-linha" role="group" aria-label="Linha do produto"></div><a id="rval" class="psd-lk" href="/validacao?kind=${k}">Validar desenhos</a></div>
      <section aria-label="Estágios"><div id="rest" class="psd-est"></div></section>
      <div id="rbar"></div>
      <div id="rmeta" class="text-sm text-mute"></div>
      <div id="rt"></div><div id="rp" class="flex items-center justify-center gap-3 text-sm text-mute"></div>
    </div>`;

    /* estágio efetivo: vazio na URL = em andamento; «todos» = sem filtro de estágio */
    const estagio = s => s.status || ANDAMENTO;
    const api = s => { const o = { ...s, status: estagio(s) === TODOS ? "" : estagio(s) }; return new URLSearchParams(o).toString(); };
    const nomeEstagio = v => v === ANDAMENTO ? "Em andamento" : v === TODOS ? "Todos os estágios" : v;
    /* o que muda os contadores (facetas): estágio, linha e marca */
    const chaveFc = s => [estagio(s), s.linha || "", s.marca || ""].join("|");

    const CURT = { sim: "Curtidos ▲", sem: "Sem curtida", nao: "Com «não curtiu» ▼" }, CAT = { sim: "Já no catálogo", nao: "Fora do catálogo" }, AMO = { comprada: "Comprada", enviada: "Enviada", nenhuma: "Sem amostra" }, ORD = { status: "Status mais avançado", codigo: "Código" };
    const NOMES = { status: "Estágio", sub: "Sub status", flag: "Pendência", supplier: "Fornecedor", curtiu: "Curtidas", marca: "Marca", negociacao: "Negociação", vendas: "Vendas", controladoria: "Controladoria", catalog: "Catálogo", sample: "Amostra", ordem: "Ordem", q: "Busca" };
    const subVal = (kk, f) => { const g = fc.subs.find(x => x.key === kk) || { values: [] }, x = g.values.find(y => (y.f || y.v) === f); return x ? x.v : f.replace(/^@/, ""); };
    const subNome = v => { const [kk, ...r] = v.split(":"), g = (fc.subs.find(x => x.key === kk) || {}).label || kk; return `${g}: ${subVal(kk, r.join(":"))}`; };
    const linNome = v => (fc.familias.find(x => x.v === v) || { t: v }).t;
    const marcaNome = v => v === "todas" ? "Todas as marcas" : v;
    let maisAberto = false;
    const desenharFiltros = () => {
      const s = F.get(), e = fc.etapa;
      const val = (kk, v) => kk === "status" ? nomeEstagio(v) : kk === "sub" ? subNome(v) : kk === "linha" ? linNome(v) : kk === "marca" ? marcaNome(v) : MAIS_SUBS.includes(kk) ? subVal(kk, v) : kk === "controladoria" ? "Pendente controladoria"
        : kk === "flag" ? (PSD.FLG[v] ? PSD.FLG[v][0] : v) : ({ curtiu: CURT, catalog: CAT, sample: AMO, ordem: ORD }[kk] || {})[v] || v;
      const subOps = kk => ((fc.subs.find(g => g.key === kk) || {}).values || []).map(x => ({ v: x.f || x.v, l: x.v, n: x.l }));
      /* cada coluna de sub status do servidor vira um grupo; os valores sem itens ficam fora (menos o que está filtrado) */
      const subsMais = fc.subs.filter(g => g.values.length && !MAIS_SUBS.includes(g.key)).map(g => { const at = (s.sub || "").startsWith(g.key + ":") ? s.sub : "";
        return { k: "sub", rotulo: g.label, atual: at, opcoes: g.values.map(x => ({ v: `${g.key}:${x.f || x.v}`, l: x.v, n: x.l, t: cod(x.n) })).filter(x => x.n || x.v === at) }; }).filter(g => g.opcoes.length);
      const falta = FALTA.map(([l, g, v]) => { const x = ((fc.subs.find(y => y.key === g) || {}).values || []).find(y => y.v === v); if (!x || !x.l) return null;
        const proprio = MAIS_SUBS.includes(g), kk = proprio ? g : "sub", vv = (proprio ? "" : g + ":") + (x.f || x.v); return { k: kk, v: vv, l, n: x.l, on: s[kk] === vv }; }).filter(Boolean);
      const padrao = fc.marca_padrao, marcas = fc.marcas.filter(x => x.v !== "(SEM MARCA)");
      const marcaOps = padrao === "TODAS" ? marcas.map(x => ({ v: x.v, l: x.v, n: x.l }))
        : [{ v: "todas", l: "Todas as marcas", n: fc.marcas.reduce((a, x) => a + x.l, 0) }, ...marcas.filter(x => x.v !== padrao).map(x => ({ v: x.v, l: x.v, n: x.l }))];
      TW.pintarBarra($("#rbar"), {
        busca: { valor: s.q, ph: "Código, descrição, veículo, fornecedor…" },
        principais: [{ k: "supplier", rotulo: "Fornecedor", tipo: "lista", atual: s.supplier || "", opcoes: [{ v: "", l: "Todos" }, ...TW.ops(fc.supplier)] }],
        mais: [{ k: "curtiu", rotulo: "Curtidas", atual: s.curtiu || "", opcoes: [{ v: "sim", l: CURT.sim, n: e.curtidos_l }, { v: "sem", l: CURT.sem }, { v: "nao", l: CURT.nao, n: e.nao_curtidos_l }] },
               ...subsMais,
               { k: "negociacao", rotulo: "Negociação", atual: s.negociacao || "", opcoes: subOps("negociacao") },
               { k: "vendas", rotulo: "Vendas", atual: s.vendas || "", opcoes: subOps("vendas") },
               ...(k === "des" ? [{ k: "controladoria", rotulo: "Controladoria", atual: s.controladoria || "", opcoes: [{ v: "1", l: "Pendente controladoria", n: fc.controladoria }] }] : []),
               { k: "marca", rotulo: padrao === "TODAS" ? "Marca" : `Marca (padrão: ${padrao}, como no sistema PERFECT)`, atual: s.marca || "", opcoes: marcaOps },
               { k: "catalog", rotulo: "Catálogo", atual: s.catalog || "", opcoes: Object.entries(CAT).map(([v, l]) => ({ v, l })) },
               { k: "sample", rotulo: "Amostra", atual: s.sample || "", opcoes: Object.entries(AMO).map(([v, l]) => ({ v, l })) },
               { k: "ordem", rotulo: "Ordenar por (padrão: mais curtidos)", atual: s.ordem || "", opcoes: Object.entries(ORD).map(([v, l]) => ({ v, l })) }],
        aberto: maisAberto,
        atalhos: [{ t: "Falta" }, { k: "flag", v: "pend_compras", l: "Compra da amostra", n: fc.flags.pend_compras, on: s.flag === "pend_compras", forte: true }, ...falta, { t: "Atalho" }, { k: "curtiu", v: "sim", l: "▲ Curtidos", n: e.curtidos_l, on: s.curtiu === "sim" }],
        etiquetas: TW.etiquetas(s, NOMES, val),
        acoes: C.botao() + TW.botao("Baixar Excel", { href: `/api/export/${slug}.xlsx?${api(s)}`, icone: "download" })
      });
    };
    /* contagem principal = itens (linhas do servidor, como o sistema PERFECT); embaixo, os códigos distintos — etapa 23 · Q3: só quando diferem dos itens */
    const cod = n => `${nf(n)} código${n === 1 ? "" : "s"}`;
    const apoio = (n, l, extra = "") => [extra, n !== l ? cod(n) : (extra ? "" : "itens")].filter(Boolean).join(", ");
    const botaoEstagio = (v, t, n, l, cls = "", extra = "") => `<button type="button" data-est="${esc(v)}" class="${cls}" aria-pressed="${estagio(F.get()) === v}" title="${nf(l)} item(ns), ${cod(n)}"><span class="t">${esc(t)}</span><span class="n">${nf(l)}</span><span class="l">${apoio(n, l, extra)}</span></button>`;
    const desenharLinhas = () => {
      const atual = fc.linha;
      $("#rlin").innerHTML = fc.familias.map(x => `<button type="button" data-lin="${esc(x.v)}" aria-pressed="${x.v === atual}" title="${nf(x.l)} itens em andamento, ${cod(x.n)}"><span class="t">${esc(x.t)}</span><span class="n">${nf(x.l)}</span></button>`).join("");
    };
    const desenharEstagios = () => {
      const est = [...fc.esteira].sort((a, b) => STATUS_ORDEM.indexOf(a.v) - STATUS_ORDEM.indexOf(b.v)), rec = est.find(x => x.v === RECEBIDO);
      $("#rest").innerHTML = botaoEstagio(ANDAMENTO, "Em andamento", fc.andamento.n, fc.andamento.l, "soma") +
        est.filter(x => x.v !== RECEBIDO).map(x => botaoEstagio(x.v, frase(x.v), x.n, x.l)).join("") +
        (rec ? botaoEstagio(RECEBIDO, "Item recebido", rec.n, rec.l, "fim", "fim do ciclo") : "") + botaoEstagio(TODOS, "Todos", fc.total, fc.lines);
    };
    const C = TW.colunas("rd", COLS, () => tabela());
    const tabela = () => { if (!d) return;
      $("#rt").innerHTML = C.tabela([{ h: "Código" }, ...COLS.map(([kk, l]) => ({ k: kk, h: l, r: kk === "apl", nw: kk === "falta" ? false : undefined }))], d.rows.map(r => [PSD.fcodrd(k, r.code),
        curtidas(r), statusCell(r.statuses), faltaCell(r.subs), fobCell(r.fob), clip([r.makes, r.vehicles].filter(Boolean).join(" "), "max-w-[9rem]"), clip(r.suppliers, "max-w-[8rem]"),
        r.sent ? `enviada ${curto(r.sent)}` : r.bought ? `comprada ${curto(r.bought)}` : '<span class="text-mute">–</span>', inmCell(r.inmetro), nf(r.n_rows), clip(r.description, "max-w-[18rem]"),
        r.product_id ? PSD.fcod(r.product_id, r.code) : '<span class="text-mute">–</span>', `<span data-dw="${esc(r.code)}"></span>`]), { h: "max-h-[65vh]" });
      dwFill($("#rt")); };

    const carregar = async () => {
      const s = F.get(), qs = api(s) + "&page=" + pg;
      $("#rt").innerHTML = PSDTW.carregando("Carregando itens…");
      try {
        d = await J(`/api/rd/${k}?` + qs); const pages = Math.max(1, Math.ceil(d.total / d.size)), ativos = Object.keys(s).filter(x => x !== "ordem" && x !== "linha").length;
        $("#rmeta").innerHTML = `<b class="text-ink">${nf(d.linhas)}</b> item(ns)${d.total !== d.linhas ? ` (${cod(d.total)})` : ""} em «${esc(nomeEstagio(estagio(s)))}», ${esc(linNome(fc.linha))}${fc.marca !== "TODAS" ? `, marca ${esc(fc.marca)}` : ""}${ativos ? `, ${ativos} filtro(s) ativo(s)` : ""}`;
        tabela();
        $("#rp").innerHTML = pages > 1 ? `<button type="button" data-p="${pg - 1}" class="rounded-lg border border-line bg-card px-3 py-1.5 text-ink" ${pg < 2 ? "disabled" : ""}>‹</button> Página ${pg} de ${pages} <button type="button" data-p="${pg + 1}" class="rounded-lg border border-line bg-card px-3 py-1.5 text-ink" ${pg >= pages ? "disabled" : ""}>›</button>` : "";
      } catch (e) { $("#rt").innerHTML = notice(esc(e.message), "red"); }
    };
    /* estágio, linha e marca mudam os contadores (quadro de sub status, esteira, chave de linha) → busca as facetas de novo */
    const aplicar = async (patch, logo = false) => {
      const antes = chaveFc(F.get()); if (patch) F.set(patch); pg = 1;
      if (chaveFc(F.get()) !== antes) { try { await facetas(); } catch (e) { return fail(e); } }
      desenharLinhas(); desenharFiltros(); desenharEstagios(); clearTimeout(timer); timer = setTimeout(carregar, logo ? 0 : 250);
    };

    TW.ligarBarra($("#rbar"), { set: (kk, v) => aplicar({ [kk]: v }, true), busca: t => aplicar({ q: t }, true), limpar: () => { const a = chaveFc(F.get()); F.clear(); if (a !== chaveFc(F.get())) facetas().then(() => aplicar(null, true), fail); else aplicar(null, true); }, mais: ab => { maisAberto = ab; } });
    $("#rlin").addEventListener("click", e => { const b = e.target.closest("[data-lin]"); if (!b) return; const v = b.dataset.lin;
      aplicar({ linha: v === "amortecedor" ? "" : v, sub: "", negociacao: "", vendas: "" }, true); });     // os valores de sub status mudam de uma linha para outra
    $("#rest").addEventListener("click", e => { const b = e.target.closest("[data-est]"); if (!b) return; const v = b.dataset.est;
      aplicar({ status: v === ANDAMENTO ? "" : v, sub: "" }, true); });         // trocar de estágio limpa o sub status (o valor pode não existir no outro estágio)
    $("#rp").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b && !b.disabled) { pg = +b.dataset.p; carregar(); scrollTo(0, 0); } });

    const facetas = async () => { const s = F.get(), st = estagio(s); fc = await J(`/api/rd/${k}/facets?` + new URLSearchParams({ status: st === TODOS ? "" : st, linha: s.linha || "", marca: s.marca || "" })); };          // etapa 23 · Q4: sem a fileira de KPIs (repetia os estágios; «Curtidos» e «Pendente compras» são atalhos da barra)
    facetas().then(() => aplicar(null, true)).catch(fail);
    J("/api/validacao?status=andamento&kind=" + k).then(r => { $("#rval").textContent = `Validar desenhos (${nf(r.counts.pendentes)})`; }).catch(() => { });
  }
  PSD.tela("desenvolvimento", () => rdPage("des"));
  PSD.tela("redesenvolvimento", () => rdPage("rd"));
})();
