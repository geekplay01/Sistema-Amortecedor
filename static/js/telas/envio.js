/* Tela · Envio de amostra (update 32, maquete maquetes/update32_maquete.html; regras em envios.py e regras_telas.py).
   Topo: estágios (pendente projeto · lote em montagem · enviadas no ano · finalizadas) e as 3 visões:
   · Montar lote (padrão): fornecedor → amostras de amortecedor marcadas → pedidos de até US$ 1.000 (mover item de pedido) → caixas;
     à direita, como na ECO, o que vai sair antes do clique (pasta do mês, 3 planilhas, 3 e-mails editáveis). «Gerar lote» grava na pasta e abre a doca:
     3 rascunhos no Gmail em ordem e, no fim, «Marcar enviadas» (com Desfazer).
   · Lotes do ano: os lotes gerados, com pasta, planilhas, e-mails, refazer (REV seguinte), descartar e desfazer o envio.
   · Todos os envios: a lista de antes (todas as linhas, inclusive as que não entram em lote), com edição e ações em lote.
   · Acompanhamento (update 34): o retorno do fornecedor depois do envio, de telas/acompanhamento.js (PSDACOMP.view). */
(function () {
  const { $, $$, esc, J, post, qs, root, fail, dlg, dmy, dwFill } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, ico } = TW;
  const ST = { pendente_projeto: ["Pendente projeto", "amber"], enviada: ["Amostra enviada", "green"], finalizada: ["Finalizada", "slate"] }, SDL = { direito: "LD", esquerdo: "LE", ambos: "LD/LE" };
  const campo = "rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink outline-none focus:border-blue-500";
  const botao = "rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-semibold text-ink hover:bg-slate-500/10";
  const chip = (attrs, label, on, n, forte = false) => `<button type="button" ${attrs} aria-pressed="${on}" class="psd-chip${forte ? " forte" : ""}">${label}${n != null ? `<span class="n">${nf(n)}</span>` : ""}</button>`;
  const nada = '<span class="text-mute">–</span>';
  const put = (u, b) => J(u, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) });
  const usd = v => "US$ " + nf(v || 0, 2), kg = v => nf(v || 0, 2) + " kg";
  const num = s => { s = String(s ?? "").trim(); if (!s) return 0; if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); const v = parseFloat(s); return isFinite(v) ? v : 0; };
  const dec = v => v ? String(+(+v).toFixed(3)).replace(".", ",") : "";
  const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const PRIMEIRO = n => String(n || "").split(" ")[0];

  async function envioPage() {
    const F = TW.filtros("envio", ["q", "status", "supplier", "vista"]);
    const vista = () => F.get().vista || "montar";
    root.innerHTML = `<div class="psd-eco psd-env flex flex-col gap-5">
      <div id="vest" class="psd-est"></div>
      <div><div id="vseg" class="psd-seg" role="group" aria-label="Visão"></div></div>
      <div id="vbox"></div></div>`;
    let M = null;
    const topo = () => { const r = M.resumo, v = vista();
      $("#vest").innerHTML = `<button type="button" class="amb" data-ir="montar" aria-pressed="${v === "montar"}"><span class="t">Pendente projeto</span><span class="n">${nf(r.pendente)}</span><span class="l">${nf(r.amortecedores)} ${r.amortecedores === 1 ? "amortecedor" : "amortecedores"} para lote</span></button>
        <button type="button" data-ir="lotes" aria-pressed="${v === "lotes"}"><span class="t">Lote em montagem</span><span class="n">${nf(r.em_montagem)}</span><span class="l">gerado, aguardando o envio</span></button>
        <button type="button" data-ir="acomp" aria-pressed="${v === "acomp"}"><span class="t">Enviadas em ${M.ano}</span><span class="n">${nf(r.enviadas)}</span><span class="l">no Acompanhamento</span></button>
        <button type="button" class="fim" data-ir="finalizadas" aria-pressed="${v === "todos" && F.get().status === "finalizada"}"><span class="t">Finalizadas</span><span class="n">${nf(r.finalizadas)}</span><span class="l">todas as linhas</span></button>`;
      $("#vseg").innerHTML = [["montar", "Montar lote"], ["lotes", `Lotes de ${M.ano}`, r.lotes_ano], ["todos", "Todos os envios"], ["acomp", "Acompanhamento"]]
        .map(([k, l, n]) => `<button type="button" data-v="${k}" aria-pressed="${v === k}">${l}${n ? ` <span class="text-xs">${nf(n)}</span>` : ""}</button>`).join(""); };
    const recarregar = async () => { M = await J("/api/envios/montar"); topo(); };
    const ir = async v => { TW.doca({ n: 0 }); fecharDoca(); F.set({ vista: v === "montar" ? "" : v }); topo();
      const box = $("#vbox"); box.innerHTML = PSDTW.carregando("Carregando…");
      try { if (v === "lotes") await lotesView(box); else if (v === "todos") await todosView(box); else if (v === "acomp") await window.PSDACOMP.view(box); else montarView(box); } catch (e) { box.innerHTML = notice(esc(e.message), "red"); } };
    $("#vseg").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b) ir(b.dataset.v); });
    $("#vest").addEventListener("click", e => { const b = e.target.closest("[data-ir]"); if (!b) return;
      if (b.dataset.ir === "finalizadas") { F.set({ status: "finalizada" }); return ir("todos"); }
      ir(b.dataset.ir); });

    /* ===================== Montar lote ===================== */
    let B = null;          /* estado do lote em montagem */
    const novoLote = (forn, base) => {
      const its = {}; M.itens.forEach(i => its[i.sid] = { ...i });
      B = { forn, its, sel: new Set(), caixas: [{ c: M.caixa[0], l: M.caixa[1], a: M.caixa[2], ped: "" }], ano: M.ano, mes: M.mes, parte: "", corpos: {}, id: null, D: null, L: null };
      if (base) {          /* refazer um lote gerado: os mesmos itens, pedidos, caixas e textos */
        const d = base.dados || {}; let fora = 0;
        (d.itens || []).forEach(x => { if (!its[x.sid]) { fora++; return; } Object.assign(its[x.sid], { valor: x.valor, liq: x.liq, bruto: x.bruto, qtd: x.qtd, amostra: x.amostra, marca: x.marca, pedido: x.pedido }); B.sel.add(x.sid); });
        B.caixas = (d.caixas || []).map(c => ({ c: c.c, l: c.l, a: c.a, ped: (c.pedidos || []).join(", ") })); if (!B.caixas.length) B.caixas = [{ c: M.caixa[0], l: M.caixa[1], a: M.caixa[2], ped: "" }];
        Object.assign(B, { ano: base.ano, mes: base.mes, parte: String(base.parte), corpos: d.corpos || {}, id: base.id, moveu: true });
        if (fora) TW.toast(`${fora} amostra(s) do lote já não estão em «Pendente projeto» e ficaram de fora.`, { tom: "aviso" });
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
      box.innerHTML = `<div class="psd-eco-rap">
        <div class="flex min-w-0 flex-col gap-5">
          <section class="psd-eco-card p-5"><h3>Amostras para enviar <span class="psd-eco-desc text-sm">amortecedores recebidos, aguardando o projeto</span></h3>
            <div class="flex flex-wrap gap-2" role="group" aria-label="Fornecedor do lote">${fs.map(f => chip(`data-forn="${esc(f)}"`, esc(f), B.forn === f, cnt(f))).join("")}${sem ? `<span class="psd-eco-dica">${ico("info", "sm")}${nf(sem)} sem fornecedor: aparecem no fim da lista para incluir neste lote</span>` : ""}</div>
            <div id="vitens" class="mt-4"></div></section>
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
        if (t.closest("[data-gerar]")) return gerar();
        if (t.closest("[data-novolote]")) { novoLote(B.forn); montarView(box); return; } };
      box.oninput = e => { const t = e.target;
        if (t.dataset.k) { const it = B.its[t.dataset.sid], k = t.dataset.k; it[k] = ["valor", "liq", "bruto", "qtd"].includes(k) ? (k === "qtd" ? Math.max(1, Math.round(num(t.value))) : num(t.value)) : t.value.trim();
          if (k === "valor" && !B.moveu && B.sel.has(it.sid)) dividir();   /* sem item movido à mão, o valor novo refaz a divisão */
          if (k === "liq") { const b = $(`[data-sid="${it.sid}"][data-k="bruto"]`); if (b) b.placeholder = it.liq ? dec(it.liq + 0.5) : ""; }
          pintarPedidos(); pintarCaixas(true); pintarResumo(); }
        if (t.dataset.cx != null) { B.caixas[+t.dataset.cx][t.dataset.f] = t.dataset.f === "ped" ? t.value : num(t.value); pintarCaixas(true); pintarResumo(); }
        if (t.dataset.corpo) { B.corpos[t.dataset.corpo] = t.value; } };
      box.onchange = e => { const t = e.target;
        if (t.dataset.selsid) { const s = +t.dataset.selsid; t.checked ? B.sel.add(s) : B.sel.delete(s); dividir(); pintarTudo(false); }
        if (t.hasAttribute("data-seltudo")) { const vis = $$("[data-selsid]", box).filter(c => !c.dataset.fora); vis.forEach(c => { c.checked = t.checked; t.checked ? B.sel.add(+c.dataset.selsid) : B.sel.delete(+c.dataset.selsid); }); dividir(); pintarTudo(false); }
        if (t.dataset.mover) { B.moveu = true; B.its[t.dataset.mover].pedido = +t.value; if (B.caixas.length === 1) B.caixas[0].ped = ""; pintarPedidos(); pintarCaixas(); pintarResumo(); }
        if (t.name === "mes" || t.name === "parte" || t.name === "ano") { B[t.name] = t.value; if (t.name !== "parte") B.parte = ""; destino(); } };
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
          <td>${inp(i, "valor")}</td><td>${inp(i, "liq")}</td><td>${inp(i, "bruto")}</td>
          <td><span class="flex flex-col gap-1">${inp(i, "amostra", 'placeholder="cód. amostra"')}${inp(i, "marca", 'placeholder="marca"')}</span></td></tr>`; };
      const todos = meus.length && meus.every(i => B.sel.has(i.sid));
      $("#vitens").innerHTML = !meus.length && !sem.length ? TW.empty(`Nenhum amortecedor da ${esc(B.forn)} em «Pendente projeto».`) : `<div class="psd-eco-tw"><table class="psd-env-tab">
        <thead><tr><th><input type="checkbox" data-seltudo ${todos ? "checked" : ""} aria-label="Marcar todos da ${esc(B.forn)}"></th><th>Código, SC e projeto</th><th>Aplicação</th><th class="text-right">Valor (US$)</th><th class="text-right">Líq. (kg)</th><th class="text-right">Bruto (kg)</th><th>Amostra e marca</th></tr></thead>
        <tbody>${meus.map(linha).join("")}${sem.length ? `<tr class="grp"><td colspan="7">Sem fornecedor: marque para enviar à ${esc(B.forn)}</td></tr>${sem.map(i => linha(i).replace("data-selsid", 'data-fora="1" data-selsid')).join("")}` : ""}</tbody></table></div>
        <p class="m-0 mt-2 text-xs text-mute">Valor e pesos vêm da Compra de amostras (sem peso bruto: líquido + 0,5 kg). A marca entra na informação de exportação; vazio = sem marca.</p>`;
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
      const mail = (m, k) => `<details class="psd-eco-mail psd-env-mail"${k === 0 ? " open" : ""}><summary><span class="k">${k + 1}</span>${esc(m.titulo)}<small>${esc(m.para.map(PRIMEIRO).join(", ") || "sem contato")}</small></summary>
        <div class="psd-eco-mailc mt-2"><span class="k">Para</span><span>${esc(m.para.join(", ") || "–")}</span><span class="k">Cc</span><span>${esc(m.cc.join(", ") || "–")}</span><span class="k">Assunto</span><b>${esc(m.assunto)}</b><span class="k">Anexo</span><span>${esc(m.anexo)}</span></div>
        <textarea data-corpo="${m.chave}" rows="7" spellcheck="${m.chave !== "fornecedor"}" aria-label="Texto do e-mail ${esc(m.titulo)}">${esc(B.corpos[m.chave] || m.corpo)}</textarea></details>`;
      s.innerHTML = `<h3>${B.id ? "Refazer o lote" : "Lote"} ${esc(B.forn)}, ${MESES[B.mes - 1].toLowerCase()} de ${B.ano}${D && D.parte > 1 ? `, parte ${D.parte}` : ""}</h3>
        <p class="m-0 text-sm text-mute">${nf(its.length)} ${its.length === 1 ? "item" : "itens"}, ${nf(P.length)} ${P.length === 1 ? "pedido" : "pedidos"}, ${nf(C.length)} ${C.length === 1 ? "caixa" : "caixas"}, <b class="text-ink tabular-nums">${usd(v)}</b></p>
        <div class="psd-env-mp mt-3"><label><span class="rot">Mês</span><select name="mes">${MESES.map((m, k) => `<option value="${k + 1}" ${k + 1 === +B.mes ? "selected" : ""}>${m}</option>`).join("")}</select></label>
          <label><span class="rot">Ano</span><input name="ano" value="${esc(B.ano)}" inputmode="numeric"></label><label><span class="rot">Parte</span><input name="parte" value="${esc(B.parte || (D ? D.parte : ""))}" inputmode="numeric"></label></div>
        <h3 class="mt">Pasta</h3>${D ? `<div class="psd-eco-cam">${ico("folder", "sm")}<span>${esc(D.pasta)}</span></div>
        ${Object.values(D.nomes).map(n => `<div class="psd-eco-arq"><span class="ex xlsx">XLSX</span><span class="nm">${esc(n.replace(/\.xlsx$/, ""))}</span></div>`).join("")}
        <div class="psd-eco-arq"><span class="ex psd-env-pasta">PASTA</span><span class="nm">Arquivos e PROJETOS<small>criadas vazias</small></span></div>` : `<p class="text-sm text-mute">${ico("loader-circle", "sm psd-gira")} conferindo a pasta…</p>`}
        <h3 class="mt">E-mails <span class="psd-eco-desc text-sm">rascunhos no Gmail, nada é enviado</span></h3>${D ? D.emails.map(mail).join("") : ""}
        <div class="psd-eco-fim mt-4"><div class="psd-eco-bts"><button type="button" class="psd-btn prim" data-gerar ${!its.length || fa.bloqueia.length ? "disabled" : ""}>${ico("file-spreadsheet", "sm")}${B.id ? "Refazer o lote (REV seguinte)" : "Gerar lote"}</button>${B.id ? `<button type="button" class="psd-link text-sm" data-novolote>Começar outro lote</button>` : ""}</div>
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
        B.id = L.id; B.L = L; B.parte = String(L.parte); await recarregar(); M.itens.forEach(i => { if (B.its[i.sid]) B.its[i.sid].lote = i.lote; });
        const D = B.D; if (D) { D.rev = L.rev + 1; } pintarResumo(); doca(L);
      } catch (e) { TW.erro(e); pintarResumo(); }
    }

    /* doca do lote (molde da ECO): 3 rascunhos em ordem, cada um ganha ✓; depois do 3º pergunta se já enviou e marca as amostras como enviadas */
    let docaEl = null;
    function fecharDoca() { if (docaEl) { docaEl.remove(); docaEl = null; document.body.classList.remove("psd-com-doca"); } }
    function doca(L, passo = 1) {
      fecharDoca(); const abertos = new Set();
      const el = docaEl = Object.assign(document.createElement("div"), { className: "psd-doca psd-eco-doca psd-env-doca" }); el.setAttribute("role", "region");
      const nomeM = { frete: "Frete para o " + PRIMEIRO(M.frete.para[0].nome), pedido: "Pedido para a " + PRIMEIRO(M.pedido.para[0].nome), fornecedor: "Fornecedor" };
      const p1 = () => { const prox = L.emails.find(m => !abertos.has(m.chave));
        return `<div class="psd-dn"><span class="psd-drot"><b>Lote ${esc(L.rotulo)} ${L.status === "enviado" ? "enviado" : "gerado"}</b>3 planilhas na pasta, REV.${String(L.rev).padStart(2, "0")}</span></div>
        <div class="psd-dbt"><button type="button" class="psd-btn" data-dpasta>${ico("folder-open", "sm")}Abrir pasta</button>
          ${L.emails.map((m, k) => `<button type="button" class="psd-btn${prox && prox.chave === m.chave ? " prim psd-dprim" : ""}" data-dmail="${m.chave}">${abertos.has(m.chave) ? ico("check", "sm") : ico("mail", "sm")}${k + 1} · ${esc(nomeM[m.chave])}</button>`).join("")}
          ${L.status === "enviado" ? "" : `<button type="button" class="psd-btn" data-dpasso2>Já enviei</button>`}<button type="button" class="psd-btn psd-dlimpa" data-dfecha aria-label="Fechar">${ico("x", "sm")}</button></div>`; };
      const p2 = () => `<div class="psd-dn"><span class="psd-drot"><b>Amostras enviadas?</b>as ${nf(L.resumo.itens)} amostras viram «Amostra enviada» com o EX da ${esc(L.fornecedor)}</span></div>
        <div class="psd-dbt"><label class="psd-env-data"><span class="rot">Data do envio</span><input type="date" data-ddata value="${new Date().toISOString().slice(0, 10)}"></label>
          <button type="button" class="psd-btn psd-dlimpa" data-dfecha>Agora não</button><button type="button" class="psd-btn prim psd-dprim" data-denviada>${ico("check", "sm")}Marcar enviadas</button></div>`;
      const vai = p => { el.innerHTML = p === 2 ? p2() : p1(); el.setAttribute("aria-label", p === 2 ? "Amostras enviadas?" : `Lote ${L.rotulo}`); const f = el.querySelector(".prim"); if (f) f.focus(); };
      el.addEventListener("click", async e => { const b = e.target.closest("button"); if (!b) return;
        if (b.hasAttribute("data-dfecha")) return fecharDoca();
        if (b.hasAttribute("data-dpasta")) return abrirPasta(L.id);
        if (b.hasAttribute("data-dpasso2")) return vai(2);
        if (b.dataset.dmail) { if (B && B.id === L.id && Object.keys(B.corpos).length) { try { L = await put(`/api/envios/lotes/${L.id}/corpos`, { corpos: B.corpos }); } catch (er) { TW.erro(er); } }
          const m = L.emails.find(x => x.chave === b.dataset.dmail); window.open(m.gmail, "_blank", "noopener"); abertos.add(m.chave);
          if (m.chave === "frete") abrirPasta(L.id, true);
          return vai(abertos.size === L.emails.length && L.status !== "enviado" ? 2 : 1); }
        if (b.hasAttribute("data-denviada")) { const d = (el.querySelector("[data-ddata]") || {}).value; fecharDoca(); return enviada(L, false, d); } });
      el.addEventListener("keydown", e => { if (e.key === "Escape") fecharDoca(); });
      document.body.appendChild(el); document.body.classList.add("psd-com-doca"); vai(passo);
      if (L.aviso) TW.toast(L.aviso, { tom: "aviso", titulo: "Atenção" });
    }
    async function abrirPasta(id, quieto) { try { await post(`/api/envios/lotes/${id}/pasta`, {}); } catch (e) { if (!quieto) TW.erro(e); } }
    async function enviada(L, desfazer, data) {
      try { const r = await post(`/api/envios/lotes/${L.id}/enviado`, { desfazer, data });
        if (desfazer) TW.toast(`Lote ${r.rotulo}: as amostras voltaram para «Pendente projeto».`);
        else { const t = TW.toast(`${nf(r.resumo.itens)} amostras do lote ${esc(r.rotulo)} marcadas como enviadas. <button type="button" data-undo class="psd-link">Desfazer</button>`, { html: true, titulo: "Amostras enviadas", ms: 9000 });
          t.querySelector("[data-undo]").onclick = () => { t.remove(); enviada(r, true); }; }
        B = null; await recarregar(); ir(vista());
      } catch (e) { TW.erro(e); } }

    /* ===================== Lotes do ano ===================== */
    let anoLotes = null;
    async function lotesView(box) {
      const d = await J("/api/envios/lotes?" + qs({ ano: anoLotes || M.ano })); anoLotes = d.ano;
      const sit = l => l.status === "enviado" ? badge(`Enviado em ${dmy(l.enviado_em)}`, "green") : badge("Gerado, aguardando o envio", "amber");
      box.innerHTML = `<div class="flex flex-col gap-3"><div class="flex flex-wrap items-center gap-3"><label class="flex items-center gap-2 text-sm"><span class="psd-rot">Ano</span><select data-anolote class="${campo}">${d.anos.map(a => `<option ${a === d.ano ? "selected" : ""}>${a}</option>`).join("")}</select></label>
        <span class="text-sm text-mute">${nf(d.lotes.length)} ${d.lotes.length === 1 ? "lote" : "lotes"}</span></div>
        ${d.lotes.length ? TW.table([{ h: "Lote" }, { h: "Situação" }, { h: "Itens", r: 1 }, { h: "Pedidos", r: 1 }, { h: "Valor", r: 1 }, { h: "REV" }, { h: "Gerado" }, { h: "" }], d.lotes.map(l => [
          `<b>${esc(l.rotulo)}</b>`, sit(l), nf(l.resumo.itens), nf(l.resumo.pedidos), usd(l.resumo.valor), `REV.${String(l.rev).padStart(2, "0")}`, `${dmy(l.gerado_em)}${l.por ? ` <small class="text-xs text-mute">por ${esc(l.por)}</small>` : ""}`,
          `<span class="psd-eco-acoes"><button type="button" class="psd-eco-ib" data-lpasta="${l.id}" title="Abrir a pasta">${ico("folder-open", "sm")}</button>
            ${Object.keys(l.nomes).map(k => `<a class="psd-eco-ib" href="/api/envios/lotes/${l.id}/arquivo/${k}" title="Baixar ${esc(l.nomes[k])}">${ico("download", "sm")}</a>`).join("")}
            <button type="button" class="psd-eco-ib" data-lmail="${l.id}" title="E-mails do lote">${ico("mail", "sm")}</button>
            ${l.status === "gerado" ? `<button type="button" class="psd-eco-ib" data-lrefaz="${l.id}" title="Refazer (REV seguinte)">${ico("pencil", "sm")}</button><button type="button" class="psd-eco-ib" data-ldesc="${l.id}" title="Descartar o lote">${ico("trash-2", "sm")}</button>`
              : `<button type="button" class="psd-eco-ib" data-ldesfaz="${l.id}" title="Desfazer o envio">${ico("rotate-ccw", "sm")}</button>`}</span>`]), { h: "max-h-[65vh]" })
        : TW.empty(`Nenhum lote gerado em ${d.ano}. Monte o primeiro em «Montar lote».`)}</div>`;
      const L = id => d.lotes.find(x => x.id === +id);
      box.onchange = e => { if (e.target.hasAttribute("data-anolote")) { anoLotes = +e.target.value; lotesView(box); } };
      box.oninput = null;
      box.onclick = async e => { const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.lpasta) return abrirPasta(b.dataset.lpasta);
        if (b.dataset.lmail) return doca(L(b.dataset.lmail));
        if (b.dataset.lrefaz) { novoLote(L(b.dataset.lrefaz).fornecedor, L(b.dataset.lrefaz)); F.set({ vista: "" }); topo(); const bx = $("#vbox"); return montarView(bx); }
        if (b.dataset.ldesc) { const l = L(b.dataset.ldesc);
          if (!await TW.confirmar({ titulo: `Descartar o lote ${l.rotulo}?`, texto: "O lote sai da lista do app; as amostras continuam em «Pendente projeto».", nota: "As planilhas que já estão na pasta ficam lá.", botao: "Descartar", perigo: true })) return;
          try { await J(`/api/envios/lotes/${l.id}`, { method: "DELETE" }); TW.toast(`Lote ${l.rotulo} descartado.`); B = null; await recarregar(); lotesView(box); } catch (er) { TW.erro(er); } return; }
        if (b.dataset.ldesfaz) { const l = L(b.dataset.ldesfaz);
          if (!await TW.confirmar({ titulo: `Desfazer o envio do lote ${l.rotulo}?`, texto: `As ${l.resumo.itens} amostras voltam para «Pendente projeto» e saem do Acompanhamento.`, botao: "Desfazer o envio", icone: "rotate-ccw" })) return;
          return enviada(l, true); } };
    }

    /* ===================== Todos os envios (a lista de antes) ===================== */
    async function todosView(box) {
      let pg = 1, rows = [], sums = null, timer;
      const status = () => F.get().status || "abertos";
      box.onclick = box.oninput = box.onchange = null;
      box.innerHTML = `<div class="flex flex-col gap-5">
        <div id="eg" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"></div>
        <div id="eq" class="flex flex-wrap items-center gap-2"></div>
        <form id="ef" class="flex flex-wrap items-center gap-2" autocomplete="off"></form>
        <div id="emeta" class="flex flex-wrap items-center justify-between gap-3 text-sm text-mute"></div>
        <div id="et"></div><div id="ep" class="flex items-center justify-center gap-3 text-sm text-mute"></div></div>`;
      const desenharFiltros = () => { const f = F.get(), sup = sums ? sums.suppliers : [];
        $("#ef").innerHTML = `<input name="q" type="search" value="${esc(f.q || "")}" placeholder="Buscar código, aplicação, SC, EX, rastreio…" class="${campo} min-w-[16rem] flex-1">` +
          `<select name="supplier" class="${campo} max-w-[14rem]" title="Fornecedor"><option value="">Todos os fornecedores</option>${sup.map(s => `<option value="${esc(s.supplier)}" ${f.supplier === s.supplier ? "selected" : ""}>${esc(s.supplier)}</option>`).join("")}<option value="sem" ${f.supplier === "sem" ? "selected" : ""}>Sem fornecedor</option></select>` +
          `<button type="button" id="eclr" class="${botao} py-2">Limpar filtros</button><button type="button" id="enew" class="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700">+ Novo envio</button>`; };
      const desenharTopo = () => { const s = sums, f = F.get(), st = status();
        $("#eg").innerHTML = [...s.suppliers, s.other].filter(x => x.supplier || x.pendente_projeto || x.enviada).map(x => { const k = x.supplier || "sem", on = f.supplier === k;
          return `<div role="button" tabindex="0" data-sup="${esc(k)}" aria-pressed="${on}" class="cursor-pointer rounded-2xl border bg-card p-4 shadow-sm ${on ? "border-blue-500" : "border-line hover:bg-slate-500/10"}">
            <div class="flex items-center justify-between gap-2"><b class="text-ink">${esc(x.supplier || "Sem fornecedor")}</b>${x.ex ? `<code class="text-xs text-mute">${esc(x.ex)}</code>` : ""}</div>
            <div class="mt-3 flex flex-wrap gap-1.5">${badge(nf(x.pendente_projeto) + " pendente projeto", x.pendente_projeto ? "amber" : "slate")}${badge(nf(x.enviada) + " enviada" + (x.enviada === 1 ? "" : "s"), x.enviada ? "green" : "slate")}${badge(nf(x.finalizada) + " finalizada" + (x.finalizada === 1 ? "" : "s"), "slate")}</div></div>`; }).join("");
        $("#eq").innerHTML = `<span class="mr-1 psd-rot">Status</span>` + [["abertos", "Em aberto", s.pendente_projeto + s.enviada], ["pendente_projeto", "Pendente projeto", s.pendente_projeto, true], ["enviada", "Amostra enviada", s.enviada], ["finalizada", "Finalizadas", s.finalizada], ["todos", "Todos", s.pendente_projeto + s.enviada + s.finalizada]]
          .map(([k, l, n, forte]) => chip(`data-st="${k}"`, l, st === k, n, forte)).join(""); };
      const selecionados = () => $$(".esel", box).filter(c => c.checked).map(c => +c.value);
      let paginas = 1;
      const limpar = () => { $$(".esel", box).forEach(c => c.checked = false); barra(); };
      const barra = () => { const n = selecionados().length, tot = $$(".esel", box).length, t = $("#esetopo");
        $$(".esel", box).forEach(c => { const tr = c.closest("tr"); if (tr) tr.classList.toggle("psd-marcada", c.checked); });
        if (t) { t.innerHTML = tot ? TW.seltopo({ n, total: tot, rotulo: paginas > 1 ? "Selecionar todos desta página" : "Selecionar todos", resumo: `${nf(tot)} ${tot === 1 ? "envio" : "envios"}${paginas > 1 ? " nesta página" : ""}` }) : ""; TW.meio(t); }
        TW.doca({ n, botoes: `<button type="button" class="psd-btn prim psd-dprim" data-ea="send">${TW.ico("send", "sm")}<span>Marcar como enviada…</span></button><button type="button" class="psd-btn" data-ea="finalizada">Finalizar</button><button type="button" class="psd-btn" data-ea="pendente_projeto">Voltar p/ pendente projeto</button>`,
          aoClicar: e => { const b = e.target.closest("[data-ea]"); if (b) acaoLote(b.dataset.ea); }, aoLimpar: limpar }); };
      const carregar = async () => {
        const f = F.get();
        $("#et").innerHTML = PSDTW.carregando("Carregando envios…"); $("#ep").innerHTML = ""; barra();
        try {
          const q_ = { ...f }; delete q_.vista;
          const d = await J("/api/shipments?" + qs({ ...q_, status: status(), page: pg })), pages = Math.max(1, Math.ceil(d.total / d.size)), novo = !sums; sums = d.summary; rows = d.rows; paginas = pages;
          desenharTopo(); if (novo) desenharFiltros();
          const n = Object.keys(q_).filter(k => !(k === "status" && q_[k] === "abertos")).length;
          $("#emeta").innerHTML = `<span><b class="text-ink">${nf(d.total)}</b> envio(s)${n ? `, ${n} filtro(s) ativo(s)` : ""}</span>
            <a class="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700" href="/api/export/envio.xlsx?${new URLSearchParams({ ...q_, status: status() })}">${PSDTW.ico("download", "sm")} Baixar Excel</a>`;
          $("#et").innerHTML = '<div id="esetopo"></div>' + TW.table([{ h: "" }, { h: "Código" }, { h: "Aplicação", nw: false }, { h: "Lado" }, { h: "Fornecedor" }, { h: "EX" }, { h: "SC" }, { h: "Recebida" }, { h: "Status" }, { h: "Enviada em" }, { h: "Rastreio" }, { h: "Projeto PERFECT" }, { h: "" }], d.rows.map(r => {
            const code = r.product_id ? `${PSD.fcod(r.product_id, r.perfect_code)}` : r.rd ? PSD.fcodrd(r.rd, r.perfect_code) : PSD.fcod(null, r.perfect_code);
            const s = ST[r.status] || [r.status, "slate"];
            return [`<input type="checkbox" class="esel" value="${r.id}">`, code, `<span class="block max-w-[20rem] truncate" title="${esc(r.application || r.description || "")}">${esc(r.application || r.description || "")}</span>`, r.side ? badge(SDL[r.side], "slate") : nada,
              esc(r.supplier || "–"), r.ex_code ? `<code class="text-xs">${esc(r.ex_code)}</code>` : nada,
              `${esc(r.sc_number || "–")}${r.order_id ? ` <a class="text-blue-600" href="/amostras?tab=pedidos&q=${encodeURIComponent(r.perfect_code)}" title="Ver o pedido na Compra de amostras">↗</a>` : ""}`,
              esc(r.received_at ? dmy(r.received_at) : "–"), badge(s[0], s[1]), esc(r.shipped_at ? dmy(r.shipped_at) : "–"), esc(r.tracking || "–"), `<span data-dw="${esc(r.perfect_code)}" data-dwk="projeto"></span>`,
              `<button type="button" class="${botao}" data-ee="${r.id}">Editar</button>`]; }), { h: "max-h-[65vh]" });
          $("#ep").innerHTML = pages > 1 ? `<button type="button" data-p="${pg - 1}" class="${botao}" ${pg < 2 ? "disabled" : ""}>‹</button> Página ${pg} de ${pages} <button type="button" data-p="${pg + 1}" class="${botao}" ${pg >= pages ? "disabled" : ""}>›</button>` : "";
          barra(); dwFill($("#et"));
        } catch (e) { $("#et").innerHTML = notice(esc(e.message), "red"); }
      };
      const aplicar = (logo = false) => { pg = 1; if (sums) desenharTopo(); clearTimeout(timer); timer = setTimeout(carregar, logo ? 0 : 300); };
      const dialog = (title, body, onok, okLabel = "Salvar") => { dlg.innerHTML = `<div class="dh"><div><h2>${title}</h2></div><div><button class="btn ghost" data-close>Fechar</button></div></div><div class="fgrid">${body}</div><p id="dmsg" class="imp-msg"></p><div class="acts"><button class="btn" id="dok">${okLabel}</button><button class="btn ghost" data-close>Cancelar</button></div>`;
        $("#dok").onclick = async () => { try { await onok(); dlg.close(); carregar(); recarregar(); } catch (e) { $("#dmsg").textContent = e.message; $("#dmsg").className = "imp-msg err"; } }; dlg.showModal(); };
      const supSel = (name, cur) => `<select name="${name}" id="${name}"><option value="">—</option>${sums.suppliers.map(s => `<option value="${esc(s.supplier)}" ${s.supplier === cur ? "selected" : ""}>${esc(s.supplier)} (${esc(s.ex)})</option>`).join("")}</select>`;
      const val = n => ($("#" + n) || {}).value;
      const editar = r => { const s = ST[r.status] || [r.status];
        dlg.innerHTML = `<div class="dh"><div><h2>${esc(r.perfect_code)} <span class="badge">${esc(s[0])}</span></h2><p>${esc(r.description || "")}</p></div><div><button class="btn ghost" data-close>Fechar</button></div></div>
          <div class="fgrid"><label>Status<select id="es">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${k === r.status ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label><label>Fornecedor (define o EX)${supSel("ef2", r.supplier)}</label><label>Nº da SC<input id="esc" value="${esc(r.sc_number || "")}"></label>
          <label>Aplicação<input id="eap" value="${esc(r.application || "")}"></label><label>Lado<select id="esd"><option value="">—</option>${Object.entries({ direito: "Direito (LD)", esquerdo: "Esquerdo (LE)", ambos: "Ambos (LD/LE)" }).map(([k, l]) => `<option value="${k}" ${r.side === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <label>Comprada em<input type="date" id="ebo" value="${esc(r.bought_at || "")}"></label><label>Recebida em<input type="date" id="ere" value="${esc(r.received_at || "")}"></label><label>Enviada em<input type="date" id="esh" value="${esc(r.shipped_at || "")}"></label>
          <label>Rastreio<input id="etr" value="${esc(r.tracking || "")}"></label><label>Observações<input id="eno" value="${esc(r.notes || "")}"></label></div>${r.ex_code ? `<p class="muted">EX atual: <code>${esc(r.ex_code)}</code></p>` : ""}<p id="dmsg" class="imp-msg"></p>
          <div class="acts"><button class="btn" id="dok">Salvar</button><button class="btn ghost" id="ddel">Excluir</button><button class="btn ghost" data-close>Cancelar</button></div>`;
        $("#dok").onclick = async () => { try { await put("/api/shipments/" + r.id, { status: val("es"), supplier: val("ef2"), sc_number: val("esc"), application: val("eap"), side: val("esd"), bought_at: val("ebo"), received_at: val("ere"), shipped_at: val("esh"), tracking: val("etr"), notes: val("eno") }); dlg.close(); carregar(); recarregar(); } catch (er) { $("#dmsg").textContent = er.message; } };
        $("#ddel").onclick = async () => { const nome = [r.perfect_code, r.supplier, r.sc_number && "SC " + r.sc_number].filter(Boolean).join(", ");
          if (!await PSDTW.confirmar({ titulo: "Excluir este envio?", texto: nome, nota: "Não dá para desfazer: o envio sai do controle (a amostra e o desenvolvimento continuam).", botao: "Excluir", perigo: true })) return;
          try { await J("/api/shipments/" + r.id, { method: "DELETE" }); PSDTW.toast(`Envio ${nome} excluído.`); dlg.close(); carregar(); recarregar(); } catch (er) { PSDTW.erro(er); } }; dlg.showModal(); };
      $("#ef").addEventListener("input", e => { const n = e.target.name; if (!n) return; F.set({ [n]: e.target.value }); aplicar(e.target.tagName === "SELECT"); });
      $("#ef").addEventListener("submit", e => e.preventDefault());
      $("#ef").addEventListener("click", e => {
        if (e.target.id === "eclr") { F.clear(); F.set({ vista: "todos" }); desenharFiltros(); aplicar(true); }
        if (e.target.id === "enew") dialog("Novo envio de amostra", `<label>Código PERFECT<input id="nc" placeholder="ex.: AMD0170 ou 1BP31901AB"></label><label>Fornecedor${supSel("nf")}</label><label>Nº da SC<input id="nsc"></label><label>Aplicação<input id="nap"></label><label>Observações<input id="nno"></label>`,
          () => post("/api/shipments", { perfect_code: val("nc"), supplier: val("nf"), sc_number: val("nsc"), application: val("nap"), notes: val("nno") }));
      });
      $("#eq").addEventListener("click", e => { const b = e.target.closest("[data-st]"); if (!b) return; F.set({ status: b.dataset.st === "abertos" || b.dataset.st === status() ? "" : b.dataset.st }); topo(); aplicar(true); });
      $("#eg").addEventListener("click", e => { const c = e.target.closest("[data-sup]"); if (c) { F.toggle("supplier", c.dataset.sup); desenharFiltros(); aplicar(true); } });
      $("#eg").addEventListener("keydown", e => { const c = e.target.closest("[data-sup]"); if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); c.click(); } });
      $("#ep").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b && !b.disabled) { pg = +b.dataset.p; carregar(); scrollTo(0, 0); } });
      $("#et").addEventListener("change", e => { if (e.target.hasAttribute("data-seltudo")) { const cs = $$(".esel", box), todos = cs.every(c => c.checked); cs.forEach(c => c.checked = !todos); } if (e.target.matches("[data-seltudo],.esel")) barra(); });
      $("#et").addEventListener("click", e => { const b = e.target.closest("[data-ee]"); if (b) editar(rows.find(x => x.id === +b.dataset.ee)); });
      const acaoLote = async a => { const ids = selecionados();
        if (a === "send") { const first = rows.find(r => r.id === ids[0]);
          return dialog(`Marcar ${ids.length} amostra(s) como enviada(s)`, `<label>Fornecedor (define o EX)${supSel("sf", first && first.supplier)}</label><label>Data do envio<input type="date" id="sd" value="${new Date().toISOString().slice(0, 10)}"></label><label>Rastreio / documento<input id="st" placeholder="opcional"></label><label>Observações<input id="sn" placeholder="opcional"></label>`,
            () => post("/api/shipments/send", { ids, supplier: val("sf"), date: val("sd"), tracking: val("st"), notes: val("sn") }), "Marcar como enviada"); }
        const acao = a === "finalizada" ? "Finalizar" : "Voltar para pendente projeto";
        if (!await PSDTW.confirmar({ titulo: `${acao}?`, texto: `${ids.length} envio(s) selecionado(s).`, nota: "Dá para desfazer mudando o status de novo.", botao: acao, icone: "send" })) return;
        try { await post("/api/shipments/status", { ids, status: a }); PSDTW.toast(`${ids.length} envio(s): ${a === "finalizada" ? "finalizado(s)" : "de volta para pendente projeto"}.`); carregar(); recarregar(); } catch (er) { PSDTW.erro(er); } };
      desenharFiltros(); await carregar();
    }

    await recarregar(); await ir(vista());
  }
  PSD.tela("envio", () => envioPage().catch(fail));
})();
