"""Módulo ECO (update 26): notificação de alteração de engenharia de um desenho vigente — o F-101 (aba PERFECT em português, aba SUPPLIER em inglês).

Fluxo: desenho «Proposto» (o novo, do fornecedor) e «Atual» (o vigente, achado em Desenhos pelo fornecedor do nome do arquivo) → itens, impactos e textos
(a tradução e o resumo podem vir do Claude) → «Gerar ECO»: xlsx e pdf na pasta do mês em ECO - Control\\ECO <ano>\\<AAAA.MM - Mês>, desenho novo em
Desenhos e os 3 anexos do e-mail (desenho novo e anterior renomeados + PDF da ECO) numa pasta do app. O e-mail vira um rascunho no Gmail: nada é enviado.

Regras do F-101 (modelo REV.02 em bases_exemplo\\ECO; fórmulas, logo e legenda ficam como estão):
- ECO - PERFECT: C3 nº, G3 prioridade, C4/G4 elaborador e data, C5/G5 revisor e data, N4 X aprovado, N5 X rejeitado, C6 descrição, E7 fornecedor;
  linhas 10–12 = itens (A código + descrição, D rev, E código novo, H rev nova, I–N impactos); imagens em A15:G15 (Atual) e I15:N15 (Proposto).
- ECO - SUPPLIER: E6 overview, E7 production, E8 stock, E9/H9 último pedido e data; linhas 12–14 = itens (A código + posição, C cód. fornecedor atual,
  E rev, F código novo, H cód. fornecedor novo, J rev nova, K observação); imagens em A16:G16 e I16:N16. O resto da aba vem por fórmula da PERFECT."""
import os, re, io, json, glob, shutil, datetime, subprocess, urllib.parse
import database as db
from queries import q, q1
from validacao import pdf_de_imagem

DIR = os.path.join(db.DATA_DIR, "eco")          # rascunhos, desenhos e anexos de cada ECO, ao lado do banco
G_REAL = r"G:\Drives compartilhados\DESENVOLVIMENTO\CONTROLE\10 - PROJETOS (DESENHOS)\ECO - Control"
# com o banco de teste (PSD_DB numa cópia), a pasta das ECOs fica ao lado do banco, como DIR; PSD_ECO_DIR troca a raiz de propósito
RAIZ = os.environ.get("PSD_ECO_DIR") or (G_REAL if os.path.normcase(db.DATA_DIR) == os.path.normcase(os.path.join(db.BASE, "data")) else os.path.join(db.DATA_DIR, "eco_control"))
MODELO = os.path.join(db.BASE, "bases_exemplo", "ECO", "F-101 ECO MODEL - REV.02.xlsx")
MODELO_IA = "claude-opus-5-5"
MAX_ITENS = 3

MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]
ELABORADORES = ["Ítalo Cuellas", "Kenzo Kian", "Ana Júlia Barreto", "Pedro Morais", "Leticia Lemos"]
REVISOR = "Douglas Shiraishi"
PARA = "douglas.jose@perfectbrasil.com.br"
TIME_PADRAO = ["pedro.franca@perfectbrasil.com.br", "gabriel.santos@perfectbrasil.com.br", "leticia.lemos@perfectbrasil.com.br",
               "fernando.kian@perfectbrasil.com.br", "ana.julia@perfectbrasil.com.br", "rafael.franca@perfectbrasil.com.br"]
PRIORIDADES = [("S", "Sério"), ("A", "Alto"), ("B", "Normal"), ("C", "Baixo"), ("D", "Muito baixo")]          # a aba SUPPLIER traduz pela fórmula do modelo
# legenda do F-101 (linhas 16–30 da aba PERFECT): coluna do item → opções (valor, texto)
IMPACTOS = [
    ("estoque", "I", "Estoque", [("A", "Usar até o estoque acabar"), ("B", "Parar imediatamente")]),
    ("mercado", "J", "Mercado", [("D", "Não impacta o mercado"), ("E", "Impacta o mercado, tratar pontualmente"), ("F", "Impacta muito o mercado, realizar devolução")]),
    ("transito", "K", "Trânsito", [("S", "Há produtos já fabricados no porto (origem), mar e/ou porto (destino)"), ("N", "Não há produtos em curso")]),
    ("pedidos", "L", "Pedidos", [("S", "Há pedido em aberto: verificar a produção com o fornecedor"), ("N", "Não há pedidos em aberto")]),
    ("fornecedor", "M", "Fornecedor", [("S", "Informar o fornecedor (ECO para o fornecedor)"), ("N", "Sem necessidade de informar os fornecedores")]),
    ("garantia", "N", "Garantia", [("1", "Sem problema de qualidade"), ("2", "Com problema de qualidade"), ("3", "Com problema de qualidade grave")]),
]
PRODUCTION = ["No need to stop the current production", "Stop the production immediately"]
STOCK = ["You can ship the stock from the old project", "Don't ship the stock from the old project. Rework them.", "Don't ship the stock from the old project. Scrap them."]
STATUS = {"rascunho": "Rascunho", "gerada": "Gerada", "rejeitada": "Rejeitada"}
# update 27: situação na lista «Itens alterados» — a gerada vira «Enviada» quando o elaborador marca que mandou o e-mail ao revisor
SITUACOES = {"rascunho": "Rascunho", "aguardando": "Aguardando o Doug", "enviada": "Enviada", "rejeitada": "Rejeitada"}

def situacao(status, d):
    if status == "rascunho": return "rascunho"
    if status == "rejeitada": return "rejeitada"
    return "enviada" if (d or {}).get("enviada_em") else "aguardando"
_EXT = (".pdf", ".png", ".jpg", ".jpeg", ".bmp", ".webp")

def _agora(): return datetime.datetime.now().isoformat(timespec="seconds")
def _hoje(): return datetime.date.today()          # os testes trocam a data
def _seguro(t): return re.sub(r'[\\/:*?"<>|]+', " ", str(t or "")).strip()
def _chave(t): return re.sub(r"[^A-Z0-9]", "", str(t or "").upper())
def _pasta(eid): p = os.path.join(DIR, str(int(eid))); os.makedirs(p, exist_ok=True); return p

# ---------------- tabela ----------------
_PRONTA = {}
def ensure():
    if _PRONTA.get(db.DB_PATH): return
    with db.session() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS ecos(id INTEGER PRIMARY KEY, numero INTEGER, status TEXT NOT NULL DEFAULT 'rascunho', dados TEXT, xlsx TEXT, pdf TEXT,
                     pasta TEXT, aviso TEXT, created_by TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT, gerada_em TEXT)""")
        c.execute("CREATE INDEX IF NOT EXISTS ix_ecos_num ON ecos(numero)")
    _PRONTA[db.DB_PATH] = True

def _row(eid):
    ensure()
    e = q1("SELECT * FROM ecos WHERE id=?", (eid,))
    if not e: raise LookupError("ECO não encontrada.")
    e["dados"] = _completar(json.loads(e["dados"] or "{}"))
    return e

def _gravar(eid, **campos):
    if "dados" in campos: campos["dados"] = json.dumps(campos["dados"], ensure_ascii=False)
    campos["updated_at"] = _agora()
    with db.session() as c:
        c.execute(f"UPDATE ecos SET {', '.join(k + '=?' for k in campos)} WHERE id=?", [*campos.values(), eid])

def _item_vazio():
    return {"code": "", "desc": "", "pos_en": "", "code_novo": "", "rev_atual": None, "rev_nova": None, "forn_atual": "", "forn_novo": "", "obs": "",
            "imp": {k: "" for k, *_ in IMPACTOS}, "par_de": ""}          # par_de (update 27): o código do item 1 quando este item é o par LD/LE dele

def _lado_vazio(): return {"nome": "", "ext": "", "file_id": None, "forn_code": "", "rev": None}
def _par_vazio(): return {"atual": _lado_vazio(), "proposto": _lado_vazio()}

def _completar(d):
    d.setdefault("numero", None); d.setdefault("prioridade", ""); d.setdefault("elaborador", ELABORADORES[0]); d.setdefault("revisor", REVISOR)
    d.setdefault("fornecedor", ""); d.setdefault("descricao", ""); d.setdefault("resumo", ""); d.setdefault("overview", "")
    d.setdefault("production", ""); d.setdefault("stock", ""); d.setdefault("ultimo_pedido", ""); d.setdefault("ultimo_pedido_data", "")
    d.setdefault("subir", True); d.setdefault("aprovacao", "aprovado"); d.setdefault("corpo", "")
    # update 27: par LD/LE, família e medidas alteradas, textos automáticos (o que o app escreveu, para saber se ainda pode trocar) e envio ao revisor
    d.setdefault("par_lado", None); d.setdefault("familia", ""); d.setdefault("familia_fonte", ""); d.setdefault("medidas", [])
    d.setdefault("desc_auto", ""); d.setdefault("resumo_auto", ""); d.setdefault("overview_auto", ""); d.setdefault("overview_fonte", "")
    d["itens"] = [{**_item_vazio(), **i, "imp": {**_item_vazio()["imp"], **(i.get("imp") or {})}} for i in (d.get("itens") or [])][:MAX_ITENS] or [_item_vazio()]
    d["pares"] = [{"atual": {**_lado_vazio(), **(p.get("atual") or {})}, "proposto": {**_lado_vazio(), **(p.get("proposto") or {})}} for p in (d.get("pares") or [])][:4] or [_par_vazio()]
    if any(":" not in k for m in d["medidas"] for k in (m.get("pos") or {})):          # update 28: ponto do update 27 → região no desenho novo
        d["medidas"] = _limpar_medidas(d["medidas"], len(d["pares"]))
    return d

# ---------------- configuração ----------------
def time_eco():
    import rules
    v = rules._setting("eco_time")
    lst = TIME_PADRAO if v is None else [x for x in re.split(r"[\s,;]+", v) if "@" in x]
    return lst

def ia_ligada():
    import rules
    return (rules._setting("eco_ia") or "1").strip() == "1"

def ia_disponivel():
    """{ok, ligada, motivo}. Desligada em Configurações: os textos ficam para digitar (nada vai para a API)."""
    if not ia_ligada(): return {"ok": False, "ligada": False, "motivo": ""}
    import importlib.util          # só confere se o SDK está instalado: importar o anthropic leva segundos e a tela abre sem esperar
    if importlib.util.find_spec("anthropic") is None:
        return {"ok": False, "ligada": True, "motivo": "Falta instalar o SDK do Claude: .venv\\Scripts\\python.exe -m pip install anthropic"}
    try:
        import data_pipeline; data_pipeline.load_env()
    except Exception: pass
    if not (os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN")):
        return {"ok": False, "ligada": True, "motivo": "Falta a chave da API: coloque ANTHROPIC_API_KEY=... no arquivo ~/.perfect_shock_data/.env e reabra o app."}
    return {"ok": True, "ligada": True, "motivo": ""}

def config():
    ensure()
    return {"elaboradores": ELABORADORES, "revisor": REVISOR, "para": PARA, "time": time_eco(), "prioridades": [{"v": v, "t": t} for v, t in PRIORIDADES],
            "impactos": [{"k": k, "col": col, "t": t, "op": [{"v": v, "t": tx} for v, tx in op]} for k, col, t, op in IMPACTOS],
            "production": PRODUCTION, "stock": STOCK, "ia": ia_disponivel(), "proximo": proximo_numero(), "pasta_mes": _rel(pasta_mes(criar=False)), "raiz": RAIZ,
            "raiz_nome": os.path.basename(RAIZ.rstrip("\\/")), "max_itens": MAX_ITENS, "familias": _familias(), "situacoes": SITUACOES}

def _familias():
    """Famílias e medidas dos modelos F-008 da Validação (a lista de onde se escolhe a medida alterada)."""
    try:
        import validacao
        return [{"v": f["v"], "l": f["l"], "medidas": f["medidas"]} for f in validacao.familias()]
    except Exception: return []

# ---------------- pastas e número ----------------
_ARQ = re.compile(r"^F-101\s*ECO\s*-\s*(\d{4,6})\b", re.I)

def _pasta_ano(ano): return os.path.join(RAIZ, f"ECO {ano}")

def pasta_mes(dia=None, criar=True):
    """Pasta do mês do dia de geração: «ECO <ano>\\<AAAA.MM - Mês>». Usa a que já existir com o mesmo «AAAA.MM» (o nome do mês pode vir escrito diferente)."""
    dia = dia or _hoje(); pa = _pasta_ano(dia.year); pref = f"{dia.year}.{dia.month:02d}"
    try: ja = next((n for n in sorted(os.listdir(pa)) if n.startswith(pref) and os.path.isdir(os.path.join(pa, n))), None)
    except OSError: ja = None
    cam = os.path.join(pa, ja or f"{pref} - {MESES[dia.month - 1]}")
    if criar: os.makedirs(cam, exist_ok=True)
    return cam

def _arquivos_g(anos):
    """[(nº, caminho)] dos F-101 nas pastas «ECO <ano>» (e subpastas de mês)."""
    out = []
    for ano in anos:
        base = _pasta_ano(ano)
        for raiz, dirs, arqs in os.walk(base):
            if raiz.count(os.sep) - base.count(os.sep) > 2: dirs[:] = []; continue
            for n in arqs:
                m = _ARQ.match(n)
                if m and os.path.splitext(n)[1].lower() in (".xlsx", ".pdf", ".xls", ".xlsm"): out.append((int(m.group(1)), os.path.join(raiz, n)))
    return out

def proximo_numero():
    """Maior nº das ECOs nas pastas deste ano e do anterior (e das geradas pelo app) + 1."""
    ensure(); a = _hoje().year
    nums = [n for n, _ in _arquivos_g((a - 1, a))]
    nums += [r["numero"] for r in q("SELECT numero FROM ecos WHERE status IN ('gerada','rejeitada') AND numero IS NOT NULL")]
    return (max(nums) + 1) if nums else None

def _numero_usado(numero, eid):
    """Outro arquivo (que não é desta ECO) ou outra ECO do app já usa o nº?"""
    e = q1("SELECT id FROM ecos WHERE numero=? AND id<>? AND status IN ('gerada','rejeitada')", (numero, eid))
    if e: return True
    meus = {os.path.normcase(os.path.join(r["pasta"], r[t])) for r in q("SELECT pasta, xlsx, pdf FROM ecos WHERE id=?", (eid,)) for t in ("xlsx", "pdf") if r["pasta"] and r[t]}
    a = _hoje().year
    return any(n == numero and os.path.normcase(p) not in meus for n, p in _arquivos_g((a - 1, a)))

def forn_arquivo(f):
    """Fornecedor como vai nos nomes de arquivo: E-WIN → EWIN; os outros como estão (ZS, XGM, APAX…)."""
    k = _chave(f)
    return "EWIN" if k == "EWIN" else _seguro(f).upper()

def _rev2(r):
    try: return f"{int(r):02d}"
    except (TypeError, ValueError): return ""

def nome_eco(e):
    """«F-101 ECO - <nº> - <códigos> - <FORN> - <cód. fornecedor novo> - REV.<rr>» (como as ECOs da pasta)."""
    d = e["dados"]; its = [i for i in d["itens"] if i.get("code")]; i0 = its[0] if its else _item_vazio()
    partes = [f"F-101 ECO - {d.get('numero') or 'S-N'}", " ".join(_seguro(i.get("code_novo") or i["code"]) for i in its) or "ITEM", forn_arquivo(d.get("fornecedor")) or "FORNECEDOR"]
    if i0.get("forn_novo"): partes.append(_seguro(i0["forn_novo"]).upper())
    partes.append(f"REV.{_rev2(i0.get('rev_nova')) or '00'}")
    return " - ".join(partes)

def nome_anexo(code, forn, forn_code, rev, ext, prefixo=""):
    """Desenho para o e-mail e para Desenhos: «RED - AMD0128 - EWIN - DYF51676 - REV.05.pdf» (update 33 · Q5: com DES/RED na frente)."""
    partes = [prefixo, _seguro(code).upper(), forn_arquivo(forn)] + ([_seguro(forn_code).upper()] if forn_code else []) + ([f"REV.{_rev2(rev)}"] if _rev2(rev) else [])
    return " - ".join(p for p in partes if p) + ext

def prefixo_origem(code, fornecedor=""):
    """Update 33 · Q4: DES ou RED no nome do desenho da ECO. Vale a origem (Desenhos) do desenho vigente do fornecedor ou, sem ele, do desenho mais
    recente do código; sem origem, o tipo do código em DES/R-D (DESENVOLVIMENTO → DES); sem nada, RED (a ECO altera um desenho que já existe)."""
    import drawings, kinds
    code = (code or "").strip().upper()
    if not code: return "RED"
    vig = _desenho_vigente(code, fornecedor) if fornecedor else None
    ids = [vig["id"]] if vig else [f["id"] for f in drawings._rows_for(code)]
    o = next((r["origin"] for i in ids for r in [q1("SELECT origin FROM drawing_files WHERE id=?", (i,))] if r and r["origin"]), None)
    if not o:          # o mesmo código pode estar em DES com um fornecedor e em R-D com outro: vale a linha do fornecedor da ECO; sem ela, só se todas concordam
        tipos = [(kinds.normalize_kind(r["suggestion"]), _chave(r["supplier"])) for r in q("SELECT suggestion, supplier FROM rd_projects WHERE upper(code)=?", (code,))]
        tipos = [t for t in tipos if t[0]]
        meus = [k for k, f in tipos if fornecedor and f == _chave(fornecedor)] or ([k for k, _ in tipos] if len({k for k, _ in tipos}) == 1 else [])
        o = meus[0] if meus else None
    return "DES" if o == kinds.DES else "RED"

# ---------------- dados do item ----------------
def _forn(nome, longo=""):
    import rd
    return rd._forn(nome, longo or nome)

_POS = [(r"\bDIANT(?:EIRO|\.)?", "FRONT"), (r"\bTRAS(?:EIRO|\.)?", "REAR"), (r"\bLD\b", "RH"), (r"\bLE\b", "LH")]
def posicao_en(desc_en, desc_pt):
    """Posição em inglês para a aba SUPPLIER: a descrição inglesa do catálogo sem «SHOCK ABSORBER» (REAR RH/LH); sem ela, traduz TRAS./DIANT./LD/LE."""
    t = re.sub(r"\s*(SHOCK\s+ABSORBERS?|STRUTS?)\s*$", "", (desc_en or "").upper()).strip()
    if t: return t
    t = (desc_pt or "").upper()
    if not re.search(r"DIANT|TRAS|\bLD\b|\bLE\b", t): return ""
    out = [en for pat, en in _POS if re.search(pat, t)]
    lados = [x for x in out if x in ("RH", "LH")]; frente = [x for x in out if x not in ("RH", "LH")]
    return " ".join(frente + (["/".join(lados)] if lados else []))

def desenhos_do_item(code):
    """Desenhos do código em Desenhos, com fornecedor, código do fornecedor e revisão lidos do nome do arquivo."""
    import drawings, validacao
    out = []
    for f in drawings._rows_for(code):
        lido = validacao.ler_nome(f["filename"], code)
        out.append({"id": f["id"], "nome": f["filename"], "ext": f["ext"], "rev_num": f["rev_num"], "rev_label": f["rev_label"], "fornecedor": lido.get("supplier") or "",
                    "forn_code": lido.get("supplier_code") or "", "rev": int(lido["rev"]) if str(lido.get("rev") or "").isdigit() else None})
    return out

def _desenho_vigente(code, fornecedor):
    """O desenho vigente do fornecedor: o de maior revisão entre os do código cujo nome traz o fornecedor (PDF antes de imagem)."""
    k = _chave(fornecedor)
    cands = [x for x in desenhos_do_item(code) if k and _chave(x["fornecedor"]) == k]
    if not cands: return None
    return sorted(cands, key=lambda x: (-(x["rev"] if x["rev"] is not None else x["rev_num"]), x["ext"] != ".pdf", -x["id"]))[0]

def item(code, fornecedor=""):
    """Tudo o que o app sabe do código: descrição, posição em inglês, códigos por fornecedor, desenhos e o vigente do fornecedor."""
    code = (code or "").strip().upper()
    if not code: raise ValueError("Informe o código.")
    p = q1("SELECT perfect_code, description, description_en FROM products WHERE upper(perfect_code)=?", (code,)) or {}
    sis = q("SELECT supplier_name, erp_code, item_type, supplier_code, description FROM supplier_items WHERE upper(erp_code) IN (?, ?)", (code, "MP-" + code))
    pa = next((s for s in sis if (s["erp_code"] or "").upper() == code and s.get("description")), None)
    desc = (pa or {}).get("description") or p.get("description") or ""
    if not desc:
        r = q1("SELECT description FROM rd_projects WHERE upper(code)=? AND description IS NOT NULL", (code,)); desc = (r or {}).get("description") or ""
    codigos = {}
    for s in sis:
        f = _forn(s["supplier_name"]); c = (s["supplier_code"] or "").strip().upper()
        if f and c and _chave(c) != _chave(code) and not c.startswith("MP-"): codigos.setdefault(f, c)
    vig = _desenho_vigente(code, fornecedor) if fornecedor else None
    return {"code": code, "desc": desc.strip().upper(), "pos_en": posicao_en(p.get("description_en"), p.get("description") or desc), "codigos": codigos,
            "no_catalogo": bool(p), "desenhos": desenhos_do_item(code), "vigente": vig}

def _n(x):
    try: return float(x or 0)
    except (TypeError, ValueError): return 0.0
def _fmt(n): return f"{int(round(n)):,}".replace(",", ".")

def dicas(code, fornecedor=""):
    """Dados para decidir os impactos (nenhum vem marcado): estoque, vendas de 12 meses, trânsito, pedidos em aberto, fornecedores e garantia.
    Também o último pedido em aberto do fornecedor (vai na aba SUPPLIER)."""
    code = (code or "").strip().upper(); cods = (code, "MP-" + code); kf = _chave(fornecedor); out = {}
    def seguro(f):
        try: return f()
        except Exception: return None
    est = seguro(lambda: q1("SELECT sum(stock_total) s FROM ds_situacao WHERE upper(code)=?", (code,)))
    if est and est["s"] is not None:
        out["estoque"] = {"texto": f"{_fmt(_n(est['s']))} un. em estoque" if _n(est["s"]) > 0 else "Sem estoque"}
    desde = (_hoje() - datetime.timedelta(days=365)).isoformat()
    v = seguro(lambda: q1("SELECT sum(qty) s FROM ds_vendas WHERE upper(code)=? AND sale_date>=?", (code, desde)))
    if v is not None: out["mercado"] = {"texto": f"{_fmt(_n(v['s']))} un. vendidas em 12 meses" if _n(v["s"]) > 0 else "Sem vendas em 12 meses"}
    emb = seguro(lambda: q("""SELECT supplier, sum(qty) s, min(eta_date) eta FROM ds_embarques WHERE upper(code) IN (?, ?) AND arrival_date IS NULL
                               AND coalesce(status_macro,'') NOT LIKE '03%' GROUP BY supplier""", cods))
    if emb is not None:
        tot = sum(_n(r["s"]) for r in emb); meu = sum(_n(r["s"]) for r in emb if kf and _chave(_forn(r["supplier"])) == kf)
        eta = min((r["eta"] for r in emb if r["eta"]), default=None)
        out["transito"] = {"texto": (f"{_fmt(tot)} un. em trânsito" + (f" ({fornecedor}: {_fmt(meu)})" if kf and meu != tot else "") + (f", chegada a partir de {_dmy(eta)}" if eta else ""))
                           if tot > 0 else "Nada em trânsito", "sugere": "S" if tot > 0 else "N"}
    ped = seguro(lambda: q("""SELECT pedido, supplier, supplier_name, order_date, qty_pending, qty_transit FROM ds_compras WHERE upper(code) IN (?, ?)
                               AND (coalesce(qty_pending,0) > 0 OR coalesce(qty_transit,0) > 0) ORDER BY order_date DESC""", cods))
    if ped is None:
        ped = seguro(lambda: q("""SELECT pedido, supplier, '' supplier_name, order_date, qty_pending, 0 qty_transit FROM ds_compras WHERE upper(code) IN (?, ?)
                                   AND coalesce(qty_pending,0) > 0 ORDER BY order_date DESC""", cods))
    if ped is not None:
        meus = [r for r in ped if kf and _chave(_forn(r["supplier"], r.get("supplier_name"))) == kf]
        pend = sum(_n(r["qty_pending"]) for r in ped)
        txt = (f"{len({r['pedido'] for r in ped})} pedido(s) em aberto, {_fmt(pend)} un." + (f" ({fornecedor}: {len({r['pedido'] for r in meus})})" if kf else "")) if ped else "Nenhum pedido em aberto"
        out["pedidos"] = {"texto": txt, "sugere": "S" if ped else "N"}
        if meus: out["ultimo_pedido"] = {"numero": meus[0]["pedido"], "data": (meus[0]["order_date"] or "")[:10]}
    sis = seguro(lambda: q("SELECT DISTINCT supplier_name FROM supplier_items WHERE upper(erp_code)=? AND coalesce(item_type,'PA')<>'MP'", (code,)))
    if sis is not None:
        fs = sorted({_forn(r["supplier_name"]) for r in sis if r["supplier_name"]} - {None})
        out["fornecedor"] = {"texto": ("Fornecedores: " + ", ".join(fs)) if fs else "Sem fornecedor cadastrado"}
    g = seguro(lambda: q1("SELECT count(*) n, sum(qty) s FROM ds_garantia WHERE upper(code)=? AND event_date>=? AND upper(coalesce(kind,''))='GARANTIA' AND upper(coalesce(verdict,''))='PROCEDENTE'", (code, desde)))
    if g is not None: out["garantia"] = {"texto": f"{g['n']} garantia(s) procedente(s) em 12 meses ({_fmt(_n(g['s']))} un.)" if g["n"] else "Nenhuma garantia procedente em 12 meses"}
    return out

def _dmy(iso):
    try: return datetime.date.fromisoformat(str(iso)[:10]).strftime("%d/%m/%Y")
    except ValueError: return str(iso or "")

# ---------------- ECO (rascunho) ----------------
def novo(by=None, dados=None):
    """ECO nova em rascunho: nº sugerido (o maior das pastas + 1, editável) e o último elaborador que este usuário usou."""
    ensure()
    d = _completar(dict(dados or {}))
    if not dados or not dados.get("numero"): d["numero"] = proximo_numero()
    if not dados or not dados.get("elaborador"):
        ult = q1("SELECT dados FROM ecos WHERE created_by=? ORDER BY id DESC", (by,)) if by else None
        if ult:
            el = json.loads(ult["dados"] or "{}").get("elaborador")
            if el: d["elaborador"] = el
    with db.session() as c:
        eid = c.execute("INSERT INTO ecos(numero,status,dados,created_by,updated_at) VALUES(?,?,?,?,?)", (d["numero"], "rascunho", json.dumps(d, ensure_ascii=False), by, _agora())).lastrowid
    shutil.rmtree(os.path.join(DIR, str(int(eid))), ignore_errors=True)          # o SQLite reaproveita o id de uma ECO apagada
    return eid

def _arquivo(eid, nome):
    p = os.path.join(DIR, str(int(eid)), nome)
    return p if os.path.isfile(p) else None

def _versoes(eid, d):
    out = []
    for i, _ in enumerate(d["pares"]):
        x = {}
        for lado in ("atual", "proposto"):
            p = _arquivo(eid, f"par{i}_{lado}.png"); x[lado] = int(os.path.getmtime(p) * 1000) if p else 0
        out.append(x)
    return out

def obter(eid):
    e = _row(eid); d = e["dados"]
    e["status_label"] = STATUS.get(e["status"], e["status"]); e["nome"] = nome_eco(e); e["img_ver"] = _versoes(eid, d)
    e["anexos"] = sorted(os.listdir(os.path.join(DIR, str(eid), "anexos"))) if os.path.isdir(os.path.join(DIR, str(eid), "anexos")) else []
    e["falta"] = pendencias(e); e["email"] = email(e) if e["status"] != "rascunho" else None
    e["situacao"] = situacao(e["status"], d); e["situacao_label"] = SITUACOES[e["situacao"]]
    e["pasta_rel"] = _rel(e["pasta"]) if e.get("pasta") else None
    e["prefixos"] = {i["code"]: prefixo_origem(i["code"], d.get("fornecedor")) for i in d["itens"] if i.get("code")}          # update 33: DES/RED da prévia dos anexos
    return e

_CAMPOS = ("numero", "prioridade", "elaborador", "revisor", "fornecedor", "descricao", "resumo", "overview", "production", "stock", "ultimo_pedido", "ultimo_pedido_data", "subir", "corpo",
           "familia", "overview_fonte")
def salvar(eid, patch):
    """Rascunho: campos do cabeçalho, textos, itens (com impactos), o código de cada par de desenhos e (update 27) o par LD/LE, a família e as medidas."""
    e = _row(eid); d = e["dados"]; campos = {}
    if e["status"] != "rascunho" and set(patch) - {"corpo"}: raise ValueError("Esta ECO já foi gerada. Use «Nova ECO a partir desta» para outra alteração.")
    code0, revs0 = d["itens"][0]["code"], (d["itens"][0]["rev_atual"], d["itens"][0]["rev_nova"])
    for k in _CAMPOS:
        if k not in patch: continue
        v = patch[k]
        if k == "numero":
            v = int(v) if str(v or "").strip().isdigit() else None; campos["numero"] = v
        elif k == "subir": v = bool(v)
        elif k == "prioridade": v = str(v or "").upper()[:1]; v = v if v in dict(PRIORIDADES) else ""
        elif k == "fornecedor": v = _forn(str(v or "").strip()) or ""
        elif k == "familia": v = str(v or "").strip().upper(); d["familia_fonte"] = ""; d["familia_escolhida"] = True
        elif k == "overview_fonte": v = v if v in ("ia", "google") else ""
        else: v = str(v or "").strip() if k not in ("descricao", "overview", "corpo") else str(v or "").strip("\n ")
        d[k] = v
    if "overview_fonte" in patch: d["overview_auto"] = d["overview"] if d["overview_fonte"] else ""
    elif "overview" in patch and d["overview"] != d.get("overview_auto"): d["overview_fonte"] = ""          # digitado: deixa de ser tradução automática
    if patch.get("resumo_sug"): d["resumo_auto"] = d["resumo"]          # resumo sugerido pelo app: continua acompanhando as medidas
    if "itens" in patch:
        its = []
        for i in (patch["itens"] or [])[:MAX_ITENS]:
            x = _item_vazio()
            for k in ("code", "desc", "pos_en", "code_novo", "forn_atual", "forn_novo", "obs", "par_de"): x[k] = str(i.get(k) or "").strip().upper() if k != "obs" else str(i.get(k) or "").strip()
            for k in ("rev_atual", "rev_nova"):
                x[k] = int(i[k]) if str(i.get(k) if i.get(k) is not None else "").strip().isdigit() else None
            ops = {k: {v for v, _ in op} for k, _c, _t, op in IMPACTOS}
            x["imp"] = {k: (str((i.get("imp") or {}).get(k) or "").upper() if str((i.get("imp") or {}).get(k) or "").upper() in ops[k] else "") for k in ops}
            its.append(x)
        d["itens"] = its or [_item_vazio()]
        k = _idx_par(d)          # o par segue as revisões do item 1 enquanto estiverem iguais às dele
        if k is not None:
            for n, campo in enumerate(("rev_atual", "rev_nova")):
                if d["itens"][k][campo] == revs0[n]: d["itens"][k][campo] = d["itens"][0][campo]
    if "par" in patch:          # «Incluir o par» ligado / desligado
        if patch["par"]: d.pop("par_tirado", None)
        else: d["par_tirado"] = d["itens"][0]["code"]
    if "itens" in patch or "par" in patch:
        if d["itens"][0]["code"] != code0 or "par" in patch or "par_ok" not in d: _apos_codigo(eid, d)
    if "medidas" in patch:
        d["medidas"] = _limpar_medidas(patch["medidas"], len(d["pares"])); _textos_auto(d)
    if "pares_n" in patch:          # «+ outro par» / tirar o último par
        n = max(1, min(4, int(patch["pares_n"] or 1)))
        while len(d["pares"]) < n: d["pares"].append(_par_vazio())
        for i in range(n, len(d["pares"])):
            for lado in ("atual", "proposto"):
                for x in glob.glob(os.path.join(DIR, str(eid), f"par{i}_{lado}*")): os.remove(x)
        d["pares"] = d["pares"][:n]
    campos["dados"] = d; _gravar(eid, **campos)
    return obter(eid)

# ---------------- par LD/LE (update 27 · Q2/Q3) ----------------
def _idx_par(d): return next((n for n, i in enumerate(d["itens"]) if n and i.get("par_de")), None)

def _par_info(code):
    """O outro lado do código pela Validação (planilha Lados; sem ela, a aplicação do servidor): {code, lado, meu, fonte, de} ou None."""
    import validacao
    try: pr = validacao.par(code)
    except Exception: pr = None
    if not pr or _chave(pr["code"]) == _chave(code): return None
    return {"code": pr["code"].upper(), "lado": validacao.LADO_CURTO.get(pr["side"], ""), "meu": validacao.LADO_CURTO.get(pr["meu_lado"], ""), "fonte": pr["fonte"], "de": code.upper()}

def _mover_pares(eid, d, de, delta):
    """Renomeia os arquivos dos pares de desenhos a partir do índice `de` (delta +1 abre um lugar; −1 fecha) e leva junto as marcas das medidas."""
    p = os.path.join(DIR, str(int(eid)))
    idx = range(len(d["pares"]) - 1, de - 1, -1) if delta > 0 else range(de, len(d["pares"]))
    for k in idx:
        for x in glob.glob(os.path.join(p, f"par{k}_*")):
            os.replace(x, os.path.join(p, f"par{k + delta}_" + os.path.basename(x)[len(f"par{k}_"):]))
    for m in d.get("medidas") or []:
        novo = {}
        for k, v in (m.get("pos") or {}).items():
            par, _, lado = k.partition(":"); par = int(par)
            novo[f"{par + delta if par >= de else par}:{lado}"] = v
        m["pos"] = novo

def _tirar_par(eid, d, k):
    for x in glob.glob(os.path.join(DIR, str(int(eid)), f"par{k}_*")): os.remove(x)
    for lado in ("atual", "proposto"): _tirar_marcas(d, k, lado)
    if k < len(d["pares"]) and len(d["pares"]) > 1:
        _mover_pares(eid, d, k + 1, -1); d["pares"].pop(k)
    d["itens"].pop(k)

def _incluir_par(eid, d, info):
    """O par entra como 2º item (revisões, impactos e observação do item 1) com um par de desenhos só dele: o vigente vem de Desenhos."""
    if len(d["itens"]) >= MAX_ITENS or len(d["pares"]) >= 4: info["sem_lugar"] = True; return
    i0 = d["itens"][0]; x = _item_vazio()
    x.update(code=info["code"], par_de=i0["code"], rev_atual=i0["rev_atual"], rev_nova=i0["rev_nova"], imp=dict(i0["imp"]), obs=i0["obs"])
    d["itens"].insert(1, x); _mover_pares(eid, d, 1, +1); d["pares"].insert(1, _par_vazio())
    vig = _desenho_vigente(x["code"], d["fornecedor"]) if d["fornecedor"] else None
    if vig:
        try: _usar(eid, d, 1, vig["id"])
        except ValueError: pass
    _completar_item(d, x)

def _sync_par(eid, d):
    """Item 1 com lado (LD ou LE) e par conhecido: o par entra como 2º item, salvo se foi tirado para este código. Código trocado: o par antigo sai."""
    code = d["itens"][0]["code"]; info = _par_info(code) if code else None
    k = _idx_par(d)
    if k is None and info:          # já está nos itens (ECO a partir de outra, digitado à mão): vira o par
        k = next((n for n, i in enumerate(d["itens"]) if n and _chave(i["code"]) == _chave(info["code"])), None)
        if k is not None: d["itens"][k]["par_de"] = code
    quer = bool(info) and d.get("par_tirado") != code
    if k is not None and (not quer or _chave(d["itens"][k]["code"]) != _chave(info["code"])):
        _tirar_par(eid, d, k); k = None
    if quer and k is None: _incluir_par(eid, d, info)
    if info: info["incluido"] = _idx_par(d) is not None
    d["par_lado"] = info; d["par_ok"] = True

def familia_do_item(*codes):
    """Família da última validação do código (ou do par): {v, fonte} ou None."""
    for c in [c for c in codes if c]:
        try: r = q1("SELECT family, code, updated_at FROM validacoes WHERE upper(code)=upper(?) AND coalesce(family,'')<>'' ORDER BY updated_at DESC, id DESC", (c,))
        except Exception: return None
        if r: return {"v": r["family"].upper(), "fonte": f"da última validação do {r['code'].upper()} ({_dmy(r['updated_at'])})"}
    return None

def _apos_codigo(eid, d):
    """Código do item 1 definido ou trocado: par LD/LE e família (a escolhida à mão fica)."""
    _sync_par(eid, d)
    if not d.get("familia_escolhida"):
        f = familia_do_item(d["itens"][0]["code"], (d.get("par_lado") or {}).get("code"))
        d["familia"], d["familia_fonte"] = (f["v"], f["fonte"]) if f else ("", "")

# ---------------- medidas alteradas e textos automáticos (update 27 · Q4/Q5) ----------------
def _regiao(v):
    """Região da medida no desenho, em frações da imagem: [x, y, largura, altura] (update 28). O ponto do update 27 vira um quadrado pequeno."""
    try:
        v = [float(a) for a in v]
        if len(v) == 2: v = [v[0] - 0.02, v[1] - 0.02, 0.04, 0.04]
        x, y, w, h = v[:4]
    except (TypeError, ValueError): return None
    if w < 0: x, w = x + w, -w
    if h < 0: y, h = y + h, -h
    x0, y0, x1, y1 = max(0.0, x), max(0.0, y), min(1.0, x + w), min(1.0, y + h)
    return [round(x0, 4), round(y0, 4), round(x1 - x0, 4), round(y1 - y0, 4)] if x1 - x0 >= 0.004 and y1 - y0 >= 0.004 else None

def _tirar_marcas(d, i, lado):
    for m in d.get("medidas") or []: (m.get("pos") or {}).pop(f"{int(i)}:{lado}", None)

def _limpar_medidas(lst, npares):
    out = []
    for m in (lst or [])[:25]:
        nome = re.sub(r"\s+", " ", str((m or {}).get("nome") or "")).strip()[:60]
        if not nome and not (m or {}).get("livre"): continue          # a medida fora da lista fica enquanto o nome é digitado
        pos = {}
        for k, v in ((m.get("pos") or {}).items() if isinstance(m.get("pos"), dict) else []):
            par, _, lado = str(k).partition(":"); lado = lado or "proposto"          # update 27 guardava só o par (desenho novo)
            r = _regiao(v)
            if r and par.isdigit() and int(par) < npares and lado in ("atual", "proposto"): pos[f"{int(par)}:{lado}"] = r
        out.append({"n": len(out) + 1, "nome": nome, "atual": str(m.get("atual") or "").strip()[:40], "nova": str(m.get("nova") or "").strip()[:40],
                    "livre": bool(m.get("livre")), "pos": pos})
    return out

def _mm(v):
    v = str(v or "").strip()
    return v + " mm" if re.fullmatch(r"-?\d+(?:[.,]\d+)?", v) else v

_ACAO = (("alteracao", "Alteração"), ("inclusao", "Inclusão"), ("exclusao", "Exclusão"))
def textos_medidas(meds):
    """(1ª frase da descrição, resumo do e-mail) pelas medidas: «Alteração da medida LMAX: 455 → 460 mm.» e «alteração da medida LMAX (455 → 460 mm)».
    Só a nova = inclusão; só a atual = exclusão. Números ganham « mm»."""
    ms = [m for m in meds or [] if m.get("nome") and (str(m.get("atual") or "").strip() or str(m.get("nova") or "").strip())]
    if not ms: return "", ""
    tipo = lambda m: "alteracao" if str(m.get("atual") or "").strip() and str(m.get("nova") or "").strip() else "inclusao" if str(m.get("nova") or "").strip() else "exclusao"
    def val(m):
        if tipo(m) != "alteracao": return _mm(m.get("nova") or m.get("atual"))
        a, n = str(m["atual"]).strip(), str(m["nova"]).strip()
        return f"{a} → {_mm(n)}" if _mm(a) != a and _mm(n) != n else f"{_mm(a)} → {_mm(n)}"          # «455 → 460 mm»
    grupos = []
    for k, rot in _ACAO:
        g = [m for m in ms if tipo(m) == k]
        if g: grupos.append(f"{rot} da{'s' if len(g) > 1 else ''} medida{'s' if len(g) > 1 else ''} " + "; ".join(f"{m['nome']}: {val(m)}" for m in g))
    frase = "; ".join(grupos[:1] + [g[:1].lower() + g[1:] for g in grupos[1:]]) + "."
    if len(ms) == 1: resumo = f"{dict(_ACAO)[tipo(ms[0])].lower()} da medida {ms[0]['nome']} ({val(ms[0])})"
    else:
        nomes = [m["nome"] for m in ms]; t = {tipo(m) for m in ms}
        resumo = f"{dict(_ACAO)[t.pop()].lower() if len(t) == 1 else 'alteração'} das medidas {', '.join(nomes[:-1])} e {nomes[-1]}"
    return frase, resumo

def _textos_auto(d):
    """A 1ª frase da descrição e o resumo acompanham as medidas enquanto forem os que o app escreveu (o que foi digitado fica)."""
    frase, resumo = textos_medidas(d["medidas"]); ant = d.get("desc_auto") or ""; desc = d["descricao"]
    if not desc.strip() or (ant and desc.startswith(ant)):
        resto = desc[len(ant):].strip() if ant and desc.startswith(ant) else ""
        d["descricao"] = (frase + (" " + resto if resto else "")).strip(); d["desc_auto"] = frase
    if not d["resumo"].strip() or d["resumo"] == d.get("resumo_auto"): d["resumo"] = resumo; d["resumo_auto"] = resumo

def _marcas(d, i, lado):
    k = f"{int(i)}:{lado}"
    return [(m["n"], m["pos"][k]) for m in d.get("medidas") or [] if (m.get("pos") or {}).get(k)]

def _png_marcado(eid, d, i, lado):
    """PNG do desenho (par i, lado) com as regiões das medidas: retângulo de borda vermelha sem preenchimento e o nº numa etiqueta acima do canto
    esquerdo (update 28). Vai no F-101 e no anexo; Desenhos recebe o arquivo limpo. Sem região, o PNG limpo."""
    p = _arquivo(eid, f"par{int(i)}_{lado}.png"); regs = _marcas(d, i, lado)
    if not p or not regs: return p
    from PIL import Image, ImageDraw
    import validacao
    with Image.open(p) as im: img = im.convert("RGB"); img.load()
    W, H = img.size; dr = ImageDraw.Draw(img); vermelho = (231, 43, 59)
    traco = max(2, round(W * 0.0018)); tag = max(14, round(W * 0.009)); ft = validacao._fonte(round(tag * 0.72))
    for n, (x, y, w, h) in regs:
        x0, y0, x1, y1 = x * W, y * H, (x + w) * W, (y + h) * H
        dr.rectangle([x0, y0, x1, y1], outline=vermelho, width=traco)
        t = str(n); tw = max(tag, dr.textlength(t, font=ft) + tag * 0.4)
        caixa = [x0, y0 - tag - 2, x0 + tw, y0 - 2]
        if caixa[1] < 0: caixa = [x0, y1 + 2, x0 + tw, y1 + 2 + tag]          # sem espaço acima: a etiqueta vai embaixo
        dr.rectangle(caixa, fill=(255, 255, 255), outline=vermelho, width=max(1, tag // 12))
        dr.text(((caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2), t, fill=vermelho, font=ft, anchor="mm")
    out = os.path.join(DIR, str(int(eid)), f"par{int(i)}_{lado}_marcado.png")
    img.save(out, optimize=True)
    return out

def copiar_desenho(eid, i, de):
    """«Usar o mesmo desenho do LD»: o desenho novo do par `de` vale também para o par i (cópia do arquivo; as marcas vêm junto)."""
    e = _row(eid); d = e["dados"]; i, de = int(i), int(de)
    if e["status"] != "rascunho": raise ValueError("Esta ECO já foi gerada.")
    if not (0 <= i < len(d["pares"]) and 0 <= de < len(d["pares"])) or i == de: raise ValueError("Par de desenhos inválido.")
    src = d["pares"][de]["proposto"]; orig = next(iter(glob.glob(os.path.join(DIR, str(eid), f"par{de}_proposto_original.*"))), None)
    if not src["nome"] or not orig: raise ValueError("Envie primeiro o desenho novo do item 1.")
    _salvar_lado(eid, i, "proposto", orig, src["nome"], src["ext"])
    d["pares"][i]["proposto"] = {**src, "file_id": None, "copia_de": de}
    it, base = d["itens"][i] if i < len(d["itens"]) else d["itens"][0], d["itens"][de] if de < len(d["itens"]) else d["itens"][0]
    if not it["forn_novo"]: it["forn_novo"] = src["forn_code"] or base["forn_novo"]
    if it["rev_nova"] is None: it["rev_nova"] = src["rev"] if src["rev"] is not None else base["rev_nova"]
    for m in d["medidas"]:
        r = (m.get("pos") or {}).get(f"{de}:proposto")
        if r: m["pos"][f"{i}:proposto"] = list(r)
    _gravar(eid, dados=d)
    return obter(eid)

# ---------------- enviada ao revisor (update 27 · Q7) ----------------
def marcar_enviada(eid, by=None, desfazer=False):
    """Depois de mandar o e-mail pelo Gmail: a ECO gerada vira «Enviada» (o app não envia nada; só registra). `desfazer` volta para «Aguardando»."""
    e = _row(eid); d = e["dados"]
    if e["status"] == "rascunho": raise ValueError("Gere a ECO antes de marcá-la como enviada.")
    if desfazer: d.pop("enviada_em", None); d.pop("enviada_por", None)
    else: d["enviada_em"] = _agora(); d["enviada_por"] = by
    _gravar(eid, dados=d)
    return obter(eid)

def _salvar_lado(eid, i, lado, origem, nome, ext):
    """Copia o arquivo original para a pasta da ECO e faz o PNG do F-101."""
    import validacao
    p = _pasta(eid)
    for x in glob.glob(os.path.join(p, f"par{i}_{lado}*")): os.remove(x)
    orig = os.path.join(p, f"par{i}_{lado}_original{ext}")
    if hasattr(origem, "save"): origem.save(orig)
    else: shutil.copy2(origem, orig)
    try: img = validacao._png_de(orig, ext)
    except Exception as ex:
        os.remove(orig); raise ValueError(f"Não foi possível abrir o desenho ({ex}).")
    img.save(os.path.join(p, f"par{i}_{lado}.png"), optimize=True)

def _aplicar_lido(d, i, lado, nome, lido, code_lido=None):
    """O que o nome do arquivo diz vai para o par e, se ainda vazio, para o item do mesmo índice (ou o primeiro)."""
    par = d["pares"][i][lado]
    par["forn_code"] = lido.get("supplier_code") or ""; par["rev"] = int(lido["rev"]) if str(lido.get("rev") or "").isdigit() else None
    it = d["itens"][i] if i < len(d["itens"]) else d["itens"][0]
    if code_lido and not it["code"]: it["code"] = code_lido
    if lido.get("supplier") and not d["fornecedor"]: d["fornecedor"] = _forn(lido["supplier"])
    if lado == "proposto":
        if par["forn_code"] and not it["forn_novo"]: it["forn_novo"] = par["forn_code"]
        if par["rev"] is not None and it["rev_nova"] is None: it["rev_nova"] = par["rev"]
    else:
        if par["forn_code"] and not it["forn_atual"]: it["forn_atual"] = par["forn_code"]
        if par["rev"] is not None and it["rev_atual"] is None: it["rev_atual"] = par["rev"]
    return it

def _completar_item(d, it):
    """Descrição, posição, código do fornecedor e revisões pelo que o app sabe do código."""
    if not it["code"]: return
    try: info = item(it["code"], d["fornecedor"])
    except ValueError: return
    it["desc"] = it["desc"] or info["desc"]; it["pos_en"] = it["pos_en"] or info["pos_en"]
    cf = info["codigos"].get(_forn(d["fornecedor"])) if d["fornecedor"] else None
    if cf and not it["forn_atual"]: it["forn_atual"] = cf
    if it["rev_atual"] is not None and it["rev_nova"] is None: it["rev_nova"] = it["rev_atual"] + 1
    if it["rev_nova"] is not None and it["rev_atual"] is None and it["rev_nova"] > 0: it["rev_atual"] = it["rev_nova"] - 1
    if not it["forn_novo"] and it["forn_atual"] and not it.get("par_de"): it["forn_novo"] = it["forn_atual"]          # o par espera o desenho novo dele

def enviar_desenho(eid, i, lado, storage):
    """Desenho do par i (lado atual | proposto). Lê do nome: código, fornecedor, código do fornecedor e revisão. O Proposto sem Atual busca o vigente
    do fornecedor em Desenhos. Devolve a ECO e o que foi lido."""
    import drawings, validacao
    e = _row(eid); d = e["dados"]
    if e["status"] != "rascunho": raise ValueError("Esta ECO já foi gerada.")
    if lado not in ("atual", "proposto"): raise ValueError("Lado inválido.")
    i = int(i)
    if not 0 <= i < len(d["pares"]): raise ValueError("Par de desenhos inválido.")
    nome = os.path.basename((storage.filename or "").replace("\\", "/")); ext = os.path.splitext(nome)[1].lower()
    if ext not in _EXT: raise ValueError("Envie o desenho em PDF, PNG ou JPG.")
    code0 = d["itens"][0]["code"]
    _salvar_lado(eid, i, lado, storage, nome, ext)
    _tirar_marcas(d, i, lado)          # desenho trocado: as regiões dele ficam para marcar de novo
    codes = drawings.parse_name(nome, drawings.known_codes())["codes"]
    it0 = d["itens"][i] if i < len(d["itens"]) else d["itens"][0]
    code = it0["code"] or (codes[0] if codes else "")
    lido = validacao.ler_nome(nome, code)
    d["pares"][i][lado].update(nome=nome, ext=ext, file_id=None)
    it = _aplicar_lido(d, i, lado, nome, lido, code)
    auto = None
    if lado == "proposto" and not d["pares"][i]["atual"]["nome"] and it["code"] and d["fornecedor"]:
        vig = _desenho_vigente(it["code"], d["fornecedor"])
        if vig:
            _usar(eid, d, i, vig["id"]); auto = vig
    _completar_item(d, it)
    if d["itens"][0]["code"] != code0 or "par_ok" not in d: _apos_codigo(eid, d)
    _gravar(eid, dados=d)
    out = obter(eid); out["lido"] = {**lido, "code": code, "nome": nome}; out["atual_auto"] = auto
    return out

def _usar(eid, d, i, file_id):
    import drawings, validacao
    f, p = drawings.file_path(file_id)
    if not f: raise ValueError("Desenho não encontrado em Desenhos.")
    ext = (f["ext"] or os.path.splitext(f["filename"])[1]).lower()
    if ext not in _EXT: raise ValueError("Este arquivo de Desenhos não é PDF nem imagem.")
    _salvar_lado(eid, i, "atual", p, f["filename"], ext); _tirar_marcas(d, i, "atual")
    d["pares"][i]["atual"].update(nome=f["filename"], ext=ext, file_id=file_id)
    it = d["itens"][i] if i < len(d["itens"]) else d["itens"][0]
    lido = validacao.ler_nome(f["filename"], it["code"])
    _aplicar_lido(d, i, "atual", f["filename"], lido)

def usar_desenho(eid, i, file_id):
    """«Atual» trocado por outro desenho de Desenhos."""
    e = _row(eid); d = e["dados"]
    if e["status"] != "rascunho": raise ValueError("Esta ECO já foi gerada.")
    i = int(i)
    if not 0 <= i < len(d["pares"]): raise ValueError("Par de desenhos inválido.")
    _usar(eid, d, i, int(file_id))
    it = d["itens"][i] if i < len(d["itens"]) else d["itens"][0]; _completar_item(d, it)
    _gravar(eid, dados=d)
    return obter(eid)

def tirar_desenho(eid, i, lado):
    e = _row(eid); d = e["dados"]
    if e["status"] != "rascunho": raise ValueError("Esta ECO já foi gerada.")
    i = int(i)
    if lado not in ("atual", "proposto") or not 0 <= i < len(d["pares"]): raise ValueError("Desenho inválido.")
    for x in glob.glob(os.path.join(DIR, str(eid), f"par{i}_{lado}*")): os.remove(x)
    _tirar_marcas(d, i, lado)
    d["pares"][i][lado] = _lado_vazio(); _gravar(eid, dados=d)
    return obter(eid)

TELA = 1400
def imagem(eid, i, lado, tela=True):
    """PNG do desenho (ou, com `tela`, um JPEG leve para a tela)."""
    if lado not in ("atual", "proposto"): return None
    p = _arquivo(eid, f"par{int(i)}_{lado}.png")
    if not p or not tela: return p
    t = p[:-4] + "_tela.jpg"
    if not os.path.isfile(t) or os.path.getmtime(t) < os.path.getmtime(p):
        from PIL import Image
        with Image.open(p) as im: img = im.convert("RGB"); img.load()
        if img.width > TELA: img = img.resize((TELA, round(img.height * TELA / img.width)), Image.LANCZOS)
        img.save(t, "JPEG", quality=86, optimize=True)
    return t

def descartar(eid):
    """Apaga um rascunho (só rascunho) e a pasta dele no app."""
    e = _row(eid)
    if e["status"] != "rascunho": raise ValueError("Só um rascunho pode ser descartado.")
    with db.session() as c: c.execute("DELETE FROM ecos WHERE id=?", (eid,))
    shutil.rmtree(os.path.join(DIR, str(int(eid))), ignore_errors=True)

# ---------------- textos (Claude ou regra) ----------------
def resumo_regra(descricao):
    """Resumo sem a IA: a descrição sem o ponto final, com a primeira letra minúscula, até ~90 caracteres. Longa, corta na última vírgula, ponto e vírgula
    ou dois-pontos antes disso (se sobrar uma frase); senão na última palavra, sem terminar em artigo ou preposição."""
    t = re.sub(r"\s+", " ", (descricao or "")).strip().rstrip(".")
    if len(t) > 90:
        corte = max(t.rfind(x, 0, 90) for x in (",", ";", ":"))
        if corte >= 30: t = t[:corte]
        else:
            t = t[:90].rsplit(" ", 1)[0]
            while re.search(r"\s(o|a|os|as|de|da|do|das|dos|e|em|no|na|com|para|por|ao|à|um|uma)$", t, re.I): t = t.rsplit(" ", 1)[0]
    return (t[:1].lower() + t[1:]).strip() if t else ""

SCHEMA_TXT = {"type": "object", "additionalProperties": False, "required": ["overview", "resumo"],
              "properties": {"overview": {"type": "string"}, "resumo": {"type": "string"}}}
SISTEMA_TXT = """Você ajuda a engenharia da PERFECT (amortecedores automotivos) a escrever a ECO, a notificação de alteração de engenharia de um desenho vigente, enviada ao fornecedor chinês.
Recebe a descrição da alteração em português e devolve:
- overview: a mesma descrição em inglês técnico, claro e curto, como um engenheiro escreveria para o fornecedor. Mantenha números, unidades (mm) e códigos como estão.
  Exemplo: «Inclusão da medida em destaque: entre a capa e a solda do suporte, mínimo de 13mm.» → «Inclusion of the highlighted dimension: between the cover and the bracket weld, minimum of 13 mm.»
- resumo: em português, minúsculo no início, de 4 a 12 palavras, para o assunto do e-mail e para completar a frase «Segue a ECO para aprovação diante da <resumo>.».
  Comece por um substantivo feminino (inclusão, alteração, correção, atualização, padronização…). Exemplo: «inclusão da cota de 13 mm entre o suporte e a capa protetora».
Não invente informação que não está na descrição."""

def _chamar_claude(texto):
    """Uma chamada à Messages API (Claude Opus 5.5, esforço baixo, saída em JSON pelo esquema). Os testes substituem esta função."""
    import anthropic
    try:
        import data_pipeline; data_pipeline.load_env()
    except Exception: pass
    client = anthropic.Anthropic()
    try:
        msg = client.beta.messages.create(model=MODELO_IA, max_tokens=4000, system=SISTEMA_TXT, messages=[{"role": "user", "content": texto}],
                                          output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA_TXT}},
                                          betas=["server-side-fallback-2026-07-01"], fallbacks="default")
    except anthropic.AuthenticationError: raise ValueError("A chave da API do Claude foi recusada. Confira ANTHROPIC_API_KEY no ~/.perfect_shock_data/.env.")
    except anthropic.RateLimitError: raise ValueError("Limite de uso da API do Claude atingido agora. Tente de novo em alguns minutos.")
    except anthropic.APIConnectionError: raise ValueError("Sem conexão com a API do Claude. Escreva o texto em inglês.")
    except anthropic.APIStatusError as ex: raise ValueError(f"A API do Claude respondeu com erro {ex.status_code}. Escreva o texto em inglês.")
    if msg.stop_reason == "refusal": raise ValueError("O Claude não traduziu este texto. Escreva o texto em inglês.")
    t = next((b.text for b in msg.content if b.type == "text"), "")
    try: return json.loads(t)
    except json.JSONDecodeError: raise ValueError("A resposta do Claude veio em formato inesperado. Tente de novo.")

def _traduzir_google(texto):
    """Update 27 · Q1: tradução pt → en pelo endpoint livre do Google Tradutor (sem chave). Os testes substituem esta função."""
    import urllib.request
    u = "https://translate.googleapis.com/translate_a/single?" + urllib.parse.urlencode({"client": "gtx", "sl": "pt", "tl": "en", "dt": "t", "q": texto})
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=8) as r: dados = json.loads(r.read().decode("utf-8"))
        t = "".join(p[0] for p in dados[0] if p and p[0]).strip()
    except Exception as ex: raise ValueError(f"O Google Tradutor não respondeu ({type(ex).__name__}): use «Traduzir no Google» ou escreva o overview.")
    if not t: raise ValueError("O Google Tradutor devolveu o texto vazio: use «Traduzir no Google» ou escreva o overview.")
    return t

def link_google(texto):
    """Página do Google Tradutor com o texto pronto (quando a tradução automática falha)."""
    return "https://translate.google.com/?" + urllib.parse.urlencode({"sl": "pt", "tl": "en", "text": texto or "", "op": "translate"}, quote_via=urllib.parse.quote)

def sugerir_textos(eid):
    """Overview (inglês) e resumo pela descrição: o Claude, se ligado e pronto; senão (ou se falhar), o Google Tradutor; sem os dois, só o resumo.
    O resumo vem das medidas alteradas quando há (update 27). Quem chama decide o que troca (a tela pergunta antes de trocar o que foi digitado)."""
    e = _row(eid); d = e["dados"]
    if not d["descricao"].strip(): raise ValueError("Escreva a descrição da alteração primeiro.")
    res_med = textos_medidas(d["medidas"])[1]
    ia = ia_disponivel(); fonte = "regra"; aviso = None; r = {"overview": "", "resumo": res_med or resumo_regra(d["descricao"])}
    if ia["ok"]:
        try:
            x = _chamar_claude(f"Descrição da alteração:\n{d['descricao']}"); fonte = "ia"
            r = {"overview": str(x.get("overview") or "").strip(), "resumo": res_med or str(x.get("resumo") or "").strip().rstrip(".") or r["resumo"]}
        except ValueError as ex: aviso = str(ex)
    if not r["overview"]:
        try: r["overview"] = _traduzir_google(d["descricao"]); fonte = "google"
        except ValueError as ex: aviso = (aviso + " " if aviso else "") + str(ex)
    return {"overview": r["overview"], "resumo": r["resumo"], "fonte": fonte, "ia": ia, "aviso": aviso, "traduzir": link_google(d["descricao"])}

# ---------------- pendências e geração ----------------
def pendencias(e):
    """O que falta para gerar (a tela desabilita o botão e mostra a lista)."""
    d = e["dados"]; f = []
    if not d.get("numero"): f.append("Nº da ECO")
    if not d.get("prioridade"): f.append("Prioridade")
    if not d.get("fornecedor"): f.append("Fornecedor")
    if not d.get("descricao"): f.append("Descrição")
    if not d.get("overview"): f.append("Overview (inglês)")
    if not d.get("resumo"): f.append("Resumo do e-mail")
    if not d.get("production"): f.append("Production")
    if not d.get("stock"): f.append("Stock")
    its = [i for i in d["itens"] if i.get("code")]
    if not its: f.append("Código do item")
    nomes = {k: t for k, _c, t, _o in IMPACTOS}
    for n, i in enumerate(its):
        falta = [nomes[k] for k in nomes if not i["imp"].get(k)]
        if falta: f.append(("Impactos: " if len(its) == 1 else f"Impactos de {i['code']}: ") + ", ".join(falta))
        if i.get("rev_atual") is None or i.get("rev_nova") is None: f.append(f"Revisões de {i['code']}")
    if not any(p["atual"]["nome"] and p["proposto"]["nome"] for p in d["pares"]): f.append("Desenho Atual e Proposto")
    else:
        for n, p in enumerate(d["pares"]):
            if bool(p["atual"]["nome"]) == bool(p["proposto"]["nome"]): continue
            it = d["itens"][n] if n < len(d["itens"]) and d["itens"][n]["code"] else d["itens"][0]
            quem = (d.get("par_lado") or {}).get("lado") if it.get("par_de") else ""
            f.append(f"Desenho {'novo' if not p['proposto']['nome'] else 'vigente'} do {quem or it['code'] or f'par {n + 1}'}")
    return f

def _lado_img(eid, d, lado):
    """Os desenhos de um lado, lado a lado numa imagem só (um par = o próprio desenho)."""
    from PIL import Image
    ims = []
    for i, p in enumerate(d["pares"]):
        a = _png_marcado(eid, d, i, lado)
        if a and p[lado]["nome"]:
            with Image.open(a) as im: x = im.convert("RGB"); x.load()
            ims.append(x)
    if len(ims) <= 1: return ims[0] if ims else None
    h = max(x.height for x in ims); ims = [x.resize((round(x.width * h / x.height), h)) for x in ims]
    gap = round(h * 0.03); out = Image.new("RGB", (sum(x.width for x in ims) + gap * (len(ims) - 1), h), (255, 255, 255)); x0 = 0
    for x in ims: out.paste(x, (x0, 0)); x0 += x.width + gap
    return out

def _estender_dv(ws, faixas):
    """A validação de dados das colunas de impacto vale só na linha 10 do modelo: passa a valer nas linhas dos itens."""
    from openpyxl.worksheet.cell_range import MultiCellRange
    for dv in ws.data_validations.dataValidation:
        s = str(dv.sqref)
        if s in faixas: dv.sqref = MultiCellRange(faixas[s])

def _copiar_linha(ws, de, para, merges):
    from copy import copy
    for col in range(1, 15):
        ws.cell(para, col)._style = copy(ws.cell(de, col)._style)
    for m in merges: ws.merge_cells(m.format(r=para))
    ws.row_dimensions[para].height = ws.row_dimensions[de].height or 25.5

def _pagina(ws, area):
    ws.print_area = area
    ws.page_setup.orientation = "landscape"; ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 1

def _valor_rev(r): return int(r) if r is not None else None

def _montar(eid, e, xlsx):
    import openpyxl, validacao
    if not os.path.isfile(MODELO):
        alt = os.path.join(G_REAL, os.path.basename(MODELO))
        if not os.path.isfile(alt): raise ValueError("Modelo F-101 não encontrado em bases_exemplo\\ECO.")
        os.makedirs(os.path.dirname(MODELO), exist_ok=True); shutil.copy2(alt, MODELO)
    d = e["dados"]; its = [i for i in d["itens"] if i.get("code")]; hoje = _hoje()
    wb = openpyxl.load_workbook(MODELO); ws, sp = wb["ECO - PERFECT"], wb["ECO - SUPPLIER"]
    # ---- aba PERFECT
    ws["C3"] = int(d["numero"]); ws["G3"] = d["prioridade"]; ws["C4"] = d["elaborador"]; ws["C5"] = d["revisor"] or REVISOR
    for c in ("G4", "G5"): ws[c] = hoje; ws[c].number_format = "dd/mm/yyyy"
    ws["N4"] = "X" if d["aprovacao"] != "rejeitado" else None; ws["N5"] = "X" if d["aprovacao"] == "rejeitado" else None
    ws["C6"] = d["descricao"]
    ws["A7"] = "Fornecedor que será acionado:"; ws["E7"] = d["fornecedor"]
    for n in range(MAX_ITENS):
        r = 10 + n
        if n >= len(its): ws.row_dimensions[r].hidden = True; continue
        i = its[n]; novo = i.get("code_novo") or i["code"]
        ws[f"A{r}"] = i["code"] + (f"\n{i['desc']}" if i.get("desc") else ""); ws[f"D{r}"] = _valor_rev(i["rev_atual"])
        ws[f"E{r}"] = novo + (f"\n{i['desc']}" if i.get("desc") else ""); ws[f"H{r}"] = _valor_rev(i["rev_nova"])
        for k, col, _t, _o in IMPACTOS:
            v = i["imp"].get(k); ws[f"{col}{r}"] = int(v) if k == "garantia" and str(v).isdigit() else v
    _estender_dv(ws, {f"{col}10": f"{col}10:{col}12" for _k, col, _t, _o in IMPACTOS})
    for dv in ws.data_validations.dataValidation:
        if str(dv.sqref) == "G3:H3": dv.formula1 = '"S,A,B,C,D"'
    pa, pp = _lado_img(eid, d, "atual"), _lado_img(eid, d, "proposto")
    if pa: validacao._por_imagem(ws, pa, "A15:G15")
    if pp: validacao._por_imagem(ws, pp, "I15:N15")
    _pagina(ws, "A1:N35")
    # ---- aba SUPPLIER
    sp["E6"] = d["overview"]; sp["E7"] = d["production"]; sp["E8"] = d["stock"]
    sp["E9"] = d["ultimo_pedido"] or "-"
    try: sp["H9"] = datetime.date.fromisoformat(d["ultimo_pedido_data"][:10]); sp["H9"].number_format = "dd/mm/yyyy"
    except (ValueError, TypeError): sp["H9"] = "-"
    for n in range(len(its)):          # linhas que sobram ficam como no modelo (a 13 é o espaço antes de «Current»)
        r = 12 + n
        if r > 12: _copiar_linha(sp, 12, r, ("A{r}:B{r}", "C{r}:D{r}", "F{r}:G{r}", "H{r}:I{r}", "K{r}:N{r}"))
        i = its[n]; pos = i.get("pos_en") or ""; novo = i.get("code_novo") or i["code"]
        sp[f"A{r}"] = i["code"] + (f"\n{pos}" if pos else ""); sp[f"C{r}"] = i.get("forn_atual") or None; sp[f"E{r}"] = _valor_rev(i["rev_atual"])
        sp[f"F{r}"] = novo + (f"\n{pos}" if pos else ""); sp[f"H{r}"] = i.get("forn_novo") or None; sp[f"J{r}"] = _valor_rev(i["rev_nova"]); sp[f"K{r}"] = i.get("obs") or None
    if pa: validacao._por_imagem(sp, pa, "A16:G16")
    if pp: validacao._por_imagem(sp, pp, "I16:N16")
    _pagina(sp, "A1:N25")
    try:
        from openpyxl.workbook.properties import CalcProperties
        wb.calculation = CalcProperties(fullCalcOnLoad=True)
    except Exception: pass
    wb.save(xlsx)

PS_PDF = r"""param([string]$x, [string]$p)
$e = New-Object -ComObject Excel.Application
$e.Visible = $false; $e.DisplayAlerts = $false
try {
  $wb = $e.Workbooks.Open($x)
  $e.CalculateFull()
  $wb.ExportAsFixedFormat(0, $p)
  $wb.Close($false)
} finally { $e.Quit(); [System.Runtime.InteropServices.Marshal]::ReleaseComObject($e) | Out-Null }
"""
def _pdf(xlsx, pdf):
    """PDF das duas abas pelo Excel do PC (uma página A4 deitada por aba)."""
    ps1 = os.path.join(DIR, "_excel_pdf.ps1"); os.makedirs(DIR, exist_ok=True)
    with open(ps1, "w", encoding="utf-8-sig") as fh: fh.write(PS_PDF)
    r = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1, os.path.abspath(xlsx), os.path.abspath(pdf)],
                       capture_output=True, text=True, timeout=240, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if r.returncode != 0 or not os.path.isfile(pdf): raise RuntimeError(((r.stderr or r.stdout or "Excel não respondeu").strip().splitlines() or ["Excel não respondeu"])[-1][:200])

def _anexos(eid, e, pdf):
    """Pasta dos anexos do e-mail: desenho novo e anterior de cada par com o nome do padrão, e o PDF da ECO."""
    d = e["dados"]; its = [i for i in d["itens"] if i.get("code")]; pasta = os.path.join(DIR, str(eid), "anexos")
    shutil.rmtree(pasta, ignore_errors=True); os.makedirs(pasta, exist_ok=True); nomes = []
    for n, p in enumerate(d["pares"]):
        it = its[n] if n < len(its) else its[0]
        for lado, rev, fc in (("proposto", it["rev_nova"], p["proposto"]["forn_code"] or it["forn_novo"]), ("atual", it["rev_atual"], p["atual"]["forn_code"] or it["forn_atual"])):
            orig = next(iter(glob.glob(os.path.join(DIR, str(eid), f"par{n}_{lado}_original.*"))), None)
            if not orig or not p[lado]["nome"]: continue
            if _marcas(d, n, lado): orig = _png_marcado(eid, d, n, lado)          # com regiões marcadas, o anexo leva as marcas
            code = it.get("code_novo") or it["code"]
            nome = nome_anexo(code, d["fornecedor"], fc, rev, ".pdf", prefixo_origem(it["code"], d["fornecedor"]))          # update 34 · Q1: sempre PDF
            if nome in nomes: nome = os.path.splitext(nome)[0] + f" ({n + 1})" + os.path.splitext(nome)[1]
            pdf_de_imagem(orig, os.path.join(pasta, nome)); nomes.append(nome)
    if pdf and os.path.isfile(pdf): shutil.copy2(pdf, os.path.join(pasta, os.path.basename(pdf))); nomes.append(os.path.basename(pdf))
    return nomes

def _subir(eid, e):
    """Desenho novo → Desenhos: nome do anexo, ligado ao código, fonte «ECO», uma revisão acima da maior já cadastrada."""
    import drawings, uuid
    d = e["dados"]; its = [i for i in d["itens"] if i.get("code")]; ids = []
    for n, p in enumerate(d["pares"]):
        orig = next(iter(glob.glob(os.path.join(DIR, str(eid), f"par{n}_proposto_original.*"))), None)
        if not orig or not p["proposto"]["nome"]: continue
        it = its[n] if n < len(its) else its[0]; code = it.get("code_novo") or it["code"]
        nome = nome_anexo(code, d["fornecedor"], p["proposto"]["forn_code"] or it["forn_novo"], it["rev_nova"], ".pdf", prefixo_origem(it["code"], d["fornecedor"]))
        tmp = os.path.join(drawings.TMP, "eco_" + uuid.uuid4().hex); os.makedirs(tmp, exist_ok=True)
        try:
            cp = os.path.join(tmp, drawings._safe(nome)); pdf_de_imagem(orig, cp)          # update 34 · Q1: imagem vira PDF de uma página
            k = drawings._key(code); top = max([f["rev_num"] for f in drawings._rows_for(k)], default=None)
            man = {"kind": "desenho", "files": [{"name": nome, "path": cp, "source": "ECO", "folder": ""}]}
            res = drawings.apply(man, {"0": {"codes": k, "rev": str(0 if top is None else top + 1)}})
            x = res["items"][0]
            if x["action"] != "duplicado":
                row = q1("SELECT id FROM drawing_files WHERE sha256=? AND source='ECO' ORDER BY id DESC", (x["sha"],))
                if row: ids.append(row["id"])
        finally: shutil.rmtree(tmp, ignore_errors=True)
    return ids

def destino(eid):
    """Para onde a ECO vai (sem criar nada): pasta do mês e nome dos arquivos."""
    e = _row(eid); nome = nome_eco(e)
    pasta = e["pasta"] if e["status"] != "rascunho" and e.get("pasta") else pasta_mes(criar=False)
    return {"pasta": pasta, "rel": _rel(pasta), "nome": nome, "existe": os.path.isfile(os.path.join(pasta, nome + ".xlsx")) or os.path.isfile(os.path.join(pasta, nome + ".pdf"))}

def gerar(eid, by=None, sobrescrever=False, pdf=True, _refazer=False):
    """Gera o F-101: xlsx e pdf na pasta do mês, anexos do e-mail e o desenho novo em Desenhos. Antes, confere o nº de novo (outra ECO pode ter usado)
    → {conflito, proximo}; arquivo de mesmo nome na pasta → {existe} (a tela pergunta e chama de novo com sobrescrever)."""
    e = _row(eid); d = e["dados"]
    if e["status"] != "rascunho" and not _refazer: raise ValueError("Esta ECO já foi gerada.")
    falta = pendencias(e)
    if falta: raise ValueError("Falta preencher: " + "; ".join(falta) + ".")
    if _numero_usado(int(d["numero"]), eid):
        return {"conflito": True, "numero": d["numero"], "proximo": proximo_numero()}
    nome = nome_eco(e)
    try: pasta = e["pasta"] if _refazer and e.get("pasta") else pasta_mes()
    except OSError as ex: raise ValueError(f"A pasta das ECOs não abriu ({RAIZ}): {ex.strerror or ex}. Confira se o G: está conectado.")
    if not sobrescrever and not _refazer and any(os.path.isfile(os.path.join(pasta, nome + x)) for x in (".xlsx", ".pdf")):
        return {"existe": True, "nome": nome, "rel": _rel(pasta)}
    local = _pasta(eid); xlsx = os.path.join(local, nome + ".xlsx"); pdf_local = os.path.join(local, nome + ".pdf"); aviso = []
    for x in glob.glob(os.path.join(local, "F-101 ECO*")): os.remove(x)
    _montar(eid, e, xlsx)
    pdf_ok = False
    if pdf:
        try: _pdf(xlsx, pdf_local); pdf_ok = True
        except Exception as ex: aviso.append(f"O Excel não respondeu ({ex}): o xlsx está pronto e o PDF não foi gerado.")
    copiados = []
    try:
        os.makedirs(pasta, exist_ok=True)
        for src in (xlsx, pdf_local if pdf_ok else None):
            if src: shutil.copy2(src, os.path.join(pasta, os.path.basename(src))); copiados.append(os.path.basename(src))
    except OSError as ex: aviso.append(f"Não deu para gravar em {pasta} ({ex.strerror or ex}): os arquivos ficaram só no app.")
    anexos = _anexos(eid, e, pdf_local if pdf_ok else None)
    ids = d.get("desenhos_ids") or []
    if d.get("subir") and not _refazer:
        try: ids = _subir(eid, e)
        except Exception as ex: aviso.append(f"O desenho novo não subiu para Desenhos ({ex}).")
    d["desenhos_ids"] = ids; d["copiados"] = copiados; d["gerada_por"] = by or d.get("gerada_por")
    status = "rejeitada" if d["aprovacao"] == "rejeitado" else "gerada"
    _gravar(eid, status=status, numero=int(d["numero"]), dados=d, xlsx=os.path.basename(xlsx), pdf=os.path.basename(pdf_local) if pdf_ok else None,
            pasta=pasta, aviso=" ".join(aviso) or None, gerada_em=e.get("gerada_em") if _refazer else _agora())
    out = obter(eid); out["gerou"] = {"copiados": copiados, "anexos": anexos, "desenhos": ids, "rel": _rel(pasta)}
    return out

def rejeitar(eid, by=None, pdf=True):
    """ECO rejeitada pelo revisor: mesmo nº, pasta e nomes, com X em Rejeitado (os arquivos são refeitos)."""
    e = _row(eid)
    if e["status"] == "rascunho": raise ValueError("Gere a ECO antes de marcá-la como rejeitada.")
    d = e["dados"]; d["aprovacao"] = "rejeitado"; d["rejeitada_por"] = by; d["rejeitada_em"] = _agora(); _gravar(eid, dados=d)
    return gerar(eid, by, sobrescrever=True, pdf=pdf, _refazer=True)

def nova_a_partir(by=None, eid=None, rel=None):
    """Rascunho novo a partir de uma ECO (do app ou de um F-101 da pasta): mesmos itens e fornecedor; o «novo» de lá vira o «atual» daqui."""
    if eid:
        base = _row(eid)["dados"]
    elif rel:
        base = _ler_f101(_abs(rel))
    else: raise ValueError("Escolha a ECO de origem.")
    its = []
    for i in base.get("itens") or []:
        x = {**_item_vazio(), "code": i.get("code_novo") or i.get("code") or "", "desc": i.get("desc") or "", "pos_en": i.get("pos_en") or "",
             "forn_atual": i.get("forn_novo") or i.get("forn_atual") or "", "rev_atual": i.get("rev_nova")}
        if x["rev_atual"] is not None: x["rev_nova"] = int(x["rev_atual"]) + 1
        its.append(x)
    dados = {"fornecedor": base.get("fornecedor") or "", "prioridade": base.get("prioridade") or "", "itens": its}
    nid = novo(by, dados)
    e = _row(nid); d = e["dados"]
    if d["itens"][0]["code"]: _apos_codigo(nid, d); _gravar(nid, dados=d)          # o par volta a ser o par (e ganha o desenho vigente dele)
    return nid

def _ler_f101(path):
    """Itens, fornecedor e prioridade de um F-101 da pasta (o resto é da ECO nova)."""
    import openpyxl
    if not path or not path.lower().endswith((".xlsx", ".xlsm")) or not os.path.isfile(path): raise ValueError("Use o arquivo .xlsx da ECO.")
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    try:
        ws = wb.worksheets[0]; sp = wb.worksheets[1] if len(wb.worksheets) > 1 else None
        val = lambda w, c: w[c].value if w is not None else None
        its = []
        for r in range(10, 13):
            a = str(val(ws, f"A{r}") or "").strip()
            if not a or "CÓDIGO" in a.upper(): continue
            linhas = a.split("\n"); e_ = str(val(ws, f"E{r}") or "").split("\n")
            num = lambda v: int(v) if isinstance(v, (int, float)) or str(v or "").strip().isdigit() else None
            x = {"code": linhas[0].strip().upper(), "desc": " ".join(linhas[1:]).strip().upper(), "code_novo": e_[0].strip().upper(),
                 "rev_atual": num(val(ws, f"D{r}")), "rev_nova": num(val(ws, f"H{r}"))}
            if x["rev_nova"] is None and x["rev_atual"] is not None: x["rev_nova"] = x["rev_atual"] + 1
            rs = r + 2
            if sp is not None and str(val(sp, f"A{rs}") or "").strip():
                x["pos_en"] = " ".join(str(val(sp, f"A{rs}")).split("\n")[1:]).strip().upper()
                x["forn_atual"] = str(val(sp, f"C{rs}") or "").strip().upper(); x["forn_novo"] = str(val(sp, f"H{rs}") or "").strip().upper()
            its.append(x)
        return {"fornecedor": _forn(str(val(ws, "E7") or "").strip()) or "", "prioridade": str(val(ws, "G3") or "").strip().upper()[:1], "itens": its}
    finally: wb.close()

# ---------------- lista e arquivos ----------------
_NOME = re.compile(r"^F-101\s*ECO\s*-\s*(\d{4,6})\s*-\s*(.*?)(?:\s*-\s*REV\.?\s*(\d+))?\s*$", re.I)

def _rel(p):
    try: return os.path.relpath(p, RAIZ)
    except ValueError: return None

def _dentro(p, raiz):
    a, r = os.path.normcase(os.path.abspath(p)), os.path.normcase(os.path.abspath(raiz))
    return a == r or a.startswith(r.rstrip("\\/") + os.sep)

def _abs(rel):
    """Caminho dentro da pasta das ECOs (nada fora dela)."""
    p = os.path.abspath(os.path.join(RAIZ, rel or ""))
    if not _dentro(p, RAIZ): raise ValueError("Arquivo fora da pasta das ECOs.")
    return p

def listagem(ano=None):
    """ECOs do ano: os F-101 das pastas de mês (xlsx e pdf do mesmo nome viram uma linha) e os rascunhos do app."""
    ensure(); ano = int(ano or _hoje().year); grupos = {}; erro = None
    base = _pasta_ano(ano)
    if not os.path.isdir(RAIZ): erro = f"A pasta das ECOs não abriu ({RAIZ}). Confira se o G: está conectado."
    for n, p in _arquivos_g((ano,)):
        stem, ext = os.path.splitext(os.path.basename(p)); k = (os.path.dirname(p), stem)
        g = grupos.setdefault(k, {"numero": n, "nome": stem, "mes": os.path.basename(os.path.dirname(p)) if os.path.dirname(p) != base else "", "xlsx": None, "pdf": None,
                                  "data": None})
        g["xlsx" if ext.lower() != ".pdf" else "pdf"] = _rel(p)
        try: g["data"] = max(g["data"] or "", datetime.datetime.fromtimestamp(os.path.getmtime(p)).date().isoformat())
        except OSError: pass
        m = _NOME.match(stem)
        if m:
            resto = [x.strip() for x in re.split(r"\s*-\s*", m.group(2)) if x.strip()]
            g["itens"] = resto[0] if resto else ""; g["fornecedor"] = resto[1] if len(resto) > 1 else ""; g["forn_code"] = resto[2] if len(resto) > 2 else ""
            g["rev"] = m.group(3)
    app = {}
    for r in q("SELECT id, numero, status, dados, xlsx, pdf, pasta, created_by, updated_at, gerada_em FROM ecos ORDER BY id DESC"):
        dd = _completar(json.loads(r["dados"] or "{}"))
        if r["status"] != "rascunho" and r["pasta"]:
            k = (r["pasta"], os.path.splitext(r["xlsx"] or "")[0])
            if k in grupos: grupos[k].update(id=r["id"], status=r["status"], resumo=dd["resumo"], enviada=bool(dd.get("enviada_em"))); continue
        if r["status"] == "rascunho" or (r["gerada_em"] or "")[:4] == str(ano):
            app[r["id"]] = {"id": r["id"], "numero": r["numero"], "status": r["status"], "nome": nome_eco({"dados": dd}), "mes": "", "enviada": bool(dd.get("enviada_em")),
                            "itens": " ".join(i["code"] for i in dd["itens"] if i["code"]), "fornecedor": dd["fornecedor"], "resumo": dd["resumo"],
                            "data": (r["updated_at"] or "")[:10], "xlsx": None, "pdf": None, "por": r["created_by"]}
    linhas = sorted(grupos.values(), key=lambda g: (-g["numero"], g["nome"]))
    for g in linhas: g.setdefault("status", "gerada"); g.setdefault("itens", ""); g.setdefault("fornecedor", "")
    return {"ano": ano, "linhas": list(app.values()) + linhas, "erro": erro, "raiz": RAIZ, "anos": _anos()}

def itens_alterados(f=None):
    """Update 27 · Q6: histórico dos itens alterados pelas ECOs feitas no app (as da pasta do G: ficam fora), uma linha por item (o par também).
    Filtros: q (busca), fornecedor, medida («__livre» = fora da lista), ano e situacao. A contagem por situação usa os outros filtros."""
    ensure(); f = {k: str(v or "").strip() for k, v in (f or {}).items()}; todas = []
    for r in q("SELECT id, numero, status, dados, xlsx, pdf, updated_at, gerada_em FROM ecos ORDER BY coalesce(gerada_em, updated_at) DESC, id DESC"):
        d = _completar(json.loads(r["dados"] or "{}")); s = situacao(r["status"], d); data = (r["gerada_em"] or r["updated_at"] or "")[:10]
        meds = [{"nome": m["nome"], "atual": m.get("atual") or "", "nova": m.get("nova") or "", "livre": bool(m.get("livre"))} for m in d["medidas"] if m.get("nome")]
        for it in d["itens"]:
            if not it.get("code"): continue
            todas.append({"eco": r["id"], "numero": r["numero"], "code": it["code"], "code_novo": it.get("code_novo") or "", "desc": it.get("desc") or "", "par_de": it.get("par_de") or "",
                          "fornecedor": d["fornecedor"], "medidas": meds, "rev_atual": it["rev_atual"], "rev_nova": it["rev_nova"], "situacao": s, "situacao_label": SITUACOES[s],
                          "data": data, "ano": data[:4], "xlsx": bool(r["xlsx"]), "pdf": bool(r["pdf"]), "resumo": d["resumo"], "enviada_em": (d.get("enviada_em") or "")[:10]})
    def passa(l):
        if f.get("fornecedor") and _chave(l["fornecedor"]) != _chave(f["fornecedor"]): return False
        if f.get("ano") and l["ano"] != f["ano"]: return False
        if f.get("medida") == "__livre" and not any(m["livre"] for m in l["medidas"]): return False
        if f.get("medida") and f["medida"] != "__livre" and not any(not m["livre"] and m["nome"].upper() == f["medida"].upper() for m in l["medidas"]): return False
        if f.get("q"):
            txt = " ".join([str(l["numero"] or ""), l["code"], l["code_novo"], l["desc"], l["fornecedor"], l["par_de"], l["resumo"], *[m["nome"] for m in l["medidas"]]]).lower()
            if f["q"].lower() not in txt: return False
        return True
    base = [l for l in todas if passa(l)]
    linhas = [l for l in base if not f.get("situacao") or l["situacao"] == f["situacao"]]
    return {"linhas": linhas, "total": len(linhas), "ecos": len({l["eco"] for l in linhas}), "contagem": {k: sum(1 for l in base if l["situacao"] == k) for k in SITUACOES},
            "situacoes": SITUACOES, "fornecedores": sorted({l["fornecedor"] for l in todas if l["fornecedor"]}),
            "medidas": sorted({m["nome"].upper() for l in todas for m in l["medidas"] if not m["livre"]}), "tem_livre": any(m["livre"] for l in todas for m in l["medidas"]),
            "anos": sorted({l["ano"] for l in todas if l["ano"]}, reverse=True)}

def _anos():
    try: return sorted({int(m.group(1)) for n in os.listdir(RAIZ) for m in [re.match(r"^ECO (\d{4})$", n)] if m}, reverse=True) or [_hoje().year]
    except OSError: return [_hoje().year]

def arquivo(rel):
    """Arquivo de uma ECO da pasta (xlsx ou pdf), validado dentro da pasta das ECOs."""
    p = _abs(rel)
    if not os.path.isfile(p) or os.path.splitext(p)[1].lower() not in (".pdf", ".xlsx", ".xlsm", ".xls"): raise LookupError("Arquivo não encontrado.")
    return p

def arquivo_app(eid, nome):
    """Arquivo gerado (xlsx, pdf) ou anexo de uma ECO do app."""
    e = _row(eid)
    if nome in ("xlsx", "pdf"):
        n = e.get(nome); p = os.path.join(DIR, str(int(eid)), n) if n else None
    else:
        n = os.path.basename(nome or ""); p = os.path.join(DIR, str(int(eid)), "anexos", n)
    if not p or not os.path.isfile(p): raise LookupError("Arquivo não encontrado.")
    return p

def abrir_pasta(eid=None, rel=None, anexos=False):
    """Abre no Explorer a pasta do mês (dentro da pasta das ECOs) ou a pasta dos anexos de uma ECO do app."""
    if anexos:
        p = os.path.join(DIR, str(int(eid)), "anexos")
        if not os.path.isdir(p): raise ValueError("Os anexos ainda não foram montados: gere a ECO.")
    else:
        p = _abs(rel) if rel else (_row(eid).get("pasta") if eid else pasta_mes(criar=False))
        if p and os.path.isfile(p): p = os.path.dirname(p)
        if not p or not os.path.isdir(p): raise ValueError("A pasta não foi encontrada. Confira se o G: está conectado.")
        if not _dentro(p, RAIZ): raise ValueError("Pasta fora da pasta das ECOs.")
    os.startfile(p)

# ---------------- e-mail ----------------
def saudacao(hora=None):
    h = datetime.datetime.now().hour if hora is None else hora
    return "Bom dia" if h < 12 else "Boa tarde" if h < 18 else "Boa noite"

def meio_frase(t):
    """O resumo entra no meio da frase do e-mail: a 1ª letra vai para minúscula, salvo sigla («ZS», «PCD»)."""
    t = (t or "").strip()
    return t[:1].lower() + t[1:] if len(t) > 1 and t[0].isupper() and not t[1].isupper() else t

def corpo_padrao(resumo, hora=None):
    resumo = meio_frase(resumo)
    return (f"{saudacao(hora)}, Douglas!\n\nEspero que estejam bem!\n\nSegue a ECO para aprovação diante da {resumo}.\n\n"
            "Fico à disposição e no aguardo para seguir os próximos passos.\n\nDesde já agradeço!")

def email(e, hora=None):
    """Rascunho do e-mail (nada é enviado): para, cópia, assunto, corpo e o link do Gmail que abre a janela de escrever já preenchida."""
    d = e["dados"]; its = [i for i in d["itens"] if i.get("code")]
    assunto = f"ECO Nº {d.get('numero')} - {' / '.join(i.get('code_novo') or i['code'] for i in its)} ({d.get('resumo') or ''}) - {forn_arquivo(d.get('fornecedor'))}"
    if d["aprovacao"] == "rejeitado": assunto = "REJEITADA - " + assunto
    corpo = d.get("corpo") or corpo_padrao(d.get("resumo") or "", hora)
    cc = time_eco()
    url = "https://mail.google.com/mail/?" + urllib.parse.urlencode({"view": "cm", "fs": "1", "to": PARA, "cc": ",".join(cc), "su": assunto, "body": corpo}, quote_via=urllib.parse.quote)
    return {"para": PARA, "cc": cc, "assunto": assunto, "corpo": corpo, "gmail": url}
