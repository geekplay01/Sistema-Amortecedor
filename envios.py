"""Update 32: Envio de amostra em lotes e «Acompanhamento dos envios».

Lote = fornecedor + mês (o 2º lote do mesmo mês vira «Parte 2»). Só amortecedor (AMD). O app sugere pedidos de até US$ 1.000 (dá para mover o item de
pedido), as caixas (a última medida usada) e grava as 3 planilhas (envios_xlsx) em 7 - ENVIO DE AMOSTRA\\<ano>\\AMORTECEDOR\\<FORN>\\<n - Mês>[\\Parte N]\\,
com as pastas Arquivos e PROJETOS (vazias). Os 3 e-mails viram rascunhos no Gmail (nada é enviado): frete (Erik), pedido (Adriana) e fornecedor (inglês),
sempre com o «Time do envio de amostra» em cópia. O recibo da UPS na pasta (viagens.ler_recibos) ou «Já saiu» passam as amostras para «Amostra enviada».
Update 49: só entra no lote a amostra levada da Compra depois de «Aprovado» (liberado_em); o resto espera em «Aguardando aprovação». O valor sai em dólar do dia (dolar.py).
A viagem, as etapas do lote e a chegada ficam em viagens.py.

Acompanhamento: cada sincronização fotografa os dados de Desenvolvimento das amostras enviadas desde 2026. FOB recebido = 1ª foto com FOB_FINAL (rd_projects.extra);
desenho recebido (update 34) = a data real: o 1º «DES/RED - …» ou F-008 do fornecedor na pasta do item no G:; sem ele, a DATA APROV do servidor; sem ela, a 1ª foto
sem «PENDENTE DESENHO FORNECEDOR» depois do FOB. Quem já tinha FOB na 1ª foto não tem dias do FOB; com data real, entra na média do desenho. Metas: 30 dias para o
FOB e 30 para o desenho, contados da chegada na China (update 49; Configurações › Regras de negócio). Médias simples. Marcação manual para o resto.
Update 38: as datas dos e-mails «Samples to …» (lidas pelo Claude no Gmail para data/envio_emails.json) valem acima do G:, do servidor e da foto, para o FOB e o
desenho; só a marcação manual vence o e-mail."""
import os, re, json, datetime, urllib.parse
import database as db
from queries import q, q1

G_REAL = r"G:\Drives compartilhados\DESENVOLVIMENTO\CONTROLE\7 - ENVIO DE AMOSTRA"
# com o banco de teste (PSD_DB numa cópia), a pasta fica ao lado do banco; PSD_ENVIO_DIR troca a raiz de propósito (mesma regra do eco.RAIZ)
RAIZ = os.environ.get("PSD_ENVIO_DIR") or (G_REAL if os.path.normcase(db.DATA_DIR) == os.path.normcase(os.path.join(db.BASE, "data")) else os.path.join(db.DATA_DIR, "envio_amostra"))
MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]
LIMITE_PEDIDO = 1000.0
CONTENCAO = 0.8                 # kg por caixa, somado ao peso bruto
BRUTO_PADRAO = 0.5              # sem peso bruto na Compra: bruto = líquido + 0,5 kg
CAIXA_PADRAO = [62.5, 47.0, 20.0]
DESDE = "2026-01-01"            # o acompanhamento começa no histórico de 2026
FRETE = {"para": [("Erik Barbosa Oliveira", "erik.oliveira@perfectbrasil.com.br")],
         "cc": [("Mariana Fanganiello", "mariana.agostinho@perfectbrasil.com.br"), ("Julia Augusto Gomes", "julia.gomes@perfectbrasil.com.br")]}
PEDIDO = {"para": [("Adriana Santos Moraes", "adriana.moraes@perfectbrasil.com.br")],
          "cc": [("Luciene Pereira", "luciene.pereira@perfectbrasil.com.br"), ("Bruna Oliveira", "bruna.lopes@perfectbrasil.com.br")]}
# cadastro inicial dos fornecedores (a aba FORN. das planilhas antigas); só preenche o que estiver vazio
SEMENTE = {"ZS": {"endereco": "No.28, Bailian Road, Nanmingshan Street, Liandu District, Lishui City, Zhejiang Province, China", "cep": "323000", "telefone": "+86-577-85605111",
                  "contatos": [{"nome": "Krystal", "email": "krystal@zsshock.com"}, {"nome": "Jack", "email": "Jack@zsshock.com"}], "pasta": "ZS"},
           "E-WIN": {"endereco": "16th Xingyuan Rd, Auto-Motorcycle Industrial Zone, Yuhuan, Zhejiang, China", "cep": "317602", "telefone": "+86 13291676880",
                     "contatos": [{"nome": "Mark", "email": "mark@kjkshock.com"}], "pasta": "EWIN"},
           "XGM": {"contatos": [{"nome": "Elsie", "email": "elsie@xgmauto.com"}], "pasta": "XGM"}}
LADO = {"direito": "LD", "esquerdo": "LE", "ambos": "LD/LE"}
LADO_EN = {"direito": "RH", "esquerdo": "LH", "ambos": "RH/LH"}
STATUS = {"gerado": "Gerado", "enviado": "Enviado"}

def _hoje(): return datetime.date.today()          # os testes trocam a data
def _agora(): return datetime.datetime.now()
def _k(c): return re.sub(r"[^A-Z0-9]", "", str(c or "").upper())
def _num(v):
    try: return float(str(v).replace(",", ".")) if v not in (None, "") else None
    except (TypeError, ValueError): return None

# ---------------- tabelas ----------------
_PRONTA = {}
def ensure():
    if _PRONTA.get(db.DB_PATH): return
    import rules
    with db.session() as c:
        have = {r[1] for r in c.execute("PRAGMA table_info(supplier_ex)")}
        for col in ("endereco", "cep", "telefone", "contatos", "pasta", "ex_envio"):
            if col not in have: c.execute(f"ALTER TABLE supplier_ex ADD COLUMN {col} TEXT")
        c.execute("""CREATE TABLE IF NOT EXISTS envio_lotes(id INTEGER PRIMARY KEY, fornecedor TEXT NOT NULL, ano INTEGER NOT NULL, mes INTEGER NOT NULL, parte INTEGER NOT NULL DEFAULT 1,
                     status TEXT NOT NULL DEFAULT 'gerado', dados TEXT, pasta TEXT, rev INTEGER DEFAULT 0, arquivos TEXT, gerado_em TEXT, enviado_em TEXT, por TEXT,
                     created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT)""")
        if "etapas" not in {r[1] for r in c.execute("PRAGMA table_info(envio_lotes)")}: c.execute("ALTER TABLE envio_lotes ADD COLUMN etapas TEXT")          # update 49: viagens.marcar_etapa
        c.execute("""CREATE TABLE IF NOT EXISTS envio_pacotes(tracking TEXT PRIMARY KEY, fornecedor TEXT, lote_id INTEGER, saiu_em TEXT, coleta_em TEXT, entregue_em TEXT, entregue_fonte TEXT,
                     kg REAL, frete REAL, conjunto INTEGER, fatura TEXT, servico TEXT, arquivo TEXT, eventos TEXT, excecao TEXT, api_em TEXT, updated_at TEXT)""")          # update 49: uma caixa por 1Z
        tem = {r[1] for r in c.execute("PRAGMA table_info(envio_pacotes)")}
        for col in ("coleta_hora", "entregue_hora", "aparte"):          # update 53: a janela da coleta no recibo e a hora da entrega no aviso da UPS; update 54: o aviso que não bate com a viagem e a resposta (JSON)
            if col not in tem: c.execute(f"ALTER TABLE envio_pacotes ADD COLUMN {col} TEXT")
        c.execute("CREATE TABLE IF NOT EXISTS envio_horas(k TEXT, parada INTEGER, em TEXT NOT NULL, hora TEXT, PRIMARY KEY(k,parada))")          # update 53: o que foi anotado à mão em cada parada da rota
        # uma linha por amostra enviada: o que as sincronizações viram do FOB e do desenho (datas) e o que foi marcado à mão
        c.execute("""CREATE TABLE IF NOT EXISTS envio_retornos(shipment_id INTEGER PRIMARY KEY, code TEXT, primeira_leitura TEXT, antes INTEGER DEFAULT 0,
                     fob_em TEXT, fob_valor REAL, desenho_em TEXT, manual TEXT, updated_at TEXT)""")
        cols = {r[1] for r in c.execute("PRAGMA table_info(envio_retornos)")}
        # update 34: de onde veio a data do desenho (g, servidor, foto); update 38: do FOB também, e o link da mensagem do Gmail
        for col in ("desenho_fonte", "fob_fonte", "fob_link", "desenho_link"):
            if col not in cols: c.execute(f"ALTER TABLE envio_retornos ADD COLUMN {col} TEXT")
        for sup, d in SEMENTE.items():
            c.execute("INSERT OR IGNORE INTO supplier_ex(supplier,ex_code,full_name) VALUES(?,?,?)", (sup, {"ZS": "EX0002116", "E-WIN": "EX0002110", "XGM": "EX0008042"}[sup], sup))
            for col in ("endereco", "cep", "telefone", "pasta"):
                if d.get(col): c.execute(f"UPDATE supplier_ex SET {col}=? WHERE supplier=? AND coalesce({col},'')=''", (d[col], sup))
            c.execute("UPDATE supplier_ex SET contatos=? WHERE supplier=? AND coalesce(contatos,'')=''", (json.dumps(d["contatos"]), sup))
    if rules._setting("envio_ex_v49") is None:          # update 49 · Q10: EX0002117 vale só nas planilhas do envio; no resto do app a ZS é EX0002116; uma vez só
        with db.session() as c:
            c.execute("UPDATE supplier_ex SET ex_envio='EX0002117',ex_code='EX0002116' WHERE supplier='ZS'")
            c.execute("UPDATE sample_shipments SET ex_code='EX0002116' WHERE supplier='ZS' AND ex_code='EX0002117'")
        rules.set_setting("envio_ex_v49", "1")
    if rules._setting("envio_meta_v34") is None:          # update 34 · Q6: o desenho em até 1 mês (era 45 dias); uma vez só
        rules.set_setting("envio_meta_desenho", "30"); rules.set_setting("envio_meta_v34", "1")
    _PRONTA[db.DB_PATH] = True

# ---------------- configuração ----------------
def time_envio():
    """«Time do envio de amostra»: cópia dos 3 e-mails. Começa igual ao time da ECO."""
    import rules, eco
    v = rules._setting("envio_time")
    return list(eco.TIME_PADRAO) if v is None else [x for x in re.split(r"[\s,;]+", v) if "@" in x]

def metas():
    import rules
    def n(k, pad):
        try: return max(1, int(float(rules._setting(k) or pad)))
        except (TypeError, ValueError): return pad
    return {"fob": n("envio_meta_fob", 30), "desenho": n("envio_meta_desenho", 30)}

def fornecedores():
    ensure()
    out = []
    for r in q("SELECT * FROM supplier_ex ORDER BY CASE supplier WHEN 'ZS' THEN 0 WHEN 'E-WIN' THEN 1 WHEN 'XGM' THEN 2 ELSE 3 END, supplier"):
        try: ct = json.loads(r.get("contatos") or "[]")
        except ValueError: ct = []
        out.append({"fornecedor": r["supplier"], "ex": r.get("ex_envio") or r["ex_code"], "nome": r.get("full_name") or r["supplier"], "endereco": r.get("endereco") or "", "cep": r.get("cep") or "",
                    "telefone": r.get("telefone") or "", "contatos": ct, "pasta": r.get("pasta") or re.sub(r"[^A-Z0-9]", "", r["supplier"].upper())})
    return out

def fornecedor(sup):
    import shipments
    s = shipments.canon_supplier(sup)
    f = next((x for x in fornecedores() if x["fornecedor"] == s), None)
    if not f: raise ValueError(f"Fornecedor «{sup}» não está no cadastro (Configurações › Regras de negócio).")
    return f

def salvar_fornecedor(sup, d):
    """Cadastro do fornecedor para as planilhas do envio: EX (só do envio), endereço, CEP, telefone e contatos (o 1º recebe o «Dear»)."""
    f = fornecedor(sup); ex = (d.get("ex") or f["ex"] or "").strip().upper()
    if not re.fullmatch(r"EX\d{4,10}", ex): raise ValueError("Informe o EX no formato EX0002117.")
    ct = []
    for c in d.get("contatos") or []:
        nome, mail = (c.get("nome") or "").strip(), (c.get("email") or "").strip()
        if not nome and not mail: continue
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", mail): raise ValueError(f"E-mail inválido no contato {nome or mail}.")
        ct.append({"nome": nome or mail.split("@")[0], "email": mail})
    with db.session() as c:
        c.execute("UPDATE supplier_ex SET ex_envio=?,endereco=?,cep=?,telefone=?,contatos=? WHERE supplier=?",
                  (ex, (d.get("endereco") or "").strip(), (d.get("cep") or "").strip(), (d.get("telefone") or "").strip(), json.dumps(ct, ensure_ascii=False), f["fornecedor"]))
    return fornecedor(f["fornecedor"])

def config():
    ensure()
    import rules
    cx = (rules._setting("envio_ultima_caixa") or "").split("x")
    cx = [float(x) for x in cx] if len(cx) == 3 and all(_num(x) for x in cx) else CAIXA_PADRAO
    return {"fornecedores": fornecedores(), "time": time_envio(), "metas": metas(), "frete": _pessoas(FRETE), "pedido": _pessoas(PEDIDO), "raiz": RAIZ,
            "caixa": cx, "contencao": CONTENCAO, "limite": LIMITE_PEDIDO, "meses": MESES, "hoje": _hoje().isoformat()}

def _pessoas(g): return {k: [{"nome": n, "email": e} for n, e in v] for k, v in g.items()}

# ---------------- montar o lote ----------------
def _amortecedor_sql(a="s"):
    return f"(upper({a}.perfect_code) LIKE 'AMD%' OR upper(coalesce({a}.description,'')) LIKE '%AMORTECEDOR%')"

def _rd(codes):
    """Aplicação, veículo e fornecedor previsto de cada código, do Desenvolvimento."""
    out = {}
    if not codes: return out
    for r in q(f"SELECT code,make,vehicle,year_from,year_to,description,supplier FROM rd_projects WHERE upper(code) IN ({','.join('?' * len(codes))}) ORDER BY id", [c.upper() for c in codes]):
        out.setdefault(r["code"].upper(), r)
    return out

def _aplicacao(rd, s):
    if rd and rd.get("vehicle"):
        anos = "/".join(str(x) for x in (rd.get("year_from"), rd.get("year_to")) if x)
        return " - ".join(x for x in (rd.get("make"), rd.get("vehicle"), anos) if x).upper()
    return (s.get("application") or "").upper()

def _lado_en(desc, side):
    d = (desc or "").upper()
    return (("FRONT " if "DIANT" in d else "REAR " if "TRAS" in d else "") + LADO_EN.get(side, "")).strip()

def exportacao(veiculo, marca, code):
    """Informação adicional de exportação do item (vai na ENVIO): «<VEÍCULO> VEHICLE COMERCIAL BRAND <MARCA> MODEL <CÓDIGO> FOR PRODUCT DEVELOPMENT»."""
    v = (veiculo or "").strip().upper(); m = (marca or "").strip().upper()
    return f"{v} VEHICLE COMERCIAL{' BRAND ' + m if m else ''} MODEL {code} FOR PRODUCT DEVELOPMENT".strip()

def _pendentes(liberado):
    return q(f"""SELECT s.id,s.perfect_code,s.description,s.application,s.side,s.supplier,s.sc_number,s.order_id,s.received_at,
                       o.best_price,o.price_usd,o.net_weight,o.gross_weight,o.sample_code,o.supplier o_sup,o.stage
                FROM sample_shipments s LEFT JOIN sample_orders o ON o.id = coalesce(s.order_id,
                     (SELECT o2.id FROM sample_orders o2 WHERE upper(o2.perfect_code)=upper(s.perfect_code) ORDER BY o2.id DESC LIMIT 1))
                WHERE s.status='pendente_projeto' AND s.liberado_em IS {'NOT ' if liberado else ''}NULL AND {_amortecedor_sql()} ORDER BY s.perfect_code""")

def aguardando():
    """Update 49 · Q2: amostras que ainda não foram levadas da Compra («Aprovado» → «Levar para o envio»): ficam fora dos lotes."""
    return [{"sid": s["id"], "code": s["perfect_code"], "apl": s["application"] or s["description"] or "", "etapa": s["stage"], "order_id": s["order_id"]} for s in _pendentes(False)]

def liberar(sid, sup):
    """Amostra sem pedido na Compra (não tem como ficar «Aprovada»): vai para o envio pela própria tela."""
    import shipments
    f = fornecedor(sup); s = next((x for x in _pendentes(False) if x["id"] == int(sid)), None)
    if not s: raise ValueError("A amostra já saiu de «Aguardando aprovação». Atualize a tela.")
    if s["stage"]: raise ValueError(f"{s['perfect_code']} tem pedido na Compra: aprove o projeto e leve por lá.")
    with db.session() as c: c.execute("UPDATE sample_shipments SET supplier=?,ex_code=?,liberado_em=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", (f["fornecedor"], shipments.ex_for(f["fornecedor"]), _hoje().isoformat(), s["id"]))

def candidatos(venda=None):
    """Amostras de amortecedor levadas da Compra, com o que ela sabe delas (valor pago, pesos, código da amostra). `venda` = dólar do dia: o preço em real vira dólar.
    Sem peso líquido na Compra vale o do cadastro do Protheus (código D-AMD…)."""
    ensure()
    import shipments, bi03
    shipments.sync(); rows = _pendentes(True)
    rd = _rd(list({r["perfect_code"] for r in rows if r["perfect_code"]})); pesos = bi03.pesos([r["perfect_code"] for r in rows])
    out = []
    for s in rows:
        r = rd.get((s["perfect_code"] or "").upper()); code = (s["perfect_code"] or "").upper(); p = pesos.get(code) or {}
        desc = s["description"] or (r or {}).get("description") or ""; pago = _num(s["best_price"])
        liq = _num(s["net_weight"]) or p.get("liq") or 0.0; bru = _num(s["gross_weight"]) or p.get("bruto") or 0.0
        if bru <= liq: bru = round(liq + BRUTO_PADRAO, 2) if liq else 0.0
        amostra = (s["sample_code"] or "").strip(); amostra = "" if amostra in ("-", "—") else amostra
        out.append({"sid": s["id"], "code": code, "envio": "D-" + code, "desc": desc.upper(), "apl": _aplicacao(r, s), "veiculo": ((r or {}).get("vehicle") or s["application"] or "").upper(),
                    "side": s["side"], "lado": LADO.get(s["side"], ""), "lado_en": _lado_en(desc, s["side"]), "qtd": 1, "pago": pago,
                    "valor": round(pago / venda if pago and venda else _num(s["price_usd"]) or 0.0, 2), "do_cadastro": not _num(s["net_weight"]) and bool(p.get("liq")),
                    "liq": liq, "bruto": bru, "amostra": amostra, "marca": "", "sc": s["sc_number"] or "", "order_id": s["order_id"], "recebida": s["received_at"],
                    "sup": shipments.canon_supplier(s["supplier"] or (r or {}).get("supplier") or s["o_sup"])})
    return out

def dividir(itens, limite=LIMITE_PEDIDO):
    """Pedidos de até US$ 1.000: o maior valor primeiro, no 1º pedido em que couber (item acima do limite fica sozinho). Grava `pedido` (1, 2, …) em cada item."""
    tot = []
    for it in sorted(itens, key=lambda i: -(i["valor"] * i.get("qtd", 1))):
        v = it["valor"] * it.get("qtd", 1)
        k = next((n for n, t in enumerate(tot) if t + v <= limite + 1e-9), None)
        if k is None: tot.append(v); it["pedido"] = len(tot)
        else: tot[k] += v; it["pedido"] = k + 1
    return itens

def parte_sugerida(sup, ano, mes, ignorar=None):
    """1 + os lotes do app no mesmo fornecedor e mês; se a pasta já tem «Parte N», a próxima."""
    n = (q1("SELECT COUNT(*) n FROM envio_lotes WHERE fornecedor=? AND ano=? AND mes=? AND id<>?", (sup, ano, mes, ignorar or 0)) or {}).get("n", 0)
    k = 0
    m = _pasta_mes(sup, ano, mes, criar=False)
    try: k = max([int(x.group(1)) for x in (re.match(r"(?i)part[e]?\s*(\d+)$", n_.strip()) for n_ in os.listdir(m)) if x] or [0])
    except OSError: pass
    return max(n, k) + 1

def montar():
    """Tudo o que a tela precisa para montar um lote: candidatos, dólar do dia, quem aguarda aprovação, cadastro e caixa sugerida."""
    import dolar
    c = config(); h = _hoje(); usd = dolar.do_dia(h); itens = candidatos((usd or {}).get("venda"))
    em_lote = {}          # amostras que já estão num lote gerado (ainda não enviado): a tela não as marca sozinha em outro lote
    for r in q("SELECT id,fornecedor,ano,mes,parte,dados FROM envio_lotes WHERE status='gerado'"):
        for i in json.loads(r["dados"] or "{}").get("itens") or []: em_lote[int(i["sid"])] = {"id": r["id"], "rotulo": rotulo(r["fornecedor"], r["ano"], r["mes"], r["parte"])}
    for i in itens: i["lote"] = em_lote.get(i["sid"])
    return {**c, "itens": itens, "dolar": usd, "aguardando": aguardando(), "ano": h.year, "mes": h.month}

def destino(sup, ano, mes, parte=None, lid=None, corpos=None):
    """O que vai sair antes do clique: parte sugerida, pasta (a do mês que já existir), os 3 nomes com a próxima REV e a prévia dos 3 e-mails."""
    import envios_xlsx
    f = fornecedor(sup); ano, mes = int(ano), int(mes)
    if not 1 <= mes <= 12: raise ValueError("Mês inválido.")
    parte = max(1, int(_num(parte) or parte_sugerida(f["fornecedor"], ano, mes, lid)))
    pasta = pasta_lote(f["fornecedor"], ano, mes, parte, criar=False)
    l = {"mes": mes, "ano": ano, "rev": 0, "forn": {"arquivo": f["pasta"]}}
    l["rev"] = _proxima_rev(pasta, envios_xlsx.nomes(l)); nomes = envios_xlsx.nomes(l)
    return {"parte": parte, "pasta": pasta, "rev": l["rev"], "nomes": nomes, "existe": os.path.isdir(pasta),
            "emails": emails({"fornecedor": f["fornecedor"], "ano": ano, "mes": mes, "parte": parte, "dados": {"corpos": corpos or {}}, "nomes": nomes})}

# ---------------- pastas ----------------
def _pasta_forn(sup):
    try: return fornecedor(sup)["pasta"]
    except ValueError: return re.sub(r"[^A-Z0-9]", "", str(sup).upper())

def _pasta_mes(sup, ano, mes, criar=True):
    """«<ano>\\AMORTECEDOR\\<FORN>\\<n - Mês>»: usa a que já existir com o mesmo número («10- Outubro», «6 - Junho»)."""
    base = os.path.join(RAIZ, str(ano), "AMORTECEDOR", _pasta_forn(sup))
    try: ja = next((n for n in sorted(os.listdir(base)) if re.match(rf"^0?{mes}\s*-", n) and os.path.isdir(os.path.join(base, n))), None)
    except OSError: ja = None
    cam = os.path.join(base, ja or f"{mes} - {MESES[mes - 1]}")
    if criar: os.makedirs(cam, exist_ok=True)
    return cam

def pasta_lote(sup, ano, mes, parte, criar=True):
    m = _pasta_mes(sup, ano, mes, criar)
    if parte > 1:
        try: ja = next((n for n in os.listdir(m) if re.fullmatch(rf"(?i)part[e]?\s*{parte}", n.strip())), None)
        except OSError: ja = None
        m = os.path.join(m, ja or f"Parte {parte}")
    if criar:
        for sub in ("", "Arquivos", "PROJETOS"): os.makedirs(os.path.join(m, sub), exist_ok=True)
    return m

def _proxima_rev(pasta, nomes):
    """REV seguinte às planilhas do lote que já estão na pasta (REV.00 se não houver)."""
    prefixos = [re.sub(r"\s*-\s*REV\.\d+\.xlsx$", "", n).upper() for n in nomes.values()]
    revs = []
    try:
        for n in os.listdir(pasta):
            m = re.match(r"(.*?)\s*-\s*REV\.(\d+)\.xlsx$", n, re.I)
            if m and m.group(1).upper().strip() in prefixos: revs.append(int(m.group(2)))
    except OSError: pass
    return max(revs) + 1 if revs else 0

def _dentro(p, raiz): return os.path.normcase(os.path.abspath(p)).startswith(os.path.normcase(os.path.abspath(raiz)))

# ---------------- gerar ----------------
def _limpar(d):
    """Confere o lote vindo da tela e devolve (fornecedor, itens, caixas, falta)."""
    import shipments
    f = fornecedor(d.get("fornecedor"))
    itens = []
    for it in d.get("itens") or []:
        x = {k: it.get(k) for k in ("sid", "code", "envio", "desc", "apl", "veiculo", "side", "lado", "lado_en", "amostra", "marca", "sc")}
        x["code"] = (x["code"] or "").upper(); x["envio"] = x["envio"] or "D-" + x["code"]
        x["qtd"] = max(1, int(_num(it.get("qtd")) or 1)); x["valor"] = round(_num(it.get("valor")) or 0.0, 2)
        x["liq"] = round(_num(it.get("liq")) or 0.0, 3); x["bruto"] = round(_num(it.get("bruto")) or (x["liq"] + BRUTO_PADRAO if x["liq"] else 0.0), 3)
        x["pedido"] = max(1, int(_num(it.get("pedido")) or 1)); x["exp"] = exportacao(x["veiculo"], x["marca"], x["code"])
        itens.append(x)
    if not itens: raise ValueError("Escolha ao menos uma amostra para o lote.")
    ordem = sorted({i["pedido"] for i in itens}); ren = {p: n + 1 for n, p in enumerate(ordem)}          # pedidos sem buraco: 1, 2, 3…
    for i in itens: i["pedido"] = ren[i["pedido"]]
    np_ = len(ordem); caixas = []
    for cx in d.get("caixas") or []:
        caixas.append({"c": _num(cx.get("c")) or 0, "l": _num(cx.get("l")) or 0, "a": _num(cx.get("a")) or 0,
                       "pedidos": sorted({ren[p] for p in (int(_num(x) or 0) for x in cx.get("pedidos") or []) if p in ren})})
    if not caixas: caixas = [{"c": CAIXA_PADRAO[0], "l": CAIXA_PADRAO[1], "a": CAIXA_PADRAO[2], "pedidos": []}]
    sem = [p for p in range(1, np_ + 1) if not any(p in cx["pedidos"] for cx in caixas)]
    caixas[0]["pedidos"] = sorted(caixas[0]["pedidos"] + sem)
    caixas = [cx for cx in caixas if cx["pedidos"]]
    falta = [f"valor de {i['code']}" for i in itens if i["valor"] <= 0] + [f"peso líquido de {i['code']}" for i in itens if i["liq"] <= 0]
    falta += [f"medidas da caixa {n + 1}" for n, cx in enumerate(caixas) if min(cx["c"], cx["l"], cx["a"]) <= 0]
    if not f["contatos"]: falta.append(f"contato do fornecedor {f['fornecedor']} (Configurações › Regras de negócio)")
    return f, itens, caixas, falta

def _lote_xlsx(f, d, itens, caixas, rev, quem):
    np_ = max(i["pedido"] for i in itens)
    ct = f["contatos"]
    return {"mes": int(d["mes"]), "ano": int(d["ano"]), "parte": int(d.get("parte") or 1), "rev": rev, "gerado": _agora(), "por": quem or "", "contencao": CONTENCAO,
            "forn": {"nome": f["fornecedor"], "arquivo": f["pasta"], "ex": f["ex"], "end": f["endereco"], "cep": f["cep"], "tel": f["telefone"],
                     "contato": ", ".join(f"{c['nome']} ({c['email']})" for c in ct), "contato_en": ", ".join(c["nome"] for c in ct)},
            "pedidos": [[{**i, "cod": i["code"], "par": _par(i["code"])} for i in itens if i["pedido"] == p] for p in range(1, np_ + 1)], "caixas": caixas, "dolar": d.get("dolar")}

def _par(code):
    """O outro lado do item (LD × LE), para a planilha do fornecedor."""
    import validacao
    p = validacao.par(code); return p["code"] if p else None

def gerar(d, quem=None):
    """Grava as 3 planilhas na pasta do lote (REV seguinte se já houver) e o lote no app. `d.id` refaz um lote gerado (ainda não enviado)."""
    ensure()
    import envios_xlsx, rules, dolar
    d["dolar"] = dolar.do_dia(_hoje()); f, itens, caixas, falta = _limpar(d)
    if falta: raise ValueError("Falta: " + "; ".join(falta))
    h = _hoje(); d["ano"] = int(d.get("ano") or h.year); d["mes"] = int(d.get("mes") or h.month)
    if not 1 <= d["mes"] <= 12: raise ValueError("Mês inválido.")
    lid = int(d["id"]) if d.get("id") else None
    if lid:
        velho = lote(lid)
        if velho["status"] == "enviado": raise ValueError("Este lote já foi marcado como enviado: desfaça o envio antes de refazer.")
    livres = {r["id"] for r in q(f"SELECT id FROM sample_shipments WHERE status='pendente_projeto' AND liberado_em IS NOT NULL AND id IN ({','.join('?' * len(itens))})", [i["sid"] for i in itens])}
    fora = [i["code"] for i in itens if i["sid"] not in livres]
    if fora: raise ValueError(f"Já não estão prontas para o envio: {', '.join(fora)}. Atualize a tela.")
    d["parte"] = max(1, int(_num(d.get("parte")) or parte_sugerida(f["fornecedor"], d["ano"], d["mes"], lid)))
    pasta = pasta_lote(f["fornecedor"], d["ano"], d["mes"], d["parte"])
    l = _lote_xlsx(f, d, itens, caixas, 0, quem)
    l["rev"] = _proxima_rev(pasta, envios_xlsx.nomes(l))
    arqs = envios_xlsx.gerar(l, pasta)
    ult = caixas[-1]; rules.set_setting("envio_ultima_caixa", "x".join(f"{v:g}" for v in (ult["c"], ult["l"], ult["a"])), quem)
    dados = {"itens": itens, "caixas": caixas, "corpos": d.get("corpos") or {}, "dolar": d["dolar"]}
    campos = {"fornecedor": f["fornecedor"], "ano": d["ano"], "mes": d["mes"], "parte": d["parte"], "status": "gerado", "dados": json.dumps(dados, ensure_ascii=False),
              "pasta": pasta, "rev": l["rev"], "arquivos": json.dumps(arqs, ensure_ascii=False), "gerado_em": _agora().isoformat(timespec="seconds"), "por": quem,
              "updated_at": _agora().isoformat(timespec="seconds")}
    with db.session() as c:
        if lid: c.execute(f"UPDATE envio_lotes SET {','.join(k + '=?' for k in campos)} WHERE id=?", [*campos.values(), lid])
        else: lid = c.execute(f"INSERT INTO envio_lotes({','.join(campos)}) VALUES({','.join('?' * len(campos))})", list(campos.values())).lastrowid
    aviso = [f"o pedido {p} passa de US$ 1.000" for p in range(1, max(i['pedido'] for i in itens) + 1) if sum(i["valor"] * i["qtd"] for i in itens if i["pedido"] == p) > LIMITE_PEDIDO + 1e-9]
    out = lote(lid); out["aviso"] = ("Atenção: " + "; ".join(aviso) + ".") if aviso else ""
    return out

# ---------------- lotes ----------------
def rotulo(sup, ano, mes, parte):
    return f"{sup}, {MESES[mes - 1].lower()} de {ano}" + (f", parte {parte}" if (parte or 1) > 1 else "")

def lote(lid):
    ensure()
    r = q1("SELECT * FROM envio_lotes WHERE id=?", (lid,))
    if not r: raise LookupError("Lote não encontrado.")
    r["dados"] = json.loads(r["dados"] or "{}"); r["arquivos"] = json.loads(r["arquivos"] or "{}"); r["etapas"] = json.loads(r.get("etapas") or "{}")
    r["rotulo"] = rotulo(r["fornecedor"], r["ano"], r["mes"], r["parte"])
    its = r["dados"].get("itens") or []
    r["resumo"] = {"itens": len(its), "pedidos": len({i["pedido"] for i in its}), "caixas": len(r["dados"].get("caixas") or []), "valor": round(sum(i["valor"] * i["qtd"] for i in its), 2)}
    r["nomes"] = {k: os.path.basename(v) for k, v in r["arquivos"].items()}; r["emails"] = emails(r)          # depois dos nomes: o rascunho diz qual planilha anexar
    return r

def marcar_enviado(lid, data=None, desfazer=False):
    """Marca as amostras do lote como enviadas (data do envio e o EX do fornecedor). Desfazer devolve para «Pendente projeto»."""
    import shipments
    l = lote(lid); ids = [int(i["sid"]) for i in l["dados"].get("itens") or []]
    if desfazer:
        if l["status"] != "enviado": raise ValueError("O lote não está marcado como enviado.")
        shipments.set_status(ids, "pendente_projeto")
        with db.session() as c:
            c.execute("UPDATE envio_lotes SET status='gerado',enviado_em=NULL,updated_at=? WHERE id=?", (_agora().isoformat(timespec="seconds"), lid))
            c.execute("DELETE FROM envio_horas WHERE k=?", (str(lid),))
            c.execute(f"DELETE FROM envio_retornos WHERE shipment_id IN ({','.join('?' * len(ids))}) AND fob_em IS NULL AND desenho_em IS NULL", ids)
        return lote(lid)
    if l["status"] == "enviado": raise ValueError("O lote já está marcado como enviado.")
    data = data or _hoje().isoformat()
    try: datetime.date.fromisoformat(data)
    except ValueError: raise ValueError("Data do envio inválida.")
    shipments.mark_sent(ids, l["fornecedor"], data)
    with db.session() as c:
        c.execute("UPDATE envio_lotes SET status='enviado',enviado_em=?,updated_at=? WHERE id=?", (data, _agora().isoformat(timespec="seconds"), lid))
    fotografar()
    return lote(lid)

def descartar(lid):
    l = lote(lid)
    if l["status"] == "enviado": raise ValueError("Lote enviado não pode ser descartado: desfaça o envio antes.")
    with db.session() as c: c.execute("DELETE FROM envio_lotes WHERE id=?", (lid,))

# ---------------- e-mails ----------------
def saudacao(hora=None):
    h = _agora().hour if hora is None else hora
    return "Bom dia" if h < 12 else "Boa tarde" if h < 18 else "Boa noite"

def _gmail(para, cc, assunto, corpo):
    return "https://mail.google.com/mail/?" + urllib.parse.urlencode({"view": "cm", "fs": "1", "to": ",".join(para), "cc": ",".join(cc), "su": assunto, "body": corpo}, quote_via=urllib.parse.quote)

def emails(l, hora=None):
    """Os 3 rascunhos (nada é enviado): frete, pedido e fornecedor; o time vai em cópia em todos. Os textos editados na tela ficam no lote (dados.corpos)."""
    import envios_xlsx
    f = fornecedor(l["fornecedor"]); s = saudacao(hora); parte = l.get("parte") or 1; time = time_envio()
    mes = f"{MESES[l['mes'] - 1]} {l['ano']}"; suf = f" - Parte {parte}" if parte > 1 else ""
    base = f"Envio de amostra (Amortecedores) - {mes} - {f['fornecedor']}{suf}"
    primeiro = (f["contatos"][0]["nome"] if f["contatos"] else "").strip()
    padrao = {
        "frete": f"Erik, {s.lower()}!\nEspero que esteja bem!\n\nPor gentileza, você consegue cotar o frete aéreo para os itens em anexo.\n\nFico à disposição para quaisquer dúvidas ou questionamentos.",
        "pedido": f"{s} Adriana!\nEspero que esteja bem.\n\nPoderia, por gentileza, realizar a colocação dos pedidos em anexo conforme os dados.\n\nQualquer dúvida estou à disposição",
        "fornecedor": (f"Dear {primeiro},\nHave a nice day.\n\nAttached is the list of the samples we are sending you by air. Please confirm payment for the samples and shipping by air as previously agreed.\n\n"
                       "Also, I've attached our drawings for your reference, if you have any of these items in your catalog, or can make it using the measurements and project, "
                       "please send your drawing and FOB price.\n\nIf you have any questions please let me know.\nThank you so much.")}
    corpos = ((l.get("dados") or {}).get("corpos") or {})
    nomes = l.get("nomes") or {}
    defs = [("frete", "Cotação do frete", [e for _, e in FRETE["para"]], [e for _, e in FRETE["cc"]], base, "envio"),
            ("pedido", "Pedido", [e for _, e in PEDIDO["para"]], [e for _, e in PEDIDO["cc"]], "Pedido: " + base, "pedido"),
            ("fornecedor", "Fornecedor", [c["email"] for c in f["contatos"]], [], f"Samples to {f['fornecedor']} - {envios_xlsx.MONTH[l['mes'] - 1]} PART {envios_xlsx.ROMANO[parte - 1]} - {l['ano']}", "samples")]
    out = []
    for k, tit, para, cc, assunto, anexo in defs:
        cc = list(dict.fromkeys([*cc, *[x for x in time if x not in para]]))
        corpo = corpos.get(k) or padrao[k]
        out.append({"chave": k, "titulo": tit, "para": para, "cc": cc, "assunto": assunto, "corpo": corpo, "padrao": padrao[k], "anexo": nomes.get(anexo, ""), "gmail": _gmail(para, cc, assunto, corpo)})
    return out

def salvar_corpos(lid, corpos):
    l = lote(lid); d = l["dados"]; d["corpos"] = {k: v for k, v in (corpos or {}).items() if k in ("frete", "pedido", "fornecedor") and isinstance(v, str)}
    with db.session() as c: c.execute("UPDATE envio_lotes SET dados=? WHERE id=?", (json.dumps(d, ensure_ascii=False), lid))
    return lote(lid)

# ---------------- acompanhamento ----------------
def _fob_desenho(codes):
    """{código: (menor FOB_FINAL, tem «PENDENTE DESENHO FORNECEDOR»)} pelo Desenvolvimento sincronizado."""
    out = {}
    if not codes: return out
    for r in q(f"SELECT upper(code) code,extra,drawing_substatus FROM rd_projects WHERE upper(code) IN ({','.join('?' * len(codes))})", list(codes)):
        fob = None
        try: fob = _num(json.loads(r["extra"] or "{}").get("FOB_FINAL"))
        except (ValueError, AttributeError): pass
        v, p = out.get(r["code"], (None, False))
        out[r["code"]] = (min(x for x in (v, fob) if x) if (v or fob) else None, p or "PENDENTE DESENHO FORNECEDOR" in (r["drawing_substatus"] or "").upper())
    return out

def _acompanhadas():
    return q(f"""SELECT s.id,upper(s.perfect_code) code,s.supplier,s.shipped_at,s.sc_number,s.order_id,s.application,s.description,s.status FROM sample_shipments s
                WHERE s.status IN ('enviada','finalizada') AND s.shipped_at>=? AND {_amortecedor_sql()} ORDER BY s.shipped_at DESC, s.perfect_code""", (DESDE,))

def _data_br(v):
    """«dd/mm/aaaa» ou «aaaa-mm-dd…» → «aaaa-mm-dd» (None se não for data)."""
    t = str(v or "").strip()
    m = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{4})", t) or None
    try: return datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1))).isoformat() if m else datetime.date.fromisoformat(t[:10]).isoformat()
    except ValueError: return None

def _aprovacao_servidor(codes):
    """{(código, fornecedor): DATA APROV} do Desenvolvimento sincronizado (rd_projects.extra); a chave com fornecedor vazio vale para qualquer um."""
    out = {}
    if not codes: return out
    for r in q(f"SELECT upper(code) code,supplier,extra FROM rd_projects WHERE upper(code) IN ({','.join('?' * len(codes))})", list(codes)):
        try: d = _data_br(json.loads(r["extra"] or "{}").get("DATA APROV"))
        except (ValueError, AttributeError): d = None
        if d:
            for k in ((r["code"], _k(r["supplier"])), (r["code"], "")): out[k] = min(out.get(k, d), d)
    return out

def datas_g(pares):
    """Update 34 · Q5: {(código, fornecedor): 'aaaa-mm-dd'} = criação do 1º «DES - …»/«RED - …» ou F-008 com o código e o fornecedor no nome, na pasta do item
    no G: (projetos da Desenvolvimento e controle do redesenvolvimento do fornecedor). A pasta de fotos não é lida. G: fora do ar: {}."""
    import validacao as V
    out = {}
    if not pares: return out
    bases = [V.G_DES_RAIZ]
    for f in {_k(s) for _c, s in pares if _k(s) in V.G_FORNECEDORES}:
        try: b = V.base_rd(f)
        except OSError: b = None
        if b: bases.append(b)
    pastas = []
    for b in bases:
        try: pastas += [(os.path.join(b, nome), {_k(t) for t in re.split(r"[\s,/+&]+", resto) if t}) for _n, nome, resto in V._numeradas(b)]
        except OSError: pass
    for code, sup in pares:
        ck, sk = _k(code), _k(sup)
        if not sk: continue
        for pasta, cods in pastas:
            if ck not in cods: continue
            for dp, dn, fn in os.walk(pasta):
                dn[:] = [d for d in dn if not d.upper().startswith("FOTO")]
                for f in fn:
                    nome = f.upper()
                    if nome.startswith("~$") or not nome.startswith(("DES - ", "RED - ", "F-008")): continue
                    toks = {_k(t) for t in nome.rsplit(".", 1)[0].split(" - ")}
                    if ck not in toks or sk not in toks: continue
                    try: d = datetime.date.fromtimestamp(os.path.getctime(os.path.join(dp, f))).isoformat()
                    except OSError: continue
                    out[(code, sup)] = min(out.get((code, sup), d), d)
    return out

EMAILS = os.path.join(db.DATA_DIR, "envio_emails.json")

def _emails():
    """Update 38: datas que o Claude leu nos e-mails «Samples to …» do Gmail (data/envio_emails.json; o app não acessa o Gmail).
    {"lido_em", "lotes": [{"assunto", "fornecedor", "link", "itens": [{"code", "fob_em", "fob_valor", "fob_link", "desenho_em", "desenho_link"}]}]}.
    Sem o arquivo (ou ilegível): nada."""
    try:
        with open(EMAILS, encoding="utf-8") as f: d = json.load(f)
    except (OSError, ValueError): return {"lido_em": None, "itens": []}
    its = [{**i, "code": _codigo_email(i.get("code")), "code_email": _k(i.get("code")), "fornecedor": lt.get("fornecedor") or "", "assunto": lt.get("assunto") or "",
            "lote_link": lt.get("link")} for lt in d.get("lotes") or [] for i in lt.get("itens") or [] if i.get("fob_em") or i.get("desenho_em")]
    return {"lido_em": d.get("lido_em"), "itens": its}

def _existe(code):
    return bool(q1("""SELECT 1 FROM sample_shipments WHERE upper(perfect_code)=? UNION ALL SELECT 1 FROM rd_projects WHERE upper(code)=?
                      UNION ALL SELECT 1 FROM products WHERE upper(perfect_code)=? LIMIT 1""", (code, code, code)))

def _codigo_email(c):
    """Update 39 · Q2: código do e-mail que o app não conhece → o mesmo sem o zero depois de «AMD», se esse existir (AMD02445 → AMD2445; AMD08100 é real e fica)."""
    k = _k(c); m = re.fullmatch(r"AMD0(\d{4})", k)
    return "AMD" + m.group(1) if m and not _existe(k) and _existe("AMD" + m.group(1)) else k

def _casar_emails(env, its):
    """Update 38 · Q6: liga cada item do e-mail a uma amostra do acompanhamento: mesmo código e fornecedor, e-mail no dia do envio ou depois (com dois envios,
    o mais recente antes do e-mail). Duas mensagens para a mesma amostra: vale a 1ª data de cada uma. O que não liga vai para «Para corrigir no cadastro»
    (o cadastro do app não é mudado). Update 39 · Q1: amortecedor que não está no Envio de amostra (ou está lá sem ter sido enviado) entra no estudo «só no
    e-mail», com a data de envio das amostras do mesmo e-mail de lote que estão no app; sem essa data, continua em «Para corrigir».
    → ({shipment_id: item}, [corrigir], {código: item só no e-mail})"""
    import validacao as V
    por, de_id = {}, {e["id"]: e for e in env}
    for e in env: por.setdefault(_k(e["code"]), []).append(e)
    casou, corrigir, sem_envio, lote_de = {}, [], [], {}
    for i in its:
        d0 = min(x for x in (i.get("fob_em"), i.get("desenho_em")) if x)
        outros, de = por.get(i["code"], []), ""
        if not outros:          # o outro lado do par (LD × LE, validacao.par) vale pela amostra enviada do par
            p = V.par(i["code"]); pc = _k(p["code"]) if p else ""
            if por.get(pc): outros, de = por[pc], f"Par do {pc}: "
        mesmos = [e for e in outros if _k(e["supplier"]) == _k(i["fornecedor"])]
        cand = [e for e in mesmos if e["shipped_at"][:10] <= d0]
        if cand:
            sid = max(cand, key=lambda e: e["shipped_at"])["id"]; j = casou.setdefault(sid, {})
            for k in ("fob_em", "desenho_em"):
                if i.get(k) and (not j.get(k) or i[k] < j[k]): j.update({k: i[k], k.replace("_em", "_link"): i.get(k.replace("_em", "_link")), **({"fob_valor": i.get("fob_valor")} if k == "fob_em" else {})})
            j.setdefault("lote_link", i.get("lote_link"))
            if i["code_email"] != i["code"]: j["code_email"] = i["code_email"]
            lote_de.setdefault((i["assunto"], _k(i["fornecedor"])), []).append((de_id[sid]["shipped_at"][:10], sid))
            continue
        dm = lambda s: f"{s[8:10]}/{s[5:7]}"
        if mesmos: mot = f"{de}O e-mail é de {dm(d0)}, antes do envio de {dm(mesmos[0]['shipped_at'])}."
        elif any(not _k(e["supplier"]) for e in outros): mot = f"{de}Sem fornecedor no Envio de amostra. No e-mail é da {i['fornecedor']}."
        elif outros: mot = f"{de}No Envio de amostra o fornecedor é {outros[0]['supplier']}; no e-mail é {i['fornecedor']}."
        else:
            s = q1("SELECT status,shipped_at FROM sample_shipments WHERE upper(perfect_code)=? ORDER BY id DESC LIMIT 1", (i["code"],))
            if s and s["shipped_at"] and s["shipped_at"][:10] < DESDE: continue          # Q8: envio de antes de 2026 fica fora do acompanhamento
            mot = f"O envio está como «{s['status'].replace('_', ' ').capitalize()}»." if s else "O item não está no Envio de amostra."
            if i["code"].startswith("AMD"): sem_envio.append((i, mot)); continue
        corrigir.append({"code": i["code"], "fornecedor": i["fornecedor"], "lote": i["assunto"], "link": i.get("desenho_link") or i.get("fob_link") or i.get("lote_link"), "motivo": mot})
    so = {}
    for i, mot in sem_envio:
        par = lote_de.get((i["assunto"], _k(i["fornecedor"]))) or []; ds = [d for d, _s in par]
        if not ds:
            corrigir.append({"code": i["code"], "fornecedor": i["fornecedor"], "lote": i["assunto"], "link": i.get("desenho_link") or i.get("fob_link") or i.get("lote_link"),
                             "motivo": mot + " Nenhuma amostra deste e-mail de lote está no Envio de amostra para dar a data do envio."}); continue
        j = so.setdefault(i["code"], {"code": i["code"], "code_email": i["code_email"], "fornecedor": i["fornecedor"], "assunto": i["assunto"], "lote_link": i.get("lote_link"),
                                      "enviada": sorted(set(ds), key=lambda d: (-ds.count(d), d))[0], "motivo": mot})          # a data mais comum do lote (empate: a mais antiga)
        j["irma"] = next(s for d, s in par if d == j["enviada"])          # amostra do app no mesmo lote: dá o rótulo do lote na lista
        for k in ("fob_em", "desenho_em"):
            if i.get(k) and (not j.get(k) or i[k] < j[k]): j.update({k: i[k], k.replace("_em", "_link"): i.get(k.replace("_em", "_link")), **({"fob_valor": i.get("fob_valor")} if k == "fob_em" else {})})
    return casou, corrigir, so

def _manuais(r):
    """Campos marcados à mão na linha de envio_retornos (a marcação manual nunca é trocada)."""
    try: return set(json.loads(r["manual"]).get("campos") or []) if r and r.get("manual") else set()
    except (ValueError, AttributeError): return set()

def fotografar(g=None):
    """Uma foto por sincronização: grava a 1ª vez que o FOB e o desenho aparecem para cada amostra enviada. Nunca apaga nem muda uma data de FOB já gravada.
    Update 34 · Q5: a data do desenho é a real quando existe (G:, depois DATA APROV do servidor, nunca antes do envio); a da foto fica só sem elas. O G: é
    lido uma vez por dia (g=None) ou quando g=True; marcação manual do desenho nunca é trocada."""
    import rules
    ensure()
    env = _acompanhadas(); hoje = _hoje().isoformat(); agora = _agora().isoformat(timespec="seconds")
    fd = _fob_desenho({e["code"] for e in env}); ja = {r["shipment_id"]: r for r in q("SELECT * FROM envio_retornos")}
    srv = _aprovacao_servidor({e["code"] for e in env})
    if g is None: g = rules._setting("envio_g_em") != hoje
    manual_des = lambda r: "desenho_em" in _manuais(r)
    gd = {}
    if g:
        try: gd = datas_g({(e["code"], e["supplier"] or "") for e in env if (ja.get(e["id"]) or {}).get("desenho_fonte") not in ("g", "email") and not manual_des(ja.get(e["id"]))})
        except OSError: gd = {}
        rules.set_setting("envio_g_em", hoje)
    novos = mudou = 0
    with db.session() as c:
        for e in env:
            fob, pend = fd.get(e["code"], (None, False)); r = ja.get(e["id"]); env_d = e["shipped_at"][:10]
            real = next(((d, f) for d, f in ((gd.get((e["code"], e["supplier"] or "")), "g"),
                                             (srv.get((e["code"], _k(e["supplier"]))) or srv.get((e["code"], "")), "servidor")) if d and d >= env_d), (None, None))
            if not r:
                antes = 1 if fob else 0          # já tinha FOB na 1ª foto: «Retorno antes do acompanhamento»
                des, fonte = real if real[0] else ((hoje, "foto") if fob and not pend else (None, None))
                c.execute("INSERT INTO envio_retornos(shipment_id,code,primeira_leitura,antes,fob_valor,desenho_em,desenho_fonte,updated_at) VALUES(?,?,?,?,?,?,?,?)",
                          (e["id"], e["code"], hoje, antes, fob, des, fonte, agora)); novos += 1
                continue
            ch = {}
            if fob and not r["fob_em"] and not r["antes"]: ch.update(fob_em=hoje, fob_valor=fob)
            elif fob and r["fob_valor"] is None: ch["fob_valor"] = fob
            if not manual_des(r) and r.get("desenho_fonte") != "email":          # update 38: a data do e-mail só perde para a marcação manual
                fonte_r = r.get("desenho_fonte") or ("foto" if r["desenho_em"] else None)
                if real[0] and (fonte_r != "g" or real[1] == "g") and (real[0], real[1]) != (r["desenho_em"], fonte_r) and not (fonte_r == "g" and real[1] == "servidor"):
                    ch.update(desenho_em=real[0], desenho_fonte=real[1])
                # sem data real: o FOB está no Desenvolvimento e o sub status já não é «PENDENTE DESENHO FORNECEDOR» (FOB marcado à mão não fecha o desenho)
                elif not real[0] and fob and not pend and not r["desenho_em"]: ch.update(desenho_em=hoje, desenho_fonte="foto")
            if ch:
                ch["updated_at"] = agora; mudou += 1
                c.execute(f"UPDATE envio_retornos SET {','.join(k + '=?' for k in ch)} WHERE shipment_id=?", [*ch.values(), e["id"]])
    # update 38 · Q4: prioridade manual > e-mail > G: > servidor > foto, para o FOB e o desenho; com a data do e-mail o FOB deixa de ser «antes do acompanhamento»
    em = _casar_emails(env, _emails()["itens"])[0]
    if em:
        ja = {r["shipment_id"]: r for r in q("SELECT * FROM envio_retornos")}
        with db.session() as c:
            for sid, i in em.items():
                r = ja.get(sid); man = _manuais(r); ch = {}
                if not r: continue
                if i.get("fob_em") and "fob_em" not in man:
                    novo = {"fob_em": i["fob_em"], "fob_fonte": "email", "fob_link": i.get("fob_link"), "antes": 0}
                    if i.get("fob_valor") is not None and "fob_valor" not in man: novo["fob_valor"] = _num(i["fob_valor"])
                    ch.update({k: v for k, v in novo.items() if r.get(k) != v})
                if i.get("desenho_em") and "desenho_em" not in man:
                    ch.update({k: v for k, v in {"desenho_em": i["desenho_em"], "desenho_fonte": "email", "desenho_link": i.get("desenho_link")}.items() if r.get(k) != v})
                if ch:
                    ch["updated_at"] = agora; mudou += 1
                    c.execute(f"UPDATE envio_retornos SET {','.join(k + '=?' for k in ch)} WHERE shipment_id=?", [*ch.values(), sid])
    return {"novos": novos, "mudou": mudou}

def marcar_retorno(sid, d, quem=None):
    """Marcação manual: data (e valor) do FOB e data do desenho; vazio apaga a data. Fica registrado quem marcou."""
    ensure()
    r = q1("SELECT * FROM envio_retornos WHERE shipment_id=?", (sid,))
    if not r: raise LookupError("Amostra fora do acompanhamento.")
    ch = {}
    for k in ("fob_em", "desenho_em"):
        if k in d:
            v = (d.get(k) or "").strip() or None
            if v:
                try: datetime.date.fromisoformat(v)
                except ValueError: raise ValueError("Data inválida.")
            ch[k] = v
    if "fob_valor" in d: ch["fob_valor"] = _num(d.get("fob_valor"))
    if not ch: return
    campos = sorted(set(ch) | _manuais(r))          # update 38: salvar só o FOB não apaga a marcação anterior do desenho (e vice-versa)
    for k in ("fob", "desenho"):
        if f"{k}_em" in ch: ch.update({f"{k}_fonte": "manual" if ch[f"{k}_em"] else None, f"{k}_link": None})
    ch["manual"] = json.dumps({"por": quem, "em": _agora().isoformat(timespec="seconds"), "campos": campos}, ensure_ascii=False)
    with db.session() as c: c.execute(f"UPDATE envio_retornos SET {','.join(k + '=?' for k in ch)} WHERE shipment_id=?", [*ch.values(), sid])

def _dias(a, b):
    try: return (datetime.date.fromisoformat(str(b)[:10]) - datetime.date.fromisoformat(str(a)[:10])).days
    except (TypeError, ValueError): return None

def _estat(v, meta=None):
    """Update 34 · Q4: média simples (dias inteiros) e quantas passaram da meta."""
    return {"n": len(v), "media": round(sum(v) / len(v)) if v else None, "acima": sum(1 for x in v if meta and x > meta)}

def _mais(d, n): return (datetime.date.fromisoformat(d[:10]) + datetime.timedelta(n)).isoformat()
def _contar(chegou, hoje):
    """Dias desde a chegada; None enquanto a caixa ainda viaja."""
    n = _dias(chegou, hoje.isoformat()); return n if n is not None and n >= 0 else None

def acompanhamento(ano=None, foto=True):
    """Uma linha por amostra que já saiu. Os dias contam da chegada na China (viagens.py: aviso de entrega ou saída + média das viagens); quem ainda viaja não conta nem atrasa.
    `ano` = o do lote; no ano corrente entram também as amostras de antes que ainda esperam retorno (fora das médias)."""
    import viagens
    ensure()
    if foto: fotografar()          # a tela de Envios só conta (foto=False): o G: é lido na aba Acompanhamento e na sincronização
    M = metas(); hoje = _hoje(); todos, md = viagens.todos(); app = viagens.por_envio(todos); de = {l["rotulo"]: l["ano"] for l in todos}
    ret = {r["shipment_id"]: r for r in q("SELECT * FROM envio_retornos")}
    env = [e for e in _acompanhadas() if not (app.get(e["id"]) or {}).get("preparo")]; E = _emails(); casou, corrigir, so = _casar_emails(env, E["itens"])          # lote ainda em preparação: fora
    linhas = []
    for e in env:
        r = ret.get(e["id"]) or {}; sup = e["supplier"] or ""
        v = app[e["id"]]; lid, lot = v["lote_id"], v["lote"]
        antes = bool(r.get("antes")); fob_ok = bool(r.get("fob_em") or antes); des_ok = bool(r.get("desenho_em"))
        fonte = r.get("desenho_fonte") or ("foto" if des_ok else None); real = fonte in ("g", "servidor", "manual", "email")
        fob_fonte = r.get("fob_fonte") or ("manual" if "fob_em" in _manuais(r) and r.get("fob_em") else "foto" if r.get("fob_em") else None)
        dias = _contar(v["chegou"], hoje)
        if fob_ok and des_ok: sit, meta = "completo", None          # update 34: «antes» deixou de ser etapa
        elif fob_ok: sit, meta = "desenho", M["desenho"]
        else: sit, meta = "fob", M["fob"]
        linhas.append({"id": e["id"], "code": e["code"], "fornecedor": sup, "lote": lot, "lote_id": lid, "aparte": v["aparte"], "sc": e["sc_number"] or "", "order_id": e["order_id"],
                       "aplicacao": e["application"] or "", "enviada": e["shipped_at"][:10], "saiu": v["saiu"], "chegou": v["chegou"], "chegou_est": v["est"], "dias": dias, "situacao": sit, "meta": meta,
                       "atrasado": bool(meta and dias is not None and dias > meta), "antes": antes, "fob_valor": r.get("fob_valor"), "fob_em": r.get("fob_em"),
                       "fob_dias": None if antes else viagens.dias_retorno(v["chegou"], r.get("fob_em")), "desenho_em": r.get("desenho_em"),
                       "desenho_dias": viagens.dias_retorno(v["chegou"], r.get("desenho_em")) if real or not antes else None, "desenho_fonte": fonte,
                       "fob_fonte": fob_fonte, "fob_link": r.get("fob_link"), "desenho_link": r.get("desenho_link"), "lote_link": (casou.get(e["id"]) or {}).get("lote_link"),
                       "manual": json.loads(r["manual"]) if r.get("manual") else None})
    # update 39 · Q1: amostras «só no e-mail» (fora do cadastro do Envio de amostra): id negativo, sem SC nem marcação à mão
    lote_sid = {x["id"]: x for x in linhas}; rd = _rd(list(so))
    for n, (code, i) in enumerate(sorted(so.items()), 1):
        irma = lote_sid.get(i["irma"]) or {}; fob_ok, des_ok = bool(i.get("fob_em")), bool(i.get("desenho_em")); ch = irma.get("chegou") or _mais(i["enviada"], md); dias = _contar(ch, hoje)
        sit, meta = ("completo", None) if fob_ok and des_ok else ("desenho", M["desenho"]) if fob_ok else ("fob", M["fob"])
        linhas.append({"id": -n, "code": code, "fornecedor": i["fornecedor"], "lote": irma.get("lote") or i["assunto"], "lote_id": irma.get("lote_id"), "sc": "", "order_id": None,
                       "aplicacao": _aplicacao(rd.get(code), {}), "enviada": i["enviada"], "saiu": irma.get("saiu") or i["enviada"], "chegou": ch, "chegou_est": irma.get("chegou_est", True), "dias": dias, "situacao": sit, "meta": meta,
                       "atrasado": bool(meta and dias is not None and dias > meta), "antes": False, "fob_valor": _num(i.get("fob_valor")), "fob_em": i.get("fob_em"),
                       "fob_dias": viagens.dias_retorno(ch, i.get("fob_em")), "desenho_em": i.get("desenho_em"), "desenho_dias": viagens.dias_retorno(ch, i.get("desenho_em")),
                       "desenho_fonte": "email" if des_ok else None, "fob_fonte": "email" if fob_ok else None, "fob_link": i.get("fob_link"), "desenho_link": i.get("desenho_link"),
                       "lote_link": i.get("lote_link") or irma.get("lote_link"), "manual": None,
                       "so_email": {"assunto": i["assunto"], "motivo": i["motivo"], "code_email": i["code_email"] if i["code_email"] != code else None}})
    for x in linhas:          # Q2: código corrigido do e-mail (AMD02445 → AMD2445) aparece na linha da amostra do app também
        if x["id"] > 0 and casou.get(x["id"], {}).get("code_email") not in (None, x["code"]): x["code_email"] = casou[x["id"]]["code_email"]
    for x in linhas: x["ano"] = de.get(x["lote"]) or int(x["enviada"][:4])
    anos = sorted({hoje.year, *(x["ano"] for x in linhas)}, reverse=True)
    if ano: ano = int(ano); linhas = [x for x in linhas if x["ano"] == ano or (ano == hoje.year and x["ano"] < ano and x["situacao"] != "completo")]
    def grupo(ls):
        fob, des = ([x[k] for x in ls if x[k] is not None and ano in (None, x["ano"])] for k in ("fob_dias", "desenho_dias"))
        return {"fob": _estat(fob, M["fob"]), "desenho": _estat(des, M["desenho"]), "amostras": len(ls),
                "aguardando": sum(1 for x in ls if x["situacao"] != "completo"), "atrasados": sum(1 for x in ls if x["atrasado"])}
    forns = [f["fornecedor"] for f in fornecedores()]
    por = [{"fornecedor": f, **grupo([x for x in linhas if x["fornecedor"] == f])} for f in forns if any(x["fornecedor"] == f for x in linhas)]
    cont = {k: sum(1 for x in linhas if x["situacao"] == k) for k in ("fob", "desenho", "completo")}
    atr = [x for x in linhas if x["atrasado"]]
    return {"metas": M, "linhas": linhas, "geral": grupo(linhas), "por_fornecedor": por, "contagem": cont,
            "atrasados": {"total": len(atr), "fob": sum(1 for x in atr if x["situacao"] == "fob"), "desenho": sum(1 for x in atr if x["situacao"] == "desenho")},
            "desde": (q1("SELECT MIN(primeira_leitura) d FROM envio_retornos") or {}).get("d"), "hoje": hoje.isoformat(),
            "emails": {"lido_em": E["lido_em"], "datas": sum(1 for x in linhas if x["fob_fonte"] == "email") + sum(1 for x in linhas if x["desenho_fonte"] == "email")},
            "corrigir": corrigir, "ano": ano, "anos": anos, "media": md,
            "lotes": [{k: l[k] for k in ("rotulo", "fornecedor", "saiu", "chegou", "est", "fim", "fob_dias", "des_dias")} | {"n": len(l["itens"])} for l in todos if l["enviado"] and l["saiu"] >= DESDE and ano in (None, l["ano"])]}
