/* Envio de amostra › aba «Acompanhamento» (update 38, maquete maquetes/update38_maquete.html; regras em envios.acompanhamento e regras_telas.py).
   Uma pergunta por bloco: em que etapa estão (estágios que filtram a lista) → onde cada amostra está (pista do retorno: um ponto por amostra no dia em que está,
   com a faixa da meta, e as médias de FOB e desenho por fornecedor) → qual amostra cobrar (lista por lote, com a faixa dias ÷ meta igual à de Pedidos em
   Aberto e de onde veio cada data; e-mail abre no Gmail). Ponto da pista ↔ linha da lista: passar o mouse acende a outra, clicar leva até a linha.
   Clicar na linha abre a marcação manual. Filtros na URL (a busca é «aq»: «q» é a de Todos os envios); Excel com os mesmos filtros. Desenhada por envio.js. */
(function () {
  const { $, esc, J, dmy } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, ico } = TW;
  const FORN = { "ZS": "blue", "E-WIN": "green", "XGM": "violet" };
  const SIT = { fob: "Aguardando FOB", desenho: "Aguardando desenho", completo: "Retorno completo" };
  const FONTE = { email: ["mail", "e-mail"], g: ["folder", "pasta G:"], servidor: ["database", "servidor"], manual: ["pencil", "à mão"], foto: ["refresh-cw", "app"] };
  const FONTE_L = { email: "e-mail do fornecedor (abre no Gmail)", g: "pasta do item no G:", servidor: "aprovação no servidor", manual: "marcada à mão", foto: "sincronização do app" };
  const ORD = { fob: 0, desenho: 1, completo: 2 };
  const ESCF = 120;          /* faixa da lista: 0 a 120 dias, traço na meta (como a de Pedidos em Aberto) */
  const put = (u, b) => J(u, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) });
  const dm = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "";
  const fechados = new Set();          /* lotes recolhidos (só enquanto a tela está aberta) */

  async function view(box) {
    const F = TW.filtros("envio", ["vista", "aq", "fornecedor", "situacao", "lote", "atrasado"]);
    box.innerHTML = TW.carregando("Carregando o acompanhamento…");
    let A, ESC = 120;
    const pct = d => Math.max(0, Math.min(100, 100 * (d || 0) / ESC));
    const carregar = async () => { A = await J("/api/envios/acompanhamento"); desenhar(); };
    const sit = l => l.situacao === "completo" ? "ok" : l.atrasado ? "vencida" : "atrasar";
    const diasL = l => l.situacao === "completo" ? l.desenho_dias : l.dias;          /* completo: envio → desenho; aguardando: envio → hoje */
    const desenhar = () => {
      const M = A.metas, c = A.contagem, at = A.atrasados;
      if (!A.linhas.length) { box.innerHTML = TW.empty("Nenhuma amostra de amortecedor enviada desde 2026 ainda. Ao marcar um lote como enviado, as amostras aparecem aqui."); return; }
      const maxd = Math.max(0, ...A.linhas.map(l => diasL(l) ?? 0));
      ESC = Math.min(180, Math.max(120, Math.ceil(maxd / 30) * 30));          /* acima de 180 d o ponto fica no fim; os dias ficam na lista */
      const est = (k, t, n, l, cls = "") => `<button type="button" data-et="${k}" class="${cls}"><span class="t">${t}</span><span class="n">${nf(n)}</span><span class="l">${l}</span></button>`;
      const passaram = (n, meta) => n ? `${nf(n)} ${n === 1 ? "passou" : "passaram"}${meta ? ` de ${nf(meta)} dias` : ""}` : "dentro do prazo";
      const media = (s, meta) => s.media == null ? `<div class="v vazio">sem medida</div>`
        : `<div class="v ${s.media > meta ? "fora" : ""}">${nf(s.media)} d<small>${nf(s.n)} ${s.n === 1 ? "medida" : "medidas"}</small></div>`;
      /* pontos: empilhados quando caem no mesmo dia (a cada 9 px, alternando acima e abaixo do centro) */
      const pontos = f => { const ocup = {};
        return A.linhas.filter(l => l.fornecedor === f && diasL(l) != null).sort((a, b) => diasL(a) - diasL(b)).map(l => {
          const p = pct(diasL(l)), k = Math.round(p / 1.6), n = ocup[k] = (ocup[k] || 0) + 1, dy = (n % 2 ? -1 : 1) * Math.floor(n / 2) * 9;
          const tx = l.situacao === "completo" ? `desenho em ${dmy(l.desenho_em)}, ${nf(l.desenho_dias)} dias` : `${SIT[l.situacao].toLowerCase()} há ${nf(l.dias)} dias${l.atrasado ? ": passou da meta, cobrar" : ""}`;
          return `<button type="button" class="dt ${sit(l)}" data-id="${l.id}" style="left:${p}%;top:calc(50% + ${dy}px)" title="${esc(`${l.code} (${l.fornecedor}), enviada em ${dmy(l.enviada)}: ${tx}`)}" aria-label="${esc(`${l.code}: ${tx}`)}"></button>`; }).join(""); };
      const marcas = [0, 30, 60, 90, 120, 150, 180].filter(m => m <= ESC);
      const pista = A.por_fornecedor.map(f => `<button type="button" class="fo" data-fo="${esc(f.fornecedor)}" title="Filtrar a lista por ${esc(f.fornecedor)}">${badge(f.fornecedor, FORN[f.fornecedor] || "slate")}<small>${nf(f.amostras)} ${f.amostras === 1 ? "amostra" : "amostras"}</small></button>
          <div class="trk"><div class="banda" style="width:${pct(M.desenho)}%"></div>${marcas.slice(1).map(m => `<i style="left:${pct(m)}%"></i>`).join("")}${pontos(f.fornecedor)}</div>
          ${media(f.fob, M.fob)}${media(f.desenho, M.desenho)}`).join("");
      const lido = A.emails && A.emails.lido_em ? `<span class="gm" title="As datas dos e-mails «Samples to …» são lidas pelo Claude no Gmail">${ico("mail", "sm")}Gmail lido em ${dmy(A.emails.lido_em)} às ${A.emails.lido_em.slice(11, 16)}: ${nf(A.emails.datas)} ${A.emails.datas === 1 ? "data" : "datas"}</span>` : "";
      const corr = A.corrigir || [];
      box.innerHTML = `<div class="flex flex-col gap-5">
        ${A.desde ? "" : notice("O app passa a fotografar o Desenvolvimento a cada sincronização a partir de hoje: os tempos aparecem quando os primeiros FOBs chegarem.", "blue")}
        <div id="aest" class="psd-est" role="group" aria-label="Etapas do retorno">${est("fob", "Aguardando FOB", c.fob, passaram(at.fob, M.fob), at.fob ? "amb" : "")}${est("desenho", "Aguardando desenho", c.desenho, `já têm o FOB, ${passaram(at.desenho)}`, at.desenho ? "amb" : "")}${est("completo", "Retorno completo", c.completo, "desenho recebido", "fim")}${est("atrasado", "Passaram da meta", at.total, at.total ? "cobrar o fornecedor" : "nenhuma", at.total ? "red" : "")}</div>
        ${TW.card(`Pista do retorno por fornecedor <span class="ml-2 text-sm font-normal text-mute">dias desde o envio, meta de ${nf(M.fob)} dias para o FOB e ${nf(M.desenho)} para o desenho</span>`,
          `<div class="psd-pista" id="apis"><div class="hd">Fornecedor</div><div class="hd">Onde cada amostra está</div><div class="hd num">FOB em média</div><div class="hd num">Desenho em média</div>${pista}
            <div class="esc">${marcas.map(m => `<span class="${m === M.desenho ? "meta" : ""}" style="left:${pct(m)}%">${m === M.desenho ? `meta ${nf(m)}` : nf(m)}${m === ESC ? (maxd > ESC ? "+ d" : " d") : ""}</span>`).join("")}</div></div>
          <div class="psd-leg mt-3"><span><span class="psd-dot ok"></span> desenho recebido, no dia em que chegou</span><span><span class="psd-aro"></span> aguardando, no prazo</span><span><span class="psd-aro fora"></span> aguardando depois da meta: cobrar</span><span>Clicar no fornecedor filtra a lista; clicar no ponto leva até a amostra.</span></div>`, lido)}
        ${TW.card("Amostras enviadas", `<div id="afb" class="mb-4"></div><div id="alt"></div>`, `<span id="an" class="psd-acp-n text-sm text-mute"></span>`)}
        ${corr.length ? TW.card(`Para corrigir no cadastro <span class="ml-2 text-sm font-normal text-mute">aparecem nos e-mails dos lotes, mas o app não consegue ligar</span>`,
          `<ul class="psd-corr">${corr.map(x => `<li><b>${PSD.fcod(null, x.code)}</b><span>${esc(x.motivo)} <span class="text-mute">${esc(x.lote)}</span></span>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener" title="Abrir no Gmail">${ico("mail", "sm")}e-mail</a>` : ""}</li>`).join("")}</ul>`) : ""}</div>`;
      TW.ligarBarra($("#afb"), { set: (k, v) => { F.set({ [k === "q" ? "aq" : k]: v }); lista(); }, busca: t => { F.set({ aq: t }); lista(); }, limpar: () => { F.set({ aq: "", fornecedor: "", situacao: "", lote: "", atrasado: "" }); lista(); } });
      $("#aest").onclick = e => { const b = e.target.closest("[data-et]"); if (!b) return;
        if (b.dataset.et === "atrasado") F.toggle("atrasado", "1"); else { F.set({ atrasado: "" }); F.toggle("situacao", b.dataset.et); } lista(); };
      const pis = $("#apis"), acende = (id, on) => box.querySelectorAll(`[data-id="${id}"]`).forEach(x => x.classList.toggle("on", on));
      pis.onclick = e => { const b = e.target.closest("[data-fo]"); if (b) { F.toggle("fornecedor", b.dataset.fo); lista(); return; }
        const p = e.target.closest(".dt"); if (!p) return; const l = A.linhas.find(x => x.id === +p.dataset.id);
        if (!filtradas(F.get()).includes(l)) { F.set({ aq: "", fornecedor: "", situacao: "", lote: "", atrasado: "" }); }
        fechados.delete(l.lote); lista();
        const tr = $(`#alt tr[data-id="${l.id}"]`); if (tr) { tr.scrollIntoView({ block: "center", behavior: "smooth" }); tr.focus({ preventScroll: true }); acende(l.id, true); setTimeout(() => acende(l.id, false), 1600); } };
      box.onmouseover = e => { const x = e.target.closest(".dt,tr[data-id]"); if (x) acende(x.dataset.id, true); };
      box.onmouseout = e => { const x = e.target.closest(".dt,tr[data-id]"); if (x) acende(x.dataset.id, false); };
      $("#alt").onclick = e => { const g = e.target.closest("[data-lote]"); if (g) { const k = g.dataset.lote; fechados.has(k) ? fechados.delete(k) : fechados.add(k); lista(); return; }
        const tr = e.target.closest("tr[data-id]"); if (tr && !e.target.closest("a")) marcar(A.linhas.find(l => l.id === +tr.dataset.id)); };
      $("#alt").onkeydown = e => { const tr = e.target.closest("tr[data-id]"); if (tr && e.key === "Enter") marcar(A.linhas.find(l => l.id === +tr.dataset.id)); };
      lista();
    };
    const filtradas = s => A.linhas.filter(l => (!s.fornecedor || l.fornecedor === s.fornecedor) && (!s.situacao || l.situacao === s.situacao) && (!s.lote || l.lote === s.lote) && (!s.atrasado || l.atrasado)
      && (s.aq || "").split(/\s+/).filter(Boolean).every(t => `${l.code} ${l.sc} ${l.lote} ${l.aplicacao}`.toUpperCase().includes(t.toUpperCase())));
    const rotLote = l => l.fornecedor && l.lote.startsWith(l.fornecedor + ", ") ? l.lote.slice(l.fornecedor.length + 2) : l.lote.replace(/^Sem fornecedor, /, "");
    const conta = (k, ls) => { const o = {}; ls.forEach(l => { const v = l[k] || ""; o[v] = (o[v] || 0) + 1; }); return o; };
    const faixa = l => { const d = diasL(l), meta = l.situacao === "fob" ? A.metas.fob : A.metas.desenho;
      const dica = d == null ? "Sem medida: o FOB e o desenho já estavam lá antes do acompanhamento" : l.situacao === "completo" ? `Retorno completo em ${nf(d)} dias (meta ${nf(A.metas.desenho)})` : `Aguardando há ${nf(d)} dias (meta ${nf(meta)})`;
      return `<span class="psd-pvbar psd-faixa" title="${esc(dica)}">${d == null ? "" : `<i class="${sit(l)}" style="width:${Math.min(100, 100 * d / ESCF)}%"></i>`}<b style="left:${100 * meta / ESCF}%"></b></span>`; };
    const fonte = (f, link) => { if (!f) return ""; const [i, t] = FONTE[f];
      return link ? `<a class="psd-src" href="${esc(link)}" target="_blank" rel="noopener" title="Abrir o e-mail no Gmail">${ico(i, "sm")}${t}</a>` : `<span class="psd-src" title="Data: ${FONTE_L[f]}">${ico(i, "sm")}${t}</span>`; };
    const espera = l => `<span class="psd-dp ${l.atrasado ? "fora" : "esp"}">aguardando ${nf(l.dias)} d</span>`;
    const pill = (d, meta) => d == null ? '<span class="text-mute">sem medida</span>' : `<span class="psd-dp ${d > meta ? "fora" : ""}">${nf(d)} d</span>`;
    const fobTx = l => l.fob_em ? `<div class="psd-rc"><div><b>${dm(l.fob_em)}</b>${pill(l.fob_dias, A.metas.fob)}${l.fob_valor != null ? `<span class="text-mute">US$ ${nf(l.fob_valor, 2)}</span>` : ""}</div>${fonte(l.fob_fonte, l.fob_link)}</div>`
      : l.antes ? `<div class="psd-rc"><div class="text-mute">antes do acompanhamento</div>${l.fob_valor != null ? `<span class="text-mute">US$ ${nf(l.fob_valor, 2)}</span>` : ""}</div>` : espera(l);
    const desTx = l => l.desenho_em ? `<div class="psd-rc"><div><b>${dm(l.desenho_em)}</b>${pill(l.desenho_dias, A.metas.desenho)}</div>${fonte(l.desenho_fonte, l.desenho_link)}</div>`
      : l.situacao === "fob" ? '<span class="text-mute">–</span>' : espera(l);
    const progresso = (rot, g, k, cls) => { const n = g.filter(l => k === "fob" ? l.fob_em || l.antes : l.desenho_em).length;
      return `<span class="psd-prog" title="${rot}: ${nf(n)} de ${nf(g.length)}">${rot}<span>${g.map(l => `<i class="${(k === "fob" ? l.fob_em || l.antes : l.desenho_em) ? cls : ""}"></i>`).join("")}</span>${nf(n)} de ${nf(g.length)}</span>`; };
    const lista = () => {
      const s = F.get(), ls = filtradas(s), base = A.linhas, todos = [{ v: "", l: "Todos" }];
      $("#aest").querySelectorAll("[data-et]").forEach(x => x.setAttribute("aria-pressed", x.dataset.et === "atrasado" ? !!s.atrasado : !!s.situacao && x.dataset.et === s.situacao));
      $("#apis").querySelectorAll("[data-fo]").forEach(x => x.setAttribute("aria-pressed", s.fornecedor === x.dataset.fo));
      const cf = conta("fornecedor", base), cs = conta("situacao", base), cl = conta("lote", base);
      TW.pintarBarra($("#afb"), {
        busca: { valor: s.aq, ph: "Código, SC ou lote…" },
        principais: [{ k: "fornecedor", rotulo: "Fornecedor", tipo: "lista", atual: s.fornecedor || "", opcoes: [...todos, ...Object.entries(cf).map(([v, n]) => ({ v, l: v || "Sem fornecedor", n }))] },
                     { k: "situacao", rotulo: "Etapa", tipo: "lista", atual: s.situacao || "", opcoes: [...todos, ...Object.keys(SIT).map(v => ({ v, l: SIT[v], n: cs[v] || 0 }))] },
                     { k: "lote", rotulo: "Lote", tipo: "lista", atual: s.lote || "", opcoes: [...todos, ...Object.entries(cl).map(([v, n]) => ({ v, l: v, n }))] }],
        atalhos: [{ k: "atrasado", v: "1", l: "Passaram da meta", n: A.atrasados.total, on: !!s.atrasado, forte: true }],
        etiquetas: TW.etiquetas({ ...s, vista: "", q: s.aq, aq: "" }, { fornecedor: "Fornecedor", situacao: "Etapa", lote: "Lote", atrasado: "Passaram da meta", q: "Busca" }, (k, v) => k === "situacao" ? SIT[v] : k === "atrasado" ? "sim" : v),
        acoes: TW.botao("Baixar Excel", { href: "/api/export/acompanhamento-envios.xlsx?" + new URLSearchParams(Object.fromEntries([["q", s.aq], ["fornecedor", s.fornecedor], ["situacao", s.situacao], ["lote", s.lote], ["atrasado", s.atrasado]].filter(x => x[1]))), icone: "download" })
      });
      /* lotes com amostra que passou da meta primeiro, depois os mais recentes; dentro do lote, quem passou da meta e quem aguarda */
      const grupos = {}; ls.forEach(l => (grupos[l.lote] = grupos[l.lote] || []).push(l));
      const gs = Object.values(grupos).map(g => g.sort((a, b) => (b.atrasado - a.atrasado) || (ORD[a.situacao] - ORD[b.situacao]) || a.code.localeCompare(b.code)))
        .sort((a, b) => (b.some(l => l.atrasado) - a.some(l => l.atrasado)) || b[0].enviada.localeCompare(a[0].enviada));
      $("#an").innerHTML = `${nf(ls.length)} ${ls.length === 1 ? "amostra" : "amostras"},<span class="psd-dot ok"></span>retorno completo<span class="psd-dot atrasar"></span>aguardando, no prazo<span class="psd-dot vencida"></span>passou da meta`;
      const linhaTr = l => `<tr data-id="${l.id}" tabindex="0" title="${esc(`${SIT[l.situacao]}${l.atrasado ? ": passou da meta, cobrar o fornecedor" : ""}`)}${l.manual ? `\nMarcado à mão${l.manual.por ? " por " + esc(l.manual.por) : ""}` : ""}"><td><span class="psd-dot ${sit(l)}"></span></td><td>${PSD.fcod(null, l.code)}</td>
            <td class="tabular-nums">${esc(l.sc || "–")}${l.order_id ? ` <a class="text-blue-600" href="/amostras?tab=pedidos&q=${encodeURIComponent(l.code)}" title="Abrir na Compra de amostras">↗</a>` : ""}</td>
            <td class="tabular-nums">${dmy(l.enviada)}</td><td>${faixa(l)}</td><td class="text-right tabular-nums">${diasL(l) == null ? "–" : nf(diasL(l))}</td><td class="tabular-nums">${fobTx(l)}</td><td class="tabular-nums">${desTx(l)}</td></tr>`;
      const cab = g => { const aberto = !fechados.has(g[0].lote), link = (g.find(l => l.lote_link) || {}).lote_link;
        return `<tr class="lote"><td colspan="8"><div class="lh"><button type="button" class="tg" data-lote="${esc(g[0].lote)}" aria-expanded="${aberto}">${ico("chevron-down", "sm")}${g[0].fornecedor ? badge(g[0].fornecedor, FORN[g[0].fornecedor] || "slate") : ""}${esc(rotLote(g[0]))}</button>
          <span class="mut">enviado em ${dmy(g[0].enviada)}</span>${progresso("FOB", g, "fob", "f")}${progresso("Desenho", g, "desenho", "d")}
          ${link ? `<a class="mail" href="${esc(link)}" target="_blank" rel="noopener" title="Abrir a conversa do lote no Gmail">${ico("mail", "sm")}E-mail do lote</a>` : ""}</div></td></tr>`; };
      $("#alt").innerHTML = `<div class="max-h-[65vh] overflow-y-auto overflow-x-auto rounded-xl border border-line bg-card"><table class="psd-tbl psd-acp w-full border-collapse text-sm">
        <thead class="sticky top-0 z-10 bg-thead"><tr class="border-b border-line"><th title="Situação">${ico("clock", "sm")}<span class="sr-only">Situação</span></th><th>Código</th><th>SC</th><th>Enviada em</th><th><span class="sr-only">Dias ÷ meta</span></th><th class="text-right">Dias</th><th>FOB</th><th>Desenho</th></tr></thead>
        <tbody class="divide-y divide-line">${gs.length ? gs.map(g => cab(g) + (fechados.has(g[0].lote) ? "" : g.map(linhaTr).join(""))).join("")
          : '<tr><td colspan="8" class="px-4 py-10 text-center text-mute">Nada encontrado com estes filtros.</td></tr>'}</tbody></table></div>
        <div class="psd-leg mt-3">${Object.keys(FONTE).map(f => `<span>${ico(FONTE[f][0], "sm")} ${FONTE_L[f]}</span>`).join("")}</div>`;
    };
    /* marcação manual: datas do FOB (e valor) e do desenho; vazio apaga a data. Só vai o que mudou (update 38: o resto continua com a fonte que tinha) */
    const marcar = l => { if (!l) return;
      const d = Object.assign(document.createElement("dialog"), { className: "psd-confirm" });
      const cmp = (rot, nome, tipo, val, attrs = "") => `<label class="flex flex-col gap-1"><span class="text-sm font-semibold text-ink">${rot}</span><input name="${nome}" type="${tipo}" value="${esc(val ?? "")}" ${attrs} class="rounded-lg border border-line bg-card px-3 py-2 text-ink"></label>`;
      const de = (f, link) => f ? (link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${FONTE_L[f]}</a>` : FONTE_L[f]) : "";
      const vo = l.fob_valor != null ? String(l.fob_valor).replace(".", ",") : "", orig = { fob_em: l.fob_em || "", fob_valor: vo, desenho_em: l.desenho_em || "" };
      d.innerHTML = `<form method="dialog"><div class="c-body"><span class="c-ico">${ico("pencil", "lg")}</span><div class="min-w-0 flex-1"><h3>${esc(l.code)}: retorno do fornecedor</h3>
        <p>${esc(l.lote)}, enviada em ${dmy(l.enviada)}. ${l.antes ? "O FOB já existia antes do acompanhamento: a data do FOB não entra na média." : "O app marca sozinho pelos e-mails e pela sincronização; marque aqui o que ele não viu."}</p>
        ${l.fob_em || l.desenho_em ? `<p class="c-note">${l.fob_em ? `FOB de ${dmy(l.fob_em)}: ${de(l.fob_fonte, l.fob_link)}.` : ""} ${l.desenho_em ? `Desenho de ${dmy(l.desenho_em)}: ${de(l.desenho_fonte, l.desenho_link)}.` : ""}</p>` : ""}
        <div class="mt-3 grid gap-3 sm:grid-cols-2">${cmp("FOB recebido em", "fob_em", "date", l.fob_em)}${cmp("FOB (US$)", "fob_valor", "text", vo, 'inputmode="decimal"')}${cmp("Desenho recebido em", "desenho_em", "date", l.desenho_em)}</div>
        ${l.manual ? `<p class="c-note">Última marcação à mão${l.manual.por ? ": " + esc(l.manual.por) + "," : ""} em ${dmy(l.manual.em)}.</p>` : ""}</div></div>
        <div class="c-acts"><button type="button" class="psd-btn" data-r="0">Cancelar</button><button type="submit" class="psd-btn prim">Salvar</button></div></form>`;
      const fim = () => { d.close(); d.remove(); };
      d.addEventListener("click", e => { if (e.target.closest('[data-r="0"]') || e.target === d) fim(); });
      d.addEventListener("cancel", e => { e.preventDefault(); fim(); });
      d.querySelector("form").addEventListener("submit", async e => { e.preventDefault(); const fd = Object.fromEntries(new FormData(e.target));
        const mud = Object.fromEntries(Object.entries(fd).filter(([k, v]) => String(v).trim() !== orig[k]));
        if (!Object.keys(mud).length) { fim(); return; }
        if ("fob_valor" in mud) { const v = String(mud.fob_valor).trim(); mud.fob_valor = v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v; }
        try { await put(`/api/envios/acompanhamento/${l.id}`, mud); fim(); TW.toast(`${l.code}: retorno salvo.`); await carregar(); } catch (er) { TW.erro(er); } });
      document.body.appendChild(d); d.showModal(); d.querySelector("input").focus();
    };
    await carregar();
  }
  window.PSDACOMP = { view };
})();
