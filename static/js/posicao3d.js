/* Update 30 (maquete maquetes/update30_maquete.html aprovada em 09/12/2026): posição do amortecedor no veículo, em «Raio-X».
   Este arquivo monta o cartão (palco, etiquetas, vistas, Tela cheia, rodapé) e escolhe o carro; o desenho e a animação ficam em raiox.js
   (módulo ES, Three.js 0.187 + GSAP 3.15), carregado só quando o primeiro painel aparece.
   O carro sai das medidas reais do modelo e da geração (static/modelos3d/dimensoes.json, pesquisadas na web, com a fonte de cada linha).
   Medida que falta usa a típica da carroceria (marcada «≈»); modelo fora da tabela vira sedã típico; moto não desenha carro.
   Modelo real (piloto): static/modelos3d/<montadora>-<modelo>-<ano de início da geração>.glb (ex.: honda-civic-2011.glb; tools/modelo3d.py baixa e reduz)
   troca a carroceria gerada só nessa geração; <montadora>-<modelo>.glb vale para todas. O autor (creditos.json) aparece no rodapé.
   Update 31: pílula «Pintura | Raio-X» no canto de baixo (Pintura é o padrão; o motor troca em m.modo).
   Uso: const p = PSD3D.painel(el, { mini }); p.mostrar({ make, model, texto, anos, axle, side, code }). */
(function () {
  "use strict";
  const SRC = (document.currentScript && document.currentScript.src) || "/static/js/posicao3d.js";
  const URL_RX = SRC.replace("posicao3d.js", "raiox.js"), URL_DIM = SRC.replace("js/posicao3d.js", "modelos3d/dimensoes.json");
  const DIR = "/static/modelos3d/";
  /* medidas típicas (mm: comprimento, largura, altura, entre-eixos) de cada carroceria, para o que a pesquisa não achou */
  const TIPICO = { sedan: [4500, 1760, 1460, 2650], hatch: [3950, 1700, 1480, 2500], suv: [4400, 1820, 1660, 2640], picape: [5300, 1850, 1800, 3100],
    van: [5300, 1950, 2350, 3300], caminhao: [7000, 2400, 2900, 4000], onibus: [12000, 2550, 3300, 6000] };
  const NOME = { sedan: "sedã", hatch: "hatch", suv: "SUV", picape: "picape", van: "van", caminhao: "caminhão", onibus: "ônibus", moto: "moto" };
  const APELIDO = { VW: "VOLKSWAGEN", GM: "CHEVROLET", "MERCEDES BENZ": "MERCEDES-BENZ", MERCEDES: "MERCEDES-BENZ", JAC: "JAC MOTORS", "CITROËN": "CITROEN" };
  const LADO = { direito: "lado direito", esquerdo: "lado esquerdo", ambos: "LD e LE" };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const cap = s => String(s || "").toLowerCase().replace(/(^|[\s-])\S/g, x => x.toUpperCase());
  const up = s => String(s || "").toUpperCase().replace(/\s+/g, " ").trim();
  const slug = k => k.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const m2 = n => (n / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  let motor = null, dims = null, proprios = null, creditos = null;
  const carregarMotor = () => motor || (motor = import(URL_RX));
  const tabela = () => dims || (dims = fetch(URL_DIM).then(r => r.ok ? r.json() : {}).catch(() => ({})));
  const modelosProprios = () => proprios || (proprios = fetch("/api/modelos3d").then(r => r.ok ? r.json() : []).catch(() => []));
  const autores = () => creditos || (creditos = fetch(DIR + "creditos.json").then(r => r.ok ? r.json() : {}).catch(() => ({})));

  /* a linha da tabela: montadora|modelo exatos; senão sem a última palavra (versão), uma a uma: com o texto da aplicação junto, «L200» + «TRITON» acha a L200 Triton; sem montadora, o modelo único com esse nome */
  function achar(D, make, model) {
    const mk = APELIDO[up(make)] || up(make), md = up(model).split(" ");
    for (let n = md.length; n > 0; n--) {
      const m = md.slice(0, n).join(" ");
      if (mk && D[mk + "|" + m]) return { k: mk + "|" + m, g: D[mk + "|" + m] };
      if (!mk) { const ks = Object.keys(D).filter(k => k.endsWith("|" + m)); if (ks.length === 1) return { k: ks[0], g: D[ks[0]] }; }
    }
    return null;
  }
  /* a geração: a que mais cobre os anos da aplicação (empate: a com mais medidas); fora de todas, a mais próxima; sem anos, a mais recente */
  function geracao(gens, ini, fim) {
    const com = gens.filter(g => g[4].some(v => v != null)), lista = com.length ? com : gens;
    if (ini == null) return lista[lista.length - 1];
    const pts = g => { const a = g[0] ?? -1e4, b = g[1] ?? 3000, cobre = Math.min(b, fim) - Math.max(a, ini), dist = cobre >= 0 ? 0 : -cobre;
      return [cobre >= 0 ? cobre + 1 : 0, -dist, g[4].filter(v => v != null).length]; };
    return lista.slice().sort((x, y) => { const p = pts(x), q = pts(y); return q[0] - p[0] || q[1] - p[1] || q[2] - p[2]; })[0];
  }
  /* o carro para o motor: metros, «tip» marca a medida típica; entre-eixos nunca maior que 72% do comprimento */
  function carro(a, D, glbs) {
    const anos = String(a.anos || "").match(/(\d{4})\D*(\d{4})?/), ini = anos ? +anos[1] : null, fim = anos ? +(anos[2] || new Date().getFullYear()) : null;
    const r = achar(D, a.make, [a.model, a.texto].filter(Boolean).join(" ")), g = r ? geracao(r.g, ini, fim) : null, tipo = g ? g[3] : "sedan";
    if (tipo === "moto") return { moto: true };
    const t = TIPICO[tipo] || TIPICO.sedan, m = g ? g[4] : [null, null, null, null], tip = m.map(v => v == null);
    let [L, W, H, WB] = m.map((v, i) => v == null ? t[i] : v);
    if (tip[0] && !tip[3]) L = Math.max(L, WB / .6); if (tip[3]) WB = Math.min(WB, L * .62); WB = Math.min(WB, L * .72);
    const k = r ? r.k : "", s = slug(k.replace("|", "-")), sg = s && g && g[0] ? s + "-" + g[0] : "", arq = [sg, s].find(x => x && glbs.includes(x)) || "";
    return { id: [k || up(a.make) + "|" + up(a.model), g && g[0], g && g[2]].join("~"), tipo, L: L / 1000, W: W / 1000, H: H / 1000, WB: WB / 1000, tip,
      glb: arq ? DIR + arq + ".glb" : null, arq, ger: g ? g[2] : "", per: g && g[0] ? `${g[0]}–${g[1] || ""}` : (a.anos || ""), fonte: g ? g[5] : "", achou: !!r };
  }

  function painel(el, o = {}) {
    el.classList.add("psd-3d"); if (o.mini) el.classList.add("psd-3d-mini");
    el.innerHTML = `<div class="rx-palco"><canvas aria-label="Veículo em 3D: arraste para girar, use a roda para aproximar"></canvas>
        <div class="rx-hud"><div class="rx-tit"><b data-nome></b><span data-ger></span></div><div class="rx-med" data-med></div></div>
        <div class="rx-aviso" data-aviso>Carregando o veículo…</div>
        <span class="rx-seg rx-modo" role="group" aria-label="Aparência"><button type="button" data-m="pintura" aria-pressed="true">Pintura</button><button type="button" data-m="raiox" aria-pressed="false">Raio-X</button></span>
        <div class="rx-ctl"><span class="rx-seg" role="group" aria-label="Vista">${[["foco", "Foco"], ["tres", "3/4"], ["lado", "Lateral"], ["cima", "De cima"]].map(([v, l], i) => `<button type="button" data-v="${v}" aria-pressed="${i === 0}">${l}</button>`).join("")}</span>
          <span class="dir"><button type="button" class="rx-bt" data-rep>Repetir</button><button type="button" class="rx-bt" data-cheio aria-pressed="false">Tela cheia</button></span></div></div>
      <div class="rx-pe"><svg width="30" height="52" viewBox="0 0 30 52" aria-hidden="true" data-planta></svg><div class="rx-onde" data-onde></div>
        <div class="rx-lg"><span><i style="background:var(--rx-amort)"></i>este item</span><span><i style="background:var(--rx-amort-out)"></i>outras posições</span></div></div>`;
    const $ = s => el.querySelector(s), aviso = $("[data-aviso]"), btCheio = $("[data-cheio]");
    let m = null, mp = null, pedido = 0, falhas = 0;
    const vistas = v => el.querySelectorAll(".rx-seg [data-v]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
    $(".rx-seg").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b || !m) return; vistas(b.dataset.v); m.irPara(b.dataset.v); });
    $(".rx-modo").addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (!b || !m) return; el.querySelectorAll(".rx-modo [data-m]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); m.modo(b.dataset.m); });
    $("[data-rep]").addEventListener("click", () => { if (m) { vistas("foco"); m.repetir(); } });
    const cheio = on => { el.classList.toggle("cheio", on); btCheio.textContent = on ? "Fechar" : "Tela cheia"; btCheio.setAttribute("aria-pressed", String(on)); if (on) btCheio.focus(); };
    btCheio.addEventListener("click", () => cheio(!el.classList.contains("cheio")));
    const esc_ = e => { if (!el.isConnected) { document.removeEventListener("keydown", esc_); return; } if (e.key === "Escape" && el.classList.contains("cheio")) cheio(false); };
    document.addEventListener("keydown", esc_);

    /* a = aplicação: { make, model, anos, axle: dianteiro|traseiro|cabine|direção, side: direito|esquerdo|ambos, code } */
    async function mostrar(a, denovo) {
      const n = ++pedido, [D, glbs, cr] = await Promise.all([tabela(), modelosProprios(), autores()]); if (n !== pedido) return;
      const c = carro(a, D, glbs), lado = a.side || null;
      const roda = a.axle === "dianteiro" || a.axle === "traseiro";          /* cabine e direção não ficam na roda: nenhum acende */
      const texto = a.axle && !roda ? `Amortecedor de ${a.axle}` : a.axle ? `${cap(a.axle)} · ${lado ? LADO[lado] || lado : "lado não informado"}` : "Eixo não informado";
      $("[data-nome]").textContent = [cap(a.make), cap(a.model)].filter(Boolean).join(" ") || "Veículo";
      $("[data-ger]").textContent = c.moto ? "moto" : [c.ger, c.per, NOME[c.tipo]].filter(Boolean).join(" · ");
      const tips = c.tip || [];
      $("[data-med]").innerHTML = c.moto ? "" : tips.every(Boolean) ? `<b>medida típica</b><br>${esc(NOME[c.tipo])}` : `<b>${[c.L, c.W, c.H].map((v, i) => (tips[i] ? "≈ " : "") + m2(v * 1000)).join(" × ")} m</b><br>comprimento × largura × altura`;
      const host = c.fonte ? c.fonte.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : "";
      const origem = c.moto ? "" : !c.achou ? "modelo sem medida pesquisada · sedã típico" : tips.every(Boolean) ? `medida típica de ${NOME[c.tipo]}`
        : `medidas: <a href="${esc(c.fonte)}" target="_blank" rel="noopener">${esc(host)}</a>${tips.some(Boolean) ? " (≈ típica)" : ""}`;
      const au = c.arq && cr[c.arq], modelo = au ? `modelo 3D: <a href="${esc(au.url)}" target="_blank" rel="noopener">${esc(au.nome)}</a>, ${esc(au.autor)} (${esc(au.licenca)})` : "";          /* CC BY: citar o autor */
      $("[data-onde]").innerHTML = `${esc(texto)}<small>${[esc(a.code || ""), origem, modelo].filter(Boolean).join(" · ")}</small>`;
      const on = (e, l) => a.axle === e && (!lado || lado === "ambos" || lado === l);
      $("[data-planta]").innerHTML = `<rect x="5" y="2" width="20" height="48" rx="8" fill="none" stroke="var(--mut)" stroke-width="1.5"/>` +
        [["dianteiro", "esquerdo", 5, 12], ["dianteiro", "direito", 25, 12], ["traseiro", "esquerdo", 5, 40], ["traseiro", "direito", 25, 40]]
          .map(([e, l, x, y]) => `<circle cx="${x}" cy="${y}" r="4.2" fill="${on(e, l) ? "var(--rx-amort)" : "var(--card)"}" stroke="${on(e, l) ? "var(--rx-amort)" : "var(--mut)"}" stroke-width="1.5"/>`).join("");
      $("canvas").setAttribute("aria-label", `${$("[data-nome]").textContent} em 3D; amortecedor do item: ${texto}`);
      vistas("foco");
      if (c.moto) { aviso.hidden = false; aviso.textContent = "Moto: o painel desenha só carros, utilitários, caminhões e ônibus. A posição está no rodapé."; return; }
      if (!m) {
        aviso.hidden = false; if (!denovo) { falhas = 0; aviso.textContent = "Carregando o veículo…"; }
        try { m = await (mp || (mp = carregarMotor().then(x => x.painel(el)))); }
        catch (e) {          /* depois de uma falha da placa de vídeo o Chrome nega o 3D por 2 minutos: tenta de novo a cada 15 s; passando disso, a placa ficou desligada até fechar o navegador */
          mp = null; if (n !== pedido) return;
          const webgl = /WebGL/i.test(String(e && e.message)), espera = webgl && ++falhas < 12;
          aviso.textContent = espera ? "O navegador pausou o 3D. Ele volta sozinho em até 2 minutos." : webgl ? "O navegador desligou o 3D (aceleração gráfica). Feche todas as janelas dele e abra o sistema de novo." : "Não deu para carregar o 3D.";
          if (espera) setTimeout(() => { if (n === pedido && el.isConnected) mostrar(a, true); }, 15000);
          return;
        }
        if (n !== pedido) return;
      }
      aviso.hidden = true;
      m.mostrar(c, { axle: roda ? a.axle : null, side: lado || "ambos", code: a.code || "", texto });
    }
    return { mostrar };
  }
  window.PSD3D = { painel, achar, geracao };
})();
