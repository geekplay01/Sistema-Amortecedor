/* Tela · Anomalias (etapa 16; update 50 · Q6: três grupos pelo que se faz com cada lista, e a antiga «Pendências de dados» aqui dentro). `tab` na URL:
   Você decide — sugestoes (PSD.equivalencias, em telas/catalogo.js) · dup (mesmo código em mais de um produto) · ean («Usar o da planilha» grava o importado;
     «Manter o do catálogo» resolve sem mudar) · pend (conflitos de importação: queries.pendencies; status, tipo e campo na URL).
   Corrigir na fonte — cross · repetidos · pesoean (o BI03 prevalece) · familia (o CatalogoAMD prevalece) · protheus (DES/R-D fora do BI03).
   Já corrigido no app — anos (ano final pesquisado) · corrigido (referência trocada na Cobertura).
   Trocar de lista abre a nova sem filtros. A explicação de cada uma está em Configurações › Regras das telas. Nada é unido, sobrescrito ou apagado sozinho. */
(function () {
  const { $, esc, J, post, qs, root, fail } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, empty, ico } = TW;
  const mini = "rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink hover:bg-slate-500/10";
  const GRUPOS = [["Você decide", "o app espera uma escolha sua", [["sugestoes", "Sugestões de equivalência"], ["dup", "Possíveis duplicidades"], ["ean", "EAN divergente"], ["pend", "Conflitos de importação"]]],
    ["Corrigir na planilha ou no servidor", "o app mostra os dois valores e qual prevalece", [["cross", "Cross × servidor"], ["repetidos", "Concorrentes repetidos"], ["pesoean", "Peso e EAN × Protheus"], ["familia", "Família: catálogo × Inmetro"], ["protheus", "Pendente cadastro Protheus"]]],
    ["Já corrigido no app", "vale aqui até a fonte ser corrigida", [["anos", "Ano final pesquisado"], ["corrigido", "Cross corrigido"]]]];
  const NOME = Object.fromEntries(GRUPOS.flatMap(g => g[2])), PADRAO = "cross";

  /* ---- células ---- */
  const traco = '<span class="text-mute">–</span>', codigo = c => `${PSD.fcod(null, c)}${window.psdCode ? " " + psdCode(c, "↗") : ""}`, item = r => PSD.fcod(r.product_id, r.perfect_code);
  const desc = r => `<span class="block max-w-[16rem] truncate" title="${esc(r.description || "")}">${esc(r.description || "–")}</span>`;
  const apl = r => `<span class="block min-w-[12rem] max-w-[24rem] text-xs" title="${esc(r.application || "")}">${esc(r.application || "–")}</span>`;          /* update 4 · Q7: aplicação em todas as listas */
  const vale = v => `<b class="tabular-nums text-blue-600">${v}</b>`, outro = v => `<span class="tabular-nums text-amber-700">${v}</span>`, num = v => typeof v === "number" ? v.toLocaleString("pt-BR", { maximumFractionDigits: 3 }) : esc(v ?? "–");          /* peso 2,1; EAN como texto */
  const itens = L => `<div class="flex min-w-[18rem] max-w-[30rem] flex-col gap-1.5">${(L || []).map(i => `<div>${codigo(i.code)}<span class="text-xs text-ink"> ${esc(i.description || "")}</span><span class="block text-xs text-mute">${esc(i.application || "–")}</span></div>`).join("")}</div>`;
  const AP = { h: "Aplicação", nw: false }, COD = { h: "Código" }, DE = { h: "Descrição" };
  /* [o que é contado, colunas, linha] */
  const LISTAS = {
    cross: ["divergência(s) entre o CrossCatalogo e o servidor", [COD, DE, AP, { h: "Concorrente" }, { h: "CrossCatalogo (vale este)", nw: false }, { h: "Servidor", nw: false }], r => [item(r), desc(r), apl(r), badge(r.concorrente, "slate"), vale(esc(r.cross.join(" / "))), outro(esc(r.servidor.join(" / ")))]],
    repetidos: ["caso(s) de referência repetida", [{ h: "Referência(s)", nw: false }, { h: "Concorrente" }, { h: "Caso" }, { h: "Código(s) PERFECT, descrição e aplicação", nw: false }],
      r => [`<span class="block max-w-[12rem] font-semibold tabular-nums">${esc(r.referencias.join(" / "))}</span>`, esc(r.concorrente), r.grupo === "ref_em_varios" ? badge("mesma referência em vários códigos", "amber") : badge("várias referências no mesmo código", "violet"), itens(r.itens)]],
    pesoean: ["diferença(s) entre o CatalogoAMD e o Protheus", [COD, DE, AP, { h: "Campo" }, { h: "No CatalogoAMD", r: true }, { h: "No Protheus (vale este)", r: true }], r => [item(r), desc(r), apl(r), esc(r.campo), `<span class="tabular-nums">${num(r.catalogo)}</span>`, vale(num(r.bi03))]],
    familia: ["produto(s) com família divergente", [COD, DE, AP, { h: "No catálogo (vale este)" }, { h: "No Inmetro" }, { h: "Certificados (nº, fornecedor)", nw: false }],
      r => [item(r), desc(r), apl(r), badge(r.family, "blue"), r.inmetro_families.map(f => badge(f, f === (r.family || "").toUpperCase() ? "slate" : "amber")).join(" ") + (r.mixed ? ' <span class="text-xs text-mute">(fornecedores com famílias diferentes)</span>' : ""),
        `<span class="block min-w-[16rem] text-xs text-mute">${r.certificates.map(c => `${esc(c.number || "–")}, ${esc(c.supplier || "–")}, <b class="${c.family === (r.family || "").toUpperCase() ? "text-mute" : "text-amber-700"}">${esc(c.family)}</b>`).join("<br>")}</span>`]],
    protheus: ["item(ns) pendente(s) de cadastro no Protheus", [COD, DE, { h: "Tipo" }, { h: "Status" }, { h: "Fornecedor" }, AP], r => [codigo(r.code), desc(r), badge(r.tipo === "REDESENVOLVIMENTO" ? "R-D" : "DES", r.tipo === "REDESENVOLVIMENTO" ? "green" : "blue"), esc(r.status || "–"), esc(r.supplier || "–"), apl(r)]],
    corrigido: ["referência(s) corrigida(s) no app", [{ h: "Referência" }, { h: "Concorrente" }, { h: "Antes" }, { h: "Depois (vale no app)" }, { h: "Item (depois): descrição e aplicação", nw: false }, { h: "Quando" }],
      r => [`<b class="tabular-nums">${esc(r.referencia)}</b>`, badge(r.concorrente, "slate"), `<span class="tabular-nums text-mute">${esc(r.antes)}</span>`, vale(esc(r.depois)), r.itens && r.itens.length ? itens(r.itens) : "–", TW.dmy(r.em)]],
    anos: ["veículo(s) com o ano final pesquisado", [{ h: "Veículo" }, { h: "Ano inicial", r: true }, { h: "Antes", r: true }, { h: "Ano final (vale no app)", r: true }, { h: "Código(s) PERFECT", nw: false }, { h: "Motivo e fonte", nw: false }],
      r => [`${esc(r.marca)} <b>${esc(r.veiculo)}</b>`, `<span class="tabular-nums">${esc(r.ini)}</span>`, `<span class="tabular-nums text-mute">${esc(r.antes ?? "–")}</span>`, r.producao ? badge("em produção", "green") : vale(esc(r.fim)),
        `<div class="flex min-w-[16rem] max-w-[20rem] flex-wrap gap-1.5">${r.itens.map(i => `<span title="${esc(i.description || "")}">${codigo(i.code)}</span>`).join("")}</div>`,
        `<span class="block min-w-[14rem] max-w-[26rem] text-xs">${esc(r.motivo || "")} ${/^https?:/.test(r.fonte) ? `<a class="font-semibold text-blue-600" href="${esc(r.fonte)}" target="_blank" rel="noopener noreferrer" title="${esc(r.fonte)}">${esc(new URL(r.fonte).hostname.replace(/^www\./, ""))}</a>` : ""}</span>`]],
    ean: ["EAN divergente(s)", [COD, DE, AP, { h: "No catálogo" }, { h: "Na planilha" }, { h: "Fonte" }, { h: "" }], r => [item(r), desc(r), apl(r), `<b class="tabular-nums">${esc(r.current || "–")}</b>`, outro(esc(r.imported || "–")), esc(r.source || "–"),
      `<span class="flex gap-1"><button type="button" class="${mini}" data-ap="${r.id}">Usar o da planilha</button><button type="button" class="${mini}" data-keep="${r.id}">Manter o do catálogo</button></span>`]],
    dup: ["código(s) em mais de um produto", [COD, { h: "Tipo de código" }, { h: "Produtos", nw: false }, { h: "Qtd.", r: true }], r => [`<a class="font-semibold text-blue-600" href="/pesquisa?code=${encodeURIComponent(r.code)}">${esc(r.code)}</a>`, esc(r.code_type),
      `<div class="flex max-w-[44rem] flex-wrap gap-1.5">${String(r.products || "").split(",").map(c => codigo(c)).join(" ")}</div>`, nf(r.n)]],
  };

  /* ---- conflitos de importação (antiga tela «Pendências de dados») ---- */
  const ST = [["aberta", "Abertas"], ["resolvida", "Resolvidas"], ["ignorada", "Ignoradas"], ["todas", "Todas"]], STB = { aberta: ["Aberta", "amber"], resolvida: ["Resolvida", "green"], ignorada: ["Ignorada", "slate"] };
  const KIND = { conflito: ["Conflito entre fontes", "amber"], campo_ausente: ["Campo ausente", "blue"], campo_invalido: ["Campo inválido", "red"] };
  const CAMPO = { family: "Família", package_code: "Código da caixa", ean: "EAN", peso: "Peso", sistema: "Sistema" }, campo = f => CAMPO[f] || f;
  const VALORES = /^Valor atual «(.*?)» × importado «(.*?)»(?: \(fonte (.*?)\))?/;          /* o texto gravado não muda; a tela só destaca os valores */
  const usavel = x => x.kind === "conflito" && x.product_id && ["package_code", "family", "ean"].includes(x.field) ? VALORES.exec(x.description || "") : null;          /* pode gravar o da planilha no produto (queries.pendency_apply) */
  const texto = t => { const m = VALORES.exec(t || ""); return m && m[3] ? `No banco <b class="text-ink">${esc(m[1])}</b>, na planilha <b class="text-ink">${esc(m[2])}</b> <span class="text-mute">(${esc(m[3])}); nada foi sobrescrito</span>` : esc(t || ""); };
  const PEND = [[COD, { h: "Tipo" }, { h: "Campo" }, { h: "O que aconteceu", nw: false }, { h: "Desde" }, { h: "Status" }, { h: "" }],
    x => { const u = usavel(x); return [x.product_id ? PSD.fcod(x.product_id, x.perfect_code) : traco, badge(...(KIND[x.kind] || [x.kind, "slate"])), esc(campo(x.field || "")) || traco, `<span class="block min-w-[18rem]">${texto(x.description)}</span>`, TW.dmy(x.created_at), badge(...(STB[x.status] || [x.status, "slate"])),
      x.status === "aberta" ? `<span class="flex gap-1">${u ? `<button type="button" class="${mini}" data-ap="${x.id}" title="Grava «${esc(u[2])}» no produto (no lugar de «${esc(u[1])}») e resolve">Usar o da planilha</button>` : ""}<button type="button" class="${mini}" data-pd="${x.id}" data-s="resolvida">Resolver</button><button type="button" class="${mini}" data-pd="${x.id}" data-s="ignorada">Ignorar</button></span>`
        : `<button type="button" class="${mini}" data-pd="${x.id}" data-s="aberta">Reabrir</button>`]; }];

  let ligado = false;
  function anomalias() {
    const pedida = new URLSearchParams(location.search).get("tab"), tab = NOME[pedida] ? pedida : PADRAO;
    root.innerHTML = `<div class="psd-pilha"><div id="an" class="psd-agrup" role="group" aria-label="Tipo de anomalia"></div><div id="ab" class="psd-pilha"></div></div>`;
    const grupos = c => { const el = $("#an"); if (el) el.innerHTML = GRUPOS.map(([h, p, L]) => `<div><h3>${h}</h3><p>${p}</p>${L.map(([k, l]) => `<button type="button" data-aba="${k}" class="${c && !c[k] ? "z" : ""}" aria-pressed="${k === tab}"><span>${l}</span><b>${c ? nf(c[k]) : ""}</b></button>`).join("")}</div>`).join(""); };
    grupos();
    $("#an").addEventListener("click", e => { const b = e.target.closest("[data-aba]"); if (!b || b.dataset.aba === tab) return;
      history.pushState(null, "", "/anomalias?" + qs({ tab: b.dataset.aba })); anomalias(); });
    if (!ligado) { ligado = true; addEventListener("popstate", () => { if (location.pathname === "/anomalias") anomalias(); }); }
    if (tab === "sugestoes") { J("/api/anomalies").then(r => grupos(r.counts)).catch(fail); return PSD.equivalencias($("#ab")); }

    const F = TW.filtros("anomalias", ["tab", "q", "tipo", "status", "kind", "field"]); F.set({ tab }); let pg = 1, d = null, timer, vez = 0, feito = "";
    const pend = tab === "pend", st = () => F.get().status || "aberta";
    $("#ab").innerHTML = `<div id="abar"></div><div id="am" class="text-sm text-mute"></div><div id="at">${TW.carregando("Carregando…")}</div><div id="ap" class="flex items-center justify-center gap-3 text-sm text-mute"></div>`;
    const filtroPend = () => { const s = F.get(); return { q: s.q || "", status: st(), kind: s.kind || "", field: s.field || "" }; };
    const barra = () => { const s = F.get(), maior = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1]), chip = (k, v, l, n, on = s[k] === v) => ({ k, v, l, n, on });
      const grupo = (t, L) => L.length ? [{ t }, ...L] : [], at = !d ? [] : pend ? [{ t: "Status" }, ...ST.map(([v, l]) => chip("status", v, l, d.counts.status[v], st() === v)), ...grupo("Tipo", maior(d.counts.kind).map(([v, n]) => chip("kind", v, (KIND[v] || [v])[0], n))), ...grupo("Campo", maior(d.counts.field).map(([v, n]) => chip("field", v, campo(v), n)))]
        : d.atalhos ? [...grupo("Tipo", Object.entries(d.atalhos.tipo).map(([v, n]) => chip("tipo", v, v, n))), ...grupo("Status", maior(d.atalhos.status).map(([v, n]) => chip("status", v, v, n)))] : [];
      const NOMES = pend ? { kind: "Tipo", field: "Campo", q: "Busca" } : { tipo: "Tipo", status: "Status", q: "Busca" };
      TW.pintarBarra($("#abar"), { busca: { valor: s.q, ph: `Buscar em ${NOME[tab]}…` }, atalhos: at, etiquetas: TW.etiquetas(s, NOMES, (k, v) => k === "kind" ? (KIND[v] || [v])[0] : k === "field" ? campo(v) : v),
        acoes: TW.botao("Baixar Excel", { href: pend || tab === "dup" ? "/api/export/pendencias.xlsx" + (pend ? "?" + qs(filtroPend()) : "") : "/api/anomalies/export.xlsx" + (s.q ? "?" + qs({ q: s.q }) : ""), icone: "download" }) }); };
    const pinta = (rows, total, oque) => { const s = F.get(), [cols, linha] = pend ? PEND : LISTAS[tab].slice(1);
      $("#am").innerHTML = `<b class="text-ink">${nf(total)}</b> ${oque}${s.q ? ", com a busca" : ""}${feito ? `, <span class="font-semibold text-emerald-600">${esc(feito)}</span>` : ""}`; feito = "";
      $("#at").innerHTML = rows.length ? `<div class="psd-fixa">${TW.table(cols, rows.map(linha), { h: "max-h-[62vh]" })}</div>`
        : empty(s.q ? "Nada encontrado com esta busca." : tab === "corrigido" ? "Nenhuma correção feita na Cobertura de concorrentes." : tab === "protheus" || tab === "pesoean" ? 'Nada aqui. O cadastro do Protheus vem do servidor: se ele ainda não foi lido, sincronize em <a class="psd-lk" href="/dados">Dados e importação</a>.' : "Nada aqui: tudo confere."); };
    const carregar = async () => { const n = ++vez, s = F.get();
      try {
        const [c, r] = await Promise.all([J("/api/anomalies?" + qs(pend || tab === "dup" ? {} : { ...s, tab })), pend ? J("/api/pendencies?" + qs({ ...filtroPend(), page: pg })) : tab === "dup" ? J("/api/duplicates") : null]);
        if (n !== vez) return; d = r && !Array.isArray(r) ? r : c; grupos(c.counts); barra();
        if (pend) { pinta(r.rows, r.total, "pendência(s) de importação"); const pages = Math.max(1, Math.ceil(r.total / r.size)), b = (p, dis, l) => `<button type="button" data-p="${p}" class="rounded-lg border border-line bg-card px-3 py-1.5 text-ink" ${dis ? "disabled" : ""}>${l}</button>`;
          $("#ap").innerHTML = pages > 1 ? `${b(pg - 1, pg < 2, "‹")} Página ${pg} de ${pages} ${b(pg + 1, pg >= pages, "›")}` : ""; }
        else { const q = (s.q || "").toUpperCase(), L = tab !== "dup" ? c.rows : r.filter(x => !q || `${x.code} ${x.code_type} ${x.products}`.toUpperCase().includes(q)); pinta(L, L.length, LISTAS[tab][0]); }
      } catch (e) { if (n === vez) $("#at").innerHTML = notice(esc(e.message), "red"); } };
    const aplicar = (patch, logo) => { F.set(patch); pg = 1; clearTimeout(timer); timer = setTimeout(carregar, logo ? 0 : 300); };
    TW.ligarBarra($("#abar"), { set: (k, v) => aplicar({ [k]: pend && k === "status" && v === "aberta" ? "" : v }, true), busca: t => aplicar({ q: t }, true), limpar: () => { F.clear(); aplicar({ tab }, true); } });
    $("#ap").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b && !b.disabled) { pg = +b.dataset.p; carregar(); } });
    $("#at").addEventListener("click", async e => { const a = e.target.closest("[data-ap]"), k = e.target.closest("[data-keep]"), p = e.target.closest("[data-pd]"), b = a || k || p; if (!b) return; b.disabled = true;
      try { if (a) { const r = await post(`/api/pendencies/${a.dataset.ap}/apply`, {}); feito = `${campo(r.field || "ean")} gravado: ${r.value} (antes ${r.old})`; }
            else if (k) { await post("/api/pendencies/" + k.dataset.keep, { status: "resolvida" }); feito = "mantido o EAN do catálogo"; }
            else await post("/api/pendencies/" + p.dataset.pd, { status: p.dataset.s }); } catch (er) { TW.erro(er); }
      carregar(); });
    barra(); carregar();
  }
  PSD.tela("anomalias", anomalias);
})();
