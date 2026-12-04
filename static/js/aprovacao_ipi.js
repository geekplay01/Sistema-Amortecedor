/* Update 10 · tela do perfil «Aprovador IPI», maquete «livro de assinaturas» aprovada em 30/11/2026 (/frontend-design).
   Update 19 (02/12/2026): só aparece o que o Italo liberou. 1ª etapa: a Mariana e o Gabriel Santos assinam (juntos, em qualquer ordem);
   2ª etapa: o Gabriel Gusmão, que só vê o item depois das duas assinaturas. Com a dele o item vai para «Recentemente aprovados» (só o mês).
   «Outro IPI» devolve o item para o Italo. A etapa da Prexx é só da Mariana (e do master): «Enviar para a Prexx» baixa a planilha e abre um
   rascunho no Gmail dela, com a Prexx em cópia; depois ela marca «Pendente aprovação Prexx» e «Aprovado Prexx».
   «N itens novos» = liberados (ou chegados à 2ª etapa) desde a visita anterior. Usa /api/ipi/aprovador e /api/ipi/aprovador/acao.
   Update 20 (03/12/2026, /ui-ux-pro-max + /frontend-design): «Selecionar todos» no topo (preso ao rolar), caixa de três estados por grupo e caixa em todo item
   em que a pessoa pode agir (falta a assinatura dela; para a Mariana, também os aprovados e os pendentes da Prexx). Ao selecionar, a doca sobe de baixo
   com o número e as ações (Assinar N, Pendente/Aprovado Prexx, Limpar). Saíram «Aprovar todos» e «Selecionar aprovados» de cada grupo. Esc limpa.
   Update 25 (04/12/2026): quadro «Envio para a Prexx» sempre visível (3 passos, últimos envios) e «Próximos cadastros» com o IPI pela regra. */
(function () {
  const el = document.getElementById("ap"), fl = document.getElementById("ap-flutua"), dlg = document.getElementById("ap-dlg");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = (v, d = 0) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const quando = s => { if (!s) return ""; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); return m ? `${m[3]}/${m[2]}, ${m[4]}:${m[5]}` : String(s); };
  const pos = s => (s || "").replace(/^AMORTECEDOR\s*/i, "").replace(/\s*\/\s*/g, "/").toLowerCase().replace(/^./, c => c.toUpperCase()).replace(/\b(ld|le)\b/gi, x => x.toUpperCase());
  const val = r => r.ipi != null ? r.ipi : r.sug;
  const OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const G = [{ v: 10.4, cor: "var(--ap-leve)", t: "Leve e passeio", d: "carros e utilitários leves" }, { v: 2.6, cor: "var(--ap-pesado)", t: "Utilitário e pesado", d: "pick-ups, vans, caminhões e linha pesada" }];
  const SIT = { liberado: "0 de 2", um: "1 de 2", etapa2: "Falta Gabriel Gusmão", aprovado: "IPI aprovado", pxp: "Pendente Prexx", pxok: "Aprovado Prexx", ressalva: "Outro IPI pedido" };
  let d = null, f = "", busca = "", sel = new Set(), ultimo = null, aviso = null, ocupado = false;
  /* update 11: o administrador (master) escolhe por quem age; a escolha fica no navegador */
  let como = "mariana"; try { como = localStorage.getItem("psd-ipi-como") || "mariana"; } catch (e) { }
  const apr = k => d.aprovadores.find(a => a.chave === k) || {};
  const curto = k => apr(k).curto || k;
  const eu = () => d.master ? como : d.voce && d.voce.chave;
  const etapa = k => apr(k).etapa;
  const nomeEu = () => apr(eu()).nome || "";
  const assinou = (r, k) => !!(r.ass || {})[k];
  const podeAssinar = (r, k) => !!k && ((etapa(k) === 1 && ["liberado", "um"].includes(r.sit)) || (etapa(k) === 2 && r.sit === "etapa2"));
  const faltaSua = r => podeAssinar(r, eu()) && !assinou(r, eu());
  const FILTROS = { ass: r => ["liberado", "um"].includes(r.sit), et2: r => r.sit === "etapa2", rec: r => !!r.recente, pxp: r => r.sit === "pxp", pxok: r => r.sit === "pxok",
    sua: faltaSua, um: r => r.sit === "um", res: r => r.sit === "ressalva" };
  const conta = k => d.itens.filter(FILTROS[k]).length;
  const podePrexx = r => d.prexx && ["aprovado", "pxp"].includes(r.sit);
  const acionavel = r => faltaSua(r) || podePrexx(r);          /* update 20: dá para selecionar o que falta a sua assinatura e, para a Mariana, o que vai para a Prexx */
  let visiveis = [];

  /* cada assinatura: chave (switch) para quem pode mexer nela agora; selo para as outras */
  const ass = (r, k) => { const a = (r.ass || {})[k], on = !!a, meu = k === eu(), venc = (r.ass_vencida || []).includes(k);
    const mexe = meu && (on ? (etapa(k) === 2 || !Object.keys(r.ass || {}).some(x => etapa(x) === 2 && r.ass[x])) && r.sit !== "ressalva" : podeAssinar(r, k));
    const cls = `ap-ass a-${k}${on ? " on" : ""}${ultimo && ultimo.has(r.id + k) ? " acabou" : ""}`;
    const qd = on ? `${quando(a.em)}${a.via === "e-mail" ? ", por e-mail" : a.por ? `, por ${a.por}` : ""}` : venc ? "o IPI mudou, assinar de novo"
      : etapa(k) === 2 && ["liberado", "um"].includes(r.sit) ? "depois das duas" : meu && mexe ? "falta assinar" : "aguardando";
    const nome = `<span><span class="nm">${esc(curto(k))}</span><span class="qd${venc && !on ? " venc" : ""}">${qd}</span></span>`;
    return mexe ? `<div class="${cls}"><button type="button" class="ap-chave" role="switch" aria-checked="${on}" data-ass="${esc(r.id)}" ${ocupado ? "disabled" : ""} aria-label="Assinatura de ${esc(curto(k))} no ${esc(r.code)}"><i></i></button>${nome}</div>`
      : `<div class="${cls}"><span class="ap-selo">${on ? OK : ""}</span>${nome}</div>`; };

  const linha = (r, g) => { const p = r.pedido;
    const meio = p ? `<div class="ap-ressalva"><b>${p.ipi ? `Outro IPI: ${nf(p.ipi, 1)}%` : "Com ressalva"}</b><span class="m">pedido por ${esc(curto(p.por))}${p.em ? ", " + quando(p.em) : ""}${p.via === "e-mail" ? ", por e-mail" : ""}; voltou para o Italo</span>${p.obs ? `<q>${esc(p.obs)}</q>` : ""}</div>`
      : d.aprovadores.map(a => ass(r, a.chave)).join("");
    const acao = p ? (p.via === "sistema" && p.por === eu() ? `<button type="button" class="ap-btn sm outro" data-retira="${esc(r.id)}">Retirar pedido</button>` : "<span></span>")
      : podeAssinar(r, eu()) ? `<button type="button" class="ap-btn sm outro" data-outro="${esc(r.id)}">Outro IPI</button>` : "<span></span>";
    const marcado = sel.has(r.id);
    return `<li class="ap-linha${marcado ? " marcada" : ""}" style="--cor:${g.cor}">
      <span class="sel">${acionavel(r) ? `<input type="checkbox" data-sel="${esc(r.id)}" ${marcado ? "checked" : ""} aria-label="Selecionar ${esc(r.code)}">` : ""}</span>
      <span class="ipi">${nf(val(r), 1)}<small>%</small></span>
      <span class="cod"><b>${esc(r.code)}</b><span>ID ${esc(r.id)}, ${esc(r.brand || "")}</span></span>
      <span class="vei"><b>${esc([r.make, r.vehicle].filter(Boolean).join(" "))}${r.year_from ? ` ${r.year_from}${r.year_to ? "–" + r.year_to : ""}` : ""}</b>
        <span>${esc([pos(r.description), r.application_text].filter(Boolean).join(", "))}</span><span class="rg">sugestão pelo ${esc(String(r.regra || "").replace(/^padrão, conferir$/, "padrão (conferir)"))}</span></span>
      ${meio}<span class="ap-sit ${r.sit}"><i></i>${SIT[r.sit] || r.sit}</span>${acao}</li>`; };

  /* update 25 · Q6: próximos cadastros = DES em cotação ou com pedido confirmado, com o IPI pela regra e o motivo. Só consulta (os três veem).
     Filtro por situação, a busca do topo vale aqui, «padrão, conferir» em laranja; 8 por grupo e «Mostrar mais» de 20 em 20. */
  const PST = { "EM COTAÇÃO": "Em cotação", "PEDIDO CONFIRMADO": "Pedido confirmado" };
  let prF = "", prN = {};
  const proximos = () => { const P = d.proximos || [];
    const B = P.filter(r => !busca || [r.id, r.code, r.make, r.vehicle, r.application_text, r.brand].join(" ").toUpperCase().includes(busca)), L = B.filter(r => !prF || r.status === prF);
    const ch = [["", "Todos", B.length], ...Object.entries(PST).map(([k, t]) => [k, t, B.filter(r => r.status === k).length])]
      .map(([k, t, n]) => `<button type="button" data-pf="${esc(k)}" aria-pressed="${prF === k}">${t}<span>${nf(n)}</span></button>`).join("");
    const lin = r => { const conf = /^padrão/.test(r.regra || ""), dif = r.ipi != null && r.ipi !== r.sug;
      return `<div class="ap-pr-l"><span class="ipi">${nf(r.sug, 1)}<small>%</small></span><span class="cod"><b>${esc(r.code)}</b><span>ID ${esc(r.id)}${r.brand ? ", " + esc(r.brand) : ""}</span></span>
        <span class="vei"><b>${esc([r.make, r.vehicle].filter(Boolean).join(" "))}${r.year_from ? ` ${r.year_from}${r.year_to ? "–" + r.year_to : ""}` : ""}</b><span>${esc([pos(r.description), r.application_text].filter(Boolean).join(", ")) || "–"}</span></span>
        <span class="rg${conf ? " conf" : ""}${dif ? " dif" : ""}">${esc(r.regra || "")}${dif ? `; no servidor, ${nf(r.ipi, 1)}%` : ""}</span><span class="st">${PST[r.status] || esc(r.status)}</span></div>`; };
    const grp = g => { const R = L.filter(r => r.sug === g.v); if (!R.length) return ""; const k = String(g.v), n = prN[k] || 8, resto = R.length - n;
      return `<section class="ap-pr-g" style="--cor:${g.cor}" aria-label="Próximos a ${nf(g.v, 1)}%"><div class="ap-pr-gh"><span class="v">${nf(g.v, 1)}<small>%</small></span><b>${g.t}</b><span>${nf(R.length)} ${R.length === 1 ? "item" : "itens"}</span></div>
        ${R.slice(0, n).map(lin).join("")}${resto > 0 ? `<div class="ap-pr-mais"><button type="button" data-prmais="${k}">Mostrar mais ${nf(Math.min(20, resto))} de ${nf(resto)}</button></div>` : ""}</section>`; };
    const corpo = !P.length ? '<p class="ap-pr-vazio">Nenhum item em cotação ou com pedido confirmado agora.</p>'
      : `<div class="ap-pr-ch" role="group" aria-label="Situação no desenvolvimento">${ch}</div>${G.map(grp).join("") || '<p class="ap-pr-vazio">Nenhum item neste filtro.</p>'}`;
    return `<section class="ap-pr" aria-labelledby="ap-prt"><div class="ap-pr-h"><b id="ap-prt">Próximos cadastros</b><span>${nf(P.length)} ${P.length === 1 ? "item em desenvolvimento que ainda não chegou" : "itens em desenvolvimento que ainda não chegaram"} à aprovação, com o IPI pela regra</span></div>${corpo}</section>`; };
  /* update 25 (Q1, Q2, Q3): quadro «Envio para a Prexx», sempre visível para a Mariana e o master. Três passos guiados: baixar a planilha,
     abrir o rascunho no Gmail de quem clica (Para a Bruna e a Maria; Cópia o Italo) e marcar «Pendente aprovação Prexx». Nada é enviado sozinho.
     Os passos feitos ficam na aba (sessionStorage), pela lista de IDs; com 0 itens, o quadro diz onde os itens estão. */
  const IC = {
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 19h14"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    seta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>' };
  const pxChave = q => "psd-px-" + q.ids.join(",");
  const pxLer = q => { try { return JSON.parse(sessionStorage.getItem(pxChave(q)) || "{}"); } catch (e) { return {}; } };
  const pxGravar = (q, o) => { try { sessionStorage.setItem(pxChave(q), JSON.stringify(o)); } catch (e) { } };
  const nomeMail = m => String(m).split("@")[0].split(/[._]/).filter(Boolean).map(x => x[0].toUpperCase() + x.slice(1)).join(" ");
  const dia = s => { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
  let pxChega = false;
  function quadroPrexx(q) {
    const it = n => n === 1 ? "item" : "itens";
    const copia = q.cc.length ? ", com o Italo em cópia" : d.master ? ". Para ter cópia, cadastre o seu e-mail em Configurações › Usuários" : "";
    const quem = `<span class="quem">Sai do <b>seu Gmail</b>, para a Bruna e a Maria (Prexx)${copia}. Nada é enviado sozinho.</span>`;
    const H = q.historico || [];
    const hist = `<details class="ap-px-hist"${H.length ? " open" : ""}><summary>Últimos envios</summary>${H.length ? `<ul>${H.map((e, i) => {
        const st = [[e.pxok, "Aprovado Prexx", "var(--ap-ok)"], [e.pxp, "Pendente aprovação Prexx", "var(--ap-esp)"], [e.voltou, "Voltou para a lista", "var(--ap-fraco)"]]
          .filter(x => x[0]).map(([n, t, c]) => `<span class="st" style="--c:${c}"><i></i>${t} (${nf(n)})</span>`).join("");
        const desf = i === 0 && e.pxp === e.itens ? `<button type="button" data-pxdesf="${e.id}" ${ocupado ? "disabled" : ""}>Desfazer</button>` : "<span></span>";
        return `<li><b>${dia(e.em)}</b><span>${nf(e.itens)} ${it(e.itens)}</span><span class="sts">${st}</span>
          <a href="/api/ipi/aprovador/prexx/envio/${e.id}.xlsx" download>Baixar a planilha</a>${desf}</li>`; }).join("")}</ul>` : '<p class="nada">Nenhum envio registrado ainda.</p>'}</details>`;
    if (!q.n) {
      const c = q.caminho, ult = H[0];
      const txt = ult && ult.pxp ? `<b>Nada novo para enviar.</b> ${nf(ult.pxp)} ${it(ult.pxp)} do envio de ${dia(ult.em)} ${ult.pxp === 1 ? "espera" : "esperam"} a resposta da Prexx; quando ela aprovar, marque «Aprovado Prexx» na lista.`
        : `<b>Nenhum item aprovado ainda.</b> O envio fica disponível quando o Gabriel Gusmão aprovar, depois das assinaturas da Mariana e do Gabriel Santos.`;
      return `<section class="ap-px vazio" aria-labelledby="ap-pxt"><div class="ap-px-num"><h3 id="ap-pxt">Envio para a Prexx</h3><span class="n">0<small>itens</small></span>
        <span class="de">aprovados esperando o envio</span>${quem}</div>
        <div class="ap-px-falta"><p>${txt}</p>
          <div class="ap-px-cam" aria-label="Onde os itens estão agora"><span style="--c:var(--ap-fraco)"><i></i>${nf(c.etapa1)} ${c.etapa1 === 1 ? "espera" : "esperam"} Mariana e Gabriel Santos</span>${IC.seta}<span style="--c:var(--ap-esp)"><i></i>${nf(c.etapa2)} ${c.etapa2 === 1 ? "espera" : "esperam"} Gabriel Gusmão</span>${IC.seta}<span style="--c:var(--ap-ok)"><i></i>0 aprovados</span></div>
          ${c.ressalva ? `<span class="ap-px-dica">${nf(c.ressalva)} ${it(c.ressalva)} com outro IPI pedido ${c.ressalva === 1 ? "voltou" : "voltaram"} para o Italo.</span>` : ""}</div>${hist}</section>`;
    }
    const s = pxLer(q), feito = k => !!s[k], atual = ["arq", "mail", "marca"].find(k => !s[k]);
    const h = new Date(), nome = `${h.getFullYear()}${String(h.getMonth() + 1).padStart(2, "0")}${String(h.getDate()).padStart(2, "0")} - APROVACAOIPI PREXX.xlsx`;
    const passo = (k, i, t, ds, extra, bt) => `<li class="${feito(k) ? "feito" : atual === k ? "atual" : ""}"><span class="bo" aria-hidden="true"><b>${i}</b>${OK}</span>
      <div class="tx"><b>${t}</b><span>${ds}</span>${extra || ""}</div><div class="ac">${bt}</div></li>`;
    const arq = feito("arq") ? `<div class="ap-px-arq${pxChega ? " chega" : ""}"><span class="xl">XLS</span><span style="min-width:0"><b>${esc(nome)}</b><small>${nf(q.n)} ${it(q.n)}, na pasta Downloads. Arraste para o rascunho.</small></span></div>` : "";
    const m = s.mail;
    const mail = m ? `<dl class="ap-px-mail"><dt>Para</dt><dd>${esc(m.para.map(nomeMail).join(", "))} (Prexx)</dd><dt>Cópia</dt><dd>${m.cc.length ? esc(m.cc.join(", ")) : "ninguém"}</dd><dt>Assunto</dt><dd>${esc(m.assunto)}</dd></dl>` : "";
    const dis = ocupado ? "disabled" : "";
    pxChega = false;
    return `<section class="ap-px" aria-labelledby="ap-pxt"><div class="ap-px-num"><h3 id="ap-pxt">Envio para a Prexx</h3><span class="n">${nf(q.n)}<small>${it(q.n)}</small></span>
      <span class="de">${q.n === 1 ? "aprovado esperando" : "aprovados esperando"} o envio</span>
      <div class="por">${G.filter(g => q.por[String(g.v)]).map(g => `<span style="--c:${g.cor}"><i></i>${nf(q.por[String(g.v)])} a ${nf(g.v, 1)}%</span>`).join("")}</div>${quem}</div>
      <ol class="ap-px-pas">
        ${passo("arq", 1, "Baixar a planilha", `${q.n === 1 ? "O item aprovado" : `Os ${nf(q.n)} itens aprovados`}, no modelo de IPI.`, arq,
          `<button type="button" class="ap-btn ${atual === "arq" ? "prim" : ""}" data-pxp="arq" ${dis}>${IC.down}${feito("arq") ? "Baixar de novo" : "Baixar a planilha"}</button>`)}
        ${passo("mail", 2, "Abrir o rascunho no Gmail", "Arraste a planilha para o rascunho, revise e envie.", mail,
          `<button type="button" class="ap-btn ${atual === "mail" ? "prim" : ""}" data-pxp="mail" ${dis}>${IC.mail}${feito("mail") ? "Abrir de novo" : "Abrir o rascunho"}</button>`)}
        ${passo("marca", 3, "Marcar como enviado", `Depois de enviar o e-mail, ${q.n === 1 ? "o item vai" : `os ${nf(q.n)} itens vão`} para «Pendente aprovação Prexx».`, "",
          `<button type="button" class="ap-btn ${atual === "marca" ? "prim" : ""}" data-pxp="marca" ${dis}>${IC.clock}Marcar ${nf(q.n)} ${it(q.n)}</button>`)}
      </ol>${hist}</section>`;
  }
  async function pxPasso(p) {
    const q = d.prexx_quadro, s = pxLer(q);
    if (p === "arq") {
      const a = document.createElement("a"); a.href = "/api/ipi/aprovador/prexx.xlsx?ids=" + encodeURIComponent(q.ids.join(",")); a.download = ""; document.body.appendChild(a); a.click(); a.remove();
      s.arq = 1; pxGravar(q, s); pxChega = !matchMedia("(prefers-reduced-motion: reduce)").matches; return desenhar();
    }
    if (p === "mail") {
      const w = window.open("", "_blank");
      let r; try { r = await agir({ ids: q.ids }, "/api/ipi/aprovador/prexx"); } catch (er) { if (w) w.close(); return falhou(er); }
      if (w) w.location = r.gmail; else window.open(r.gmail, "_blank");
      s.mail = { para: r.para, cc: r.cc, assunto: r.assunto }; pxGravar(q, s); return desenhar();
    }
    if (p === "marca") {
      let r; try { r = await agir({ ids: q.ids }, "/api/ipi/aprovador/prexx/marcar"); } catch (er) { return falhou(er); }
      try { sessionStorage.removeItem(pxChave(q)); } catch (e) { }
      q.ids.forEach(i => sel.delete(i)); await carregar();
      avisar(`${nf(r.n)} ${r.n === 1 ? "item marcado" : "itens marcados"} como «Pendente aprovação Prexx»`, () => pxDesfazer(r.id, q, s));
    }
  }
  async function pxDesfazer(eid, q, s) {
    ocupado = true;
    try { const r = await fetch(`/api/ipi/aprovador/prexx/envio/${eid}`, { method: "DELETE" }); const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Não foi possível desfazer (${r.status}).`); } finally { ocupado = false; }
    if (q && s) pxGravar(q, s);          /* volta com os passos 1 e 2 já feitos */
  }
  /* update 20: caixa de três estados (nenhum, alguns, todos) */
  const caixa = (L, attr, rot) => { const n = L.filter(r => sel.has(r.id)).length, est = !n ? "" : n === L.length ? "checked" : "data-meio";
    return `<input type="checkbox" ${attr} ${est === "checked" ? "checked" : ""} ${est === "data-meio" ? "data-meio" : ""} aria-label="${rot}" ${L.length ? "" : "disabled"}>`; };

  function desenhar() {
    const n = d.itens.filter(faltaSua).length, px = d.prexx;
    const vis = d.itens.filter(r => (!f || FILTROS[f](r)) && (!busca || [r.id, r.code, r.make, r.vehicle, r.application_text, r.brand].join(" ").toUpperCase().includes(busca)));
    visiveis = vis.filter(acionavel);
    const et = (k, t, c) => `<button type="button" data-f="${k}" aria-pressed="${f === k}" style="--c:${c}"><span class="t"><i></i>${t}</span><span class="q">${nf(conta(k))}</span></button>`;
    const chip = (k, t, c) => `<button type="button" class="ap-chip" data-f="${k}" aria-pressed="${f === k}">${t}<span>${nf(c)}</span></button>`;
    const grupo = g => { const T = d.itens.filter(r => val(r) === g.v), L = vis.filter(r => val(r) === g.v), A = L.filter(acionavel);
      const c = k => T.filter(r => ({ ok: ["aprovado", "pxp", "pxok"], um: ["um", "etapa2", "ressalva"], zero: ["liberado"] })[k].includes(r.sit)).length;
      const barra = [["ok", "var(--ap-ok)"], ["um", "var(--ap-esp)"], ["zero", "var(--ap-linha)"]].map(([k, cor]) => c(k) ? `<i style="flex:${c(k)};background:${cor}"></i>` : "").join("");
      return `<section class="ap-grupo" style="--cor:${g.cor}" aria-label="IPI ${nf(g.v, 1)}%"><div class="ap-gcab">
        ${A.length ? `<label class="ap-gsel">${caixa(A, `data-selg="${g.v}"`, `Selecionar os ${A.length} itens a ${nf(g.v, 1)}%`)}</label>` : ""}<span class="tx">${nf(g.v, 1)}<small>%</small></span>
        <div class="d"><b>${g.t}</b><span>${g.d}, ${nf(T.length)} ${T.length === 1 ? "item" : "itens"}</span></div>
        <div class="ap-prog"><span>${nf(c("ok"))} aprovados, ${nf(c("um"))} em andamento</span><div class="ap-pbar" role="img" aria-label="${c("ok")} aprovados, ${c("um")} em andamento, ${c("zero")} sem assinatura">${barra}</div></div></div>
        <ul class="ap-linhas">${L.length ? L.map(r => linha(r, g)).join("") : '<li class="ap-vazio">Nenhum item neste filtro.</li>'}</ul></section>`; };
    const sua = d.master ? `a assinatura de ${curto(eu())}` : "sua aprovação";
    const tit = !d.itens.length ? "Nenhum item liberado para aprovação" : !eu() ? `${nf(d.itens.length)} ${d.itens.length === 1 ? "item" : "itens"} na aprovação de IPI`
      : n ? `${nf(n)} ${n === 1 ? "item espera" : "itens esperam"} ${sua}` : `Nada esperando ${d.master ? sua : "a sua aprovação"}`;
    const cm = document.getElementById("ap-como");
    if (cm && d.master) cm.innerHTML = `<span class="ap-como" role="group" aria-label="Agir como">${d.aprovadores.map(a => `<button type="button" data-como="${a.chave}" aria-pressed="${a.chave === como}">Como ${esc(a.curto)}</button>`).join("")}</span>`;
    el.classList.toggle("com-sel", true);
    const etapas = [et("ass", "Mariana e Gabriel Santos", "var(--ap-fraco)"), et("et2", "Gabriel Gusmão", "var(--ap-esp)"), et("rec", "Recentemente aprovados", "var(--ap-ok)"),
      ...(px ? [et("pxp", "Pendente aprovação Prexx", "var(--ap-esp)"), et("pxok", "Aprovado Prexx", "var(--ap-ok)")] : [])];
    const novos = d.novos ? `<p class="ap-novos" role="status"><i></i>${nf(d.novos)} ${d.novos === 1 ? "item novo" : "itens novos"} desde a sua última visita</p>` : "";
    const prexx = px && d.prexx_quadro ? quadroPrexx(d.prexx_quadro) : "";
    /* update 20: faixa de seleção no topo da lista; fica presa no alto ao rolar */
    const pa = visiveis.filter(faltaSua).length, pp = visiveis.filter(podePrexx).length;
    const resumo = [pa ? `${nf(pa)} para assinar` : "", pp ? `${nf(pp)} ${pp === 1 ? "aprovado" : "aprovados"} para a Prexx` : ""].filter(Boolean).join(" e ");
    const topo = `<div class="ap-seltopo${sel.size ? " ativa" : ""}"><label class="ap-tudo">${caixa(visiveis, "data-tudo", "Selecionar todos")}<span>Selecionar todos</span></label>
      <span class="ap-selres">${visiveis.length ? resumo : "Nada para selecionar neste filtro"}</span></div>`;
    el.innerHTML = `<h2>${tit}</h2>${novos}
      <div class="ap-etapas" style="--n:${etapas.length}">${etapas.join("")}</div>${prexx}
      <div class="ap-filtro"><label><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
        <input id="busca" type="search" autocomplete="off" placeholder="Procurar código, ID ou veículo" value="${esc(busca)}" aria-label="Procurar"></label>
        ${chip("", "Todos", d.itens.length)}${eu() ? chip("sua", d.master ? `Falta ${curto(eu())}` : "Falta a sua", n) : ""}${chip("um", "1 de 2", conta("um"))}${chip("res", "Outro IPI pedido", conta("res"))}</div>
      <div class="ap-lista">${topo}${G.map(grupo).join("")}</div>${proximos()}`;          /* update 25: a faixa «Selecionar todos» fica presa só na lista (não sobre os próximos) */
    el.querySelectorAll("input[data-meio]").forEach(i => { i.indeterminate = true; });
    doca();
    ultimo = null;
  }

  /* update 20: a doca — sobe de baixo quando há seleção; o número rola quando muda; some descendo ao limpar */
  let docaEl = null, docaN = 0;
  function doca() {
    const S = d.itens.filter(r => sel.has(r.id));
    if (!S.length) { if (docaEl && !docaEl.classList.contains("sai")) { const x = docaEl; x.classList.add("sai"); setTimeout(() => { x.remove(); if (docaEl === x) docaEl = null; }, 200); } docaN = 0; return; }
    const pa = S.filter(faltaSua).length, ap = S.filter(r => r.sit === "aprovado").length, pp = S.filter(podePrexx).length;
    if (!docaEl || docaEl.classList.contains("sai")) {
      docaEl = document.createElement("div"); docaEl.className = "ap-doca"; docaEl.setAttribute("role", "region"); docaEl.setAttribute("aria-label", "Itens selecionados");
      docaEl.innerHTML = `<div class="ap-dn"><span class="ap-dnum" aria-live="polite"></span><span class="ap-drot"></span><button type="button" class="ap-dx" data-limpa aria-label="Limpar seleção"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="ap-dbt"></div>`;
      fl.appendChild(docaEl);
    }
    const num = docaEl.querySelector(".ap-dnum");
    if (S.length !== docaN) { const sobe = S.length > docaN; num.innerHTML = `<span class="v ${sobe ? "sobe" : "desce"}">${nf(S.length)}</span>`; docaN = S.length; }
    docaEl.querySelector(".ap-drot").textContent = S.length === 1 ? "item selecionado" : "itens selecionados";
    const bt = [];
    if (eu() && pa) bt.push(`<button type="button" class="ap-btn prim ap-dprim" data-assinasel ${ocupado ? "disabled" : ""}>${OK}<span>Assinar ${nf(pa)}</span></button>`);
    if (d.prexx && pp) bt.push(`<button type="button" class="ap-btn esp" data-px="pend" ${ap && !ocupado ? "" : "disabled"}>Pendente <span class="lg">aprovação </span>Prexx${ap ? ` (${nf(ap)})` : ""}</button>`,
      `<button type="button" class="ap-btn ${pa ? "" : "prim"}" data-px="ok" ${ocupado ? "disabled" : ""}>Aprovado Prexx (${nf(pp)})</button>`);
    bt.push(`<button type="button" class="ap-btn ap-dlimpa" data-limpa aria-label="Limpar seleção"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg><span>Limpar</span></button>`);
    docaEl.querySelector(".ap-dbt").innerHTML = bt.join("");
  }
  function mostrarAviso() {
    let a = document.getElementById("ap-aviso"); if (!a) { a = document.createElement("div"); a.id = "ap-aviso"; document.body.appendChild(a); }
    a.innerHTML = aviso ? `<div class="ap-aviso${docaEl ? " sobe" : ""}" role="status">${esc(aviso.msg)}${aviso.desfazer ? '<button type="button" data-desf>Desfazer</button>' : ""}</div>` : "";
  }
  const avisar = (msg, desfazer) => { aviso = { msg, desfazer }; clearTimeout(avisar.t); avisar.t = setTimeout(() => { aviso = null; mostrarAviso(); }, desfazer ? 8000 : 3500); mostrarAviso(); };

  async function carregar() {
    const r = await fetch("/api/ipi/aprovador", { cache: "no-store" });
    if (r.status === 401) { location.href = "/login?next=/aprovacao-ipi"; return; }
    if (!r.ok) throw new Error(r.status);
    d = await r.json();
    const vivos = new Set(d.itens.filter(acionavel).map(x => x.id)); sel = new Set([...sel].filter(id => vivos.has(id)));
    if (d.voce) { const q = document.getElementById("ap-quem"); if (q) q.textContent = d.voce.nome; }
    if (d.master && !d.aprovadores.some(a => a.chave === como)) como = d.aprovadores[0].chave;
    desenhar();
  }
  async function agir(corpo, url = "/api/ipi/aprovador/acao") {
    ocupado = true;
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d.master ? { ...corpo, como } : corpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Não foi possível salvar (${r.status}).`);
      return j;
    } finally { ocupado = false; }
  }
  const falhou = e => { avisar(e.message || "Não foi possível salvar. Tente de novo."); carregar().catch(() => {}); };
  const marcarPrexx = async (ids, est) => { const S = d.itens.filter(r => ids.includes(r.id));
    const antes = {}; S.forEach(r => { const k = r.sit === "pxp" ? "pend" : r.sit === "pxok" ? "ok" : ""; (antes[k] = antes[k] || []).push(r.id); });
    const j = await agir({ acao: "prexx", ids, estado: est }); ids.forEach(i => sel.delete(i)); await carregar();
    avisar(`${nf(j.n)} ${j.n === 1 ? "item marcado" : "itens marcados"} como ${est === "ok" ? "Aprovado Prexx" : "Pendente aprovação Prexx"}`,
      async () => { for (const [k, x] of Object.entries(antes)) await agir({ acao: "prexx", ids: x, estado: k || null }); }); };
  const alterna = (L) => { const tudo = L.length && L.every(r => sel.has(r.id)); L.forEach(r => tudo ? sel.delete(r.id) : sel.add(r.id)); desenhar(); };

  document.addEventListener("click", async e => {
    const t = e.target.closest("button,input[type=checkbox]"); if (!t || !d || t.closest("#themebtn")) return;
    if (t.closest("#ap-dlg")) return;
    if (t.dataset.como) { como = t.dataset.como; sel.clear(); try { localStorage.setItem("psd-ipi-como", como); } catch (er) { } return desenhar(); }
    if (t.dataset.pf !== undefined) { prF = t.dataset.pf; prN = {}; return desenhar(); }          /* update 25: próximos cadastros */
    if (t.dataset.prmais) { prN[t.dataset.prmais] = (prN[t.dataset.prmais] || 8) + 20; return desenhar(); }
    if (t.dataset.f !== undefined) { f = f === t.dataset.f ? "" : t.dataset.f; return desenhar(); }
    if (t.dataset.sel) { sel.has(t.dataset.sel) ? sel.delete(t.dataset.sel) : sel.add(t.dataset.sel); return desenhar(); }
    if (t.hasAttribute("data-tudo")) return alterna(visiveis);
    if (t.dataset.selg) { const v = Number(t.dataset.selg); return alterna(visiveis.filter(r => val(r) === v)); }
    if (t.hasAttribute("data-limpa")) { sel.clear(); return desenhar(); }
    if (t.hasAttribute("data-desf")) { const u = aviso && aviso.desfazer; aviso = null; mostrarAviso(); if (u) { try { await u(); await carregar(); } catch (er) { falhou(er); } } return; }
    if (t.dataset.ass) { const id = t.dataset.ass, r = d.itens.find(x => x.id === id), on = assinou(r, eu());
      try { await agir({ acao: on ? "desfazer" : "assinar", ids: [id] }); if (!on) ultimo = new Set([id + eu()]); await carregar(); } catch (er) { falhou(er); } return; }
    if (t.dataset.retira) { try { await agir({ acao: "retirar", ids: [t.dataset.retira] }); await carregar(); } catch (er) { falhou(er); } return; }
    if (t.dataset.px) { const est = t.dataset.px, ids = d.itens.filter(r => sel.has(r.id) && (est === "ok" ? podePrexx(r) : r.sit === "aprovado")).map(r => r.id);
      try { await marcarPrexx(ids, est); } catch (er) { falhou(er); } return; }
    if (t.hasAttribute("data-assinasel")) { const L = d.itens.filter(r => sel.has(r.id) && faltaSua(r)), n = L.length, it = n === 1 ? "item" : "itens";
      const por = G.map(g => [g, L.filter(r => val(r) === g.v).length]).filter(x => x[1]).map(([g, q]) => `${nf(q)} a ${nf(g.v, 1)}%`).join(" e ");
      dlg.innerHTML = `<h3>Assinar ${nf(n)} ${it}?</h3><p>${por}. Assinatura de ${esc(nomeEu())}${d.master ? `, por ${esc(d.usuario || "você")}` : ""}.</p>
        <div class="bt"><button type="button" class="ap-btn" data-volta>Voltar</button><button type="button" class="ap-btn prim" data-ok>Assinar ${nf(n)} ${it}</button></div>`;
      dlg.onclick = async ev => { if (ev.target.closest("[data-volta]")) return dlg.close(); if (!ev.target.closest("[data-ok]")) return;
        dlg.close(); const ids = L.map(r => r.id);
        try { const j = await agir({ acao: "assinar", ids }); ids.forEach(i => sel.delete(i)); ultimo = new Set(ids.map(i => i + eu())); await carregar();
          avisar(`${nf(j.n)} ${j.n === 1 ? "item assinado" : "itens assinados"}`, () => agir({ acao: "desfazer", ids })); } catch (er) { falhou(er); } };
      dlg.showModal(); return; }
    if (t.dataset.pxp) return pxPasso(t.dataset.pxp);          /* update 25: os três passos do quadro da Prexx */
    if (t.dataset.pxdesf) { try { await pxDesfazer(Number(t.dataset.pxdesf)); await carregar(); avisar("Envio desfeito; os itens voltaram para «IPI aprovado»"); } catch (er) { falhou(er); } return; }
    if (t.dataset.outro) { const r = d.itens.find(x => x.id === t.dataset.outro), alt = val(r) === 10.4 ? 2.6 : 10.4;
      const op = g => `<label style="--c:${g.cor}"><input type="radio" name="v" value="${g.v}" ${g.v === alt ? "checked" : ""}><span><b>${nf(g.v, 1)}%</b><br><span>${g.t}</span></span></label>`;
      dlg.innerHTML = `<h3>Outro IPI para ${esc(r.code)}</h3><p>${esc([r.make, r.vehicle].filter(Boolean).join(" "))}, hoje ${nf(val(r), 1)}%. O item volta para o Italo.</p><div class="ops">${G.map(op).join("")}</div>
        <textarea id="ap-obs" placeholder="Observação (opcional)" aria-label="Observação"></textarea>
        <div class="bt"><button type="button" class="ap-btn" data-volta>Voltar</button><button type="button" class="ap-btn esp" data-ok>Pedir outro IPI</button></div>`;
      dlg.onclick = async ev => { if (ev.target.closest("[data-volta]")) return dlg.close(); if (!ev.target.closest("[data-ok]")) return;
        const v = Number(dlg.querySelector("input[name=v]:checked").value), obs = dlg.querySelector("#ap-obs").value.trim(); dlg.close();
        try { await agir({ acao: "outro", ids: [r.id], ipi: v, obs }); await carregar(); avisar(`Outro IPI pedido para ${r.code}`); } catch (er) { falhou(er); } };
      dlg.showModal(); return; }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && sel.size && !dlg.open) { sel.clear(); desenhar(); } });
  document.addEventListener("input", e => { if (e.target.id !== "busca") return; busca = e.target.value.trim().toUpperCase(); const p = e.target.selectionStart; desenhar();
    const b = document.getElementById("busca"); b.focus(); b.setSelectionRange(p, p); });
  carregar().catch(() => { el.innerHTML = '<p class="ap-rodape">Não foi possível carregar. Atualize a página; se continuar, avise o Italo.</p>'; });
})();
