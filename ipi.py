"""Update 9 · Monitoramento de IPI — aprovação do IPI dos itens em DESENVOLVIMENTO pela controladoria.

Universo: DESENVOLVIMENTO de Amortecedor e Linha pesada, todas as marcas; um item = uma linha do servidor (ID).
Update 19 (02/12/2026): a lista é a dos itens em FINALIZANDO CIT, e o status de cada um é MANUAL (o Italo muda pelo app principal até o servidor
ter essa informação): «Aguardando liberação» (padrão) → «Liberado» (aparece para os aprovadores) · «Já aprovado» (aprovado fora do app).
Na primeira carga, os itens de FINALIZANDO CIT fora da planilha de 24/11/2026 (INICIAL) viram «Já aprovado».
Aprovação em duas etapas: 1ª a Mariana e o Gabriel Santos (juntos, em qualquer ordem; precisa dos dois); 2ª o Gabriel Gusmão, que só vê o item
depois das duas assinaturas. Com a dele o item fica «IPI aprovado» e vai para «Recentemente aprovados» (só o mês da aprovação).
A assinatura vale para o IPI assinado: se o IPI do servidor mudar, ela perde a validade. «Outro IPI» = com ressalva: o item volta para o Italo
em «Aguardando liberação» (liberar de novo retira o pedido). Etapa da Prexx (só o Italo e a Mariana veem): a Mariana baixa a planilha e abre um
rascunho no Gmail dela (cópia para a Prexx); marca «Pendente aprovação Prexx» e, depois, «Aprovado Prexx».
Um item que sai de FINALIZANDO CIT no meio da aprovação continua na lista até ser aprovado.
O envio por e-mail (update 9) fica no código, escondido na tela.
Sugestão pela aplicação (10,4 = leve e passeio; 2,6 = utilitário e pesado), nesta ordem: família Linha pesada · linha do catálogo · Fraga (caminhões e
ônibus) · palavras da aplicação · histórico do veículo no servidor (sem o próprio código) · 10,4 «conferir».
"""
import re, json, datetime, collections, urllib.parse
from queries import q, q1
import rules

LEVE, PESADO = 10.4, 2.6
CTRL = "FINALIZANDO CIT"
UNIVERSO = "FINALIZANDO CIT"          # update 19: a lista do Monitoramento (o status manual decide o resto)
FUTUROS = ("EM COTAÇÃO", "PEDIDO CONFIRMADO")
APROVADORES = [{"chave": "mariana", "nome": "Mariana Agostinho", "curto": "Mariana", "email": "marianaagostinho@perfectbrasil.com.br", "papel": "para", "aprova": True, "etapa": 1,
                "logins": ("mariana",)},
               {"chave": "gabriel", "nome": "Gabriel Santos", "curto": "Gabriel Santos", "email": "gabrielsantos@perfectbrasil.com.br", "papel": "cc", "aprova": True, "etapa": 1,
                "logins": ("gabriel.santos", "gabrielsantos", "gabriel_santos")},
               {"chave": "gusmao", "nome": "Gabriel Gusmão", "curto": "Gabriel Gusmão", "email": "gabrielgusmao@perfectbrasil.com.br", "papel": "", "aprova": True, "etapa": 2,
                "logins": ("gabriel.gusmao", "gabrielgusmao", "gabriel_gusmao", "gusmao")}]
CHAVES = [a["chave"] for a in APROVADORES]
ETAPA = {a["chave"]: a["etapa"] for a in APROVADORES}
ETAPA1 = [k for k in CHAVES if ETAPA[k] == 1]
ETAPA2 = [k for k in CHAVES if ETAPA[k] == 2]
PREXX = "mariana"          # quem marca a etapa da Prexx (e o Italo); regra de 04/12/2026: ela só assina depois do «Aprovado Prexx»
PREXX_CC = ("bruna.quirino@prexx.com.br", "maria.rodrigues@prexx.com.br")          # update 19: as duas em cópia; nada é enviado sozinho (rascunho)
INICIAL = frozenset({"17239", "17240", "22370", "22371", "22372", "22373", "22374", "22375", "22376", "22377", "22378", "22379", "22380"})          # planilha de 24/11/2026
TEXTO = ("{saudacao} Mari!\nComo você está?\n\nPoderia nos auxiliar com a aprovação da sugestão de IPI dos itens da planilha em anexo?\n\n"
         "Fico à disposição caso haja qualquer dúvida.")
TEXTO_PREXX = ("{saudacao}, Bruna e Maria!\n\nSegue em anexo a planilha com a sugestão de IPI dos novos itens da PERFECT.\n"
               "Poderiam nos ajudar com a aprovação?\n\nFico à disposição para qualquer dúvida.")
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
-- update 19: status manual de cada item (aguardando · liberado · ja), marcas de migração e a visita anterior de cada usuário à tela dos aprovadores
CREATE TABLE IF NOT EXISTS ipi_status(rd_id TEXT PRIMARY KEY, estado TEXT NOT NULL, em TEXT NOT NULL, por TEXT);
CREATE TABLE IF NOT EXISTS ipi_meta(chave TEXT PRIMARY KEY, valor TEXT);
CREATE TABLE IF NOT EXISTS ipi_vistos(usuario TEXT PRIMARY KEY COLLATE NOCASE, anterior TEXT, atual TEXT);
-- update 25: cada envio para a Prexx (passo 3 do quadro: «Marcar como enviado») com os IDs que foram na planilha
CREATE TABLE IF NOT EXISTS ipi_prexx_envios(id INTEGER PRIMARY KEY, em TEXT NOT NULL, por TEXT, ids TEXT NOT NULL, itens INTEGER NOT NULL);
"""

def ensure():
    import database as db
    with db.session() as c:
        c.executescript(SCHEMA)
        if "ipi" not in {r[1] for r in c.execute("PRAGMA table_info(ipi_prexx)")}:          # regra de 04/12/2026: a aprovação da Prexx vale pelo IPI aprovado
            c.execute("ALTER TABLE ipi_prexx ADD COLUMN ipi REAL")

def _agora(): return datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

def _num(v):
    try: return round(float(str(v).replace(",", ".")), 2)
    except (TypeError, ValueError): return None


# ---------------- itens do servidor ----------------
def _linhas():
    """Linhas DES (Amortecedor e Linha pesada, todas as marcas, também as já recebidas) com ID, IPI do servidor e a linha do catálogo."""
    import rd
    out, vistos = [], set()
    for fam in ("amortecedor", "pesada"):
        w = " AND ".join(rd._univ("DESENVOLVIMENTO", {"linha": fam, "marca": "todas"}))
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
    """Update 19: está na lista do Monitoramento = status FINALIZANDO CIT no servidor (o status manual decide em que etapa está)."""
    return (l.get("status") or "").upper().strip() == UNIVERSO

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


# ---------------- envios e respostas (update 9; escondido na tela desde o update 19) ----------------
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

# ---------------- assinaturas pelo sistema (update 10; etapas no update 19) ----------------
def aprovador_de(user):
    """Qual aprovador é o usuário logado: o e-mail, a parte antes do @ ou o login começa por um dos prefixos dele (mariana… · gabriel.santos… · gabriel.gusmao…)."""
    u = ((user or {}).get("username") or "").lower().strip()
    if not u: return None
    for a in APROVADORES:
        if u in (a["email"], a["email"].split("@")[0]) or any(u.startswith(p) for p in a["logins"]): return a["chave"]
    return None

_SEMEADO = []
def _semear():
    """Update 19 · uma vez: os itens em FINALIZANDO CIT fora da planilha de 24/11/2026 já foram aprovados fora do app → «Já aprovado».
    Só roda num banco que tem os itens da planilha (o banco de teste não tem: fica tudo «Aguardando liberação»)."""
    if _SEMEADO: return
    import database as db
    if not q1("SELECT 1 FROM ipi_meta WHERE chave='lista_24_11'"):
        U = [l for l in _linhas() if pendente(l)]
        if {l["id"] for l in U} & INICIAL:
            tem = {r["rd_id"] for r in q("SELECT rd_id FROM ipi_status")}; agora = _agora()
            rows = [(l["id"], "ja", agora, "planilha 24/11/2026") for l in U if l["id"] not in INICIAL and l["id"] not in tem]
            with db.session() as c:
                c.executemany("INSERT OR IGNORE INTO ipi_status(rd_id,estado,em,por) VALUES(?,?,?,?)", rows)
                c.executemany("INSERT INTO ipi_eventos(rd_id,code,acao,aprovador,ipi,obs,em,por) VALUES(?,?,?,?,?,?,?,?)",
                              [(l["id"], l["code"], "status:ja", None, l["ipi"], "planilha 24/11/2026", agora, "migração") for l in U if l["id"] not in INICIAL and l["id"] not in tem])
                c.execute("INSERT OR REPLACE INTO ipi_meta(chave,valor) VALUES('lista_24_11',?)", (f"{len(rows)} itens marcados como já aprovados em {agora}",))
    _SEMEADO.append(True)

def _mes(s): return bool(s) and str(s)[:7] == datetime.date.today().strftime("%Y-%m")

def _estados(itens, sits):
    """Põe em cada item o status manual, as assinaturas válidas, o pedido de outro IPI, a etapa da Prexx e a situação final (sit):
    ja · aguardando · ressalva · liberado (0 de 2) · um (1 de 2) · etapa2 (aguardando o Gabriel Gusmão) · aprovado.
    Regra de 04/12/2026: a Prexx vem antes da assinatura da Mariana. prexx = {estado: pend|ok, em} quando vale pelo IPI de agora
    (prexx_vencida = marcada com outro IPI); a Mariana só assina com estado «ok». A Prexx não é mais uma situação depois do «IPI aprovado»."""
    A = collections.defaultdict(dict)
    for r in q("SELECT * FROM ipi_assinaturas"): A[r["rd_id"]][r["aprovador"]] = r
    P = {r["rd_id"]: r for r in q("SELECT * FROM ipi_pedidos")}
    X = {r["rd_id"]: r for r in q("SELECT * FROM ipi_prexx")}
    S = {r["rd_id"]: r for r in q("SELECT * FROM ipi_status")}
    for l in itens:
        v, s, a, m = atual(l), sits.get(l["id"]) or {}, A.get(l["id"], {}), S.get(l["id"]) or {}
        em = s.get("situacao")
        l["enviado_em"] = s.get("enviado_em")
        l["estado"] = m.get("estado") or "aguardando"; l["estado_em"] = m.get("em"); l["estado_por"] = m.get("por")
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
        n1 = sum(1 for k in ETAPA1 if l["ass"][k]); n2 = sum(1 for k in ETAPA2 if l["ass"][k])
        x = X.get(l["id"])
        l["etapa2_em"] = max((l["ass"][k]["em"] or "" for k in ETAPA1 if l["ass"][k]), default=None) if n1 == len(ETAPA1) else None
        l["aprovado_em"] = None
        if l["estado"] == "ja": l["sit"] = "ja"
        elif l["pedido"]: l["sit"] = "ressalva"
        elif l["estado"] != "liberado": l["sit"] = "aguardando"
        elif n1 < len(ETAPA1): l["sit"] = "um" if n1 else "liberado"
        elif n2 < len(ETAPA2): l["sit"] = "etapa2"
        else:
            l["sit"] = "aprovado"
            l["aprovado_em"] = max((l["ass"][k]["em"] or "" for k in ETAPA2), default=None)
        l["recente"] = l["sit"] == "aprovado" and _mes(l["aprovado_em"])
        vale = bool(x) and x.get("ipi") is not None and x["ipi"] == v
        l["prexx"] = {"estado": x["estado"], "em": x["em"], "por": x["por"]} if vale else None
        l["prexx_vencida"] = bool(x) and x.get("ipi") is not None and not vale
    return itens

FLUXO = ("ressalva", "liberado", "um", "etapa2")          # no meio da aprovação: continua na lista mesmo se sair de FINALIZANDO CIT

def _itens():
    """→ (itens da lista, linhas ativas do servidor). Lista = FINALIZANDO CIT + o que está no meio da aprovação ou foi aprovado no mês."""
    _semear()
    ctx = _contexto(); sits = _situacoes(); todas = _linhas()
    marc = {r["rd_id"] for r in q("SELECT rd_id FROM ipi_status UNION SELECT rd_id FROM ipi_pedidos UNION SELECT rd_id FROM ipi_assinaturas WHERE ipi IS NOT NULL")}
    cand = [l for l in todas if pendente(l) or l["id"] in marc]
    for l in cand: l["sug"], l["regra"] = sugere(l, ctx); l["bi03"] = ctx["bi03"].get(l["code"])
    _estados(cand, sits)
    itens = [l for l in cand if pendente(l) or l["sit"] in FLUXO or l["recente"]]
    ativas = [l for l in todas if (l["status"] or "").upper().strip() != "ITEM RECEBIDO"]
    for l in ativas:
        if "sug" not in l: l["sug"], l["regra"] = sugere(l, ctx); l["bi03"] = ctx["bi03"].get(l["code"])
    return itens, ativas

def _pode_assinar(quem, l):
    """Está na etapa de quem (vale também para «Outro IPI»). Para assinar, a Mariana ainda precisa do «Aprovado Prexx» (prexx_ok)."""
    et = ETAPA.get(quem)
    return (et == 1 and l["sit"] in ("liberado", "um")) or (et == 2 and l["sit"] == "etapa2")

def prexx_ok(l): return (l.get("prexx") or {}).get("estado") == "ok"

def na_prexx(l):
    """Regra de 04/12/2026: o item está na etapa da Prexx = 1ª etapa e a Mariana ainda não assinou."""
    return l["sit"] in ("liberado", "um") and not l["ass"].get(PREXX)

def prexx_estado(l):
    """Para a tela e os números: '' (falta enviar) · pend · ok; None fora da etapa da Prexx."""
    return (l["prexx"] or {}).get("estado", "") if na_prexx(l) else None

def acao(quem, tipo, ids, ipi_novo=None, obs=None, estado=None, por=None, admin=False):
    """Ação na lista. quem = chave do aprovador (None para o administrador). → {n, ids}.
    Aprovadores: assinar · desfazer (retira a própria assinatura) · outro (pede outro IPI: volta para o Italo) · retirar (o pedido) · prexx (estado pend/ok/None).
    Administrador (status manual, update 19): liberar · aguardar · ja."""
    import database as db
    itens = {l["id"]: l for l in _itens()[0]}
    ids = [str(i) for i in (ids or []) if str(i) in itens]
    if not ids: raise ValueError("Nenhum item da lista do Monitoramento de IPI com esse ID.")
    if tipo in ("liberar", "aguardar", "ja") and not admin: raise PermissionError("Só o administrador muda o status da lista.")
    if tipo in ("assinar", "desfazer", "outro") and quem not in CHAVES: raise PermissionError("Só os aprovadores assinam.")
    if tipo == "prexx" and quem != PREXX and not admin: raise PermissionError("Só a Mariana marca a etapa da Prexx.")
    agora, n, ev, feitos = _agora(), 0, [], []
    st = lambda c, i, e: c.execute("INSERT OR REPLACE INTO ipi_status(rd_id,estado,em,por) VALUES(?,?,?,?)", (i, e, agora, por))
    with db.session() as c:
        for i in ids:
            l = itens[i]; v = atual(l)
            if tipo == "liberar":
                if l["sit"] not in ("aguardando", "ressalva", "ja"): continue
                st(c, i, "liberado"); c.execute("DELETE FROM ipi_pedidos WHERE rd_id=?", (i,))
            elif tipo == "aguardar":
                if l["sit"] not in ("liberado", "um", "etapa2", "ja"): continue
                st(c, i, "aguardando")
            elif tipo == "ja":
                if l["sit"] in ("aprovado", "ja"): continue
                st(c, i, "ja")
            elif tipo == "assinar":
                if not _pode_assinar(quem, l) or l["ass"].get(quem): continue
                if quem == PREXX and not prexx_ok(l): continue          # regra de 04/12/2026: a Mariana assina depois da Prexx
                c.execute("INSERT OR REPLACE INTO ipi_assinaturas(rd_id,aprovador,ipi,em,por) VALUES(?,?,?,?,?)", (i, quem, v, agora, por))
            elif tipo == "desfazer":
                if not l["ass"].get(quem): continue
                if ETAPA[quem] == 1 and any(l["ass"].get(k) for k in ETAPA2): continue          # o Gabriel Gusmão já aprovou: só ele desfaz
                c.execute("INSERT OR REPLACE INTO ipi_assinaturas(rd_id,aprovador,ipi,em,por) VALUES(?,?,NULL,?,?)", (i, quem, agora, por))          # a aprovação da Prexx continua
            elif tipo == "outro":
                if ipi_novo not in (LEVE, PESADO): raise ValueError("Escolha 10,4 ou 2,6.")
                if not _pode_assinar(quem, l): continue
                c.execute("INSERT OR REPLACE INTO ipi_pedidos(rd_id,code,ipi_de,ipi,obs,aprovador,em,por) VALUES(?,?,?,?,?,?,?,?)", (i, l["code"], v, ipi_novo, (obs or "").strip() or None, quem, agora, por))
                c.executemany("INSERT OR REPLACE INTO ipi_assinaturas(rd_id,aprovador,ipi,em,por) VALUES(?,?,NULL,?,?)", [(i, k, agora, por) for k in CHAVES])
                c.execute("DELETE FROM ipi_prexx WHERE rd_id=?", (i,)); st(c, i, "aguardando")          # volta para o Italo
            elif tipo == "retirar":
                p = l["pedido"]
                if not p or p["via"] != "sistema" or (p["por"] != quem and not admin): continue
                c.execute("DELETE FROM ipi_pedidos WHERE rd_id=?", (i,))
            elif tipo == "prexx":          # regra de 04/12/2026: só na 1ª etapa, antes da assinatura da Mariana; vale pelo IPI de agora
                if not na_prexx(l) or prexx_estado(l) == (estado or ""): continue
                if estado in ("pend", "ok"): c.execute("INSERT OR REPLACE INTO ipi_prexx(rd_id,estado,em,por,ipi) VALUES(?,?,?,?,?)", (i, estado, agora, por, v))
                else: c.execute("DELETE FROM ipi_prexx WHERE rd_id=?", (i,))
            else: raise ValueError("Ação desconhecida.")
            n += 1; feitos.append(i)
            ev.append((i, l["code"], f"prexx:{estado or 'nenhum'}" if tipo == "prexx" else f"status:{tipo}" if tipo in ("liberar", "aguardar", "ja") else tipo, quem, ipi_novo if tipo == "outro" else v, obs, agora, por))
        c.executemany("INSERT INTO ipi_eventos(rd_id,code,acao,aprovador,ipi,obs,em,por) VALUES(?,?,?,?,?,?,?,?)", ev)
    return {"n": n, "ids": feitos}

def _saudacao(agora=None): return "Bom dia" if (agora or datetime.datetime.now()).hour < 12 else "Boa tarde"

def _gmail(para=(), cc=(), assunto="", corpo=""):
    """Nova mensagem do Gmail já preenchida (abre como rascunho na conta de quem clica; nada é enviado sozinho)."""
    p = {"view": "cm", "fs": "1", "to": ",".join(para), "cc": ",".join(cc), "su": assunto, "body": corpo}
    return "https://mail.google.com/mail/?" + urllib.parse.urlencode(p, quote_via=urllib.parse.quote)

def aviso(etapa, link=None, ids=None, agora=None):
    """Update 19 · rascunho do Gmail avisando os aprovadores da etapa (1: Mariana e Gabriel Santos; 2: Gabriel Gusmão) dos itens que esperam por eles."""
    alvo = ("liberado", "um") if int(etapa) == 1 else ("etapa2",)
    L = [l for l in _itens()[0] if l["sit"] in alvo and (not ids or l["id"] in ids)]
    if not L: raise ValueError("Nenhum item esperando esta etapa da aprovação.")
    quem = [a for a in APROVADORES if a["etapa"] == int(etapa)]
    hoje = (agora or datetime.datetime.now())
    nomes = " e ".join(a["curto"].split(" ")[0] for a in quem) if int(etapa) == 1 else quem[0]["curto"].split(" ")[0]
    pct = lambda v: f"{v:g}".replace(".", ",") if v is not None else "–"
    linhas = "\n".join(f"- {l['code']} (ID {l['id']}): IPI {pct(atual(l))}%" for l in sorted(L, key=lambda x: x["code"]))
    corpo = (f"{_saudacao(hoje)}, {nomes}!\n\n{len(L)} {'item está' if len(L) == 1 else 'itens estão'} esperando a sua aprovação de IPI no Shock Data:\n\n{linhas}\n\n"
             + (f"Acesse: {link}\n\n" if link else "") + "Obrigado!")
    return {"itens": len(L), "gmail": _gmail([quem[0]["email"]], [a["email"] for a in quem[1:]], f"IPI para aprovação - {hoje:%d/%m/%Y}", corpo)}

def preparar_envio(por=None):
    """Cria (ou refaz) o envio aberto com todos os itens aguardando liberação. Devolve {id, itens, assunto, gmail, xlsx}."""
    import database as db
    linhas = [l for l in tela({})["_todas"] if l["sit"] == "aguardando"]
    if not linhas: raise ValueError("Nenhum item aguardando liberação.")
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
    return _gmail([a["email"] for a in APROVADORES if a["papel"] == "para"], [a["email"] for a in APROVADORES if a["papel"] == "cc"],
                  assunto, TEXTO.format(saudacao=_saudacao(agora)))

def _xlsx(linhas, titulo, extra=None):
    """Planilha no modelo IPI.xlsx: aba «AprovacaoIPI - dd-mm-aa», as 16 colunas (IPI do servidor ou, sem ele, o sugerido), um item (ID) por linha;
    extra = (cabeçalho, função) para uma 17ª coluna. → Workbook."""
    from openpyxl import Workbook
    import xlsx_estilo as X
    refs = _refs({l["code"] for l in linhas}); rows = []
    for l in linhas:
        rf = refs.get(l["code"], {})
        rows.append([int(l["id"]) if str(l["id"]).isdigit() else l["id"], l["code"], atual(l), l.get("family"), l.get("make"), l.get("vehicle"), l.get("application_text"),
                     l.get("brand"), l.get("description"), l.get("year_from"), l.get("year_to"), *[", ".join(rf.get(k, [])) or None for k in REFS], *([extra[1](l)] if extra else [])])
    wb = Workbook(); wb.remove(wb.active)
    X.folha(wb, titulo, COLUNAS + ([extra[0]] if extra else []), rows)          # update 25 · Q8: só o estilo; cabeçalho na linha 1 e as mesmas colunas (a Prexx lê assim)
    return wb

def planilha(eid):
    """Anexo do e-mail no modelo IPI.xlsx (update 9), com o IPI que foi enviado. → (BytesIO, nome do arquivo)."""
    import io
    e = q1("SELECT * FROM ipi_envios WHERE id=?", (int(eid),))
    if not e: raise ValueError("Envio não encontrado.")
    ids = {r["rd_id"]: r for r in q("SELECT rd_id, code, ipi FROM ipi_envio_itens WHERE envio_id=?", (e["id"],))}
    por_id = {l["id"]: l for l in _linhas()}
    d = datetime.datetime.strptime(e["criado_em"][:10], "%Y-%m-%d")
    linhas = [{**por_id.get(rid, {}), "id": rid, "code": it["code"], "ipi": it["ipi"]} for rid, it in ids.items()]
    bio = io.BytesIO(); _xlsx(linhas, f"AprovacaoIPI - {d:%d-%m-%y}").save(bio); bio.seek(0)
    return bio, f"{d:%Y%m%d} - APROVACAOIPI.xlsx"

SITUACAO = {"ja": "Já aprovado", "aguardando": "Aguardando liberação", "ressalva": "Outro IPI pedido", "liberado": "Liberado, sem assinatura", "um": "1 de 2 assinaturas",
            "etapa2": "Aguardando Gabriel Gusmão", "aprovado": "IPI aprovado",
            "prec": "Aguardando liberação", "enviado": "Liberado, sem assinatura"}

def planilha_atual(linhas=None):
    """Planilha da tela dos aprovadores: os itens que a pessoa vê, no mesmo modelo (16 colunas) + a situação. → (BytesIO, nome)."""
    import io
    itens = linhas if linhas is not None else tela({})["_todas"]; hoje = datetime.date.today()
    ordem = {"liberado": 0, "um": 1, "etapa2": 2, "ressalva": 3}
    wb = _xlsx(sorted(itens, key=lambda x: (ordem.get(x["sit"], 9), x["code"])), f"AprovacaoIPI - {hoje:%d-%m-%y}", ("SITUAÇÃO", lambda l: SITUACAO.get(l["sit"], l["sit"])))
    bio = io.BytesIO(); wb.save(bio); bio.seek(0)
    return bio, f"{hoje:%Y%m%d} - APROVACAOIPI.xlsx"

SEM_PREXX = "Nenhum item da 1ª etapa esperando o envio para a Prexx."

def prexx_itens(ids=None):
    """Regra de 04/12/2026: itens da 1ª etapa, sem a assinatura da Mariana, que ainda não foram para a Prexx (sem marcação válida para o IPI de agora)."""
    return [l for l in _itens()[0] if prexx_estado(l) == "" and (not ids or l["id"] in ids)]

def prexx_planilha(ids=None):
    """Update 19 · anexo do e-mail para a Prexx: os itens que vão para ela, no modelo IPI.xlsx. → (BytesIO, nome)."""
    import io
    L = sorted(prexx_itens(ids), key=lambda x: x["code"]); hoje = datetime.date.today()
    if not L: raise ValueError(SEM_PREXX)
    bio = io.BytesIO(); _xlsx(L, f"AprovacaoIPI - {hoje:%d-%m-%y}").save(bio); bio.seek(0)
    return bio, f"{hoje:%Y%m%d} - APROVACAOIPI PREXX.xlsx"

def _copia_master():
    """Update 25 · Q3: o Italo em cópia do e-mail da Prexx = o e-mail cadastrado do(s) administrador(es) em Configurações › Usuários (nada fixo no código)."""
    try: return [r["email"] for r in q("SELECT email FROM users WHERE role='admin' AND trim(coalesce(email,''))<>'' ORDER BY id")]
    except Exception: return []

def prexx_preparar(ids=None, agora=None):
    """→ {ids, itens, gmail, xlsx, para, cc}: rascunho no Gmail de quem clica (texto básico TEXTO_PREXX) e a planilha para arrastar; depois a tela pergunta
    se marca «Pendente aprovação Prexx» (prexx_marcar).
    Update 25 · Q3: Para a Bruna e a Maria (Prexx); Cópia o Italo (e-mail do administrador)."""
    L = prexx_itens(ids)
    if not L: raise ValueError(SEM_PREXX)
    hoje = agora or datetime.datetime.now(); sel = [l["id"] for l in L]; cc = _copia_master()
    return {"ids": sel, "itens": len(L), "xlsx": "/api/ipi/aprovador/prexx.xlsx?ids=" + ",".join(sel), "para": list(PREXX_CC), "cc": cc,
            "assunto": f"Aprovação de IPI - Amortecedores PERFECT - {hoje:%d/%m/%Y}",
            "gmail": _gmail(PREXX_CC, cc, f"Aprovação de IPI - Amortecedores PERFECT - {hoje:%d/%m/%Y}", TEXTO_PREXX.format(saudacao=_saudacao(hoje)))}

def prexx_marcar(ids, por=None):
    """Depois de «Enviar para a Prexx» (doca da tela dos aprovadores): os itens enviados vão para «Pendente aprovação Prexx» e o envio fica
    registrado em ipi_prexx_envios (não aparece na tela; ajuste do update 25 · Q4). → {id, n, ids}."""
    import database as db
    sel = [l["id"] for l in prexx_itens(set(map(str, ids or [])) or None)]
    if not sel: raise ValueError(SEM_PREXX)
    r = acao(None, "prexx", sel, estado="pend", por=por, admin=True)
    if not r["n"]: raise ValueError(SEM_PREXX)
    with db.session() as c:
        eid = c.execute("INSERT INTO ipi_prexx_envios(em,por,ids,itens) VALUES(?,?,?,?)", (_agora(), por, json.dumps(r["ids"]), r["n"])).lastrowid
    return {"id": eid, **r}

def prexx_desfazer(eid, por=None):
    """«Desfazer» do aviso: os itens do envio que ainda estão «Pendente aprovação Prexx» voltam a «falta enviar» e o registro do envio sai."""
    import database as db
    e = q1("SELECT * FROM ipi_prexx_envios WHERE id=?", (int(eid),))
    if not e: raise ValueError("Envio não encontrado.")
    pend = {r["rd_id"] for r in q("SELECT rd_id FROM ipi_prexx WHERE estado='pend'")}
    volta = [i for i in json.loads(e["ids"]) if i in pend]
    n = acao(None, "prexx", volta, estado=None, por=por, admin=True)["n"] if volta else 0
    with db.session() as c: c.execute("DELETE FROM ipi_prexx_envios WHERE id=?", (e["id"],))
    return {"n": n}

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
        if l["sit"] == "ja": continue
        if l["ipi"] is not None and l["ipi"] != l["sug"]: a["srv"].append(l)
        if l["bi03"] is not None and l["ipi"] is not None and l["bi03"] != l["ipi"]: a["protheus"].append(l)
        if "misto" in l["regra"]: a["misto"].append(l)
    lim = (datetime.datetime.now() - datetime.timedelta(days=SEM_RESPOSTA_DIAS)).strftime("%Y-%m-%d %H:%M:%S")
    a["sem_resposta"] = q("""SELECT e.id, e.assunto, e.confirmado_em, e.itens FROM ipi_envios e WHERE e.confirmado_em IS NOT NULL AND e.cancelado_em IS NULL AND e.confirmado_em < ?
                             AND NOT EXISTS(SELECT 1 FROM ipi_respostas r WHERE r.envio_id=e.id AND r.aprovou=1)""", (lim,))
    return a

def _aprovadores(itens):
    """Cada aprovador com o que já assinou: 1ª etapa nos itens liberados (sem pedido de outro IPI); 2ª nos que esperam o Gabriel Gusmão."""
    out = []
    for a in APROVADORES:
        alvo = [l for l in itens if l["sit"] in (("liberado", "um", "etapa2") if a["etapa"] == 1 else ("etapa2",))]
        n = sum(1 for l in alvo if l["ass"].get(a["chave"]))
        est = "nada" if not alvo else "aprovou" if n == len(alvo) else "aguardando"
        txt = (f"assinou {n} de {len(alvo)}" if alvo else "nada para assinar") if a["etapa"] == 1 else (f"{len(alvo)} para aprovar" if alvo else "nada para aprovar")
        out.append({k: a[k] for k in ("chave", "nome", "curto", "email", "papel", "aprova", "etapa")} | {"assinados": n, "total": len(alvo), "estado": est, "texto": txt})
    return out

APROVACAO = ("aguardando", "ressalva", "liberado", "um", "etapa2")
GRUPOS = {"aprovacao": APROVACAO, "aprovadores": ("liberado", "um", "etapa2"), "etapa1": ("liberado", "um"), "aprovado_todos": ("aprovado",)}

def lista_de(l):
    """Em que aba do app principal o item fica: aprovacao · recentes (aprovado no mês) · anteriores (já aprovado ou aprovado antes deste mês)."""
    if l["sit"] in APROVACAO: return "aprovacao"
    return "recentes" if l["recente"] else "anteriores"

def _kpi_prexx(itens):
    """pxenv = falta enviar para a Prexx · pxp = pendente · pxok = aprovado pela Prexx (a Mariana já pode assinar). Só itens da etapa da Prexx."""
    c = collections.Counter(prexx_estado(l) for l in itens)
    return {"pxenv": c[""], "pxp": c["pend"], "pxok": c["ok"]}

def _kpi(itens):
    k = collections.Counter(l["sit"] for l in itens); L = collections.Counter(lista_de(l) for l in itens)
    rec = [l for l in itens if lista_de(l) == "recentes"]
    ap = [l for l in itens if lista_de(l) == "aprovacao"]
    return {"aprovacao": L["aprovacao"], "recentes": L["recentes"], "anteriores": L["anteriores"], "total": len(itens),
            "aguardando": k["aguardando"], "ressalva": k["ressalva"], "liberado": k["liberado"], "um": k["um"], "etapa2": k["etapa2"],
            "aprovadores": k["liberado"] + k["um"] + k["etapa2"], "etapa1": k["liberado"] + k["um"], "ja": k["ja"],
            "aprovado": sum(1 for l in rec if l["sit"] == "aprovado"),
            **_kpi_prexx(ap),          # regra de 04/12/2026: a Prexx conta na 1ª etapa, antes da assinatura da Mariana
            "leve": sum(1 for l in ap if atual(l) == LEVE), "pesado": sum(1 for l in ap if atual(l) == PESADO)}

def tela(f=None):
    """App principal. f: lista (aprovacao · recentes · anteriores), sit (situação ou grupo), ipi, q."""
    f = f or {}
    itens, ativas = _itens()
    na_lista = {x["id"] for x in itens}
    prox = [l for l in ativas if not pendente(l) and not _passou(l["status"]) and l["id"] not in na_lista]
    an = _anomalias(itens, ativas)
    kpi = _kpi(itens)
    lista = f.get("lista") or "aprovacao"; termo = (f.get("q") or "").strip().upper()
    vis = [l for l in itens if lista_de(l) == lista and (not f.get("sit") or l["sit"] == f["sit"] or l["sit"] in GRUPOS.get(f["sit"], ()))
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


# ---------------- tela dos aprovadores (update 19) ----------------
def visitou(usuario):
    """Abriu a tela dos aprovadores: a visita de agora vira a «anterior» da próxima (base do «itens novos»)."""
    import database as db
    if not usuario: return
    with db.session() as c:
        r = c.execute("SELECT atual FROM ipi_vistos WHERE usuario=?", (usuario,)).fetchone()
        c.execute("INSERT OR REPLACE INTO ipi_vistos(usuario,anterior,atual) VALUES(?,?,?)", (usuario, r[0] if r else None, _agora()))

def _anterior(usuario):
    r = q1("SELECT anterior FROM ipi_vistos WHERE usuario=?", (usuario or "",))
    return (r or {}).get("anterior")

def ve(k, l, master=False):
    """O que cada um vê: a 1ª etapa vê os liberados, os que esperam o Gabriel Gusmão e os pedidos de outro IPI; ele vê os que esperam por ele e os
    pedidos dele; todos veem os aprovados do mês. O master vê tudo isso."""
    if l["recente"]: return True
    if master: return l["sit"] in FLUXO
    if l["sit"] == "ressalva": return ETAPA.get(k) == 1 or (l["pedido"] or {}).get("por") == k
    if l["sit"] in ("liberado", "um"): return ETAPA.get(k) == 1
    if l["sit"] == "etapa2": return k in CHAVES
    return False

PROX_CAMPOS = ("id", "code", "status", "make", "vehicle", "description", "application_text", "brand", "year_from", "year_to", "ipi", "sug", "regra")

def proximos(ativas=None, na_lista=None):
    """Update 25 · Q6: próximos cadastros da tela dos aprovadores = DES em EM COTAÇÃO ou PEDIDO CONFIRMADO que ainda não chegaram à lista,
    com o IPI pela regra (sug) e o motivo (regra). Só consulta: os três aprovadores veem; ninguém assina aqui. Ordem: IPI, status, código."""
    if ativas is None or na_lista is None:
        itens, ativas = _itens(); na_lista = {l["id"] for l in itens}
    L = [l for l in ativas if (l.get("status") or "").upper().strip() in FUTUROS and l["id"] not in na_lista]
    L.sort(key=lambda l: (-(l.get("sug") or 0), FUTUROS.index((l["status"] or "").upper().strip()), l["code"]))
    return [{k: l.get(k) for k in PROX_CAMPOS} for l in L]

def aprovador(k, master=False, usuario=None):
    """Dados da tela /aprovacao-ipi para o aprovador k (ou o master): itens que vê, números, novos desde a visita anterior e a Prexx (só Mariana e master).
    Update 25: + os próximos cadastros (proximos), só quando a chave do Monitoramento estiver ligada (None = ocultos)."""
    itens, ativas = _itens()
    px = master or k == PREXX
    vis = []
    for l in itens:
        if not ve(k, l, master): continue
        l = dict(l)
        if px: l["px"] = prexx_estado(l)          # regra de 04/12/2026: '' falta enviar · pend · ok (a Mariana pode assinar) · None fora da etapa da Prexx
        else: l["prexx"], l["prexx_vencida"] = None, False          # a etapa da Prexx é só do Italo e da Mariana
        vis.append(l)
    ant = _anterior(usuario)
    chegou = lambda l: l["etapa2_em"] if l["sit"] == "etapa2" else l["estado_em"]
    novos = [l for l in vis if l["sit"] in (("etapa2",) if ETAPA.get(k) == 2 else ("liberado", "um", "etapa2") if master else ("liberado", "um"))
             and (not k or not l["ass"].get(k)) and (not ant or (chegou(l) or "") > ant)]
    c = collections.Counter(l["sit"] for l in vis)
    kpi = {"etapa1": c["liberado"] + c["um"], "etapa2": c["etapa2"], "ressalva": c["ressalva"], "recentes": sum(1 for l in vis if l["recente"]),
           "aprovado": c["aprovado"], **(_kpi_prexx(vis) if px else {"pxenv": 0, "pxp": 0, "pxok": 0}), "total": len(vis)}
    refs = _refs({l["code"] for l in vis})
    for l in vis: l["refs"] = {k2: (refs.get(l["code"], {}).get(k2) or [])[:3] for k2 in REFS}
    return {"itens": vis, "kpi": kpi, "aprovadores": _aprovadores(itens), "prexx": px, "novos": len(novos), "anterior": ant,
            "prexx_pendentes": kpi["pxenv"],
            "proximos": proximos(ativas, {l["id"] for l in itens}) if rules.ipi_proximos_aprovadores() else None}          # ajuste do update 25: ocultos por padrão
