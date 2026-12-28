"""Modelos 3D reais do Raio-X (update 30 · piloto): baixa do Sketchfab e reduz para static/modelos3d/<montadora>-<modelo>-<ano_ini>.glb.

  .venv\\Scripts\\python.exe tools\\modelo3d.py baixar tools\\modelo3d_lista.json <pasta_baixados>     (token: SKETCHFAB_TOKEN em ~/.perfect_shock_data/.env)
  .venv\\Scripts\\python.exe -I tools\\modelo3d.py reduzir tools\\modelo3d_lista.json <pasta_baixados>

tools/modelo3d_lista.json (a lista aprovada; os .glb não vão para o Git, então é ela que refaz tudo em outro PC):
[{arquivo, uid, nome, autor, autor_url, licenca, url, girar?, eixo?, agg?}]. «girar»: graus; 180 vira a frente (o app espera a frente em +Z); «eixo»: "z" = exportado com Z para cima; «agg»: 0 a 10, menor = redução mais
cuidadosa e lenta (lataria que rasga com o 7).
Reduzir: o Raio-X pinta tudo de vidro, então saem texturas, imagens e materiais; a malha vira uma só (transformações aplicadas, vértices soldados,
triângulos repetidos fora), perde o que não é o carro (_limpar: piso, cenário, peças soltas, estepe abaixo do chão, chão escaneado),
cai para até MAX_TRI triângulos, ganha normais, fica com Y para cima, o maior eixo do chão em Z, centrada e apoiada no piso (y = 0).
Conferir depois: silhueta de lado de cada um (frente à direita) e o painel na cópia.
Grava também static/modelos3d/creditos.json (CC BY exige citar o autor; o rodapé do painel mostra). Os .glb ficam fora do Git (.gitignore).
Precisa de pygltflib e fast-simplification no .venv. Não toca no banco."""
import os, sys, json, time, urllib.request
import numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(RAIZ, "static", "modelos3d")
MAX_TRI = 80000
MAX_MB = 5          # teto do arquivo reduzido (imagens de até 1024 px entram nele)
API = "https://api.sketchfab.com/v3/models/"


def _token():
    env = os.path.join(os.path.expanduser("~"), ".perfect_shock_data", ".env")
    for linha in open(env, encoding="utf-8"):
        k, _, v = linha.strip().partition("=")
        if k.strip() == "SKETCHFAB_TOKEN" and v.strip(): return v.strip().strip('"').strip("'")
    sys.exit("SKETCHFAB_TOKEN não está em " + env)


def baixar(lista, pasta):
    tok = _token(); os.makedirs(pasta, exist_ok=True)
    for m in lista:
        alvo = os.path.join(pasta, m["arquivo"] + ".glb")
        if os.path.isfile(alvo): print("já tenho", m["arquivo"]); continue
        for tentativa in range(3):          # rede instável: tenta de novo; se não der, segue para o próximo
            try:
                req = urllib.request.Request(API + m["uid"] + "/download", headers={"Authorization": "Token " + tok, "User-Agent": "psd-modelo3d/1.0"})
                with urllib.request.urlopen(req, timeout=60) as r: info = json.load(r)
                url = (info.get("glb") or {}).get("url")
                if not url: print("sem GLB:", m["arquivo"]); break
                with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "psd-modelo3d/1.0"}), timeout=600) as r, open(alvo + ".part", "wb") as f:
                    esperado = int(r.headers.get("Content-Length") or 0)
                    while True:
                        b = r.read(1 << 20)
                        if not b: break
                        f.write(b)
                if esperado and os.path.getsize(alvo + ".part") != esperado: raise IOError("download incompleto")          # já aconteceu (Sentra, 10/12)
                os.replace(alvo + ".part", alvo); break
            except Exception as e:
                print("falhou", m["arquivo"], f"(tentativa {tentativa + 1}):", e, flush=True); time.sleep(10)
        if not os.path.isfile(alvo): continue
        print("baixado", m["arquivo"], round(os.path.getsize(alvo) / 1e6, 1), "MB", flush=True)


# ---------- leitura do glTF ----------
_TIPO = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
_N = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def _acessor(g, blob, i):
    a = g.accessors[i]; bv = g.bufferViews[a.bufferView]; dt = np.dtype(_TIPO[a.componentType]); n = _N[a.type]
    ini = (bv.byteOffset or 0) + (a.byteOffset or 0); passo = bv.byteStride or dt.itemsize * n
    if passo == dt.itemsize * n:
        arr = np.frombuffer(blob, dt, a.count * n, ini).reshape(a.count, n)
    else:
        bruto = np.frombuffer(blob, np.uint8)[ini:]
        arr = np.lib.stride_tricks.as_strided(bruto, (a.count, n * dt.itemsize), (passo, 1)).copy().view(dt).reshape(a.count, n)
    arr = arr.astype(np.float64)
    if a.normalized and dt.kind in "iu": arr /= np.iinfo(dt).max
    return arr


def _matriz(nd):
    if nd.matrix: return np.array(nd.matrix, float).reshape(4, 4).T
    t = np.array(nd.translation or [0, 0, 0], float); x, y, z, w = nd.rotation or [0, 0, 0, 1]; s = np.array(nd.scale or [1, 1, 1], float)
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M


def _materiais(g):
    """Cor de cada material do arquivo: base (fator + textura de cor), metal, rugosidade, emissão, transparência. Só a textura de cor fica (peso)."""
    out = []
    for m in g.materials or []:
        sg = (m.extensions or {}).get("KHR_materials_pbrSpecularGlossiness")
        if sg:
            cor, tx, metal, rug = sg.get("diffuseFactor") or [1, 1, 1, 1], sg.get("diffuseTexture"), 0.0, 1 - float(sg.get("glossinessFactor", 1))
            if not tx and max(cor[:3]) < .02 and sg.get("specularGlossinessTexture"):          # pintura metálica: a cor está na textura especular
                tx, metal = sg["specularGlossinessTexture"], 1.0; cor = [*(sg.get("specularFactor") or [1, 1, 1]), cor[3]]
            tx = (tx["index"], tx.get("texCoord", 0)) if tx else None
        else:
            pb = m.pbrMetallicRoughness
            cor = (pb.baseColorFactor if pb and pb.baseColorFactor else [1, 1, 1, 1])
            tx = (pb.baseColorTexture.index, pb.baseColorTexture.texCoord or 0) if pb and pb.baseColorTexture else None
            metal = pb.metallicFactor if pb and pb.metallicFactor is not None else 1.0
            rug = pb.roughnessFactor if pb and pb.roughnessFactor is not None else 1.0
        img = g.textures[tx[0]].source if tx and tx[0] < len(g.textures or []) else None
        out.append({"cor": [float(x) for x in cor], "img": img, "uv": tx[1] if tx else 0, "metal": float(metal), "rug": float(rug),
                    "emis": [float(x) for x in (m.emissiveFactor or [0, 0, 0])], "alpha": m.alphaMode or "OPAQUE", "corte": m.alphaCutoff, "duplo": bool(m.doubleSided)})
    if out and all(m["alpha"] == "BLEND" for m in out):          # «carro fantasma»: o arquivo inteiro translúcido; a lataria (até 0,3) volta a ser opaca, o vidro fica
        for m in out:
            if m["cor"][3] <= .3: m["alpha"] = "OPAQUE"; m["cor"][3] = 1.0
    return out


def _malha_cor(caminho):
    """Como _malha, mais: coordenada de textura por vértice (zero onde o material não tem imagem) e o material de cada face (-1 = sem material)."""
    from pygltflib import GLTF2
    g = GLTF2().load(caminho); blob = g.binary_blob()
    if "KHR_draco_mesh_compression" in (g.extensionsUsed or []): raise ValueError("GLB com Draco: não suportado")
    mats = _materiais(g); P, UV, F, M, base = [], [], [], [], 0
    def visita(i, W0):
        nonlocal base
        nd = g.nodes[i]; W = W0 @ _matriz(nd)
        if nd.mesh is not None:
            for pr in g.meshes[nd.mesh].primitives:
                if pr.mode not in (None, 4) or pr.attributes.POSITION is None: continue
                p = _acessor(g, blob, pr.attributes.POSITION)
                f = _acessor(g, blob, pr.indices).astype(np.int64).reshape(-1, 3) if pr.indices is not None else np.arange(len(p)).reshape(-1, 3)
                mi = pr.material if pr.material is not None else -1
                uv = np.zeros((len(p), 2))
                if mi >= 0 and mats[mi]["img"] is not None:
                    a = getattr(pr.attributes, f"TEXCOORD_{mats[mi]['uv']}", None)
                    if a is not None: uv = _acessor(g, blob, a)[:, :2]
                if np.linalg.det(W[:3, :3]) < 0: f = f[:, [0, 2, 1]]          # nó espelhado: vira a ordem para a face continuar para fora
                P.append((np.c_[p, np.ones(len(p))] @ W.T)[:, :3]); UV.append(uv); F.append(f + base); M.append(np.full(len(f), mi)); base += len(p)
        for c in nd.children or []: visita(c, W)
    for i in g.scenes[g.scene or 0].nodes: visita(i, np.eye(4))
    return np.vstack(P), np.vstack(UV), np.vstack(F), np.concatenate(M), mats, g, blob


def _malha(caminho):
    P, _, F, *_ = _malha_cor(caminho)
    return P, F


def _normais_vinco(P, F, graus=50):
    """Normal por canto de face: média (pela área) só das faces vizinhas com menos de `graus` de dobra; aresta viva continua viva."""
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fu = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-20)
    nc = F.size; v = F.ravel(); f = np.repeat(np.arange(len(F)), 3)
    o = np.argsort(v, kind="stable"); fs = f[o]
    ini = np.r_[0, np.flatnonzero(np.diff(v[o])) + 1]; tam = np.diff(np.r_[ini, nc]); k = np.repeat(tam, tam)
    i = np.repeat(np.arange(nc), k); j = np.repeat(np.repeat(ini, tam), k) + (np.arange(len(i)) - np.repeat(np.cumsum(k) - k, k))
    ok = (fu[fs[i]] * fu[fs[j]]).sum(1) > np.cos(np.radians(graus)); i, j = i[ok], j[ok]
    N = np.stack([np.bincount(i, fn[fs[j], c], minlength=nc) for c in range(3)], 1)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-20)
    out = np.empty((nc, 3)); out[o] = N
    return out.reshape(-1, 3, 3)


def _imagem(g, blob, i, cache):
    """Imagem do arquivo reduzida a 1024 px: JPEG se não tem transparência, PNG se tem."""
    if i in cache: return cache[i]
    import io
    from PIL import Image
    im = g.images[i]
    if im.bufferView is None: cache[i] = None; return None
    bv = g.bufferViews[im.bufferView]; ini = bv.byteOffset or 0
    try: x = Image.open(io.BytesIO(blob[ini:ini + bv.byteLength])); x.load()
    except Exception: cache[i] = None; return None
    x.thumbnail((1024, 1024)); b = io.BytesIO()
    if x.mode in ("RGBA", "LA", "P") and x.convert("RGBA").getextrema()[3][0] < 255: x.convert("RGBA").save(b, "PNG", optimize=True); t = "image/png"
    else: x.convert("RGB").save(b, "JPEG", quality=85, optimize=True); t = "image/jpeg"
    cache[i] = (b.getvalue(), t); return cache[i]


def _gravar_cor(caminho, partes, mats, g, blob):
    """partes: [(material, P, N, UV|None, F)] → um GLB com um primitivo por material, materiais PBR e imagens embutidas."""
    from pygltflib import (GLTF2, Scene, Node, Mesh, Primitive, Attributes, Buffer, BufferView, Accessor, Material, PbrMetallicRoughness,
                           TextureInfo, Texture, Image, Sampler)
    gl = GLTF2(scene=0, scenes=[Scene(nodes=[0])], nodes=[Node(mesh=0)], meshes=[Mesh(primitives=[])], samplers=[Sampler(wrapS=10497, wrapT=10497)])
    b = bytearray(); cache, imgs = {}, {}
    def vista(dados, alvo=None):
        while len(b) % 4: b.append(0)
        gl.bufferViews.append(BufferView(buffer=0, byteOffset=len(b), byteLength=len(dados), target=alvo)); b.extend(dados); return len(gl.bufferViews) - 1
    def acessor(arr, tipo, ct, mm=False):
        bvi = vista(arr.tobytes(), 34963 if tipo == "SCALAR" else 34962)
        gl.accessors.append(Accessor(bufferView=bvi, componentType=ct, count=len(arr), type=tipo, min=arr.min(0).tolist() if mm else None, max=arr.max(0).tolist() if mm else None))
        return len(gl.accessors) - 1
    for mi, P, N, UV, F in partes:
        m = mats[mi] if mi >= 0 else {"cor": [.7, .7, .72, 1], "img": None, "metal": .2, "rug": .5, "emis": [0, 0, 0], "alpha": "OPAQUE", "corte": None, "duplo": False}
        pbr = PbrMetallicRoughness(baseColorFactor=m["cor"], metallicFactor=m["metal"], roughnessFactor=m["rug"])
        if UV is not None and m["img"] is not None:
            if m["img"] not in imgs:
                im = _imagem(g, blob, m["img"], cache)
                if im: gl.images.append(Image(bufferView=vista(im[0]), mimeType=im[1])); gl.textures.append(Texture(sampler=0, source=len(gl.images) - 1))
                imgs[m["img"]] = len(gl.textures) - 1 if im else None
            if imgs[m["img"]] is not None: pbr.baseColorTexture = TextureInfo(index=imgs[m["img"]])
        gl.materials.append(Material(pbrMetallicRoughness=pbr, emissiveFactor=m["emis"], alphaMode=m["alpha"], alphaCutoff=m["corte"] if m["alpha"] == "MASK" else None,
                                     doubleSided=True))          # muito arquivo tem face virada para dentro: dos dois lados, a lataria não some
        at = Attributes(POSITION=acessor(P.astype(np.float32), "VEC3", 5126, True), NORMAL=acessor(N.astype(np.float32), "VEC3", 5126))
        if pbr.baseColorTexture is not None: at.TEXCOORD_0 = acessor(UV.astype(np.float32), "VEC2", 5126)
        gl.meshes[0].primitives.append(Primitive(attributes=at, indices=acessor(F.astype(np.uint32).ravel(), "SCALAR", 5125), material=len(gl.materials) - 1, mode=4))
    gl.buffers = [Buffer(byteLength=len(b))]; gl.set_binary_blob(bytes(b)); gl.save_binary(caminho)


def _simplificar(P, F, alvo, agg=7):
    """Reduz a malha a ~alvo triângulos guardando quem virou quem (mapa vértice antigo → novo), para levar a coordenada de textura junto."""
    import fast_simplification as fsm
    mapa = np.arange(len(P)); P = P.astype(np.float32); F = F.astype(np.int32)
    for _ in range(3):          # peças soltas demais: não chega ao alvo de uma vez
        if len(F) <= alvo * 1.02 or len(F) < 60: break
        _, _, col = fsm.simplify(P, F, target_reduction=1 - alvo / len(F), agg=agg, return_collapses=True)
        P, F, m = fsm.replay_simplification(P, F, col)
        mapa = np.asarray(m)[mapa]; P, F = np.asarray(P, np.float32), np.asarray(F, np.int32)
    return P.astype(np.float64), F.astype(np.int64), mapa


def _pecas(n, F):
    """Peças soltas da malha: rótulo por vértice (união por faces, com salto de ponteiro)."""
    lab = np.arange(n)
    while True:
        m = lab[F].min(1)
        novo = lab.copy()
        for k in range(3): np.minimum.at(novo, F[:, k], m)
        novo = novo[novo]
        if np.array_equal(novo, lab): return lab
        lab = novo


def _limpar(P, F):
    """Tira o que não é o carro: piso/sombra (peça chata e larga) e peças largadas à parte (cenário, rodas de vitrine, cópias).
    O carro é o maior bloco contínuo: em cada eixo, peças cujas faixas se encostam (vão < 2 % do tamanho) formam um bloco; fica o de mais vértices."""
    lo, hi = np.percentile(P, 2, 0), np.percentile(P, 98, 0); L = (hi - lo).max()
    lab = _pecas(len(P), F)
    _, inv = np.unique(lab, return_inverse=True); k = inv.max() + 1
    mn = np.full((k, 3), np.inf); mx = np.full((k, 3), -np.inf)
    np.minimum.at(mn, inv, P); np.maximum.at(mx, inv, P)
    nv = np.bincount(inv, minlength=k); ext = mx - mn; nf = np.bincount(inv[F[:, 0]], minlength=k)
    ok = ~((ext[:, 1] < L * .02) & (np.maximum(ext[:, 0], ext[:, 2]) > L * .5))          # piso, sombra
    ok &= ~((nf <= 8) & (ext.max(1) > L * .25))          # meia dúzia de triângulos enormes (fundo, sombra)
    ok &= ~(((mn < lo - L * .08) | (mx > hi + L * .08)).any(1) & (nv < len(P) * .01) & (ext.max(1) < L * .25))          # peça pequena que sai muito da caixa do carro (porta com poucos vértices não é pequena: Gol)
    ok &= ~((np.maximum(ext[:, 0], ext[:, 2]) < L * .005) & (ext[:, 1] > L * .12))          # haste fina em pé (mastro no capô da Toro)
    for eixo in (2, 0, 1, 2, 0):
        ids = np.flatnonzero(ok); ids = ids[np.argsort(mn[ids, eixo])]
        blocos, fim = [[ids[0]]], mx[ids[0], eixo]
        for i in ids[1:]:
            if mn[i, eixo] > fim + L * .02: blocos.append([])
            blocos[-1].append(i); fim = max(fim, mx[i, eixo]) if len(blocos[-1]) > 1 else mx[i, eixo]
        maior = max(blocos, key=lambda b: nv[b].sum())
        ok[:] = False; ok[maior] = True
    # chão = onde pisam as rodas da frente e de trás (35 % de cada ponta); sai a peça que fica abaixo dele (estepe solto, roda de vitrine)
    Q = P[np.unique(F[ok[inv[F[:, 0]]]])]; ax = 2 if (hi - lo)[2] >= (hi - lo)[0] else 0; a = Q[:, ax]; t = np.ptp(a) * .35
    chao = max(Q[a < a.min() + t, 1].min(), Q[a > a.max() - t, 1].min())
    ok &= (mn[:, 1] + mx[:, 1]) / 2 >= chao
    meio = np.abs((mn + mx)[:, ax] / 2 - (a.min() + a.max()) / 2) < np.ptp(a) * .15          # roda largada embaixo, entre os eixos (Yaris)
    ok &= ~(meio & (mn[:, 1] < chao - L * .03))
    fica = ok[inv[F[:, 0]]]
    # chão escaneado junto (fotogrametria): o que fica rente ao chão (15 % da altura) e fora da planta do carro sai
    Y = P[F, 1].max(1); topo = Y[fica].max(); baixo = fica & (Y < chao + (topo - chao) * .15)
    if baixo.any() and (fica & ~baixo).any():
        cima = P[np.unique(F[fica & ~baixo])][:, [0, 2]]          # percentis: o chão escaneado tem pontas que sobem
        c0, c1 = np.percentile(cima, .5, 0) - L * .01, np.percentile(cima, 99.5, 0) + L * .01
        m = P[F].mean(1)[:, [0, 2]]
        fica &= ~(baixo & ((m < c0) | (m > c1)).any(1))
        n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])          # e o chão que sobra colado ao carro: face deitada rente ao piso
        fica &= ~((Y < chao + (topo - chao) * .04) & (np.abs(n[:, 1]) > .9 * np.linalg.norm(n, axis=1)))
    return fica          # face a face: True = é do carro


def reduzir_um(entrada, saida, girar=0, eixo="y", agg=7):
    P, UV, F, M, mats, g, blob = _malha_cor(entrada)
    usados = [mats[k] for k in np.unique(M) if k >= 0]
    if usados and all(m["img"] is None and min(m["cor"][:3]) > .8 for m in usados):          # arquivo sem pintura (tudo branco): prata, senão some no tema claro
        for m in usados: m.update(cor=[.42, .44, .48, 1.0], metal=.35, alpha="OPAQUE")
    if eixo == "z": P = P[:, [0, 2, 1]] * [1, 1, -1]          # modelo exportado com Z para cima
    tam = np.ptp(P, axis=0).max()
    chave = np.c_[np.round(P / (tam * 1e-5)), np.round(UV * 1e4)].astype(np.int64)          # solda: mesma posição e mesma coordenada de textura
    _, ix, inv = np.unique(chave, axis=0, return_index=True, return_inverse=True)
    P, UV, F = P[ix], UV[ix], inv.ravel()[F]
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); F, M = F[ok], M[ok]
    u = np.sort(np.unique(np.sort(F, 1), axis=0, return_index=True)[1]); F, M = F[u], M[u]          # face dupla somaria luz duas vezes no vidro
    ok = _limpar(P, F); F, M = F[ok], M[ok]
    if girar: a = np.radians(girar); P = P @ np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]])          # 180 = de costas; outro ângulo = torto no arquivo
    s = np.ptp(P[np.unique(F)], axis=0)
    if s[0] > s[2]: P = P[:, [2, 1, 0]] * [-1, 1, 1]          # maior eixo do chão vira Z
    total, alvo = len(F), MAX_TRI
    # cota de triângulos por material: metade pela área, metade pela contagem. Só pela contagem, roda e grade muito detalhadas levavam tudo e a lataria rasgava
    ar = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
    cota = {mi: .5 * ar[M == mi].sum() / ar.sum() + .5 * (M == mi).sum() / total for mi in np.unique(M)}
    for _ in range(4):          # cada material tem um mínimo e a simplificação nem sempre chega ao alvo: aperta e refaz até caber (80 mil triângulos, 5 MB)
        partes = []
        for mi in np.unique(M):
            Fg = F[M == mi]; vs = np.unique(Fg); novo = np.empty(len(P), np.int64); novo[vs] = np.arange(len(vs))
            Pg, UVg, Fg = P[vs], UV[vs], novo[Fg]
            if total > alvo and len(Fg) > cota[mi] * alvo:
                Pg, Fg, mapa = _simplificar(Pg, Fg, max(40, cota[mi] * alvo), agg)
                u2 = np.zeros((len(Pg), 2)); u2[mapa] = UVg; UVg = u2
            if not len(Fg): continue
            N = _normais_vinco(Pg, Fg)          # (faces, 3 cantos, 3): vértice de saída = posição + normal (+ textura)
            cant = np.c_[Fg.ravel(), np.round(N.reshape(-1, 3) * 100).astype(np.int64)]
            _, ix2, inv2 = np.unique(cant, axis=0, return_index=True, return_inverse=True)
            vo = Fg.ravel()[ix2]
            partes.append([int(mi), Pg[vo], N.reshape(-1, 3)[ix2], UVg[vo], inv2.reshape(-1, 3)])
        todos = np.vstack([p[1] for p in partes]); lo, hi = todos.min(0), todos.max(0); d = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]
        for p in partes: p[1] = p[1] - d
        _gravar_cor(saida, partes, mats, g, blob)
        nt, by = sum(len(p[4]) for p in partes), os.path.getsize(saida)
        if nt <= MAX_TRI * 1.05 and by <= MAX_MB * 1e6: break
        alvo *= min(MAX_TRI / nt, MAX_MB * 1e6 / by) * .95
    return nt, by


def reduzir(lista, pasta, dest=DEST):
    os.makedirs(dest, exist_ok=True)
    cred = {}
    cam = os.path.join(dest, "creditos.json")
    if os.path.isfile(cam): cred = json.load(open(cam, encoding="utf-8"))
    for m in lista:
        ent = os.path.join(pasta, m["arquivo"] + ".glb")
        if not os.path.isfile(ent): print("falta baixar", m["arquivo"]); continue
        try: nt, by = reduzir_um(ent, os.path.join(dest, m["arquivo"] + ".glb"), m.get("girar", 0), m.get("eixo", "y"), m.get("agg", 7))
        except Exception as e: print("ERRO", m["arquivo"], repr(e)); continue
        cred[m["arquivo"]] = {k: m[k] for k in ("nome", "autor", "autor_url", "licenca", "url")}
        print(f'{m["arquivo"]}: {nt} triângulos, {by / 1e6:.1f} MB', flush=True)
    json.dump(dict(sorted(cred.items())), open(cam, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    acao, lista, pasta = sys.argv[1], json.load(open(sys.argv[2], encoding="utf-8")), sys.argv[3]
    if acao == "baixar": baixar(lista, pasta)
    else: reduzir(lista, pasta, *sys.argv[4:5])          # 4º argumento opcional: pasta de saída (a maquete usa outra)
