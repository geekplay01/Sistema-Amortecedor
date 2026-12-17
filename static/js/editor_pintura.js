/* Editor do desenho em tela cheia (update 41 · Q2–Q5), no molde do Paint.NET: ferramentas à esquerda, opções em cima, área escura com o desenho,
   Histórico à direita, Cores embaixo à esquerda e a barra de situação (tamanho, posição, zoom). Edita os pixels da imagem (raster) e devolve um PNG.
   Roda do mouse = zoom no ponto do cursor; espaço + arrastar ou o botão do meio = mover a vista; F11 ou o botão = tela cheia. Só no computador.
   Uso: PSD.pintura.abrir({ src, original, titulo, sub, salvar: blob => Promise }). Hoje só no passo 2 do Projeto PERFECT (a Validação fica com
   o editor simples de editor_desenho.js). */
(function () {
  const ico = (n, c = "") => window.PSDTW.ico(n, c);
  const FERR = [
    ["sel", "square-dashed", "S", "Seleção retangular", "Arraste para selecionar. Delete pinta a área com a cor secundária; «Recortar na seleção» deixa só ela."],
    ["laco", "lasso", "S", "Laço", "Contorne a área à mão. Delete pinta a área com a cor secundária."],
    ["mover", "move", "M", "Mover a seleção", "Arraste a área selecionada; o lugar de onde ela saiu fica com a cor secundária."],
    ["mao", "hand", "H", "Mão", "Arraste para mover a vista (ou segure espaço com qualquer ferramenta)."],
    ["zoom", "zoom-in", "Z", "Zoom", "Clique para aproximar e botão direito para afastar. A roda do mouse aproxima com qualquer ferramenta."],
    ["pincel", "brush", "B", "Pincel", "Arraste para pintar com a cor principal; botão direito pinta com a secundária. Shift: reta."],
    ["lapis", "pencil", "P", "Lápis", "Traço de 1 px, sem suavização, para retoque fino."],
    ["borracha", "eraser", "E", "Borracha", "Pinta de branco."],
    ["balde", "paint-bucket", "F", "Balde", "Clique para preencher a área de mesma cor (botão direito: com a secundária)."],
    ["gota", "pipette", "K", "Conta-gotas", "Clique para pegar a cor (botão direito: para a secundária)."],
    ["texto", "type", "T", "Texto", "Clique, digite e aperte Enter. Esc desiste."],
    ["linha", "slash", "O", "Linha", "Arraste. Shift: reta em passos de 15°."],
    ["seta", "arrow-up-right", "A", "Seta", "Arraste do começo até a ponta. Shift: reta em passos de 15°."],
    ["ret", "square", "R", "Retângulo", "Arraste. Shift: quadrado."],
    ["elipse", "elipse", "R", "Elipse", "Arraste. Shift: círculo."],
    ["arred", "ret-arred", "R", "Retângulo arredondado", "Arraste. Shift: quadrado."]];
  const PAL = ["#000000", "#404040", "#808080", "#C0C0C0", "#FFFFFF", "#E11D2A", "#F97316", "#F6A41C", "#FACC15", "#16A34A", "#0E9F6E", "#2F8FCB",
    "#2F4A8C", "#202D56", "#7C3AED", "#DB2777", "#7F1D1D", "#92400E", "#365314", "#134E4A", "#1E3A8A", "#4C1D95", "#FDE68A", "#BFDBFE"];
  const NOMES = { abrir: "Abrir imagem", orig: "Voltar ao original", apagar: "Apagar seleção", recortar: "Recortar na seleção", girar: "Girar 90°", virar: "Virar",
    mover: "Mover a seleção", ...Object.fromEntries(FERR.map(f => [f[0], f[3]])) };
  const ICO_H = { abrir: "image", orig: "rotate-ccw", apagar: "square-dashed", recortar: "crop", girar: "rotate-cw", virar: "flip-horizontal", ...Object.fromEntries(FERR.map(f => [f[0], f[1]])) };
  const LIM = { tam: [1, 50], ftam: [8, 200], tol: [0, 100] };
  const MAXH = 100;          /* passos guardados no histórico (cada um é um PNG em memória) */
  const PREF = "psd-pnt";
  const pref = () => { try { return JSON.parse(localStorage.getItem(PREF) || "{}"); } catch (e) { return {}; } };

  function abrir({ src, original, titulo = "Editor do desenho", sub = "", salvar }) {
    if (innerWidth < 900) return window.PSDTW.toast("O editor do desenho é para a tela do computador.", { tom: "aviso" });
    const st = Object.assign({ t: "pincel", c1: "#E11D2A", c2: "#FFFFFF", tam: 6, estilo: "cont", preench: "cont", suave: true, ftam: 48, negr: true, tol: 20 }, pref(), { z: 1, ox: 0, oy: 0 });
    const guarda = () => { try { const { t, c1, c2, tam, estilo, preench, suave, ftam, negr, tol } = st; localStorage.setItem(PREF, JSON.stringify({ t, c1, c2, tam, estilo, preench, suave, ftam, negr, tol })); } catch (e) { } };
    const ed = document.createElement("div"); ed.className = "psd-pnt"; ed.setAttribute("role", "dialog"); ed.setAttribute("aria-modal", "true"); ed.setAttribute("aria-label", titulo);
    const ib = (a, n, tit, extra = "") => `<button type="button" class="psd-pnt-ib" data-a="${a}" title="${tit}" aria-label="${tit}" ${extra}>${ico(n, "sm")}</button>`;
    ed.innerHTML = `<div class="psd-pnt-t1"><div class="tit"><b>${titulo}</b><small>${sub}</small></div><span class="vs"></span>
        ${ib("desfaz", "undo-2", "Desfazer (Ctrl+Z)")}${ib("refaz", "redo-2", "Refazer (Ctrl+Y)")}<span class="vs"></span>
        ${ib("girar", "rotate-cw", "Girar 90° à direita")}${ib("virar", "flip-horizontal", "Virar na horizontal")}${ib("recortar", "crop", "Recortar na seleção (Ctrl+Shift+X)")}<span class="vs"></span>
        ${original ? `<button type="button" class="psd-btn sm" data-a="orig">${ico("rotate-ccw", "sm")}Voltar ao original</button>` : ""}<span class="sp"></span>
        ${ib("ajustar", "ajustar", "Ajustar à janela (Ctrl+B)")}${ib("cheia", "maximize", "Tela cheia (F11)")}<span class="vs"></span>
        <button type="button" class="psd-btn sm" data-a="cancelar">${ico("x", "sm")}Cancelar</button><button type="button" class="psd-btn sm prim" data-a="salvar">${ico("check", "sm")}Salvar e fechar</button></div>
      <div class="psd-pnt-t2" data-opcoes></div>
      <div class="psd-pnt-meio">
        <div class="psd-pnt-esq"><div><h4>Ferramentas</h4><div class="psd-pnt-tools" role="toolbar" aria-label="Ferramentas">${FERR.map(([t, i, k, n]) => `<button type="button" class="psd-pnt-ib" data-t="${t}" title="${n} (${k})" aria-label="${n}">${ico(i, "sm")}<kbd>${k}</kbd></button>`).join("")}</div></div>
          <div class="psd-pnt-cores"><h4>Cores</h4>
            <div class="ps"><button type="button" class="p1" data-c="c1" title="Cor principal (botão esquerdo)" aria-label="Cor principal"></button><button type="button" class="p2" data-c="c2" title="Cor secundária (botão direito)" aria-label="Cor secundária"></button>
              <button type="button" class="tr" data-a="troca" title="Trocar as cores (X)" aria-label="Trocar as cores">${ico("arrow-left-right", "sm")}</button></div>
            <div class="pal" data-pal>${PAL.map(c => `<button type="button" style="background:${c}" data-cor="${c}" title="${c}" aria-label="Cor ${c}"></button>`).join("")}</div>
            <label class="mais">Outra cor <input type="color" data-outra></label><p>Clique: principal. Botão direito: secundária.</p></div></div>
        <div class="psd-pnt-ws" data-ws><canvas data-cv></canvas><canvas class="ov" data-ov></canvas></div>
        <div class="psd-pnt-dir"><h4>Histórico</h4><ul data-hist></ul><div class="rod">${ib("desfaz", "undo-2", "Desfazer")}${ib("refaz", "redo-2", "Refazer")}</div></div></div>
      <div class="psd-pnt-st"><span class="dica" data-dica></span><span data-tam></span><span data-pos>–</span>
        <span class="z">${ib("menos", "minus", "Afastar")}<input type="range" min="10" max="800" value="100" data-zr aria-label="Zoom">${ib("mais", "plus", "Aproximar")}<b data-zp>100%</b></span></div>`;
    document.body.appendChild(ed); document.documentElement.classList.add("psd-pnt-on");
    const $ = s => ed.querySelector(s), ws = $("[data-ws]"), cv = $("[data-cv]"), ov = $("[data-ov]");
    const ctx = cv.getContext("2d", { willReadFrequently: true }), octx = ov.getContext("2d");
    let hist = [], hi = -1, sel = null, laco = null, arr = null, espaco = false, tx = null, salvo = -1, fechado = false;

    /* ---------- cores e opções ---------- */
    const cores = () => { $(".p1").style.background = st.c1; $(".p2").style.background = st.c2; $("[data-outra]").value = st.c1.length === 7 ? st.c1.toLowerCase() : "#000000"; guarda(); };
    $("[data-pal]").addEventListener("click", e => { const b = e.target.closest("[data-cor]"); if (b) { st.c1 = b.dataset.cor; cores(); } });
    $("[data-pal]").addEventListener("contextmenu", e => { const b = e.target.closest("[data-cor]"); if (b) { e.preventDefault(); st.c2 = b.dataset.cor; cores(); } });
    $("[data-outra]").addEventListener("input", e => { st.c1 = e.target.value; cores(); });
    const SVG = { cont: "", trac: ' stroke-dasharray="5 3"', pont: ' stroke-dasharray="1.5 3" stroke-linecap="round"' };
    function opcoes() {
      const f = FERR.find(x => x[0] === st.t), t = st.t;
      const num = (k, rot) => `<label>${rot}<span class="num"><button type="button" data-n="${k}" data-d="-1" aria-label="Menos">−</button><input data-k="${k}" value="${st[k]}" inputmode="numeric" aria-label="${rot}"><button type="button" data-n="${k}" data-d="1" aria-label="Mais">+</button></span></label>`;
      const mini = (k, ops, rot) => `<label>${rot}<span class="mini">${ops.map(([v, h, tt]) => `<button type="button" data-o="${k}" data-v="${v}" title="${tt}" aria-label="${tt}" aria-pressed="${String(st[k]) === String(v)}">${h}</button>`).join("")}</span></label>`;
      const formas = ["ret", "elipse", "arred"], tracos = ["linha", "seta", ...formas];
      let h = `<span class="ft">${ico(f[1], "sm")}${f[3]}</span>`;
      if (["pincel", "borracha", ...tracos].includes(t)) h += num("tam", "Tamanho");
      if (tracos.includes(t)) h += mini("estilo", Object.entries({ cont: "Contínuo", trac: "Tracejado", pont: "Pontilhado" }).map(([v, l]) => [v, `<svg width="22" height="6"><path d="M1 3h20" stroke="currentColor" stroke-width="2"${SVG[v]}/></svg>`, l]), "Estilo");
      if (formas.includes(t)) h += mini("preench", [["cont", '<svg width="18" height="14"><rect x="2" y="2" width="14" height="10" fill="none" stroke="currentColor" stroke-width="2"/></svg>', "Só contorno"],
        ["cheio", '<svg width="18" height="14"><rect x="2" y="2" width="14" height="10" fill="currentColor"/></svg>', "Só cheio (cor secundária)"],
        ["ambos", '<svg width="18" height="14"><rect x="2" y="2" width="14" height="10" fill="#c8cdd6" stroke="currentColor" stroke-width="2"/></svg>', "Contorno e cheio (cor secundária)"]], "Preenchimento");
      if (t === "texto") h += num("ftam", "Tamanho do texto") + mini("negr", [[true, "<b>N</b>", "Negrito"], [false, "N", "Normal"]], "Peso");
      if (["pincel", "texto", ...tracos].includes(t)) h += mini("suave", [[true, "Ligada", "Suavização ligada"], [false, "Desligada", "Suavização desligada"]], "Suavização");
      if (t === "balde") h += num("tol", "Tolerância (%)");
      if (sel || laco) h += `<span class="acoes"><button type="button" class="psd-btn sm" data-a="apagarSel">Apagar seleção</button><button type="button" class="psd-btn sm" data-a="recortar">Recortar na seleção</button><button type="button" class="psd-btn sm" data-a="semSel">Desfazer a seleção</button></span>`;
      $("[data-opcoes]").innerHTML = h; $("[data-dica]").textContent = f[4];
      ws.className = "psd-pnt-ws " + ({ mao: "mao", zoom: "zoom", gota: "gota", texto: "txt", mover: "mover" }[t] || "");
      ed.querySelectorAll("[data-t]").forEach(x => x.setAttribute("aria-pressed", x.dataset.t === t));
    }
    $("[data-opcoes]").addEventListener("click", e => { const n = e.target.closest("[data-n]"), o = e.target.closest("[data-o]");
      if (n) { const k = n.dataset.n; st[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], (+st[k] || 0) + +n.dataset.d)); guarda(); opcoes(); }
      if (o) { const v = o.dataset.v; st[o.dataset.o] = v === "true" ? true : v === "false" ? false : v; guarda(); opcoes(); } });
    $("[data-opcoes]").addEventListener("change", e => { const i = e.target.closest("[data-k]"); if (!i) return; const k = i.dataset.k; st[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], Math.round(+i.value) || LIM[k][0])); guarda(); opcoes(); });
    ed.querySelector("[data-t]").parentElement.addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (b) escolhe(b.dataset.t); });
    const escolhe = t => { st.t = t; guarda(); fechaTexto(true); opcoes(); desenhaOv(); };

    /* ---------- histórico (cada passo é um PNG em memória; o desfazer redesenha a partir dele) ---------- */
    const png = () => new Promise(r => cv.toBlob(r, "image/png"));
    const grava = tipo => { hist = hist.slice(0, hi + 1); hist.push({ tipo, b: png() }); if (hist.length > MAXH) hist.splice(1, 1); hi = hist.length - 1; lista(); };
    async function vai(i) { if (i < 0 || i >= hist.length) return; hi = i; lista();
      const bm = await createImageBitmap(await hist[i].b); if (hi !== i) return;
      if (cv.width !== bm.width || cv.height !== bm.height) { cv.width = ov.width = bm.width; cv.height = ov.height = bm.height; }
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(bm, 0, 0); sel = laco = null; lista(); vista(); opcoes(); desenhaOv(); }
    function lista() {
      $("[data-hist]").innerHTML = hist.map((h, i) => `<li class="${i === hi ? "cur" : i > hi ? "fut" : ""}"><button type="button" data-h="${i}">${ico(ICO_H[h.tipo] || "pencil", "sm")}${NOMES[h.tipo] || h.tipo}</button></li>`).join("");
      ed.querySelectorAll('[data-a="desfaz"]').forEach(b => b.disabled = hi <= 0); ed.querySelectorAll('[data-a="refaz"]').forEach(b => b.disabled = hi >= hist.length - 1);
      $("[data-tam]").textContent = `${cv.width} × ${cv.height} px`; const c = $("[data-hist] .cur"); if (c) c.scrollIntoView({ block: "nearest" }); }
    $("[data-hist]").addEventListener("click", e => { const b = e.target.closest("[data-h]"); if (b) vai(+b.dataset.h); });

    /* ---------- vista: zoom com a roda no ponto do cursor ---------- */
    function vista() { cv.style.transform = ov.style.transform = `translate(${st.ox}px,${st.oy}px) scale(${st.z})`; $("[data-zp]").textContent = Math.round(st.z * 100) + "%"; $("[data-zr]").value = Math.round(st.z * 100); }
    function ajustar() { const r = ws.getBoundingClientRect(), m = 24; if (!cv.width || !r.width) return;
      st.z = Math.min((r.width - 2 * m) / cv.width, (r.height - 2 * m) / cv.height, 4); st.ox = (r.width - cv.width * st.z) / 2; st.oy = (r.height - cv.height * st.z) / 2; vista(); if (tx) fechaTexto(true); }
    function zoomEm(nz, cx, cy) { nz = Math.min(8, Math.max(.1, nz)); const r = ws.getBoundingClientRect(); cx = cx ?? r.width / 2; cy = cy ?? r.height / 2;
      const px = (cx - st.ox) / st.z, py = (cy - st.oy) / st.z; st.z = nz; st.ox = cx - px * nz; st.oy = cy - py * nz; vista(); if (tx) fechaTexto(true); }
    ws.addEventListener("wheel", e => { e.preventDefault(); const r = ws.getBoundingClientRect(); zoomEm(st.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    $("[data-zr]").addEventListener("input", e => zoomEm(e.target.value / 100));
    const pt = e => { const r = ws.getBoundingClientRect(); return [(e.clientX - r.left - st.ox) / st.z, (e.clientY - r.top - st.oy) / st.z]; };

    /* ---------- desenho ---------- */
    const dash = () => ({ cont: [], trac: [st.tam * 3, st.tam * 2], pont: [0.1, st.tam * 2] }[st.estilo] || []);
    function estilo(c, cor) { c.strokeStyle = c.fillStyle = cor; c.lineWidth = st.t === "lapis" ? 1 : st.tam; c.lineCap = c.lineJoin = "round"; c.imageSmoothingEnabled = st.suave; }
    function forma(c, t, a, b, cor, cor2, shift) {
      estilo(c, cor); let [x0, y0] = a, [x1, y1] = b;
      if (shift && ["ret", "elipse", "arred"].includes(t)) { const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x1 = x0 + Math.sign(x1 - x0 || 1) * d; y1 = y0 + Math.sign(y1 - y0 || 1) * d; }
      if (shift && (t === "linha" || t === "seta")) { const an = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 12)) * Math.PI / 12, L = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + L * Math.cos(an); y1 = y0 + L * Math.sin(an); }
      c.setLineDash(dash());
      if (t === "linha" || t === "seta") { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]);
        if (t === "seta") { const an = Math.atan2(y1 - y0, x1 - x0), L = Math.max(12, st.tam * 4); c.beginPath(); c.moveTo(x1, y1);
          c.lineTo(x1 - L * Math.cos(an - .45), y1 - L * Math.sin(an - .45)); c.lineTo(x1 - L * Math.cos(an + .45), y1 - L * Math.sin(an + .45)); c.closePath(); c.fill(); }
        return; }
      const x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0); c.beginPath();
      if (t === "ret") c.rect(x, y, w, h); else if (t === "elipse") c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); else c.roundRect(x, y, w, h, Math.min(w, h) * .18);
      if (st.preench !== "cont") { c.fillStyle = cor2; c.fill(); } if (st.preench !== "cheio") c.stroke(); c.setLineDash([]); }
    function balde(x, y, cor) { x = Math.floor(x); y = Math.floor(y); const W = cv.width, H = cv.height; if (x < 0 || y < 0 || x >= W || y >= H) return false;
      const im = ctx.getImageData(0, 0, W, H), d = im.data, i0 = (y * W + x) * 4, alvo = [d[i0], d[i0 + 1], d[i0 + 2]], tol = st.tol * 2.55 * 3;
      const n = parseInt(cor.slice(1), 16), nov = [n >> 16 & 255, n >> 8 & 255, n & 255];
      if (Math.abs(alvo[0] - nov[0]) + Math.abs(alvo[1] - nov[1]) + Math.abs(alvo[2] - nov[2]) < 3) return false;
      const visto = new Uint8Array(W * H), pilha = [x, y];
      const ok = (xx, yy) => { const k = yy * W + xx; if (visto[k]) return false; const j = k * 4; return Math.abs(d[j] - alvo[0]) + Math.abs(d[j + 1] - alvo[1]) + Math.abs(d[j + 2] - alvo[2]) <= tol; };
      while (pilha.length) { const py = pilha.pop(), px = pilha.pop(); let l = px;
        while (l >= 0 && ok(l, py)) l--; l++; let cima = false, baixo = false;
        for (let xx = l; xx < W && ok(xx, py); xx++) { const k = py * W + xx, j = k * 4; visto[k] = 1; d[j] = nov[0]; d[j + 1] = nov[1]; d[j + 2] = nov[2]; d[j + 3] = 255;
          if (py > 0) { if (ok(xx, py - 1)) { if (!cima) { pilha.push(xx, py - 1); cima = true; } } else cima = false; }
          if (py < H - 1) { if (ok(xx, py + 1)) { if (!baixo) { pilha.push(xx, py + 1); baixo = true; } } else baixo = false; } } }
      ctx.putImageData(im, 0, 0); return true; }
    function desenhaOv(prev) { octx.clearRect(0, 0, ov.width, ov.height); if (prev) prev(octx);
      const k = 1 / st.z; octx.save(); octx.lineWidth = Math.max(1, k * 1.5); octx.setLineDash([6 * k, 4 * k]); octx.strokeStyle = "#2F8FCB";
      if (sel) octx.strokeRect(sel[0], sel[1], sel[2], sel[3]);
      if (laco && laco.length > 1) { octx.beginPath(); laco.forEach(([x, y], i) => i ? octx.lineTo(x, y) : octx.moveTo(x, y)); octx.closePath(); octx.stroke(); }
      octx.restore(); }
    const caminhoSel = c => { c.beginPath(); if (sel) c.rect(sel[0], sel[1], sel[2], sel[3]); else if (laco) { laco.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); } };
    const semSel = () => { sel = laco = null; desenhaOv(); opcoes(); };
    function apagarSel() { if (!sel && !laco) return; ctx.save(); caminhoSel(ctx); ctx.fillStyle = st.c2; ctx.fill(); ctx.restore(); sel = laco = null; grava("apagar"); desenhaOv(); opcoes(); }
    function caixaSel() { let b = null;
      if (sel) b = sel; else if (laco) { const xs = laco.map(q => q[0]), ys = laco.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys); b = [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; }
      if (!b) return null; const x = Math.max(0, Math.round(b[0])), y = Math.max(0, Math.round(b[1]));
      return [x, y, Math.min(cv.width, Math.round(b[0] + b[2])) - x, Math.min(cv.height, Math.round(b[1] + b[3])) - y]; }
    function recortar() { const b = caixaSel(); if (!b || b[2] < 2 || b[3] < 2) return window.PSDTW.toast("Selecione a área primeiro.", { tom: "aviso" });
      const t = document.createElement("canvas"); t.width = b[2]; t.height = b[3]; const c = t.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, b[2], b[3]);
      if (laco) { c.translate(-b[0], -b[1]); caminhoSel(c); c.clip(); c.drawImage(cv, 0, 0); } else c.drawImage(cv, -b[0], -b[1]);
      cv.width = ov.width = b[2]; cv.height = ov.height = b[3]; ctx.drawImage(t, 0, 0); sel = laco = null; grava("recortar"); ajustar(); opcoes(); desenhaOv(); }
    function girar() { const t = document.createElement("canvas"); t.width = cv.height; t.height = cv.width; const c = t.getContext("2d"); c.translate(t.width, 0); c.rotate(Math.PI / 2); c.drawImage(cv, 0, 0);
      cv.width = ov.width = t.width; cv.height = ov.height = t.height; ctx.drawImage(t, 0, 0); sel = laco = null; grava("girar"); ajustar(); opcoes(); }
    function virar() { const t = document.createElement("canvas"); t.width = cv.width; t.height = cv.height; t.getContext("2d").drawImage(cv, 0, 0);
      ctx.save(); ctx.translate(cv.width, 0); ctx.scale(-1, 1); ctx.drawImage(t, 0, 0); ctx.restore(); sel = laco = null; grava("virar"); desenhaOv(); opcoes(); }
    const carrega = u => new Promise((ok, erro) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => erro(new Error("Não foi possível abrir a imagem.")); im.src = u; });
    const poe = im => { cv.width = ov.width = im.naturalWidth || im.width; cv.height = ov.height = im.naturalHeight || im.height; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(im, 0, 0); };

    /* ---------- texto ---------- */
    function abreTexto(p, cor) { fechaTexto(true); tx = document.createElement("input"); tx.className = "psd-pnt-tx"; tx.maxLength = 200; tx.setAttribute("aria-label", "Texto no desenho");
      Object.assign(tx.dataset, { x: p[0], y: p[1], cor });
      Object.assign(tx.style, { left: (st.ox + p[0] * st.z) + "px", top: (st.oy + p[1] * st.z) + "px", fontSize: Math.max(10, st.ftam * st.z) + "px", color: cor, fontWeight: st.negr ? 700 : 400 });
      ws.appendChild(tx); setTimeout(() => tx && tx.focus());
      tx.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") fechaTexto(true); if (e.key === "Escape") fechaTexto(false); });
      tx.addEventListener("blur", () => fechaTexto(true)); }
    function fechaTexto(ok) { if (!tx) return; const t = tx; tx = null; const s = t.value.trim(); t.remove();
      if (ok && s) { ctx.save(); ctx.fillStyle = t.dataset.cor; ctx.font = `${st.negr ? 700 : 400} ${st.ftam}px Arial, sans-serif`; ctx.textBaseline = "middle"; ctx.fillText(s, +t.dataset.x, +t.dataset.y); ctx.restore(); grava("texto"); } }

    /* ---------- ponteiro ---------- */
    ws.addEventListener("contextmenu", e => e.preventDefault());
    ws.addEventListener("pointerdown", e => {
      if (e.target === tx || !hist.length) return; const p = pt(e), dir = e.button === 2, cor = dir ? st.c2 : st.c1, cor2 = dir ? st.c1 : st.c2;
      if (e.button === 1 || espaco || st.t === "mao") { e.preventDefault(); arr = { tipo: "pan", x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy }; ws.classList.add("arr"); ws.setPointerCapture(e.pointerId); return; }
      if (st.t === "zoom") { const r = ws.getBoundingClientRect(); zoomEm(st.z * (dir ? 1 / 1.5 : 1.5), e.clientX - r.left, e.clientY - r.top); return; }
      if (st.t === "gota") { const x = Math.floor(p[0]), y = Math.floor(p[1]); if (x < 0 || y < 0 || x >= cv.width || y >= cv.height) return;
        const d = ctx.getImageData(x, y, 1, 1).data, c = "#" + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase(); if (dir) st.c2 = c; else st.c1 = c; cores(); return; }
      if (st.t === "balde") { if (balde(p[0], p[1], cor)) grava("balde"); return; }
      if (st.t === "texto") { e.preventDefault(); abreTexto(p, cor); return; }
      ws.setPointerCapture(e.pointerId);
      if (st.t === "sel") { sel = [p[0], p[1], 0, 0]; laco = null; arr = { tipo: "sel", a: p }; return; }
      if (st.t === "laco") { laco = [p]; sel = null; arr = { tipo: "laco" }; return; }
      if (st.t === "mover") { if (!sel && !laco) return window.PSDTW.toast("Selecione a área primeiro (S).", { tom: "aviso" });
        const lay = document.createElement("canvas"); lay.width = cv.width; lay.height = cv.height; const lc = lay.getContext("2d"); lc.save(); caminhoSel(lc); lc.clip(); lc.drawImage(cv, 0, 0); lc.restore();
        const base = ctx.getImageData(0, 0, cv.width, cv.height); ctx.save(); caminhoSel(ctx); ctx.fillStyle = st.c2; ctx.fill(); ctx.restore(); const furo = ctx.getImageData(0, 0, cv.width, cv.height);
        arr = { tipo: "mover", a: p, lay, furo, base, sel0: sel && sel.slice(), laco0: laco && laco.map(q => q.slice()) }; return; }
      if (["pincel", "lapis", "borracha"].includes(st.t)) { const c = st.t === "borracha" ? "#FFFFFF" : cor; const t0 = st.t;
        estilo(ctx, c); if (t0 === "borracha") ctx.lineWidth = st.tam * 3; if (t0 === "lapis") ctx.imageSmoothingEnabled = false; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + .01, p[1]); ctx.stroke(); arr = { tipo: "livre", ult: p, a: p }; return; }
      arr = { tipo: "forma", a: p, b: p, cor, cor2 };
    });
    ws.addEventListener("pointermove", e => {
      const p = pt(e); $("[data-pos]").textContent = p[0] >= 0 && p[1] >= 0 && p[0] < cv.width && p[1] < cv.height ? `${Math.floor(p[0])}, ${Math.floor(p[1])} px` : "–";
      if (!arr) return;
      if (arr.tipo === "pan") { st.ox = arr.ox + e.clientX - arr.x; st.oy = arr.oy + e.clientY - arr.y; vista(); return; }
      if (arr.tipo === "sel") { const a = arr.a; sel = [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.abs(p[0] - a[0]), Math.abs(p[1] - a[1])]; desenhaOv(); return; }
      if (arr.tipo === "laco") { laco.push(p); desenhaOv(); return; }
      if (arr.tipo === "mover") { const dx = p[0] - arr.a[0], dy = p[1] - arr.a[1]; ctx.putImageData(arr.furo, 0, 0); ctx.drawImage(arr.lay, dx, dy);
        if (arr.sel0) sel = [arr.sel0[0] + dx, arr.sel0[1] + dy, arr.sel0[2], arr.sel0[3]]; if (arr.laco0) laco = arr.laco0.map(([x, y]) => [x + dx, y + dy]); arr.movido = true; desenhaOv(); return; }
      if (arr.tipo === "livre") { let q = p; if (e.shiftKey) q = Math.abs(p[0] - arr.a[0]) > Math.abs(p[1] - arr.a[1]) ? [p[0], arr.a[1]] : [arr.a[0], p[1]];
        ctx.beginPath(); ctx.moveTo(arr.ult[0], arr.ult[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); arr.ult = q; return; }
      if (arr.tipo === "forma") { arr.b = p; const s = e.shiftKey, a = arr; desenhaOv(c => forma(c, st.t, a.a, a.b, a.cor, a.cor2, s)); }
    });
    const solta = e => { if (!arr) return; const a = arr; arr = null; ws.classList.remove("arr");
      if (a.tipo === "sel") { if (sel[2] < 3 || sel[3] < 3) sel = null; desenhaOv(); opcoes(); return; }
      if (a.tipo === "laco") { if (laco.length < 4) laco = null; desenhaOv(); opcoes(); return; }
      if (a.tipo === "mover") { if (a.movido) grava("mover"); else ctx.putImageData(a.base, 0, 0); return; }
      if (a.tipo === "livre") { grava(st.t); return; }
      if (a.tipo === "forma") { if (Math.hypot(a.b[0] - a.a[0], a.b[1] - a.a[1]) < 2) return desenhaOv(); forma(ctx, st.t, a.a, a.b, a.cor, a.cor2, e.shiftKey); desenhaOv(); grava(st.t); } };
    ws.addEventListener("pointerup", solta); ws.addEventListener("pointercancel", solta);

    /* ---------- ações, teclado, abrir e fechar ---------- */
    const mudou = () => hi !== salvo;
    async function fechar(gravar) {
      if (fechado) return; fechaTexto(true);
      if (gravar) { const b = $('[data-a="salvar"]'); b.disabled = true; b.innerHTML = `${ico("loader-circle", "sm psd-gira")}Salvando…`;
        try { await salvar(await png()); } catch (e) { window.PSDTW.erro(e); b.disabled = false; b.innerHTML = `${ico("check", "sm")}Salvar e fechar`; return; } }
      else if (mudou() && !(await window.PSDTW.confirmar({ titulo: "Sair sem salvar?", texto: "As edições feitas agora no editor se perdem.", botao: "Sair sem salvar", perigo: true }))) return;
      fechado = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => { });
      document.removeEventListener("keydown", tecla, true); document.removeEventListener("keyup", teclaSolta, true); removeEventListener("resize", ajustar); document.removeEventListener("fullscreenchange", tela);
      document.documentElement.classList.remove("psd-pnt-on"); ed.remove(); }
    const acoes = { desfaz: () => vai(hi - 1), refaz: () => vai(hi + 1), girar, virar, recortar, apagarSel, semSel, ajustar,
      troca: () => { [st.c1, st.c2] = [st.c2, st.c1]; cores(); },
      orig: async () => { try { poe(await carrega(original)); sel = laco = null; grava("orig"); ajustar(); opcoes(); desenhaOv(); } catch (e) { window.PSDTW.erro(e); } },
      mais: () => zoomEm(st.z * 1.25), menos: () => zoomEm(st.z / 1.25),
      cheia: () => document.fullscreenElement ? document.exitFullscreen() : ed.requestFullscreen && ed.requestFullscreen().catch(() => { }),
      cancelar: () => fechar(false), salvar: () => fechar(true) };
    ed.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b && !b.disabled && acoes[b.dataset.a]) acoes[b.dataset.a](); });
    const tela = () => { if (fechado) return; const b = ed.querySelector('[data-a="cheia"]'); if (b) b.innerHTML = ico(document.fullscreenElement ? "minimize" : "maximize", "sm"); setTimeout(ajustar, 60); };
    document.addEventListener("fullscreenchange", tela);
    function tecla(e) {
      if (fechado || e.target === tx || (e.target.closest && e.target.closest("input,textarea,dialog"))) return;
      const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey, pega = () => { e.preventDefault(); e.stopPropagation(); };
      if (k === " ") { pega(); if (!espaco) { espaco = true; ws.classList.add("mao"); } return; }
      if (ctrl && (k === "y" || (k === "z" && e.shiftKey))) { pega(); acoes.refaz(); }
      else if (ctrl && k === "z") { pega(); acoes.desfaz(); }
      else if (ctrl && k === "a") { pega(); sel = [0, 0, cv.width, cv.height]; laco = null; desenhaOv(); opcoes(); }
      else if (ctrl && e.shiftKey && k === "x") { pega(); recortar(); }
      else if (ctrl && k === "b") { pega(); ajustar(); }
      else if (ctrl && (k === "+" || k === "=")) { pega(); acoes.mais(); } else if (ctrl && k === "-") { pega(); acoes.menos(); }
      else if (k === "delete" || k === "backspace") { pega(); apagarSel(); }
      else if (k === "escape") { pega(); if (sel || laco) semSel(); }
      else if (k === "f11") { pega(); acoes.cheia(); }
      else if (k === "x" && !ctrl && !e.altKey) { pega(); acoes.troca(); }
      else if (!ctrl && !e.altKey && k.length === 1) { const l = FERR.filter(f => f[2].toLowerCase() === k); if (l.length) { pega(); const i = l.findIndex(f => f[0] === st.t); escolhe(l[(i + 1) % l.length][0]); } }
    }
    function teclaSolta(e) { if (e.key === " " && espaco) { espaco = false; ws.classList.remove("mao"); opcoes(); } }
    document.addEventListener("keydown", tecla, true); document.addEventListener("keyup", teclaSolta, true); addEventListener("resize", ajustar);
    cores(); opcoes();
    carrega(src).then(im => { if (fechado) return; poe(im); grava("abrir"); salvo = 0; ajustar(); ws.focus && ws.focus(); })
      .catch(e => { window.PSDTW.erro(e); fechar(false); });
  }

  window.PSD = window.PSD || {};
  window.PSD.pintura = { abrir };
})();
