/* Tela · Configurações — visual Tailwind (etapa 16 · B). Seções: perfil, senha, aparência, regras das telas (etapa 21: os textos que explicavam cada
   tela, abertos pelo link «Regras da tela» ao lado do título — #telas-<tela>); e, só para administradores: usuários, regras de negócio,
   servidor e sincronização (somente leitura no POWERBI), backups. A seção aberta fica no endereço (#perfil, #servidor…).
   Com PSD_AUTH=off (desenvolvimento) não há usuário: perfil e senha mostram o aviso; as seções de administração continuam abertas. */
(function () {
  const { $, $$, esc, J, post, root, fail } = PSD;
  const TW = window.PSDTW, { nf, badge, card, notice, empty } = TW;
  const campo = "rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink outline-none focus:border-blue-500";
  const botao = "cursor-pointer rounded-lg border border-line bg-card px-3.5 py-2 text-sm font-semibold text-ink no-underline hover:bg-slate-500/10";
  const primario = "rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50";
  const mini = "rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink no-underline hover:bg-slate-500/10";
  const rot = (label, ctrl, hint = "", cls = "") => `<label class="flex flex-col gap-1 text-sm font-semibold text-ink ${cls}">${label}${ctrl}${hint ? `<small class="text-xs font-normal text-mute">${hint}</small>` : ""}</label>`;
  const inp = (name, attrs = "") => `<input name="${name}" class="${campo} font-normal" ${attrs}>`;
  const aviso = id => `<span id="${id}" class="text-sm" role="status"></span>`;
  const sub = t => `<p class="mb-4 mt-0 text-sm text-mute">${t}</p>`;
  /* update 24: convite de primeiro acesso = link de uso único (7 dias) que abre direto em «Crie a sua senha». Enviar por WhatsApp, Gmail ou copiar;
     nada sai sozinho. Celular e e-mail da pessoa (opcionais) ficam salvos e preenchem o destinatário. lista = [{id, username}] (vários: «Próximo convite») */
  const copiar = async t => { try { await navigator.clipboard.writeText(t); return true; } catch (e) {          /* http pelo IP da rede não é «seguro»: sem clipboard API */
    const a = Object.assign(document.createElement("textarea"), { value: t }); a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (er) { ok = false; } a.remove(); return ok; } };
  /* update 25 · Q5: o e-mail formatado vai para a área de transferência como HTML (cola com o botão «Criar minha senha» no rascunho do Gmail).
     Sem a clipboard API (http pela rede), seleciona uma cópia dentro do diálogo aberto (fora dele o modal deixa tudo inerte) e usa o copiar do navegador. */
  const copiarHtml = async (html, txt, dentro) => {
    try { await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([txt], { type: "text/plain" }) })]); return true; }
    catch (e) { const a = document.createElement("div"); a.contentEditable = "true"; a.innerHTML = html; a.style.cssText = "position:fixed;left:-9999px;top:0"; (dentro || document.body).appendChild(a);
      const g = getSelection(), r = document.createRange(); r.selectNodeContents(a); g.removeAllRanges(); g.addRange(r);
      let ok = false; try { ok = document.execCommand("copy"); } catch (er) { ok = false; } g.removeAllRanges(); a.remove(); return ok; } };
  /* update 25 · Q5: prévia da mensagem como o WhatsApp mostra (*negrito*, cada link na sua linha) */
  const zap = t => esc(t).replace(/\*([^*\n]+)\*/g, "<b>$1</b>").replace(/(https?:\/\/\S+)/g, '<span class="lk">$1</span>');
  const waLink = (tel, texto) => `https://wa.me/${(t => t && t.length <= 11 ? "55" + t : t)(String(tel || "").replace(/\D/g, ""))}?text=${encodeURIComponent(texto)}`;
  const ddmm = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "";
  const fone = t => { const d = String(t || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d; };
  const convite = (lista, i = 0, aoFechar) => { const u = lista[i], d = Object.assign(document.createElement("dialog"), { className: "psd-confirm psd-convite" });
    d.setAttribute("aria-labelledby", "cvt"); d.innerHTML = `<div class="c-body"><div class="min-w-0 flex-1"><h3 id="cvt">Convite de ${esc(u.username)}</h3><div id="cvc">${TW.carregando("Gerando o link…")}</div></div></div>`;
    let fim = aoFechar; d.addEventListener("close", () => { d.remove(); if (fim) fim(); }); d.addEventListener("click", e => { if (e.target === d) d.close(); });
    document.body.appendChild(d); d.showModal();
    post(`/api/admin/users/${u.id}/convite`).then(r => { const c = r.celular, prox = lista[i + 1];
      const wa = () => waLink(r.telefone, r.texto);
      const gm = () => `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(r.email || "")}&su=${encodeURIComponent("Seu acesso ao PERFECT Shock Data")}&body=${encodeURIComponent(r.texto_email || r.texto)}`;
      const av = [!c.ativo ? `<p class="psd-cv-av erro">${TW.ico("circle-alert", "sm")}<span>O acesso pela rede está desligado: o link só abre neste computador. Ligue «Abrir o app pelo celular» em Sistema e feche e abra o app.</span></p>` : "",
        c.anterior ? `<p class="psd-cv-av">${TW.ico("triangle-alert", "sm")}<span>O IP deste computador mudou. Os convites enviados${c.anterior.em ? ` até ${ddmm(c.anterior.em)}` : ""} usavam ${esc(c.anterior.ip)} e não abrem mais: envie de novo.</span></p>` : "",
        c.manual_ausente ? `<p class="psd-cv-av">${TW.ico("triangle-alert", "sm")}<span>Este computador não está com o IP escolhido (${esc(c.manual)}): o convite usa o atual, ${esc(c.ip)}.</span></p>` : ""].join("");
      d.querySelector("#cvc").innerHTML = `<p class="psd-cv-sub">Link de uso único, vale até <b>${ddmm(r.ate)}</b>. Abre direto em «Crie a sua senha»; um convite novo cancela este.</p>${av}
        <div class="psd-qr"><img src="/api/sistema/qr.svg?d=${encodeURIComponent(r.path)}" alt="QR code do convite de ${esc(u.username)}" width="132" height="132">
          <div class="psd-qr-tx"><span class="psd-rot">Mensagem</span><p class="psd-cv-msg">${zap(r.texto)}</p></div></div>
        <div class="psd-cv-ct"><label>Celular<input name="telefone" inputmode="tel" autocomplete="off" placeholder="(11) 98765-4321" value="${esc(fone(r.telefone))}"></label>
          <label>E-mail<input name="email" type="email" autocomplete="off" placeholder="nome@perfectbrasil.com.br" value="${esc(r.email || "")}"></label><small id="cvm" role="status">Opcional: preenche o destinatário e fica salvo.</small></div>
        <div class="psd-cv-env"><a class="psd-btn prim" id="cvwa" target="_blank" rel="noopener">${TW.ico("message-circle", "sm")}WhatsApp</a><a class="psd-btn" id="cvgm" target="_blank" rel="noopener">${TW.ico("mail", "sm")}E-mail</a>
          <button type="button" class="psd-btn" id="cvcp">${TW.ico("copy", "sm")}Copiar mensagem</button>${r.html ? `<button type="button" class="psd-btn" id="cvhtml">${TW.ico("mail", "sm")}Copiar e-mail formatado</button>` : ""}</div>
        <div class="psd-cv-pe"><a class="psd-cv-qr" href="/api/sistema/qr.png?d=${encodeURIComponent(r.path)}&nome=${encodeURIComponent(u.username)}" download>Baixar QR code</a><span class="sp"></span>
          <button type="button" class="psd-btn" data-fx>${prox ? "Fechar" : "Pronto"}</button>${prox ? `<button type="button" class="psd-btn prim" id="cvpx">Próximo: ${esc(prox.username)} (${i + 2} de ${lista.length})</button>` : ""}</div>`;
      const liga = () => { d.querySelector("#cvwa").href = wa(); d.querySelector("#cvgm").href = gm(); }; liga();
      d.querySelectorAll(".psd-cv-ct input").forEach(inp => inp.onchange = async () => { const m = d.querySelector("#cvm");
        try { await J("/api/admin/users/" + u.id, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [inp.name]: inp.value }) });
          r[inp.name] = inp.name === "telefone" ? inp.value.replace(/\D/g, "") : inp.value.trim(); liga(); m.className = "ok"; m.textContent = inp.name === "telefone" ? "Celular salvo." : "E-mail salvo."; }
        catch (er) { m.className = "erro"; m.textContent = er.message; } });
      d.querySelector("#cvcp").onclick = async e => { const b = e.currentTarget, ok = await copiar(r.texto); PSDTW.toast(ok ? "Mensagem copiada: cole no WhatsApp, no e-mail ou onde preferir." : "Não deu para copiar: selecione a mensagem e copie.", { tom: ok ? undefined : "aviso" }); b.blur(); };
      const ch = d.querySelector("#cvhtml"); if (ch) ch.onclick = async e => { const b = e.currentTarget, ok = await copiarHtml(r.html, r.texto_email || r.texto, d);
        PSDTW.toast(ok ? "E-mail formatado copiado: no rascunho do Gmail, apague o texto e cole com Ctrl+V." : "Não deu para copiar o e-mail formatado: use «E-mail» ou «Copiar mensagem».", { tom: ok ? undefined : "aviso" }); b.blur(); };
      d.querySelector("[data-fx]").onclick = () => d.close();
      const px = d.querySelector("#cvpx"); if (px) px.onclick = () => { const f = fim; fim = null; d.close(); convite(lista, i + 1, f); };
    }).catch(er => { d.querySelector("#cvc").innerHTML = `<p class="psd-cv-av erro">${TW.ico("circle-alert", "sm")}<span>${esc(er.message)}</span></p><div class="psd-cv-pe"><span class="sp"></span><button type="button" class="psd-btn" data-fx>Fechar</button></div>`;
      d.querySelector("[data-fx]").onclick = () => d.close(); }); };
  /* update 20: uma linha de «Novos usuários» (usuário + perfil) */
  const linhaNova = () => `<div class="psd-unovo grid gap-3 sm:grid-cols-[1fr_1fr_auto]">${inp("username", 'minlength="3" placeholder="usuário" aria-label="Usuário" autocomplete="off" autocapitalize="none"')}
    <select name="role" aria-label="Perfil" class="${campo} font-normal"><option value="user">Usuário</option><option value="aprovador_ipi">Aprovador IPI (só a aprovação de IPI)</option><option value="admin">Administrador</option></select>
    <button type="button" class="${mini} self-center" data-tira aria-label="Tirar esta linha">Tirar</button></div>`;
  const quando = s => s ? `${TW.dmy(s)} ${String(s).slice(11, 16)}`.trim() : "–";
  const ICO = {
    perfil: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z", seg: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4", tema: "M12 3a9 9 0 109 9 7 7 0 01-9-9z",
    users: "M17 21v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M10 11a4 4 0 100-8 4 4 0 000 8zM21 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8", regras: "M4 6h16M4 12h10M4 18h6M18 14l2 2 3-4", srv: "M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01", bk: "M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" };
  ICO.sis = "M12 2v10M18.4 6.6a9 9 0 11-12.8 0";
  /* update 5: «Sistema» é a primeira seção (e a que abre): quando abriu, endereço, log e «Fechar o sistema» (saiu da barra do topo; o clique é tratado em app.js) */
  const SECT = [["sistema", "Sistema", ICO.sis], ["perfil", "Meu perfil", ICO.perfil], ["seguranca", "Senha e acesso", ICO.seg], ["aparencia", "Aparência", ICO.tema], ["telas", "Regras das telas", ICO.regras]];
  const ADM = [["usuarios", "Usuários", ICO.users], ["regras", "Regras de negócio", ICO.regras], ["servidor", "Servidor e sincronização", ICO.srv], ["backups", "Backups", ICO.bk]];

  // ---------- servidor SQL (só leitura) e sincronização ----------
  async function servidor(host) {
    host.innerHTML = '<p class="text-sm text-mute">Consultando o servidor…</p>';
    const avisos = r => { try { const k = Object.keys(JSON.parse(r.warnings || "{}")); return k.length ? `<span class="text-mute" title="${esc(r.warnings)}">${k.length} aviso(s)</span>` : "–"; } catch (e) { return "–"; } };
    const draw = async () => {
      let st, rn; try { [st, rn] = await Promise.all([J("/api/pipeline/status"), J("/api/pipeline/runs")]); } catch (e) { host.innerHTML = notice(esc(e.message), "red"); return; }
      const item = (l, v) => `<div class="rounded-xl border border-line px-4 py-3"><div class="psd-rot">${l}</div><div class="mt-1 text-sm font-semibold text-ink">${v}</div></div>`;
      const drv = st.drivers.length ? st.drivers.map(d => badge(d, "green")).join(" ") : badge("nenhum (rode o iniciar.bat novamente)", "amber");
      host.innerHTML = card(`Servidor SQL: ${esc(st.host)}`,
        `<div class="grid grid-cols-2 gap-3 lg:grid-cols-3">${item("Credenciais (.env)", st.configured ? "✔ preenchidas" : "✖ faltam usuário/senha")}${item("Drivers", drv)}${item("Última sincronização", st.last_ok_at ? quando(st.last_ok_at) : "nunca")}
          ${item("Itens no servidor", nf(st.items))}${item("Sincronizações feitas", nf(st.runs))}${item("Agendamento", "diário (DEV_SYNC_HOURS)")}</div>
        ${st.last_status === "erro" ? `<div class="mt-3">${notice(`<b>Última tentativa falhou:</b> ${esc(st.last_error || "")}`, "red")}</div>` : ""}
        ${rn.tracking.since ? `<p class="mb-0 mt-3 text-sm text-mute">O servidor só guarda o status atual: o sistema grava um <b class="text-ink">retrato a cada sincronização</b> (marco zero em ${TW.dmy(rn.tracking.since)}) e detecta as mudanças de status a partir dele. O servidor só é lido (SELECT), nunca alterado.</p>` : ""}`,
        `<button type="button" id="srvgo" class="${primario}" ${st.running || !st.configured ? "disabled" : ""}>${st.running ? "Sincronizando…" : "Sincronizar agora"}</button>`)
        + `<div class="mt-5">${card("Últimas sincronizações", rn.runs.length ? TW.table([{ h: "#", r: true }, { h: "Início" }, { h: "Fim" }, { h: "Resultado" }, { h: "Linhas", r: true }, { h: "Itens", r: true }, { h: "Eventos", r: true }, { h: "Novos", r: true }, { h: "Ausentes", r: true }, { h: "Avisos" }],
            rn.runs.map(r => [r.id, quando(r.started_at), quando(r.finished_at), r.status === "ok" ? badge(r.baseline ? "marco zero" : "ok", "green") : `<span title="${esc(r.error || "")}">${badge("erro", "red")}</span>`,
              nf(r.source_rows), nf(r.items), nf(r.events), nf(r.new_items), nf(r.removed_items), avisos(r)]), { h: "max-h-[45vh]" }) : empty("Nenhuma sincronização ainda."))}</div>`
        + (rn.datasets.length ? `<div class="mt-5">${card("Compras, vendas e estoque", TW.table([{ h: "Conjunto" }, { h: "Objeto no servidor" }, { h: "Linhas", r: true }, { h: "Resultado" }, { h: "Quando" }, { h: "Observação", nw: false }],
            rn.datasets.map(r => [esc(r.dataset), esc(r.object || ""), nf(r.rows), badge(r.status, r.status === "ok" ? "green" : "amber"), quando(r.at), esc(r.note || "")])))}</div>` : "");
      const b = $("#srvgo"); if (b) b.onclick = async () => { b.disabled = true; b.textContent = "Sincronizando…"; try { await post("/api/pipeline/sync"); window.psdSyncPoll && window.psdSyncPoll(draw); } catch (e) { PSDTW.erro(e); draw(); } };
    };
    draw();
  }

  async function configuracoes() {
    let me; try { me = await J("/api/auth/me"); } catch (e) { return fail(e); }
    const user = me.user, admin = !!me.admin;
    let cur = (location.hash || "#sistema").slice(1), alvo = "";
    if (cur.startsWith("telas-")) { alvo = cur; cur = "telas"; }            // «Regras da tela» (link ao lado do título de cada tela) abre direto na tela certa
    if (![...SECT, ...ADM].some(x => x[0] === cur) || (!admin && ADM.some(x => x[0] === cur))) cur = "sistema";
    const put = (u, b) => J(u, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) });
    const nav = b => `<button type="button" data-s="${b[0]}" aria-current="${b[0] === cur}" class="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${b[0] === cur ? "bg-blue-500/10 text-blue-600" : "text-ink hover:bg-slate-500/10"}"><svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${b[2]}"/></svg>${b[1]}</button>`;
    root.innerHTML = `<div class="flex flex-col gap-5 lg:flex-row lg:items-start">
      <nav id="snav" class="flex flex-wrap gap-1 rounded-2xl border border-line bg-card p-2 shadow-sm lg:w-60 lg:shrink-0 lg:flex-col">${SECT.map(nav).join("")}${admin ? `<div class="w-full px-3 pb-1 pt-3 psd-rot">Administração</div>${ADM.map(nav).join("")}` : ""}</nav>
      <div id="spane" class="flex min-w-0 flex-1 flex-col gap-5"></div></div>`;
    const msg = (id, t, err) => { const m = $("#" + id); if (m) { m.textContent = t; m.className = "text-sm font-semibold " + (err ? "text-red-600" : "text-emerald-600"); } };
    const avatar = u => u.avatar ? `<img src="/avatar/${u.id}?t=${Date.now()}" alt="Foto de ${esc(u.username)}" class="h-full w-full object-cover">` : esc((u.username || "?").slice(0, 1).toUpperCase());
    const semLogin = notice("<b>Login desligado neste computador.</b> O sistema está com <code>PSD_AUTH=off</code> (modo de desenvolvimento), por isso não há usuário para editar. Remova essa linha do arquivo <code>.env</code> e reinicie para usar contas.", "amber");
    /* update 8: «Acesso pelo celular» — o app passa a atender a rede da empresa; vale depois de reabrir o sistema */
    /* update 20: um endereço só, com o QR code; o mesmo vai nos convites e nos rascunhos do Gmail. Update 24: automático (IP atual do PC); o escolhido só vale se o PC estiver com ele */
    const celular = c => { const muda = c.ligado !== c.ativo;
      return `<label class="psd-switch"><input type="checkbox" id="celsw" ${c.ligado ? "checked" : ""} ${admin ? "" : "disabled"}><span class="tr" aria-hidden="true"></span><span class="tx"><b>Abrir o app pelo celular</b><small>${c.ligado ? "Ligado: celulares na mesma rede abrem o app com o mesmo login" : "Desligado: o app só abre neste computador"}</small></span></label>
        ${muda ? notice(`Feche e abra o sistema para ${c.ligado ? "ligar" : "desligar"} o acesso pelo celular.`, "amber") : ""}
        <div class="psd-qr"><img src="/api/sistema/qr.svg?t=${Date.now()}" alt="QR code do endereço ${esc(c.endereco)}" width="168" height="168">
          <div class="psd-qr-tx"><span class="psd-rot">Endereço do app no celular (${c.auto ? "automático" : "escolhido"})</span><b class="tabular-nums">${esc(c.endereco)}</b>
            ${c.presente ? "" : `<span class="psd-qr-av">${TW.ico("triangle-alert", "sm")}Este computador não está conectado à rede: o celular não vai abrir o app.</span>`}
            ${c.manual_ausente ? `<span class="psd-qr-av">${TW.ico("triangle-alert", "sm")}Este computador não está com o IP escolhido (${esc(c.manual)}): o app usa o atual, ${esc(c.ip)}.</span>` : ""}
            ${c.anterior ? `<span class="psd-qr-av">${TW.ico("triangle-alert", "sm")}O IP mudou: os convites enviados${c.anterior.em ? ` até ${ddmm(c.anterior.em)}` : ""} usavam ${esc(c.anterior.ip)} e não abrem mais. Envie de novo em Usuários.</span>` : ""}
            <span class="flex flex-wrap gap-2"><a class="${mini}" href="/api/sistema/qr.png" download>Baixar QR code</a>${admin ? `<button type="button" class="${mini}" id="celip">Trocar o endereço</button>${c.auto ? "" : `<button type="button" class="${mini}" id="celauto">Usar o automático</button>`}` : ""}</span></div></div>
        <div class="mt-2">${aviso("celm")}</div>`; };
    const acoes = (btn, id) =>`<div class="flex flex-wrap items-center gap-3 sm:col-span-2">${btn}${aviso(id)}</div>`;
    const PANES = {
      sistema: async () => { const s = await J("/api/sistema"), it = (l, v) => `<div class="psd-sis-i"><dt>${l}</dt><dd title="${esc(v)}">${esc(v)}</dd></div>`;
        return card(`Sistema <span class="psd-sis-on"><i></i>aberto</span>`, `<dl class="psd-sis">${it("Aberto desde", quando(s.aberto_em))}${it("Endereço", s.endereco)}${it("Mensagens do sistema", s.log || "na janela do iniciar.bat")}</dl>
          <div class="psd-sis-a"><button type="button" id="psd-fechar" class="psd-btn psd-btn-sair">${TW.ico("power", "sm")}Fechar o sistema</button>
            <p>O servidor para e as páginas abertas deixam de funcionar. Para abrir de novo, use o atalho «PERFECT Shock Data».${s.autofechar ? " Ele também fecha sozinho quando a última aba do app é fechada." : ""}</p></div>`)
          + card("Acesso pelo celular", celular(s.celular)); },
      perfil: () => !user ? semLogin : card("Meu perfil", `<div class="flex flex-wrap items-center gap-4"><div id="av" class="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-600 text-2xl font-bold text-white">${avatar(user)}</div>
          <div class="flex flex-col gap-1"><div class="flex flex-wrap items-center gap-2 text-lg font-semibold text-ink">${esc(user.username)} ${badge(user.role === "admin" ? "Administrador" : "Usuário", user.role === "admin" ? "violet" : "slate")}</div>
            <div class="text-sm text-mute">Conta criada em ${TW.dmy(user.created_at)}, último acesso ${user.last_login ? quando(user.last_login) : "—"}</div>
            <div class="mt-1 flex flex-wrap items-center gap-2"><label class="${botao} py-1.5 text-xs">Escolher foto<input type="file" id="avf" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>${user.avatar ? `<button type="button" class="${botao} py-1.5 text-xs" id="avd">Remover foto</button>` : ""}${aviso("avm")}</div></div></div>`)
        + card("Nome de usuário", sub("É o nome usado para entrar. Por segurança, confirme com a senha atual.") + `<form id="fu" class="grid gap-4 sm:grid-cols-2">${rot("Novo usuário", inp("username", `value="${esc(user.username)}" minlength="3" required autocomplete="username"`))}${rot("Senha atual", inp("password", 'type="password" required autocomplete="current-password"'))}${acoes(`<button class="${primario}" type="submit">Salvar usuário</button>`, "fum")}</form>`),
      seguranca: () => !user ? semLogin : card("Alterar senha", sub("Use ao menos 8 caracteres. A senha é guardada com hash: nem o administrador consegue lê-la.") + `<form id="fp" class="grid gap-4 sm:grid-cols-2">${rot("Senha atual", inp("old", 'type="password" required autocomplete="current-password"'), "", "sm:col-span-2")}
          ${rot("Nova senha", inp("new", 'type="password" minlength="8" required autocomplete="new-password"'))}${rot("Repita a nova senha", inp("new2", 'type="password" minlength="8" required autocomplete="new-password"'))}${acoes(`<button class="${primario}" type="submit">Alterar senha</button>`, "fpm")}</form>`)
        + card("Sessão", sub("A sessão expira sozinha após 12 horas.") + `<a class="${botao}" href="/logout">Sair deste computador</a>`),
      /* etapa 21: os textos de regra saíram das telas e ficam aqui (regras_telas.py), um cartão por tela, com o link de volta */
      telas: async () => { const d = await J("/api/regras-telas");
        return `<div class="flex flex-wrap gap-2 rounded-2xl border border-line bg-card p-3 shadow-sm">${d.map(t => `<a class="${mini}" href="#telas-${t.slug}" data-ir="${t.slug}">${esc(t.titulo)}</a>`).join("")}</div>`
          + d.map(t => `<section id="telas-${t.slug}" class="psd-regra scroll-mt-4">${card(esc(t.titulo), `<ul class="m-0 flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-ink">${t.itens.map(i => `<li>${i}</li>`).join("")}</ul>`,
              `<a class="${mini}" href="/${t.slug}">Abrir a tela</a>`)}</section>`).join(""); },
      aparencia: () => card("Aparência", sub("Escolha o modo de cor. Fica gravado neste navegador.") + `<div id="thm" class="inline-flex rounded-lg border border-line p-1">${[["light", "Claro"], ["dark", "Escuro"]].map(([t, l]) => `<button type="button" data-t="${t}" class="rounded-md px-4 py-1.5 text-sm font-semibold">${l}</button>`).join("")}</div>`),
      /* update 20: pedidos de acesso (perfil «pendente», vindos do «Criar acesso» do login) no topo; senha provisória (a pessoa cria a dela no 1º acesso);
         convite com QR code; vários usuários de uma vez */
      usuarios: async () => { const [d, sis] = await Promise.all([J("/api/admin/users"), J("/api/sistema").catch(() => null)]), pend = d.users.filter(u => u.role === "pendente").length;
        /* update 25 · Q4: o link pessoal da aprovação de IPI (/ipi/<usuário>) na linha de cada aprovador, para copiar ou mandar no WhatsApp */
        const end = sis && sis.celular ? sis.celular.endereco : location.origin;
        const linkIpi = u => { if (u.role !== "aprovador_ipi") return ""; const lk = `${end}/ipi/${encodeURIComponent(u.username)}`;
          const msg = `*Aprovação de IPI · PERFECT Shock Data*\nOlá, ${u.username}! Este é o seu link da aprovação de IPI:\n${lk}\n\nUsuário: *${u.username}*\nAbra no computador ou no celular conectado ao Wi-Fi da empresa.`;
          return `<span class="psd-ulk">${TW.ico("link", "sm")}<span class="r">Link da aprovação</span><a href="${esc(lk)}" target="_blank" rel="noopener">${esc(lk)}</a>
            <button type="button" class="${mini}" data-lkcp="${esc(lk)}">${TW.ico("copy", "sm")}Copiar link</button><a class="${mini}" href="${esc(waLink(u.telefone, msg))}" target="_blank" rel="noopener">${TW.ico("message-circle", "sm")}Enviar no WhatsApp</a></span>`; };
        const PERF = [["admin", "Administrador"], ["user", "Usuário"], ["aprovador_ipi", "Aprovador IPI"]];
        /* update 24: «convite até dd/mm» enquanto o link vale; sem senha e sem convite = «sem senha: envie o convite» */
        const estado = u => u.role === "pendente" ? badge("pediu acesso", "amber") : u.convite_ate && (u.sem_senha || u.trocar_senha) ? badge(`convite até ${ddmm(u.convite_ate)}`, "blue")
          : u.sem_senha ? badge("sem senha: envie o convite", "red") : u.trocar_senha ? badge("cria a senha no 1º acesso", "slate") : "";
        const contato = u => [u.telefone ? fone(u.telefone) : "", u.email || ""].filter(Boolean).map(esc).join(", ");
        const perfis = (sel, attr) => `<select ${attr} class="rounded-lg border border-line bg-card px-2 py-1 text-sm text-ink">${sel === "pendente" ? '<option value="pendente" selected>Aguardando liberação</option>' : ""}${PERF.map(([v, t]) => `<option value="${v}" ${sel === v ? "selected" : ""}>${t}</option>`).join("")}</select>`;
        return (pend ? notice(`<b>${nf(pend)} ${pend === 1 ? "pedido de acesso" : "pedidos de acesso"}</b> pelo «Criar acesso» da tela de entrada. Escolha o perfil para liberar, ou remova.`, "amber") : "")
          + card("Usuários", sub("Administradores podem alterar metas, regras, backups e usuários. Sempre existe ao menos um administrador.") + TW.table([{ h: "Usuário", nw: false }, { h: "Perfil" }, { h: "Último acesso" }, { h: "" }],
            d.users.map(u => [`<span class="flex flex-wrap items-center gap-1.5"><b>${esc(u.username)}</b>${u.id === d.me ? badge("você", "blue") : ""}${estado(u)}</span>${contato(u) ? `<small class="block text-xs text-mute">${contato(u)}</small>` : ""}${linkIpi(u)}`, perfis(u.role, `data-role="${u.id}"`),
              u.last_login ? TW.dmy(u.last_login) : "—", `<span class="flex gap-1">${u.role === "pendente" ? "" : `<button type="button" class="${mini}" data-rp="${u.id}" data-n="${esc(u.username)}">${u.id === d.me ? "Trocar senha" : "Senha provisória"}</button>`}
                ${u.id === d.me || u.role === "pendente" ? "" : `<button type="button" class="${mini}" data-cv="${u.id}" data-n="${esc(u.username)}">Convite</button>`}${u.id === d.me ? "" : `<button type="button" class="${mini}" data-du="${u.id}" data-n="${esc(u.username)}">Remover</button>`}</span>`]), { h: "max-h-[50vh]" })
            + `<div class="mt-2">${aviso("um")}</div>`)
          + card("Novos usuários", sub("Cadastre uma ou várias pessoas de uma vez. Depois de criar, envie o convite de cada uma: o link abre direto em «Crie a sua senha».")
            + `<form id="fn" class="flex flex-col gap-3"><div id="fnl" class="flex flex-col gap-3">${linhaNova()}</div>
              <button type="button" class="${mini} self-start" id="fnmais">${TW.ico("plus", "sm")} Outra pessoa</button>
              <div class="grid gap-4 sm:grid-cols-2">${rot("Senha provisória (opcional)", inp("password", 'type="password" minlength="6" autocomplete="new-password"'), "Deixe vazio para usar só o convite. Se preencher, mínimo de 6 caracteres e vale para todos.")}</div>
              <div class="flex flex-wrap items-center gap-3"><button class="${primario}" type="submit">Criar usuários</button>${aviso("fnm")}</div></form>`); },
      regras: async () => { const d = await J("/api/settings");
        return card("Regras de negócio", sub("Valem para listas, contadores, metas e sugestões de compra.") + `<form id="fr" class="grid gap-4 sm:grid-cols-2">
            ${rot("Somente itens cuja descrição contém", inp("only_description", `value="${esc(d.only_description)}" placeholder="vazio = todos os itens"`), `Padrão: ${esc(d.defaults.only_description)}. Sem acento nem diferença de maiúsculas.`)}
            ${rot("Usuário validador (USER_VALID)", inp("goal_valid_user", `value="${esc(d.goal_valid_user)}" required`), `Padrão: ${esc(d.defaults.goal_valid_user)}. Conta só item com USER_VALID igual a este (sem diferença de maiúsculas ou espaços).`)}
            ${rot("Como as metas contam", `<select name="goal_basis" class="${campo} font-normal"><option value="validacao" ${d.goal_basis === "validacao" ? "selected" : ""}>Validações do usuário (SUGESTÃO DES / R-D no ano da aprovação)</option><option value="recebido" ${d.goal_basis === "recebido" ? "selected" : ""}>Itens que chegaram a ITEM RECEBIDO no ano</option></select>`, "Padrão: validações.")}
            ${rot("Meta de lead time: amortecedores (dias)", inp("leadtime_meta_dias", `type="number" min="30" max="720" value="${esc(d.leadtime_meta_dias ?? 180)}" required`), "Padrão: 180 dias (6 meses). Usada na análise de prazos em Pedidos em Aberto.")}
            ${rot("Ler medidas com o Claude (API) na Validação", `<select name="validacao_ia" class="${campo} font-normal"><option value="0" ${d.validacao_ia ? "" : "selected"}>Desligada: as medidas são digitadas no desenho</option><option value="1" ${d.validacao_ia ? "selected" : ""}>Ligada: o Claude lê os desenhos (as imagens vão para a API da Anthropic)</option></select>`, "Padrão: desligada. Ligada, precisa da chave ANTHROPIC_API_KEY no ~/.perfect_shock_data/.env e do SDK anthropic.")}
            ${rot("Sugerir textos da ECO com o Claude (API)", `<select name="eco_ia" class="${campo} font-normal"><option value="1" ${d.eco_ia ? "selected" : ""}>Ligada: o Claude traduz a descrição (overview) e sugere o resumo do e-mail</option><option value="0" ${d.eco_ia ? "" : "selected"}>Desligada: o overview em inglês é digitado; o resumo sai da descrição</option></select>`, "Padrão: ligada. Só o texto da descrição vai para a API da Anthropic; precisa da chave ANTHROPIC_API_KEY no ~/.perfect_shock_data/.env.")}
            <div class="sm:col-span-2">${rot("Time da ECO (cópia do e-mail)", `<textarea name="eco_time" rows="4" class="${campo} font-normal" spellcheck="false">${esc(d.eco_time || "")}</textarea>`, `Um e-mail por linha. Vai em Cc no rascunho do Gmail de cada ECO. Padrão: ${esc((d.defaults.eco_time || "").split("\n").length)} pessoas do time.`)}</div>
            <div class="sm:col-span-2">${rot("Time do envio de amostra (cópia dos e-mails)", `<textarea name="envio_time" rows="4" class="${campo} font-normal" spellcheck="false">${esc(d.envio_time || "")}</textarea>`, "Um e-mail por linha. Vai em Cc nos 3 rascunhos de cada lote (frete, pedido e fornecedor). Começa igual ao time da ECO.")}</div>
            ${rot("Meta do FOB no Acompanhamento do envio de amostra (dias)", inp("envio_meta_fob", `type="number" min="1" max="365" value="${esc(d.envio_meta_fob ?? 30)}" required`), `Padrão: ${d.defaults.envio_meta_fob} dias do envio até o FOB do fornecedor.`)}
            ${rot("Meta do desenho no Acompanhamento do envio de amostra (dias)", inp("envio_meta_desenho", `type="number" min="1" max="365" value="${esc(d.envio_meta_desenho ?? 30)}" required`), `Padrão: ${d.defaults.envio_meta_desenho} dias do envio até o desenho do fornecedor.`)}
            ${acoes(`<button class="${primario}" type="submit">Salvar regras</button><a class="${botao}" href="/metas">Editar metas do ano</a>`, "frm")}</form>`)
          + card("Como as metas contam", `<ul class="m-0 flex list-disc flex-col gap-2 pl-5 text-sm text-ink"><li><b>Validações</b> (padrão): itens com USER_VALID = usuário validador e LINHA «Amortecedor», separados pela SUGESTÃO (<b>DES</b> = DESENVOLVIMENTO, <b>R-D</b> = REDESENVOLVIMENTO), no ano da DATA_APROVACAO.</li>
            <li><b>DESENVOLVIMENTO</b> (sempre): status chegou a <b>ITEM RECEBIDO</b> no ano <u>e</u> tem a validação do usuário. <b>Itens recebidos</b> (opção): REDESENVOLVIMENTO = foi de <b>PENDENTE CONFIRMAÇÃO</b> a <b>ITEM RECEBIDO</b> no ano <u>e</u> tem a validação do usuário.</li><li>Cada código conta uma vez por ano.</li></ul>`)
          + card("Fornecedores de amostra", sub("Dados que vão para as planilhas e os e-mails do Envio de amostra. O 1º contato recebe o «Dear …» do e-mail em inglês.") + `<div class="grid gap-4 lg:grid-cols-3">${(d.fornecedores || []).map(f => `<div class="rounded-2xl border border-line bg-card p-4 text-sm">
              <div class="flex items-center justify-between gap-2"><b class="text-lg text-ink">${esc(f.fornecedor)}</b><button type="button" class="${mini}" data-forn="${esc(f.fornecedor)}">Editar</button></div>
              <div class="mb-3 mt-1 text-xs font-semibold text-mute">${esc(f.ex)}</div>
              <dl class="m-0 grid gap-x-2 gap-y-1" style="grid-template-columns:5rem 1fr">${[["Endereço", f.endereco], ["CEP", f.cep], ["Telefone", f.telefone]].map(([k, v]) => `<dt class="text-mute">${k}</dt><dd class="m-0 ${v ? "text-ink" : "font-semibold text-amber-700"}">${esc(v || "preencher")}</dd>`).join("")}</dl>
              <div class="mt-3 flex flex-col">${f.contatos.length ? f.contatos.map((c, i) => `<div class="flex items-center gap-2 border-t border-line py-1.5"><b class="text-ink">${esc(c.nome)}</b><span class="truncate text-mute">${esc(c.email)}</span>${i ? "" : badge("Dear", "blue")}</div>`).join("") : '<span class="font-semibold text-amber-700">sem contato</span>'}</div></div>`).join("")}</div>`); },
      servidor: () => '<div id="srvpanel" class="flex flex-col"></div>',
      backups: async () => { const d = await J("/api/backups");
        return card("Backups", sub(`Banco local: <code>${esc(d.db)}</code>, ${nf(d.size / 1048576, 2)} MB. Antes de cada atualização aplicada e de cada restauração o sistema cria um backup automático.`)
            + `<div class="flex flex-wrap items-center gap-2"><button type="button" class="${primario}" id="bk">Criar backup agora</button><a class="${botao}" href="/api/export/configuracoes.xlsx">${window.PSDTW.ico("download", "sm")} Baixar Excel</a>${aviso("bkm")}</div>`)
          + card(`Backups guardados (${nf(d.backups.length)})`, d.backups.length ? TW.table([{ h: "Arquivo" }, { h: "Data" }, { h: "Tamanho", r: true }, { h: "" }],
              d.backups.map(b => [esc(b.name), esc(b.date), nf(b.size / 1048576, 2) + " MB", `<span class="flex gap-1"><a class="${mini}" href="/api/backups/${encodeURIComponent(b.name)}">Baixar</a><button type="button" class="${mini}" data-rs="${esc(b.name)}">Restaurar</button></span>`]), { h: "max-h-[55vh]" }) : empty("Nenhum backup ainda.")); }
    };
    const wire = {
      sistema() {          /* o clique em «Fechar o sistema» (#psd-fechar) é tratado em app.js, com a confirmação */
        const sw = $("#celsw"); if (sw) sw.onchange = async () => { try { await put("/api/sistema/celular", { ligado: sw.checked }); show(); } catch (e) { sw.checked = !sw.checked; msg("celm", e.message, true); } };
        const ip = $("#celip"); if (ip) ip.onclick = async () => { const v = await PSDTW.confirmar({ titulo: "Endereço do app no celular", texto: "Por padrão o app usa o IP atual deste computador. Escolha um IP só se a TI reservar um para ele: vale enquanto o computador estiver com esse IP.",
            campo: { tipo: "text", rotulo: "IP (ex.: 192.168.0.179)", min: 7 }, botao: "Salvar endereço", icone: "settings" });
          if (v) try { await put("/api/sistema/celular", { ip: v }); show(); } catch (e) { msg("celm", e.message, true); } };
        const au = $("#celauto"); if (au) au.onclick = async () => { try { await put("/api/sistema/celular", { ip: "auto" }); show(); } catch (e) { msg("celm", e.message, true); } };          /* update 24 */
      },
      perfil() {
        const f = $("#avf"); if (f) f.onchange = async () => { if (!f.files[0]) return; const fd = new FormData(); fd.append("file", f.files[0]); msg("avm", "Enviando…"); try { await J("/api/auth/avatar", { method: "POST", body: fd }); location.reload(); } catch (e) { msg("avm", e.message, true); } };
        const d = $("#avd"); if (d) d.onclick = async () => { try { await J("/api/auth/avatar", { method: "DELETE" }); location.reload(); } catch (e) { msg("avm", e.message, true); } };
        const fu = $("#fu"); if (fu) fu.onsubmit = async e => { e.preventDefault(); try { await post("/api/auth/username", Object.fromEntries(new FormData(fu))); msg("fum", "Usuário alterado."); setTimeout(() => location.reload(), 600); } catch (er) { msg("fum", er.message, true); } };
      },
      seguranca() {
        const fp = $("#fp"); if (fp) fp.onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(fp)); if (v.new !== v.new2) return msg("fpm", "As senhas novas não conferem.", true);
          try { await post("/api/auth/password", { old: v.old, new: v.new }); fp.reset(); msg("fpm", "Senha alterada."); } catch (er) { msg("fpm", er.message, true); } };
      },
      telas() {
        const ir = s => { const el = document.getElementById("telas-" + s); if (!el) return; $$(".psd-regra.on").forEach(x => x.classList.remove("on")); el.classList.add("on"); el.scrollIntoView({ block: "start" }); };
        $("#spane").onclick = e => { const a = e.target.closest("[data-ir]"); if (!a) return; e.preventDefault(); history.replaceState(null, "", location.pathname + "#telas-" + a.dataset.ir); ir(a.dataset.ir); };
        if (alvo) { ir(alvo.slice(6)); alvo = ""; }
      },
      aparencia() { const mark = (t = psdTheme.get()) => $$("#thm button").forEach(b => { const on = b.dataset.t === t; /* com a onda, o tema muda um instante depois: marca o escolhido */ b.setAttribute("aria-pressed", on); b.className = "rounded-md px-4 py-1.5 text-sm font-semibold " + (on ? "bg-blue-600 text-white" : "text-ink hover:bg-slate-500/10"); });
        mark(); $("#thm").onclick = e => { const b = e.target.closest("[data-t]"); if (b && b.dataset.t !== psdTheme.get()) { psdTheme.set(b.dataset.t, b); mark(b.dataset.t); } }; },          // update 6: a onda nasce do botão clicado
      usuarios() {
        const pane = $("#spane");
        pane.onchange = async e => { const r = e.target.closest("[data-role]"); if (!r) return; const libera = !!r.querySelector('option[value="pendente"]');
          try { await put("/api/admin/users/" + r.dataset.role, { role: r.value }); if (libera) { PSDTW.toast("Acesso liberado: a pessoa já pode entrar com a senha que escolheu no pedido."); show(); } else msg("um", "Perfil atualizado."); } catch (er) { msg("um", er.message, true); show(); } };
        pane.onclick = async e => { const rp = e.target.closest("[data-rp]"), du = e.target.closest("[data-du]"), cv = e.target.closest("[data-cv]");
          if (e.target.closest("#fnmais")) { $("#fnl").insertAdjacentHTML("beforeend", linhaNova()); $$("#fnl [name=username]").pop().focus(); return; }
          if (e.target.closest("[data-tira]")) { const l = e.target.closest(".psd-unovo"); if ($$("#fnl .psd-unovo").length > 1) l.remove(); else l.querySelector("[name=username]").value = ""; return; }
          if (cv) return convite([{ id: +cv.dataset.cv, username: cv.dataset.n }], 0, show);
          const lk = e.target.closest("[data-lkcp]"); if (lk) { const ok = await copiar(lk.dataset.lkcp); PSDTW.toast(ok ? "Link copiado." : "Não deu para copiar: selecione o link e copie.", { tom: ok ? undefined : "aviso" }); return; }
          if (rp) { const eu = rp.textContent.startsWith("Trocar");
            const pw = await PSDTW.confirmar({ titulo: eu ? "Trocar a sua senha" : `Senha provisória de ${rp.dataset.n}`, texto: eu ? "" : "Passe a senha à pessoa: no primeiro acesso ela cria a dela.",
              campo: { tipo: "password", rotulo: eu ? "Nova senha (mínimo 8 caracteres)" : "Senha provisória (mínimo 6 caracteres)", min: eu ? 8 : 6 }, botao: "Salvar senha", icone: "settings" });
            if (pw) try { await put("/api/admin/users/" + rp.dataset.rp, { password: pw }); PSDTW.toast(eu ? "Senha alterada." : `Senha provisória de ${rp.dataset.n} salva.`); show(); } catch (er) { PSDTW.erro(er); } }
          if (du && await PSDTW.confirmar({ titulo: `Remover o usuário ${du.dataset.n}?`, texto: "Ele deixa de entrar no sistema.", nota: "Não dá para desfazer: para voltar, cadastre o usuário de novo.", botao: "Remover", perigo: true }))
            try { await J("/api/admin/users/" + du.dataset.du, { method: "DELETE" }); PSDTW.toast(`Usuário ${du.dataset.n} removido.`); show(); } catch (er) { PSDTW.erro(er); } };
        const fn = $("#fn"); fn.onsubmit = async e => { e.preventDefault();
          const usuarios = $$("#fnl .psd-unovo").map(l => ({ username: l.querySelector("[name=username]").value.trim(), role: l.querySelector("[name=role]").value })).filter(x => x.username);
          if (!usuarios.length) return msg("fnm", "Escreva ao menos um usuário.", true);
          try { const r = await post("/api/admin/users", { usuarios, password: fn.querySelector("[name=password]").value });
            PSDTW.toast(`${r.criados.length === 1 ? "Usuário criado" : r.criados.length + " usuários criados"}: ${r.criados.join(", ")}.${r.erros.length ? " Não criados: " + r.erros.join("; ") : ""}`, { tom: r.erros.length ? "aviso" : undefined }); show();
            if (r.ids && r.ids.length) convite(r.ids.map((id, k) => ({ id, username: r.criados[k] })), 0, show); }          /* update 24: o convite de cada um, em sequência */
          catch (er) { msg("fnm", er.message, true); } };
      },
      regras() { const fr = $("#fr"); fr.onsubmit = async e => { e.preventDefault(); try { await put("/api/settings", Object.fromEntries(new FormData(fr))); msg("frm", "Regras salvas. Listas, contadores e metas já usam o novo critério."); } catch (er) { msg("frm", er.message, true); } };
        /* update 32: cadastro do fornecedor de amostra (EX, endereço, CEP, telefone e contatos, um por linha: «Nome <e-mail>») */
        root.querySelectorAll("[data-forn]").forEach(b => b.onclick = async () => { const f = (await J("/api/envios/fornecedores")).find(x => x.fornecedor === b.dataset.forn); if (!f) return;
          const d = Object.assign(document.createElement("dialog"), { className: "psd-confirm" }), cls = "rounded-lg border border-line bg-card px-3 py-2 text-ink font-normal";
          const c = (rot, nome, val, tag = "input") => `<label class="flex flex-col gap-1"><span class="text-sm font-semibold text-ink">${rot}</span>${tag === "textarea" ? `<textarea name="${nome}" rows="4" spellcheck="false" class="${cls}">${esc(val)}</textarea>` : `<input name="${nome}" value="${esc(val)}" class="${cls}">`}</label>`;
          d.innerHTML = `<form method="dialog"><div class="c-body"><span class="c-ico">${PSDTW.ico("pencil", "lg")}</span><div class="min-w-0 flex-1"><h3>Fornecedor ${esc(f.fornecedor)}</h3>
            <div class="mt-3 grid gap-3">${c("Código EX", "ex", f.ex)}${c("Endereço", "endereco", f.endereco)}<div class="grid gap-3 sm:grid-cols-2">${c("CEP", "cep", f.cep)}${c("Telefone", "telefone", f.telefone)}</div>
            ${c("Contatos (um por linha: Nome &lt;e-mail&gt;; o 1º recebe o «Dear»)", "contatos", f.contatos.map(x => `${x.nome} <${x.email}>`).join("\n"), "textarea")}</div><p class="c-note" data-err></p></div></div>
            <div class="c-acts"><button type="button" class="psd-btn" data-r="0">Cancelar</button><button type="submit" class="psd-btn prim">Salvar</button></div></form>`;
          const fim = () => { d.close(); d.remove(); };
          d.addEventListener("click", e => { if (e.target.closest('[data-r="0"]') || e.target === d) fim(); });
          d.addEventListener("cancel", e => { e.preventDefault(); fim(); });
          d.querySelector("form").addEventListener("submit", async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
            const contatos = String(v.contatos || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^(.*?)\s*<\s*([^>]+)\s*>\s*$/); return m ? { nome: m[1].trim(), email: m[2].trim() } : { nome: "", email: l }; });
            try { await put("/api/envios/fornecedores/" + encodeURIComponent(f.fornecedor), { ...v, contatos }); fim(); PSDTW.toast(`Fornecedor ${f.fornecedor} salvo.`); show(); } catch (er) { d.querySelector("[data-err]").textContent = er.message; } });
          document.body.appendChild(d); d.showModal(); d.querySelector("input").focus(); }); },
      servidor() { servidor($("#srvpanel")); },
      backups() {
        $("#bk").onclick = async () => { $("#bk").disabled = true; try { await post("/api/backups"); show(); } catch (e) { $("#bk").disabled = false; msg("bkm", e.message, true); } };
        $$("[data-rs]").forEach(b => b.onclick = async () => {
          if (!await PSDTW.confirmar({ titulo: "Restaurar este backup?", texto: b.dataset.rs, nota: "O banco atual é substituído. Antes, um backup do estado atual é criado (dá para voltar por ele).", botao: "Restaurar", perigo: true, icone: "history" })) return;
          try { const r = await post("/api/backups/restore", { name: b.dataset.rs }); PSDTW.toast("Backup do estado anterior: " + r.safety, { titulo: "Banco restaurado", fixo: true }); show(); } catch (e) { PSDTW.erro(e); } });
      }
    };
    const show = async () => { const pane = $("#spane"); pane.onclick = pane.onchange = null; try { pane.innerHTML = await PANES[cur](); wire[cur](); } catch (e) { pane.innerHTML = notice(esc(e.message), "red"); } };
    $("#snav").onclick = e => { const b = e.target.closest("[data-s]"); if (!b) return; cur = b.dataset.s; history.replaceState(null, "", location.pathname + location.search + "#" + cur);
      $$("#snav [data-s]").forEach(x => { const on = x === b; x.setAttribute("aria-current", on); x.className = x.className.replace(/bg-blue-500\/10 text-blue-600|text-ink hover:bg-slate-500\/10/, on ? "bg-blue-500/10 text-blue-600" : "text-ink hover:bg-slate-500/10"); }); show(); };
    show();
  }
  PSD.tela("configuracoes", configuracoes);
})();
