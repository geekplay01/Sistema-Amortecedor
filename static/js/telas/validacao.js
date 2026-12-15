/* Tela · Validação (etapa 24) e a aba «Validar itens» do Redesenvolvimento e do Desenvolvimento (update 28).
   Bancada em 4 passos: 1 · Desenhos (PERFECT com a máscara limpa pela ferramenta de seleção; desenho do fornecedor) → 2 · Família (modelo F-008)
   → 3 · Medidas (o Claude lê e lista; cada linha espera a conferência do usuário; o número da linha liga a tabela às cotas nos dois desenhos)
   → 4 · Revisão e aprovação (damping force, conta e decisão; Aprovar ou Reprovar gera o F-008 em xlsx e pdf; só Aprovar sobe o desenho para Desenhos).
   A mesma bancada abre na tela do menu (/validacao?v=<id>) e na aba do R-D (/redesenvolvimento?aba=validar&v=<id>). Regras: Configurações › Regras das telas. */
(function () {
  const { $, esc, J, root, fail } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, empty, ico, dmy } = TW;
  const ST = { andamento: ["Em andamento", "blue"], aprovada: ["Aprovada", "green"], reprovada: ["Reprovada", "red"] };
  const FAM = v => v ? v.charAt(0) + v.slice(1).toLowerCase().replace("interferencia", "interferência") : "";
  const JS = (u, metodo, corpo) => J("/api/validacao" + u, { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo || {}) });
  const VEL = ["0,079", "0,157", "0,314", "0,520", "0,750"];

  /* regras do modelo F-008, iguais a validacao.ap / ap_damping (o servidor confere de novo ao gerar) */
  const numv = v => { const s = String(v ?? "").trim().replace(/[ØøΦ\s]/g, "").replace(",", "."); if (!s || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return null; return Number(s); };
  /* update 12: Ap decidido à mão (A/R) vale sobre a conta; vazio = automático */
  const manual = m => { m = String(m || "").trim().toUpperCase(); return m === "A" || m === "R" ? m : ""; };
  const ap = l => manual(l.ap_manual) || apAuto(l);
  const apAuto = l => {
    const F = String(l.p || "").trim(), I = String(l.f || "").trim(), L = String(l.tm || "").trim(), M = String(l.tn || "").trim();
    if (L.toLowerCase() === "ok") return "A"; if (L.toUpperCase() === "N") return "R";
    if (!F || !I || numv(F) === 0) return "";
    const Fs = F.toUpperCase(), Is = I.toUpperCase();
    if (Fs.startsWith("M") && Is.startsWith("M")) return Fs === Is ? "A" : "R";
    for (const s of ["T", "°", "'"]) if (Fs.endsWith(s) && Is.endsWith(s)) return Fs === Is ? "A" : "R";
    const fn = numv(F), inn = numv(I); if (fn == null || inn == null) return Fs === Is ? "A" : "R";
    const lt = numv(L) || 0, mt = numv(M) || 0;
    if (fn === inn && fn > 0) return "A"; if (inn - lt <= fn && inn > fn) return "A"; if (fn + mt <= inn && inn < fn) return "A"; return "R";
  };
  /* damping: «faixa» (modelo Cartucho) ou «relativa» (os outros), como a fórmula Ap da aba DampingForce de cada modelo */
  const TOLD = [0.3, 0.25, 0.15, 0.15, 0.15], TOLR = [0.3, 0.25, 0.15, 0.2, 0.15];
  const apDamp = (p, f, regra) => { const pv = [0, 1, 2, 3, 4].map(i => numv((p || [])[i]) || 0), fv = [0, 1, 2, 3, 4].map(i => numv((f || [])[i]) || 0); if (!pv.some(Boolean)) return "";
    if (regra === "faixa") return pv.every((c, i) => { const t = TOLD[i], h = fv[i], lo = c < 1000 ? c * (1 - t) + 30 : c * (1 - t), hi = c < 1000 ? c * (1 + t) - 30 : c * (1 + t); return lo <= h && h <= hi; }) ? "A" : "R";
    if (!pv.slice(1).every(Boolean)) return "";
    return Math.abs(fv[0] - pv[0]) <= Math.abs(pv[0] * TOLR[0]) + 0.03 && [1, 2, 3, 4].every(i => Math.abs(fv[i] - pv[i]) / pv[i] <= TOLR[i]) ? "A" : "R"; };
  /* update 23: a faixa da curva do damping, a mesma conta do Ap acima (faixa: ±30 N abaixo de 1000 N; relativa: |f − p| ≤ p × tol, + 0,03 na 1ª velocidade) */
  const VELN = [0.079, 0.157, 0.314, 0.52, 0.75];
  const faixaDamp = (c, i, regra) => { if (!c) return [null, null];
    if (regra === "faixa") { const t = TOLD[i]; return c < 1000 ? [c * (1 - t) + 30, c * (1 + t) - 30] : [c * (1 - t), c * (1 + t)]; }
    const d = Math.abs(c * TOLR[i]) + (i === 0 ? 0.03 : 0); return [c - d, c + d]; };
  const usada = l => String(l.p || "").trim() || String(l.f || "").trim();
  const conta = ls => { const u = ls.filter(usada); return { linhas: u.length, conferidas: u.filter(l => l.conferida).length, A: u.filter(l => ap(l) === "A").length, R: u.filter(l => ap(l) === "R").length }; };
  /* update 39 · Q3: «=400+300» num campo de número vira 700 (vírgula ou ponto; × e ÷ valem). Tol. − tem o «−» fixo: digita 3, grava −3 */
  const calc = t => { const s = String(t ?? "").trim(); if (!s.startsWith("=")) return null; const e = s.slice(1).replace(/,/g, ".").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
    if (!/^[\d.\s+\-*/()]+$/.test(e)) return null;
    try { const x = Function(`"use strict";return (${e})`)(); return Number.isFinite(x) ? String(Math.round(x * 1000) / 1000) : null; } catch (er) { return null; } };
  const negTol = t => { const s = String(t ?? "").trim().replace(/^[-−]\s*/, ""); return numv(s) ? "-" + s : s; };
  const semMenos = t => { const s = String(t ?? "").trim(); return numv(s) != null ? s.replace(/^[-−]\s*/, "") : s; };
  const apTag = a => a ? `<span class="psd-ap ${a}">${a}</span>` : '<span class="text-mute">–</span>';
  /* update 12: o selo do Ap vira botão (Automático | Aprovar | Reprovar); decidido à mão = contorno e «manual» com quem e quando */
  const dmyh = s => s ? `${String(s).slice(8, 10)}/${String(s).slice(5, 7)} ${String(s).slice(11, 16)}` : "";
  const apBtn = (alvo, ef, auto, m, por, em, so) => so ? `${apTag(ef)}${m ? `<span class="psd-apman m${m}" title="Decidido à mão">manual</span>` : ""}`
    : `<button type="button" class="psd-apbtn${m ? " man m" + m : ""}" data-apm="${alvo}" data-auto="${auto || ""}" data-m="${m}" aria-haspopup="menu"
        title="${m ? `Decidido à mão${por ? " por " + esc(por) : ""}${em ? " em " + dmyh(em) : ""}; a conta dá ${auto || "–"}` : "Ap pela conta; clique para aprovar ou reprovar à mão"}">${apTag(ef)}${m ? '<span class="psd-apman">manual</span>' : ""}</button>`;
  /* menu do Ap: escolhe e chama ok("" | "A" | "R") */
  const menuAp = (btn, ok) => { document.querySelectorAll(".psd-apmenu").forEach(x => x.remove());
    const m = btn.dataset.m, auto = btn.dataset.auto, r = btn.getBoundingClientRect(), menu = document.createElement("div");
    menu.className = "psd-menu psd-apmenu"; menu.setAttribute("role", "menu");
    const op = (v, t) => `<button type="button" role="menuitemradio" aria-checked="${m === v}" class="psd-opt${m === v ? " on" : ""}" data-v="${v}">${t}</button>`;
    menu.innerHTML = op("", `Automático <span class="n">${auto || "–"}</span>`) + op("A", '<span class="psd-ap A">A</span> Aprovar') + op("R", '<span class="psd-ap R">R</span> Reprovar');
    document.body.appendChild(menu);
    Object.assign(menu.style, { position: "fixed", zIndex: 80, top: Math.min(innerHeight - menu.offsetHeight - 8, r.bottom + 4) + "px", left: Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left)) + "px" });
    const fecha = e => { if (e && menu.contains(e.target)) return; menu.remove(); document.removeEventListener("pointerdown", fecha, true); };
    setTimeout(() => document.addEventListener("pointerdown", fecha, true));
    menu.addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return; fecha(); ok(b.dataset.v); });
    menu.addEventListener("keydown", e => { if (e.key === "Escape") fecha(); });
    menu.querySelector(".on, button").focus(); };

  /* ======================= bancada ======================= */
  function bancada(el, vid, o = {}) {
    let v = null, passo = null, armado = null, timer = null, sel = null, base = null, esc3 = null, tecla3 = null, modo = "marcar", cur3 = null, editImg = false;          // cur3: a medida da faixa do passo 3 (update 11)
    const zoom = {}, desfazer = [];          // zoom e posição de cada desenho no passo 3 (ficam ao trocar de passo); números postos (Ctrl+Z)
    const ro = () => v.status !== "andamento";
    /* versão leve do desenho (JPEG 1600 px); o endereço só muda quando a imagem muda (img_ver), então o navegador reaproveita */
    const src = n => `/api/validacao/${vid}/img/${n}.png?tela=1&u=${v.img_ver[n] || 0}`;
    const imgPerfect = () => v.imagens.perfect_limpo ? "perfect_limpo" : "perfect";
    const PASSOS = ["Desenhos", "Família", "Medidas", "Revisão e aprovação"];
    const des = () => v.kind === "des", fotos = () => v.dados.fotos || [], MAXF = 25;          // update 35: até 25 fotos (update 33: 10; antes 6)
    const pronto1 = () => v.imagens.fornecedor && (v.imagens.perfect || (des() && fotos().length > 0));          // update 36: DES = fornecedor + projeto ou fotos
    const sub = i => { const c = conta(v.dados.linhas), nfo = fotos().length;
      return [!pronto1() ? "falta enviar" : des() ? (nfo ? `fornecedor e ${nfo} foto${nfo === 1 ? "" : "s"}` : "fornecedor e projeto") : v.dados.mascara.length ? "máscara limpa" : "PERFECT e fornecedor", FAM(v.family) || "modelo F-008",
              c.linhas ? `${nf(c.conferidas)} de ${nf(c.linhas)} conferidas` : "leitura e conferência", ro() ? ST[v.status][0] : "F-008 em xlsx e pdf"][i]; };
    const feito = i => { const c = conta(v.dados.linhas); return [pronto1(), !!v.family, c.linhas > 0 && c.conferidas === c.linhas, ro()][i]; };
    const inicial = () => ro() ? 3 : !pronto1() ? 0 : !v.family ? 1 : 2;

    const topo = () => `<div class="psd-banc-top">
        ${o.voltar ? `<a class="psd-vvolta" href="${o.voltar}">${ico("chevron-right", "sm")}<span>Voltar à lista</span></a>` : ""}
        <span class="id">${PSD.fcod(null, v.code)}</span>${ro() ? `<span class="psd-vrevn" title="Revisão do teste (último REV do nome do F-008)">Rev.${String(v.revisao || 0).padStart(2, "0")}</span>`
          : `<button type="button" class="psd-vrevn" data-rev title="Trocar o número da revisão (vai no F-008)">Rev.${String(v.revisao || 0).padStart(2, "0")}${ico("pencil", "sm")}</button>`}<span class="desc">${esc([v.info.description, v.info.vehicle].filter(Boolean).join(", "))}</span>
        <dl class="psd-par"><div><dt>Fornecedor</dt><dd>${esc(v.supplier || "–")}</dd></div><div><dt>Cód. fornecedor</dt><dd>${esc(v.supplier_code || "–")}</dd></div>
          <div><dt>Família</dt><dd>${esc(FAM(v.family) || "–")}</dd></div><div><dt>Tipo</dt><dd>${esc(FAM(v.kind_label))}</dd></div>
          ${v.par ? `<div><dt>Lado</dt><dd>${esc(v.par.meu)}, par ${v.par.validacao ? `<a class="psd-vpar" href="#" data-irpar="${v.par.validacao.id}">${esc(v.par.code)} (${esc(v.par.lado)})</a>` : esc(`${v.par.code} (${v.par.lado})`)}</dd></div>` : ""}</dl>
        <span class="dir">${badge(ST[v.status][0], ST[v.status][1])}<span id="vsalvo" class="text-xs text-mute">${ro() ? "concluída em " + dmy(v.concluida_em) : v.updated_at ? "rascunho salvo " + String(v.updated_at).slice(11, 16) : ""}</span>
          <button type="button" class="psd-vx" data-excluir title="Excluir esta revisão" aria-label="Excluir esta revisão">${ico("trash-2", "sm")}</button></span></div>
      <div class="psd-passos" role="tablist">${PASSOS.map((t, i) => `<button type="button" role="tab" data-passo="${i}" aria-selected="${i === passo}" class="${feito(i) ? "feito" : ""}">${i + 1} · ${t}<small>${esc(sub(i))}</small></button>`).join("")}</div>`;
    const redesenharTopo = () => { const t = $("#vtopo", el); if (t) t.innerHTML = topo(); };
    const desenhar = () => { el.innerHTML = `<div class="psd-banc"><div id="vtopo">${topo()}</div><div id="vbc"></div></div>`; corpo(); };
    const corpo = () => { document.querySelectorAll("body > .psd-vdes.cheio").forEach(x => x.remove()); document.body.classList.remove("psd-vcheio"); esc3 = null;
      const c = $("#vbc", el); c.innerHTML = [passo1, passo2, passo3, passo4][passo](); [ligar1, ligar2, ligar3, ligar4][passo](c); };
    const ir = i => { passo = i; redesenharTopo(); corpo(); };
    const salvar = async (b, redesenha = false) => { try { v = await JS(`/${vid}`, "PATCH", b); redesenharTopo(); if (redesenha) corpo(); } catch (e) { TW.erro(e); if (redesenha) corpo(); } };
    const salvarLinhas = () => { clearTimeout(timer); timer = setTimeout(() => salvar({ linhas: v.dados.linhas }), 700); };
    const rodape = (prox, txt) => prox == null ? "" : `<div class="psd-vrodape"><button type="button" class="psd-btn" data-ir="${prox}">${esc(txt)}${ico("chevron-right", "sm")}</button></div>`;
    const drop = (lado, rot) => ro() ? empty("Sem desenho.") : `<label class="psd-drop" data-drop="${lado}">${ico("upload", "lg")}<b>Enviar ${esc(rot)}</b><span>PDF, PNG ou JPG; arraste o arquivo para cá ou clique</span><input type="file" accept=".pdf,.png,.jpg,.jpeg,.bmp,.webp" data-up="${lado}" hidden></label>`;
    const trocar = lado => ro() ? "" : `<label class="psd-btn sm">${ico("upload", "sm")}Trocar arquivo<input type="file" accept=".pdf,.png,.jpg,.jpeg,.bmp,.webp" data-up="${lado}" hidden></label>`;
    const enviar = async (lado, f) => { if (!f) return; const fd = new FormData(); fd.append("file", f); const nfo = fotos().length;
      if (des() && lado === "perfect" && nfo && !(await TW.confirmar({ titulo: `Trocar ${nfo === 1 ? "a foto" : `as ${nfo} fotos`} pelo projeto PERFECT?`, texto: "As fotos saem desta validação.", botao: "Trocar" }))) return;
      try { v = await TW.enviar(`/api/validacao/${vid}/desenho/${lado}`, fd, [f]); redesenharTopo(); corpo(); const ln = v.lido_do_nome || {};
        TW.toast(lado === "perfect" ? "Desenho PERFECT enviado." : ln.supplier ? `Desenho do fornecedor enviado. Pelo nome do arquivo: ${ln.supplier}${ln.supplier_code ? ", código " + ln.supplier_code : ""}.` : "Desenho do fornecedor enviado. O nome do arquivo não traz o fornecedor: informe abaixo."); } catch (e) { TW.erro(e); } };
    const irPara = id => { location.href = (o.base || location.pathname) + "?" + new URLSearchParams({ ...(o.params || {}), v: id }); };
    const ligarEnvio = c => {
      c.querySelectorAll("[data-up]").forEach(i => i.addEventListener("change", () => enviar(i.dataset.up, i.files[0])));
      c.querySelectorAll("[data-drop]").forEach(z => { z.addEventListener("dragover", e => { e.preventDefault(); z.classList.add("sobre"); }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
        z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); enviar(z.dataset.drop, e.dataTransfer.files[0]); }); });
      c.querySelectorAll("[data-ir]").forEach(b => b.addEventListener("click", () => ir(+b.dataset.ir)));
    };

    /* ---------- passo 1: desenhos ---------- */
    /* update 36: em DESENVOLVIMENTO a esquerda é o projeto PERFECT OU as fotos (um anexo só; um troca o outro); a direita é o desenho do fornecedor, como no R-D */
    /* update 39 · Q3: as ferramentas da máscara ficam recolhidas em «Editar imagem»; fechado, arrastar no desenho não seleciona */
    const ferrPerfect = extra => ro() ? "" : `<div class="psd-ferr"><button type="button" class="psd-btn sm" data-editimg aria-expanded="${editImg}">${ico("pencil", "sm")}<span>${editImg ? "Fechar edição" : "Editar imagem"}</span></button>
            ${v.dados.mascara.length ? `<span class="psd-ferr-dica">máscara limpa (${nf(v.dados.mascara.length)})</span>` : ""}<span class="ml-auto">${extra}${trocar("perfect")}</span></div>
          <div class="psd-ferr psd-ferr-ed" data-ferred ${editImg ? "" : "hidden"}><span class="psd-ferr-dica">${ico("square-dashed", "sm")}Arraste para selecionar</span>
            <button type="button" class="psd-btn sm" data-m="apagar" title="Delete">${ico("eraser", "sm")}Apagar seleção</button><button type="button" class="psd-btn sm" data-m="manter">${ico("crop", "sm")}Manter só a seleção</button>
            <button type="button" class="psd-btn sm" data-m="desfazer" ${v.dados.mascara.length ? "" : "disabled"}>${ico("rotate-ccw", "sm")}Desfazer</button></div>`;
    const blocoPerfect = (extra = "") => `${ferrPerfect(extra)}<div class="psd-papel psd-masc${editImg ? " edita" : ""}" id="vpm" tabindex="0" aria-label="Desenho PERFECT: arraste para selecionar a área da máscara"><canvas></canvas><div class="psd-sel" hidden></div></div>`;
    const blocoFotos = () => `<div class="psd-vfotos">${fotos().map((f, k) => `<div class="psd-vfoto"><img alt="Foto ${k + 1}" src="/api/validacao/${vid}/img/foto_${f.n}.png?tela=1&u=${f.n}"><span class="n">${k + 1}</span>
            ${ro() ? (f.legenda ? `<span class="leg">${esc(f.legenda)}</span>` : "") : `<button type="button" class="x" data-ftira="${f.n}" aria-label="Tirar a foto ${k + 1}" title="Tirar a foto">${ico("x", "sm")}</button><input data-fleg="${f.n}" value="${esc(f.legenda || "")}" maxlength="80" placeholder="Legenda (opcional)" aria-label="Legenda da foto ${k + 1}">`}</div>`).join("")}
          ${ro() || fotos().length >= MAXF ? "" : `<label class="psd-drop" data-fdrop>${ico("image", "lg")}<b>Soltar fotos aqui</b><span>ou Ctrl+V; cabem mais ${MAXF - fotos().length}</span><input type="file" accept=".png,.jpg,.jpeg,.bmp,.webp" multiple data-fup hidden></label>`}</div>`;
    const anexoDes = () => v.imagens.perfect ? blocoPerfect(ro() ? "" : `<label class="psd-btn sm">${ico("image", "sm")}Trocar pelas fotos<input type="file" accept=".png,.jpg,.jpeg,.bmp,.webp" multiple data-fup hidden></label>`)
      : fotos().length ? blocoFotos() + (ro() ? "" : `<div class="psd-ferr mt-3"><span class="ml-auto"><label class="psd-btn sm">${ico("file", "sm")}Trocar pelo projeto PERFECT<input type="file" accept=".pdf,.png,.jpg,.jpeg,.bmp,.webp" data-up="perfect" hidden></label></span></div>`)
      : ro() ? empty("Sem projeto nem fotos.") : `${drop("perfect", "o projeto PERFECT")}<div class="mt-3">${blocoFotos()}</div>`;
    const passo1 = () => `<div class="psd-vdois">
      <section><h3>${des() ? "Projeto PERFECT ou fotos" : "Desenho PERFECT"}${des() && fotos().length ? ` <span class="psd-vsub-n">${nf(fotos().length)} de ${MAXF} fotos</span>` : ""}</h3>
        <p class="psd-vsub">${des() ? "Um ou outro; vai no F-008 em «Drawing image and/or picture of OEM/Reference» (as fotos em grade)" : "Vai no F-008 em «Drawing image and/or picture of OEM/Reference»"}</p>
        ${des() ? anexoDes() : v.imagens.perfect ? blocoPerfect() : drop("perfect", "o desenho PERFECT")}</section>
      <section><h3>Desenho do fornecedor</h3><p class="psd-vsub">Recebe os números das medidas; vai no F-008 em «Drawing image and/or Sample received»</p>
        ${v.imagens.fornecedor ? `${ro() ? "" : `<div class="psd-ferr"><span class="ml-auto">${trocar("fornecedor")}</span></div>`}<div class="psd-papel"><img alt="Desenho do fornecedor" src="${src("fornecedor")}"></div>${lidoBox()}` : drop("fornecedor", "o desenho do fornecedor")}
        <div class="psd-vcampos">
          <label><span>Fornecedor</span><input data-c="supplier" list="vforn" value="${esc(v.supplier || "")}" ${pre("supplier")} ${ro() ? "disabled" : ""}><datalist id="vforn">${(v.info.suppliers || []).map(s => `<option value="${esc(s)}">`).join("")}</datalist>${deOnde("supplier")}<span data-cf="supplier">${confNota("supplier")}</span></label>
          <label><span>Código do fornecedor${des() ? " (opcional)" : ""}</span><input data-c="supplier_code" value="${esc(v.supplier_code || "")}" placeholder="Nº do desenho, ex.: DQ41746" ${pre("supplier_code")} ${ro() ? "disabled" : ""}>${deOnde("supplier_code")}<span data-cf="supplier_code">${confNota("supplier_code")}</span></label>
          <label><span>Recebido em</span><input data-c="received_at" type="date" value="${esc(v.received_at || "")}" ${ro() ? "disabled" : ""}></label>
        </div>${avisoCod()}${baixaDes()}</section></div>${rodape(1, "Próximo: família")}`;
    /* update 39 · Q4–Q7: o que o Claude leu no carimbo do desenho do fornecedor (ao enviar), conferido com a validação; código PERFECT diferente só avisa */
    const lidoBox = () => { const cf = v.confere, l = cf && cf.lido, pode = v.ia.ok && !ro();
      const bt = pode ? `<button type="button" class="psd-btn sm" data-lercb>${ico("refresh-cw", "sm")}${l ? "Ler de novo" : "Ler o carimbo"}</button>` : "";
      if (l) return `<div class="psd-vlido">${ico("sparkles", "sm")}<span class="r">Lido no desenho</span><span class="v">${[["código PERFECT", l.codigo_perfect], ["fornecedor", l.fornecedor], ["código do fornecedor", l.codigo_fornecedor]]
        .map(([t, x]) => `<span><small>${t}</small><b>${esc(x || "–")}</b></span>`).join("")}</span><span class="q">${l.em ? "ao enviar, " + dmyh(l.em) : ""}${bt}</span></div>`;
      if (v.carimbo_erro && !ro()) return `<div class="psd-vlido erro">${ico("triangle-alert", "sm")}<span class="r">O carimbo não foi lido: ${esc(v.carimbo_erro)}</span><span class="q">${bt}</span></div>`;
      return v.ia.ligada && !ro() ? `<div class="psd-vlido">${ico("sparkles", "sm")}<span class="r">O carimbo ainda não foi lido.</span><span class="q">${bt}</span></div>` : ""; };
    const confNota = k => { const cf = v.confere; if (!cf || !cf[k] || !v[k]) return "";
      return cf[k] === "ok" ? `<small class="ok">${ico("check", "sm")}confere com o desenho</small>` : `<small class="dif">${ico("triangle-alert", "sm")}diferente do desenho: ${esc(cf.lido[k === "supplier" ? "fornecedor" : "codigo_fornecedor"])}</small>`; };
    const avisoCod = () => { const cf = v.confere; if (ro() || !cf || cf.code !== "diferente") return "";
      return `<div class="psd-vavc" role="alert">${ico("triangle-alert", "sm")}<span>O desenho mostra o código <b>${esc(cf.lido.codigo_perfect)}</b>, e esta validação é do <b>${esc(v.code)}</b>. ${cf.par ? `É o código do outro lado do par: se o desenho vale para os dois, siga;` : "Confira se é o arquivo certo; se o desenho vale para o par (LD/LE), siga;"} a aprovação vai pedir confirmação.</span></div>`; };
    const nomeDes = () => String(v.nome_desenho || "").replace(/\.pdf$/i, "") + ".pdf";
    const baixaDes = () => !v.imagens.fornecedor || !v.nome_desenho ? "" : `<div class="psd-vbaixa">${ico("file", "sm")}<span class="min-w-0"><b data-nomedes>${esc(nomeDes())}</b><small>${ro() ? "o nome com que foi para Desenhos e para o G:" : "o arquivo que chegou sai em PDF, com o nome que vai para Desenhos e para o G:"}</small></span>
        <a class="psd-btn sm" href="/api/validacao/${vid}/arquivo/desenho" download>${ico("download", "sm")}Baixar desenho renomeado</a></div>`;
    /* update 33 · Q3: fornecedor e código preenchidos pelo app (nome do arquivo ou carimbo) ficam em itálico azul, com a origem embaixo, até serem digitados */
    const origem = k => ((v.dados.origem_forn || {})[k] || ""), auto = k => v[k] && ["nome", "carimbo"].includes(origem(k));
    const pre = k => auto(k) ? 'class="pre"' : "";
    const deOnde = k => auto(k) ? `<small class="${origem(k) === "carimbo" ? "lido" : ""}">${origem(k) === "carimbo" ? ico("sparkles", "sm") + "lido no carimbo do desenho" : "do nome do arquivo"}</small>` : "";
    /* fotos (update 29): várias de uma vez, uma por envio; a lista volta do servidor a cada uma */
    const enviarFotos = async fs => { const lista = [...(fs || [])].filter(f => /^image\//.test(f.type) || /\.(png|jpe?g|bmp|webp)$/i.test(f.name)); if (!lista.length) return;
      if (v.imagens.perfect && !(await TW.confirmar({ titulo: "Trocar o projeto PERFECT pelas fotos?", texto: "O projeto sai desta validação.", botao: "Trocar" }))) return;
      const livres = MAXF - fotos().length; if (lista.length > livres) TW.toast(`Cabem mais ${livres} foto(s): as outras ficaram de fora.`, { tom: "aviso" });
      for (const f of lista.slice(0, Math.max(0, livres))) { const fd = new FormData(); fd.append("file", f, f.name || "foto.png");
        try { v = await TW.enviar(`/api/validacao/${vid}/foto`, fd, [f]); } catch (e) { TW.erro(e); break; } }
      redesenharTopo(); corpo(); };
    const listaFotos = () => fotos().map(f => ({ n: f.n, legenda: f.legenda || "" }));
    const ligar1 = c => {
      ligarEnvio(c);
      c.querySelectorAll("[data-c]").forEach(i => i.addEventListener("change", async () => { await salvar({ [i.dataset.c]: i.value });
        c.querySelectorAll("[data-cf]").forEach(x => x.innerHTML = confNota(x.dataset.cf)); const n = c.querySelector("[data-nomedes]"); if (n) n.textContent = nomeDes(); }));
      const lc = c.querySelector("[data-lercb]");
      if (lc) lc.addEventListener("click", async () => { lc.disabled = true; lc.innerHTML = `${ico("loader-circle", "sm psd-gira")}Lendo o carimbo…`;
        try { v = await JS(`/${vid}/carimbo`, "POST"); redesenharTopo(); corpo(); TW.toast("Carimbo lido."); } catch (e) { TW.erro(e); corpo(); } });
      const ed = c.querySelector("[data-editimg]");
      if (ed) ed.addEventListener("click", () => { editImg = !editImg; ed.setAttribute("aria-expanded", editImg); ed.querySelector("span").textContent = editImg ? "Fechar edição" : "Editar imagem";
        const f = c.querySelector("[data-ferred]"); if (f) f.hidden = !editImg; const b = $("#vpm", c); if (b) b.classList.toggle("edita", editImg); });
      c.querySelectorAll("[data-fup]").forEach(i => i.addEventListener("change", () => enviarFotos(i.files)));
      c.querySelectorAll("[data-fdrop]").forEach(z => { z.addEventListener("dragover", e => { e.preventDefault(); z.classList.add("sobre"); }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
        z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); enviarFotos(e.dataTransfer.files); }); });
      c.querySelectorAll("[data-fleg]").forEach(i => i.addEventListener("change", () => { const f = fotos().find(x => x.n === +i.dataset.fleg); if (f) f.legenda = i.value; salvar({ fotos: listaFotos() }); }));
      c.querySelectorAll("[data-ftira]").forEach(b => b.addEventListener("click", () => salvar({ fotos: listaFotos().filter(f => f.n !== +b.dataset.ftira) }, true)));
      const box = $("#vpm", c); if (!box) return;
      const cv = box.querySelector("canvas"), sx = box.querySelector(".psd-sel"), ctx = cv.getContext("2d");
      base = new Image(); base.src = src("perfect");
      const pinta = () => { if (!base.naturalWidth) return; cv.width = base.naturalWidth; cv.height = base.naturalHeight; ctx.drawImage(base, 0, 0); const W = cv.width, H = cv.height;
        for (const op of v.dados.mascara) { const [x, y, w, h] = op.r, r = [x * W, y * H, w * W, h * H];
          if (op.t === "apagar") { ctx.fillStyle = "#fff"; ctx.fillRect(...r); }
          else { const d = ctx.getImageData(...r.map(Math.round)); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); ctx.putImageData(d, Math.round(r[0]), Math.round(r[1])); } } };
      base.onload = pinta;
      if (ro()) return;
      const fr = e => { const b = cv.getBoundingClientRect(); return [Math.min(Math.max((e.clientX - b.left) / b.width, 0), 1), Math.min(Math.max((e.clientY - b.top) / b.height, 0), 1)]; };
      const mostra = () => { if (!sel) { sx.hidden = true; return; } const [x, y, w, h] = sel; Object.assign(sx.style, { left: x * 100 + "%", top: y * 100 + "%", width: w * 100 + "%", height: h * 100 + "%" }); sx.hidden = false; };
      let ini = null;
      box.addEventListener("pointerdown", e => { if (e.button !== 0 || !editImg) return; box.focus(); box.setPointerCapture(e.pointerId); ini = fr(e); sel = [...ini, 0, 0]; mostra(); });
      box.addEventListener("pointermove", e => { if (!ini) return; const p = fr(e); sel = [Math.min(ini[0], p[0]), Math.min(ini[1], p[1]), Math.abs(p[0] - ini[0]), Math.abs(p[1] - ini[1])]; mostra(); });
      box.addEventListener("pointerup", () => { ini = null; if (sel && (sel[2] < 0.004 || sel[3] < 0.004)) { sel = null; mostra(); } });
      const op = async t => {
        if (t === "desfazer") { v.dados.mascara.pop(); }
        else { if (!sel) return TW.toast("Arraste no desenho para selecionar a área primeiro.", { tom: "aviso" }); v.dados.mascara.push({ t, r: sel }); sel = null; mostra(); }
        pinta(); c.querySelector('[data-m="desfazer"]').disabled = !v.dados.mascara.length; await salvar({ mascara: v.dados.mascara });
      };
      c.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => op(b.dataset.m)));
      box.addEventListener("keydown", e => { if ((e.key === "Delete" || e.key === "Backspace") && sel) { e.preventDefault(); op("apagar"); } else if (e.key === "Escape") { sel = null; mostra(); }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && v.dados.mascara.length) { e.preventDefault(); op("desfazer"); } });
    };

    /* ---------- passo 2: família ---------- */
    const passo2 = () => { const f = v.familias.find(x => x.v === v.family);
      return `<div class="psd-vfam"><div class="psd-rot">Família do amortecedor (modelo F-008)</div>
        <div class="psd-est psd-linha" role="group" aria-label="Família">${v.familias.map(x => `<button type="button" data-fam="${esc(x.v)}" aria-pressed="${x.v === v.family}" ${ro() ? "disabled" : ""}><span class="t">${esc(x.l)}</span><span class="n" title="medidas no modelo">${nf(x.n)}</span></button>`).join("")}</div>
        ${!v.family && v.info.family ? notice(`A família do item no catálogo é «${esc(FAM(v.info.family))}», que não tem modelo F-008. Escolha o modelo mais próximo.`, "amber") : ""}
        <label class="psd-switch"><input type="checkbox" data-mola ${v.dados.mola ? "checked" : ""} ${ro() ? "disabled" : ""}><span class="tr" aria-hidden="true"></span><span class="tx"><b>Item com mola</b><small>Acrescenta a medida LMAX2, logo abaixo do LMAX</small></span></label>
        ${f ? `<div class="psd-vlista"><div class="psd-rot">Medidas desta validação, na ordem do F-008</div><ol>${(v.dados.linhas.length ? v.dados.linhas.map(l => l.nome) : f.medidas).map(m => `<li${m === "LMAX2" ? ' class="mola"' : ""}>${esc(m)}</li>`).join("")}</ol></div>` : empty("Escolha a família para ver as medidas do modelo.")}
      </div>${rodape(v.family ? 2 : null, "Próximo: medidas")}`; };
    const ligar2 = c => { ligarEnvio(c);
      c.querySelectorAll("[data-fam]").forEach(b => b.addEventListener("click", async () => { const nova = b.dataset.fam; if (nova === v.family) return;
        if (v.family && conta(v.dados.linhas).linhas && !(await TW.confirmar({ titulo: `Trocar para ${FAM(nova)}?`, texto: "As medidas com o mesmo nome guardam os valores; as que não existem no outro modelo saem da tabela.", botao: "Trocar a família" }))) return;
        salvar({ family: nova }, true); }));
      const ml = c.querySelector("[data-mola]"); if (ml) ml.addEventListener("change", () => salvar({ mola: ml.checked }, true)); };

    /* ---------- passo 3: medidas ----------
       Digitação no desenho (padrão, sem API): «Digitar no desenho» marca a linha; o clique na cota abre o campo ali mesmo (PERFECT: valor e tolerâncias,
       «553±3» já separa; fornecedor: valor). Enter grava, põe o número no desenho e passa para a próxima linha. Roda do mouse aproxima, arrastar move,
       «Tela cheia» abre o desenho grande. Com a leitura pelo Claude ligada em Configurações, aparece também «Ler medidas com o Claude». */
    /* update 11: número redondo com a cor da situação da linha (falta conferir · conferida · reprovada) e maior na medida atual */
    const estMk = l => ap(l) === "R" ? " rep" : l.conferida ? " ok" : "";
    const apCel = (l, i) => apBtn(`l${i}`, ap(l), apAuto(l), manual(l.ap_manual), l.ap_por, l.ap_em, ro());
    const marca = (l, i, lado) => l[lado] ? `<span class="psd-mk${estMk(l)}${armado === i ? " atual" : ""}" data-i="${i}" style="left:${l[lado][0] * 100}%;top:${l[lado][1] * 100}%" title="${esc(l.n + " " + l.nome)}">${l.n}</span>` : "";
    const marcas = lado => v.dados.linhas.map((l, i) => marca(l, i, lado)).join("");
    const LADO = { pp: "PERFECT", pf: "fornecedor" };
    const linha = (l, i) => { const dis = ro() ? "disabled" : "", a = ap(l);
      return `<tr data-i="${i}" class="${armado === i ? "armada" : ""}">
        <td><button type="button" class="psd-num${armado === i ? " armado" : ""}" data-arma="${i}" ${dis} title="Digitar esta medida no desenho">${l.n}</button></td>
        <td class="nome">${!ro() ? `<input data-k="nome" class="nm" value="${esc(l.nome)}" title="Nome da cota no F-008 (só nesta validação)" aria-label="Nome da cota em inglês">` : `<span>${esc(l.nome)}</span>`}${l.obs ? `<small title="${esc(l.obs)}">${esc(l.obs)}</small>` : ""}</td>
        ${["p", "f", "tm", "tn"].map(k => `<td>${k === "tn" ? '<span class="psd-neg">' : ""}<input data-k="${k}" ${k === "tn" ? "data-neg" : ""} value="${esc((k === "tn" ? semMenos(l[k]) : l[k]) || "")}" class="r${k === "p" && l.fonte_p ? " pre" : ""}" ${k === "p" && l.fonte_p ? `title="Já preenchido: ${esc(l.fonte_p)}. Confira."` : ""} ${dis} aria-label="${{ p: "PERFECT", f: "Fornecedor", tm: "Tolerância +", tn: "Tolerância − (o sinal já está no campo)" }[k]}">${k === "tn" ? "</span>" : ""}</td>`).join("")}
        <td class="c" data-ap>${apCel(l, i)}</td>
        <td><input data-k="melhoria" value="${esc(l.melhoria || "")}" ${dis} aria-label="Melhoria (Improve)"></td>
        <td class="c"><input type="checkbox" data-k="conferida" ${l.conferida ? "checked" : ""} ${dis} aria-label="Conferida"></td>
        <td>${!ro() ? `<button type="button" class="psd-vx" data-tira="${i}" aria-label="Excluir a medida ${esc(l.nome)}" title="Excluir a medida desta validação">${ico("x", "sm")}</button>` : ""}</td></tr>`; };
    const papel = (lado, titulo, extra, img) => `<div class="psd-vdes" data-des="${lado}"><h4><span class="tt">${titulo}${extra ? `<small>${extra}</small>` : ""}</span>
        <span class="psd-zctl">${img ? `<button type="button" data-z="mais" aria-label="Aproximar">${ico("plus", "sm")}</button><button type="button" data-z="menos" aria-label="Afastar"><b>−</b></button><button type="button" data-z="ajustar">Ajustar</button><button type="button" data-z="cheia">Tela cheia</button>` : ""}</span></h4>
      <div class="psd-papel" data-lado="${lado}">${img ? `<div class="psd-zoom"><img alt="" src="${img}">${marcas(lado)}</div>` : empty("Sem desenho.")}</div></div>`;
    /* update 11 (maquete aprovada em 01/12/2026): faixa de UMA medida por vez embaixo dos desenhos. A medida da faixa fica «armada»: clicar a cota no desenho
       põe o número (ou abre o campo, em «Marcar e digitar») e passa para a próxima; ‹ › e Enter andam; os campos são os mesmos da tabela (que fica recolhida). */
    const faixa3 = () => { const L = v.dados.linhas; if (!L.length) return ""; const i = Math.min(cur3, L.length - 1), l = L[i], dis = ro() ? "disabled" : "";
      /* update 39 · Q3: «mm» dentro do campo (só quando a medida é número), «+» e «−» fixos nas tolerâncias */
      const mm = [l.p, l.f].every(x => !String(x || "").trim() || numv(x) != null), sinal = { tm: "+", tn: "−" };
      const campo = (k, rot, cls = "") => `<label><span>${rot}</span><span class="psd-vin${sinal[k] ? " pre" : ""}${mm ? " suf" : ""}">${sinal[k] ? `<i aria-hidden="true">${sinal[k]}</i>` : ""}<input data-fk="${k}" ${k === "tn" ? "data-neg" : ""} class="${cls}" value="${esc((k === "tn" ? semMenos(l[k]) : l[k]) || "")}" ${dis} aria-label="${rot}${k === "tn" ? " (o sinal já está no campo)" : ""}"${k === "p" && l.fonte_p ? ` title="Já preenchido: ${esc(l.fonte_p)}. Confira."` : ""}>${mm ? '<em aria-hidden="true">mm</em>' : ""}</span></label>`;
      return `<button type="button" class="psd-vnav ant" data-nav="-1" aria-label="Medida anterior">${ico("chevron-right")}</button>
        <div class="qual"><span class="psd-mk${estMk(l)} atual"><b>${l.n}</b></span><div><b>${esc(l.nome)}</b><span>Medida ${i + 1} de ${L.length}${armado === i && !ro() ? ", clique a cota no desenho" : ""}</span></div></div>
        <div class="campos">${campo("p", "PERFECT")}${campo("tm", "Tol. +", "tol")}${campo("tn", "Tol. −", "tol")}${campo("f", "Fornecedor")}<label><span>Situação</span><span class="ap" data-fap>${apCel(l, i)}</span></label>
          <span class="pos" aria-label="Número nos desenhos">${v.imagens.perfect ? `<span class="${l.pp ? "on" : ""}">PERFECT</span>` : ""}<span class="${l.pf ? "on" : ""}">Fornecedor</span></span></div>
        <div class="dir"><button type="button" class="psd-vconf" data-fconf aria-pressed="${!!l.conferida}" ${dis}>${ico("check", "sm")}Conferida</button>
          <button type="button" class="psd-vnav" data-nav="1" aria-label="Próxima medida">${ico("chevron-right")}</button></div>`; };
    const modoSeg = () => ro() ? "" : `<span class="psd-vmodo-r">Clique no desenho:</span><span class="psd-seg sm" role="group" aria-label="Ao clicar a cota no desenho"><button type="button" data-modo="marcar" aria-pressed="${modo === "marcar"}" title="Guarda onde está a cota e passa para a próxima medida">Só marcar</button><button type="button" data-modo="digitar" aria-pressed="${modo === "digitar"}" title="Guarda onde está a cota e abre o campo do valor ali mesmo">Marcar e digitar</button></span>
      <small class="psd-vmodo-d">${modo === "marcar" ? "Guarda onde está a cota e passa para a próxima." : "Guarda onde está a cota e abre o campo do valor."}</small>`;
    const passo3 = () => { const c = conta(v.dados.linhas), lida = v.leitura_em, podeLer = v.ia.ok && !ro() && pronto1() && v.family;
      if (cur3 == null || cur3 >= v.dados.linhas.length) { const k = v.dados.linhas.findIndex(l => !l.conferida); cur3 = k < 0 ? 0 : k; }
      return `<div class="psd-vmedidas"><div class="min-w-0">
        <div class="psd-vleit"><span class="info">${lida ? `<b>${nf(c.linhas)} ${c.linhas === 1 ? "medida" : "medidas"}</b>, lidas pelo Claude em ${dmy(lida)} às ${String(lida).slice(11, 16)}; <b>${nf(c.conferidas)}</b> ${c.conferidas === 1 ? "conferida" : "conferidas"}`
            : c.linhas ? `<b>${nf(c.linhas)} ${c.linhas === 1 ? "medida preenchida" : "medidas preenchidas"}</b>, <b>${nf(c.conferidas)}</b> ${c.conferidas === 1 ? "conferida" : "conferidas"}` : "Nenhuma medida preenchida ainda"}</span>
          ${ro() ? "" : `<span class="dir">
            ${v.imagens.perfect && v.imagens.fornecedor ? `<button type="button" class="psd-btn sm" data-sobrepor>${ico("layers", "sm")}Sobrepor</button>` : ""}
            ${v.ia.ligada ? `<button type="button" class="psd-btn sm ${lida || !v.ia.ok ? "" : "prim"}" data-ler ${podeLer ? "" : "disabled"}>${ico("sparkles", "sm")}${lida ? "Ler de novo" : "Ler medidas com o Claude"}</button>` : ""}
            <button type="button" class="psd-btn sm" data-mais ${v.dados.linhas.length >= 25 ? "disabled" : ""}>${ico("plus", "sm")}Adicionar medida</button>
            ${c.linhas ? `<button type="button" class="psd-btn sm" data-confa>${ico("check", "sm")}Conferir as que deram A</button>` : ""}</span>`}</div>
        ${v.ia.ligada && !v.ia.ok && !ro() ? notice(`${esc(v.ia.motivo)} Enquanto isso, digite as medidas no desenho.`, "amber") : ""}
        ${(() => { const op = v.dados.origem_par; if (!op || ro()) return "";
          return `<div class="psd-vaviso">${ico("arrow-left-right", "sm")}<span>Copiado de <b>${esc(op.code)} (${esc(op.lado)})</b>, ${op.decisao === "aprovada" ? "aprovado" : "reprovado"} em ${dmy(op.em)}: medidas, conferência e posições dos números. Confira as posições neste desenho; se ele for espelhado, use «Espelhar posições».</span>
            <button type="button" class="psd-btn sm" data-espelhar="ambos">${ico("arrow-left-right", "sm")}Espelhar posições</button></div>`; })()}
        ${(() => { if (ro()) return ""; const r = v.reaproveitar || {}, ks = ["pp", "pf"].filter(k => r[k]); if (!ks.length) return "";
          const de = ks.map(k => k === "pp" ? `PERFECT de ${r.pp.code} (${nf(r.pp.n)} linha${r.pp.n === 1 ? "" : "s"})` : `fornecedor ${r.pf.supplier} de ${r.pf.code} (${nf(r.pf.n)} linha${r.pf.n === 1 ? "" : "s"})`).join(" e ");
          return `<div class="psd-vaviso">${ico("history", "sm")}<span>Dá para reaproveitar as posições dos números: ${esc(de)}. Só entram nas linhas sem número; depois é só corrigir arrastando.</span><button type="button" class="psd-btn sm" data-reap="${ks.join(",")}">Reaproveitar posições</button></div>`; })()}
        <div class="psd-vpilha${des() && !v.imagens.perfect ? " um" : ""}">
          ${des() && !v.imagens.perfect ? "" : papel("pp", des() ? "Projeto PERFECT" : "Desenho PERFECT", v.dados.mascara.length ? "máscara limpa" : "", v.imagens.perfect ? src(imgPerfect()) : "")}
          ${papel("pf", "Desenho do fornecedor", esc([v.supplier, v.supplier_code].filter(Boolean).join(" ")), v.imagens.fornecedor ? src("fornecedor") : "")}
        </div>
        <div class="psd-vleg" aria-hidden="true"><span><i class="psd-mk"></i>falta conferir</span><span><i class="psd-mk ok"></i>conferida</span><span><i class="psd-mk rep"></i>reprovada</span><span><i class="psd-mk atual"></i>medida atual</span><span class="psd-vmodo" id="vmodo">${modoSeg()}</span></div>
        ${v.dados.linhas.length ? `<div class="psd-vfaixa" id="vfaixa">${faixa3()}</div>
          <details class="psd-vtodas"><summary>Ver todas as medidas (${nf(v.dados.linhas.length)})</summary>
          <div class="psd-vtab-w"><table class="psd-vtab"><thead><tr><th>Nº</th><th>Medida</th><th class="r">PERFECT</th><th class="r">Fornecedor</th><th class="r">Tol. +</th><th class="r">Tol. −</th><th class="c">Ap</th><th>Melhoria</th><th class="c">Conferida</th><th></th></tr></thead>
          <tbody>${v.dados.linhas.map(linha).join("")}</tbody></table></div></details>` : empty("Escolha a família no passo 2 para montar a tabela.")}
      </div></div>${rodape(3, "Próximo: revisão e aprovação")}`; };
    /* «553±3» → 553, 3, −3 · «12.1 +0.15/0» → 12.1, 0.15, 0 · «Ø51» → 51 */
    const separa = t => { const s = String(t || "").trim().replace(/^[ØøΦ]\s*/, "");
      let m = s.match(/^(.+?)\s*±\s*([\d.,]+)$/); if (m) return { v: m[1].trim(), tm: m[2], tn: "-" + m[2] };
      m = s.match(/^(.+?)\s*\+\s*([\d.,]+)\s*\/\s*-?\s*([\d.,]+)$/); if (m) return { v: m[1].trim(), tm: m[2], tn: Number(m[3].replace(",", ".")) ? "-" + m[3] : "0" };
      return { v: s }; };
    const ligar3 = c => {
      ligarEnvio(c);
      const foco = i => c.querySelectorAll(".psd-mk, .psd-vtab tr").forEach(x => x.classList.toggle("foco", i != null && x.dataset.i === String(i)));
      const tab = c.querySelector(".psd-vtab");
      const atualiza = i => { const tr = tab && tab.querySelector(`tr[data-i="${i}"]`), l = v.dados.linhas[i]; if (!tr) return;
        ["p", "f", "tm", "tn", "melhoria"].forEach(k => { const x = tr.querySelector(`[data-k="${k}"]`); if (x) x.value = (k === "tn" ? semMenos(l[k]) : l[k]) || ""; }); tr.querySelector("[data-ap]").innerHTML = apCel(l, i);
        const cb = tr.querySelector('[data-k="conferida"]'); if (cb) cb.checked = !!l.conferida; };
      const melhoria = l => { const a = ap(l); if (a === "R" && !l.melhoria && l.p) l.melhoria = `CHANGE TO ${l.p}`.toUpperCase(); else if (a !== "R" && /^CHANGE TO /.test(l.melhoria || "")) l.melhoria = ""; };
      /* update 11: cor dos números da linha i (nos dois desenhos) e a faixa da medida atual */
      const pintaMk = i => { const l = v.dados.linhas[i]; if (!l) return; c.querySelectorAll(`.psd-papel .psd-mk[data-i="${i}"]`).forEach(m => { m.classList.toggle("ok", estMk(l) === " ok"); m.classList.toggle("rep", estMk(l) === " rep"); }); };
      const pintaFaixa = () => { const f = $("#vfaixa", c); if (f) f.innerHTML = faixa3(); const m = $("#vmodo", c); if (m) m.innerHTML = modoSeg(); };
      const armar = i => { armado = ro() || i == null || i >= v.dados.linhas.length ? null : i; if (armado != null) cur3 = armado; pintaFaixa();
        c.querySelectorAll(".psd-papel .psd-mk").forEach(m => m.classList.toggle("atual", +m.dataset.i === armado));
        c.querySelectorAll("[data-arma]").forEach(y => y.classList.toggle("armado", +y.dataset.arma === armado)); c.querySelectorAll(".psd-vtab tr[data-i]").forEach(y => y.classList.toggle("armada", +y.dataset.i === armado));
        c.querySelectorAll(".psd-papel[data-lado]").forEach(p => p.classList.toggle("armado", armado != null));
        if (armado != null) { const tr = tab && tab.querySelector(`tr[data-i="${armado}"]`); if (tr && tr.closest("details[open]")) tr.scrollIntoView({ block: "nearest" }); } };
      /* excluir cota (próximo update, 26/11/2026): qualquer linha sai desta validação (inclusive as da família) e a numeração se refaz; «Desfazer» volta no mesmo lugar */
      const renumera = () => v.dados.linhas.forEach((l, k) => l.n = k + 1);
      const excluirLinha = i => { const l = v.dados.linhas[i]; if (!l) return; clearTimeout(timer);
        v.dados.linhas.splice(i, 1); renumera(); armado = null;
        salvar({ linhas: v.dados.linhas }, true).then(() => { const t = TW.toast(`<span>Medida <b>${esc(l.nome)}</b> excluída desta validação.</span> <button type="button" class="psd-btn sm" data-desf>Desfazer</button>`, { html: true, titulo: "Medida excluída", ms: 8000 });
          t.querySelector("[data-desf]").addEventListener("click", () => { v.dados.linhas.splice(Math.min(i, v.dados.linhas.length), 0, l); renumera(); salvar({ linhas: v.dados.linhas }, true); t.remove(); }); }); };
      /* número no desenho: clicar seleciona; Delete (ou botão direito › «Tirar o número») tira só a posição daquele desenho — os valores da linha ficam; Ctrl+Z devolve */
      let selMk = null;
      const marcaEl = (i, lado) => document.querySelectorAll(`.psd-vdes[data-des="${lado}"] .psd-mk[data-i="${i}"]`);
      const selecionar = (i, lado) => { document.querySelectorAll(".psd-mk.sel").forEach(m => m.classList.remove("sel")); selMk = i == null ? null : { i, lado }; if (selMk) marcaEl(i, lado).forEach(m => m.classList.add("sel")); };
      const tirarNumero = (i, lado) => { const l = v.dados.linhas[i]; if (!l || !l[lado]) return; desfazer.push({ i, lado, antes: l[lado] }); l[lado] = null;
        marcaEl(i, lado).forEach(m => m.remove()); selMk = null; fecharCtx(); salvarLinhas();
        TW.toast(`Número ${l.n} tirado do desenho ${LADO[lado]}; os valores da linha ficam. Ctrl+Z devolve.`, { tom: "info" }); };
      let ctx = null; const fecharCtx = () => { if (ctx) { ctx.remove(); ctx = null; } };
      if (!ro()) c.querySelectorAll(".psd-vdes").forEach(box => box.addEventListener("contextmenu", e => { const m = e.target.closest(".psd-mk"); if (!m) return; e.preventDefault(); fecharCtx();
        const i = +m.dataset.i, lado = box.dataset.des, r = box.getBoundingClientRect(); selecionar(i, lado);
        ctx = Object.assign(document.createElement("div"), { className: "psd-menu psd-vctx" }); ctx.setAttribute("role", "menu");
        ctx.innerHTML = `<button type="button" role="menuitem" class="psd-opt">${ico("x", "sm")}<span>Tirar o número ${v.dados.linhas[i].n} deste desenho</span></button>`;
        Object.assign(ctx.style, { left: e.clientX - r.left + "px", top: e.clientY - r.top + "px" }); box.appendChild(ctx);
        ctx.querySelector("button").addEventListener("click", () => tirarNumero(i, lado)); ctx.querySelector("button").focus(); }));
      document.addEventListener("pointerdown", e => { if (ctx && !ctx.contains(e.target)) fecharCtx(); }, true);
      if (tab) {
        tab.addEventListener("mouseover", e => { const tr = e.target.closest("tr[data-i]"); foco(tr ? tr.dataset.i : null); });
        tab.addEventListener("mouseleave", () => foco(null));
        /* tabela como planilha: Enter ou ↓ desce na mesma coluna, Shift+Enter ou ↑ sobe; colar várias linhas (uma coluna do Excel) preenche para baixo */
        const celula = (i, d) => { const tr = i.closest("tr"), k = i.dataset.k; let alvo = tr; do { alvo = d > 0 ? alvo.nextElementSibling : alvo.previousElementSibling; } while (alvo && !alvo.querySelector(`[data-k="${k}"]`));
          return alvo && alvo.querySelector(`[data-k="${k}"]`); };
        tab.addEventListener("keydown", e => { const i = e.target.closest("input[data-k]"); if (!i || i.type === "checkbox") return;
          const d = (e.key === "Enter" && !e.shiftKey) || e.key === "ArrowDown" ? 1 : (e.key === "Enter" && e.shiftKey) || e.key === "ArrowUp" ? -1 : 0; if (!d) return;
          const x = celula(i, d); e.preventDefault(); if (x) { x.focus(); x.select(); } });
        tab.addEventListener("paste", e => { const i = e.target.closest("input[data-k]"); if (!i || i.type === "checkbox") return;
          const vals = (e.clipboardData || window.clipboardData).getData("text").replace(/\r/g, "").split("\n").map(s => s.split("\t")[0].trim()); while (vals.length && !vals[vals.length - 1]) vals.pop();
          if (vals.length < 2) return; e.preventDefault(); let x = i;
          for (const val of vals) { if (!x) break; x.value = val; x.dispatchEvent(new Event("input", { bubbles: true })); x = celula(x, 1); } });
        tab.addEventListener("input", e => { const i = e.target.closest("[data-k]"); if (!i) return; const tr = i.closest("tr"), l = v.dados.linhas[+tr.dataset.i], k = i.dataset.k;
          if (k === "conferida") l.conferida = i.checked; else l[k] = k === "tn" ? negTol(i.value) : i.value;
          if (k === "p" && l.fonte_p) { delete l.fonte_p; i.classList.remove("pre"); i.removeAttribute("title"); }
          if (["p", "f", "tm", "tn"].includes(k)) { melhoria(l); tr.querySelector("[data-ap]").innerHTML = apCel(l, +tr.dataset.i); tr.querySelector('[data-k="melhoria"]').value = l.melhoria || ""; }
          pintaMk(+tr.dataset.i); if (+tr.dataset.i === cur3) pintaFaixa();
          salvarLinhas(); });
        tab.addEventListener("click", e => { const b = e.target.closest("[data-arma]"), x = e.target.closest("[data-tira]");
          if (b) armar(armado === +b.dataset.arma ? null : +b.dataset.arma);
          if (x) excluirLinha(+x.dataset.tira); });
      }
      /* o ouvinte fica no conteúdo do passo (novo a cada desenho), não em #vbc: em #vbc ele se acumulava a cada troca de passo e «Pular linha» pulava várias */
      c.querySelector(".psd-vmedidas").addEventListener("click", e => { if (e.target.closest("[data-digitar]")) { const i = v.dados.linhas.findIndex(l => !l.pp); armar(i < 0 ? 0 : i); }
        const md = e.target.closest("[data-modo]"); if (md) { modo = md.dataset.modo; armar(armado); }
        const ep = e.target.closest("[data-espelhar]"); if (ep) { clearTimeout(timer); salvar({ linhas: v.dados.linhas, espelhar: ep.dataset.espelhar }, true); }
        const rp = e.target.closest("[data-reap]"); if (rp) { clearTimeout(timer); salvar({ linhas: v.dados.linhas, reaproveitar: rp.dataset.reap.split(",") }, true).then(() => TW.toast("Posições reaproveitadas. Confira e arraste o que mudou.")); }
        if (e.target.closest("[data-sobrepor]")) sobrepor();
        if (e.target.closest("[data-pular]")) { fecharPop(); armar(armado + 1); } if (e.target.closest("[data-parar]")) { fecharPop(); armar(null); } });
      /* Ctrl+Z (ou Backspace fora de um campo): tira o último número posto e volta a linha */
      tecla3 = e => { if (!el.contains(c) || pop) return false; const campo = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "");
        if (selMk && !campo && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); tirarNumero(selMk.i, selMk.lado); return true; }
        if (e.key === "Escape" && (ctx || selMk)) { fecharCtx(); selecionar(null); return true; }
        const desf = ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !campo) || (e.key === "Backspace" && !campo && armado != null);
        if (!desf || !desfazer.length) return false; e.preventDefault();
        const u = desfazer.pop(), l = v.dados.linhas[u.i]; l[u.lado] = u.antes;
        c.querySelectorAll(`.psd-papel[data-lado="${u.lado}"] .psd-mk[data-i="${u.i}"]`).forEach(m => m.remove());
        const z = c.querySelector(`.psd-papel[data-lado="${u.lado}"] .psd-zoom`); if (z && l[u.lado]) z.insertAdjacentHTML("beforeend", marca(l, u.i, u.lado));
        salvarLinhas(); armar(u.i); return true; };

      /* zoom e arrastar: a camada .psd-zoom (imagem + números) cresce; os números mantêm o tamanho (--z) */
      let pop = null;
      const fecharPop = () => { if (pop) { pop.remove(); pop = null; } };
      c.querySelectorAll(".psd-vdes").forEach(box => {
        const lado = box.dataset.des, p = box.querySelector(".psd-papel"), z = p.querySelector(".psd-zoom"); if (!z) return;
        const st = zoom[lado] || (zoom[lado] = { z: 1, x: 0, y: 0 });
        const limita = () => { const W = p.clientWidth, H = p.clientHeight; st.x = Math.min(0, Math.max(W - W * st.z, st.x)); st.y = Math.min(0, Math.max(H - H * st.z, st.y)); };
        const aplica = () => { limita(); z.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.z})`; z.style.setProperty("--z", st.z); };
        const zoomEm = (f, cx, cy) => { const nz = Math.min(8, Math.max(1, st.z * f)); st.x = cx - (cx - st.x) * nz / st.z; st.y = cy - (cy - st.y) * nz / st.z; st.z = nz; fecharPop(); aplica(); };
        aplica();
        const fr = e => { const r = z.getBoundingClientRect(); return [Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1), Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1)]; };
        p.addEventListener("wheel", e => { e.preventDefault(); const r = p.getBoundingClientRect(); zoomEm(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
        box.querySelector(".psd-zctl").addEventListener("click", e => { const b = e.target.closest("[data-z]"); if (!b) return; const W = p.clientWidth / 2, H = p.clientHeight / 2;
          if (b.dataset.z === "mais") zoomEm(1.5, W, H); else if (b.dataset.z === "menos") zoomEm(1 / 1.5, W, H); else if (b.dataset.z === "ajustar") { Object.assign(st, { z: 1, x: 0, y: 0 }); fecharPop(); aplica(); }
          else { const on = !box.classList.contains("cheio"); fecharPop();
            /* tela cheia: o bloco vai para o <body> (sai do recorte e da camada da página) e volta para o mesmo lugar ao fechar */
            if (on) { box._lugar = document.createComment("desenho"); box.before(box._lugar); document.body.appendChild(box); } else if (box._lugar) { box._lugar.replaceWith(box); box._lugar = null; }
            box.classList.toggle("cheio", on); document.body.classList.toggle("psd-vcheio", on); b.textContent = on ? "Fechar tela cheia" : "Tela cheia";
            if (on) { const ir = z.querySelector("img"), ratio = ir.naturalWidth / ir.naturalHeight || 1.414; p.style.width = Math.min(innerWidth - 48, (innerHeight - 96) * ratio) + "px"; } else p.style.width = ""; Object.assign(st, { z: 1, x: 0, y: 0 }); aplica(); } });
        p.addEventListener("mouseover", e => { const m = e.target.closest(".psd-mk"); foco(m ? m.dataset.i : null); });
        let arr = null, pan = null;
        /* rodinha apertada e arrastar = mover o desenho, como no CAD (etapa 24); o clique esquerdo continua pondo o número */
        p.addEventListener("pointerdown", e => { if (e.target.closest(".psd-vpop")) return;
          if (e.button === 1) { e.preventDefault(); pan = { x0: e.clientX, y0: e.clientY, sx: st.x, sy: st.y, moveu: true, meio: true }; p.setPointerCapture(e.pointerId); p.classList.add("movendo"); return; }
          if (e.button !== 0) return; const m = e.target.closest(".psd-mk");
          if (m && !ro()) { e.preventDefault(); arr = m; arr._x0 = e.clientX; arr._y0 = e.clientY; arr._mov = false; p.setPointerCapture(e.pointerId); return; }
          selecionar(null);
          pan = { x0: e.clientX, y0: e.clientY, sx: st.x, sy: st.y, moveu: false }; p.setPointerCapture(e.pointerId); });
        p.addEventListener("auxclick", e => { if (e.button === 1) e.preventDefault(); });          // sem a rolagem automática do navegador
        p.addEventListener("mousedown", e => { if (e.button === 1) e.preventDefault(); });
        p.addEventListener("pointermove", e => { if (arr) { if (!arr._mov && Math.abs(e.clientX - arr._x0) + Math.abs(e.clientY - arr._y0) < 4) return; arr._mov = true;
            const [x, y] = fr(e); arr.style.left = x * 100 + "%"; arr.style.top = y * 100 + "%"; return; }
          if (!pan) return; const dx = e.clientX - pan.x0, dy = e.clientY - pan.y0; if (Math.abs(dx) + Math.abs(dy) > 4) pan.moveu = true;
          if (pan.moveu && st.z > 1) { st.x = pan.sx + dx; st.y = pan.sy + dy; fecharPop(); aplica(); p.classList.add("movendo"); } });
        p.addEventListener("pointerup", e => { p.classList.remove("movendo");
          if (arr) { const m = arr; arr = null; if (!m._mov) { armar(+m.dataset.i); return selecionar(+m.dataset.i, lado); }          // clique sem arrastar: vai para a medida e seleciona (Delete tira)
            v.dados.linhas[+m.dataset.i][lado] = fr(e); salvarLinhas(); return; }
          const clique = pan && !pan.moveu; pan = null; if (!clique || ro() || armado == null) return;
          if (modo === "digitar") return abrirPop(lado, p, z, fr(e), e, true);
          /* só marcar: põe o número e passa para a próxima linha */
          const i = armado, l = v.dados.linhas[i]; desfazer.push({ i, lado, antes: l[lado] }); l[lado] = fr(e);
          z.querySelectorAll(`.psd-mk[data-i="${i}"]`).forEach(m => m.remove()); z.insertAdjacentHTML("beforeend", marca(l, i, lado)); salvarLinhas();
          armar(i + 1 < v.dados.linhas.length ? i + 1 : null);
          if (armado == null) TW.toast(`Última linha marcada no desenho ${LADO[lado]}. Para o outro desenho, clique em «Marcar no desenho» de novo.`, { tom: "info" }); });
        /* duplo clique num número: abre o valor daquela linha naquele desenho */
        p.addEventListener("dblclick", e => { const m = e.target.closest(".psd-mk"); if (!m || ro()) return; const i = +m.dataset.i; armar(i); abrirPop(lado, p, z, v.dados.linhas[i][lado], e, false); });
      });
      /* campo no ponto clicado: grava valor (e tolerâncias no PERFECT), põe o número no desenho e passa para a próxima linha */
      const abrirPop = (lado, p, z, pt, e, avanca = true) => { fecharPop(); const i = armado, l = v.dados.linhas[i], box = p.closest(".psd-vdes"), r = box.getBoundingClientRect(), k = lado === "pp" ? "p" : "f";
        pop = document.createElement("form"); pop.className = "psd-vpop"; pop.autocomplete = "off";          // fica no bloco do desenho (fora do recorte do papel)
        const x = Math.min(e.clientX - r.left + 14, r.width - 232), y = e.clientY - r.top + 14;
        Object.assign(pop.style, { left: Math.max(0, x) + "px", top: y + "px" });
        pop.innerHTML = `<div class="t"><span class="psd-num armado">${l.n}</span><b>${esc(l.nome)}</b><small>${LADO[lado]}</small></div>
          <label><span>Valor</span><input name="v" value="${esc(l[k] || "")}" placeholder="${lado === "pp" ? "553±3" : "552"}" required></label>
          ${lado === "pp" ? `<div class="dois"><label><span>Tol. +</span><input name="tm" value="${esc(l.tm || "")}"></label><label><span>Tol. −</span><span class="psd-neg"><input name="tn" data-neg value="${esc(semMenos(l.tn) || "")}" aria-label="Tolerância − (o sinal já está no campo)"></span></label></div>` : ""}
          <div class="a"><button type="submit" class="psd-btn sm prim">Gravar</button><button type="button" class="psd-btn sm" data-fechar>Cancelar</button><small>Enter grava, Esc fecha</small></div>`;
        box.appendChild(pop); const iv = pop.querySelector("[name=v]"); iv.focus(); iv.select();
        const rp = pop.getBoundingClientRect(); if (rp.bottom > innerHeight - 8) pop.style.top = Math.max(0, y - rp.height - 28) + "px";          // sem espaço embaixo: abre acima do clique
        if (lado === "pp") iv.addEventListener("input", () => { const s = separa(iv.value); if (s.tm != null) { pop.querySelector("[name=tm]").value = s.tm; pop.querySelector("[name=tn]").value = semMenos(s.tn); } });
        pop.addEventListener("keydown", ev => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); fecharPop(); } });
        pop.querySelector("[data-fechar]").addEventListener("click", fecharPop);
        pop.addEventListener("submit", ev => { ev.preventDefault(); const s = separa(iv.value);
          l[k] = s.v; if (lado === "pp") { l.tm = (pop.querySelector("[name=tm]").value || "").trim(); l.tn = negTol(pop.querySelector("[name=tn]").value); }
          if (String(l[lado]) !== String(pt)) desfazer.push({ i, lado, antes: l[lado] });
          l[lado] = pt; melhoria(l); atualiza(i);
          z.querySelectorAll(`.psd-mk[data-i="${i}"]`).forEach(m => m.remove()); z.insertAdjacentHTML("beforeend", marca(l, i, lado));
          fecharPop(); salvarLinhas();
          if (!avanca) return armar(null);
          armar(i + 1 < v.dados.linhas.length ? i + 1 : null);
          if (armado == null) TW.toast(`Última linha no desenho ${LADO[lado]}. Para continuar, clique em «Marcar no desenho».`, { tom: "info" }); });
      };
      esc3 = () => { if (!el.contains(c)) return false; if (pop) { fecharPop(); return true; }
        const ch = document.querySelector(".psd-vdes.cheio"); if (ch) { ch.querySelector('[data-z="cheia"]').click(); return true; } return false; };
      const ler = c.querySelector("[data-ler]");
      if (ler) ler.addEventListener("click", async () => {
        if (v.leitura_em && !(await TW.confirmar({ titulo: "Ler os desenhos de novo?", texto: "As linhas que você já conferiu ficam como estão; as outras são substituídas pela nova leitura.", botao: "Ler de novo" }))) return;
        ler.disabled = true; ler.innerHTML = `${ico("loader-circle", "sm psd-gira")}Lendo os desenhos…`;
        try { clearTimeout(timer); const r = await JS(`/${vid}/ler`, "POST"); v = r; redesenharTopo(); corpo(); TW.toast(`${nf(r.lidas || 0)} medida(s) lida(s). Confira cada linha antes de concluir.`, { titulo: "Leitura concluída" }); }
        catch (e) { TW.erro(e); ler.disabled = false; ler.innerHTML = `${ico("sparkles", "sm")}${v.leitura_em ? "Ler de novo" : "Ler medidas com o Claude"}`; } });
      /* update 11: a faixa da medida atual — os campos gravam como a tabela; Enter ou › vai para a próxima; «Conferida» marca a linha */
      const fx = $("#vfaixa", c);
      if (fx) {
        const vai = d => { const n = v.dados.linhas.length; fecharPop(); armar(((cur3 + d) % n + n) % n); if (ro()) { cur3 = ((cur3 + d) % n + n) % n; pintaFaixa(); } };
        fx.addEventListener("click", e => { const nv = e.target.closest("[data-nav]"); if (nv) return vai(+nv.dataset.nav);
          if (e.target.closest("[data-fconf]") && !ro()) { const l = v.dados.linhas[cur3]; l.conferida = !l.conferida; const cb = tab && tab.querySelector(`tr[data-i="${cur3}"] [data-k="conferida"]`); if (cb) cb.checked = l.conferida;
            pintaMk(cur3); pintaFaixa(); salvarLinhas(); } });
        fx.addEventListener("input", e => { const inp = e.target.closest("[data-fk]"); if (!inp) return; const i = cur3, l = v.dados.linhas[i], k = inp.dataset.fk; l[k] = k === "tn" ? negTol(inp.value) : inp.value;
          if (k === "p" && l.fonte_p) { delete l.fonte_p; inp.removeAttribute("title"); }
          melhoria(l); atualiza(i); pintaMk(i); fx.querySelector("[data-fap]").innerHTML = apCel(l, i); fx.querySelector(".qual .psd-mk").className = `psd-mk${estMk(l)} atual`; salvarLinhas(); });
        fx.addEventListener("change", e => { const inp = e.target.closest('[data-fk="p"]'); if (!inp) return; const s = separa(inp.value); if (s.tm == null) return;          // «553±3» separa as tolerâncias
          const l = v.dados.linhas[cur3]; l.p = s.v; l.tm = s.tm; l.tn = s.tn; melhoria(l); atualiza(cur3); pintaMk(cur3); salvarLinhas(); pintaFaixa(); });
        fx.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.closest("[data-fk]")) { e.preventDefault(); e.target.dispatchEvent(new Event("change", { bubbles: true })); vai(1); const p = fx.querySelector('[data-fk="p"]'); if (p) p.focus(); } });
      }
      /* update 12: Ap à mão (faixa e tabela): Automático | Aprovar | Reprovar; decidir conta como conferida; Reprovar põe «CHANGE TO …» na melhoria */
      if (!ro()) c.querySelector(".psd-vmedidas").addEventListener("click", e => { const b = e.target.closest('[data-apm^="l"]');          /* no conteúdo do passo (novo a cada desenho), não em #vbc */ if (!b) return; e.preventDefault();
        const i = +b.dataset.apm.slice(1), l = v.dados.linhas[i]; if (!l) return;
        menuAp(b, val => { l.ap_manual = val; if (val) l.conferida = true; melhoria(l); atualiza(i); pintaMk(i); if (i === cur3) pintaFaixa(); salvarLinhas();
          TW.toast(val ? `${l.nome}: ${val === "A" ? "aprovada" : "reprovada"} à mão.` : `${l.nome}: Ap volta a ser pela conta (${apAuto(l) || "–"}).`, { tom: "info" }); }); });
      if (!ro() && v.dados.linhas.length) armar(cur3); else pintaFaixa();
      const mais = c.querySelector("[data-mais]");
      if (mais) mais.addEventListener("click", () => { v.dados.linhas.push({ n: v.dados.linhas.length + 1, nome: "NOVA MEDIDA", p: "", f: "", tm: "", tn: "", melhoria: "", conferida: false, lida: false, pp: null, pf: null, obs: "", extra: true }); salvar({ linhas: v.dados.linhas }, true); });
      const ca = c.querySelector("[data-confa]");
      if (ca) ca.addEventListener("click", () => { let n = 0; v.dados.linhas.forEach(l => { if (usada(l) && ap(l) === "A" && !l.conferida) { l.conferida = true; n++; } }); salvar({ linhas: v.dados.linhas }, true); TW.toast(`${nf(n)} linha(s) marcada(s) como conferida(s).`); });
    };

    /* ---------- sobrepor os dois desenhos (etapa 24, sem API) ----------
       PERFECT em vermelho, fornecedor em azul; onde as linhas coincidem fica escuro. Alinha pelos números marcados nos dois desenhos (escala e posição por
       mínimos quadrados, 2 ou mais linhas); arrastar move o desenho do fornecedor, a roda muda o tamanho dele. Não lê números: mostra onde os desenhos diferem. */
    const sobrepor = async () => {
      const carrega = s => new Promise((ok, er) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => er(new Error("Não foi possível abrir os desenhos.")); im.src = s; });
      let a, b; try { [a, b] = await Promise.all([carrega(src(imgPerfect())), carrega(src("fornecedor"))]); } catch (e) { return TW.erro(e); }
      const tinge = (im, cor) => { const cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight; const x = cv.getContext("2d"); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, cv.width, cv.height), p = d.data;
        for (let k = 0; k < p.length; k += 4) { const tinta = 255 - (p[k] + p[k + 1] + p[k + 2]) / 3; p[k] = cor[0]; p[k + 1] = cor[1]; p[k + 2] = cor[2]; p[k + 3] = tinta < 40 ? 0 : Math.min(255, tinta * 1.6); }
        x.putImageData(d, 0, 0); return cv; };
      const A = tinge(a, [220, 38, 38]), B = tinge(b, [37, 99, 235]);
      const pares = v.dados.linhas.filter(l => l.pp && l.pf).map(l => [[l.pp[0] * A.width, l.pp[1] * A.height], [l.pf[0] * B.width, l.pf[1] * B.height]]);
      let t = { s: A.width / B.width, x: 0, y: 0 };
      const alinha = () => { const n = pares.length; if (n < 2) return false;
        const m = i => [pares.reduce((s, q) => s + q[i][0], 0) / n, pares.reduce((s, q) => s + q[i][1], 0) / n], mp = m(0), mf = m(1); let num = 0, den = 0;
        pares.forEach(([P, F]) => { const fx = F[0] - mf[0], fy = F[1] - mf[1]; num += (P[0] - mp[0]) * fx + (P[1] - mp[1]) * fy; den += fx * fx + fy * fy; });
        const s = den ? num / den : t.s; if (!(s > 0.2 && s < 5)) return false; t = { s, x: mp[0] - s * mf[0], y: mp[1] - s * mf[1] }; return true; };
      const auto = alinha();
      const box = document.createElement("div"); box.className = "psd-vsob"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Desenhos sobrepostos");
      box.innerHTML = `<div class="h"><b>Desenhos sobrepostos</b><span class="leg"><i class="r"></i>só no PERFECT</span><span class="leg"><i class="a"></i>só no fornecedor</span><span class="leg"><i class="e"></i>nos dois</span>
          <span class="ml-auto flex flex-wrap gap-1.5"><button type="button" class="psd-btn sm" data-al ${pares.length < 2 ? "disabled title=\"Marque 2 ou mais linhas nos dois desenhos\"" : ""}>Alinhar pelos números</button>
          <button type="button" class="psd-btn sm" data-sc="1.02">Fornecedor maior</button><button type="button" class="psd-btn sm" data-sc="0.98">Fornecedor menor</button><button type="button" class="psd-btn sm" data-fim>Fechar</button></span></div>
        <p class="d">${auto ? `Alinhado por ${nf(pares.length)} números marcados nos dois desenhos.` : pares.length >= 2 ? "Os números marcados não dão um alinhamento coerente (confira se marcam a mesma cota nos dois desenhos)." : "Marque 2 ou mais linhas nos dois desenhos para alinhar sozinho."}</p>
        <div class="cv"><canvas></canvas></div>`;
      document.body.appendChild(box); document.body.classList.add("psd-vcheio");
      const cv = box.querySelector("canvas"), x = cv.getContext("2d"); cv.width = A.width; cv.height = A.height;
      const pinta = () => { x.globalCompositeOperation = "source-over"; x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(A, 0, 0);
        x.globalCompositeOperation = "multiply"; x.drawImage(B, t.x, t.y, B.width * t.s, B.height * t.s); x.globalCompositeOperation = "source-over"; };
      pinta();
      const k = () => cv.width / cv.getBoundingClientRect().width;
      const fim = () => { box.remove(); document.body.classList.remove("psd-vcheio"); document.removeEventListener("keydown", tecla, true); };
      const tecla = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fim(); } };
      document.addEventListener("keydown", tecla, true);
      let arr = null;
      cv.addEventListener("pointerdown", e => { arr = { x0: e.clientX, y0: e.clientY, tx: t.x, ty: t.y }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener("pointermove", e => { if (!arr) return; t.x = arr.tx + (e.clientX - arr.x0) * k(); t.y = arr.ty + (e.clientY - arr.y0) * k(); pinta(); });
      cv.addEventListener("pointerup", () => { arr = null; });
      const escala = (f, cx, cy) => { t.x = cx - (cx - t.x) * f; t.y = cy - (cy - t.y) * f; t.s *= f; pinta(); };
      cv.addEventListener("wheel", e => { e.preventDefault(); const r = cv.getBoundingClientRect(); escala(e.deltaY < 0 ? 1.02 : 0.98, (e.clientX - r.left) * k(), (e.clientY - r.top) * k()); }, { passive: false });
      box.addEventListener("click", e => { if (e.target.closest("[data-fim]")) fim(); if (e.target.closest("[data-al]")) { alinha(); pinta(); }
        const sc = e.target.closest("[data-sc]"); if (sc) escala(+sc.dataset.sc, cv.width / 2, cv.height / 2); });
    };

    /* ---------- passo 4: revisão e aprovação ---------- */
    /* update 12: Ap do damping (por linha Pf/Py) também pode ser decidido à mão */
    const dampCel = g => { const dm = v.dados.damping, x = ((v.dados.damping_manual || {})[g]) || {}, m = manual(x.v), auto = apDamp(dm.p[g], dm.f[g], v.damping_regra);
      return apBtn(`d${g}`, m || auto, auto, m, x.por, x.em, ro()); };
    /* update 23: pasta de controle do fornecedor no G: (só ZS, E-WIN e XGM). O destino aparece antes do clique; ao concluir, progresso e caixa de mensagem */
    let pastaG = null;
    const calma = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const esperar = ms => new Promise(r => setTimeout(r, calma() ? 0 : ms));
    const camHtml = t => (t || []).map((p, i, a) => i < a.length - 1 ? `<span>${esc(p)}</span>${ico("chevron-right", "sm")}` : `<b>${esc(p)}</b>`).join("");
    const semPasta = f => `${ico("folder-x", "sm")}<span><b>${esc(f || "Este fornecedor")}</b> não tem pasta de controle no G:. O F-008 fica só no app.</span>`;
    const destCls = d => "psd-vdest" + (d && d.sem_pasta ? " sem" : d && d.erro ? " erro" : "");
    const ondeG = () => des() ? "do projeto" : "do fornecedor";          /* update 29: DES vai para a pasta do projeto, qualquer fornecedor */
    const destHtml = d => !d ? `${ico("folder", "sm")}<span>Procurando a pasta ${ondeG()} no G:…</span>`
      : d.sem_pasta ? semPasta(d.fornecedor)
      : d.erro ? `${ico("triangle-alert", "sm")}<span>${esc(d.erro)} O F-008 é gerado mesmo assim; depois use «Copiar para a pasta».</span>`
      : `${ico("folder", "sm")}<span>Vai para</span><span class="cam">${camHtml(d.trecho)}</span><span class="fim"><span class="text-xs">ao reprovar, na subpasta REPROVA</span>${badge(d.nova ? "pasta nova" : "pasta do item", d.nova ? "blue" : "slate")}</span>`;
    const rotDec = (dec, d) => (dec === "aprovada" ? "Aprovar" : "Reprovar") + (d && !d.sem_pasta ? ", gerar F-008 e salvar na pasta" : " e gerar F-008");
    const G_FORN = ["ZS", "EWIN", "XGM"], chaveF = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const feitoPasta = () => { const g = v.dados.pasta_g;
      if (g && g.ok) return `<div class="psd-vdest feito">${ico("folder-check", "sm")}<span>Salvo em</span><span class="cam">${camHtml(g.trecho)}</span><span class="fim"><button type="button" class="psd-btn sm" data-gabre>${ico("folder-open", "sm")}Abrir pasta</button></span></div>`;
      if ((g && g.sem_pasta) || (!des() && !G_FORN.includes(chaveF(v.supplier)))) return `<div class="psd-vdest sem">${semPasta(v.supplier)}</div>`;
      return `<div class="psd-vdest${g ? " erro" : ""}">${ico(g ? "triangle-alert" : "folder", "sm")}<span>${g && g.erro ? esc(g.erro) : `Esta validação ainda não foi para a pasta ${ondeG()} no G:.`}</span><span class="fim"><button type="button" class="psd-btn sm prim" data-gcopia>${ico("folder", "sm")}Copiar para a pasta</button></span></div>`; };
    /* caixa de mensagem do fim: caminho, arquivos (novo/substituído) e «Abrir pasta»; G: fora do ar = aviso e «Tentar de novo». Resolve ao fechar. */
    const msgPasta = (g, ok, texto, nota) => new Promise(res => {
      const d = document.createElement("dialog"), foi = g && g.ok, av = g && !g.ok && !g.sem_pasta, est = ok ? "aprovado" : "reprovado";
      d.className = "psd-confirm psd-vmsg" + (ok ? "" : " rep") + (av ? " av" : "");
      const partes = foi ? g.caminho.split(/[\\/]/) : [];
      d.innerHTML = `<div class="c-body"><span class="c-ico">${ico(av ? "triangle-alert" : foi ? (ok ? "folder-check" : "folder-x") : ok ? "circle-check" : "circle-alert", "lg")}</span><div class="min-w-0 flex-1">
          <h3>${av ? "F-008 gerado, mas não foi para a pasta" : foi ? `F-008 ${est} e salvo na pasta` : `F-008 ${est}`}</h3><p>${texto}</p>
          ${foi ? `<div class="cam">${esc(partes.slice(0, -1).join("\\") + "\\")}<b>${esc(partes[partes.length - 1])}</b></div>
            <ul>${(g.arquivos || []).map(a => `<li>${ico("file", "sm")}<span>${esc(a.nome)}</span><em>${a.novo ? "novo" : "substituído"}</em></li>`).join("")}</ul>` : ""}
          ${nota ? `<p class="c-note">${esc(nota)}</p>` : ""}</div></div>
        <div class="c-acts"><button type="button" class="psd-btn" data-f>Fechar</button>${foi ? `<button type="button" class="psd-btn prim" data-gabre>${ico("folder-open", "sm")}Abrir pasta</button>` : av ? `<button type="button" class="psd-btn prim" data-gde-novo>${ico("refresh-cw", "sm")}Tentar de novo</button>` : ""}</div>`;
      const fim = () => { d.close(); d.remove(); res(); };
      d.addEventListener("cancel", e => { e.preventDefault(); fim(); });
      d.addEventListener("click", async e => { if (e.target === d || e.target.closest("[data-f]")) return fim();
        if (e.target.closest("[data-gabre]")) { try { await JS(`/${vid}/pasta/abrir`, "POST"); fim(); } catch (x) { TW.erro(x); } return; }
        const b = e.target.closest("[data-gde-novo]"); if (!b) return; b.disabled = true;
        try { const g2 = await JS(`/${vid}/pasta/copiar`, "POST"); v.dados.pasta_g = g2; fim(); await msgPasta(g2, ok, g2.ok ? `Agora os arquivos estão na pasta ${ondeG()}.` : texto, nota); } catch (x) { TW.erro(x); b.disabled = false; } });
      document.body.appendChild(d); d.showModal(); d.querySelector(foi || av ? ".c-acts .prim" : "[data-f]").focus();
    });
    /* update 39 · Q3/Q6: o que falta antes de aprovar. «trava» = o servidor não deixa concluir (botões desligados); o resto pede «Aprovar mesmo assim» */
    const pendencias = () => { const c = conta(v.dados.linhas), cf = v.confere, dm = v.dados.damping, falta = c.linhas - c.conferidas, its = [];
      const vaz = ["pf", "py"].reduce((n, g) => n + dm.f[g].filter(x => !String(x || "").trim()).length, 0);
      its.push(v.imagens.fornecedor ? { ok: true, t: "Desenho do fornecedor enviado" } : { trava: true, t: "Falta o desenho do fornecedor", ir: 0 });
      if (cf && cf.code === "diferente") its.push({ t: `O desenho mostra ${cf.lido.codigo_perfect}, não ${v.code}`, ir: 0 });
      else if (cf && cf.code === "ok") its.push({ ok: true, t: `Código PERFECT do desenho confere (${v.code})` });
      [["supplier", "Fornecedor", "fornecedor"], ["supplier_code", "Código do fornecedor", "codigo_fornecedor"]].forEach(([k, t, kl]) => { if (cf && cf[k] === "diferente" && v[k]) its.push({ t: `${t} diferente do desenho (${cf.lido[kl]})`, ir: 0 }); });
      its.push(!c.linhas ? { trava: true, t: "Nenhuma medida preenchida", ir: 2 } : falta ? { trava: true, t: `${nf(falta)} ${falta === 1 ? "medida sem conferir" : "medidas sem conferir"}`, ir: 2 } : { ok: true, t: `${nf(c.linhas)} ${c.linhas === 1 ? "medida conferida" : "medidas conferidas"}` });
      if (vaz) its.push({ t: `Damping do fornecedor: ${nf(vaz)} de 10 campos vazios`, vazio: true });
      return its; };
    const checklist = () => `<div class="psd-vfalta"><div class="psd-rot">Antes de aprovar</div><ul>${pendencias().map(x => `<li class="${x.ok ? "ok" : x.trava ? "trava" : "av"}">${ico(x.ok ? "circle-check" : x.trava ? "circle-alert" : "triangle-alert", "sm")}<span>${esc(x.t)}${x.ok ? ""
        : x.ir != null ? ` <button type="button" class="lk" data-irpasso="${x.ir}">${x.ir === 2 ? "Ver as medidas" : "Ver os desenhos"}</button>` : x.vazio ? ' <button type="button" class="lk" data-dvazio>Preencher</button>' : ""}</span></li>`).join("")}</ul></div>`;
    const passo4 = () => { const c = conta(v.dados.linhas), dm = v.dados.damping, dis = ro() ? "disabled" : "", falta = c.linhas - c.conferidas;
      const lin = (g, lado, rot) => `<tr><td>${rot}</td>${[0, 1, 2, 3, 4].map(j => `<td><input class="r${lado === "f" && !ro() && !String(dm[lado][g][j] || "").trim() ? " vazio" : ""}" data-dg="${g}" data-dl="${lado}" data-dj="${j}" value="${esc(dm[lado][g][j] || "")}" ${dis} aria-label="${rot} ${VEL[j]} m/s"></td>`).join("")}${lado === "p" ? `<td class="c" rowspan="2" data-dap="${g}">${dampCel(g)}</td>` : ""}</tr>`;
      return `<div class="psd-vrev"><section><h3>Damping force</h3>
          <div class="psd-vtab-w"><table class="psd-vtab"><thead><tr><th>F (N)</th>${VEL.map(x => `<th class="r">${x}</th>`).join("")}<th class="c">Ap</th></tr></thead>
          <tbody>${lin("pf", "p", `Pf ${REFD()}`)}${lin("pf", "f", "Pf fornecedor")}${lin("py", "p", `Py ${REFD()}`)}${lin("py", "f", "Py fornecedor")}</tbody></table></div>
          <p class="psd-vdica">Valores nominais em N, por velocidade (m/s).</p>
</section>
        <section><h3>Conclusão</h3>
          <div class="psd-est psd-vconta"><button type="button" tabindex="-1"><span class="t">Aprovadas (A)</span><span class="n">${nf(c.A)}</span></button><button type="button" tabindex="-1" class="${c.R ? "red" : ""}"><span class="t">Reprovadas (R)</span><span class="n">${nf(c.R)}</span></button>
            <button type="button" tabindex="-1" class="${falta ? "amb" : ""}"><span class="t">Conferidas</span><span class="n">${nf(c.conferidas)}</span><span class="l">de ${nf(c.linhas)}</span></button></div>
          ${ro() ? "" : `<div data-vfalta>${checklist()}</div>`}
          ${!ro() && v.dados.origem_par ? notice(`O outro lado, <b>${esc(v.dados.origem_par.code)} (${esc(v.dados.origem_par.lado)})</b>, foi ${v.dados.origem_par.decisao === "aprovada" ? "aprovado" : "reprovado"}. Conclua este lado com a mesma decisão, ou com outra se o desenho deste lado for diferente.`, "blue") : ""}
          ${ro() ? feitoPasta() : `<div class="${destCls(pastaG)}" data-vdest>${destHtml(pastaG)}</div>
          <div class="psd-vdecide"><button type="button" class="psd-btn ${(v.dados.origem_par || {}).decisao === "reprovada" ? "" : "prim"}" data-dec="aprovada" ${falta || !c.linhas ? "disabled" : ""}>${ico(pastaG && !pastaG.sem_pasta ? "folder-check" : "circle-check", "sm")}<span>${rotDec("aprovada", pastaG)}</span></button><button type="button" class="psd-btn psd-vrepr${(v.dados.origem_par || {}).decisao === "reprovada" ? " forte" : ""}" data-dec="reprovada" ${falta || !c.linhas ? "disabled" : ""}><span>${rotDec("reprovada", pastaG)}</span></button></div>
          <div class="psd-vsalva" hidden role="status" aria-live="polite"><div class="psd-vpasta" aria-hidden="true"><div class="fundo"></div><i class="arq"></i><i class="arq"></i><i class="arq"></i><div class="tampa"></div><span class="selo">${ico("check", "sm")}</span></div><ol></ol></div>`}
          ${ro() && v.par && v.par.validacao && v.par.validacao.status === "andamento" ? `<div class="psd-vaviso">${ico("arrow-left-right", "sm")}<span>O outro lado, <b>${esc(v.par.code)} (${esc(v.par.lado)})</b>, está pronto para concluir.</span><button type="button" class="psd-btn sm prim" data-irpar="${v.par.validacao.id}">Abrir ${esc(v.par.code)}</button></div>` : ""}
          ${ro() && v.par && !v.par.validacao ? `<div class="psd-vaviso">${ico("arrow-left-right", "sm")}<span>O outro lado, <b>${esc(v.par.code)} (${esc(v.par.lado)})</b>${v.par.fonte === "aplicação" ? ", achado pela aplicação," : ""} ainda não tem validação.</span><button type="button" class="psd-btn sm prim" data-prepar>Preparar o par (${esc(v.par.code)} ${esc(v.par.lado)})</button></div>` : ""}
          <div class="psd-varq">
            ${["xlsx", "pdf"].map(t => ro() && v[t] ? `<a href="/api/validacao/${vid}/arquivo/${t}" class="psd-varq-l"><span class="ext ${t}">${t.toUpperCase()}</span><span>${esc(v[t])}</span>${ico("download", "sm")}</a>`
              : `<div class="psd-varq-l mudo"><span class="ext ${t}">${t.toUpperCase()}</span><span>${esc(v.nome_f008)}.${t}</span></div>`).join("")}
            <div class="text-sm text-mute">${ro() ? (v.status === "aprovada" ? (v.drawing_file_id ? `Desenho do fornecedor enviado para <a class="font-semibold text-blue-600" href="/desenhos?open=${encodeURIComponent(v.code)}">Desenhos</a>${v.nome_desenho ? ` como ${esc(v.nome_desenho)}` : ""}.`
              : v.dados.desenho_retirado ? `O desenho saiu de Desenhos quando a Rev.${String(v.dados.desenho_retirado.pela_revisao).padStart(2, "0")} foi reprovada, em ${dmy(v.dados.desenho_retirado.em)}.` : "") : "Reprovada: o desenho não foi para Desenhos.")
              : `Ao aprovar: o desenho do fornecedor vai para Desenhos e para a pasta ${des() ? "VALIDAÇÃO" : "do item"} como <b>${esc(v.nome_desenho || "")}</b>.`}</div>
          </div>
          ${!ro() && v.imagens.fornecedor && !v.supplier_code ? notice(`Sem código do fornecedor: o desenho vai como ${esc(v.nome_desenho || "")}.`, "amber") : ""}
          ${v.aviso ? notice(esc(v.aviso), "amber") : ""}
          ${ro() ? `<div class="psd-vdecide"><button type="button" class="psd-btn" data-nova>${ico("plus", "sm")}Nova revisão (Rev.${String((Math.max(...v.revisoes.map(r => r.revisao)) || 0) + 1).padStart(2, "0")})</button></div>` : ""}
          ${v.revisoes.length > 1 ? `<div class="psd-vrevs"><div class="psd-rot">Revisões desta validação</div>${v.revisoes.map(r => `<div class="${r.id === v.id ? "atual" : ""}">
              ${r.id === v.id ? `<b>Rev.${String(r.revisao).padStart(2, "0")}</b>` : `<a href="#" data-irpar="${r.id}">Rev.${String(r.revisao).padStart(2, "0")}</a>`}${badge(ST[r.status][0], ST[r.status][1])}<span class="text-mute">${r.concluida_em ? dmy(r.concluida_em) : dmy(r.updated_at)}</span>
              <span class="ml-auto flex gap-1.5">${r.xlsx ? `<a class="psd-vfile" href="/api/validacao/${r.id}/arquivo/xlsx">xlsx</a>` : ""}${r.pdf ? `<a class="psd-vfile" href="/api/validacao/${r.id}/arquivo/pdf">pdf</a>` : ""}</span></div>`).join("")}</div>` : ""}
        </section></div>
        ${v.imagens.perfect || v.imagens.fornecedor || des() ? `<div class="psd-vrecs"><div class="psd-rot">Imagens da aba de damping do F-008</div>          <div class="psd-vrecs-g${des() ? " tres" : ""}">${des() ? fotoDamping() + encontrados() : ""}${["pp", "pf"].filter(k => k === "pp" ? v.imagens.perfect && !des() : v.imagens.fornecedor).map(k => { const r = (v.dados.recorte || {})[k];
            /* update 13: as imagens do damping grandes, lado a lado (como no passo 3), com zoom e mover; a seleção acompanha o zoom */
            return `<div class="psd-vrec psd-vdes" data-des="r${k}"><h4><span class="tt"><b>${k === "pp" ? "PERFECT" : "Fornecedor"}</b><small>${r ? "só a tabela" : "desenho inteiro"}</small></span>
                <span class="psd-zctl"><button type="button" data-z="mais" aria-label="Aproximar">${ico("plus", "sm")}</button><button type="button" data-z="menos" aria-label="Afastar"><b>−</b></button><button type="button" data-z="ajustar">Ajustar</button><button type="button" data-z="cheia">Tela cheia</button></span></h4>
              <div class="psd-papel psd-masc" data-recp="${k}" tabindex="0"><div class="psd-zoom"><img alt="" src="${src(k === "pp" ? imgPerfect() : "fornecedor")}">${r ? `<div class="psd-recorte" style="left:${r[0] * 100}%;top:${r[1] * 100}%;width:${r[2] * 100}%;height:${r[3] * 100}%"></div>` : ""}<div class="psd-sel" hidden></div></div></div>
              ${ro() ? "" : `<div class="a"><button type="button" class="psd-btn sm" data-recok="${k}">${ico("crop", "sm")}Manter só a seleção</button>${r ? `<button type="button" class="psd-btn sm" data-recx="${k}">Desenho inteiro</button>` : ""}</div>`}</div>`; }).join("")}</div></div>` : ""}
        <div class="psd-vrecs"><div class="psd-rot">Curvas força por velocidade</div>
          <div class="psd-vdcurvas">${["pf", "py"].map(g => `<div class="psd-dm-ch"><h4>${g === "pf" ? "Pf" : "Py"}</h4><div data-dcurva="${g}"></div></div>`).join("")}</div>
          <div class="psd-vcurvas-a"><button type="button" class="psd-btn sm" data-curvas>${ico("activity", "sm")}${v.dados.curvas ? "Gerar os gráficos de novo" : "Gerar gráficos"}</button>
            ${v.dados.curvas ? `<a href="/api/validacao/${vid}/arquivo/curvas" class="psd-varq-l"><span class="ext pdf">PDF</span><span>${esc(v.dados.curvas.nome)}</span>${ico("download", "sm")}</a>` : ""}</div></div>`; };
    /* update 36 · Q4: em DES, a foto do ensaio de damping force (uma) antes da seleção do fornecedor; vai inteira para R11:AI25 da aba DampingForce */
    const fotoDamping = () => !des() ? "" : `<div class="psd-vrec"><h4><span class="tt"><b>Foto do damping force</b><small>vai inteira</small></span></h4>
      ${v.imagens.foto_damping ? `<div class="psd-papel psd-vfd"><img alt="Foto do ensaio de damping force" src="${src("foto_damping")}"></div>
          ${ro() ? "" : `<div class="a"><label class="psd-btn sm">${ico("refresh-cw", "sm")}Trocar foto<input type="file" accept=".png,.jpg,.jpeg,.bmp,.webp" data-fdup hidden></label><button type="button" class="psd-btn sm" data-fdx>${ico("x", "sm")}Tirar</button></div>`}`
        : ro() ? empty("Sem foto do damping.") : `<label class="psd-drop" data-fddrop>${ico("image", "lg")}<b>Soltar a foto do damping force</b><span>ou clicar, ou Ctrl+V; PNG ou JPG</span><input type="file" accept=".png,.jpg,.jpeg,.bmp,.webp" data-fdup hidden></label>`}</div>`;
    /* update 37 · Q2/Q4: em DES a linha de cima do damping é o ensaio («encontrado»), e os valores dela vão numa tabela ao lado da foto, no formato da do fornecedor */
    const REFD = () => des() ? "encontrado" : "PERFECT";
    const tabEnc = () => { const p = v.dados.damping.p;
      return `<div class="t">Damping force in hydraulic</div><table><tr><td>V(m/s)</td>${VELN.map(x => `<td>${x.toFixed(3)}</td>`).join("")}</tr>${["pf", "py"].map(g => `<tr><td>${g === "pf" ? "Pf" : "Py"}(N)</td>${p[g].map(x => `<td>${esc(x || "")}</td>`).join("")}</tr>`).join("")}</table>`; };
    const encontrados = () => `<div class="psd-vrec"><h4><span class="tt"><b>Valores encontrados</b><small>ao lado da foto, no F-008</small></span></h4><div class="psd-papel psd-vdft" data-dft>${tabEnc()}</div></div>`;
    const enviarFD = async f => { if (!f) return; const fd = new FormData(); fd.append("file", f, f.name || "damping.png");
      try { v = await TW.enviar(`/api/validacao/${vid}/foto-damping`, fd, [f]); corpo(); TW.toast("Foto do damping force anexada."); } catch (e) { TW.erro(e); } };
    const ligar4 = c => {
      c.querySelectorAll("[data-fdup]").forEach(i => i.addEventListener("change", () => enviarFD(i.files[0])));          // update 33: foto do damping
      c.querySelectorAll("[data-fddrop]").forEach(z => { z.addEventListener("dragover", e => { e.preventDefault(); z.classList.add("sobre"); }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
        z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); enviarFD(e.dataTransfer.files[0]); }); });
      c.querySelectorAll("[data-fdx]").forEach(b => b.addEventListener("click", () => salvar({ foto_damping: null }, true)));
      /* recorte da tabela de damping (etapa 24): arrastar seleciona; «Manter só a seleção» guarda; «Desenho inteiro» desfaz */
      const selRec = {};
      /* update 13: zoom (roda, + − Ajustar, Tela cheia) e mover (rodinha apertada) como no passo 3; a seleção é medida na camada com zoom, então vale no desenho todo */
      c.querySelectorAll("[data-recp]").forEach(box => { const k = box.dataset.recp, sx = box.querySelector(".psd-sel"), z = box.querySelector(".psd-zoom"), blk = box.closest(".psd-vrec");
        const st = { z: 1, x: 0, y: 0 };
        const limita = () => { const W = box.clientWidth, H = box.clientHeight; st.x = Math.min(0, Math.max(W - W * st.z, st.x)); st.y = Math.min(0, Math.max(H - H * st.z, st.y)); };
        const aplica = () => { limita(); z.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.z})`; };
        const zoomEm = (f, cx, cy) => { const nz = Math.min(8, Math.max(1, st.z * f)); st.x = cx - (cx - st.x) * nz / st.z; st.y = cy - (cy - st.y) * nz / st.z; st.z = nz; aplica(); };
        box.addEventListener("wheel", e => { e.preventDefault(); const r = box.getBoundingClientRect(); zoomEm(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
        blk.querySelector(".psd-zctl").addEventListener("click", e => { const b = e.target.closest("[data-z]"); if (!b) return; const W = box.clientWidth / 2, H = box.clientHeight / 2;
          if (b.dataset.z === "mais") zoomEm(1.5, W, H); else if (b.dataset.z === "menos") zoomEm(1 / 1.5, W, H); else if (b.dataset.z === "ajustar") { Object.assign(st, { z: 1, x: 0, y: 0 }); aplica(); }
          else { const on = !blk.classList.contains("cheio");          /* tela cheia: o bloco vai para o <body> e volta para o mesmo lugar ao fechar */
            if (on) { blk._lugar = document.createComment("recorte"); blk.before(blk._lugar); document.body.appendChild(blk); } else if (blk._lugar) { blk._lugar.replaceWith(blk); blk._lugar = null; }
            blk.classList.toggle("cheio", on); document.body.classList.toggle("psd-vcheio", on); b.textContent = on ? "Fechar tela cheia" : "Tela cheia";
            if (on) { const ir = z.querySelector("img"), ratio = ir.naturalWidth / ir.naturalHeight || 1.414; box.style.width = Math.min(innerWidth - 48, (innerHeight - 150) * ratio) + "px"; } else box.style.width = "";
            Object.assign(st, { z: 1, x: 0, y: 0 }); aplica(); } });
        const fr = e => { const b = z.getBoundingClientRect(); return [Math.min(Math.max((e.clientX - b.left) / b.width, 0), 1), Math.min(Math.max((e.clientY - b.top) / b.height, 0), 1)]; };
        const mostra = () => { const s = selRec[k]; if (!s) { sx.hidden = true; return; } Object.assign(sx.style, { left: s[0] * 100 + "%", top: s[1] * 100 + "%", width: s[2] * 100 + "%", height: s[3] * 100 + "%" }); sx.hidden = false; };
        let ini = null, pan = null;
        box.addEventListener("mousedown", e => { if (e.button === 1) e.preventDefault(); });
        box.addEventListener("auxclick", e => { if (e.button === 1) e.preventDefault(); });
        box.addEventListener("pointerdown", e => {
          if (e.button === 1) { e.preventDefault(); pan = { x0: e.clientX, y0: e.clientY, sx: st.x, sy: st.y }; box.setPointerCapture(e.pointerId); box.classList.add("movendo"); return; }
          if (e.button !== 0 || ro()) return; box.setPointerCapture(e.pointerId); ini = fr(e); selRec[k] = [...ini, 0, 0]; mostra(); });
        box.addEventListener("pointermove", e => { if (pan) { st.x = pan.sx + e.clientX - pan.x0; st.y = pan.sy + e.clientY - pan.y0; aplica(); return; }
          if (!ini) return; const p = fr(e); selRec[k] = [Math.min(ini[0], p[0]), Math.min(ini[1], p[1]), Math.abs(p[0] - ini[0]), Math.abs(p[1] - ini[1])]; mostra(); });
        box.addEventListener("pointerup", () => { if (pan) { pan = null; box.classList.remove("movendo"); return; }
          ini = null; const s = selRec[k]; if (s && (s[2] < 0.01 || s[3] < 0.01)) { selRec[k] = null; mostra(); } }); });
      const saiCheia = () => document.querySelectorAll(".psd-vrec.cheio").forEach(b => b.querySelector('[data-z="cheia"]').click());          // antes de redesenhar o passo, a tela cheia volta ao lugar
      c.querySelectorAll("[data-recok]").forEach(b => b.addEventListener("click", () => { const k = b.dataset.recok;
        if (!selRec[k]) return TW.toast("Arraste sobre a tabela de damping do desenho primeiro.", { tom: "aviso" }); saiCheia(); salvar({ recorte: { [k]: selRec[k] } }, true); }));
      c.querySelectorAll("[data-recx]").forEach(b => b.addEventListener("click", () => { saiCheia(); salvar({ recorte: { [b.dataset.recx]: null } }, true); }));
      /* damping: Enter vai para o valor ao lado (no fim da linha, o 1º da linha de baixo), Shift+Enter volta; colar vários números preenche a linha; «1155±365» guarda 1155 */
      const cels = [...c.querySelectorAll("[data-dg]")];
      /* update 23: curva força × velocidade de Pf e Py — linha PERFECT com a faixa de tolerância da regra da família e a linha do fornecedor */
      const curvas = {};
      c.querySelectorAll("[data-dcurva]").forEach(el => { const g = el.dataset.dcurva, dm = () => v.dados.damping;
        curvas[g] = TW.curvaDamping(el, { vel: VELN, titulo: `Curva força por velocidade, ${g === "pf" ? "Pf" : "Py"}`, nRef: des() ? "Encontrado" : "PERFECT", nMed: "Fornecedor", nFaixa: "Faixa de tolerância", linhaMed: true, altura: 210,
          ref: i => numv(dm().p[g][i]), med: i => numv(dm().f[g][i]), faixa: i => faixaDamp(numv(dm().p[g][i]), i, v.damping_regra),
          lendo: i => c.querySelectorAll(`[data-dg="${g}"]`).forEach(x => x.parentElement.classList.toggle("lido", +x.dataset.dj === i)) }); });
      const grava = i => { const dm = v.dados.damping; dm[i.dataset.dl][i.dataset.dg][+i.dataset.dj] = i.value; if (curvas[i.dataset.dg]) curvas[i.dataset.dg].atualizar(); const dft = c.querySelector("[data-dft]"); if (dft) dft.innerHTML = tabEnc();
        c.querySelector(`[data-dap="${i.dataset.dg}"]`).innerHTML = dampCel(i.dataset.dg); clearTimeout(timer); timer = setTimeout(() => salvar({ damping: dm }), 700);
        if (i.dataset.dl === "f") i.classList.toggle("vazio", !String(i.value).trim()); const vf = c.querySelector("[data-vfalta]"); if (vf) vf.innerHTML = checklist(); };
      c.querySelector(".psd-vrev").addEventListener("click", e => { const b = e.target.closest("[data-irpasso]");          /* no conteúdo do passo (novo a cada desenho), não em #vbc */ if (b) { if (+b.dataset.irpasso === 2) cur3 = null; ir(+b.dataset.irpasso); return; }
        if (e.target.closest("[data-dvazio]")) { const i = [...c.querySelectorAll('[data-dl="f"]')].find(x => !String(x.value).trim()); if (i) { i.scrollIntoView({ block: "center" }); i.focus(); } } });
      /* update 12: Ap do damping à mão (grava na hora e redesenha o passo: a conta A/R da conclusão não muda, mas o selo sim) */
      if (!ro()) c.querySelector(".psd-vrev").addEventListener("click", e => { const b = e.target.closest('[data-apm^="d"]'); if (!b) return; e.preventDefault();
        const g = b.dataset.apm.slice(1);
        menuAp(b, val => { clearTimeout(timer); const dman = v.dados.damping_manual = v.dados.damping_manual || {}; dman[g] = val ? { v: val } : null;
          c.querySelector(`[data-dap="${g}"]`).innerHTML = dampCel(g); salvar({ damping: v.dados.damping, damping_manual: { [g]: val } }, true); }); });
      const nominal = i => { if (i.value.includes("±")) { i.value = i.value.split("±")[0].trim(); grava(i); } };
      cels.forEach((i, k) => {
        i.addEventListener("input", () => grava(i));
        i.addEventListener("keydown", e => { if (e.key !== "Enter") return; e.preventDefault(); nominal(i); const prox = cels[k + (e.shiftKey ? -1 : 1)]; if (prox) { prox.focus(); prox.select(); } else i.blur(); });
        i.addEventListener("blur", () => nominal(i));
        i.addEventListener("paste", e => { const t = (e.clipboardData || window.clipboardData).getData("text"); const vals = t.split(/[\s;\t]+/).map(x => x.split("±")[0].trim()).filter(Boolean);
          if (vals.length < 2) return; e.preventDefault(); vals.forEach((x, n) => { const alvo = cels[k + n]; if (alvo && alvo.dataset.dl === i.dataset.dl && alvo.dataset.dg === i.dataset.dg) { alvo.value = x; grava(alvo); } }); });
      });
      /* update 23: o destino no G: aparece antes do clique (os botões dizem «e salvar na pasta» só quando há pasta) */
      const dv = c.querySelector("[data-vdest]");
      if (dv && !pastaG) J(`/api/validacao/${vid}/pasta`).then(d => { pastaG = d; if (!dv.isConnected) return; dv.className = destCls(d); dv.innerHTML = destHtml(d);
          c.querySelectorAll("[data-dec]").forEach(b => { b.querySelector("span").textContent = rotDec(b.dataset.dec, d); const i = b.querySelector("use"); if (i && !d.sem_pasta) i.setAttribute("href", i.getAttribute("href").replace(/#i-.*/, "#i-folder-check")); }); })
        .catch(() => { if (dv.isConnected) { dv.className = "psd-vdest erro"; dv.innerHTML = destHtml({ erro: `Não deu para ver a pasta ${ondeG()} no G:.` }); } });
      const ab = c.querySelector("[data-gabre]");
      if (ab) ab.addEventListener("click", async () => { try { await JS(`/${vid}/pasta/abrir`, "POST"); } catch (e) { TW.erro(e); } });
      const cp = c.querySelector("[data-gcopia]");
      if (cp) cp.addEventListener("click", async () => { cp.disabled = true; cp.innerHTML = `${ico("loader-circle", "sm psd-gira")}Copiando…`;
        try { const g = await JS(`/${vid}/pasta/copiar`, "POST"); v.dados.pasta_g = g; corpo();
          await msgPasta(g, v.status === "aprovada", g.ok ? `${esc(v.code)} Rev.${String(v.revisao || 0).padStart(2, "0")}, fornecedor ${esc(v.supplier || "")}.` : `${esc(g.erro || "A cópia falhou.")} O F-008 continua no app.`); corpo(); }
        catch (e) { TW.erro(e); corpo(); } });
      c.querySelectorAll("[data-dec]").forEach(b => b.addEventListener("click", async () => { const ok = b.dataset.dec === "aprovada", dg = pastaG, vai = dg && !dg.sem_pasta && !dg.erro;
        const av = ok ? pendencias().filter(x => !x.ok && !x.trava).map(x => x.t) : [];          /* update 39 · Q6: código diferente ou damping vazio não travam, mas pedem confirmação */
        if (!(await TW.confirmar({ titulo: ok ? (av.length ? "Aprovar mesmo assim?" : "Aprovar o desenho e gerar o F-008?") : "Reprovar o desenho e gerar o F-008?", texto: av.length ? `Ainda falta: ${av.join("; ")}.` : `${v.nome_f008}.xlsx e .pdf`,
          botao: ok ? (av.length ? "Aprovar mesmo assim" : "Aprovar e gerar") : "Reprovar e gerar", perigo: !ok, icone: ok ? (av.length ? "triangle-alert" : "circle-check") : "",
          nota: (ok ? `O desenho do fornecedor vai para Desenhos como ${v.nome_desenho || ""}. A validação fica fechada para edição.`
            : `A validação fica fechada para edição; para validar de novo, abra uma nova revisão.${v.revisoes.some(r => r.id < v.id && r.status === "aprovada") ? " O desenho que uma revisão anterior aprovada mandou para Desenhos sai de lá." : ""}`)
            + (vai ? ` Os arquivos vão para a pasta ${dg.pasta}${ok ? "" : "\\REPROVA"} no G:.` : "") }))) return;
        clearTimeout(timer);
        /* progresso: os botões dão lugar às etapas; a pasta abre e os arquivos caem nela quando a cópia volta do servidor */
        const box = c.querySelector(".psd-vsalva"), ol = box.querySelector("ol"), pasta = box.querySelector(".psd-vpasta");
        const passos = ["Gerar o F-008 em Excel", "Gerar o PDF", ...(dg && !dg.sem_pasta ? [`Salvar na pasta ${dg.pasta || "do fornecedor"}${ok ? "" : " › REPROVA"}`] : [])];
        ol.innerHTML = passos.map(t => `<li><span class="st">${ico("check", "sm")}</span><span>${esc(t)}</span></li>`).join("");
        pasta.className = "psd-vpasta" + (ok ? "" : " rep"); c.querySelector(".psd-vdecide").hidden = true; if (dv) dv.hidden = true; box.hidden = false;
        const lis = [...ol.children], marca = (i, st) => { lis[i].classList.remove("vai"); lis[i].classList.add(st); if (st === "erro") lis[i].querySelector(".st").innerHTML = ico("x", "sm"); };
        lis[0].classList.add("vai"); const t1 = setTimeout(() => { marca(0, "ok"); lis[1].classList.add("vai"); }, 900);
        let r;
        try { r = await JS(`/${vid}/concluir`, "POST", { decisao: b.dataset.dec }); }
        catch (e) { clearTimeout(t1); TW.erro(e); corpo(); return; }
        clearTimeout(t1); if (!lis[0].classList.contains("ok")) marca(0, "ok"); marca(1, r.pdf ? "ok" : "erro");
        const g = r.pasta_g || {};
        if (lis[2]) { lis[2].classList.add("vai"); pasta.classList.add("abre"); await esperar(260);
          if (g.ok) { for (const a of [...pasta.querySelectorAll(".arq")].slice(0, Math.max(1, Math.min(3, (g.arquivos || []).length)))) { a.classList.remove("cai"); void a.offsetWidth; a.classList.add("cai"); await esperar(330); } await esperar(200); }
          else await esperar(500);
          pasta.classList.remove("abre"); marca(2, g.ok ? "ok" : "erro"); }
        if (!lis[2] || g.ok) pasta.classList.add("ok");
        await esperar(450);
        v = r;
        const desenho = ok ? (r.drawing_file_id ? " O desenho do fornecedor também foi para Desenhos." : "") : (r.desenho_retirado || []).length ? " O desenho da aprovação anterior saiu de Desenhos." : "";
        await msgPasta(g, ok, g.ok ? `${esc(r.code)} Rev.${String(r.revisao || 0).padStart(2, "0")}, fornecedor ${esc(r.supplier || "")}.${desenho}`
          : g.sem_pasta ? `${esc(r.supplier || "Este fornecedor")} não tem pasta de controle no G:, então nada foi copiado. Os arquivos estão no app.${desenho}`
          : `${esc(g.erro || "A cópia para a pasta falhou.")} O F-008 está no app; quando o G: voltar, use «Copiar para a pasta» aqui na etapa 4.${desenho}`, r.aviso || "");
        try { redesenharTopo(); corpo();
          const pp = v.par_preparado;          // item com lados: oferece o outro lado, já preenchido
          if (pp && pp.ja) { TW.toast(`${pp.code} (${pp.lado}) já tem validação ${pp.ja.status === "aprovada" ? "aprovada" : "reprovada"}${pp.ja.em ? " em " + dmy(pp.ja.em) : ""}: não foi mexida. Para validar de novo, abra a Rev.${String(pp.ja.revisao + 1).padStart(2, "0")} nela.`, { tom: "aviso", titulo: "Par já validado" }); return; }
          if (pp && await TW.confirmar({ titulo: `Validar também ${pp.code} (${pp.lado})?`, icone: "arrow-left-right", botao: `Abrir ${pp.code}`, cancelar: "Agora não",
            texto: `A bancada do outro lado já está com a família, as medidas, a conferência e as posições dos números${pp.perfect ? " e com o desenho PERFECT vigente dele" : ""}. Falta enviar o desenho do fornecedor deste lado (o código sai do nome do arquivo) e concluir.` })) irPara(pp.id); }
        catch (e) { TW.erro(e); corpo(); } }));
      const ppb = c.querySelector("[data-prepar]");          // validação concluída sem o par preparado (p. ex. par achado pela aplicação depois)
      if (ppb) ppb.addEventListener("click", async () => { ppb.disabled = true;
        try { const pp = await JS(`/${vid}/preparar-par`, "POST");
          if (!pp.id) { TW.toast("Não foi possível preparar o outro lado.", { tom: "aviso" }); ppb.disabled = false; return; }
          if (pp.ja) { TW.toast(`${pp.code} (${pp.lado}) já tem validação: não foi mexida.`, { tom: "aviso" }); return irPara(pp.id); }
          TW.toast(`${pp.code} (${pp.lado}) pronto: falta o desenho do fornecedor deste lado e concluir.`); irPara(pp.id); }
        catch (e) { TW.erro(e); ppb.disabled = false; } });
      const gc = c.querySelector("[data-curvas]");          /* update 34 · Q7: PDF das curvas Pf e Py (vai para o G: com o F-008) */
      if (gc) gc.addEventListener("click", async () => { gc.disabled = true; clearTimeout(timer);
        try { if (!ro()) await JS(`/${vid}`, "PATCH", { damping: v.dados.damping }); v = await JS(`/${vid}/curvas`, "POST");          /* grava a digitação pendente antes */ corpo(); TW.toast(`Gráficos gerados: ${v.dados.curvas.nome}`); }
        catch (e) { TW.erro(e); gc.disabled = false; } });
      const nv = c.querySelector("[data-nova]");
      if (nv) nv.addEventListener("click", async () => { try { const r = await JS(`/${vid}/nova`, "POST"); location.href = (o.base || location.pathname) + "?" + new URLSearchParams({ ...(o.params || {}), v: r.id }); } catch (e) { TW.erro(e); } });
    };

    /* update 39 · Q3: conta com «=» nos campos de número das medidas e do damping; o resultado fica no campo e vai gravado */
    const fazConta = e => { const i = e.target; if (!el.isConnected || !(i instanceof HTMLInputElement) || !i.closest(".psd-vmedidas, .psd-vrev, .psd-vdes, .psd-vrec")) return;
      if (e.type === "keydown" && e.key !== "Enter") return; const x = calc(i.value);
      if (x == null && i.hasAttribute("data-neg") && /^\s*[-−]/.test(i.value)) { i.value = semMenos(i.value); i.dispatchEvent(new Event("input", { bubbles: true })); return; }          /* colou «-3»: o sinal já está no campo */
      if (x == null) { if (e.type === "change" && /^\s*=/.test(i.value)) TW.toast("Conta inválida: use números e + − × ÷ ( ).", { tom: "aviso" }); return; }
      i.value = i.hasAttribute("data-neg") ? semMenos(x) : x; i.dispatchEvent(new Event("input", { bubbles: true })); };
    document.addEventListener("keydown", fazConta, true); document.addEventListener("change", fazConta, true);
    el.addEventListener("click", e => { const b = e.target.closest("[data-passo]"); if (b && el.contains(b)) ir(+b.dataset.passo);
      const pr = e.target.closest("[data-irpar]"); if (pr) { e.preventDefault(); irPara(pr.dataset.irpar); }
      if (e.target.closest("[data-excluir]")) excluir();
      if (e.target.closest("[data-rev]")) trocarRev(); });
    /* update 22: trocar o número da revisão (só em andamento; 0 a 99, sem repetir no mesmo item) */
    const trocarRev = async () => {
      const r = await TW.confirmar({ titulo: "Número da revisão", texto: `Vai no campo «Test revision» e no nome do F-008 (REV.nn) de ${v.code}.`, icone: "pencil",
        campo: { tipo: "number", rotulo: "Revisão (0 a 99)", valor: v.revisao || 0, attrs: 'min="0" max="99" step="1" inputmode="numeric"' }, botao: "Salvar revisão" });
      if (r === false || String(r).trim() === "" || +r === (v.revisao || 0)) return;
      await salvar({ revisao: +r }, true); TW.toast(`Agora é a Rev.${String(v.revisao || 0).padStart(2, "0")}.`); };
    /* excluir qualquer revisão (etapa 24): some o registro e os arquivos dela; o desenho já enviado para Desenhos fica */
    const excluir = async () => {
      const outras = v.revisoes.filter(r => r.id !== v.id);
      if (!(await TW.confirmar({ titulo: `Excluir ${v.code} Rev.${String(v.revisao).padStart(2, "0")}?`, botao: "Excluir", perigo: true,
        texto: `Somem as medidas, os desenhos desta validação${v.xlsx ? " e o F-008 (xlsx e pdf)" : ""}.${v.drawing_file_id ? " O desenho do fornecedor que ela enviou para Desenhos fica lá." : ""}${outras.length ? ` As outras ${outras.length} revisão(ões) continuam.` : ""}`,
        nota: "Não dá para desfazer." }))) return;
      try { await J(`/api/validacao/${vid}`, { method: "DELETE" }); TW.toast(`${v.code} Rev.${String(v.revisao).padStart(2, "0")} excluída.`);
        if (outras.length) irPara(outras[0].id); else location.href = o.voltar || "/validacao"; } catch (e) { TW.erro(e); } };
    document.addEventListener("keydown", e => { if (!el.isConnected) return;          // bancada que saiu da tela (troca de aba sem recarregar) não responde mais
      if (passo === 2 && tecla3 && tecla3(e)) return; if (e.key !== "Escape") return; if (esc3 && esc3()) return;          // Esc: fecha o campo, depois a tela cheia, depois para a digitação
      if (armado != null && passo === 2) { const b = el.querySelector("[data-parar]"); if (b) b.click(); } });
    /* update 29: Ctrl+V de uma imagem no passo 1 de DES vira foto (texto colado num campo segue normal) */
    document.addEventListener("paste", e => { if (!el.isConnected || !v || (passo !== 0 && passo !== 3) || !des() || ro()) return;          // update 33: no passo 4, vira a foto do damping
      const fs = [...((e.clipboardData && e.clipboardData.files) || [])].filter(f => /^image\//.test(f.type)); if (!fs.length) return;
      e.preventDefault(); const nomeia = (f, k) => new File([f], f.name && f.name !== "image.png" ? f.name : `colada_${Date.now()}_${k}.png`, { type: f.type });
      if (passo === 3) enviarFD(nomeia(fs[0], 0)); else enviarFotos(fs.map(nomeia)); });
    el.innerHTML = TW.esqueleto(8);
    J(`/api/validacao/${vid}`).then(r => { v = r; passo = inicial(); desenhar(); }).catch(e => { el.innerHTML = notice(esc(e.message), "red"); });
  }
  const _J = J;          // leitura simples (GET)

  /* ======================= aba «Validar itens» do Redesenvolvimento e do Desenvolvimento ======================= */
  const SLUG = { rd: "redesenvolvimento", des: "desenvolvimento" }, NOME = { rd: "Redesenvolvimento", des: "Desenvolvimento" };
  function abasRD(atual, n, k = "rd") {
    return `<div class="psd-seg" role="tablist" aria-label="Abas do ${NOME[k]}"><button type="button" data-aba="itens" aria-pressed="${atual === "itens"}">Itens</button><button type="button" data-aba="validar" aria-pressed="${atual === "validar"}">Validar itens${n != null ? ` <span class="psd-vn">${nf(n)}</span>` : ""}</button></div>`;
  }
  /* etapa 24: trocar de aba não recarrega a página — a tela é redesenhada e o destaque da chave desliza (tw.js); Voltar do navegador também troca */
  let voltarLigado = false;
  function ligarAbas(el, k = "rd") {
    el.addEventListener("click", e => { const b = e.target.closest("[data-aba]"); if (!b || b.getAttribute("aria-pressed") === "true") return;
      history.pushState(null, "", "/" + SLUG[k] + (b.dataset.aba === "validar" ? "?aba=validar" : "")); PSD.pages[SLUG[k]](); scrollTo(0, 0); });
    if (!voltarLigado) { voltarLigado = true; addEventListener("popstate", () => { const s = location.pathname.slice(1); if (PSD.pages[s] && Object.values(SLUG).includes(s)) PSD.pages[s](); }); }
  }

  function abaRD(k = "rd") {
    const base = "/" + SLUG[k], u = new URLSearchParams(location.search), vid = u.get("v");
    root.innerHTML = `<div class="flex flex-col gap-5"><div id="vabas">${abasRD("validar", null, k)}</div><div id="vconteudo"></div></div>`; ligarAbas($("#vabas"), k);
    const alvo = $("#vconteudo");
    if (vid) return bancada(alvo, +vid, { voltar: base + "?aba=validar", base, params: { aba: "validar" } });
    let q = u.get("q") || "", ver = u.get("ver") === "pendentes" ? "pendentes" : "", ult = null, timer;
    alvo.innerHTML = `<div id="vbar"></div><div id="vmeta" class="mb-2 text-sm text-mute"></div><div id="vlista">${TW.esqueleto(6)}</div>`;
    /* próximo update (26/11/2026): todos os itens em andamento, pendentes primeiro; atalho «Pendentes» = pendentes no servidor + o par LD/LE de cada um */
    const barra = () => TW.pintarBarra($("#vbar"), { busca: { valor: q, ph: `Buscar item de ${NOME[k]}: código, descrição, veículo…` },
      atalhos: ult && !q ? [{ k: "ver", v: "", l: "Todos em andamento", n: ult.counts.todos, on: !ver }, { k: "ver", v: "pendentes", l: "Pendentes de validação", n: ult.counts.pendentes, on: ver === "pendentes", forte: true }] : [] });
    const url = () => history.replaceState(null, "", base + "?" + new URLSearchParams({ aba: "validar", ...(q ? { q } : {}), ...(ver ? { ver } : {}) }));
    const tom = st => /REPROVAD/.test(st) ? "no" : /FINALIZAD|CONCLU|APROVAD/.test(st) ? "ok" : "";
    const carregar = async () => {
      try {
        const d = ult = await _J("/api/validacao/aba/" + k + "?" + new URLSearchParams({ ...(q ? { q } : {}), ...(ver ? { ver } : {}) }));
        $("#vabas").innerHTML = abasRD("validar", d.pendentes, k); barra();
        $("#vmeta").innerHTML = q ? `<b class="text-ink">${nf(d.total)}</b> item(ns) em andamento com «${esc(q)}»`
          : `<b class="text-ink">${nf(d.total)}</b> item(ns)${ver ? `: ${nf(d.pendentes)} pendente(s) de validação no servidor${d.pares ? ` e ${nf(d.pares)} par(es) LD/LE deles` : ""}` : ` em andamento, os ${nf(d.pendentes)} pendentes de validação primeiro`}`;
        $("#vlista").innerHTML = TW.table([{ h: "Código" }, { h: "Descrição" }, { h: "Veículo(s)" }, { h: "Fornecedor" }, { h: "Validação no app" }, { h: "" }, { h: "Sub status do servidor", nw: false }],
          d.rows.map(r => { const x = r.validacao, subs = [...new Map((r.subs || []).map(s => [s.v, s])).values()];
            return [`${PSD.fcod(null, r.code)}${r.par_de ? ` <span title="O outro lado (LD/LE) de ${esc(r.par_de)}, que está pendente no servidor">${badge("par de " + r.par_de, "blue")}</span>` : ""}`, `<span class="block max-w-[16rem] truncate" title="${esc(r.description || "")}">${esc(r.description || "")}</span>`,
              `<span class="block max-w-[12rem] truncate" title="${esc(r.vehicles || "")}">${esc((r.vehicles || "–").replace(/ · /g, ", "))}</span>`, esc((r.suppliers || "–").replace(/ · /g, ", ")),
              x ? badge(x.status === "andamento" ? `Em andamento, ${nf(x.conferidas)} de ${nf(x.linhas)}` : x.status_label, ST[x.status][1]) : badge("Não iniciada", "slate"),
              x && x.status === "andamento" ? `<button type="button" class="psd-btn sm" data-abrir="${x.id}">Continuar</button>` : x ? `<button type="button" class="psd-btn sm" data-abrir="${x.id}">Abrir</button>` : `<button type="button" class="psd-btn sm prim" data-iniciar="${esc(r.code)}">Iniciar validação</button>`,
              subs.length ? `<div class="psd-sublist">${subs.map(s => `<span><i class="psd-sd ${tom(s.v)}"></i>${esc(s.v)}</span>`).join("")}</div>` : '<span class="text-mute">–</span>']; }),
          { h: "max-h-[65vh]" });
      } catch (e) { $("#vlista").innerHTML = notice(esc(e.message), "red"); }
    };
    TW.ligarBarra($("#vbar"), { set: (k, v) => { if (k === "ver") { ver = v; url(); carregar(); } }, busca: t => { q = t; url(); carregar(); }, limpar: () => { q = ""; ver = ""; url(); barra(); carregar(); } });
    $("#vlista").addEventListener("click", async e => { const a = e.target.closest("[data-abrir]"), i = e.target.closest("[data-iniciar]");
      if (a) location.href = base + "?aba=validar&v=" + a.dataset.abrir;
      if (i) { i.disabled = true; try { const r = await JS("", "POST", { kind: k, code: i.dataset.iniciar }); location.href = base + "?aba=validar&v=" + r.id; } catch (er) { TW.erro(er); i.disabled = false; } } });
    barra(); carregar();
  }

  /* ======================= tela «Validação» do menu ======================= */
  function tela() {
    const vid = new URLSearchParams(location.search).get("v");
    if (vid) { root.innerHTML = '<div id="vconteudo"></div>'; return bancada($("#vconteudo"), +vid, { voltar: "/validacao", base: "/validacao" }); }
    const F = TW.filtros("validacao", ["q", "status", "supplier", "family", "kind"]); let d = null, timer;
    root.innerHTML = `<div class="flex flex-col gap-5"><section aria-label="Situação"><div id="vest" class="psd-est"></div></section><div id="vbar"></div><div id="vmeta" class="text-sm text-mute"></div><div id="vlista">${TW.esqueleto(6)}</div></div>`;
    const NOMES = { status: "Situação", supplier: "Fornecedor", family: "Família", kind: "Tipo", q: "Busca" }, TIPO = { rd: "Redesenvolvimento", des: "Desenvolvimento" };
    const val = (k, x) => k === "status" ? ST[x][0] : k === "family" ? FAM(x) : k === "kind" ? TIPO[x] : x;
    const est = (v, t, n, l, cls) => `<button type="button" data-est="${v}" class="${cls || ""}" aria-pressed="${(F.get().status || "") === v}"><span class="t">${t}</span><span class="n">${nf(n)}</span><span class="l">${l}</span></button>`;
    const desenhar = () => { const s = F.get(), c = d.counts;
      $("#vest").innerHTML = `<button type="button" data-pend class="${c.pendentes ? "amb" : ""}"><span class="t">Pendentes</span><span class="n">${nf(c.pendentes)}</span><span class="l">${s.kind ? "sem validação iniciada" : `R-D ${nf(c.pendentes_rd)} · Desenv. ${nf(c.pendentes_des)}`}</span></button>` +
        est("andamento", "Em andamento", c.andamento, "rascunho salvo") + est("aprovada", "Aprovadas", c.aprovada, "desenho enviado a Desenhos", "fim") + est("reprovada", "Reprovadas", c.reprovada, "aguardando nova revisão", c.reprovada ? "red" : "");
      TW.pintarBarra($("#vbar"), { busca: { valor: s.q, ph: "Código, fornecedor, código do fornecedor…" },
        principais: [{ k: "supplier", rotulo: "Fornecedor", tipo: "lista", atual: s.supplier || "", opcoes: [{ v: "", l: "Todos" }, ...d.suppliers.map(x => ({ v: x, l: x }))] },
                     { k: "family", rotulo: "Família", tipo: "lista", atual: s.family || "", opcoes: [{ v: "", l: "Todas" }, ...d.familias.map(x => ({ v: x.v, l: x.l }))] },
                     { k: "kind", rotulo: "Tipo", tipo: "lista", atual: s.kind || "", opcoes: [{ v: "", l: "Todos" }, { v: "rd", l: TIPO.rd }, { v: "des", l: TIPO.des }] }],
        etiquetas: TW.etiquetas(s, NOMES, val), acoes: TW.botao("Baixar Excel", { href: `/api/export/validacao.xlsx?${new URLSearchParams(s)}`, icone: "download" }) });
      const ativos = Object.keys(s).length;
      $("#vmeta").innerHTML = `<b class="text-ink">${nf(d.total)}</b> validação(ões)${ativos ? `, ${ativos} filtro(s) ativo(s)` : ""}`;
      $("#vlista").innerHTML = d.rows.length || ativos ? TW.table([{ h: "Código" }, { h: "Descrição" }, { h: "Fornecedor" }, { h: "Cód. fornecedor" }, { h: "Família" }, { h: "Medidas", r: true }, { h: "Situação" }, { h: "Atualizada" }, { h: "Arquivos" }],
        d.rows.map(r => [`${PSD.fcod(null, r.code)}<span data-vrow="${r.id}" hidden></span>${r.revisao || r.n_revisoes > 1 ? ` <span class="psd-vrevn" title="${nf(r.n_revisoes)} revisão(ões)">Rev.${String(r.revisao).padStart(2, "0")}</span>` : ""}`, `<span class="block max-w-[18rem] truncate" title="${esc(r.description || "")}">${esc(r.description || "–")}</span>`,
          esc(r.supplier || "–"), esc(r.supplier_code || "–"), esc(FAM(r.family) || "–"), r.conta.linhas ? `${nf(r.conta.conferidas)} de ${nf(r.conta.linhas)}` : '<span class="text-mute">–</span>', badge(r.status_label, ST[r.status][1]), dmy(r.updated_at),
          r.xlsx || r.pdf ? `<span class="inline-flex gap-1.5">${r.xlsx ? `<a class="psd-vfile" href="/api/validacao/${r.id}/arquivo/xlsx">xlsx</a>` : ""}${r.pdf ? `<a class="psd-vfile" href="/api/validacao/${r.id}/arquivo/pdf">pdf</a>` : ""}</span>` : '<span class="text-mute">–</span>']), { h: "max-h-[65vh]" })
        : empty(`Nenhuma validação ainda. Comece pelos itens pendentes na aba «Validar itens» do <a class="font-semibold text-blue-600" href="/redesenvolvimento?aba=validar">Redesenvolvimento</a> ou do <a class="font-semibold text-blue-600" href="/desenvolvimento?aba=validar">Desenvolvimento</a>.`);
    };
    const carregar = async () => { try { d = await _J("/api/validacao?" + new URLSearchParams(F.get())); desenhar(); } catch (e) { fail(e); } };
    const aplicar = (patch, logo) => { F.set(patch); clearTimeout(timer); timer = setTimeout(carregar, logo ? 0 : 250); };
    TW.ligarBarra($("#vbar"), { set: (k, x) => aplicar({ [k]: x }, true), busca: t => aplicar({ q: t }, true), limpar: () => { F.clear(); carregar(); } });
    /* update 23: o código é a etiqueta da ficha; a linha (fora da etiqueta e dos arquivos) abre a validação */
    $("#vlista").addEventListener("click", e => { if (e.target.closest("a,button")) return; const m = e.target.closest("tr") && e.target.closest("tr").querySelector("[data-vrow]");
      if (m) location.href = "/validacao?v=" + m.dataset.vrow; });
    $("#vest").addEventListener("click", e => { if (e.target.closest("[data-pend]")) { location.href = F.get().kind === "des" ? "/desenvolvimento?aba=validar" : "/redesenvolvimento?aba=validar"; return; }
      const b = e.target.closest("[data-est]"); if (b) aplicar({ status: F.get().status === b.dataset.est ? "" : b.dataset.est }, true); });
    carregar();
  }

  PSD.validacao = { bancada, abaRD, abasRD, ligarAbas };
  PSD.tela("validacao", tela);
})();
