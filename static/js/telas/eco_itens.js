/* ECO · aba «Itens alterados» (update 27; aba desde o update 50): histórico dos itens alterados pelas ECOs feitas no app (as da pasta do G: ficam na aba «ECOs do ano»).
   No molde da Validação: contadores por situação que filtram, barra de filtros (busca, Fornecedor, Medida, Ano), uma linha por item (o par LD/LE com a
   indicação), a medida alterada com atual → nova, revisão, nº da ECO, situação e os arquivos. A linha abre a ECO. Regras: Configurações › Regras das telas. */
(function () {
  const { $, esc, J, fail } = PSD;
  const TW = window.PSDTW, { nf, badge, dmy } = TW;
  const COR = { rascunho: "amber", aguardando: "blue", enviada: "green", rejeitada: "red" };
  const EST = [["rascunho", "Rascunho", "ECO não gerada", "amb"], ["aguardando", "Aguardando o Doug", "gerada, e-mail não marcado", "blu"],
    ["enviada", "Enviadas", "e-mail enviado ao Douglas", "fim"], ["rejeitada", "Rejeitadas", "refeita com X em Rejeitado", "red"]];
  const rv = r => r == null || r === "" ? "–" : String(r).padStart(2, "0");
  const medt = m => `<span class="psd-eco-medt"><i>${m.livre ? "Fora da lista" : esc(m.nome)}</i><span>${m.livre ? esc(m.nome) + (m.atual || m.nova ? ": " : "") : ""}${m.atual && m.nova ? `${esc(m.atual)} → ${esc(m.nova)}` : esc(m.nova || m.atual || "")}</span></span>`;

  PSD.ecoItens = el => {
    const F = TW.filtros("itens-alterados", ["aba", "q", "fornecedor", "medida", "ano", "situacao"]); let d = null, timer;
    const filtros = () => { const { aba, ...s } = F.get(); return s; };          /* a aba fica na URL, mas não é filtro */
    el.innerHTML = `<div class="flex flex-col gap-5"><section aria-label="Situação"><div id="iaest" class="psd-est"></div></section><div id="iabar"></div><div id="iameta" class="text-sm text-mute"></div><div id="ialista">${TW.esqueleto(6)}</div></div>`;
    const NOMES = { situacao: "Situação", fornecedor: "Fornecedor", medida: "Medida", ano: "Ano", q: "Busca" };
    const val = (k, x) => k === "situacao" ? (d.situacoes[x] || x) : k === "medida" && x === "__livre" ? "Fora da lista" : x;
    const desenhar = () => { const s = filtros(), c = d.contagem;
      $("#iaest").innerHTML = EST.map(([v, t, l, cls]) => `<button type="button" data-est="${v}" class="${c[v] ? cls : ""}" aria-pressed="${(s.situacao || "") === v}"><span class="t">${t}</span><span class="n">${nf(c[v])}</span><span class="l">${l}</span></button>`).join("");
      TW.pintarBarra($("#iabar"), { busca: { valor: s.q, ph: "Código, fornecedor, medida, nº da ECO…" },
        principais: [{ k: "fornecedor", rotulo: "Fornecedor", tipo: "lista", atual: s.fornecedor || "", opcoes: [{ v: "", l: "Todos" }, ...d.fornecedores.map(x => ({ v: x, l: x }))] },
          { k: "medida", rotulo: "Medida", tipo: "lista", atual: s.medida || "", opcoes: [{ v: "", l: "Todas" }, ...d.medidas.map(x => ({ v: x, l: x })), ...(d.tem_livre ? [{ v: "__livre", l: "Fora da lista" }] : [])] },
          { k: "ano", rotulo: "Ano", tipo: "lista", atual: s.ano || "", opcoes: [{ v: "", l: "Todos" }, ...d.anos.map(x => ({ v: x, l: x }))] }],
        etiquetas: TW.etiquetas(s, NOMES, val), acoes: TW.botao("Baixar Excel", { href: `/api/export/itens-alterados.xlsx?${new URLSearchParams(s)}`, icone: "download" }) });
      const ativos = Object.keys(s).length;
      $("#iameta").innerHTML = `<b class="text-ink">${nf(d.total)}</b> item(ns) alterado(s) em ${nf(d.ecos)} ECO(s)${ativos ? `, ${ativos} filtro(s) ativo(s)` : ""}`;
      $("#ialista").innerHTML = d.linhas.length ? '<div class="psd-fixa">' + TW.table([{ h: "Código" }, { h: "Descrição" }, { h: "Fornecedor" }, { h: "Medida alterada" }, { h: "Revisão" }, { h: "ECO", r: true }, { h: "Data" }, { h: "Situação" }, { h: "Arquivos" }],
        d.linhas.map(l => [`${PSD.fcod(null, l.code)}<span data-iarow="${l.eco}" hidden></span>${l.par_de ? `<span class="psd-eco-parde">par do ${esc(l.par_de)}</span>` : ""}`,
          `<span class="block max-w-[9rem] truncate" title="${esc(l.desc || "")}">${esc(l.desc || "–")}</span>`, esc(l.fornecedor || "–"),
          l.medidas.length ? `<span class="inline-flex flex-wrap gap-1.5">${l.medidas.map(medt).join("")}</span>` : `<span class="text-mute" title="${esc(l.resumo || "")}">–</span>`,
          `<span class="psd-eco-rvs"><s>${rv(l.rev_atual)} →</s> ${rv(l.rev_nova)}</span>`, `<b class="tabular-nums">${l.numero || "–"}</b>`, dmy(l.data).replace(/\/20(\d\d)$/, "/$1"), badge(l.situacao_label, COR[l.situacao]),
          l.xlsx || l.pdf ? `<span class="inline-flex gap-1.5">${l.xlsx ? `<a class="psd-vfile" href="/api/eco/${l.eco}/arquivo/xlsx" target="_blank" rel="noopener">xlsx</a>` : ""}${l.pdf ? `<a class="psd-vfile" href="/api/eco/${l.eco}/arquivo/pdf" target="_blank" rel="noopener">pdf</a>` : ""}</span>` : '<span class="text-mute">–</span>']), { h: "max-h-[65vh]" }) + "</div>"
        : TW.empty(ativos ? "Nenhum item com estes filtros." : `Nenhuma ECO feita no app ainda. Comece em <a class="font-semibold text-blue-600" href="/eco">ECO, aba «ECO rápida»</a>.`);
    };
    const carregar = async () => { try { d = await J("/api/eco/itens?" + new URLSearchParams(filtros())); if (el.isConnected && $("#iaest")) desenhar(); } catch (e) { fail(e); } };
    const aplicar = (patch, logo) => { F.set(patch); clearTimeout(timer); timer = setTimeout(carregar, logo ? 0 : 250); };
    TW.ligarBarra($("#iabar"), { set: (k, x) => aplicar({ [k]: x }, true), busca: t => aplicar({ q: t }, true), limpar: () => { F.clear(); aplicar({ aba: "itens" }, true); } });
    $("#ialista").addEventListener("click", e => { if (e.target.closest("a,button")) return; const m = e.target.closest("tr") && e.target.closest("tr").querySelector("[data-iarow]");
      if (m) location.href = "/eco?e=" + m.dataset.iarow; });
    $("#iaest").addEventListener("click", e => { const b = e.target.closest("[data-est]"); if (b) aplicar({ situacao: F.get().situacao === b.dataset.est ? "" : b.dataset.est }, true); });
    carregar();
  };
})();
