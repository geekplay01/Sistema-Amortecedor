"""Update 9 · Monitoramento de IPI — aprovação do IPI dos itens em DESENVOLVIMENTO pela controladoria.

Universo: DESENVOLVIMENTO em andamento (sem ITEM RECEBIDO), famílias Amortecedor e Linha pesada, todas as marcas; um item = uma linha do servidor (ID).
Update 10 (30/11/2026): pendente precificação = negociação finalizada e o item ainda não passou para ITEM RECEBIDO nem PENDENTE INFORMAÇÃO DO ITEM
(Inmetro e validação não contam). Cada aprovador (Mariana e Gabriel Santos) assina o item pelo próprio sistema (tela /aprovacao-ipi); «IPI aprovado»
só com as duas assinaturas. A assinatura vale para o IPI assinado: se o IPI do servidor mudar, ela perde a validade. «Outro IPI» = com ressalva (volta
para o Italo; some sozinho quando o IPI do servidor muda). Depois de aprovado, a Mariana marca «Pendente aprovação Prexx» e «Aprovado Prexx».
O e-mail continua como aviso: a resposta da Mariana que aprova no corpo vale como a assinatura dela, e o código citado como ressalva.
O IPI do servidor é a sugestão cadastrada (pelo Douglas).
Sugestão pela aplicação (10,4 = leve e passeio; 2,6 = utilitário e pesado), nesta ordem: família Linha pesada · linha do catálogo · Fraga (caminhões e
ônibus) · palavras da aplicação · histórico do veículo no servidor (sem o próprio código) · 10,4 «conferir».
"""
import re, json, datetime, collections, urllib.parse
from queries import q, q1

LEVE, PESADO = 10.4, 2.6
CTRL = "FINALIZANDO CIT"
FUTUROS = ("EM COTAÇÃO", "PEDIDO CONFIRMADO")
APROVADORES = [{"chave": "mariana", "nome": "Mariana Agostinho", "email": "marianaagostinho@perfectbrasil.com.br", "papel": "para", "aprova": True},
               {"chave": "gabriel", "nome": "Gabriel Santos", "email": "gabrielsantos@perfectbrasil.com.br", "papel": "cc", "aprova": True}]
CHAVES = [a["chave"] for a in APROVADORES]
PREXX = "mariana"          # quem marca a etapa da Prexx
TEXTO = ("{saudacao} Mari!\nComo você está?\n\nPoderia nos auxiliar com a aprovação da sugestão de IPI dos itens da planilha em anexo?\n\n"
         "Fico à disposição caso haja qualquer dúvida.")
COLUNAS = ["ID", "CÓDIGO", "IPI", "FAMILIA", "MONTADORA", "VEICULO", "APLICAÇÃO", "MARCA", "DESCRIÇÃO", "ANO INICIAL", "ANO FINAL", "OEM", "COFAP", "MONROE", "NAKATA", "KAYABA"]
REFS = ("OEM", "COFAP", "MONROE", "NAKATA", "KAYABA")
SEM_RESPOSTA_DIAS = 7
_KW = re.compile(r"PICK.?UP|PICAPE|FURG[AÃ]O|CARGO|\bVAN\b|CAMINH[AÃ]O|CABINE|[ÔO]NIBUS|\bTRUCK\b", re.I)

SCHEMA = """
CREATE TABLE IF NOT EXISTS ipi_envios(id INTEGER PRIMARY KEY, criado_em TEXT NOT NULL, criado_por TEXT, assunto TEXT, itens INTEGER, confirmado_em TEXT, cancelado_em TEXT);
CREATE TABLE IF NOT EXISTS ipi_envio_itens(envio_id INTEGER NOT NULL REFERENCES ipi_envios(id) ON DELETE CASCADE, rd_id TEXT NOT NULL, code TEXT, ipi REAL,
  situacao TEXT NOT NULL DEFAULT 'enviado', PRIMARY KEY(envio_id, rd_id));
CREATE TABLE IF NOT EXISTS ipi_respostas(id INTEGER PRIMARY KEY, envio_id INTEGER NOT NULL REFERENCES ipi_envios(id) ON DELETE CASCADE, autor TEXT, recebido_em TEXT,
  texto TEXT, aprovou INTEGER NOT NULL DEFAULT 0, trecho TEXT, ressalvas TEXT, registrado_em TEXT, registrado_por TEXT);
-- update 10: assinatura de cada aprovador por item (ipi NULL = retirou a assinatura); pedido de outro IPI; etapa da Prexx; histórico de tudo
CREATE TABLE IF NOT EXISTS ipi_assinaturas(rd_id TEXT NOT NULL, aprovador TEXT NOT NULL, ipi REAL, em TEXT NOT NULL, por TEXT, PRIMARY KEY(rd_id, aprovador));
CREATE TABLE IF NOT EXISTS ipi_pedidos(rd_id TEXT PRIMARY KEY, code TEXT, ipi_de REAL, ipi REAL, obs TEXT, aprovador TEXT, em TEXT NOT NULL, por TEXT);
CREATE TABLE IF NOT EXISTS ipi_prexx(rd_id TEXT PRIMARY KEY, estado TEXT NOT NULL, em TEXT NOT NULL, por TEXT);
CREATE TABLE IF NOT EXISTS ipi_eventos(id INTEGER PRIMARY KEY, rd_id TEXT, code TEXT, acao TEXT NOT NULL, aprovador TEXT, ipi REAL, obs TEXT, em TEXT NOT NULL, por TEXT);
"""

def ensure():
    import database as db
    with db.session() as c: c.executescript(SCHEMA)

def _agora(): return datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

def _num(v):
    try: return round(float(str(v).replace(",", ".")), 2)
    except (TypeError, ValueError): return None


# ---------------- itens do servidor ----------------
def _linhas():
    """Linhas DES em andamento (Amortecedor e Linha pesada, todas as marcas) com ID, IPI do servidor e a linha do catálogo."""
    import rd
    out, vistos = [], set()
    for fam in ("amortecedor", "pesada"):
        w = " AND ".join(rd._univ("DESENVOLVIMENTO", {"linha": fam, "marca": "todas"}) + [rd.NAO_RECEBIDA])
        for r in q(f"""SELECT r.id rid, r.code, r.status, r.family, r.make, r.vehicle, r.application_text, r.brand, r.description, r.year_from, r.year_to, r.extra,
                       r.negotiation_substatus negociacao, p.catalog_line FROM rd_projects r LEFT JOIN products p ON p.id=r.product_id WHERE {w}""", {"kind": "DESENVOLVIMENTO"}):
            if r["rid"] in vistos: continue
            vistos.add(r["rid"]); e = {}
            try: e = json.loads(r["extra"] or "{}")
            except ValueError: pass
            r["id"] = str(e.get("ID") or f"L{r['rid']}"); r["ipi"] = _num(e.get("IPI")); r.pop("extra"); r["code"] = (r["code"] or "").strip().upper()
            out.append(r)
    return out

def _passou(status):
    """Já saiu da etapa do IPI: ITEM RECEBIDO ou PENDENTE INFORMAÇÃO DO ITEM (status que o servidor ainda não usa; a regra já o reconhece)."""
    s = (status or "").upper().strip()
    return s == "ITEM RECEBIDO" or ("PENDENTE" in s and "INFORMA" in s)

def pendente(l):
    """Pendente precificação (update 10 · Q1): negociação finalizada e ainda não passou da etapa (Inmetro e validação não contam)."""
    return "FINALIZAD" in (l.get("negociacao") or "").upper() and not _passou(l.get("status"))

def atual(l): return l["ipi"] if l.get("ipi") is not None else l.get("sug")

def _contexto():
    """Histórico de IPI por veículo e por código (todo o DES do servidor), classificação Fraga e IPI do Protheus (BI03)."""
    hist = collections.defaultdict(lambda: collections.defaultdict(collections.Counter))          # (montadora, veículo) → código → {ipi: n}
    for r in q("SELECT upper(trim(make)) mk, upper(trim(vehicle)) vh, upper(trim(code)) code, extra FROM rd_projects WHERE suggestion='DESENVOLVIMENTO' AND extra LIKE '%\"IPI\"%'"):
        try: v = _num(json.loads(r["extra"]).get("IPI"))
        except ValueError: v = None
        if v: hist[(r["mk"], r["vh"])][r["code"]][v] += 1
    fraga = {}
    try:
        for r in q("SELECT upper(trim(marca)) mk, upper(trim(veiculo)) vh, classificacao cl, COUNT(*) n FROM fraga_veiculos GROUP BY 1,2,3 ORDER BY n"): fraga[(r["mk"], r["vh"])] = r["cl"]
    except Exception: pass
    bi = {}
    try: bi = {r["c"]: _num(r["ipi"]) for r in q("SELECT upper(code) c, ipi FROM bi03")}
    except Exception: pass
    return {"hist": hist, "fraga": fraga, "bi03": bi}

def sugere(r, ctx):
    """(ipi sugerido, regra) pela aplicação."""
    if "PESADA" in (r.get("family") or "").upper(): return PESADO, "família Linha pesada"
    cl = (r.get("catalog_line") or "").upper()
    if "LEVE" in cl: return LEVE, "catálogo: linha leve"
    if "PICK" in cl or "UTILIT" in cl or "PESADA" in cl: return PESADO, "catálogo: " + r["catalog_line"].lower()
    vk = ((r.get("make") or "").upper().strip(), (r.get("vehicle") or "").upper().strip())
    fr = ctx["fraga"].get(vk)
    if fr in ("Caminhões", "Ônibus"): return PESADO, "Fraga: " + fr.lower()
    t = " ".join(str(r.get(k) or "") for k in ("vehicle", "application_text", "description"))
    m = _KW.search(t)
    if m and not re.search(r"EXCETO[^)]*" + re.escape(m.group(0)), t, re.I): return PESADO, f"aplicação: «{m.group(0).lower()}»"
    h = collections.Counter()
    for code, c in ctx["hist"].get(vk, {}).items():
        if code != r.get("code"): h.update(c)
    if len(h) == 1: v = next(iter(h)); n = sum(h.values()); return v, f"histórico do veículo ({n} {'item' if n == 1 else 'itens'})"
    if h: v = h.most_common(1)[0][0]; return v, "histórico do veículo, misto: " + ", ".join(f"{k:g}".replace(".", ",") + f" em {n}" for k, n in h.most_common())
    return LEVE, "padrão, conferir"


# ---------------- envios e respostas ----------------
def _situacoes():
    """{ID: {situacao, envio_id, enviado_em}} pelo envio CONFIRMADO mais recente de cada item."""
    out = {}
    for r in q("""SELECT i.rd_id, i.situacao, i.ipi, e.id envio_id, e.confirmado_em,
                  (SELECT MIN(registrado_em) FROM ipi_respostas x WHERE x.envio_id=e.id AND x.aprovou=1) respondido_em
                  FROM ipi_envio_itens i JOIN ipi_envios e ON e.id=i.envio_id
                  WHERE e.confirmado_em IS NOT NULL AND e.cancelado_em IS NULL ORDER BY e.confirmado_em, e.id"""):
        out[r["rd_id"]] = {"situacao": r["situacao"], "ipi": r["ipi"], "envio_id": r["envio_id"], "enviado_em": r["confirmado_em"], "respondido_em": r["respondido_em"]}
    return out

def envio_aberto():
    """Envio preparado (planilha baixada, Gmail aberto) e ainda não confirmado nem cancelado."""
    return q1("SELECT * FROM ipi_envios WHERE confirmado_em IS NULL AND cancelado_em IS NULL ORDER BY id DESC LIMIT 1")

_APROVA = re.compile(r"\b(aprov(?:ei|ado|ada|ados|adas|amos|o)|de acordo|pode(?:m)? seguir|pode(?:m)? cadastrar|liberad[oa]s?)\b", re.I)
_NEGA = re.compile(r"\b(n[ãa]o|nao|sem|ainda n[ãa]o|reprov\w*)\W+(?:\w+\W+){0,2}$", re.I)

def detecta(texto, codigos=()):
    """Resposta da aprovadora → {aprovou, trecho, ressalvas}. Só aprova se o CORPO disser que aprovou («aprovei», «aprovado», «de acordo»…) sem negação
    logo antes; códigos do envio citados no texto ficam com ressalva. O texto citado de e-mails anteriores (linhas com «>» e o que vem depois de «Em … escreveu:») é ignorado."""
    corpo = re.split(r"\n\s*(?:Em .{5,120} escreveu:|On .{5,120} wrote:|De: |From: )", texto or "", maxsplit=1)[0]
    corpo = "\n".join(l for l in corpo.splitlines() if not l.lstrip().startswith(">"))
    trecho, aprovou = None, False
    for m in _APROVA.finditer(corpo):
        if _NEGA.search(corpo[max(0, m.start() - 40):m.start()]): continue
        a, b = max(0, corpo.rfind("\n", 0, m.start()) + 1), corpo.find("\n", m.end())
        trecho, aprovou = corpo[a:b if b > 0 else len(corpo)].strip(), True; break
    cods = {str(c).upper() for c in codigos}
    ress = sorted({c for c in re.findall(r"\b[A-Z0-9]{2,5}\d{2,}[A-Z0-9]*\b", corpo.upper()) if c in cods})
    return {"aprovou": aprovou, "trecho": trecho, "ressalvas": ress}

def registrar_resposta(envio_id, autor, recebido_em, texto, por=None):
    """Guarda a resposta e, se o corpo aprova, passa os itens do envio para «aprovado» (os citados ficam «ressalva»)."""
    import database as db
    e = q1("SELECT * FROM ipi_envios WHERE id=? AND confirmado_em IS NOT NULL", (int(envio_id),))
    if not e: raise ValueError("Envio não encontrado ou ainda não confirmado.")
    codigos = [r["code"] for r in q("SELECT code FROM ipi_envio_itens WHERE envio_id=?", (e["id"],))]
    d = detecta(texto, codigos)
    with db.session() as c:
        c.execute("INSERT INTO ipi_respostas(envio_id,autor,recebido_em,texto,aprovou,trecho,ressalvas,registrado_em,registrado_por) VALUES(?,?,?,?,?,?,?,?,?)",
                  (e["id"], autor, recebido_em, texto, int(d["aprovou"]), d["trecho"], json.dumps(d["ressalvas"]), _agora(), por))
        if d["aprovou"]:
            c.execute("UPDATE ipi_envio_itens SET situacao='aprovado' WHERE envio_id=? AND situacao<>'aprovado'", (e["id"],))
            if d["ressalvas"]:
                c.execute(f"UPDATE ipi_envio_itens SET situacao='ressalva' WHERE envio_id=? AND upper(code) IN ({','.join('?' * len(d['ressalvas']))})", (e["id"], *d["ressalvas"]))
    return d

# ---------------- assinaturas pelo sistema (update 10) ----------------
def aprovador_de(user):
    """Qual aprovador é o usuário logado: o login é o e-mail, a parte antes do @ ou começa pelo primeiro nome (mariana…, gabriel…)."""
    u = ((user or {}).get("username") or "").lower().strip()
    if not u: return None
    for a in APROVADORES:
        if u in (a["email"], a["email"].split("@")[0]) or u.startswith(a["chave"]): return a["chave"]
    return None

def _estados(itens, sits):
    """Põe em cada item as assinaturas válidas, o pedido de outro IPI, a etapa da Prexx e a situação final (sit)."""
    A = collections.defaultdict(dict)
    for r in q("SELECT * FROM ipi_assinaturas"): A[r["rd_id"]][r["aprovador"]] = r
    P = {r["rd_id"]: r for r in q("SELECT * FROM ipi_pedidos")}
    X = {r["rd_id"]: r for r in q("SELECT * FROM ipi_prexx")}
    for l in itens:
        v, s, a = atual(l), sits.get(l["id"]) or {}, A.get(l["id"], {})
        em = s.get("situacao")
        l["enviado_em"] = s.get("enviado_em")
        l["ass"] = {}
        for k in CHAVES:
            r = a.get(k)
            if r: l["ass"][k] = {"em": r["em"], "via": "sistema", "por": r["por"] if r["por"] and aprovador_de({"username": r["por"]}) != k else None} if r["ipi"] is not None and r["ipi"] == v else None          # update 11: «por» = o master assinou por ele
            elif k == "mariana" and em == "aprovado" and s.get("ipi") == v: l["ass"][k] = {"em": s.get("respondido_em") or s.get("enviado_em"), "via": "e-mail"}          # o e-mail vale pelo IPI enviado
            else: l["ass"][k] = None
        l["ass_vencida"] = [k for k in CHAVES if a.get(k) and a[k]["ipi"] is not None and a[k]["ipi"] != v]
        p = P.get(l["id"])
        if p and p["ipi_de"] == v: l["pedido"] = {"ipi": p["ipi"], "obs": p["obs"], "por": p["aprovador"], "em": p["em"], "via": "sistema"}
        elif not p and em == "ressalva" and "mariana" not in a: l["pedido"] = {"ipi": None, "obs": "código citado na resposta do e-mail", "por": "mariana", "em": s.get("respondido_em"), "via": "e-mail"}
        else: l["pedido"] = None
        n = sum(1 for k in CHAVES if l["ass"][k])
        x = X.get(l["id"])
        if l["pedido"]: l["sit"] = "ressalva"
        elif n == len(CHAVES): l["sit"] = {"pend": "pxp", "ok": "pxok"}.get((x or {}).get("estado"), "aprovado")
        elif n: l["sit"] = "um"
        else: l["sit"] = "enviado" if em in ("enviado", "aprovado", "ressalva") else "prec"
        l["prexx"] = {"estado": x["estado"], "em": x["em"]} if x and l["sit"] in ("pxp", "pxok") else None
    return itens

def _itens():
    ctx = _contexto(); sits = _situacoes(); todas = _linhas()
    for l in todas: l["sug"], l["regra"] = sugere(l, ctx); l["bi03"] = ctx["bi03"].get(l["code"])
    itens = _estados([l for l in todas if pendente(l)], sits)
    return itens, todas

def acao(quem, tipo, ids, ipi_novo=None, obs=None, estado=None, por=None, admin=False):
    """Ação de um aprovador na tela dele. quem = chave do aprovador (None para o administrador). → {n}.
    assinar · desfazer (retira a própria assinatura) · outro (pede outro IPI: volta com ressalva) · retirar (o pedido) · prexx (estado pend/ok/None)."""
    import database as db
    itens = {l["id"]: l for l in _itens()[0]}
    ids = [str(i) for i in (ids or []) if str(i) in itens]
    if not ids: raise ValueError("Nenhum item pendente de precificação com esse ID.")
    if tipo in ("assinar", "desfazer", "outro") and quem not in CHAVES: raise PermissionError("Só os aprovadores assinam.")
    if tipo == "prexx" and quem != PREXX and not admin: raise PermissionError("Só a Mariana marca a etapa da Prexx.")
    agora, n, ev = _agora(), 0, []
    with db.session() as c:
        for i in ids:
            l = itens[i]; v = atual(l)
            if tipo == "assinar":
                if l["sit"] == "ressalva" or l["ass"].get(quem): continue
                c.execute("INSERT OR REPLACE INTO ipi_assinaturas(rd_id,aprovador,ipi,em,por) VALUES(?,?,?,?,?)", (i, quem, v, agora, por))
            elif tipo == "desfazer":
                if not l["ass"].get(quem): continue
                c.execute("INSERT OR REPLACE INTO ipi_assinaturas(rd_id,aprovador,ipi,em,por) VALUES(?,?,NULL,?,?)", (i, quem, agora, por))
                c.execute("DELETE FROM ipi_prexx WHERE rd_id=?", (i,))
            elif tipo == "outro":
                if ipi_novo not in (LEVE, PESADO): raise ValueError("Escolha 10,4 ou 2,6.")
                c.execute("INSERT OR REPLACE INTO ipi_pedidos(rd_id,code,ipi_de,ipi,obs,aprovador,em,por) VALUES(?,?,?,?,?,?,?,?)", (i, l["code"], v, ipi_novo, (obs or "").strip() or None, quem, agora, por))
                c.executemany("INSERT OR REPLACE INTO ipi_assinaturas(rd_id,aprovador,ipi,em,por) VALUES(?,?,NULL,?,?)", [(i, k, agora, por) for k in CHAVES])
                c.execute("DELETE FROM ipi_prexx WHERE rd_id=?", (i,))
            elif tipo == "retirar":
                p = l["pedido"]
                if not p or p["via"] != "sistema" or (p["por"] != quem and not admin): continue
                c.execute("DELETE FROM ipi_pedidos WHERE rd_id=?", (i,))
            elif tipo == "prexx":
                if l["sit"] not in ("aprovado", "pxp", "pxok"): continue
                if estado in ("pend", "ok"): c.execute("INSERT OR REPLACE INTO ipi_prexx(rd_id,estado,em,por) VALUES(?,?,?,?)", (i, estado, agora, por))
                else: c.execute("DELETE FROM ipi_prexx WHERE rd_id=?", (i,))
            else: raise ValueError("Ação desconhecida.")
            n += 1; ev.append((i, l["code"], tipo if tipo != "prexx" else f"prexx:{estado or 'nenhum'}", quem, ipi_novo if tipo == "outro" else v, obs, agora, por))
        c.executemany("INSERT INTO ipi_eventos(rd_id,code,acao,aprovador,ipi,obs,em,por) VALUES(?,?,?,?,?,?,?,?)", ev)
    return {"n": n}

def preparar_envio(por=None):
    """Cria (ou refaz) o envio aberto com todos os itens pendentes de precificação. Devolve {id, itens, assunto, gmail, xlsx}."""
    import database as db
    linhas = [l for l in tela({})["_todas"] if l["sit"] == "prec"]
    if not linhas: raise ValueError("Nenhum item pendente de precificação.")
    hoje = datetime.date.today(); assunto = f"Sugestão de IPI - Amortecedores - {hoje:%d/%m/%Y}"
    with db.session() as c:
        c.execute("UPDATE ipi_envios SET cancelado_em=? WHERE confirmado_em IS NULL AND cancelado_em IS NULL", (_agora(),))
        eid = c.execute("INSERT INTO ipi_envios(criado_em,criado_por,assunto,itens) VALUES(?,?,?,?)", (_agora(), por, assunto, len(linhas))).lastrowid
        c.executemany("INSERT INTO ipi_envio_itens(envio_id,rd_id,code,ipi,situacao) VALUES(?,?,?,?, 'enviado')",
                      [(eid, l["id"], l["code"], l["ipi"] if l["ipi"] is not None else l["sug"]) for l in linhas])
    return {"id": eid, "itens": len(linhas), "assunto": assunto, "gmail": gmail_url(assunto), "xlsx": f"/api/ipi/envio/{eid}.xlsx"}

def confirmar_envio(eid):
    import database as db
    with db.session() as c:
        n = c.execute("UPDATE ipi_envios SET confirmado_em=? WHERE id=? AND confirmado_em IS NULL AND cancelado_em IS NULL", (_agora(), int(eid))).rowcount
    if not n: raise ValueError("Envio não encontrado (já confirmado ou cancelado).")

def cancelar_envio(eid):
    import database as db
    with db.session() as c: c.execute("UPDATE ipi_envios SET cancelado_em=? WHERE id=? AND confirmado_em IS NULL", (_agora(), int(eid)))

def gmail_url(assunto, agora=None):
    """Nova mensagem do Gmail já preenchida (Para, Cópia, Assunto, texto); o anexo o usuário arrasta (link não anexa arquivo)."""
    h = (agora or datetime.datetime.now()).hour
    p = {"view": "cm", "fs": "1", "to": ",".join(a["email"] for a in APROVADORES if a["papel"] == "para"), "cc": ",".join(a["email"] for a in APROVADORES if a["papel"] == "cc"),
         "su": assunto, "body": TEXTO.format(saudacao="Bom dia" if h < 12 else "Boa tarde")}
    return "https://mail.google.com/mail/?" + urllib.parse.urlencode(p, quote_via=urllib.parse.quote)

def planilha(eid):
    """Anexo do e-mail no modelo IPI.xlsx: aba «AprovacaoIPI - dd-mm-aa», as 16 colunas, um item (ID) por linha. → (BytesIO, nome do arquivo)."""
    import io
    from openpyxl import Workbook
    from openpyxl.styles import Font
    e = q1("SELECT * FROM ipi_envios WHERE id=?", (int(eid),))
    if not e: raise ValueError("Envio não encontrado.")
    ids = {r["rd_id"]: r for r in q("SELECT rd_id, code, ipi FROM ipi_envio_itens WHERE envio_id=?", (e["id"],))}
    por_id = {l["id"]: l for l in _linhas()}; refs = _refs({x["code"] for x in ids.values()})
    d = datetime.datetime.strptime(e["criado_em"][:10], "%Y-%m-%d")
    wb = Workbook(); ws = wb.active; ws.title = f"AprovacaoIPI - {d:%d-%m-%y}"; ws.append(COLUNAS)
    for c in ws[1]: c.font = Font(bold=True)
    for rid, it in ids.items():
        l = por_id.get(rid, {}); rf = refs.get(it["code"], {})
        ws.append([int(rid) if str(rid).isdigit() else rid, it["code"], it["ipi"], l.get("family"), l.get("make"), l.get("vehicle"), l.get("application_text"), l.get("brand"),
                   l.get("description"), l.get("year_from"), l.get("year_to"), *[", ".join(rf.get(k, [])) or None for k in REFS]])
    for col, w in zip("ABCDEFGHIJKLMNOP", [8, 12, 6, 24, 16, 20, 28, 12, 40, 11, 11, 30, 18, 18, 18, 18]): ws.column_dimensions[col].width = w
    ws.freeze_panes = "A2"; bio = io.BytesIO(); wb.save(bio); bio.seek(0)
    return bio, f"{d:%Y%m%d} - APROVACAOIPI.xlsx"

SITUACAO = {"prec": "Pendente de aprovação", "enviado": "Enviado para aprovação", "um": "1 de 2 assinaturas", "ressalva": "Outro IPI pedido", "aprovado": "IPI aprovado",
            "pxp": "Pendente aprovação Prexx", "pxok": "Aprovado Prexx"}

def planilha_atual():
    """Planilha da tela dos aprovadores: os itens pendentes de controladoria de agora, no mesmo modelo (16 colunas) + a situação. → (BytesIO, nome)."""
    import io
    from openpyxl import Workbook
    from openpyxl.styles import Font
    t = tela({}); itens = t["_todas"]; prox = t["proximos"]; refs = _refs({l["code"] for l in itens + prox}); hoje = datetime.date.today()
    wb = Workbook(); ws = wb.active; ws.title = f"AprovacaoIPI - {hoje:%d-%m-%y}"; ws.append(COLUNAS + ["SITUAÇÃO"])
    for c in ws[1]: c.font = Font(bold=True)
    for l in sorted(itens, key=lambda x: (x["sit"] != "prec", x["code"])):
        rf = refs.get(l["code"], {})
        ws.append([int(l["id"]) if str(l["id"]).isdigit() else l["id"], l["code"], l["ipi"] if l["ipi"] is not None else l["sug"], l["family"], l["make"], l["vehicle"], l["application_text"],
                   l["brand"], l["description"], l["year_from"], l["year_to"], *[", ".join(rf.get(k, [])) or None for k in REFS], SITUACAO.get(l["sit"], l["sit"])])
    for col, w in zip("ABCDEFGHIJKLMNOPQ", [8, 12, 6, 24, 16, 20, 28, 12, 40, 11, 11, 30, 18, 18, 18, 18, 22]): ws.column_dimensions[col].width = w
    ws.freeze_panes = "A2"
    # update 14: segunda aba com os próximos cadastros (ainda sem negociação finalizada): IPI = o do servidor ou, sem ele, o sugerido; e o status
    wp = wb.create_sheet("Próximos"); wp.append(COLUNAS + ["STATUS"])
    for c in wp[1]: c.font = Font(bold=True)
    for l in sorted(prox, key=lambda x: (str(x.get("status") or ""), x["code"])):
        rf = refs.get(l["code"], {})
        wp.append([int(l["id"]) if str(l["id"]).isdigit() else l["id"], l["code"], atual(l), l["family"], l["make"], l["vehicle"], l["application_text"],
                   l["brand"], l["description"], l["year_from"], l["year_to"], *[", ".join(rf.get(k, [])) or None for k in REFS], l["status"]])
    for col, w in zip("ABCDEFGHIJKLMNOPQ", [8, 12, 6, 24, 16, 20, 28, 12, 40, 11, 11, 30, 18, 18, 18, 18, 20]): wp.column_dimensions[col].width = w
    wp.freeze_panes = "A2"; bio = io.BytesIO(); wb.save(bio); bio.seek(0)
    return bio, f"{hoje:%Y%m%d} - APROVACAOIPI.xlsx"

def _refs(codes):
    out = collections.defaultdict(lambda: collections.defaultdict(list)); codes = [c for c in codes if c]
    for i in range(0, len(codes), 800):
        part = codes[i:i + 800]
        try:
            rows = q(f"SELECT upper(code) c, upper(competitor) k, reference ref FROM concorrentes WHERE upper(code) IN ({','.join('?' * len(part))}) AND upper(competitor) IN ('OEM','COFAP','MONROE','NAKATA','KAYABA')", part)
        except Exception: rows = []
        for r in rows:
            if r["ref"] and r["ref"] not in out[r["c"]][r["k"]]: out[r["c"]][r["k"]].append(r["ref"])
    return out


# ---------------- tela ----------------
def _anomalias(itens, todas):
    a = {"srv": [], "protheus": [], "misto": [], "sem_ipi": [], "fora": [], "sem_resposta": []}
    for l in todas:
        if l["status"] in (CTRL, "PEDIDO CONFIRMADO") and l["ipi"] is None: a["sem_ipi"].append(l)
        if l["ipi"] is not None and l["ipi"] not in (LEVE, PESADO): a["fora"].append(l)
    for l in itens:
        if l["ipi"] is not None and l["ipi"] != l["sug"]: a["srv"].append(l)
        if l["bi03"] is not None and l["ipi"] is not None and l["bi03"] != l["ipi"]: a["protheus"].append(l)
        if "misto" in l["regra"]: a["misto"].append(l)
    lim = (datetime.datetime.now() - datetime.timedelta(days=SEM_RESPOSTA_DIAS)).strftime("%Y-%m-%d %H:%M:%S")
    a["sem_resposta"] = q("""SELECT e.id, e.assunto, e.confirmado_em, e.itens FROM ipi_envios e WHERE e.confirmado_em IS NOT NULL AND e.cancelado_em IS NULL AND e.confirmado_em < ?
                             AND NOT EXISTS(SELECT 1 FROM ipi_respostas r WHERE r.envio_id=e.id AND r.aprovou=1)""", (lim,))
    return a

def _aprovadores(itens):
    """Cada aprovador com quantos itens já assinou (dos que pedem assinatura: sem pedido de outro IPI)."""
    alvo = [l for l in itens if l["sit"] != "ressalva"]
    out = []
    for a in APROVADORES:
        n = sum(1 for l in alvo if l["ass"].get(a["chave"]))
        est = "nada" if not alvo else "aprovou" if n == len(alvo) else "aguardando"
        out.append({**a, "assinados": n, "total": len(alvo), "estado": est, "texto": f"assinou {n} de {len(alvo)}" if alvo else "nada para assinar"})
    return out

GRUPOS = {"aguardando": ("prec", "enviado", "um"), "ipi_aprovado": ("aprovado", "pxp", "pxok")}

def tela(f=None):
    f = f or {}
    itens, todas = _itens()
    prox = [l for l in todas if not pendente(l) and not _passou(l["status"])]
    an = _anomalias(itens, todas)
    k = collections.Counter(l["sit"] for l in itens)
    kpi = {"controladoria": len(itens), "prec": k["prec"], "enviado": k["enviado"], "um": k["um"], "ressalva": k["ressalva"],
           "aguardando": k["prec"] + k["enviado"] + k["um"], "aprovado": k["aprovado"], "pxp": k["pxp"], "pxok": k["pxok"],
           "ipi_aprovado": k["aprovado"] + k["pxp"] + k["pxok"],
           "leve": sum(1 for l in itens if atual(l) == LEVE), "pesado": sum(1 for l in itens if atual(l) == PESADO)}
    termo = (f.get("q") or "").strip().upper()
    vis = [l for l in itens if (not f.get("sit") or l["sit"] == f["sit"] or l["sit"] in GRUPOS.get(f["sit"], ()))
           and (not f.get("ipi") or str(atual(l)) == str(f["ipi"]))
           and (not termo or any(termo in str(l.get(x) or "").upper() for x in ("id", "code", "make", "vehicle", "application_text", "brand", "description")))]
    refs = _refs({l["code"] for l in vis + prox})
    for l in vis + prox: l["refs"] = {k2: (refs.get(l["code"], {}).get(k2) or [])[:3] for k2 in REFS}
    ult = q1("SELECT r.*, e.assunto FROM ipi_respostas r JOIN ipi_envios e ON e.id=r.envio_id ORDER BY r.id DESC LIMIT 1")
    if ult: ult["ressalvas"] = json.loads(ult["ressalvas"] or "[]")
    ue = q1("SELECT id, assunto, confirmado_em FROM ipi_envios WHERE confirmado_em IS NOT NULL AND cancelado_em IS NULL ORDER BY confirmado_em DESC, id DESC LIMIT 1")
    return {"kpi": kpi, "aprovadores": _aprovadores(itens), "ultimo_envio": ue["id"] if ue else None, "envio_info": ue, "itens": vis, "proximos": prox, "anomalias": {k2: v for k2, v in an.items()},
            "n_anomalias": sum(len(v) for v in an.values()), "envio_aberto": envio_aberto(), "resposta": ult, "_todas": itens}

def publico(f=None):
    """Para a API: sem a chave interna."""
    d = tela(f); d.pop("_todas", None); return d
