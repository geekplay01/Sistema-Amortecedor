/* Envio de amostra › aba «Acompanhamento» (update 38, maquetes update38_maquete.html e update38b_maquete.html; regras em envios.acompanhamento e regras_telas.py).
   Uma pergunta por bloco: em que etapa estão (estágios que filtram a lista) → quanto cada fornecedor demora (barras da média até o FOB e até o desenho,
   PSDTW.retornoBarras) → está melhorando (gráfico por mês de envio) → qual amostra cobrar (lista por lote, com a faixa dias ÷ meta
   igual à de Pedidos em Aberto e de onde veio cada data; e-mail abre no Gmail). Clicar na linha abre a marcação manual. Update 49: os dias contam da chegada na China e o ano é o da barra da tela. Filtros na URL (a busca é «aq»: «q» é a da tela); Excel com os mesmos filtros. Desenhada por envio.js. */
(function () {
  const { $, esc, J, dmy } = PSD;
  const TW = window.PSDTW, { nf, badge, notice, ico } = TW;
  const FORN = { "ZS": "blue", "E-WIN": "green", "XGM": "violet" };
  const SIT = { fob: "Aguardando FOB", desenho: "Aguardando desenho", completo: "Retorno completo" };
  const FONTE = { email: ["mail", "e-mail"], g: ["folder", "pasta G:"], servidor: ["database", "servidor"], manual: ["pencil", "à mão"], foto: ["refresh-cw", "app"] };
  const FONTE_L = { email: "e-mail do fornecedor (abre no Gmail)", g: "pasta do item no G:", servidor: "aprovação no servidor", manual: "marcada à mão", foto: "sincronização do app" };
  const ORD = { fob: 0, desenho: 1, completo: 2 };
  const SER = { "ZS": "var(--chart-1)", "E-WIN": "var(--chart-6)", "XGM": "var(--chart-5)" };          /* cor de cada fornecedor no gráfico por mês (a mesma do selo) */
  const MESC = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const MESL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const ESCF = 120;         /* faixa da lista: 0 a 120 dias, traço na meta (como a de Pedidos em Aberto) */
  const put = (u, b) => J(u, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) });
  const dm = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "";
  const fechados = new Set();          /* lotes recolhidos (só enquanto a tela está aberta) */

  async function view(box, F, ano) {
    box.innerHTML = TW.carregando("Carregando o acompanhamento…");
    let A, medida = "desenho";
    const escondidos = new Set();          /* fornecedores escondidos no gráfico por mês (clique na legenda) */
    const carregar = async () => { A = await J("/api/envios/acompanhamento?ano=" + ano); if (box.isConnected) desenhar(); };
    const sit = l => l.situacao === "completo" ? "ok" : l.atrasado ? "vencida" : "atrasar";
    const diasL = l => l.situacao === "completo" ? l.desenho_dias : l.dias;          /* completo: chegada → desenho; aguardando: chegada → hoje; a caminho: sem conta */
    /* gráfico «Retorno por mês de envio»: uma linha por fornecedor com a média de dias de cada mês de envio (só amostras com a data já recebida),
       meta tracejada, frase com o 1º e o último lote; passar o mouse no ponto mostra o lote */
    const tendencia = () => {
      const k = medida === "fob" ? "fob_dias" : "desenho_dias", meta = A.metas[medida], g = {};
      A.linhas.forEach(l => { if (l[k] == null || !l.fornecedor || !l.enviada || l.ano !== A.ano) return;
        const i = +l.enviada.slice(0, 4) * 12 + +l.enviada.slice(5, 7) - 1, o = g[l.fornecedor] = g[l.fornecedor] || {}; (o[i] = o[i] || []).push(l[k]); });
      const ser = Object.keys(g).sort().map(f => ({ f, p: Object.entries(g[f]).map(([i, v]) => ({ i: +i, v: Math.round(v.reduce((a, b) => a + b, 0) / v.length), n: v.length })).sort((a, b) => a.i - b.i) }));
      $("#atrl").innerHTML = ser.map(s => `<button type="button" data-sf="${esc(s.f)}" aria-pressed="${!escondidos.has(s.f)}"><i style="background:${SER[s.f] || "var(--chart-7)"}"></i>${esc(s.f)}</button>`).join("");
      if (!ser.length) { $("#atri").innerHTML = ""; $("#atr").innerHTML = TW.empty(`Nenhuma amostra com a data ${medida === "fob" ? "do FOB" : "do desenho"} ainda.`); return; }
      const all = ser.flatMap(s => s.p), i0 = Math.min(...all.map(p => p.i)), i1 = Math.max(...all.map(p => p.i)), anos = new Set(all.map(p => Math.floor(p.i / 12))).size > 1;
      const W = 960, H = 290, L = 40, R = 104, T = 14, B = 30, Y = Math.max(90, Math.ceil(Math.max(meta, ...all.map(p => p.v)) / 30) * 30);
      const x = i => L + (W - L - R) * (i1 === i0 ? .5 : (i - i0) / (i1 - i0)), y = v => T + (H - T - B) * (1 - v / Y);
      const mes = (i, longo) => (longo ? MESL : MESC)[i % 12] + (anos ? ` ${longo ? Math.floor(i / 12) : `/${String(Math.floor(i / 12)).slice(2)}`}` : "");
      let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Média de dias ${medida === "fob" ? "até o FOB" : "até o desenho"} por mês de envio e fornecedor">`;
      for (let v = 0; v <= Y; v += 30) s += `<line class="gr" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
      s += `<line class="mt" x1="${L}" x2="${W - R}" y1="${y(meta)}" y2="${y(meta)}"/><text class="meta" x="${W - R + 8}" y="${y(meta) + 4}">meta ${nf(meta)}</text>`;
      for (let i = i0; i <= i1; i++) s += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${mes(i)}</text>`;
      /* rótulo no fim de cada linha; dois rótulos no mesmo lugar são afastados 16 px na vertical */
      const rot = ser.map(({ f, p }) => { const u = p[p.length - 1]; return { f, x: x(u.i) + 10, y: y(u.v) + 4, v: u.v }; }).sort((a, b) => a.y - b.y);
      rot.forEach((r, j) => { const o = rot.slice(0, j).filter(q => Math.abs(q.x - r.x) < 90); if (o.length) r.y = Math.max(r.y, o[o.length - 1].y + 16); });
      ser.forEach(({ f, p }) => { const c = SER[f] || "var(--chart-7)", r = rot.find(q => q.f === f);
        s += `<g class="${escondidos.has(f) ? "dim" : ""}"><polyline class="ln" style="stroke:${c}" points="${p.map(q => `${x(q.i)},${y(q.v)}`).join(" ")}"/>`
          + p.map(q => `<circle class="pt" r="5" cx="${x(q.i)}" cy="${y(q.v)}" style="fill:${c}"/><circle class="hit" r="14" cx="${x(q.i)}" cy="${y(q.v)}" data-t="${esc(`<b>${f}</b>, lote de ${mes(q.i, true)}<br>${nf(q.v)} dias em média ${medida === "fob" ? "até o FOB" : "até o desenho"}<br>${nf(q.n)} ${q.n === 1 ? "amostra" : "amostras"}, ${q.v > meta ? `${nf(q.v - meta)} acima da meta` : "dentro da meta"}`)}"/>`).join("")
          + `<text class="lb" x="${r.x}" y="${r.y}" style="fill:${c}">${esc(f)} ${nf(r.v)} d</text></g>`; });
      $("#atr").innerHTML = s + '</svg><div class="tip" role="tooltip"></div>';
      $("#atri").innerHTML = ser.filter(s => s.p.length > 1 && !escondidos.has(s.f)).map(({ f, p }) => { const a = p[0], b = p[p.length - 1], d = b.v - a.v;
        return `<span>${esc(f)}: de ${nf(a.v)} dias no lote de ${mes(a.i, true)} para ${nf(b.v)} dias no de ${mes(b.i, true)}, ${d > 0 ? `<b>piorou ${nf(d)} dias</b>` : d < 0 ? `<em>melhorou ${nf(-d)} dias</em>` : "igual"}.</span>`; }).join("");
      const box2 = $("#atr"), tip = box2.querySelector(".tip");
      box2.onmousemove = e => { const h = e.target.closest(".hit"); if (!h) { tip.style.opacity = 0; return; } const r = box2.getBoundingClientRect();
        tip.innerHTML = h.dataset.t; tip.style.opacity = 1; tip.style.left = box2.scrollLeft + Math.min(r.width - 250, e.clientX - r.left + 14) + "px"; tip.style.top = (e.clientY - r.top + 14) + "px"; };
      box2.onmouseleave = () => tip.style.opacity = 0;
    };
    const desenhar = () => {
      const M = A.metas, c = A.contagem, at = A.atrasados;
      if (!A.linhas.length) { box.innerHTML = TW.empty(ano < 2026 ? `O acompanhamento começa em 2026. Os envios de ${ano} estão na aba «Envios».` : `Nenhuma amostra enviada em ${ano} ainda. Quando um lote sair, as amostras aparecem aqui.`); return; }
      const est =(k, t, n, l, cls = "") => `<button type="button" data-et="${k}" class="${cls}"><span class="t">${t}</span><span class="n">${nf(n)}</span><span class="l">${l}</span></button>`;
      const passaram = (n, meta) => n ? `${nf(n)} ${n === 1 ? "passou" : "passaram"}${meta ? ` de ${nf(meta)} dias` : ""}` : "dentro do prazo";
      const fo = f => `<button type="button" data-fo="${esc(f)}" title="Filtrar a lista por ${esc(f)}">${badge(f, FORN[f] || "slate")}</button>`;
      const lido = A.emails && A.emails.lido_em ? `<span class="gm" title="As datas dos e-mails «Samples to …» são lidas pelo Claude no Gmail">${ico("mail", "sm")}Gmail lido em ${dmy(A.emails.lido_em)} às ${A.emails.lido_em.slice(11, 16)}: ${nf(A.emails.datas)} ${A.emails.datas === 1 ? "data" : "datas"}</span>` : "";
      const corr = A.corrigir || [];
      box.innerHTML = `<div class="flex flex-col gap-5">
        ${A.desde ? "" : notice("O app passa a fotografar o Desenvolvimento a cada sincronização a partir de hoje: os tempos aparecem quando os primeiros FOBs chegarem.", "blue")}
        <div id="aest" class="psd-est" role="group" aria-label="Etapas do retorno">${est("fob", "Aguardando FOB", c.fob, passaram(at.fob, M.fob), at.fob ? "amb" : "")}${est("desenho", "Aguardando desenho", c.desenho, `já têm o FOB, ${passaram(at.desenho)}`, at.desenho ? "amb" : "")}${est("completo", "Retorno completo", c.completo, "desenho recebido", "fim")}${est("atrasado", "Passaram da meta", at.total, at.total ? "cobrar o fornecedor" : "nenhuma", at.total ? "red" : "")}</div>
        ${TW.card(`Quanto cada fornecedor demora <span class="ml-2 text-sm font-normal text-mute">média de dias desde a chegada na China, meta de ${M.fob === M.desenho ? `${nf(M.fob)} dias` : `${nf(M.fob)} dias para o FOB e ${nf(M.desenho)} para o desenho`}</span>`,
          `<div id="apis">${TW.retornoBarras(A, { fo })}</div>
          <div class="psd-leg mt-3"><span><i class="q" style="background:var(--chart-1)"></i>dias até a meta</span><span><i class="q" style="background:var(--chart-4)"></i>dias além da meta</span><span><i class="q mt"></i>meta</span><span>Clicar no fornecedor filtra a lista.</span></div>`, lido)}
        ${A.lotes.length ? TW.card(`Retorno por lote em ${A.ano} <span class="ml-2 text-sm font-normal text-mute">dias desde a chegada na China, meta de ${nf(M.desenho)}</span>`,
          `<div class="ea-rl"><table><thead><tr><th>Fornecedor</th><th>Lote</th><th class="r">Amostras</th><th>Saiu</th><th>Chegou</th><th class="r">Até o FOB</th><th class="r">Até o desenho</th></tr></thead><tbody>${A.lotes.map(l => { const d = (v, m) => v == null ? '<span class="text-mute">aguardando</span>' : `<b class="${v > m ? "fora" : ""}">${nf(v)} d</b>`, nl = l.rotulo.slice(l.rotulo.indexOf(", ") + 2);
            return `<tr><td>${l.fornecedor ? badge(l.fornecedor, FORN[l.fornecedor] || "slate") : "–"}</td><td><button type="button" class="psd-link" data-lt="${esc(l.rotulo)}" title="Ver só este lote na lista">${esc(nl.charAt(0).toUpperCase() + nl.slice(1).replace(` de ${A.ano}`, ""))}</button></td><td class="r">${nf(l.n)}</td><td>${dmy(l.saiu)}</td><td>${l.est ? `<span title="Sem aviso de entrega: saída mais a média das viagens">≈ ${dmy(l.chegou)}</span>` : dmy(l.chegou)}</td><td class="r">${d(l.fob_dias, M.fob)}</td><td class="r">${d(l.des_dias, M.desenho)}</td></tr>`; }).join("")}</tbody></table></div>`) : ""}
        ${TW.card(`Retorno por mês de envio <span class="ml-2 text-sm font-normal text-mute">média de dias de cada lote; cada ponto é um mês de envio</span>`,
          `<p class="psd-rtr-ins" id="atri"></p><div class="psd-rtr-lg" id="atrl"></div><div class="psd-rtr" id="atr"></div>`,
          `<div class="psd-seg sm" role="group" aria-label="Medida do gráfico"><button type="button" data-tm="desenho" aria-pressed="${medida === "desenho"}">Até o desenho</button><button type="button" data-tm="fob" aria-pressed="${medida === "fob"}">Até o FOB</button></div>`)}
        ${TW.card("Amostras enviadas", `<div id="afb" class="mb-4"></div><div id="alt"></div>`, `<span id="an" class="psd-acp-n text-sm text-mute"></span>`)}
        ${corr.length ? TW.card(`Para corrigir no cadastro <span class="ml-2 text-sm font-normal text-mute">aparecem nos e-mails dos lotes, mas o app não consegue ligar</span>`,
          `<ul class="psd-corr">${corr.map(x => `<li><b>${PSD.fcod(null, x.code)}</b><span>${esc(x.motivo)} <span class="text-mute">${esc(x.lote)}</span></span>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener" title="Abrir no Gmail">${ico("mail", "sm")}e-mail</a>` : ""}</li>`).join("")}</ul>`) : ""}</div>`;
      TW.ligarBarra($("#afb"), { set: (k, v) => { F.set({ [k === "q" ? "aq" : k]: v }); lista(); }, busca: t => { F.set({ aq: t }); lista(); }, limpar: () => { F.set({ aq: "", fornecedor: "", situacao: "", lote: "", atrasado: "" }); lista(); } });
      $("#aest").onclick = e => { const b = e.target.closest("[data-et]"); if (!b) return;
        if (b.dataset.et === "atrasado") F.toggle("atrasado", "1"); else { F.set({ atrasado: "" }); F.toggle("situacao", b.dataset.et); } lista(); };
      box.querySelectorAll("[data-lt]").forEach(b => b.onclick = () => { F.set({ lote: b.dataset.lt }); lista(); $("#alt").scrollIntoView({ block: "center" }); });
      $("#apis").onclick = e => { const b = e.target.closest("[data-fo]"); if (b) { F.toggle("fornecedor", b.dataset.fo); lista(); } };
      box.querySelectorAll("[data-tm]").forEach(b => b.onclick = () => { medida = b.dataset.tm; box.querySelectorAll("[data-tm]").forEach(x => x.setAttribute("aria-pressed", x === b)); tendencia(); });
      $("#atrl").onclick = e => { const b = e.target.closest("[data-sf]"); if (!b) return; escondidos.has(b.dataset.sf) ? escondidos.delete(b.dataset.sf) : escondidos.add(b.dataset.sf); tendencia(); };
      tendencia();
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
      const dica = d == null ? (l.situacao === "completo" ? "Sem medida: o FOB e o desenho já estavam lá antes do acompanhamento" : l.aparte ? "Caixa à parte: os dias contam quando ela chegar" : `A caminho: chega por volta de ${dm(l.chegou)}`) : l.situacao === "completo" ? `Retorno completo em ${nf(d)} dias (meta ${nf(A.metas.desenho)})` : `Aguardando há ${nf(d)} dias (meta ${nf(meta)})`;
      return `<span class="psd-pvbar psd-faixa" title="${esc(dica)}">${d == null ? "" : `<i class="${sit(l)}" style="width:${Math.min(100, 100 * d / ESCF)}%"></i>`}<b style="left:${100 * meta / ESCF}%"></b></span>`; };
    const fonte = (f, link) => { if (!f) return ""; const [i, t] = FONTE[f];
      return link ? `<a class="psd-src" href="${esc(link)}" target="_blank" rel="noopener" title="Abrir o e-mail no Gmail">${ico(i, "sm")}${t}</a>` : `<span class="psd-src" title="Data: ${FONTE_L[f]}">${ico(i, "sm")}${t}</span>`; };
    const espera = l => l.dias == null ? `<span class="psd-dp esp">${l.aparte ? "caixa à parte" : "a caminho"}</span>` : `<span class="psd-dp ${l.atrasado ? "fora" : "esp"}">aguardando ${nf(l.dias)} d</span>`;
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
        etiquetas: TW.etiquetas({ ...s, vista: "", ano: "", mes: "", q: s.aq, aq: "" }, { fornecedor: "Fornecedor", situacao: "Etapa", lote: "Lote", atrasado: "Passaram da meta", q: "Busca" }, (k, v) => k === "situacao" ? SIT[v] : k === "atrasado" ? "sim" : v),
        acoes: TW.botao("Baixar Excel", { href: "/api/export/acompanhamento-envios.xlsx?" + new URLSearchParams(Object.fromEntries([["ano", A.ano], ["q", s.aq], ["fornecedor", s.fornecedor], ["situacao", s.situacao], ["lote", s.lote], ["atrasado", s.atrasado]].filter(x => x[1]))), icone: "download" })
      });
      /* lotes com amostra que passou da meta primeiro, depois os mais recentes; dentro do lote, quem passou da meta e quem aguarda */
      const grupos = {}; ls.forEach(l => (grupos[l.lote] = grupos[l.lote] || []).push(l));
      const gs = Object.values(grupos).map(g => g.sort((a, b) => (b.atrasado - a.atrasado) || (ORD[a.situacao] - ORD[b.situacao]) || a.code.localeCompare(b.code)))
        .sort((a, b) => (b.some(l => l.atrasado) - a.some(l => l.atrasado)) || b[0].enviada.localeCompare(a[0].enviada));
      $("#an").innerHTML = `${nf(ls.length)} ${ls.length === 1 ? "amostra" : "amostras"},<span class="psd-dot ok"></span>retorno completo<span class="psd-dot atrasar"></span>aguardando, no prazo<span class="psd-dot vencida"></span>passou da meta`;
      /* update 39: «só no e-mail» = amostra fora do cadastro do Envio de amostra, com a data de envio do lote; não abre a marcação à mão */
      const nota = l => l.so_email ? ` <span class="psd-so" title="${esc(`${l.so_email.motivo} Entra no estudo com a data de envio do lote «${l.so_email.assunto}».`)}">só no e-mail</span>`
          + (l.so_email.code_email ? `<small class="block text-xs text-mute">no e-mail como ${esc(l.so_email.code_email)}</small>` : "")
        : l.code_email ? `<small class="block text-xs text-mute">no e-mail como ${esc(l.code_email)}</small>` : "";
      const linhaTr = l => `<tr data-id="${l.id}" tabindex="0" class="${l.so_email ? "so" : ""}" title="${esc(`${SIT[l.situacao]}${l.atrasado ? ": passou da meta, cobrar o fornecedor" : ""}`)}${l.manual ? `\nMarcado à mão${l.manual.por ? " por " + esc(l.manual.por) : ""}` : ""}${l.so_email ? "\nSó no e-mail: não está no Envio de amostra" : ""}"><td><span class="psd-dot ${sit(l)}"></span></td><td>${PSD.fcod(null, l.code)}${nota(l)}</td>
            <td class="tabular-nums">${esc(l.sc || "–")}${l.order_id ? ` <a class="text-blue-600" href="/amostras?tab=pedidos&q=${encodeURIComponent(l.code)}" title="Abrir na Compra de amostras">↗</a>` : ""}</td>
            <td class="tabular-nums" title="${esc(`Saiu em ${dmy(l.saiu)}${l.chegou_est ? "; chegada estimada pela média das viagens" : ""}`)}">${l.aparte ? "–" : `${l.chegou_est ? "≈ " : ""}${dmy(l.chegou)}`}</td><td>${faixa(l)}</td><td class="text-right tabular-nums">${diasL(l) == null ? "–" : nf(diasL(l))}</td><td class="tabular-nums">${fobTx(l)}</td><td class="tabular-nums">${desTx(l)}</td></tr>`;
      const cab = g => { const c = g.find(l => l.chegou), aberto = !fechados.has(g[0].lote), link = (g.find(l => l.lote_link) || {}).lote_link;
        return `<tr class="lote"><td colspan="8"><div class="lh"><button type="button" class="tg" data-lote="${esc(g[0].lote)}" aria-expanded="${aberto}">${ico("chevron-down", "sm")}${g[0].fornecedor ? badge(g[0].fornecedor, FORN[g[0].fornecedor] || "slate") : ""}${esc(rotLote(g[0]))}</button>
          <span class="mut">saiu em ${dmy(g[0].saiu)}${c ? `, ${c.chegou_est ? "chegada por volta de" : "chegou em"} ${dmy(c.chegou)}` : ""}</span>${progresso("FOB", g, "fob", "f")}${progresso("Desenho", g, "desenho", "d")}
          ${link ? `<a class="mail" href="${esc(link)}" target="_blank" rel="noopener" title="Abrir a conversa do lote no Gmail">${ico("mail", "sm")}E-mail do lote</a>` : ""}</div></td></tr>`; };
      $("#alt").innerHTML = `<div class="max-h-[65vh] overflow-y-auto overflow-x-auto rounded-xl border border-line bg-card"><table class="psd-tbl psd-acp w-full border-collapse text-sm">
        <thead class="sticky top-0 z-10 bg-thead"><tr class="border-b border-line"><th title="Situação">${ico("clock", "sm")}<span class="sr-only">Situação</span></th><th>Código</th><th>SC</th><th>Chegou em</th><th><span class="sr-only">Dias ÷ meta</span></th><th class="text-right">Dias</th><th>FOB</th><th>Desenho</th></tr></thead>
        <tbody class="divide-y divide-line">${gs.length ? gs.map(g => cab(g) + (fechados.has(g[0].lote) ? "" : g.map(linhaTr).join(""))).join("")
          : '<tr><td colspan="8" class="px-4 py-10 text-center text-mute">Nada encontrado com estes filtros.</td></tr>'}</tbody></table></div>
        <div class="psd-leg mt-3">${Object.keys(FONTE).map(f => `<span>${ico(FONTE[f][0], "sm")} ${FONTE_L[f]}</span>`).join("")}</div>`;
    };
    /* marcação manual: datas do FOB (e valor) e do desenho; vazio apaga a data. Só vai o que mudou (update 38: o resto continua com a fonte que tinha) */
    const marcar = l => { if (!l || l.so_email) return;
      const d = Object.assign(document.createElement("dialog"), { className: "psd-confirm" });
      const cmp = (rot, nome, tipo, val, attrs = "") => `<label class="flex flex-col gap-1"><span class="text-sm font-semibold text-ink">${rot}</span><input name="${nome}" type="${tipo}" value="${esc(val ?? "")}" ${attrs} class="rounded-lg border border-line bg-card px-3 py-2 text-ink"></label>`;
      const de = (f, link) => f ? (link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${FONTE_L[f]}</a>` : FONTE_L[f]) : "";
      const vo = l.fob_valor != null ? String(l.fob_valor).replace(".", ",") : "", orig = { fob_em: l.fob_em || "", fob_valor: vo, desenho_em: l.desenho_em || "" };
      d.innerHTML = `<form method="dialog"><div class="c-body"><span class="c-ico">${ico("pencil", "lg")}</span><div class="min-w-0 flex-1"><h3>${esc(l.code)}: retorno do fornecedor</h3>
        <p>${esc(l.lote)}, ${l.aparte ? "caixa à parte" : `chegou em ${l.chegou_est ? "≈ " : ""}${dmy(l.chegou)}`}. ${l.antes ? "O FOB já existia antes do acompanhamento: a data do FOB não entra na média." : "O app marca sozinho pelos e-mails e pela sincronização; marque aqui o que ele não viu."}</p>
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
