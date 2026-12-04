/* Update 15/16 · festividade do mês na tela de entrada (templates/login.html). Desenhos fixos (SVG) + animação contínua e leve no canvas
   (pausa com a aba escondida); com «reduzir movimento» os desenhos já aparecem parados. Carnaval e Páscoa pela data de cada
   ano; ?festa=natal (anonovo, carnaval, pascoa, maes, junina, pais, independencia, rosa, azul, nenhuma) mostra qualquer uma. Sem nada externo. */
(function () {
  const painel = document.querySelector(".lg-marca"), cv = document.getElementById("lg-festa"), deco = document.getElementById("lg-deco"), frase = document.getElementById("lg-frase");
  if (!painel || !cv || !deco) return;
  const parado = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Páscoa (algoritmo gregoriano anônimo) e Carnaval (terça, 47 dias antes) */
  const pascoa = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mes - 1, dia); };
  const qual = hoje => { const y = hoje.getFullYear(), m = hoje.getMonth() + 1, p = pascoa(y), carn = new Date(p.getTime() - 47 * 864e5);
    if (m === 1) return "anonovo"; if (m === carn.getMonth() + 1) return "carnaval"; if (m === p.getMonth() + 1) return "pascoa";
    return { 5: "maes", 6: "junina", 7: "junina", 8: "pais", 9: "independencia", 10: "rosa", 11: "azul", 12: "natal" }[m] || null; };
  let festa = null;
  try { const q = new URLSearchParams(location.search).get("festa"); festa = q === "nenhuma" ? null : q || qual(new Date()); } catch (e) { festa = qual(new Date()); }

  /* ---------- desenhos fixos (SVG) ---------- */
  const bandeiras = (cores, n = 16) => { let s = '<svg class="fx fx-bandeiras" viewBox="0 0 1000 90" preserveAspectRatio="none"><path class="fio" d="M0 18 Q500 62 1000 18"/>';
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = t * 1000, y = 18 + 44 * 4 * t * (1 - t) * .5 * 2; const c = cores[i % cores.length];
      s += `<g class="b" style="animation-delay:${(i % 4) * .15}s"><path d="M${x - 16} ${y} L${x + 16} ${y} L${x} ${y + 30} Z" fill="${c}"/></g>`; }
    return s + "</svg>"; };
  const luzes = () => { let s = '<svg class="fx fx-luzes" viewBox="0 0 1000 70" preserveAspectRatio="none"><path d="M0 14 Q250 50 500 18 T1000 16" stroke="rgb(255 255 255/.45)" stroke-width="1.5" fill="none"/>';
    const cs = ["#F6A019", "#E72B3B", "#64C4E9", "#34D399", "#FFFFFF"];
    for (let i = 0; i < 22; i++) { const x = 20 + i * 45, y = i < 11 ? 14 + 34 * Math.sin(Math.PI * i / 11) * .9 : 18 + 18 * Math.sin(Math.PI * (i - 11) / 11) * -.6 + 6; s += `<circle cx="${x}" cy="${y + 8}" r="6" fill="${cs[i % cs.length]}"/>`; }
    return s + "</svg>"; };
  const fogueira = () => `<svg class="fx fx-fogueira" viewBox="0 0 100 100"><path d="M18 92 L82 78 M18 78 L82 92" stroke="#8B5A2B" stroke-width="7" stroke-linecap="round"/>
    <path class="chama" d="M50 80 C30 74 30 52 42 40 C42 52 50 54 50 54 C48 40 56 24 62 16 C62 30 74 40 72 58 C70 72 62 80 50 80 Z" fill="#F6A019"/>
    <path class="chama" d="M50 80 C40 76 40 62 48 56 C48 64 54 66 54 66 C54 58 58 52 60 48 C64 58 64 74 50 80 Z" fill="#E72B3B"/></svg>`;
  const ovos = () => `<svg class="fx fx-ovos" viewBox="0 0 170 90"><path d="M118 36 C112 6 124 0 128 28 M138 34 C140 4 152 4 146 32" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".9"/>
    <ellipse cx="132" cy="58" rx="24" ry="20" fill="#fff" opacity=".9"/>
    <g><ellipse cx="34" cy="62" rx="20" ry="26" fill="#F6A019"/><path d="M15 56 Q34 46 53 56" stroke="#fff" stroke-width="3" fill="none"/><path d="M16 68 Q34 78 52 68" stroke="#E72B3B" stroke-width="3" fill="none"/></g>
    <g><ellipse cx="80" cy="66" rx="18" ry="23" fill="#64C4E9"/><path d="M63 62 L70 56 L77 62 L84 56 L91 62 L97 57" stroke="#fff" stroke-width="3" fill="none"/></g></svg>`;
  const laco = cor => `<svg class="fx fx-laco" viewBox="0 0 86 110"><path d="M24 104 L54 42 C62 24 54 8 43 8 C32 8 24 24 32 42 L62 104" stroke="${cor}" stroke-width="13" stroke-linejoin="round" fill="none"/></svg>`;          /* laço de campanha (fita cruzada) */
  const fitas = () => `<svg class="fx fx-fitas" viewBox="0 0 1000 120" preserveAspectRatio="none"><path d="M0 30 C200 0 300 70 500 36 S800 0 1000 34" stroke="#22A35A" stroke-width="16" fill="none" opacity=".9"/>
    <path d="M0 56 C200 26 300 96 500 62 S800 26 1000 60" stroke="#F6C619" stroke-width="12" fill="none" opacity=".9"/></svg>`;
  const serpentinas = () => `<svg class="fx fx-fitas" viewBox="0 0 1000 120" preserveAspectRatio="none" fill="none" stroke-width="5" stroke-linecap="round">
    <path d="M60 0 C40 30 100 40 80 70 S120 100 100 120" stroke="#F6A019"/><path d="M380 0 C400 26 340 44 370 70 S330 96 360 120" stroke="#64C4E9"/>
    <path d="M700 0 C680 30 740 44 712 72 S760 98 736 120" stroke="#E72B3B"/><path d="M930 0 C950 24 900 50 934 74" stroke="#A890F2"/></svg>`;
  const estouros = () => { const b = (cx, cy, r, c) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283, r1 = r * .35, r2 = r * (i % 2 ? .75 : 1);
      return `<path d="M${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1} L${cx + Math.cos(a) * r2} ${cy + Math.sin(a) * r2}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`; }).join("");
    return `<svg class="fx fx-fitas" viewBox="0 0 1000 300" preserveAspectRatio="xMidYMin meet" style="top:16%;height:40%">${b(180, 110, 70, "#F6A019")}${b(520, 70, 52, "#64C4E9")}${b(800, 140, 64, "#FFD86B")}</svg>`; };
  const flor = () => `<svg class="fx fx-laco" viewBox="0 0 86 110"><path d="M43 60 C40 80 44 96 43 108" stroke="#34D399" stroke-width="4" fill="none"/>
    ${[0, 72, 144, 216, 288].map(a => `<ellipse cx="43" cy="22" rx="11" ry="18" fill="#F59BBE" transform="rotate(${a} 43 40)"/>`).join("")}<circle cx="43" cy="40" r="9" fill="#F6A019"/></svg>`;
  const gravata = () => `<svg class="fx fx-laco" viewBox="0 0 86 110"><path d="M33 6 H53 L49 20 H37 Z" fill="#64C4E9"/><path d="M37 20 H49 L58 82 L43 104 L28 82 Z" fill="#64C4E9"/>
    <path d="M38 34 L52 48 M34 58 L54 74" stroke="#fff" stroke-width="3" opacity=".7"/></svg>`;
  /* update 16: gorro desenhado (static/img/gorro.svg, o mesmo do menu do app em dezembro), inclinado sobre o começo do logo e balançando de leve */
  /* update 17: pequeno, só sobre o P de PERFECT (o P começa a ~17,5 % da largura do logo; a imagem fica «contain» dentro da caixa) */
  const posP = img => { const r = img.getBoundingClientRect(), nw = img.naturalWidth || 960, nh = img.naturalHeight || 101, k = Math.min(r.width / nw, r.height / nh),
      w = nw * k, h = nh * k; return { x: r.left + (r.width - w) / 2 + w * .175, y: r.top + (r.height - h) / 2, h }; };
  const gorro = () => { const lg = painel.querySelector(".lg-logo"); if (!lg) return "";
    const pr = painel.getBoundingClientRect(), p = posP(lg), w = Math.max(16, Math.round(p.h * 1.05));
    return `<img class="fx fx-gorro" src="/static/img/gorro.svg" alt="" style="width:${w}px;left:${Math.round(p.x - pr.left - w * .18)}px;top:${Math.round(p.y - pr.top - w * .62)}px">`; };

  /* ---------- cada festividade: frase, desenho fixo e animação ---------- */
  const F = {
    anonovo: { frase: "Feliz Ano Novo", deco: estouros, tipo: "fogos", cores: ["#F6A019", "#64C4E9", "#FFFFFF", "#E72B3B", "#FFD86B"] },
    carnaval: { frase: "Bom Carnaval", deco: serpentinas, tipo: "confete", cores: ["#F6A019", "#64C4E9", "#E72B3B", "#A890F2", "#34D399", "#FFD86B"] },
    pascoa: { frase: "Feliz Páscoa", deco: ovos, tipo: "pontos", cores: ["#FFD8A8", "#BDE7F6", "#FBC4CF", "#D9F2E3"] },
    maes: { frase: "Feliz Dia das Mães", deco: flor, tipo: "coracoes", cores: ["#F59BBE", "#E72B3B", "#FBC4CF"] },
    junina: { frase: "Arraiá do Shock Data", deco: () => bandeiras(["#E72B3B", "#F6A019", "#64C4E9", "#34D399", "#FFD86B"]) + fogueira(), tipo: "baloes", cores: ["#F6A019", "#E72B3B", "#FFD86B"] },
    pais: { frase: "Feliz Dia dos Pais", deco: gravata, tipo: "estrelas", cores: ["#FFFFFF", "#64C4E9", "#FFD86B"] },
    independencia: { frase: "Viva a Independência", deco: fitas, tipo: "confete", cores: ["#22A35A", "#F6C619", "#2F6FD1", "#FFFFFF"] },
    rosa: { frase: "Outubro Rosa: cuide-se", deco: () => laco("#F59BBE"), tipo: "lacos", cores: ["#F59BBE", "#FBC4CF"] },
    azul: { frase: "Novembro Azul: cuide-se", deco: () => laco("#64C4E9"), tipo: "lacos", cores: ["#64C4E9", "#9FDCF3"] },
    natal: { frase: "Boas festas", deco: () => luzes() + gorro(), tipo: "neve", cores: ["#FFFFFF"] },
  };
  const f = F[festa];
  if (!f) return;
  painel.dataset.festa = festa;
  deco.innerHTML = f.deco();
  /* 04/12/2026: o gorro era medido antes do logo carregar (altura 0) e pousava fora do P; mede de novo quando o logo e as fontes chegam */
  if (festa === "natal") { const lg = painel.querySelector(".lg-logo"), refaz = () => { deco.innerHTML = f.deco(); };
    if (lg && !lg.complete) lg.addEventListener("load", refaz); if (document.fonts && document.fonts.ready) document.fonts.ready.then(refaz); }
  if (frase) { frase.textContent = f.frase; frase.hidden = false; }

  /* ---------- animação curta no canvas ---------- */
  const ctx = cv.getContext("2d"); let W = 0, H = 0;
  const medir = () => { const r = painel.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  medir();
  const rnd = (a, b) => a + Math.random() * (b - a), cor = () => f.cores[Math.floor(Math.random() * f.cores.length)];
  const DENS = { neve: 1, confete: .8, estrelas: .35, pontos: .35, coracoes: .28, lacos: .24, baloes: .18 }[f.tipo] || .5;          /* quantos por área: discreto, sem poluir o painel */
  const N = Math.round(Math.max(12, Math.min(110, W * H / 9000) * DENS));
  let P = [];
  const sobe = { coracoes: 1, lacos: 1, baloes: 1 }[f.tipo];
  const novo = (y) => ({ x: rnd(0, W), y: y != null ? y : (sobe ? rnd(H * .2, H + 40) : rnd(-H * .35, H * .8)),          /* já espalhados: o quadro que fica parado tem o painel cheio */ vx: rnd(-.3, .3), vy: sobe ? rnd(-1.2, -.5) : rnd(.6, 1.8), r: rnd(3, 7), a: rnd(0, 6.28), va: rnd(-.08, .08), c: cor(), vida: 1 });
  if (f.tipo !== "fogos") for (let i = 0; i < N; i++) P.push(novo());
  const estouro = () => { const x = rnd(W * .15, W * .85), y = rnd(H * .12, H * .5), c = cor(), n = 34;
    for (let i = 0; i < n; i++) { const ang = i / n * 6.283, v = rnd(1.6, 3.2); P.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, r: 2.2, c, vida: 1, fogo: 1 }); } };
  const coracao = (x, y, s) => { ctx.beginPath(); ctx.moveTo(x, y + s * .3); ctx.bezierCurveTo(x, y - s * .2, x - s, y - s * .2, x - s, y + s * .3); ctx.bezierCurveTo(x - s, y + s * .8, x, y + s * 1.1, x, y + s * 1.4);
    ctx.bezierCurveTo(x, y + s * 1.1, x + s, y + s * .8, x + s, y + s * .3); ctx.bezierCurveTo(x + s, y - s * .2, x, y - s * .2, x, y + s * .3); ctx.fill(); };
  const estrela = (x, y, s) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? s * .45 : s, an = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); };
  const lacinho = (x, y, s) => { ctx.beginPath(); ctx.ellipse(x, y - s * .5, s * .45, s * .7, 0, 0, 6.283); ctx.moveTo(x, y); ctx.lineTo(x - s * .6, y + s * 1.3); ctx.lineTo(x - s * .2, y + s * 1.3);
    ctx.lineTo(x, y + s * .5); ctx.lineTo(x + s * .2, y + s * 1.3); ctx.lineTo(x + s * .6, y + s * 1.3); ctx.closePath(); ctx.fill(); };
  const balao = (x, y, s) => { ctx.beginPath(); ctx.moveTo(x - s * .7, y); ctx.lineTo(x + s * .7, y); ctx.lineTo(x + s, y - s * 2.2); ctx.lineTo(x - s, y - s * 2.2); ctx.closePath(); ctx.fill();
    ctx.globalAlpha *= .8; ctx.fillStyle = "#FFD86B"; ctx.beginPath(); ctx.arc(x, y + s * .5, s * .35, 0, 6.283); ctx.fill(); };
  const desenha = p => { ctx.globalAlpha = Math.max(0, Math.min(1, p.vida)); ctx.fillStyle = p.c;
    switch (f.tipo) {
      case "confete": ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillRect(-p.r, -p.r * .45, p.r * 2, p.r * .9); ctx.restore(); break;
      case "neve": ctx.beginPath(); ctx.arc(p.x, p.y, p.r * .55, 0, 6.283); ctx.fill(); break;
      case "coracoes": coracao(p.x, p.y, p.r * 1.2); break;
      case "estrelas": estrela(p.x, p.y, p.r); break;
      case "lacos": lacinho(p.x, p.y, p.r * 1.3); break;
      case "baloes": balao(p.x, p.y, p.r * 1.4); break;
      case "pontos": ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * .7, p.r, p.a, 0, 6.283); ctx.fill(); break;
      default: ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); } };
  const passo = t => {
    if (f.tipo === "fogos" && t % 26 === 0) estouro();
    for (const p of P) {
      if (p.fogo) { p.vx *= .97; p.vy = p.vy * .97 + .045; p.vida -= .012; }
      else if (f.tipo === "neve") { p.vx += rnd(-.04, .04); p.vx *= .98; }
      p.x += p.vx; p.y += p.vy; p.a += p.va || 0;
      if (!p.fogo) { if (!sobe && p.y > H + 20) Object.assign(p, novo(-20)); if (sobe && p.y < -40) Object.assign(p, novo(H + 30)); }
    }
    P = P.filter(p => p.vida > 0); };
  const pinta = () => { ctx.clearRect(0, 0, W, H); for (const p of P) desenha(p); ctx.globalAlpha = 1; };
  if (parado) {          /* reduzir movimento: um quadro só, já espalhado */
    if (f.tipo === "fogos") { for (let i = 0; i < 3; i++) { estouro(); for (let k = 0; k < 30; k++) passo(1); } }
    else for (let k = 0; k < 220; k++) passo(1);
    pinta(); return;
  }
  /* update 16: a animação fica rodando, leve (~30 quadros/s); pausa com a aba escondida e volta ao mostrar */
  let quadro = 0, ultimo = 0, vivo = true;
  const loop = ts => { if (!vivo) return; if (ts - ultimo >= 32) { ultimo = ts; passo(quadro++); pinta(); } requestAnimationFrame(loop); };
  document.addEventListener("visibilitychange", () => { const v = !document.hidden; if (v && !vivo) { vivo = true; requestAnimationFrame(loop); } else if (!v) vivo = false; });
  requestAnimationFrame(loop);
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { medir(); if (festa === "natal") deco.innerHTML = f.deco(); pinta(); }, 150); });
})();
