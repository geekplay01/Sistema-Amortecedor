/* Desenhos › Projeto PERFECT › ficha do projeto (update 43): a página de leitura de um projeto, só no app, com composição própria (DESIGN §6.4r).
   Abre em /desenhos?kind=projeto&ficha=<id> (desenhos.js chama PSD.ficha). Tudo vem de /api/projetos/<id>?ficha=1; quem edita é a bancada (projetos.js).
   1 amortecedor em escala (LMIN a LMAX) · 2 desenho e medidas ligados · 3 damping force (Pf acima do zero, Py abaixo) · 4 fotos · 5 revisões, cross e validações. */
(function () {
  const { $, esc, J } = PSD;
  const { nf, badge, notice, empty, ico, dmy, erro } = window.PSDTW;
  const API = "/api/projetos", parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) ? n : null; };
  const ehNum = v => /^[\d.,]+$/.test(String(v || "").trim());
  const rev = r => "REV." + String(r).padStart(2, "0"), vel = v => v.toFixed(3).replace(".", ",");
  const abre = r => `/desenhos?kind=projeto&${r.status === "rascunho" ? "p" : "ficha"}=${r.id}`;
  const VST = { andamento: ["Em andamento", "amber"], aprovada: ["Aprovada", "green"], reprovada: ["Reprovada", "red"] };

  /* ---------- 1 · o amortecedor em escala: o corpo fica parado e a haste anda de LMIN a LMAX; sem essas duas medidas, não aparece ---------- */
  function escala(p) {
    const m = (...ns) => { const l = p.dados.linhas.find(x => ns.some(n => x.nome.toUpperCase().startsWith(n)) && num(x.valor)); return l ? num(l.valor) : null; };
    const lmax = m("LMAX"), lmin = m("LMIN"); if (!lmax || !lmin || lmax <= lmin) return null;
    const fam = p.family || "", fim = Math.ceil(lmax / 20 + .9) * 20, E = Math.min(1.78, 1030 / fim), X0 = 40, Y = 94;
    const corpo = Math.min(m("BODY DISTANCE", "BODY LENGTH") || lmin * .92, lmin - 6), dc = Math.min(m("BODY DIAMETER") || 50, 70), dh = Math.min(m("ROD DIAMETER") || 20, dc * .6);
    const rosca = Math.min(m("THREAD LENGTH", "THREAD DISTANCE") || 30, lmin - corpo + 20), prato = m("SPRING SEAT POSITION", "SPRING SEAT DISTANCE", "SPRING SEAT LENGTH"), olhal = /^(CONVENCIONAL|SEMI-ESTRUTURAL)$/.test(fam);
    const x = v => X0 + v * E, r = (a, b, h, cls, rx) => `<rect class="${cls}" x="${x(a)}" y="${Y - h * E / 2}" width="${Math.max(0, b - a) * E}" height="${h * E}" rx="${rx || 0}"/>`;
    const t = (v, s, y, a, cls) => `<text class="${cls}" x="${x(v)}" y="${y}" text-anchor="${a}">${s}</text>`;
    let regua = ""; for (let v = 0; v <= fim; v += 20) regua += `<path class="re" d="M${x(v)} 170v${v % 100 ? 5 : 10}"/>` + (v % 100 || v > fim - 40 ? "" : t(v, v, 196, "middle", "n"));
    const desenha = L => `<path class="re" d="M${x(0)} 170H${x(fim)}"/>${regua}${t(fim, "mm", 196, "end", "n")}
      ${r(lmin, lmax, 74, "curso")}<path class="lim" d="M${x(lmin)} 12V170M${x(lmax)} 12V170"/>
      ${t((lmin + lmax) / 2, `curso ${nf(lmax - lmin)}`, 20, "middle", "c")}${t(lmin - 5, `fechado ${nf(lmin)}`, 20, "end", "q")}${t(lmax + 5, nf(lmax), 20, "start", "q")}
      ${r(L - rosca, L, dh * .65, "rosca")}${r(corpo - 10, L - rosca, dh, "haste")}
      ${prato && prato < corpo ? `<path class="prato" d="M${x(prato - 4)} ${Y + (dc / 2 + 13) * E}L${x(prato + 2)} ${Y - dc / 2 * E}L${x(prato + 14)} ${Y - (dc / 2 + 14) * E}"/>` : ""}
      ${r(olhal ? 16 : 0, corpo, dc, "corpo", 5)}${r(corpo - 12, corpo, dc + 8, "corpo", 3)}
      ${fam === "ESTRUTURAL" ? `<path class="corpo" d="M${x(6)} ${Y - (dc / 2 - .5) * E}h${108 * E}l${-8 * E} ${-8 * E}h${-92 * E}z"/>` : ""}
      ${olhal ? `<circle class="corpo" cx="${x(0)}" cy="${Y}" r="${20 * E}"/><circle class="furo" cx="${x(0)}" cy="${Y}" r="${8 * E}"/>` : ""}
      <path class="eixo" d="M${x(0)} ${Y}H${x(L + 8)}"/>`;
    return { lmin, lmax, desenha };
  }

  /* curva suave que não passa do valor entre dois pontos (monótona) */
  function curva(p) {
    if (p.length < 2) return p.length ? `M${p[0]}` : "";
    const n = p.length, s = [], m = []; let d = `M${p[0]}`;
    for (let i = 0; i < n - 1; i++) s.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
    m[0] = s[0]; m[n - 1] = s[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]);
    for (let i = 0; i < n - 1; i++) { const h = (p[i + 1][0] - p[i][0]) / 3; d += `C${p[i][0] + h} ${p[i][1] + m[i] * h} ${p[i + 1][0] - h} ${p[i + 1][1] - m[i + 1] * h} ${p[i + 1]}`; }
    return d;
  }

  function pagina(el, p) {
    const f = p.ficha, c = p.dados.cab, L = p.dados.linhas, fotos = p.dados.fotos, dm = p.dados.damping, ok = x => x && x !== "-";
    const img = (n, v) => `${API}/${p.id}/img/${n}.png?tela=1&u=${v ?? (p.img_ver[n] || 0)}`, des = ["desenho_editado", "desenho_limpo", "desenho"].find(k => p.imagens[k]);
    const esq = escala(p), V = f.velocidades, val = { pf: dm.pf.map(num), py: dm.py.map(x => num(x) == null ? null : Math.abs(num(x))) }, temD = [...val.pf, ...val.py].some(Boolean), ens = p.imagens.foto_damping;
    const temFx = [...f.faixa.pf, ...f.faixa.py].some(Boolean), forn = f.fornecedor, rasc = f.revisoes.find(r => r.status === "rascunho"), noDes = L.filter(l => l.pos).length;
    const anos = [...new Set([c.ano_de, c.ano_ate].filter(Boolean))].join(" a ");
    const lugar = [c.description, p.family && p.family.charAt(0) + p.family.slice(1).toLowerCase().replace("interferencia", "interferência"), c.sistema === "OIL" ? "óleo" : "gás", c.peso && `${c.peso} kg`].filter(ok).join(", ");
    const baixar = t => p[t] ? `<a class="fic-b" href="${API}/${p.id}/arquivo/${t}" download>${ico("download", "sm")}${t === "pdf" ? "PDF" : "Excel"}</a>` : "";
    el.innerHTML = `<article class="psd-fic">
      <a class="psd-vvolta" href="/desenhos?kind=projeto">${ico("chevron-right", "sm")}<span>Voltar aos projetos</span></a>
      <header class="fic-topo"><div class="fic-l1"><div><h3>${esc(p.code)}</h3><p class="car">${esc([c.vehicle, c.model].filter(ok).join(" ") || "Sem veículo")}${anos ? `, ${esc(anos)}` : ""}</p><p>${esc(lugar)}</p>
            <p>Amostra de referência: ${esc([p.origem, p.referencia].filter(Boolean).join(" "))}. ${rev(p.revisao)}${p.gerado_em ? `, gerado em ${dmy(p.gerado_em)}` : ", rascunho"}</p></div>
          <div class="fic-ac">${rasc ? `<a class="fic-b pri" href="${abre(rasc)}">${ico("pencil", "sm")}Continuar a ${rev(rasc.revisao)}</a>` : `<button type="button" class="fic-b pri" data-fnova>${ico("plus", "sm")}Nova revisão</button>`}${baixar("pdf")}${baixar("xlsx")}
            ${(p.destino || {}).caminho && p.status !== "rascunho" ? `<button type="button" class="fic-b" data-fpasta>${ico("folder", "sm")}Abrir a pasta</button>` : ""}<button type="button" class="fic-b" data-fexc>${ico("trash-2", "sm")}Excluir</button></div></div>
        ${esq ? `<div class="fic-curso"><svg viewBox="0 0 1100 206" data-esq role="img" aria-label="Amortecedor em escala: fechado ${esq.lmin} mm, aberto ${esq.lmax} mm"></svg>
          <div class="pe"><span>Fechado</span><input type="range" data-cur min="${esq.lmin}" max="${esq.lmax}" step="1" aria-label="Comprimento do amortecedor, de fechado a aberto, em milímetros"><span>Aberto</span><output data-cout></output></div></div>` : ""}</header>
      <section><h3>Medidas</h3>${L.length ? `<div class="fic-med${des ? "" : " so"}">${des ? `<div class="fic-des"><div class="palco" data-palco><div class="pl" data-pl><img src="${img(des)}" alt="Desenho de referência do ${esc(p.code)}">${L.map((l, i) => l.pos ? `<button type="button" data-i="${i}" style="left:${l.pos[0] * 100}%;top:${l.pos[1] * 100}%" aria-label="Medida ${l.n}, ${esc(l.nome)}: ${esc(l.valor || "sem valor")}">${l.n}</button>` : "").join("")}</div></div>
          <div class="leit" data-leit aria-live="polite"></div></div>` : ""}
          <ol class="fic-lst" data-lst>${L.map((l, i) => `<li><button type="button" data-i="${i}" class="${l.valor ? "" : "sv"}"><i>${l.n}</i><span title="${esc(l.nome)}">${esc(l.nome)}</span><b>${esc(l.valor || "–")}</b></button></li>`).join("")}</ol></div>` : empty("O projeto ainda não tem medidas.")}</section>
      <section><div class="fic-cab"><h3>Damping force</h3>${temD && temFx ? `<label><input type="checkbox" data-fx checked>Faixa aceita do fornecedor</label>` : ""}${temD && forn ? `<label><input type="checkbox" data-forn checked>Fornecedor${forn.supplier ? ` ${esc(forn.supplier)}` : ""}, validação ${rev(forn.revisao || 0)}</label>` : ""}</div>
        ${temD || ens ? `<div class="fic-dmp${temD && ens ? "" : temD ? "" : " so"}">${temD ? `<div><div class="vis" data-vis></div><svg class="graf" data-gr viewBox="0 0 760 430" tabindex="0" role="img" aria-label="Força por velocidade: Pf na extensão, acima do zero, e Py na compressão, abaixo. Setas do teclado leem cada velocidade."></svg></div>` : ""}
          <div>${ens ? `<figure><button type="button" data-amp="e" aria-label="Ampliar a foto do ensaio"><img src="${img("foto_damping")}" alt="Foto do ensaio de damping force"></button><figcaption>Foto do ensaio</figcaption></figure>` : ""}${temD ? `<table data-tb></table>` : ""}</div></div>` : empty("Sem foto nem valores do ensaio neste projeto.")}</section>
      <section><h3>Fotos da amostra</h3>${fotos.length ? `<div class="fic-gal">${fotos.map((x, i) => `<button type="button" data-amp="${i}" aria-label="Ampliar a foto ${i + 1} de ${fotos.length}"><img src="${img(`foto_${x.n}`, `${x.n}_${x.v || 0}`)}" alt="" loading="lazy"><span>${i + 1}</span></button>`).join("")}</div>` : empty("Sem fotos neste projeto.")}</section>
      <section class="fic-fim">${c.notas ? `<div><h3>Observações</h3><p>${esc(c.notas).replace(/\n/g, "<br>")}</p></div>` : ""}
        <div><h3>Revisões</h3><ul>${f.revisoes.map(r => `<li>${r.id === p.id ? `<b>${rev(r.revisao)}</b>` : `<a href="${abre(r)}">${rev(r.revisao)}</a>`}<span>${esc([r.origem, r.referencia].filter(Boolean).join(" "))}</span>${r.id === p.id ? badge("nesta ficha", "blue") : r.status === "rascunho" ? badge("rascunho", "amber") : ""}<em>${dmy(r.gerado_em || r.updated_at)}</em></li>`).join("")}</ul></div>
        <div><h3>Códigos do cross</h3>${p.origens.item.length ? `<ul>${p.origens.item.map(x => `<li><span>${esc(x.marca)}</span><em><b>${esc(x.codigo)}</b></em></li>`).join("")}</ul>` : `<p>Nenhum código cadastrado.</p>`}</div>
        <div><h3>Validação DES</h3>${f.validacoes.length ? `<ul>${f.validacoes.map(v => `<li><a href="/validacao?v=${v.id}">${rev(v.revisao || 0)}</a><span>${esc(v.supplier || "Sem fornecedor")}</span><em>${badge(...(VST[v.status] || [v.status, "slate"]))}</em></li>`).join("")}</ul>` : `<p>Nenhuma validação deste item. <a href="/validacao">Abrir Validação</a></p>`}</div></section>
      <dialog class="fic-amp" aria-label="Foto ampliada"><button type="button" data-ant aria-label="Foto anterior">${ico("chevron-right")}</button><img alt=""><button type="button" data-prox aria-label="Próxima foto">${ico("chevron-right")}</button><button type="button" class="x" data-fecha aria-label="Fechar">${ico("x")}</button><p></p></dialog></article>`;

    /* botões do topo */
    const nv = $("[data-fnova]", el), ps = $("[data-fpasta]", el), post = u => J(`${API}/${p.id}${u}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    if (nv) nv.addEventListener("click", async () => { nv.disabled = true; try { const r = await post("/nova"); location.href = `/desenhos?kind=projeto&p=${r.id}`; } catch (e) { erro(e); nv.disabled = false; } });
    $("[data-fexc]", el).addEventListener("click", async () => { if (await PSD.projetos.excluir(p)) location.href = "/desenhos?kind=projeto"; });
    if (ps) ps.addEventListener("click", async () => { try { await post("/pasta/abrir"); } catch (e) { erro(e); } });

    /* 1 · curso: abre uma vez ao entrar; depois, é da barra */
    if (esq) {
      const svg = $("[data-esq]", el), cur = $("[data-cur]", el), out = $("[data-cout]", el); let q = 0;
      const poe = v => { svg.innerHTML = esq.desenha(v); out.textContent = `${nf(Math.round(v))} mm`; cur.value = v; };
      cur.addEventListener("input", () => { cancelAnimationFrame(q); poe(+cur.value); });
      if (parado || document.hidden) poe(esq.lmax);
      else { poe(esq.lmin); const t0 = performance.now() + 350, anda = t => { if (!svg.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / 1100)); poe(esq.lmin + (esq.lmax - esq.lmin) * (1 - (1 - k) ** 3)); if (k < 1) q = requestAnimationFrame(anda); }; q = requestAnimationFrame(anda); }
    }

    /* 2 · desenho e lista ligados: passar o mouse (ou o foco) lê a medida; clicar aproxima o desenho nela */
    const pl = $("[data-pl]", el), lst = $("[data-lst]", el);
    if (pl) {
      const palco = $("[data-palco]", el), im = pl.querySelector("img"), leit = $("[data-leit]", el); let preso = null;
      const enquadra = () => { const w = palco.clientWidth, h = palco.clientHeight, W = im.naturalWidth, H = im.naturalHeight; if (!w || !W) return;
        const [x0, y0, x1, y1] = f.recorte || [0, 0, 1, 1]; let k = Math.min(w / ((x1 - x0) * W), h / ((y1 - y0) * H)), cx = (x0 + x1) / 2 * W, cy = (y0 + y1) / 2 * H; const l = preso != null && L[preso];
        if (l && l.pos) { k *= 2.1; cx = l.pos[0] * W; cy = l.pos[1] * H; }
        pl.style.width = W + "px"; pl.style.transform = `translate(${w / 2 - cx * k}px,${h / 2 - cy * k}px) scale(${k})`; pl.style.setProperty("--inv", 1 / k); palco.classList.toggle("perto", !!(l && l.pos)); };
      const ler = i => { const k = i ?? preso, l = k != null && L[k]; el.querySelectorAll(".fic-med [data-i]").forEach(b => b.classList.toggle("on", +b.dataset.i === k)); pl.classList.toggle("lendo", !!(l && l.pos)); leit.classList.toggle("vz", !l);
        leit.innerHTML = l ? `<b class="n">${l.n}</b><span>${esc(l.nome)}${l.pos ? "" : "<small>sem número no desenho</small>"}</span><b class="v">${esc(l.valor || "–")}${ehNum(l.valor) ? " <small>mm</small>" : ""}</b>` : `${nf(L.length)} medidas, ${nf(noDes)} no desenho. Clique numa medida para aproximar.`; };
      const prende = i => { preso = preso === i ? null : i; ler(null); enquadra(); };
      for (const z of [pl, lst]) { const alvo = e => e.target.closest("[data-i]"); z.addEventListener("pointerover", e => { const b = alvo(e); if (b) ler(+b.dataset.i); }); z.addEventListener("pointerleave", () => ler(null)); z.addEventListener("focusin", e => { const b = alvo(e); if (b) ler(+b.dataset.i); }); z.addEventListener("focusout", () => ler(null)); }
      lst.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) prende(+b.dataset.i); });
      palco.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) prende(+b.dataset.i); else if (preso != null) prende(preso); });
      if (im.complete && im.naturalWidth) enquadra(); else im.addEventListener("load", enquadra, { once: true });
      new ResizeObserver(enquadra).observe(palco); ler(null);
    }

    /* 3 · damping: Pf (extensão) para cima, Py (compressão) para baixo; mouse ou setas leem cada velocidade */
    const gr = $("[data-gr]", el);
    if (gr) {
      const cfx = $("[data-fx]", el), cfo = $("[data-forn]", el), vis = $("[data-vis]", el), tb = $("[data-tb]", el), G = { l: 58, r: 742, t: 14, b: 392 }; let at = null;
      const fv = forn ? { pf: forn.damping.pf, py: forn.damping.py.map(x => x == null ? null : Math.abs(x)) } : null;
      const alto = g => Math.max(1, ...val[g].map(x => x || 0), ...f.faixa[g].map(x => x ? x[1] : 0), ...(fv ? fv[g].map(x => x || 0) : []));
      const a = alto("pf"), b = alto("py"), passo = [50, 100, 200, 250, 500, 1000, 2000, 5000].find(s => (a + b) / s <= 6) || 10000, hi = Math.ceil(a * 1.05 / passo) * passo, lo = Math.ceil(b * 1.05 / passo) * passo;
      const X = v => G.l + (G.r - G.l) * v / .8, Y = v => G.t + (G.b - G.t) * (hi - v) / (hi + lo), txt = (x, y, s, an, cls = "") => `<text class="gt ${cls}" x="${x}" y="${y}" text-anchor="${an}">${s}</text>`;
      const dentro = (g, i) => { const x = f.faixa[g][i], v = fv && fv[g][i]; return !x || v == null ? null : v >= x[0] && v <= x[1]; }, fxT = (g, i) => f.faixa[g][i] ? `${nf(f.faixa[g][i][0])} a ${nf(f.faixa[g][i][1])}` : "–";
      const pinta = () => { const mfx = cfx && cfx.checked, mfo = cfo && cfo.checked; let h = "";
        for (let v = -lo; v <= hi; v += passo) h += `<path class="${v ? "gl" : "g0"}" d="M${G.l} ${Y(v)}H${G.r}"/>` + txt(G.l - 8, Y(v) + 4, nf(Math.abs(v)), "end");
        V.forEach((v, i) => { h += txt(X(v), G.b + 20, vel(v), "middle", i === at ? "on" : ""); });
        h += txt(G.r, G.b + 36, "velocidade (m/s)", "end") + txt(G.l + 8, G.t + 10, "força (N), extensão", "start") + txt(G.l + 8, G.b - 6, "compressão", "start");
        if (at != null) h += `<path class="mira" d="M${X(V[at])} ${G.t}V${G.b}"/>`;
        for (const [g, s, nome] of [["pf", 1, "Pf"], ["py", -1, "Py"]]) { const pt = k => V.map((v, i) => [i, k(i)]).filter(x => x[1] != null && x[1] !== 0).map(([i, y]) => [X(V[i]), Y(s * y)]), ps2 = pt(i => val[g][i]);
          if (!ps2.length) continue; h += `<g class="${g}">`;
          if (mfx) { const t = pt(i => f.faixa[g][i] && f.faixa[g][i][1]), d = V.map((v, i) => f.faixa[g][i] && [X(v), Y(s * f.faixa[g][i][0])]).filter(Boolean); if (t.length > 1) h += `<path class="fx" d="${curva(t)}L${curva(d.reverse()).slice(1)}Z"/>`; }
          h += `<path class="li" d="${curva(ps2)}"/>` + V.map((v, i) => val[g][i] ? `<circle class="pt" cx="${X(v)}" cy="${Y(s * val[g][i])}" r="${i === at ? 6 : 4}"/>` : "").join("") + `<text class="rot" x="${G.r}" y="${ps2[ps2.length - 1][1] + (s > 0 ? -14 : 24)}" text-anchor="end">${nome}</text></g>`;
          if (mfo) h += V.map((v, i) => fv[g][i] ? `<path class="fo ${dentro(g, i) === false ? "no" : "ok"}" d="M${X(v)} ${Y(s * fv[g][i]) - 7}l7 7l-7 7l-7 -7z"/>` : "").join(""); }
        gr.innerHTML = h; const k = at ?? V.length - 1;
        const le = (g, nome) => `<span class="k ${g}">${nome} <b>${val[g][k] ? nf(val[g][k]) : "–"}</b> N</span>` + (mfo && fv[g][k] ? `<span class="f ${dentro(g, k) === false ? "no" : "ok"}">fornecedor ${nf(fv[g][k])}, ${dentro(g, k) === false ? "fora" : "dentro"}</span>` : mfx && f.faixa[g][k] ? `<span class="f">aceita ${fxT(g, k)}</span>` : "");
        vis.innerHTML = `<span class="m">${vel(V[k])} m/s</span>${le("pf", "Pf")}${le("py", "Py")}`;
        const col = g => i => `<td>${val[g][i] ? nf(val[g][i]) : "–"}</td>${mfx ? `<td class="fa">${fxT(g, i)}</td>` : ""}${mfo ? `<td class="${dentro(g, i) === false ? "no" : "ok"}">${fv[g][i] ? nf(fv[g][i]) : "–"}</td>` : ""}`, cab = n => `<th scope="col">${n} (N)</th>${mfx ? `<th scope="col">aceita</th>` : ""}${mfo ? `<th scope="col">forn.</th>` : ""}`;
        tb.innerHTML = `<thead><tr><th scope="col">m/s</th>${cab("Pf")}${cab("Py")}</tr></thead><tbody>${V.map((v, i) => `<tr class="${i === at ? "on" : ""}"><th scope="row">${vel(v)}</th>${col("pf")(i)}${col("py")(i)}</tr>`).join("")}</tbody>`; };
      const vai = i => { if (i !== at) { at = i; pinta(); } };
      gr.addEventListener("pointermove", e => { const r = gr.getBoundingClientRect(), v = ((e.clientX - r.left) / r.width * 760 - G.l) / (G.r - G.l) * .8; vai(V.reduce((m, x, i) => Math.abs(x - v) < Math.abs(V[m] - v) ? i : m, 0)); });
      gr.addEventListener("pointerleave", () => vai(null)); gr.addEventListener("blur", () => vai(null));
      gr.addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); vai(at == null ? (d > 0 ? 0 : V.length - 1) : Math.max(0, Math.min(V.length - 1, at + d))); });
      [cfx, cfo].forEach(x => x && x.addEventListener("change", pinta)); pinta();
    }

    /* 4 · foto ampliada: setas do teclado, Esc fecha */
    const dlg = $("dialog.fic-amp", el), di = dlg.querySelector("img"), dt = dlg.querySelector("p"), setas = dlg.querySelectorAll("[data-ant],[data-prox]"); let foto = 0;
    const mostra = i => { const e = i === "e"; foto = e ? "e" : (i + fotos.length) % fotos.length; di.src = e ? img("foto_damping") : img(`foto_${fotos[foto].n}`, `${fotos[foto].n}_${fotos[foto].v || 0}`); dt.textContent = e ? "Foto do ensaio" : `Foto ${foto + 1} de ${fotos.length}`; di.alt = dt.textContent;
      setas.forEach(b => { b.style.visibility = e || fotos.length < 2 ? "hidden" : ""; }); };
    el.querySelectorAll("[data-amp]").forEach(x => x.addEventListener("click", () => { mostra(x.dataset.amp === "e" ? "e" : +x.dataset.amp); dlg.showModal(); }));
    const muda = d => { if (foto !== "e") mostra(foto + d); };
    dlg.addEventListener("click", e => { if (e.target.closest("[data-ant]")) muda(-1); else if (e.target.closest("[data-prox]")) muda(1); else if (e.target !== di) dlg.close(); });
    dlg.addEventListener("keydown", e => { if (e.key === "ArrowRight") muda(1); if (e.key === "ArrowLeft") muda(-1); });
  }

  PSD.ficha = async (el, id) => { el.innerHTML = empty("Abrindo a ficha…"); try { pagina(el, await J(`${API}/${id}?ficha=1`)); } catch (e) { el.innerHTML = notice(esc(e.message), "red"); } };
})();
