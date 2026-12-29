"""Módulo Validação (etapa 24): validação de desenho de REDESENVOLVIMENTO (e, depois, DESENVOLVIMENTO) que gera o F-008.

Fluxo da bancada: 1 · desenhos (PERFECT, com a máscara limpa à mão, e o do fornecedor) → 2 · família (modelo F-008 de bases_exemplo/VALIDATION)
→ 3 · medidas (o Claude lê os dois desenhos e LISTA; quem confere e aprova é o usuário) → 4 · revisão e aprovação (Aprovar ou Reprovar gera o
F-008 em xlsx e pdf; só Aprovar sobe o desenho do fornecedor para Desenhos).

Regras do F-008 (modelo intocado: fórmulas, logo e formatação ficam como estão):
- T. Validação: linhas 10–34; B = medida (inglês), F = desenho PERFECT («OEM or Reference»), I = fornecedor, L/M = tolerância +/−, N = Ap (fórmula), O = Improve.
  Imagem PERFECT em S10:AJ34; do fornecedor (com os números das medidas) em A37:R57. Conclusão: X em S50 (aprovado) ou S52 (reprovado).
- DampingForce: Pf na linha 11 e Py na 12; C–G = PERFECT, H–L = fornecedor; imagens em R11:AI25 e A28:Q48; X em R41 / R43.
- Dados: B9 código … B26 tipo («DRAWING»). Nome: «F-008 - Validation Test - Rev.00 - <CÓD> - <FORNECEDOR> - <CÓD FORNECEDOR> - REV.00».
- Update 29 · DESENVOLVIMENTO: só o projeto PERFECT (com os números das medidas) + até 6 fotos na região do fornecedor (A37:R57, em grade); código do
  fornecedor opcional; aprovar não sobe nada para Desenhos; cópia para a pasta do projeto no G: (`_pasta_projeto`)."""
import os, re, io, json, glob, shutil, datetime, subprocess
import database as db
from queries import q, q1

DIR = os.path.join(db.DATA_DIR, "validacoes")          # ao lado do banco (cópia de teste ≠ pasta real)
MODELOS = os.path.join(db.BASE, "bases_exemplo", "VALIDATION")
# update 23: ao concluir, o F-008 (e o desenho aprovado) também vai para a pasta de controle do fornecedor no G:. Com o banco de teste (PSD_DB numa cópia),
# a raiz fica ao lado do banco, como DIR; PSD_REDES_DIR troca a raiz de propósito.
G_REAL = r"G:\Drives compartilhados\DESENVOLVIMENTO\EQUIPE\ITALO CUELLAS\Amortecedores\Redesenvolvimento"
_BANCO_REAL = os.path.normcase(db.DATA_DIR) == os.path.normcase(os.path.join(db.BASE, "data"))
G_RAIZ = os.environ.get("PSD_REDES_DIR") or (G_REAL if _BANCO_REAL else os.path.join(db.DATA_DIR, "redesenvolvimento"))
# update 29 · Q5: DESENVOLVIMENTO vai para a pasta do projeto («<nº>- <código>\VALIDAÇÃO»), para qualquer fornecedor
G_DES_REAL = r"G:\Drives compartilhados\DESENVOLVIMENTO\EQUIPE\ITALO CUELLAS\Amortecedores\DESENVOLVIMENTO\1 - Projetos e validacoes"
G_DES_RAIZ = os.environ.get("PSD_DES_DIR") or (G_DES_REAL if _BANCO_REAL else os.path.join(db.DATA_DIR, "desenvolvimento"))
MAX_FOTOS = 25          # update 35 (era 10; update 33 · Q7: era 6)
G_FORNECEDORES = ("ZS", "EWIN", "XGM")          # só estes têm pasta de controle; a comparação ignora hífen e espaço (E-WIN = EWIN)
KINDS = {"rd": "REDESENVOLVIMENTO", "des": "DESENVOLVIMENTO"}
STATUS = {"andamento": "Em andamento", "aprovada": "Aprovada", "reprovada": "Reprovada"}
LINHA0, NLINHAS = 10, 25                  # T. Validação: linhas 10 a 34
MODELO_IA = "claude-opus-5-5"
VELOCIDADES = [0.079, 0.157, 0.314, 0.52, 0.75]
_TOL_DAMP = [0.3, 0.25, 0.15, 0.15, 0.15]      # fórmula da aba DampingForce

def _agora(): return datetime.datetime.now().isoformat(timespec="seconds")
def _pasta(vid): p = os.path.join(DIR, str(int(vid))); os.makedirs(p, exist_ok=True); return p
def _seguro(t): return re.sub(r'[\\/:*?"<>|]+', " ", str(t or "")).strip()

# ---------------- famílias (modelos F-008) ----------------
_cache_fam = {}
def _arquivos_modelo():
    out = {}
    for f in sorted(glob.glob(os.path.join(MODELOS, "F-008*.xlsx"))):
        m = re.search(r"Rev\.00 - AMORTECEDOR (.+?) - FORNECEDOR", os.path.basename(f), re.I)
        if m: out[m.group(1).strip().upper()] = f
    return out

def familias():
    """[{v: 'ESTRUTURAL', l: 'Estrutural', medidas: [...], n}] lidos dos modelos (coluna B, linhas 10–34, sem «-»)."""
    import openpyxl
    out = []
    for fam, f in _arquivos_modelo().items():
        st = os.stat(f); k = (f, st.st_mtime_ns)
        if k not in _cache_fam:
            wb = openpyxl.load_workbook(f, read_only=True)
            try:
                ws = wb.worksheets[0]
                med = [str(ws.cell(r, 2).value).strip() for r in range(LINHA0, LINHA0 + NLINHAS) if ws.cell(r, 2).value not in (None, "") and str(ws.cell(r, 2).value).strip() != "-"]
                regra = "relativa" if "ABS(" in str(wb.worksheets[1].cell(11, 13).value or "").upper() else "faixa"      # fórmula Ap da aba DampingForce do modelo
                _cache_fam[k] = (med, regra)
            finally: wb.close()
        out.append({"v": fam, "l": fam, "medidas": _cache_fam[k][0], "n": len(_cache_fam[k][0]), "damping": _cache_fam[k][1]})
    ordem = ["CARTUCHO", "CONVENCIONAL", "ESTRUTURAL", "SEMI-ESTRUTURAL", "SEMI-ESTRUTURAL INTERFERENCIA"]
    out.sort(key=lambda x: (ordem.index(x["v"]) if x["v"] in ordem else 99, x["v"]))
    for x in out: x["l"] = x["v"].capitalize().replace("interferencia", "interferência")
    return out

def _medidas(fam): return next((x["medidas"] for x in familias() if x["v"] == (fam or "").upper()), [])

def _linhas_da_familia(fam, antigas=None):
    """Linhas do modelo da família; valores de uma família anterior ficam quando o nome da medida é o mesmo; medidas extras ficam no fim."""
    antigas = antigas or []; por_nome = {(l.get("nome") or "").strip().upper(): l for l in antigas if l.get("nome")}
    nomes = _medidas(fam); out = []
    for n in nomes:
        l = dict(por_nome.pop(n.strip().upper(), None) or _linha_vazia()); l["nome"] = n; l["extra"] = False; out.append(l)
    for l in antigas:
        if l.get("extra") and (l.get("nome") or "").strip().upper() in por_nome and len(out) < NLINHAS: out.append(dict(l))
    for i, l in enumerate(out, 1): l["n"] = i
    return out

def _aplicar_mola(linhas, mola, antiga=None):
    """Item com mola (etapa 24): a linha LMAX2 entra logo abaixo do LMAX (sem LMAX, no começo); desligado, ela sai. `antiga` = a LMAX2 de antes (guarda os valores)."""
    sem = [l for l in linhas if not l.get("mola")]
    if mola:
        if len(sem) >= NLINHAS: raise ValueError("A tabela já tem 25 medidas: tire uma antes de ligar «Item com mola».")
        nova = dict(antiga or {**_linha_vazia(), "nome": "LMAX2"}); nova["mola"] = True; nova["extra"] = False
        pos = next((i + 1 for i, l in enumerate(sem) if (l.get("nome") or "").upper() == "LMAX"), 0)
        sem = sem[:pos] + [nova] + sem[pos:]
    for i, l in enumerate(sem, 1): l["n"] = i
    return sem

PRATO = ("SPRING SEAT LENGTH", "SPRING SEAT DIAMETER")          # update 40 · Q9: Semi-estrutural com prato
FAM_PRATO = "SEMI-ESTRUTURAL"
def _aplicar_prato(linhas, prato, antigas=None):
    """Update 40 · Q9: Semi-estrutural com prato: SPRING SEAT LENGTH e SPRING SEAT DIAMETER entram logo depois do Body Length (sem ele, no fim); desligado,
    elas saem. `antigas` = as linhas do prato de antes (guardam os valores)."""
    sem = [l for l in linhas if not l.get("prato")]
    if prato:
        if len(sem) + len(PRATO) > NLINHAS: raise ValueError("A tabela já tem medidas demais: tire duas antes de ligar «Com prato».")
        ant = {(l.get("nome") or "").upper(): l for l in antigas or []}
        novas = [{**(ant.get(n) or {**_linha_vazia(), "nome": n}), "prato": True, "extra": False} for n in PRATO]
        pos = next((i + 1 for i, l in enumerate(sem) if (l.get("nome") or "").upper() == "BODY LENGTH"), len(sem))
        sem = sem[:pos] + novas + sem[pos:]
    for i, l in enumerate(sem, 1): l["n"] = i
    return sem

def _linha_vazia(): return {"n": 0, "nome": "", "p": "", "f": "", "tm": "", "tn": "", "melhoria": "", "conferida": False, "lida": False, "pp": None, "pf": None, "obs": "", "extra": False,
                            "ap_manual": "", "ap_por": "", "ap_em": ""}          # update 12: Ap decidido à mão (A/R), quem e quando

# ---------------- regras do modelo (A / R) ----------------
def num(v):
    s = str(v if v is not None else "").strip().replace("Ø", "").replace("ø", "").replace("Φ", "").replace(",", ".").replace(" ", "")
    if not s: return None
    try: return float(s)
    except ValueError: return None

def _manual(m):
    m = str(m or "").strip().upper(); return m if m in ("A", "R") else ""

def ap(l):
    """Ap que vale: a decisão à mão (update 12: aprovar/reprovar a medida) ou, sem ela, a conta do modelo (ap_auto)."""
    return _manual(l.get("ap_manual")) or ap_auto(l)

def ap_auto(l):
    """Coluna Ap do F-008 (fórmula N10), na tela: A, R ou vazio (sem os dois valores)."""
    F, I, L, M = (str(l.get(k) or "").strip() for k in ("p", "f", "tm", "tn"))
    if L.lower() == "ok": return "A"
    if L.upper() == "N": return "R"
    if not F or not I or num(F) == 0: return ""
    Fs, Is = F.upper(), I.upper()
    if Fs.startswith("M") and Is.startswith("M"): return "A" if Fs == Is else "R"
    for suf in ("T", "°", "'"):
        if Fs.endswith(suf) and Is.endswith(suf): return "A" if Fs == Is else "R"
    fn, inn = num(F), num(I)
    if fn is None or inn is None: return "A" if Fs == Is else "R"
    lt, mt = num(L) or 0.0, num(M) or 0.0
    if fn == inn and fn > 0: return "A"
    if inn - lt <= fn and inn > fn: return "A"
    if fn + mt <= inn and inn < fn: return "A"
    return "R"

_TOL_REL = [0.3, 0.25, 0.15, 0.2, 0.15]
def ap_damping(p, f, regra="relativa"):
    """Coluna Ap da aba DampingForce. Os modelos têm duas fórmulas:
    - «faixa» (Cartucho): cada velocidade dentro de ±30/25/15/15/15 % do PERFECT, com ±30 N a menos na faixa abaixo de 1000 N;
    - «relativa» (os outros): |forn − PERFECT| ≤ 30 % (+0,03) na 1ª velocidade e ≤ 25/15/20/15 % nas outras; PERFECT vazio da 2ª à 5ª dá erro de divisão e o
      modelo mostra vazio. Sem nenhum valor do PERFECT: vazio. Vazio conta 0, como no Excel."""
    pv, fv = [num(x) or 0.0 for x in (p or [])[:5]], [num(x) or 0.0 for x in (f or [])[:5]]
    if not any(pv): return ""
    pv += [0.0] * (5 - len(pv)); fv += [0.0] * (5 - len(fv))
    if regra == "faixa":
        for c, h, t in zip(pv, fv, _TOL_DAMP):
            lo, hi = (c * (1 - t) + 30, c * (1 + t) - 30) if c < 1000 else (c * (1 - t), c * (1 + t))
            if not (lo <= h <= hi): return "R"
        return "A"
    if not all(pv[1:]): return ""
    ok = abs(fv[0] - pv[0]) <= abs(pv[0] * _TOL_REL[0]) + 0.03 and all(abs(fv[i] - pv[i]) / pv[i] <= _TOL_REL[i] for i in range(1, 5))
    return "A" if ok else "R"

def _regra_damping(fam): return next((x["damping"] for x in familias() if x["v"] == (fam or "").upper()), "relativa")

def _melhoria_padrao(l):
    return f"CHANGE TO {l.get('p')}".upper() if ap(l) == "R" and str(l.get("p") or "").strip() else ""

# ---------------- registro ----------------
def _rd_info(kind, code):
    sug = KINDS.get(kind, kind)
    rows = q("SELECT description,make,vehicle,application_text,year_from,year_to,supplier,product_id FROM rd_projects WHERE upper(code)=upper(?) AND suggestion=? ORDER BY id", (code, sug))
    prod = q1("SELECT id,description,family FROM products WHERE upper(perfect_code)=upper(?)", (code,))
    anos = sorted({y for r in rows for y in (r["year_from"], r["year_to"]) if y})
    junta = lambda k: ", ".join(dict.fromkeys(str(r[k]).strip() for r in rows if r[k]))
    return {"description": (prod or {}).get("description") or next((r["description"] for r in rows if r["description"]), None),
            "make": junta("make"), "vehicle": junta("vehicle"), "application": junta("application_text"), "years": f"{anos[0]}-{anos[-1]}" if len(anos) > 1 else (str(anos[0]) if anos else ""),
            "suppliers": [s for s in dict.fromkeys(r["supplier"] for r in rows if r["supplier"])], "family": (prod or {}).get("family"), "in_rd": bool(rows)}

# ---------------- nome do arquivo, PERFECT já preenchido, posições e par LD/LE (ajuste 3 da etapa 24) ----------------
def _chave(t): return re.sub(r"[^A-Z0-9]", "", str(t or "").upper())

def _fornecedores_conhecidos():
    out = {"EWIN": "E-WIN"}
    try:
        for r in q("SELECT DISTINCT upper(supplier) s FROM rd_projects WHERE supplier IS NOT NULL UNION SELECT upper(supplier) FROM supplier_ex"):
            if r["s"]: out.setdefault(_chave(r["s"]), r["s"].strip())
    except Exception: pass
    return out

def ler_nome(nome, code=None):
    """Fornecedor, código do fornecedor e revisão pelo nome do arquivo do desenho, no padrão «RED - AMD0128 - ZS - DQ32713 - REV.06».
    O código do fornecedor é o pedaço logo depois do fornecedor (se não for o código AMD nem a revisão). Sem fornecedor conhecido no nome: nada."""
    base = os.path.splitext(os.path.basename(nome or ""))[0]
    base = re.sub(r"\s*\(\d+\)\s*$", "", base); base = re.sub(r"^\d+_(?=\D)", "", base)          # «(1)» de download repetido; «7_» do nome guardado em Desenhos
    partes = [p.strip() for p in re.split(r"\s+-\s*|\s*-\s+", base) if p.strip()]
    conhecidos, out = _fornecedores_conhecidos(), {}
    rev = lambda p: re.fullmatch(r"REV\.?\s*(\w+)", p.upper())
    for i, p in enumerate(partes):
        if rev(p): out["rev"] = rev(p).group(1); continue
        if "supplier" not in out and _chave(p) in conhecidos:
            out["supplier"] = conhecidos[_chave(p)]
            prox = partes[i + 1] if i + 1 < len(partes) else ""
            if prox and not rev(prox) and not re.fullmatch(r"AMD\d+", _chave(prox)) and _chave(prox) != _chave(code) and _chave(prox) not in conhecidos:
                out["supplier_code"] = prox.upper()
    return out

def _num_txt(x): return f"{x:g}" if isinstance(x, (int, float)) else ""

def _preencher_perfect(code, linhas, sem_id=None):
    """Coluna PERFECT já preenchida (só nas linhas vazias): os valores do desenho PERFECT não mudam de fornecedor para fornecedor. Fonte, em ordem:
    a última validação do mesmo código, a do par LD/LE e as dimensões do catálogo (Lmax, Lmin, curso, Ø haste, Ø tubo, corpo). `fonte_p` diz de onde veio."""
    if not linhas: return linhas
    pr = par(code); cods = [c for c in (code, pr["code"] if pr else None) if c]
    for c in cods:
        rows = q("SELECT id, code, dados, updated_at FROM validacoes WHERE upper(code)=upper(?) AND id<>? ORDER BY updated_at DESC, id DESC LIMIT 5", (c, sem_id or 0))
        for r in rows:
            ant = {(l.get("nome") or "").upper(): l for l in (json.loads(r["dados"] or "{}").get("linhas") or []) if str(l.get("p") or "").strip()}
            if not ant: continue
            for l in linhas:
                a = ant.get((l.get("nome") or "").upper())
                if a and not str(l.get("p") or "").strip():
                    l.update(p=a.get("p") or "", tm=a.get("tm") or "", tn=a.get("tn") or "", fonte_p=f"validação de {r['code']} ({(r['updated_at'] or '')[:10]})")
            break
    dm = q1("SELECT d.* FROM dimensions d JOIN products p ON p.id=d.product_id WHERE upper(p.perfect_code)=upper(?)", (code,))
    if dm:
        curso = dm.get("stroke_mm") or (dm["lmax_mm"] - dm["lmin_mm"] if dm.get("lmax_mm") and dm.get("lmin_mm") else None)
        cat = {"LMAX": dm.get("lmax_mm"), "LMIN": dm.get("lmin_mm"), "S": curso, "ROD DIAMETER": dm.get("rod_diameter_mm"), "BODY DIAMETER": dm.get("tube_diameter_mm"), "BODY LENGTH": dm.get("body_length_mm")}
        for l in linhas:
            x = cat.get((l.get("nome") or "").upper())
            if x and not str(l.get("p") or "").strip(): l.update(p=_num_txt(x), fonte_p="catálogo")
    return linhas

def par(code, con=None):
    """Par do outro lado (LD × LE). 1º pela planilha Lados (side_pairs, itens do catálogo); sem par ali, pela aplicação do servidor (`_par_aplicacao`).
    Só itens com lados (LD ou LE na descrição); LD/LE num item só não tem par. `con`: conexão já aberta, para quem pergunta por centenas de códigos (`aba`)."""
    q1 = _um(con); p = q1("SELECT id, description FROM products WHERE upper(perfect_code)=upper(?)", (code or "",))
    if p:
        r = q1("SELECT CASE WHEN right_product_id=? THEN left_product_id ELSE right_product_id END o FROM side_pairs WHERE right_product_id=? OR left_product_id=?", (p["id"],) * 3)
        o = q1("SELECT perfect_code, description FROM products WHERE id=?", (r["o"],)) if r and r["o"] else None
        meu, dele = db.side_from_text(p["description"]), db.side_from_text(o["description"]) if o else None
        if o and meu in ("direito", "esquerdo") and dele in ("direito", "esquerdo") and meu != dele:
            return {"code": o["perfect_code"].upper(), "side": dele, "meu_lado": meu, "fonte": "planilha Lados"}
    return _par_aplicacao(code, con)

def _todos(con): return (lambda s, a=(): [dict(r) for r in con.execute(s, a)]) if con else q
def _um(con): return lambda s, a=(): next(iter(_todos(con)(s, a)), None)

def _eixo(t):
    d = (t or "").upper(); return "dianteiro" if "DIANT" in d else "traseiro" if "TRAS" in d else None

def _par_aplicacao(code, con=None):
    """Próximo update (26/11/2026): item fora do catálogo (ou sem par na planilha Lados) acha o par pela aplicação do servidor (rd_projects): mesma
    montadora, veículo, aplicação e anos, mesmo eixo e lado oposto. Só quando sobra exatamente um código; senão, sem par (nada é adivinhado)."""
    q = _todos(con); meus = q("SELECT description, make, vehicle, application_text, year_from, year_to FROM rd_projects WHERE upper(code)=upper(?)", (code or "",))
    if not meus: return None
    meu = next((s for s in (db.side_from_text(r["description"]) for r in meus) if s in ("direito", "esquerdo")), None)
    eixo = next((e for e in (_eixo(r["description"]) for r in meus) if e), None)
    if not meu: return None
    norm = lambda x: str(x if x is not None else "").strip().upper()
    apls = {(norm(r["make"]), norm(r["vehicle"]), norm(r["application_text"]), norm(r["year_from"]), norm(r["year_to"])) for r in meus if norm(r["make"]) and norm(r["vehicle"])}
    if not apls: return None
    cand, tipos = {}, {}
    for a in apls:
        for r in q("""SELECT code, description, suggestion FROM rd_projects WHERE upper(code)<>upper(?) AND upper(trim(coalesce(make,'')))=? AND upper(trim(coalesce(vehicle,'')))=?
                      AND upper(trim(coalesce(application_text,'')))=? AND coalesce(CAST(year_from AS TEXT),'')=? AND coalesce(CAST(year_to AS TEXT),'')=?""", (code, *a)):
            s = db.side_from_text(r["description"])
            if s in ("direito", "esquerdo") and s != meu and _eixo(r["description"]) == eixo: cand[r["code"].upper()] = s; tipos.setdefault(r["code"].upper(), set()).add(r["suggestion"])
    # desempate (Maverick: AMD0226 × NZ6Z/18124/P da montadora): mesmo prefixo de código (AMD com AMD) e, depois, também no mesmo tipo (R-D com R-D)
    meus_tipos = {r["suggestion"] for r in q("SELECT DISTINCT suggestion FROM rd_projects WHERE upper(code)=upper(?)", (code,))}
    for regra in (lambda c: c[:3] == (code or "").upper()[:3], lambda c: bool(tipos[c] & meus_tipos)):
        if len(cand) > 1 and any(regra(c) for c in cand): cand = {c: s for c, s in cand.items() if regra(c)}
    if len(cand) != 1: return None
    c, s = next(iter(cand.items()))
    return {"code": c, "side": s, "meu_lado": meu, "fonte": "aplicação"}

LADO_CURTO = {"direito": "LD", "esquerdo": "LE"}

def _fonte_posicoes(v):
    """De onde reaproveitar as posições dos números: PERFECT = última validação do mesmo código (o desenho PERFECT é o mesmo);
    fornecedor = última validação do mesmo fornecedor e família (o fornecedor costuma usar o mesmo formato de desenho)."""
    out = {}
    def tem(dados, k): return any(l.get(k) for l in (json.loads(dados or "{}").get("linhas") or []))
    for r in q("SELECT id, code, dados FROM validacoes WHERE upper(code)=upper(?) AND id<>? ORDER BY updated_at DESC LIMIT 5", (v["code"], v["id"])):
        if tem(r["dados"], "pp"): out["pp"] = {"id": r["id"], "code": r["code"]}; break
    if v.get("supplier") and v.get("family"):          # mesmo código e fornecedor antes; depois o mesmo fornecedor e família
        for r in q("""SELECT id, code, dados FROM validacoes WHERE upper(coalesce(supplier,''))=upper(?) AND family=? AND id<>?
                      ORDER BY upper(code)=upper(?) DESC, updated_at DESC LIMIT 8""", (v["supplier"], v["family"], v["id"], v["code"])):
            if tem(r["dados"], "pf"): out["pf"] = {"id": r["id"], "code": r["code"], "supplier": v["supplier"]}; break
    return out

def criar(kind, code, by=None):
    """Abre a bancada do item: devolve a validação em andamento do código (se houver) ou cria uma nova, com fornecedor e família sugeridos."""
    kind = kind if kind in KINDS else "rd"; code = (code or "").strip().upper()
    if not code: raise ValueError("Informe o código.")
    v = q1("SELECT id FROM validacoes WHERE kind=? AND upper(code)=? AND status='andamento' ORDER BY id DESC", (kind, code))
    if v: return v["id"]
    # uma validação por código (próximo update, 26/11/2026): código já validado não ganha outra Rev.00 — validar de novo é a próxima revisão da mesma série
    ult = q1("SELECT id FROM validacoes WHERE kind=? AND upper(code)=? ORDER BY coalesce(revisao,0) DESC, id DESC", (kind, code))
    if ult: return nova(ult["id"], by)
    info = _rd_info(kind, code)
    if not info["in_rd"]: raise ValueError(f"{code} não está em {KINDS[kind]}.")
    fams = {x["v"] for x in familias()}; fam = (info["family"] or "").upper()
    fam = fam if fam in fams else None
    dados = {"linhas": _preencher_perfect(code, _linhas_da_familia(fam)) if fam else [], "damping": _damping_vazio()}
    with db.session() as c:
        vid = c.execute("INSERT INTO validacoes(kind,code,supplier,family,received_at,dados,by_user) VALUES(?,?,?,?,?,?,?)",
                        (kind, code, (info["suppliers"] or [None])[0], fam, datetime.date.today().isoformat(), json.dumps(dados, ensure_ascii=False), by)).lastrowid
    return _pasta_limpa(vid)

def _pasta_limpa(vid):
    """Validação nova começa com a pasta vazia: o SQLite reaproveita o número de uma validação apagada, e arquivos que sobraram nela apareceriam aqui."""
    shutil.rmtree(os.path.join(DIR, str(int(vid))), ignore_errors=True); return vid

def _damping_vazio(): return {"p": {"pf": [""] * 5, "py": [""] * 5}, "f": {"pf": [""] * 5, "py": [""] * 5}}

def _row(vid):
    v = q1("SELECT * FROM validacoes WHERE id=?", (vid,))
    if not v: raise LookupError("Validação não encontrada.")
    v["dados"] = json.loads(v["dados"] or "{}"); v["dados"].setdefault("linhas", []); v["dados"].setdefault("damping", _damping_vazio()); v["dados"].setdefault("mascara", []); v["dados"].setdefault("mola", False)
    v["dados"].setdefault("prato", False); v["dados"].setdefault("mascara_f", [])
    return v

def _arquivo(vid, nome):
    p = os.path.join(DIR, str(int(vid)), nome)
    return p if os.path.isfile(p) else None

def obter(vid):
    """Tudo o que a bancada desenha: cabeçalho, imagens disponíveis, linhas com Ap e a conta, damping com Ap, famílias e arquivos gerados."""
    v = _row(vid); d = v["dados"]
    if v["kind"] == "des" and v["status"] == "andamento" and d.get("fotos") and _arquivo(vid, "perfect.png"):          # update 36 · Q11: ficam as fotos
        _tirar_perfect(vid, d); _gravar(vid, dados=d, perfect_name=None); v["perfect_name"] = None
    for l in d["linhas"]: l["ap"] = ap(l); l["ap_auto"] = ap_auto(l)
    dm = d["damping"]; dman = d.setdefault("damping_manual", {})
    v["damping_regra"] = rg = _regra_damping(v["family"])
    v["damping_ap_auto"] = {g: ap_damping(dm["p"][g], dm["f"][g], rg) for g in ("pf", "py")}
    v["damping_ap"] = {g: _manual((dman.get(g) or {}).get("v")) or v["damping_ap_auto"][g] for g in ("pf", "py")}          # update 12: decisão à mão vale
    usadas = [l for l in d["linhas"] if str(l.get("p") or "").strip() or str(l.get("f") or "").strip()]
    v["conta"] = {"linhas": len(usadas), "conferidas": sum(1 for l in usadas if l.get("conferida")), "A": sum(1 for l in usadas if l["ap"] == "A"), "R": sum(1 for l in usadas if l["ap"] == "R")}
    v["img_ver"] = _versoes(vid); v["imagens"] = {k: bool(n) for k, n in v["img_ver"].items()}
    v["info"] = _rd_info(v["kind"], v["code"]); v["familias"] = familias(); v["status_label"] = STATUS.get(v["status"], v["status"])
    v["kind_label"] = KINDS.get(v["kind"], v["kind"]); v["nome_f008"] = nome_f008(v)
    v["ia"] = ia_disponivel(); v["revisao"] = int(v.get("revisao") or 0); v["revisoes"] = revisoes(v)
    # update 33: o nome com que o desenho do fornecedor vai para Desenhos e para o G: (em andamento, com a revisão que Desenhos daria agora)
    try: v["nome_desenho"] = nome_desenho(v, "", proxima_rev(v["code"])) if v["status"] == "andamento" else d.get("desenho_nome")
    except Exception: v["nome_desenho"] = None
    pr = par(v["code"])
    if pr:
        w = q1("SELECT id, status FROM validacoes WHERE kind=? AND upper(code)=? ORDER BY id DESC", (v["kind"], pr["code"]))
        v["par"] = {**pr, "lado": LADO_CURTO[pr["side"]], "meu": LADO_CURTO[pr["meu_lado"]], "validacao": dict(w) if w else None}
    else: v["par"] = None
    v["confere"] = conferencia(v); v["carimbo_erro"] = d.get("carimbo_erro")
    v["reaproveitar"] = {}
    if v["status"] == "andamento":          # só oferece quando a outra validação tem número para alguma linha que aqui ainda não tem
        for lado, f in _fonte_posicoes(v).items():
            ant = {(l.get("nome") or "").upper() for l in _row(f["id"])["dados"]["linhas"] if l.get(lado)}
            n = sum(1 for l in d["linhas"] if not l.get(lado) and (l.get("nome") or "").upper() in ant)
            if n: v["reaproveitar"][lado] = {**f, "n": n}
    return v

def nome_f008(v):
    """O primeiro «Rev.00» é a revisão do formulário F-008 (fixa); o último é a revisão do teste (Rev.00, Rev.01… — «Nova revisão»)."""
    cf = v.get("supplier_code") or ("" if v.get("kind") == "des" else "CÓDIGO DO FORNECEDOR")          # update 29: em DES o código do fornecedor é opcional
    return (f"F-008 - Validation Test - Rev.00 - {_seguro(v['code'])} - {_seguro(v.get('supplier') or 'FORNECEDOR')}{' - ' + _seguro(cf) if cf else ''}"
            f" - REV.{int(v.get('revisao') or 0):02d}")

def _gravar(vid, **campos):
    if "dados" in campos: campos["dados"] = json.dumps(campos["dados"], ensure_ascii=False)
    campos["updated_at"] = _agora()
    with db.session() as c:
        c.execute(f"UPDATE validacoes SET {', '.join(k + '=?' for k in campos)} WHERE id=?", [*campos.values(), vid])

def _so_andamento(v):
    if v["status"] != "andamento": raise ValueError("Esta validação já foi concluída. Para validar de novo, abra uma nova validação.")

def salvar(vid, patch, por=None):
    """Rascunho: fornecedor, código do fornecedor, data de recebimento, família (refaz as linhas, guardando valores de mesmo nome), linhas e damping.
    Update 12: Ap decidido à mão por linha (ap_manual A/R, vazio = automático) e por linha do damping (damping_manual {pf, py}); guarda quem e quando mudou."""
    v = _row(vid); _so_andamento(v); d = v["dados"]; campos = {}
    antes = {(l.get("nome") or "").upper(): l for l in d.get("linhas", [])}
    for k in ("supplier", "supplier_code", "received_at"):
        if k in patch: campos[k] = (str(patch[k] or "").strip() or None) if k != "supplier" else (str(patch[k] or "").strip().upper() or None)
        if k in patch and k != "received_at": d.setdefault("origem_forn", {})[k] = "digitado"          # update 33 · Q3: o digitado vale sobre o nome e a leitura
    if "foto_damping" in patch and not patch["foto_damping"]:          # update 33 · Q8: tirar a foto do damping
        for x in glob.glob(os.path.join(DIR, str(int(vid)), "foto_damping*")): os.remove(x)
    if "revisao" in patch:          # update 22: o número da revisão (Rev.nn) pode ser trocado em andamento; 0 a 99, sem repetir no mesmo item
        try: rv = int(str(patch["revisao"]).strip())
        except (TypeError, ValueError): raise ValueError("A revisão é um número de 0 a 99.")
        if not 0 <= rv <= 99: raise ValueError("A revisão é um número de 0 a 99.")
        if rv != int(v.get("revisao") or 0):
            if q1("SELECT id FROM validacoes WHERE coalesce(serie,id)=? AND coalesce(revisao,0)=? AND id<>?", (serie(v), rv, vid)): raise ValueError(f"Já existe a Rev.{rv:02d} deste item.")
            campos["revisao"] = rv
    if "family" in patch and (patch["family"] or "").upper() != (v["family"] or ""):
        fam = (patch["family"] or "").upper()
        if fam and fam not in {x["v"] for x in familias()}: raise ValueError("Família sem modelo F-008.")
        antiga = next((l for l in d["linhas"] if l.get("mola")), None); pratos = [l for l in d["linhas"] if l.get("prato")]
        campos["family"] = fam or None; d["linhas"] = _linhas_da_familia(fam, [l for l in d["linhas"] if not l.get("mola") and not l.get("prato")]) if fam else []
        if fam and d.get("mola"): d["linhas"] = _aplicar_mola(d["linhas"], True, antiga)
        if fam != FAM_PRATO: d["prato"] = False          # update 40 · Q9: «Com prato» é só do Semi-estrutural
        if fam and d.get("prato"): d["linhas"] = _aplicar_prato(d["linhas"], True, pratos)
        d["linhas"] = _preencher_perfect(v["code"], d["linhas"], vid)
    if "linhas" in patch:
        novas = []
        for i, l in enumerate(patch["linhas"][:NLINHAS], 1):
            x = {**_linha_vazia(), **{k: l.get(k) for k in _linha_vazia() if k in l}}; x["n"] = i
            for k in ("nome", "p", "f", "tm", "tn", "melhoria", "obs"): x[k] = str(x[k] or "").strip()
            x["nome"] = x["nome"].upper(); x["conferida"] = bool(x["conferida"]); x["mola"] = bool(l.get("mola")); x["prato"] = bool(l.get("prato"))
            if l.get("fonte_p") and str(l.get("p") or "").strip(): x["fonte_p"] = str(l["fonte_p"])[:80]
            t = num(x["tn"])
            if t is not None and t > 0: x["tn"] = f"-{x['tn']}"          # tolerância «−» sempre negativa (a fórmula soma F + M)
            for k in ("pp", "pf"):
                pt = x.get(k); x[k] = [min(max(float(pt[0]), 0.0), 1.0), min(max(float(pt[1]), 0.0), 1.0)] if isinstance(pt, (list, tuple)) and len(pt) == 2 else None
            x["ap_manual"] = _manual(x.get("ap_manual")); a = antes.get(x["nome"]) or {}
            if x["ap_manual"] != _manual(a.get("ap_manual")): x["ap_por"], x["ap_em"] = (por or "", _agora()) if x["ap_manual"] else ("", "")
            else: x["ap_por"], x["ap_em"] = a.get("ap_por") or "", a.get("ap_em") or ""
            if x["nome"]: novas.append(x)
        d["linhas"] = novas
    if "mola" in patch:
        d["mola"] = bool(patch["mola"])
        if d["linhas"]: d["linhas"] = _aplicar_mola(d["linhas"], d["mola"], next((l for l in d["linhas"] if l.get("mola")), None))
    if "prato" in patch:          # update 40 · Q9
        if patch["prato"] and (campos["family"] if "family" in campos else v["family"]) != FAM_PRATO: raise ValueError("«Com prato» é só da família Semi-estrutural.")
        d["prato"] = bool(patch["prato"])
        if d["linhas"]: d["linhas"] = _aplicar_prato(d["linhas"], d["prato"], [l for l in d["linhas"] if l.get("prato")])
    if patch.get("reaproveitar"):          # posições dos números de outra validação (só nas linhas sem número)
        fonte = _fonte_posicoes(v)
        for lado in [x for x in patch["reaproveitar"] if x in ("pp", "pf")]:
            if lado not in fonte: continue
            ant = {(l.get("nome") or "").upper(): l.get(lado) for l in (_row(fonte[lado]["id"])["dados"]["linhas"])}
            for l in d["linhas"]:
                if not l.get(lado) and ant.get((l.get("nome") or "").upper()): l[lado] = ant[(l["nome"] or "").upper()]
    if patch.get("espelhar") in ("pp", "pf", "ambos"):          # desenho do outro lado espelhado: as posições também (x → 1 − x)
        for l in d["linhas"]:
            for lado in (("pp", "pf") if patch["espelhar"] == "ambos" else (patch["espelhar"],)):
                if l.get(lado): l[lado] = [round(1 - l[lado][0], 6), l[lado][1]]
    if isinstance(patch.get("recorte"), dict):          # recorte da tabela de damping de cada desenho (vai para a aba DampingForce do F-008)
        rec = d.setdefault("recorte", {})
        for k, r in patch["recorte"].items():
            if k not in ("pp", "pf"): continue
            ok = ops_edicao([{"t": "manter", "r": r}]) if r else []
            rec[k] = ok[0]["r"] if ok else None
    for chave, lado in (("mascara", "perfect"), ("mascara_f", "fornecedor")):          # update 40 · Q18: as edições do desenho (o original não muda)
        if chave in patch:
            if not _arquivo(vid, lado + ".png"): raise ValueError("Envie primeiro o desenho " + ("PERFECT." if lado == "perfect" else "do fornecedor."))
            d[chave] = ops_edicao(patch[chave]); _aplicar_edicoes(vid, lado, d[chave])
    if "damping" in patch:
        dm = patch["damping"] or {}
        nominal = lambda x: str(x or "").split("±")[0].strip()          # «1155±365» → 1155 (o modelo usa só o nominal)
        d["damping"] = {lado: {g: ([nominal(x) for x in ((dm.get(lado) or {}).get(g) or [])][:5] + [""] * 5)[:5] for g in ("pf", "py")} for lado in ("p", "f")}
    if isinstance(patch.get("damping_manual"), dict):          # update 12: Ap do damping decidido à mão
        dman = d.setdefault("damping_manual", {})
        for g, val in patch["damping_manual"].items():
            if g not in ("pf", "py"): continue
            m = _manual(val); dman[g] = {"v": m, "por": por or "", "em": _agora()} if m else None
    if isinstance(patch.get("fotos"), list):          # update 29: legendas, ordem e fotos tiradas (a que não vem na lista sai, com o arquivo)
        ant = {f["n"]: f for f in d.get("fotos") or []}; novas = []
        for x in patch["fotos"]:
            f = ant.pop(x.get("n") if isinstance(x, dict) else None, None)
            if f: novas.append({**f, "legenda": str(x.get("legenda") or "").strip()[:80]})
        for f in ant.values():
            try: os.remove(os.path.join(DIR, str(int(vid)), f"foto_{f['n']}.png"))
            except OSError: pass
        d["fotos"] = novas
    campos["dados"] = d; _gravar(vid, **campos)
    return obter(vid)

# ---------------- desenhos ----------------
LARGURA = 2400
def _png_de(path, ext):
    from PIL import Image, ImageOps
    if ext == ".pdf":
        import pypdfium2 as pdfium
        pdf = pdfium.PdfDocument(path)
        try:
            pg = pdf[0]; w, _ = pg.get_size(); img = pg.render(scale=LARGURA / max(w, 1)).to_pil()
        finally: pdf.close()
    else:
        with Image.open(path) as im: img = ImageOps.exif_transpose(im).convert("RGB"); img.load()          # update 43: a foto do celular entra em pé, como aparece no PC
        if img.width > LARGURA: img = img.resize((LARGURA, round(img.height * LARGURA / img.width)))
    return img.convert("RGB")

def desenho(vid, lado, storage):
    """Envio de um desenho (PDF, PNG ou JPG). lado = perfect | fornecedor. O PERFECT novo apaga a versão limpa anterior."""
    v = _row(vid); _so_andamento(v)
    if lado not in ("perfect", "fornecedor"): raise ValueError("Lado inválido.")
    nome = os.path.basename((storage.filename or "").replace("\\", "/")); ext = os.path.splitext(nome)[1].lower()
    if ext not in (".pdf", ".png", ".jpg", ".jpeg", ".bmp", ".webp"): raise ValueError("Envie o desenho em PDF, PNG ou JPG.")
    p = _pasta(vid)
    for x in glob.glob(os.path.join(p, f"{lado}_original.*")): os.remove(x)
    orig = os.path.join(p, f"{lado}_original{ext}"); storage.save(orig)
    try: img = _png_de(orig, ext)
    except Exception as e: os.remove(orig); raise ValueError(f"Não foi possível abrir o desenho ({e}).")
    img.save(os.path.join(p, f"{lado}.png"), optimize=True)
    campos = {("perfect_name" if lado == "perfect" else "supplier_name"): nome}
    lido = ler_nome(nome, v["code"]) if lado == "fornecedor" else {}
    orig = v["dados"].setdefault("origem_forn", {})
    for k in ("supplier", "supplier_code"):          # Q4: fornecedor e código do fornecedor pelo nome do arquivo; update 33 · Q3: o digitado fica
        if lido.get(k) and (not v.get(k) or orig.get(k) != "digitado"): campos[k] = lido[k]; orig[k] = "nome"
    campos["dados"] = v["dados"]
    if lado == "fornecedor":
        v["dados"].pop("carimbo_lido", None); v["dados"].pop("carimbo_erro", None)          # update 39: desenho novo, leitura nova
        try: os.remove(os.path.join(p, "fornecedor_limpo.png"))          # update 40: as edições do desenho anterior não valem mais
        except OSError: pass
        v["dados"]["mascara_f"] = []
    if lado == "perfect":           # desenho novo: a máscara anterior não vale mais
        try: os.remove(os.path.join(p, "perfect_limpo.png"))
        except OSError: pass
        v["dados"]["mascara"] = []
        if v["kind"] == "des" and v["dados"].get("fotos"): _tirar_fotos(vid, v["dados"])          # update 36 · Q1/Q10: projeto ou fotos, um anexo só
    _gravar(vid, **campos)
    if lado == "fornecedor" and ia_disponivel()["ok"]:          # update 39 · Q5: lê o carimbo sozinho ao enviar; falha não desfaz o envio
        try: ler_carimbo(vid)
        except Exception as e:
            w = _row(vid); w["dados"]["carimbo_erro"] = str(e)[:300]; _gravar(vid, dados=w["dados"])
    out = obter(vid); out["lido_do_nome"] = lido
    return out

def foto(vid, storage):
    """Update 29 · Q3: foto ou imagem das diferenças (só DESENVOLVIMENTO), até MAX_FOTOS, em foto_<n>.png na pasta da validação; vai para a região do
    fornecedor do F-008 (A37:R57). O número n nunca se repete na validação (o endereço da imagem fica em cache)."""
    v = _row(vid); _so_andamento(v); d = v["dados"]; fotos = d.setdefault("fotos", [])
    if v["kind"] != "des": raise ValueError("Fotos só na validação de desenvolvimento.")
    if len(fotos) >= MAX_FOTOS: raise ValueError(f"Já são {MAX_FOTOS} fotos: tire uma antes de pôr outra.")
    n = d["fotos_seq"] = int(d.get("fotos_seq") or 0) + 1
    nome = _gravar_foto(vid, storage, f"foto_{n}"); campos = {}
    if _arquivo(vid, "perfect.png"): _tirar_perfect(vid, d); campos["perfect_name"] = None          # update 36 · Q1/Q10: projeto ou fotos, um anexo só
    fotos.append({"n": n, "legenda": "", "nome": nome}); _gravar(vid, dados=d, **campos)
    return obter(vid)

def _tirar_fotos(vid, d):
    """Update 36: as fotos saem desta validação (com os arquivos), quando o projeto PERFECT entra no lugar delas."""
    for f in d.get("fotos") or []:
        for nome in (f"foto_{f['n']}.png", f"foto_{f['n']}_tela.jpg"):
            try: os.remove(os.path.join(DIR, str(int(vid)), nome))
            except OSError: pass
    d["fotos"] = []

def _tirar_perfect(vid, d):
    """Update 36: o projeto PERFECT sai desta validação (original, versão limpa, máscara e recorte), quando as fotos entram no lugar dele."""
    for x in glob.glob(os.path.join(DIR, str(int(vid)), "perfect*")):
        try: os.remove(x)
        except OSError: pass
    d["mascara"] = []; (d.get("recorte") or {}).pop("pp", None)

def foto_damping(vid, storage):
    """Update 33 · Q8: a foto do ensaio de damping force (só DESENVOLVIMENTO), uma, em foto_damping.png; a nova substitui a anterior. Vai para A28:Q48
    da aba DampingForce do F-008."""
    v = _row(vid); _so_andamento(v)
    if v["kind"] != "des": raise ValueError("A foto do damping é só da validação de desenvolvimento.")
    _gravar_foto(vid, storage, "foto_damping"); _gravar(vid)
    return obter(vid)

def _gravar_foto(vid, storage, base):
    """Foto enviada (PNG, JPG, BMP ou WEBP) → <base>.png na pasta da validação. Devolve o nome do arquivo enviado."""
    nome = os.path.basename((storage.filename or "foto.png").replace("\\", "/")); ext = os.path.splitext(nome)[1].lower() or ".png"
    if ext not in (".png", ".jpg", ".jpeg", ".bmp", ".webp"): raise ValueError("Envie a foto em PNG ou JPG.")
    p = _pasta(vid); tmp = os.path.join(p, f"{base}_envio{ext}"); storage.save(tmp)
    try: img = _png_de(tmp, ext)
    except Exception as e: raise ValueError(f"Não foi possível abrir a foto ({e}).")
    finally:
        try: os.remove(tmp)
        except OSError: pass
    img.save(os.path.join(p, f"{base}.png"), optimize=True)
    return nome

CORES_ED = ("#111111", "#E11D2A", "#2F4A8C")          # update 40 · Q20: preto, vermelho e azul da marca
def ops_edicao(lst):
    """Update 40 · Q19: as edições do desenho, validadas. Coordenadas em fração da imagem. «apagar» / «manter» {r: [x, y, w, h]} (a seleção);
    «pin» (pincel) e «bor» (borracha) {p: [[x, y]…]}; «lin» e «ret» {a, b}; «txt» {a, s}. c = cor (uma das três), e = espessura ou tamanho do texto (1 a 3)."""
    fr = lambda x: round(min(max(float(x), 0.0), 1.0), 5); pt = lambda q: [fr(q[0]), fr(q[1])]; out = []
    for o in (lst or [])[:500]:
        try:
            t = o.get("t")
            if t in ("apagar", "manter"):
                r = [fr(x) for x in o.get("r")][:4]
                if len(r) == 4 and r[2] > 0.001 and r[3] > 0.001: out.append({"t": t, "r": r})
                continue
            c = str(o.get("c") or "").upper(); c = c if c in CORES_ED else CORES_ED[0]
            e = int(o.get("e") or 2); e = e if e in (1, 2, 3) else 2
            if t in ("pin", "bor"):
                q = [pt(x) for x in (o.get("p") or [])[:3000]]
                if q: out.append({"t": t, "c": c, "e": e, "p": q})
            elif t in ("lin", "ret"): out.append({"t": t, "c": c, "e": e, "a": pt(o["a"]), "b": pt(o["b"])})
            elif t == "txt":
                tx = str(o.get("s") or "").strip()[:120]
                if tx: out.append({"t": t, "c": c, "e": e, "a": pt(o["a"]), "s": tx})
        except (TypeError, ValueError, AttributeError, KeyError, IndexError): continue
    return out

def editar(img, ops):
    """Update 40 · Q21: o desenho com as edições, na ordem, numa imagem só (as mesmas contas do editor da tela: espessura e texto proporcionais à largura)."""
    from PIL import Image, ImageDraw
    img = img.convert("RGB"); W, H = img.size; k = W / 700
    for o in ops:
        dr = ImageDraw.Draw(img)
        if o["t"] in ("apagar", "manter"):
            x, y, w, h = o["r"]; box = (round(x * W), round(y * H), round((x + w) * W), round((y + h) * H))
            if o["t"] == "apagar": dr.rectangle(box, fill=(255, 255, 255))
            else: novo = Image.new("RGB", img.size, (255, 255, 255)); novo.paste(img.crop(box), box[:2]); img = novo
            continue
        cor = "#FFFFFF" if o["t"] == "bor" else o["c"]; lw = max(1, round([1.5, 3, 6][o["e"] - 1] * k * (5 if o["t"] == "bor" else 1)))
        P = lambda q: (q[0] * W, q[1] * H)
        if o["t"] in ("pin", "bor"):
            pts = [P(q) for q in o["p"]]
            if len(pts) > 1: dr.line(pts, fill=cor, width=lw, joint="curve")
            for x, y in (pts[0], pts[-1]): dr.ellipse((x - lw / 2, y - lw / 2, x + lw / 2, y + lw / 2), fill=cor)
        elif o["t"] == "lin": dr.line([P(o["a"]), P(o["b"])], fill=cor, width=lw)
        elif o["t"] == "ret":
            (x0, y0), (x1, y1) = P(o["a"]), P(o["b"]); dr.rectangle((min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)), outline=cor, width=lw)
        elif o["t"] == "txt": dr.text(P(o["a"]), o["s"], fill=cor, font=_fonte(max(8, round([12, 18, 26][o["e"] - 1] * k))), anchor="lm")
    return img

def _aplicar_edicoes(vid, lado, ops):
    """Desenho editado = <lado>.png + as edições (máscara do PERFECT, edições do fornecedor) em <lado>_limpo.png. Sem edições, não há versão editada
    (vale o desenho como veio)."""
    from PIL import Image
    base = _arquivo(vid, lado + ".png"); destino = os.path.join(_pasta(vid), lado + "_limpo.png")
    if not ops or not base:
        try: os.remove(destino)
        except OSError: pass
        return
    with Image.open(base) as im: img = im.convert("RGB"); img.load()
    editar(img, ops).save(destino, optimize=True)

TELA = 1600
def imagem(vid, nome, tela=False):
    """PNG cheio (F-008) ou, com `tela`, a versão leve da bancada (JPEG de 1600 px, refeita quando o PNG muda)."""
    if nome not in ("perfect", "perfect_limpo", "fornecedor", "fornecedor_limpo", "foto_damping") and not re.fullmatch(r"foto_\d+", nome): return None
    p = _arquivo(vid, nome + ".png")
    if not p or not tela: return p
    t = os.path.join(os.path.dirname(p), nome + "_tela.jpg")
    if not os.path.isfile(t) or os.path.getmtime(t) < os.path.getmtime(p):
        from PIL import Image
        with Image.open(p) as im:
            img = im.convert("RGB"); img.load()
        if img.width > TELA: img = img.resize((TELA, round(img.height * TELA / img.width)), Image.LANCZOS)
        img.save(t, "JPEG", quality=88, optimize=True)
    return t

def _versoes(vid):
    """Chave de cada imagem para o navegador: muda só quando a imagem muda (antes mudava a cada gravação e o desenho era baixado de novo)."""
    out = {}
    for k in ("perfect", "perfect_limpo", "fornecedor", "fornecedor_limpo", "foto_damping"):
        p = _arquivo(vid, k + ".png"); out[k] = int(os.path.getmtime(p) * 1000) if p else 0
    return out

def _fotos(vid, d):
    """[(imagem PIL, legenda)] das fotos da validação, na ordem da bancada (as que sumiram da pasta ficam de fora)."""
    from PIL import Image
    out = []
    for f in d.get("fotos") or []:
        p = _arquivo(vid, f"foto_{f['n']}.png")
        if p:
            with Image.open(p) as im: img = im.convert("RGB"); img.load()
            out.append((img, f.get("legenda") or ""))
    return out

def _img_perfect(vid): return _arquivo(vid, "perfect_limpo.png") or _arquivo(vid, "perfect.png")
def _img_forn(vid): return _arquivo(vid, "fornecedor_limpo.png") or _arquivo(vid, "fornecedor.png")          # update 40: com as edições

# ---------------- leitura pelo Claude ----------------
def ia_disponivel():
    """{ok, ligada, motivo}. Desligada em Configurações (padrão): ok=False, sem motivo — a bancada não mostra o botão nem aviso e nada vai para a API.
    Ligada: exige o SDK `anthropic` e uma credencial (ANTHROPIC_API_KEY no ~/.perfect_shock_data/.env ou no ambiente)."""
    import rules
    if not rules.validacao_ia(): return {"ok": False, "ligada": False, "motivo": ""}
    r = _ia_pronta(); r["ligada"] = True; return r

def _ia_pronta():
    try: import anthropic  # noqa: F401
    except ImportError: return {"ok": False, "motivo": "Falta instalar o SDK do Claude: .venv\\Scripts\\python.exe -m pip install anthropic"}
    try:
        import data_pipeline; data_pipeline.load_env()
    except Exception: pass
    if not (os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN")):
        return {"ok": False, "motivo": "Falta a chave da API: coloque ANTHROPIC_API_KEY=... no arquivo ~/.perfect_shock_data/.env e reabra o app."}
    return {"ok": True, "motivo": ""}

_VAL = {"type": "object", "additionalProperties": False, "required": ["valor", "tol_mais", "tol_menos", "x", "y"],
        "properties": {"valor": {"type": "string"}, "tol_mais": {"type": "string"}, "tol_menos": {"type": "string"}, "x": {"type": "number"}, "y": {"type": "number"}}}
_LISTA5 = {"type": "array", "items": {"type": "string"}}
_DAMP = {"type": "object", "additionalProperties": False, "required": ["pf", "py"], "properties": {"pf": _LISTA5, "py": _LISTA5}}
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["medidas", "damping", "carimbo"],
          "properties": {"medidas": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["nome", "perfect", "fornecedor", "observacao"],
                                                                "properties": {"nome": {"type": "string"}, "perfect": _VAL, "fornecedor": _VAL, "observacao": {"type": "string"}}}},
                         "damping": {"type": "object", "additionalProperties": False, "required": ["perfect", "fornecedor"], "properties": {"perfect": _DAMP, "fornecedor": _DAMP}},
                         "carimbo": {"type": "object", "additionalProperties": False, "required": ["fornecedor", "codigo_fornecedor", "codigo_perfect"],          # update 33 · Q3; 39 · Q4
                                     "properties": {"fornecedor": {"type": "string"}, "codigo_fornecedor": {"type": "string"}, "codigo_perfect": {"type": "string"}}}}}
SCHEMA_CARIMBO = {"type": "object", "additionalProperties": False, "required": ["carimbo"], "properties": {"carimbo": SCHEMA["properties"]["carimbo"]}}

SISTEMA = """Você lê desenhos técnicos de amortecedores automotivos para a engenharia da PERFECT, que compara o desenho de referência (PERFECT) com o desenho de um fornecedor.
Você só lê e lista: não aprova nem reprova nada. Quem confere cada valor é o engenheiro.

Para cada medida da lista, procure a cota nos DOIS desenhos e devolva:
- valor: como está no desenho, em mm, com ponto decimal e sem o símbolo Ø («Ø51±2.5» → «51»). Roscas ficam como texto («M12X1.25-6h»). Materiais e sistema em inglês, em maiúsculas
  («PA6», «PLASTIC» para 塑料, «RUBBER», «GAS», «OIL»). Sem a cota no desenho: valor "".
- tol_mais e tol_menos: a tolerância da cota («553±3» → "3" e "-3»; «12.1 +0.15/0» → "0.15" e "0"; sem tolerância: "" e "").
- x e y: onde está o TEXTO da cota na imagem, de 0 a 1 (0,0 = canto superior esquerdo). Sem a cota: -1 e -1.
Significados: LMAX = comprimento estendido (Lmax), LMIN = comprimento comprimido (Lmin), S = curso (Stroke, «S=»), SYSTEM = GAS ou OIL (tabela de damping, carimbo ou nota).
Nas medidas, ignore carimbo, logo e números de desenho. Não invente: na dúvida, valor "" e explique em observacao (em português, curto).
Use o nome da medida exatamente como está na lista. Damping force: os valores de Pf e Py nas 5 velocidades (0.079, 0.157, 0.314, 0.520, 0.750 m/s), só o número nominal
(«1155±365» → "1155"); velocidade sem valor: "".
Carimbo (só do desenho do FORNECEDOR): fornecedor = o nome curto ou a sigla da empresa que fez o desenho (ex.: «ZS», «E-WIN», «XGM»); codigo_fornecedor = o número
do desenho do fornecedor (ex.: «DQ41746»), sem a revisão; codigo_perfect = o código PERFECT escrito no desenho («AMD» + 4 dígitos, ex.: «AMD0217»; costuma estar
no carimbo, no título ou numa nota de referência). Sem desenho do fornecedor, ou sem a informação: ""."""

def _chamar_claude(imagens_png, texto, schema=None, esforco="high", sistema=None):
    """Uma chamada à Messages API (Claude Opus 5.5, saída em JSON pelo esquema; esforço alto na leitura das medidas, baixo na do carimbo). Devolve o dict lido.
    Os testes substituem esta função."""
    schema = schema or SCHEMA
    import base64, anthropic
    try:
        import data_pipeline; data_pipeline.load_env()
    except Exception: pass
    client = anthropic.Anthropic()
    conteudo = []
    for rotulo, png in imagens_png:
        conteudo += [{"type": "text", "text": rotulo}, {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": base64.standard_b64encode(png).decode("ascii")}}]
    conteudo.append({"type": "text", "text": texto})
    try:
        with client.beta.messages.stream(model=MODELO_IA, max_tokens=32000, system=sistema or SISTEMA, messages=[{"role": "user", "content": conteudo}],
                                         output_config={"effort": esforco, "format": {"type": "json_schema", "schema": schema}},
                                         betas=["server-side-fallback-2026-07-01"], fallbacks="default") as st:
            msg = st.get_final_message()
    except anthropic.AuthenticationError: raise ValueError("A chave da API do Claude foi recusada. Confira ANTHROPIC_API_KEY no ~/.perfect_shock_data/.env.")
    except anthropic.RateLimitError: raise ValueError("Limite de uso da API do Claude atingido agora. Tente de novo em alguns minutos.")
    except anthropic.APIConnectionError: raise ValueError("Sem conexão com a API do Claude. Confira a internet e tente de novo.")
    except anthropic.APIStatusError as e: raise ValueError(f"A API do Claude respondeu com erro {e.status_code}. Tente de novo; se continuar, digite as medidas.")
    if msg.stop_reason == "refusal": raise ValueError("O Claude não leu estes desenhos. Digite as medidas na tabela.")
    if msg.stop_reason == "max_tokens": raise ValueError("A resposta do Claude veio cortada. Tente ler de novo.")
    texto_resp = next((b.text for b in msg.content if b.type == "text"), "")
    try: return json.loads(texto_resp)
    except json.JSONDecodeError: raise ValueError("A resposta do Claude veio em formato inesperado. Tente ler de novo.")

def _png_para_ia(path, lado_max=2000):
    from PIL import Image
    with Image.open(path) as im:
        img = im.convert("RGB"); img.load()
    if max(img.size) > lado_max:
        r = lado_max / max(img.size); img = img.resize((round(img.width * r), round(img.height * r)))
    b = io.BytesIO(); img.save(b, "PNG", optimize=True); return b.getvalue()

def ler(vid):
    """Lê os dois desenhos com o Claude e preenche a tabela: valores, tolerâncias, posições e damping. Linhas já conferidas pelo usuário ficam como estão;
    as outras voltam a «não conferida». Nada é aprovado aqui."""
    v = _row(vid); _so_andamento(v); d = v["dados"]
    if not v["family"]: raise ValueError("Escolha a família antes de ler as medidas.")
    pp, pf = _img_perfect(vid), _img_forn(vid)
    des = v["kind"] == "des"          # update 36 · Q3/Q7: em DES o fornecedor é medido como no R-D; o projeto PERFECT, quando é o anexo, também (com fotos, PERFECT digitado)
    if not pf: raise ValueError("Envie o desenho do fornecedor antes de ler as medidas." if des else "Envie os dois desenhos antes de ler as medidas.")
    if not pp and not des: raise ValueError("Envie os dois desenhos antes de ler as medidas.")
    disp = ia_disponivel()
    if not disp["ok"]: raise ValueError(disp["motivo"] or "A leitura pelo Claude está desligada (Configurações › Regras de negócio). Digite as medidas no desenho.")
    nomes = [l["nome"] for l in d["linhas"]] or _medidas(v["family"])
    temp = bool(pp)          # há desenho PERFECT para medir
    texto = ("Medidas do modelo F-008 da família " + v["family"] + " (nome exato, uma por linha):\n" + "\n".join(nomes) + "\n\n" +
             ("Imagem 1 = desenho PERFECT (referência). Imagem 2 = desenho do fornecedor " + (v["supplier"] or "") + "." if temp else
              "Imagem 1 = desenho do fornecedor " + (v["supplier"] or "") + ". Não há desenho PERFECT: em «perfect» devolva valor \"\" e x, y = -1.") +
             " Devolva uma entrada para cada medida da lista.")
    r = _chamar_claude(([("Imagem 1: desenho PERFECT (referência)", _png_para_ia(pp))] if temp else []) + [(f"Imagem {2 if temp else 1}: desenho do fornecedor", _png_para_ia(pf))], texto)
    _carimbo(v, d, r.get("carimbo"))
    if isinstance(r.get("carimbo"), dict): _guardar_carimbo(v, d, r["carimbo"])
    por_nome = {(m.get("nome") or "").strip().upper(): m for m in (r.get("medidas") or [])}
    pos = lambda x: [float(x["x"]), float(x["y"])] if isinstance(x, dict) and 0 <= float(x.get("x", -1)) <= 1 and 0 <= float(x.get("y", -1)) <= 1 else None
    n_lidas = 0
    for l in d["linhas"]:
        if l.get("conferida"): continue
        m = por_nome.get(l["nome"].upper())
        if not m: continue
        p, f = m.get("perfect") or {}, m.get("fornecedor") or {}
        l.update(p=str(p.get("valor") or "").strip() if temp else l.get("p") or "", f=str(f.get("valor") or "").strip(),
                 tm=str(p.get("tol_mais") or "").strip() if temp else l.get("tm") or "", tn=str(p.get("tol_menos") or "").strip() if temp else l.get("tn") or "",
                 pp=pos(p) if temp else l.get("pp"), pf=pos(f), obs=str(m.get("observacao") or "").strip(), lida=True, conferida=False)
        t = num(l["tn"])
        if t is not None and t > 0: l["tn"] = "-" + l["tn"]
        l["melhoria"] = _melhoria_padrao(l)
        if l["p"] or l["f"]: n_lidas += 1
    dm = r.get("damping") or {}
    for lado, k in ((("p", "perfect"),) if temp and not des else ()) + (("f", "fornecedor"),):          # update 37 · Q3: em DES a linha de cima é o ensaio, digitado
        for g in ("pf", "py"):
            vals = [str(x or "").strip() for x in ((dm.get(k) or {}).get(g) or [])][:5]
            if any(vals): d["damping"][lado][g] = vals + [""] * (5 - len(vals))
    _gravar(vid, dados=d, leitura_em=_agora(), **{k: v[k] for k in ("supplier", "supplier_code")})
    out = obter(vid); out["lidas"] = n_lidas
    return out

def _carimbo(v, d, cb):
    """Update 33 · Q3: fornecedor e código do fornecedor lidos no carimbo do desenho do fornecedor entram só no campo vazio (vale o digitado, depois o
    nome do arquivo, depois a leitura). O fornecedor lido vira o nome já usado no app quando bate com um conhecido (E-WIN, ZS…)."""
    cb = cb or {}; orig = d.setdefault("origem_forn", {})
    forn = _forn_lido(cb.get("fornecedor")); cod = str(cb.get("codigo_fornecedor") or "").strip().upper()[:40]
    for k, val in (("supplier", forn), ("supplier_code", cod)):
        if val and not v.get(k): v[k] = val; orig[k] = "carimbo"

def _forn_lido(t):
    """Fornecedor do carimbo no nome já usado no app (E-WIN, ZS…), quando bate com um conhecido."""
    forn = str(t or "").strip().upper()[:30]
    if not forn: return ""
    conh = _fornecedores_conhecidos()
    return conh.get(_chave(forn)) or next((n for k, n in conh.items() if len(k) >= 2 and re.search(rf"(^|[^A-Z0-9]){re.escape(k)}([^A-Z0-9]|$)", forn.replace("-", ""))), forn)

def _guardar_carimbo(v, d, cb):
    """Update 39 · Q4: o que foi lido no desenho do fornecedor (código PERFECT, fornecedor, código do fornecedor) fica guardado para conferir com a validação."""
    d["carimbo_lido"] = {"codigo_perfect": _chave(cb.get("codigo_perfect"))[:20], "fornecedor": _forn_lido(cb.get("fornecedor")),
                         "codigo_fornecedor": str(cb.get("codigo_fornecedor") or "").strip().upper()[:40], "em": _agora(), "arquivo": v.get("supplier_name")}
    d.pop("carimbo_erro", None)

def ler_carimbo(vid, v=None):
    """Update 39 · Q5: leitura curta (esforço baixo) só do carimbo do desenho do fornecedor: código PERFECT, fornecedor e código do fornecedor.
    Roda sozinha ao enviar o desenho (com a leitura pelo Claude ligada) e no botão «Ler o carimbo». Preenche só o campo vazio, como a leitura completa."""
    v = v or _row(vid); _so_andamento(v); d = v["dados"]
    pf = _arquivo(vid, "fornecedor.png")
    if not pf: raise ValueError("Envie o desenho do fornecedor antes.")
    disp = ia_disponivel()
    if not disp["ok"]: raise ValueError(disp["motivo"] or "A leitura pelo Claude está desligada (Configurações › Regras de negócio).")
    r = _chamar_claude([("Imagem 1: desenho do fornecedor", _png_para_ia(pf, 1600))],
                       "Leia só o carimbo deste desenho do fornecedor: fornecedor, codigo_fornecedor e codigo_perfect. Não leia as medidas.", SCHEMA_CARIMBO, "low")
    cb = r.get("carimbo") if isinstance(r.get("carimbo"), dict) else {}
    _carimbo(v, d, cb); _guardar_carimbo(v, d, cb)
    _gravar(vid, dados=d, **{k: v[k] for k in ("supplier", "supplier_code")})
    return obter(vid)

def conferencia(v):
    """Update 39 · Q4/Q6: o que foi lido no desenho do fornecedor bate com a validação? {code, supplier, supplier_code}: "ok", "diferente" ou None (não lido).
    Código PERFECT diferente não trava: o par LD/LE pode usar o mesmo desenho (par=True quando o lido é o código do outro lado)."""
    cl = v["dados"].get("carimbo_lido")
    if not cl: return None
    cmp = lambda a, b: None if not a else "ok" if _chave(a) == _chave(b) else "diferente"
    out = {"lido": cl, "code": cmp(cl.get("codigo_perfect"), v["code"]), "supplier": cmp(cl.get("fornecedor"), v.get("supplier")),
           "supplier_code": cmp(cl.get("codigo_fornecedor"), v.get("supplier_code")), "par": False}
    if out["code"] == "diferente":
        pr = par(v["code"]); out["par"] = bool(pr and _chave(pr["code"]) == _chave(cl.get("codigo_perfect")))
    return out

# ---------------- F-008 ----------------
MDW = 7          # largura do dígito da fonte padrão dos modelos (Arial 10) em px
def _dim_coluna(ws, letra):
    """A largura da coluna no openpyxl: colunas vizinhas iguais vêm num registro só (min..max, guardado na letra da primeira) — procurar só pela letra
    acha a coluna errada ou nenhuma (update 22: era isso que fazia a imagem sair da área)."""
    from openpyxl.utils import column_index_from_string
    i = column_index_from_string(letra)
    if letra in ws.column_dimensions and (ws.column_dimensions[letra].min or i) <= i <= (ws.column_dimensions[letra].max or i): return ws.column_dimensions[letra]
    return next((cd for cd in ws.column_dimensions.values() if cd.min and cd.max and cd.min <= i <= cd.max), None)

def _px_coluna(ws, letra):
    """Largura da coluna em px como o Excel desenha (update 22: antes «largura × 7 + 5» e sem achar as colunas agrupadas, a imagem saía da área)."""
    cd = _dim_coluna(ws, letra)
    if cd is not None and cd.hidden: return 0
    w = cd.width if cd is not None and cd.width else (ws.sheet_format.defaultColWidth or (ws.sheet_format.baseColWidth or 8) + 0.71)
    return int(((256 * w + int(128 / MDW)) / 256) * MDW)
def _px_linha(ws, r):
    rd = ws.row_dimensions[r] if r in ws.row_dimensions else None
    if rd is not None and rd.hidden: return 0
    h = rd.height if rd is not None and rd.height else (ws.sheet_format.defaultRowHeight or 15)
    return int(round(h * 96 / 72))

def _regiao_px(ws, faixa):
    """Largura e altura úteis (px, com 6 px de folga em cada lado) da área mesclada `faixa`."""
    from openpyxl.utils import range_boundaries, get_column_letter
    c1, r1, c2, r2 = range_boundaries(faixa)
    return sum(_px_coluna(ws, get_column_letter(c)) for c in range(c1, c2 + 1)) - 12, sum(_px_linha(ws, r) for r in range(r1, r2 + 1)) - 12

def _grade_fotos(fotos, W, H):
    """As fotos numa imagem só, na proporção da região. Update 35: grade automática, as colunas que deixam as fotos maiores (até 25: 25 = 5 × 5,
    12 = 4 × 3 num quadro deitado). Cada foto mantém a proporção, centrada na sua célula, com a legenda (opcional) embaixo."""
    from PIL import Image, ImageDraw
    n = len(fotos); k = 2400 / max(W, 1); W, H = round(W * k), round(H * k)
    def lado(c):          # escala de uma foto média nessa grade
        r = -(-n // c); cw, ch = W / c, H / r
        return sum(min(cw / im.width, ch * 0.88 / im.height) for im, _l in fotos)
    cols = max(range(1, n + 1), key=lado); rows = -(-n // cols)
    tela = Image.new("RGB", (W, H), (255, 255, 255)); dr = ImageDraw.Draw(tela)
    gap = round(W * 0.012); cw, ch = (W - gap * (cols + 1)) / cols, (H - gap * (rows + 1)) / rows
    tam = max(16, round(min(ch * 0.055, cw * 0.05))); ft = _fonte(tam)
    for i, (img, leg) in enumerate(fotos):
        x0, y0 = gap + (i % cols) * (cw + gap), gap + (i // cols) * (ch + gap); lh = tam * 1.6 if leg else 0
        e = min(cw / img.width, (ch - lh) / img.height); w, h = max(1, round(img.width * e)), max(1, round(img.height * e))
        tela.paste(img.resize((w, h), Image.LANCZOS), (round(x0 + (cw - w) / 2), round(y0 + (ch - lh - h) / 2)))
        if leg:
            while len(leg) > 1 and dr.textlength(leg, font=ft) > cw: leg = leg[:-2] + "…"
            dr.text((x0 + cw / 2, y0 + ch - lh / 2), leg, fill=(32, 45, 86), font=ft, anchor="mm")
    return tela

def _tabela_damping(p):
    """Update 37 · Q4: os valores encontrados no ensaio (linha de cima do damping) numa tabela no formato da do desenho do fornecedor:
    «Damping force in hydraulic», V(m/s), Pf(N) e Py(N) nas 5 velocidades, preto no branco."""
    from PIL import Image, ImageDraw
    W, H, M = 1500, 470, 30; im = Image.new("RGB", (W, H), "white"); dr = ImageDraw.Draw(im); ft, fti = _fonte(46, False), _fonte(58, False)
    dr.text((W / 2, M + 30), "Damping force in hydraulic", font=fti, fill="black", anchor="mm")
    lin = [("V(m/s)", [f"{x:.3f}" for x in VELOCIDADES]), ("Pf(N)", p["pf"]), ("Py(N)", p["py"])]
    x0, y0, c0, cw, rh = M, 110, 250, (W - 2 * M - 250) / 5, (H - 110 - M) / 3
    for n, (rot, vals) in enumerate(lin):
        y = y0 + n * rh
        dr.rectangle((x0, y, x0 + c0, y + rh), outline="black", width=4); dr.text((x0 + 14, y + rh / 2), rot, font=ft, fill="black", anchor="lm")
        for j in range(5):
            xa = x0 + c0 + j * cw; dr.rectangle((xa, y, xa + cw, y + rh), outline="black", width=4)
            dr.text((xa + cw / 2, y + rh / 2), str(vals[j] or "").strip(), font=ft, fill="black", anchor="mm")
    return im

def _lado_a_lado(a, b, W, H):
    """Duas imagens numa só, na proporção da região (W × H): `a` na metade esquerda e `b` na direita, cada uma inteira e centrada."""
    from PIL import Image
    k = 2400 / max(W, 1); W, H = round(W * k), round(H * k); tela = Image.new("RGB", (W, H), "white"); gap = round(W * 0.02); cw = (W - gap) / 2
    for i, im in enumerate((a, b)):
        e = min(cw / im.width, H / im.height); w, h = max(1, round(im.width * e)), max(1, round(im.height * e))
        tela.paste(im.resize((w, h), Image.LANCZOS), (round(i * (cw + gap) + (cw - w) / 2), round((H - h) / 2)))
    return tela

def _sem_margem(img, folga=0.01):
    """Update 40 · Q10: tira a margem branca em volta (o projeto PERFECT sai do PDF com borda), para a imagem ocupar a área na maior proporção."""
    from PIL import ImageOps
    b = ImageOps.invert(img.convert("L")).point(lambda x: 255 if x > 24 else 0).getbbox()
    if not b: return img
    m = round(max(img.size) * folga)
    return img.crop((max(0, b[0] - m), max(0, b[1] - m), min(img.width, b[2] + m), min(img.height, b[3] + m)))

def _por_imagem(ws, pil, faixa, centro=False, caixa=None, jpeg=False):
    """Põe a imagem dentro da área mesclada `faixa` (ex.: S10:AJ34), mantendo a proporção, com 6 px de folga. `centro` (update 40 · Q10): centrada,
    com a mesma margem dos dois lados (sem ele, presa no canto de cima, à esquerda: o Excel acha o desenho do fornecedor pela célula A37).
    Update 43: `caixa` = (x, y, largura, altura) em px dentro da área, para pôr várias imagens nela; `jpeg` para foto (arquivo menor)."""
    from openpyxl.drawing.image import Image as XLImage
    from openpyxl.utils import range_boundaries, get_column_letter
    c1, r1, c2, r2 = range_boundaries(faixa)
    X, Y, W, H = caixa or (0, 0, *_regiao_px(ws, faixa))
    esc = min(W / pil.width, H / pil.height)
    b = io.BytesIO(); pil.save(b, "JPEG", quality=90) if jpeg else pil.save(b, "PNG"); b.seek(0)
    xi = XLImage(b); xi.width, xi.height = int(pil.width * esc), int(pil.height * esc)
    from openpyxl.drawing.spreadsheet_drawing import TwoCellAnchor, AnchorMarker
    from openpyxl.utils.units import pixels_to_EMU
    def ponto(ini, ult, px, pos):          # célula (índice 0) e deslocamento a `pos` px do começo da área
        for k in range(ini, ult + 1):
            p = px(k)
            if pos <= p: return k - 1, int(pos)
            pos -= p
        return ult - 1, px(ult)
    cpx, rpx = (lambda k: _px_coluna(ws, get_column_letter(k))), (lambda k: _px_linha(ws, k))
    dx, dy = (X + (W - xi.width) / 2, Y + (H - xi.height) / 2) if centro else (X, Y)
    ci, cio = ponto(c1, c2, cpx, 6 + dx); ri, rio = ponto(r1, r2, rpx, 6 + dy)
    cf, cof = ponto(c1, c2, cpx, 6 + dx + xi.width); rf, rof = ponto(r1, r2, rpx, 6 + dy + xi.height)
    # update 22: presa nas células dos dois cantos (antes só no de cima): o Excel mantém a imagem dentro da área também ao imprimir o PDF
    xi.anchor = TwoCellAnchor(editAs="oneCell", _from=AnchorMarker(col=ci, colOff=pixels_to_EMU(cio), row=ri, rowOff=pixels_to_EMU(rio)),
                              to=AnchorMarker(col=cf, colOff=pixels_to_EMU(cof), row=rf, rowOff=pixels_to_EMU(rof)))
    ws.add_image(xi)

def _fonte(tam, negrito=True):
    from PIL import ImageFont
    for f in (("arialbd.ttf", "segoeuib.ttf", "DejaVuSans-Bold.ttf") if negrito else ("arial.ttf", "segoeui.ttf", "DejaVuSans.ttf")):
        try: return ImageFont.truetype(f, tam)
        except OSError: continue
    return ImageFont.load_default()

def marcar(path, linhas, campo):
    """Imagem com os números das medidas na posição `campo` (pp | pf). Update 40 · Q11: só o número vermelho em negrito, sem quadrado (como no F-008)."""
    from PIL import Image, ImageDraw
    with Image.open(path) as im: img = im.convert("RGB"); img.load()
    dr = ImageDraw.Draw(img); lado = max(14, round(img.width * 0.009)); ft = _fonte(round(lado * 0.72)); vermelho = (231, 43, 59)          # update 14: menores (antes 1,6 % da largura)
    for l in linhas:
        pt = l.get(campo)
        if not pt or not (str(l.get("p") or "").strip() or str(l.get("f") or "").strip()): continue
        x, y = pt[0] * img.width, pt[1] * img.height; cy = y - lado / 2 - 2
        if cy - lado / 2 < 0: cy = y + 2 + lado / 2
        dr.text((x, cy), str(l["n"]), fill=vermelho, font=ft, anchor="mm")
    return img

def _valor_excel(s):
    s = str(s or "").strip()
    if not s: return None
    n = num(s)
    if n is not None and not s.upper().startswith("M"): return int(n) if n == int(n) else n
    return s

def _dados_aba(wb, v):
    ws = wb["Dados"]; info = _rd_info(v["kind"], v["code"])
    try: rec = datetime.datetime.fromisoformat(v["received_at"]) if v.get("received_at") else datetime.datetime.now()
    except ValueError: rec = datetime.datetime.now()
    for cel, val in (("B9", v["code"]), ("B14", info["make"]), ("B15", info["vehicle"]), ("B16", info["application"]), ("B17", info["description"]), ("B18", info["years"]),
                     ("B19", v.get("supplier")), ("B21", rec), ("B22", v.get("supplier_code")), ("B23", "R-D" if v["kind"] == "rd" else "des"), ("B24", 0), ("B25", int(v.get("revisao") or 0)), ("B26", "DRAWING")):
        ws[cel] = val
    ws["B21"].number_format = "mmmm d, yyyy"

def gerar(vid, decisao, by=None, pdf=True):
    """Aprovar ou Reprovar: preenche o modelo F-008 da família e grava o xlsx (e o pdf, pelo Excel do PC). Aprovar sobe o desenho do fornecedor para Desenhos."""
    import openpyxl
    from PIL import Image
    v = _row(vid); _so_andamento(v); d = v["dados"]
    if decisao not in ("aprovada", "reprovada"): raise ValueError("Decisão inválida.")
    if not v["family"]: raise ValueError("Escolha a família.")
    des = v["kind"] == "des"          # update 36: DES = desenho do fornecedor (com os números) + projeto PERFECT ou fotos; código do fornecedor opcional
    if des: d["damping_ordem"] = "encontrado"          # update 37 · Q1/Q5: linha de cima = ensaio; a «Nova revisão» de uma DES sem esta marca inverte o damping
    if not v.get("supplier"): raise ValueError("Informe o fornecedor (vai no nome do F-008).")
    if not des and not v.get("supplier_code"): raise ValueError("Informe o fornecedor e o código do fornecedor (vão no nome do F-008).")
    pp, pf = _img_perfect(vid), _img_forn(vid)
    if not pf: raise ValueError("Envie o desenho do fornecedor." if des else "Envie os dois desenhos.")
    if not pp and not (des and _fotos(vid, d)): raise ValueError("Envie o projeto PERFECT ou as fotos." if des else "Envie os dois desenhos.")
    usadas = [l for l in d["linhas"] if str(l.get("p") or "").strip() or str(l.get("f") or "").strip()]
    if not usadas: raise ValueError("Nenhuma medida preenchida.")
    falta = [l["n"] for l in usadas if not l.get("conferida")]
    if falta: raise ValueError(f"Confira todas as medidas antes de concluir (faltam as linhas {', '.join(map(str, falta[:8]))}{'…' if len(falta) > 8 else ''}).")
    modelo = _arquivos_modelo().get(v["family"])
    if not modelo: raise ValueError("Modelo F-008 da família não encontrado em bases_exemplo\\VALIDATION.")
    pasta = _pasta(vid); base = nome_f008(v); xlsx = os.path.join(pasta, base + ".xlsx"); aviso = None; pdf_nome = None
    # com o Excel do PC (pdf=True), os números entram como caixas de texto por cima do desenho — dá para mexer neles no Excel; sem Excel, ficam pintados
    _montar_f008(modelo, v, d, decisao, pp, pf, xlsx, caixas=pdf)
    if pdf:
        marcadores = [{"n": l["n"], "x": l["pf"][0], "y": l["pf"][1]} for l in d["linhas"] if l.get("pf") and (str(l.get("p") or "").strip() or str(l.get("f") or "").strip())]
        try: _pdf(xlsx, os.path.join(pasta, base + ".pdf"), marcadores); pdf_nome = base + ".pdf"
        except Exception as e:
            _montar_f008(modelo, v, d, decisao, pp, pf, xlsx, caixas=False)
            aviso = f"O Excel não respondeu ({e}): o xlsx está pronto, com os números pintados no desenho, e o PDF não foi gerado."
    if d.get("curvas"):          # update 34 · Q7: as curvas já geradas saem de novo com os valores finais
        try: _desenhar_curvas(v, d).save(os.path.join(pasta, nome_curvas(v)), "PDF", resolution=200, quality=92); d["curvas"]["nome"] = nome_curvas(v)
        except Exception as e: aviso = ((aviso + " ") if aviso else "") + f"Os gráficos das curvas não foram refeitos ({e})."
    fid = None; retirados = []
    if decisao == "aprovada":
        try: fid, d["desenho_nome"] = subir_desenho(v)
        except Exception as e: aviso = ((aviso + " ") if aviso else "") + f"O desenho não subiu para Desenhos ({e})."
    else:
        try: retirados = tirar_desenhos_anteriores(v, by)
        except Exception as e: aviso = ((aviso + " ") if aviso else "") + f"O desenho da aprovação anterior não saiu de Desenhos ({e})."
    _gravar(vid, status=decisao, concluida_em=_agora(), xlsx=base + ".xlsx", pdf=pdf_nome, aviso=aviso, drawing_file_id=fid, by_user=by or v.get("by_user"), dados=d)
    try: pg = copiar_para_pasta(vid)          # update 23: cópia para a pasta de controle do fornecedor no G:
    except Exception as e: pg = {"erro": f"A cópia para a pasta falhou ({e})."}
    try: pp_ = preparar_par(vid, by)          # item com lados: o outro lado fica pronto para concluir (ajuste 3)
    except Exception: pp_ = None
    out = obter(vid); out["par_preparado"] = pp_; out["desenho_retirado"] = retirados; out["pasta_g"] = pg
    return out

def tirar_desenhos_anteriores(v, by=None):
    """Update 22: reprovar uma revisão tira de Desenhos o desenho que uma revisão ANTERIOR (criada antes) do mesmo item aprovou e mandou para lá — só o
    arquivo de fonte «Validação» ligado a ela. O original continua na pasta da validação; a revisão aprovada guarda quando e por qual revisão saiu."""
    import drawings
    out = []
    for r in q("""SELECT id, coalesce(revisao,0) revisao, drawing_file_id, dados FROM validacoes
                  WHERE coalesce(serie,id)=? AND id<? AND status='aprovada' AND drawing_file_id IS NOT NULL""", (serie(v), v["id"])):
        f = q1("SELECT id, filename FROM drawing_files WHERE id=? AND source='Validação'", (r["drawing_file_id"],))
        if f: drawings.delete_file(f["id"]); out.append(f["filename"])
        d = json.loads(r["dados"] or "{}")
        d["desenho_retirado"] = {"em": _agora(), "por": by or "", "arquivo": f["filename"] if f else None, "pela_revisao": int(v.get("revisao") or 0)}
        with db.session() as c: c.execute("UPDATE validacoes SET drawing_file_id=NULL, dados=? WHERE id=?", (json.dumps(d, ensure_ascii=False), r["id"]))
    return out

def decisao_damping(v, d):
    """Update 22: conclusão da aba DampingForce pelo Ap das linhas Pf e Py (o Ap à mão vale sobre a conta): algum R = reprovada; sem R e com algum A =
    aprovada; sem Ap nenhum (sem valores de damping) = None (o F-008 usa a decisão das medidas)."""
    dm, dman, regra = d.get("damping") or _damping_vazio(), d.get("damping_manual") or {}, _regra_damping(v.get("family"))
    aps = [_manual((dman.get(g) or {}).get("v")) or ap_damping(dm["p"][g], dm["f"][g], regra) for g in ("pf", "py")]
    return "reprovada" if "R" in aps else "aprovada" if "A" in aps else None

VERDE, VERMELHO = "FF00B050", "FFFF0000"
def _cor_conclusao(ws, ok, nok):
    """Update 22: o modelo tem as duas cores no X da conclusão e, na aba de damping, o verde vence até no DISAPPROVED. No arquivo gerado fica só a cor
    certa: verde no APPROVED, vermelho no DISAPPROVED (o modelo em bases_exemplo não muda)."""
    for cf, regras in ws.conditional_formatting._cf_rules.items():
        alvo = str(cf.sqref)
        cor = VERDE if alvo in ok else VERMELHO if alvo in nok else None
        if not cor: continue
        manter = [r for r in regras if r.dxf and r.dxf.fill and r.dxf.fill.bgColor is not None and r.dxf.fill.bgColor.rgb == cor]
        if manter: regras[:] = manter

def _recortar(img, r):
    """Recorte [x, y, w, h] em fração (a tabela de damping do desenho); sem recorte, a imagem inteira."""
    if not r: return img
    W, H = img.size
    return img.crop((round(r[0] * W), round(r[1] * H), round((r[0] + r[2]) * W), round((r[1] + r[3]) * H)))

# ---------- update 34 · Q7: gráficos de comparação das curvas (Pf e Py) num PDF que vai para o G: com o F-008 ----------
def faixa_damping(c, i, regra):
    """Faixa de tolerância da velocidade i para o valor PERFECT c (a mesma conta do Ap e da curva da tela: faixaDamp em telas/validacao.js)."""
    if not c: return None, None
    if regra == "faixa":
        t = _TOL_DAMP[i]; return (c * (1 - t) + 30, c * (1 + t) - 30) if c < 1000 else (c * (1 - t), c * (1 + t))
    e = abs(c * _TOL_REL[i]) + (0.03 if i == 0 else 0); return c - e, c + e

def nome_curvas(v):
    """«Curvas - <CÓD> - <FORNECEDOR> - <CÓD FORNECEDOR> - REV.rr.pdf»: o nome do F-008 sem o «F-008 - Validation Test - Rev.00»."""
    return "Curvas - " + nome_f008(v).split(" - Rev.00 - ", 1)[1] + ".pdf"

def _desenhar_curvas(v, d):
    """A4 deitada (200 dpi): cabeçalho, um gráfico por curva (faixa de tolerância, linha PERFECT, pontos do fornecedor verdes dentro e vermelhos fora)
    e a tabela dos valores embaixo de cada um."""
    from PIL import Image, ImageDraw
    W, H = 2339, 1654; im = Image.new("RGB", (W, H), "white"); dr = ImageDraw.Draw(im)
    NAVY, AZUL, BANDA, VERDE, VERM, CINZA, GRADE, TX = (32, 45, 86), (58, 87, 163), (221, 228, 245), (14, 159, 110), (214, 46, 61), (90, 99, 120), (230, 234, 241), (27, 34, 56)
    fb, f, fp, fs = _fonte(44), _fonte(30, False), _fonte(26, False), _fonte(28)
    M = 90; regra = _regra_damping(v.get("family")); dm = d.get("damping") or _damping_vazio(); dman = d.get("damping_manual") or {}
    REF = "Encontrado" if v.get("kind") == "des" else "PERFECT"          # update 37 · Q2
    dr.text((M, 70), "PERFECT · Curvas de damping force", font=fb, fill=NAVY)
    cab = " · ".join(x for x in (v["code"], v.get("supplier") or "", v.get("supplier_code") or "", f"REV.{int(v.get('revisao') or 0):02d}", (v.get("family") or "").title()) if x)
    dr.text((W - M, 80), cab, font=fs, fill=TX, anchor="ra"); dr.line((M, 140, W - M, 140), fill=NAVY, width=5)
    gw = (W - 2 * M - 80) // 2
    for k, g in enumerate(("pf", "py")):
        x0 = M + k * (gw + 80); y0, gh = 190, 900
        p = [num(x) for x in dm["p"][g]]; fo = [num(x) for x in dm["f"][g]]
        fx = [faixa_damping(c, i, regra) for i, c in enumerate(p)]
        vals = [x for x in p + fo if x is not None] + [x for a in fx for x in a if x is not None]
        lo, hi = min([0.0] + vals), max(vals or [1.0]) * 1.08 or 1.0
        ax0, ax1, ay0, ay1 = x0 + 110, x0 + gw - 20, y0 + gh - 60, y0 + 120
        X = lambda i: ax0 + (ax1 - ax0) * VELOCIDADES[i] / 0.8
        Y = lambda val: ay0 - (ay0 - ay1) * (val - lo) / ((hi - lo) or 1)
        apv = _manual((dman.get(g) or {}).get("v")) or ap_damping(dm["p"][g], dm["f"][g], regra)
        dr.text((x0, y0), "Pf" if g == "pf" else "Py", font=fb, fill=TX)
        if apv: dr.text((x0 + gw, y0 + 6), "Aprovada (A)" if apv == "A" else "Reprovada (R)", font=fs, fill=VERDE if apv == "A" else VERM, anchor="ra")
        for t in range(6):          # grade e eixo y
            val = lo + (hi - lo) * t / 5; yy = Y(val); dr.line((ax0, yy, ax1, yy), fill=GRADE, width=2)
            dr.text((ax0 - 14, yy), f"{val:,.0f}".replace(",", "."), font=fp, fill=CINZA, anchor="rm")
        for i, vel in enumerate(VELOCIDADES): dr.text((X(i), ay0 + 16), f"{vel:g}".replace(".", ","), font=fp, fill=CINZA, anchor="ma")
        dr.text(((ax0 + ax1) / 2, ay0 + 52), "velocidade (m/s)", font=fp, fill=CINZA, anchor="ma"); dr.text((x0, ay1 - 46), "força (N)", font=fp, fill=CINZA)
        ok = [i for i in range(5) if fx[i][0] is not None]
        if len(ok) > 1:          # faixa de tolerância e linha PERFECT
            dr.polygon([(X(i), Y(fx[i][1])) for i in ok] + [(X(i), Y(fx[i][0])) for i in reversed(ok)], fill=BANDA)
            dr.line([(X(i), Y(p[i])) for i in ok], fill=AZUL, width=6, joint="curve")
        fv = [i for i in range(5) if fo[i] is not None]
        if len(fv) > 1: dr.line([(X(i), Y(fo[i])) for i in fv], fill=CINZA, width=3)
        for i in fv:
            dentro = fx[i][0] is None or fx[i][0] <= fo[i] <= fx[i][1]; r = 15
            dr.ellipse((X(i) - r, Y(fo[i]) - r, X(i) + r, Y(fo[i]) + r), fill=VERDE if dentro else VERM, outline="white", width=4)
        ty, cw = y0 + gh + 30, (gw - 230) / 5          # tabela
        lin = [("m/s", [f"{x:g}".replace(".", ",") for x in VELOCIDADES]), (REF, [_fmt(x) for x in p]),
               ("Mín.", [_fmt(a) for a, _b in fx]), ("Máx.", [_fmt(b) for _a, b in fx]), ("Fornecedor", [_fmt(x) for x in fo])]
        for n, (rot, cs) in enumerate(lin):
            yy = ty + n * 52; dr.line((x0, yy + 46, x0 + gw, yy + 46), fill=GRADE, width=2)
            dr.text((x0, yy + 8), rot, font=fs if n in (0, 4) else f, fill=TX)
            for j, c in enumerate(cs):
                cor = TX
                if n == 4 and fo[j] is not None and fx[j][0] is not None: cor = VERDE if fx[j][0] <= fo[j] <= fx[j][1] else VERM
                dr.text((x0 + 230 + cw * (j + 1) - 10, yy + 8), c, font=fs if n == 4 else f, fill=cor, anchor="ra")
    dr.text((M, H - 70), f"Linha azul: {REF} · faixa azul-clara: tolerância · pontos: fornecedor (verde dentro, vermelho fora)", font=fp, fill=CINZA)
    dr.text((W - M, H - 70), "Gerado em " + datetime.date.today().strftime("%d/%m/%Y"), font=fp, fill=CINZA, anchor="ra")
    return im

def _fmt(x): return "–" if x is None else f"{x:,.1f}".replace(",", "X").replace(".", ",").replace("X", ".").removesuffix(",0")

def gerar_curvas(vid, by=None):
    """«Gerar gráficos» (passo 4): grava o PDF das curvas na pasta da validação; concluída e já copiada para o G:, copia de novo (o PDF vai junto)."""
    v = _row(vid); d = v["dados"]; dm = d.get("damping") or _damping_vazio()
    if not any(num(x) for g in ("pf", "py") for x in dm["p"][g]): raise ValueError(f"Preencha os valores {'encontrados' if v['kind'] == 'des' else 'PERFECT'} do damping force antes de gerar os gráficos.")
    nome = nome_curvas(v); _desenhar_curvas(v, d).save(os.path.join(_pasta(vid), nome), "PDF", resolution=200, quality=92)
    ant = (d.get("curvas") or {}).get("nome")
    if ant and ant != nome:
        try: os.remove(os.path.join(_pasta(vid), ant))
        except OSError: pass
    d["curvas"] = {"nome": nome, "em": _agora(), "por": by or ""}; _gravar(vid, dados=d)
    if v["status"] != "andamento" and (d.get("pasta_g") or {}).get("ok"): copiar_para_pasta(vid)
    return obter(vid)

def _montar_f008(modelo, v, d, decisao, pp, pf, xlsx, caixas):
    """Preenche o modelo F-008 da família (Dados, medidas, damping, imagens, X da conclusão) e grava o xlsx."""
    import openpyxl
    from PIL import Image
    wb = openpyxl.load_workbook(modelo); ws, dmp = wb.worksheets[0], wb.worksheets[1]
    _dados_aba(wb, v)
    for i in range(NLINHAS):
        r = LINHA0 + i; l = d["linhas"][i] if i < len(d["linhas"]) else None
        if not l:          # linha do modelo sem medida (p. ex. cota excluída na bancada): sai limpa, sem o nome que o modelo trazia
            for col in (2, 6, 9, 12, 13, 15): ws.cell(r, col).value = None
            continue
        ws.cell(r, 2).value = l["nome"]
        ws.cell(r, 6).value = _valor_excel(l["p"]); ws.cell(r, 9).value = _valor_excel(l["f"])
        tm, tn = str(l.get("tm") or "").strip(), str(l.get("tn") or "").strip()
        if not tm and ap(l) == "R" and (num(l["p"]) is None or num(l["f"]) is None) and not (str(l["p"]).upper().startswith("M") and str(l["f"]).upper().startswith("M")):
            tm = "N"          # texto diferente sem tolerância: a fórmula do modelo daria #VALOR!; «N» na Tol.(+) é a convenção do modelo para reprovar
        ws.cell(r, 12).value = tm.upper() if tm.lower() in ("ok", "n") else _valor_excel(tm)
        ws.cell(r, 13).value = tn.upper() if tn.lower() in ("ok", "n") else _valor_excel(tn)
        ws.cell(r, 15).value = (l.get("melhoria") or "").strip() or None
        if _manual(l.get("ap_manual")): ws.cell(r, 14).value = _manual(l["ap_manual"])          # update 12: decisão à mão no lugar da fórmula do Ap (coluna N)
    dm = d["damping"]; dman = d.get("damping_manual") or {}
    for g, r in (("pf", 11), ("py", 12)):
        for j in range(5):
            dmp.cell(r, 3 + j).value = _valor_excel(dm["p"][g][j]); dmp.cell(r, 8 + j).value = _valor_excel(dm["f"][g][j])
        m = _manual((dman.get(g) or {}).get("v"))
        if m: dmp.cell(r, 13).value = m          # update 12: Ap do damping decidido à mão (coluna M)
    ip = None
    if pp:
        with Image.open(pp) as im: ip = im.convert("RGB"); ip.load()
    rec = d.get("recorte") or {}
    with Image.open(pf) as im: fr = im.convert("RGB"); fr.load()
    ifn = fr if caixas else marcar(pf, d["linhas"], "pf")          # com caixas de texto (Excel), o desenho vai limpo e os números por cima
    if v.get("kind") == "des":          # update 36: como no R-D, o fornecedor numerado embaixo; em cima o projeto PERFECT (sem números) ou a grade das fotos
        fotos = [] if ip is not None else _fotos(v["id"], d)
        if ip is not None: _por_imagem(ws, _sem_margem(ip), "S10:AJ34", centro=True)
        elif fotos: _por_imagem(ws, _grade_fotos(fotos, *_regiao_px(ws, "S10:AJ34")), "S10:AJ34", centro=True)
        _por_imagem(ws, ifn, "A37:R57")
        fd = _arquivo(v["id"], "foto_damping.png"); ifd = None          # aba de damping: a foto do ensaio em cima («picture of OEM/Reference»)
        if fd:
            with Image.open(fd) as im: ifd = im.convert("RGB"); ifd.load()
        pe = d["damping"]["p"]; tab = _tabela_damping(pe) if any(str(x or "").strip() for g in ("pf", "py") for x in pe[g]) else None          # update 37 · Q4
        topo = _lado_a_lado(ifd, tab, *_regiao_px(dmp, "R11:AI25")) if ifd and tab else ifd or tab
        if topo: _por_imagem(dmp, topo, "R11:AI25")
        _por_imagem(dmp, _recortar(fr, rec["pf"]) if rec.get("pf") else ifn, "A28:Q48")          # embaixo, a seleção no desenho do fornecedor
    else:
        _por_imagem(ws, _sem_margem(ip), "S10:AJ34", centro=True); _por_imagem(ws, ifn, "A37:R57")
        _por_imagem(dmp, _recortar(ip, rec.get("pp")), "R11:AI25"); _por_imagem(dmp, _recortar(fr, rec["pf"]) if rec.get("pf") else ifn, "A28:Q48")          # aba de damping: só a tabela, se recortada
    ws["S50" if decisao == "aprovada" else "S52"] = "X"
    dd = decisao_damping(v, d) or decisao          # update 22: a aba de damping conclui pelo Ap do próprio damping; sem damping, pela decisão das medidas
    dmp["R41" if dd == "aprovada" else "R43"] = "X"
    _cor_conclusao(ws, ("S50",), ("S52:T53",)); _cor_conclusao(dmp, ("R41",), ("R43",))
    try:
        from openpyxl.workbook.properties import CalcProperties
        wb.calculation = CalcProperties(fullCalcOnLoad=True)
    except Exception: pass
    wb.save(xlsx)

# Excel do PC: põe os números das medidas como caixas de texto sobre o desenho do fornecedor (aba 1, imagem em A37), grava o xlsx e exporta o PDF das duas abas de teste
PS_PDF = r"""param([string]$x, [string]$p, [string]$m)
$e = New-Object -ComObject Excel.Application
$e.Visible = $false; $e.DisplayAlerts = $false
try {
  $wb = $e.Workbooks.Open($x)
  if ($m -and (Test-Path $m)) {
    $marc = Get-Content $m -Raw -Encoding UTF8 | ConvertFrom-Json
    $ws = $wb.Worksheets.Item(1); $pic = $null
    foreach ($s in $ws.Shapes) { if ($s.TopLeftCell.Row -eq 37 -and $s.TopLeftCell.Column -eq 1) { $pic = $s } }
    if ($pic -ne $null -and $marc.Count -gt 0) {
      $lado = [Math]::Max(8, $pic.Width * 0.013)          # update 14: números menores (antes 13 pt / 2,8 % da largura), para não cobrir as cotas
      foreach ($k in $marc) {
        $w = $lado * ([string]$k.n).Length * 0.55 + $lado * 0.5
        $l = $pic.Left + [double]$k.x * $pic.Width - $w / 2; $t = $pic.Top + [double]$k.y * $pic.Height - $lado - 1
        if ($t -lt $pic.Top) { $t = $pic.Top + [double]$k.y * $pic.Height + 1 }
        $b = $ws.Shapes.AddTextbox(1, $l, $t, $w, $lado); $b.Name = "Medida " + $k.n
        $b.Fill.Visible = 0; $b.Line.Visible = 0          # update 40 · Q11: só o número vermelho, sem forma
        $tf = $b.TextFrame2; $tf.MarginLeft = 0; $tf.MarginRight = 0; $tf.MarginTop = 0; $tf.MarginBottom = 0; $tf.VerticalAnchor = 3; $tf.WordWrap = 0
        $tr = $tf.TextRange; $tr.Text = [string]$k.n; $tr.Font.Bold = 1; $tr.Font.Size = [Math]::Max(6, [Math]::Round($lado * 0.72)); $tr.Font.Fill.ForeColor.RGB = 3877863; $tr.ParagraphFormat.Alignment = 2
      }
    }
    $wb.Save()
  }
  $e.CalculateFull()
  for ($i = $wb.Worksheets.Count; $i -ge 3; $i--) { $wb.Worksheets.Item($i).Visible = 0 }
  $wb.ExportAsFixedFormat(0, $p)
  $wb.Close($false)
} finally { $e.Quit(); [System.Runtime.InteropServices.Marshal]::ReleaseComObject($e) | Out-Null }
"""
def _pdf(xlsx, pdf, marcadores=None):
    """Excel instalado no PC: números como caixas de texto (mexíveis no Excel) e PDF das duas abas de teste (as fórmulas são calculadas pelo próprio Excel)."""
    ps1 = os.path.join(DIR, "_excel_pdf.ps1"); os.makedirs(DIR, exist_ok=True)
    with open(ps1, "w", encoding="utf-8-sig") as fh: fh.write(PS_PDF)
    mj = os.path.splitext(os.path.abspath(xlsx))[0] + "_marcadores.json"
    with open(mj, "w", encoding="utf-8") as fh: json.dump(marcadores or [], fh)
    try:
        r = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1, os.path.abspath(xlsx), os.path.abspath(pdf), mj],
                           capture_output=True, text=True, timeout=240, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    finally:
        try: os.remove(mj)
        except OSError: pass
    if r.returncode != 0 or not os.path.isfile(pdf): raise RuntimeError((r.stderr or r.stdout or "Excel não respondeu").strip().splitlines()[-1][:200])

def pdf_de_imagem(src, dst):
    """Update 34 · Q1: o desenho sai do app sempre em PDF. PDF é copiado como está; imagem vira PDF de uma página no tamanho da imagem, sem margem."""
    if src.lower().endswith(".pdf"): shutil.copy2(src, dst); return
    from PIL import Image
    with Image.open(src) as im: im.convert("RGB").save(dst, "PDF", resolution=200, quality=95, subsampling=0)          # JPEG 4:4:4 alto: traço fino sem borrão

def subir_desenho(v):
    """Desenho do fornecedor aprovado → Desenhos: o original em PDF (`pdf_de_imagem`), nome de `nome_desenho`, ligado ao código, origem do módulo e fonte
    «Validação». Entra como a revisão vigente (uma acima da maior já cadastrada). Devolve (id do arquivo em Desenhos ou None se já estava lá, nome usado)."""
    import drawings, uuid
    orig = next(iter(glob.glob(os.path.join(DIR, str(v["id"]), "fornecedor_original.*"))), None)
    if not orig: raise ValueError("arquivo original do fornecedor não encontrado")
    rev = proxima_rev(v["code"]); nome = nome_desenho(v, ".pdf", rev)
    tmp = os.path.join(drawings.TMP, "val_" + uuid.uuid4().hex); os.makedirs(tmp, exist_ok=True)
    try:
        cp = os.path.join(tmp, drawings._safe(nome)); pdf_de_imagem(orig, cp)
        man = {"kind": "desenho", "files": [{"name": nome, "path": cp, "source": "Validação", "folder": ""}]}
        res = drawings.apply(man, {"0": {"codes": drawings._key(v["code"]), "origin": KINDS[v["kind"]], "rev": str(rev)}})
        it = res["items"][0]
        if it["action"] == "duplicado": return None, nome
        row = q1("SELECT id FROM drawing_files WHERE sha256=? AND source='Validação' ORDER BY id DESC", (it["sha"],))
        return (row["id"] if row else None), nome
    finally: shutil.rmtree(tmp, ignore_errors=True)

def proxima_rev(code):
    """A revisão que Desenhos dá ao próximo desenho do código: a maior já cadastrada + 1 (00 no primeiro)."""
    import drawings
    revs = [f["rev_num"] for f in drawings._rows_for(drawings._key(code)) if f["rev_num"] is not None]
    return max(revs) + 1 if revs else 0

def nome_desenho(v, ext, rev=0):
    """Update 33 · Q1/Q2: «DES|RED - <cód PERFECT> - <fornecedor> - <cód fornecedor> - REV.rr», com a revisão real de Desenhos; sem código do
    fornecedor, esse trecho sai do nome."""
    cf = _seguro(v.get("supplier_code"))
    return (f"{'RED' if v['kind'] == 'rd' else 'DES'} - {_seguro(v['code'])} - {_seguro(v.get('supplier') or 'FORNECEDOR')}"
            f"{' - ' + cf if cf else ''} - REV.{int(rev):02d}{ext}")

# ---------- update 23: pasta de controle do fornecedor no G: ----------
_NUM = re.compile(r"^\s*(\d+)\s*-\s*(.*?)\s*$")          # «81- AMD2442» e «20 - AMD3125»

def _numeradas(p):
    """[(nº, nome da pasta, resto do nome)] das pastas «NN- …» dentro de p."""
    try: nomes = os.listdir(p)
    except OSError: return []
    return [(int(m.group(1)), n, m.group(2)) for n in nomes for m in [_NUM.match(n)] if m and os.path.isdir(os.path.join(p, n))]

def base_rd(f):
    """Pasta onde ficam as pastas numeradas do redesenvolvimento do fornecedor `f` (chave: ZS, EWIN, XGM), ou None. O G: fora do ar levanta OSError."""
    alvo = _chave("ControleRedesenvolvimento" + f)
    ctl = next((os.path.join(G_RAIZ, n) for n in os.listdir(G_RAIZ) if _chave(n) == alvo and os.path.isdir(os.path.join(G_RAIZ, n))), None)
    if not ctl: return None
    # as pastas numeradas ficam na própria pasta de controle (ZS, XGM) ou numa subpasta dela (EWIN: «Controle-redesenvolvimento - EWIN»): vale a que tem mais
    try: subs = [os.path.join(ctl, n) for n in sorted(os.listdir(ctl)) if not _NUM.match(n) and os.path.isdir(os.path.join(ctl, n))]
    except OSError: subs = []
    return max([ctl] + subs, key=lambda p: len(_numeradas(p)))

def pasta_destino(v, decisao=None):
    """Para onde o F-008 vai no G:, sem criar nada. Fornecedor fora de G_FORNECEDORES → {sem_pasta}; pasta de controle que não abre → {erro}.
    Senão {pasta, numero, nova, caminho, trecho}: a pasta mais recente do item, se houver, ou «<maior nº + 1>- <código>»; reprovar acrescenta REPROVA."""
    if v.get("kind") == "des": return _pasta_projeto(v, decisao)
    f = _chave(v.get("supplier"))
    if f not in G_FORNECEDORES: return {"sem_pasta": True, "fornecedor": v.get("supplier") or ""}
    try: base = base_rd(f)
    except OSError: return {"fornecedor": f, "erro": f"A pasta do redesenvolvimento não abriu ({G_RAIZ}). Confira se o G: está conectado."}
    if not base: return {"fornecedor": f, "erro": f"A pasta «ControleRedesenvolvimento - {f}» não existe em {G_RAIZ}."}
    nums, k = _numeradas(base), _chave(v["code"])
    meus = [x for x in nums if x[2].split() and _chave(x[2].split()[0]) == k]
    if meus: n, nome, _ = max(meus); nova = False
    else: n = max([x[0] for x in nums], default=0) + 1; nome = f"{n}- {_seguro(v['code'])}"; nova = True
    cam = os.path.join(base, nome)
    if (decisao or v.get("status")) == "reprovada": cam = os.path.join(cam, "REPROVA")
    trecho = [os.path.basename(G_RAIZ.rstrip("\\/"))] + os.path.relpath(cam, G_RAIZ).split(os.sep)
    return {"fornecedor": f, "pasta": nome, "numero": n, "nova": nova, "caminho": cam, "trecho": trecho}

def _pasta_projeto(v, decisao=None, sub="VALIDAÇÃO"):
    """Update 29 · Q5: DESENVOLVIMENTO → «1 - Projetos e validacoes\\<nº>- <código>\\VALIDAÇÃO», qualquer fornecedor. Reaproveita a pasta do item ou,
    sem ela, a do par LD/LE (o nome da pasta pode trazer os dois códigos); senão, «<maior nº + 1>- <código>». Reprovar acrescenta REPROVA."""
    try: nums = _numeradas(G_DES_RAIZ) if os.path.isdir(G_DES_RAIZ) else None
    except OSError: nums = None
    if nums is None: return {"projeto": True, "erro": f"A pasta dos projetos não abriu ({G_DES_RAIZ}). Confira se o G: está conectado."}
    cods = lambda resto: {_chave(t) for t in re.split(r"[\s,/+&]+", resto) if t}
    pr = par(v["code"]); meus = []
    for k in [_chave(v["code"])] + ([_chave(pr["code"])] if pr else []):
        meus = [x for x in nums if k in cods(x[2])]
        if meus: break
    if meus: n, nome, _ = max(meus); nova = False
    else: n = max([x[0] for x in nums], default=0) + 1; nome = f"{n}- {_seguro(v['code'])}"; nova = True
    cam = os.path.join(G_DES_RAIZ, nome, sub)          # update 40 · Q15: o projeto PERFECT vai em PROJETO
    if (decisao or v.get("status")) == "reprovada": cam = os.path.join(cam, "REPROVA")
    trecho = [os.path.basename(G_DES_RAIZ.rstrip("\\/"))] + os.path.relpath(cam, G_DES_RAIZ).split(os.sep)
    return {"projeto": True, "pasta": nome, "numero": n, "nova": nova, "caminho": cam, "trecho": trecho}

def destino(vid, decisao=None): return pasta_destino(_row(vid), decisao)

def copiar_para_pasta(vid):
    """Copia o F-008 (xlsx e pdf) e, na aprovação, o desenho do fornecedor (com o nome que vai para Desenhos) para a pasta do item no G:. Arquivo de mesmo nome
    é substituído. O resultado fica em dados["pasta_g"]; falha no G: vira «erro» no resultado (a conclusão já está gravada)."""
    v = _row(vid)
    if v["status"] not in ("aprovada", "reprovada"): raise ValueError("Conclua a validação antes de copiar para a pasta.")
    res = {**pasta_destino(v), "em": _agora(), "arquivos": [], "ok": False}
    if not res.get("sem_pasta") and not res.get("erro"):
        arqs = [(os.path.join(DIR, str(vid), v[t]), v[t]) for t in ("xlsx", "pdf") if v.get(t)]
        cv = (v["dados"].get("curvas") or {}).get("nome")
        if cv: arqs.append((os.path.join(DIR, str(vid), cv), cv))          # update 34 · Q7: o PDF das curvas vai junto do F-008
        if v["status"] == "aprovada":          # update 33 · Q1: em DES também (pasta VALIDAÇÃO), com o mesmo nome que foi para Desenhos
            orig = next(iter(glob.glob(os.path.join(DIR, str(vid), "fornecedor_original.*"))), None)
            if orig: arqs.append((orig, v["dados"].get("desenho_nome") or nome_desenho(v, ".pdf", proxima_rev(v["code"]))))
        arqs = [(s, n) for s, n in arqs if os.path.isfile(s)]
        if not arqs: res["erro"] = "Os arquivos do F-008 desta validação não estão no app: nada foi copiado."
        else:
            try:
                os.makedirs(res["caminho"], exist_ok=True)
                for src, nome in arqs:
                    alvo = os.path.join(res["caminho"], nome); novo = not os.path.exists(alvo)
                    if nome.lower().endswith(".pdf"): pdf_de_imagem(src, alvo)          # update 34 · Q1: desenho em imagem vai em PDF (validação antiga com nome .png fica .png)
                    else: shutil.copy2(src, alvo)
                    res["arquivos"].append({"nome": nome, "novo": novo})
                res["ok"] = True
            except OSError as e: res["erro"] = f"Não deu para gravar em {res['caminho']} ({e.strerror or e})."
    d = v["dados"]; d["pasta_g"] = res; _gravar(vid, dados=d)
    return res

def abrir_pasta(vid):
    """Abre no Explorer a pasta do G: para onde a validação copiou os arquivos (só dentro de G_RAIZ)."""
    v = _row(vid); cam = (v["dados"].get("pasta_g") or {}).get("caminho"); raiz = G_DES_RAIZ if v["kind"] == "des" else G_RAIZ
    if not cam or not os.path.isdir(cam): raise ValueError("A pasta não foi encontrada. Use «Copiar para a pasta» de novo.")
    if not os.path.normcase(os.path.abspath(cam)).startswith(os.path.normcase(os.path.abspath(raiz)) + os.sep): raise ValueError("Pasta fora da pasta de controle.")
    os.startfile(cam)

def desenho_renomeado(vid):
    """Update 39 · Q4/Q7: o desenho do fornecedor em PDF, com o nome padrão (a revisão que Desenhos vai dar; concluída: o nome usado na aprovação).
    PNG/JPG vira PDF aqui (`pdf_de_imagem`); o original fica como chegou."""
    v = _row(vid)
    orig = next(iter(glob.glob(os.path.join(DIR, str(int(vid)), "fornecedor_original.*"))), None)
    if not orig: return None, None
    nome = (v["status"] != "andamento" and v["dados"].get("desenho_nome")) or nome_desenho(v, ".pdf", proxima_rev(v["code"]))
    if not nome.lower().endswith(".pdf"): nome = os.path.splitext(nome)[0] + ".pdf"
    dst = os.path.join(_pasta(vid), "_desenho_renomeado.pdf"); pdf_de_imagem(orig, dst)
    return dst, nome

def arquivo_gerado(vid, tipo):
    if tipo == "desenho": return desenho_renomeado(vid)
    v = _row(vid); nome =v.get(tipo) if tipo in ("xlsx", "pdf") else (v["dados"].get("curvas") or {}).get("nome") if tipo == "curvas" else None
    p = _arquivo(vid, nome) if nome else None
    return (p, nome) if p else (None, None)

def serie(v): return v.get("serie") or v["id"]

def nova(vid, by=None):
    """«Nova revisão» (etapa 24, no lugar de duplicar): a mesma validação ganha Rev.01, Rev.02… Começa com tudo da revisão anterior — desenhos (com a
    máscara e os recortes), medidas, conferência, posições, damping, fornecedor e família — e você troca o que mudou. As anteriores ficam com os arquivos."""
    import copy
    v = _row(vid)
    if v["status"] == "andamento": return vid
    s = serie(v)
    ja = q1("SELECT id FROM validacoes WHERE coalesce(serie,id)=? AND status='andamento'", (s,))
    if ja: return ja["id"]
    ult = q1("SELECT MAX(coalesce(revisao,0)) r FROM validacoes WHERE coalesce(serie,id)=?", (s,))["r"] or 0
    d = copy.deepcopy(v["dados"])
    if v["kind"] == "des" and d.get("damping_ordem") != "encontrado":          # update 37 · Q5: DES concluída antes do ajuste tinha o damping ao contrário
        dm = d.get("damping") or _damping_vazio(); d["damping"] = {"p": dm.get("f") or _damping_vazio()["f"], "f": dm.get("p") or _damping_vazio()["p"]}; d["damping_ordem"] = "encontrado"
    d.pop("origem_par", None); d.pop("pasta_g", None); d.pop("desenho_nome", None); d.pop("curvas", None); d["revisao_de"] = {"id": vid, "revisao": int(v.get("revisao") or 0), "status": v["status"]}
    with db.session() as c:
        nid = c.execute("""INSERT INTO validacoes(kind,code,supplier,supplier_code,family,received_at,dados,perfect_name,supplier_name,by_user,revisao,serie)
                           VALUES(?,?,?,?,?,?,?,?,?,?,?,?)""",
                        (v["kind"], v["code"], v["supplier"], v["supplier_code"], v["family"], datetime.date.today().isoformat(), json.dumps(d, ensure_ascii=False),
                         v["perfect_name"], v["supplier_name"], by, ult + 1, s)).lastrowid
    _pasta_limpa(nid)
    origem = os.path.join(DIR, str(int(vid)))
    if os.path.isdir(origem):          # desenhos da revisão anterior (sem o F-008 gerado nem as versões leves)
        destino = _pasta(nid)
        for f in os.listdir(origem):
            if f.endswith((".xlsx", ".pdf")) and not f.startswith(("perfect_original", "fornecedor_original")): continue
            if f.endswith("_tela.jpg"): continue
            shutil.copy2(os.path.join(origem, f), os.path.join(destino, f))
    return nid

def revisoes(v):
    """Todas as revisões da mesma validação, da mais nova para a mais velha."""
    return [dict(r) for r in q("""SELECT id, coalesce(revisao,0) revisao, status, xlsx, pdf, concluida_em, updated_at FROM validacoes
                                  WHERE coalesce(serie,id)=? ORDER BY coalesce(revisao,0) DESC, id DESC""", (serie(v),))]

def preparar_par(vid, by=None):
    """Ao concluir um lado de um item com lados (LD × LE da planilha Lados), deixa a validação do outro lado pronta: família, mola, medidas (valores,
    tolerâncias, melhorias, conferência e posições dos números), damping e fornecedor; o desenho PERFECT vem do vigente do par em Desenhos (se houver).
    Faltam o desenho do fornecedor do par (o código do fornecedor sai do nome do arquivo) e concluir — com a mesma decisão, que fica guardada em
    `origem_par`. Validação do par já com medidas digitadas não é sobrescrita."""
    import copy, drawings
    v = _row(vid); pr = par(v["code"])
    if not pr: return None
    # sem duplicar (próximo update): par que já tem validação concluída (e nenhuma em andamento) fica como está — só o aviso
    feita = q1("SELECT id, status, concluida_em, coalesce(revisao,0) revisao FROM validacoes WHERE kind=? AND upper(code)=? ORDER BY coalesce(revisao,0) DESC, id DESC", (v["kind"], pr["code"]))
    if feita and feita["status"] != "andamento":
        return {"id": feita["id"], "code": pr["code"], "lado": LADO_CURTO[pr["side"]], "ja": {"status": feita["status"], "em": feita["concluida_em"], "revisao": feita["revisao"]}}
    try: pid = criar(v["kind"], pr["code"], by)
    except ValueError: return None
    w = _row(pid)
    if w["status"] != "andamento": return None
    usadas = [l for l in w["dados"]["linhas"] if str(l.get("f") or "").strip()]
    if not usadas:
        d = w["dados"]
        d.update(linhas=copy.deepcopy(v["dados"]["linhas"]), damping=copy.deepcopy(v["dados"]["damping"]), mola=v["dados"].get("mola", False))
        for l in d["linhas"]: l.pop("fonte_p", None); l["obs"] = ""
        d["origem_par"] = {"id": vid, "code": v["code"], "lado": LADO_CURTO.get(pr["meu_lado"]), "decisao": v["status"], "em": _agora()}
        campos = {"dados": d, "family": v["family"], "supplier": v["supplier"], "received_at": v["received_at"]}
        if not _arquivo(pid, "perfect.png"):          # PERFECT do par: o desenho vigente dele em Desenhos (PDF ou imagem)
            try:
                det = drawings.detail(pr["code"]) or {}
                f = next((x for x in det.get("current", []) if (x.get("ext") or "").lower() in (".pdf", ".png", ".jpg", ".jpeg", ".bmp", ".webp")), None)
                fp = drawings.file_path(f["id"])[1] if f else None
                if fp:
                    pasta = _pasta(pid); ext = os.path.splitext(fp)[1].lower(); orig = os.path.join(pasta, "perfect_original" + ext); shutil.copy2(fp, orig)
                    _png_de(orig, ext).save(os.path.join(pasta, "perfect.png"), optimize=True); campos["perfect_name"] = f["filename"]
            except Exception: pass
        _gravar(pid, **campos)
    return {"id": pid, "code": pr["code"], "lado": LADO_CURTO[pr["side"]], "perfect": bool(_arquivo(pid, "perfect.png"))}

def excluir(vid):
    """Exclui a validação (qualquer situação) com os arquivos dela (desenhos, xlsx, pdf). O desenho já enviado para Desenhos fica lá.
    Se era a Rev.00 de uma série com outras revisões, a seguinte passa a ser a referência da série. Devolve {drawing_file_id} para o aviso."""
    v = _row(vid); s = serie(v)
    with db.session() as c:
        c.execute("DELETE FROM validacoes WHERE id=?", (vid,))
        if s == vid:          # a série perdeu a Rev.00: as outras revisões passam a apontar para a mais antiga que sobrou
            r = c.execute("SELECT MIN(id) FROM validacoes WHERE serie=?", (vid,)).fetchone()[0]
            if r: c.execute("UPDATE validacoes SET serie=? WHERE serie=?", (r, vid)); c.execute("UPDATE validacoes SET serie=NULL WHERE id=?", (r,))
    shutil.rmtree(os.path.join(DIR, str(int(vid))), ignore_errors=True)
    return {"drawing_file_id": v.get("drawing_file_id")}

# ---------------- listas ----------------
PEND_FLAGS = ("pend_validacao", "val_reprovada", "pend_desenho_forn")

_cache_pend = {}
def pendentes_rd(kind):
    """Itens do servidor que pedem validação de desenho (em andamento): pendente validação, validação reprovada, pendente desenho do fornecedor.
    Guardado até o banco mudar ou o dia virar (≈ 0,5–0,9 s na cópia; antes rodava a cada abertura do Redesenvolvimento e da tela Validação)."""
    import rd as R
    k = (db.versao(), datetime.date.today(), db.DB_PATH)
    if kind in _cache_pend and _cache_pend[kind][0] == k: return _cache_pend[kind][1]
    sug = KINDS[kind]; out = {}
    for fl in PEND_FLAGS:
        for r in R.items(sug, {"flag": fl, "status": "andamento", "all": 1, "sem_cancel": 1})["rows"]:
            out.setdefault(r["code"].upper(), {**r, "flags": []})["flags"].append(fl)
    _cache_pend[kind] = (k, out)
    return out

def _local_por_codigo(kind):
    out = {}
    for v in q("SELECT id,code,status,supplier,supplier_code,family,dados,updated_at FROM validacoes WHERE kind=? ORDER BY id", (kind,)):
        out[v["code"].upper()] = v          # a mais recente fica
    return out

def _conta(dados):
    try: ls = json.loads(dados or "{}").get("linhas") or []
    except ValueError: ls = []
    us = [l for l in ls if str(l.get("p") or "").strip() or str(l.get("f") or "").strip()]
    return {"linhas": len(us), "conferidas": sum(1 for l in us if l.get("conferida")), "A": sum(1 for l in us if ap(l) == "A"), "R": sum(1 for l in us if ap(l) == "R")}

def aba(kind, f):
    """Aba «Validar itens» do R-D (próximo update, 26/11/2026): TODOS os itens em andamento, os pendentes no servidor primeiro (validação, reprovada,
    desenho do fornecedor) e, logo depois, o par LD/LE de cada pendente (`par_de`), mesmo sem pendência própria. `ver=pendentes` mostra só os
    pendentes e os pares deles; a busca procura em todos. Cada linha leva a situação da validação no app."""
    import rd as R
    kind = kind if kind in KINDS else "rd"; loc = _local_por_codigo(kind); pend = pendentes_rd(kind)
    filtro = {"status": "andamento", "all": 1, "sem_cancel": 1, **({"q": f["q"]} if (f.get("q") or "").strip() else {})}
    todos = {r["code"].upper(): {**r, "flags": pend.get(r["code"].upper(), {}).get("flags", [])} for r in R.items(KINDS[kind], filtro)["rows"]}
    tudo = todos if filtro.get("q") is None else {r["code"].upper(): r for r in R.items(KINDS[kind], {"status": "andamento", "all": 1, "sem_cancel": 1})["rows"]}
    par_de = {}
    with db.session() as con:                        # uma conexão só para todos os pares (update 50): abrir uma por consulta levava 5 a 8 s
        for k in pend:                               # o par de quem está pendente entra junto (o servidor às vezes marca só um lado)
            pr = par(k, con)
            if pr and pr["code"] not in pend and pr["code"] in tudo: par_de.setdefault(pr["code"], k)
    if f.get("ver") == "pendentes" and not filtro.get("q"): rows = {k: r for k, r in todos.items() if k in pend or k in par_de}
    else: rows = todos
    out = []
    for k, r in rows.items():
        v = loc.get(k)
        out.append({"code": r["code"], "description": r.get("description"), "vehicles": r.get("vehicles"), "suppliers": r.get("suppliers"), "flags": r.get("flags") or [],
                    "par_de": par_de.get(k), "subs": [s for s in (r.get("subs") or []) if s["k"] in ("validacao", "desenho")],
                    "validacao": {"id": v["id"], "status": v["status"], "status_label": STATUS[v["status"]], **_conta(v["dados"])} if v else None})
    out.sort(key=lambda x: (_grupo(x), x["validacao"] is not None and x["validacao"]["status"] != "andamento", x["code"]))
    return {"total": len(out), "pendentes": len(pend), "pares": len(par_de), "em_andamento": len(tudo),
            "counts": {"pendentes": len(pend) + len(par_de), "todos": len(tudo)}, "rows": out}

def _grupo(x):
    """Ordem dos pendentes: validação, reprovada, desenho do fornecedor, o par LD/LE deles, o resto."""
    return min([PEND_FLAGS.index(fl) for fl in x["flags"]] or [5 if x["par_de"] else 9])

def pendentes(f):
    """«Pendentes» da tela Validação (update 50): os itens de DES e de R-D que o servidor pede para validar e ainda sem validação no app, mais o par LD/LE deles.
    Com busca, procura em TODOS os itens em andamento (dá para começar a validação de qualquer um), com ou sem validação no app."""
    kinds = [f["kind"]] if f.get("kind") in KINDS else ["des", "rd"]; busca = (f.get("q") or "").strip()
    rows = [{**r, "kind": k} for k in kinds for r in aba(k, {"q": busca, "ver": "pendentes"})["rows"] if busca or not r["validacao"]]
    rows.sort(key=lambda x: (_grupo(x), x["code"]))
    return {"total": len(rows), "itens": sum(1 for r in rows if r["flags"]), "pares": sum(1 for r in rows if r["par_de"]), "rows": rows}

def listagem(f, com_familias=True):
    """Tela «Validação»: as validações com os contadores da faixa (pendentes = pedidas pelo servidor e ainda sem validação no app) e os filtros.
    `com_familias=False` pula a leitura dos modelos F-008 (a tela Hoje só precisa das linhas e das contas)."""
    w, p = ["1=1"], []
    if f.get("kind") in KINDS: w.append("v.kind=?"); p.append(f["kind"])
    if f.get("supplier"): w.append("upper(coalesce(v.supplier,''))=upper(?)"); p.append(f["supplier"])
    if f.get("family"): w.append("v.family=?"); p.append(f["family"].upper())
    for i, t in enumerate((f.get("q") or "").split()):
        w.append("(upper(v.code) LIKE ? OR upper(coalesce(v.supplier,'')) LIKE ? OR upper(coalesce(v.supplier_code,'')) LIKE ?)"); p += [f"%{t.upper()}%"] * 3
    base, vistos = [], {}
    for v in q(f"SELECT v.* FROM validacoes v WHERE {' AND '.join(w)} ORDER BY coalesce(v.revisao,0) DESC, v.id DESC", p):          # uma linha por validação: a revisão mais nova
        s = serie(v)
        if s in vistos: vistos[s] += 1; continue
        vistos[s] = 1; base.append(v)
    for v in base: v["n_revisoes"] = vistos[serie(v)]
    base.sort(key=lambda v: (v["updated_at"] or "", v["id"]), reverse=True)
    cont = {k: sum(1 for v in base if v["status"] == k) for k in STATUS}
    st = f.get("status") if f.get("status") in STATUS else ""
    rows = [v for v in base if not st or v["status"] == st]
    desc = {}
    for r in q("SELECT upper(perfect_code) c, description d FROM products"): desc[r["c"]] = r["d"]
    for r in q("SELECT upper(code) c, MAX(description) d FROM rd_projects GROUP BY upper(code)"): desc.setdefault(r["c"], r["d"])
    out = [{"id": v["id"], "kind": v["kind"], "kind_label": KINDS[v["kind"]], "code": v["code"], "description": desc.get(v["code"].upper()), "supplier": v["supplier"], "supplier_code": v["supplier_code"],
            "family": v["family"], "status": v["status"], "status_label": STATUS[v["status"]], "updated_at": v["updated_at"], "concluida_em": v["concluida_em"], "xlsx": bool(v["xlsx"]), "pdf": bool(v["pdf"]),
            "revisao": int(v.get("revisao") or 0), "n_revisoes": v["n_revisoes"], "drawing_file_id": v["drawing_file_id"], **{"conta": _conta(v["dados"])}} for v in rows]
    por_tipo = {}
    for kd in KINDS:
        try:
            loc = _local_por_codigo(kd); por_tipo[kd] = sum(1 for k in pendentes_rd(kd) if k not in loc)
        except Exception: por_tipo[kd] = 0
    pend = por_tipo.get(f["kind"]) if f.get("kind") in KINDS else sum(por_tipo.values())
    return {"total": len(out), "rows": out, "counts": {**cont, "pendentes": pend, "pendentes_rd": por_tipo["rd"], "pendentes_des": por_tipo["des"]},
            "suppliers": sorted({v["supplier"] for v in q("SELECT DISTINCT supplier FROM validacoes WHERE supplier IS NOT NULL")}), "familias": [{"v": x["v"], "l": x["l"]} for x in familias()] if com_familias else []}
