"""Update 46: Compra de amostras em lote: arquivar, restaurar, excluir de vez, a cotação para o Douglas e o registro das SCs.

Arquivado (sample_orders.archived_at) sai do quadro, dos totais e do Excel, mas continua contando como amostra comprada, aparece na página do item,
mantém o vínculo com o Envio de amostra e não volta ao reimportar a Compra_de_amostra. Só o que está arquivado pode ser excluído de vez.

Cotação: os pedidos em «Cotação» com preço escolhido e ainda não enviados (quoted_at) viram a planilha «Cotacao - AMD - dd.mm - REV.nn.xlsx» (o modelo de
23/10/2026) numa pasta do app e um rascunho no Gmail para o Douglas, com o «Time da ECO» em cópia. Nada é enviado pelo app."""
import os, re, datetime, zipfile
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
    """Os quatro cartões de próxima ação e a contagem das abas, sem os filtros da tela."""
    p = pendentes(); com = [r for r in p if r["preco"] is not None]
    n = lambda w: q(f"SELECT COUNT(*) n FROM sample_orders WHERE {w}")[0]["n"]
    return {"prontas": len(com), "prontas_valor": round(sum(r["preco"] for r in com), 2), "sem_preco": [r["code"] or "(sem código)" for r in p if r["preco"] is None],
            "aguardando": n("stage='cotacao' AND archived_at IS NULL AND quoted_at IS NOT NULL"), "finalizado": n("stage='finalizado' AND archived_at IS NULL"),
            "pedidos": n("archived_at IS NULL"), "arquivados": n("archived_at IS NOT NULL")}

# ---------------- cotação ----------------
def pendentes(ids=None):
    """Pedidos em «Cotação» que ainda não foram para o Douglas, os sem preço no fim. `ids` = só estes, para gerar a planilha."""
    rows = q("SELECT id,upper(trim(perfect_code)) code,side,sample_code,ship_code,application,month,notes,product_id FROM sample_orders WHERE stage='cotacao' AND archived_at IS NULL AND quoted_at IS NULL ORDER BY code")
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

def cotacao():
    """O que a tela mostra antes de gerar: os itens, o nome da planilha e o e-mail (texto editável)."""
    import eco
    s = eco.saudacao(_agora().hour)
    return {"itens": pendentes(), "arquivo": _nome(_proxima_rev()), "para": eco.PARA, "para_nome": eco.REVISOR, "cc": [x for x in eco.time_eco() if x != eco.PARA],
            "assunto": f"Cotação - Amortecedores - {_hoje():%d/%m}",
            "corpo": f"{s}, Douglas!\nEspero que esteja bem!\n\nSegue anexo a cotação para a compra de amostras deste mês.\n\nPoderia, por gentileza, verificar e enviar o n° das solicitações?\n\n"
                     "Fico à disposição caso tenha quaisquer apontamentos e dúvidas.\nDesde já agradeço!"}

COLUNAS = [("Código PERFECT", 18.6), ("Lado", 16), ("Código amostra", 18), ("Nº SC", 10), ("Cód. envio", 12), ("Aplicação", 74), ("Mês", 12), ("Preço escolhido", 13.1),
           ("Preço 1", 12.1), ("Link 1", 30), ("Preço 2", 12.1), ("Link 2", 30), ("Preço 3", 12), ("Link 3", 30), ("Observações", 51.6)]
REAIS = '_-"R$"\\ * #,##0.00_-;\\-"R$"\\ * #,##0.00_-;_-"R$"\\ * "-"??_-;_-@_-'

def _lado(r):
    """«Diant. LD», «Tras. LD/LE»: o eixo vem do texto da aplicação e o lado, do pedido."""
    t = (r["application"] or "").upper(); eixo = "Diant." if re.search(r"DIANT|FRONT", t) else "Tras." if re.search(r"TRAS|REAR", t) else ""
    return " ".join(x for x in (eixo, {"direito": "LD", "esquerdo": "LE", "ambos": "LD/LE"}.get(r["side"], "")) if x)

def _planilha(rows, destino):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    wb = Workbook(); ws = wb.active; ws.title = "Amostras"; n = len(COLUNAS); fio = Side(style="thin", color="BFBFBF"); borda = Border(left=fio, right=fio, top=fio, bottom=fio)
    ws.append([c for c, _ in COLUNAS])
    for r in rows:
        qs = (r["quotes"] + [{}, {}, {}])[:3]
        ws.append([r["code"] or "-", _lado(r) or "-", (r["sample_code"] or "").strip() or "-", None, r["ship_code"] or ("D-" + r["code"] if r["code"] else "-"), r["application"] or "-",
                   (r["month"] or "").strip().upper() or MESES[_hoje().month - 1], r["preco"]] + [v for x in qs for v in (x.get("price") if x.get("price") is not None else "-", x.get("link") or "-")] + [r["notes"] or "-"])
        for c in ws[ws.max_row]:          # texto digitado que começa com «=» não vira fórmula
            if c.data_type == "f": c.data_type = "s"
    fim = ws.max_row; tot = fim + 1
    ws.cell(tot, 1, "Total:"); ws.merge_cells(start_row=tot, start_column=1, end_row=tot, end_column=7); ws.cell(tot, 8, f"=SUM(H2:H{fim})")
    for linha in ws.iter_rows(min_row=1, max_row=tot, max_col=n):
        for c in linha:
            c.alignment = Alignment(horizontal="left" if c.column in (6, 10, 12, 14, 15) and 1 < c.row < tot else "center", vertical="center"); c.border = borda
            if c.column in (8, 9, 11, 13): c.number_format = REAIS
            if c.row == 1: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="243242")
            elif c.row == tot: c.font = Font(bold=True)
    for i, (_, larg) in enumerate(COLUNAS): ws.column_dimensions[ws.cell(1, i + 1).column_letter].width = larg
    ws.auto_filter.ref = f"A1:O{fim}"; ws.freeze_panes = "A2"
    tmp = destino + ".tmp"; wb.save(tmp)
    # o anexo abre no Modo Protegido, que não calcula: o total vai com o valor já gravado na fórmula
    soma = round(sum(r["preco"] for r in rows), 2)
    try:
        with zipfile.ZipFile(tmp) as a, zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as b:
            for i in a.infolist():
                d = a.read(i.filename)
                if i.filename == "xl/worksheets/sheet1.xml": d = re.sub(rb"(<f>SUM\(H2:H\d+\)</f>)<v\s*/>|(<f>SUM\(H2:H\d+\)</f>)<v></v>", lambda m: (m.group(1) or m.group(2)) + f"<v>{soma}</v>".encode(), d)
                b.writestr(i, d)
    finally: os.remove(tmp)

def gerar(ids, corpo=None):
    """Grava a planilha dos itens escolhidos e devolve o link do rascunho no Gmail. Não marca nada como enviado."""
    import envios
    rows = pendentes(ids)
    if len(rows) != len(_ids(ids)): raise ValueError("Algum item já saiu de «Cotação» ou já foi enviado. Atualize a tela.")
    sem = [r["code"] or "(sem código)" for r in rows if r["preco"] is None]
    if sem: raise ValueError("Falta o preço escolhido de: " + ", ".join(sem))
    e = cotacao(); os.makedirs(_pasta(), exist_ok=True); _planilha(rows, os.path.join(_pasta(), e["arquivo"]))
    return {"arquivo": e["arquivo"], "n": len(rows), "total": round(sum(r["preco"] for r in rows), 2), "gmail": envios._gmail([e["para"]], e["cc"], e["assunto"], (corpo or "").strip() or e["corpo"])}

def abrir_pasta():
    os.makedirs(_pasta(), exist_ok=True); os.startfile(_pasta())

def marcar_enviada(ids, desfazer=False):
    if desfazer: return _marcar(ids, "UPDATE sample_orders SET quoted_at=NULL WHERE stage='cotacao' AND id IN (ids)")
    return _marcar(ids, "UPDATE sample_orders SET quoted_at=? WHERE stage='cotacao' AND archived_at IS NULL AND id IN (ids)", (_hoje().isoformat(),))

# ---------------- SCs ----------------
def registrar_scs(itens):
    """[{id, sc}] → grava o nº e passa para «SC aberta». Devolve como estavam ([{id, sc, stage}]), para o «Desfazer»."""
    pares = {}
    for i in itens or []:
        sc = re.sub(r"\s+", " ", str(i.get("sc") or "")).strip()
        if sc: pares[_ids([i.get("id")])[0]] = sc[:40]
    if not pares: raise ValueError("Informe o nº de ao menos uma SC.")
    with db.session() as c:
        antes = [{"id": r["id"], "sc": r["sc_number"], "stage": r["stage"]} for r in c.execute(f"SELECT id,sc_number,stage FROM sample_orders WHERE stage='cotacao' AND archived_at IS NULL AND id IN ({','.join('?' * len(pares))})", list(pares))]
        if len(antes) != len(pares): raise ValueError("Algum item já saiu de «Cotação». Atualize a tela.")
        c.executemany("UPDATE sample_orders SET sc_number=?,stage='sc_aberta',updated_at=CURRENT_TIMESTAMP WHERE id=?", [(sc, i) for i, sc in pares.items()])
    return antes

def desfazer_scs(antes):
    etapas = {s for s, _ in STAGES}
    linhas = [(a.get("sc"), a["stage"], int(a["id"])) for a in antes or [] if a.get("stage") in etapas]
    with db.session() as c: c.executemany("UPDATE sample_orders SET sc_number=?,stage=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", linhas)
    return len(linhas)

ACOES = {"arquivar": lambda d: arquivar(d.get("ids")), "restaurar": lambda d: restaurar(d.get("ids")), "excluir": lambda d: excluir(d.get("ids")),
         "enviada": lambda d: marcar_enviada(d.get("ids")), "desfazer_enviada": lambda d: marcar_enviada(d.get("ids"), True), "desfazer_sc": lambda d: desfazer_scs(d.get("itens"))}
def lote(d):
    """Porta única das ações em massa da tela (POST /api/samples/lote)."""
    if d.get("acao") == "sc": antes = registrar_scs(d.get("itens")); return {"n": len(antes), "antes": antes}
    if d.get("acao") not in ACOES: raise ValueError("Ação desconhecida.")
    return {"n": ACOES[d["acao"]](d)}
