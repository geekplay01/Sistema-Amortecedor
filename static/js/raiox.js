/* Update 30 (maquete maquetes/update30_maquete.html aprovada em 09/12/2026): motor do painel «Raio-X» da posição no veículo.
   Módulo ES carregado por posicao3d.js só quando o painel aparece. Three.js 0.187 (render, bloom, luz de estúdio) + GSAP 3.15 (window.gsap, animação).
   A carroceria é gerada pelas medidas reais (comprimento, largura, altura, entre-eixos, em metros) e pelo tipo; c.glb (modelo próprio) troca só a carroceria.
   Update 31 (maquete maquetes/update31_maquete.html aprovada em 10/12/2026): dois modos. «Pintura» (padrão) = estúdio claro do CSS, cores do arquivo,
   sombra real, amortecedor do item visto através da lataria; «Raio-X» = o vidro do update 30. Cada malha guarda os dois materiais em userData (pint / vid).
   Uso: const m = painel(raiz); m.mostrar(c, { axle, side, code, texto }); m.irPara("foco"|"tres"|"lado"|"cima"); m.modo("pintura"|"raiox"); m.repetir(). */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const gsap = window.gsap;
const QUIETO = matchMedia("(prefers-reduced-motion: reduce)");

/* perfil de cada carroceria: topo (traseira 0 → frente 1, fração da altura), largura em planta, linha de cintura, aperto do teto,
   expoente da seção (maior = mais quadrada), vão livre, raio e largura do pneu (m), parte do balanço que fica na frente */
const TIPO = {
  sedan: { topo: [[0, .5], [.03, .66], [.13, .69], [.24, .72], [.34, .96], [.47, 1], [.58, .96], [.69, .72], [.86, .65], [.97, .57], [1, .45]], cinta: .66, aperto: .30, sx: 3.2, chao: .11, R: .31, pw: .21, bal: .56 },
  hatch: { topo: [[0, .48], [.02, .76], [.07, .95], [.17, 1], [.5, .97], [.63, .72], [.86, .64], [.97, .56], [1, .45]], cinta: .64, aperto: .27, sx: 3.2, chao: .12, R: .30, pw: .19, bal: .57 },
  suv: { topo: [[0, .5], [.02, .78], [.06, .95], [.16, 1], [.56, .99], [.68, .75], [.88, .69], [.98, .6], [1, .48]], cinta: .68, aperto: .2, sx: 3.6, chao: .15, R: .35, pw: .23, bal: .53 },
  picape: { topo: [[0, .5], [.015, .63], [.40, .64], [.42, .66], [.45, .97], [.62, 1], [.69, .74], [.88, .69], [.98, .6], [1, .48]], cinta: .66, aperto: .18, sx: 3.8, chao: .16, R: .38, pw: .25, bal: .45 },
  van: { topo: [[0, .36], [.01, .94], [.03, 1], [.78, 1], [.86, .8], [.94, .56], [1, .42]], cinta: .56, aperto: .08, sx: 5, chao: .1, R: .34, pw: .22, bal: .44 },
  caminhao: { topo: [[0, .34], [.02, .36], [.66, .36], [.69, .4], [.71, .97], [.73, 1], [.97, 1], [1, .62]], larg: [[0, .42], [.66, .42], [.7, 1], [1, .97]], cinta: .62, aperto: .06, sx: 6, chao: .2, R: .52, pw: .3, bal: .5 },
  onibus: { topo: [[0, .3], [.01, .95], [.03, 1], [.97, 1], [.995, .92], [1, .3]], cinta: .6, aperto: .04, sx: 7, chao: .12, R: .5, pw: .3, bal: .45 },
};
const LARG = [[0, .80], [.05, .97], [.12, 1], [.88, 1], [.95, .97], [1, .80]];
const curva = (pts, u) => {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [u0, y0] = pts[i - 1], [u1, y1] = pts[i], t = (u - u0) / (u1 - u0 || 1); return y0 + (y1 - y0) * (1 - Math.cos(Math.PI * t)) / 2; }
  return pts[pts.length - 1][1];
};

/* a carroceria: função de forma (u ao longo, a ângulo da seção) → ponto; a malha e as linhas usam a mesma função */
function forma(c) {
  const T = TIPO[c.tipo] || TIPO.sedan, { L, W, H, WB } = c, R = Math.min(T.R, H * .24), zf = L / 2 - (L - WB) * T.bal, zr = zf - WB;
  const arco = z => Math.max(...[zf, zr].map(za => { const t = (z - za) / (R * 1.18); return t * t < 1 ? Math.sqrt(1 - t * t) : 0; }));
  const sec = u => {
    const z = -L / 2 + u * L, yt = H * curva(T.topo, u), hw = W / 2 * curva(T.larg || LARG, u);
    const yb = Math.min(H * T.chao + (R * 2.08 + .02 - H * T.chao) * arco(z), yt - .12);
    return { z, yt, yb, hw };
  };
  const ponto = (u, a, s = sec(u)) => {
    const cs = Math.cos(a), sn = Math.sin(a), e = 2 / T.sx;
    const px = Math.sign(cs) * Math.abs(cs) ** e, py = Math.sign(sn) * Math.abs(sn) ** e;
    const y = (s.yt + s.yb) / 2 + py * (s.yt - s.yb) / 2, yc = H * T.cinta;
    const k = y > yc && s.yt > yc ? 1 - T.aperto * ((y - yc) / (s.yt - yc)) ** 1.4 : 1;
    return new THREE.Vector3(px * s.hw * k, y, s.z);
  };
  return { T, R, zf, zr, sec, ponto };
}

function malhaCarroceria(f) {
  const NS = 72, NR = 48, pos = [], idx = [];
  for (let i = 0; i < NS; i++) {
    const u = .5 - .5 * Math.cos(Math.PI * i / (NS - 1)), s = f.sec(u);
    for (let j = 0; j < NR; j++) { const p = f.ponto(u, 2 * Math.PI * j / NR, s); pos.push(p.x, p.y, p.z); }
  }
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NR; j++) {
    const a = i * NR + j, b = i * NR + (j + 1) % NR, c = a + NR, d = b + NR; idx.push(a, c, b, b, c, d);
  }
  for (const [i, sinal] of [[0, -1], [NS - 1, 1]]) {           /* tampas: leque até o centro da seção */
    const s = f.sec(i ? 1 : 0), ci = pos.length / 3; pos.push(0, (s.yt + s.yb) / 2, s.z);
    for (let j = 0; j < NR; j++) { const a = i * NR + j, b = i * NR + (j + 1) % NR; sinal < 0 ? idx.push(ci, b, a) : idx.push(ci, a, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* linhas de planta técnica: costelas (seções) e longarinas */
function linhasCarroceria(f) {
  const v = [], NR = 64, rib = 15, NS = 90;
  for (let r = 1; r < rib; r++) { const u = r / rib, s = f.sec(u); for (let j = 0; j < NR; j++) { const a = f.ponto(u, 2 * Math.PI * j / NR, s), b = f.ponto(u, 2 * Math.PI * (j + 1) / NR, s); v.push(a.x, a.y, a.z, b.x, b.y, b.z); } }
  for (const ang of [0, .5, 1.2, Math.PI / 2, Math.PI - 1.2, Math.PI - .5, Math.PI, -Math.PI / 2])
    for (let i = 0; i < NS; i++) { const a = f.ponto(i / NS, ang), b = f.ponto((i + 1) / NS, ang); v.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); return g;
}

/* vidro com bordas acesas (fresnel): quanto mais de lado a superfície, mais clara; o plano de corte faz o carro «nascer» do piso */
const VIDRO_V = `#include <clipping_planes_pars_vertex>
varying vec3 vN; varying vec3 vV;
void main(){
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}`;
const VIDRO_F = `#include <clipping_planes_pars_fragment>
uniform vec3 uCor; uniform vec3 uAresta; uniform float uBase; uniform float uForca; uniform float uK;
varying vec3 vN; varying vec3 vV;
void main(){
  #include <clipping_planes_fragment>
  float f = pow(1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.4);
  gl_FragColor = vec4(mix(uCor, uAresta, f) * (1.0 + f * uForca), (uBase + f * 0.8) * uK);
}`;
const vidro = (cor, aresta, base, forca, planos) => new THREE.ShaderMaterial({
  uniforms: { uCor: { value: new THREE.Color(cor) }, uAresta: { value: new THREE.Color(aresta) }, uBase: { value: base }, uForca: { value: forca }, uK: { value: 1 } },
  vertexShader: VIDRO_V, fragmentShader: VIDRO_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, clipping: true, clippingPlanes: planos });

const GRADE_F = `uniform vec3 uCor; uniform float uR; varying vec3 vW;
void main(){
  vec2 c = vW.xz;
  vec2 g1 = abs(fract(c / 0.5 - 0.5) - 0.5) / fwidth(c / 0.5); float l1 = 1.0 - min(min(g1.x, g1.y), 1.0);
  vec2 g2 = abs(fract(c - 0.5) - 0.5) / fwidth(c); float l2 = 1.0 - min(min(g2.x, g2.y), 1.0);
  float fade = 1.0 - smoothstep(uR * 0.25, uR, length(c));
  gl_FragColor = vec4(uCor, (l1 * 0.16 + l2 * 0.34) * fade);
}`;

const textura = (r0, cores) => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, r0, 64, 64, 64);
  cores.forEach(([p, cor]) => gr.addColorStop(p, cor)); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };

/* amortecedor (eixo local Y, olhal embaixo em y=0, coxim em y=Ls): partes de baixo e de cima, mola entre o prato e o coxim */
function amortecedor(Ls, rt, mat, matMola) {
  const g = new THREE.Group(), baixo = new THREE.Group(), cima = new THREE.Group();
  const add = (grp, geo, y, rot) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; if (rot) m.rotation.set(...rot); grp.add(m); };
  add(baixo, new THREE.TorusGeometry(rt * .9, rt * .32, 10, 24), 0, [0, Math.PI / 2, 0]);
  add(baixo, new THREE.CylinderGeometry(rt, rt, Ls * .56, 28), Ls * .3);
  add(baixo, new THREE.CylinderGeometry(rt * 2.4, rt * 2.4, rt * .35, 32), Ls * .45);           /* prato da mola */
  add(cima, new THREE.CylinderGeometry(rt * .38, rt * .38, Ls * .62, 16), Ls * .69);
  add(cima, new THREE.CylinderGeometry(rt * 1.15, rt * 1.15, Ls * .14, 24), Ls * .86);          /* coifa */
  add(cima, new THREE.CylinderGeometry(rt * 2.7, rt * 2.7, rt * .5, 32), Ls);                   /* coxim */
  const voltas = 6.5, h = Ls * .55, rm = rt * 2.1;
  const helice = new (class extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * voltas * 2 * Math.PI; return o.set(Math.cos(a) * rm, t * h, Math.sin(a) * rm); } })();
  const mola = new THREE.Mesh(new THREE.TubeGeometry(helice, 220, rt * .24, 8, false), matMola); mola.position.y = Ls * .45;
  g.add(baixo, cima, mola);
  g.userData.curso = d => { baixo.position.y = d; mola.position.y = Ls * .45 + d; mola.scale.y = (h - d) / h; };
  return g;
}

let gltf = null;          /* GLTFLoader só quando existir um modelo próprio */
const carregarGlb = url => (gltf || (gltf = import("three/addons/loaders/GLTFLoader.js").then(m => new m.GLTFLoader()))).then(l => l.loadAsync(url));

export function painel(raiz) {
  const cv = raiz.querySelector("canvas"), hud = raiz.querySelector(".rx-hud"), palco = raiz.querySelector(".rx-palco");
  const css = v => getComputedStyle(raiz).getPropertyValue(v).trim();
  const rnd = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: "high-performance" });   /* sem WebGL: lança erro e posicao3d.js avisa */
  rnd.setPixelRatio(Math.min(2, devicePixelRatio)); rnd.toneMapping = THREE.ACESFilmicToneMapping; rnd.toneMappingExposure = 1.05; rnd.localClippingEnabled = true;
  rnd.setClearColor(0x000000, 0); rnd.shadowMap.enabled = true; rnd.shadowMap.type = THREE.PCFSoftShadowMap;
  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .05, 300);
  cena.environment = new THREE.PMREMGenerator(rnd).fromScene(new RoomEnvironment(), .04).texture;
  /* «Pintura» (padrão): estúdio claro (fundo do palco em CSS), carro pintado, sombra real no piso; «Raio-X»: o vidro azul-marinho do update 30 */
  let modo = "pintura";
  const sol = new THREE.DirectionalLight(0xffffff, 1.4); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 6; sol.shadow.bias = -.0004;
  cena.add(sol, sol.target);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .26 })); piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; cena.add(piso);
  const comp = new EffectComposer(rnd); comp.addPass(new RenderPass(cena, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .5, .5, .78); comp.addPass(bloom); comp.addPass(new OutputPass());
  const ctl = new OrbitControls(cam, cv); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.enablePan = false; ctl.maxPolarAngle = Math.PI * .495; ctl.minDistance = 2; ctl.maxDistance = 60;
  let sujo = true, visivel = true, carro = null, chave = null, sel = null, tl = null, pulso = null, rotulo = null, pedidoGlb = 0;
  ctl.addEventListener("change", () => { sujo = true; });
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99), corteL = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);

  const grade = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShaderMaterial({
    uniforms: { uCor: { value: new THREE.Color() }, uR: { value: 9 } }, transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: GRADE_F }));
  grade.rotation.x = -Math.PI / 2; cena.add(grade);
  const sombraTx = textura(4, [[0, "rgba(0,0,0,.75)"], [1, "rgba(0,0,0,0)"]]);
  const brilhoTx = textura(0, [[0, "rgba(255,255,255,.9)"], [.25, "rgba(255,255,255,.35)"], [1, "rgba(255,255,255,0)"]]);

  const tam = () => { const w = palco.clientWidth, h = palco.clientHeight; if (!w || !h) return; rnd.setSize(w, h, false); comp.setSize(w, h); bloom.resolution.set(w / 2, h / 2); cam.aspect = w / h; cam.updateProjectionMatrix(); sujo = true; };
  const ro = new ResizeObserver(tam); ro.observe(palco);
  const io = new IntersectionObserver(e => { visivel = e[0].isIntersecting; if (visivel) sujo = true; }); io.observe(palco);
  const fmt = n => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function cores() {
    grade.material.uniforms.uCor.value.set(css("--rx-grade"));
    if (carro) montar(carro.c, true);
    aplicarModo();
  }

  /* troca Pintura ⇄ Raio-X: materiais guardados em userData (pint / vid), grade e brilho só no Raio-X, piso de sombra e contorno do amortecedor só na Pintura */
  function aplicarModo() {
    const pint = modo === "pintura";
    raiz.classList.toggle("rx-pint", pint);
    cena.background = pint ? null : new THREE.Color(css("--rx-fundo"));
    grade.visible = !pint; piso.visible = sol.visible = pint;
    if (!carro) return;
    carro.g.traverse(x => { if (x.userData.pint) x.material = pint ? x.userData.pint : x.userData.vid; });
    carro.linhas.visible = !pint && !carro.real; carro.chassi.visible = !pint && !carro.real; carro.sombra.material.opacity = pint ? .45 : .9;
    carro.cotaM.color.set(css(pint ? "--rx-cota-p" : "--rx-cota"));
    carro.cantos.forEach(k => {
      k.aro.visible = !pint; k.disco.visible = pint;
      k.fant.visible = pint && !!k.on; k.brilho.visible = !pint;
      k.marca.material.blending = pint ? THREE.NormalBlending : THREE.AdditiveBlending; k.marca.material.needsUpdate = true;
    });
    const { L } = carro.c; sol.position.set(L * .55, L * 1.6, L * .9); sol.target.position.set(0, 0, 0);
    Object.assign(sol.shadow.camera, { left: -L * .8, right: L * .8, top: L * .8, bottom: -L * .8, near: .1, far: L * 4 }); sol.shadow.camera.updateProjectionMatrix();
    sujo = true;
  }
  function trocarModo(m) {
    if (m === modo) return; modo = m;
    if (QUIETO.matches) { aplicarModo(); return; }
    gsap.timeline().to(cv, { opacity: .15, duration: .18, ease: "power1.in", onComplete: aplicarModo }).to(cv, { opacity: 1, duration: .35, ease: "power2.out" });
  }

  /* monta o carro parado (as peças que a linha do tempo anima ficam em `carro`) */
  function montar(c, refazer) {
    if (carro) { cena.remove(carro.g); carro.g.traverse(x => { if (x.geometry) x.geometry.dispose(); }); }
    const f = forma(c), g = new THREE.Group(), T = f.T;
    const corpo = new THREE.Mesh(malhaCarroceria(f), vidro(css("--rx-vidro"), css("--rx-aresta"), .014, .75, [corte])); corpo.renderOrder = 2; g.add(corpo);
    corpo.userData.vid = corpo.material; corpo.castShadow = true;          /* carro desenhado: prata perolada na Pintura */
    corpo.userData.pint = new THREE.MeshPhysicalMaterial({ color: css("--rx-perola"), metalness: .4, roughness: .36, clearcoat: 1, clearcoatRoughness: .08 });
    const linhas = new THREE.LineSegments(linhasCarroceria(f), new THREE.LineBasicMaterial({ color: css("--rx-linha"), transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, clippingPlanes: [corteL] })); g.add(linhas);
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(c.W * 1.5, c.L * 1.25), new THREE.MeshBasicMaterial({ map: sombraTx, transparent: true, depthWrite: false, opacity: .9 }));
    sombra.rotation.x = -Math.PI / 2; sombra.position.y = .002; g.add(sombra);
    const matPneu = vidro(css("--rx-pneu"), css("--rx-aresta"), .06, 1.1, [corte]);
    const matAro = new THREE.LineBasicMaterial({ color: css("--rx-linha"), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, clippingPlanes: [corteL] });
    const matChassi = new THREE.LineBasicMaterial({ color: css("--rx-linha"), transparent: true, opacity: .28, blending: THREE.AdditiveBlending, clippingPlanes: [corteL] });
    const borracha = new THREE.MeshStandardMaterial({ color: "#1B1D22", roughness: .85, metalness: 0 }), matDisco = new THREE.MeshStandardMaterial({ color: "#C9CDD3", metalness: .9, roughness: .25 });
    const matF = new THREE.MeshBasicMaterial({ color: css("--rx-amort"), transparent: true, opacity: .5, depthTest: false, depthWrite: false });          /* amortecedor visto através da lataria */
    const cantos = [], R = f.R, pw = T.pw, xr = c.W / 2 - pw / 2 - .04, ch = [];
    for (const [eixo, z] of [["dianteiro", f.zf], ["traseiro", f.zr]]) {
      ch.push(-xr, R, z, xr, R, z);
      for (const [lado, sx] of [["esquerdo", 1], ["direito", -1]]) {          /* frente em +Z, esquerda do carro em +X */
        const roda = new THREE.Group(); roda.position.set(sx * xr, R, z);
        const pneu = new THREE.Mesh(new THREE.TorusGeometry(R - pw * .32, pw * .5, 18, 56), matPneu); pneu.rotation.y = Math.PI / 2; pneu.scale.set(1, 1, .9); roda.add(pneu);
        pneu.userData.vid = matPneu; pneu.userData.pint = borracha; pneu.castShadow = true;
        const disco = new THREE.Mesh(new THREE.CylinderGeometry(R * .62, R * .62, pw * .7, 40), matDisco); disco.rotation.z = Math.PI / 2; disco.castShadow = true; roda.add(disco);
        const aro = []; for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * Math.PI, b = (i + 1) / 48 * 2 * Math.PI, r = R * .6; aro.push(0, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r); }
        for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * Math.PI; aro.push(0, Math.cos(a) * R * .14, Math.sin(a) * R * .14, 0, Math.cos(a) * R * .58, Math.sin(a) * R * .58); }
        const ag = new THREE.BufferGeometry(); ag.setAttribute("position", new THREE.Float32BufferAttribute(aro, 3)); const al = new THREE.LineSegments(ag, matAro); al.position.x = sx * pw * .45; roda.add(al);
        g.add(roda);
        const Ls = Math.min(.62, Math.max(.36, c.H * (T.R > .45 ? .2 : .3))), rt = Math.max(.022, Ls * .055);
        const matA = new THREE.MeshStandardMaterial({ color: css("--rx-amort-out"), metalness: .7, roughness: .32, transparent: true, opacity: .55, depthWrite: false });
        const matM = new THREE.MeshStandardMaterial({ color: css("--rx-amort-out"), metalness: .5, roughness: .4, transparent: true, opacity: .35, depthWrite: false });
        const am = amortecedor(Ls, rt, matA, matM);
        const base = new THREE.Vector3(sx * (xr - pw * .55 - rt * 2.6), R * .82, z), topo = new THREE.Vector3(sx * (xr - pw * .55 - rt * 2.6 - .07), R * .82 + Ls, z + (eixo === "dianteiro" ? -.04 : .05));
        am.position.copy(base); am.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), topo.clone().sub(base).normalize()); am.scale.setScalar(topo.distanceTo(base) / Ls);
        const brilho = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTx, color: css("--rx-amort"), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
        brilho.position.copy(base.clone().lerp(topo, .55)); brilho.scale.setScalar(Ls * 3.4);
        const marca = new THREE.Mesh(new THREE.RingGeometry(R * 1.05, R * 1.22, 64), new THREE.MeshBasicMaterial({ color: css("--rx-amort"), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
        marca.rotation.x = -Math.PI / 2; marca.position.set(sx * xr, .006, z);          /* anel no piso sob o canto do item */
        const fant = amortecedor(Ls, rt, matF, matF); fant.position.copy(am.position); fant.quaternion.copy(am.quaternion); fant.scale.copy(am.scale);
        fant.traverse(x => { x.renderOrder = 20; }); fant.visible = false;
        g.add(am, fant, brilho, marca);
        cantos.push({ eixo, lado, am, fant, roda, aro: al, disco, matA, matM, brilho, marca, meio: base.clone().lerp(topo, .62), Ls });
      }
    }
    for (const sx of [-1, 1]) ch.push(sx * c.W * .26, R * .95, f.zr - .25, sx * c.W * .26, R * .95, f.zf + .25);
    const cg = new THREE.BufferGeometry(); cg.setAttribute("position", new THREE.Float32BufferAttribute(ch, 3)); const chassi = new THREE.LineSegments(cg, matChassi); g.add(chassi);
    /* cotas no piso: comprimento e entre-eixos, do lado esquerdo do carro; «≈» quando a medida é a típica da carroceria */
    const cotaM = new THREE.LineBasicMaterial({ color: css("--rx-cota"), transparent: true, opacity: .9 });
    sombra.userData.op = true;
    const cota = (x, z0, z1) => { const t = .12, v = [x, .01, z0, x, .01, z1, x - t, .01, z0, x + t, .01, z0, x - t, .01, z1, x + t, .01, z1];
      const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); const l = new THREE.LineSegments(gg, cotaM); g.add(l); return l; };
    const xc = (sel && sel.lado === "direito" ? -1 : 1) * (c.W / 2 + .45), tip = c.tip || [], aprox = i => tip[i] ? "≈ " : "";          /* cotas do lado da câmera: o rótulo não cai em cima do carro */
    const cotas = [cota(xc + Math.sign(xc) * .35, -c.L / 2, c.L / 2), cota(xc, f.zr, f.zf)];
    cena.add(g);
    grade.material.uniforms.uR.value = Math.max(9, c.L * 1.6);
    carro = { c, g, corpo, linhas, cantos, cotas, cotaM, chassi, sombra, real: false, txt: [{ p: new THREE.Vector3(xc + Math.sign(xc) * .35, .01, c.L * .3), t: `${aprox(0)}${fmt(c.L)} m` }, { p: new THREE.Vector3(xc, .01, (f.zr + f.zf) / 2), t: `${aprox(3)}${fmt(c.WB)} m entre-eixos` }] };
    if (refazer) { corte.constant = corteL.constant = 99; pintar(true); }
    hud.querySelectorAll(".cota").forEach(x => x.remove());
    carro.txt.forEach(t => { const d = document.createElement("span"); d.className = "cota"; d.textContent = t.t; hud.appendChild(d); t.el = d; });
    if (c.glb) trocarCorpo(c);
    aplicarModo(); sujo = true; return carro;
  }

  /* modelo próprio (static/modelos3d/<montadora>-<modelo>.glb): ajusta ao comprimento da tabela, frente em +Z, e troca a carroceria gerada */
  async function trocarCorpo(c) {
    const n = ++pedidoGlb, alvo = carro;
    let cena3;
    try { cena3 = (await carregarGlb(c.glb)).scene; } catch (e) { return; }
    if (n !== pedidoGlb || carro !== alvo) return;
    const caixa = new THREE.Box3().setFromObject(cena3), s = caixa.getSize(new THREE.Vector3()), k = c.L / Math.max(s.z, s.x, .001), m = caixa.getCenter(new THREE.Vector3());
    cena3.scale.setScalar(k); cena3.position.set(-m.x * k, -caixa.min.y * k, -m.z * k);
    const base = alvo.corpo.userData.vid, mat = base.clone();          /* modelo real tem várias camadas (interior, motor): vidro mais fraco para não estourar no branco */
    mat.clippingPlanes = base.clippingPlanes; mat.uniforms.uBase.value = .005; mat.uniforms.uForca.value = .4;
    let area = 0;          /* camadas = área dos triângulos ÷ área da caixa; acima de 1,6 (o Corolla) o vidro enfraquece na mesma proporção */
    cena3.traverse(x => {
      if (!x.isMesh || !x.geometry.index) return;
      const p = x.geometry.attributes.position.array, ix = x.geometry.index.array, v = i => [p[3 * i], p[3 * i + 1], p[3 * i + 2]];
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, d] = [v(ix[i]), v(ix[i + 1]), v(ix[i + 2])], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
        area += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
      }
    });
    mat.uniforms.uK.value = Math.min(1, 1.6 * 2 * (s.x * s.y + s.x * s.z + s.y * s.z) / Math.max(area, 1e-9));
    cena3.traverse(x => { if (x.isMesh) { x.userData.pint = x.material; x.userData.vid = mat; x.castShadow = true; x.renderOrder = 2; } });          /* Pintura: as cores do próprio arquivo */
    alvo.g.remove(alvo.corpo, alvo.linhas); alvo.g.add(cena3); alvo.corpo = cena3; alvo.real = true;
    alvo.cantos.forEach(k => { k.roda.visible = false; }); alvo.chassi.visible = false;          /* o modelo real já traz rodas: as desenhadas somem, os amortecedores ficam */
    aplicarModo();
  }

  function pintar(fixo) {
    if (!carro) return;
    const cor = css("--rx-amort"), out = css("--rx-amort-out");
    carro.cantos.forEach(k => {
      const on = !!(sel && sel.eixo === k.eixo && (sel.lado === "ambos" || sel.lado === k.lado));
      k.on = on; k.fant.visible = modo === "pintura" && on;
      k.matA.color.set(on ? cor : out); k.matA.emissive.set(on ? cor : "#000"); k.matA.emissiveIntensity = on ? (modo === "pintura" ? .35 : 1.3) : 0; k.matA.opacity = on ? 1 : .5; k.matA.transparent = !on; k.matA.depthWrite = on;
      k.matM.color.set(on ? cor : out); k.matM.emissive.set(on ? cor : "#000"); k.matM.emissiveIntensity = on ? .55 : 0; k.matM.opacity = on ? .95 : .3;
      k.brilho.material.color.set(cor); k.marca.material.color.set(cor);
      if (fixo) { k.brilho.material.opacity = on ? .8 : 0; k.marca.material.opacity = on ? .9 : 0; }
    });
    sujo = true;
  }

  /* câmera: vistas fixas e o foco no canto do item */
  function alvoVista(v) {
    const { c } = carro, d = Math.max(c.L, c.H * 1.6), C = new THREE.Vector3(0, c.H * .42, 0);
    const on = carro.cantos.filter(k => k.on), lx = sel && sel.lado === "direito" ? -1 : 1;
    if (v === "foco" && on.length) {
      const m = on.reduce((a, k) => a.add(k.meio), new THREE.Vector3()).divideScalar(on.length), fz = Math.sign(m.z) || 1;
      return { pos: new THREE.Vector3(lx * d * 1.02, c.H * .85 + d * .24, m.z + fz * d * .88), alvo: new THREE.Vector3(on.length > 1 ? 0 : m.x * .6, m.y * .9, m.z * .82) };
    }
    if (v === "lado") return { pos: new THREE.Vector3(lx * d * 1.75, c.H * .55, 0), alvo: C };
    if (v === "cima") return { pos: new THREE.Vector3(0, d * 2.15, -.001 - d * .02), alvo: new THREE.Vector3(0, 0, 0), cima: true };
    return { pos: new THREE.Vector3(lx * d * 1.05, c.H * .9 + d * .42, d * 1.12), alvo: C };
  }
  function irPara(v, dur = 1.1) {
    if (!carro) return null;
    const a = alvoVista(v);
    cam.up.set(0, 1, 0); if (a.cima) cam.up.set(0, 0, 1);          /* de cima: a frente do carro fica para cima na tela */
    if (QUIETO.matches || !dur) { cam.position.copy(a.pos); ctl.target.copy(a.alvo); ctl.update(); sujo = true; return null; }
    ctl.enabled = false;
    const t = gsap.timeline({ onUpdate: () => { cam.lookAt(ctl.target); sujo = true; }, onComplete: () => { ctl.enabled = true; ctl.update(); } });
    t.to(cam.position, { x: a.pos.x, y: a.pos.y, z: a.pos.z, duration: dur, ease: "power3.inOut" }, 0).to(ctl.target, { x: a.alvo.x, y: a.alvo.y, z: a.alvo.z, duration: dur, ease: "power3.inOut" }, 0);
    return t;
  }

  /* o curso: comprime e estende o(s) amortecedor(es) do item; a roda acompanha */
  function curso(t, at) {
    const on = carro.cantos.filter(k => k.on); if (!on.length) return;
    const p = { d: 0 }, max = on[0].Ls * .16, r0 = on.map(k => k.roda.position.y);
    const ap = () => { on.forEach((k, i) => { k.am.userData.curso(p.d); k.fant.userData.curso(p.d); k.roda.position.y = r0[i] + p.d * .92; }); sujo = true; };
    t.to(p, { d: max, duration: .55, ease: "power2.in", onUpdate: ap }, at).to(p, { d: 0, duration: .9, ease: "elastic.out(1, .45)", onUpdate: ap });
  }

  /* etiqueta presa ao amortecedor: código em cima, posição embaixo, fio tracejado até a peça */
  function legenda() {
    const on = carro.cantos.filter(k => k.on);
    if (!rotulo) { rotulo = document.createElement("div"); rotulo.className = "rx-rot"; rotulo.innerHTML = "<b></b><span></span>"; hud.appendChild(rotulo);
      const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.classList.add("rx-fio"); s.innerHTML = '<line/><circle r="4"/>'; hud.appendChild(s); rotulo.fio = s; }
    rotulo.querySelector("b").textContent = on.length ? sel.code || "" : ""; rotulo.querySelector("span").textContent = sel.texto || "";
    rotulo.alvo = on.length ? on.reduce((a, k) => a.add(k.meio), new THREE.Vector3()).divideScalar(on.length) : null;
    rotulo.fio.style.visibility = rotulo.alvo ? "" : "hidden";
  }

  function mostrar(c, s) {
    const novoCarro = !carro || chave !== c.id;
    sel = { eixo: s.axle || null, lado: s.side || "ambos", code: s.code, texto: s.texto };
    if (tl) tl.kill(); if (pulso) pulso.kill(); tl = pulso = null; gsap.killTweensOf(cv); cv.style.opacity = 1;          /* o esmaecer interrompido não deixa o palco vazio */
    if (novoCarro) { chave = c.id; montar(c); }
    else { corte.constant = corteL.constant = 99; carro.g.position.y = 0; cv.style.opacity = 1; piso.material.opacity = .26; carro.cotas.forEach(l => l.scale.set(1, 1, 1)); carro.txt.forEach(t => { t.el.style.opacity = 1; }); }          /* outra linha no meio do «nascer»: o carro fica inteiro */
    pintar(QUIETO.matches); legenda();
    const on = carro.cantos.filter(k => k.on);
    if (QUIETO.matches) {          /* Windows com «reduzir movimento»: tudo já no lugar, sem voo, curso nem pulso */
      corte.constant = corteL.constant = 99; carro.cotas.forEach(l => l.scale.set(1, 1, 1)); carro.txt.forEach(t => { t.el.style.opacity = 1; });
      irPara("foco", 0); rotulo.style.opacity = rotulo.fio.style.opacity = 1; sujo = true; return;
    }
    tl = gsap.timeline();
    if (novoCarro) {
      corte.constant = corteL.constant = -.01; rotulo.style.opacity = rotulo.fio.style.opacity = 0;
      const vis = alvoVista("tres");
      cam.position.copy(vis.pos.clone().multiplyScalar(1.6).add(new THREE.Vector3(0, carro.c.H, 0))); ctl.target.copy(vis.alvo); cam.up.set(0, 1, 0);
      carro.cotas.forEach(l => l.scale.set(1, 1, .001)); carro.txt.forEach(t => { t.el.style.opacity = 0; });
      const top = carro.c.H + .05, suja = () => { sujo = true; };
      if (modo === "pintura") {          /* Pintura: o carro pousa no piso e a sombra firma */
        corte.constant = corteL.constant = 99;
        tl.fromTo(carro.g.position, { y: .45 }, { y: 0, duration: 1.2, ease: "power3.out", onUpdate: suja }, 0)
          .fromTo(cv, { opacity: 0 }, { opacity: 1, duration: .5, ease: "power1.out" }, 0)
          .fromTo(piso.material, { opacity: 0 }, { opacity: .26, duration: 1.2, ease: "power2.in" }, 0);
      } else tl.to(corteL, { constant: top, duration: 1.0, ease: "power2.out", onUpdate: suja }, 0)
        .to(corte, { constant: top, duration: 1.1, ease: "power2.inOut", onUpdate: suja }, .25);
      tl
        .to(carro.cotas.map(l => l.scale), { z: 1, duration: .8, ease: "power3.out", stagger: .15, onUpdate: suja }, .3)
        .to(carro.txt.map(t => t.el), { opacity: 1, duration: .4, stagger: .15 }, .8)
        .add(irPara("foco", 1.5) || gsap.timeline(), .45);
    } else tl.to([rotulo, rotulo.fio], { opacity: 0, duration: .15 }, 0).add(irPara("foco", 1.0) || gsap.timeline(), 0);
    const t0 = novoCarro ? 1.6 : .7;
    on.forEach(k => tl.to(k.brilho.material, { opacity: .8, duration: .4, onUpdate: () => { sujo = true; } }, t0 - .3)
      .fromTo(k.marca.scale, { x: .2, y: .2 }, { x: 1, y: 1, duration: .7, ease: "back.out(2)" }, t0 - .3).to(k.marca.material, { opacity: .9, duration: .3 }, t0 - .3));
    curso(tl, t0);
    tl.to([rotulo, rotulo.fio], { opacity: 1, duration: .35 }, t0 + .2);
    if (on.length) tl.call(() => { pulso = gsap.to(on.map(k => k.matA), { emissiveIntensity: modo === "pintura" ? .9 : 2.2, duration: 1.4, ease: "sine.inOut", yoyo: true, repeat: -1, onUpdate: () => { sujo = true; } }); });
    carro.cantos.filter(k => !k.on).forEach(k => { k.brilho.material.opacity = 0; k.marca.material.opacity = 0; });
    sujo = true;
  }

  const proj = v => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * palco.clientWidth, (1 - p.y) / 2 * palco.clientHeight, p.z < 1]; };
  function hudPos() {
    if (!carro) return;
    carro.txt.forEach(t => { const [x, y, ok] = proj(t.p); t.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; t.el.hidden = !ok; });
    if (!rotulo) return;
    if (!rotulo.alvo) { rotulo.style.transform = "translate(16px,64px)"; return; }
    const [x, y] = proj(rotulo.alvo), W = palco.clientWidth, esq = x > W * .55, top = raiz.classList.contains("psd-3d-mini") ? 62 : 100;          /* abaixo do título, da pílula e das medidas */
    const rx = esq ? Math.max(12, x - 190) : Math.min(W - rotulo.offsetWidth - 12, x + 70), ry = Math.max(top, y - 92);
    rotulo.style.transform = `translate(${rx}px,${ry}px)`;
    const l = rotulo.fio.querySelector("line"), ci = rotulo.fio.querySelector("circle"), bx = esq ? rx + rotulo.offsetWidth : rx, by = ry + rotulo.offsetHeight / 2;
    l.setAttribute("x1", bx); l.setAttribute("y1", by); l.setAttribute("x2", x); l.setAttribute("y2", y); ci.setAttribute("cx", x); ci.setAttribute("cy", y);
  }

  /* desenha só quando algo mudou (animação, arraste, tema, tamanho); some da tela → para; saiu da página → libera a placa de vídeo */
  const tique = () => {
    if (!raiz.isConnected) { gsap.ticker.remove(tique); ro.disconnect(); io.disconnect(); if (tl) tl.kill(); if (pulso) pulso.kill(); document.removeEventListener("psd-theme", tema); comp.dispose(); rnd.dispose(); return; }
    if (ctl.enabled && ctl.update()) sujo = true;
    if (!sujo || !visivel || document.hidden) return;
    sujo = false; if (modo === "pintura") rnd.render(cena, cam); else comp.render(); hudPos();          /* Pintura: sem brilho (bloom), fundo transparente = estúdio do CSS */
  };
  const tema = () => { if (raiz.isConnected) { cores(); if (sel && carro) pintar(true); } };
  gsap.ticker.add(tique);
  document.addEventListener("psd-theme", tema);
  cores(); tam();
  return {
    mostrar, irPara: v => { irPara(v); }, modo: trocarModo,
    repetir: () => { if (carro && sel) { chave = null; mostrar(carro.c, { axle: sel.eixo, side: sel.lado, code: sel.code, texto: sel.texto }); } },
    redimensionar: tam,
  };
}
