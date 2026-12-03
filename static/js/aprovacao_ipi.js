/* Update 10 · tela do perfil «Aprovador IPI», maquete «livro de assinaturas» aprovada em 30/11/2026 (/frontend-design).
   Update 19 (02/12/2026): só aparece o que o Italo liberou. 1ª etapa: a Mariana e o Gabriel Santos assinam (juntos, em qualquer ordem);
   2ª etapa: o Gabriel Gusmão, que só vê o item depois das duas assinaturas. Com a dele o item vai para «Recentemente aprovados» (só o mês).
   «Outro IPI» devolve o item para o Italo. A etapa da Prexx é só da Mariana (e do master): «Enviar para a Prexx» baixa a planilha e abre um
   rascunho no Gmail dela, com a Prexx em cópia; depois ela marca «Pendente aprovação Prexx» e «Aprovado Prexx».
   «N itens novos» = liberados (ou chegados à 2ª etapa) desde a visita anterior. Usa /api/ipi/aprovador e /api/ipi/aprovador/acao. */
(function () {
  const el = document.getElementById("ap"), fl = document.getElementById("ap-flutua"), dlg = document.getElementById("ap-dlg");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = (v, d = 0) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const quando = s => { if (!s) return ""; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); return m ? `${m[3]}/${m[2]}, ${m[4]}:${m[5]}` : String(s); };
  const pos = s => (s || "").replace(/^AMORTECEDOR\s*/i, "").replace(/\s*\/\s*/g, "/").toLowerCase().replace(/^./, c => c.toUpperCase()).replace(/\b(ld|le)\b/gi, x => x.toUpperCase());
  const val = r => r.ipi != null ? r.ipi : r.sug;
  const OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const G = [{ v: 10.4, cor: "var(--ap-leve)", t: "Leve e passeio", d: "carros e utilitários leves" }, { v: 2.6, cor: "var(--ap-pesado)", t: "Utilitário e pesado", d: "pick-ups, vans, caminhões e linha pesada" }];
  const SIT = { liberado: "0 de 2", um: "1 de 2", etapa2: "Falta Gabriel Gusmão", aprovado: "IPI aprovado", pxp: "Pendente Prexx", pxok: "Aprovado Prexx", ressalva: "Outro IPI pedido" };
  let d = null, f = "", busca = "", sel = new Set(), ultimo = null, aviso = null, ocupado = false;
  /* update 11: o administrador (master) escolhe por quem age; a escolha fica no navegador */
  let como = "mariana"; try { como = localStorage.getItem("psd-ipi-como") || "mariana"; } catch (e) { }
  const apr = k => d.aprovadores.find(a => a.chave === k) || {};
  const curto = k => apr(k).curto || k;
  const eu = () => d.master ? como : d.voce && d.voce.chave;
  const etapa = k => apr(k).etapa;
  const nomeEu = () => apr(eu()).nome || "";
  const assinou = (r, k) => !!(r.ass || {})[k];
  const podeAssinar = (r, k) => !!k && ((etapa(k) === 1 && ["liberado", "um"].includes(r.sit)) || (etapa(k) === 2 && r.sit === "etapa2"));
  const faltaSua = r => podeAssinar(r, eu()) && !assinou(r, eu());
  const FILTROS = { ass: r => ["liberado", "um"].includes(r.sit), et2: r => r.sit === "etapa2", rec: r => !!r.recente, pxp: r => r.sit === "pxp", pxok: r => r.sit === "pxok",
    sua: faltaSua, um: r => r.sit === "um", res: r => r.sit === "ressalva" };
  const conta = k => d.itens.filter(FILTROS[k]).length;
  const podeSel = r => d.prexx && ["aprovado", "pxp"].includes(r.sit);

  /* cada assinatura: chave (switch) para quem pode mexer nela agora; selo para as outras */
  const ass = (r, k) => { const a = (r.ass || {})[k], on = !!a, meu = k === eu(), venc = (r.ass_vencida || []).includes(k);
    const mexe = meu && (on ? (etapa(k) === 2 || !Object.keys(r.ass || {}).some(x => etapa(x) === 2 && r.ass[x])) && r.sit !== "ressalva" : podeAssinar(r, k));
    const cls = `ap-ass a-${k}${on ? " on" : ""}${ultimo === r.id + k ? " acabou" : ""}`;
    const qd = on ? `${quando(a.em)}${a.via === "e-mail" ? ", por e-mail" : a.por ? `, por ${a.por}` : ""}` : venc ? "o IPI mudou, assinar de novo"
      : etapa(k) === 2 && ["liberado", "um"].includes(r.sit) ? "depois das duas" : meu && mexe ? "falta assinar" : "aguardando";
    const nome = `<span><span class="nm">${esc(curto(k))}</span><span class="qd${venc && !on ? " venc" : ""}">${qd}</span></span>`;
    return mexe ? `<div class="${cls}"><button type="button" class="ap-chave" role="switch" aria-checked="${on}" data-ass="${esc(r.id)}" ${ocupado ? "disabled" : ""} aria-label="Assinatura de ${esc(curto(k))} no ${esc(r.code)}"><i></i></button>${nome}</div>`
      : `<div class="${cls}"><span class="ap-selo">${on ? OK : ""}</span>${nome}</div>`; };

  const linha = (r, g) => { const p = r.pedido;
    const meio = p ? `<div class="ap-ressalva"><b>${p.ipi ? `Outro IPI: ${nf(p.ipi, 1)}%` : "Com ressalva"}</b><span class="m">pedido por ${esc(curto(p.por))}${p.em ? ", " + quando(p.em) : ""}${p.via === "e-mail" ? ", por e-mail" : ""}; voltou para o Italo</span>${p.obs ? `<q>${esc(p.obs)}</q>` : ""}</div>`
      : d.aprovadores.map(a => ass(r, a.chave)).join("");
    const acao = p ? (p.via === "sistema" && p.por === eu() ? `<button type="button" class="ap-btn sm outro" data-retira="${esc(r.id)}">Retirar pedido</button>` : "<span></span>")
      : podeAssinar(r, eu()) ? `<button type="button" class="ap-btn sm outro" data-outro="${esc(r.id)}">Outro IPI</button>` : "<span></span>";
    return `<li class="ap-linha" style="--cor:${g.cor}">
      <span class="sel">${podeSel(r) ? `<input type="checkbox" data-sel="${esc(r.id)}" ${sel.has(r.id) ? "checked" : ""} aria-label="Selecionar ${esc(r.code)}">` : ""}</span>
      <span class="ipi">${nf(val(r), 1)}<small>%</small></span>
      <span class="cod"><b>${esc(r.code)}</b><span>ID ${esc(r.id)}, ${esc(r.brand || "")}</span></span>
      <span class="vei"><b>${esc([r.make, r.vehicle].filter(Boolean).join(" "))}${r.year_from ? ` ${r.year_from}${r.year_to ? "–" + r.year_to : ""}` : ""}</b>
        <span>${esc([pos(r.description), r.application_text].filter(Boolean).join(", "))}</span><span class="rg">sugestão pelo ${esc(String(r.regra || "").replace(/^padrão, conferir$/, "padrão (conferir)"))}</span></span>
      ${meio}<span class="ap-sit ${r.sit}"><i></i>${SIT[r.sit] || r.sit}</span>${acao}</li>`; };

  /* update 19 (Q8): próximos cadastros escondidos por enquanto, com o aviso */
  const proximos = () => `<details class="ap-prox"><summary>Próximos cadastros <span>ainda não há itens</span></summary><p class="ap-rodape" style="padding:0 20px 16px">Quando houver próximos cadastros, eles aparecem aqui.</p></details>`;

  function desenhar() {
    const n = d.itens.filter(faltaSua).length, px = d.prexx;
    const vis = d.itens.filter(r => (!f || FILTROS[f](r)) && (!busca || [r.id, r.code, r.make, r.vehicle, r.application_text, r.brand].join(" ").toUpperCase().includes(busca)));
    const et = (k, t, c) => `<button type="button" data-f="${k}" aria-pressed="${f === k}" style="--c:${c}"><span class="t"><i></i>${t}</span><span class="q">${nf(conta(k))}</span></button>`;
    const chip = (k, t, c) => `<button type="button" class="ap-chip" data-f="${k}" aria-pressed="${f === k}">${t}<span>${nf(c)}</span></button>`;
    const grupo = g => { const T = d.itens.filter(r => val(r) === g.v), L = vis.filter(r => val(r) === g.v);
      const pend = L.filter(faltaSua), elig = L.filter(podeSel), tudo = elig.length && elig.every(r => sel.has(r.id));
      const c = k => T.filter(r => ({ ok: ["aprovado", "pxp", "pxok"], um: ["um", "etapa2", "ressalva"], zero: ["liberado"] })[k].includes(r.sit)).length;
      const barra = [["ok", "var(--ap-ok)"], ["um", "var(--ap-esp)"], ["zero", "var(--ap-linha)"]].map(([k, cor]) => c(k) ? `<i style="flex:${c(k)};background:${cor}"></i>` : "").join("");
      return `<section class="ap-grupo" style="--cor:${g.cor}" aria-label="IPI ${nf(g.v, 1)}%"><div class="ap-gcab"><span class="tx">${nf(g.v, 1)}<small>%</small></span>
        <div class="d"><b>${g.t}</b><span>${g.d}, ${nf(T.length)} ${T.length === 1 ? "item" : "itens"}</span></div>
        <div class="ap-prog"><span>${nf(c("ok"))} aprovados, ${nf(c("um"))} em andamento</span><div class="ap-pbar" role="img" aria-label="${c("ok")} aprovados, ${c("um")} em andamento, ${c("zero")} sem assinatura">${barra}</div></div>
        <div class="acoes">${elig.length ? `<button type="button" class="ap-btn" data-selg="${g.v}">${tudo ? "Limpar seleção" : `Selecionar aprovados (${nf(elig.length)})`}</button>` : ""}
          ${eu() ? `<button type="button" class="ap-btn prim" data-todos="${g.v}" ${pend.length && !ocupado ? "" : "disabled"}>Aprovar todos${pend.length ? ` (${nf(pend.length)})` : ""}</button>` : ""}</div></div>
        <ul class="ap-linhas">${L.length ? L.map(r => linha(r, g)).join("") : '<li class="ap-vazio">Nenhum item neste filtro.</li>'}</ul></section>`; };
    const sua = d.master ? `a assinatura de ${curto(eu())}` : "sua aprovação";
    const tit = !d.itens.length ? "Nenhum item liberado para aprovação" : !eu() ? `${nf(d.itens.length)} ${d.itens.length === 1 ? "item" : "itens"} na aprovação de IPI`
      : n ? `${nf(n)} ${n === 1 ? "item espera" : "itens esperam"} ${sua}` : `Nada esperando ${d.master ? sua : "a sua aprovação"}`;
    const cm = document.getElementById("ap-como");
    if (cm && d.master) cm.innerHTML = `<span class="ap-como" role="group" aria-label="Agir como">${d.aprovadores.map(a => `<button type="button" data-como="${a.chave}" aria-pressed="${a.chave === como}">Como ${esc(a.curto)}</button>`).join("")}</span>`;
    el.classList.toggle("com-sel", !!px);
    const etapas = [et("ass", "Mariana e Gabriel Santos", "var(--ap-fraco)"), et("et2", "Gabriel Gusmão", "var(--ap-esp)"), et("rec", "Recentemente aprovados", "var(--ap-ok)"),
      ...(px ? [et("pxp", "Pendente aprovação Prexx", "var(--ap-esp)"), et("pxok", "Aprovado Prexx", "var(--ap-ok)")] : [])];
    const novos = d.novos ? `<p class="ap-novos" role="status"><i></i>${nf(d.novos)} ${d.novos === 1 ? "item novo" : "itens novos"} desde a sua última visita</p>` : "";
    const prexx = px && d.prexx_pendentes ? `<div class="ap-pxbox"><div><b>${nf(d.prexx_pendentes)} ${d.prexx_pendentes === 1 ? "item aprovado espera" : "itens aprovados esperam"} o envio para a Prexx</b>
        <span>Baixa a planilha e abre um rascunho no seu Gmail, com a Bruna e a Maria em cópia. Nada é enviado sozinho.</span></div>
        <button type="button" class="ap-btn prim" data-prexx ${ocupado ? "disabled" : ""}>Enviar para a Prexx</button></div>` : "";
    el.innerHTML = `<h2>${tit}</h2>${novos}
      <div class="ap-etapas" style="--n:${etapas.length}">${etapas.join("")}</div>${prexx}
      <div class="ap-filtro"><label><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
        <input id="busca" type="search" autocomplete="off" placeholder="Procurar código, ID ou veículo" value="${esc(busca)}" aria-label="Procurar"></label>
        ${chip("", "Todos", d.itens.length)}${eu() ? chip("sua", d.master ? `Falta ${curto(eu())}` : "Falta a sua", n) : ""}${chip("um", "1 de 2", conta("um"))}${chip("res", "Outro IPI pedido", conta("res"))}</div>
      ${G.map(grupo).join("")}${proximos()}`;
    flutua();
    ultimo = null;
  }
  function flutua() {
    if (aviso) { fl.innerHTML = `<div class="ap-aviso" role="status">${esc(aviso.msg)}${aviso.desfazer ? '<button type="button" data-desf>Desfazer</button>' : ""}</div>`; return; }
    const S = d.itens.filter(r => sel.has(r.id));
    if (!d.prexx || !S.length) { fl.innerHTML = ""; return; }
    const a = S.filter(r => r.sit === "aprovado").length;
    fl.innerHTML = `<div class="ap-barra" role="region" aria-label="Itens selecionados"><b>${nf(S.length)} ${S.length === 1 ? "item" : "itens"}</b>
      <button type="button" class="ap-btn esp" data-px="pend" ${a && !ocupado ? "" : "disabled"}>Pendente aprovação Prexx${a ? ` (${nf(a)})` : ""}</button>
      <button type="button" class="ap-btn prim" data-px="ok" ${ocupado ? "disabled" : ""}>Aprovado Prexx</button><button type="button" class="ap-btn" data-limpa>Limpar</button></div>`;
  }
  const avisar = (msg, desfazer) => { aviso = { msg, desfazer }; clearTimeout(avisar.t); avisar.t = setTimeout(() => { aviso = null; flutua(); }, desfazer ? 8000 : 3500); flutua(); };

  async function carregar() {
    const r = await fetch("/api/ipi/aprovador", { cache: "no-store" });
    if (r.status === 401) { location.href = "/login?next=/aprovacao-ipi"; return; }
    if (!r.ok) throw new Error(r.status);
    d = await r.json();
    const vivos = new Set(d.itens.filter(podeSel).map(x => x.id)); sel = new Set([...sel].filter(id => vivos.has(id)));
    if (d.voce) { const q = document.getElementById("ap-quem"); if (q) q.textContent = d.voce.nome; }
    if (d.master && !d.aprovadores.some(a => a.chave === como)) como = d.aprovadores[0].chave;
    desenhar();
  }
  async function agir(corpo, url = "/api/ipi/aprovador/acao") {
    ocupado = true;
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d.master ? { ...corpo, como } : corpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Não foi possível salvar (${r.status}).`);
      return j;
    } finally { ocupado = false; }
  }
  const falhou = e => { avisar(e.message || "Não foi possível salvar. Tente de novo."); carregar().catch(() => {}); };
  const marcarPrexx = async (ids, est) => { const S = d.itens.filter(r => ids.includes(r.id));
    const antes = {}; S.forEach(r => { const k = r.sit === "pxp" ? "pend" : r.sit === "pxok" ? "ok" : ""; (antes[k] = antes[k] || []).push(r.id); });
    const j = await agir({ acao: "prexx", ids, estado: est }); sel.clear(); await carregar();
    avisar(`${nf(j.n)} ${j.n === 1 ? "item marcado" : "itens marcados"} como ${est === "ok" ? "Aprovado Prexx" : "Pendente aprovação Prexx"}`,
      async () => { for (const [k, x] of Object.entries(antes)) await agir({ acao: "prexx", ids: x, estado: k || null }); }); };

  document.addEventListener("click", async e => {
    const t = e.target.closest("button,input[type=checkbox]"); if (!t || !d || t.closest("#themebtn")) return;
    if (t.closest("#ap-dlg")) return;
    if (t.dataset.como) { como = t.dataset.como; try { localStorage.setItem("psd-ipi-como", como); } catch (er) { } return desenhar(); }
    if (t.dataset.f !== undefined) { f = f === t.dataset.f ? "" : t.dataset.f; return desenhar(); }
    if (t.dataset.sel) { sel.has(t.dataset.sel) ? sel.delete(t.dataset.sel) : sel.add(t.dataset.sel); return desenhar(); }
    if (t.dataset.selg) { const v = Number(t.dataset.selg), el2 = d.itens.filter(r => val(r) === v && podeSel(r)), tudo = el2.every(r => sel.has(r.id)); el2.forEach(r => tudo ? sel.delete(r.id) : sel.add(r.id)); return desenhar(); }
    if (t.hasAttribute("data-limpa")) { sel.clear(); return desenhar(); }
    if (t.hasAttribute("data-desf")) { const u = aviso && aviso.desfazer; aviso = null; flutua(); if (u) { try { await u(); await carregar(); } catch (er) { falhou(er); } } return; }
    if (t.dataset.ass) { const id = t.dataset.ass, r = d.itens.find(x => x.id === id), on = assinou(r, eu());
      try { await agir({ acao: on ? "desfazer" : "assinar", ids: [id] }); if (!on) ultimo = id + eu(); await carregar(); } catch (er) { falhou(er); } return; }
    if (t.dataset.retira) { try { await agir({ acao: "retirar", ids: [t.dataset.retira] }); await carregar(); } catch (er) { falhou(er); } return; }
    if (t.dataset.px) { const est = t.dataset.px, ids = d.itens.filter(r => sel.has(r.id) && (est === "ok" || r.sit === "aprovado")).map(r => r.id);
      try { await marcarPrexx(ids, est); } catch (er) { falhou(er); } return; }
    if (t.hasAttribute("data-prexx")) {          /* update 19: planilha + rascunho no Gmail; marcar «Pendente Prexx» só quando ela confirmar */
      const w = window.open("", "_blank");
      let r; try { r = await agir({}, "/api/ipi/aprovador/prexx"); } catch (er) { if (w) w.close(); return falhou(er); }
      const dl = document.createElement("a"); dl.href = r.xlsx; dl.download = ""; document.body.appendChild(dl); dl.click(); dl.remove();
      if (w) w.location = r.gmail; else window.open(r.gmail, "_blank");
      const it = r.itens === 1 ? "item" : "itens";
      dlg.innerHTML = `<h3>Rascunho para a Prexx aberto</h3><p>A planilha com ${nf(r.itens)} ${it} foi baixada e o Gmail abriu um rascunho com a Bruna e a Maria em cópia. Arraste a planilha, revise o texto e envie quando quiser.</p>
        <p>Marcar ${r.itens === 1 ? "o item" : `os ${nf(r.itens)} itens`} como «Pendente aprovação Prexx»?</p>
        <div class="bt"><button type="button" class="ap-btn" data-volta>Agora não</button><button type="button" class="ap-btn prim" data-ok>Marcar ${nf(r.itens)} ${it}</button></div>`;
      dlg.onclick = async ev => { if (ev.target.closest("[data-volta]")) return dlg.close(); if (!ev.target.closest("[data-ok]")) return;
        dlg.close(); try { await marcarPrexx(r.ids, "pend"); } catch (er) { falhou(er); } };
      dlg.showModal(); return; }
    if (t.dataset.todos) { const v = Number(t.dataset.todos), L = d.itens.filter(r => val(r) === v && faltaSua(r)), n = L.length, it = n === 1 ? "item" : "itens";
      dlg.innerHTML = `<h3>Aprovar ${nf(n)} ${it} a ${nf(v, 1)}%?</h3><p>Assinatura de ${esc(nomeEu())}${d.master ? `, por ${esc(d.usuario || "você")}` : ""}.</p>
        <div class="bt"><button type="button" class="ap-btn" data-volta>Voltar</button><button type="button" class="ap-btn prim" data-ok>Aprovar ${nf(n)} ${it}</button></div>`;
      dlg.onclick = async ev => { if (ev.target.closest("[data-volta]")) return dlg.close(); if (!ev.target.closest("[data-ok]")) return;
        dlg.close(); const ids = L.map(r => r.id);
        try { const j = await agir({ acao: "assinar", ids }); await carregar(); avisar(`${nf(j.n)} ${j.n === 1 ? "item aprovado" : "itens aprovados"}`, () => agir({ acao: "desfazer", ids })); } catch (er) { falhou(er); } };
      dlg.showModal(); return; }
    if (t.dataset.outro) { const r = d.itens.find(x => x.id === t.dataset.outro), alt = val(r) === 10.4 ? 2.6 : 10.4;
      const op = g => `<label style="--c:${g.cor}"><input type="radio" name="v" value="${g.v}" ${g.v === alt ? "checked" : ""}><span><b>${nf(g.v, 1)}%</b><br><span>${g.t}</span></span></label>`;
      dlg.innerHTML = `<h3>Outro IPI para ${esc(r.code)}</h3><p>${esc([r.make, r.vehicle].filter(Boolean).join(" "))}, hoje ${nf(val(r), 1)}%. O item volta para o Italo.</p><div class="ops">${G.map(op).join("")}</div>
        <textarea id="ap-obs" placeholder="Observação (opcional)" aria-label="Observação"></textarea>
        <div class="bt"><button type="button" class="ap-btn" data-volta>Voltar</button><button type="button" class="ap-btn esp" data-ok>Pedir outro IPI</button></div>`;
      dlg.onclick = async ev => { if (ev.target.closest("[data-volta]")) return dlg.close(); if (!ev.target.closest("[data-ok]")) return;
        const v = Number(dlg.querySelector("input[name=v]:checked").value), obs = dlg.querySelector("#ap-obs").value.trim(); dlg.close();
        try { await agir({ acao: "outro", ids: [r.id], ipi: v, obs }); await carregar(); avisar(`Outro IPI pedido para ${r.code}`); } catch (er) { falhou(er); } };
      dlg.showModal(); return; }
  });
  document.addEventListener("input", e => { if (e.target.id !== "busca") return; busca = e.target.value.trim().toUpperCase(); const p = e.target.selectionStart; desenhar();
    const b = document.getElementById("busca"); b.focus(); b.setSelectionRange(p, p); });
  carregar().catch(() => { el.innerHTML = '<p class="ap-rodape">Não foi possível carregar. Atualize a página; se continuar, avise o Italo.</p>'; });
})();
