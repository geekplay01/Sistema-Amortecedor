/* Tela · Acompanhamento dos envios (update 32, molde do Lead time de Pedidos em aberto; regras em envios.acompanhamento e regras_telas.py).
   Faixa de números, esteira de etapas clicável (filtra a lista) com o tempo típico entre as etapas, etapas por fornecedor (mediana e p25–p75)
   e a lista das amostras enviadas desde 2026: bolinha da situação, barra (dias desde o envio ÷ meta da etapa), dias, FOB e desenho.
   Clicar na linha abre a marcação manual (datas do FOB e do desenho). Filtros na URL; Excel com os mesmos filtros. */
(function () {
  const { $, esc, J, root, fail, dmy } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, ico } = TW;
  const FORN = { "ZS": "blue", "E-WIN": "green", "XGM": "violet" };
  const SIT = { fob: "Aguardando FOB", desenho: "Pendente desenho fornecedor", completo: "Retorno completo", antes: "Antes do acompanhamento" };
  const put = (u, b) => J(u, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) });
  const dd = v => v == null ? "–" : nf(v, 0) + " d";
  const dm = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "";

  async function pagina() {
    const F = TW.filtros("acompanhamento-envios", ["q", "fornecedor", "situacao", "lote", "atrasado"]);
    root.innerHTML = `<div class="flex flex-col gap-5"><div id="ab">${PSDTW.carregando("Carregando o acompanhamento…")}</div></div>`;
    let A;
    const carregar = async () => { A = await J("/api/envios/acompanhamento"); desenhar(); };
    const desenhar = () => {
      const M = A.metas, G = A.geral, c = A.contagem, at = A.atrasados;
      if (!A.linhas.length) { $("#ab").innerHTML = TW.empty("Nenhuma amostra de amortecedor enviada desde 2026 ainda. Ao marcar um lote como enviado em <a class=\"text-blue-600\" href=\"/envio\">Envio de amostra</a>, as amostras aparecem aqui."); return; }
      const rg = s => s && s.mediana != null ? `<b>${nf(s.mediana, 0)}</b> <span class="rng">${nf(s.p25, 0)}–${nf(s.p75, 0)}</span>` : "–";
      const tip = (s, txt) => s.mediana == null ? "sem medida ainda" : `típico ${dd(s.mediana)} ${txt}`;
      const st = (k, l, n, sub, cls = "") => `<div class="st ${cls}" data-et="${k}" role="button" tabindex="0"><small>${l}</small><b>${nf(n)}</b><span>${sub}</span></div>`;
      $("#ab").innerHTML = TW.card(`Retorno do fornecedor <span class="ml-2 text-sm font-normal text-mute">meta ${nf(M.fob)} dias para o FOB e ${nf(M.desenho)} dias para o desenho, contados do envio</span>`, `<div class="flex flex-col gap-5">
          ${A.desde ? "" : TW.notice("O app passa a fotografar o Desenvolvimento a cada sincronização a partir de hoje: os tempos aparecem quando os primeiros FOBs chegarem.", "blue")}
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            ${TW.kpi("Envio → FOB (mediano)", dd(G.fob.mediana), `meta ${M.fob} d · ${nf(G.fob.n)} ${G.fob.n === 1 ? "amostra medida" : "amostras medidas"}`, G.fob.mediana != null && G.fob.mediana > M.fob ? "red" : "blue")}
            ${TW.kpi("FOB → desenho (mediano)", dd(G.fob_desenho.mediana), `depois do preço · ${nf(G.fob_desenho.n)} ${G.fob_desenho.n === 1 ? "amostra" : "amostras"}`, "slate")}
            ${TW.kpi("Envio → retorno completo", dd(G.total.mediana), `mediana · p90 ${dd(G.total.p90)}`, "green")}
            ${TW.kpi("Passaram da meta", nf(at.total), `cobrar o fornecedor · ${nf(at.fob)} sem FOB, ${nf(at.desenho)} sem desenho`, at.total ? "red" : "green")}</div>
          <div class="flowx" id="afx">${st("fob", "1 · Aguardando FOB", c.fob, tip(G.fob, "até o preço"))}<i class="cn"><em>preço</em></i>${st("desenho", "2 · Pendente desenho fornecedor", c.desenho, tip(G.fob_desenho, "do preço ao desenho"))}<i class="cn"><em>desenho</em></i>${st("completo", "3 · Retorno completo", c.completo, tip(G.total, "do envio ao desenho"))}
            <span class="psd-acp-gap"></span>${st("atrasado", "Passaram da meta", at.total, "cobrar o fornecedor", "warn psd-acp-warn")}<span class="psd-acp-gap"></span>${st("antes", "Antes do acompanhamento", c.antes, "FOB já existia, fora das médias", "psd-acp-cinza")}</div></div>`)
        + TW.card(`Etapas por fornecedor <span class="ml-2 text-sm font-normal text-mute">dias: mediana e faixa p25–p75</span>`, TW.table([{ h: "Fornecedor" }, { h: "Envio → FOB", r: 1 }, { h: "FOB → desenho", r: 1 }, { h: "Total", r: 1 }, { h: "p90 total", r: 1 }, { h: "FOB dentro da meta", r: 1 }, { h: "Amostras medidas", r: 1 }],
            [...A.por_fornecedor.map(f => ({ ...f, rot: TW.badge(f.fornecedor, FORN[f.fornecedor] || "slate") })), { ...G, rot: "<b>Geral</b>" }].map(f => [f.rot, rg(f.fob), rg(f.fob_desenho), rg(f.total), f.total.p90 == null ? "–" : nf(f.total.p90, 0),
              f.na_meta == null ? "–" : badge(nf(f.na_meta) + "%", f.na_meta >= 70 ? "green" : f.na_meta >= 40 ? "amber" : "red"), nf(f.amostras)]), { h: "max-h-[40vh]" }))
        + TW.card("Amostras enviadas", `<div id="afb" class="mb-4"></div><div id="alt"></div>`, `<span id="an" class="text-sm text-mute"></span>`);
      TW.ligarBarra($("#afb"), { set: (k, v) => { F.set({ [k]: v }); lista(); }, busca: t => { F.set({ q: t }); lista(); }, limpar: () => { F.clear(); lista(); } });
      const fx = $("#afx"), alvo = e => e.target.closest(".st[data-et]");
      fx.onclick = e => { const s = alvo(e); if (!s) return; if (s.dataset.et === "atrasado") F.toggle("atrasado", "1"); else { F.set({ atrasado: "" }); F.toggle("situacao", s.dataset.et); } lista(); };
      fx.onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && alvo(e)) { e.preventDefault(); alvo(e).click(); } };
      $("#alt").onclick = e => { const tr = e.target.closest("tr[data-id]"); if (tr && !e.target.closest("a")) marcar(A.linhas.find(l => l.id === +tr.dataset.id)); };
      $("#alt").onkeydown = e => { const tr = e.target.closest("tr[data-id]"); if (tr && e.key === "Enter") marcar(A.linhas.find(l => l.id === +tr.dataset.id)); };
      lista();
    };
    const filtradas = s => A.linhas.filter(l => (!s.fornecedor || l.fornecedor === s.fornecedor) && (!s.situacao || l.situacao === s.situacao) && (!s.lote || l.lote === s.lote) && (!s.atrasado || l.atrasado)
      && (s.q || "").split(/\s+/).filter(Boolean).every(t => `${l.code} ${l.sc} ${l.lote} ${l.aplicacao}`.toUpperCase().includes(t.toUpperCase())))
      .sort((a, b) => (b.atrasado - a.atrasado) || (ORD[a.situacao] - ORD[b.situacao]) || ((b.dias ?? 0) - (a.dias ?? 0)));   /* passaram da meta primeiro, depois as que aguardam, as completas e as de antes */
    const ORD = { fob: 0, desenho: 1, completo: 2, antes: 3 };
    const lote = l => l.fornecedor && l.lote.startsWith(l.fornecedor + ", ") ? l.lote.slice(l.fornecedor.length + 2) : l.lote.replace(/^Sem fornecedor, /, "");
    const conta = (k, ls) => { const o = {}; ls.forEach(l => { const v = l[k] || ""; o[v] = (o[v] || 0) + 1; }); return o; };
    const situ = l => l.situacao === "completo" ? "ok" : l.situacao === "antes" ? "parado" : l.atrasado ? "vencida" : "atrasar";
    const dica = l => l.situacao === "completo" ? "Retorno completo" : l.situacao === "antes" ? "Retorno antes do acompanhamento: fora das médias"
      : l.atrasado ? `Passou da meta ${l.situacao === "fob" ? "do FOB" : "do desenho"}: cobrar o fornecedor` : `${SIT[l.situacao]}: ${nf(l.dias)} de ${nf(l.meta)} dias`;
    const fobTx = l => l.fob_em || l.antes ? `${l.fob_valor != null ? "US$ " + nf(l.fob_valor, 2) : "FOB"} · ${l.antes ? "antes" : `${dm(l.fob_em)} (${nf(l.fob_dias)} d)`}`
      : `<span class="${l.atrasado ? "font-semibold text-red-600" : "font-semibold text-amber-700"}">aguardando</span>`;
    const desTx = l => l.desenho_em ? (l.antes ? "recebido" : `${dm(l.desenho_em)} (${nf(l.desenho_dias)} d)`) : l.situacao === "fob" ? '<span class="text-mute">–</span>' : `<span class="${l.atrasado ? "font-semibold text-red-600" : "font-semibold text-amber-700"}">aguardando</span>`;
    const lista = () => {
      const s = F.get(), ls = filtradas(s), base = A.linhas, todos = [{ v: "", l: "Todos" }];
      $("#afx").querySelectorAll(".st").forEach(x => x.classList.toggle("on", x.dataset.et === "atrasado" ? !!s.atrasado : !!s.situacao && x.dataset.et === s.situacao));
      const cf = conta("fornecedor", base), cs = conta("situacao", base), cl = conta("lote", base);
      TW.pintarBarra($("#afb"), {
        busca: { valor: s.q, ph: "Código, SC ou lote…" },
        principais: [{ k: "fornecedor", rotulo: "Fornecedor", tipo: "lista", atual: s.fornecedor || "", opcoes: [...todos, ...Object.entries(cf).map(([v, n]) => ({ v, l: v || "Sem fornecedor", n }))] },
                     { k: "situacao", rotulo: "Etapa", tipo: "lista", atual: s.situacao || "", opcoes: [...todos, ...Object.keys(SIT).map(v => ({ v, l: SIT[v], n: cs[v] || 0 }))] },
                     { k: "lote", rotulo: "Lote", tipo: "lista", atual: s.lote || "", opcoes: [...todos, ...Object.entries(cl).map(([v, n]) => ({ v, l: v, n }))] }],
        atalhos: [{ k: "atrasado", v: "1", l: "Passaram da meta", n: A.atrasados.total, on: !!s.atrasado, forte: true }],
        etiquetas: TW.etiquetas(s, { fornecedor: "Fornecedor", situacao: "Etapa", lote: "Lote", atrasado: "Passaram da meta", q: "Busca" }, (k, v) => k === "situacao" ? SIT[v] : k === "atrasado" ? "sim" : v),
        acoes: TW.botao("Baixar Excel", { href: "/api/export/acompanhamento-envios.xlsx?" + new URLSearchParams(Object.fromEntries(Object.entries(s).filter(x => x[1]))), icone: "download" })
      });
      $("#an").innerHTML = `${nf(ls.length)} ${ls.length === 1 ? "amostra" : "amostras"} <span class="psd-dot ok"></span> retorno completo <span class="psd-dot atrasar"></span> aguardando, no prazo <span class="psd-dot vencida"></span> passou da meta <span class="psd-dot parado"></span> antes do acompanhamento`;
      $("#alt").innerHTML = `<div class="max-h-[60vh] overflow-y-auto overflow-x-auto rounded-xl border border-line bg-card"><table class="psd-tbl psd-pvt psd-acp w-full border-collapse text-sm">
        <thead class="sticky top-0 z-10 bg-thead"><tr class="border-b border-line"><th title="Situação">${ico("clock", "sm")}</th><th>Código</th><th>Fornecedor</th><th>Lote</th><th>SC</th><th>Enviada em</th><th></th><th class="text-right">Dias / meta</th><th>FOB</th><th>Desenho</th></tr></thead>
        <tbody class="divide-y divide-line">${ls.length ? ls.map(l => { const sit = situ(l), pct = l.meta ? Math.min(100, 100 * l.dias / l.meta) : 100;
          return `<tr data-id="${l.id}" tabindex="0" title="${esc(dica(l))}${l.manual ? `\nMarcado à mão${l.manual.por ? " por " + esc(l.manual.por) : ""}` : ""}"><td><span class="psd-dot ${sit}"></span></td><td>${PSD.fcod(null, l.code)}</td>
            <td>${l.fornecedor ? badge(l.fornecedor, FORN[l.fornecedor] || "slate") : '<span class="text-mute" title="Sem fornecedor">–</span>'}</td><td class="whitespace-nowrap" title="${esc(l.lote)}">${esc(lote(l))}</td>
            <td class="tabular-nums">${esc(l.sc || "–")}${l.order_id ? ` <a class="text-blue-600" href="/amostras?tab=pedidos&q=${encodeURIComponent(l.code)}" title="Abrir na Compra de amostras">↗</a>` : ""}</td>
            <td class="tabular-nums">${dmy(l.enviada)}</td><td><span class="psd-pvbar"><i class="${sit}" style="width:${pct}%"></i></span></td>
            <td class="whitespace-nowrap text-right tabular-nums"><b>${nf(l.dias)}</b> <span class="text-mute">/ ${l.meta ? nf(l.meta) : "–"}</span></td>
            <td class="tabular-nums">${fobTx(l)}</td><td class="tabular-nums">${desTx(l)}${l.manual ? ` <span class="text-mute" title="Marcado à mão">${ico("pencil", "sm")}</span>` : ""}</td></tr>`; }).join("")
          : '<tr><td colspan="10" class="px-4 py-10 text-center text-mute">Nada encontrado com estes filtros.</td></tr>'}</tbody></table></div>`;
    };
    /* marcação manual: datas do FOB (e valor) e do desenho; vazio apaga a data */
    const marcar = l => { if (!l) return;
      const d = Object.assign(document.createElement("dialog"), { className: "psd-confirm" });
      const cmp = (rot, nome, tipo, val, attrs = "") => `<label class="flex flex-col gap-1"><span class="text-sm font-semibold text-ink">${rot}</span><input name="${nome}" type="${tipo}" value="${esc(val ?? "")}" ${attrs} class="rounded-lg border border-line bg-card px-3 py-2 text-ink"></label>`;
      d.innerHTML = `<form method="dialog"><div class="c-body"><span class="c-ico">${ico("pencil", "lg")}</span><div class="min-w-0 flex-1"><h3>${esc(l.code)}: retorno do fornecedor</h3>
        <p>${esc(l.lote)}, enviada em ${dmy(l.enviada)}. ${l.antes ? "Retorno antes do acompanhamento: a data marcada não entra nas médias." : "O app marca sozinho pela sincronização; marque aqui o que ele não viu."}</p>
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
    try { await carregar(); } catch (e) { $("#ab").innerHTML = notice(esc(e.message), "red"); }
  }
  PSD.tela("acompanhamento-envios", () => pagina().catch(fail));
})();
