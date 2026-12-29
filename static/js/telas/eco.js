/* Tela · ECO (update 26): notificação de alteração de engenharia de um desenho vigente (F-101).
   Três abas sobre o mesmo rascunho (?e=<id>): «F-101» (a folha como no papel, PERFECT | SUPPLIER), «ECO rápida» (solta o desenho novo e o app preenche o resto)
   e «ECOs de <ano>» (lidas da pasta do G: e os rascunhos do app). «Gerar ECO» grava xlsx e pdf na pasta do mês, sobe o desenho novo para Desenhos
   e monta os anexos; o e-mail vira um rascunho no Gmail (nada é enviado). Regras: Configurações › Regras das telas. */
(function () {
  const { $, esc, J, root, fail } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, ico, dmy } = TW;
  const JS = (u, metodo, corpo) => J("/api/eco" + u, { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo || {}) });
  const ACEITA = ".pdf,.png,.jpg,.jpeg,.bmp,.webp";
  /* rótulo curto de cada opção da legenda do F-101 (o texto inteiro vai no title) */
  const CURTO = { estoque: { A: "Usar até acabar", B: "Parar imediatamente" }, mercado: { D: "Não impacta", E: "Tratar pontualmente", F: "Devolução" },
    transito: { S: "Há em curso", N: "Nada em curso" }, pedidos: { S: "Há em aberto", N: "Nenhum" }, fornecedor: { S: "Informar", N: "Não informar" },
    garantia: { 1: "Sem problema", 2: "Com problema", 3: "Grave" } };
  const DICO = { estoque: "warehouse", mercado: "chart-column", transito: "ship", pedidos: "shopping-cart", fornecedor: "factory", garantia: "shield-check" };
  const rv = r => r == null || r === "" ? "–" : String(r).padStart(2, "0");
  const chave = t => String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const fornArq = f => chave(f) === "EWIN" ? "EWIN" : String(f || "").replace(/[\\/:*?"<>|]+/g, " ").trim().toUpperCase();
  const nomeAnexo = (code, forn, fc, rev, ext, pre = "") => [pre, String(code || "").toUpperCase(),          /* update 33: DES/RED na frente (E.prefixos, do servidor) */ fornArq(forn), String(fc || "").toUpperCase(), rev != null && rev !== "" ? "REV." + rv(rev) : ""].filter(Boolean).join(" - ") + ext;
  const saud = () => { const h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };
  const meioFrase = t => { t = String(t || "").trim(); return t.length > 1 && /\p{Lu}/u.test(t[0]) && !/\p{Lu}/u.test(t[1]) ? t[0].toLowerCase() + t.slice(1) : t; };
  const corpoPadrao = r => `${saud()}, Douglas!\n\nEspero que estejam bem!\n\nSegue a ECO para aprovação diante da ${meioFrase(r) || "<resumo>"}.\n\nFico à disposição e no aguardo para seguir os próximos passos.\n\nDesde já agradeço!`;
  const hoje = () => new Date().toLocaleDateString("pt-BR");
  const esperar = ms => new Promise(r => setTimeout(r, ms));

  let C = null, E = null, nLista = null, folha = "perfect", fila = Promise.resolve(), aba = "rapida";
  let marcando = null, todasMed = false, docaEl = null;          /* update 27: medida sendo marcada ({k, lado}, update 28); lista inteira da família; doca do envio */
  let selReg = null, cheio = null; const zst = {};          /* update 28: região selecionada {k, key}; desenho em tela cheia («i:lado»); zoom de cada desenho */
  const dic = {};          // dicas por «código|fornecedor»
  const ro = () => !E || E.status !== "rascunho";
  const D = () => E.dados;
  const pl = () => D().par_lado;
  const idxPar = () => D().itens.findIndex((it, n) => n > 0 && it.par_de);
  const LADO = { LD: "lado direito", LE: "lado esquerdo" };
  const SITCOR = { rascunho: "amber", aguardando: "blue", enviada: "green", rejeitada: "red" };
  const linkGoogle = () => `https://translate.google.com/?sl=pt&tl=en&text=${encodeURIComponent((E && D().descricao) || "")}&op=translate`;
  const marcadoNo = (n, lado) => (D().medidas || []).some(m => m.pos && m.pos[`${n}:${lado}`]);
  const itensCod = () => D().itens.filter(i => i.code);
  const itemDoPar = i => D().itens[i] && D().itens[i].code ? D().itens[i] : D().itens[0];
  const camPartes = () => [C.raiz_nome, ...String((E && E.pasta_rel) || C.pasta_mes || "").split(/[\\/]/).filter(Boolean)];
  const cam = (sep = "›") => camPartes().map((p, i, a) => i === a.length - 1 ? `<b>${esc(p)}</b>` : `<span>${esc(p)}</span>`).join(`<span aria-hidden="true">${sep}</span>`);
  const assunto = () => { const its = itensCod(), d = D();
    return `${d.aprovacao === "rejeitado" ? "REJEITADA - " : ""}ECO Nº ${d.numero || "?"} - ${its.map(i => i.code_novo || i.code).join(" / ") || "ITEM"} (${d.resumo || "resumo"}) - ${fornArq(d.fornecedor) || "FORNECEDOR"}`; };

  /* ---------- salvar (uma fila: a ordem das mudanças é a ordem no servidor) ---------- */
  const salvar = patch => { fila = fila.then(async () => { try { const r = await JS(`/${E.id}`, "PATCH", patch); if (r.id === E.id) { E = r; vivos(); } } catch (e) { TW.erro(e); } }); return fila; };
  const salvarItens = () => salvar({ itens: D().itens });

  /* ======================= abas ======================= */
  const pintarAbas = () => { const ano = new Date().getFullYear(), el = $("#ecoabas"); if (!el) return;
    el.innerHTML = `<div class="psd-seg" role="group" aria-label="Abas da ECO">${[["f101", "F-101"], ["rapida", "ECO rápida"], ["lista", `ECOs de ${ano}`, nLista], ["itens", "Itens alterados", nItens]].map(([k, l, n]) =>
      `<button type="button" data-aba="${k}" aria-pressed="${aba === k}">${l}${n != null ? ` <span class="psd-vn">${nf(n)}</span>` : ""}</button>`).join("")}</div>`; };
  const url = () => { const p = new URLSearchParams(); if (aba !== "rapida") p.set("aba", aba); if (E && !LISTAS.includes(aba)) p.set("e", E.id); const s = p.toString(); return "/eco" + (s ? "?" + s : ""); };
  let popLigado = false, nItens = null;
  const LISTAS = ["lista", "itens"];          /* abas que não mostram a ECO aberta (update 50: «Itens alterados» saiu do menu e veio para cá) */
  function ligarAbas() {
    $("#ecoabas").addEventListener("click", e => { const b = e.target.closest("[data-aba]"); if (!b || b.dataset.aba === aba) return;
      aba = b.dataset.aba; history.pushState(null, "", url()); pintarAbas(); mostrar(); });
    if (!popLigado) { popLigado = true; addEventListener("popstate", () => { if (location.pathname === "/eco") tela(); }); }
  }

  /* ======================= tela ======================= */
  async function tela() {
    const u = new URLSearchParams(location.search);
    aba = ["f101", "rapida", ...LISTAS].includes(u.get("aba")) ? u.get("aba") : "rapida";
    const eid = +u.get("e") || null;
    fecharDoca(); marcando = null; selReg = null; cheio = null; soltarCheio();
    root.innerHTML = `<div class="psd-eco flex flex-col gap-5"><div id="ecoabas"></div><div id="ecoc">${TW.carregando()}</div></div>`;
    pintarAbas(); ligarAbas();
    try {
      if (!C) C = await J("/api/eco/config");
      E = null;
      if (eid) { try { E = await J(`/api/eco/${eid}`); } catch (e) { TW.erro(e); history.replaceState(null, "", url()); } }
      mostrar();
    } catch (e) { fail(e); }
    if (nLista == null) J("/api/eco").then(d => { nLista = d.linhas.filter(l => l.status !== "rascunho").length; pintarAbas(); }).catch(() => { });
    J("/api/eco/itens").then(d => { nItens = d.total; pintarAbas(); }).catch(() => { });
  }
  const mostrar = () => { if (aba === "lista") return lista(); if (aba === "itens") return PSD.ecoItens($("#ecoc")); if (!E) return inicio(); bancada(); };

  /* ---------- sem rascunho aberto: soltar o desenho novo (ou começar em branco) ---------- */
  async function inicio() {
    const el = $("#ecoc");
    el.innerHTML = `<div class="psd-eco-ini">
        <label class="psd-drop" data-ini tabindex="0">${ico("eco", "lg")}<b>Solte o desenho novo do fornecedor</b><span>PDF, PNG ou JPG; arraste o arquivo para cá ou clique</span><input type="file" accept="${ACEITA}" data-iniup hidden></label>
        <div class="psd-eco-ini-l"><button type="button" class="psd-btn" data-branco>${ico("plus", "sm")}Começar em branco</button>
          <div id="ecorasc" class="psd-eco-rasc"></div></div></div>`;
    const comecar = async f => { try { const r = await JS("", "POST"); E = await J(`/api/eco/${r.id}`); history.replaceState(null, "", url()); bancada(); if (f) await enviar(0, "proposto", f); } catch (e) { TW.erro(e); } };
    el.querySelector("[data-iniup]").addEventListener("change", e => comecar(e.target.files[0]));
    const z = el.querySelector("[data-ini]");
    z.addEventListener("dragover", e => { e.preventDefault(); z.classList.add("sobre"); }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
    z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); comecar(e.dataTransfer.files[0]); });
    z.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); z.querySelector("input").click(); } });
    el.querySelector("[data-branco]").addEventListener("click", () => comecar(null));
    try {
      const d = await J("/api/eco"), rs = d.linhas.filter(l => l.status === "rascunho");
      $("#ecorasc").innerHTML = rs.length ? `<h3>Rascunhos</h3><ul>${rs.map(r => `<li><span class="n">${r.numero ? String(r.numero) : "sem nº"}</span><span class="m">${esc(r.itens || "sem item")}${r.fornecedor ? `, ${esc(r.fornecedor)}` : ""}<small>${r.resumo ? esc(r.resumo) + ", " : ""}atualizado em ${dmy(r.data)}</small></span>
          <button type="button" class="psd-btn sm" data-cont="${r.id}">Continuar</button></li>`).join("")}</ul>` : "";
      $("#ecorasc").addEventListener("click", async e => { const b = e.target.closest("[data-cont]"); if (!b) return; try { E = await J(`/api/eco/${b.dataset.cont}`); history.replaceState(null, "", url()); bancada(); } catch (x) { TW.erro(x); } });
    } catch (e) { /* a lista dos rascunhos é só atalho */ }
  }

  /* ---------- desenhos ---------- */
  async function enviar(i, lado, f) {
    if (!f) return; const fd = new FormData(); fd.append("file", f);
    try {
      await fila; E = await TW.enviar(`/api/eco/${E.id}/desenho/${i}/${lado}`, fd, [f]); const l = E.lido || {}, it = itemDoPar(i);
      bancada(); carregarDicas();
      if (lado === "proposto" && E.atual_auto) TW.toast(`Desenho vigente em Desenhos: ${E.atual_auto.nome}.`, { titulo: `${it.code || "Item"} reconhecido` });
      else if (lado === "proposto" && !D().pares[i].atual.nome) TW.toast(it.code && D().fornecedor ? `Não achei em Desenhos um desenho de ${it.code} do ${D().fornecedor}. Envie o desenho vigente.` : "O nome do arquivo não traz o código ou o fornecedor: preencha em «Itens da ECO».", { tom: "aviso", titulo: "Desenho vigente" });
      else TW.toast(l.supplier_code ? `Lido do nome: ${l.supplier_code}${l.rev != null && l.rev !== "" ? ", REV." + rv(l.rev) : ""}.` : "Desenho enviado.");
    } catch (e) { TW.erro(e); }
  }
  async function usarVigente(i) {          /* Atual vazio, código e fornecedor conhecidos: o vigente de Desenhos */
    const it = itemDoPar(i); if (ro() || !it.code || !D().fornecedor || D().pares[i].atual.nome) return;
    try { const x = await J(`/api/eco/item/${encodeURIComponent(it.code)}?fornecedor=${encodeURIComponent(D().fornecedor)}`);
      if (x.vigente) { await fila; E = await JS(`/${E.id}/desenho/${i}/atual`, "POST", { file_id: x.vigente.id }); bancada(); TW.toast(`Desenho vigente em Desenhos: ${x.vigente.nome}.`); } } catch (e) { /* segue sem o vigente */ }
  }
  async function menuDesenhos(btn, i) {
    const it = itemDoPar(i); if (!it.code) { TW.toast("Informe o código do item primeiro.", { tom: "aviso" }); return; }
    let x; try { x = await J(`/api/eco/item/${encodeURIComponent(it.code)}?fornecedor=${encodeURIComponent(D().fornecedor || "")}`); } catch (e) { TW.erro(e); return; }
    document.querySelectorAll(".psd-ecomenu").forEach(m => m.remove());
    const r = btn.getBoundingClientRect(), m = document.createElement("div"), atual = D().pares[i].atual.file_id;
    m.className = "psd-menu psd-ecomenu"; m.setAttribute("role", "menu");
    m.innerHTML = x.desenhos.length ? `<div class="psd-opt-g">Desenhos de ${esc(it.code)}</div>` + x.desenhos.map(d => `<button type="button" role="menuitemradio" aria-checked="${d.id === atual}" class="psd-opt${d.id === atual ? " on" : ""}" data-fid="${d.id}"><span class="truncate" title="${esc(d.nome)}">${esc(d.nome)}</span><span class="n">${esc(d.rev_label || "")}</span></button>`).join("")
      : `<div class="psd-opt-g">Nenhum desenho de ${esc(it.code)} em Desenhos</div>`;
    document.body.appendChild(m);
    Object.assign(m.style, { position: "fixed", zIndex: 80, top: Math.min(innerHeight - m.offsetHeight - 8, r.bottom + 4) + "px", left: Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.left)) + "px" });
    const fecha = e => { if (e && m.contains(e.target)) return; m.remove(); document.removeEventListener("pointerdown", fecha, true); };
    setTimeout(() => document.addEventListener("pointerdown", fecha, true));
    m.addEventListener("keydown", e => { if (e.key === "Escape") fecha(); });
    m.addEventListener("click", async e => { const b = e.target.closest("[data-fid]"); if (!b) return; fecha();
      try { await fila; E = await JS(`/${E.id}/desenho/${i}/atual`, "POST", { file_id: +b.dataset.fid }); bancada(); } catch (x2) { TW.erro(x2); } });
    (m.querySelector(".on, button") || m).focus();
  }

  /* ---------- dicas dos dados (nenhum impacto vem marcado) ---------- */
  const kDica = code => `${code}|${D().fornecedor || ""}`;
  async function carregarDicas() {
    const cods = [...new Set(itensCod().map(i => i.code))].filter(c => !dic[kDica(c)]);
    await Promise.all(cods.map(async c => { try { dic[kDica(c)] = await J(`/api/eco/dicas/${encodeURIComponent(c)}?fornecedor=${encodeURIComponent(D().fornecedor || "")}`); } catch (e) { dic[kDica(c)] = {}; } }));
    pintarDicas();
    const i0 = itensCod()[0], up = i0 && (dic[kDica(i0.code)] || {}).ultimo_pedido;
    if (up && !ro() && !D().ultimo_pedido) { D().ultimo_pedido = up.numero; D().ultimo_pedido_data = up.data; salvar({ ultimo_pedido: up.numero, ultimo_pedido_data: up.data }); const a = $("[data-f=ultimo_pedido]"), b = $("[data-f=ultimo_pedido_data]"); if (a) a.value = up.numero; if (b) b.value = up.data; }
  }
  const dicaHtml = (code, k, valor) => { const x = (dic[kDica(code)] || {})[k]; if (!x) return "";
    const alerta = x.sugere && !valor; return `<span class="psd-eco-dica${alerta ? " a" : ""}">${ico(DICO[k], "sm")}<span>${esc(x.texto)}</span>${alerta && !ro() ? `<button type="button" class="psd-link" data-sug="${k}" data-v="${x.sugere}">Marcar ${x.sugere}</button>` : ""}</span>`; };
  function pintarDicas() {
    document.querySelectorAll("[data-dica]").forEach(s => { const [i, k] = s.dataset.dica.split(":"), it = D().itens[+i]; if (it) s.innerHTML = dicaHtml(it.code, k, it.imp[k]); });
    const ul = $("#ecodados"); if (ul) ul.innerHTML = dadosHtml();
  }
  const dadosHtml = () => { const its = D().itens.map((it, i) => [it, i]).filter(([it]) => it.code); if (!its.length) return `<p class="text-sm text-mute">Informe o código do item.</p>`;
    return its.map(([it, i]) => `${its.length > 1 ? `<h4>${esc(it.code)}</h4>` : ""}${C.impactos.map(m => `<div class="psd-eco-dl"><span class="k">${esc(m.t)}</span><span data-dica="${i}:${m.k}">${dicaHtml(it.code, m.k, it.imp[m.k]) || '<span class="text-mute">–</span>'}</span></div>`).join("")}`).join(""); };

  /* ======================= bancada (F-101 ou ECO rápida) ======================= */
  function bancada() {
    const el = $("#ecoc"); if (!el) return;
    soltarCheio();
    el.innerHTML = aba === "f101" ? `<div class="psd-eco-f101"><div>${folhaHtml()}</div><aside class="psd-eco-lado"><section class="psd-eco-card"><h3>${ico("lightbulb", "sm")}Impactos pelos dados</h3><div id="ecodados">${dadosHtml()}</div></section><div id="ecosaida">${saidaHtml()}</div></aside></div>`
      : `<div class="psd-eco-rap"><div class="psd-eco-card">${cabHtml()}${parHtml()}${D().pares.map((_, i) => trocaHtml(i)).join("")}${reconHtml()}${itensHtml()}${medHtml()}${textosHtml()}${impactosHtml()}</div><aside id="ecosaida" class="psd-eco-saida">${saidaHtml()}</aside></div>`;
    ligar(el); carregarDicas();
    if (cheio) entrarCheio(cheio); else ajustarMk();
  }
  /* update 28 · zoom dos desenhos (como na Validação): a camada .psd-eco-zl fica sobre a imagem (object-fit: contain) e cresce com o zoom;
     as regiões ficam em % da camada, então valem em qualquer zoom. A borda e o nº mantêm o tamanho (--z). */
  const ajustarMk = () => document.querySelectorAll(".psd-eco-dz [data-zp]").forEach(pp => {
    const img = pp.querySelector("img"), c = pp.querySelector(".psd-eco-zl"); if (!img || !c || !img.naturalWidth) return;
    const W = pp.clientWidth, H = pp.clientHeight, r = Math.min(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * r, h = img.naturalHeight * r;
    Object.assign(c.style, { left: (W - w) / 2 + "px", top: (H - h) / 2 + "px", width: w + "px", height: h + "px" });
    const st = zoomDe(pp); if (st.w && st.w !== w) { st.x *= w / st.w; st.y *= w / st.w; } st.w = w; aplicaZoom(pp); });          /* tela cheia: o mesmo trecho continua à vista */
  const zoomDe = pp => { const k = pp.dataset.zp, v = pp.dataset.v; if (!zst[k] || zst[k].v !== v) zst[k] = { z: 1, x: 0, y: 0, v }; return zst[k]; };
  function aplicaZoom(pp) { const st = zoomDe(pp), c = pp.querySelector(".psd-eco-zl"); if (!c) return;
    const w = c.offsetWidth, h = c.offsetHeight; st.x = Math.min(0, Math.max(w - w * st.z, st.x)); st.y = Math.min(0, Math.max(h - h * st.z, st.y));
    c.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.z})`; c.style.setProperty("--z", st.z);
    const ind = document.querySelector(`[data-zv="${pp.dataset.zp}"]`); if (ind) ind.textContent = `${String(Math.round(st.z * 10) / 10).replace(".", ",")}×`; }
  const zoomEm = (pp, f, cx, cy) => { const st = zoomDe(pp), nz = Math.min(8, Math.max(1, st.z * f)); st.x = cx - (cx - st.x) * nz / st.z; st.y = cy - (cy - st.y) * nz / st.z; st.z = nz; aplicaZoom(pp); };
  /* tela cheia: o desenho vai para o <body> e volta ao redesenhar (o estado fica em `cheio`) */
  function soltarCheio() { document.querySelectorAll("body > .psd-eco-dz.cheio").forEach(x => x.remove()); document.body.classList.remove("psd-vcheio"); }
  function entrarCheio(k) { const pp = document.querySelector(`#ecoc [data-zp="${k}"]`), dz = pp && pp.closest(".psd-eco-dz"); if (!dz) { cheio = null; return ajustarMk(); }
    dz.classList.add("cheio"); document.body.appendChild(dz); document.body.classList.add("psd-vcheio");
    const b = dz.querySelector('[data-z="cheio"]'); if (b) b.textContent = "Fechar tela cheia";
    dz.querySelectorAll("img").forEach(im => im.addEventListener("load", ajustarMk)); ajustarMk(); }
  addEventListener("resize", () => { if (location.pathname === "/eco") ajustarMk(); });
  document.addEventListener("keydown", e => { if (location.pathname !== "/eco" || document.querySelector("dialog[open]") || !E) return;
    const campo = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "");
    if (e.key === "Escape") { if (marcando != null) { marcando = null; return bancada(); } if (selReg) { selReg = null; return bancada(); } if (cheio) { cheio = null; return bancada(); } }
    if ((e.key === "Delete" || e.key === "Backspace") && selReg && !campo && !ro()) { e.preventDefault(); const m = D().medidas[selReg.k]; if (m && m.pos) delete m.pos[selReg.key]; selReg = null; salvarMedidas(true); } });
  /* update 28: a roda aproxima no cursor; com «Marcar», arrastar desenha a região; sem, arrastar move o desenho ampliado; a rodinha apertada sempre move.
     Os ouvintes ficam no document: em tela cheia o desenho sai do #ecoc. */
  let arrasto = null;
  const fracao = (c, e) => { const r = c.getBoundingClientRect(); return [Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1), Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1)]; };
  const marcarSel = () => document.querySelectorAll(".psd-eco-reg[data-reg]").forEach(r => r.classList.toggle("sel", !!selReg && +r.dataset.reg === selReg.k && r.closest("[data-zp]").dataset.zp === selReg.key));
  const desenhaTmp = (a, x, y) => Object.assign(a.tmp.style, { left: Math.min(x, a.x0) * 100 + "%", top: Math.min(y, a.y0) * 100 + "%", width: Math.abs(x - a.x0) * 100 + "%", height: Math.abs(y - a.y0) * 100 + "%" });
  const naEco = e => location.pathname === "/eco" && E && e.target.closest && e.target.closest("[data-zp]");
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".psd-eco-dz [data-z]"); if (!b || location.pathname !== "/eco") return;
    const pp = document.querySelector(`[data-zp="${b.closest("[data-zc]").dataset.zc}"]`); if (!pp) return;
    if (b.dataset.z === "cheio") { cheio = cheio === pp.dataset.zp ? null : pp.dataset.zp; return bancada(); }
    if (b.dataset.z === "ajustar") { Object.assign(zoomDe(pp), { z: 1, x: 0, y: 0 }); return aplicaZoom(pp); }
    const c = pp.querySelector(".psd-eco-zl"); zoomEm(pp, b.dataset.z === "mais" ? 1.5 : 1 / 1.5, c.offsetWidth / 2, c.offsetHeight / 2); });
  document.addEventListener("wheel", e => { const pp = naEco(e); if (!pp) return; e.preventDefault(); const c = pp.querySelector(".psd-eco-zl"), r = pp.getBoundingClientRect();
    zoomEm(pp, e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left - c.offsetLeft, e.clientY - r.top - c.offsetTop); }, { passive: false });
  document.addEventListener("mousedown", e => { if (e.button === 1 && naEco(e)) e.preventDefault(); });          /* sem a rolagem automática do navegador */
  document.addEventListener("pointerdown", e => { const pp = naEco(e); if (!pp) return;
    const st = zoomDe(pp), c = pp.querySelector(".psd-eco-zl"), [i, lado] = pp.dataset.zp.split(":"), marca = e.button === 0 && marcando && marcando.lado === lado && !ro();
    if (!c || (e.button !== 0 && e.button !== 1)) return;
    if (!marca) {
      if (e.button === 0) { const rg = e.target.closest(".psd-eco-reg[data-reg]"); selReg = rg && !ro() ? { k: +rg.dataset.reg, key: pp.dataset.zp } : null; marcarSel(); if (rg) return; }
      else e.preventDefault();
      arrasto = { tipo: "mover", pp, x0: e.clientX, y0: e.clientY, sx: st.x, sy: st.y }; pp.setPointerCapture(e.pointerId); return; }
    e.preventDefault(); const [x, y] = fracao(c, e), tmp = document.createElement("span"); tmp.className = "psd-eco-reg arr";
    tmp.innerHTML = `<span class="n">${(D().medidas[marcando.k] || {}).n || ""}</span>`; c.appendChild(tmp);
    arrasto = { tipo: "regiao", pp, c, x0: x, y0: y, tmp, i: +i, lado }; pp.setPointerCapture(e.pointerId); desenhaTmp(arrasto, x, y); });
  document.addEventListener("pointermove", e => { const a = arrasto; if (!a) return;
    if (a.tipo === "regiao") { const [x, y] = fracao(a.c, e); return desenhaTmp(a, x, y); }
    const st = zoomDe(a.pp), dx = e.clientX - a.x0, dy = e.clientY - a.y0; if (st.z <= 1 || Math.abs(dx) + Math.abs(dy) < 3) return;
    st.x = a.sx + dx; st.y = a.sy + dy; a.pp.classList.add("movendo"); aplicaZoom(a.pp); });
  const fimArrasto = (e, cancela) => { const a = arrasto; if (!a) return; arrasto = null; a.pp.classList.remove("movendo"); if (a.tipo !== "regiao") return; a.tmp.remove();
    const [x, y] = fracao(a.c, e), w = Math.abs(x - a.x0), h = Math.abs(y - a.y0), m = marcando && D().medidas[marcando.k];
    if (cancela || !m || w < 0.004 || h < 0.004) return;          /* clique sem arrastar: continua marcando */
    m.pos = { ...(m.pos || {}), [`${a.i}:${a.lado}`]: [Math.min(x, a.x0), Math.min(y, a.y0), w, h].map(v => +v.toFixed(4)) }; marcando = null; salvarMedidas(true); };
  document.addEventListener("pointerup", e => fimArrasto(e, false));
  document.addEventListener("pointercancel", e => fimArrasto(e, true));
  /* o que muda sem redesenhar os campos (o foco fica onde está): saída, números da troca, faltas, espelhos da folha */
  function vivos() {
    const foco = document.activeElement, livre = x => x && !x.contains(foco);
    if (!document.querySelector("[data-viva]")) vivosSaida();
    for (const [k, f] of [["arq", arqHtml], ["mail", mailHtml], ["fim", fimHtml]]) { const x = document.querySelector(`[data-viva="${k}"]`); if (livre(x) && !(k === "fim" && x.querySelector(".psd-vsalva:not([hidden])"))) x.innerHTML = f(); }
    const cp = $("textarea[data-f=corpo]"); if (cp && cp !== foco && !D().corpo) cp.value = corpoPadrao(D().resumo);
    D().pares.forEach((_, i) => { const m = document.querySelector(`[data-meio="${i}"]`); if (m) m.innerHTML = meioHtml(i); });
    const b = $("[data-impb]"); if (b) b.outerHTML = impBadge();
    const r = $("[data-recon]"); if (livre(r)) r.outerHTML = reconHtml();
    document.querySelectorAll("[data-esp]").forEach(x => { const [a, b2, c] = x.dataset.esp.split("."); const v = c ? (D()[a][+b2] || {})[c] : D()[a]; x.textContent = c && c.startsWith("rev") ? rv(v) : (v || ""); });
    /* update 27: a descrição e o resumo podem vir das medidas; o overview, da tradução */
    for (const k of ["descricao", "resumo", "overview"]) document.querySelectorAll(`[data-f=${k}]`).forEach(x => { if (x !== foco && x.value !== (D()[k] || "")) x.value = D()[k] || ""; });
    const ov = $("[data-ovf]"); if (ov) ov.innerHTML = ovLead();
    const fs = $("textarea[data-f=overview]"); if (fs) fs.classList.toggle("sug", !!D().overview_fonte);
    const rs = $("input[data-f=resumo]"); if (rs) rs.classList.toggle("sug", !!D().resumo && D().resumo === D().resumo_auto);
    const tr = $("a[data-trad]"); if (tr) tr.href = linkGoogle();
  }

  /* ---------- update 27: par LD/LE, medida alterada (com a marca no desenho novo) e fonte do overview ---------- */
  const fecharDoca = () => { if (!docaEl) return; const x = docaEl; docaEl = null; x.classList.add("sai"); setTimeout(() => x.remove(), 200); document.body.classList.remove("psd-com-doca"); };
  const ovFonte = () => { const f = E && D().overview_fonte; return f === "google" ? `<i class="psd-eco-fonte"><span class="g" aria-hidden="true"></span>Google Tradutor</i>` : f === "ia" ? `<i class="psd-eco-fonte">${ico("sparkles", "sm")}Claude</i>` : ""; };
  const ovLead = () => ovFonte() || "Não traduziu? ";
  const parHtml = () => { const p = pl(); if (!p) return ""; const inc = idxPar() > 0, lado = `${esc(p.de)} é o ${LADO[p.meu] || "um lado"} (${p.meu}).`;
    const tx = inc ? `${lado} O par ${esc(p.code)} (${p.lado}) entrou como 2º item.` : p.sem_lugar ? `${lado} O par ${esc(p.code)} (${p.lado}) não coube: a ECO já tem ${C.max_itens} itens.` : `${lado} O par é o ${esc(p.code)} (${p.lado}).`;
    const fonte = p.fonte === "planilha Lados" ? "Pela planilha Lados" : "Pela aplicação do servidor";
    return `<div class="psd-eco-par"><span class="ic">${ico("arrow-left-right", "sm")}</span><span class="tx"><b>${tx}</b><small>${fonte}. Descrição, medidas e revisões valem para os dois.</small></span>
      ${ro() ? "" : `<label class="psd-switch"><input type="checkbox" data-par ${inc ? "checked" : ""}><span class="tr"></span><span class="tx"><b>Incluir o par</b></span></label>`}</div>`; };
  const itemRot = i => { const it = D().itens[i], p = pl(); if (!it || !it.code || !p || idxPar() < 1) return "";
    const ehPar = !!it.par_de, lado = ehPar ? p.lado : i === 0 ? p.meu : "";
    return `<div class="psd-eco-itemrot">${lado ? `<span class="ld">${lado}</span>` : ""}${PSD.fcod(null, it.code)}<small>${esc([it.desc, it.pos_en, ehPar ? "par" : ""].filter(Boolean).join(" · "))}</small>
      ${ehPar && !ro() ? `<button type="button" class="psd-link" data-partira>Tirar o par</button>` : ""}</div>`; };
  const pct = v => (v * 100).toFixed(2) + "%";
  const regsHtml = (i, lado) => { const key = `${i}:${lado}`;
    return (D().medidas || []).map((m, k) => { const r = m.pos && m.pos[key]; if (!r) return "";
      const sel = selReg && selReg.k === k && selReg.key === key;
      return `<span class="psd-eco-reg${sel ? " sel" : ""}" data-reg="${k}" style="left:${pct(r[0])};top:${pct(r[1])};width:${pct(r[2])};height:${pct(r[3])}" title="${esc(m.nome)}"><span class="n">${m.n}</span></span>`; }).join(""); };
  const medHtml = () => { const d = D(), dis = ro() ? "disabled" : "", meds = d.medidas || [], fam = (C.familias || []).find(f => f.v === d.familia);
    const lista = fam ? fam.medidas : [], ver = todasMed ? lista : lista.slice(0, 12);
    const marcadas = meds.filter(m => Object.keys(m.pos || {}).length).length, NOME = { atual: "vigente", proposto: "novo" };
    if (ro() && !meds.length) return "";
    const chip = nome => { const m = meds.find(x => !x.livre && x.nome.toUpperCase() === nome.toUpperCase());
      return `<button type="button" class="${m ? "on" : ""}" data-medn="${esc(nome)}" aria-pressed="${!!m}" ${dis}>${m ? `<span class="n">${m.n}</span>` : ""}${esc(nome)}</button>`; };
    /* update 28: uma coluna por desenho (vigente e novo); a região vale para o par de desenhos em que foi arrastada */
    const noDesenho = (m, k, lado) => { const n = Object.keys(m.pos || {}).filter(x => x.endsWith(":" + lado)).length, tem = d.pares.some(p => p[lado].nome);
      if (marcando && marcando.k === k && marcando.lado === lado) return `<span class="psd-eco-armado">${ico("target", "sm")}Marcando…</span> <button type="button" class="psd-link" data-medcanc>Cancelar</button>`;
      if (n) return `<span class="ok">${ico("check", "sm")}marcada</span>${ro() ? "" : ` <button type="button" class="psd-link" data-medtira="${k}:${lado}">Tirar</button>`}`;
      return ro() ? `<span class="text-mute">–</span>` : `<button type="button" class="psd-link" data-medmarca="${k}:${lado}" ${tem ? "" : `disabled title="Envie o desenho ${NOME[lado]} primeiro"`}>Marcar</button>`; };
    const linha = (m, k) => `<tr><td class="n"><span>${m.n}</span></td>
      <td>${m.livre ? `<input data-medk="${k}:nome" value="${esc(m.nome)}" ${dis} aria-label="Nome da medida ${m.n}" placeholder="nome da medida">` : `<b>${esc(m.nome)}</b>`}</td>
      <td class="v"><input data-medk="${k}:atual" value="${esc(m.atual)}" ${dis} aria-label="Valor atual da medida ${m.n}" placeholder="atual"></td><td class="seta" aria-hidden="true">→</td>
      <td class="v"><input data-medk="${k}:nova" value="${esc(m.nova)}" ${dis} aria-label="Valor novo da medida ${m.n}" placeholder="nova"></td>
      <td class="mk">${noDesenho(m, k, "atual")}</td><td class="mk">${noDesenho(m, k, "proposto")}</td><td>${ro() ? "" : `<button type="button" class="psd-link" data-medx="${k}" aria-label="Tirar a medida ${m.n}">${ico("x", "sm")}</button>`}</td></tr>`;
    return `<div class="psd-eco-bloco"><h3>Medida alterada ${marcadas ? badge(`${marcadas} marcada${marcadas > 1 ? "s" : ""}`, "blue") : ""}</h3>
      <div class="psd-eco-fam"><span class="k">Família</span><select data-f="familia" ${dis} aria-label="Família do item"><option value="">Escolha</option>${(C.familias || []).map(f => `<option value="${esc(f.v)}" ${f.v === d.familia ? "selected" : ""}>${esc(f.l)}</option>`).join("")}</select>
        <small>${d.familia_fonte ? esc(d.familia_fonte) : d.familia ? "escolhida" : "sem validação deste código: escolha a família"}</small></div>
      ${ro() ? "" : `<div class="psd-eco-mchips" role="group" aria-label="Medidas da família">${ver.map(chip).join("")}${lista.length > ver.length ? `<button type="button" data-medtodas>mais ${lista.length - ver.length}</button>` : ""}<button type="button" class="livre" data-medlivre>+ Medida fora da lista</button></div>`}
      ${meds.length ? `<table class="psd-eco-mtab"><thead><tr><th>Nº</th><th>Medida</th><th>Atual</th><th></th><th>Nova</th><th>No vigente</th><th>No novo</th><th></th></tr></thead><tbody>${meds.map(linha).join("")}</tbody></table>`
        : `<p class="text-sm text-mute">Escolha a medida que mudou: a primeira frase da descrição e o resumo do e-mail saem dela.</p>`}</div>`; };
  async function salvarMedidas(redesenha) {
    const antes = D().descricao; D().medidas.forEach((m, n) => { m.n = n + 1; });
    await salvar({ medidas: D().medidas }); if (redesenha) bancada();
    const d = D(); if (d.descricao !== antes && d.descricao && (!d.overview || d.overview === d.overview_auto)) sugerir(false);
  }

  /* ---------- ECO rápida ---------- */
  const cabHtml = () => { const d = D(), dis = ro() ? "disabled" : "";
    return `<div class="psd-eco-cab">
      <label class="psd-eco-num"><span class="k">ECO Nº</span><input data-f="numero" inputmode="numeric" value="${esc(d.numero || "")}" ${dis} aria-label="Número da ECO" title="Maior número nas pastas + 1; o app confere de novo ao gerar"></label>
      <div class="psd-eco-pes"><span class="rot" id="ecoprio">Prioridade</span><span class="psd-eco-chips" role="radiogroup" aria-labelledby="ecoprio">${C.prioridades.map(p => `<button type="button" role="radio" aria-checked="${d.prioridade === p.v}" data-prio="${p.v}" title="${esc(p.t)}" ${dis}>${p.v}</button>`).join("")}</span></div>
      <label class="psd-eco-pes"><span class="rot">Elaborado por</span><select data-f="elaborador" ${dis}>${[...new Set([...C.elaboradores, d.elaborador].filter(Boolean))].map(n => `<option ${n === d.elaborador ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      <span class="psd-eco-rev">Revisor <b>${esc(d.revisor || C.revisor)}</b></span>${E.status !== "rascunho" ? badge(E.situacao_label, SITCOR[E.situacao]) : ""}</div>`; };
  const dzHtml = (i, lado) => { const p = D().pares[i][lado], ver = (E.img_ver[i] || {})[lado], rot = lado === "atual" ? "Desenho vigente" : "Desenho novo";
    const tag = !p.nome ? "" : lado === "atual" ? badge(p.file_id ? "de Desenhos" : "arquivo enviado", "slate") : badge("enviado", "blue");
    const it = D().itens[i], ehPar = !!(it && it.par_de && pl()), novo = lado === "proposto";
    const drop = `<label class="psd-drop" data-drop="${i}:${lado}" tabindex="0">${ico("upload", "lg")}<b>${lado === "atual" ? "Enviar o desenho vigente" : ehPar ? `Solte o desenho novo do ${esc(pl().lado)}` : "Enviar o desenho novo"}</b><span>PDF, PNG ou JPG</span><input type="file" accept="${ACEITA}" data-up="${i}:${lado}" hidden></label>`;
    const armado = marcando && marcando.lado === lado && !ro(), zk = `${i}:${lado}`;
    const papel = p.nome && ver ? `<div class="psd-papel psd-eco-zp${armado ? " armado" : ""}" data-zp="${zk}" data-v="${esc(ver)}"><div class="psd-eco-zl"><img alt="${rot}: ${esc(p.nome)}" src="/api/eco/${E.id}/img/${i}/${lado}.jpg?u=${ver}" draggable="false">${regsHtml(i, lado)}</div></div>`
      : ro() ? `<div class="psd-eco-semd">Sem desenho</div>`
      : novo && ehPar && D().pares[0] && D().pares[0].proposto.nome ? `<div class="psd-eco-dzv">${drop}<span class="psd-eco-ou">ou</span><button type="button" class="psd-btn sm" data-copiar="${i}">${ico("copy", "sm")}Usar o mesmo desenho do ${esc(pl().meu || "item 1")}</button></div>`
      : drop;
    const acoes = ro() ? "" : `<span class="acoes">${lado === "atual" ? `<button type="button" class="psd-link" data-desenhos="${i}">Desenhos</button>` : ""}${p.nome ? `<label class="psd-link">Trocar<input type="file" accept="${ACEITA}" data-up="${i}:${lado}" hidden></label><button type="button" class="psd-link" data-tirar="${i}:${lado}" aria-label="Tirar o ${rot.toLowerCase()}">${ico("x", "sm")}</button>` : ""}</span>`;
    const zctl = p.nome && ver ? `<span class="psd-zctl" data-zc="${zk}"><span class="psd-eco-zv" data-zv="${zk}" aria-live="polite">1×</span><button type="button" data-z="mais" aria-label="Aproximar">${ico("plus", "sm")}</button><button type="button" data-z="menos" aria-label="Afastar"><b>−</b></button><button type="button" data-z="ajustar">Ajustar</button><button type="button" data-z="cheio">Tela cheia</button></span>` : "";
    return `<div class="psd-eco-dz${lado === "proposto" ? " novo" : ""}"><div class="t"><span class="rot">${rot}</span>${tag}${zctl}</div>${papel}
      <div class="p"><span title="${esc(p.nome || "")}">${p.nome ? `<b>${esc(p.forn_code || "sem código")}</b> REV.${rv(p.rev)}` : lado === "atual" ? "do mesmo fornecedor" : "do fornecedor"}</span>${acoes}</div></div>`; };
  const meioHtml = i => { const it = itemDoPar(i);
    return `<div class="rv"><s>${rv(it.rev_atual)}</s></div><div class="seta">${ico("arrow-right")}</div><div class="rv">${rv(it.rev_nova)}</div>
      <div class="cf"><b>${esc(it.forn_atual || "–")} → ${esc(it.forn_novo || "–")}</b>código do fornecedor</div>`; };
  const trocaHtml = i => `<div class="psd-eco-troca">${itemRot(i) || (D().pares.length > 1 ? `<div class="psd-eco-parn">Par ${i + 1}${!ro() && i > 0 && i === D().pares.length - 1 && !(D().itens[i] || {}).par_de ? ` <button type="button" class="psd-link" data-menospar>Tirar este par</button>` : ""}</div>` : "")}
      ${dzHtml(i, "atual")}<div class="psd-eco-meio" data-meio="${i}" aria-label="Revisão e código do fornecedor">${meioHtml(i)}</div>${dzHtml(i, "proposto")}</div>`;
  const reconHtml = () => { const it = D().itens[0], dis = ro() ? "disabled" : "";
    return `<div class="psd-eco-recon" data-recon>${it.code ? `<span class="${it.desc ? "ok" : "av"}">${ico(it.desc ? "check" : "triangle-alert", "sm")}${it.desc ? "Reconhecido" : "Fora do catálogo"}</span><span>${PSD.fcod(null, it.code)} ${esc(it.desc || "")}</span>` : `<span class="av">${ico("triangle-alert", "sm")}Sem código</span>`}
      ${it.pos_en ? `<span class="sep"></span><span><span class="k">Posição</span> ${esc(it.pos_en)}</span>` : ""}<span class="sep"></span>
      <label><span class="k">Fornecedor</span> <input data-f="fornecedor" value="${esc(D().fornecedor || "")}" ${dis} size="10" aria-label="Fornecedor"></label>
      ${!ro() && D().pares.length < 4 ? `<button type="button" class="psd-link" data-maispar>+ outro par de desenhos</button>` : ""}</div>`; };
  const itensHtml = () => { const its = D().itens, dis = ro() ? "disabled" : "", aberto = its.length > 1 || !its[0].code || its.some(i => i.code && (i.rev_atual == null || i.rev_nova == null));
    const inp = (i, k, o = {}) => `<input data-it="${i}:${k}" value="${esc(its[i][k] == null ? "" : its[i][k])}" ${dis} ${o.n ? 'inputmode="numeric" class="n"' : ""} aria-label="${esc(o.l)} do item ${i + 1}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ""}>`;
    return `<details class="psd-eco-bloco psd-eco-itens" ${aberto ? "open" : ""}><summary><h3>Itens da ECO <span class="psd-vn">${its.length}</span></h3></summary>
      <div class="psd-eco-tw"><table><thead><tr><th>Código</th><th>Descrição</th><th>Posição (inglês)</th><th>Cód. fornecedor atual</th><th>Rev.</th><th>Código novo</th><th>Cód. fornecedor novo</th><th>Rev.</th><th>Observação</th><th></th></tr></thead>
      <tbody>${its.map((_, i) => `<tr><td>${inp(i, "code", { l: "Código" })}</td><td>${inp(i, "desc", { l: "Descrição" })}</td><td>${inp(i, "pos_en", { l: "Posição" })}</td><td>${inp(i, "forn_atual", { l: "Código do fornecedor atual" })}</td>
        <td>${inp(i, "rev_atual", { l: "Revisão atual", n: 1 })}</td><td>${inp(i, "code_novo", { l: "Código novo", ph: its[i].code || "" })}</td><td>${inp(i, "forn_novo", { l: "Código do fornecedor novo" })}</td><td>${inp(i, "rev_nova", { l: "Revisão nova", n: 1 })}</td>
        <td>${inp(i, "obs", { l: "Observação" })}</td><td>${!ro() && i > 0 && !its[i].par_de ? `<button type="button" class="psd-link" data-tiraitem="${i}" aria-label="Tirar o item ${i + 1}">${ico("x", "sm")}</button>` : ""}</td></tr>`).join("")}</tbody></table></div>
      ${!ro() && its.length < C.max_itens ? `<button type="button" class="psd-link" data-maisitem>+ item</button>` : ""}</details>`; };
  const textosHtml = () => { const d = D(), dis = ro() ? "disabled" : "", ia = C.ia || {};
    return `<div class="psd-eco-bloco"><h3>O que mudou</h3>
      <textarea data-f="descricao" rows="2" ${dis} aria-label="Descrição da alteração (vai no F-101)" placeholder="Ex.: inclusão da cota entre o suporte e a capa protetora, 13 mm mínimo">${esc(d.descricao)}</textarea>
      <div class="psd-eco-ia">
        <span class="rot">Overview (inglês)</span><textarea data-f="overview" rows="2" ${dis} class="${d.overview_fonte ? "sug" : ""}" aria-label="Overview em inglês (aba SUPPLIER)">${esc(d.overview)}</textarea>
        <span class="rot">Resumo do e-mail</span><input data-f="resumo" value="${esc(d.resumo)}" ${dis} class="${d.resumo && d.resumo === d.resumo_auto ? "sug" : ""}" aria-label="Resumo para o assunto e o texto do e-mail">
        ${ro() ? (d.overview_fonte ? `<span></span><span class="psd-eco-trad">${ovFonte()}</span>` : "") : `<span></span><span class="psd-eco-trad"><span data-ovf>${ovLead()}</span><a href="${esc(linkGoogle())}" target="_blank" rel="noopener" data-trad>Traduzir no Google</a> abre a página com o texto pronto.</span>
          <span></span><span class="psd-eco-iab"><button type="button" class="psd-btn sm" data-sugerir ${d.descricao ? "" : "disabled"}>${ico(ia.ok ? "sparkles" : "languages", "sm")}${ia.ok ? "Sugerir com IA" : "Traduzir e resumir"}</button>
          ${ia.ok ? "" : `<small title="${esc(ia.motivo || "")}">Sem a IA do Claude: a tradução vem do Google Tradutor.</small>`}</span>`}</div></div>`; };
  const faltamImp = () => { const its = itensCod().length ? itensCod() : [D().itens[0]]; return its.reduce((a, it) => a + C.impactos.filter(m => !it.imp[m.k]).length, 0); };
  const impBadge = () => { const f = faltamImp(), tot = (itensCod().length || 1) * C.impactos.length; return `<span data-impb>${f ? badge(`faltam ${f} de ${tot}`, "amber") : badge("completo", "green")}</span>`; };
  const impactosHtml = () => { const d = D(), dis = ro() ? "disabled" : "", its = D().itens.map((it, i) => [it, i]).filter(([it, i]) => it.code || i === 0);
    const sel = (lst, k, ph) => `<select data-f="${k}" ${dis}><option value="">${ph}</option>${lst.map(t => `<option ${t === d[k] ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    return `<div class="psd-eco-bloco"><h3>Impactos ${impBadge()}</h3>
      ${its.map(([it, i]) => `${its.length > 1 ? `<h4>${esc(it.code)}</h4>` : ""}<div class="psd-eco-imp">${C.impactos.map(m => `<span class="rot" id="ecoimp${i}${m.k}">${esc(m.t)}</span>
        <span class="psd-eco-op${it.imp[m.k] ? "" : " vazio"}" role="radiogroup" aria-labelledby="ecoimp${i}${m.k}">${m.op.map(o => `<button type="button" role="radio" aria-checked="${it.imp[m.k] === o.v}" data-imp="${i}:${m.k}" data-v="${o.v}" title="${esc(o.t)}" ${dis}><b>${o.v}</b>${esc(CURTO[m.k][o.v] || o.t)}</button>`).join("")}</span>
        <span data-dica="${i}:${m.k}">${dicaHtml(it.code, m.k, it.imp[m.k])}</span>`).join("")}</div>`).join("")}
      <div class="psd-eco-forn">
        <span class="k">Production</span>${sel(C.production, "production", "Escolha")}
        <span class="k">Stock</span>${sel(C.stock, "stock", "Escolha")}
        <span class="k">Last order</span><span class="psd-eco-up"><input data-f="ultimo_pedido" value="${esc(d.ultimo_pedido)}" ${dis} aria-label="Último pedido em aberto" placeholder="nº do pedido"><input type="date" data-f="ultimo_pedido_data" value="${esc((d.ultimo_pedido_data || "").slice(0, 10))}" ${dis} aria-label="Data do último pedido"></span>
      </div></div>`; };

  /* ---------- F-101 em papel ---------- */
  const folhaHtml = () => { const d = D(), dis = ro() ? "disabled" : "", its = d.itens, sp = folha === "supplier";
    const c = (n, html, cls = "", linhas = 0) => `<div class="${cls}" style="grid-column:span ${n}${linhas ? `;grid-row:span ${linhas}` : ""}">${html}</div>`;
    const h = (n, t, cls = "") => c(n, t, "h " + cls);
    const it = (i, k, l, o = {}) => `<input data-it="${i}:${k}" value="${esc(its[i][k] == null ? "" : its[i][k])}" ${dis} aria-label="${esc(l)} do item ${i + 1}" ${o.n ? 'inputmode="numeric"' : ""} ${o.ph ? `placeholder="${esc(o.ph)}"` : ""}>`;
    const esp = (k, i) => `<span data-esp="${i == null ? k : `itens.${i}.${k}`}">${esc(i == null ? (d[k] || "") : k.startsWith("rev") ? rv(its[i][k]) : (its[i][k] || ""))}</span>`;
    const figs = lado => d.pares.some(p => p[lado].nome) ? `<div class="psd-eco-figs">${d.pares.map((p, i) => p[lado].nome && (E.img_ver[i] || {})[lado] ? `<img alt="${lado === "atual" ? "Atual" : "Proposto"} ${i + 1}" src="/api/eco/${E.id}/img/${i}/${lado}.jpg?u=${E.img_ver[i][lado]}">` : "").join("")}</div>`
      : ro() ? "" : `<label class="psd-drop psd-drop-p" data-drop="0:${lado}" tabindex="0">${ico("upload", "sm")}<b>${lado === "atual" ? "Desenho vigente" : "Desenho novo"}</b><input type="file" accept="${ACEITA}" data-up="0:${lado}" hidden></label>`;
    const sel = (k, lst) => `<select data-f="${k}" ${dis}><option value=""></option>${lst.map(t => `<option ${t === d[k] ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    const topo = `${c(2, `<img src="/static/img/logo-perfect.png" alt="PERFECT">`, "flogo", 2)}${c(12, sp ? "ENGINEERING CHANGE NOTICE<br>SUPPLIER" : "NOTIFICAÇÃO DE ALTERAÇÃO DE ENGENHARIA<br>PERFECT", "tt", 2)}`;
    const imp = (i, m) => `<select data-imps="${i}:${m.k}" ${dis} class="${its[i].imp[m.k] ? "" : "vz"}" aria-label="${esc(m.t)} do item ${i + 1}" title="${esc(m.op.map(o => o.v + " " + o.t).join("\n"))}"><option value="">?</option>${m.op.map(o => `<option ${its[i].imp[m.k] === o.v ? "selected" : ""}>${o.v}</option>`).join("")}</select>`;
    const gr = sp ? `${topo}
        ${h(2, "ECO No.:")}${c(2, esp("numero"), "c")}${h(2, "Priority:")}${c(2, esp("prioridade"), "c")}${h(2, "Date:")}${c(4, hoje(), "c")}
        ${h(2, "Supplier:")}${c(12, esp("fornecedor"))}
        ${h(2, "Overview:")}${c(12, `<textarea data-f="overview" rows="2" ${dis} aria-label="Overview">${esc(d.overview)}</textarea>`, "in")}
        ${h(2, "Production:")}${c(12, sel("production", C.production), "in")}
        ${h(2, "Stock:")}${c(12, sel("stock", C.stock), "in")}
        ${h(2, "Last order:")}${c(5, `<input data-f="ultimo_pedido" value="${esc(d.ultimo_pedido)}" ${dis} aria-label="Último pedido">`, "in")}${h(2, "Date:")}${c(5, `<input type="date" data-f="ultimo_pedido_data" value="${esc((d.ultimo_pedido_data || "").slice(0, 10))}" ${dis} aria-label="Data do último pedido">`, "in")}
        ${h(2, "PERFECT code<br>Position", "c")}${h(2, "Supplier code<br>current", "c")}${h(1, "Rev", "c")}${h(2, "PERFECT code<br>new", "c")}${h(2, "Supplier code<br>new", "c")}${h(1, "Rev", "c")}${h(4, "Remarks", "c")}
        ${its.map((x, i) => `${c(2, `${esp("code", i)}${it(i, "pos_en", "Posição", { ph: "position" })}`, "in st")}${c(2, it(i, "forn_atual", "Código do fornecedor atual"), "in")}${c(1, esp("rev_atual", i), "c")}${c(2, esp("code_novo", i) , "c")}${c(2, it(i, "forn_novo", "Código do fornecedor novo"), "in")}${c(1, esp("rev_nova", i), "c")}${c(4, it(i, "obs", "Observação"), "in")}`).join("")}
        ${h(7, "Current", "c")}${h(7, "Proposed", "c")}${c(7, figs("atual"), "fig")}${c(7, figs("proposto"), "fig")}`
      : `${topo}
        ${h(2, "ECO:")}${c(2, `<input data-f="numero" inputmode="numeric" value="${esc(d.numero || "")}" ${dis} aria-label="Número da ECO">`, "in")}${h(2, "Prioridade:")}${c(2, `<select data-f="prioridade" ${dis} aria-label="Prioridade"><option value=""></option>${C.prioridades.map(p => `<option value="${p.v}" ${d.prioridade === p.v ? "selected" : ""}>${p.v} ${esc(p.t)}</option>`).join("")}</select>`, "in")}${c(2, "")}${h(4, "STATUS", "c")}
        ${h(2, "Elaborado por:")}${c(2, `<select data-f="elaborador" ${dis} aria-label="Elaborado por">${[...new Set([...C.elaboradores, d.elaborador].filter(Boolean))].map(n => `<option ${n === d.elaborador ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`, "in")}${h(2, "Data:")}${c(2, hoje(), "c")}${c(2, "")}${c(3, "Aprovado")}${c(1, d.aprovacao === "rejeitado" ? "" : "X", "c x")}
        ${h(2, "Revisado por:")}${c(2, esc(d.revisor || C.revisor))}${h(2, "Data:")}${c(2, "")}${c(2, "")}${c(3, "Rejeitado")}${c(1, d.aprovacao === "rejeitado" ? "X" : "", "c x")}
        ${h(2, "Descrição:")}${c(12, `<textarea data-f="descricao" rows="2" ${dis} aria-label="Descrição">${esc(d.descricao)}</textarea>`, "in")}
        ${h(4, "Fornecedor que será acionado:")}${c(10, `<input data-f="fornecedor" value="${esc(d.fornecedor)}" ${dis} aria-label="Fornecedor">`, "in")}
        ${h(3, "CÓDIGO PERFECT<br>Atual", "c")}${h(1, "Rv", "c")}${h(3, "CÓDIGO PERFECT<br>Novo", "c")}${h(1, "Rv", "c")}${C.impactos.map(m => h(1, { estoque: "Peças<br>ESTOQUE", mercado: "Peças<br>MERCADO", transito: "Peças<br>TRÂNSITO", pedidos: "Pedidos<br>ABERTO", fornecedor: `<span title="Fornecedor">Forn.</span>`, garantia: "Garantia" }[m.k], "c sm")).join("")}
        ${its.map((x, i) => `${c(3, `${it(i, "code", "Código", { ph: "código" })}${it(i, "desc", "Descrição", { ph: "descrição" })}`, "in st")}${c(1, it(i, "rev_atual", "Revisão atual", { n: 1 }), "in")}${c(3, it(i, "code_novo", "Código novo", { ph: x.code || "" }), "in")}${c(1, it(i, "rev_nova", "Revisão nova", { n: 1 }), "in")}${C.impactos.map(m => c(1, imp(i, m), "in")).join("")}`).join("")}
        ${h(7, "Atual", "c")}${h(7, "Proposto", "c")}${c(7, figs("atual"), "fig")}${c(7, figs("proposto"), "fig")}`;
    return `<div class="psd-seg sm psd-eco-folhas" role="group" aria-label="Aba do F-101"><button type="button" data-folha="perfect" aria-pressed="${!sp}">ECO - PERFECT</button><button type="button" data-folha="supplier" aria-pressed="${sp}">ECO - SUPPLIER</button></div>
      <div class="psd-eco-folha"><div class="gr">${gr}</div>
      ${!ro() && its.length < C.max_itens ? `<button type="button" class="psd-link" data-maisitem>+ item</button>` : ""}
      ${sp ? "" : `<div class="leg">${C.impactos.map(m => `<p><b>${esc(m.t)}</b> ${m.op.map(o => `${o.v} ${esc(o.t.toLowerCase())}`).join("; ")}</p>`).join("")}</div>`}</div>`; };

  /* ---------- saída: arquivos, e-mail e o botão ---------- */
  const anexosPrev = () => { const d = D(), out = [];
    d.pares.forEach((p, n) => { const it = itensCod()[n] || itensCod()[0]; if (!it) return; const code = it.code_novo || it.code, pre = (E.prefixos || {})[it.code] || "";
      if (p.proposto.nome) { const mk = marcadoNo(n, "proposto");
        out.push([nomeAnexo(code, d.fornecedor, p.proposto.forn_code || it.forn_novo, it.rev_nova, mk ? ".png" : p.proposto.ext || ".pdf", pre), (mk ? "novo, com a medida marcada" : "novo") + (d.subir ? "; o limpo sobe para Desenhos" : "")]); }
      if (p.atual.nome) { const mk = marcadoNo(n, "atual"); out.push([nomeAnexo(code, d.fornecedor, p.atual.forn_code || it.forn_atual, it.rev_atual, mk ? ".png" : p.atual.ext || ".pdf", pre), mk ? "anterior, com a medida marcada" : "anterior"]); } });
    return out; };
  const arqHtml = () => { const gerada = ro(), ext = n => esc((n.split(".").pop() || "").toUpperCase());
    const arqG = t => gerada && E[t] ? `<a class="psd-eco-arq" href="/api/eco/${E.id}/arquivo/${t}" target="_blank" rel="noopener"><span class="ex ${t}">${t.toUpperCase()}</span><span class="nm">${esc(E[t])}</span>${ico("external-link", "sm")}</a>`
      : `<div class="psd-eco-arq"><span class="ex ${t}">${t.toUpperCase()}</span><span class="nm">${esc(E.nome)}.${t}</span></div>`;
    const anexos = gerada ? E.anexos.filter(n => !n.startsWith("F-101")).map(n => `<a class="psd-eco-arq" href="/api/eco/${E.id}/arquivo/${encodeURIComponent(n)}" target="_blank" rel="noopener"><span class="ex pdf">${ext(n)}</span><span class="nm">${esc(n)}</span></a>`).join("")
      : anexosPrev().map(([n, s]) => `<div class="psd-eco-arq"><span class="ex pdf">${ext(n)}</span><span class="nm">${esc(n)}<small>${esc(s)}</small></span></div>`).join("");
    return `<h3>${ico("folder", "sm")}Vai para o G:</h3><div class="psd-eco-cam">${cam()}</div>${arqG("xlsx")}${arqG("pdf")}
        <h3 class="mt">${ico("file", "sm")}Desenhos para o e-mail</h3>${anexos || `<p class="text-sm text-mute">Envie os desenhos atual e novo.</p>`}`; };
  const mailHtml = () => { const d = D(), cc = C.time || [];
    return `<span class="k">Para</span><span title="${esc(C.para)}">${esc(d.revisor || C.revisor)}</span>
      <span class="k">Cc</span><span title="${esc(cc.join("\n"))}">Time da ECO (${cc.length})</span>
      <span class="k">Assunto</span><span>${esc(ro() && E.email ? E.email.assunto : assunto())}</span>`; };
  const saidaHtml = () => `<section class="psd-eco-card" data-viva="arq">${arqHtml()}</section>
      <section class="psd-eco-card"><h3>${ico("mail", "sm")}Rascunho no Gmail</h3>
        <div class="psd-eco-mail"><div class="psd-eco-mailc" data-viva="mail">${mailHtml()}</div>
          <textarea data-f="corpo" rows="9" aria-label="Texto do e-mail">${esc(D().corpo || corpoPadrao(D().resumo))}</textarea></div></section>
      <div class="psd-eco-fim" data-viva="fim">${fimHtml()}</div>`;
  const fimHtml = () => { const d = D(), gerada = ro(), f = E.falta || [];
    const resumoFalta = f.length ? `${f.slice(0, 2).join("; ")}${f.length > 2 ? ` e mais ${f.length - 2}` : ""}` : "";
    return `${gerada ? `
          <div class="psd-eco-st">${ico(E.status === "rejeitada" ? "folder-x" : "folder-check", "sm")}<span>ECO ${esc(d.numero)} ${E.status === "rejeitada" ? "rejeitada" : "gerada"}${E.gerada_em ? ` em ${dmy(E.gerada_em)}` : ""}</span></div>
          ${E.situacao === "enviada" ? `<div class="psd-eco-st env">${ico("send", "sm")}<span>Enviada ao Douglas em ${dmy(d.enviada_em)}</span><button type="button" class="psd-link" data-desenviar>Desfazer</button></div>` : ""}
          ${E.aviso ? notice(esc(E.aviso), "amber") : ""}
          <div class="psd-eco-bts"><button type="button" class="psd-btn prim" data-gmail>${ico("mail", "sm")}Abrir rascunho no Gmail</button><button type="button" class="psd-btn" data-anexos>${ico("folder-open", "sm")}Abrir pasta dos anexos</button>
            ${E.situacao === "aguardando" ? `<button type="button" class="psd-btn" data-enviada>${ico("send", "sm")}Marcar como enviada</button>` : ""}
            <button type="button" class="psd-btn" data-pastag>${ico("folder", "sm")}Abrir a pasta no G:</button>${E.status === "gerada" ? `<button type="button" class="psd-btn" data-rejeitar>${ico("folder-x", "sm")}Marcar como rejeitada</button>` : ""}
            <button type="button" class="psd-btn" data-apartir>${ico("copy-plus", "sm")}Nova ECO a partir desta</button></div>`
      : `
          <label class="psd-switch"><input type="checkbox" data-subir ${d.subir ? "checked" : ""}><span class="tr"></span><span class="tx"><b>Subir o desenho novo para Desenhos</b></span></label>
          <div class="psd-eco-bts"><button type="button" class="psd-btn prim" data-gerar ${f.length ? "disabled" : ""}>${ico("eco", "sm")}Gerar ECO ${esc(d.numero || "")}</button>
            ${f.length ? `<span class="psd-eco-falta" title="${esc("Falta: " + f.join("\n"))}">${ico("triangle-alert", "sm")}Falta: ${esc(resumoFalta)}</span>` : ""}</div>
          <div class="psd-vsalva" hidden role="status" aria-live="polite"><div class="psd-vpasta" aria-hidden="true"><div class="fundo"></div><i class="arq"></i><i class="arq"></i><i class="arq"></i><div class="tampa"></div><span class="selo">${ico("check", "sm")}</span></div><ol></ol></div>
          <button type="button" class="psd-link psd-eco-desc" data-descartar>Descartar este rascunho</button>`}`; };

  /* ---------- eventos da bancada ---------- */
  const up = (alvo, f) => { const [i, lado] = alvo.split(":"); enviar(+i, lado, f); };
  function ligar(el) {
    el.querySelectorAll("[data-drop]").forEach(z => { z.addEventListener("dragover", e => { e.preventDefault(); z.classList.add("sobre"); }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
      z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); up(z.dataset.drop, e.dataTransfer.files[0]); });
      z.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); z.querySelector("input").click(); } }); });
    if (el.dataset.ligado) return; el.dataset.ligado = "1";          /* os ouvintes delegados ficam no #ecoc, uma vez só (a bancada redesenha o conteúdo) */
    el.addEventListener("load", e => { if (e.target.tagName === "IMG") ajustarMk(); }, true);
    el.addEventListener("change", async e => {
      const t = e.target;
      if (t.dataset.up) return up(t.dataset.up, t.files[0]);
      if (t.matches("[data-subir]")) { D().subir = t.checked; vivosSaida(); return salvar({ subir: t.checked }); }
      if (t.matches("[data-par]")) { if (ro()) return; await salvar({ par: t.checked }); bancada(); carregarDicas();
        TW.toast(t.checked ? `${pl().code} voltou como 2º item.` : `${pl().code} saiu da ECO.`); return; }
      if (t.dataset.medk) { const [k, c] = t.dataset.medk.split(":"), m = D().medidas[+k]; if (!m || ro()) return;
        m[c] = t.value.trim(); return salvarMedidas(c === "nome"); }
      if (t.dataset.f) { const k = t.dataset.f; let v = t.value;
        if (k === "corpo") { v = v.trim() === corpoPadrao(D().resumo).trim() ? "" : v; D().corpo = v; return salvar({ corpo: v }); }
        if (ro()) return;
        D()[k] = v; if (k === "overview") D()._sug_ov = false; if (k === "resumo") D()._sug_rs = false;
        const p = salvar({ [k]: v });
        if (k === "familia") { await p; todasMed = false; return bancada(); }
        if (k === "descricao" && v.trim() && (!D().overview || D().overview === D().overview_auto)) { await p; sugerir(false); }
        if (k === "fornecedor") { await p; D().pares.forEach((_, i) => usarVigente(i)); carregarDicas(); }
        return; }
      if (t.dataset.it) { const [i, k] = t.dataset.it.split(":"), it = D().itens[+i]; if (!it || ro()) return;
        it[k] = /^rev_/.test(k) ? (String(t.value).trim() === "" ? null : +t.value) : k === "obs" ? t.value : t.value.trim().toUpperCase();
        if (k === "code" && it.code) {          /* o que o app sabe do código vem junto (o que já foi escrito fica) */
          try { const x = await J(`/api/eco/item/${encodeURIComponent(it.code)}?fornecedor=${encodeURIComponent(D().fornecedor || "")}`);
            it.desc = it.desc || x.desc; it.pos_en = it.pos_en || x.pos_en; const cf = (x.codigos || {})[D().fornecedor]; if (cf && !it.forn_atual) it.forn_atual = cf;
            if (!it.forn_novo && it.forn_atual) it.forn_novo = it.forn_atual; } catch (x) { /* código fora do catálogo: segue */ }
          await salvarItens(); bancada(); usarVigente(+i); return; }
        if (k === "rev_atual" && it.rev_atual != null && it.rev_nova == null) it.rev_nova = it.rev_atual + 1;
        await salvarItens(); if (k === "rev_atual") bancada(); return; }
      if (t.dataset.imps) { const [i, k] = t.dataset.imps.split(":"); escolher(+i, k, t.value); }
    });
    el.addEventListener("click", async e => {
      const b = e.target.closest("button,[data-drop]"); if (!b) return;
      if (b.hasAttribute("data-partira")) { await salvar({ par: false }); bancada(); TW.toast(`${pl().code} saiu da ECO.`); return; }
      if (b.dataset.copiar) { try { await fila; E = await JS(`/${E.id}/desenho/${b.dataset.copiar}/proposto`, "POST", { copiar_de: 0 }); bancada(); } catch (x) { TW.erro(x); } return; }
      if (b.dataset.medn) { const nome = b.dataset.medn, ms = D().medidas, k = ms.findIndex(m => !m.livre && m.nome.toUpperCase() === nome.toUpperCase());
        if (k >= 0) { ms.splice(k, 1); if (marcando === k) marcando = null; } else ms.push({ n: ms.length + 1, nome, atual: "", nova: "", livre: false, pos: {} });
        await salvarMedidas(true); if (k < 0) { const i = $(`[data-medk="${D().medidas.length - 1}:atual"]`); if (i) i.focus(); } return; }
      if (b.hasAttribute("data-medlivre")) { D().medidas.push({ n: D().medidas.length + 1, nome: "", atual: "", nova: "", livre: true, pos: {} }); await salvarMedidas(true);
        const i = $(`[data-medk="${D().medidas.length - 1}:nome"]`); if (i) i.focus(); return; }
      if (b.hasAttribute("data-medtodas")) { todasMed = true; return bancada(); }
      if (b.dataset.medx) { D().medidas.splice(+b.dataset.medx, 1); marcando = null; return salvarMedidas(true); }
      if (b.dataset.medmarca) { const [k, lado] = b.dataset.medmarca.split(":"); marcando = { k: +k, lado }; selReg = null; bancada();
        TW.toast(`Arraste sobre a medida no desenho ${lado === "atual" ? "vigente" : "novo"} (a roda do mouse aproxima; Esc cancela).`, { tom: "info" }); return; }
      if (b.hasAttribute("data-medcanc")) { marcando = null; return bancada(); }
      if (b.dataset.medtira) { const [k, lado] = b.dataset.medtira.split(":"), m = D().medidas[+k];
        if (m && m.pos) Object.keys(m.pos).filter(x => x.endsWith(":" + lado)).forEach(x => delete m.pos[x]); selReg = null; return salvarMedidas(true); }
      if (b.hasAttribute("data-enviada")) return enviada(false);
      if (b.hasAttribute("data-desenviar")) return enviada(true);
      if (b.dataset.prio) { D().prioridade = b.dataset.prio; bancada(); return salvar({ prioridade: b.dataset.prio }); }
      if (b.dataset.imp) { const [i, k] = b.dataset.imp.split(":"); return escolher(+i, k, D().itens[+i].imp[k] === b.dataset.v ? "" : b.dataset.v); }
      if (b.dataset.sug) { const s = b.closest("[data-dica]"); if (s) return escolher(+s.dataset.dica.split(":")[0], b.dataset.sug, b.dataset.v); return; }
      if (b.dataset.folha) { folha = b.dataset.folha; return bancada(); }
      if (b.dataset.desenhos != null) return menuDesenhos(b, +b.dataset.desenhos);
      if (b.dataset.tirar) { const [i, lado] = b.dataset.tirar.split(":"); try { await fila; E = await JS(`/${E.id}/desenho/${i}/${lado}`, "DELETE"); bancada(); } catch (x) { TW.erro(x); } return; }
      if (b.hasAttribute("data-maispar")) { await salvar({ pares_n: D().pares.length + 1 }); return bancada(); }
      if (b.hasAttribute("data-menospar")) { await salvar({ pares_n: D().pares.length - 1 }); return bancada(); }
      if (b.hasAttribute("data-maisitem")) { D().itens.push({ code: "", desc: "", pos_en: "", code_novo: "", rev_atual: null, rev_nova: null, forn_atual: "", forn_novo: "", obs: "", imp: Object.fromEntries(C.impactos.map(m => [m.k, ""])) }); await salvarItens(); return bancada(); }
      if (b.dataset.tiraitem) { D().itens.splice(+b.dataset.tiraitem, 1); await salvarItens(); return bancada(); }
      if (b.hasAttribute("data-sugerir")) return sugerir(true);
      if (b.hasAttribute("data-gerar")) return gerar(false);
      if (b.hasAttribute("data-gmail")) { gmail(); if (E.situacao === "aguardando") doca(E, true); return; }
      if (b.hasAttribute("data-anexos")) return abrirPasta({ id: E.id, anexos: true });
      if (b.hasAttribute("data-pastag")) return abrirPasta({ id: E.id });
      if (b.hasAttribute("data-rejeitar")) return rejeitar();
      if (b.hasAttribute("data-apartir")) return aPartir({ de_id: E.id });
      if (b.hasAttribute("data-descartar")) return descartar();
    });
    el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input[data-f],input[data-it],input[data-medk]")) { e.preventDefault(); e.target.blur(); } });
  }
  const vivosSaida = () => { const s = $("#ecosaida"); if (s) s.innerHTML = saidaHtml(); };
  /* impacto escolhido; o Estoque também sugere Production e Stock da aba SUPPLIER (A = segue; B = para e retrabalha) */
  function escolher(i, k, v) {
    const it = D().itens[i]; if (!it || ro()) return; it.imp[k] = v; const patch = { itens: D().itens };
    if (k === "estoque" && i === 0 && v && !D().production && !D().stock) { const n = v === "A" ? 0 : 1; D().production = C.production[n]; D().stock = C.stock[n]; patch.production = D().production; patch.stock = D().stock; }
    bancada(); return salvar(patch);
  }
  async function sugerir(pedido) {
    const d = D(); if (!d.descricao.trim()) return;
    if (pedido && (d.overview || d.resumo) && !(await TW.confirmar({ titulo: "Trocar o overview e o resumo?", texto: "O que está escrito nos dois campos dá lugar à sugestão.", botao: "Trocar", icone: "sparkles" }))) return;
    const b = pedido && $("[data-sugerir]"); if (b) { b.disabled = true; b.innerHTML = `${ico("loader-circle", "sm psd-gira")}Sugerindo…`; }
    try { await fila; const r = await JS(`/${E.id}/textos`, "POST"), x = D(), auto = (v, a) => !v || v === a, patch = {};
      /* pedido no botão: troca os dois; automático (descrição ou medida mudou): só o que está vazio ou ainda é do app, sem redesenhar (o foco fica) */
      if (r.overview && (pedido || auto(x.overview, x.overview_auto))) { patch.overview = r.overview; patch.overview_fonte = r.fonte === "regra" ? "" : r.fonte; }
      if (r.resumo && (pedido || auto(x.resumo, x.resumo_auto))) { patch.resumo = r.resumo; patch.resumo_sug = true; }
      if (Object.keys(patch).length) await salvar(patch);
      if (pedido) bancada();
      if (r.aviso && !r.overview) TW.toast(`${esc(r.aviso)} <a class="psd-link" href="${esc(r.traduzir)}" target="_blank" rel="noopener">Traduzir no Google</a>`, { tom: "aviso", titulo: "Overview sem tradução automática", html: true, ms: 9000 });
    } catch (e) { TW.erro(e); if (pedido) bancada(); }
  }

  /* ---------- gerar ---------- */
  async function gerar(sobrescrever) {
    document.activeElement && document.activeElement.blur && document.activeElement.blur(); await esperar(30); await fila;
    if ((E.falta || []).length) { TW.toast("Falta: " + E.falta.join("; ") + ".", { tom: "aviso", titulo: "Ainda não dá para gerar" }); return; }
    const s = $("#ecosaida"), box = s.querySelector(".psd-vsalva"), ol = box.querySelector("ol"), pasta = box.querySelector(".psd-vpasta"), bts = s.querySelector(".psd-eco-fim .psd-eco-bts");
    const passos = ["Conferir o número na pasta", "Gerar o F-101 em Excel", "Gerar o PDF", `Salvar em ${camPartes().slice(-2).join(" › ")}`, ...(D().subir ? ["Subir o desenho novo para Desenhos"] : []), "Preparar os anexos do e-mail"];
    ol.innerHTML = passos.map(t => `<li><span class="st">${ico("check", "sm")}</span><span>${esc(t)}</span></li>`).join("");
    bts.hidden = true; box.hidden = false; pasta.className = "psd-vpasta";
    const lis = [...ol.children], marca = (i, st) => { if (!lis[i]) return; lis[i].classList.remove("vai"); lis[i].classList.add(st); if (st === "erro") lis[i].querySelector(".st").innerHTML = ico("x", "sm"); };
    lis[0].classList.add("vai"); let k = 0; const tk = setInterval(() => { if (k < 1) { marca(k, "ok"); k++; lis[k].classList.add("vai"); } }, 700);
    let r; try { r = await JS(`/${E.id}/gerar`, "POST", { sobrescrever: !!sobrescrever }); } catch (e) { clearInterval(tk); TW.erro(e); vivosSaida(); return; }
    clearInterval(tk);
    if (r.conflito) { vivosSaida();
      if (await TW.confirmar({ titulo: `O nº ${r.numero} já foi usado`, texto: `Outra ECO com esse número apareceu na pasta depois que você começou.${r.proximo ? ` O próximo livre é ${r.proximo}.` : ""}`, botao: r.proximo ? `Usar o ${r.proximo} e gerar` : "Entendi", icone: "triangle-alert" }) && r.proximo) {
        D().numero = r.proximo; await salvar({ numero: r.proximo }); bancada(); return gerar(false); } return; }
    if (r.existe) { vivosSaida();
      if (await TW.confirmar({ titulo: "Substituir os arquivos da pasta?", texto: `${r.nome}.xlsx e .pdf já estão em ${r.rel}.`, botao: "Substituir e gerar", perigo: true, icone: "triangle-alert" })) return gerar(true); return; }
    const g = r.gerou || {};
    for (let i = Math.max(k, 0); i < 2; i++) marca(i, "ok");
    marca(2, r.pdf ? "ok" : "erro");
    lis[3].classList.add("vai"); pasta.classList.add("abre"); await esperar(260);
    for (const a of [...pasta.querySelectorAll(".arq")].slice(0, Math.max(1, Math.min(3, (g.copiados || []).length)))) { a.classList.remove("cai"); void a.offsetWidth; a.classList.add("cai"); await esperar(330); }
    pasta.classList.remove("abre"); marca(3, (g.copiados || []).length ? "ok" : "erro");
    let j = 4; if (D().subir) { marca(j, (g.desenhos || []).length ? "ok" : "erro"); j++; }
    marca(j, (g.anexos || []).length ? "ok" : "erro"); if ((g.copiados || []).length) pasta.classList.add("ok");
    await esperar(450);
    E = r; nLista = nLista == null ? null : nLista + 1; pintarAbas();
    bancada(); doca(r, false);
  }
  /* update 27 · Q7: no fim, a barra do app (TW.docaHTML) sobe de baixo com o nº da ECO e «Abrir rascunho no Gmail»;
     depois de abrir o Gmail, pergunta se já enviou ao Douglas. Marcar = «Enviada» (o app só registra; nada é enviado por ele). */
  function doca(r, pergunta) {
    fecharDoca(); const g = r.gerou || {}, foi = (g.copiados || []).length, na = (g.anexos || []).filter(n => !n.startsWith("F-101")).length, rej = r.status === "rejeitada";
    const el = docaEl = Object.assign(document.createElement("div"), { className: "psd-doca psd-eco-doca" }); el.setAttribute("role", "region");
    const passo1 = () => TW.docaHTML({ n: esc(r.dados.numero), q: `ECO ${rej ? "rejeitada" : "gerada"}`, inf: `${foi ? "xlsx e pdf no G:" : "arquivos só no app"}${g.anexos ? `, ${na} anexo${na === 1 ? "" : "s"}` : ""}`, fecha: "data-dfecha", x: "Fechar",
      botoes: `<button type="button" class="psd-btn" data-danexos>${ico("folder-open", "sm")}Anexos</button><button type="button" class="psd-btn prim psd-dprim" data-dgmail>${ico("mail", "sm")}Abrir rascunho no Gmail</button>` });
    const passo2 = () => TW.docaHTML({ q: "Enviou ao Douglas?", inf: "marque depois de enviar o e-mail", fecha: "data-dfecha", x: "Agora não", botoes: `<button type="button" class="psd-btn prim psd-dprim" data-denviada>${ico("check", "sm")}Marcar enviada</button>` });
    const vai = p => { el.innerHTML = p === 2 ? passo2() : passo1(); el.setAttribute("aria-label", p === 2 ? "Enviou ao Douglas?" : `ECO ${r.dados.numero} ${rej ? "rejeitada" : "gerada"}`); const f = el.querySelector(".prim"); if (f) f.focus(); };
    el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-dfecha")) return fecharDoca();
      if (b.hasAttribute("data-danexos")) return abrirPasta({ id: E.id, anexos: true });
      if (b.hasAttribute("data-dgmail")) { gmail(); return rej ? fecharDoca() : vai(2); }
      if (b.hasAttribute("data-denviada")) { fecharDoca(); return enviada(false); } });
    el.addEventListener("keydown", e => { if (e.key === "Escape") fecharDoca(); });
    document.body.appendChild(el); document.body.classList.add("psd-com-doca"); vai(pergunta ? 2 : 1);
    if (r.aviso && !pergunta) TW.toast(r.aviso, { tom: "aviso", titulo: "Atenção" });
  }
  async function enviada(desfazer) {
    try { await fila; E = await JS(`/${E.id}/enviada`, "POST", { desfazer }); if (aba !== "lista") bancada();
      if (desfazer) { TW.toast(`ECO ${D().numero} voltou para «Aguardando o Doug».`); return; }
      const t = TW.toast(`ECO ${esc(D().numero)} marcada como enviada. <button type="button" data-undo class="psd-link">Desfazer</button>`, { html: true, titulo: "Enviada ao Douglas", ms: 9000 });
      t.querySelector("[data-undo]").onclick = () => { t.remove(); enviada(true); };
    } catch (e) { TW.erro(e); }
  }
  /* o rascunho abre no Gmail (texto, Para e Cc preenchidos); os 3 anexos ficam na pasta que abre junto, para arrastar */
  async function gmail() {
    if (!E.email) return; window.open(E.email.gmail, "_blank", "noopener");
    abrirPasta({ id: E.id, anexos: true }, true);
  }
  async function abrirPasta(b, quieto) { try { await JS("/pasta/abrir", "POST", b); } catch (e) { if (!quieto) TW.erro(e); } }
  async function rejeitar() {
    if (!(await TW.confirmar({ titulo: `Marcar a ECO ${D().numero} como rejeitada?`, texto: "O xlsx e o pdf são refeitos com X em «Rejeitado», no mesmo lugar e com o mesmo nome. O assunto do e-mail ganha «REJEITADA».", botao: "Marcar como rejeitada", perigo: true, icone: "folder-x" }))) return;
    try { const b = $("[data-rejeitar]"); if (b) { b.disabled = true; b.innerHTML = `${ico("loader-circle", "sm psd-gira")}Refazendo…`; }
      E = await JS(`/${E.id}/rejeitar`, "POST"); bancada(); TW.toast(`ECO ${D().numero} marcada como rejeitada.`, { titulo: "Arquivos refeitos" }); } catch (e) { TW.erro(e); bancada(); }
  }
  async function aPartir(corpo) {
    try { const r = await JS("", "POST", corpo); E = await J(`/api/eco/${r.id}`); aba = "rapida"; history.pushState(null, "", url()); pintarAbas(); bancada(); scrollTo(0, 0);
      TW.toast(`Rascunho com nº ${E.dados.numero || "a definir"}: itens e fornecedor vieram da ECO de origem.`, { titulo: "Nova ECO" }); } catch (e) { TW.erro(e); }
  }
  async function descartar() {
    if (!(await TW.confirmar({ titulo: "Descartar este rascunho?", texto: `ECO ${D().numero || ""}: os desenhos enviados para ela também saem do app.`, botao: "Descartar", perigo: true, nota: "Não dá para desfazer." }))) return;
    try { await fila; await JS(`/${E.id}`, "DELETE"); E = null; history.replaceState(null, "", url()); inicio(); } catch (e) { TW.erro(e); }
  }

  /* ======================= ECOs do ano (pasta do G: e rascunhos do app) ======================= */
  const SIT = { rascunho: ["Rascunho", "amber"], app: ["Aguardando o Doug", "blue"], enviada: ["Enviada", "green"], pasta: ["Na pasta", "slate"], rejeitada: ["Rejeitada", "red"] };
  const sit = l => l.status === "rascunho" ? "rascunho" : l.status === "rejeitada" ? "rejeitada" : l.id ? (l.enviada ? "enviada" : "app") : "pasta";
  async function lista() {
    const el = $("#ecoc"); let st = { ano: new URLSearchParams(location.search).get("ano") || "", q: "", forn: "", sit: "" }, d = null;
    el.innerHTML = `<div id="ecobar"></div><div id="ecometa" class="mb-2 text-sm text-mute"></div><div id="ecolista">${TW.esqueleto(6)}</div>`;
    const filtra = () => d.linhas.filter(l => (!st.forn || chave(l.fornecedor) === chave(st.forn)) && (!st.sit || sit(l) === st.sit)
      && (!st.q || [l.numero, l.itens, l.fornecedor, l.forn_code, l.nome, l.resumo].join(" ").toLowerCase().includes(st.q.toLowerCase())));
    const desenhar = () => {
      const fs = [...new Set(d.linhas.map(l => l.fornecedor).filter(Boolean))].sort();
      TW.pintarBarra($("#ecobar"), { busca: { valor: st.q, ph: "Buscar número, código, fornecedor…" },
        principais: [{ k: "forn", rotulo: "Fornecedor", tipo: "lista", atual: st.forn, opcoes: [{ v: "", l: "Todos" }, ...fs.map(f => ({ v: f, l: f, n: d.linhas.filter(l => l.fornecedor === f).length }))] },
          { k: "sit", rotulo: "Situação", tipo: "lista", atual: st.sit, opcoes: [{ v: "", l: "Todas" }, ...Object.entries(SIT).map(([v, [l]]) => ({ v, l, n: d.linhas.filter(x => sit(x) === v).length }))] },
          { k: "ano", rotulo: "Ano", tipo: "lista", atual: String(d.ano), opcoes: d.anos.map(a => ({ v: String(a), l: String(a) })) }],
        etiquetas: TW.etiquetas(st, { forn: "Fornecedor", sit: "Situação", q: "Busca" }, (k, v) => k === "sit" ? SIT[v][0] : v),
        acoes: TW.botao("Nova ECO", { attrs: "data-nova", icone: "plus" }) });
      const v = filtra(), nao = d.linhas.filter(l => l.status !== "rascunho").length;
      $("#ecometa").innerHTML = `<b class="text-ink">${nf(nao)}</b> ECO(s) em ${d.ano}${d.linhas.length - nao ? `, ${nf(d.linhas.length - nao)} rascunho(s) no app` : ""}${v.length !== d.linhas.length ? `; ${nf(v.length)} com os filtros` : ""}`;
      const grupos = []; let ult = null;
      for (const l of v) { const g = l.status === "rascunho" ? "Rascunhos no app" : (l.mes || "").replace(/^\d{4}\.\d{2}\s*-\s*/, "") || (l.status !== "rascunho" && l.id ? "Geradas pelo app" : "Sem pasta de mês"); if (g !== ult) { grupos.push({ g, ls: [] }); ult = g; } grupos[grupos.length - 1].ls.push(l); }
      const acoes = l => { const s = sit(l), b = [];
        if (l.id) b.push(`<button type="button" class="psd-eco-ib" data-abrir="${l.id}" title="${s === "rascunho" ? "Continuar" : "Abrir no app"}" aria-label="${s === "rascunho" ? "Continuar" : "Abrir"} ${esc(l.numero || "")}">${ico(s === "rascunho" ? "pencil" : "eco", "sm")}</button>`);
        if (l.pdf || l.xlsx) b.push(`<a class="psd-eco-ib" href="/api/eco/arquivo?rel=${encodeURIComponent(l.pdf || l.xlsx)}" target="_blank" rel="noopener" title="Abrir ${l.pdf ? "PDF" : "Excel"}" aria-label="Abrir o arquivo da ECO ${esc(l.numero)}">${ico("file", "sm")}</a>`);
        if (l.pdf || l.xlsx) b.push(`<button type="button" class="psd-eco-ib" data-pasta="${esc(l.pdf || l.xlsx)}" title="Abrir a pasta" aria-label="Abrir a pasta da ECO ${esc(l.numero)}">${ico("folder", "sm")}</button>`);
        if (s !== "rascunho" && (l.id || l.xlsx)) b.push(`<button type="button" class="psd-eco-ib" ${l.id ? `data-deid="${l.id}"` : `data-dearq="${esc(l.xlsx)}"`} title="Nova ECO a partir desta" aria-label="Nova ECO a partir da ${esc(l.numero)}">${ico("copy-plus", "sm")}</button>`);
        return `<div class="psd-eco-acoes">${b.join("")}</div>`; };
      const revs = l => l.rev ? (+l.rev > 0 ? `<s>${rv(+l.rev - 1)} →</s> ${rv(l.rev)}` : rv(l.rev)) : '<span class="text-mute">–</span>';
      $("#ecolista").innerHTML = d.erro ? notice(esc(d.erro), "amber") : !v.length ? TW.empty(d.linhas.length ? "Nenhuma ECO com estes filtros." : `Nenhuma ECO em ${d.ano} ainda.`)
        : `<div class="max-h-[68vh] overflow-auto rounded-xl border border-line bg-card"><table class="psd-tbl psd-eco-tab w-full border-collapse text-sm">
          <thead class="sticky top-0 z-10 bg-thead"><tr>${["Nº", "Data", "Item(ns)", "Fornecedor", "Código do fornecedor", "Revisão", "Situação", ""].map(h => `<th class="psd-rot whitespace-nowrap px-4 py-2.5 text-left">${h}</th>`).join("")}</tr></thead>
          <tbody>${grupos.map(g => `<tr class="mes"><td colspan="8">${esc(g.g)}</td></tr>${g.ls.map(l => `<tr${l.id ? ` data-linha="${l.id}"` : ""}><td class="n">${l.numero ? String(l.numero) : "–"}</td><td class="whitespace-nowrap tabular-nums">${dmy(l.data)}</td>
            <td>${String(l.itens || "").split(/\s+/).filter(Boolean).map(c => PSD.fcod(null, c)).join(" ") || '<span class="text-mute">–</span>'}${l.resumo ? `<small>${esc(l.resumo)}</small>` : ""}</td>
            <td>${esc(l.fornecedor || "–")}</td><td>${esc(l.forn_code || "–")}</td><td class="rvs">${revs(l)}</td><td>${badge(...SIT[sit(l)])}</td><td>${acoes(l)}</td></tr>`).join("")}`).join("")}</tbody></table></div>`;
    };
    const carregar = async () => { try { d = await J("/api/eco" + (st.ano ? "?ano=" + st.ano : "")); nLista = d.ano === new Date().getFullYear() ? d.linhas.filter(l => l.status !== "rascunho").length : nLista; pintarAbas(); desenhar(); } catch (e) { $("#ecolista").innerHTML = notice(esc(e.message), "red"); } };
    TW.ligarBarra($("#ecobar"), { set: (k, x) => { st[k] = x; if (k === "ano") { history.replaceState(null, "", "/eco?aba=lista" + (x ? "&ano=" + x : "")); return carregar(); } desenhar(); },
      busca: t => { st.q = t; desenhar(); }, limpar: () => { st = { ...st, q: "", forn: "", sit: "" }; desenhar(); } });
    $("#ecobar").addEventListener("click", e => { if (e.target.closest("[data-nova]")) { E = null; aba = "rapida"; history.pushState(null, "", url()); pintarAbas(); inicio(); } });
    $("#ecolista").addEventListener("click", async e => {
      const a = e.target.closest("[data-abrir]"), p = e.target.closest("[data-pasta]"), di = e.target.closest("[data-deid]"), da = e.target.closest("[data-dearq]");
      if (a) { try { E = await J(`/api/eco/${a.dataset.abrir}`); aba = "rapida"; history.pushState(null, "", url()); pintarAbas(); bancada(); scrollTo(0, 0); } catch (x) { TW.erro(x); } return; }
      if (p) return abrirPasta({ rel: p.dataset.pasta });
      if (di) return aPartir({ de_id: +di.dataset.deid });
      if (da) return aPartir({ de_arquivo: da.dataset.dearq });
      if (e.target.closest("a,button")) return;
      const tr = e.target.closest("tr[data-linha]"); if (tr) tr.querySelector("[data-abrir]").click(); });
    carregar();
  }

  PSD.tela("eco", tela);
})();
