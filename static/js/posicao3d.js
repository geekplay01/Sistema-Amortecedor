/* Update 29 · Q7 (maquete aprovada em 09/12/2026): posição do amortecedor no veículo, em 3D (Three.js 0.187, MIT, em static/vendor/three).
   O carro-base da montadora (carroceria do kit Kenney Car Kit, CC0, em static/modelos3d) aparece translúcido nos tons do app; os amortecedores do item
   ficam em --amort, as outras posições em --amort-out. Arrastar gira, a roda aproxima; vistas 3/4, Lateral e De cima (frente para cima).
   Um arquivo static/modelos3d/<montadora>.glb (ex.: toyota.glb) troca a carroceria genérica; as rodas dele precisam se chamar wheel-front-left etc.
   (sem elas, as posições saem das medidas da carroceria). Uso: const p = PSD3D.painel(el, { mini }); p.mostrar({ make, model, anos, axle, side, code }). */
(function () {
  "use strict";
  /* veículo-base de cada montadora (o mais frequente dela nas aplicações em 09/12/2026) e a carroceria do kit que mais se parece com ele */
  const BASE = { TOYOTA: ["Toyota Corolla", "sedan"], HONDA: ["Honda Civic", "sedan"], CITROEN: ["Citroën C3", "hatchback-sports"], NISSAN: ["Nissan Sentra", "sedan"],
    FIAT: ["Fiat Uno", "hatchback-sports"], FORD: ["Ford Ka", "hatchback-sports"], JEEP: ["Jeep Compass", "suv"], PEUGEOT: ["Peugeot 208", "hatchback-sports"],
    CHEVROLET: ["Chevrolet Tracker", "suv"], HYUNDAI: ["Hyundai Tucson", "suv"], KIA: ["Kia Sportage", "suv"], MITSUBISHI: ["Mitsubishi Pajero", "suv"],
    VOLKSWAGEN: ["VW Saveiro", "truck"], BYD: ["BYD Song Plus", "suv"], "LAND ROVER": ["Land Rover Freelander 2", "suv"], RENAULT: ["Renault Sandero", "hatchback-sports"],
    VOLVO: ["Volvo XC60", "suv"], "MERCEDES-BENZ": ["Mercedes-Benz Sprinter", "van"], CHERY: ["Chery Cielo", "sedan"], GWM: ["GWM Ora 03", "hatchback-sports"],
    "JAC MOTORS": ["JAC T40", "suv"], AGRALE: ["Agrale 6000", "delivery"], BMW: ["BMW X1", "suv"], SUZUKI: ["Suzuki Sidekick", "suv"], "ASIA MOTORS": ["Asia Towner", "van"],
    DODGE: ["Dodge Journey", "suv"], IVECO: ["Iveco Stralis", "truck-flat"], SCANIA: ["Scania R 124", "truck-flat"], AUDI: ["Audi A4", "sedan"], LIFAN: ["Lifan 320", "hatchback-sports"],
    MINI: ["Mini Cooper", "hatchback-sports"], RAM: ["Ram Rampage", "truck"], SUBARU: ["Subaru Forester", "suv"], CHRYSLER: ["Chrysler PT Cruiser", "hatchback-sports"],
    MARCOPOLO: ["Marcopolo Volare", "van"], VOLARE: ["Volare", "van"], SEAT: ["Seat Ibiza", "hatchback-sports"], SMART: ["Smart Fortwo", "hatchback-sports"], "ALFA ROMEO": ["Alfa Romeo 155", "sedan"] };
  const APELIDO = { VW: "VOLKSWAGEN", GM: "CHEVROLET", "MERCEDES BENZ": "MERCEDES-BENZ", MERCEDES: "MERCEDES-BENZ", JAC: "JAC MOTORS", "CITROËN": "CITROEN" };
  const NOME = { sedan: "sedã", "hatchback-sports": "hatch", suv: "SUV", truck: "picape", van: "van", delivery: "caminhão leve", "truck-flat": "caminhão" };
  const LADO = { direito: "lado direito", esquerdo: "lado esquerdo", ambos: "LD e LE" };
  const DIR = "/static/modelos3d/";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const cap = s => String(s || "").toLowerCase().replace(/(^|[\s-])\S/g, x => x.toUpperCase());
  const chave = mk => { const k = String(mk || "").toUpperCase().replace(/\s+/g, " ").trim(); return APELIDO[k] || k; };
  const slug = k => k.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  /* Three.js só carrega quando o primeiro painel aparece (módulos ES pelo import map de page.html) */
  let libs = null, proprios = null;
  const carregarLibs = () => libs || (libs = Promise.all([import("three"), import("three/addons/loaders/GLTFLoader.js"), import("three/addons/controls/OrbitControls.js")])
    .then(([THREE, g, o]) => ({ THREE, loader: new g.GLTFLoader(), OrbitControls: o.OrbitControls, cache: {} })));
  const modelosProprios = () => proprios || (proprios = fetch("/api/modelos3d").then(r => r.ok ? r.json() : []).catch(() => []));

  function painel(el, o = {}) {
    el.classList.add("psd-3d"); if (o.mini) el.classList.add("psd-3d-mini");
    el.innerHTML = `<div class="cab"><h3>Posição no veículo</h3><div class="base" data-base></div></div>
      <div class="palco"><canvas aria-label="Veículo em 3D: arraste para girar, use a roda para aproximar"></canvas><div class="carregando" data-carr>Carregando o modelo…</div>
        <span class="psd-seg sm vistas" role="group" aria-label="Vista">${[["tres", "3/4"], ["lado", "Lateral"], ["cima", "De cima"]].map(([v, l], i) => `<button type="button" data-v="${v}" aria-pressed="${i === 0}">${l}</button>`).join("")}</span></div>
      <div class="pe"><span class="onde" data-onde></span><span class="lgs"><span class="lg"><i style="background:var(--amort)"></i>este item</span><span class="lg"><i style="background:var(--amort-out)"></i>outras posições</span></span></div>`;
    const cv = el.querySelector("canvas"), carr = el.querySelector("[data-carr]");
    let L = null, rnd, cena, cam, ctl, chao, carro = null, amorts = [], geo = null, vista = "tres", sel = null, atual = null, pedido = 0;
    const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    const escuro = () => document.documentElement.dataset.theme === "dark";

    const iniciar = async () => {
      if (L) return true;
      try { L = await carregarLibs(); } catch (e) { carr.textContent = "Não deu para carregar o 3D."; return false; }
      const T = L.THREE;
      try { rnd = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { carr.textContent = "Este navegador não mostra 3D (WebGL desligado)."; return false; }
      rnd.setPixelRatio(Math.min(2, devicePixelRatio));
      cena = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, 0.01, 200);
      ctl = new L.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.enablePan = false; ctl.maxPolarAngle = Math.PI * 0.49;
      cena.add(new T.HemisphereLight(0xffffff, 0x8a94a8, 2.4));
      const sol = new T.DirectionalLight(0xffffff, 1.8); sol.position.set(4, 7, 5); cena.add(sol);
      chao = new T.Mesh(new T.CircleGeometry(1, 48), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.08 })); chao.rotation.x = -Math.PI / 2; cena.add(chao);
      const tam = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; rnd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
      new ResizeObserver(tam).observe(cv); tam();
      (function laco() { if (!el.isConnected) { rnd.dispose(); return; } requestAnimationFrame(laco); ctl.update(); rnd.render(cena, cam); })();
      return true;
    };

    const materialAmort = on => new L.THREE.MeshStandardMaterial({ color: new L.THREE.Color(css(on ? "--amort" : "--amort-out")), roughness: 0.45, metalness: 0.3,
      transparent: !on, opacity: on ? 1 : 0.7, emissive: new L.THREE.Color(on ? css("--amort") : "#000"), emissiveIntensity: on ? 0.25 : 0 });
    /* um amortecedor: corpo (tubo) embaixo, haste fina em cima, coxim e olhal */
    const amortecedor = R => { const T = L.THREE, g = new T.Group(), c = R * 2.1, rt = R * 0.22;
      const tubo = new T.Mesh(new T.CylinderGeometry(rt, rt, c * 0.58, 24)); tubo.position.y = c * 0.29;
      const haste = new T.Mesh(new T.CylinderGeometry(rt * 0.38, rt * 0.38, c * 0.42, 16)); haste.position.y = c * 0.79;
      const coxim = new T.Mesh(new T.CylinderGeometry(rt * 1.5, rt * 1.5, rt * 0.5, 24)); coxim.position.y = c;
      const olhal = new T.Mesh(new T.TorusGeometry(rt * 0.75, rt * 0.28, 10, 20)); olhal.rotation.y = Math.PI / 2;
      [tubo, haste, coxim, olhal].forEach(m => g.add(m)); return g; };
    const modelo = async nome => { if (!L.cache[nome]) L.cache[nome] = L.loader.loadAsync(DIR + nome + ".glb"); return (await L.cache[nome]).scene.clone(true); };

    const montar = async (nome, n) => {
      const T = L.THREE, m = await modelo(nome); if (n !== pedido) return;
      if (carro) cena.remove(carro); amorts.forEach(a => cena.remove(a.obj)); amorts = [];
      carro = m; cena.add(carro);
      const esc_ = escuro();
      carro.traverse(x => { if (!x.isMesh) return;
        const roda = /wheel/i.test(x.name) || /wheel/i.test(x.parent && x.parent.name);
        /* carroceria nos tons do app (sem a cor do kit), translúcida; rodas escuras e meio transparentes para ver o amortecedor atrás */
        x.material = new T.MeshStandardMaterial({ color: roda ? (esc_ ? 0x3a4256 : 0x2b3142) : (esc_ ? 0x9aa4b8 : 0x7d8aa6), roughness: 0.7, metalness: 0.05, transparent: true, opacity: roda ? 0.5 : 0.18, depthWrite: false });
        if (!roda) x.add(new T.LineSegments(new T.EdgesGeometry(x.geometry, 30), new T.LineBasicMaterial({ color: esc_ ? 0xc8d0e6 : 0x4a5570, transparent: true, opacity: esc_ ? 0.45 : 0.55 }))); });
      carro.updateMatrixWorld(true);
      const caixa = new T.Box3().setFromObject(carro), c = caixa.getCenter(new T.Vector3()), s = caixa.getSize(new T.Vector3());
      const rodas = {};
      carro.traverse(x => { const mt = (x.name || "").toLowerCase().match(/wheel-(front|back)-(left|right)/); if (mt && !rodas[mt[0]]) rodas[mt[0]] = new T.Box3().setFromObject(x); });
      if (!Object.keys(rodas).length)          /* modelo próprio sem rodas nomeadas: quatro posições pelas medidas (frente em +Z, esquerda em +X, como o kit) */
        for (const f of ["front", "back"]) for (const l of ["left", "right"]) { const p = new T.Vector3(c.x + (l === "left" ? 1 : -1) * s.x * 0.38, caixa.min.y + s.y * 0.18, c.z + (f === "front" ? 1 : -1) * s.z * 0.33), r = s.y * 0.16;
          rodas[`wheel-${f}-${l}`] = new T.Box3(p.clone().addScalar(-r), p.clone().addScalar(r)); }
      geo = { c, d: Math.max(s.x, s.y, s.z), frente: 1, esq: 1 };
      const W = Object.entries(rodas), centro = b => b.getCenter(new T.Vector3());
      const fz = W.filter(([k]) => k.includes("front")).map(([, b]) => centro(b).z), lx = W.filter(([k]) => k.includes("left")).map(([, b]) => centro(b).x);
      if (fz.length) geo.frente = Math.sign(fz[0] - c.z) || 1;
      if (lx.length) geo.esq = Math.sign(lx[0] - c.x) || 1;
      for (const [k, b] of W) { const p = centro(b), sz = b.getSize(new T.Vector3()), lado = Math.sign(p.x - c.x);
        const obj = amortecedor(sz.y / 2); obj.position.set(p.x - lado * sz.x * 0.8, p.y, p.z); obj.rotation.z = lado * 0.16;
        cena.add(obj); amorts.push({ obj, eixo: k.includes("front") ? "dianteiro" : "traseiro", lado: k.includes("left") ? "esquerdo" : "direito" }); }
      chao.scale.setScalar(geo.d * 0.62); chao.position.set(c.x, caixa.min.y + 0.001, c.z);
      pintar(); irPara(vista); carr.hidden = true;
    };
    const pintar = () => amorts.forEach(a => { const on = !!(sel && sel.eixo && a.eixo === sel.eixo && (sel.lado === "ambos" || a.lado === sel.lado));
      a.obj.traverse(x => { if (x.isMesh) x.material = materialAmort(on); }); });
    const irPara = v => { vista = v; if (!geo) return; const { c, d, frente, esq } = geo, V = L.THREE.Vector3;
      const alvo = v === "lado" ? new V(c.x - esq * d * 2.0, c.y + d * 0.12, c.z) : v === "cima" ? new V(c.x, c.y + d * 2.9, c.z - frente * d * 0.55) : new V(c.x - esq * d * 1.2, c.y + d * 0.7, c.z + frente * d * 1.3);
      ctl.target.copy(c); cam.position.copy(alvo); ctl.update(); };

    el.querySelector(".vistas").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return;
      el.querySelectorAll(".vistas [data-v]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); if (L) irPara(b.dataset.v); else vista = b.dataset.v; });
    document.addEventListener("psd-theme", () => { if (el.isConnected && atual) mostrar(atual); });

    /* a = aplicação: { make, model, anos, axle: dianteiro|traseiro, side: direito|esquerdo|ambos, code } */
    async function mostrar(a) {
      atual = a; const n = ++pedido, k = chave(a.make), b = BASE[k], proprio = (await modelosProprios()).includes(slug(k));
      sel = { eixo: a.axle || null, lado: a.side || "ambos" };
      el.querySelector("[data-base]").innerHTML = proprio ? `Base: <b>${esc(cap(k))}</b><br>modelo próprio` : b ? `Base: <b>${esc(b[0])}</b><br>${NOME[b[1]]}` : `Sem base para ${esc(cap(k) || "a montadora")}<br><b>sedã</b>`;
      el.querySelector("[data-onde]").innerHTML = (a.axle ? `${cap(a.axle)}, ${a.side ? LADO[a.side] || a.side : "lado não informado"}` : "Eixo não informado")
        + `<small>${esc([cap(a.make), cap(a.model), a.anos].filter(Boolean).join(" "))}${a.code ? " · " + esc(a.code) : ""}</small>`;
      carr.hidden = false; carr.textContent = "Carregando o modelo…";
      if (!(await iniciar()) || n !== pedido) return;
      try { await montar(proprio ? slug(k) : b ? b[1] : "sedan", n); } catch (e) { if (n === pedido) { carr.hidden = false; carr.textContent = "Não deu para abrir o modelo 3D."; } }
    }
    return { mostrar };
  }
  window.PSD3D = { painel, BASE };
})();
