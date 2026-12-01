/* Update 10 · tela do perfil «Aprovador IPI» (Mariana e Gabriel Santos), maquete «livro de assinaturas» aprovada em 30/11/2026 (/frontend-design):
   só os itens pendentes de precificação, nas duas alíquotas (10,4% leve e passeio · 2,6% utilitário e pesado); cada linha com as duas assinaturas.
   Quem está logado liga a própria chave, «Aprovar todos» assina o grupo, «Outro IPI» pede outra alíquota; a Mariana seleciona os itens aprovados e
   marca «Pendente aprovação Prexx» e «Aprovado Prexx». Usa /api/ipi/aprovador e /api/ipi/aprovador/acao. */
(function () {
  const el = document.getElementById("ap"), fl = document.getElementById("ap-flutua"), dlg = document.getElementById("ap-dlg");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = (v, d = 0) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const quando = s => { if (!s) return ""; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); return m ? `${m[3]}/${m[2]}, ${m[4]}:${m[5]}` : String(s); };
  const pos = s => (s || "").replace(/^AMORTECEDOR\s*/i, "").replace(/\s*\/\s*/g, "/").toLowerCase().replace(/^./, c => c.toUpperCase()).replace(/\b(ld|le)\b/gi, x => x.toUpperCase());
  const val = r => r.ipi != null ? r.ipi : r.sug;
  const OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const G = [{ v: 10.4, cor: "var(--ap-leve)", t: "Leve e passeio", d: "carros e utilitários leves" }, { v: 2.6, cor: "var(--ap-pesado)", t: "Utilitário e pesado", d: "pick-ups, vans, caminhões e linha pesada" }];
  const SIT = { prec: "0 de 2", enviado: "0 de 2", um: "1 de 2", aprovado: "IPI aprovado", pxp: "Pendente Prexx", pxok: "Aprovado Prexx", ressalva: "Outro IPI pedido" };
  let d = null, f = "", busca = "", sel = new Set(), ultimo = null, aviso = null, ocupado = false;
  /* update 11: o administrador (master) escolhe por quem age; a escolha fica no navegador */
  let como = "mariana"; try { como = localStorage.getItem("psd-ipi-como") || "mariana"; } catch (e) { }
  const curto = k => ((d.aprovadores.find(a => a.chave === k) || {}).nome || k).split(" ")[0];
  const eu = () => d.master ? como : d.voce && d.voce.chave;
  const nomeEu = () => (d.aprovadores.find(a => a.chave === eu()) || {}).nome || "";
  const assinou = (r, k) => !!(r.ass || {})[k];
  const faltaSua = r => !!eu() && !assinou(r, eu()) && r.sit !== "ressalva";
  const FILTROS = { ass: r => ["prec", "enviado", "um"].includes(r.sit), aprov: r => r.sit === "aprovado", pxp: r => r.sit === "pxp", pxok: r => r.sit === "pxok",
    sua: faltaSua, um: r => r.sit === "um", res: r => r.sit === "ressalva" };
  const conta = k => d.itens.filter(FILTROS[k]).length;
  const podeSel = r => d.prexx && ["aprovado", "pxp"].includes(r.sit);

  const ass = (r, k) => { const a = (r.ass || {})[k], on = !!a, meu = k === eu(), venc = (r.ass_vencida || []).includes(k);
    const cls = `ap-ass a-${k}${on ? " on" : ""}${ultimo === r.id + k ? " acabou" : ""}`;
    const qd = on ? `${quando(a.em)}${a.via === "e-mail" ? ", por e-mail" : a.por ? `, por ${a.por}` : ""}` : venc ? "o IPI mudou, assinar de novo" : meu ? "falta assinar" : "aguardando";
    const nome = `<span><span class="nm">${esc(curto(k))}</span><span class="qd${venc && !on ? " venc" : ""}">${qd}</span></span>`;
    return meu && r.sit !== "ressalva" ? `<div class="${cls}"><button type="button" class="ap-chave" role="switch" aria-checked="${on}" data-ass="${esc(r.id)}" ${ocupado ? "disabled" : ""} aria-label="Assinatura de ${esc(curto(k))} no ${esc(r.code)}"><i></i></button>${nome}</div>`
      : `<div class="${cls}"><span class="ap-selo">${on ? OK : ""}</span>${nome}</div>`; };

  const linha = (r, g) => { const p = r.pedido;
    const meio = p ? `<div class="ap-ressalva"><b>${p.ipi ? `Outro IPI: ${nf(p.ipi, 1)}%` : "Com ressalva"}</b><span class="m">pedido por ${esc(curto(p.por))}${p.em ? ", " + quando(p.em) : ""}${p.via === "e-mail" ? ", por e-mail" : ""}</span>${p.obs ? `<q>${esc(p.obs)}</q>` : ""}</div>`
      : ass(r, "mariana") + ass(r, "gabriel");
    const acao = p ? (p.via === "sistema" && p.por === eu() ? `<button type="button" class="ap-btn sm outro" data-retira="${esc(r.id)}">Retirar pedido</button>` : "<span></span>")
      : eu() && ["prec", "enviado", "um"].includes(r.sit) ? `<button type="button" class="ap-btn sm outro" data-outro="${esc(r.id)}">Outro IPI</button>` : "<span></span>";
    return `<li class="ap-linha" style="--cor:${g.cor}">
      <span class="sel">${podeSel(r) ? `<input type="checkbox" data-sel="${esc(r.id)}" ${sel.has(r.id) ? "checked" : ""} aria-label="Selecionar ${esc(r.code)}">` : ""}</span>
      <span class="ipi">${nf(val(r), 1)}<small>%</small></span>
      <span class="cod"><b>${esc(r.code)}</b><span>ID ${esc(r.id)}, ${esc(r.brand || "")}</span></span>
      <span class="vei"><b>${esc([r.make, r.vehicle].filter(Boolean).join(" "))}${r.year_from ? ` ${r.year_from}${r.year_to ? "–" + r.year_to : ""}` : ""}</b>
        <span>${esc([pos(r.description), r.application_text].filter(Boolean).join(", "))}</span><span class="rg">sugestão pelo ${esc(String(r.regra || "").replace(/^padrão, conferir$/, "padrão (conferir)"))}</span></span>
      ${meio}<span class="ap-sit ${r.sit}"><i></i>${SIT[r.sit] || r.sit}</span>${acao}</li>`; };

  /* update 14: próximos cadastros (ainda sem negociação finalizada), recolhidos e só para ver; a busca vale aqui também */
  let proxAberto = false;
  const proximos = () => { const P = (d.proximos || []).filter(r => !busca || [r.id, r.code, r.make, r.vehicle, r.application_text, r.brand].join(" ").toUpperCase().includes(busca));
    if (!(d.proximos || []).length) return "";
    const st = s => String(s || "").charAt(0) + String(s || "").slice(1).toLowerCase();
    const lin = (r, g) => `<li class="ap-plin" style="--cor:${g.cor}"><span class="ipi">${nf(val(r), 1)}<small>%</small></span>
      <span class="cod"><b>${esc(r.code)}</b><span>ID ${esc(r.id)}, ${esc(r.brand || "")}</span></span>
      <span class="vei"><b>${esc([r.make, r.vehicle].filter(Boolean).join(" "))}${r.year_from ? ` ${r.year_from}${r.year_to ? "–" + r.year_to : ""}` : ""}</b><span>${esc([pos(r.description), r.application_text].filter(Boolean).join(", "))}</span></span>
      <span class="ap-pst">${esc(st(r.status))}</span></li>`;
    return `<details class="ap-prox" ${proxAberto ? "open" : ""}><summary>Próximos cadastros <span>${nf(P.length)} ${P.length === 1 ? "item" : "itens"} ainda sem negociação finalizada</span></summary>
      ${G.map(g => { const L = P.filter(r => val(r) === g.v); return L.length ? `<div class="ap-pgrp" style="--cor:${g.cor}"><div class="ap-pcab"><b>${nf(g.v, 1)}%</b> ${g.t}<span>${nf(L.length)}</span></div><ul>${L.map(r => lin(r, g)).join("")}</ul></div>` : ""; }).join("")}</details>`; };
  document.addEventListener("toggle", e => { if (e.target.classList && e.target.classList.contains("ap-prox")) proxAberto = e.target.open; }, true);

  function desenhar() {
    const n = d.itens.filter(faltaSua).length;
    const vis = d.itens.filter(r => (!f || FILTROS[f](r)) && (!busca || [r.id, r.code, r.make, r.vehicle, r.application_text, r.brand].join(" ").toUpperCase().includes(busca)));
    const et = (k, t, c) => `<button type="button" data-f="${k}" aria-pressed="${f === k}" style="--c:${c}"><span class="t"><i></i>${t}</span><span class="q">${nf(conta(k))}</span></button>`;
    const chip = (k, t, c) => `<button type="button" class="ap-chip" data-f="${k}" aria-pressed="${f === k}">${t}<span>${nf(c)}</span></button>`;
    const grupo = g => { const T = d.itens.filter(r => val(r) === g.v), L = vis.filter(r => val(r) === g.v);
      const pend = L.filter(faltaSua), elig = L.filter(podeSel), tudo = elig.length && elig.every(r => sel.has(r.id));
      const c = k => T.filter(r => ({ ok: ["aprovado", "pxp", "pxok"], um: ["um", "ressalva"], zero: ["prec", "enviado"] })[k].includes(r.sit)).length;
      const barra = [["ok", "var(--ap-ok)"], ["um", "var(--ap-esp)"], ["zero", "var(--ap-linha)"]].map(([k, cor]) => c(k) ? `<i style="flex:${c(k)};background:${cor}"></i>` : "").join("");
      return `<section class="ap-grupo" style="--cor:${g.cor}" aria-label="IPI ${nf(g.v, 1)}%"><div class="ap-gcab"><span class="tx">${nf(g.v, 1)}<small>%</small></span>
        <div class="d"><b>${g.t}</b><span>${g.d}, ${nf(T.length)} ${T.length === 1 ? "item" : "itens"}</span></div>
        <div class="ap-prog"><span>${nf(c("ok"))} aprovados, ${nf(c("um"))} com uma assinatura</span><div class="ap-pbar" role="img" aria-label="${c("ok")} aprovados, ${c("um")} com uma assinatura, ${c("zero")} sem assinatura">${barra}</div></div>
        <div class="acoes">${elig.length ? `<button type="button" class="ap-btn" data-selg="${g.v}">${tudo ? "Limpar seleção" : `Selecionar aprovados (${nf(elig.length)})`}</button>` : ""}
          ${eu() ? `<button type="button" class="ap-btn prim" data-todos="${g.v}" ${pend.length && !ocupado ? "" : "disabled"}>Aprovar todos${pend.length ? ` (${nf(pend.length)})` : ""}</button>` : ""}</div></div>
        <ul class="ap-linhas">${L.length ? L.map(r => linha(r, g)).join("") : '<li class="ap-vazio">Nenhum item neste filtro.</li>'}</ul></section>`; };
    const sua = d.master ? `a assinatura de ${curto(eu())}` : "sua assinatura";
    const tit = !d.itens.length ? "Nenhum item pendente de precificação" : !eu() ? `${nf(d.itens.length)} ${d.itens.length === 1 ? "item pendente" : "itens pendentes"} de precificação`
      : n ? `${nf(n)} ${n === 1 ? "item espera" : "itens esperam"} ${sua}` : `Todos os itens têm ${d.master ? sua : "a sua assinatura"}`;
    const cm = document.getElementById("ap-como");
    if (cm && d.master) cm.innerHTML = `<span class="ap-como" role="group" aria-label="Agir como">${d.aprovadores.map(a => `<button type="button" data-como="${a.chave}" aria-pressed="${a.chave === como}">Como ${esc(a.nome.split(" ")[0])}</button>`).join("")}</span>`;
    el.classList.toggle("com-sel", !!d.prexx);
    el.innerHTML = `<h2>${tit}</h2>
      <div class="ap-etapas">${et("ass", "Faltam assinaturas", "var(--ap-fraco)")}${et("aprov", "IPI aprovado", "var(--ap-ok)")}${et("pxp", "Pendente aprovação Prexx", "var(--ap-esp)")}${et("pxok", "Aprovado Prexx", "var(--ap-ok)")}</div>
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
  async function agir(corpo) {
    ocupado = true;
    try {
      const r = await fetch("/api/ipi/aprovador/acao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d.master ? { ...corpo, como } : corpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Não foi possível salvar (${r.status}).`);
      return j;
    } finally { ocupado = false; }
  }
  const falhou = e => { avisar(e.message || "Não foi possível salvar. Tente de novo."); carregar().catch(() => {}); };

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
    if (t.dataset.px) { const est = t.dataset.px, S = d.itens.filter(r => sel.has(r.id) && (est === "ok" || r.sit === "aprovado"));
      const antes = {}; S.forEach(r => { const k = r.sit === "pxp" ? "pend" : r.sit === "pxok" ? "ok" : ""; (antes[k] = antes[k] || []).push(r.id); });
      try { const j = await agir({ acao: "prexx", ids: S.map(r => r.id), estado: est }); sel.clear(); await carregar();
        avisar(`${nf(j.n)} ${j.n === 1 ? "item marcado" : "itens marcados"} como ${est === "ok" ? "Aprovado Prexx" : "Pendente aprovação Prexx"}`,
          async () => { for (const [k, ids] of Object.entries(antes)) await agir({ acao: "prexx", ids, estado: k || null }); }); } catch (er) { falhou(er); } return; }
    if (t.dataset.todos) { const v = Number(t.dataset.todos), L = d.itens.filter(r => val(r) === v && faltaSua(r)), n = L.length, it = n === 1 ? "item" : "itens";
      dlg.innerHTML = `<h3>Aprovar ${nf(n)} ${it} a ${nf(v, 1)}%?</h3><p>Assinatura de ${esc(nomeEu())}${d.master ? `, por ${esc(d.usuario || "você")}` : ""}.</p>
        <div class="bt"><button type="button" class="ap-btn" data-volta>Voltar</button><button type="button" class="ap-btn prim" data-ok>Aprovar ${nf(n)} ${it}</button></div>`;
      dlg.onclick = async ev => { if (ev.target.closest("[data-volta]")) return dlg.close(); if (!ev.target.closest("[data-ok]")) return;
        dlg.close(); const ids = L.map(r => r.id);
        try { const j = await agir({ acao: "assinar", ids }); await carregar(); avisar(`${nf(j.n)} ${j.n === 1 ? "item aprovado" : "itens aprovados"}`, () => agir({ acao: "desfazer", ids })); } catch (er) { falhou(er); } };
      dlg.showModal(); return; }
    if (t.dataset.outro) { const r = d.itens.find(x => x.id === t.dataset.outro), alt = val(r) === 10.4 ? 2.6 : 10.4;
      const op = g => `<label style="--c:${g.cor}"><input type="radio" name="v" value="${g.v}" ${g.v === alt ? "checked" : ""}><span><b>${nf(g.v, 1)}%</b><br><span>${g.t}</span></span></label>`;
      dlg.innerHTML = `<h3>Outro IPI para ${esc(r.code)}</h3><p>${esc([r.make, r.vehicle].filter(Boolean).join(" "))}, hoje ${nf(val(r), 1)}%.</p><div class="ops">${G.map(op).join("")}</div>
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
