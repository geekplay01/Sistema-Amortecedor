/* Desenhos › Projeto PERFECT (update 40; lista no molde da Validação e origem do cross no update 42): a lista dos projetos (rascunhos e gerados) com «Novo projeto» e a bancada em 4 passos, no molde da Validação:
   1 · Item e dados (cabeçalho do Desenvolvimento, editável; origem e referência dão o nome) → 2 · Desenho e família («Abrir no editor» = editor de tela
   cheia, editor_pintura.js, update 41; medidas do F-008; «Com prato» no Semi-estrutural) → 3 · Medidas (desenho com zoom à esquerda, clicar na cota põe o número
   vermelho; a lista das medidas com o valor à direita, update 42) → 4 · Fotos e gerar (até 30 fotos, com girar; damping force com foto e valores encontrados; prévia da folha, update 43; gera xlsx
   e pdf na pasta PROJETO do item no G:). Abre em /desenhos?kind=projeto&p=<id>.
   Projeto gerado abre na ficha de leitura (ficha.js, update 43). desenhos.js chama PSD.projetos.lista e PSD.projetos.bancada. Regras: Configurações › Regras das telas. */
(function () {
  const { $, esc, J } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, empty, ico, kpi, dmy } = TW;
  const API = "/api/projetos";
  const JS = (u, metodo, corpo) => J(API + u, { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo || {}) });
  const FAM = v => v ? v.charAt(0) + v.slice(1).toLowerCase().replace("interferencia", "interferência") : "";
  const ST = { rascunho: ["Rascunho", "amber"], gerado: ["Gerado", "green"] };
  const VEL = ["0,079", "0,157", "0,314", "0,520", "0,750"];
  const url = id => `/desenhos?kind=projeto&p=${id}`, urlFicha = id => `/desenhos?kind=projeto&ficha=${id}`;
  const animar = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* update 44 · Q4: rascunho ou gerado, pela lista, pela bancada e pela ficha; devolve true quando saiu */
  async function excluir(r) {
    const g = r.status !== "rascunho";
    if (!(await TW.confirmar({ titulo: g ? "Excluir este projeto?" : "Excluir este rascunho?", texto: r.nome, nota: `${g ? "O projeto, o desenho e as fotos saem do app. O documento em Desenhos e os arquivos na pasta do G: ficam." : "O rascunho, o desenho enviado e as fotos saem do app."} Não dá para desfazer.`, botao: "Excluir", perigo: true }))) return false;
    try { await JS(`/${r.id}`, "DELETE"); return true; } catch (e) { TW.erro(e); return false; }
  }

  /* ======================= lista (update 42 · Q1: no molde da Validação) =======================
     números que filtram, busca e filtros (Família, Origem, Situação), «Baixar Excel», etiqueta da ficha no código, arquivos na linha; a linha abre a ficha do projeto gerado (update 43) ou a bancada do rascunho.
     «DES sem projeto» troca a tabela pelos itens em desenvolvimento sem projeto: clicar num cria o rascunho. Filtros só na memória (a URL é de desenhos.js). */
  async function lista(el, soIds) {
    el.innerHTML = `<section class="psd-plista">${TW.esqueleto(4)}</section>`;
    let d; try { d = await J(API); } catch (e) { el.innerHTML = notice(esc(e.message), "red"); return; }
    /* update 48: vindo de «Projetar agora» com vários pedidos (so = ids separados por vírgula), a lista abre só com os projetos deles */
    const so = (soIds || "").split(",").map(Number), s = d.projetos.some(r => so.includes(r.id)) ? { so: soIds } : {};
    const NOMES = { status: "Situação", family: "Família", origem: "Origem", q: "Busca", so: "Da compra" }, val = (c, x) => c === "so" ? d.projetos.filter(r => so.includes(r.id)).map(r => r.code).sort().join(", ") : c === "status" ? ST[x][0] : c === "family" ? FAM(x) : x;
    const conta = c => Object.entries(d.projetos.reduce((a, r) => { if (r[c]) a[r[c]] = (a[r[c]] || 0) + 1; return a; }, {})).sort().map(([v, n]) => ({ v, n }));
    const bate = (txt, t) => (t || "").toUpperCase().split(/\s+/).filter(Boolean).every(w => txt.toUpperCase().includes(w));
    const est = (v, t, n, l, cls) => `<button type="button" data-pest="${v}" class="${cls || ""}" aria-pressed="${(s.ver || s.status || "") === v}"><span class="t">${t}</span><span class="n">${nf(n)}</span><span class="l">${l}</span></button>`;
    el.innerHTML = `<section class="psd-plista">
      <div class="psd-pcab"><div><h3>Projetos montados no app</h3><p>O desenho de referência com as medidas da família, as fotos da amostra e o documento gerado com o nome certo.</p></div>
        <button type="button" class="psd-btn prim" data-pnovo aria-expanded="false">${ico("plus", "sm")}Novo projeto</button></div>
      <div class="psd-pnovo" data-pnovo-box hidden><label><span>Código do item</span><input list="pcand" data-pcod placeholder="AMD0000 ou digite outro código" autocomplete="off"></label>
        <datalist id="pcand">${d.candidatos.map(c => `<option value="${esc(c.code)}">${esc([c.tem_projeto ? "já tem projeto" : "sem projeto", c.make, c.vehicle, c.description].filter(Boolean).join(", "))}</option>`).join("")}</datalist>
        <button type="button" class="psd-btn prim sm" data-pabrir>${ico("chevron-right", "sm")}Abrir a bancada</button>
        <small>Código com rascunho abre o rascunho; com projeto gerado, abre a próxima revisão.</small></div>
      <section aria-label="Situação"><div class="psd-est" data-pest-box></div></section><div data-pbar></div><div class="text-sm text-mute" data-pmeta></div><div data-plista></div></section>`;
    const desenhar = () => {
      const des = s.ver === "des", am = s.ver === "amostras", k = d.kpis;
      $("[data-pest-box]", el).innerHTML = est("amostras", "Amostras para projetar", k.amostras, "chegaram e estão sem projeto", k.amostras ? "amb" : "") + est("gerado", "Gerados", k.gerados, "com xlsx e pdf", "fim") + est("rascunho", "Rascunhos", k.rascunhos, "continuam de onde pararam", k.rascunhos ? "amb" : "")
        + est("des", "DES sem projeto", k.sem_projeto, "clique num item para criar o rascunho", k.sem_projeto ? "red" : "");
      TW.pintarBarra($("[data-pbar]", el), { busca: { valor: s.q, ph: am ? "Código, amostra, veículo, fornecedor…" : des ? "Código, descrição, veículo, fornecedor…" : "Código, nome ou referência…" },
        principais: s.ver ? [] : [{ k: "family", rotulo: "Família", tipo: "lista", atual: s.family || "", opcoes: [{ v: "", l: "Todas" }, ...conta("family").map(x => ({ ...x, l: FAM(x.v) }))] },
          { k: "origem", rotulo: "Origem", tipo: "lista", atual: s.origem || "", opcoes: [{ v: "", l: "Todas" }, ...conta("origem").map(x => ({ ...x, l: x.v }))] },
          { k: "status", rotulo: "Situação", tipo: "lista", atual: s.status || "", opcoes: [{ v: "", l: "Todas" }, ...conta("status").map(x => ({ ...x, l: ST[x.v][0] }))] }],
        etiquetas: TW.etiquetas(s, NOMES, val), acoes: s.ver ? "" : TW.botao("Baixar Excel", { href: `/api/export/projetos.xlsx?${new URLSearchParams(Object.fromEntries(Object.entries(s).filter(([c]) => c !== "ver")))}`, icone: "download" }) });
      if (am) {
        const r = d.amostras.filter(c => bate([c.perfect_code, c.sample_code, c.application, c.supplier, c.sc_number].join(" "), s.q)), t = x => esc(x && x !== "-" ? x : "–");
        $("[data-pmeta]", el).innerHTML = `<b class="text-ink">${nf(r.length)}</b> amostra(s) que chegaram e ainda não têm projeto. Clique numa delas para abrir a bancada.`;
        $("[data-plista]", el).innerHTML = r.length ? TW.table([{ h: "Código" }, { h: "Amostra" }, { h: "Veículo" }, { h: "Posição" }, { h: "Fornecedor" }, { h: "SC" }, { h: "" }],
          r.map(c => [`${PSD.fcod(c.product_id, c.perfect_code)}<span data-pam="${c.id}" hidden></span>`, t(c.sample_code), t(c.ve), t(c.po), t(c.supplier), t(c.sc_number), `<span class="psd-btn sm prim" aria-hidden="true">${ico("drafting-compass", "sm")}Projetar agora</span>`]), { h: "max-h-[60vh]" })
          : empty(s.q ? "Nenhuma amostra com essa busca." : "Toda amostra que chegou já tem projeto.");
        return;
      }
      if (des) {
        const r = d.candidatos.filter(c => !c.tem_projeto && bate([c.code, c.description, c.make, c.vehicle, c.supplier].join(" "), s.q));
        $("[data-pmeta]", el).innerHTML = `<b class="text-ink">${nf(r.length)}</b> item(ns) em desenvolvimento sem projeto. Clique num deles para criar o rascunho.`;
        $("[data-plista]", el).innerHTML = r.length ? TW.table([{ h: "Código" }, { h: "Descrição" }, { h: "Veículo" }, { h: "Fornecedor" }, { h: "" }],
          r.map(c => [`${PSD.fcod(null, c.code)}<span data-pcria="${esc(c.code)}" hidden></span>`, `<span class="block max-w-[18rem] truncate" title="${esc(c.description || "")}">${esc(c.description || "–")}</span>`,
            esc([c.make, c.vehicle].filter(Boolean).join(" ") || "–"), esc(c.supplier || "–"), `<span class="psd-btn sm prim" aria-hidden="true">${ico("plus", "sm")}Criar rascunho</span>`]), { h: "max-h-[60vh]" }) : empty("Nenhum item em desenvolvimento sem projeto com essa busca.");
        return;
      }
      const r = d.projetos.filter(x => (!s.so || so.includes(x.id)) && (!s.status || x.status === s.status) && (!s.family || x.family === s.family) && (!s.origem || x.origem === s.origem) && bate(`${x.code} ${x.nome} ${x.referencia || ""}`, s.q));
      const ativos = Object.keys(s).filter(c => s[c]).length;
      $("[data-pmeta]", el).innerHTML = `<b class="text-ink">${nf(r.length)}</b> projeto(s)${s.so ? " da seleção em Compra de amostras" : ""}${ativos ? `, ${ativos} filtro(s) ativo(s)` : ""}`;
      $("[data-plista]", el).innerHTML = r.length || ativos ? TW.table([{ h: "Código" }, { h: "Nome do documento" }, { h: "Família" }, { h: "Origem" }, { h: "Medidas no desenho", r: true }, { h: "Fotos", r: true }, { h: "Situação" }, { h: "Atualizado" }, { h: "Arquivos" }, { h: "" }],
        r.map(x => [`${PSD.fcod(null, x.code)}<span data-prow="${x.status === "gerado" ? urlFicha(x.id) : url(x.id)}" hidden></span> <span class="psd-vrevn">Rev.${String(x.revisao).padStart(2, "0")}</span>`, `<span class="block max-w-[22rem] truncate" title="${esc(x.nome)}">${esc(x.nome)}</span>`,
          esc(FAM(x.family) || "–"), esc(x.origem), `${nf(x.no_desenho)} de ${nf(x.medidas)}`, nf(x.fotos), badge(ST[x.status][0], ST[x.status][1]), dmy(x.gerado_em || x.updated_at),
          x.xlsx || x.pdf ? `<span class="inline-flex gap-1.5">${x.xlsx ? `<a class="psd-vfile" href="${API}/${x.id}/arquivo/xlsx">xlsx</a>` : ""}${x.pdf ? `<a class="psd-vfile" href="${API}/${x.id}/arquivo/pdf">pdf</a>` : ""}</span>` : '<span class="text-mute">–</span>',
          `<button type="button" class="psd-vx psd-vx32" data-px="${x.id}" title="Excluir" aria-label="Excluir ${esc(x.nome)}">${ico("trash-2", "sm")}</button>`]), { h: "max-h-[60vh]" })
        : empty("Nenhum projeto montado no app ainda. Clique em «DES sem projeto» ou em «Novo projeto» e escolha o item.");
    };
    const criar = async c => { try { const r = await JS("", "POST", { code: c }); location.href = url(r.id); } catch (e) { TW.erro(e); } };
    TW.ligarBarra($("[data-pbar]", el), { set: (c, x) => { s[c] = x; if (!x) delete s[c]; desenhar(); }, busca: t => { if (t) s.q = t; else delete s.q; desenhar(); }, limpar: () => { Object.keys(s).forEach(c => c !== "ver" && delete s[c]); desenhar(); } });
    $("[data-pest-box]", el).addEventListener("click", e => { const b = e.target.closest("[data-pest]"); if (!b) return; const v = b.dataset.pest;
      delete s.so; if (v === "des" || v === "amostras") { const on = s.ver === v; delete s.status; delete s.q; if (on) delete s.ver; else s.ver = v; }
      else { delete s.ver; if (s.status === v) delete s.status; else s.status = v; }
      desenhar(); });
    $("[data-plista]", el).addEventListener("click", async e => { const x = e.target.closest("[data-px]");
      if (x) { const r = d.projetos.find(y => y.id === +x.dataset.px); if (await excluir(r)) { try { d = await J(API); } catch (er) { return TW.erro(er); } desenhar(); TW.toast(`${r.nome} excluído.`); } return; }
      if (e.target.closest("a,button")) return; const tr = e.target.closest("tr"); if (!tr) return;
      const m = tr.querySelector("[data-prow]"), c = tr.querySelector("[data-pcria]"), am = tr.querySelector("[data-pam]");
      if (m) location.href = m.dataset.prow; else if (c) criar(c.dataset.pcria); else if (am) try { location.href = url((await JS("/amostras", "POST", { ids: [+am.dataset.pam] })).projetos[0].id); } catch (er) { TW.erro(er); } });
    const box = $("[data-pnovo-box]", el), bt = $("[data-pnovo]", el), cod = $("[data-pcod]", el);
    bt.addEventListener("click", () => { box.hidden = !box.hidden; bt.setAttribute("aria-expanded", !box.hidden); if (!box.hidden) cod.focus(); });
    const abrir = () => { const c = cod.value.trim(); if (!c) return cod.focus(); $("[data-pabrir]", el).disabled = true; criar(c).finally(() => { const b = $("[data-pabrir]", el); if (b) b.disabled = false; }); };
    $("[data-pabrir]", el).addEventListener("click", abrir); cod.addEventListener("keydown", e => { if (e.key === "Enter") abrir(); });
    desenhar();
  }

  /* ======================= bancada ======================= */
  function bancada(el, pid, o = {}) {
    let p = null, passo = null, timer = null, cur = 0, arr = null;
    const ro = () => p.status !== "rascunho";
    const src = n => `${API}/${pid}/img/${n}.png?tela=1&u=${p.img_ver[n] || 0}`;
    const imgD = () => p.imagens.desenho_editado ? "desenho_editado" : p.imagens.desenho_limpo ? "desenho_limpo" : "desenho";
    const editado = () => p.imagens.desenho_editado || p.imagens.desenho_limpo;
    const cheia = n => `${API}/${pid}/img/${n}.png?u=${p.img_ver[n] || 0}`;          /* o PNG inteiro (o editor salva nele) */
    const L = () => p.dados.linhas, C = () => p.dados.cab;
    const PASSOS = ["Item e dados", "Desenho e família", "Medidas", "Fotos e gerar"];
    const comValor = () => L().filter(l => String(l.valor || "").trim()), noDes = () => L().filter(l => l.pos);
    const sub = i => [`${esc(p.origem)}${p.referencia ? ", " + esc(p.referencia) : ", sem referência"}`, p.imagens.desenho ? `${esc(FAM(p.family) || "escolha a família")}${p.family ? `, ${nf(L().length)} medidas` : ""}` : "falta o desenho",
      `${nf(noDes().length)} de ${nf(L().length)} no desenho`, ro() ? `gerado em ${dmy(p.gerado_em)}` : `${nf(p.dados.fotos.length)} foto${p.dados.fotos.length === 1 ? "" : "s"}`][i];
    const feito = i => [!!p.origem, !!(p.imagens.desenho && p.family), comValor().some(l => l.pos), ro()][i];
    const inicial = () => ro() ? 3 : !p.imagens.desenho || !p.family ? (C().vehicle ? 1 : 0) : 2;

    const topo = () => `<div class="psd-banc-top">
        <a class="psd-vvolta" href="${o.voltar || "/desenhos?kind=projeto"}">${ico("chevron-right", "sm")}<span>Voltar aos projetos</span></a>
        <span class="id">${PSD.fcod(null, p.code)}</span>${ro() ? `<span class="psd-vrevn">REV.${String(p.revisao).padStart(2, "0")}</span>`
          : `<button type="button" class="psd-vrevn" data-rev title="Trocar o número da revisão (vai no nome)">REV.${String(p.revisao).padStart(2, "0")}${ico("pencil", "sm")}</button>`}
        <span class="desc">${esc([C().vehicle, C().model, C().description].filter(x => x && x !== "-").join(" "))}</span>
        <dl class="psd-par"><div><dt>Origem</dt><dd>${esc(p.origem)}</dd></div><div><dt>Referência</dt><dd>${esc(p.referencia || "–")}</dd></div><div><dt>Família</dt><dd>${esc(FAM(p.family) || "–")}</dd></div></dl>
        <span class="dir"><a class="psd-btn sm" href="${urlFicha(pid)}">${ico("eye", "sm")}Ver a ficha</a>${badge(ST[p.status][0], ST[p.status][1])}<span class="text-xs text-mute">${ro() ? "" : "rascunho salvo " + String(p.updated_at || "").slice(11, 16)}</span>
          <button type="button" class="psd-vx psd-vx32" data-excluir title="Excluir" aria-label="Excluir ${ro() ? "este projeto" : "este rascunho"}">${ico("trash-2", "sm")}</button></span></div>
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
    /* update 44 · Q5: qualquer medida sai deste projeto (inclusive as da família) e a numeração se refaz; «Desfazer» devolve no mesmo lugar */
    const excluirMedida = async i => { const l = L()[i]; if (!l) return; clearTimeout(timer);
      if (cur > i || cur === L().length - 1) cur = Math.max(0, cur - 1);
      await salvar({ linhas: L().filter((_, k) => k !== i) }); corpo(true);
      const t = TW.toast(`<span>Medida <b>${esc(l.nome)}</b> excluída deste projeto.</span> <button type="button" class="psd-btn sm" data-desf>Desfazer</button>`, { html: true, titulo: "Medida excluída", ms: 8000 });
      t.querySelector("[data-desf]").addEventListener("click", async () => { t.remove(); clearTimeout(timer); const ls = [...L()]; ls.splice(Math.min(i, ls.length), 0, l); await salvar({ linhas: ls }); corpo(true); }); };
    const btExcluir = (i, l) => `<button type="button" class="psd-pxm" data-xmed="${i}" title="Excluir a medida" aria-label="Excluir a medida ${esc(l.nome)}">${ico("trash-2", "sm")}</button>`;
    const rodape = (prox, txt) => prox == null ? "" : `<div class="psd-vrodape"><button type="button" class="psd-btn" data-ir="${prox}">${esc(txt)}${ico("chevron-right", "sm")}</button></div>`;
    const seg = (k, opts, atual) => `<span class="psd-seg" role="group">${opts.map(v => `<button type="button" data-seg="${k}" data-v="${v}" aria-pressed="${v === atual}" ${ro() ? "disabled" : ""}>${v}</button>`).join("")}</span>`;
    const ligarIr = c => c.querySelectorAll("[data-ir]").forEach(b => b.addEventListener("click", () => ir(+b.dataset.ir)));

    /* ---------- passo 1: item e dados (Q4/Q5) ---------- */
    const pre = k => !(p.dados.cab_dig || {})[k] && C()[k] && C()[k] !== "-" ? 'class="pre"' : "";
    const campo = (k, rot, o2 = {}) => `<label${o2.larga ? ' class="larga"' : ""}><span>${rot}</span>${o2.area ? `<textarea data-cab="${k}" rows="3" ${ro() ? "disabled" : ""}>${esc(C()[k] || "")}</textarea>`
      : `<input data-cab="${k}" value="${esc(C()[k] || "")}" ${pre(k)} ${o2.ph ? `placeholder="${o2.ph}"` : ""} ${o2.num ? 'inputmode="decimal"' : ""} ${ro() ? "disabled" : ""}>`}${o2.dica ? `<small>${o2.dica}</small>` : ""}</label>`;
    /* update 42 · Q2: PERFECT, OEM e as marcas do cross; as do item vêm primeiro e trazem o código (a referência continua editável) */
    const origemSel = () => { const o = p.origens, it = o.item.find(x => x.marca === p.origem && x.codigo === p.referencia);
      const op = (v, l, on) => `<option value="${esc(v)}" ${on ? "selected" : ""}>${esc(l)}</option>`, todas = [...o.base, ...o.marcas];
      return `<select class="psd-psel" data-orig ${ro() ? "disabled" : ""}>${o.item.length ? `<optgroup label="Do cross deste item">${o.item.map(x => op(`${x.marca}|${x.codigo}`, `${x.marca} · ${x.codigo}`, x === it)).join("")}</optgroup>` : ""}
        <optgroup label="Base">${o.base.map(v => op(v, v, !it && v === p.origem)).join("")}</optgroup>
        <optgroup label="Outras marcas do cross">${o.marcas.map(v => op(v, v, !it && v === p.origem)).join("")}${todas.includes(p.origem) || it ? "" : op(p.origem, p.origem, true)}</optgroup></select>`; };
    const passo1 = () => `<div class="psd-pdados">
      <section><h3>Cabeçalho do documento</h3><p class="psd-vsub">O que está em itálico azul veio do Desenvolvimento e do pedido da amostra; o que você digitar vale. A data é a do dia em que o projeto for gerado.</p>
        <div class="psd-vcampos">${campo("responsavel", "Responsável")}${campo("vehicle", "Veículo (montadora)")}${campo("model", "Modelo")}${campo("application", "Aplicação")}${campo("description", "Descrição", { dica: "em inglês, como no modelo: FRONT LH, REAR RH/LH" })}
          <div class="psd-pano">${campo("ano_de", "Ano de", { num: true })}${campo("ano_ate", "Ano até", { num: true })}</div>
          ${campo("peso", "Peso (kg)", { num: true, ph: "ex.: 4,57" })}<label><span>System</span>${seg("sistema", ["GAS", "OIL"], C().sistema || "GAS")}</label>${campo("notas", "General notes", { area: true, larga: true })}</div></section>
      <section><h3>Nome do documento</h3><p class="psd-vsub">Origem (PERFECT, OEM ou marca do cross) e código de referência entram no nome e no campo «Reference» da folha.</p>
        <div class="psd-vcampos uma"><label><span>Origem</span>${origemSel()}</label>
          ${p.origens.item.length && !ro() ? `<div class="psd-pcross"><span>Cross deste item (clique para usar)</span><div>${p.origens.item.map(x => `<button type="button" data-ocross="${esc(x.marca)}|${esc(x.codigo)}" aria-pressed="${x.marca === p.origem && x.codigo === p.referencia}">${esc(x.marca)} <i>${esc(x.codigo)}</i></button>`).join("")}</div></div>` : ""}
          <label><span>Código de referência</span><input data-ref value="${esc(p.referencia || "")}" placeholder="ex.: SA-2905200B (OEM ou concorrente)" ${ro() ? "disabled" : ""}></label></div>
        <div class="psd-pnome">${ico("file-spreadsheet", "sm")}<b data-pnome>${esc(p.nome)}</b><small>.xlsx e .pdf</small></div></section></div>${rodape(1, "Próximo: desenho e família")}`;
    const ligar1 = c => { ligarIr(c);
      c.querySelectorAll("[data-cab]").forEach(i => i.addEventListener("change", () => { i.classList.remove("pre"); salvar({ cab: { [i.dataset.cab]: i.value } }); }));
      c.querySelectorAll("[data-seg]").forEach(b => b.addEventListener("click", async () => { const k = b.dataset.seg, v = b.dataset.v;
        c.querySelectorAll(`[data-seg="${k}"]`).forEach(x => x.setAttribute("aria-pressed", x === b));
        await salvar({ cab: { sistema: v } }); $("[data-pnome]", c).textContent = p.nome; }));
      const r = $("[data-ref]", c); if (r) r.addEventListener("change", async () => { await salvar({ referencia: r.value }); corpo(true); });
      /* origem do cross do item: marca e código juntos; marca solta: a referência fica, menos quando era um código do cross do item */
      const usa = async v => { const [m, cod] = v.split("|"), doItem = p.origens.item.some(x => x.codigo === p.referencia);
        await salvar(cod != null ? { origem: m, referencia: cod } : { origem: m, ...(doItem ? { referencia: "" } : {}) }); corpo(true); };
      const os = $("[data-orig]", c); if (os) os.addEventListener("change", () => usa(os.value));
      c.querySelectorAll("[data-ocross]").forEach(b => b.addEventListener("click", () => usa(b.dataset.ocross))); };

    /* ---------- passo 2: desenho e família (Q2, Q9, Q18) ---------- */
    const drop = () => ro() ? empty("Sem desenho.") : `<label class="psd-drop" data-pdrop>${ico("upload", "lg")}<b>Enviar o desenho de referência</b><span>PDF, PNG ou JPG; arraste o arquivo para cá ou clique. Do PDF vale a 1ª página.</span><input type="file" accept=".pdf,.png,.jpg,.jpeg,.bmp,.webp" data-pup hidden></label>`;
    const trocar = () => ro() ? "" : `<label class="psd-btn sm">${ico("upload", "sm")}Trocar arquivo<input type="file" accept=".pdf,.png,.jpg,.jpeg,.bmp,.webp" data-pup hidden></label>`;
    const passo2 = () => { const f = p.familias.find(x => x.v === p.family);
      return `<div class="psd-vdois">
        <section><h3>Desenho de referência</h3><p class="psd-vsub">${p.desenho_nome ? esc(p.desenho_nome) + "; " : ""}o arquivo enviado fica guardado</p>
          ${p.imagens.desenho ? `<div class="psd-ferr">${ro() ? "" : `<button type="button" class="psd-btn prim sm" data-pedit>${ico("brush", "sm")}Abrir no editor</button>`}
              <span class="psd-ferr-dica">${editado() ? "Editado; o original fica guardado." : ro() ? "" : "Sem edições."}</span>
              <span class="ml-auto inline-flex flex-wrap items-center gap-1.5">${editado() && !ro() ? `<button type="button" class="psd-btn sm" data-porig>${ico("rotate-ccw", "sm")}Voltar ao original</button>` : ""}${trocar()}</span></div>
            <div class="psd-papel"><img alt="Desenho de referência" src="${src(imgD())}"></div>` : drop()}</section>
        <section class="psd-vfam"><h3>Família</h3><p class="psd-vsub">As medidas são as do F-008 da família, na mesma ordem</p>
          <div class="psd-est psd-linha" role="group" aria-label="Família">${p.familias.map(x => `<button type="button" data-fam="${esc(x.v)}" aria-pressed="${x.v === p.family}" ${ro() ? "disabled" : ""}><span class="t">${esc(x.l)}</span><span class="n" title="medidas no modelo">${nf(x.n)}</span></button>`).join("")}</div>
          ${p.family === p.fam_prato ? `<label class="psd-switch"><input type="checkbox" data-prato ${p.dados.prato ? "checked" : ""} ${ro() ? "disabled" : ""}><span class="tr" aria-hidden="true"></span><span class="tx"><b>Com prato</b><small>Acrescenta SPRING SEAT LENGTH e SPRING SEAT DIAMETER, logo depois do Body Length</small></span></label>` : ""}
          ${f ? `<div class="psd-vlista"><ol>${L().map((l, i) => `<li class="${l.prato ? "mola psd-pnova" : ""}${l.extra ? " extra" : ""}">${esc(l.nome)}${ro() ? "" : " " + btExcluir(i, l)}</li>`).join("")}</ol></div>
            ${ro() ? "" : `<div class="psd-pextra"><input data-extra placeholder="Acrescentar medida (nome em inglês)" maxlength="60"><button type="button" class="psd-btn sm" data-extra-ok>${ico("plus", "sm")}Acrescentar</button></div>`}`
          : empty("Escolha a família para ver as medidas.")}</section></div>${rodape(p.family && p.imagens.desenho ? 2 : null, "Próximo: medidas")}`; };
    const enviarDesenho = async f => { if (!f) return; const fd = new FormData(); fd.append("file", f);
      try { p = await TW.enviar(`${API}/${pid}/desenho`, fd, [f]); redesenharTopo(); corpo(); TW.toast("Desenho enviado."); } catch (e) { TW.erro(e); } };
    const ligar2 = c => { ligarIr(c);
      c.querySelectorAll("[data-pup]").forEach(i => i.addEventListener("change", () => enviarDesenho(i.files[0])));
      c.querySelectorAll("[data-pdrop]").forEach(z => { z.addEventListener("dragover", e => { e.preventDefault(); z.classList.add("sobre"); }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
        z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); enviarDesenho(e.dataTransfer.files[0]); }); });
      const pe = $("[data-pedit]", c); if (pe) pe.addEventListener("click", () => PSD.pintura.abrir({ src: cheia(imgD()), original: cheia("desenho"), titulo: "Editor do desenho",
        sub: `${esc(p.code)}, ${esc(p.nome)}`, salvar: async b => { const fd = new FormData(); fd.append("file", b, "desenho_editado.png");
          p = await J(`${API}/${pid}/desenho-editado`, { method: "POST", body: fd }); redesenharTopo(); corpo(true); TW.toast("Desenho editado salvo; o original fica guardado."); } }));
      const po = $("[data-porig]", c); if (po) po.addEventListener("click", async () => { if (!(await TW.confirmar({ titulo: "Voltar ao desenho original?", texto: "O desenho editado sai; fica o arquivo enviado.", botao: "Voltar ao original" }))) return;
        salvar({ original: true }, true); });
      c.querySelectorAll("[data-fam]").forEach(b => b.addEventListener("click", async () => { if (b.dataset.fam === p.family) return;
        if (noDes().length && !(await TW.confirmar({ titulo: `Trocar a família para ${FAM(b.dataset.fam)}?`, texto: "As medidas passam a ser as da nova família; valor e número no desenho ficam nas medidas de mesmo nome.", botao: "Trocar" }))) return;
        salvar({ family: b.dataset.fam }, true); }));
      const pr = c.querySelector("[data-prato]"); if (pr) pr.addEventListener("change", () => salvar({ prato: pr.checked }, true));
      const ex = c.querySelector("[data-extra]"), ok = c.querySelector("[data-extra-ok]");
      const soma = () => { const n = ex.value.trim().toUpperCase(); if (!n) return ex.focus(); if (L().some(l => l.nome.toUpperCase() === n)) return TW.toast("Essa medida já está na lista.", { tom: "aviso" });
        salvar({ linhas: [...L(), { nome: n, valor: "", pos: null, extra: true }] }, true); };
      if (ok) { ok.addEventListener("click", soma); ex.addEventListener("keydown", e => { if (e.key === "Enter") soma(); }); }
      c.querySelectorAll("[data-xmed]").forEach(b => b.addEventListener("click", () => excluirMedida(+b.dataset.xmed))); };

    /* ---------- passo 3: medidas no desenho (Q3, Q11; update 42 · Q3: desenho manipulável à esquerda, a lista das medidas à direita) ----------
       roda = zoom no ponto do mouse; espaço ou botão do meio = mover; clique = põe o número da medida atual; o número arrasta; Enter no valor = próxima sem número.
       O zoom fica guardado na bancada (vz) e vale de novo depois de redesenhar. «Tela cheia» leva o desenho e a lista juntos. */
    let vz = null;
    const marca = (l, i) => `<button type="button" class="psd-pmk${i === cur ? " atual" : ""}" data-pn="${i}" style="left:${l.pos[0] * 100}%;top:${l.pos[1] * 100}%" aria-label="Medida ${l.n}: ${esc(l.nome)}" ${ro() ? "tabindex=-1" : ""}>${l.n}</button>`;
    const resumo = () => `${nf(noDes().length)} de ${nf(L().length)} no desenho, ${nf(comValor().length)} com valor`;
    const dica = () => { const l = L()[cur]; return ro() ? "Roda do mouse: zoom; espaço ou botão do meio: mover." : `Medida atual: <b class="psd-pnum sm">${l.n}</b> ${esc(l.nome)}. ${l.pos ? "Arraste o número para corrigir ou clique em outro ponto." : "Clique na cota do desenho para pôr o número."}`; };
    const passo3 = () => {
      if (!L().length) return empty("Escolha a família no passo 2.");
      if (cur >= L().length) cur = 0;
      const reap = p.reaproveitar && !ro() ? `<div class="psd-vaviso">${ico("sparkles", "sm")}<span><b>${esc(p.reaproveitar.code)} REV.${String(p.reaproveitar.revisao).padStart(2, "0")}</b> é da mesma família e tem ${nf(p.reaproveitar.n)} ${p.reaproveitar.n === 1 ? "número" : "números"} que faltam aqui.</span><button type="button" class="psd-btn sm" data-reap>Reaproveitar</button></div>` : "";
      const ia = p.ia.ok && !ro() ? `<button type="button" class="psd-btn sm" data-ler>${ico("sparkles", "sm")}Ler com o Claude</button>` : "";
      return `<div class="psd-pmed2" data-pmed>
        <div class="psd-pdw"><div class="zbar"><span class="txt">Roda do mouse: zoom · espaço ou botão do meio: mover</span>${ia}
            <button type="button" class="psd-vnav" data-pz="-1" aria-label="Diminuir o zoom">${ico("minus", "sm")}</button><b data-pzp>100%</b><button type="button" class="psd-vnav" data-pz="1" aria-label="Aumentar o zoom">${ico("plus", "sm")}</button>
            <button type="button" class="psd-btn sm" data-pfit>${ico("ajustar", "sm")}Ajustar</button><button type="button" class="psd-btn sm" data-pfull>${ico("maximize", "sm")}<span>Tela cheia</span></button></div>
          <div class="area${ro() ? "" : " armado"}" data-parea><div class="pl" data-ppl><img alt="Desenho de referência" src="${src(imgD())}" draggable="false">${L().map((x, i) => x.pos ? marca(x, i) : "").join("")}</div></div>
          <div class="dica" data-pdica>${dica()}</div></div>
        <aside class="psd-pml" aria-label="Medidas"><div class="h"><b>Medidas</b><span data-pres>${resumo()}</span><div class="pb"><i data-pbar style="width:${L().length ? noDes().length / L().length * 100 : 0}%"></i></div></div>
          ${reap}<ol data-pol>${L().map((x, i) => `<li class="${i === cur ? "at" : ""}" data-li="${i}"><span class="psd-pnum sm">${x.n}</span><span class="nm" title="${esc(x.nome)}">${esc(x.nome)}${x.prato ? " <small>prato</small>" : ""}</span>
            <label class="v"><input data-tval="${i}" value="${esc(x.valor || "")}" inputmode="decimal" aria-label="Valor de ${esc(x.nome)} (mm)" ${ro() ? "disabled" : ""}><small>mm</small></label>
            <span class="dot${x.pos ? " on" : ""}" title="${x.pos ? "No desenho" : "Falta no desenho"}"></span>${ro() || !x.pos ? "" : `<button type="button" class="tira" data-tirapos="${i}" title="Tirar do desenho" aria-label="Tirar o número ${x.n} do desenho">${ico("x", "sm")}</button>`}${ro() ? "" : btExcluir(i, x)}</li>`).join("")}</ol>
          ${ro() ? "" : `<div class="pe psd-pextra"><input data-extra placeholder="Acrescentar medida (nome em inglês)" maxlength="60"><button type="button" class="psd-btn sm" data-extra-ok>${ico("plus", "sm")}Adicionar medida</button></div>`}</aside></div>`; };
    const ligar3 = c => {
      const area = $("[data-parea]", c); if (!area) return;
      const pl = $("[data-ppl]", c), img = pl.querySelector("img"), med = $("[data-pmed]", c);
      let z = 1, ox = 0, oy = 0, esp = false, gesto = null;
      /* zoom e posição */
      const vista = () => { const W = area.clientWidth, H = area.clientHeight, w = img.naturalWidth * z, h = img.naturalHeight * z;
        ox = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, ox)); oy = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, oy));
        pl.style.transform = `translate(${ox}px,${oy}px) scale(${z})`; pl.style.setProperty("--inv", 1 / z); $("[data-pzp]", c).textContent = Math.round(z * 100) + "%"; vz = { z, ox, oy }; };
      const ajusta = () => { if (!img.naturalWidth) return; z = Math.min(area.clientWidth / img.naturalWidth, area.clientHeight / img.naturalHeight) * .97; ox = oy = 0; vista(); };
      const zoom = (f, cx, cy) => { const nz = Math.min(8, Math.max(.1, z * f)); ox = cx - (cx - ox) * nz / z; oy = cy - (cy - oy) * nz / z; z = nz; vista(); };
      const pronta = () => { img.style.width = img.naturalWidth + "px"; if (vz) { ({ z, ox, oy } = vz); vista(); } else ajusta(); };
      if (img.complete && img.naturalWidth) pronta(); else img.addEventListener("load", pronta, { once: true });
      area.addEventListener("wheel", e => { e.preventDefault(); const r = area.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
      c.querySelectorAll("[data-pz]").forEach(b => b.addEventListener("click", () => zoom(+b.dataset.pz > 0 ? 1.25 : .8, area.clientWidth / 2, area.clientHeight / 2)));
      $("[data-pfit]", c).addEventListener("click", ajusta);
      $("[data-pfull]", c).addEventListener("click", () => document.fullscreenElement ? document.exitFullscreen() : med.requestFullscreen && med.requestFullscreen().catch(() => { }));
      const tela = () => { if (!med.isConnected) return document.removeEventListener("fullscreenchange", tela); $("[data-pfull] span", c).textContent = document.fullscreenElement === med ? "Sair da tela cheia" : "Tela cheia"; setTimeout(ajusta, 60); };
      document.addEventListener("fullscreenchange", tela);
      const tecla = e => { if (!area.isConnected) { removeEventListener("keydown", tecla); removeEventListener("keyup", tecla); return; }
        if (e.code !== "Space" || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) return;
        if (e.type === "keydown" && area.matches(":hover")) { e.preventDefault(); esp = true; area.classList.add("pan"); } else if (e.type === "keyup") { esp = false; area.classList.remove("pan"); } };
      addEventListener("keydown", tecla); addEventListener("keyup", tecla);
      /* atualiza no lugar (sem redesenhar o passo, o zoom fica) */
      const pinta = () => { pl.querySelectorAll("[data-pn]").forEach(m => m.remove()); pl.insertAdjacentHTML("beforeend", L().map((x, i) => x.pos ? marca(x, i) : "").join(""));
        c.querySelectorAll("[data-li]").forEach(li => { const i = +li.dataset.li, x = L()[i]; li.classList.toggle("at", i === cur); li.querySelector(".dot").classList.toggle("on", !!x.pos);
          const t = li.querySelector("[data-tirapos]"); if (t && !x.pos) t.remove(); else if (!t && x.pos && !ro()) li.insertAdjacentHTML("beforeend", `<button type="button" class="tira" data-tirapos="${i}" title="Tirar do desenho" aria-label="Tirar o número ${x.n} do desenho">${ico("x", "sm")}</button>`); });
        $("[data-pres]", c).textContent = resumo(); $("[data-pbar]", c).style.width = noDes().length / L().length * 100 + "%"; $("[data-pdica]", c).innerHTML = dica(); redesenharTopo(); };
      const linha = i => $(`[data-li="${i}"]`, c);
      const vai = (i, foco) => { cur = i; pinta(); const li = linha(i); li.scrollIntoView({ block: "nearest" }); if (foco && !ro()) { const v = li.querySelector("input"); v.focus({ preventScroll: true }); v.select(); } };
      const proxima = () => { const n = L().length, j = [...Array(n).keys()].map(k => (cur + 1 + k) % n).find(k => !L()[k].pos); vai(j != null ? j : Math.min(cur + 1, n - 1), true); };
      const rp = $("[data-reap]", c); if (rp) rp.addEventListener("click", async () => { await salvar({ reaproveitar: true }); corpo(true); TW.toast("Posições reaproveitadas: arraste o que precisar de ajuste."); });
      const lr = $("[data-ler]", c); if (lr) lr.addEventListener("click", async () => { lr.disabled = true; lr.innerHTML = `${ico("loader-circle", "sm psd-gira")}Lendo o desenho…`;
        try { p = await JS(`/${pid}/ler`, "POST"); corpo(true); TW.toast(`${nf(p.lidas || 0)} valor(es) lido(s). Confira cada um.`); } catch (e) { TW.erro(e); corpo(true); } });
      c.querySelectorAll("[data-li]").forEach(li => li.addEventListener("click", e => { if (e.target.closest("[data-tirapos],[data-xmed]")) return; const i = +li.dataset.li; if (i !== cur) vai(i, !e.target.closest("input")); }));
      c.querySelectorAll("[data-tval]").forEach(i => { i.addEventListener("focus", () => { if (+i.dataset.tval !== cur) { cur = +i.dataset.tval; pinta(); } });
        i.addEventListener("change", () => { L()[+i.dataset.tval].valor = i.value.trim(); salvarLinhas(); $("[data-pres]", c).textContent = resumo(); redesenharTopo(); });
        i.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); L()[cur].valor = i.value.trim(); salvarLinhas(); proxima(); } }); });
      c.addEventListener("click", e => { const t = e.target.closest("[data-tirapos]"); if (!t) return; L()[+t.dataset.tirapos].pos = null; salvarLinhas(); pinta(); });
      c.querySelectorAll("[data-xmed]").forEach(b => b.addEventListener("click", () => excluirMedida(+b.dataset.xmed)));
      const ex = $("[data-extra]", c), ok = $("[data-extra-ok]", c);
      const soma = () => { const n = ex.value.trim().toUpperCase(); if (!n) return ex.focus(); if (L().some(l => l.nome.toUpperCase() === n)) return TW.toast("Essa medida já está na lista.", { tom: "aviso" });
        cur = L().length; salvar({ linhas: [...L(), { nome: n, valor: "", pos: null, extra: true }] }, true); };
      if (ok) { ok.addEventListener("click", soma); ex.addEventListener("keydown", e => { if (e.key === "Enter") soma(); }); }
      /* ponteiro: mover (meio/espaço), arrastar número, clicar para pôr */
      const fr = e => { const b = img.getBoundingClientRect(); return [Math.min(Math.max((e.clientX - b.left) / b.width, 0), 1), Math.min(Math.max((e.clientY - b.top) / b.height, 0), 1)].map(x => Math.round(x * 1e4) / 1e4); };
      area.addEventListener("pointerdown", e => { const m = e.target.closest("[data-pn]");
        if (e.button === 1 || esp) { e.preventDefault(); gesto = { t: "mover", x: e.clientX - ox, y: e.clientY - oy }; area.classList.add("pan", "arr"); }
        else if (e.button !== 0 || ro()) return;
        else if (m) { e.preventDefault(); gesto = { t: "num", i: +m.dataset.pn, m, mexeu: false }; }
        else gesto = { t: "clique", x: e.clientX, y: e.clientY };
        try { area.setPointerCapture(e.pointerId); } catch (er) { } });
      area.addEventListener("pointermove", e => { if (!gesto) return;
        if (gesto.t === "mover") { ox = e.clientX - gesto.x; oy = e.clientY - gesto.y; vista(); }
        if (gesto.t === "num") { const q = fr(e); gesto.mexeu = true; gesto.m.style.left = q[0] * 100 + "%"; gesto.m.style.top = q[1] * 100 + "%"; L()[gesto.i].pos = q; } });
      area.addEventListener("pointerup", e => { const g = gesto; gesto = null; area.classList.remove("arr"); if (!esp) area.classList.remove("pan"); if (!g) return;
        if (g.t === "num") { if (g.mexeu) { salvarLinhas(); cur = g.i; pinta(); } else vai(g.i, true); return; }
        if (g.t === "clique" && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4) { L()[cur].pos = fr(e); salvarLinhas();
          if (String(L()[cur].valor || "").trim()) proxima(); else vai(cur, true); } });          /* sem valor: fica na medida e o cursor vai para o valor; Enter passa adiante */
      area.addEventListener("auxclick", e => { if (e.button === 1) e.preventDefault(); });
    };

    /* ---------- passo 4: fotos e gerar (Q6, Q7, Q14, Q15) ---------- */
    const fotoSrc = f => `${API}/${pid}/img/foto_${f.n}.png?tela=1&u=${f.n}_${f.v || 0}`;
    /* update 41 · Q6/Q7: a tabela «Damping force in hydraulic» (como a do F-008 da DES); na folha, no canto inferior direito do desenho (update 43) */
    const temDmp = () => ["pf", "py"].some(g => p.dados.damping[g].some(x => String(x || "").trim()));
    const tabDmp = () => { const dm = p.dados.damping;
      return `<div class="t">Damping force in hydraulic</div><table><tr><td>V(m/s)</td>${VEL.map(v => `<td>${v.replace(",", ".")}</td>`).join("")}</tr>${["pf", "py"].map(g => `<tr><td>${g === "pf" ? "Pf" : "Py"}(N)</td>${dm[g].map(x => `<td>${esc(x || "")}</td>`).join("")}</tr>`).join("")}</table>`; };
    const filas = fs => fs.length > 16 ? [fs.slice(0, Math.ceil(fs.length / 2)), fs.slice(Math.ceil(fs.length / 2))] : [fs];          /* update 43 · Q3: até 16 numa fileira; acima disso, duas (projetos._fileiras) */
    const folha = () => { const c = C(), ls = ro() ? L() : noDes().map((l, i) => ({ ...l, n: i + 1 }));          /* update 44 · Q6: como vai sair, sem as medidas que ficaram fora do desenho */
      return `<div class="psd-pfolha" aria-label="Prévia da folha do projeto"><div class="cab"><img src="/static/img/logo-perfect.png" alt="PERFECT"><b>PERFECT PRODUCT (DRAWING)</b></div>
        <dl>${[["RESPONSIBLE", c.responsavel], ["DATE", "na geração"], ["PERFECT CODE", p.code], ["FAMILY", "Amortecedor"], ["VEHICLE", c.vehicle], ["MODEL", c.model], ["APPLICATION", c.application], ["DESCRIPTION", c.description], ["YEAR", [c.ano_de, c.ano_ate].filter(Boolean).join(" a ")]]
          .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v || "–")}</dd></div>`).join("")}<div class="nt">GENERAL NOTES${c.notas ? `<p>${esc(c.notas)}</p>` : ""}${p.imagens.foto_damping ? `<img src="${src("foto_damping")}" alt="">` : ""}</div></dl>
        <div class="des">${p.imagens.desenho ? `<div class="im"><img src="${src(imgD())}" alt="">${ls.map(l => l.pos ? `<i style="left:${l.pos[0] * 100}%;top:${l.pos[1] * 100}%">${l.n}</i>` : "").join("")}</div>` : ""}<div class="dmp psd-vdft" data-fdmp ${temDmp() ? "" : "hidden"}>${tabDmp()}</div></div>
        <table><tr><th>Nº</th><th>MEASURE DESCRIPTION</th><th>(MM)</th></tr>${ls.map(l => `<tr><td>${l.n}</td><td>${esc(l.nome)}</td><td>${esc(l.valor || "")}</td></tr>`).join("")}</table>
        <div class="fo"><span>REFERENCE SAMPLE</span>${filas(p.dados.fotos).map(q => `<div class="fx">${q.map(f => `<img src="${fotoSrc(f)}" alt="">`).join("")}</div>`).join("")}</div></div>`; };
    const destino = () => { const g = p.destino || {};
      if (g.erro) return notice(esc(g.erro), "amber");
      if (!g.trecho) return "";
      return `<div class="psd-pdest">${ico("folder", "sm")}<span>${ro() ? "Foi para" : "Vai para"} ${g.trecho.map(esc).join(" › ")}</span>${ro() ? "" : g.nova ? badge("pasta nova", "amber") : badge("pasta do item", "green")}</div>`; };
    const passo4 = () => { const fs = p.dados.fotos, dm = p.dados.damping;
      return `<div class="psd-pfim">
        <section><h3>Fotos da amostra <span class="psd-vsub-n">${nf(fs.length)} de ${nf(p.max_fotos)}</span></h3><p class="psd-vsub">Na folha, todas na mesma altura, sem cortar. ${ro() ? "" : "Arraste para mudar a ordem (ou use as setas do teclado)."}</p>
          <div class="psd-ptira" data-tira-fotos>${fs.map((f, i) => `<figure draggable="${!ro()}" data-foto="${f.n}" tabindex="0" aria-label="Foto ${i + 1} de ${fs.length}"><img src="${fotoSrc(f)}" alt=""><span class="n">${i + 1}</span>${ro() ? "" : `<button type="button" class="x" data-ftira="${f.n}" aria-label="Tirar a foto ${i + 1}" title="Tirar a foto">${ico("x", "sm")}</button><button type="button" class="g" data-fgira="${f.n}" aria-label="Girar a foto ${i + 1}" title="Girar">${ico("rotate-cw", "sm")}</button>`}</figure>`).join("")}
            ${ro() || fs.length >= p.max_fotos ? "" : `<label class="psd-drop psd-pmais" data-fdrop>${ico("image", "lg")}<b>Adicionar fotos</b><span>ou solte aqui; cabem mais ${nf(p.max_fotos - fs.length)}</span><input type="file" accept=".png,.jpg,.jpeg,.bmp,.webp" multiple data-fup hidden></label>`}</div>
          <div class="psd-pdmp"><h3>Damping force <span class="psd-vsub-n">opcional</span></h3><p class="psd-vsub">Só entra no documento com a foto ou os valores.</p>
            <div class="g"><div class="foto">${p.imagens.foto_damping ? `<div class="psd-papel"><img alt="Foto do ensaio de damping force" src="${src("foto_damping")}"></div>
                ${ro() ? "" : `<div class="a"><label class="psd-btn sm">${ico("refresh-cw", "sm")}Trocar<input type="file" accept=".png,.jpg,.jpeg,.bmp,.webp" data-fdup hidden></label><button type="button" class="psd-btn sm" data-fdx aria-label="Tirar a foto do damping" title="Tirar a foto">${ico("x", "sm")}</button></div>`}`
              : ro() ? empty("Sem foto do ensaio.") : `<label class="psd-drop" data-fddrop>${ico("image", "lg")}<b>Foto do ensaio</b><span>uma; solte aqui ou clique</span><input type="file" accept=".png,.jpg,.jpeg,.bmp,.webp" data-fdup hidden></label>`}</div>
              <div class="v"><b>Valores encontrados no ensaio (N)</b><table class="psd-vtab"><thead><tr><th>V (m/s)</th>${VEL.map(v => `<th class="r">${v}</th>`).join("")}</tr></thead><tbody>${["pf", "py"].map(g => `<tr><td class="nome">${g === "pf" ? "Pf" : "Py"}</td>${dm[g].map((x, j) => `<td><input class="r" data-dmp="${g}" data-j="${j}" value="${esc(x || "")}" inputmode="decimal" aria-label="${g === "pf" ? "Pf" : "Py"} a ${VEL[j]} m/s" ${ro() ? "disabled" : ""}></td>`).join("")}</tr>`).join("")}</tbody></table>
                <b>Como sai no documento</b><div class="psd-papel psd-vdft" data-dft>${tabDmp()}</div></div></div></div></section>
        <section><h3>Prévia da folha</h3><p class="psd-vsub">Atualiza conforme você muda; o documento sai do modelo PROJECT REV.01</p>${folha()}
          <div class="psd-parq">${[["xlsx", "XLSX"], ["pdf", "PDF"]].map(([t, l]) => ro() && p[t] ? `<a class="psd-pdoc" href="${API}/${pid}/arquivo/${t}" download>${badge(l, t === "pdf" ? "red" : "green")}<span>${esc(p[t])}</span>${ico("download", "sm")}</a>`
            : `<div class="psd-pdoc">${badge(l, t === "pdf" ? "red" : "green")}<span>${esc(p.nome)}.${t}</span></div>`).join("")}</div>
          ${destino()}
          ${ro() ? `${p.aviso ? notice(esc(p.aviso), "amber") : ""}${p.validacao ? `<p class="psd-vsub">Anexo PERFECT da <a class="psd-vpar" href="/validacao?v=${p.validacao.id}">validação DES em andamento</a>${p.validacao.valores ? `, com ${nf(p.validacao.valores)} valor(es) na coluna PERFECT` : ""}.</p>` : ""}
            <div class="psd-vrodape gap-2">${(p.destino || {}).caminho ? `<button type="button" class="psd-btn" data-pasta>${ico("folder", "sm")}Abrir a pasta</button>` : ""}<button type="button" class="psd-btn" data-nova>${ico("plus", "sm")}Nova revisão</button><a class="psd-btn prim" href="${urlFicha(pid)}">${ico("eye", "sm")}Ver a ficha</a></div>`
          : `<button type="button" class="psd-btn prim psd-pgerar" data-gerar>${ico("download", "sm")}Gerar projeto (xlsx e pdf)</button>
            <p class="psd-vsub">Também entra em Desenhos como o Projeto PERFECT vigente do ${esc(p.code)}${p.validacao ? " e vira o anexo PERFECT da validação DES em andamento (coluna PERFECT preenchida nas linhas vazias)" : ""}.</p>`}</section></div>`; };
    const enviarFotos = async fs => { const lista = [...(fs || [])].filter(f => /^image\//.test(f.type) || /\.(png|jpe?g|bmp|webp)$/i.test(f.name)); if (!lista.length) return;
      const livres = p.max_fotos - p.dados.fotos.length; if (lista.length > livres) TW.toast(`Cabem mais ${livres} foto(s): as outras ficaram de fora.`, { tom: "aviso" });
      for (const f of lista.slice(0, Math.max(0, livres))) { const fd = new FormData(); fd.append("file", f, f.name || "foto.png"); try { p = await TW.enviar(`${API}/${pid}/foto`, fd, [f]); } catch (e) { TW.erro(e); break; } }
      redesenharTopo(); corpo(); };
    const ordem = ns => salvar({ fotos: ns.map(n => ({ n })) }, true);
    const ligar4 = c => {
      const dmpVivo = () => { const a = $("[data-dft]", c), b = $("[data-fdmp]", c); if (a) a.innerHTML = tabDmp(); if (b) { b.innerHTML = tabDmp(); b.hidden = !temDmp(); } };
      c.querySelectorAll("[data-dmp]").forEach(i => { i.addEventListener("input", () => { p.dados.damping[i.dataset.dmp][+i.dataset.j] = i.value.trim(); dmpVivo(); });
        i.addEventListener("change", () => { p.dados.damping[i.dataset.dmp][+i.dataset.j] = i.value.trim(); salvar({ damping: p.dados.damping }).then(dmpVivo); }); });
      const enviarFD = async f => { if (!f) return; const fd = new FormData(); fd.append("file", f, f.name || "damping.png");
        try { p = await TW.enviar(`${API}/${pid}/foto-damping`, fd, [f]); corpo(true); TW.toast("Foto do damping force anexada."); } catch (e) { TW.erro(e); } };
      c.querySelectorAll("[data-fdup]").forEach(i => i.addEventListener("change", () => enviarFD(i.files[0])));
      c.querySelectorAll("[data-fddrop]").forEach(z => { z.addEventListener("dragover", e => { e.preventDefault(); z.classList.add("sobre"); }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
        z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); enviarFD(e.dataTransfer.files[0]); }); });
      c.querySelectorAll("[data-fdx]").forEach(b => b.addEventListener("click", () => salvar({ foto_damping: null }, true)));
      const pa = $("[data-pasta]", c); if (pa) pa.addEventListener("click", async () => { try { await JS(`/${pid}/pasta/abrir`, "POST"); } catch (e) { TW.erro(e); } });
      const nv = $("[data-nova]", c); if (nv) nv.addEventListener("click", async () => { try { const r = await JS(`/${pid}/nova`, "POST"); location.href = url(r.id); } catch (e) { TW.erro(e); } });
      const gr = $("[data-gerar]", c); if (gr) gr.addEventListener("click", async () => { gr.disabled = true; gr.innerHTML = `${ico("loader-circle", "sm psd-gira")}Gerando o projeto… o Excel monta o PDF`;
        try { p = await JS(`/${pid}/gerar`, "POST"); redesenharTopo(); corpo(); const am = p.pedidos || [];
          const t = TW.toast((p.aviso ? "Projeto gerado, com aviso." : `Projeto gerado: ${esc(p.nome)}.`) + (am.length ? ' O pedido da amostra foi para «Projeto finalizado». <button type="button" class="psd-link" data-undo>Desfazer</button>' : ""), { html: true, tom: p.aviso ? "aviso" : "ok", titulo: "Projeto gerado", ms: am.length ? 9000 : undefined });
          if (am.length) $("[data-undo]", t).addEventListener("click", async () => { t.remove(); try { await PSD.post("/api/samples/lote", { acao: "desfazer_projeto", ids: am }); TW.toast("O pedido voltou para «Chegou»."); } catch (e) { TW.erro(e); } }); }
        catch (e) { TW.erro(e); gr.disabled = false; gr.innerHTML = `${ico("download", "sm")}Gerar projeto (xlsx e pdf)`; } });
      if (ro()) return;
      c.querySelectorAll("[data-fup]").forEach(i => i.addEventListener("change", () => enviarFotos(i.files)));
      c.querySelectorAll("[data-fdrop]").forEach(z => { z.addEventListener("dragover", e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); z.classList.add("sobre"); } }); z.addEventListener("dragleave", () => z.classList.remove("sobre"));
        z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("sobre"); enviarFotos(e.dataTransfer.files); }); });
      c.querySelectorAll("[data-ftira]").forEach(b => b.addEventListener("click", () => ordem(p.dados.fotos.map(f => f.n).filter(n => n !== +b.dataset.ftira))));
      c.querySelectorAll("[data-fgira]").forEach(b => b.addEventListener("click", () => { b.disabled = true; salvar({ girar: +b.dataset.fgira }, true); }));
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
      if (e.target.closest("[data-excluir]") && await excluir(p)) location.href = "/desenhos?kind=projeto";
    });
    (async () => { el.innerHTML = empty("Abrindo o projeto…");
      try { p = await J(`${API}/${pid}`); } catch (e) { el.innerHTML = notice(esc(e.message), "red"); return; }
      passo = inicial(); el.innerHTML = `<div class="psd-banc psd-pbanc"><div id="ptopo">${topo()}</div><div id="pbc"></div></div>`; corpo(); })();
  }

  PSD.projetos = { lista, bancada, excluir };
})();
