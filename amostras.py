"""Update 46: Compra de amostras em lote: arquivar, restaurar, excluir de vez, a cotação para o Douglas e o registro das SCs.

Arquivado (sample_orders.archived_at) sai do quadro, dos totais e do Excel, mas continua contando como amostra comprada, aparece na página do item,
mantém o vínculo com o Envio de amostra e não volta ao reimportar a Compra_de_amostra. Só o que está arquivado pode ser excluído de vez.

Cotação: os pedidos em «Cotação» com preço escolhido e ainda não enviados (quoted_at) viram a planilha «Cotacao - AMD - dd.mm - REV.nn.xlsx» (o modelo de
23/10/2026) numa pasta do app e um rascunho no Gmail para o Douglas, com o «Time da ECO» em cópia. Nada é enviado pelo app.
Update 47: a cotação pode levar só os selecionados (também os já enviados, como reenvio) e a aba Resumo mostra o que foi comprado, por loja, montadora,
fornecedor e mês (`compras`).
Update 48: «Marcar chegada» em lote e, quando o projeto do código é gerado (projetos.gerar), o pedido em «Chegou» passa para «Projeto finalizado».
Update 49: do «Aprovado» o usuário leva o pedido para o Envio de amostra escolhendo o fornecedor (`levar_envio`); nada entra no envio sozinho."""
import os, re, json, datetime, zipfile
import database as db
from queries import q, STAGES

DIR = os.path.join(db.DATA_DIR, "cotacoes")          # com PSD_DB numa cópia, fica ao lado dela
MESES = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"]

def _hoje(): return datetime.date.today()          # os testes trocam a data
def _agora(): return datetime.datetime.now()

def _ids(v):
    try: ids = list(dict.fromkeys(int(x) for x in v or []))
    except (TypeError, ValueError): raise ValueError("Pedido inválido.")
    if not ids: raise ValueError("Escolha ao menos um pedido.")
    return ids

def _marcar(ids, sql, params=()):
    """UPDATE/DELETE nos pedidos escolhidos; devolve quantos mudaram."""
    ids = _ids(ids)
    with db.session() as c: return c.execute(sql.replace("(ids)", f"({','.join('?' * len(ids))})"), [*params, *ids]).rowcount

# ---------------- arquivo ----------------
def arquivar(ids): return _marcar(ids, "UPDATE sample_orders SET archived_at=? WHERE archived_at IS NULL AND id IN (ids)", (_agora().isoformat(timespec="seconds"),))
def restaurar(ids): return _marcar(ids, "UPDATE sample_orders SET archived_at=NULL WHERE archived_at IS NOT NULL AND id IN (ids)")
def excluir(ids): return _marcar(ids, "DELETE FROM sample_orders WHERE archived_at IS NOT NULL AND id IN (ids)")          # cotações vão junto; o envio fica, sem o vínculo

def resumo():
    """A faixa das quatro próximas ações e a contagem das abas, sem os filtros da tela."""
    p = pendentes(); com = [r for r in p if r["preco"] is not None]
    n = lambda w: q(f"SELECT COUNT(*) n FROM sample_orders WHERE {w}")[0]["n"]
    return {"prontas": len(com), "prontas_valor": round(sum(r["preco"] for r in com), 2), "sem_preco": [r["code"] or "(sem código)" for r in p if r["preco"] is None],
            "aguardando": n("stage='cotacao' AND archived_at IS NULL AND quoted_at IS NOT NULL"), "finalizado": n("stage='finalizado' AND archived_at IS NULL"),
            "pedidos": n("archived_at IS NULL"), "arquivados": n("archived_at IS NOT NULL")}

# ---------------- cotação ----------------
def pendentes(ids=None):
    """Pedidos em «Cotação» que ainda não foram para o Douglas, os sem preço no fim. `ids` = só estes, e aí os já enviados também valem (reenvio)."""
    rows = q(f"SELECT id,upper(trim(perfect_code)) code,side,sample_code,ship_code,application,month,notes,product_id,quoted_at FROM sample_orders WHERE stage='cotacao' AND archived_at IS NULL {'AND quoted_at IS NULL' if ids is None else ''} ORDER BY code")
    cot = {}
    for r in q("SELECT order_id,price,link,chosen FROM sample_quotes ORDER BY id"): cot.setdefault(r["order_id"], []).append(r)
    for r in rows:
        r["quotes"] = cot.get(r["id"], []); r["preco"] = next((x["price"] for x in r["quotes"] if x["chosen"] and x["price"] is not None), None)
    if ids is not None: ids = set(_ids(ids)); rows = [r for r in rows if r["id"] in ids]
    return sorted(rows, key=lambda r: r["preco"] is None)

def _nome(rev): return f"Cotacao - AMD - {_hoje():%d.%m} - REV.{rev:02d}.xlsx"
def _proxima_rev():
    """Revisão seguinte às planilhas de cotação de hoje (REV.00 se não houver)."""
    pre = _nome(0)[:-len("00.xlsx")]
    try: revs = [int(m.group(1)) for m in (re.fullmatch(re.escape(pre) + r"(\d+)\.xlsx", n) for n in os.listdir(_pasta())) if m]
    except OSError: revs = []
    return max(revs) + 1 if revs else 0
def _pasta(): return os.path.join(DIR, str(_hoje().year))

def cotacao(ids=None):
    """O que a tela mostra antes de gerar: os itens (todos os pendentes ou só os `ids`), o nome da planilha e o e-mail (texto editável)."""
    import eco
    s = eco.saudacao(_agora().hour)
    return {"itens": pendentes(ids), "arquivo": _nome(_proxima_rev()), "para": eco.PARA, "para_nome": eco.REVISOR, "cc": [x for x in eco.time_eco() if x != eco.PARA],
            "assunto": f"Cotação - Amortecedores - {_hoje():%d/%m}",
            "corpo": f"{s}, Douglas!\nEspero que esteja bem!\n\nSegue anexo a cotação para a compra de amostras deste mês.\n\nPoderia, por gentileza, verificar e enviar o n° das solicitações?\n\n"
                     "Fico à disposição caso tenha quaisquer apontamentos e dúvidas.\nDesde já agradeço!"}

COLUNAS = ["Código PERFECT", "Lado", "Código amostra", "Nº SC", "Cód. envio", "Aplicação", "Mês", "Preço escolhido", "Preço 1", "Link 1", "Preço 2", "Link 2", "Preço 3", "Link 3", "Observações"]

def _lado(r):
    """«Diant. LD», «Tras. LD/LE»: o eixo vem do texto da aplicação e o lado, do pedido."""
    t = (r["application"] or "").upper(); eixo = "Diant." if re.search(r"DIANT|FRONT", t) else "Tras." if re.search(r"TRAS|REAR", t) else ""
    return " ".join(x for x in (eixo, {"direito": "LD", "esquerdo": "LE", "ambos": "LD/LE"}.get(r["side"], "")) if x)

def _planilha(rows, destino):
    """As 15 colunas do modelo do Douglas no padrão do «Baixar Excel» (update 47), com o «Nº SC», que ele preenche, em amarelo."""
    import xlsx_estilo as X
    from openpyxl import Workbook
    from openpyxl.styles import Alignment
    linhas = [[r["code"], _lado(r), (r["sample_code"] or "").strip(), None, r["ship_code"] or ("D-" + r["code"] if r["code"] else None), r["application"], (r["month"] or "").strip().upper() or MESES[_hoje().month - 1], r["preco"]]
              + [v for x in (r["quotes"] + [{}, {}, {}])[:3] for v in (x.get("price"), x.get("link"))] + [r["notes"]] for r in rows]
    wb = Workbook(); wb.remove(wb.active); n = len(rows)
    ws = X.folha(wb, "Amostras", COLUNAS, linhas, faixa=("Cotação de amostras", f"Gerado em {_agora():%d/%m/%Y às %H:%M}.  {n} {'item' if n == 1 else 'itens'}."), grupos=[("Identificação", 7), ("Comercial", 7), ("", 1)], congela=1)
    ini = 6; fim = ini + n - 1; tot = fim + 1
    for i in range(ini, tot): ws.cell(i, 4).fill = X._fill("FFF9E3"); ws.cell(i, 8).font = X._f(bold=True)
    for j in range(1, len(COLUNAS) + 1): c = ws.cell(tot, j); c.fill = X._fill(X.CAB); c.font = X._f(bold=True, color=X.MARINHO)
    ws.cell(tot, 7, "Total").alignment = Alignment(horizontal="right"); c = ws.cell(tot, 8, f"=SUM(H{ini}:H{fim})"); c.number_format = "#,##0.00"; c.alignment = Alignment(horizontal="right", indent=1)
    ws.column_dimensions["D"].width = 14; ws.column_dimensions["H"].width = 19
    for j in "IKM": ws.column_dimensions[j].width = 12
    tmp = destino + ".tmp"; wb.save(tmp)
    # o anexo abre no Modo Protegido, que não calcula: o total vai com o valor já gravado na fórmula
    soma = round(sum(r["preco"] for r in rows), 2)
    try:
        with zipfile.ZipFile(tmp) as a, zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as b:
            for i in a.infolist():
                d = a.read(i.filename)
                if i.filename == "xl/worksheets/sheet1.xml": d = re.sub(rb"(<f>SUM\(H\d+:H\d+\)</f>)<v\s*/>|(<f>SUM\(H\d+:H\d+\)</f>)<v></v>", lambda m: (m.group(1) or m.group(2)) + f"<v>{soma}</v>".encode(), d)
                b.writestr(i, d)
    finally: os.remove(tmp)

def gerar(ids, corpo=None):
    """Grava a planilha dos itens escolhidos e devolve o link do rascunho no Gmail. Não marca nada como enviado."""
    import envios
    rows = pendentes(ids)
    if len(rows) != len(_ids(ids)): raise ValueError("Algum item já saiu de «Cotação». Atualize a tela.")
    sem = [r["code"] or "(sem código)" for r in rows if r["preco"] is None]
    if sem: raise ValueError("Falta o preço escolhido de: " + ", ".join(sem))
    e = cotacao(); os.makedirs(_pasta(), exist_ok=True); _planilha(rows, os.path.join(_pasta(), e["arquivo"]))
    return {"arquivo": e["arquivo"], "n": len(rows), "total": round(sum(r["preco"] for r in rows), 2), "gmail": envios._gmail([e["para"]], e["cc"], e["assunto"], (corpo or "").strip() or e["corpo"])}

def abrir_pasta():
    os.makedirs(_pasta(), exist_ok=True); os.startfile(_pasta())

def marcar_enviada(ids):
    """Grava a data do envio e devolve como estavam ([{id, quoted_at}]), para o «Desfazer» (no reenvio, volta a data anterior)."""
    ids = _ids(ids)
    with db.session() as c:
        antes = [{"id": r["id"], "quoted_at": r["quoted_at"]} for r in c.execute(f"SELECT id,quoted_at FROM sample_orders WHERE stage='cotacao' AND archived_at IS NULL AND id IN ({','.join('?' * len(ids))})", ids)]
        c.executemany("UPDATE sample_orders SET quoted_at=? WHERE id=?", [(_hoje().isoformat(), a["id"]) for a in antes])
    return antes

def desfazer_enviada(antes):
    with db.session() as c: c.executemany("UPDATE sample_orders SET quoted_at=? WHERE stage='cotacao' AND id=?", [(a.get("quoted_at"), int(a["id"])) for a in antes or []])
    return len(antes or [])

# ---------------- mês e ano da compra (update 47) ----------------
def mes_da_compra(antes, etapa, mes):
    """(mês, comprada em) ao salvar o pedido. Sair de «Cotação» = comprado hoje; mês trocado à mão vale (o mais recente com esse nome); voltar para «Cotação» apaga a data.
    Pedido antigo, comprado antes disto, continua sem o ano."""
    n = lambda v: (v or "").strip().upper(); h = _hoje(); a = antes or {"stage": "cotacao", "month": None, "bought_at": None}
    if etapa == "cotacao": return mes, None
    mudou = n(mes) != n(a["month"])
    if a["stage"] == "cotacao" and (not mudou or not n(mes)): return MESES[h.month - 1], h.isoformat()
    if not mudou: return mes, a["bought_at"]
    if n(mes) not in MESES or (a["stage"] != "cotacao" and not a["bought_at"]): return mes, None
    m = MESES.index(n(mes)) + 1
    return n(mes), h.isoformat() if m == h.month else f"{h.year - (m > h.month)}-{m:02d}-01"

# ---------------- SCs ----------------
def registrar_scs(itens):
    """[{id, sc}] → grava o nº, o mês e o ano da compra e passa para «SC aberta». Devolve como estavam ([{id, sc, stage, month, bought_at}]), para o «Desfazer»."""
    pares = {}
    for i in itens or []:
        sc = re.sub(r"\s+", " ", str(i.get("sc") or "")).strip()
        if sc: pares[_ids([i.get("id")])[0]] = sc[:40]
    if not pares: raise ValueError("Informe o nº de ao menos uma SC.")
    with db.session() as c:
        antes = [{"id": r["id"], "sc": r["sc_number"], "stage": r["stage"], "month": r["month"], "bought_at": r["bought_at"]} for r in c.execute(f"SELECT id,sc_number,stage,month,bought_at FROM sample_orders WHERE stage='cotacao' AND archived_at IS NULL AND id IN ({','.join('?' * len(pares))})", list(pares))]
        if len(antes) != len(pares): raise ValueError("Algum item já saiu de «Cotação». Atualize a tela.")
        c.executemany("UPDATE sample_orders SET sc_number=?,stage='sc_aberta',month=?,bought_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", [(sc, MESES[_hoje().month - 1], _hoje().isoformat(), i) for i, sc in pares.items()])
    return antes

def desfazer_scs(antes):
    etapas = {s for s, _ in STAGES}
    linhas = [(a.get("sc"), a["stage"], a.get("month"), a.get("bought_at"), int(a["id"])) for a in antes or [] if a.get("stage") in etapas]
    with db.session() as c: c.executemany("UPDATE sample_orders SET sc_number=?,stage=?,month=?,bought_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", linhas)
    return len(linhas)

# ---------------- chegada e projeto (update 48) ----------------
def marcar_chegada(ids):
    """«SC aberta» → «Chegou». Devolve [{id}], para o «Desfazer». Update 49: o envio só nasce depois de «Aprovado», em `levar_envio`."""
    ids = _ids(ids); marca = ",".join("?" * len(ids))
    with db.session() as c:
        if c.execute(f"SELECT COUNT(*) n FROM sample_orders WHERE stage='sc_aberta' AND archived_at IS NULL AND id IN ({marca})", ids).fetchone()["n"] != len(ids): raise ValueError("Algum pedido já saiu de «SC aberta». Atualize a tela.")
        c.execute(f"UPDATE sample_orders SET stage='chegou',updated_at=CURRENT_TIMESTAMP WHERE id IN ({marca})", ids)
    return [{"id": i} for i in ids]

def desfazer_chegada(antes): return _marcar([a["id"] for a in antes or []], "UPDATE sample_orders SET stage='sc_aberta',updated_at=CURRENT_TIMESTAMP WHERE stage='chegou' AND id IN (ids)")

def levar_envio(ids, fornecedor):
    """Update 49 · Q1: leva os pedidos em «Aprovado» para o próximo lote do fornecedor (usa o envio que o código já tem, ou cria). Devolve como estavam, para o «Desfazer»."""
    import shipments, envios
    ids = _ids(ids); envios.ensure(); sup = envios.fornecedor(fornecedor)["fornecedor"]; ex = shipments.ex_for(sup); hoje = _hoje().isoformat(); shipments.sync(); antes = []
    with db.session() as c:
        rows = c.execute(f"SELECT * FROM sample_orders WHERE stage='aprovado' AND archived_at IS NULL AND trim(coalesce(perfect_code,''))<>'' AND id IN ({','.join('?' * len(ids))})", ids).fetchall()
        if len(rows) != len(ids): raise ValueError("Só vai para o envio o pedido em «Aprovado» e com código PERFECT. Atualize a tela.")
        for o in rows:
            code = o["perfect_code"].strip().upper(); s = c.execute("SELECT * FROM sample_shipments WHERE order_id=? ORDER BY id DESC LIMIT 1", (o["id"],)).fetchone()
            if s and s["status"] != "pendente_projeto": raise ValueError(f"{code} já foi enviado em {db_data(s['shipped_at'])}.")
            if s and s["liberado_em"]: raise ValueError(f"{code} já está no envio, para {s['supplier']}.")
            if s:
                antes.append({"id": o["id"], "envio": s["id"], "novo": False, "supplier": s["supplier"], "ex": s["ex_code"]})
                c.execute("UPDATE sample_shipments SET supplier=?,ex_code=?,liberado_em=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", (sup, ex, hoje, s["id"])); continue
            desc = (c.execute("SELECT description FROM products WHERE perfect_code=?", (code,)).fetchone() or [None])[0]
            sid = c.execute("INSERT INTO sample_shipments(order_id,perfect_code,description,application,side,supplier,ex_code,sc_number,bought_at,status,origin,liberado_em) VALUES(?,?,?,?,?,?,?,?,?,'pendente_projeto','compra',?)",
                            (o["id"], code, desc, o["application"], o["side"], sup, ex, o["sc_number"], o["bought_at"], hoje)).lastrowid
            antes.append({"id": o["id"], "envio": sid, "novo": True})
    return antes

def db_data(d): return f"{d[8:10]}/{d[5:7]}/{d[:4]}" if d else "data não informada"

def desfazer_envio(antes):
    """Só enquanto a amostra não saiu: apaga o envio criado agora ou devolve o que já existia para «Aguardando aprovação»."""
    n = 0
    with db.session() as c:
        for a in antes or []:
            v = (int(a["envio"]), int(a["id"]))
            if a.get("novo"): n += c.execute("DELETE FROM sample_shipments WHERE id=? AND order_id=? AND status='pendente_projeto'", v).rowcount
            else: n += c.execute("UPDATE sample_shipments SET liberado_em=NULL,supplier=?,ex_code=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND order_id=? AND status='pendente_projeto'", (a.get("supplier"), a.get("ex"), *v)).rowcount
    return n

def do_servidor():
    """Update 49: a data da compra e a da chegada vêm dos pedidos de compra do servidor (nº da SC + código D-AMD…), só onde o app não tem. Não muda a etapa do pedido."""
    n = {"compra": 0, "chegada": 0}; srv = {}
    for r in q("SELECT code,json_extract(extra,'$.NUM_SC') sc,order_date,received_date FROM ds_compras WHERE code LIKE 'D-%' AND json_valid(extra)"):
        sc = str(r["sc"] or "").strip().lstrip("0")
        if sc: x = srv.setdefault((r["code"][2:], sc), {"compra": None, "chegada": None}); x["compra"] = min(filter(None, (x["compra"], r["order_date"])), default=None); x["chegada"] = min(filter(None, (x["chegada"], r["received_date"])), default=None)
    with db.session() as c:
        for o in c.execute("SELECT id,upper(trim(perfect_code)) code,sc_number,bought_at,stage FROM sample_orders WHERE coalesce(sc_number,'')<>'' AND coalesce(perfect_code,'')<>''").fetchall():
            x = next((srv[k] for k in ((o["code"], sc.lstrip("0")) for sc in re.findall(r"\d+", o["sc_number"])) if k in srv), None)
            if not x: continue
            if x["compra"] and not o["bought_at"] and o["stage"] != "cotacao": n["compra"] += c.execute("UPDATE sample_orders SET bought_at=? WHERE id=?", (x["compra"], o["id"])).rowcount
            if x["chegada"]: n["chegada"] += c.execute("UPDATE sample_shipments SET received_at=? WHERE order_id=? AND received_at IS NULL", (x["chegada"], o["id"])).rowcount
    return n

def projeto_gerado(code):
    """Os pedidos do código em «Chegou» vão para «Projeto finalizado»; devolve os ids, para o «Desfazer»."""
    with db.session() as c:
        ids = [r["id"] for r in c.execute("SELECT id FROM sample_orders WHERE stage='chegou' AND archived_at IS NULL AND upper(trim(perfect_code))=?", (code.strip().upper(),))]
        c.executemany("UPDATE sample_orders SET stage='finalizado',updated_at=CURRENT_TIMESTAMP WHERE id=?", [(i,) for i in ids])
    return ids
def desfazer_projeto(ids): return _marcar(ids, "UPDATE sample_orders SET stage='chegou',updated_at=CURRENT_TIMESTAMP WHERE stage='finalizado' AND archived_at IS NULL AND id IN (ids)")

COM_ANTES = {"sc": lambda d: registrar_scs(d.get("itens")), "enviada": lambda d: marcar_enviada(d.get("ids")), "chegada": lambda d: marcar_chegada(d.get("ids")), "envio": lambda d: levar_envio(d.get("ids"), d.get("fornecedor"))}          # devolvem como estava, para o «Desfazer»
ACOES = {"arquivar": lambda d: arquivar(d.get("ids")), "restaurar": lambda d: restaurar(d.get("ids")), "excluir": lambda d: excluir(d.get("ids")),
         "desfazer_enviada": lambda d: desfazer_enviada(d.get("itens")), "desfazer_sc": lambda d: desfazer_scs(d.get("itens")), "desfazer_chegada": lambda d: desfazer_chegada(d.get("itens")), "desfazer_projeto": lambda d: desfazer_projeto(d.get("ids")), "desfazer_envio": lambda d: desfazer_envio(d.get("itens"))}
def lote(d):
    """Porta única das ações em massa da tela (POST /api/samples/lote)."""
    if d.get("acao") in COM_ANTES: antes = COM_ANTES[d["acao"]](d); return {"n": len(antes), "antes": antes}
    if d.get("acao") not in ACOES: raise ValueError("Ação desconhecida.")
    return {"n": ACOES[d["acao"]](d)}

# ---------------- Resumo das compras (update 47) ----------------
APELIDO = {"VW": "VOLKSWAGEN", "GM": "CHEVROLET", "MERCEDES": "MERCEDES-BENZ", "MB": "MERCEDES-BENZ", "CITROËN": "CITROEN"}
FORN = {"EWIN": "E-WIN", "ZS": "ZS", "XGM": "XGM"}
def _forn(v): k = re.sub(r"[\s-]", "", (v or "").upper()); return FORN.get(k, (v or "").strip())

def partes(rows):
    """Põe em cada pedido a montadora (mk), o veículo (ve) e a posição com os anos (po), tirados do texto da aplicação («MONTADORA - VEÍCULO - EIXO LADO - ANOS»)."""
    marcas = sorted({r["m"] for r in q("SELECT DISTINCT upper(trim(make)) m FROM applications WHERE coalesce(make,'')<>''")}, key=len, reverse=True)
    for r in rows:
        if r.get("perfect_code"): r["perfect_code"] = r["perfect_code"].strip().upper()                    # pedidos antigos digitados em minúsculas iam para o fim da ordem
        p = [x.strip() for x in (r["application"] or "").split(" - ") if x.strip()]; m = re.split(r"[+/]", p[0])[0].strip().upper() if p else ""
        r["mk"] = APELIDO.get(m) or next((x for x in marcas if m == x or m.startswith(x + " ")), m)
        r["ve"] = " ".join(p[:2]) if len(p) > 2 else p[0] if p else ""; r["po"] = ", ".join(p[2:] if len(p) > 2 else p[1:])
        lado = {"direito": "LD", "esquerdo": "LE", "ambos": "LD/LE"}.get(r["side"])
        if lado and not re.search(r"L[DE]\b|left|right", r["po"], re.I): r["po"] = ", ".join(x for x in (r["po"], lado) if x)

def _nomes():
    import rules
    try: return json.loads(rules._setting("lojas_whatsapp") or "{}")
    except ValueError: return {}

def loja(link, nomes=None):
    """A loja da cotação: Mercado Livre, o site do link ou o número do WhatsApp (só os dígitos, com 55; o mesmo número escrito de outro jeito é a mesma loja)."""
    t = (link or "").strip(); wa = re.search(r"(?:wa\.me/|whatsapp\.com/send\S*?phone=)\+?(\d+)", t)
    if not wa and re.match(r"https?://", t, re.I):
        h = re.sub(r"^www\.", "", (re.match(r"https?://([^/?#:]+)", t, re.I) or [0, ""])[1].lower())
        return {"k": "ml", "t": "ml", "n": "Mercado Livre", "u": t} if "mercadoli" in h else {"k": h, "t": "site", "n": h, "u": t}
    d = wa[1] if wa else re.sub(r"\D", "", t)
    if len(d) in (10, 11): d = "55" + d
    if not 12 <= len(d) <= 15: return {"k": "sem", "t": "sem", "n": "Sem link", "u": None}
    m = re.fullmatch(r"55(\d\d)(\d{4,5})(\d{4})", d); num = f"({m[1]}) {m[2]}-{m[3]}" if m else "+" + d
    return {"k": d, "t": "wa", "n": (_nomes() if nomes is None else nomes).get(d) or num, "num": num, "u": "https://wa.me/" + d}

def nomear_loja(numero, nome, por=None):
    """Nome da loja de um número de WhatsApp, valendo para todos os pedidos daquele contato; vazio volta a mostrar o número."""
    import rules
    d = str(numero or ""); nome = re.sub(r"\s+", " ", str(nome or "")).strip()[:60]
    if not re.fullmatch(r"\d{12,15}", d): raise ValueError("Número de WhatsApp inválido.")
    ns = _nomes(); ns.pop(d, None)
    if nome: ns[d] = nome
    rules.set_setting("lojas_whatsapp", json.dumps(ns, ensure_ascii=False), por); return nome

def _mes(r):
    """Chave do mês: «2026-12» quando o app sabe o ano, «OUTUBRO» no pedido antigo, «» em branco."""
    if r["bought_at"]: return r["bought_at"][:7]
    m = (r["month"] or "").strip().upper(); return m if m in MESES else ""
def mes_txt(k): return f"{MESES[int(k[5:]) - 1].capitalize()} de {k[:4]}" if "-" in k else k.capitalize() if k else "Sem mês"
def mes_ordem(k): return (1, k) if "-" in k else (0, f"{MESES.index(k):02d}") if k else (2, "")

def compras():
    """Todo pedido com preço escolhido, arquivados também: `comprada` = já passou de «Cotação». A tela soma e filtra; o Excel usa as mesmas linhas."""
    rows = q("SELECT id,product_id,upper(trim(perfect_code)) code,sample_code,application,side,supplier,sc_number,stage,month,bought_at,archived_at FROM sample_orders ORDER BY code"); partes(rows); ns = _nomes(); cot = {}
    for x in q("SELECT order_id,price,link,chosen FROM sample_quotes WHERE price IS NOT NULL ORDER BY id"): cot.setdefault(x["order_id"], []).append(x)
    out = []
    for r in rows:
        qs = cot.get(r["id"], []); e = next((x for x in qs if x["chosen"]), None)
        if not e: continue
        lo = min(qs, key=lambda x: x["price"]); sc = (r["sc_number"] or "").strip()
        out.append({"id": r["id"], "product_id": r["product_id"], "code": r["code"] or r["sample_code"], "application": r["application"], "mk": r["mk"], "ve": r["ve"], "po": r["po"], "forn": _forn(r["supplier"]), "sc": "" if sc == "-" else sc,
                    "stage": r["stage"], "comprada": r["stage"] != "cotacao", "arquivada": bool(r["archived_at"]), "mes": _mes(r), "preco": e["price"], "loja": loja(e["link"], ns), "cotacoes": len(qs), "maior": max(x["price"] for x in qs),
                    "menor": lo["price"], "menor_loja": loja(lo["link"], ns)["n"]})
    return {"rows": out, "meses": [{"k": k, "l": mes_txt(k)} for k in sorted({r["mes"] for r in out}, key=mes_ordem)]}

def compras_filtradas(f):
    """As linhas de `compras` com os filtros da tela: loja, mk, forn e mes («-» = em branco) e a busca q."""
    chave = {"loja": lambda r: r["loja"]["k"], "mk": lambda r: r["mk"], "forn": lambda r: r["forn"], "mes": lambda r: r["mes"]}; t = (f.get("q") or "").upper().split()
    ok = lambda r: all((v(r) or "-") == f[k] for k, v in chave.items() if f.get(k)) and all(x in " ".join(str(v or "") for v in (r["code"], r["application"], r["loja"]["n"], r["loja"].get("num"), r["sc"])).upper() for x in t)
    return [r for r in compras()["rows"] if ok(r)]
