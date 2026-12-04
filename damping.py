"""Damping force: a regra (velocidades, tolerâncias e a fórmula mín/máx) fica no código desde o update 23 — só muda por aqui (REGRAS_DE_NEGOCIO §13).
Valores = os da planilha «DAMPING FORCE - REGRA.xlsx» que estava carregada (conferidos no banco em 04/12/2026)."""
import datetime, io
import database as db

NOTE = ("Na planilha original a verificação do limite superior usa F>=G na 1ª linha de cada tabela e F>=-G nas demais; com -G o limite superior nunca é testado. "
        "Aqui é aplicada a mesma condição em todas as linhas: mín <= ENCONTRADO <= máx.")
# (velocidade m/s, tolerância) por tabela; abaixo de LIMITE N o mín sobe AJUSTE N e o máx desce AJUSTE N
VELOCIDADES = [(0.079, 0.30), (0.157, 0.25), (0.314, 0.15), (0.52, 0.15), (0.75, 0.15)]
REGRA = {"Pf": VELOCIDADES, "Py": VELOCIDADES}
LIMITE, AJUSTE = 1000.0, 30.0

def rules():
    tables = {n: [{"table_name": n, "seq": i, "velocity": v, "tolerance": t} for i, (v, t) in enumerate(vs)] for n, vs in REGRA.items()}
    return {"tables": tables, "threshold": LIMITE, "offset": AJUSTE, "note": NOTE, "source": "Regra no código"}

def calc(drawing, tol, found, thr, off):
    """E = D*(1-tol) (+off se D<limite); F = D*(1+tol) (-off se D<limite); aprovado se E <= encontrado <= F."""
    if drawing is None: return None, None, None
    lo, hi = drawing * (1 - tol), drawing * (1 + tol)
    if drawing < thr: lo, hi = lo + off, hi - off
    if lo > hi: return lo, hi, "FAIXA INVÁLIDA"
    if found is None: return lo, hi, "INCOMPLETO"
    return lo, hi, "APPROVED" if lo <= found <= hi else "DISAPPROVED"

def overall(points):
    res = [p["result"] for p in points if p["result"]]
    if not res: return "INCOMPLETO"
    if "DISAPPROVED" in res: return "DISAPPROVED"
    if any(r in ("INCOMPLETO", "FAIXA INVÁLIDA") for r in res) or len(res) < len(points): return "INCOMPLETO"
    return "APPROVED"

def _fnum(v):
    if v in (None, ""): return None
    return float(str(v).replace(",", "."))

def get_test(tid):
    c = db.conn()
    try:
        t = c.execute("SELECT * FROM damping_tests WHERE id=?", (tid,)).fetchone()
        if not t: return None
        t = dict(t); pts = [dict(r) for r in c.execute("SELECT table_name,velocity,tolerance,drawing,found FROM damping_points WHERE test_id=? ORDER BY table_name,velocity", (tid,))]
    finally: c.close()
    for p in pts: p["min"], p["max"], p["result"] = calc(p["drawing"], p["tolerance"], p["found"], LIMITE, AJUSTE)
    t["points"] = pts; t["overall"] = overall([p for p in pts if p["drawing"] is not None]); return t

def save_test(d):
    tol = {(n, round(v, 4)): t for n, vs in REGRA.items() for v, t in vs}
    code = (d.get("perfect_code") or "").strip() or None; c = db.conn()
    try:
        pr = c.execute("SELECT id FROM products WHERE perfect_code=?", (code,)).fetchone() if code else None
        vals = (pr[0] if pr else None, code, d.get("label"), d.get("test_date") or datetime.date.today().isoformat(), d.get("notes"))
        if d.get("id"):
            c.execute("UPDATE damping_tests SET product_id=?,perfect_code=?,label=?,test_date=?,notes=? WHERE id=?", vals + (d["id"],)); tid = d["id"]; c.execute("DELETE FROM damping_points WHERE test_id=?", (tid,))
        else: tid = c.execute("INSERT INTO damping_tests(product_id,perfect_code,label,test_date,notes) VALUES(?,?,?,?,?)", vals).lastrowid
        for p in d.get("points") or []:
            key = (p["table"], round(float(p["velocity"]), 4))
            if key not in tol: raise ValueError(f"Velocidade {p['velocity']} da tabela {p['table']} não existe na regra.")
            c.execute("INSERT INTO damping_points(test_id,table_name,velocity,tolerance,drawing,found) VALUES(?,?,?,?,?,?)", (tid, p["table"], key[1], tol[key], _fnum(p.get("drawing")), _fnum(p.get("found"))))
        c.commit(); return tid
    finally: c.close()

RESULTS = ("APPROVED", "DISAPPROVED", "INCOMPLETO")

def tests(q=None, res=None):
    """Ensaios salvos (mais novo primeiro). q busca no código e na identificação; res filtra pelo resultado geral."""
    c = db.conn()
    try: ids = [r[0] for r in c.execute("SELECT id FROM damping_tests WHERE (?1 IS NULL OR perfect_code LIKE ?2 OR label LIKE ?2) ORDER BY id DESC", (q or None, f"%{q}%"))]
    finally: c.close()
    out = [{k: t[k] for k in ("id", "perfect_code", "label", "test_date", "overall", "product_id")}
           | {"points_filled": sum(1 for p in t["points"] if p["found"] is not None), "points_total": sum(1 for p in t["points"] if p["drawing"] is not None)} for t in map(get_test, ids)]
    return [t for t in out if not res or t["overall"] == res]

def listing(q=None, res=None):
    """Lista da tela: as contagens por resultado ignoram o próprio filtro res (cada uma é o total do atalho)."""
    todos = tests(q); rows = [t for t in todos if not res or t["overall"] == res]
    return {"rows": rows, "total": len(rows), "counts": {k: sum(1 for t in todos if t["overall"] == k) for k in RESULTS} | {"all": len(todos)}}

def prefill(code):
    c = db.conn()
    try: r = c.execute("SELECT id FROM damping_tests WHERE perfect_code=? ORDER BY id DESC LIMIT 1", (code,)).fetchone()
    finally: c.close()
    return get_test(r[0])["points"] if r else []

def test_workbook(tid):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    import xlsx_estilo as X          # update 25: cores e fonte do padrão das planilhas (o layout do cálculo continua o mesmo)
    F = lambda **k: Font(name=X.FONTE, size=k.pop("size", 10), **k)
    t = get_test(tid); wb = Workbook(); ws = wb.active; ws.title = "Damping force"; ws.sheet_view.showGridLines = False
    for col in "BCDEFGH":
        for rr in (1, 2): ws[f"{col}{rr}"].fill = PatternFill("solid", fgColor=X.MARINHO)
    ws["B1"] = "DAMPING FORCE CALCULATION"; ws["B1"].font = F(bold=True, size=14, color="FFFFFF"); ws.row_dimensions[1].height = 26
    ws["B2"] = f"Produto: {t['perfect_code'] or '—'}   |   {t['label'] or ''}   |   Data: {t['test_date']}   |   Resultado geral: {t['overall']}"; ws["B2"].font = F(size=9, color=X.APOIO)
    r = 4
    for name in sorted({p["table_name"] for p in t["points"]}):
        for i, h in enumerate(["PERFECT STANDARD", "VM/S", "DRAWING", f"{name} (N) min", f"{name} (N) Max", "FOUND", "RESULT"]):
            c = ws.cell(r, 2 + i, h); c.font = F(bold=True, color=X.MARINHO); c.fill = PatternFill("solid", fgColor=X.CAB); c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            c.border = Border(bottom=Side("medium", X.MARINHO))
        for k, p in enumerate([x for x in t["points"] if x["table_name"] == name]):
            r += 1
            for i, v in enumerate([p["tolerance"], p["velocity"], p["drawing"], None if p["min"] is None else round(p["min"], 2), None if p["max"] is None else round(p["max"], 2), p["found"], p["result"]]):
                c = ws.cell(r, 2 + i, v); c.font = F(); c.border = Border(bottom=Side("thin", X.LINHA))
                if k % 2: c.fill = PatternFill("solid", fgColor=X.ZEBRA)
                if i == 0: c.number_format = "0%"
                if i in (3, 4): c.number_format = "#,##0.00"
                if i == 6: c.font = F(bold=True, color={"APPROVED": "1E8E3E", "DISAPPROVED": "C5221F"}.get(v, "B06000")); c.alignment = Alignment(horizontal="center")
        r += 3
    ws.cell(r, 2, "Regra: se DRAWING < limite: mín = D×(1−tol)+ajuste e máx = D×(1+tol)−ajuste; senão sem ajuste. Aprovado se mín ≤ FOUND ≤ máx.").font = F(italic=True, color="5A6378")
    ws.cell(r + 1, 2, NOTE).font = F(italic=True, color="5A6378")
    for col, w in zip("BCDEFGH", [18, 10, 12, 14, 14, 12, 16]): ws.column_dimensions[col].width = w
    ws.page_setup.orientation = "landscape"; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0; ws.sheet_properties.pageSetUpPr.fitToPage = True
    bio = io.BytesIO(); wb.save(bio); bio.seek(0); return bio
