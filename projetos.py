"""Update 40: Projeto PERFECT (Desenhos › Projeto PERFECT). Bancada em 4 passos: item e dados → desenho e família (com o editor do desenho) → medidas no
desenho (números vermelhos, sem forma) → fotos da amostra e gerar. Gera o xlsx do modelo «PROJECT - PERFECT CODE - PERFECT - REV.01» (bases_exemplo\\PROJETO)
e o pdf pelo Excel do PC, na pasta PROJETO do item no G:, entra em Desenhos como o Projeto PERFECT vigente e vira o anexo PERFECT da validação DES em andamento.
Medidas = a lista do F-008 da família (validacao.familias), na mesma ordem; Semi-estrutural pode ter prato. Update 41: o editor de tela cheia salva o desenho
editado como PNG (o enviado fica guardado) e o damping force (foto do ensaio e valores encontrados) vai para a validação DES em andamento. Update 43: a folha
como a do AMD0219 ajustado à mão (tabela do damping no canto do desenho, foto do ensaio em GENERAL NOTES, fotos soltas, uma página só), até 30 fotos, e a
ficha do projeto (ficha(), só leitura). Update 48: o projeto nasce do pedido de amostra que chegou (projetar) e, ao ser gerado, leva o pedido para «Projeto
finalizado». Regras: REGRAS_DE_NEGOCIO.md §19."""
import datetime, glob, io, json, os, re, shutil, subprocess, uuid
import database as db
import validacao as val
from queries import q, q1

DIR = os.path.join(db.DATA_DIR, "projetos")          # ao lado do banco (cópia de teste ≠ pasta real)
MODELOS = os.path.join(db.BASE, "bases_exemplo", "PROJETO")
MAX_FOTOS, POR_FILEIRA = 30, 16          # update 43 · Q3: até 16 numa fileira; de 17 a 30, em duas
NMED = 35               # linhas 4 a 38 da tabela «Technical Information» do modelo
ORIGENS = ("PERFECT", "OEM")          # update 42 · Q2: mais as marcas do cross (origens())
STATUS = {"rascunho": "Rascunho", "gerado": "Gerado"}
RESPONSAVEL = "ITALO CUELLAS"
SISTEMAS = ("GAS", "OIL")
REGIAO_DESENHO, REGIAO_FOTOS = "I3:AD34", "A41:AK57"
REGIAO_DAMPING, REGIAO_ENSAIO, REGIAO_SEM_TAB = "V25:AD32", "A25:H37", "I3:AD24"          # update 43 · Q1: tabela no canto do desenho, foto do ensaio nas notas e o desenho quando a tabela o cobriria

def _agora(): return datetime.datetime.now().isoformat(timespec="seconds")
def _pasta(pid): p = os.path.join(DIR, str(int(pid))); os.makedirs(p, exist_ok=True); return p
def _arquivo(pid, nome):
    p = os.path.join(DIR, str(int(pid)), nome)
    return p if os.path.isfile(p) else None

def modelo():
    return next(iter(sorted(glob.glob(os.path.join(MODELOS, "PROJECT*.xlsx")))), None)

# ---------------- medidas da família ----------------
def _linhas(fam, prato=False, antigas=None, so_as_que_tem=False):
    """Q2/Q9: as medidas do F-008 da família, na ordem; com prato (só Semi-estrutural), SPRING SEAT LENGTH e SPRING SEAT DIAMETER logo depois do Body Length.
    Valor e posição de uma medida de mesmo nome ficam; as linhas acrescentadas à mão (extra) vão para o fim.
    so_as_que_tem (ligar ou desligar o prato na mesma família): a medida que foi excluída do projeto não volta."""
    antigas = antigas or []; por = {(l.get("nome") or "").strip().upper(): l for l in antigas if l.get("nome")}
    nomes = list(val._medidas(fam))
    if so_as_que_tem: nomes = [n for n in nomes if n.strip().upper() in por]
    if prato and (fam or "").upper() == val.FAM_PRATO:
        pos = next((i + 1 for i, n in enumerate(nomes) if n.upper() == "BODY LENGTH"), len(nomes))
        nomes = nomes[:pos] + list(val.PRATO) + nomes[pos:]
    out = []
    for n in nomes:
        a = por.pop(n.strip().upper(), None) or {}
        out.append({"nome": n, "valor": a.get("valor", ""), "pos": a.get("pos"), "prato": n in val.PRATO, "extra": False})
    out += [dict(l) for l in antigas if l.get("extra") and (l.get("nome") or "").strip().upper() in por]
    out = out[:NMED]
    for i, l in enumerate(out, 1): l["n"] = i
    return out

def _desc_en(t):
    """«AMORTECEDOR DIANT. LE» → «FRONT LH» (o modelo é em inglês; pedido antigo de amostra já vem como «Front Left»)."""
    d = (t or "").upper(); eixo = "FRONT" if re.search(r"DIANT|\bFRONT\b", d) else "REAR" if re.search(r"TRAS|\bREAR\b", d) else ""
    lado = "RH/LH" if re.search(r"LD\s*/\s*LE|LE\s*/\s*LD|RH\s*/\s*LH", d) else "RH" if re.search(r"\b(LD|RIGHT|RH)\b", d) else "LH" if re.search(r"\b(LE|LEFT|LH)\b", d) else ""
    return " ".join(x for x in (eixo, lado) if x)

def _cab(code):
    """Q4: o cabeçalho que vem do Desenvolvimento (editável na bancada)."""
    rows = q("SELECT make, vehicle, application_text, description, year_from, year_to FROM rd_projects WHERE upper(code)=upper(?) ORDER BY id", (code,))
    junta = lambda k: ", ".join(dict.fromkeys(str(r[k]).strip() for r in rows if r[k]))
    anos = sorted({y for r in rows for y in (r["year_from"], r["year_to"]) if y})
    return {"responsavel": RESPONSAVEL, "vehicle": junta("make"), "model": junta("vehicle"), "application": junta("application_text") or "-",
            "description": _desc_en(next((r["description"] for r in rows if r["description"]), "")), "ano_de": str(anos[0]) if anos else "", "ano_ate": str(anos[-1]) if anos else "",
            "notas": "", "peso": "", "sistema": "GAS"}

# ---------------- da amostra comprada (update 48) ----------------
_POSICAO, _ANOS = re.compile(r"\bDIANT|\bTRAS|\bFRONT\b|\bREAR\b|\bL[DE]\b", re.I), re.compile(r"((?:19|20)\d\d)\s*(?:/|-|\.{2,})\s*((?:19|20)\d\d)")
def _cab_do_pedido(o):
    """O cabeçalho tirado do pedido de amostra: «MONTADORA - VEÍCULO - VERSÃO - EIXO LADO - ANOS» e o peso líquido."""
    segs = [" ".join(x.split()) for x in re.split(r"\s*-\s+", o["application"] or "") if x.strip()]; anos = next((sorted(m.groups()) for m in map(_ANOS.fullmatch, segs) if m), ["", ""])
    nomes = [x.upper() for x in segs if not _ANOS.fullmatch(x) and not _POSICAO.search(x)]; desc = _desc_en(" ".join(x for x in segs if _POSICAO.search(x)))
    lado = {"direito": "RH", "esquerdo": "LH", "ambos": "RH/LH"}.get(o["side"])
    if desc in ("FRONT", "REAR") and lado: desc += " " + lado
    kg = o["net_weight"]
    return {"vehicle": (nomes + [""])[0], "model": (nomes + ["", ""])[1], "application": ", ".join(nomes[2:]), "description": desc, "ano_de": anos[0], "ano_ate": anos[1], "peso": f"{kg:g}".replace(".", ",") if kg else ""}

def _referencia_da_amostra(code, amostra):
    """(origem, código de referência) pelo código da amostra: o cross do item diz a marca («GP33475» = COFAP); senão a que vem entre parênteses («GB48337 (COFAP)»);
    sem nenhuma das duas, a origem continua PERFECT e a pessoa escolhe. «-» não é código, e o lado no fim («GP33384 (DIR)») sai."""
    import concorrentes as K
    t, marca = re.sub(r"\s*(\((DIR|ESQ)\.?\)|\b(DIR|ESQ)\.?)$", "", (amostra or "").strip().upper()), None
    if not K.ref_key(t): return "PERFECT", None
    item = origens(code)["item"]; m = re.fullmatch(r"(.+?)\s*\(([^)]+)\)", t); b = K.nome(m[2]) if m else None
    if b and (b in ORIGENS or b in marcas() or b in {i["marca"] for i in item}): t, marca = m[1], b
    k = K.ref_key(t); item = [i for i in item if marca in (None, i["marca"])]
    x = next((i for i in item if K.ref_key(i["codigo"]) == k), None)
    if x: return x["marca"], x["codigo"]
    x = next((i for i in item if k in map(K.ref_key, re.split(r"[/;,]", i["codigo"]))), None)          # um OEM com vários códigos no mesmo campo
    return (x["marca"] if x else marca or "PERFECT"), t[:60]

def _pedido(code):
    """O pedido de amostra do código que já foi comprado; o que está em «Chegou» vem primeiro."""
    return q1("SELECT * FROM sample_orders WHERE upper(trim(perfect_code))=? AND archived_at IS NULL AND stage<>'cotacao' ORDER BY stage='chegou' DESC, id DESC", (code,))

def _completar(cab, dig, o):
    """Põe no cabeçalho o que o pedido tem, só nos campos vazios e que ninguém digitou."""
    novo = {k: v for k, v in _cab_do_pedido(o).items() if v and not dig.get(k) and cab.get(k) in (None, "", "-")}
    cab.update(novo); return bool(novo)

def _por_codigo():
    """{CÓDIGO: o projeto de maior revisão do app}."""
    return {r["code"].strip().upper(): r for r in q("SELECT id, code, status, revisao FROM projetos ORDER BY revisao, id")}

def nos_pedidos(rows):
    """Põe em cada pedido de amostra o projeto do código (id, status, revisao), para a etiqueta do cartão."""
    ps = _por_codigo()
    for r in rows: r["projeto"] = ps.get((r["perfect_code"] or "").strip().upper())

def projetar(ids, by=None):
    """«Projetar agora» dos pedidos em «Chegou»: o código com projeto usa o que tem (no rascunho, completa os campos vazios); sem projeto, cria o rascunho com os dados do pedido.
    A revisão nova de um projeto já gerado continua sendo decisão de quem usa."""
    try: ids = list(dict.fromkeys(int(x) for x in ids or []))
    except (TypeError, ValueError): raise ValueError("Pedido inválido.")
    ped = q(f"SELECT * FROM sample_orders WHERE stage='chegou' AND archived_at IS NULL AND id IN ({','.join('?' * len(ids))})", ids) if ids else []
    if not ped or len(ped) != len(ids): raise ValueError("Escolha pedidos que estão em «Chegou». Atualize a tela.")
    if any(not (o["perfect_code"] or "").strip() for o in ped): raise ValueError("Ponha o código PERFECT no pedido antes de projetar.")
    ps, out = _por_codigo(), {}
    for o in ped:
        code = o["perfect_code"].strip().upper(); p = ps.get(code)
        if code in out: continue
        if not p: out[code] = {"id": criar(code, by), "code": code, "status": "rascunho", "novo": True}; continue
        out[code] = {"id": p["id"], "code": code, "status": p["status"], "novo": False}
        if p["status"] == "rascunho":
            r = _row(p["id"]); d = r["dados"]; mudou = {"dados": d} if _completar(d["cab"], d.get("cab_dig") or {}, o) else {}
            if not r["referencia"] and r["origem"] == "PERFECT":
                org, ref = _referencia_da_amostra(code, o["sample_code"])
                if ref: mudou.update(origem=org, referencia=ref)
            if mudou: _gravar(p["id"], **mudou)
    return list(out.values())

def _familia_sugerida(code):
    fams = {x["v"] for x in val.familias()}
    for f in ((q1("SELECT family FROM validacoes WHERE upper(code)=upper(?) AND family IS NOT NULL ORDER BY id DESC", (code,)) or {}).get("family"),
              (q1("SELECT family FROM products WHERE upper(perfect_code)=upper(?)", (code,)) or {}).get("family")):
        if (f or "").upper() in fams: return f.upper()
    return None

# ---------------- registro ----------------
def _row(pid):
    p = q1("SELECT * FROM projetos WHERE id=?", (pid,))
    if not p: raise LookupError("Projeto não encontrado.")
    p["dados"] = json.loads(p["dados"] or "{}"); d = p["dados"]
    for k, v in (("linhas", []), ("edicoes", []), ("fotos", []), ("prato", False), ("damping", {"pf": [""] * 5, "py": [""] * 5}), ("cab", {})): d.setdefault(k, v)
    return p

def _gravar(pid, **campos):
    if "dados" in campos: campos["dados"] = json.dumps(campos["dados"], ensure_ascii=False)
    campos["updated_at"] = _agora()
    with db.session() as c: c.execute(f"UPDATE projetos SET {', '.join(k + '=?' for k in campos)} WHERE id=?", [*campos.values(), pid])

def _so_rascunho(p):
    if p["status"] != "rascunho": raise ValueError("Este projeto já foi gerado. Para mudar, abra uma nova revisão.")

def marcas():
    """Update 42 · Q2: as marcas do cross de amortecedor (CrossCatalogo e servidor), com o nome único de concorrentes.nome; sem PERFECT e OEM."""
    import concorrentes as K
    rows = q("SELECT DISTINCT k.brand b FROM codes k JOIN sources s ON s.id=k.source_id WHERE s.name=? AND k.code_type='concorrente'", (K.CROSS_SRC,))
    if K.available(): rows += q("SELECT DISTINCT competitor b FROM concorrentes WHERE is_oem=0")
    return sorted({n for n in (K.nome(r["b"]) for r in rows) if n and n not in ORIGENS})

def origens(code):
    """{base, item: [{marca, codigo}] (o cross deste item, OEM incluído), marcas: as outras do cross}."""
    import concorrentes as K
    c = K.para_item((code or "").upper()); item = []
    for x in c.get("concorrentes", []) + c.get("oem", []):
        m = "OEM" if x in c.get("oem", []) else K.nome(x["marca"])
        if m and m != "PERFECT" and x.get("codigo") and (m, x["codigo"]) not in {(i["marca"], i["codigo"]) for i in item}: item.append({"marca": m, "codigo": str(x["codigo"]).strip().upper()})
    return {"base": list(ORIGENS), "item": item, "marcas": marcas()}

def proxima_rev(code, sem_id=None):
    """Q5: a próxima revisão do projeto do código: uma acima da maior entre os projetos daqui e os Projetos PERFECT de Desenhos (00 no primeiro)."""
    import drawings
    revs = [f["rev_num"] for f in drawings._rows_for(drawings._key(code), "projeto") if f["rev_num"] is not None]
    revs += [r["revisao"] for r in q("SELECT revisao FROM projetos WHERE upper(code)=upper(?) AND id<>?", (code, sem_id or 0)) if r["revisao"] is not None]
    return max(revs) + 1 if revs else 0

def nome(p):
    """Q5: «PROJ - <código> - <origem> - <código de referência> - REV.nn» (sem referência, esse trecho sai); origem = PERFECT, OEM ou marca do cross."""
    ref = val._seguro(p.get("referencia"))
    return f"PROJ - {val._seguro(p['code'])} - {val._seguro(p.get('origem')) or 'PERFECT'}{' - ' + ref if ref else ''} - REV.{int(p.get('revisao') or 0):02d}"

def criar(code, by=None):
    """Q12/Q13: abre o rascunho do código (se houver); com um projeto já gerado, a próxima revisão; senão, um projeto novo com o cabeçalho do Desenvolvimento e,
    onde falta, do pedido de amostra (update 48: referência, origem e peso também vêm dele)."""
    code = (code or "").strip().upper()
    if not code: raise ValueError("Informe o código.")
    r = q1("SELECT id FROM projetos WHERE upper(code)=? AND status='rascunho' ORDER BY id DESC", (code,))
    if r: return r["id"]
    ult = q1("SELECT id FROM projetos WHERE upper(code)=? ORDER BY revisao DESC, id DESC", (code,))
    if ult: return nova(ult["id"], by)
    fam = _familia_sugerida(code); cab = _cab(code); o = _pedido(code); origem, ref = _referencia_da_amostra(code, o["sample_code"]) if o else ("PERFECT", None)
    if o: _completar(cab, {}, o)
    d = {"cab": cab, "linhas": _linhas(fam) if fam else [], "edicoes": [], "fotos": [], "prato": False, "damping": {"pf": [""] * 5, "py": [""] * 5}}
    with db.session() as c:
        pid = c.execute("INSERT INTO projetos(code, revisao, origem, referencia, family, dados, by_user) VALUES(?,?,?,?,?,?,?)",
                        (code, proxima_rev(code), origem, ref, fam, json.dumps(d, ensure_ascii=False), by)).lastrowid
    shutil.rmtree(os.path.join(DIR, str(pid)), ignore_errors=True)          # o SQLite reaproveita o número de um projeto apagado
    return pid

def nova(pid, by=None):
    """Q13: «Nova revisão» de um projeto gerado: um rascunho na próxima REV, com tudo do anterior (dados, desenho, edições e fotos)."""
    p = _row(pid)
    r = q1("SELECT id FROM projetos WHERE upper(code)=upper(?) AND status='rascunho'", (p["code"],))
    if r: return r["id"]
    d = {k: v for k, v in p["dados"].items() if k not in ("pasta_g", "validacao")}
    with db.session() as c:
        nid = c.execute("INSERT INTO projetos(code, revisao, origem, referencia, family, dados, desenho_nome, by_user) VALUES(?,?,?,?,?,?,?,?)",
                        (p["code"], proxima_rev(p["code"]), p["origem"], p["referencia"], p["family"], json.dumps(d, ensure_ascii=False), p["desenho_nome"], by)).lastrowid
    dst = os.path.join(DIR, str(nid)); shutil.rmtree(dst, ignore_errors=True); os.makedirs(dst)
    for f in glob.glob(os.path.join(DIR, str(int(pid)), "*")):
        b = os.path.basename(f)
        if b.startswith(("desenho", "foto_")) and os.path.isfile(f): shutil.copy2(f, os.path.join(dst, b))
    return nid

def excluir(pid):
    """Update 44 · Q4: rascunho ou gerado. Sai do app com o desenho e as fotos; o documento em Desenhos e os arquivos no G: ficam."""
    p = _row(pid)
    with db.session() as c: c.execute("DELETE FROM projetos WHERE id=?", (pid,))
    shutil.rmtree(os.path.join(DIR, str(int(pid))), ignore_errors=True)
    return {"code": p["code"]}

# ---------------- leitura para a tela ----------------
def _versoes(pid):
    out = {}
    for k in ("desenho", "desenho_limpo", "desenho_editado", "foto_damping"):
        f = _arquivo(pid, k + ".png"); out[k] = int(os.path.getmtime(f) * 1000) if f else 0
    return out

def _fonte_posicoes(p):
    """Q3: as posições do último projeto da mesma família (outro código ou revisão anterior) que tem números no desenho."""
    for r in q("SELECT id, code, revisao, dados FROM projetos WHERE family=? AND id<>? ORDER BY (status='gerado') DESC, updated_at DESC, id DESC LIMIT 10", (p["family"], p["id"])):
        pos = {(l.get("nome") or "").upper(): l["pos"] for l in (json.loads(r["dados"] or "{}").get("linhas") or []) if l.get("pos")}
        if pos: return {"id": r["id"], "code": r["code"], "revisao": r["revisao"], "pos": pos}
    return None

def obter(pid):
    p = _row(pid); d = p["dados"]
    p["nome"] = nome(p); p["status_label"] = STATUS.get(p["status"], p["status"]); p["familias"] = val.familias()
    p["img_ver"] = _versoes(pid); p["imagens"] = {k: bool(v) for k, v in p["img_ver"].items()}
    p["ia"] = val.ia_disponivel(); p["max_fotos"] = MAX_FOTOS; p["origens"] = origens(p["code"]); p["fam_prato"] = val.FAM_PRATO
    p["destino"] = destino(p) if p["status"] == "rascunho" else d.get("pasta_g")
    p["validacao"] = d.get("validacao") or _validacao_des(p["code"])
    p["reaproveitar"] = None
    if p["status"] == "rascunho" and p["family"]:
        f = _fonte_posicoes(p)
        if f:
            n = sum(1 for l in d["linhas"] if not l.get("pos") and (l.get("nome") or "").upper() in f["pos"])
            if n: p["reaproveitar"] = {"id": f["id"], "code": f["code"], "revisao": f["revisao"], "n": n}
    return p

def _recorte(p):
    """A parte do desenho que tem traço ou número, em frações (x0, y0, x1, y1), com folga: a ficha abre o desenho sem a margem branca da folha."""
    from PIL import Image, ImageOps
    nm = next((k for k in ("desenho_editado", "desenho_limpo", "desenho") if _arquivo(p["id"], k + ".png")), None)
    if not nm: return None
    with Image.open(imagem(p["id"], nm, True)) as im: b = ImageOps.invert(im.convert("L")).point(lambda x: 255 if x > 40 else 0).getbbox(); W, H = im.size
    b = b or (0, 0, W, H); pos = [l["pos"] for l in p["dados"]["linhas"] if l.get("pos")]
    x, y = [b[0] / W, b[2] / W, *(q_[0] for q_ in pos)], [b[1] / H, b[3] / H, *(q_[1] for q_ in pos)]
    return [max(0, min(x) - .02), max(0, min(y) - .03), min(1, max(x) + .02), min(1, max(y) + .03)]

def ficha(pid):
    """Update 43 · Q5/Q6: tudo o que a ficha do projeto mostra (só leitura): o projeto, o recorte do desenho, a faixa aceita do damping (a regra da família em
    volta do encontrado, validacao.faixa_damping), o que o fornecedor mandou na última validação DES com valores, as revisões do código e os arquivos."""
    p = obter(pid); dm = p["dados"]["damping"]; regra = val._regra_damping(p["family"]); num = lambda x: val.num(x)
    faixa = {g: [[round(v) for v in val.faixa_damping(abs(num(x)), i, regra)] if num(x) else None for i, x in enumerate(dm[g])] for g in ("pf", "py")}
    vs = []
    for v in q("SELECT id, status, revisao, supplier, dados FROM validacoes WHERE kind='des' AND upper(code)=upper(?) ORDER BY id DESC", (p["code"],)):
        f = (json.loads(v.pop("dados") or "{}").get("damping") or {}).get("f") or {}
        v["damping"] = {g: [num(x) for x in (f.get(g) or [])] for g in ("pf", "py")} if any(num(x) for g in ("pf", "py") for x in (f.get(g) or [])) else None
        vs.append(v)
    revs = q("SELECT id, code, revisao, origem, referencia, status, gerado_em, updated_at, xlsx, pdf FROM projetos WHERE upper(code)=upper(?) ORDER BY revisao DESC, id DESC", (p["code"],))
    for r in revs: r["nome"] = nome(r)
    p["ficha"] = {"velocidades": val.VELOCIDADES, "faixa": faixa, "fornecedor": next((v for v in vs if v["damping"]), None), "validacoes": [{k: v[k] for k in ("id", "status", "revisao", "supplier")} for v in vs],
                  "revisoes": revs, "recorte": _recorte(p)}
    return p

def _validacao_des(code):
    r = q1("SELECT id, status, revisao FROM validacoes WHERE kind='des' AND upper(code)=upper(?) AND status='andamento' ORDER BY id DESC", (code,))
    return dict(r) if r else None

def listagem():
    """A aba Projeto PERFECT: os projetos (rascunhos e gerados), os números do topo e os itens DES em andamento para o «Novo projeto» (sem projeto primeiro)."""
    import amostras, drawings, rules, kinds
    rows = q("SELECT id, code, revisao, origem, referencia, family, status, updated_at, gerado_em, xlsx, pdf, dados FROM projetos ORDER BY updated_at DESC, id DESC")
    out = []
    for r in rows:
        d = json.loads(r.pop("dados") or "{}"); ls = d.get("linhas") or []
        r.update(nome=nome(r), medidas=len(ls), com_valor=sum(1 for l in ls if str(l.get("valor") or "").strip()), no_desenho=sum(1 for l in ls if l.get("pos")),
                 fotos=len(d.get("fotos") or []), status_label=STATUS.get(r["status"], r["status"]))
        out.append(r)
    des = q(f"""SELECT r.code, MAX(r.description) description, MAX(r.make) make, MAX(r.vehicle) vehicle, MAX(r.supplier) supplier FROM rd_projects r WHERE r.suggestion=? AND {rules.desc_sql('r.description')}
                GROUP BY r.code HAVING MAX(upper(coalesce(r.status,''))='ITEM RECEBIDO')=0 AND MAX(upper(coalesce(r.status,'')) LIKE 'CANCEL%')=0""", (kinds.DES,))
    com = {drawings._key(r["code"]) for r in q("SELECT DISTINCT l.code FROM drawing_links l JOIN drawing_files f ON f.id=l.file_id WHERE coalesce(f.kind,'desenho')='projeto'")}
    com |= {drawings._key(r["code"]) for r in out}
    cand = [{**r, "tem_projeto": drawings._key(r["code"]) in com} for r in des]
    cand.sort(key=lambda x: (x["tem_projeto"], x["code"]))
    am = [r for r in q("SELECT id,product_id,perfect_code,sample_code,application,side,supplier,sc_number FROM sample_orders WHERE stage='chegou' AND archived_at IS NULL AND trim(coalesce(perfect_code,''))<>'' ORDER BY upper(perfect_code)")
          if drawings._key(r["perfect_code"]) not in com]; amostras.partes(am)          # update 48: chegaram e ainda não têm projeto
    return {"projetos": out, "kpis": {"gerados": sum(1 for r in out if r["status"] == "gerado"), "rascunhos": sum(1 for r in out if r["status"] == "rascunho"),
                                      "sem_projeto": sum(1 for c in cand if not c["tem_projeto"]), "amostras": len(am)}, "candidatos": cand, "amostras": am}

# ---------------- gravação ----------------
def _txt(x, n=120): return str(x if x is not None else "").strip()[:n]

def salvar(pid, patch, por=None):
    p = _row(pid); _so_rascunho(p); d = p["dados"]; campos = {}
    if "origem" in patch:
        import concorrentes as K
        o = _txt(patch["origem"]).upper(); o = o if o in ORIGENS else K.nome(o)
        if o not in ORIGENS and o not in marcas() and o not in {x["marca"] for x in origens(p["code"])["item"]}: raise ValueError("Origem é PERFECT, OEM ou uma marca do cross.")
        campos["origem"] = o
    if "referencia" in patch: campos["referencia"] = _txt(patch["referencia"], 60).upper() or None
    if "revisao" in patch:
        try: rv = int(str(patch["revisao"]).strip())
        except (TypeError, ValueError): raise ValueError("A revisão é um número de 0 a 99.")
        if not 0 <= rv <= 99: raise ValueError("A revisão é um número de 0 a 99.")
        campos["revisao"] = rv
    if isinstance(patch.get("cab"), dict):
        for k, v in patch["cab"].items():
            if k in ("responsavel", "vehicle", "model", "application", "description", "ano_de", "ano_ate", "peso", "sistema", "notas"):
                d["cab"][k] = _txt(v, 600 if k == "notas" else 120); d.setdefault("cab_dig", {})[k] = True          # digitado: sai o itálico azul do «veio do Desenvolvimento»
        if d["cab"].get("sistema") and d["cab"]["sistema"].upper() not in SISTEMAS: d["cab"]["sistema"] = d["cab"]["sistema"].upper()
    fam = p["family"]
    if "family" in patch and (patch["family"] or "").upper() != (p["family"] or ""):
        fam = (patch["family"] or "").upper() or None
        if fam and fam not in {x["v"] for x in val.familias()}: raise ValueError("Família sem modelo F-008.")
        campos["family"] = fam
        if fam != val.FAM_PRATO: d["prato"] = False
        d["linhas"] = _linhas(fam, d["prato"], d["linhas"]) if fam else []
    if "prato" in patch:
        if patch["prato"] and fam != val.FAM_PRATO: raise ValueError("«Com prato» é só da família Semi-estrutural.")
        d["prato"] = bool(patch["prato"]); d["linhas"] = _linhas(fam, d["prato"], d["linhas"], True) if fam else []
    if isinstance(patch.get("linhas"), list):          # valores, posições e linhas acrescentadas (Q2)
        novas = []
        for l in patch["linhas"][:NMED]:
            n = _txt(l.get("nome"), 60)
            if not n: continue
            pt = l.get("pos")
            try: pt = [round(min(max(float(pt[0]), 0.0), 1.0), 4), round(min(max(float(pt[1]), 0.0), 1.0), 4)] if isinstance(pt, (list, tuple)) and len(pt) == 2 else None
            except (TypeError, ValueError): pt = None
            novas.append({"nome": n, "valor": _txt(l.get("valor"), 40), "pos": pt, "prato": bool(l.get("prato")), "extra": bool(l.get("extra"))})
        for i, l in enumerate(novas, 1): l["n"] = i
        d["linhas"] = novas
    if patch.get("reaproveitar"):
        f = _fonte_posicoes({**p, "family": fam})
        for l in d["linhas"]:
            if f and not l.get("pos") and (l.get("nome") or "").upper() in f["pos"]: l["pos"] = f["pos"][l["nome"].upper()]
    if patch.get("original"):          # update 41 · Q3: «Voltar ao original» descarta o desenho editado (o arquivo enviado nunca muda)
        for nm in ("desenho_editado.png", "desenho_editado_tela.jpg", "desenho_limpo.png", "desenho_limpo_tela.jpg"):
            try: os.remove(os.path.join(DIR, str(int(pid)), nm))
            except OSError: pass
        d["edicoes"] = []
    if "foto_damping" in patch and not patch["foto_damping"]:          # update 41 · Q6: tirar a foto do ensaio
        for x in glob.glob(os.path.join(DIR, str(int(pid)), "foto_damping*")): os.remove(x)
    if "edicoes" in patch:          # update 40 · Q18 (projetos antigos; o editor do update 41 manda o PNG editado)
        if not _arquivo(pid, "desenho.png"): raise ValueError("Envie primeiro o desenho.")
        d["edicoes"] = val.ops_edicao(patch["edicoes"]); _aplicar_edicoes(pid, d["edicoes"])
    if isinstance(patch.get("damping"), dict):          # Q7: aba «Damping force», só com Pf / Py digitados
        nominal = lambda x: _txt(str(x or "").split("±")[0], 12)          # como na Validação: «1155±365» → 1155
        dm = patch["damping"]; d["damping"] = {g: ([nominal(x) for x in (dm.get(g) or [])][:5] + [""] * 5)[:5] for g in ("pf", "py")}
    if isinstance(patch.get("fotos"), list):          # Q14: ordem (arrastando) e fotos tiradas
        ant = {f["n"]: f for f in d["fotos"]}; novas = []
        for x in patch["fotos"]:
            f = ant.pop(x.get("n") if isinstance(x, dict) else x, None)
            if f: novas.append(f)
        for f in ant.values():
            for nm in (f"foto_{f['n']}.png", f"foto_{f['n']}_tela.jpg"):
                try: os.remove(os.path.join(DIR, str(int(pid)), nm))
                except OSError: pass
        d["fotos"] = novas
    if patch.get("girar") is not None:          # update 43: a foto gira 90° no arquivo, para a direita
        f = next((x for x in d["fotos"] if x["n"] == patch["girar"]), None); fp = f and _arquivo(pid, f"foto_{f['n']}.png")
        if not fp: raise ValueError("Essa foto não está mais no projeto.")
        from PIL import Image
        with Image.open(fp) as im: g = im.convert("RGB").transpose(Image.Transpose.ROTATE_270)
        g.save(fp, optimize=True); f["v"] = int(f.get("v") or 0) + 1
    campos["dados"] = d; _gravar(pid, **campos)
    return obter(pid)

def _aplicar_edicoes(pid, ops):
    from PIL import Image
    base = _arquivo(pid, "desenho.png"); dst = os.path.join(_pasta(pid), "desenho_limpo.png")
    if not ops or not base:
        try: os.remove(dst)
        except OSError: pass
        return
    with Image.open(base) as im: img = im.convert("RGB"); img.load()
    val.editar(img, ops).save(dst, optimize=True)

def _img_desenho(pid): return _arquivo(pid, "desenho_editado.png") or _arquivo(pid, "desenho_limpo.png") or _arquivo(pid, "desenho.png")

MAX_LADO = 8000          # px: o PNG editado que o editor manda (o desenho enviado vira 2400 px)
def editado(pid, storage):
    """Update 41 · Q3: o editor de tela cheia salva o desenho inteiro como PNG (desenho_editado.png); o arquivo enviado fica guardado (desenho.png) e
    «Voltar ao original» descarta o editado. Reabrir edita a versão salva."""
    from PIL import Image
    p = _row(pid); _so_rascunho(p)
    if not _arquivo(pid, "desenho.png"): raise ValueError("Envie primeiro o desenho.")
    pasta = _pasta(pid); tmp = os.path.join(pasta, "desenho_editado_envio.png"); storage.save(tmp)
    try:
        with Image.open(tmp) as im:
            if max(im.size) > MAX_LADO: raise ValueError(f"A imagem editada passa de {MAX_LADO} px.")
            img = im.convert("RGB"); img.load()
    except ValueError: raise
    except Exception as e: raise ValueError(f"Não foi possível ler a imagem editada ({e}).")
    finally:
        try: os.remove(tmp)
        except OSError: pass
    img.save(os.path.join(pasta, "desenho_editado.png"), optimize=True)
    for nm in ("desenho_limpo.png", "desenho_limpo_tela.jpg"):
        try: os.remove(os.path.join(pasta, nm))
        except OSError: pass
    p["dados"]["edicoes"] = []; _gravar(pid, dados=p["dados"])
    return obter(pid)

def foto_damping(pid, storage):
    """Update 41 · Q6: a foto do ensaio de damping force (uma; a nova troca a anterior), em foto_damping.png."""
    p = _row(pid); _so_rascunho(p)
    nm = os.path.basename((storage.filename or "foto.png").replace("\\", "/")); ext = os.path.splitext(nm)[1].lower() or ".png"
    if ext not in (".png", ".jpg", ".jpeg", ".bmp", ".webp"): raise ValueError("Envie a foto em PNG ou JPG.")
    pasta = _pasta(pid); tmp = os.path.join(pasta, f"foto_damping_envio{ext}"); storage.save(tmp)
    try: img = val._png_de(tmp, ext)
    except Exception as e: raise ValueError(f"Não foi possível abrir a foto ({e}).")
    finally:
        try: os.remove(tmp)
        except OSError: pass
    for x in glob.glob(os.path.join(pasta, "foto_damping*")): os.remove(x)
    img.save(os.path.join(pasta, "foto_damping.png"), optimize=True); _gravar(pid)
    return obter(pid)

def desenho(pid, storage):
    """O desenho de referência (PDF, PNG ou JPG): a 1ª página vira desenho.png (2400 px). Desenho novo: as edições do anterior saem."""
    p = _row(pid); _so_rascunho(p)
    nm = os.path.basename((storage.filename or "").replace("\\", "/")); ext = os.path.splitext(nm)[1].lower()
    if ext not in (".pdf", ".png", ".jpg", ".jpeg", ".bmp", ".webp"): raise ValueError("Envie o desenho em PDF, PNG ou JPG.")
    pasta = _pasta(pid)
    for x in glob.glob(os.path.join(pasta, "desenho*")): os.remove(x)
    orig = os.path.join(pasta, f"desenho_original{ext}"); storage.save(orig)
    try: img = val._png_de(orig, ext)
    except Exception as e: os.remove(orig); raise ValueError(f"Não foi possível abrir o desenho ({e}).")
    img.save(os.path.join(pasta, "desenho.png"), optimize=True)
    p["dados"]["edicoes"] = []; _gravar(pid, dados=p["dados"], desenho_nome=nm)
    return obter(pid)

def foto(pid, storage):
    p = _row(pid); _so_rascunho(p); d = p["dados"]
    if len(d["fotos"]) >= MAX_FOTOS: raise ValueError(f"Já são {MAX_FOTOS} fotos: tire uma antes de pôr outra.")
    nm = os.path.basename((storage.filename or "foto.png").replace("\\", "/")); ext = os.path.splitext(nm)[1].lower() or ".png"
    if ext not in (".png", ".jpg", ".jpeg", ".bmp", ".webp"): raise ValueError("Envie a foto em PNG ou JPG.")
    n = d["fotos_seq"] = int(d.get("fotos_seq") or 0) + 1
    pasta = _pasta(pid); tmp = os.path.join(pasta, f"foto_{n}_envio{ext}"); storage.save(tmp)
    try: img = val._png_de(tmp, ext)
    except Exception as e: raise ValueError(f"Não foi possível abrir a foto ({e}).")
    finally:
        try: os.remove(tmp)
        except OSError: pass
    img.save(os.path.join(pasta, f"foto_{n}.png"), optimize=True)
    d["fotos"].append({"n": n, "nome": nm}); _gravar(pid, dados=d)
    return obter(pid)

def imagem(pid, nm, tela=False):
    """PNG cheio ou, com `tela`, o JPEG leve (1600 px) refeito quando o PNG muda."""
    if nm not in ("desenho", "desenho_limpo", "desenho_editado", "foto_damping") and not re.fullmatch(r"foto_\d+", nm): return None
    f = _arquivo(pid, nm + ".png")
    if not f or not tela: return f
    t = os.path.join(os.path.dirname(f), nm + "_tela.jpg")
    if not os.path.isfile(t) or os.path.getmtime(t) < os.path.getmtime(f):
        from PIL import Image
        with Image.open(f) as im: img = im.convert("RGB"); img.load()
        if img.width > val.TELA: img = img.resize((val.TELA, round(img.height * val.TELA / img.width)), Image.LANCZOS)
        img.save(t, "JPEG", quality=88, optimize=True)
    return t

# ---------------- leitura pelo Claude (Q3) ----------------
_MED = {"type": "object", "additionalProperties": False, "required": ["nome", "valor", "x", "y"],
        "properties": {"nome": {"type": "string"}, "valor": {"type": "string"}, "x": {"type": "number"}, "y": {"type": "number"}}}
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["medidas"], "properties": {"medidas": {"type": "array", "items": _MED}}}
SISTEMA_IA = """Você lê o desenho técnico de referência de um amortecedor automotivo para a engenharia da PERFECT, que monta o Projeto PERFECT.
Você só lê e lista: quem confere cada valor é o engenheiro. Para cada medida da lista, procure a cota no desenho e devolva:
- valor: como está no desenho, em mm, com ponto decimal e sem o símbolo Ø. Roscas ficam como texto («M12X1.25-6h»). Sem a cota: "".
- x e y: onde está o TEXTO da cota na imagem, de 0 a 1 (0,0 = canto superior esquerdo). Sem a cota: -1 e -1.
LMAX = comprimento estendido, LMIN = comprimento comprimido, S = curso. Ignore carimbo, logo e números de desenho. Não invente.
Use o nome da medida exatamente como está na lista."""

def ler(pid):
    """Lê valores e posições das medidas no desenho (só nas linhas sem valor e sem número)."""
    p = _row(pid); _so_rascunho(p); d = p["dados"]
    if not p["family"]: raise ValueError("Escolha a família antes de ler as medidas.")
    img = _img_desenho(pid)
    if not img: raise ValueError("Envie o desenho antes de ler as medidas.")
    disp = val.ia_disponivel()
    if not disp["ok"]: raise ValueError(disp["motivo"] or "A leitura pelo Claude está desligada (Configurações › Regras de negócio). Clique nas cotas do desenho.")
    texto = "Medidas (nome exato, uma por linha):\n" + "\n".join(l["nome"] for l in d["linhas"]) + "\n\nDevolva uma entrada para cada medida da lista."
    r = val._chamar_claude([("Desenho de referência", val._png_para_ia(img))], texto, SCHEMA, "high", sistema=SISTEMA_IA)
    por = {(m.get("nome") or "").strip().upper(): m for m in (r.get("medidas") or [])}; n = 0
    for l in d["linhas"]:
        m = por.get(l["nome"].upper())
        if not m: continue
        try: x, y = float(m.get("x", -1)), float(m.get("y", -1))
        except (TypeError, ValueError): x = y = -1
        if not str(l.get("valor") or "").strip() and str(m.get("valor") or "").strip(): l["valor"] = _txt(m["valor"], 40); n += 1
        if not l.get("pos") and 0 <= x <= 1 and 0 <= y <= 1: l["pos"] = [x, y]
    _gravar(pid, dados=d); out = obter(pid); out["lidas"] = n
    return out

# ---------------- geração (Q4–Q8, Q10, Q14, Q16) ----------------
def marcar(img, linhas):
    """Desenho com os números das medidas: só o número vermelho em negrito, sem forma (Q11), no ponto clicado."""
    from PIL import ImageDraw
    img = img.convert("RGB"); dr = ImageDraw.Draw(img); lado = max(16, round(img.width * 0.016)); ft = val._fonte(round(lado * 0.85)); vermelho = (225, 29, 42)
    for l in linhas:
        if l.get("pos"): dr.text((l["pos"][0] * img.width, l["pos"][1] * img.height), str(l["n"]), fill=vermelho, font=ft, anchor="mm")
    return img

def _fileiras(razoes, W, H, gap=8):
    """Update 43 · Q1/Q3: onde fica cada foto na faixa REFERENCE SAMPLE: [(x, y, largura, altura)] em px. Todas na mesma altura, inteiras, centradas na faixa
    toda; até 16 numa fileira, mais que isso em duas."""
    n = len(razoes); k = 1 if n <= POR_FILEIRA else 2; por = -(-n // k); filas = [razoes[a:a + por] for a in range(0, n, por)]
    h = min([(H - gap * (k - 1)) / k] + [(W - gap * (len(f) - 1)) / sum(f) for f in filas]); y = (H - h * k - gap * (k - 1)) / 2; out = []
    for f in filas:
        x = (W - h * sum(f) - gap * (len(f) - 1)) / 2
        for r in f: out.append((x, y, h * r, h)); x += h * r + gap
        y += h + gap
    return out

def _foto_doc(ws, fp, faixa, caixa):
    """Uma foto na folha, como imagem solta (dá para mover e trocar no Excel), em JPEG com 4× o tamanho em que aparece."""
    from PIL import Image
    with Image.open(fp) as im: x = im.convert("RGB"); x.load()
    x.thumbnail((max(1, round(caixa[2] * 4)), max(1, round(caixa[3] * 4))), Image.LANCZOS)
    val._por_imagem(ws, x, faixa, centro=True, caixa=caixa, jpeg=True)

def _tabela_cobre(ws, p):
    """A tabela do damping (V25:AD32) cairia em cima de traço ou número do desenho? Aí o desenho sobe e diminui (I3:AD24)."""
    from PIL import ImageOps
    from openpyxl.utils import get_column_letter
    des = _pintado(p).convert("L"); W, H = val._regiao_px(ws, REGIAO_DESENHO); e = min(W / des.width, H / des.height)
    ox, oy = (W - des.width * e) / 2, (H - des.height * e) / 2          # px desde I3: onde o desenho começa e onde a tabela começa
    tx = sum(val._px_coluna(ws, get_column_letter(c)) for c in range(9, 22)); ty = sum(val._px_linha(ws, r) for r in range(3, 25))
    cx = [max(0, round(v)) for v in ((tx - ox) / e, (ty - oy) / e)]; fim = [round((tx + val._regiao_px(ws, REGIAO_DAMPING)[0] - ox) / e), round((ty + val._regiao_px(ws, REGIAO_DAMPING)[1] - oy) / e)]
    cx += [min(des.width, fim[0]), min(des.height, fim[1])]
    return cx[2] > cx[0] and cx[3] > cx[1] and bool(ImageOps.invert(des.crop(cx)).point(lambda v: 255 if v > 40 else 0).getbbox())

def _tem_damping(dm): return any(str(x or "").strip() for g in ("pf", "py") for x in dm[g])

def _num_excel(s):
    s = str(s if s is not None else "").strip()
    if not s: return None
    try: f = float(s.replace(",", ".")); return int(f) if f == int(f) else f
    except ValueError: return s

def _montar(p, xlsx, pintar=False):
    """Preenche o modelo: cabeçalho (data fixa da geração, Q4), título corrigido (Q16), tabela de medidas, peso, notas e referência, o desenho (editado), o damping e as fotos.
    Update 43 · Q1/Q2: como o AMD0219 ajustado à mão: a tabela do damping no canto inferior direito do desenho (acima de «Notes»), a foto do ensaio na área de
    GENERAL NOTES, cada foto da amostra solta na faixa toda, e uma página só (a aba «Damping force» saiu). `pintar` (sem Excel): os números vão pintados no desenho; senão, o Excel põe caixas de texto por cima."""
    import openpyxl
    from openpyxl.styles import Alignment, Font
    from PIL import Image
    mod = modelo()
    if not mod: raise ValueError("Modelo do projeto não encontrado em bases_exemplo\\PROJETO.")
    d = p["dados"]; c = d["cab"]; wb = openpyxl.load_workbook(mod); ws = wb["PROJECT 01"] if "PROJECT 01" in wb.sheetnames else wb.worksheets[0]
    ws["I1"] = "PERFECT PRODUCT (DRAWING)"
    hoje = datetime.date.today()
    for cel, v in (("E6", c.get("responsavel") or RESPONSAVEL), ("E7", hoje), ("E9", p["code"]), ("E11", "Amortecedor"), ("E13", c.get("vehicle") or "-"), ("E15", c.get("model") or "-"),
                   ("E17", c.get("application") or "-"), ("E19", c.get("description") or "-"), ("E21", _num_excel(c.get("ano_de")) or "-"), ("G21", _num_excel(c.get("ano_ate")) or "-"),
                   ("A25", c.get("notas") or None), ("AI3", _num_excel(c.get("peso")))):
        ws[cel] = v
    ws["E7"].number_format = "dd/mm/yyyy"
    ws["Z36"] = f"Reference: {p.get('origem') or 'PERFECT'}\nCode: {p.get('referencia') or ''}\nSystem: {c.get('sistema') or ''}"
    ws.column_dimensions["AH"].width = 35          # como nos projetos feitos à mão: o nome inteiro cabe (o modelo tem 21,29)
    for i in range(NMED):
        r = 4 + i; l = d["linhas"][i] if i < len(d["linhas"]) else None
        ws.cell(r, 31).value = i + 1; ws.cell(r, 34).value = l["nome"] if l else "-"; ws.cell(r, 35).value = _num_excel(l["valor"]) if l and str(l.get("valor") or "").strip() else None
        for col in (31, 34, 35):          # o modelo traz fonte branca 22 na coluna do valor: fica a dos projetos de exemplo (10, negrito, preta)
            x = ws.cell(r, col); x.font = Font(name=x.font.name, sz=10, b=True); x.alignment = Alignment(horizontal="center", vertical="center", wrap_text=False, shrink_to_fit=True)
    ws["AI3"].font = Font(name=ws["AI3"].font.name, sz=10, b=True)
    dm = d["damping"]; tab = val._tabela_damping(dm) if _tem_damping(dm) else None
    img = _img_desenho(p["id"]); caixas = []
    if img:
        if pintar: des = _pintado(p)
        else:
            with Image.open(img) as im: des = im.convert("RGB"); des.load()
            caixas = [{"n": l["n"], "x": l["pos"][0], "y": l["pos"][1]} for l in d["linhas"] if l.get("pos")]
        val._por_imagem(ws, des, REGIAO_SEM_TAB if tab and _tabela_cobre(ws, p) else REGIAO_DESENHO, centro=True)
    if tab: val._por_imagem(ws, val._sem_margem(tab), REGIAO_DAMPING, centro=True)
    fd = _arquivo(p["id"], "foto_damping.png")
    if fd:          # com notas digitadas, o texto fica em cima e a foto embaixo
        W, H = val._regiao_px(ws, REGIAO_ENSAIO); t = 0
        if c.get("notas"):
            t = min(H * 0.5, 14 * sum(1 + len(x) // 48 for x in c["notas"].splitlines()) + 6); ws["A25"].alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
        _foto_doc(ws, fd, REGIAO_ENSAIO, (0, t, W, H - t))
    fps = [x for x in (_arquivo(p["id"], f"foto_{f['n']}.png") for f in d["fotos"]) if x]; razoes = []
    for x in fps:
        with Image.open(x) as im: razoes.append(im.width / im.height)
    for x, cx in zip(fps, _fileiras(razoes, *val._regiao_px(ws, REGIAO_FOTOS)) if fps else []): _foto_doc(ws, x, REGIAO_FOTOS, cx)
    wb.save(xlsx)
    return caixas

def _pintado(p):
    """O desenho com os números pintados (sem Excel no PC, vale no lugar das caixas de texto; também é o anexo PERFECT da validação sem PDF)."""
    from PIL import Image
    img = _img_desenho(p["id"])
    if not img: return None
    with Image.open(img) as im: x = im.convert("RGB"); x.load()
    return marcar(x, p["dados"]["linhas"])

PS_PDF = r"""param([string]$x, [string]$p, [string]$m)
$e = New-Object -ComObject Excel.Application
$e.Visible = $false; $e.DisplayAlerts = $false
try {
  $wb = $e.Workbooks.Open($x); $ws = $wb.Worksheets.Item(1); $pic = $null
  foreach ($s in $ws.Shapes) { $c = $s.TopLeftCell; if ($c.Row -ge 3 -and $c.Row -le 34 -and $c.Column -ge 9 -and $c.Column -le 30) { if ($pic -eq $null -or $s.Width * $s.Height -gt $pic.Width * $pic.Height) { $pic = $s } } }
  $marc = @(); if ($m -and (Test-Path $m)) { $marc = Get-Content $m -Raw -Encoding UTF8 | ConvertFrom-Json }
  if ($pic -ne $null -and $marc.Count -gt 0) {
    $lado = [Math]::Max(11, $pic.Width * 0.024)
    foreach ($k in $marc) {
      $w = $lado * ([string]$k.n).Length * 0.6 + $lado * 0.4
      $l = $pic.Left + [double]$k.x * $pic.Width - $w / 2; $t = $pic.Top + [double]$k.y * $pic.Height - $lado / 2
      $b = $ws.Shapes.AddTextbox(1, $l, $t, $w, $lado); $b.Name = "Medida " + $k.n; $b.Fill.Visible = 0; $b.Line.Visible = 0
      $tf = $b.TextFrame2; $tf.MarginLeft = 0; $tf.MarginRight = 0; $tf.MarginTop = 0; $tf.MarginBottom = 0; $tf.VerticalAnchor = 3; $tf.WordWrap = 0
      $tr = $tf.TextRange; $tr.Text = [string]$k.n; $tr.Font.Bold = 1; $tr.Font.Size = [Math]::Max(8, [Math]::Round($lado * 0.8)); $tr.Font.Fill.ForeColor.RGB = 2760161; $tr.ParagraphFormat.Alignment = 2
    }
  }
  $wb.Save()
  $e.CalculateFull()
  foreach ($s in $wb.Worksheets) { if ($s.Name -eq "Plan1") { $s.Visible = 0 } }
  $wb.ExportAsFixedFormat(0, $p)
  $wb.Close($false)
} finally { $e.Quit(); [System.Runtime.InteropServices.Marshal]::ReleaseComObject($e) | Out-Null }
"""
def _pdf(xlsx, pdf, caixas):
    """Excel do PC: os números como caixas de texto sem forma sobre o desenho (mexíveis no Excel) e o PDF das abas do projeto."""
    os.makedirs(DIR, exist_ok=True); ps1 = os.path.join(DIR, "_excel_pdf.ps1")
    with open(ps1, "w", encoding="utf-8-sig") as fh: fh.write(PS_PDF)
    mj = os.path.splitext(os.path.abspath(xlsx))[0] + "_marcadores.json"
    with open(mj, "w", encoding="utf-8") as fh: json.dump(caixas or [], fh)
    try:
        r = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1, os.path.abspath(xlsx), os.path.abspath(pdf), mj],
                           capture_output=True, text=True, timeout=240, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    finally:
        try: os.remove(mj)
        except OSError: pass
    if r.returncode != 0 or not os.path.isfile(pdf): raise RuntimeError((r.stderr or r.stdout or "Excel não respondeu").strip().splitlines()[-1][:200])

def destino(p):
    """Q15: «1 - Projetos e validacoes\\<nº>- <código>\\PROJETO»: a pasta do item (ou do par LD/LE), se houver; senão uma nova, com o próximo número."""
    return val._pasta_projeto({"code": p["code"]}, None, "PROJETO")

def gerar(pid, by=None, pdf=True):
    p = _row(pid); _so_rascunho(p); d = p["dados"]
    if not p["family"]: raise ValueError("Escolha a família.")
    if not _arquivo(pid, "desenho.png"): raise ValueError("Envie o desenho.")
    d["linhas"] = [{**l, "n": i} for i, l in enumerate((l for l in d["linhas"] if l.get("pos")), 1)]          # update 44 · Q6: a medida que ficou fora do desenho sai, e o total diminui
    if not any(str(l.get("valor") or "").strip() for l in d["linhas"]): raise ValueError("Ponha no desenho ao menos uma medida com valor.")
    pasta = _pasta(pid); base = nome(p); xlsx = os.path.join(pasta, base + ".xlsx"); pdf_nome = None; aviso = []
    for f in glob.glob(os.path.join(pasta, "PROJ - *")): os.remove(f)
    caixas = _montar(p, xlsx, pintar=not pdf)          # com o Excel do PC, os números entram como caixas de texto (dá para mexer no Excel)
    if pdf:
        try: _pdf(xlsx, os.path.join(pasta, base + ".pdf"), caixas); pdf_nome = base + ".pdf"
        except Exception as e:
            _montar(p, xlsx, pintar=True)
            aviso.append(f"O Excel não respondeu ({e}): o xlsx está pronto, com os números pintados no desenho, e o PDF não foi gerado.")
    fid = None
    try: fid = _subir(p, os.path.join(pasta, pdf_nome or base + ".xlsx"))
    except Exception as e: aviso.append(f"O projeto não entrou em Desenhos ({e}).")
    try: d["pasta_g"] = _copiar_g(p, [os.path.join(pasta, x) for x in (base + ".xlsx", pdf_nome) if x])
    except Exception as e: d["pasta_g"] = {"erro": f"A cópia para a pasta do G: falhou ({e})."}
    try: d["validacao"] = _ligar_validacao(p, os.path.join(pasta, pdf_nome) if pdf_nome else None)
    except Exception as e: aviso.append(f"A validação DES não recebeu o projeto ({e}).")
    _gravar(pid, status="gerado", gerado_em=_agora(), xlsx=base + ".xlsx", pdf=pdf_nome, aviso=" ".join(aviso) or None, drawing_file_id=fid, dados=d, by_user=by or p.get("by_user"))
    import amostras
    return {**obter(pid), "pedidos": amostras.projeto_gerado(p["code"])}          # update 48: a amostra que chegou vai para «Projeto finalizado»

def _subir(p, arq):
    """Q6: o projeto gerado (pdf; sem ele, o xlsx) entra em Desenhos › Projeto PERFECT, na revisão do projeto, como o vigente do código."""
    import drawings
    tmp = os.path.join(drawings.TMP, "proj_" + uuid.uuid4().hex); os.makedirs(tmp, exist_ok=True)
    try:
        nm = os.path.basename(arq); cp = os.path.join(tmp, drawings._safe(nm)); shutil.copy2(arq, cp)
        man = {"kind": "projeto", "files": [{"name": nm, "path": cp, "source": "Projetos", "folder": ""}]}
        res = drawings.apply(man, {"0": {"codes": drawings._key(p["code"]), "origin": "DESENVOLVIMENTO", "rev": str(int(p.get("revisao") or 0))}})
        it = res["items"][0]
        if it["action"] == "duplicado": return None
        r = q1("SELECT id FROM drawing_files WHERE sha256=? AND coalesce(kind,'desenho')='projeto' ORDER BY id DESC", (it["sha"],))
        return r["id"] if r else None
    finally: shutil.rmtree(tmp, ignore_errors=True)

def _copiar_g(p, arquivos):
    dst = destino(p)
    if dst.get("erro"): return dst
    os.makedirs(dst["caminho"], exist_ok=True)
    for f in arquivos: shutil.copy2(f, os.path.join(dst["caminho"], os.path.basename(f)))
    return {**dst, "arquivos": [os.path.basename(f) for f in arquivos], "em": _agora()}

def _ligar_validacao(p, pdf):
    """Q8: a validação DES em andamento do código recebe o projeto como anexo PERFECT (as fotos saem: um anexo só) e os valores na coluna PERFECT (só nas
    linhas vazias, pelo nome da medida). Validação concluída não muda."""
    v = _validacao_des(p["code"])
    if not v: return None
    w = val._row(v["id"]); d = w["dados"]; pasta = val._pasta(v["id"])
    for x in glob.glob(os.path.join(pasta, "perfect*")): os.remove(x)
    if pdf:
        shutil.copy2(pdf, os.path.join(pasta, "perfect_original.pdf")); img = val._png_de(pdf, ".pdf")
    else: img = _pintado(p)
    img.save(os.path.join(pasta, "perfect.png"), optimize=True)
    d["mascara"] = []; (d.get("recorte") or {}).pop("pp", None)
    if d.get("fotos"): val._tirar_fotos(v["id"], d)
    por = {(l.get("nome") or "").upper(): l for l in p["dados"]["linhas"] if str(l.get("valor") or "").strip()}; n = 0
    for l in d["linhas"]:
        a = por.get((l.get("nome") or "").upper())
        if a and not str(l.get("p") or "").strip(): l["p"] = a["valor"]; l["fonte_p"] = f"projeto REV.{int(p.get('revisao') or 0):02d}"; n += 1
    dm = d.setdefault("damping", val._damping_vazio()); pdm = p["dados"].get("damping") or {}; nd = 0          # update 41 · Q9: o damping encontrado, só onde está vazio
    for g in ("pf", "py"):
        for j, x in enumerate((pdm.get(g) or [])[:5]):
            if str(x or "").strip() and not str(dm["p"][g][j] or "").strip(): dm["p"][g][j] = x; nd += 1
    fd = _arquivo(p["id"], "foto_damping.png"); foto = bool(fd and not val._arquivo(v["id"], "foto_damping.png"))
    if foto: shutil.copy2(fd, os.path.join(pasta, "foto_damping.png"))
    val._gravar(v["id"], dados=d, perfect_name=nome(p) + (".pdf" if pdf else ".png"))
    return {"id": v["id"], "revisao": v.get("revisao"), "valores": n, "damping": nd, "foto_damping": foto}

def arquivo(pid, tipo):
    p = _row(pid); nm = p.get("xlsx" if tipo == "xlsx" else "pdf")
    f = _arquivo(pid, nm) if nm else None
    return f, nm

def abrir_pasta(pid):
    p = _row(pid); g = p["dados"].get("pasta_g") or {}
    if not g.get("caminho") or not os.path.isdir(g["caminho"]): raise ValueError("A pasta do projeto no G: não foi encontrada.")
    os.startfile(g["caminho"])          # noqa: (só no Windows, o app é de um PC)
