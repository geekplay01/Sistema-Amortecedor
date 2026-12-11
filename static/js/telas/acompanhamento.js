/* Envio de amostra › aba «Acompanhamento» (update 34, maquete maquetes/update34_maquete.html; regras em envios.acompanhamento e regras_telas.py).
   Uma pergunta por bloco: em que etapa estão (estágios que filtram a lista) → quem demora mais (régua do prazo: média de dias do envio ao FOB e ao desenho
   por fornecedor, contra a meta) → qual amostra cobrar (lista agrupada por lote, com a linha do tempo de cada amostra). Clicar na linha abre a marcação
   manual. Filtros na URL (a busca é «aq»: «q» é a de Todos os envios); Excel com os mesmos filtros. Desenhada por envio.js (PSDACOMP.view). */
(function () {
  const { $, esc, J, dmy } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, ico } = TW;
  const FORN = { "ZS": "blue", "E-WIN": "green", "XGM": "violet" };
  const SIT = { fob: "Aguardando FOB", desenho: "Aguardando desenho", completo: "Retorno completo" };
  const FONTE = { g: "pasta do item no G:", servidor: "data de aprovação do servidor", foto: "sincronização do app", manual: "marcada à mão" };
  const ORD = { fob: 0, desenho: 1, completo: 2 };
  const put = (u, b) => J(u, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) });
  const dm = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "";

  async function view(box) {
    const F = TW.filtros("envio", ["vista", "aq", "fornecedor", "situacao", "lote", "atrasado"]);
    box.innerHTML = TW.carregando("Carregando o acompanhamento…");
    let A, ESC = 120, ER = 120, MAXD = 0;          /* ESC: linha do tempo de cada amostra; ER: régua das médias (marcas de 30 em 30, ou 60 em 60 acima de 180 d) */
    const pct = d => Math.max(0, Math.min(100, 100 * (d || 0) / ESC)), pctR = d => Math.max(0, Math.min(100, 100 * (d || 0) / ER));
    const carregar = async () => { A = await J("/api/envios/acompanhamento"); desenhar(); };
    const desenhar = () => {
      const M = A.metas, c = A.contagem, at = A.atrasados;
      if (!A.linhas.length) { box.innerHTML = TW.empty("Nenhuma amostra de amortecedor enviada desde 2026 ainda. Ao marcar um lote como enviado, as amostras aparecem aqui."); return; }
      const maxd = MAXD = Math.max(0, ...A.linhas.map(l => l.situacao === "completo" ? (l.desenho_dias ?? l.fob_dias ?? 0) : (l.dias ?? 0)));
      ESC = Math.min(180, Math.max(120, Math.ceil(maxd / 30) * 30));          /* acima de 180 d a barra enche; os dias ficam escritos em FOB/Desenho */
      ER = Math.max(120, Math.ceil(Math.max(M.fob, M.desenho, ...A.por_fornecedor.flatMap(f => [f.fob.media || 0, f.desenho.media || 0])) / 30) * 30);
      const passo = ER > 180 ? 60 : 30, marcas = Array.from({ length: Math.floor(ER / passo) + 1 }, (_, i) => i * passo);
      const est = (k, t, n, l, cls = "") => `<button type="button" data-et="${k}" class="${cls}"><span class="t">${t}</span><span class="n">${nf(n)}</span><span class="l">${l}</span></button>`;
      const passaram = (n, meta) => n ? `${nf(n)} ${n === 1 ? "passou" : "passaram"}${meta ? ` de ${nf(meta)} dias` : ""}` : "dentro do prazo";
      const linha = (rot, s, meta, dir = "") => `<div><div class="et"><span>${rot}</span><span>${dir}</span></div><div class="psd-trilho">${s.media != null ? `<b class="${s.media > meta ? "fora" : ""}" style="width:${pctR(s.media)}%"></b>` : ""}<i style="left:${pctR(meta)}%"></i></div></div>
        <div class="v ${s.media != null && s.media > meta ? "fora" : ""}" title="${s.n ? `média de ${nf(s.n)} ${s.n === 1 ? "amostra medida" : "amostras medidas"}` : "nenhuma amostra medida ainda"}">${s.media != null ? nf(s.media) + " d" : "<small>sem medida</small>"}</div>`;
      const antesF = f => A.linhas.some(l => l.fornecedor === f && l.antes);
      const regua = A.por_fornecedor.map(f => `<button type="button" class="fo" data-fo="${esc(f.fornecedor)}" title="Filtrar a lista por ${esc(f.fornecedor)}">${badge(f.fornecedor, FORN[f.fornecedor] || "slate")}<small>${nf(f.amostras)} ${f.amostras === 1 ? "amostra" : "amostras"}</small></button>
          ${linha("Envio → FOB", f.fob, M.fob, !f.fob.n && antesF(f.fornecedor) ? "FOB antes do acompanhamento" : "")}
          ${linha("Envio → desenho", f.desenho, M.desenho, f.atrasados ? `${nf(f.atrasados)} ${f.atrasados === 1 ? "passou" : "passaram"} da meta` : "")}<div class="sep"></div>`).join("");
      box.innerHTML = `<div class="flex flex-col gap-5">
        ${A.desde ? "" : notice("O app passa a fotografar o Desenvolvimento a cada sincronização a partir de hoje: os tempos aparecem quando os primeiros FOBs chegarem.", "blue")}
        <div id="aest" class="psd-est" role="group" aria-label="Etapas do retorno">${est("fob", "Aguardando FOB", c.fob, passaram(at.fob, M.fob), at.fob ? "amb" : "")}${est("desenho", "Aguardando desenho", c.desenho, `já têm o FOB · ${passaram(at.desenho)}`, at.desenho ? "amb" : "")}${est("completo", "Retorno completo", c.completo, "desenho recebido", "fim")}${est("atrasado", "Passaram da meta", at.total, at.total ? "cobrar o fornecedor" : "nenhuma", at.total ? "red" : "")}</div>
        ${TW.card(`Prazo do retorno por fornecedor <span class="ml-2 text-sm font-normal text-mute">média de dias contados do envio · meta ${nf(M.fob)} dias para o FOB e ${nf(M.desenho)} para o desenho</span>`,
          `<div class="psd-regua" id="areg">${regua}<div class="esc">${marcas.map(m => `<span style="left:${pctR(m)}%">${nf(m)}${m === marcas[marcas.length - 1] ? " d" : ""}</span>`).join("")}</div></div>
          <div class="psd-leg mt-3"><span><i class="q" style="background:var(--chart-1)"></i>média dentro da meta</span><span><i class="q" style="background:var(--chart-4)"></i>média acima da meta</span><span><i class="q" style="background:var(--tx);width:2px"></i>meta</span><span>Clicar no fornecedor filtra a lista.</span></div>`)}
        ${TW.card("Amostras enviadas", `<div id="afb" class="mb-4"></div><div id="alt"></div>`, `<span id="an" class="text-sm text-mute"></span>`)}</div>`;
      TW.ligarBarra($("#afb"), { set: (k, v) => { F.set({ [k === "q" ? "aq" : k]: v }); lista(); }, busca: t => { F.set({ aq: t }); lista(); }, limpar: () => { F.set({ aq: "", fornecedor: "", situacao: "", lote: "", atrasado: "" }); lista(); } });
      $("#aest").onclick = e => { const b = e.target.closest("[data-et]"); if (!b) return;
        if (b.dataset.et === "atrasado") F.toggle("atrasado", "1"); else { F.set({ atrasado: "" }); F.toggle("situacao", b.dataset.et); } lista(); };
      $("#areg").onclick = e => { const b = e.target.closest("[data-fo]"); if (b) { F.toggle("fornecedor", b.dataset.fo); lista(); } };
      $("#alt").onclick = e => { const tr = e.target.closest("tr[data-id]"); if (tr && !e.target.closest("a")) marcar(A.linhas.find(l => l.id === +tr.dataset.id)); };
      $("#alt").onkeydown = e => { const tr = e.target.closest("tr[data-id]"); if (tr && e.key === "Enter") marcar(A.linhas.find(l => l.id === +tr.dataset.id)); };
      lista();
    };
    const filtradas = s => A.linhas.filter(l => (!s.fornecedor || l.fornecedor === s.fornecedor) && (!s.situacao || l.situacao === s.situacao) && (!s.lote || l.lote === s.lote) && (!s.atrasado || l.atrasado)
      && (s.aq || "").split(/\s+/).filter(Boolean).every(t => `${l.code} ${l.sc} ${l.lote} ${l.aplicacao}`.toUpperCase().includes(t.toUpperCase())));
    const rotLote = l => l.fornecedor && l.lote.startsWith(l.fornecedor + ", ") ? l.lote.slice(l.fornecedor.length + 2) : l.lote.replace(/^Sem fornecedor, /, "");
    const conta = (k, ls) => { const o = {}; ls.forEach(l => { const v = l[k] || ""; o[v] = (o[v] || 0) + 1; }); return o; };
    const dot = l => l.situacao === "completo" ? "ok" : l.atrasado ? "vencida" : "atrasar";
    const dica = l => l.situacao === "completo" ? `Retorno completo${l.desenho_fonte ? " · data do desenho: " + FONTE[l.desenho_fonte] : ""}`
      : l.atrasado ? `Passou da meta ${l.situacao === "fob" ? "do FOB" : "do desenho"}: cobrar o fornecedor` : `${SIT[l.situacao]}: ${nf(l.dias)} de ${nf(l.meta)} dias`;
    /* linha do tempo: ▪ envio no zero; trecho cheio até o último retorno; tracejado = esperando até hoje; traço fino = meta da etapa */
    const tl = l => { const M = A.metas, meta = l.situacao === "fob" ? M.fob : M.desenho; let h = `<div class="b"></div><div class="ini"></div>`;
      if (l.situacao === "completo") {
        if (l.desenho_dias != null) h += `<div class="ok ${l.fob_dias == null ? "cinza" : ""}" style="left:0;width:${pct(l.desenho_dias)}%"></div>`;
        if (l.fob_dias != null) h += `<div class="pt fob" style="left:${pct(l.fob_dias)}%"></div>`;
        if (l.desenho_dias != null) h += `<div class="pt des ${l.desenho_dias > M.desenho ? "fora" : ""}" style="left:${pct(l.desenho_dias)}%"></div>`;
      } else {
        const ini = l.situacao === "desenho" && l.fob_dias != null ? l.fob_dias : 0;
        if (ini) h += `<div class="ok" style="left:0;width:${pct(ini)}%"></div><div class="pt fob" style="left:${pct(ini)}%"></div>`;
        h += `<div class="esp ${l.atrasado ? "fora" : ""}" style="left:${pct(ini)}%;width:${Math.max(0, pct(l.dias) - pct(ini))}%"></div>`;
      }
      return `<div class="psd-tl" aria-hidden="true">${h}<div class="m" style="left:${pct(meta)}%"></div></div>`; };
    const espera = l => `<span class="${l.atrasado ? "fora" : "esp-t"}">aguardando · ${nf(l.dias)} d</span>`;
    const fobTx = l => l.antes ? `<span class="text-mute">antes do acompanhamento${l.fob_valor != null ? " · US$ " + nf(l.fob_valor, 2) : ""}</span>`
      : l.fob_em ? `${l.fob_valor != null ? "US$ " + nf(l.fob_valor, 2) + " · " : ""}<span class="${l.fob_dias > A.metas.fob ? "fora" : ""}">${nf(l.fob_dias)} d</span>` : espera(l);
    const desTx = l => l.desenho_em ? `${dm(l.desenho_em)}${l.desenho_dias != null ? ` · <span class="${l.desenho_dias > A.metas.desenho ? "fora" : ""}">${nf(l.desenho_dias)} d</span>` : ' <span class="text-mute">· sem medida</span>'}`
      : l.situacao === "fob" ? '<span class="text-mute">–</span>' : espera(l);
    const resumo = ls => { const atr = ls.filter(l => l.atrasado).length, des = ls.filter(l => l.desenho_dias != null).map(l => l.desenho_dias);
      return [`enviada em ${dm(ls[0].enviada)}`, `${nf(ls.length)} ${ls.length === 1 ? "amostra" : "amostras"}`,
        atr ? `${nf(atr)} ${atr === 1 ? "passou" : "passaram"} da meta` : des.length ? `desenho em média ${nf(Math.round(des.reduce((a, b) => a + b, 0) / des.length))} d` : ""].filter(Boolean).join(" · "); };
    const lista = () => {
      const s = F.get(), ls = filtradas(s), base = A.linhas, todos = [{ v: "", l: "Todos" }];
      $("#aest").querySelectorAll("[data-et]").forEach(x => x.setAttribute("aria-pressed", x.dataset.et === "atrasado" ? !!s.atrasado : !!s.situacao && x.dataset.et === s.situacao));
      $("#areg").querySelectorAll("[data-fo]").forEach(x => x.setAttribute("aria-pressed", s.fornecedor === x.dataset.fo));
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
      $("#an").innerHTML = `${nf(ls.length)} ${ls.length === 1 ? "amostra" : "amostras"}`;
      const linhaTr = l => `<tr data-id="${l.id}" tabindex="0" title="${esc(dica(l))}${l.manual ? `\nMarcado à mão${l.manual.por ? " por " + esc(l.manual.por) : ""}` : ""}"><td><span class="psd-dot ${dot(l)}"></span></td><td>${PSD.fcod(null, l.code)}</td>
            <td class="tabular-nums">${esc(l.sc || "–")}${l.order_id ? ` <a class="text-blue-600" href="/amostras?tab=pedidos&q=${encodeURIComponent(l.code)}" title="Abrir na Compra de amostras">↗</a>` : ""}</td>
            <td class="tabular-nums">${dmy(l.enviada)}</td><td>${tl(l)}</td><td class="whitespace-nowrap tabular-nums">${fobTx(l)}</td>
            <td class="whitespace-nowrap tabular-nums">${desTx(l)}${l.manual ? ` <span class="text-mute" title="Marcado à mão">${ico("pencil", "sm")}</span>` : ""}</td></tr>`;
      $("#alt").innerHTML = `<div class="max-h-[65vh] overflow-y-auto overflow-x-auto rounded-xl border border-line bg-card"><table class="psd-tbl psd-acp w-full border-collapse text-sm">
        <thead class="sticky top-0 z-10 bg-thead"><tr class="border-b border-line"><th><span class="sr-only">Situação</span></th><th>Código</th><th>SC</th><th>Enviada em</th><th>Linha do tempo <span class="font-normal text-mute">(0 a ${nf(ESC)} dias${MAXD > ESC ? "; mais que isso vai até o fim" : ""})</span></th><th>FOB</th><th>Desenho</th></tr></thead>
        <tbody class="divide-y divide-line">${gs.length ? gs.map(g => `<tr class="lote"><td colspan="7">${g[0].fornecedor ? badge(g[0].fornecedor, FORN[g[0].fornecedor] || "slate") : ""} ${esc(rotLote(g[0]))}<span class="mut">${esc(resumo(g))}</span></td></tr>${g.map(linhaTr).join("")}`).join("")
          : '<tr><td colspan="7" class="px-4 py-10 text-center text-mute">Nada encontrado com estes filtros.</td></tr>'}</tbody></table></div>
        <div class="psd-leg mt-3"><span><span class="psd-dot ok"></span> retorno completo</span><span><span class="psd-dot atrasar"></span> aguardando, no prazo</span><span><span class="psd-dot vencida"></span> passou da meta</span>
          <span>Linha do tempo: ▪ envio · <b style="color:var(--chart-1)">●</b> FOB · <b style="color:var(--ok)">●</b> desenho no prazo · <b style="color:var(--pf-red)">●</b> desenho depois da meta · tracejado = esperando até hoje · traço fino = meta</span></div>`;
    };
    /* marcação manual: datas do FOB (e valor) e do desenho; vazio apaga a data */
    const marcar = l => { if (!l) return;
      const d = Object.assign(document.createElement("dialog"), { className: "psd-confirm" });
      const cmp = (rot, nome, tipo, val, attrs = "") => `<label class="flex flex-col gap-1"><span class="text-sm font-semibold text-ink">${rot}</span><input name="${nome}" type="${tipo}" value="${esc(val ?? "")}" ${attrs} class="rounded-lg border border-line bg-card px-3 py-2 text-ink"></label>`;
      d.innerHTML = `<form method="dialog"><div class="c-body"><span class="c-ico">${ico("pencil", "lg")}</span><div class="min-w-0 flex-1"><h3>${esc(l.code)}: retorno do fornecedor</h3>
        <p>${esc(l.lote)}, enviada em ${dmy(l.enviada)}. ${l.antes ? "O FOB já existia antes do acompanhamento: a data do FOB não entra na média." : "O app marca sozinho pela sincronização; marque aqui o que ele não viu."}
        ${l.desenho_em && l.desenho_fonte ? `Data do desenho: ${FONTE[l.desenho_fonte]}.` : ""}</p>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">${cmp("FOB recebido em", "fob_em", "date", l.fob_em)}${cmp("FOB (US$)", "fob_valor", "text", l.fob_valor != null ? String(l.fob_valor).replace(".", ",") : "", 'inputmode="decimal"')}${cmp("Desenho recebido em", "desenho_em", "date", l.desenho_em)}</div>
        ${l.manual ? `<p class="c-note">Última marcação à mão${l.manual.por ? ": " + esc(l.manual.por) + "," : ""} em ${dmy(l.manual.em)}.</p>` : ""}</div></div>
        <div class="c-acts"><button type="button" class="psd-btn" data-r="0">Cancelar</button><button type="submit" class="psd-btn prim">Salvar</button></div></form>`;
      const fim = () => { d.close(); d.remove(); };
      d.addEventListener("click", e => { if (e.target.closest('[data-r="0"]') || e.target === d) fim(); });
      d.addEventListener("cancel", e => { e.preventDefault(); fim(); });
      d.querySelector("form").addEventListener("submit", async e => { e.preventDefault(); const fd = Object.fromEntries(new FormData(e.target));
        const v = String(fd.fob_valor || "").trim();
        try { await put(`/api/envios/acompanhamento/${l.id}`, { ...fd, fob_valor: v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v }); fim(); TW.toast(`${l.code}: retorno salvo.`); await carregar(); } catch (er) { TW.erro(er); } });
      document.body.appendChild(d); d.showModal(); d.querySelector("input").focus();
    };
    await carregar();
  }
  window.PSDACOMP = { view };
})();
