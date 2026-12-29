"""As 3 planilhas do lote de envio de amostra (update 32; formato do update 49, maquete aprovada em 29/12/2026).
ENVIO (frete aéreo, para Erik e Mariana): Cotação, Conteúdo e Itens. PEDIDO (para a Adriana): Pedidos e Itens; mudar o pedido de um item em «Itens» refaz os totais.
SAMPLES (inglês, para o fornecedor): Samples e Packages. Azul-claro = preencher na PERFECT; amarelo = o fornecedor preenche. Só a do fornecedor leva o logo do Shock Data.
Toda fórmula vai com o valor já calculado: o anexo abre no Modo Protegido, que não calcula.
Entrada: o lote montado por envios._lote_xlsx() (pedidos = listas de itens, caixas, fornecedor do cadastro, parte, rev)."""
import os, re, zipfile, unicodedata
from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.formatting.rule import FormulaRule, DataBarRule
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.properties import PageSetupProperties

MAR, CEU, VERM, LAR = "202D56", "64C4E9", "E72B3B", "F6A019"
TX, MUT, LINHA, CAB, SUAVE, ENTRA, ENTRA_TX, FORN, FORN_TX = "1B2238", "5A6378", "DDE3EC", "E8EDF6", "F6F8FC", "EAF1FF", "2F4A8C", "FFF4CC", "8A5200"
ERRO_BG, ERRO_TX = "FDE5E7", "C81E2D"
FONTE = "Segoe UI"
MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
MONTH = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"]
ROMANO = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
PERFECT = {"nome": "PRIVATE BRASIL INDUSTRIA, COMERCIO E IMPORTAÇÃO DE PECAS AUTOMOTIVAS LTDA",          # update 49 · Q8: a razão social da invoice e da UPS
           "end": "Avenida General Motors, 777, Taboão, 08772-710, Mogi das Cruzes, SP, Brasil", "tel": "+55 11 2176 9000", "cnpj": "07.169.450/0001-51"}
USD, KG, LIMITE = '#,##0.00', '0.00 "kg"', 1000
IMG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static", "img")

fn = lambda size=10, **k: Font(name=FONTE, size=size, color=k.pop("color", TX), **k)
fill = lambda c: PatternFill("solid", fgColor=c)
fino = Side(style="thin", color=LINHA); forte = Side(style="medium", color=MAR)
AL = {"e": Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1), "d": Alignment(horizontal="right", vertical="center", indent=1), "m": Alignment(horizontal="center", vertical="center", wrap_text=True)}

class Folha:
    """Uma aba: cabeçalho da marca e blocos empilhados, da coluna B em diante; `r` é a próxima linha livre; `calc` guarda o resultado de cada fórmula."""
    def __init__(self, wb, nome, larguras, titulo, sub, escuro=False):
        self.ws = ws = wb.create_sheet(nome); self.n = len(larguras); self.calc = wb.calc.setdefault(nome, {})
        ws.sheet_view.showGridLines = False; ws.sheet_view.zoomScale = 100; ws.sheet_properties.tabColor = MAR; ws.column_dimensions["A"].width = 2.5
        for i, w in enumerate(larguras): ws.column_dimensions[L(i + 2)].width = w
        ws.page_setup.orientation = "landscape"; ws.page_setup.paperSize = ws.PAPERSIZE_A4; ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
        ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0; ws.page_margins.left = ws.page_margins.right = .4; ws.page_margins.top = ws.page_margins.bottom = .5
        for r, h in ((1, 10), (2, 30), (3, 20), (4, 8), (5, 5), (6, 12)): ws.row_dimensions[r].height = h
        fim = self.n + 1; meio = max(4, fim - 4); cor = "FFFFFF" if escuro else MAR
        if escuro:
            for r in range(1, 5):
                for c in range(1, fim + 2): ws.cell(r, c).fill = fill(MAR)
        logo = os.path.join(IMG, "logo-planilha.png" if escuro else "logo-perfect.png")
        if os.path.exists(logo): im = XLImage(logo); im.width, im.height = round(im.width * 40 / im.height), 40; ws.add_image(im, "B2")
        self.une(2, meio, fim, titulo, fn(18, bold=True, color=cor), Alignment(horizontal="right", vertical="bottom"))
        self.une(3, meio, fim, sub, fn(10, color="C9D4EA" if escuro else MUT), Alignment(horizontal="right", vertical="top"))
        for c in range(2, fim + 1): ws.cell(5, c).fill = fill([MAR, VERM, LAR, CEU][min(3, (c - 2) * 4 // self.n)])          # as 4 faixas do logo
        self.r = 7

    def une(self, r, c1, c2, v=None, font=None, al=None, bg=None, fmt=None):
        if c2 > c1: self.ws.merge_cells(start_row=r, start_column=c1, end_row=r, end_column=c2)
        c = self.ws.cell(r, c1); self.por(c, v); c.font = font or fn()
        if al: c.alignment = al
        if fmt: c.number_format = fmt
        for x in range(c1, c2 + 1) if bg else (): self.ws.cell(r, x).fill = fill(bg)
        return c

    def por(self, c, v):
        """Valor comum ou (fórmula, resultado)."""
        if isinstance(v, tuple): c.value, self.calc[c.coordinate] = v
        else: c.value = v

    def dados(self, blocos, linhas=1):
        """Blocos «rótulo em cima, valor embaixo»: [(rótulo, texto, nº de colunas[, {tam, fmt}])]."""
        c = 2; ws = self.ws; ws.row_dimensions[self.r].height = 16; ws.row_dimensions[self.r + 1].height = 15 * linhas + 5
        for rot, v, k, *op in blocos:
            op = op[0] if op else {}
            self.une(self.r, c, c + k - 1, rot, fn(9, bold=True, color=MUT), Alignment(vertical="center"))
            self.une(self.r + 1, c, c + k - 1, v, fn(op.get("tam", 10), bold="tam" in op, color=MAR if "tam" in op else TX), Alignment(vertical="top", wrap_text=True)); c += k
        self.r += 3

    def titulo(self, t):
        self.ws.row_dimensions[self.r].height = 22; self.une(self.r, 2, self.n + 1, t, fn(12, bold=True, color=MAR), Alignment(vertical="center")); self.r += 1

    def nota(self, t): self.une(self.r, 2, self.n + 1, t, fn(9, color=MUT), Alignment(vertical="center", wrap_text=True)); self.ws.row_dimensions[self.r].height = 20; self.r += 1

    def tabela(self, cols, linhas, total=None, fraca=()):
        """cols = [(cabeçalho, alinhamento e/d/m[, {fmt, bg, cor, b}])], uma coluna do Excel por item; `fraca` = linhas sem destaque (o outro lado do par). → (1ª, última, linha do total)."""
        ws, r = self.ws, self.r; ws.row_dimensions[r].height = 30; cols = [(t, a, *(o or [{}])) for t, a, *o in cols]
        for i, (t, a, o) in enumerate(cols): c = self.une(r, i + 2, i + 2, t, fn(9, bold=True, color=o.get("cor", MAR)), AL["m" if a == "m" else a], o.get("bg", CAB)); c.border = Border(bottom=forte)
        for j, lin in enumerate(linhas):
            rr = r + 1 + j; ws.row_dimensions[rr].height = 30 if any(isinstance(v, str) and len(v) > 1.05 * ws.column_dimensions[L(i + 2)].width for i, v in enumerate(lin)) else 20
            for i, ((t, a, o), v) in enumerate(zip(cols, lin)):
                c = self.une(rr, i + 2, i + 2, v, fn(10, bold=bool(o.get("b")) and j not in fraca, color=MUT if j in fraca else o.get("cor", MAR if o.get("b") else TX)), AL[a], o.get("bg") or (SUAVE if j % 2 and not fraca else None), o.get("fmt"))
                c.border = Border(bottom=fino)
        a, z = r + 1, r + len(linhas); self.r = z + 2
        if total is None: return a, z, None
        ws.row_dimensions[z + 1].height = 22
        for i, ((t, al, o), v) in enumerate(zip(cols, total)):
            if v == "SUM": v = (f"=SUM({L(i + 2)}{a}:{L(i + 2)}{z})", round(sum((x[i][1] if isinstance(x[i], tuple) else x[i]) or 0 for x in linhas), 3))
            self.une(z + 1, i + 2, i + 2, v, fn(10, bold=True, color=MAR), AL[al], CAB, o.get("fmt")).border = Border(top=Side(style="thin", color=MAR))
        self.r = z + 3; return a, z, z + 1

    def fim(self, congela=None):
        ws = self.ws; ws.oddFooter.center.text = "&P / &N"; ws.oddFooter.center.size = 8; ws.print_area = f"A1:{L(self.n + 1)}{self.r}"
        if congela: ws.freeze_panes = congela; ws.print_title_rows = "1:6"

# ---------------- o lote ----------------
def _itens(l): return [{**it, "pedido": n + 1, "caixa": _caixa_do(l, n)} for n, p in enumerate(l["pedidos"]) for it in p]
def _caixa_do(l, i): return next((k + 1 for k, cx in enumerate(l["caixas"]) if i + 1 in cx["pedidos"]), 1)
def _rev(l): return f"REV.{l['rev']:02d}"
def _med(cx, en=False): t = " × ".join(f"{cx[k]:g}" for k in ("c", "l", "a")); return t if en else t.replace(".", ",")
def _nome_lote(l): return f"{l['forn']['nome']}, {MES[l['mes'] - 1]} de {l['ano']}" + (f", parte {l['parte']}" if (l.get("parte") or 1) > 1 else "") + f", {_rev(l)}"
def _sem_acento(t): return unicodedata.normalize("NFKD", t or "").encode("ascii", "ignore").decode()
def _br(v, c=1): return f"{v:.{c}f}".replace(".", ",")
def _caixas(l, its):
    """[(nº, medidas, itens da caixa, líquido, bruto com a contenção, valor)]"""
    out = []
    for n, cx in enumerate(l["caixas"]):
        x = [i for i in its if i["caixa"] == n + 1]
        out.append((n + 1, cx, x, round(sum(i["liq"] * i["qtd"] for i in x), 3), round(sum(i["bruto"] * i["qtd"] for i in x) + l["contencao"], 3), round(sum(i["valor"] * i["qtd"] for i in x), 2)))
    return out

def nomes(l):
    """Os 3 nomes de arquivo, no padrão da pasta (ENVIO/PEDIDO em português, SAMPLES em inglês; «EWIN» sem hífen)."""
    m, a, r = MES[l["mes"] - 1].upper(), l["forn"]["arquivo"], _rev(l)
    return {"envio": f"ENVIO DE AMOSTRA {m} - {a} - {r}.xlsx", "pedido": f"PEDIDO DE ENVIO DE AMOSTRA {m} - {a} - {r}.xlsx",
            "samples": f"SAMPLES TO {a} - {MONTH[l['mes'] - 1]} - {r}.xlsx"}

AZUL = {"bg": ENTRA, "cor": ENTRA_TX}; AMARELO = {"bg": FORN, "cor": FORN_TX}
def envio(l, pasta):
    wb = _livro(); fo = l["forn"]; its = _itens(l); cxs = _caixas(l, its); sub = "Envio de amostra, " + _nome_lote(l)
    f = Folha(wb, "Cotação", [9, 21, 13, 15, 15, 16, 17, 15], "Cotação de frete aéreo", sub)
    f.tabela([("Caixa", "m", {"b": 1}), ("Medidas (cm)", "e"), ("Amostras", "d", {"fmt": "0"}), ("Peso líquido", "d", {"fmt": KG}), ("Peso bruto", "d", {"fmt": KG}), ("Valor (US$)", "d", {"fmt": USD}), ("Frete (US$)", "d", {**AZUL, "fmt": USD}), ("Prazo (dias)", "d", {**AZUL, "fmt": "0"})],
             [[n, _med(cx), sum(i["qtd"] for i in x), li, br, va, None, None] for n, cx, x, li, br, va in cxs], ["Total", None, "SUM", "SUM", "SUM", "SUM", "SUM", None])
    f.nota(f"Azul: para preencher. Peso bruto com 0,5 kg de embalagem por amostra e {_br(l['contencao'])} kg de contenção por caixa."); f.r += 1
    f.dados([("De", f"{PERFECT['nome']}\n{PERFECT['end']}\nCNPJ {PERFECT['cnpj']}, {PERFECT['tel']}", 4), ("Para", "\n".join(x for x in (f"{fo['nome']}, {fo['ex']}", ", ".join(x for x in (fo["end"], fo["cep"]) if x), ", ".join(x for x in (fo["contato"], fo["tel"]) if x)) if x), 4)], 6)
    f.fim()
    f = Folha(wb, "Conteúdo", [9, 17, 21, 96], "Conteúdo das caixas", sub)
    f.tabela([("Caixa", "m"), ("Código", "e", {"b": 1}), ("Descrição", "e"), ("Informação adicional de exportação", "e")], [[i["caixa"], i["envio"], "SHOCK ABSORBER", i["exp"]] for i in sorted(its, key=lambda i: i["caixa"])]); f.fim("A8")
    f = Folha(wb, "Itens", [8, 9, 16, 31, 38, 8, 13, 13, 13, 14], "Itens do envio", sub)
    _tab_itens(f, its, l, True); f.fim("A8")
    return _salvar(wb, pasta, nomes(l)["envio"])

def _tab_itens(f, its, l, com_caixa=False):
    """A tabela de itens; o total é por fórmula. Colunas: [Caixa,] Pedido, Código, Descrição, Aplicação, Qtd., Líquido, Bruto, Unitário, Total."""
    k = 1 if com_caixa else 0; r0 = f.r + 1; q_, u = L(6 + k), L(9 + k)
    a, z, _t = f.tabela(([("Caixa", "m")] if k else []) + [("Pedido", "m", {} if k else AZUL), ("Código", "e", {"b": 1}), ("Descrição", "e"), ("Aplicação", "e"), ("Qtd.", "d", {"fmt": "0"}), ("Peso líquido", "d", {"fmt": KG}), ("Peso bruto", "d", {"fmt": KG}), ("Unitário (US$)", "d", {"fmt": USD}), ("Total (US$)", "d", {"fmt": USD})],
        [([i["caixa"]] if k else []) + [i["pedido"], i["envio"], i["desc"], i["apl"], i["qtd"], i["liq"], i["bruto"], i["valor"], (f"={q_}{r0 + n}*{u}{r0 + n}", round(i["valor"] * i["qtd"], 2))] for n, i in enumerate(its)],
        ([None] if k else []) + ["Total", None, None, None, "SUM", (f"=SUMPRODUCT({q_}{r0}:{q_}{r0 + len(its) - 1},{L(7 + k)}{r0}:{L(7 + k)}{r0 + len(its) - 1})", round(sum(i["liq"] * i["qtd"] for i in its), 3)),
                                 (f"=SUMPRODUCT({q_}{r0}:{q_}{r0 + len(its) - 1},{L(8 + k)}{r0}:{L(8 + k)}{r0 + len(its) - 1})", round(sum(i["bruto"] * i["qtd"] for i in its), 3)), None, "SUM"])
    f.ws.auto_filter.ref = f"B{a - 1}:{L(f.n + 1)}{z}"; return a, z

def pedido(l, pasta):
    wb = _livro(); fo = l["forn"]; its = _itens(l); sub = _nome_lote(l); f = Folha(wb, "Pedidos", [10, 17, 9, 14, 14, 17, 24, 24, 17], "Pedido de envio de amostra", sub)
    f.dados([("Cliente", f"{fo['nome']}, {fo['ex']}", 2), ("Tipo e moeda", "EXPORTAÇÃO, DÓLAR (US$)", 3), ("Armazém de saída", "09 - DES", 1), ("TES", "575", 1), ("Volume", "CAIXA", 1)])
    f.titulo("Pedidos"); r0 = f.r + 1          # antes das fórmulas: cada uma aponta para a própria linha
    a, z = 8, 7 + len(its); faixa = lambda c: f"Itens!${c}${a}:${c}${z}"; lin = []; vistas = set(); d = l.get("dolar") or {}
    for p in range(1, len(l["pedidos"]) + 1):
        x = [i for i in its if i["pedido"] == p]; cx = _caixa_do(l, p - 1); cont = 0 if cx in vistas else l["contencao"]; vistas.add(cx); r = r0 + p - 1; val = round(sum(i["valor"] * i["qtd"] for i in x), 2)
        sp = lambda c, mais="": f"=SUMPRODUCT(({faixa('B')}=B{r})*{faixa('F')}*{faixa(c)}){mais}"
        lin.append([p, None, (f"=SUMIF({faixa('B')},B{r},{faixa('F')})", sum(i["qtd"] for i in x)), (sp("G"), round(sum(i["liq"] * i["qtd"] for i in x), 3)), (sp("H", f"+{cont:g}" if cont else ""), round(sum(i["bruto"] * i["qtd"] for i in x) + cont, 3)),
                    (sp("I"), val), (f"=G{r}/{LIMITE}", round(val / LIMITE, 4)), f"{cx}, {_med(l['caixas'][cx - 1])}", None])
    a1, z1, _t = f.tabela([("Pedido", "m", {"b": 1}), ("Nº do pedido", "e", AZUL), ("Itens", "d", {"fmt": "0"}), ("Peso líquido", "d", {"fmt": KG}), ("Peso bruto", "d", {"fmt": KG}), ("Valor (US$)", "d", {"fmt": USD}), ("Do limite de US$ 1.000", "d", {"fmt": "0%"}), ("Caixa (cm)", "e"), ("Nota fiscal", "e", AZUL)],
                          lin, ["Total", None, "SUM", "SUM", "SUM", "SUM", None, None, None])
    ref = f"H{a1}:H{z1}"; f.ws.conditional_formatting.add(ref, FormulaRule(formula=[f"$H{a1}>1"], fill=fill(ERRO_BG), font=Font(name=FONTE, color=ERRO_TX, bold=True), stopIfTrue=True))
    f.ws.conditional_formatting.add(ref, DataBarRule(start_type="num", start_value=0, end_type="num", end_value=1, color=CEU))
    f.nota(f"Azul: para preencher. Peso bruto com {_br(l['contencao'])} kg de contenção por caixa.")
    if d.get("venda"): f.nota(f"Dólar de {d['data'][8:10]}/{d['data'][5:7]}/{d['data'][:4]}: R$ {_br(d['venda'], 4)} (Banco Central, venda).")
    f.fim()
    f = Folha(wb, "Itens", [9, 16, 31, 40, 8, 13, 13, 14, 14], "Itens para lançar", sub); _tab_itens(f, its, l); f.fim("A8")
    return _salvar(wb, pasta, nomes(l)["pedido"])

def samples(l, pasta):
    wb = _livro(); fo = l["forn"]; its = _itens(l); cxs = _caixas(l, its); n = fo["nome"]; quando = f"{MONTH[l['mes'] - 1].title()} {l['ano']}" + (f", part {ROMANO[l['parte'] - 1]}" if (l.get("parte") or 1) > 1 else "")
    f = Folha(wb, "Samples", [14, 15, 34, 18, 15, 13, 14, 19, 16, 16], f"Samples to {n}", f"{quando}, {_rev(l)}", escuro=True)
    codes = {i["code"] for i in its}; lin, fraca, prin = [], set(), []; troca = str.maketrans("RL", "LR")
    for i in its:
        prin.append(len(lin)); lado = i["lado_en"] or ""
        lin.append([i["code"], lado, _sem_acento(i["apl"]), i.get("amostra") or "", lado, round(i["valor"] * i["qtd"], 2), None, None, None, None])
        if i.get("par") and i["par"] not in codes: fraca.add(len(lin)); lin.append([i["par"], re.sub(r"\b[RL]H\b", lambda m: m.group().translate(troca), lado), "other side", None, None, None, None, None, None, None])
    r0 = f.r + 5; cel = [f"J{r0 + p}" for p in prin]; tot = sum(i["qtd"] for i in its)
    f.dados([("From", PERFECT["nome"], 3), ("To", ", ".join(x for x in (n, fo["contato_en"]) if x), 2), ("Shipment", f"Air, {len(cxs)} package{'s' if len(cxs) > 1 else ''}, {sum(c[4] for c in cxs):.2f} kg gross", 3), ("Quoted so far", (f'=COUNT({",".join(cel)})&" of {len(prin)}"', f"0 of {len(prin)}"), 2, {"tam": 16})], 2)
    f.titulo("Please fill in the yellow columns and send us your drawing for each item")
    a, z, _t = f.tabela([("PERFECT no.", "e", {"b": 1}), ("Side", "e"), ("Application", "e"), ("Sample code", "e"), ("Sample side", "e"), ("Value (US$)", "d", {"fmt": USD}), (f"{n} no.", "e", AMARELO), ("In your catalogue?", "m", AMARELO), ("FOB price (US$)", "d", {**AMARELO, "fmt": USD}), ("Drawing sent on", "m", {**AMARELO, "fmt": "yyyy-mm-dd"})],
                        lin, ["Total", None, f"{tot} sample{'s' if tot > 1 else ''}", None, None, "SUM", None, None, None, None], fraca)
    dv = DataValidation(type="list", formula1='"yes,no"', allow_blank=True); f.ws.add_data_validation(dv); dv.add(f"I{a}:I{z}"); f.fim(f"C{a}")
    f = Folha(wb, "Packages", [9, 20, 11, 14, 14, 15, 70], "Packages", f"{n}, {quando}", escuro=True)
    f.tabela([("Box", "m", {"b": 1}), ("Size (cm)", "e"), ("Samples", "d", {"fmt": "0"}), ("Net weight", "d", {"fmt": KG}), ("Gross weight", "d", {"fmt": KG}), ("Value (US$)", "d", {"fmt": USD}), ("Contents", "e")],
             [[k, _med(cx, True), sum(i["qtd"] for i in x), li, br, va, ", ".join(i["code"] for i in x)] for k, cx, x, li, br, va in cxs], ["Total", None, "SUM", "SUM", "SUM", "SUM", None]); f.fim()
    return _salvar(wb, pasta, nomes(l)["samples"])

def _livro(): wb = Workbook(); wb.remove(wb.active); wb.calc = {}; return wb

def _salvar(wb, pasta, nome):
    """Grava e põe em cada fórmula o resultado já calculado (o openpyxl não calcula)."""
    os.makedirs(pasta, exist_ok=True); cam = os.path.join(pasta, nome); tmp = cam + ".tmp"; wb.save(tmp); folhas = {f"xl/worksheets/sheet{n + 1}.xml": wb.calc[ws.title] for n, ws in enumerate(wb.worksheets)}
    def valor(v, m):
        t = isinstance(v, str); return f'<c r="{m[1]}"{re.sub(chr(32) + "t=.str.", "", m[2])}{" t=" + chr(34) + "str" + chr(34) if t else ""}><f>{m[3]}</f><v>{v}</v></c>'
    try:
        with zipfile.ZipFile(tmp) as a, zipfile.ZipFile(cam, "w", zipfile.ZIP_DEFLATED) as b:
            for i in a.infolist():
                d = a.read(i.filename)
                if folhas.get(i.filename): cs = folhas[i.filename]; d = re.sub(r'<c r="([A-Z]+\d+)"([^>]*)><f>(.*?)</f><v\s*(?:/>|></v>)</c>', lambda m: valor(cs[m[1]], m) if m[1] in cs else m[0], d.decode("utf-8")).encode("utf-8")
                b.writestr(i, d)
    finally: os.remove(tmp)
    return cam

def gerar(l, pasta):
    """Grava as 3 planilhas na pasta e devolve os caminhos {envio, pedido, samples}."""
    return {"envio": envio(l, pasta), "pedido": pedido(l, pasta), "samples": samples(l, pasta)}
