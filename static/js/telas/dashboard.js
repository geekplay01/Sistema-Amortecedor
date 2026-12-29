/* Tela · Hoje (update 50, maquete aprovada em 29/12/2026; antigo Dashboard, o endereço continua /dashboard).
   A faixa do que espera em cada etapa, a lista do que está parado há mais tempo, as metas do ano e os cadastros recolhidos.
   Cada número é o mesmo que abre na tela do link. Fonte: /api/dashboard (hoje.py: fila e parados; goals, analytics, estoque). */
(function () {
  const { $, esc, J, root, fail } = PSD;
  const TW = window.PSDTW, { nf, brl0, dmy, kpi, card, notice, ico } = TW;
  const DES = "DESENVOLVIMENTO", RD = "REDESENVOLVIMENTO";
  const ETAPA = { envio: ["Envio", "send"], validacao: ["Validação", "clipboard-check"], eco: ["ECO", "eco"] };
  const MOSTRA = 8, dm = d => dmy(d).slice(0, 5), link = (href, html) => `<a href="${href}" class="block no-underline">${html}</a>`;

  function hoje() {
    let d = null, etapa = "", todos = false;
    root.innerHTML = `<div class="psd-pilha"><div class="skel h-24"></div><div class="skel h-40"></div></div>`;

    const avisos = () => { const ps = d.pipeline, L = [];
      if (!d.stats.products) L.push(notice('Nenhum dado cadastrado ainda. Importe uma base em <a href="/dados">Dados e importação</a> para preencher estes números.', "amber"));
      if (!ps.configured) L.push(notice("<b>Servidor SQL não configurado.</b> Preencha <code>DEV_DB_PASSWORD</code> no arquivo <code>.env</code> e reinicie. Enquanto isso, o sistema usa os dados já gravados.", "amber"));
      else if (!ps.last_ok_at) L.push(notice("<b>Nenhuma sincronização com o servidor ainda.</b> Clique em <b>Sincronizar</b> no topo da tela para trazer Desenvolvimento, Redesenvolvimento, compras, vendas e estoque.", "amber"));
      if (ps.last_status === "erro" && ps.last_error) L.push(notice(`<b>A última sincronização falhou:</b> ${esc(ps.last_error)}`, "red"));
      return L.join(""); };

    /* a faixa: o que fazer, quantos, e o que vem logo depois */
    const fila = () => { const f = d.fila, b = (n, t) => n ? `<b>${nf(n)}</b> ${t}` : "", junta = (...x) => x.filter(Boolean).join(", ");
      const st = (href, icone, t, n, l, alerta) => `<a href="${href}" class="${n ? (alerta ? "am" : "") : "z"}"><span class="t">${ico(icone, "sm")}${t}</span><span class="n">${nf(n)}</span><span class="l">${l}</span></a>`;
      return `<nav class="psd-est psd-fila" aria-label="O que espera em cada etapa">${[
        st("/amostras?tab=pendentes", "shopping-cart", "Comprar amostra", f.compra.n, b(f.compra.cotacao, "em cotação") || "nenhuma em cotação"),
        st("/envio" + (f.lote.n ? "?vista=montar" : ""), "send", "Montar lote de envio", f.lote.n, junta(b(f.lote.na_compra, "ainda na Compra"), b(f.lote.a_caminho, `a caminho para ${f.lote.chega ? dm(f.lote.chega) : ""}`)) || "nada a caminho"),
        st("/envio?vista=acomp&atrasado=1", "clock", "Cobrar fornecedor", f.cobrar.n, junta(f.cobrar.fob && `<b>${nf(f.cobrar.fob)}</b> ${f.cobrar.fob === 1 ? "passou" : "passaram"} de ${nf(f.cobrar.metas.fob)} dias sem FOB`, f.cobrar.desenho && `<b>${nf(f.cobrar.desenho)}</b> de ${nf(f.cobrar.metas.desenho)} dias sem desenho`) || "ninguém além da meta", true),
        st("/validacao", "clipboard-check", "Validar desenho", f.validar.n, junta(b(f.validar.andamento, f.validar.andamento === 1 ? "começada" : "começadas"), b(f.validar.reprovada, f.validar.reprovada === 1 ? "reprovada" : "reprovadas")) || "nenhuma começada"),
        st("/monitoramento-ipi", "file-spreadsheet", "Assinar IPI", f.ipi.n, `de ${nf(f.ipi.total)} itens em aprovação`),
        st("/eco?aba=itens&situacao=rascunho", "eco", "Terminar ECO", f.eco.n, junta("em rascunho", b(f.eco.sem_email, "sem e-mail marcado")))].join("")}</nav>`; };

    const parados = () => { const P = d.parados, L = P.filter(p => !etapa || p.etapa === etapa), v = todos ? L : L.slice(0, MOSTRA), n = k => P.filter(p => p.etapa === k).length;
      const chip = (k, l, q) => `<button type="button" class="psd-chip" data-pet="${k}" aria-pressed="${etapa === k}">${l}<span class="n">${nf(q)}</span></button>`;
      $("#hjpar").innerHTML = card("Parado há mais tempo", !P.length ? '<p class="m-0 py-6 text-center text-sm text-mute">Nada parado: tudo andou nos últimos 7 dias.</p>'
        : `<div class="mb-3 flex flex-wrap items-center gap-2">${chip("", "Todas", P.length)}${Object.entries(ETAPA).filter(([k]) => n(k)).map(([k, [l]]) => chip(k, l, n(k))).join("")}</div>`
          + TW.table([{ h: "Código" }, { h: "O que falta" }, { h: "Fornecedor" }, { h: "Parado há" }, { h: "" }], v.map(p => [
            PSD.fcod(null, p.code) + (p.mais ? ` <span class="text-xs text-mute">+${nf(p.mais)}</span>` : ""), `<span class="psd-etp">${ico(ETAPA[p.etapa][1], "sm")}<span class="text-ink">${esc(p.falta)}</span></span>`, esc(p.quem || "–"),
            `<span class="psd-dpar${p.dias > d.limite ? " mt" : ""}" title="desde ${dmy(p.desde)}"><i><b style="width:${Math.min(100, 100 * p.dias / (d.limite * 1.5))}%"></b></i><span>${nf(p.dias)} dias</span></span>`, `<a class="psd-lk" href="${esc(p.href)}">${esc(p.acao)}</a>`]), { h: "max-h-none" })
          + (L.length > MOSTRA ? `<button type="button" class="psd-lk mt-3" data-ptodos>${todos ? `Mostrar só os ${MOSTRA} primeiros` : `Mostrar os ${nf(L.length)}`}</button>` : ""), '<span class="text-sm text-mute">sem andamento há 7 dias ou mais</span>'); };

    const corpo = () => {
      const s = d.stats, g = d.goals.goals, y = d.goals.year, vb = d.goals.basis === "validacao", u = esc(d.goals.validacoes?.filtro?.USER_VALID || "ITALOC"), m = d.mes, e = d.estoque;
      const LAB = { gas: "FORCE GAS", oleo: "FORCE OIL", nd: "Sem dado" }, ORD = Object.keys(LAB);
      root.innerHTML = `<div class="psd-pilha">${avisos()}${fila()}
        <div class="psd-duo"><div id="hjpar"></div>${card(`Metas de ${y}`, '<div id="hjm1"></div><div id="hjm2" class="mt-3"></div>', '<a class="psd-lk" href="/metas">Abrir Metas</a>')}</div>
        <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">${link("/vendas", kpi("Faturado no mês", m ? brl0(m.value) : "–", m ? `${nf(m.qty)} peças, com IPI` : "aguardando o servidor"))}${link("/estoque?situacao=ruptura", kpi("Em ruptura", e ? nf(e.ruptura) : "–", "itens com venda e sem estoque", e && e.ruptura ? "red" : "slate"))}
          ${link("/estoque?falta=1", kpi("Vão faltar", e ? nf(e.vai_faltar) : "–", "acabam antes de o embarque chegar", e && e.vai_faltar ? "amber" : "slate"))}${link("/desenvolvimento", kpi("Em desenvolvimento", nf(s.des_items + s.rd_items), `${nf(s.des_items)} DES · ${nf(s.rd_items)} R-D`))}</div>
        <details class="psd-cadst"><summary>Cadastros <small>${nf(s.products)} produtos, ${nf(s.applications)} aplicações, ${nf(s.drawings)} desenhos</small>${ico("chevron-down")}</summary><div class="in"><div class="ls">${[[s.products, "Produtos no catálogo", "produtos"], [s.applications, "Aplicações cadastradas", "aplicacoes"],
          [s.oem_codes, "Códigos OEM", "pesquisa?code_type=oem"], [s.drawings, "Códigos com desenho", "desenhos"], [s.equivalences_pending, "Equivalências a validar", "anomalias?tab=sugestoes"], [s.duplicates, "Possíveis duplicidades", "anomalias?tab=dup"], [s.imports, "Importações no histórico", "dados?aba=historico"]]
          .map(([n, l, h]) => `<a href="/${h}"><b>${nf(n)}</b>${l}</a>`).join("")}</div>
          <div>${TW.rosca([...d.system].sort((a, b) => ORD.indexOf(a.s) - ORD.indexOf(b.s)).map(r => ({ l: LAB[r.s] || r.s, v: r.n, cor: { gas: "--chart-1", oleo: "--chart-2" }[r.s] || "--chart-7", href: r.s !== "nd" ? `/produtos?system=${r.s}` : "" })), { rotulo: "itens no catálogo" })}</div></div></details></div>`;
      parados();
      const anel = (id, k, sub) => PSDCharts.gauge($(id), { value: g[k].done, target: g[k].target, title: k, subtitle: sub, year: y, serie: (g[k].series || {}).main, inicio: g[k].prior_aplica === false ? 0 : g[k].prior_done });
      anel("#hjm1", DES, `itens recebidos em ${y}`); anel("#hjm2", RD, vb ? `validações ${u} em ${y}` : `recebido e validado (${u})`);
    };

    root.addEventListener("click", e => { const p = e.target.closest("[data-pet]"); if (p) { etapa = p.dataset.pet; todos = false; parados(); } else if (e.target.closest("[data-ptodos]")) { todos = !todos; parados(); } });
    J("/api/dashboard").then(r => { d = r; corpo(); }).catch(fail);
  }
  PSD.tela("dashboard", hoje);
})();
