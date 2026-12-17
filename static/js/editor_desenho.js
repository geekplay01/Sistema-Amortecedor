/* Editor do desenho (update 40 · Q18–Q22): o mesmo na Validação (desenho PERFECT e do fornecedor) e no passo 2 do Novo projeto.
   Fica recolhido em «Editar imagem». Ferramentas: seleção (apagar ou manter só a área), pincel, linha (Shift = reta), retângulo, texto e borracha (pinta de
   branco); três cores e três espessuras (também o tamanho do texto), lembradas. As edições ficam à parte, por cima do desenho: o original não muda.
   Ctrl+Z / Ctrl+Y sem limite na sessão; «Voltar ao original» tira todas. O servidor junta desenho e edições (validacao.editar) com as mesmas contas.
   Update 41 · Q1: roda do mouse = zoom no ponto do cursor (vale também só para ver); com zoom, arrastar (ou espaço/botão do meio, editando) move a vista;
   «Ajustar» volta ao desenho inteiro e «Tela cheia» põe o quadro (com a barra) na tela toda. O Projeto PERFECT usa o editor de tela cheia (editor_pintura.js).
   Uso: PSD.editor.html(id, {extra, ro, n}) e, depois de pôr na tela, PSD.editor.ligar(el, id, {src, ops, salvar(ops), ro}). */
(function () {
  const ico = (n, c) => window.PSDTW.ico(n, c);
  const CORES = [["#111111", "Preto"], ["#E11D2A", "Vermelho"], ["#2F4A8C", "Azul"]];
  const ESP = [[1, "Fina"], [2, "Média"], [3, "Grossa"]];
  const FERR = [["sel", "square-dashed", "Seleção: arraste e depois apague ou mantenha só a área"], ["pin", "brush", "Pincel"], ["lin", "slash", "Linha (Shift: reta)"],
    ["ret", "square", "Retângulo"], ["txt", "type", "Texto: clique, digite e aperte Enter"], ["bor", "eraser", "Borracha (pinta de branco)"]];
  const LW = [1.5, 3, 6], TXT = [12, 18, 26];          /* em px de um desenho de 700 px de largura; o servidor usa as mesmas */
  const aberto = {};          /* «Editar imagem» aberto, por id (fica ao redesenhar o passo) */
  const pref = () => { try { return JSON.parse(localStorage.getItem("psd-ed") || "{}"); } catch (e) { return {}; } };
  const guarda = o => { try { localStorage.setItem("psd-ed", JSON.stringify({ ...pref(), ...o })); } catch (e) { } };
  const nEd = n => n ? `${n} ${n === 1 ? "edição" : "edições"}, o original não muda` : "";

  function html(id, { extra = "", ro = false, n = 0, rotulo = "Desenho" } = {}) {
    const p = pref(), on = !ro && !!aberto[id];
    const bt = (attr, v, atual, conteudo, tit) => `<button type="button" class="psd-edtl" ${attr}="${v}" aria-pressed="${v === atual}" title="${tit}" aria-label="${tit}">${conteudo}</button>`;
    return `<div class="psd-edw" data-ed="${id}">
      <div class="psd-ferr">${ro ? "" : `<button type="button" class="psd-btn sm" data-ed-abre aria-expanded="${on}">${ico("pencil", "sm")}<span>${on ? "Fechar edição" : "Editar imagem"}</span></button>`}
        <span class="psd-ferr-dica" data-ed-n>${nEd(n)}</span><span class="ml-auto inline-flex flex-wrap items-center gap-1.5"><button type="button" class="psd-btn sm" data-ed-fit title="Ajustar: o desenho inteiro (a roda do mouse dá o zoom)" disabled>${ico("ajustar", "sm")}Ajustar</button><button type="button" class="psd-btn sm" data-ed-full title="Tela cheia (Esc sai)">${ico("maximize", "sm")}Tela cheia</button>${extra}</span></div>
      ${ro ? "" : `<div class="psd-edbar" role="toolbar" aria-label="Editar o desenho" data-ed-bar ${on ? "" : "hidden"}>
        ${FERR.map(([t, i, tit]) => bt("data-ed-t", t, p.t || "pin", ico(i, "sm"), tit)).join("")}<span class="sep"></span>
        ${CORES.map(([c, l]) => `<button type="button" class="psd-edcor" data-ed-c="${c}" aria-pressed="${c === (p.c || CORES[0][0])}" title="${l}" aria-label="${l}" style="--c:${c}"></button>`).join("")}<span class="sep"></span>
        ${ESP.map(([e, l]) => bt("data-ed-e", e, +(p.e || 2), `<i style="--d:${e * 4}px"></i>`, l)).join("")}<span class="sep"></span>
        <span class="psd-edsel" data-ed-sel hidden><button type="button" class="psd-btn sm" data-ed-op="apagar" title="Delete">${ico("eraser", "sm")}Apagar seleção</button><button type="button" class="psd-btn sm" data-ed-op="manter">${ico("crop", "sm")}Manter só a seleção</button><span class="sep"></span></span>
        <button type="button" class="psd-edtl" data-ed-z title="Desfazer (Ctrl+Z)" aria-label="Desfazer">${ico("undo-2", "sm")}</button><button type="button" class="psd-edtl" data-ed-y title="Refazer (Ctrl+Y)" aria-label="Refazer">${ico("redo-2", "sm")}</button>
        <button type="button" class="psd-btn sm" data-ed-orig>${ico("rotate-ccw", "sm")}Voltar ao original</button></div>`}
      <div class="psd-papel psd-edarea${on ? " edita" : ""}" id="${id}" tabindex="0" aria-label="${rotulo}"><canvas></canvas><input class="psd-edt" data-ed-txt maxlength="120" hidden aria-label="Texto no desenho"></div></div>`;
  }

  function ligar(el, id, { src, ops = [], salvar = () => { }, ro = false } = {}) {
    const w = el.querySelector(`[data-ed="${id}"]`); if (!w) return null;
    const box = w.querySelector(".psd-papel"), cv = box.querySelector("canvas"), ctx = cv.getContext("2d"), tx = w.querySelector("[data-ed-txt]");
    const base = new Image(); let hist = [ops.slice()], hi = 0, cur = null, sel = null, ini = null;
    const p = pref(); let tool = p.t || "pin", cor = p.c || CORES[0][0], esp = +(p.e || 2);
    const agora = () => hist[hi];
    const um = (o, W, H) => {
      if (o.t === "apagar" || o.t === "manter") { const r = [o.r[0] * W, o.r[1] * H, o.r[2] * W, o.r[3] * H];
        if (o.t === "apagar") { ctx.fillStyle = "#fff"; ctx.fillRect(...r); return; }
        const d = ctx.getImageData(...r.map(Math.round)); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); ctx.putImageData(d, Math.round(r[0]), Math.round(r[1])); return; }
      const k = W / 700, lw = Math.max(1, LW[o.e - 1] * k * (o.t === "bor" ? 5 : 1));
      ctx.strokeStyle = ctx.fillStyle = o.t === "bor" ? "#fff" : o.c; ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = "round";
      if (o.t === "pin" || o.t === "bor") { ctx.beginPath(); o.p.forEach(([x, y], i) => i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); if (o.p.length === 1) ctx.lineTo(o.p[0][0] * W + .01, o.p[0][1] * H); ctx.stroke(); }
      else if (o.t === "lin") { ctx.beginPath(); ctx.moveTo(o.a[0] * W, o.a[1] * H); ctx.lineTo(o.b[0] * W, o.b[1] * H); ctx.stroke(); }
      else if (o.t === "ret") { ctx.lineCap = ctx.lineJoin = "miter"; ctx.strokeRect(Math.min(o.a[0], o.b[0]) * W, Math.min(o.a[1], o.b[1]) * H, Math.abs(o.b[0] - o.a[0]) * W, Math.abs(o.b[1] - o.a[1]) * H); }
      else if (o.t === "txt") { ctx.font = `700 ${Math.max(8, Math.round(TXT[o.e - 1] * k))}px Arial, sans-serif`; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText(o.s, o.a[0] * W, o.a[1] * H); }
    };
    const pinta = () => { if (!base.naturalWidth) return; const W = cv.width = base.naturalWidth, H = cv.height = base.naturalHeight; ctx.drawImage(base, 0, 0);
      agora().forEach(o => um(o, W, H)); if (cur) um(cur, W, H);
      if (sel) { ctx.save(); ctx.setLineDash([W / 160, W / 240]); ctx.strokeStyle = "#2F8FCB"; ctx.lineWidth = Math.max(1, W / 700); ctx.strokeRect(sel[0] * W, sel[1] * H, sel[2] * W, sel[3] * H); ctx.restore(); } };
    base.onload = pinta; base.src = src;
    /* update 41 · Q1: zoom e vista (transformação no canvas; as frações de fr() já contam com ela) */
    let z = 1, ox = 0, oy = 0, pan = null, espaco = false; const fit = w.querySelector("[data-ed-fit]"), full = w.querySelector("[data-ed-full]");
    const vista = () => { const cw = cv.offsetWidth, ch = cv.offsetHeight; ox = Math.min(0, Math.max(cw - cw * z, ox)); oy = Math.min(0, Math.max(ch - ch * z, oy));
      cv.style.transform = z === 1 ? "" : `translate(${ox}px,${oy}px) scale(${z})`; box.classList.toggle("zoom", z > 1); fit.disabled = z === 1; };
    const ajusta = () => { z = 1; ox = oy = 0; vista(); };
    box.addEventListener("wheel", e => { if (z <= 1 && e.deltaY > 0) return; e.preventDefault();
      const r = box.getBoundingClientRect(), lx = e.clientX - r.left - cv.offsetLeft, ly = e.clientY - r.top - cv.offsetTop, nz = Math.min(8, Math.max(1, z * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
      ox = lx - (lx - ox) * nz / z; oy = ly - (ly - oy) * nz / z; z = nz; vista(); }, { passive: false });
    box.addEventListener("pointerdown", e => { const ed = !!w.querySelector("[data-ed-bar]:not([hidden])");
      if (!(e.button === 1 || (z > 1 && e.button === 0 && (espaco || !ed)))) return;
      e.preventDefault(); e.stopImmediatePropagation(); pan = { x: e.clientX, y: e.clientY, ox, oy }; box.classList.add("arr"); try { box.setPointerCapture(e.pointerId); } catch (er) { } });
    box.addEventListener("pointermove", e => { if (!pan) return; e.stopImmediatePropagation(); ox = pan.ox + e.clientX - pan.x; oy = pan.oy + e.clientY - pan.y; vista(); });
    box.addEventListener("pointerup", e => { if (!pan) return; e.stopImmediatePropagation(); pan = null; box.classList.remove("arr"); });
    w.addEventListener("keydown", e => { if (e.key === " " && e.target !== tx && z > 1) { e.preventDefault(); espaco = true; } });
    w.addEventListener("keyup", e => { if (e.key === " ") espaco = false; });
    fit.addEventListener("click", ajusta);
    full.addEventListener("click", () => document.fullscreenElement ? document.exitFullscreen() : w.requestFullscreen && w.requestFullscreen().catch(() => { }));
    const fs = () => { if (!w.isConnected) return document.removeEventListener("fullscreenchange", fs); const on = document.fullscreenElement === w;
      full.innerHTML = `${ico(on ? "minimize" : "maximize", "sm")}${on ? "Sair da tela cheia" : "Tela cheia"}`; ajusta(); };
    document.addEventListener("fullscreenchange", fs);
    if (ro) return null;
    const $q = s => w.querySelector(s), bar = $q("[data-ed-bar]"), abre = $q("[data-ed-abre]");
    const botoes = () => { $q("[data-ed-z]").disabled = hi === 0; $q("[data-ed-y]").disabled = hi === hist.length - 1; $q("[data-ed-orig]").disabled = !agora().length; $q("[data-ed-n]").textContent = nEd(agora().length); };
    const grava = () => { pinta(); botoes(); salvar(agora().slice()); };
    const muda = novas => { hist = hist.slice(0, hi + 1); hist.push(novas); hi++; grava(); };
    const mostraSel = on => { $q("[data-ed-sel]").hidden = !on; };
    const fr = e => { const b = cv.getBoundingClientRect(); return [Math.min(Math.max((e.clientX - b.left) / b.width, 0), 1), Math.min(Math.max((e.clientY - b.top) / b.height, 0), 1)].map(x => Math.round(x * 1e5) / 1e5); };
    const ligado = () => !bar.hidden;
    abre.addEventListener("click", () => { const on = bar.hidden; aberto[id] = on; bar.hidden = !on; box.classList.toggle("edita", on); abre.setAttribute("aria-expanded", on);
      abre.querySelector("span").textContent = on ? "Fechar edição" : "Editar imagem"; if (!on) { sel = null; cur = null; tx.hidden = true; mostraSel(false); pinta(); } });
    bar.addEventListener("click", e => { const b = e.target.closest("[data-ed-t],[data-ed-c],[data-ed-e]"); if (!b) return;
      const k = b.hasAttribute("data-ed-t") ? "t" : b.hasAttribute("data-ed-c") ? "c" : "e";
      bar.querySelectorAll(`[data-ed-${k}]`).forEach(x => x.setAttribute("aria-pressed", x === b));
      if (k === "t") { tool = b.dataset.edT; sel = null; mostraSel(false); pinta(); guarda({ t: tool }); }
      else if (k === "c") { cor = b.dataset.edC; guarda({ c: cor }); } else { esp = +b.dataset.edE; guarda({ e: esp }); } });
    box.addEventListener("pointerdown", e => { if (e.button !== 0 || !ligado() || e.target === tx) return; const q = fr(e); box.focus();
      if (tool === "txt") { e.preventDefault(); const b = cv.getBoundingClientRect(), bb = box.getBoundingClientRect();
        Object.assign(tx.style, { left: b.left - bb.left + q[0] * b.width + "px", top: b.top - bb.top + q[1] * b.height + "px", color: cor }); tx.dataset.x = q[0]; tx.dataset.y = q[1]; tx.value = ""; tx.hidden = false; setTimeout(() => tx.focus()); return; }
      try { box.setPointerCapture(e.pointerId); } catch (er) { }
      if (tool === "sel") { ini = q; sel = [...q, 0, 0]; mostraSel(false); pinta(); return; }
      sel = null; mostraSel(false); cur = tool === "pin" || tool === "bor" ? { t: tool, c: cor, e: esp, p: [q] } : { t: tool, c: cor, e: esp, a: q, b: q }; pinta(); });
    box.addEventListener("pointermove", e => { if (!ligado()) return; const q = fr(e);
      if (ini) { sel = [Math.min(ini[0], q[0]), Math.min(ini[1], q[1]), Math.abs(q[0] - ini[0]), Math.abs(q[1] - ini[1])]; pinta(); return; }
      if (!cur) return;
      if (cur.p) cur.p.push(q);
      else if (cur.t === "lin" && e.shiftKey) cur.b = Math.abs(q[0] - cur.a[0]) * cv.width > Math.abs(q[1] - cur.a[1]) * cv.height ? [q[0], cur.a[1]] : [cur.a[0], q[1]];
      else cur.b = q;
      pinta(); });
    box.addEventListener("pointerup", () => { if (ini) { ini = null; if (sel[2] < .004 || sel[3] < .004) sel = null; mostraSel(!!sel); pinta(); return; }
      if (!cur) return; const o = cur; cur = null;
      if (o.t === "lin" || o.t === "ret") { if (Math.abs(o.b[0] - o.a[0]) < .002 && Math.abs(o.b[1] - o.a[1]) < .002) return pinta(); }
      muda([...agora(), o]); });
    const fechaTxt = ok => { if (tx.hidden) return; const s = tx.value.trim(); tx.hidden = true; if (ok && s) muda([...agora(), { t: "txt", c: cor, e: esp, a: [+tx.dataset.x, +tx.dataset.y], s }]); };
    tx.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); fechaTxt(true); box.focus(); } else if (e.key === "Escape") { fechaTxt(false); box.focus(); } });
    tx.addEventListener("blur", () => fechaTxt(true));
    const op = t => { if (!sel) return window.PSDTW.toast("Arraste no desenho para selecionar a área primeiro.", { tom: "aviso" }); const r = sel.slice(0, 4); sel = null; mostraSel(false); muda([...agora(), { t, r }]); };
    w.querySelectorAll("[data-ed-op]").forEach(b => b.addEventListener("click", () => op(b.dataset.edOp)));
    const desfaz = () => { if (hi > 0) { hi--; grava(); } }, refaz = () => { if (hi < hist.length - 1) { hi++; grava(); } };
    $q("[data-ed-z]").addEventListener("click", desfaz); $q("[data-ed-y]").addEventListener("click", refaz);
    $q("[data-ed-orig]").addEventListener("click", () => { if (agora().length) muda([]); });
    w.addEventListener("keydown", e => { if (!ligado() || e.target === tx) return; const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); refaz(); }
      else if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); desfaz(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && sel) { e.preventDefault(); op("apagar"); }
      else if (e.key === "Escape" && sel) { sel = null; mostraSel(false); pinta(); } });
    botoes();
    return { ops: () => agora().slice() };
  }

  window.PSD = window.PSD || {};
  window.PSD.editor = { html, ligar };
})();
