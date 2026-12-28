/* Tela · Monitoramento de IPI (update 9, ipi.py). Update 19: a lista é a dos itens em FINALIZANDO CIT, com status MANUAL:
   «Aguardando liberação» → «Liberar para aprovação» (aparece para a Mariana e o Gabriel Santos; abre um rascunho no Gmail avisando) → as duas
   assinaturas → Gabriel Gusmão → «IPI aprovado» (aba «Recentemente aprovados», só o mês). «Já aprovado» = aprovado fora do app.
   Regra de 04/12/2026: a Prexx vem antes da assinatura da Mariana (enviar → pendente → aprovado Prexx → ela assina); as ações da Prexx ficam na aba Em aprovação.
   Faixa do fluxo (cada número filtra), seleção com «Selecionar todos» no topo e a doca de ações (update 20), abas Em aprovação · Recentemente aprovados · Já aprovados · Anomalias · Próximos.
   O envio por e-mail do update 9 fica escondido (o código continua no ipi.py). */
(function () {
  const { $, esc, J, qs, root, fail } = PSD;
  const TW = window.PSDTW, { nf, empty } = TW;
  const ipi = v => v == null ? "–" : nf(v, 1);
  const selo = (v, dv) => v == null ? '<span class="psd-ipi">–</span>' : `<span class="psd-ipi ${v === 2.6 ? "p" : "l"}${dv ? " dv" : ""}">${ipi(v)}</span>`;
  const cap = s => s ? s.charAt(0) + s.slice(1).toLowerCase() : "";
  const dmy = s => s ? TW.dmy(String(s).slice(0, 10)) : "";
  const SIT = { aguardando: ["Aguardando liberação", "slate"], ressalva: ["Outro IPI pedido", "amber"], liberado: ["Liberado, 0 de 2", "blue"], um: ["Liberado, 1 de 2", "amber"],
    etapa2: ["Aguardando Gabriel Gusmão", "amber"], aprovado: ["IPI aprovado", "green"], ja: ["Já aprovado", "slate"] };
  const NOMES = { sit: "Situação", ipi: "IPI", q: "Busca" };
  const SITN = { aguardando: "aguardando liberação", etapa1: "com a Mariana e o Gabriel Santos", etapa2: "com o Gabriel Gusmão", ressalva: "outro IPI pedido" };
  const ABA_LISTA = { "": "aprovacao", recentes: "recentes", anteriores: "anteriores" };
  const quando = s => s ? `${dmy(s)}${String(s).length > 10 ? " " + String(s).slice(11, 16) : ""}` : "";
  /* as três assinaturas (ou o pedido de outro IPI) embaixo do selo da situação */
  const assin = (l, ap) => l.pedido ? `<span class="block text-xs text-mute">${l.pedido.ipi ? `pede ${ipi(l.pedido.ipi)}` : "ressalva"}, ${esc(nomeDe(ap, l.pedido.por))}${l.pedido.via === "e-mail" ? " por e-mail" : ""}${l.pedido.obs ? `: ${esc(l.pedido.obs)}` : ""}</span>`
      + (l.pedido.via === "sistema" ? `<button type="button" class="psd-btn mt-1" data-acao="retirar" data-id="${esc(l.id)}">Retirar pedido</button>` : "")
    : ["liberado", "um", "etapa2", "aprovado"].includes(l.sit) ? prexx(l) + ap.map(a => { const x = (l.ass || {})[a.chave];
        return `<span class="block text-xs ${x ? "text-ink" : "text-mute"}">${esc(a.curto)} ${x ? quando(x.em) + (x.via === "e-mail" ? " (e-mail)" : x.por ? ` (por ${esc(x.por)})` : "") : "–"}</span>`; }).join("") : "";
  const nomeDe = (ap, k) => (ap.find(a => a.chave === k) || {}).curto || k || "";
  /* regra de 04/12/2026: na 1ª etapa, antes da assinatura da Mariana, a linha da Prexx */
  const prexx = l => { if (!["liberado", "um"].includes(l.sit) || (l.ass || {}).mariana) return ""; const p = l.prexx;
    const t = p && p.estado === "ok" ? `Prexx aprovou ${quando(p.em)}` : p ? `Prexx pendente desde ${quando(p.em)}` : l.prexx_vencida ? "Prexx: o IPI mudou, enviar de novo" : "Prexx: falta enviar";
    return `<span class="block text-xs ${p && p.estado === "ok" ? "text-ink" : "text-amber-700"}">${t}</span>`; };
  const manual = l => l.estado_em && ["aguardando", "ja", "ressalva"].includes(l.sit) ? `<span class="block text-xs text-mute">desde ${quando(l.estado_em)}${l.estado_por ? `, ${esc(l.estado_por)}` : ""}</span>` : "";
  const srv = l => String(l.status || "").toUpperCase() !== "FINALIZANDO CIT" ? `<span class="block text-xs text-amber-700">servidor: ${esc(cap(l.status))}</span>` : "";
  const cod = l => PSD.fcodrd("des", l.code);          // update 21: etiqueta de DES (abre a janela de DES/R-D)
  const veic = l => `${esc([l.make, l.vehicle].filter(Boolean).join(" "))}<span class="block text-xs text-mute">${esc(l.application_text || "")}${l.year_from ? `, ${l.year_from}${l.year_to ? "–" + l.year_to : ""}` : ""}</span>`;
  const refs = l => { const r = ["OEM", "COFAP", "MONROE", "NAKATA", "KAYABA"].filter(k => (l.refs[k] || []).length);
    return r.length ? `<div class="psd-refs">${r.map(k => `<span title="${esc(l.refs[k].join(", "))}"><b>${k}</b> ${esc(String(l.refs[k][0]).split(/[,/]/)[0].trim())}</span>`).join("")}</div>` : '<span class="text-mute">–</span>'; };
  /* ações da barra de seleção, por aba: o servidor ignora o que não cabe em cada item e devolve quantos mudaram */
  const ACOES = {
    aprovacao: [["liberar", "Liberar para aprovação", "prim", "send"], ["aguardar", "Voltar para aguardando", "", "rotate-ccw"], ["ja", "Marcar como já aprovado", "", "check"],
      ["px:pend", "Pendente aprovação Prexx", "", "clock"], ["px:ok", "Aprovado Prexx", "", "check"], ["px:", "Tirar da Prexx", "", "rotate-ccw"]],          /* regra de 04/12/2026: a Prexx é na 1ª etapa */
    anteriores: [["liberar", "Liberar para aprovação", "prim", "send"], ["aguardar", "Voltar para aguardando", "", "rotate-ccw"]],
    recentes: [] };
  const FEITO = { liberar: "liberado(s) para aprovação", aguardar: "de volta para aguardando liberação", ja: "marcado(s) como já aprovado(s)", "px:pend": "marcado(s) como pendente Prexx",
    "px:ok": "marcado(s) como aprovado Prexx", "px:": "de volta a «falta enviar à Prexx»" };

  function tela() {
    const F = TW.filtros("monitoramento-ipi", ["sit", "ipi", "q", "aba"]); let d = null, seq = 0; const sel = new Set();
    root.innerHTML = `<div class="psd-ipit"><div id="iacao" class="acao"></div>
      <div id="ifluxo"></div><div id="iabas"></div><div id="ibar"></div>
      <div id="icorpo">${TW.carregando("Lendo o servidor…")}</div></div>`;
    const lista = () => ABA_LISTA[F.get().aba || ""] || "aprovacao";
    const api = () => { const s = F.get(); return { lista: lista(), sit: s.sit || "", ipi: s.ipi || "", q: s.q || "" }; };
    /* update 20: «Selecionar todos» no topo da lista e a doca com as ações da aba (as mesmas de antes) */
    const topoSel = () => { const t = $("#isetopo"); if (!t || !d) return; t.innerHTML = TW.seltopo({ n: sel.size, total: d.itens.length, resumo: `${nf(d.itens.length)} ${d.itens.length === 1 ? "item" : "itens"} nesta lista` }); TW.meio(t);
      root.querySelectorAll("[data-item]").forEach(x => { x.checked = sel.has(x.dataset.item); const tr = x.closest("tr"); if (tr) tr.classList.toggle("psd-marcada", x.checked); }); };
    const barraSel = () => { const n = sel.size, A = ACOES[lista()] || [];
      TW.doca({ n, itens: n ? d.itens.filter(l => sel.has(l.id)).map(l => ({ id: l.id, cod: l.code, txt: [l.make, l.vehicle].filter(Boolean).join(" ") })) : [], aoTirar: id => { [...sel].forEach(x => String(x) === id && sel.delete(x)); barraSel(); },
        botoes: A.map(([k, t, c, ic]) => `<button type="button" class="${c ? "p" : ""}" data-sel="${k}">${TW.ico(ic, "sm")}<span>${t}</span></button>`).join(""),
        aoClicar: e => { const b = e.target.closest("[data-sel]"); if (b) agirSel(b.dataset.sel); }, aoLimpar: () => { sel.clear(); barraSel(); } });
      topoSel(); };
    const desenhar = () => {
      const s = F.get(), K = d.kpi, aba = s.aba || "", ap = d.aprovadores;
      $("#iacao").innerHTML = TW.botao("Baixar Excel", { href: `/api/export/ipi.xlsx?${qs(api())}`, icone: "download", secundario: true })
        + (K.etapa1 ? `<button type="button" class="psd-btn" data-acao="aviso" data-etapa="1">${TW.ico("bell", "sm")}Avisar Mariana e Gabriel Santos<span class="psd-vn">${nf(K.etapa1)}</span></button>` : "")
        + (K.etapa2 ? `<button type="button" class="psd-btn" data-acao="aviso" data-etapa="2">${TW.ico("bell", "sm")}Avisar Gabriel Gusmão<span class="psd-vn">${nf(K.etapa2)}</span></button>` : "");
      const pes = et => ap.filter(a => a.etapa === et).map(a => `<span><i class="psd-dot ${a.estado === "aprovou" ? "ok" : a.estado === "aguardando" ? "am" : ""}"></i>${esc(a.curto)} <small>${esc(a.texto)}</small></span>`).join("");
      const st = (k, r, v, sub, t, extra = "") => `<button type="button" data-sit="${k}" aria-pressed="${!aba && (s.sit || "") === k}"><span class="r">${r}</span><span class="v ${t}">${nf(v)}</span><span class="s">${sub}</span>${extra}</button>`;
      $("#ifluxo").innerHTML = `<div class="psd-fluxo" role="group" aria-label="Situação">${st("aguardando", "Aguardando liberação", K.aguardando, "você libera os que mudaram", K.aguardando ? "am" : "ze")
        + st("etapa1", "Mariana e Gabriel Santos", K.etapa1, `${nf(K.um)} com 1 de 2; Prexx: ${nf(K.pxp)} pendente, ${nf(K.pxok)} aprovado`, K.etapa1 ? "am" : "ze", `<div class="psd-pes">${pes(1)}</div>`)
        + st("etapa2", "Gabriel Gusmão", K.etapa2, "depois das duas assinaturas", K.etapa2 ? "am" : "ze", `<div class="psd-pes">${pes(2)}</div>`)
        + st("ressalva", "Outro IPI pedido", K.ressalva, "voltou para você", K.ressalva ? "am" : "ze")
        + `<button type="button" data-aba="recentes" aria-pressed="${aba === "recentes"}"><span class="r">Recentemente aprovados</span><span class="v ${K.recentes ? "ok" : "ze"}">${nf(K.recentes)}</span><span class="s">aprovados neste mês</span></button>`}</div>`;
      const tab = (k, l, c, am) => `<button type="button" role="tab" data-aba="${k}" aria-pressed="${aba === k}" aria-selected="${aba === k}">${l}<span class="psd-vn${am && c ? " am" : ""}">${nf(c)}</span></button>`;
      $("#iabas").innerHTML = `<div class="psd-seg" role="tablist" aria-label="Abas do Monitoramento de IPI">${tab("", "Em aprovação", K.aprovacao)}${tab("recentes", "Recentemente aprovados", K.recentes)}${tab("anteriores", "Já aprovados", K.anteriores)}${tab("anom", "Anomalias", d.n_anomalias, true)}${tab("prox", "Próximos cadastros", d.proximos.length)}</div>`;
      const comLista = !["anom", "prox"].includes(aba);
      $("#ibar").hidden = !comLista;
      if (!comLista) { sel.clear(); barraSel(); }
      if (aba === "anom") return anomalias();
      if (aba === "prox") return proximos();
      TW.pintarBarra($("#ibar"), { busca: { valor: s.q, ph: "ID, código, veículo, aplicação ou marca" },
        atalhos: lista() === "aprovacao" ? [{ k: "ipi", v: "10.4", l: "10,4 leve e passeio", n: K.leve, on: s.ipi === "10.4" }, { k: "ipi", v: "2.6", l: "2,6 utilitário e pesado", n: K.pesado, on: s.ipi === "2.6" }] : [],
        etiquetas: TW.etiquetas(s, NOMES, (k, v) => k === "sit" ? SITN[v] || v : k === "ipi" ? nf(+v, 1) : v) });
      const vivos = new Set(d.itens.map(l => l.id)); [...sel].forEach(id => vivos.has(id) || sel.delete(id));
      const texto = { aprovacao: "Selecione os itens que mudaram de status e libere para os aprovadores.", recentes: "Aprovados neste mês; somem da lista na virada do mês.",
        anteriores: "Aprovados fora do app (planilha de 24/11/2026) ou em meses anteriores." }[lista()];
      $("#icorpo").innerHTML = `<p class="mb-2 text-sm text-mute"><span class="font-medium text-ink">${nf(d.itens.length)}</span> item(ns). ${texto}</p>`
        + (d.itens.length ? `<div id="isetopo"></div>` + TW.table([{ h: "" }, { h: "ID" }, { h: "Código" }, { h: "Situação" }, { h: "IPI servidor" }, { h: "Sugestão" }, { h: "Veículo e aplicação", nw: false }, { h: "Marca" }, { h: "Referências", nw: false }],
          d.itens.map(l => [`<input type="checkbox" data-item="${esc(l.id)}" aria-label="Selecionar ${esc(l.code)}" ${sel.has(l.id) ? "checked" : ""}>`, `<span class="tabular-nums text-mute">${esc(l.id)}</span>`,
            `${cod(l)}<span class="block text-xs text-mute">${esc(cap(l.family))}</span>`,
            `<span class="inline-block min-w-[12rem]">${TW.badge(SIT[l.sit][0], SIT[l.sit][1])}${manual(l)}${assin(l, ap)}${srv(l)}</span>`,
            `${selo(l.ipi, l.ipi != null && l.ipi !== l.sug)}${l.bi03 != null && l.bi03 !== l.ipi ? `<span class="psd-dv">Protheus ${ipi(l.bi03)}</span>` : ""}`,
            `<span class="inline-block min-w-[10rem]">${selo(l.sug)}<span class="block text-xs text-mute">${esc(l.regra)}</span></span>`, `<span class="inline-block min-w-[13rem]">${veic(l)}</span>`, esc(l.brand || "–"), refs(l)]), { h: "max-h-[65vh]" })
          : empty("Nenhum item com estes filtros."));
      barraSel();
    };
    const anomalias = () => {
      const A = d.anomalias, lst = (xs, f) => xs.length ? `<ul>${xs.map(f).join("")}</ul>` : "";
      const it = (l, t) => `<li>${cod(l)} <span class="text-xs text-mute">ID ${esc(l.id)}</span> ${t}</li>`;
      const c = (t, dsc, xs, f) => `<div class="psd-anc"><h4>${t}</h4><div class="n ${xs.length ? "" : "ze"}">${nf(xs.length)}</div><div class="d">${dsc}</div>${lst(xs, f)}</div>`;
      $("#icorpo").innerHTML = `<div class="psd-ancs">${c("Servidor × sugestão", "IPI cadastrado diferente do que a aplicação indica", A.srv, l => it(l, `servidor ${ipi(l.ipi)}, sugerido ${ipi(l.sug)} (${esc(l.regra)})`))}
        ${c("Protheus × servidor", "IPI do cadastro Protheus (BI03) diferente do servidor", A.protheus, l => it(l, `Protheus ${ipi(l.bi03)}, servidor ${ipi(l.ipi)}`))}
        ${c("Veículo com os dois IPIs", "o histórico do veículo tem 10,4 e 2,6", A.misto, l => it(l, esc([l.make, l.vehicle].join(" "))))}
        ${c("Sem IPI no servidor", "Pedido confirmado ou Finalizando CIT sem IPI", A.sem_ipi, l => it(l, esc(l.status)))}
        ${c("IPI fora de 10,4 e 2,6", "valor diferente dos dois usados", A.fora, l => it(l, `IPI ${ipi(l.ipi)}`))}
        ${c("Enviado sem resposta", "e-mail confirmado há mais de 7 dias sem aprovação", A.sem_resposta, e => `<li>${esc(e.assunto)}, ${nf(e.itens)} itens, enviado ${dmy(e.confirmado_em)}</li>`)}</div>`;
    };
    /* ajuste do update 25 (04/12/2026): a chave decide se os aprovadores veem estes itens na tela deles (padrão: ocultos) */
    const proximos = () => { const on = !!d.proximos_aprovadores;
      $("#icorpo").innerHTML = `<label class="psd-switch"><input type="checkbox" id="iproxsw" ${on ? "checked" : ""}><span class="tr" aria-hidden="true"></span><span class="tx"><b>Mostrar na tela dos aprovadores</b>
          <small>${on ? "Ligado: a Mariana e os Gabriels veem estes itens no fim da tela deles, só para consulta" : "Desligado: os aprovadores não veem estes itens"}</small></span></label>
        <p class="mb-2 text-sm text-mute">${nf(d.proximos.length)} itens ainda fora de Finalizando CIT; a sugestão já indica o IPI que virá.</p>`
        + TW.table([{ h: "ID" }, { h: "Código" }, { h: "Status" }, { h: "IPI servidor" }, { h: "Sugestão" }, { h: "Veículo e aplicação", nw: false }, { h: "Marca" }],
          d.proximos.map(l => [`<span class="tabular-nums text-mute">${esc(l.id)}</span>`, cod(l), `<span class="text-xs text-mute">${esc(l.status)}</span>`,
            selo(l.ipi), `${selo(l.sug)}<span class="block text-xs text-mute">${esc(l.regra)}</span>`, veic(l), esc(l.brand || "–")]), { h: "max-h-[65vh]" });
      $("#iproxsw").onchange = async e => { const sw = e.target;
        try { const r = await J("/api/ipi/proximos-aprovadores", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mostrar: sw.checked }) });
          d.proximos_aprovadores = r.proximos_aprovadores; proximos(); TW.toast(r.proximos_aprovadores ? "Os aprovadores passam a ver os próximos cadastros." : "Próximos cadastros ocultos na tela dos aprovadores."); }
        catch (er) { sw.checked = !sw.checked; TW.erro(er); } };
    };
    const carregar = async () => { const meu = ++seq;
      try { const r = await J("/api/ipi?" + qs(api())); if (meu !== seq) return; d = r; desenhar(); } catch (e) { fail(e); } };
    const aplicar = patch => { if (patch) F.set(patch); carregar(); };
    const post = (url, corpo) => J(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    TW.ligarBarra($("#ibar"), { set: (k, v) => aplicar({ [k]: v }), busca: t => aplicar({ q: t }), limpar: () => { const a = F.get().aba; F.clear(); aplicar(a ? { aba: a } : null); } });
    root.addEventListener("change", e => {
      const c = e.target; if (!root.contains(c) || c.type !== "checkbox") return;
      if (c.hasAttribute("data-seltudo")) { const todos = d.itens.every(l => sel.has(l.id)); d.itens.forEach(l => todos ? sel.delete(l.id) : sel.add(l.id)); return barraSel(); }
      if (c.dataset.item) { c.checked ? sel.add(c.dataset.item) : sel.delete(c.dataset.item); barraSel(); }
    });
    const agirSel = async k => { const ids = [...sel];
      const w = k === "liberar" ? window.open("", "_blank") : null;          /* abre a aba do rascunho já no clique (depois da espera o navegador bloquearia) */
      try {
        const r = k.startsWith("px:") ? await post("/api/ipi/aprovador/acao", { acao: "prexx", ids, estado: k.slice(3) || null }) : await post("/api/ipi/status", { acao: k, ids });
        if (w) { if (r.aviso) w.location = r.aviso; else w.close(); }
        sel.clear(); barraSel(); TW.toast(`${nf(r.n)} item(ns) ${FEITO[k]}`, { tom: r.n ? "ok" : "info", titulo: r.n ? undefined : "Nada mudou" });
        if (k === "liberar" && r.n) TW.toast("O rascunho do aviso para a Mariana e o Gabriel Santos abriu no Gmail; revise e envie.", { tom: "info" });
        carregar();
      } catch (er) { if (w) w.close(); TW.erro(er); } };
    root.addEventListener("click", async e => {
      const b = e.target.closest("[data-sit],[data-aba],[data-acao]"); if (!b || !root.contains(b) || b.closest("#ibar")) return;
      if (b.dataset.sit !== undefined) { sel.clear(); return aplicar({ sit: !F.get().aba && (F.get().sit || "") === b.dataset.sit ? "" : b.dataset.sit, aba: "" }); }
      if (b.dataset.aba !== undefined) { sel.clear(); return aplicar({ aba: b.dataset.aba, sit: "", ipi: "" }); }
      const a = b.dataset.acao;
      if (a === "aviso") {
        const w = window.open("", "_blank");
        try { const r = await J(`/api/ipi/aviso/${b.dataset.etapa}`); if (w) w.location = r.gmail; else window.open(r.gmail, "_blank");
          TW.toast(`Rascunho do aviso com ${nf(r.itens)} item(ns) aberto no Gmail`, { tom: "info" }); }
        catch (er) { if (w) w.close(); TW.erro(er); }
        return;
      }
      if (a === "retirar") {
        try { await post("/api/ipi/aprovador/acao", { acao: "retirar", ids: [b.dataset.id] });
          TW.toast("Pedido retirado", { tom: "ok" }); carregar(); } catch (er) { TW.erro(er); }
      }
    });
    carregar();
  }
  PSD.tela("monitoramento-ipi", tela);
})();
