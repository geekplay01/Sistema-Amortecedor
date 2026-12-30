/* Tela · Envio de amostra (update 49, maquete maquetes/update49_maquete.html; regras em viagens.py, envios.py e regras_telas.py).
   Topo: quatro números que levam à aba certa; barra com as 3 abas, o ano (vale em todas) e a busca por código ou 1Z em todos os anos.
   · Envios (padrão): a trilha dos meses e, no mês, cada lote com a rota desenhada (caminhão e avião), os passos antes de sair, os dias em cada etapa e os pacotes.
   · Montar lote: quem aguarda aprovação, fornecedor → amostras → pedidos de até US$ 1.000 → caixas; «Gerar lote» grava as 3 planilhas e abre o lote na aba do mês.
   · Acompanhamento: o retorno do fornecedor depois da chegada, de telas/acompanhamento.js (PSDACOMP.view). */
(function () {
  const { $, $$, esc, J, post, qs, root, fail, dlg, dmy, dwFill } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, ico } = TW;
  const ST = { pendente_projeto: ["Pendente projeto", "amber"], enviada: ["Amostra enviada", "green"], finalizada: ["Finalizada", "slate"] };
  const FALTA = { cotacao: "Cotação", sc_aberta: "SC aberta", chegou: "Chegou", finalizado: "Projeto finalizado", aprovado: "Aprovado" };
  const COR = { "ZS": "blue", "E-WIN": "green", "XGM": "violet" };
  const chip = (attrs, label, on, n) => `<button type="button" ${attrs} aria-pressed="${on}" class="psd-chip">${label}${n != null ? `<span class="n">${nf(n)}</span>` : ""}</button>`;
  const put = (u, b) => J(u, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) });
  const usd = v => "US$ " + nf(v || 0, 2), kg = v => nf(v || 0, 2) + " kg", pl = (n, a, b) => `${nf(n)} ${n === 1 ? a : b}`;
  const num = s => { s = String(s ?? "").trim(); if (!s) return 0; if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); const v = parseFloat(s); return isFinite(v) ? v : 0; };
  const dec = v => v ? String(+(+v).toFixed(3)).replace(".", ",") : "";
  const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"], MESL = MESES.map(m => m.toLowerCase());
  const PRIMEIRO = n => String(n || "").split(" ")[0];
  const dm = s => s ? s.slice(8, 10) + "/" + s.slice(5, 7) : "", dif = (a, b) => Math.round((new Date(b.slice(0, 10)) - new Date(a.slice(0, 10))) / 864e5);
  const lista = v => v.length > 1 ? v.slice(0, -1).join(", ") + " e " + v[v.length - 1] : v.join("");
  const PREPARO = ["frete", "pedido", "fat", "forn", "coleta"], estreita = matchMedia("(max-width:767px)"), calmo = matchMedia("(prefers-reduced-motion: reduce)");

  /* ===================== a rota ===================== */
  const CAMINHAO = `<g class="cam"><ellipse class="somb" cx="2" cy="-1" rx="40" ry="4"/>
    <path class="v3" d="M5 -33l9 -6v25l-9 6z"/><path class="v2" d="M-35 -33H5V-8H-35z"/><path class="v1" d="M-35 -33l9 -6H14l-9 6z"/>
    <path class="f1" d="M-27 -12l6 -17h5l-6 17z"/><path class="f2" d="M-19 -12l6 -17h5l-6 17z"/><path class="f3" d="M-11 -12l6 -17h5l-6 17z"/>
    <path class="v2" d="M7 -26H17l7 9V-8H7z"/><path class="v1" d="M7 -26l9 -6H26l-9 6z"/><path class="vid" d="M17 -26l9 -6 7 9 -9 6z"/><path class="v3" d="M24 -17l9 -6v9l-9 6z"/><path class="vid" d="M10 -23h6l5 6.500H10z"/>
    <ellipse class="pn" cx="29" cy="-8" rx="3.500" ry="5"/>${[-24, 15].map(x => `<circle class="pn" cx="${x}" cy="-7" r="6.500"/><circle class="cub" cx="${x}" cy="-7" r="2.600"/>`).join("")}</g>`;
  const AVIAO = `<g class="avi"><path class="v3" d="M12 -6L-7 -23h7L24 -6z"/><path class="v3" d="M-29 -5l-9 -7h6l13 7z"/>
    <path class="v2" d="M-39 -5C-37 -8 -33 -9 -28 -9H22c11 0 20 5 21 9 -1 4 -10 7 -21 7H-12C-26 7 -36 1 -39 -5z"/><path class="v1" d="M-39 -5C-37 -8 -33 -9 -28 -9H22c8 0 15 2.600 18.500 5.400C26 -5.500 -20 -4.500 -39 -5z"/><path class="v3" d="M-31 1.500C-12 4.500 26 4.500 41.500 2.500 37 5.400 29 7 22 7H-12C-20 7 -26 4.800 -31 1.500z"/>
    <path class="v2" d="M-37 -7l-9 -20h10l17 18.500z"/><path class="f1" d="M-46 -27h3.300l9 19 -3.300 1z"/><path class="f2" d="M-42.700 -27h3.300l11.400 18.500h-4.500z"/><path class="f3" d="M-39.400 -27h3.400l14 18.500h-4.500z"/>
    <path class="vid" d="M31 -6.500l7 3.200 -3 1.500h-6z"/>${[-14, -7, 0, 7, 14, 21].map(x => `<circle class="vid" cx="${x}" cy="-2.200" r="1.300"/>`).join("")}
    <path class="v3" d="M2 11h11c3 0 3 6 0 6H2c-3 0 -3 -6 0 -6z"/><path class="v1" d="M-3 3H17L-13 27h-8z"/><path class="v3" d="M-21 27h8l30 -24v2l-30 24h-8z"/><path class="v1" d="M-31 -1h12l-14 9h-6z"/></g>`;
  /* update 54 (maquetes/update54_maquete.html): a caixa à parte, no mesmo volume do caminhão, com a exclamação */
  const CAIXA = `<path class="v3" d="M9 -13l9 -6v20l-9 6z"/><path class="v2" d="M-17 -13H9V7H-17z"/><path class="v1" d="M-17 -13l9 -6H18l-9 6z"/><path class="f1" d="M-11 3l4.500 -12h3.600l-4.500 12z"/><path class="f2" d="M-5 3l4.500 -12h3.600L-1.400 3z"/><path class="f3" d="M1 3l4.500 -12h3.600L4.600 3z"/>`;
  const MARCA = `<g class="mk" transform="translate(17 -17)"><path d="M0 -10.500L11 8.500H-11z"/><path class="ex" d="M0 -4V2.200M0 5.400v.1"/></g>`;
  const aParte = l => l.pacotes.map((p, i) => ({ ...p, n: i + 1 })).filter(p => p.fora), aVer = ps => ps.some(p => p.aparte.estado === "ver");
  function cena(l) {
    const M = estreita.matches, W = M ? 460 : 1100, F = M ? [.11, .37, .69, .9] : [.075, .3, .79, .935], X = F.map(f => f * W), G = 112, d = X[2] - X[1], T = G - (M ? 40 : 58), m = X[1] + d / 2;
    const ds = [`M${X[0]} ${G}H${X[1]}`, `M${X[1]} ${G}C${X[1] + d * .2} ${G},${m - d * .24} ${T},${m} ${T}S${X[2] - d * .2} ${G},${X[2]} ${G}`, `M${X[2]} ${G}H${X[3]}`];
    const alf = l.etapa === "alf";
    const H = l.paradas || [], q = p => `${dm(p.em)}${p.hora ? ` às ${esc(p.hora)}` : ""}`, vazio = l.enviado ? `<i>anotar horário</i>` : "";
    const paradas = [["PERFECT", !l.enviado || l.pos === 0 ? (l.caixas ? pl(l.caixas, "caixa esperando", "caixas esperando") : "") : l.saiu ? `coleta em ${q(H[0])}${!H[0].hora && H[0].janela ? `<br>agendada, ${esc(H[0].janela)}` : ""}` : ""], ["Centro logístico", H[1] ? `chegou em ${q(H[1])}` : vazio],
      ["Alfândega", H[2] ? `<span class="${alf ? "am" : ""}">${H[2].fonte === "aviso" ? "aviso da UPS em" : "chegou em"} ${q(H[2])}</span>` : alf ? `<span class="am">retido</span>` : vazio],
      [`${esc(l.fornecedor || "Fornecedor")}, China`, l.fim ? `<span class="ok">${l.est ? "chegou, sem aviso" : `chegou em ${q(H[3])}`}</span>` : l.enviado && l.chegou ? `por volta de ${dm(l.chegou)}` : ""]];
    const fora = aParte(l), ver = aVer(fora), [bx, by, x0] = M ? [104, 26, 60] : [214, 34, 122];          /* o ramal sai da linha logo depois da PERFECT */
    const ramal = fora.length ? `<g class="ramal"><path d="M${x0} ${G}C${x0 + 22} ${G} ${bx - 44} ${by + 4} ${bx - 22} ${by + 4}" pathLength="1"/><g class="cxf" transform="translate(${bx} ${by + 4}) scale(${M ? .85 : 1.1})">${CAIXA}${ver ? MARCA : ""}</g></g>` : "";
    const rot = fora.length ? `<button type="button" class="ea-fora" data-aparte style="left:${100 * (bx + (M ? 28 : 34)) / W}%;top:${100 * (by + 2) / 128}%" title="Ver a caixa à parte"><b>${fora.length > 1 ? "Caixas" : "Caixa"} ${lista(fora.map(p => String(p.n)))}</b>${ver ? "verificar" : "no Brasil"}</button>` : "";
    return `<div class="ea-cen"><svg class="cena" viewBox="0 0 ${W} 128" role="img" aria-label="Trajeto das caixas até a China">${ramal}<path class="falta" d="${ds.join("")}"/>${ds.map((p, i) => `<path class="feito" data-p="${i}" d="${p}" pathLength="1"/>`).join("")}
      ${X.map((x, i) => `<circle class="pt" data-n="${i}" cx="${x}" cy="${G}" r="5.500"/>`).join("")}<g data-anda="${l.pos}"${alf ? " data-retido" : ""}>${CAMINHAO}${AVIAO}</g></svg>${rot}</div>
      <div class="ea-nos">${paradas.map(([a, b], i) => `<${l.enviado ? `button type="button" data-parada="${i}" title="Anotar ou mudar a data e a hora"` : "div"} style="left:${F[i] * 100}%"><b>${a}</b>${b}</${l.enviado ? "button" : "div"}>`).join("")}</div>`; }
  /* anda uma vez, da PERFECT até onde o lote está: caminhão, avião e caminhão de novo; clicar na rota repete. `de` = de onde parte (ao soltar o arraste, vai dali até o lote, para a frente ou para trás) */
  function andar(el, de = 0) {
    const g = $("[data-anda]", el), ps = $$("[data-p]", el), fim = +g.dataset.anda, E = estreita.matches ? .82 : 1.25;
    const por = v => { const i = Math.min(2, Math.floor(v)), p = ps[i], T = p.getTotalLength(), k = v - i, voa = v > 1 && v < 2, q = p.getPointAtLength(T * k), a = p.getPointAtLength(Math.max(0, T * k - 3)), b = p.getPointAtLength(Math.min(T, T * k + 3));
      g.setAttribute("transform", `translate(${q.x} ${q.y - (voa ? 4 : 5)}) rotate(${voa ? Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI : 0}) scale(${E})`); $(".cam", g).style.display = voa ? "none" : ""; $(".avi", g).style.display = voa ? "" : "none";
      const f = Math.min(v, fim);          /* a linha azul só vai até onde o lote está, mesmo com o veículo mais à frente */
      ps.forEach((s, j) => { const c = Math.max(0, Math.min(1, f - j)); s.style.strokeDasharray = `${c} 2`; s.style.opacity = c ? 1 : 0; });
      $$("[data-n]", el).forEach((n, j) => n.setAttribute("class", "pt" + (f < j ? "" : j === 3 ? " ok" : j === 2 && "retido" in g.dataset ? " am" : " on"))); };
    el._por = por; const id = g._id = {}, falta = fim - de;
    if (calmo.matches || document.hidden || !falta) return por(fim);
    const t0 = performance.now(), D = 900 * Math.min(1, Math.abs(falta)) + Math.abs(falta) * 450; por(de);
    const q = t => { if (g._id !== id || !g.isConnected) return; const k = Math.max(0, Math.min(1, (t - t0) / D)); por(k === 1 ? fim : de + falta * (k < .5 ? 2 * k * k : 1 - Math.pow(2 - 2 * k, 2) / 2)); if (k < 1) requestAnimationFrame(q); };
    requestAnimationFrame(q); setTimeout(() => g.isConnected && g._id === id && por(fim), D + 80); }

  /* arrastar na rota: o veículo acompanha o mouse (ou o dedo), por toda a rota; ao soltar, volta para onde o lote está */
  function arrastar(el, e) {
    const g = $("[data-anda]", el), x0 = e.clientX, X = $$("[data-n]", el).map(c => { const r = c.getBoundingClientRect(); return r.x + r.width / 2; }); let v = null;
    el._solto = false;
    const move = m => { const x = m.clientX; if (v == null) { if (Math.abs(x - x0) < 5) return; el.setPointerCapture(e.pointerId); el.classList.add("arr"); }
      const i = x < X[1] ? 0 : x < X[2] ? 1 : 2; g._id = {}; v = Math.max(0, Math.min(3, i + (x - X[i]) / (X[i + 1] - X[i]))); el._por(v); };
    const solta = () => { ["pointermove", "pointerup", "pointercancel"].forEach(t => el.removeEventListener(t, t === "pointermove" ? move : solta)); el.classList.remove("arr"); if (v != null) { el._solto = true; andar(el, v); } };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", solta); el.addEventListener("pointercancel", solta); }

  /* janela pequena no molde da confirmação; `ok(form)` grava e fecha (erro fica no canto, janela aberta) */
  function janela(o) {
    const d = Object.assign(document.createElement("dialog"), { className: "psd-confirm" + (o.larga ? " ea-larga" : "") });
    d.innerHTML = `<form method="dialog"><div class="c-body"><span class="c-ico">${ico(o.icone, "lg")}</span><div class="min-w-0 flex-1"><h3>${o.titulo}</h3>${o.corpo}</div></div>
      <div class="c-acts">${o.extra || ""}<button type="button" class="psd-btn" data-fecha>${o.botao ? "Cancelar" : "Fechar"}</button>${o.botao ? `<button type="submit" class="psd-btn prim">${o.botao}</button>` : ""}</div></form>`;
    const fim = () => { d.close(); d.remove(); };
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-fecha]")) return fim(); const b = e.target.closest("[data-jan]"); if (b) o.acao(b.dataset.jan, b, fim, d); });
    d.addEventListener("cancel", e => { e.preventDefault(); fim(); });
    $("form", d).addEventListener("submit", async e => { e.preventDefault(); try { await o.ok(e.target); fim(); } catch (er) { TW.erro(er); } });
    document.body.appendChild(d); d.showModal(); const f = $("input,textarea", d); if (f) f.focus(); return d; }
  const pedirData = (titulo, texto, valor, min, max, ok, extra, hora) => janela({ titulo, icone: "calendar", botao: "Salvar", extra: extra ? `<button type="button" class="psd-btn" data-jan="tirar">${extra[0]}</button>` : "", acao: async (_k, _b, fim) => { try { await extra[1](); fim(); } catch (e) { TW.erro(e); } },
    corpo: `<p>${texto}</p><label class="ea-campo">Data<input type="date" name="data" required value="${valor}" ${min ? `min="${min}"` : ""} ${max ? `max="${max}"` : ""}></label>${hora != null ? `<label class="ea-campo">Hora<input type="time" name="hora" value="${hora}"></label>` : ""}`, ok: f => ok(f.data.value, f.hora && f.hora.value) });

  async function envioPage() {
    const F = TW.filtros("envio", ["q", "vista", "ano", "mes", "aq", "fornecedor", "situacao", "lote", "atrasado"]), SEM_ACOMP = { aq: "", fornecedor: "", situacao: "", lote: "", atrasado: "" };
    const vista = () => ["montar", "acomp"].includes(F.get().vista) ? F.get().vista : "", achando = () => (F.get().q || "").trim().length > 1;
    root.innerHTML = `<div class="psd-eco psd-env flex flex-col gap-5"><div id="vest" class="psd-est"></div>
      <div class="ea-bar"><div id="vseg" class="psd-seg" role="group" aria-label="Visão"></div><span id="vano" class="ea-ano" role="group" aria-label="Ano"></span>
        <label class="ea-busca">${ico("search", "sm")}<input id="vq" type="search" value="${esc(F.get().q || "")}" placeholder="Buscar código ou 1Z" aria-label="Buscar código ou 1Z em todos os anos"></label></div>
      <div id="vbox" class="flex flex-col gap-5"></div></div>`;
    const box = $("#vbox"); let Y = null, M = null, seq = 0, foco = "";          /* Y = os lotes do ano; M = o que «Montar lote» precisa (só ao abrir a aba) */
    const mesAtual = () => { const m = +F.get().mes; if (m >= 1 && m <= 12) return m; const l = Y.lotes[0]; return l ? l.mes : +Y.hoje.slice(5, 7); };
    const anoTela = () => vista() === "montar" && B ? +B.ano : Y.ano;
    const anosTela = () => { const h = +Y.hoje.slice(0, 4); return vista() === "montar" ? [h + 1, h, h - 1] : Y.anos; };

    const topo = () => { const r = Y.resumo, v = vista(), c = (k, t, n, l, cls = "") => `<button type="button" class="${cls}" data-ir="${k}"><span class="t">${t}</span><span class="n">${nf(n)}</span><span class="l">${l}</span></button>`;
      $("#vest").innerHTML = c("aguarda", "Aguardando aprovação", r.aguarda, r.aguarda === 1 ? "amostra fora do lote" : "amostras fora do lote", r.aguarda ? "amb" : "")
        + c("preparo", "Em preparação", r.preparo, r.preparo ? `${r.preparo === 1 ? "amostra" : "amostras"}, lote de ${MESL[r.preparo_em[1] - 1]}` : "nenhum lote aberto", r.preparo ? "amb" : "")
        + c("caminho", "A caminho da China", r.caminho, (r.caminho ? `${r.caminho === 1 ? "amostra" : "amostras"}${r.caixas ? ` em ${pl(r.caixas, "caixa", "caixas")}` : ""}` : "nenhuma caixa") + (r.verificar ? `, <b class="ea-av">${nf(r.verificar)} a verificar</b>` : r.brasil ? `, ${nf(r.brasil)} no Brasil` : ""))
        + c("china", `Na China em ${Y.ano}`, r.china, `${Y.resumo.china === 1 ? "amostra" : "amostras"}${Y.ano >= 2026 ? ", no Acompanhamento" : ""}`, "fim");
      $("#vseg").innerHTML = [["", "Envios"], ["montar", "Montar lote"], ["acomp", "Acompanhamento"]].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${v === k}">${l}</button>`).join("");
      const as = anosTela(), i = as.indexOf(anoTela()), seta = (a, t, cls) => `<button type="button" data-ano="${a || ""}" aria-label="${t}" ${a ? "" : "disabled"}><span class="${cls}">${ico("chevron-right", "sm")}</span></button>`;
      $("#vano").innerHTML = seta(as[i + 1], "Ano anterior", "esq") + `<b>${anoTela()}</b>` + seta(as[i - 1], "Próximo ano", ""); };
    const carregar = async () => { Y = await J("/api/envios?" + qs({ ano: F.get().ano || "" })); };
    const montarDados = async () => { M = await J("/api/envios/montar"); };
    const recarregar = async () => { await carregar(); if (M) { await montarDados(); } };
    /* redesenha a aba (ou a busca) com o que já está carregado; o Acompanhamento e a busca pedem os dados deles */
    const pintar = async () => { const meu = ++seq, v = vista(); topo(); box.onclick = box.oninput = box.onchange = box.onpointerdown = null;
      try {
        if (achando()) return await buscaView(meu);
        if (v === "montar") { if (!M) { box.innerHTML = TW.carregando("Carregando…"); await montarDados(); if (meu !== seq) return; } montarView(box); return topo(); }
        if (v === "acomp") { box.innerHTML = "<div></div>"; return await window.PSDACOMP.view(box.firstElementChild, F, Y.ano); }
        enviosView();
      } catch (e) { if (meu === seq) box.innerHTML = notice(esc(e.message), "red"); } };
    const mudar = async (patch, buscar) => { F.set(patch); if (buscar) await carregar(); await pintar(); };
    const irPara = (ano, mes) => { $("#vq").value = ""; return mudar({ ...SEM_ACOMP, q: "", vista: "", ano, mes }, +ano !== Y.ano); };
    root.firstElementChild.addEventListener("click", e => { const x = s => e.target.closest(s); let b;
      if (b = x("#vseg [data-v]")) { $("#vq").value = ""; foco = ""; return mudar({ ...SEM_ACOMP, q: "", vista: b.dataset.v }); }
      if ((b = x("#vano [data-ano]")) && b.dataset.ano) { if (vista() === "montar" && !achando()) { B.ano = +b.dataset.ano; B.parte = ""; topo(); return destino(); } return mudar({ ano: b.dataset.ano, mes: "" }, true); }
      if (b = x("#vest [data-ir]")) { const k = b.dataset.ir, r = Y.resumo, em = r[k + "_em"];
        if (k === "aguarda") { $("#vq").value = ""; return mudar({ ...SEM_ACOMP, q: "", vista: "montar" }).then(() => { const d = $(".ea-esp"); if (d) d.open = true; }); }
        if (k === "china") { $("#vq").value = ""; return mudar({ ...SEM_ACOMP, q: "", vista: "acomp" }); }
        return em ? irPara(em[0], em[1]) : TW.toast(k === "preparo" ? "Nenhum lote em preparação. Monte um em «Montar lote»." : "Nenhuma caixa a caminho."); } });
    let espera; $("#vq").addEventListener("input", e => { clearTimeout(espera); espera = setTimeout(() => { foco = ""; mudar({ q: e.target.value.trim() }); }, 280); });
    estreita.addEventListener("change", () => { if (Y && !vista() && !achando()) enviosView(); });

    /* ===================== Envios: meses e lotes ===================== */
    const lotesDo = m => Y.lotes.filter(l => l.mes === m), media = v => v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
    const antigo = l => !l.id && !l.pacotes.length && l.fim;          /* de antes dos recibos na pasta: só os códigos */
    const meses = at => `<div class="ea-meses" role="group" aria-label="Mês">${MESES.map((m, i) => { const ls = lotesDo(i + 1), n = ls.reduce((a, l) => a + l.itens.length, 0), ver = ls.some(l => aVer(aParte(l))), ok = !ver && ls.every(l => l.fim);
      return `<button type="button" data-mes="${i + 1}" aria-pressed="${at === i + 1}" aria-label="${m}" class="${n ? "" : "vz"}">${m.slice(0, 3)}<small class="${!n ? "" : ok ? "ok" : "vai"}">${!n ? "sem envio" : `${ver ? `<span class="ea-av" title="Caixa à parte, a verificar">${ico("triangle-alert", "sm")}</span>` : ico(ok ? "check" : ls.some(l => !l.enviado) ? "package" : "truck", "sm")}${nf(n)}<span>${n === 1 ? "amostra" : "amostras"}</span>`}</small></button>`; }).join("")}</div>`;
    const todasFora = l => l.pacotes.length > 0 && l.pacotes.every(p => p.fora);
    const selo = l => { if (!l.fim && todasFora(l)) return badge(aVer(l.pacotes) ? "A verificar" : "No Brasil", "amber"); if (!l.fim) return badge(Y.etapas[l.etapa], l.etapa === "caminho" ? "blue" : "amber"); const n = l.itens.filter(i => i.des != null).length; return badge(n === l.itens.length ? "Retorno completo" : l.est && !n ? "Chegada estimada" : "Entregue", l.est && !n ? "slate" : "green"); };
    const passos = l => { const e = l.etapas, n = l.enviado ? (l.etapa === "coleta" ? 4 : 5) : PREPARO.indexOf(l.etapa), nums = e.numeros || [], notas = e.nfs || [];
      const feito = [e.frete ? `${dm(e.frete)}, Erik e Mariana` : "", e.criados ? `criados em ${dm(e.criados)} pela Adriana` : "", [e.fat ? `pedido em ${dm(e.fat)}` : "", notas.length ? pl(notas.length, "nota", "notas") : ""].filter(Boolean).join(", "), e.forn ? dm(e.forn) : "", l.saiu ? dm(l.saiu) : ""];
      const nome = ["Cotar o frete", "Pedido", "Faturamento", "Informar fornecedor", "Coleta da UPS"];
      const vez = { frete: ["Mande a cotação para Erik e Mariana", `O rascunho leva a planilha ENVIO DE AMOSTRA com ${l.caixas === 1 ? "a caixa" : `as ${nf(l.caixas)} caixas`}. Depois dele, o pedido vai para a Adriana.`,
          `<button type="button" class="psd-btn${e.frete ? "" : " prim"}" data-mail="frete">${ico(e.frete ? "check" : "mail", "sm")}Cotar o frete</button><button type="button" class="psd-btn${e.frete ? " prim" : ""}" data-mail="pedido">${ico("mail", "sm")}Pedir à Adriana</button>`],
        pedido: [`Esperando a Adriana criar ${l.pedidos === 1 ? "o pedido" : `os ${nf(l.pedidos)} pedidos`}`, "Os números entram sozinhos quando a resposta dela é lida, nos dias úteis às 8h. Se quiser adiantar, digite aqui.",
          `<a class="psd-btn" href="${esc(l.conversa)}" target="_blank" rel="noopener">Abrir a conversa</a><button type="button" class="psd-btn prim" data-numeros>${l.pedidos === 1 ? "Salvar o número" : "Salvar os números"}</button>`,
          `<div class="cps">${Array.from({ length: l.pedidos }, (_, i) => `<label>Pedido ${i + 1}<input data-num inputmode="numeric" placeholder="nº" value="${esc(nums[i] || "")}"></label>`).join("")}</div>`],
        fat: ["Peça o faturamento na mesma conversa", "O app copia a resposta e abre a conversa da Adriana no Gmail. É só colar e enviar.", `<button type="button" class="psd-btn prim" data-faturar>${ico("copy", "sm")}Copiar e abrir a conversa</button>`,
          `<div class="cps"><label>ID da solicitação<input data-sol placeholder="opcional" value="${esc(e.solicitacao || "")}"></label></div><div class="ea-carta">${esc(l.resposta || "")}</div>`],
        forn: [`Avise a ${esc(l.fornecedor)} do que vai chegar`, `${notas.length ? `${notas.length === 1 ? "A nota" : "As notas"} ${esc(lista(notas))} já ${notas.length === 1 ? "saiu" : "saíram"}. ` : ""}O e-mail em inglês leva a planilha SAMPLES TO com ${pl(l.itens.length, "item", "itens")}, ${usd(l.valor)}, ${l.desenhos ? `e ${pl(l.desenhos, "desenho", "desenhos")} da pasta PROJETOS` : "e os desenhos: a pasta PROJETOS ainda está vazia"}.`,
          `<button type="button" class="psd-btn prim" data-mail="fornecedor">${ico("mail", "sm")}Escrever para a ${esc(l.fornecedor)}</button>`],
        coleta: l.enviado ? [`Coleta marcada para ${dm(l.saiu)}`, "O recibo da UPS já está na pasta. O caminhão sai no dia da coleta.", ""] : ["Esperando a coleta da UPS", "O 1Z, o peso e o frete entram sozinhos quando o recibo da UPS for salvo na pasta Arquivos do lote.",
          `<button type="button" class="psd-btn" data-pasta>${ico("folder-open", "sm")}Abrir a pasta</button><button type="button" class="psd-btn" data-saiu>Marcar a saída</button><button type="button" class="psd-btn prim" data-recibos>Ler os recibos agora</button>`] }[l.etapa];
      return `<ol class="ea-pas">${PREPARO.map((k, i) => `<li class="${i < n ? "ft" : i === n ? "at" : "fr"}"${i === n ? ' aria-current="step"' : ""}><b>${i === n ? Y.etapas[k] : nome[i]}</b>${i < n ? feito[i] : i === n ? "agora" : ""}</li>`).join("")}</ol>
        ${vez ? `<div class="ea-vez"><div><h4>${vez[0]}</h4><p>${vez[1]}</p>${vez[3] || ""}</div><div class="bt">${vez[2]}${n > 0 && !l.enviado ? `<button type="button" class="psd-link" data-volta>Voltar um passo</button>` : ""}</div></div>` : ""}`; };
    const agora = l => { if (!l.enviado || l.etapa === "coleta" || todasFora(l)) return ""; const vai = l.pacotes.filter(p => !p.fora), ev = vai.map(p => (p.eventos || [])[0]).find(Boolean), ex = vai.map(p => p.excecao).find(Boolean), n = dif(l.saiu, Y.hoje);
      if (l.fim) return l.itens.some(i => i.fob != null || i.des != null) ? "" : `<div class="ea-agora"><b>${l.est ? "Deve ter chegado" : "Entregue"} em ${dm(l.chegou)}</b><span>os 30 dias do FOB e do desenho contam daqui${l.est ? "; marque a chegada quando a UPS avisar" : ""}</span></div>`;
      const alfMao = l.etapa === "alf" && !ev && !ex, onde = alfMao ? "Na alfândega" : l.etapa === "alf" ? "Parado na alfândega" : l.pos < 1 ? "A caminho do centro logístico" : l.pos === 1 ? "No centro logístico" : "No ar";
      const det = ev ? `UPS, ${dm(ev.em)}${ev.hora ? ` às ${ev.hora}` : ""}: ${esc(ev.texto)}${ev.local ? `, ${esc(ev.local)}` : ""}` : alfMao ? `desde ${dm(l.paradas[2].em)}, anotado à mão` : l.etapa === "alf" ? `${esc((ex && ex.texto) || "a UPS avisou por e-mail")}${ex && ex.link ? ` <a href="${esc(ex.link)}" target="_blank" rel="noopener">Abrir o e-mail</a>` : ""}`
        : n <= 0 ? "coletado hoje" : `dia ${nf(n)} de ${nf(Y.media)}, em média; posição estimada`;
      return `<div class="ea-agora"><b>${onde}</b><span>${det}</span></div>`; };
    /* dias em cada etapa; tracejado = estimado pela média das viagens */
    const dias = l => { const seg = [], base = l.gerado_em || l.data, m = k => media(l.itens.filter(i => i[k] != null).map(i => i[k])), f = m("fob"), d = m("des");
      if (!l.enviado) seg.push(["Preparação", dif(base, Y.hoje), "var(--chart-7)", "em andamento"]); else if (l.saiu && dif(base, l.saiu) > 0) seg.push(["Preparação", dif(base, l.saiu), "var(--chart-7)", `de ${dm(base)} a ${dm(l.saiu)}`]);
      if (l.enviado && l.chegou) seg.push(["Viagem", dif(l.saiu, l.chegou), "var(--chart-1)", l.est ? "estimada pela média" : `média ${nf(Y.media)} dias`, l.est]);
      if (l.fim) { const r = [["FOB", f, "var(--chart-3)"], ["desenho", d, "var(--chart-2)"]].filter(x => x[1] != null).sort((a, b) => a[1] - b[1]), met = n => `${nf(n)} ${n === 1 ? "dia" : "dias"} desde a chegada, meta 30`;          /* o que chegou primeiro vem primeiro */
        if (r.length === 2 && r[0][1] === r[1][1]) seg.push(["Até o FOB e o desenho", f, r[0][2], "desde a chegada, meta 30"]);
        else r.forEach(([t, n, c], i) => seg.push([i ? `Do ${r[0][0]} ao ${t}` : `Até o ${t}`, n - (i ? r[0][1] : 0), c, i ? `${t} ${met(n)}` : "desde a chegada, meta 30"]));
        if (f == null && d == null) seg.push(["Esperando o FOB", Math.max(0, dif(l.chegou, Y.hoje)), "var(--chart-3)", `conta desde ${dm(l.chegou)}`]); }
      const tot = seg.reduce((a, s) => a + s[1], 0) || 1;
      return seg.length ? `<div class="ea-dias" role="group" aria-label="Dias em cada etapa">${seg.map(([t, n, c, s, e]) => `<div class="${e ? "ind" : ""}" style="--n:${Math.max(n, 1)};--c:${c};--w:${Math.round(100 * n / tot)}"><i></i><b>${e ? "≈ " : ""}${nf(n)} d</b><small>${t}, ${s}</small></div>`).join("")}</div>` : ""; };
    const cods = its => `<div class="cods">${its.map(i => `<span class="${foco && (i.code.includes(foco)) ? "ac" : ""}" title="${esc(i.apl)}">${PSD.fcod(null, i.code)}</span>`).join("")}</div>`;
    const z1 = t => `<a class="ea-1z" href="https://www.ups.com/track?loc=pt_BR&tracknum=${esc(t)}" target="_blank" rel="noopener" title="Abrir no site da UPS">${esc(t)}${ico("external-link", "sm")}</a>`;
    /* a caixa à parte: o aviso que não bate com a viagem, o que Erik ou a UPS responderam nos e-mails e a resposta anotada */
    const parte = l => aParte(l).map(p => { const a = p.aparte, ver = a.estado === "ver", n = dif(p.coleta_em || p.saiu_em || l.saiu, a.em), r = a.resp || (p.excecao && p.excecao.em >= a.em ? { ...p.excecao, de: "UPS" } : null);
      const onde = !a.pais || a.pais === "CN" ? "" : a.pais !== "BR" ? ` e fora da China (${esc(a.pais)})` : /RECEP/i.test(a.local || "") ? " e numa recepção no Brasil" : " e no Brasil";
      const texto = ver ? `A UPS avisou a entrega em ${dm(a.em)}${a.hora ? ` às ${esc(a.hora)}` : ""}, ${n <= 0 ? "no mesmo dia da coleta" : `${pl(n, "dia", "dias")} depois da coleta`}${onde}.${Y.menor ? ` A viagem mais rápida até a China levou ${pl(Y.menor, "dia", "dias")}.` : ""}`
        : `Anotado em ${dm(a.anotado_em)}${a.obs ? `: ${esc(a.obs)}` : ""}. Quando ela sair de novo, mude a resposta e ela volta para o lote.`;
      const achou = r ? `<p class="rs"><b>${r.de === "recibo" ? `Recibo novo da UPS na pasta, de ${dm(r.em)}` : `${esc(r.de || "E-mail")}, ${dm(r.em)}`}</b>${r.texto ? `: ${esc(r.texto.replace(/[.\s]+$/, ""))}` : ""}.${r.link ? ` <a href="${esc(r.link)}" target="_blank" rel="noopener">Abrir o e-mail</a>` : ""}${r.novo ? `<br>Rastreio novo: ${z1(r.novo)}` : ""}</p>` : ver ? `<p class="rs">Ainda sem resposta do Erik ou da UPS nos e-mails.</p>` : "";
      return `<div class="ea-parte${ver ? "" : " br"}" tabindex="-1"><svg class="cxg" viewBox="-19 -29 49 43" aria-hidden="true">${CAIXA}${ver ? MARCA : ""}</svg><div><h4>${ver ? `Verifique a caixa ${p.n} com a UPS` : `A caixa ${p.n} ficou no Brasil`}</h4><p>${texto}</p>${achou}
        <div class="fi">${z1(p.tracking)}${cods(l.itens.filter(i => i.pk === p.n - 1))}${p.kg ? `<span>${nf(p.kg, p.kg % 1 ? 1 : 0)} kg</span>` : ""}</div></div>
        <div class="bt">${a.link && ver && !(r && r.novo) ? `<a class="psd-btn" href="${esc(a.link)}" target="_blank" rel="noopener">${ico("mail", "sm")}Abrir o aviso</a>` : ""}<button type="button" class="psd-btn${ver && !(r && r.novo) ? " prim" : ""}" data-responder="${esc(p.tracking)}">${ver ? "Registrar a resposta" : "Mudar a resposta"}</button>${r && r.novo ? `<button type="button" class="psd-btn prim" data-novo="${esc(p.tracking)}">Usar o novo rastreio</button>` : ""}</div></div>`; }).join("");
    const pacotes = l => { if (todasFora(l)) return ""; const semPk = l.pacotes.length ? l.itens.filter(i => i.pk == null || i.pk >= l.pacotes.length) : [], linhas = l.pacotes.length ? l.pacotes : Array.from({ length: l.caixas || 1 }, () => null);
      const quem = { email: "Aviso da UPS por e-mail", ups: "Rastreio da UPS", manual: "Marcada à mão" };
      return `<div class="ea-pk"><table><thead><tr><th>Caixa</th><th>Rastreio na UPS</th><th>Amostras</th><th class="r">Peso</th><th class="r">Frete</th><th>Saiu</th><th>Chegou</th><th class="r">Viagem</th></tr></thead><tbody>${linhas.map((p, i) => { if (p && p.fora) return "";
        const its = l.itens.filter(x => x.pk === i || (!p && l.caixas < 2)), s = p && (p.coleta_em || p.saiu_em) || (l.enviado ? l.saiu : null), z = p && /^1Z/.test(p.tracking), soma = p && p.conjunto > 1 && linhas.length > 1;
        const ch = !l.enviado ? "–" : p && p.entregue_em ? (p.entregue_fonte === "manual" ? `<button type="button" class="psd-link" data-cheg="${esc(p.tracking)}" title="Marcada à mão. Clique para mudar">${dmy(p.entregue_em)}</button>` : `<span title="${quem[p.entregue_fonte] || ""}">${dmy(p.entregue_em)}</span>`)
          : `<button type="button" class="psd-link" data-cheg="${esc(p ? p.tracking : "")}">Marcar chegada</button>`;
        return `<tr><td><b>${i + 1}</b></td><td>${z ? z1(p.tracking) + (p.antes ? `<small class="ea-nota">antes ${esc(p.antes)}</small>` : "") + (p.aparte && p.aparte.anotado_em ? `<small class="ea-nota">resposta da UPS em ${dm(p.aparte.anotado_em)}${p.aparte.obs ? `: ${esc(p.aparte.obs)}` : ""}</small>` : "") : `<span class="text-mute">${l.enviado ? "sem recibo na pasta" : "entra com o recibo"}</span>`}</td>
          <td>${its.length ? cods(its) : `<span class="text-mute">${l.id ? "–" : "sem ligação na planilha"}</span>`}</td><td class="r">${p && p.kg ? `${nf(p.kg, p.kg % 1 ? 1 : 0)} kg${soma ? " no total" : ""}` : "–"}</td><td class="r">${p && p.frete ? `${nf(p.frete, 2)}${soma ? " no total" : ""}` : "–"}</td><td>${s ? dmy(s) : "–"}</td><td>${ch}</td>
          <td class="r">${p && p.entregue_em && s ? pl(dif(s, p.entregue_em), "dia", "dias") : l.enviado && !l.fim && s ? `dia ${nf(Math.max(0, dif(s, Y.hoje)))}` : "–"}</td></tr>`; }).join("")}
        ${semPk.length ? `<tr><td></td><td class="text-mute">Caixa não identificada</td><td colspan="6">${cods(semPk)}</td></tr>` : ""}</tbody></table></div>`; };
    const cartao = l => { const fr = l.pacotes.reduce((a, p) => a + (p.frete || 0), 0), cx = l.pacotes.length || l.caixas, titulo = MESES[l.mes - 1] + (l.parte > 1 || lotesDo(l.mes).some(x => x !== l && x.fornecedor === l.fornecedor) ? `, parte ${l.parte || 1}` : "");
      if (antigo(l)) return `<section class="ea-antigo" data-k="${esc(l.k)}"><h3>${l.fornecedor ? badge(l.fornecedor, COR[l.fornecedor] || "slate") : ""}Enviado em ${dmy(l.saiu)}<small>${pl(l.itens.length, "amostra", "amostras")}, sem recibo da UPS na pasta</small></h3>${cods(l.itens)}</section>`;
      return `<section class="ea-lote" data-k="${esc(l.k)}"><div class="ea-cab">${l.fornecedor ? badge(l.fornecedor, COR[l.fornecedor] || "slate") : badge("Sem fornecedor", "slate")}<h3>${titulo}</h3>${selo(l)}<span class="res">${pl(l.itens.length, "amostra", "amostras")}${cx ? ` em ${pl(cx, "caixa", "caixas")}` : ""}${l.valor ? `, ${usd(l.valor)}` : ""}${fr ? `, frete ${usd(fr)}` : ""}</span>
        <span class="ac">${l.tem_pasta ? `<button type="button" class="psd-btn sm" data-pasta>${ico("folder-open", "sm")}Pasta</button>` : ""}${l.id ? `<button type="button" class="psd-btn sm" data-plan>${ico("file-spreadsheet", "sm")}Planilhas</button><button type="button" class="psd-btn sm" data-mails>${ico("mail", "sm")}E-mails</button>` : ""}</span></div>
        ${l.id && (!l.enviado || l.etapa === "coleta" || (l.etapa === "caminho" && l.pos < 1)) ? passos(l) : ""}<div class="ea-rota" data-cena title="Arraste o caminhão ou o avião por toda a rota; clique para ver a viagem de novo">${cena(l)}</div>${agora(l)}${dias(l)}${parte(l)}${pacotes(l)}</section>`; };
    const enviosView = () => { const at = mesAtual(), ls = lotesDo(at);
      box.innerHTML = meses(at) + (ls.length ? ls.map(cartao).join("") : TW.empty(`Nenhum envio em ${MESL[at - 1]} de ${Y.ano}.`));
      $$("[data-cena]", box).forEach(andar);
      const ms = $(".ea-meses", box), b = $("[aria-pressed=true]", ms); if (b) ms.scrollLeft = b.offsetLeft - ms.clientWidth / 2 + 52;
      box.onpointerdown = e => { const c = e.target.closest("[data-cena]"); if (c && !e.button) arrastar(c, e); };
      box.onclick = async e => { const x = s => e.target.closest(s); let b;
        if (b = x("[data-mes]")) { foco = ""; F.set({ mes: b.dataset.mes }); return enviosView(); }
        const sec = x("[data-k]"); if (!sec) return; const l = Y.lotes.find(y => y.k === sec.dataset.k);
        if ((b = x("[data-cena]")) && b._solto) return void (b._solto = false);
        if (b = x("[data-parada]")) return parada(l, +b.dataset.parada);
        if (x("[data-aparte]")) { const p = $(".ea-parte", sec); p.scrollIntoView({ block: "center", behavior: calmo.matches ? "auto" : "smooth" }); return p.focus({ preventScroll: true }); }
        if (b = x("[data-responder]")) return responder(l, aParte(l).find(p => p.tracking === b.dataset.responder));
        if (b = x("[data-novo]")) return trocar(l, aParte(l).find(p => p.tracking === b.dataset.novo));
        if (b = x("[data-cena]")) return andar(b);
        try {
          if (x("[data-pasta]")) return await post("/api/envios/pasta", { k: l.k });
          if (x("[data-plan]")) return planilhas(l);
          if (x("[data-mails]")) return cartas(l);
          if (b = x("[data-mail]")) return await escrever(l, b.dataset.mail);
          if (x("[data-numeros]")) { const v = $$("[data-num]", sec).map(i => i.value.trim()); if (v.some(n => !/^\d+$/.test(n))) { TW.toast(`Digite o número ${v.length === 1 ? "do pedido" : `dos ${nf(v.length)} pedidos`}.`, { tom: "aviso" }); return $$("[data-num]", sec).find(i => !/^\d+$/.test(i.value.trim())).focus(); }
            return await etapa(l, { numeros: v }, "Números salvos. Agora peça o faturamento."); }
          if (x("[data-faturar]")) return await faturar(l, $("[data-sol]", sec).value.trim());
          if (x("[data-volta]")) return await etapa(l, { pedido: { pedido: "" }, fat: { numeros: "" }, forn: { fat: "", nfs: "" }, coleta: { forn: "" } }[l.etapa], "O lote voltou um passo.");
          if (b = x("[data-recibos]")) { b.disabled = true; const r = await post("/api/envios/atualizar", { forcar: true }); await recarregar(); await pintar(); return TW.toast(r.novos ? `${pl(r.novos, "recibo novo lido", "recibos novos lidos")}.` : "Nenhum recibo novo nas pastas. O arquivo precisa ter «Receipt» ou «Recibo» no nome."); }
          if (x("[data-saiu]")) return pedirData("Quando a UPS coletou?", "Use quando não houver recibo na pasta. As amostras passam para «Amostra enviada».", Y.hoje, "", Y.hoje, async d => { await post(`/api/envios/lotes/${l.id}/enviado`, { data: d }); B = null; await recarregar(); await pintar(); TW.toast(`Lote ${l.rotulo}: saída em ${dm(d)}.`); });
          if (b = x("[data-cheg]")) { const p = l.pacotes.find(y => y.tracking === b.dataset.cheg), grava = async d => { await post("/api/envios/chegada", { k: l.k, data: d, tracking: b.dataset.cheg || null }); await carregar(); await pintar(); TW.toast(d ? `Chegada em ${dm(d)} salva.` : "Chegada tirada: volta a valer a estimativa."); };
            return pedirData("Quando chegou na China?", `${p ? esc(p.tracking) : esc(l.rotulo)}. Os 30 dias do FOB e do desenho contam desta data.`, (p && p.entregue_em) || Y.hoje, l.saiu, Y.hoje, grava, p && p.entregue_em ? ["Tirar a data", () => grava("")] : null); }
        } catch (er) { TW.erro(er); } }; };
    /* caixa à parte: a resposta da UPS à mão, ou o rastreio novo que apareceu nos e-mails ou na pasta */
    const respondeu = async (d, texto, desfaz) => { await post("/api/envios/aparte", d); await carregar(); await pintar();
      const t = TW.toast(esc(texto) + (desfaz ? ' <button type="button" data-undo class="psd-link">Desfazer</button>' : ""), { html: true, ms: desfaz ? 9000 : undefined }); if (desfaz) $("[data-undo]", t).onclick = () => { t.remove(); respondeu({ tracking: d.tracking, resposta: "ver" }, `Caixa à parte de novo.`).catch(TW.erro); }; };
    const responder = (l, p) => { const outras = l.pacotes.filter(x => !x.fora).length, op = (v, t, s, mais = "") => `<label><input type="radio" name="r" value="${v}" required><span><b>${t}</b>${s}</span>${mais}</label>`;
      const d = janela({ titulo: "O que a UPS respondeu?", icone: "package", botao: "Salvar", corpo: `<div class="ea-op" role="radiogroup" aria-label="Resposta da UPS">${op("china", "Segue para a China", "O aviso estava errado. A caixa volta para o lote.")}${op("brasil", "Ficou no Brasil", `Continua à parte.${outras ? ` O lote segue com ${outras === 1 ? "a outra" : `as outras ${nf(outras)}`}.` : ""}`)}
          ${op("chegou", `Chegou na ${esc(l.fornecedor || "China")}`, "Os 30 dias do FOB e do desenho contam da data.", `<input type="date" name="data" value="${Y.hoje}" min="${l.saiu}" max="${Y.hoje}" aria-label="Data da chegada" hidden>`)}</div><label class="ea-campo">Protocolo ou observação<input name="obs" maxlength="200" placeholder="opcional" value="${esc(p.aparte.obs || "")}"></label>`,
        ok: f => { const r = f.r.value; return respondeu({ tracking: p.tracking, resposta: r, data: f.data.value, obs: f.obs.value }, { china: `A caixa ${p.n} voltou para o lote.`, brasil: `A caixa ${p.n} ficou no Brasil.`, chegou: `Chegada da caixa ${p.n} em ${dm(f.data.value)} salva.` }[r], r !== "chegou"); } });
      d.addEventListener("change", e => { if (e.target.name === "r") $("[name=data]", d).hidden = e.target.value !== "chegou"; }); };
    const trocar = async (l, p) => { const n = p.aparte.resp.novo; if (await TW.confirmar({ titulo: `Usar o novo rastreio na caixa ${p.n}?`, texto: `${n} entra no lugar de ${p.tracking}, e a caixa volta para o lote.`, botao: "Usar o novo", icone: "package" })) await respondeu({ tracking: p.tracking, resposta: "novo" }, `A caixa ${p.n} voltou para o lote com o rastreio novo.`); };
    /* data e hora de uma parada da rota; a da coleta muda a saída do lote, a do fornecedor é a chegada */
    const parada = (l, n) => { const p = l.paradas[n], ups = n === 3 && p && l.pacotes.some(x => ["email", "ups"].includes(x.entregue_fonte)), T = [["Quando a UPS coletou na PERFECT?", "A data vale como saída de todas as caixas do lote."], ["Quando chegou ao centro logístico?", "Está no rastreio da UPS."],
        ["Quando chegou à alfândega?", "Está no rastreio da UPS, no horário da China."], [`Quando chegou à ${esc(l.fornecedor || "China")}?`, ups ? "A UPS confirmou a data; só a hora pode mudar." : "Os 30 dias do FOB e do desenho contam desta data."]][n];
      const grava = async (d, h) => { await post("/api/envios/parada", { k: l.k, n, data: d, hora: h }); await carregar(); await pintar(); TW.toast(d ? "Data e hora salvas." : "Anotação tirada."); };
      return pedirData(T[0], T[1], p ? p.em : Y.hoje, ups ? p.em : n ? l.saiu : "", ups ? p.em : n ? Y.hoje : "", grava, n && p && !ups && (n === 3 || p.fonte === "manual") ? ["Tirar", () => grava("")] : null, (p && p.hora) || ""); };
    const etapa = async (l, d, texto) => { await post(`/api/envios/lotes/${l.id}/etapa`, d); await carregar(); await pintar(); if (texto) TW.toast(texto); };
    /* abre o rascunho no Gmail (e a pasta, para anexar); só marca o passo depois da confirmação de que foi enviado */
    const escrever = async (l, chave) => { const m = l.emails.find(x => x.chave === chave), quem = { frete: "Erik e Mariana", pedido: "a Adriana", fornecedor: `a ${l.fornecedor}` }[chave];
      window.open(m.gmail, "_blank", "noopener"); post("/api/envios/pasta", { k: l.k }).catch(() => { });
      if (l.enviado || !await TW.confirmar({ titulo: `Enviou o e-mail para ${quem}?`, texto: `Anexe ${m.anexo || "a planilha"}, que está na pasta aberta agora.`, botao: "Já enviei", icone: "mail" })) return;
      await etapa(l, { [{ frete: "frete", pedido: "pedido", fornecedor: "forn" }[chave]]: 1 }, { frete: "Cotação enviada. Agora o pedido para a Adriana.", pedido: "Pedido enviado. O app espera os números.", fornecedor: "Fornecedor avisado. Falta a coleta da UPS." }[chave]); };
    const faturar = async (l, sol) => { const r = await post(`/api/envios/lotes/${l.id}/etapa`, { solicitacao: sol }); const nova = (await J("/api/envios?" + qs({ ano: l.ano }))).lotes.find(x => x.id === r.id) || l;
      try { await navigator.clipboard.writeText(nova.resposta); } catch (e) { return TW.toast("O navegador não deixou copiar. Selecione o texto e copie.", { tom: "aviso" }); }
      window.open(nova.conversa, "_blank", "noopener");
      if (await TW.confirmar({ titulo: "Enviou o pedido de faturamento?", texto: "A resposta já está copiada: cole na conversa com a Adriana e envie.", botao: "Já enviei", icone: "mail" })) await etapa(l, { fat: 1 }, "Faturamento pedido. Agora avise o fornecedor."); else { await carregar(); await pintar(); } };
    const planilhas = l => janela({ titulo: "Planilhas do lote", icone: "file-spreadsheet", larga: true,
      corpo: `<p>${esc(l.rotulo)}, REV.${String(l.rev || 0).padStart(2, "0")}</p>${Object.keys(l.nomes).map(k => `<a class="psd-eco-arq" href="/api/envios/lotes/${l.id}/arquivo/${k}"><span class="ex xlsx">XLSX</span><span class="nm">${esc(l.nomes[k])}</span>${ico("download", "sm")}</a>`).join("") || "<p>As planilhas deste lote foram feitas fora do app.</p>"}`,
      extra: l.enviado ? `<button type="button" class="psd-btn" data-jan="desfaz">${ico("rotate-ccw", "sm")}Desfazer o envio</button>` : `<button type="button" class="psd-btn" data-jan="descarta">${ico("trash-2", "sm")}Descartar</button><button type="button" class="psd-btn" data-jan="refaz">${ico("pencil", "sm")}Refazer</button>`,
      acao: async (k, _b, fim) => { fim(); try {
        if (k === "refaz") { const base = await J(`/api/envios/lotes/${l.id}`); await montarDados(); novoLote(l.fornecedor, base); return await mudar({ vista: "montar" }); }
        if (k === "descarta") { if (!await TW.confirmar({ titulo: `Descartar o lote ${l.rotulo}?`, texto: "O lote sai da lista do app; as amostras continuam prontas para outro lote.", nota: "As planilhas que já estão na pasta ficam lá.", botao: "Descartar", perigo: true })) return; await J(`/api/envios/lotes/${l.id}`, { method: "DELETE" }); TW.toast(`Lote ${l.rotulo} descartado.`); }
        if (k === "desfaz") { if (!await TW.confirmar({ titulo: `Desfazer o envio do lote ${l.rotulo}?`, texto: `${pl(l.itens.length, "amostra volta", "amostras voltam")} para a preparação e ${l.itens.length === 1 ? "sai" : "saem"} do Acompanhamento.`, botao: "Desfazer o envio", icone: "rotate-ccw" })) return; await post(`/api/envios/lotes/${l.id}/enviado`, { desfazer: true }); TW.toast(`Lote ${l.rotulo}: de volta para a preparação.`); }
        B = null; await recarregar(); await pintar(); } catch (e) { TW.erro(e); } } });
    /* os 3 textos, editáveis; «Abrir no Gmail» salva antes */
    const cartas = l => { const salvar = async d => { const c = {}; $$("textarea", d).forEach(t => { const m = l.emails.find(x => x.chave === t.name); if (t.value.trim() && t.value !== m.padrao) c[t.name] = t.value; }); const r = await put(`/api/envios/lotes/${l.id}/corpos`, { corpos: c }); l.emails = r.emails; };
      janela({ titulo: "E-mails do lote", icone: "mail", larga: true, botao: "Salvar os textos", ok: async f => { await salvar(f); TW.toast("Textos salvos."); },
        corpo: `<p>${esc(l.rotulo)}. Os botões abrem um rascunho no Gmail; quem envia é você.</p>${l.emails.map((m, i) => `<details class="psd-env-mail mt-3"${i ? "" : " open"}><summary>${esc(m.titulo)}<small>${esc(m.para.join(", ") || "sem contato")}</small></summary>
          <div class="psd-eco-mailc mt-2"><span class="k">Assunto</span><b>${esc(m.assunto)}</b><span class="k">Cc</span><span>${esc(m.cc.join(", ") || "–")}</span><span class="k">Anexo</span><span>${esc(m.anexo || "–")}</span></div>
          <textarea name="${m.chave}" rows="8" spellcheck="${m.chave !== "fornecedor"}" aria-label="Texto do e-mail ${esc(m.titulo)}">${esc(m.corpo)}</textarea><button type="button" class="psd-btn sm mt-2" data-jan="${m.chave}">${ico("external-link", "sm")}Abrir no Gmail</button></details>`).join("")}`,
        acao: async (k, _b, _f, d) => { try { await salvar(d); window.open(l.emails.find(x => x.chave === k).gmail, "_blank", "noopener"); } catch (e) { TW.erro(e); } } }); };

    /* ===================== Busca em todos os anos ===================== */
    async function buscaView(meu) { const t = F.get().q; if (!$(".ea-ach", box)) box.innerHTML = TW.carregando("Buscando…");
      const d = await J("/api/envios/busca?" + qs({ q: t })); if (meu !== seq) return;
      box.innerHTML = `<section class="psd-eco-card ea-ach p-5"><div class="ea-acht"><h3>${pl(d.total, "envio", "envios")} para «${esc(t)}» <span class="psd-eco-desc text-sm">em todos os anos</span></h3>${d.total ? TW.botao("Baixar Excel", { href: "/api/export/envio.xlsx?" + new URLSearchParams({ q: t, status: "todos" }), icone: "download", secundario: true }) : ""}</div>
        ${d.rows.length ? `<ul>${d.rows.map(r => { const l = r.lote, s = ST[r.status] || [r.status, "slate"]; return `<li><span>${r.product_id ? PSD.fcod(r.product_id, r.perfect_code) : r.rd ? PSD.fcodrd(r.rd, r.perfect_code) : PSD.fcod(null, r.perfect_code)}</span><span>${esc(r.application || r.description || "–")}${r.sc_number ? `<small>SC ${esc(r.sc_number)}</small>` : ""}</span>
          <span>${l ? `${esc(l.rotulo)}<small>${l.aparte ? "caixa à parte" : !l.chegou ? "em preparação" : l.fim ? (l.est ? "chegada estimada em " : "chegou em ") + dmy(l.chegou) : "a caminho, chega por volta de " + dm(l.chegou)}</small>` : `${esc(r.supplier || "Sem fornecedor")}<small>${esc(s[0])}${r.shipped_at ? ` em ${dmy(r.shipped_at)}` : ""}</small>`}</span>
          <span class="bt"><button type="button" class="psd-btn sm" data-ee="${r.id}">Editar</button>${l ? `<button type="button" class="psd-btn sm" data-vai="${l.ano},${l.mes}" data-c="${esc(r.perfect_code)}">Abrir o lote</button>` : ""}</span></li>`; }).join("")}</ul>${d.total > d.rows.length ? `<p class="m-0 mt-3 text-sm text-mute">Mostrando ${nf(d.rows.length)} de ${nf(d.total)}. Escreva mais do código para achar o seu.</p>` : ""}` : TW.empty("Nenhum envio com este código. Confira o código ou o 1Z.")}</section>`;
      box.onclick = e => { let b = e.target.closest("[data-vai]"); if (b) { foco = b.dataset.c.toUpperCase(); const [a, m] = b.dataset.vai.split(","); return irPara(a, m); } b = e.target.closest("[data-ee]"); if (b) editar(d.rows.find(x => x.id === +b.dataset.ee)); }; }
    const val = n => ($("#" + n) || {}).value;
    const supSel = async (name, cur) => { const fs = await J("/api/envios/fornecedores"); return `<select name="${name}" id="${name}"><option value="">—</option>${fs.map(s => `<option ${s.fornecedor === cur ? "selected" : ""}>${esc(s.fornecedor)}</option>`).join("")}</select>`; };
    const gravou = async () => { dlg.close(); await recarregar(); await pintar(); };
    const editar = async r => { const s = ST[r.status] || [r.status];
      dlg.innerHTML = `<div class="dh"><div><h2>${esc(r.perfect_code)} <span class="badge">${esc(s[0])}</span></h2><p>${esc(r.description || "")}</p></div><div><button class="btn ghost" data-close>Fechar</button></div></div>
        <div class="fgrid"><label>Status<select id="es">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${k === r.status ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label><label>Fornecedor${await supSel("ef2", r.supplier)}</label><label>Nº da SC<input id="esc" value="${esc(r.sc_number || "")}"></label>
        <label>Aplicação<input id="eap" value="${esc(r.application || "")}"></label><label>Lado<select id="esd"><option value="">—</option>${Object.entries({ direito: "Direito (LD)", esquerdo: "Esquerdo (LE)", ambos: "Ambos (LD/LE)" }).map(([k, l]) => `<option value="${k}" ${r.side === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label>Comprada em<input type="date" id="ebo" value="${esc(r.bought_at || "")}"></label><label>Recebida em<input type="date" id="ere" value="${esc(r.received_at || "")}"></label><label>Enviada em<input type="date" id="esh" value="${esc(r.shipped_at || "")}"></label>
        <label>Rastreio<input id="etr" value="${esc(r.tracking || "")}"></label><label>Observações<input id="eno" value="${esc(r.notes || "")}"></label></div><p id="dmsg" class="imp-msg"></p>
        <div class="acts"><button class="btn" id="dok">Salvar</button><button class="btn ghost" id="ddel">Excluir</button><button class="btn ghost" data-close>Cancelar</button></div>`;
      $("#dok").onclick = async () => { try { await put("/api/shipments/" + r.id, { status: val("es"), supplier: val("ef2"), sc_number: val("esc"), application: val("eap"), side: val("esd"), bought_at: val("ebo"), received_at: val("ere"), shipped_at: val("esh"), tracking: val("etr"), notes: val("eno") }); await gravou(); } catch (er) { $("#dmsg").textContent = er.message; } };
      $("#ddel").onclick = async () => { const nome = [r.perfect_code, r.supplier, r.sc_number && "SC " + r.sc_number].filter(Boolean).join(", ");
        if (!await TW.confirmar({ titulo: "Excluir este envio?", texto: nome, nota: "Não dá para desfazer: o envio sai do controle (a amostra e o desenvolvimento continuam).", botao: "Excluir", perigo: true })) return;
        try { await J("/api/shipments/" + r.id, { method: "DELETE" }); TW.toast(`Envio ${nome} excluído.`); await gravou(); } catch (er) { TW.erro(er); } }; dlg.showModal(); };
    const novoEnvio = async () => {
      dlg.innerHTML = `<div class="dh"><div><h2>Incluir amostra sem pedido na Compra</h2></div><div><button class="btn ghost" data-close>Fechar</button></div></div><div class="fgrid"><label>Código PERFECT<input id="nc" placeholder="ex.: AMD0170"></label><label>Fornecedor${await supSel("nf", B && B.forn)}</label><label>Nº da SC<input id="nsc"></label><label>Aplicação<input id="nap"></label><label>Observações<input id="nno"></label></div>
        <p id="dmsg" class="imp-msg"></p><div class="acts"><button class="btn" id="dok">Incluir</button><button class="btn ghost" data-close>Cancelar</button></div>`;
      $("#dok").onclick = async () => { try { await post("/api/shipments", { perfect_code: val("nc"), supplier: val("nf"), sc_number: val("nsc"), application: val("nap"), notes: val("nno") }); B = null; await gravou(); } catch (e) { $("#dmsg").textContent = e.message; $("#dmsg").className = "imp-msg err"; } }; dlg.showModal(); };

    /* ===================== Montar lote ===================== */
    let B = null;          /* estado do lote em montagem */
    const novoLote = (forn, base) => {
      const its = {}; M.itens.forEach(i => its[i.sid] = { ...i });
      B = { forn, its, sel: new Set(), caixas: [{ c: M.caixa[0], l: M.caixa[1], a: M.caixa[2], ped: "" }], ano: M.ano, mes: M.mes, parte: "", corpos: {}, id: null, D: null };
      if (base) {          /* refazer um lote gerado: os mesmos itens, pedidos, caixas e textos */
        const d = base.dados || {}; let fora = 0;
        (d.itens || []).forEach(x => { if (!its[x.sid]) { fora++; return; } Object.assign(its[x.sid], { valor: x.valor, liq: x.liq, bruto: x.bruto, qtd: x.qtd, amostra: x.amostra, marca: x.marca, pedido: x.pedido }); B.sel.add(x.sid); });
        B.caixas = (d.caixas || []).map(c => ({ c: c.c, l: c.l, a: c.a, ped: (c.pedidos || []).join(", ") })); if (!B.caixas.length) B.caixas = [{ c: M.caixa[0], l: M.caixa[1], a: M.caixa[2], ped: "" }];
        Object.assign(B, { ano: base.ano, mes: base.mes, parte: String(base.parte), corpos: d.corpos || {}, id: base.id, moveu: true });
        if (fora) TW.toast(`${fora} amostra(s) do lote já não estão prontas para o envio e ficaram de fora.`, { tom: "aviso" });
      } else {
        M.itens.filter(i => i.sup === forn && !i.lote).forEach(i => B.sel.add(i.sid)); dividir(); }
    };
    const marcados = () => [...B.sel].map(s => B.its[s]).filter(Boolean);
    const dividir = () => { const tot = [];
      marcados().sort((a, b) => b.valor * b.qtd - a.valor * a.qtd).forEach(it => { const v = it.valor * it.qtd, k = tot.findIndex(t => t + v <= M.limite + 1e-9);
        if (k < 0) { tot.push(v); it.pedido = tot.length; } else { tot[k] += v; it.pedido = k + 1; } });
      if (B.caixas.length === 1) B.caixas[0].ped = ""; };
    const compactar = () => { const ps = [...new Set(marcados().map(i => i.pedido || 1))].sort((a, b) => a - b), m = Object.fromEntries(ps.map((p, i) => [p, i + 1]));
      marcados().forEach(i => i.pedido = m[i.pedido || 1]); return ps.length; };
    const pedidos = () => { const n = compactar(); return Array.from({ length: n }, (_, k) => marcados().filter(i => i.pedido === k + 1)); };
    const pedCaixa = (cx, n) => { const lst = String(cx.ped || "").split(/[^0-9]+/).map(Number).filter(p => p >= 1 && p <= n); return lst; };
    const caixasCalc = () => { const P = pedidos(), n = P.length, out = B.caixas.map(c => ({ ...c, pedidos: pedCaixa(c, n) }));
      const sem = Array.from({ length: n }, (_, k) => k + 1).filter(p => !out.some(c => c.pedidos.includes(p))); if (out[0]) out[0].pedidos = [...new Set([...out[0].pedidos, ...sem])].sort((a, b) => a - b);
      return out.map(c => { const its = c.pedidos.flatMap(p => P[p - 1] || []); return { ...c, liq: its.reduce((a, i) => a + i.liq * i.qtd, 0), bruto: its.reduce((a, i) => a + bru(i) * i.qtd, 0) + (its.length ? M.contencao : 0) }; }); };
    const bru = i => i.bruto || (i.liq ? i.liq + 0.5 : 0);   /* sem bruto: líquido + 0,5 kg (envios.BRUTO_PADRAO) */
    const faltas = () => { const f = [], P = pedidos();
      marcados().forEach(i => { if (!(i.valor > 0)) f.push(`valor de ${i.code}`); if (!(i.liq > 0)) f.push(`peso líquido de ${i.code}`); });
      caixasCalc().forEach((c, k) => { if (c.pedidos.length && !(c.c > 0 && c.l > 0 && c.a > 0)) f.push(`medidas da caixa ${k + 1}`); });
      const fo = M.fornecedores.find(x => x.fornecedor === B.forn); if (fo && !fo.contatos.length) f.push(`contato do fornecedor ${B.forn}`);
      const semCod = marcados().filter(i => !i.amostra).map(i => i.code);
      return { bloqueia: f, avisos: [...(semCod.length ? [`${semCod.join(", ")} sem código da amostra (a SAMPLES sai com a célula vazia)`] : []),
        ...P.map((p, k) => p.reduce((a, i) => a + i.valor * i.qtd, 0) > M.limite ? `O pedido ${k + 1} passa de US$ 1.000` : "").filter(Boolean)] }; };

    function montarView(box) {
      const fs = M.fornecedores.map(f => f.fornecedor), cnt = f => M.itens.filter(i => i.sup === f).length, sem = M.itens.filter(i => !fs.includes(i.sup)).length;
      if (!B || !B.its) novoLote(fs.find(f => cnt(f)) || fs[0]);
      const ag = M.aguardando, us = M.dolar;
      box.innerHTML = `<details class="ea-esp"><summary><span class="n">${nf(ag.length)}</span><b>Aguardando aprovação</b><span class="de">fora do lote até o projeto ser aprovado</span><span class="ver">Ver</span></summary>
        ${ag.length ? `<ul>${ag.map(x => `<li><span>${PSD.fcod(null, x.code)}</span><span title="${esc(x.apl)}">${esc(x.apl || "–")}</span>${x.etapa ? `<a href="/amostras?q=${encodeURIComponent(x.code)}" title="Abrir na Compra de amostras">${badge(FALTA[x.etapa] || x.etapa, "slate")}</a>`
          : `<select data-libera="${x.sid}" aria-label="Levar ${esc(x.code)} para o envio" title="Sem pedido na Compra: leve direto para o envio"><option value="">Levar para…</option>${fs.map(f => `<option>${esc(f)}</option>`).join("")}</select>`}</li>`).join("")}</ul>` : `<p class="m-0 px-4 pb-4 text-sm text-mute">Nenhuma amostra esperando.</p>`}</details>
      <div class="psd-eco-rap">
        <div class="flex min-w-0 flex-col gap-5">
          <section class="psd-eco-card p-5"><h3>Amostras do lote <button type="button" class="psd-link ml-auto text-sm" data-novo>${ico("plus", "sm")}Incluir amostra</button></h3>
            <div class="flex flex-wrap gap-2" role="group" aria-label="Fornecedor do lote">${fs.map(f => chip(`data-forn="${esc(f)}"`, esc(f), B.forn === f, cnt(f))).join("")}${sem ? `<span class="psd-eco-dica">${ico("info", "sm")}${nf(sem)} sem fornecedor: aparecem no fim da lista para incluir neste lote</span>` : ""}</div>
            <p class="ea-dol">${us ? `<span>Dólar do dia</span><b>R$ ${nf(us.venda, 4)}</b><span>Banco Central, venda, ${dmy(us.data)}</span>` : `<span>${ico("triangle-alert", "sm")} Sem a cotação do dólar agora: confira os valores à mão.</span>`}</p><div id="vitens"></div></section>
          <section class="psd-eco-card p-5"><h3>Pedidos <span class="psd-eco-desc text-sm">até US$ 1.000 cada; mude o pedido do item na lista</span><button type="button" class="psd-link ml-auto text-sm" data-redividir>${ico("rotate-ccw", "sm")}Dividir de novo</button></h3><div id="vped"></div></section>
          <section class="psd-eco-card p-5"><h3>Caixas <span class="psd-eco-desc text-sm">contenção de ${nf(M.contencao, 1)} kg por caixa no peso bruto</span></h3><div id="vcx"></div></section>
        </div>
        <aside class="psd-eco-saida" aria-label="O que vai sair"><div class="psd-eco-card" id="vsai"></div></aside></div>`;
      pintarTudo(); destino();
      box.onclick = e => { const t = e.target;
        const fb = t.closest("[data-forn]"); if (fb) { if (fb.dataset.forn !== B.forn) { novoLote(fb.dataset.forn); montarView(box); } return; }
        if (t.closest("[data-redividir]")) { B.moveu = false; dividir(); pintarTudo(false); return; }
        if (t.closest("[data-maiscx]")) { const u = B.caixas[B.caixas.length - 1]; B.caixas.push({ c: u.c, l: u.l, a: u.a, ped: "" }); pintarCaixas(); pintarResumo(); return; }
        const rc = t.closest("[data-tiracx]"); if (rc) { B.caixas.splice(+rc.dataset.tiracx, 1); pintarCaixas(); pintarResumo(); return; }
        if (t.closest("[data-novo]")) return novoEnvio();
        if (t.closest("[data-gerar]")) return gerar();
        if (t.closest("[data-novolote]")) { novoLote(B.forn); montarView(box); topo(); return; } };
      box.oninput = e => { const t = e.target;
        if (t.dataset.k) { const it = B.its[t.dataset.sid], k = t.dataset.k; it[k] = ["valor", "liq", "bruto", "qtd"].includes(k) ? (k === "qtd" ? Math.max(1, Math.round(num(t.value))) : num(t.value)) : t.value.trim();
          if (k === "valor" && !B.moveu && B.sel.has(it.sid)) dividir();   /* sem item movido à mão, o valor novo refaz a divisão */
          if (k === "liq") { const b = $(`[data-sid="${it.sid}"][data-k="bruto"]`); if (b) b.placeholder = it.liq ? dec(it.liq + 0.5) : ""; }
          pintarPedidos(); pintarCaixas(true); pintarResumo(); }
        if (t.dataset.cx != null) { B.caixas[+t.dataset.cx][t.dataset.f] = t.dataset.f === "ped" ? t.value : num(t.value); pintarCaixas(true); pintarResumo(); } };
      box.onchange = e => { const t = e.target;
        if (t.dataset.selsid) { const s = +t.dataset.selsid; t.checked ? B.sel.add(s) : B.sel.delete(s); dividir(); pintarTudo(false); }
        if (t.hasAttribute("data-seltudo")) { const vis = $$("[data-selsid]", box).filter(c => !c.dataset.fora); vis.forEach(c => { c.checked = t.checked; t.checked ? B.sel.add(+c.dataset.selsid) : B.sel.delete(+c.dataset.selsid); }); dividir(); pintarTudo(false); }
        if (t.dataset.mover) { B.moveu = true; B.its[t.dataset.mover].pedido = +t.value; if (B.caixas.length === 1) B.caixas[0].ped = ""; pintarPedidos(); pintarCaixas(); pintarResumo(); }
        if (t.dataset.libera && t.value) { post("/api/envios/liberar", { sid: t.dataset.libera, fornecedor: t.value }).then(async () => { TW.toast(`Amostra no lote da ${t.value}.`); B = null; await recarregar(); await pintar(); }).catch(TW.erro); return; }
        if (t.name === "mes" || t.name === "parte") { B[t.name] = t.value; if (t.name !== "parte") B.parte = ""; destino(); } };
    }
    const pintarTudo = (itens = true) => { if (itens) pintarItens(); else marcarLinhas(); pintarPedidos(); pintarCaixas(); pintarResumo(); };
    const marcarLinhas = () => $$("[data-selsid]").forEach(c => { c.checked = B.sel.has(+c.dataset.selsid); const tr = c.closest("tr"); if (tr) tr.classList.toggle("psd-marcada", c.checked); });
    function pintarItens() {
      const fs = M.fornecedores.map(f => f.fornecedor), meus = M.itens.filter(i => i.sup === B.forn), sem = M.itens.filter(i => !fs.includes(i.sup));
      const inp = (it, k, extra = "") => `<input data-sid="${it.sid}" data-k="${k}" value="${esc(k === "amostra" || k === "marca" ? B.its[it.sid][k] || "" : dec(B.its[it.sid][k]))}" inputmode="${k === "amostra" || k === "marca" ? "text" : "decimal"}" aria-label="${k} de ${esc(it.code)}" ${extra}>`;
      const linha = i => { const it = B.its[i.sid], on = B.sel.has(i.sid);
        return `<tr class="${on ? "psd-marcada" : ""}"><td><input type="checkbox" data-selsid="${i.sid}" ${on ? "checked" : ""} aria-label="Incluir ${esc(i.code)}"></td>
          <td class="whitespace-nowrap">${PSD.fcod(null, i.code)}<small class="block text-xs text-mute">SC ${esc(i.sc || "–")}${i.order_id ? ` <a class="text-blue-600" href="/amostras?tab=pedidos&q=${encodeURIComponent(i.code)}" title="Ver o pedido na Compra de amostras">↗</a>` : ""}</small><span class="block" data-dw="${esc(i.code)}" data-dwk="projeto"></span>${i.lote && i.lote.id !== B.id ? `<small class="block text-xs text-amber-700" title="Já está no lote ${esc(i.lote.rotulo)}, gerado e ainda não enviado">já em lote gerado</small>` : ""}</td>
          <td><span class="block max-w-[9rem] truncate" title="${esc(i.apl)}">${esc(i.apl || "–")}</span><small class="flex items-center gap-1.5 text-xs text-mute">${i.lado ? badge(i.lado, "slate") : ""}<span class="max-w-[7rem] truncate" title="${esc(i.desc)}">${esc(i.desc)}</span></small></td>
          <td>${inp(i, "valor")}${i.pago ? `<small class="block text-right text-xs text-mute whitespace-nowrap">pago R$ ${nf(i.pago, 2)}</small>` : ""}</td><td>${inp(i, "liq")}${i.do_cadastro && it.liq === i.liq ? '<small class="block text-right text-xs text-mute">do cadastro</small>' : ""}</td><td>${inp(i, "bruto")}</td>
          <td><span class="flex flex-col gap-1">${inp(i, "amostra", 'placeholder="cód. amostra"')}${inp(i, "marca", 'placeholder="marca"')}</span></td></tr>`; };
      const todos = meus.length && meus.every(i => B.sel.has(i.sid));
      $("#vitens").innerHTML = !meus.length && !sem.length ? TW.empty(`Nenhuma amostra da ${esc(B.forn)} pronta. Na Compra de amostras, marque as que estão em «Aprovado» e escolha «Levar para o envio».`) : `<div class="psd-eco-tw"><table class="psd-env-tab">
        <thead><tr><th><input type="checkbox" data-seltudo ${todos ? "checked" : ""} aria-label="Marcar todos da ${esc(B.forn)}"></th><th>Código, SC e projeto</th><th>Aplicação</th><th class="text-right">Valor (US$)</th><th class="text-right">Líq. (kg)</th><th class="text-right">Bruto (kg)</th><th>Amostra e marca</th></tr></thead>
        <tbody>${meus.map(linha).join("")}${sem.length ? `<tr class="grp"><td colspan="7">Sem fornecedor: marque para enviar à ${esc(B.forn)}</td></tr>${sem.map(i => linha(i).replace("data-selsid", 'data-fora="1" data-selsid')).join("")}` : ""}</tbody></table></div>`;
      dwFill($("#vitens"));
    }
    function pintarPedidos() {
      const P = pedidos(), n = P.length;
      $("#vped").innerHTML = !n ? `<p class="m-0 text-sm text-mute">Marque as amostras do lote.</p>` : `<div class="psd-env-peds">${P.map((its, k) => { const t = its.reduce((a, i) => a + i.valor * i.qtd, 0), pc = Math.min(100, 100 * t / M.limite);
        return `<div class="psd-env-ped"><div class="cab"><b>Pedido ${k + 1}</b><span class="v">${usd(t)} <small>de ${nf(M.limite)}</small></span></div>
          <div class="psd-env-lim ${t > M.limite ? "passa" : t > 0.9 * M.limite ? "perto" : ""}" role="meter" aria-valuenow="${Math.round(t)}" aria-valuemin="0" aria-valuemax="${M.limite}" aria-label="Valor do pedido ${k + 1}"><i style="width:${pc}%"></i></div>
          <div class="lr"><span>${its.length} ${its.length === 1 ? "item" : "itens"}, ${kg(its.reduce((a, i) => a + i.liq * i.qtd, 0))}</span><span>${t > M.limite ? '<b class="text-red-600">passa do limite</b>' : "faltam " + usd(M.limite - t)}</span></div>
          <ul>${its.map(i => `<li><span><b>${esc(i.code)}</b> <span class="text-mute tabular-nums">${usd(i.valor * i.qtd)}</span></span><select data-mover="${i.sid}" aria-label="Pedido do ${esc(i.code)}">${Array.from({ length: n + 1 }, (_, p) => `<option value="${p + 1}" ${p + 1 === k + 1 ? "selected" : ""}>${p === n ? "Novo pedido" : "Pedido " + (p + 1)}</option>`).join("")}</select></li>`).join("")}</ul></div>`; }).join("")}</div>`;
    }
    function pintarCaixas(soPesos) {
      const C = caixasCalc();
      if (soPesos && $("#vcx .psd-env-cx")) { C.forEach((c, k) => { const s = $(`#vcx [data-peso="${k}"]`); if (s) s.textContent = `${kg(c.liq)} / ${kg(c.bruto)}`; const p = $(`#vcx [data-peds="${k}"]`); if (p) p.textContent = c.pedidos.join(", ") || "–"; }); return; }
      $("#vcx").innerHTML = `<div class="psd-env-cx"><span class="h">Caixa</span><span class="h">Compr. (cm)</span><span class="h">Largura (cm)</span><span class="h">Altura (cm)</span><span class="h">Pedidos</span><span class="h">Peso líq. / bruto</span><span></span>
        ${C.map((c, k) => `<b>${k + 1}</b>${["c", "l", "a"].map(f => `<input data-cx="${k}" data-f="${f}" value="${dec(c[f])}" inputmode="decimal" aria-label="Medida ${f} da caixa ${k + 1}">`).join("")}
          <span>${B.caixas.length > 1 ? `<input data-cx="${k}" data-f="ped" value="${esc(B.caixas[k].ped || "")}" placeholder="${k ? "ex.: 3" : "o resto"}" aria-label="Pedidos da caixa ${k + 1}"><small class="block text-xs text-mute" data-peds="${k}">${c.pedidos.join(", ") || "–"}</small>` : `<span data-peds="${k}">${c.pedidos.join(", ") || "–"}</span>`}</span>
          <span class="tabular-nums" data-peso="${k}">${kg(c.liq)} / ${kg(c.bruto)}</span>${B.caixas.length > 1 ? `<button type="button" class="psd-eco-ib" data-tiracx="${k}" aria-label="Tirar a caixa ${k + 1}">${ico("x", "sm")}</button>` : "<span></span>"}`).join("")}</div>
        <button type="button" class="psd-btn mt-3" data-maiscx>${ico("plus", "sm")}Caixa</button>`;
    }
    function pintarResumo() {
      const s = $("#vsai"); if (!s) return; const P = pedidos(), its = marcados(), C = caixasCalc().filter(c => c.pedidos.length), v = its.reduce((a, i) => a + i.valor * i.qtd, 0), D = B.D, fa = faltas();
      s.innerHTML = `<h3>${B.id ? "Refazer o lote" : "Lote"} ${esc(B.forn)}, ${MESES[B.mes - 1].toLowerCase()} de ${B.ano}${D && D.parte > 1 ? `, parte ${D.parte}` : ""}</h3>
        <p class="m-0 text-sm text-mute">${nf(its.length)} ${its.length === 1 ? "item" : "itens"}, ${nf(P.length)} ${P.length === 1 ? "pedido" : "pedidos"}, ${nf(C.length)} ${C.length === 1 ? "caixa" : "caixas"}, <b class="text-ink tabular-nums">${usd(v)}</b></p>
        <div class="psd-env-mp mt-3"><label><span class="rot">Mês</span><select name="mes">${MESES.map((m, k) => `<option value="${k + 1}" ${k + 1 === +B.mes ? "selected" : ""}>${m}</option>`).join("")}</select></label><label><span class="rot">Parte</span><input name="parte" value="${esc(B.parte || (D ? D.parte : ""))}" inputmode="numeric"></label></div>
        <h3 class="mt">O que vai para a pasta</h3>${D ? `<div class="psd-eco-cam">${ico("folder", "sm")}<span>${esc(D.pasta)}</span></div>
        ${Object.values(D.nomes).map(n => `<div class="psd-eco-arq"><span class="ex xlsx">XLSX</span><span class="nm">${esc(n.replace(/\.xlsx$/, ""))}</span></div>`).join("")}
        <div class="psd-eco-arq"><span class="ex psd-env-pasta">PASTA</span><span class="nm">Arquivos e PROJETOS<small>criadas vazias</small></span></div>` : `<p class="text-sm text-mute">${ico("loader-circle", "sm psd-gira")} conferindo a pasta…</p>`}
        <div class="psd-eco-fim mt-4"><div class="psd-eco-bts"><button type="button" class="psd-btn prim" data-gerar ${!its.length || fa.bloqueia.length ? "disabled" : ""}>${ico("file-spreadsheet", "sm")}${B.id ? "Refazer o lote (REV seguinte)" : "Gerar lote"}</button>${B.id ? `<button type="button" class="psd-link text-sm" data-novolote>Começar outro lote</button>` : ""}</div><span class="psd-eco-dica">Depois de gerado, o lote aparece na aba do mês em «Cotar o frete».</span>
          ${fa.bloqueia.length ? `<span class="psd-eco-falta">${ico("triangle-alert", "sm")}Falta: ${esc(fa.bloqueia.join("; "))}</span>` : ""}
          ${fa.avisos.map(a => `<span class="psd-eco-dica a">${ico("info", "sm")}<span>${esc(a)}</span></span>`).join("")}</div>`;
    }
    let seqD = 0;
    async function destino() { const meu = ++seqD;
      try { const D = await J("/api/envios/destino?" + qs({ fornecedor: B.forn, ano: B.ano, mes: B.mes, parte: B.parte, id: B.id || "" })); if (meu === seqD) { B.D = D; pintarResumo(); } }
      catch (e) { if (meu === seqD) { B.D = null; pintarResumo(); TW.erro(e); } } }
    async function gerar() {
      const btn = $("[data-gerar]"); if (btn) { btn.disabled = true; btn.innerHTML = `${ico("loader-circle", "sm psd-gira")}Gravando na pasta…`; }
      const P = pedidos(), C = caixasCalc().filter(c => c.pedidos.length);
      try {
        const L = await post("/api/envios/lotes", { id: B.id, fornecedor: B.forn, ano: B.ano, mes: B.mes, parte: B.parte || (B.D && B.D.parte), corpos: B.corpos,
          itens: P.flat().map(i => ({ sid: i.sid, code: i.code, envio: i.envio, desc: i.desc, apl: i.apl, veiculo: i.veiculo, side: i.side, lado: i.lado, lado_en: i.lado_en, amostra: i.amostra, marca: i.marca, sc: i.sc, qtd: i.qtd, valor: i.valor, liq: i.liq, bruto: i.bruto, pedido: i.pedido })),
          caixas: C.map(c => ({ c: c.c, l: c.l, a: c.a, pedidos: c.pedidos })) });
        B = null; M = null; await irPara(L.ano, L.mes); if (L.ano === Y.ano) { await carregar(); await pintar(); }
        TW.toast(L.aviso || "As 3 planilhas estão na pasta. Agora mande a cotação do frete.", { titulo: `Lote ${L.rotulo} gerado`, tom: L.aviso ? "aviso" : "ok" });
      } catch (e) { TW.erro(e); pintarResumo(); }
    }

    box.innerHTML = TW.carregando("Carregando os envios…");
    try { await carregar(); } catch (e) { return fail(e); }
    await pintar();
    /* recibos do G:, e-mails lidos e API da UPS: ao abrir a tela, sem segurar o desenho */
    post("/api/envios/atualizar", {}).then(async r => { if (!r.novos && !r.mudou) return; await recarregar(); if (vista() !== "montar") await pintar(); else topo(); if (r.novos) TW.toast(`${pl(r.novos, "recibo da UPS lido", "recibos da UPS lidos")} na pasta.`); }).catch(() => { });
  }
  PSD.tela("envio", () => envioPage().catch(fail));
})();
