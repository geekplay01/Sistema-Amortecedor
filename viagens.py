"""Update 49: a viagem das amostras, do lote montado até a chegada na China.

Lote = o do app (envio_lotes) ou, para o que foi enviado antes dele, as amostras do mesmo fornecedor e da mesma data de envio. Pacote = uma caixa com 1Z (envio_pacotes):
nasce do recibo da UPS salvo na pasta do lote (recibos_ups) e recebe a entrega pelo aviso da UPS no Gmail (data/envio_emails.json), pela API da UPS (se houver chave) ou à mão.
Etapas antes de sair: cotar o frete → pendente pedido → pendente faturamento → pendente informar fornecedor → aguardando coleta. O recibo na pasta tira o lote de lá sozinho.
Os 30 dias do FOB e do desenho contam da chegada; sem aviso de entrega vale a saída + a média das viagens (`est`).
Caixa à parte (update 54, `fora`): a UPS avisou uma entrega que não pode ser a da China. Ela espera a resposta (`aparte`) e o lote segue sem ela."""
import os, re, json, time, datetime, urllib.parse
import database as db, envios, recibos_ups
from queries import q, q1

MEDIA_PADRAO = 14               # dias de viagem enquanto não houver entrega confirmada
SEM_AVISO = 45                  # dias da saída sem aviso, exceção nem resposta: a viagem se encerra na data estimada (recibos de 2025 não têm aviso no Gmail)
CEDO = 5                        # entrega avisada menos de 5 dias depois da coleta não é a da China (a viagem mais rápida levou 9)
PREPARO = ("frete", "pedido", "fat", "forn", "coleta")
ETAPA = {"frete": "Cotar o frete", "pedido": "Pendente pedido", "fat": "Pendente faturamento", "forn": "Pendente informar fornecedor", "coleta": "Aguardando coleta",
         "caminho": "A caminho", "alf": "Na alfândega", "fim": "Entregue"}
_VISTOS, _LIDO = {}, {"t": 0.0}          # recibos sem 1Z ou repetidos (não reler) e a hora da última leitura do G:

def _d(s): return datetime.date.fromisoformat(s[:10])
def _mais(s, n): return (_d(s) + datetime.timedelta(n)).isoformat()
def _agora(): return envios._agora().isoformat(timespec="seconds")
def _saiu(p): return p["coleta_em"] or p["saiu_em"]

# ---------------- montar os lotes ----------------
def media(pacotes=None):
    v = [envios._dias(_saiu(p), p["entregue_em"]) for p in (q("SELECT saiu_em,coleta_em,entregue_em FROM envio_pacotes") if pacotes is None else pacotes) if _saiu(p) and p["entregue_em"]]
    return round(sum(v) / len(v)) if v else MEDIA_PADRAO

def etapa_preparo(l):
    e = l["etapas"]
    return "frete" if not e.get("pedido") else "pedido" if not e.get("numeros") else "fat" if not (e.get("fat") or e.get("nfs")) else "forn" if not e.get("forn") else "coleta"

def _alfandega(ev): return ev["tipo"] == "X" or bool(re.search(r"(?i)alf[âa]ndega|customs", ev["texto"])) or ev["pais"] == "CN"

def _paradas(l, h):
    """Data e hora das 4 paradas da rota (coleta, centro logístico, alfândega, fornecedor): o que foi anotado à mão vale; sem isso, o rastreio, o recibo e os avisos da UPS."""
    pk = [p for p in l["pacotes"] if not p["fora"]]; evs = sorted((e for p in pk for e in p["eventos"] if e["em"]), key=lambda e: (e["em"], e["hora"]))
    ev = lambda f: next(({"em": e["em"], "hora": e["hora"], "fonte": "ups"} for e in evs if f(e)), None)
    mao = lambda n: {**h[n], "fonte": "manual"} if n in h else None
    ex = min((p["excecao"] for p in pk if p["excecao"] and p["excecao"].get("em")), key=lambda x: (x["em"], x.get("hora") or ""), default=None)
    col, ent = mao(0) or ev(lambda e: e["tipo"] == "P") or {}, mao(3) or {}
    ult = max((p["entregue_hora"] or "" for p in pk if p["entregue_em"] == l["chegou"]), default="") or (ev(lambda e: e["tipo"] == "D") or {}).get("hora")
    return [{"em": l["saiu"], "hora": col.get("hora") if col.get("em") == l["saiu"] else "", "janela": next((p["coleta_hora"] for p in l["pacotes"] if p["coleta_hora"]), "")},
            mao(1) or ev(lambda e: e["tipo"] == "I" and e["pais"] == "BR"),
            mao(2) or ev(_alfandega) or (ex and {"em": ex["em"], "hora": ex.get("hora") or "", "fonte": "aviso"}),
            {"em": l["chegou"], "hora": ent["hora"] if ent.get("em") == l["chegou"] else ult or ""} if l["fim"] and not l["est"] else None]

def _pos(p, volta, md, hoje):
    """Onde está o pacote: 0 parado, até 1 estrada, 1 centro logístico, 1 a 2 no ar, 2 alfândega, 3 entregue. Sem a API, a posição é a média das viagens."""
    if p["entregue_em"] or volta: return 3
    ev = (p["eventos"] or [None])[0]
    if ev:
        if ev["tipo"] == "D": return 3
        if _alfandega(ev): return 2
        if ev["tipo"] in ("P", "M"): return .52
        return 1 if ev["pais"] == "BR" and not re.search(r"(?i)saiu|partiu|depart", ev["texto"]) else 1.5
    if p["excecao"]: return 2
    s = _saiu(p)
    if not s: return .52
    n = envios._dias(s, hoje)
    return .52 if n <= 0 else 1 if n == 1 else round(1 + min(.92, max(.12, (n - 1) / max(1, md - 1))), 3)

def _resp(r): return f"{r.get('em')}|{r.get('novo') or ''}|{r.get('link') or ''}"          # qual resposta já foi tratada (`visto`)

def _pacotes():
    """As caixas com 1Z, na ordem do recibo. Rastreio trocado: o novo fica no lugar e no lote do antigo, que some da lista (`antes`)."""
    pks = q("SELECT * FROM envio_pacotes ORDER BY fatura,tracking"); ordem = {p["tracking"]: n for n, p in enumerate(pks)}
    for p in pks:
        p["eventos"], p["excecao"], p["aparte"] = json.loads(p["eventos"] or "[]"), json.loads(p["excecao"] or "null"), json.loads(p["aparte"] or "null")
        a = p["aparte"] or {}; p["fora"] = a.get("estado") in ("ver", "brasil") and not p["entregue_em"]
        if a.get("resp") and a.get("visto") == _resp(a["resp"]): del a["resp"]
    velho = {p["aparte"]["novo"]: p for p in pks if (p["aparte"] or {}).get("estado") == "trocada"}
    for p in pks:
        o = p
        while o["tracking"] in velho: o = velho[o["tracking"]]
        p["_o"] = o; p["antes"] = o["tracking"] if o is not p else None
    return sorted((p for p in pks if (p["aparte"] or {}).get("estado") != "trocada"), key=lambda p: ordem[p["_o"]["tracking"]])

def _recibo_novo(l):
    """Recibo salvo na pasta depois do aviso, num lote que já tem todas as caixas: é a resposta da caixa à parte, e espera a confirmação fora da lista."""
    if not l["id"] or len(l["pacotes"]) <= l["caixas"]: return
    for f in [p for p in l["pacotes"] if p["fora"] and not p["aparte"].get("resp")]:
        n = next((p for p in l["pacotes"] if not p["fora"] and not p["antes"] and (_saiu(p) or "") > f["aparte"]["em"]), None)
        if n: l["pacotes"].remove(n); f["aparte"]["resp"] = {"de": "recibo", "em": _saiu(n), "novo": n["tracking"], "texto": "", "link": None}

def todos():
    """Todos os lotes de amortecedor, do mais novo para o mais antigo, com itens, pacotes, chegada e dias."""
    envios.ensure(); hoje = envios._hoje().isoformat()
    ret = {r["shipment_id"]: r for r in q("SELECT shipment_id,fob_em,desenho_em,antes,desenho_fonte,primeira_leitura FROM envio_retornos")}
    env = {r["id"]: r for r in q(f"""SELECT s.id,upper(s.perfect_code) code,s.supplier,s.shipped_at,s.status,s.tracking,s.order_id,coalesce(s.application,s.description,'') apl,
        coalesce(o.tracking,(SELECT o2.tracking FROM sample_orders o2 WHERE upper(o2.perfect_code)=upper(s.perfect_code) AND o2.tracking LIKE '1Z%' LIMIT 1)) o_track
        FROM sample_shipments s LEFT JOIN sample_orders o ON o.id=s.order_id WHERE {envios._amortecedor_sql()} ORDER BY s.perfect_code""")}
    ls, no_app = [], set()
    for r in q("SELECT * FROM envio_lotes"):
        d = json.loads(r["dados"] or "{}"); its = d.get("itens") or []; no_app |= {int(i["sid"]) for i in its}
        cx = {p: n for n, c in enumerate(d.get("caixas") or []) for p in c["pedidos"]}
        ls.append({"k": str(r["id"]), "id": r["id"], "fornecedor": r["fornecedor"], "ano": r["ano"], "mes": r["mes"], "parte": r["parte"], "data": (r["enviado_em"] or r["gerado_em"] or "")[:10], "gerado_em": (r["gerado_em"] or "")[:10],
                   "enviado": r["status"] == "enviado", "etapas": json.loads(r["etapas"] or "{}"), "pasta": r["pasta"], "caixas": len(d.get("caixas") or []), "valor": round(sum(i["valor"] * i["qtd"] for i in its), 2),
                   "itens": [{"sid": int(i["sid"]), "code": i["code"], "apl": i["apl"] or "", "cx": cx.get(i["pedido"]), "track": (env.get(int(i["sid"])) or {}).get("tracking")} for i in its], "pacotes": []})
    g = {}
    for s in env.values():
        if s["id"] in no_app or s["status"] == "pendente_projeto" or not s["shipped_at"]: continue
        g.setdefault((s["supplier"] or "", s["shipped_at"][:10]), []).append({"sid": s["id"], "code": s["code"], "apl": re.sub(r"\s+", " ", s["apl"]).strip(), "cx": None, "track": s["tracking"] or s["o_track"]})
    for (f, d), its in g.items():
        ls.append({"k": f"{f}|{d}", "id": None, "fornecedor": f, "ano": int(d[:4]), "mes": int(d[5:7]), "parte": 0, "data": d, "gerado_em": d, "enviado": True, "etapas": {}, "pasta": None, "caixas": 0, "valor": 0, "itens": its, "pacotes": []})
    hs = {}
    for r in q("SELECT * FROM envio_horas"): hs.setdefault(r["k"], {})[r["parada"]] = {"em": r["em"], "hora": r["hora"] or ""}
    pks = _pacotes(); md = media(pks); por_id = {l["id"]: l for l in ls if l["id"]}
    for p in pks:
        o = p.pop("_o"); l = por_id.get(o["lote_id"])
        if not l:          # sem lote do app: o último envio do fornecedor antes da saída
            ref = o["saiu_em"] or o["entregue_em"]; cand = [x for x in ls if x["fornecedor"] == o["fornecedor"] and x["enviado"] and ref and x["data"] <= _mais(ref, 1)]
            l = max(cand, key=lambda x: x["data"]) if cand else None
        if l: l["pacotes"].append(p)
    for l in ls:
        _recibo_novo(l); h = hs.get(l["k"], {}); pk = l["pacotes"]; vai = [p for p in pk if not p["fora"]]          # vai = as caixas que viajam com o lote; a à parte não o segura nem o encerra
        idx = {t: n for n, p in enumerate(pk) for t in (p["tracking"], p["antes"]) if t}; sai = [_saiu(p) for p in pk if _saiu(p)]
        volta = any((ret.get(i["sid"]) or {}).get(k) for i in l["itens"] for k in ("fob_em", "desenho_em", "antes")); ent = [p["entregue_em"] for p in vai if p["entregue_em"]]
        l["saiu"] = (min(sai) if sai else (h.get(0) or {}).get("em") or l["data"]) if l["enviado"] else None
        if l["id"]:          # lote do app: FOB ou desenho que já existia quando a amostra saiu (de um envio anterior) não é resposta deste envio
            for i in l["itens"]:
                r = ret.get(i["sid"])
                if r: ret[i["sid"]] = {"antes": 0, "fob_em": r["fob_em"] if (r["fob_em"] or "") > (l["saiu"] or "") else None,
                                       "desenho_em": r["desenho_em"] if (r["desenho_em"] or "") > (l["saiu"] or "") and not (r["desenho_fonte"] == "foto" and r["desenho_em"][:10] == r["primeira_leitura"][:10]) else None}
            volta = any((ret.get(i["sid"]) or {}).get(k) for i in l["itens"] for k in ("fob_em", "desenho_em"))
        volta = volta or bool(l["saiu"] and (vai or not pk) and envios._dias(l["saiu"], hoje) >= SEM_AVISO and not any(p["excecao"] or p["eventos"] for p in vai if not p["entregue_em"]))
        if not l["id"] and sai: l["ano"], l["mes"] = int(l["saiu"][:4]), int(l["saiu"][5:7])          # sem lote do app: o mês é o da saída pela UPS
        for p in pk: p["pos"] = 0 if p["fora"] or not l["enviado"] else _pos(p, volta, md, hoje)
        l["pos"] = max([p["pos"] for p in vai] or [.52 if pk else 0 if not l["enviado"] else 3 if volta or envios._dias(l["saiu"], hoje) >= md else _pos({"entregue_em": None, "eventos": [], "excecao": None, "coleta_em": l["saiu"], "saiu_em": None}, False, md, hoje)])
        tudo = bool(vai) and len(ent) == len(vai); prev = _mais(l["saiu"], md) if l["saiu"] else None
        l["chegou"], l["est"] = (max(ent), False) if tudo or (ent and volta) else (prev, True)
        l["fim"] = l["enviado"] and (tudo or volta or (not pk and prev <= hoje))
        espera = l["enviado"] and l["saiu"] > hoje          # recibo na pasta, coleta marcada para depois
        if espera:
            for p in pk: p["pos"] = 0
            l["pos"] = 0
        elif l["enviado"] and not l["fim"]:          # parada anotada à mão: a caixa já passou por ali
            piso = 2 if 2 in h else 1 if 1 in h else 0; l["pos"] = max(l["pos"], piso)
            for p in vai: p["pos"] = max(p["pos"], piso)
        l["paradas"] = _paradas(l, h) if l["enviado"] else []
        l["etapa"] = "fim" if l["fim"] else etapa_preparo(l) if not l["enviado"] else "coleta" if espera else "alf" if any(p["pos"] == 2 for p in vai) or l["pos"] == 2 else "caminho"
        for i in l["itens"]:
            n = idx.get((i.pop("track") or "").strip()); cx = i.pop("cx")
            i["pk"] = n if n is not None else cx if cx is not None and l["id"] and len(pk) in (0, l["caixas"]) else 0 if len(pk) == 1 else None
            p = pk[i["pk"]] if i["pk"] is not None and i["pk"] < len(pk) else None
            i["aparte"] = bool(p and p["fora"]); i["chegou"], i["est"] = (None, False) if i["aparte"] else (p["entregue_em"], False) if p and p["entregue_em"] else (l["chegou"], l["est"])
            r = ret.get(i["sid"]) or {}
            for k, c in (("fob", "fob_em"), ("des", "desenho_em")):
                i[k] = dias_retorno(i["chegou"], r.get(c)) if l["enviado"] and not (k == "fob" and r.get("antes")) else None
        m = lambda k: (lambda v: round(sum(v) / len(v)) if v else None)([i[k] for i in l["itens"] if i[k] is not None])
        l["fob_dias"], l["des_dias"] = m("fob"), m("des")
    partes = {}
    for l in sorted((x for x in ls if not x["id"]), key=lambda x: x["data"]):          # partes do que é de antes do app: datas distintas no mesmo fornecedor e mês
        k = (l["fornecedor"], l["ano"], l["mes"]); partes[k] = partes.get(k, max([x["parte"] for x in ls if x["id"] and (x["fornecedor"], x["ano"], x["mes"]) == k] or [0])) + 1; l["parte"] = partes[k]
    for l in ls: l["rotulo"] = envios.rotulo(l["fornecedor"] or "Sem fornecedor", l["ano"], l["mes"], l["parte"]); l["voltou"] = l["fim"] and l["fob_dias"] is not None
    return sorted(ls, key=lambda l: (l["ano"], l["mes"], l["saiu"] or "9", l["parte"]), reverse=True), md

def dias_retorno(chegou, quando):
    """Dias da chegada na China até o FOB ou o desenho; resposta antes da chegada conta 0."""
    n = envios._dias(chegou, quando); return None if n is None else max(0, n)

def por_envio(lotes=None):
    """{id do envio: o que o Acompanhamento precisa do lote}; quem ainda está em preparação tem `preparo`."""
    return {i["sid"]: {"lote": l["rotulo"], "lote_id": l["id"], "saiu": l["saiu"], "chegou": i["chegou"], "est": i["est"], "aparte": i["aparte"], "preparo": not l["enviado"]} for l in (todos()[0] if lotes is None else lotes) for i in l["itens"]}

# ---------------- telas ----------------
def ano(a=None):
    """A aba «Envios»: os lotes do ano, os números do topo e os anos com envio."""
    ls, md = todos(); hoje = envios._hoje(); a = int(a or (hoje.year if not ls or any(l["ano"] == hoje.year for l in ls) else ls[0]["ano"])); do = [l for l in ls if l["ano"] == a]
    for l in do:
        if l["id"]: _detalhar(l)
        l["tem_pasta"] = bool(_pasta(l))
    prep, cam = [l for l in ls if not l["enviado"]], [l for l in ls if l["enviado"] and not l["fim"]]; n = lambda xs: sum(not i["aparte"] for l in xs for i in l["itens"])
    fora = [(l, p, sum(i["pk"] == k for i in l["itens"])) for l in ls for k, p in enumerate(l["pacotes"]) if p["fora"]]; ver = [x for x in fora if x[1]["aparte"]["estado"] == "ver"]
    return {"ano": a, "anos": sorted({hoje.year, a, *(l["ano"] for l in ls)}, reverse=True), "hoje": hoje.isoformat(), "media": md, "menor": min((envios._dias(_saiu(p), p["entregue_em"]) for l in ls for p in l["pacotes"] if _saiu(p) and p["entregue_em"]), default=None), "etapas": ETAPA, "api": recibos_ups.tem_api(), "lotes": do,
            "resumo": {"aguarda": len(envios.aguardando()), "preparo": n(prep), "preparo_em": [l["ano"], l["mes"]] if (l := next(iter(prep), None)) else None, "caminho": n(cam),
                       "caixas": sum(not p["fora"] for l in cam for p in l["pacotes"]), "caminho_em": [l["ano"], l["mes"]] if (l := next((x[0] for x in ver), None) or next(iter(cam), None)) else None,
                       "verificar": sum(x[2] for x in ver), "brasil": sum(x[2] for x in fora) - sum(x[2] for x in ver),
                       "china": sum(1 for l in envios.acompanhamento(a, foto=False)["linhas"] if l["dias"] is not None) or sum(len(l["itens"]) for l in do if l["fim"])}}

def _detalhar(l):
    x = envios.lote(l["id"])
    l.update(emails=x["emails"], nomes=x["nomes"], rev=x["rev"], resposta=resposta(x, l["etapas"]), pedidos=x["resumo"]["pedidos"],
             conversa=l["etapas"].get("link") or "https://mail.google.com/mail/u/0/#search/" + urllib.parse.quote(f'subject:"{x["emails"][1]["assunto"]}"', safe=""))
    if l["etapa"] == "forn":
        try: l["desenhos"] = sum(1 for f in os.listdir(os.path.join(l["pasta"], "PROJETOS")) if f.lower().endswith(".pdf"))
        except OSError: l["desenhos"] = 0

def resposta(l, e):
    """A resposta na conversa da Adriana pedindo o faturamento (o app copia; quem envia é a pessoa)."""
    n = [str(x) for x in e.get("numeros") or []]; lista = " e ".join([", ".join(n[:-1]), n[-1]] if len(n) > 1 else n)
    return (f"{envios.saudacao()}, Adriana.\nObrigado pela agilidade na inclusão {'dos pedidos' if len(n) > 1 else 'do pedido'}.\n\n@Faturamento Perfect, segue a solicitação para o faturamento "
            f"{'dos pedidos' if len(n) > 1 else 'do pedido'} {lista}.\n" + (f"ID da solicitação: {e['solicitacao']}\n" if e.get("solicitacao") else "") + "\nFico no aguardo e à disposição caso haja qualquer dúvida.")

def buscar(t):
    """Código, aplicação, SC ou 1Z em todos os envios de todos os anos."""
    import shipments
    onde = {i["sid"]: l for l in todos()[0] for i in l["itens"]}; t = (t or "").strip(); z = t.upper().replace(" ", "")
    ids = {i["sid"] for l in onde.values() for i in l["itens"] if len(z) > 3 and any(z in p["tracking"] + "|" + (p["antes"] or "") for n, p in enumerate(l["pacotes"]) if i["pk"] in (None, n))}
    rows = [r for r in shipments._rows({"status": "todos"}) if r["id"] in ids] or shipments._rows({"status": "todos", "q": t}); out = []
    for r in sorted(rows, key=lambda r: r["shipped_at"] or "9", reverse=True):
        l = onde.get(r["id"]); r["rd"] = {"DESENVOLVIMENTO": "des", "REDESENVOLVIMENTO": "rd"}.get(r["rd_kind"]); i = next((i for i in l["itens"] if i["sid"] == r["id"]), None) if l else None
        out.append({**r, "lote": l and {"k": l["k"], "ano": l["ano"], "mes": l["mes"], "rotulo": l["rotulo"], "chegou": i["chegou"] if l["enviado"] else None, "est": i["est"], "aparte": i["aparte"], "fim": l["fim"]}})
    return {"total": len(out), "rows": out[:60]}

# ---------------- mudar ----------------
def _achar(k):
    l = next((x for x in todos()[0] if x["k"] == str(k)), None)
    if not l: raise LookupError("Lote não encontrado. Atualize a tela.")
    return l

def marcar_etapa(lid, d):
    """Marca (ou desmarca, com vazio) o que já foi feito no lote em preparação: frete, pedido, numeros, solicitacao, fat, nfs e forn."""
    l = envios.lote(lid)
    if l["status"] == "enviado": raise ValueError("Este lote já saiu.")
    e, hoje = l["etapas"], envios._hoje().isoformat(); lista = lambda v: re.findall(r"\d+", " ".join(map(str, v)) if isinstance(v, list) else str(v or ""))
    for k in ("frete", "pedido", "fat", "forn"):
        if k in d: e[k] = hoje if d[k] else None
    if "solicitacao" in d: e["solicitacao"] = str(d["solicitacao"] or "").strip()[:40]
    if "nfs" in d: e["nfs"] = lista(d["nfs"])
    if "numeros" in d:
        e["numeros"] = lista(d["numeros"])
        if e["numeros"] and len(e["numeros"]) != l["resumo"]["pedidos"]: raise ValueError(f"O lote tem {l['resumo']['pedidos']} pedido(s): informe um número para cada.")
        e["criados"] = hoje if e["numeros"] else None
    _gravar_etapas(lid, e); return envios.lote(lid)

def _gravar_etapas(lid, e):
    with db.session() as c: c.execute("UPDATE envio_lotes SET etapas=?,updated_at=? WHERE id=?", (json.dumps({k: v for k, v in e.items() if v}, ensure_ascii=False), _agora(), lid))

def marcar_chegada(k, data=None, tracking=None):
    """Chegada confirmada à mão, de um pacote ou do lote inteiro; sem data, desfaz (só a manual)."""
    l = _achar(k)
    if not l["enviado"]: raise ValueError("O lote ainda não saiu.")
    if data:
        if _d(data) < _d(l["saiu"]) or _d(data) > envios._hoje(): raise ValueError("A chegada fica entre a saída e hoje.")
    alvo = [p["tracking"] for p in l["pacotes"] if tracking == p["tracking"] or (tracking is None and not p["fora"])]
    with db.session() as c:
        if not l["pacotes"] and data: alvo = [f"sem-1Z:{l['k']}"]; c.execute("INSERT INTO envio_pacotes(tracking,fornecedor,lote_id,saiu_em) VALUES(?,?,?,?)", (alvo[0], l["fornecedor"], l["id"], l["saiu"]))
        for t in alvo:
            if data: c.execute("UPDATE envio_pacotes SET entregue_em=?,entregue_fonte='manual' WHERE tracking=? AND coalesce(entregue_fonte,'manual')='manual'", (data, t))
            else: c.execute("UPDATE envio_pacotes SET entregue_em=NULL,entregue_fonte=NULL WHERE tracking=? AND entregue_fonte='manual'", (t,)); c.execute("DELETE FROM envio_pacotes WHERE tracking=? AND tracking LIKE 'sem-1Z:%' AND entregue_em IS NULL", (t,))

def responder(tracking, resposta, data=None, obs=None):
    """A resposta sobre a caixa à parte: «china» (volta para o lote), «brasil» (continua à parte), «chegou» (com a data), «novo» (usa o rastreio encontrado) ou «ver» (desfaz)."""
    l, p = next(((l, p) for l in todos()[0] for p in l["pacotes"] if p["tracking"] == tracking and p["aparte"]), (None, None))
    if not p: raise LookupError("Esta caixa não está mais à parte. Atualize a tela.")
    a = p["aparte"]; r = a.get("resp") or {}
    if resposta not in ("china", "brasil", "chegou", "novo", "ver"): raise ValueError("Escolha a resposta da UPS.")
    if resposta == "chegou":
        if not data: raise ValueError("Informe a data da chegada.")
        marcar_chegada(l["k"], data, tracking)
    if resposta == "ver": a = {k: v for k, v in a.items() if k not in ("obs", "anotado_em", "visto")}
    else: a = {**a, "obs": str(obs or "").strip()[:200], "anotado_em": envios._hoje().isoformat()}
    if r and resposta != "ver": a["visto"] = _resp(r)
    a["estado"] = {"chegou": "china", "novo": "trocada"}.get(resposta, resposta)
    with db.session() as c:
        if resposta == "novo":
            n = r.get("novo") or ""
            if not re.fullmatch(r"1Z[0-9A-Z]{16}", n) or n == tracking: raise ValueError("Nenhum rastreio novo foi encontrado para esta caixa.")
            if c.execute("SELECT 1 FROM envio_pacotes WHERE tracking=? AND aparte LIKE '%\"trocada\"%'", (n,)).fetchone(): raise ValueError("Este rastreio já foi trocado por outro.")
            c.execute("INSERT OR IGNORE INTO envio_pacotes(tracking,fornecedor,lote_id,saiu_em,kg,frete,conjunto,fatura,servico,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
                      (n, p["fornecedor"], p["lote_id"], r.get("em"), p["kg"], p["frete"], p["conjunto"], p["fatura"], p["servico"], _agora())); a["novo"] = n
        c.execute("UPDATE envio_pacotes SET aparte=?,updated_at=? WHERE tracking=?", (json.dumps(a, ensure_ascii=False), _agora(), tracking))

def marcar_parada(k, n, data=None, hora=None):
    """Anota data e hora de uma parada da rota. Mudar a data da coleta muda a saída do lote inteiro; a do fornecedor é a chegada; sem data, tira a anotação."""
    l = _achar(k); nome = ("coleta", "chegada ao centro logístico", "chegada à alfândega", "entrega no fornecedor")
    if n not in (0, 1, 2, 3): raise ValueError("Parada inválida.")
    if not l["enviado"]: raise ValueError("O lote ainda não saiu.")
    if not data:
        if n == 0: raise ValueError("Informe a data da coleta.")
        if n == 3: marcar_chegada(k)
        with db.session() as c: c.execute("DELETE FROM envio_horas WHERE k=? AND parada=?", (l["k"], n))
        return
    try: data = _d(data).isoformat()
    except ValueError: raise ValueError("Data inválida.")
    hora = (hora or "").strip()
    if hora and not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", hora): raise ValueError("Hora inválida. Use o formato 14:30.")
    if n and data > envios._hoje().isoformat(): raise ValueError("A data não pode ser depois de hoje.")
    for i, p in enumerate(l["paradas"]):          # na ordem da rota; o aviso da UPS sozinho não limita (pode ser o da liberação)
        if i == n or not p or p.get("fonte") == "aviso": continue
        a, b = (p, {"em": data, "hora": hora}) if i < n else ({"em": data, "hora": hora}, p)
        if a["em"] > b["em"] or (a["em"] == b["em"] and a["hora"] and b["hora"] and a["hora"] > b["hora"]): raise ValueError(f"A {nome[n]} fica {'depois' if i < n else 'antes'} da {nome[i]} ({data_br(p)}).")
    if n == 3 and not l["est"] and any(p["entregue_fonte"] not in (None, "manual") for p in l["pacotes"]):
        if data != l["chegou"]: raise ValueError(f"A UPS confirmou a entrega em {data_br({'em': l['chegou'], 'hora': ''})}: só a hora pode mudar.")
    elif n == 3: marcar_chegada(k, data)
    with db.session() as c:
        if n == 0 and data != l["saiu"]:
            c.executemany("UPDATE envio_pacotes SET coleta_em=? WHERE tracking=?", [(data, p["tracking"]) for p in l["pacotes"] if not p["antes"]])          # o rastreio trocado tem a coleta dele
            if l["id"]:
                c.execute("UPDATE envio_lotes SET enviado_em=?,updated_at=? WHERE id=?", (data, _agora(), l["id"]))
                c.executemany("UPDATE sample_shipments SET shipped_at=? WHERE id=? AND status<>'pendente_projeto'", [(data, i["sid"]) for i in l["itens"]])
        c.execute("INSERT OR REPLACE INTO envio_horas(k,parada,em,hora) VALUES(?,?,?,?)", (l["k"], n, data, hora))

def data_br(p): return f"{p['em'][8:10]}/{p['em'][5:7]}" + (f" às {p['hora']}" if p["hora"] else "")

def _pasta(l):
    """A pasta do lote: a do app, ou a do mês onde o recibo está."""
    if l["pasta"]: return l["pasta"]
    for p in l["pacotes"]:
        cam = p["arquivo"] or ""; forn = os.path.normcase(envios._pasta_forn(l["fornecedor"]))
        while cam and os.path.dirname(cam) != cam:
            pai = os.path.dirname(cam)
            if os.path.normcase(os.path.basename(pai)) == forn: return cam
            cam = pai
    return None

def abrir_pasta(k):
    p = _pasta(_achar(k))
    if not p or not os.path.isdir(p): raise ValueError("A pasta não foi encontrada. Confira se o G: está conectado.")
    if not envios._dentro(p, envios.RAIZ): raise ValueError("Pasta fora da pasta de envio de amostra.")
    os.startfile(p)

# ---------------- recibos, e-mails e API ----------------
def ler_recibos():
    """Lê os recibos novos da UPS nas pastas deste ano e do anterior (só leitura) e tira da preparação o lote que ganhou recibo. Devolve quantos 1Z entraram."""
    envios.ensure(); h = envios._hoje().year; ja = {r["tracking"]: r["arquivo"] for r in q("SELECT tracking,arquivo FROM envio_pacotes")}; arqs = {a for a in ja.values() if a}
    lotes = [r for r in q("SELECT id,pasta,status FROM envio_lotes WHERE coalesce(pasta,'')<>''")]; forn = {os.path.normcase(f["pasta"]): f["fornecedor"] for f in envios.fornecedores()}; novos, saiu = 0, {}
    for a in (h - 1, h):
        base = os.path.join(envios.RAIZ, str(a), "AMORTECEDOR")
        for dp, dn, fn in os.walk(base):
            dn.sort(key=lambda n: (int((re.match(r"\d+", n) or [99])[0]), n))
            f = forn.get(os.path.normcase(os.path.relpath(dp, base).split(os.sep)[0]))
            for n in fn if f else ():
                p = os.path.join(dp, n)
                if not re.search(r"(?i)receipt|recibo", n) or not n.lower().endswith(".pdf") or p in arqs or p in _VISTOS: continue
                try: r = recibos_ups.ler(p)
                except Exception: continue          # arquivo aberto ou ainda subindo: tenta de novo na próxima leitura
                _VISTOS[p] = 1; lid = next((x["id"] for x in sorted(lotes, key=lambda x: -len(x["pasta"])) if envios._dentro(p, x["pasta"] + os.sep)), None)
                with db.session() as c:
                    for i, t in enumerate(r["trackings"]):
                        if ja.get(t): continue          # o mesmo recibo copiado em outra pasta
                        c.execute("""INSERT INTO envio_pacotes(tracking,fornecedor,lote_id,saiu_em,coleta_em,coleta_hora,kg,frete,conjunto,fatura,servico,arquivo,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
                            ON CONFLICT(tracking) DO UPDATE SET lote_id=excluded.lote_id,saiu_em=excluded.saiu_em,coleta_em=excluded.coleta_em,coleta_hora=excluded.coleta_hora,kg=excluded.kg,frete=excluded.frete,conjunto=excluded.conjunto,fatura=excluded.fatura,servico=excluded.servico,arquivo=excluded.arquivo,updated_at=excluded.updated_at""",
                            (t, f, lid, r["saiu_em"], r["coleta_em"], r.get("coleta_hora"), None if i else r["kg"], None if i else r["frete"], len(r["trackings"]), r["fatura"] or (re.search(r"AM\d{3}-\d\d", n) or [None])[0], r["servico"], p, _agora()))
                        ja[t] = p; novos += 1
                        if lid: saiu[lid] = min(saiu.get(lid) or "9", r["coleta_em"] or r["saiu_em"] or envios._hoje().isoformat())
    for x in lotes:
        if x["id"] in saiu and x["status"] == "gerado": envios.marcar_enviado(x["id"], saiu[x["id"]])
    return novos

def _entrega(c, t, av, fonte):
    """Um aviso de entrega. Menos de CEDO dias depois da coleta, ou fora da China: a caixa vai para a parte, para verificar. O aviso certo que vier depois a traz de volta sozinho."""
    p = c.execute("SELECT coalesce(coleta_em,saiu_em) saiu,entregue_em,entregue_hora,entregue_fonte,aparte FROM envio_pacotes WHERE tracking=?", (t,)).fetchone(); a = json.loads(p["aparte"] or "null") or {}
    if p["entregue_fonte"] == "manual" or a.get("estado") == "trocada": return 0
    n = envios._dias(p["saiu"], av["em"]); hora = av.get("hora") or ""
    if (n is not None and n < CEDO) or av.get("pais", "CN") != "CN":
        mesmo = a.get("em") == av["em"] and (a.get("hora") or "") == hora; novo = {**(a if mesmo else {}), **av, "estado": a["estado"] if mesmo else "ver"}
        if novo == a: return 0
        c.execute("UPDATE envio_pacotes SET aparte=?,entregue_em=NULL,entregue_hora=NULL,entregue_fonte=NULL WHERE tracking=?", (json.dumps(novo, ensure_ascii=False), t)); return 1
    if (p["entregue_em"], p["entregue_hora"] or "") == (av["em"], hora) and not a: return 0
    c.execute("UPDATE envio_pacotes SET entregue_em=?,entregue_hora=?,entregue_fonte=?,aparte=NULL WHERE tracking=?", (av["em"], hora, fonte, t)); return 1

def ler_emails():
    """O que a tarefa dos e-mails achou: entregas e exceções da UPS, respostas sobre caixa à parte, números de pedido da Adriana e notas. Data marcada à mão não muda."""
    envios.ensure(); mudou = 0
    try:
        with open(envios.EMAILS, encoding="utf-8") as f: d = json.load(f)
    except (OSError, ValueError): return 0
    with db.session() as c:
        for e in {e.get("tracking"): e for e in sorted(d.get("entregas") or [], key=lambda e: str(e.get("entregue_em") or ""))}.values():          # vale o último aviso de cada 1Z
            t = envios._k(e.get("tracking")); em = envios._data_br(e.get("entregue_em"))
            if not re.fullmatch(r"1Z[0-9A-Z]{16}", t) or not em: continue
            c.execute("INSERT OR IGNORE INTO envio_pacotes(tracking,fornecedor) VALUES(?,?)", (t, e.get("fornecedor") or ""))
            pais = envios._k(e.get("pais")); av = {"em": em, "hora": str(e.get("hora") or ""), "pais": pais if len(pais) == 2 else "", "local": str(e.get("local") or "")[:60], "link": e.get("link")}
            mudou += _entrega(c, t, {k: v for k, v in av.items() if v}, "email")
        for e in d.get("excecoes") or []:
            x = json.dumps({k: e.get(k) for k in ("em", "hora", "texto", "link") if k != "hora" or e.get(k)}, ensure_ascii=False)
            mudou += c.execute("UPDATE envio_pacotes SET excecao=? WHERE tracking=? AND coalesce(excecao,'')<>?", (x, envios._k(e.get("tracking")), x)).rowcount
        for e in sorted(d.get("respostas") or [], key=lambda e: str(e.get("em") or "")):          # update 54: o que Erik ou a UPS responderam sobre a caixa à parte; a mais nova vale
            t, n = envios._k(e.get("tracking")), envios._k(e.get("novo_tracking")); em = envios._data_br(e.get("em")); p = c.execute("SELECT aparte FROM envio_pacotes WHERE tracking=?", (t,)).fetchone(); a = json.loads(p["aparte"] or "null") if p else None
            if not a or not em or a["estado"] not in ("ver", "brasil") or em < a["em"]: continue
            r = {"de": str(e.get("de") or "")[:40], "em": em, "novo": n if re.fullmatch(r"1Z[0-9A-Z]{16}", n) and n != t else None, "texto": str(e.get("texto") or "")[:200], "link": e.get("link")}
            if a.get("resp") == r or em < (a.get("resp") or {}).get("em", ""): continue
            c.execute("UPDATE envio_pacotes SET aparte=? WHERE tracking=?", (json.dumps({**a, "resp": r}, ensure_ascii=False), t)); mudou += 1
    ass = lambda s: re.sub(r"(?i)^\s*((re|res|fwd|enc):\s*)+", "", s or "").strip().lower(); ped = {ass(p.get("assunto")): p for p in d.get("pedidos") or []}
    for r in q("SELECT id FROM envio_lotes WHERE status='gerado'") if ped else ():
        l = envios.lote(r["id"]); p = ped.get(ass(l["emails"][1]["assunto"])); e = dict(l["etapas"])
        if not p: continue
        if p.get("link"): e["link"] = p["link"]
        if not e.get("numeros") and len(p.get("numeros") or []) == l["resumo"]["pedidos"]: e.update(numeros=[str(n) for n in p["numeros"]], criados=envios._data_br(p.get("em")), pedido=e.get("pedido") or envios._data_br(p.get("em")))
        if not e.get("nfs") and p.get("nfs"): e.update(nfs=[str(n) for n in p["nfs"]], fat=e.get("fat") or envios._data_br(p.get("nfs_em")))          # a data do pedido de faturamento, se já anotada, fica
        if e != l["etapas"]: _gravar_etapas(l["id"], e); mudou += 1
    return mudou

def ler_api():
    """Com a chave da UPS no .env: o rastreio de cada pacote ainda a caminho, no máximo uma vez por hora."""
    if not recibos_ups.tem_api(): return 0
    n = 0; lim = (envios._agora() - datetime.timedelta(hours=1)).isoformat(timespec="seconds"); d120 = (envios._hoje() - datetime.timedelta(120)).isoformat()
    for p in q("SELECT tracking FROM envio_pacotes WHERE entregue_em IS NULL AND tracking LIKE '1Z%' AND saiu_em>=? AND coalesce(api_em,'')<?", (d120, lim)):
        try: r = recibos_ups.rastrear(p["tracking"])
        except (OSError, ValueError, KeyError, IndexError): continue
        with db.session() as c:
            c.execute("UPDATE envio_pacotes SET eventos=?,api_em=? WHERE tracking=?", (json.dumps(r["eventos"], ensure_ascii=False), _agora(), p["tracking"]))
            if r["entregue_em"]: x = next((e for e in r["eventos"] if e["tipo"] == "D"), {}); _entrega(c, p["tracking"], {k: v for k, v in (("em", r["entregue_em"]), ("hora", x.get("hora")), ("pais", x.get("pais")), ("local", x.get("local"))) if v}, "ups")
        n += 1
    return n

def atualizar(forcar=False):
    """Recibos, e-mails e API. A tela pede ao abrir; o G: é lido no máximo a cada 10 minutos (o botão «Ler os recibos agora» força)."""
    if not forcar and time.time() - _LIDO["t"] < 600: return {"novos": 0, "mudou": 0}
    _LIDO["t"] = time.time(); novos = ler_recibos(); return {"novos": novos, "mudou": ler_emails() + ler_api()}
