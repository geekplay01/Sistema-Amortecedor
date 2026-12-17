/* Desenhos › Projeto PERFECT (update 40): a lista dos projetos (rascunhos e gerados) com «Novo projeto» e a bancada em 4 passos, no molde da Validação:
   1 · Item e dados (cabeçalho do Desenvolvimento, editável; origem e referência dão o nome) → 2 · Desenho e família (editor do desenho; medidas do F-008;
   «Com prato» no Semi-estrutural) → 3 · Medidas (clicar na cota põe o número vermelho; a faixa embaixo pede o valor) → 4 · Fotos e gerar (fileira de até 13
   fotos, aba Damping force opcional, prévia da folha; gera xlsx e pdf na pasta PROJETO do item no G:). Abre em /desenhos?kind=projeto&p=<id>.
   desenhos.js chama PSD.projetos.lista e PSD.projetos.bancada. Regras: Configurações › Regras das telas. */
(function () {
  const { $, esc, J } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, empty, ico, kpi, dmy } = TW;
  const API = "/api/projetos";
  const JS = (u, metodo, corpo) => J(API + u, { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo || {}) });
  const FAM = v => v ? v.charAt(0) + v.slice(1).toLowerCase().replace("interferencia", "interferência") : "";
  const ST = { rascunho: ["Rascunho", "amber"], gerado: ["Gerado", "green"] };
  const VEL = ["0,079", "0,157", "0,314", "0,520", "0,750"];
  const url = id => `/desenhos?kind=projeto&p=${id}`;
  const animar = !matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ======================= lista ======================= */
  async function lista(el) {
    el.innerHTML = `<section class="psd-plista">${empty("Carregando os projetos…")}</section>`;
    let d; try { d = await J(API); } catch (e) { el.innerHTML = notice(esc(e.message), "red"); return; }
    const k = d.kpis, ult = r => r.status === "gerado" ? `gerado em ${dmy(r.gerado_em)}` : `passo ${r.no_desenho ? (r.fotos ? 4 : 3) : 2}, salvo ${dmy(r.updated_at)}`;
    const linhas = d.projetos.map(r => [`<a class="psd-plink" href="${url(r.id)}"><b>${esc(r.nome)}</b></a>`, esc(r.code), esc(FAM(r.family) || "–"),
      `${nf(r.no_desenho)} de ${nf(r.medidas)}`, nf(r.fotos), badge(ST[r.status][0], ST[r.status][1]), esc(ult(r))]);
    el.innerHTML = `<section class="psd-plista">
      <div class="psd-pcab"><div><h3>Projetos montados no app</h3><p>O desenho de referência com as medidas da família, as fotos da amostra e o documento gerado com o nome certo.</p></div>
        <button type="button" class="psd-btn prim" data-pnovo aria-expanded="false">${ico("plus", "sm")}Novo projeto</button></div>
      <div class="psd-pnovo" data-pnovo-box hidden><label><span>Código do item</span><input list="pcand" data-pcod placeholder="AMD0000 ou digite outro código" autocomplete="off"></label>
        <datalist id="pcand">${d.candidatos.map(c => `<option value="${esc(c.code)}">${esc([c.tem_projeto ? "já tem projeto" : "sem projeto", c.make, c.vehicle, c.description].filter(Boolean).join(", "))}</option>`).join("")}</datalist>
        <button type="button" class="psd-btn prim sm" data-pabrir>${ico("chevron-right", "sm")}Abrir a bancada</button>
        <small>A lista traz os itens DES em andamento, os sem projeto primeiro (${nf(k.sem_projeto)}). Código com rascunho abre o rascunho; com projeto gerado, abre a próxima revisão.</small></div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">${kpi("Projetos gerados", nf(k.gerados), "no app, com xlsx e pdf", "blue")}${kpi("Rascunhos", nf(k.rascunhos), "continuam de onde pararam", k.rascunhos ? "amber" : "slate")}${kpi("DES em andamento sem projeto", nf(k.sem_projeto), "escolha em «Novo projeto»", k.sem_projeto ? "red" : "green")}</div>
      ${d.projetos.length ? TW.table([{ h: "Projeto" }, { h: "Código" }, { h: "Família" }, { h: "Medidas no desenho", r: true }, { h: "Fotos", r: true }, { h: "Situação" }, { h: "Última mudança" }], linhas, { h: "max-h-[50vh]" })
        : empty("Nenhum projeto montado no app ainda. Clique em «Novo projeto» e escolha o item.")}
    </section>`;
    const box = $("[data-pnovo-box]", el), bt = $("[data-pnovo]", el), cod = $("[data-pcod]", el);
    bt.addEventListener("click", () => { box.hidden = !box.hidden; bt.setAttribute("aria-expanded", !box.hidden); if (!box.hidden) cod.focus(); });
    const abrir = async () => { const c = cod.value.trim(); if (!c) return cod.focus(); const b = $("[data-pabrir]", el); b.disabled = true;
      try { const r = await JS("", "POST", { code: c }); location.href = url(r.id); } catch (e) { b.disabled = false; TW.erro(e); } };
    $("[data-pabrir]", el).addEventListener("click", abrir); cod.addEventListener("keydown", e => { if (e.key === "Enter") abrir(); });
  }

  /* ======================= bancada ======================= */
  function bancada(el, pid, o = {}) {
    let p = null, passo = null, timer = null, cur = 0, arr = null;
    const ro = () => p.status !== "rascunho";
    const src = n => `${API}/${pid}/img/${n}.png?tela=1&u=${p.img_ver[n] || 0}`;
    const imgD = () => p.imagens.desenho_limpo ? "desenho_limpo" : "desenho";
    const L = () => p.dados.linhas, C = () => p.dados.cab;
    const PASSOS = ["Item e dados", "Desenho e família", "Medidas", "Fotos e gerar"];
    const comValor = () => L().filter(l => String(l.valor || "").trim()), noDes = () => L().filter(l => l.pos);
    const sub = i => [`${esc(p.origem)}${p.referencia ? ", " + esc(p.referencia) : ", sem referência"}`, p.imagens.desenho ? `${esc(FAM(p.family) || "escolha a família")}${p.family ? `, ${nf(L().length)} medidas` : ""}` : "falta o desenho",
      `${nf(noDes().length)} de ${nf(L().length)} no desenho`, ro() ? `gerado em ${dmy(p.gerado_em)}` : `${nf(p.dados.fotos.length)} foto${p.dados.fotos.length === 1 ? "" : "s"}`][i];
    const feito = i => [!!p.origem, !!(p.imagens.desenho && p.family), L().length > 0 && comValor().length > 0 && comValor().every(l => l.pos), ro()][i];
    const inicial = () => ro() ? 3 : !p.imagens.desenho || !p.family ? (C().vehicle ? 1 : 0) : 2;

    const topo = () => `<div class="psd-banc-top">
        <a class="psd-vvolta" href="${o.voltar || "/desenhos?kind=projeto"}">${ico("chevron-right", "sm")}<span>Voltar aos projetos</span></a>
        <span class="id">${PSD.fcod(null, p.code)}</span>${ro() ? `<span class="psd-vrevn">REV.${String(p.revisao).padStart(2, "0")}</span>`
          : `<button type="button" class="psd-vrevn" data-rev title="Trocar o número da revisão (vai no nome)">REV.${String(p.revisao).padStart(2, "0")}${ico("pencil", "sm")}</button>`}
        <span class="desc">${esc([C().vehicle, C().model, C().description].filter(x => x && x !== "-").join(" "))}</span>
        <dl class="psd-par"><div><dt>Origem</dt><dd>${esc(p.origem)}</dd></div><div><dt>Referência</dt><dd>${esc(p.referencia || "–")}</dd></div><div><dt>Família</dt><dd>${esc(FAM(p.family) || "–")}</dd></div></dl>
        <span class="dir">${badge(ST[p.status][0], ST[p.status][1])}<span class="text-xs text-mute">${ro() ? "" : "rascunho salvo " + String(p.updated_at || "").slice(11, 16)}</span>
          ${ro() ? "" : `<button type="button" class="psd-vx" data-excluir title="Excluir este rascunho" aria-label="Excluir este rascunho">${ico("trash-2", "sm")}</button>`}</span></div>
      <div class="psd-passos" role="tablist">${PASSOS.map((t, i) => `<button type="button" role="tab" data-passo="${i}" aria-selected="${i === passo}" class="${feito(i) ? "feito" : ""}">${i + 1} · ${t}<small>${sub(i)}</small></button>`).join("")}</div>`;
    const redesenharTopo = () => { const t = $("#ptopo", el); if (t) t.innerHTML = topo(); };
    const rolagem = () => { let n = el.parentElement; while (n && n !== document.body) { const o = getComputedStyle(n).overflowY; if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n; n = n.parentElement; } return document.scrollingElement; };
    const corpo = (quieto = false) => { const c = $("#pbc", el), sc = quieto && rolagem(), y = sc && sc.scrollTop;          /* quieto: redesenha sem animar e sem mexer na rolagem (o painel rola, não a janela) */
      if (sc) c.style.minHeight = c.offsetHeight + "px";          /* a imagem nova nasce com altura 0: segura a altura até ela carregar, senão a rolagem é cortada */
      c.innerHTML = [passo1, passo2, passo3, passo4][passo](); [ligar1, ligar2, ligar3, ligar4][passo](c);
      if (!sc) { c.style.minHeight = ""; if (animar) c.firstElementChild?.classList.add("psd-pentra"); return; }
      sc.scrollTop = y; const im = c.querySelector("img"), solta = () => { c.style.minHeight = ""; };
      if (im && !im.complete) im.addEventListener("load", solta, { once: true }); else solta(); };
    const ir = i => { passo = i; redesenharTopo(); corpo(); };
    const salvar = async (b, redesenha = false) => { try { p = await JS(`/${pid}`, "PATCH", b); redesenharTopo(); if (redesenha) corpo(); } catch (e) { TW.erro(e); if (redesenha) corpo(); } };
    const salvarLinhas = () => { clearTimeout(timer); timer = setTimeout(() => salvar({ linhas: L() }), 600); };
    const rodape = (prox, txt) => prox == null ? "" : `<div class="psd-vrodape"><button type="button" class="psd-btn" data-ir="${prox}">${esc(txt)}${ico("chevron-right", "sm")}</button></div>`;
    const seg = (k, opts, atual) => `<span class="psd-seg" role="group">${opts.map(v => `<button type="button" data-seg="${k}" data-v="${v}" aria-pressed="${v === atual}" ${ro() ? "disabled" : ""}>${v}</button>`).join("")}</span>`;
    const ligarIr = c => c.querySelectorAll("[data-ir]").forEach(b => b.addEventListener("click", () => ir(+b.dataset.ir)));

    /* ---------- passo 1: item e dados (Q4/Q5) ---------- */
    const pre = k => !(p.dados.cab_dig || {})[k] && C()[k] && C()[k] !== "-" ? 'class="pre"' : "";
    const campo = (k, rot, o2 = {}) => `<label${o2.larga ? ' class="larga"' : ""}><span>${rot}</span>${o2.area ? `<textarea data-cab="${k}" rows="3" ${ro() ? "disabled" : ""}>${esc(C()[k] || "")}</textarea>`
      : `<input data-cab="${k}" value="${esc(C()[k] || "")}" ${pre(k)} ${o2.ph ? `placeholder="${o2.ph}"` : ""} ${o2.num ? 'inputmode="decimal"' : ""} ${ro() ? "disabled" : ""}>`}${o2.dica ? `<small>${o2.dica}</small>` : ""}</label>`;
    const passo1 = () => `<div class="psd-pdados">
      <section><h3>Cabeçalho do documento</h3><p class="psd-vsub">Vem do Desenvolvimento em itálico azul; o que você digitar vale. A data é a do dia em que o projeto for gerado.</p>
        <div class="psd-vcampos">${campo("responsavel", "Responsável")}${campo("vehicle", "Veículo (montadora)")}${campo("model", "Modelo")}${campo("application", "Aplicação")}${campo("description", "Descrição", { dica: "em inglês, como no modelo: FRONT LH, REAR RH/LH" })}
          <div class="psd-pano">${campo("ano_de", "Ano de", { num: true })}${campo("ano_ate", "Ano até", { num: true })}</div>
          ${campo("peso", "Peso (kg)", { num: true, ph: "ex.: 4,57" })}<label><span>System</span>${seg("sistema", ["GAS", "OIL"], C().sistema || "GAS")}</label>${campo("notas", "General notes", { area: true, larga: true })}</div></section>
      <section><h3>Nome do documento</h3><p class="psd-vsub">Origem e código de referência entram no nome e no campo «Reference» da folha.</p>
        <div class="psd-vcampos uma"><label><span>Origem</span>${seg("origem", p.origens, p.origem)}</label>
          <label><span>Código de referência</span><input data-ref value="${esc(p.referencia || "")}" placeholder="ex.: SA-2905200B (OEM ou concorrente)" ${ro() ? "disabled" : ""}></label></div>
        <div class="psd-pnome">${ico("file-spreadsheet", "sm")}<b data-pnome>${esc(p.nome)}</b><small>.xlsx e .pdf</small></div></section></div>${rodape(1, "Próximo: desenho e família")}`;
    const ligar1 = c => { ligarIr(c);
      c.querySelectorAll("[data-cab]").forEach(i => i.addEventListener("change", () => { i.classList.remove("pre"); salvar({ cab: { [i.dataset.cab]: i.value } }); }));
      c.querySelectorAll("[data-seg]").forEach(b => b.addEventListener("click", async () => { const k = b.dataset.seg, v = b.dataset.v;
        c.querySelectorAll(`[data-seg="${k}"]`).forEach(x => x.setAttribute("aria-pressed", x === b));
        await salvar(k === "origem" ? { origem: v } : { cab: { sistema: v } }); $("[data-pnome]", c).textContent = p.nome; }));
      const r = $("[data-ref]", c); if (r) r.addEventListener("change", async () => { await salvar({ referencia: r.value }); $("[data-pnome]", c).textContent = p.nome; }); };

    /* ---------- passo 2: desenho e família (Q2, Q9, Q18) ---------- */
    const drop = () => ro() ? empty("Sem desenho.") : `<label class="psd-drop" data-pdrop>${ico("upload", "lg")}<b>Enviar o desenho de referência</b><span>PDF, PNG ou JPG; arraste o arquivo para cá ou clique. Do PDF vale a 1ª página.</span><input type="file" accept=".pdf,.png,.jpg,.jpeg,.bmp,.webp" data-pup hidden></label>`;
    const trocar = () => ro() ? "" : `<label class="psd-btn sm">${ico("upload", "sm")}Trocar arquivo<input type="file" accept=".pdf,.png,.jpg,.jpeg,.bmp,.webp" data-pup hidden></label>`;
    const passo2 = () => { const f = p.familias.find(x => x.v === p.family);
      return `<div class="psd-vdois">
        <section><h3>Desenho de referência</h3><p class="psd-vsub">${p.desenho_nome ? esc(p.desenho_nome) + "; " : ""}a edição fica por cima, o arquivo original não muda</p>
          ${p.imagens.desenho ? PSD.editor.html("pjd", { extra: trocar(), ro: ro(), n: p.dados.edicoes.length, rotulo: "Desenho de referência" }) : drop()}</section>
        <section class="psd-vfam"><h3>Família</h3><p class="psd-vsub">As medidas são as do F-008 da família, na mesma ordem</p>
          <div class="psd-est psd-linha" role="group" aria-label="Família">${p.familias.map(x => `<button type="button" data-fam="${esc(x.v)}" aria-pressed="${x.v === p.family}" ${ro() ? "disabled" : ""}><span class="t">${esc(x.l)}</span><span class="n" title="medidas no modelo">${nf(x.n)}</span></button>`).join("")}</div>
          ${p.family === p.fam_prato ? `<label class="psd-switch"><input type="checkbox" data-prato ${p.dados.prato ? "checked" : ""} ${ro() ? "disabled" : ""}><span class="tr" aria-hidden="true"></span><span class="tx"><b>Com prato</b><small>Acrescenta SPRING SEAT LENGTH e SPRING SEAT DIAMETER, logo depois do Body Length</small></span></label>` : ""}
          ${f ? `<div class="psd-vlista"><ol>${L().map(l => `<li class="${l.prato ? "mola psd-pnova" : ""}${l.extra ? " extra" : ""}">${esc(l.nome)}${l.extra && !ro() ? ` <button type="button" class="psd-pxm" data-tira="${l.n}" aria-label="Tirar ${esc(l.nome)}" title="Tirar a medida">${ico("x", "sm")}</button>` : ""}</li>`).join("")}</ol></div>
            ${ro() ? "" : `<div class="psd-pextra"><input data-extra placeholder="Acrescentar medida (nome em inglês)" maxlength="60"><button type="button" class="psd-btn sm" data-extra-ok>${ico("plus", "sm")}Acrescentar</button></div>`}`
          : empty("Escolha a família para ver as medidas.")}</section></div>${rodape(p.family && p.imagens.desenho ? 2 : null, "Próximo: medidas")}`; };
    const enviarDesenho = async f => { if (!f) return; const fd = new FormData(); fd.append("file", f);
      try { p = await TW.enviar(`${API}/${pid}/desenho`, fd, [f]); redesenharTopo(); corpo(); TW.toast("Desenho enviado."); } catch (e) { TW.erro(e); } };
    const ligar2 = c => { ligarIr(c);
      c.querySelectorAll("[data-pup]").forEach(i => i.addEventListener("change", () => enviarDesenho(i.files[0])));
      c.querySelectorAll("[data-pdrop]").forEach(z => { z.addEventListener("dragover", e => { e.preventDefault(); z.classList.add("sobre"); }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
        z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); enviarDesenho(e.dataTransfer.files[0]); }); });
      if (p.imagens.desenho) PSD.editor.ligar(c, "pjd", { src: src("desenho"), ops: p.dados.edicoes, ro: ro(), salvar: ops => salvar({ edicoes: ops }) });
      c.querySelectorAll("[data-fam]").forEach(b => b.addEventListener("click", async () => { if (b.dataset.fam === p.family) return;
        if (noDes().length && !(await TW.confirmar({ titulo: `Trocar a família para ${FAM(b.dataset.fam)}?`, texto: "As medidas passam a ser as da nova família; valor e número no desenho ficam nas medidas de mesmo nome.", botao: "Trocar" }))) return;
        salvar({ family: b.dataset.fam }, true); }));
      const pr = c.querySelector("[data-prato]"); if (pr) pr.addEventListener("change", () => salvar({ prato: pr.checked }, true));
      const ex = c.querySelector("[data-extra]"), ok = c.querySelector("[data-extra-ok]");
      const soma = () => { const n = ex.value.trim().toUpperCase(); if (!n) return ex.focus(); if (L().some(l => l.nome.toUpperCase() === n)) return TW.toast("Essa medida já está na lista.", { tom: "aviso" });
        salvar({ linhas: [...L(), { nome: n, valor: "", pos: null, extra: true }] }, true); };
      if (ok) { ok.addEventListener("click", soma); ex.addEventListener("keydown", e => { if (e.key === "Enter") soma(); }); }
      c.querySelectorAll("[data-tira]").forEach(b => b.addEventListener("click", () => salvar({ linhas: L().filter(l => l.n !== +b.dataset.tira) }, true))); };

    /* ---------- passo 3: medidas no desenho (Q3, Q11) ---------- */
    const marca = (l, i) => `<button type="button" class="psd-pmk${i === cur ? " atual" : ""}" data-pn="${i}" style="left:${l.pos[0] * 100}%;top:${l.pos[1] * 100}%" aria-label="Medida ${l.n}: ${esc(l.nome)}" ${ro() ? "tabindex=-1" : ""}>${l.n}</button>`;
    const passo3 = () => { const l = L()[cur] || L()[0];
      if (!L().length) return empty("Escolha a família no passo 2.");
      const reap = p.reaproveitar && !ro() ? `<div class="psd-vaviso">${ico("sparkles", "sm")}<span>O projeto <b>${esc(p.reaproveitar.code)} REV.${String(p.reaproveitar.revisao).padStart(2, "0")}</b> é da mesma família e tem ${nf(p.reaproveitar.n)} ${p.reaproveitar.n === 1 ? "número" : "números"} que faltam aqui.</span><button type="button" class="psd-btn sm" data-reap>Reaproveitar posições</button></div>` : "";
      const ia = p.ia.ok && !ro() ? `<button type="button" class="psd-btn sm" data-ler>${ico("sparkles", "sm")}Ler valores e posições com o Claude</button>` : "";
      return `<div class="psd-pmed">${reap}<div class="psd-vleit"><span class="info"><b>${nf(noDes().length)} de ${nf(L().length)}</b> no desenho, <b>${nf(comValor().length)}</b> com valor. ${ro() ? "" : "Clique na cota para pôr o número da medida da faixa; arraste um número para mudar de lugar."}</span><span class="dir">${ia}</span></div>
        <div class="psd-papel psd-pdes${ro() ? "" : " armado"}" data-pdes><img alt="Desenho de referência" src="${src(imgD())}">${L().map((x, i) => x.pos ? marca(x, i) : "").join("")}</div>
        <div class="psd-vfaixa psd-pfaixa"><button type="button" class="psd-vnav ant" data-nav="-1" aria-label="Medida anterior">${ico("chevron-right", "sm")}</button>
          <div class="qual"><span class="psd-pnum">${l.n}</span><span><b>${esc(l.nome)}</b><span>${l.pos ? "no desenho" : "clique na cota do desenho"}${l.prato ? ", do prato" : ""}</span></span></div>
          <div class="campos"><label>Valor<span class="psd-pmm"><input data-val value="${esc(l.valor || "")}" inputmode="decimal" ${ro() ? "disabled" : ""}><i>mm</i></span></label></div>
          <div class="dir">${ro() ? "" : `<button type="button" class="psd-btn sm" data-tirapos ${l.pos ? "" : "disabled"}>${ico("undo-2", "sm")}Tirar do desenho</button>`}<button type="button" class="psd-vnav" data-nav="1" aria-label="Próxima medida">${ico("chevron-right", "sm")}</button></div></div>
        <details class="psd-vtodas"><summary>Ver todas as medidas (${nf(L().length)})</summary><div class="psd-vtab-w"><table class="psd-vtab"><thead><tr><th>Nº</th><th>Medida</th><th class="r">Valor (mm)</th><th>No desenho</th></tr></thead>
          <tbody>${L().map((x, i) => `<tr class="${i === cur ? "foco" : ""}" data-lin="${i}"><td><button type="button" class="psd-pnum sm" data-vai="${i}">${x.n}</button></td><td class="nome">${esc(x.nome)}</td><td><input class="r" data-tval="${i}" value="${esc(x.valor || "")}" ${ro() ? "disabled" : ""}></td><td>${x.pos ? badge("sim", "green") : badge("falta", "amber")}</td></tr>`).join("")}</tbody></table></div></details></div>`; };
    const ligar3 = c => {
      const box = $("[data-pdes]", c); if (!box) return;
      const atualiza = () => { corpo(true); redesenharTopo(); };
      const vai = i => { cur = (i + L().length) % L().length; atualiza(); };
      const foco = () => setTimeout(() => $("[data-val]", el)?.focus({ preventScroll: true }));
      const proxima = () => { const i = L().findIndex((l, k) => k > cur && !l.pos); vai(i >= 0 ? i : Math.min(cur + 1, L().length - 1)); foco(); };
      c.querySelectorAll("[data-nav]").forEach(b => b.addEventListener("click", () => vai(cur + +b.dataset.nav)));
      c.querySelectorAll("[data-vai]").forEach(b => b.addEventListener("click", () => vai(+b.dataset.vai)));
      const rp = $("[data-reap]", c); if (rp) rp.addEventListener("click", async () => { await salvar({ reaproveitar: true }); atualiza(); TW.toast("Posições reaproveitadas: arraste o que precisar de ajuste."); });
      const lr = $("[data-ler]", c); if (lr) lr.addEventListener("click", async () => { lr.disabled = true; lr.innerHTML = `${ico("loader-circle", "sm psd-gira")}Lendo o desenho…`;
        try { p = await JS(`/${pid}/ler`, "POST"); atualiza(); TW.toast(`${nf(p.lidas || 0)} valor(es) lido(s). Confira cada um.`); } catch (e) { TW.erro(e); atualiza(); } });
      c.querySelectorAll("[data-tval]").forEach(i => i.addEventListener("change", () => { L()[+i.dataset.tval].valor = i.value.trim(); salvarLinhas(); }));
      if (ro()) return;
      const v = $("[data-val]", c);
      v.addEventListener("change", () => { L()[cur].valor = v.value.trim(); salvarLinhas(); });
      v.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); L()[cur].valor = v.value.trim(); salvarLinhas(); proxima(); } });
      $("[data-tirapos]", c).addEventListener("click", () => { L()[cur].pos = null; salvarLinhas(); atualiza(); });
      const fr = e => { const b = box.getBoundingClientRect(); return [Math.min(Math.max((e.clientX - b.left) / b.width, 0), 1), Math.min(Math.max((e.clientY - b.top) / b.height, 0), 1)].map(x => Math.round(x * 1e4) / 1e4); };
      box.addEventListener("pointerdown", e => { const m = e.target.closest("[data-pn]"); if (m) { e.preventDefault(); arr = { i: +m.dataset.pn, m, mexeu: false }; try { box.setPointerCapture(e.pointerId); } catch (er) { } } });
      box.addEventListener("pointermove", e => { if (!arr) return; const q = fr(e); arr.mexeu = true; arr.m.style.left = q[0] * 100 + "%"; arr.m.style.top = q[1] * 100 + "%"; L()[arr.i].pos = q; });
      box.addEventListener("pointerup", e => { if (arr) { const a = arr; arr = null; if (a.mexeu) salvarLinhas(); else vai(a.i); return; }
        if (e.target.closest("[data-pn]")) return; L()[cur].pos = fr(e); salvarLinhas();
        if (String(L()[cur].valor || "").trim()) proxima(); else { atualiza(); foco(); } });          /* sem valor: fica na medida e o cursor vai para o valor; Enter passa adiante */
    };

    /* ---------- passo 4: fotos e gerar (Q6, Q7, Q14, Q15) ---------- */
    const fotoSrc = f => `${API}/${pid}/img/foto_${f.n}.png?tela=1&u=${f.n}`;
    const folha = () => { const c = C(), ls = L();
      return `<div class="psd-pfolha" aria-label="Prévia da folha do projeto"><div class="cab"><img src="/static/img/logo-perfect.png" alt="PERFECT"><b>PERFECT PRODUCT (DRAWING)</b></div>
        <dl>${[["RESPONSIBLE", c.responsavel], ["DATE", "na geração"], ["PERFECT CODE", p.code], ["FAMILY", "Amortecedor"], ["VEHICLE", c.vehicle], ["MODEL", c.model], ["APPLICATION", c.application], ["DESCRIPTION", c.description], ["YEAR", [c.ano_de, c.ano_ate].filter(Boolean).join(" a ")]]
          .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v || "–")}</dd></div>`).join("")}</dl>
        <div class="des">${p.imagens.desenho ? `<img src="${src(imgD())}" alt="">${ls.map(l => l.pos ? `<i style="left:${l.pos[0] * 100}%;top:${l.pos[1] * 100}%">${l.n}</i>` : "").join("")}` : ""}</div>
        <table><tr><th>Nº</th><th>MEASURE DESCRIPTION</th><th>(MM)</th></tr>${ls.map(l => `<tr><td>${l.n}</td><td>${esc(l.nome)}</td><td>${esc(l.valor || "")}</td></tr>`).join("")}</table>
        <div class="fo"><span>REFERENCE SAMPLE</span><div>${p.dados.fotos.map(f => `<img src="${fotoSrc(f)}" alt="">`).join("")}</div></div></div>`; };
    const destino = () => { const g = p.destino || {};
      if (g.erro) return notice(esc(g.erro), "amber");
      if (!g.trecho) return "";
      return `<div class="psd-pdest">${ico("folder", "sm")}<span>${ro() ? "Foi para" : "Vai para"} ${g.trecho.map(esc).join(" › ")}</span>${ro() ? "" : g.nova ? badge("pasta nova", "amber") : badge("pasta do item", "green")}</div>`; };
    const passo4 = () => { const fs = p.dados.fotos, dm = p.dados.damping, tem = ["pf", "py"].some(g => dm[g].some(x => String(x || "").trim()));
      return `<div class="psd-pfim">
        <section><h3>Fotos da amostra <span class="psd-vsub-n">${nf(fs.length)} de ${nf(p.max_fotos)}</span></h3><p class="psd-vsub">Numa fileira só, na mesma altura, sem cortar. ${ro() ? "" : "Arraste para mudar a ordem (ou use as setas do teclado)."}</p>
          <div class="psd-ptira" data-tira-fotos>${fs.map((f, i) => `<figure draggable="${!ro()}" data-foto="${f.n}" tabindex="0" aria-label="Foto ${i + 1} de ${fs.length}"><img src="${fotoSrc(f)}" alt=""><span class="n">${i + 1}</span>${ro() ? "" : `<button type="button" class="x" data-ftira="${f.n}" aria-label="Tirar a foto ${i + 1}" title="Tirar a foto">${ico("x", "sm")}</button>`}</figure>`).join("")}
            ${ro() || fs.length >= p.max_fotos ? "" : `<label class="psd-drop psd-pmais" data-fdrop>${ico("image", "lg")}<b>Adicionar fotos</b><span>ou solte aqui; cabem mais ${nf(p.max_fotos - fs.length)}</span><input type="file" accept=".png,.jpg,.jpeg,.bmp,.webp" multiple data-fup hidden></label>`}</div>
          <details class="psd-pdmp" ${tem ? "open" : ""}><summary>Aba Damping force (opcional)</summary><p class="psd-vsub">Só entra no documento com Pf ou Py preenchido.</p>
            <table class="psd-vtab"><thead><tr><th>V (m/s)</th>${VEL.map(v => `<th class="r">${v}</th>`).join("")}</tr></thead><tbody>${["pf", "py"].map(g => `<tr><td class="nome">${g === "pf" ? "Pf (N)" : "Py (N)"}</td>${dm[g].map((x, j) => `<td><input class="r" data-dmp="${g}" data-j="${j}" value="${esc(x || "")}" inputmode="decimal" ${ro() ? "disabled" : ""}></td>`).join("")}</tr>`).join("")}</tbody></table></details></section>
        <section><h3>Prévia da folha</h3><p class="psd-vsub">Atualiza conforme você muda; o documento sai do modelo PROJECT REV.01</p>${folha()}
          <div class="psd-parq">${[["xlsx", "XLSX"], ["pdf", "PDF"]].map(([t, l]) => ro() && p[t] ? `<a class="psd-pdoc" href="${API}/${pid}/arquivo/${t}" download>${badge(l, t === "pdf" ? "red" : "green")}<span>${esc(p[t])}</span>${ico("download", "sm")}</a>`
            : `<div class="psd-pdoc">${badge(l, t === "pdf" ? "red" : "green")}<span>${esc(p.nome)}.${t}</span></div>`).join("")}</div>
          ${destino()}
          ${ro() ? `${p.aviso ? notice(esc(p.aviso), "amber") : ""}${p.validacao ? `<p class="psd-vsub">Anexo PERFECT da <a class="psd-vpar" href="/validacao?v=${p.validacao.id}">validação DES em andamento</a>${p.validacao.valores ? `, com ${nf(p.validacao.valores)} valor(es) na coluna PERFECT` : ""}.</p>` : ""}
            <div class="psd-vrodape gap-2">${(p.destino || {}).caminho ? `<button type="button" class="psd-btn" data-pasta>${ico("folder", "sm")}Abrir a pasta</button>` : ""}<button type="button" class="psd-btn prim" data-nova>${ico("plus", "sm")}Nova revisão</button></div>`
          : `<button type="button" class="psd-btn prim psd-pgerar" data-gerar>${ico("download", "sm")}Gerar projeto (xlsx e pdf)</button>
            <p class="psd-vsub">Também entra em Desenhos como o Projeto PERFECT vigente do ${esc(p.code)}${p.validacao ? " e vira o anexo PERFECT da validação DES em andamento (coluna PERFECT preenchida nas linhas vazias)" : ""}.</p>`}</section></div>`; };
    const enviarFotos = async fs => { const lista = [...(fs || [])].filter(f => /^image\//.test(f.type) || /\.(png|jpe?g|bmp|webp)$/i.test(f.name)); if (!lista.length) return;
      const livres = p.max_fotos - p.dados.fotos.length; if (lista.length > livres) TW.toast(`Cabem mais ${livres} foto(s): as outras ficaram de fora.`, { tom: "aviso" });
      for (const f of lista.slice(0, Math.max(0, livres))) { const fd = new FormData(); fd.append("file", f, f.name || "foto.png"); try { p = await TW.enviar(`${API}/${pid}/foto`, fd, [f]); } catch (e) { TW.erro(e); break; } }
      redesenharTopo(); corpo(); };
    const ordem = ns => salvar({ fotos: ns.map(n => ({ n })) }, true);
    const ligar4 = c => {
      c.querySelectorAll("[data-dmp]").forEach(i => i.addEventListener("change", () => { p.dados.damping[i.dataset.dmp][+i.dataset.j] = i.value.trim(); salvar({ damping: p.dados.damping }); }));
      const pa = $("[data-pasta]", c); if (pa) pa.addEventListener("click", async () => { try { await JS(`/${pid}/pasta/abrir`, "POST"); } catch (e) { TW.erro(e); } });
      const nv = $("[data-nova]", c); if (nv) nv.addEventListener("click", async () => { try { const r = await JS(`/${pid}/nova`, "POST"); location.href = url(r.id); } catch (e) { TW.erro(e); } });
      const gr = $("[data-gerar]", c); if (gr) gr.addEventListener("click", async () => { gr.disabled = true; gr.innerHTML = `${ico("loader-circle", "sm psd-gira")}Gerando o projeto… o Excel monta o PDF`;
        try { p = await JS(`/${pid}/gerar`, "POST"); redesenharTopo(); corpo(); TW.toast(p.aviso ? "Projeto gerado, com aviso." : `Projeto gerado: ${p.nome}.`, { tom: p.aviso ? "aviso" : "ok", titulo: "Projeto gerado" }); }
        catch (e) { TW.erro(e); gr.disabled = false; gr.innerHTML = `${ico("download", "sm")}Gerar projeto (xlsx e pdf)`; } });
      if (ro()) return;
      c.querySelectorAll("[data-fup]").forEach(i => i.addEventListener("change", () => enviarFotos(i.files)));
      c.querySelectorAll("[data-fdrop]").forEach(z => { z.addEventListener("dragover", e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); z.classList.add("sobre"); } }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
        z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); enviarFotos(e.dataTransfer.files); }); });
      c.querySelectorAll("[data-ftira]").forEach(b => b.addEventListener("click", () => ordem(p.dados.fotos.map(f => f.n).filter(n => n !== +b.dataset.ftira))));
      const tira = $("[data-tira-fotos]", c), ns = () => [...tira.querySelectorAll("[data-foto]")].map(x => +x.dataset.foto); let pega = null;
      tira.addEventListener("dragstart", e => { pega = e.target.closest("[data-foto]"); if (pega) { pega.classList.add("pega"); e.dataTransfer.effectAllowed = "move"; } });
      tira.addEventListener("dragover", e => { if (!pega) return; e.preventDefault(); const alvo = e.target.closest("[data-foto]"); if (!alvo || alvo === pega) return;
        const r = alvo.getBoundingClientRect(); alvo.parentNode.insertBefore(pega, e.clientX < r.left + r.width / 2 ? alvo : alvo.nextSibling); });
      tira.addEventListener("dragend", () => { if (!pega) return; pega.classList.remove("pega"); pega = null; const n = ns(); if (n.join() !== p.dados.fotos.map(f => f.n).join()) ordem(n); });
      tira.addEventListener("keydown", e => { const f = e.target.closest("[data-foto]"); if (!f || !["ArrowLeft", "ArrowRight"].includes(e.key)) return; e.preventDefault();
        const n = ns(), i = n.indexOf(+f.dataset.foto), j = i + (e.key === "ArrowLeft" ? -1 : 1); if (j < 0 || j >= n.length) return;
        [n[i], n[j]] = [n[j], n[i]]; ordem(n).then(() => $(`[data-foto="${f.dataset.foto}"]`, el)?.focus()); });
    };

    /* topo: passos, revisão e excluir */
    el.addEventListener("click", async e => {
      const t = e.target.closest("[data-passo]"); if (t && el.contains(t)) return ir(+t.dataset.passo);
      const rv = e.target.closest("[data-rev]");          /* a REV vira um campo de número ali mesmo: Enter ou sair do campo grava, Esc desiste */
      if (rv) { const i = document.createElement("input"); Object.assign(i, { type: "number", min: 0, max: 99, value: p.revisao, className: "psd-prev" }); i.setAttribute("aria-label", "Número da revisão (0 a 99)");
        rv.replaceWith(i); i.focus(); i.select(); let feito = false;
        const fim = ok => { if (feito) return; feito = true; if (ok && i.value !== "" && +i.value !== p.revisao) salvar({ revisao: i.value }, true); else redesenharTopo(); };
        i.addEventListener("keydown", k => { if (k.key === "Enter") fim(true); if (k.key === "Escape") fim(false); }); i.addEventListener("blur", () => fim(true)); return; }
      if (e.target.closest("[data-excluir]")) { if (!(await TW.confirmar({ titulo: "Excluir este rascunho?", texto: p.nome, nota: "O rascunho, o desenho enviado e as fotos saem do app. Não dá para desfazer.", botao: "Excluir", perigo: true }))) return;
        try { await JS(`/${pid}`, "DELETE"); location.href = "/desenhos?kind=projeto"; } catch (er) { TW.erro(er); } }
    });
    (async () => { el.innerHTML = empty("Abrindo o projeto…");
      try { p = await J(`${API}/${pid}`); } catch (e) { el.innerHTML = notice(esc(e.message), "red"); return; }
      passo = inicial(); el.innerHTML = `<div class="psd-banc psd-pbanc"><div id="ptopo">${topo()}</div><div id="pbc"></div></div>`; corpo(); })();
  }

  PSD.projetos = { lista, bancada };
})();
