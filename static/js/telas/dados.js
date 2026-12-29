/* Tela · Dados e importação (update 50 · Q7): a barra do servidor e quatro abas (?aba=).
   · atualizar — planilhas com o nome de sempre: verificação (/api/update/check, nada gravado) e «Aplicar» (/api/update/apply: backup + grava só o que falta).
   · mapear    — uma planilha qualquer: categoria, aba e colunas escolhidas à mão; simulação e confirmação (/api/import/*).
   · historico — últimas 200 importações, «Gravadas» × «Só verificação» (?status=); o Excel segue o filtro (queries.history · counts; test_25).
   · fontes    — prioridade 1–9 de cada fonte e os dados de planilhas novas guardados como vieram.
   Endereços antigos (/atualizacao, /importacao, /fontes) redirecionam para cá (app.ANTIGAS). */
(function () {
  const { $, esc, J, post, root, fail, dlg } = PSD;
  const TW = window.PSDTW, { nf, badge, kpi, notice, empty, ico } = TW;
  const ABAS = [["atualizar", "Atualizar"], ["mapear", "Importar escolhendo colunas"], ["historico", "Histórico"], ["fontes", "Fontes"]];
  const mini = "rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink hover:bg-slate-500/10 no-underline";
  const quando = s => s ? `${TW.dmy(s)} ${String(s).slice(11, 16)}` : "–", cel = n => n ? nf(n) : '<span class="text-mute">–</span>', alerta = (n, tom) => n ? `<b class="${tom}">${nf(n)}</b>` : '<span class="text-mute">0</span>';
  const corta = (t, w) => `<span class="block ${w} truncate" title="${esc(t || "")}">${esc(t || "–")}</span>`;

  function dados() {
    const F = TW.filtros("dados", ["aba", "status"]), atual = () => ABAS.some(([a]) => a === F.get().aba) ? F.get().aba : "atualizar"; let hist = null;
    root.innerHTML = `<div class="psd-pilha"><div id="dsv" class="psd-sinc"></div><div id="dab" class="psd-seg" role="group" aria-label="O que fazer com os dados"></div><div id="dcorpo" class="psd-pilha"></div></div>`;
    const abas = () => { const n = hist ? { historico: hist.counts.todas, fontes: hist.sources.length } : {};
      $("#dab").innerHTML = ABAS.map(([a, l]) => `<button type="button" data-aba="${a}" aria-pressed="${a === atual()}">${l}${n[a] != null ? ` <span class="psd-vn">${nf(n[a])}</span>` : ""}</button>`).join(""); };
    const historico = async () => { hist = await J("/api/history"); abas(); return hist; };
    const abrir = () => { abas(); TELA[atual()]($("#dcorpo")); };

    /* ---- servidor ---- */
    const servidor = async () => { const st = await J("/api/pipeline/status"); if (!$("#dsv")) return;
      $("#dsv").innerHTML = `<span class="psd-dot ${st.last_status === "erro" ? "vencida" : st.last_ok_at ? "ok" : ""}" aria-hidden="true"></span><b>Servidor SQL</b><span class="text-mute">${st.running ? "sincronizando agora" : !st.configured ? "não configurado" : st.last_ok_at ? `última sincronização em ${quando(st.last_ok_at)}, ${nf(st.items || 0)} itens` : "nunca sincronizado"}</span>
        ${st.last_status === "erro" && st.last_error ? `<span class="text-red-600">${esc(st.last_error)}</span>` : ""}<button type="button" id="dsinc" class="psd-btn" ${st.running || !st.configured ? "disabled" : ""}>${ico("refresh-cw", "sm")}${st.running ? "Sincronizando…" : "Sincronizar agora"}</button>`; };
    $("#dsv").addEventListener("click", async e => { const b = e.target.closest("#dsinc"); if (!b) return; b.disabled = true;
      try { await post("/api/pipeline/sync"); window.psdSyncPoll && window.psdSyncPoll(() => servidor().catch(fail)); } catch (er) { TW.erro(er); } servidor().catch(fail); });
    addEventListener("psd-synced", () => servidor().catch(() => { }));

    /* ---- atualizar ---- */
    function atualizar(el) {
      el.innerHTML = `${TW.zonaPlanilha({ id: "uf", titulo: "Enviar planilhas com o nome de sempre", multiplo: true })}
        <div class="flex flex-wrap items-center gap-2"><button type="button" id="uf-folder" class="psd-btn">Verificar a pasta bases_exemplo</button><span id="uf-names" class="text-sm text-mute">Primeiro a verificação, sem gravar nada. Depois «Aplicar», com backup antes.</span></div>
        <p id="uf-msg" class="m-0 text-sm text-mute" role="status" hidden></p><div id="uf-out" class="psd-pilha"></div>`;
      const msg = (t, err) => { const m = $("#uf-msg"); if (!m) return; m.hidden = !t; m.textContent = t; m.className = "m-0 text-sm " + (err ? "font-semibold text-red-600" : "text-mute"); };
      const show = (res, applied) => { const out = $("#uf-out"); if (!out) return; const t = res.totals, todo = t.new + t.updated;
        out.innerHTML = `<div class="grid grid-cols-2 gap-4 lg:grid-cols-4">${kpi("Novos", nf(t.new), applied ? "inseridos" : "seriam inseridos", "green")}${kpi("Atualizados", nf(t.updated), applied ? "complementados" : "seriam complementados")}
            ${kpi("Já existiam", nf(t.present), "nada a fazer", "slate")}${kpi("Sem vínculo", nf(t.unmatched), "guardados como vieram", "amber")}</div>`
          + TW.table([{ h: "Planilha" }, { h: "Tipo de dado" }, { h: "Linhas lidas", r: true }, { h: "Novos", r: true }, { h: "Atualizados", r: true }, { h: "Já existiam", r: true }, { h: "Sem vínculo", r: true }, { h: "Avisos", nw: false }],
            res.results.map(r => { const c = r.counts || {};
              return [`<b>${esc(r.file)}</b>`, esc(r.label || "–"), r.status === "ok" ? nf(r.rows) : badge(r.status, r.status === "erro" ? "red" : "amber"),
                cel(c.new), cel(c.updated), cel(c.present), cel(c.unmatched), `<span class="block min-w-[16rem] text-xs text-mute">${(r.messages || []).slice(0, 3).map(esc).join("<br>")}</span>`]; }), { h: "max-h-[55vh]" })
          + (applied ? notice(`Atualização aplicada. Backup criado: <code>${esc(res.backup || "—")}</code>${res.equivalences ? ", equivalências recalculadas" : ""}. <a class="psd-lk" href="/dados?aba=historico">Ver histórico</a>`)
            : todo ? `<div><button type="button" id="uf-apply" class="psd-btn prim">Aplicar atualização (${nf(t.new)} novos, ${nf(t.updated)} atualizados)</button></div>`
            : notice("O banco já está em dia com estas planilhas: nada a inserir."));
        const ap = $("#uf-apply"); if (ap) ap.onclick = async () => { ap.disabled = true; msg("Aplicando… (backup + gravação)");
          try { const r = await post("/api/update/apply", { token: res.token }); msg(""); show(r, true); historico().catch(() => { });
            TW.toast(`${nf(r.totals.new)} novo(s) e ${nf(r.totals.updated)} atualizado(s) gravados. Backup antes: ${r.backup || "—"}.`, { titulo: "Atualização aplicada" }); } catch (e) { ap.disabled = false; msg(e.message, true); TW.erro(e); } }; };
      const check = async (fd, arquivos = []) => { msg("Lendo as planilhas e comparando com o banco… pode levar alguns segundos (o cadastro do Protheus e a Fraga levam mais)."); $("#uf-out").innerHTML = TW.carregando("Lendo as planilhas…");
        try { const r = await TW.enviar("/api/update/check", fd, arquivos); msg(""); show(r, false); historico().catch(() => { }); } catch (e) { const o = $("#uf-out"); if (o) o.innerHTML = ""; msg(e.message, true); TW.erro(e); } };
      TW.ligarPlanilha("#uf", { multiplo: true, receber: fs => { $("#uf-names").textContent = fs.length + " arquivo(s): " + fs.map(f => f.name).join(", "); const fd = new FormData(); fs.forEach(f => fd.append("files", f)); check(fd, fs); } });
      $("#uf-folder").onclick = () => { $("#uf-names").textContent = ""; const fd = new FormData(); fd.append("folder", "1"); check(fd); };
    }

    /* ---- importar escolhendo colunas ---- */
    const CONTA = { new: "novos", updated: "produtos complementados/atualizados", replaced: "linhas anteriores desta fonte substituídas", conflicts: "conflitos (valor atual preservado)", duplicates: "duplicidades ignoradas", unmatched: "sem produto no catálogo (guardadas sem vínculo, ligam sozinhas quando o produto entrar)", errors: "erros", pendencies: "pendências geradas", relinked: "ligadas a produtos agora" };
    function mapear(el) {
      let fid = null;
      el.innerHTML = `<section class="imp psd-pilha">${TW.zonaPlanilha({ id: "imp-file", titulo: "Enviar uma planilha e escolher as colunas" })}
        <div class="imp-row"><label>Categoria<select id="imp-cat" disabled><option>Escolha depois do envio</option></select></label><label>Aba da planilha<select id="imp-sheet" disabled></select></label>
          <label>Se o valor divergir do cadastrado<select id="imp-policy"><option value="keep">Manter o atual e abrir pendência</option><option value="overwrite">Usar o valor da planilha</option></select></label></div>
        <p id="imp-msg" class="imp-msg m-0" role="status" hidden></p>
        <div id="imp-map" class="psd-pilha" hidden><h3 class="m-0">Colunas</h3><div class="tbl"><table id="imp-map-tbl"></table></div><h3 class="m-0">Primeiras linhas</h3><div class="tbl"><table id="imp-sample"></table></div>
          <div><button type="button" class="psd-btn prim" id="imp-run">Validar (simulação)</button></div><div id="imp-result" class="notice" hidden></div></div></section>`;
      const msg = (t, err) => { const m = $("#imp-msg"); m.hidden = !t; m.textContent = t || ""; m.classList.toggle("err", !!err); };
      const previa = async () => { msg("Gerando prévia…");
        const sh = $("#imp-sheet").value, q = new URLSearchParams({ file_id: fid }); if (sh && sh !== "(csv)") q.set("sheet", sh);
        let d; try { d = await J("/api/import/preview?" + q); } catch (e) { return msg(e.message, true); }
        if (!d.rows_total) { $("#imp-map").hidden = true; return msg("Esta planilha está vazia.", true); }
        const cols = Object.keys(d.mapping), n = cols.filter(c => d.mapping[c]).length, op = s => '<option value="">(ignorar)</option>' + d.fields.map(f => `<option ${f === s ? "selected" : ""}>${esc(f)}</option>`).join("");
        msg(`${nf(d.rows_total)} linhas, cabeçalho na linha ${d.header_row + 1}, ${n} de ${cols.length} colunas reconhecidas pelo cabeçalho.`);
        $("#imp-map-tbl").innerHTML = "<tr><th>Coluna da planilha</th><th>Campo</th><th>Exemplo</th></tr>" + cols.map(c => `<tr class="${d.mapping[c] ? "" : "unmapped"}"><td>${esc(c)}</td><td><select data-col="${esc(c)}">${op(d.mapping[c])}</select></td><td>${esc((d.sample[0] || {})[c])}</td></tr>`).join("");
        $("#imp-sample").innerHTML = "<tr>" + cols.map(c => `<th>${esc(c)}</th>`).join("") + "</tr>" + d.sample.map(l => "<tr>" + cols.map(c => `<td>${esc(l[c])}</td>`).join("") + "</tr>").join("");
        $("#imp-map").hidden = false; $("#imp-result").hidden = true; };
      TW.ligarPlanilha("#imp-file", { receber: async ([file]) => { msg("Lendo arquivo…"); $("#imp-map").hidden = true;
        const fd = new FormData(); fd.append("file", file); let d;
        try { d = await TW.enviar("/api/import/upload", fd, [file]); } catch (e) { return msg(e.message, true); }
        fid = d.file_id; const op = l => l.map(x => `<option>${esc(x)}</option>`).join("");
        $("#imp-cat").innerHTML = op(d.categories); $("#imp-sheet").innerHTML = op(d.sheets); $("#imp-cat").disabled = $("#imp-sheet").disabled = false; previa(); } });
      $("#imp-sheet").onchange = previa;
      const rodar = async confirm => { const box = $("#imp-result"), mapping = {}; document.querySelectorAll("#imp-map-tbl select").forEach(s => { if (s.value) mapping[s.dataset.col] = s.value; });
        box.hidden = false; box.textContent = confirm ? "Importando…" : "Simulando…"; let d;
        try { d = await post("/api/import/run", { file_id: fid, sheet: $("#imp-sheet").value, category: $("#imp-cat").value, mapping, confirm, policy: $("#imp-policy").value }); }
        catch (e) { box.innerHTML = `<b>Não foi possível ${confirm ? "importar" : "validar"}.</b> ${esc(e.message)}`; return; }
        const it = Object.entries(d.counts).filter(([, v]) => v).map(([k, v]) => `<li><b>${nf(v)}</b> ${CONTA[k] || esc(k)}</li>`).join("");
        box.innerHTML = `<b>${confirm ? "Importação concluída" : "Simulação"}: ${esc(d.label)}</b> (${nf(d.rows)} linhas lidas, nenhuma descartada)<ul>${it || "<li>Nenhuma alteração.</li>"}</ul>`
          + (d.messages.length ? `<details><summary>Avisos e erros (${d.messages.length})</summary><ul>${d.messages.map(m => `<li>${esc(m)}</li>`).join("")}</ul></details>` : "")
          + (confirm ? `<p>Lote ${d.batch_id} registrado.${d.backup ? ` Backup anterior: <code>${esc(d.backup)}</code>.` : ""} <a href="/dados?aba=historico">Ver histórico</a></p>` : '<p>Nada foi gravado. <button type="button" class="psd-btn prim" id="imp-confirm">Confirmar importação</button></p>');
        const b = $("#imp-confirm"); if (b) b.onclick = () => rodar(true); historico().catch(() => { }); };
      $("#imp-run").onclick = () => rodar(false);
    }

    /* ---- histórico ---- */
    async function verHistorico(el) {
      if (!hist) el.innerHTML = TW.carregando("Lendo o histórico…");
      const h = hist || await historico(), st = F.get().status || "todas", b = h.batches.filter(x => st === "todas" || x.status === st), STL = { ok: ["Gravada", "green"], simulado: ["Só verificação", "slate"] };
      if (atual() !== "historico") return;
      el.innerHTML = `<div class="flex flex-wrap items-center gap-2">${[["todas", "Todas"], ["ok", "Gravadas"], ["simulado", "Só verificação"]].map(([v, l]) => `<button type="button" data-st="${v}" aria-pressed="${st === v}" class="psd-chip">${l}<span class="n">${nf(h.counts[v] || 0)}</span></button>`).join("")}
          <span class="text-xs text-mute">últimas ${nf(h.counts.todas)}, mais recentes primeiro</span><span class="ml-auto">${TW.botao("Baixar Excel", { href: `/api/export/fontes.xlsx${st === "todas" ? "" : "?status=" + st}`, icone: "download" })}</span></div>`
        + (h.counts.todas ? TW.table([{ h: "Quando" }, { h: "Arquivo" }, { h: "Aba" }, { h: "Tipo de dado" }, { h: "Lidas", r: true }, { h: "Novos", r: true }, { h: "Atualizados", r: true }, { h: "Conflitos", r: true }, { h: "Erros", r: true }, { h: "Situação" }],
            b.map(x => [quando(x.imported_at), corta(x.filename, "max-w-[18rem]"), esc(x.sheet || "–"), esc(x.category || "–"), nf(x.rows_read), nf(x.rows_new), nf(x.rows_updated), alerta(x.rows_conflict, "text-amber-700"), alerta(x.rows_error, "text-red-600"), badge(...(STL[x.status] || [x.status, "amber"]))]), { h: "max-h-[62vh]" })
          : empty("Nenhuma importação ainda. Use a aba «Atualizar»."));
    }

    /* ---- fontes ---- */
    async function fontes(el) {
      if (!hist) el.innerHTML = TW.carregando("Lendo as fontes…");
      const h = hist || await historico(); if (atual() !== "fontes") return;
      el.innerHTML = TW.table([{ h: "Fonte" }, { h: "Tipo de dado" }, { h: "Importações", r: true }, { h: "Dados avulsos" }, { h: "Prioridade" }],
        h.sources.map(s => [corta(s.name, "max-w-[16rem]"), esc(s.category || "–"), nf(s.imports),
          s.generic_rows ? `<span class="flex gap-1"><button type="button" class="${mini}" data-gv="${s.id}">Ver ${nf(s.generic_rows)} linha(s)</button><a class="${mini}" href="/api/sources/${s.id}/export.xlsx">${ico("download", "sm")} Baixar Excel</a></span>` : '<span class="text-mute">–</span>',
          `<select data-src="${s.id}" aria-label="Prioridade de ${esc(s.name)}" class="rounded-lg border border-line bg-card px-2 py-1 text-sm text-ink">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<option ${n === s.priority ? "selected" : ""}>${n}</option>`).join("")}</select>`]), { h: "max-h-[65vh]" });
    }
    async function avulsos(id, pg) {          /* dados de planilhas novas, guardados como vieram */
      try {
        const d = await J(`/api/sources/${id}/rows?page=${pg}`), pages = Math.max(1, Math.ceil(d.total / d.size)); dlg.classList.add("wide");
        dlg.innerHTML = `<div class="dh"><div><h2>${esc(d.name)}</h2><p>${nf(d.total)} linha(s) guardada(s) como vieram da planilha.</p></div><div><a class="btn ghost" href="/api/sources/${id}/export.xlsx">${ico("download", "sm")} Baixar Excel</a> <button class="btn ghost" data-close>Fechar</button></div></div>`
          + TW.table(d.columns.map(c => ({ h: esc(c) })), d.rows.map(r => d.columns.map(c => esc(r[c] ?? ""))), { h: "max-h-[60vh]" })
          + (pages > 1 ? `<div class="mt-3 flex items-center justify-center gap-3 text-sm text-mute"><button type="button" class="${mini}" id="gv-p" ${pg < 2 ? "disabled" : ""}>‹</button> Página ${pg} de ${pages} <button type="button" class="${mini}" id="gv-n" ${pg >= pages ? "disabled" : ""}>›</button></div>` : "");
        dlg.addEventListener("close", () => dlg.classList.remove("wide"), { once: true });
        const a = $("#gv-p", dlg), b = $("#gv-n", dlg); if (a) a.onclick = () => avulsos(id, pg - 1); if (b) b.onclick = () => avulsos(id, pg + 1);
        if (!dlg.open) dlg.showModal();
      } catch (e) { fail(e); }
    }

    const TELA = { atualizar, mapear, historico: el => verHistorico(el).catch(fail), fontes: el => fontes(el).catch(fail) };
    $("#dab").addEventListener("click", e => { const b = e.target.closest("[data-aba]"); if (b) { F.set({ aba: b.dataset.aba === "atualizar" ? "" : b.dataset.aba, status: "" }); abrir(); } });
    $("#dcorpo").addEventListener("click", e => { const c = e.target.closest("[data-st]"), g = e.target.closest("[data-gv]"); if (c) { F.set({ status: c.dataset.st === "todas" ? "" : c.dataset.st }); abrir(); } else if (g) avulsos(+g.dataset.gv, 1); });
    $("#dcorpo").addEventListener("change", async e => { const s = e.target.closest("[data-src]"); if (!s) return;
      try { await post("/api/sources/" + s.dataset.src, { priority: +s.value }); hist.sources.find(x => x.id === +s.dataset.src).priority = +s.value; TW.toast("Prioridade salva."); } catch (er) { TW.erro(er); } });
    abrir(); servidor().catch(fail); if (!hist) historico().catch(fail);
  }
  PSD.tela("dados", dados);
})();
