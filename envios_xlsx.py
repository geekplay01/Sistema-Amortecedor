"""Update 32: as 3 planilhas do lote de envio de amostra, com o logo e as faixas da marca (maquete aprovada em 11/12/2026).
ENVIO (cotar o frete aéreo), PEDIDO (lançar o pedido de exportação: azul-claro = preencher na PERFECT) e SAMPLES (inglês, para o fornecedor:
amarelo = ele preenche «<FORN> NO» e «FOB PRICE»). O aviso do limite de US$ 1.000 de cada pedido é fórmula: muda se editarem o valor no Excel.
Entrada: o lote montado por envios._lote_xlsx() (pedidos = listas de itens, caixas, fornecedor do cadastro, parte, rev)."""
import os
from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.properties import PageSetupProperties

MAR, CEU, VERM, LAR = "202D56", "64C4E9", "E72B3B", "F6A019"
TX, MUT, LINHA, CAB, SUAVE, ENTRA, ENTRA_TX, FORN, FORN_TX = "1B2238", "5A6378", "DDE3EC", "E8EDF6", "F6F8FC", "F3F7FF", "2F4A8C", "FFF4CC", "8A5200"
OK_TX, ERRO_BG, ERRO_TX = "047857", "FDE5E7", "C81E2D"
FONTE = "Segoe UI"
COLS = 11                      # B..L = área útil; A é margem
MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
MONTH = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"]
ROMANO = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
PERFECT = {"nome": "PERFECT BRASIL INDUSTRIA, COMERCIO E IMPORTAÇÃO DE PECAS AUTOMOTIVAS LTDA",
           "end": "Avenida General Motors, 777, Taboão, 08772-710, Mogi das Cruzes, SP, Brasil", "tel": "+55 11 2176 9000", "cnpj": "07.169.450/0001-51"}
USD, KG = '"US$" #,##0.00', '0.00 "kg"'
LOGO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static", "img", "logo-perfect.png")

fn = lambda size=10, **k: Font(name=FONTE, size=size, color=k.pop("color", TX), **k)
fill = lambda c: PatternFill("solid", fgColor=c)
fino = Side(style="thin", color=LINHA); forte = Side(style="medium", color=MAR)
ESQ = Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1)
DIR = Alignment(horizontal="right", vertical="center", indent=1)
MEIO = Alignment(horizontal="center", vertical="center", wrap_text=True)

def _cel(ws, ref, v=None, font=None, bg=None, al=None, fmt=None):
    c = ws[ref]
    if v is not None: c.value = v
    if font: c.font = font
    if bg: c.fill = fill(bg)
    if al: c.alignment = al
    if fmt: c.number_format = fmt
    return c

def _une(ws, r, c1, c2, v=None, **k):
    if c2 > c1: ws.merge_cells(start_row=r, start_column=c1, end_row=r, end_column=c2)
    return _cel(ws, f"{L(c1)}{r}", v, **k)

class Folha:
    """Uma aba com o cabeçalho da marca e blocos empilhados; `self.r` é a próxima linha livre."""
    def __init__(self, wb, nome, larguras):
        self.ws = ws = wb.active
        ws.title = nome; ws.sheet_view.showGridLines = False; ws.sheet_view.zoomScale = 90
        ws.column_dimensions["A"].width = 2.5
        for i, w in enumerate(larguras): ws.column_dimensions[L(i + 2)].width = w
        ws.column_dimensions[L(COLS + 2)].width = 2.5
        self.r = 1
        ws.page_setup.orientation = "landscape"; ws.page_setup.paperSize = ws.PAPERSIZE_A4
        ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True); ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
        ws.page_margins.left = ws.page_margins.right = 0.4; ws.page_margins.top = ws.page_margins.bottom = 0.5
        ws.sheet_properties.tabColor = MAR

    def topo(self, titulo, sub, lote, rev):
        ws = self.ws
        ws.row_dimensions[1].height = 10; ws.row_dimensions[2].height = 30; ws.row_dimensions[3].height = 20
        if os.path.exists(LOGO):
            im = XLImage(LOGO); h = 34; im.width, im.height = round(965 * h / 101), h; ws.add_image(im, "B2")
        _une(ws, 2, 7, COLS + 1, titulo, font=fn(20, bold=True, color=MAR), al=Alignment(horizontal="right", vertical="bottom"))
        _une(ws, 3, 7, COLS + 1, sub, font=fn(10, color=MUT), al=Alignment(horizontal="right", vertical="top"))
        ws.row_dimensions[4].height = 6
        for i, c in enumerate(([MAR] * 5 + [VERM] * 2 + [LAR] * 2 + [CEU] * 2)[:COLS]): ws.cell(4, i + 2).fill = fill(c)          # as 4 faixas do logo
        ws.row_dimensions[5].height = 8; ws.row_dimensions[6].height = 24
        _une(ws, 6, 2, 8, lote, font=fn(13, bold=True, color=MAR), al=Alignment(vertical="center"))
        _une(ws, 6, 9, COLS + 1, rev, font=fn(9, color=MUT), al=Alignment(horizontal="right", vertical="center"))
        self.r = 8

    def titulo(self, t, direita=None):
        ws, r = self.ws, self.r
        ws.row_dimensions[r].height = 22
        _une(ws, r, 2, 7, t, font=fn(12, bold=True, color=MAR), al=Alignment(vertical="bottom"))
        if direita: _une(ws, r, 8, COLS + 1, direita, font=fn(9, color=MUT), al=Alignment(horizontal="right", vertical="bottom"))
        for c in range(2, COLS + 2): ws.cell(r, c).border = Border(bottom=forte)
        self.r += 1

    def pares(self, esq, dir_=None, tit=None):
        """Dois blocos de «rótulo: valor» lado a lado (B–F e H–L)."""
        ws = self.ws
        if tit:
            r = self.r; ws.row_dimensions[r].height = 22
            for (c1, c2), t in zip(((2, 6), (8, COLS + 1)), tit):
                if not t: continue
                _une(ws, r, c1, c2, t, font=fn(11, bold=True, color=MAR), al=Alignment(vertical="bottom"))
                for c in range(c1, c2 + 1): ws.cell(r, c).border = Border(bottom=forte)
            self.r += 1
        n = max(len(esq), len(dir_ or []))
        for i in range(n):
            r = self.r + i; alto = 18
            for (c1, c2), lst in (((2, 6), esq), ((8, COLS + 1), dir_ or [])):
                if i >= len(lst): continue
                rot, val, *op = lst[i]; op = op[0] if op else {}
                _cel(ws, f"{L(c1)}{r}", rot, font=fn(9, bold=True, color=MUT), al=Alignment(vertical="top", indent=1))
                _une(ws, r, c1 + 1, c2, val, font=fn(10, bold=op.get("b", False)), al=Alignment(vertical="top", wrap_text=True), bg=op.get("bg"))
                if op.get("bg"):
                    for cc in range(c1 + 1, c2 + 1): ws.cell(r, cc).fill = fill(op["bg"])
                if val and len(str(val)) > 62: alto = max(alto, 15 * (len(str(val)) // 62 + 1))
                for cc in range(c1, c2 + 1): ws.cell(r, cc).border = Border(bottom=fino)
            ws.row_dimensions[r].height = alto
        self.r += n + 1

    def cartoes(self, itens):
        """Faixa de números: [(rótulo, valor, formato, colunas)]."""
        ws, r = self.ws, self.r
        ws.row_dimensions[r].height = 16; ws.row_dimensions[r + 1].height = 28
        c = 2
        for rot, val, fmt, k in itens:
            _une(ws, r, c, c + k - 1, rot, font=fn(9, bold=True, color=MUT), bg=SUAVE, al=Alignment(vertical="bottom", indent=1))
            _une(ws, r + 1, c, c + k - 1, val, font=fn(16, bold=True, color=MAR), bg=SUAVE, al=Alignment(horizontal="left", vertical="center", indent=1), fmt=fmt)
            for cc in range(c, c + k):
                ws.cell(r, cc).fill = fill(SUAVE); ws.cell(r + 1, cc).fill = fill(SUAVE)
                ws.cell(r, cc).border = Border(top=Side(style="medium", color=CEU)); ws.cell(r + 1, cc).border = Border(bottom=fino)
            c += k
        self.r += 3

    def tabela(self, cab, linhas, total=None, forn=(), fmts=None, alinhar=None):
        """cab = [(texto, nº de colunas)]; linhas = um valor por item de cab. total = {índice: "SUM" | texto}; forn = índices em amarelo (o fornecedor preenche)."""
        ws = self.ws; fmts = fmts or {}; alinhar = alinhar or {}
        r = self.r; ws.row_dimensions[r].height = 30
        col = 2; pos = []
        for i, (t, k) in enumerate(cab):
            bg = FORN if i in forn else CAB
            _une(ws, r, col, col + k - 1, t, font=fn(9, bold=True, color=FORN_TX if i in forn else MAR), bg=bg, al=MEIO)
            for cc in range(col, col + k): ws.cell(r, cc).fill = fill(bg); ws.cell(r, cc).border = Border(bottom=forte)
            pos.append((col, col + k - 1)); col += k
        r0 = r + 1
        for j, lin in enumerate(linhas):
            rr = r0 + j; ws.row_dimensions[rr].height = 20
            for i, v in enumerate(lin):
                c1, c2 = pos[i]
                bg = FORN if i in forn else (SUAVE if j % 2 else None)
                cor = FORN_TX if i in forn else (MAR if i == 0 else TX)
                _une(ws, rr, c1, c2, v, font=fn(10, bold=(i == 0), color=cor), bg=bg, fmt=fmts.get(i), al=alinhar.get(i, DIR if fmts.get(i) else ESQ))
                for cc in range(c1, c2 + 1):
                    if bg: ws.cell(rr, cc).fill = fill(bg)
                    ws.cell(rr, cc).border = Border(bottom=fino)
                if isinstance(v, str) and len(v) > 46 and c2 - c1 < 3: ws.row_dimensions[rr].height = 30
        rf = r0 + len(linhas)
        if total:
            ws.row_dimensions[rf].height = 22
            for i, (c1, c2) in enumerate(pos):
                t = total.get(i)
                if t == "SUM": t = f"=SUM({L(c1)}{r0}:{L(c1)}{rf - 1})"
                _une(ws, rf, c1, c2, t, font=fn(10, bold=True, color=MAR), fmt=fmts.get(i), al=DIR if fmts.get(i) else Alignment(vertical="center", indent=1))
                for cc in range(c1, c2 + 1): ws.cell(rf, cc).border = Border(top=Side(style="thin", color=MAR)); ws.cell(rf, cc).fill = fill(CAB)
            rf += 1
        self.r = rf + 1
        return {"r0": r0, "r1": r0 + len(linhas) - 1, "rt": rf - 1 if total else None, "pos": pos}

    def nota(self, t, cor=MUT, bg=None, alto=18):
        ws, r = self.ws, self.r
        _une(ws, r, 2, COLS + 1, t, font=fn(9, color=cor, bold=bg is not None), bg=bg, al=Alignment(vertical="center", wrap_text=True, indent=1 if bg else 0))
        if bg:
            for cc in range(2, COLS + 2): ws.cell(r, cc).fill = fill(bg)
        ws.row_dimensions[r].height = alto; self.r += 1

    def limite(self, ref_total, r):
        """Aviso do limite de US$ 1.000 do pedido, por fórmula."""
        ws = self.ws
        _une(ws, r, 2, COLS + 1, f'=IF({ref_total}>1000,"Passa de US$ 1.000: divida este pedido","Dentro do limite de US$ 1.000")',
             font=fn(9, bold=True, color=OK_TX), al=Alignment(horizontal="right", vertical="center"))
        ws.conditional_formatting.add(f"B{r}:{L(COLS + 1)}{r}", FormulaRule(formula=[f"{ref_total}>1000"], fill=fill(ERRO_BG), font=Font(name=FONTE, color=ERRO_TX, bold=True)))
        ws.row_dimensions[r].height = 18; self.r = r + 2

    def rodape(self, t):
        self.r += 1; self.nota(t)
        ws = self.ws
        ws.oddFooter.center.text = "Página &P de &N"; ws.oddFooter.center.size = 8
        ws.print_area = f"A1:{L(COLS + 2)}{self.r}"; ws.freeze_panes = "A7"


def cab_lote(l, ingles=False):
    mes, ano, p = l["mes"], l["ano"], l.get("parte") or 1
    if ingles: return f"Samples to {l['forn']['nome']} - {MONTH[mes - 1].title()} part {ROMANO[p - 1]} - {ano}"
    return f"{l['forn']['nome']}, {MES[mes - 1]} de {ano}" + (f", parte {p}" if p > 1 else "")

def _caixas(f, l, ingles=False):
    cab = [("Box" if ingles else "Caixa", 1), ("Orders" if ingles else "Pedidos", 2), ("Length (cm)" if ingles else "Compr. (cm)", 1), ("Width (cm)" if ingles else "Largura (cm)", 1),
           ("Height (cm)" if ingles else "Altura (cm)", 1), ("Measures (cm)" if ingles else "Medidas (cm)", 2), ("Net weight" if ingles else "Peso líq.", 2), ("Gross weight" if ingles else "Peso bruto", 2)]
    lin = []
    for i, cx in enumerate(l["caixas"]):
        its = [it for p in cx["pedidos"] for it in l["pedidos"][p - 1]]
        lin.append([i + 1, ", ".join(str(p) for p in cx["pedidos"]), cx["c"], cx["l"], cx["a"], None, sum(it["liq"] for it in its), sum(it["bruto"] for it in its) + l["contencao"]])
    t = f.tabela(cab, lin, total={0: "Total", 6: "SUM", 7: "SUM"}, fmts={2: "0.0#", 3: "0.0#", 4: "0.0#", 6: KG, 7: KG}, alinhar={0: MEIO, 1: MEIO, 5: MEIO})
    for rr in range(t["r0"], t["r1"] + 1):          # medidas agrupadas por fórmula (mudam junto se editarem uma medida)
        cs = [L(t["pos"][k][0]) for k in (2, 3, 4)]
        f.ws[f"{L(t['pos'][5][0])}{rr}"] = f'={cs[0]}{rr}&" x "&{cs[1]}{rr}&" x "&{cs[2]}{rr}'

def _totais(l):
    its = [it for p in l["pedidos"] for it in p]
    return its, sum(it["liq"] for it in its), sum(it["bruto"] for it in its) + l["contencao"] * len(l["caixas"]), sum(it["valor"] * it["qtd"] for it in its)

def _contencao(l): return f"contenção de {l['contencao']:.1f} kg por caixa no peso bruto".replace(".", ",")
def _rev(l): return f"REV.{l['rev']:02d}"
def _caixa_do(l, i): return next((k + 1 for k, cx in enumerate(l["caixas"]) if i + 1 in cx["pedidos"]), "")

def nomes(l):
    """Os 3 nomes de arquivo, no padrão da pasta (ENVIO/PEDIDO em português, SAMPLES em inglês; «EWIN» sem hífen)."""
    m, a, r = MES[l["mes"] - 1].upper(), l["forn"]["arquivo"], _rev(l)
    return {"envio": f"ENVIO DE AMOSTRA {m} - {a} - {r}.xlsx", "pedido": f"PEDIDO DE ENVIO DE AMOSTRA {m} - {a} - {r}.xlsx",
            "samples": f"SAMPLES TO {a} - {MONTH[l['mes'] - 1]} - {r}.xlsx"}

def envio(l, pasta):
    wb = Workbook(); f = Folha(wb, "Envio de amostra", [15, 25, 11, 11, 11, 8, 16, 13, 11, 12, 14])
    fo = l["forn"]; its, liq, bru, val = _totais(l)
    f.topo("ENVIO DE AMOSTRA", "Cotação de frete aéreo", cab_lote(l), f"{_rev(l)}, gerado em {l['gerado']:%d/%m/%Y}")
    f.cartoes([("Itens", len(its), "0", 2), ("Pedidos", len(l["pedidos"]), "0", 1), ("Caixas", len(l["caixas"]), "0", 2),
               ("Peso líquido", liq, KG, 2), ("Peso bruto", bru, KG, 2), ("Valor total", val, USD, 2)])
    f.pares([("Empresa", PERFECT["nome"], {"b": True}), ("Endereço", PERFECT["end"]), ("Telefone", PERFECT["tel"]), ("CNPJ", PERFECT["cnpj"])],
            [("Fornecedor", fo["nome"], {"b": True}), ("Código EX", fo["ex"]), ("Endereço", fo["end"]), ("CEP", fo["cep"]), ("Telefone", fo["tel"]), ("Contato", fo["contato"])],
            tit=("Remetente", "Destinatário"))
    f.pares([("Método de envio", "AÉREO", {"b": True}), ("Tipo de pedido", "EXPORTAÇÃO"), ("Moeda", "DÓLAR (US$)")],
            [("Armazém de saída", "09 - DES", {"b": True}), ("TES", "575", {"b": True}), ("Tipo de volume", "CAIXA")], tit=("Dados do envio", ""))
    for i, p in enumerate(l["pedidos"]):
        f.titulo(f"Pedido {i + 1}", f"{len(p)} {'item' if len(p) == 1 else 'itens'}, caixa {_caixa_do(l, i)}")
        t = f.tabela([("Código PERFECT", 1), ("Descrição", 1), ("Aplicação", 3), ("Lado", 1), ("Qtd.", 1), ("Valor unit.", 1), ("Peso líq.", 1), ("Peso bruto", 1), ("Valor total", 1)],
                     [[it["envio"], it["desc"], it["apl"], it["lado"], it["qtd"], it["valor"], it["liq"], it["bruto"], None] for it in p],
                     total={0: "Total", 4: "SUM", 6: "SUM", 7: "SUM", 8: "SUM"}, fmts={4: "0", 5: USD, 6: KG, 7: KG, 8: USD}, alinhar={3: MEIO, 4: MEIO})
        for rr in range(t["r0"], t["r1"] + 1): f.ws[f"{L(t['pos'][8][0])}{rr}"] = f"={L(t['pos'][5][0])}{rr}*{L(t['pos'][4][0])}{rr}"
        f.limite(f"{L(t['pos'][8][0])}{t['rt']}", f.r - 1)
    f.titulo("Caixas", _contencao(l)); _caixas(f, l)
    f.titulo("Informação adicional de exportação")
    f.tabela([("Código", 1), ("Description", 1), ("Inf. adicional de exportação", 9)], [[it["envio"], "SHOCK ABSORBER", it["exp"]] for it in its])
    f.rodape(f"Gerado pelo PERFECT Shock Data em {l['gerado']:%d/%m/%Y às %H:%M} por {l['por']}.")
    return _salvar(wb, pasta, nomes(l)["envio"])

def pedido(l, pasta):
    wb = Workbook(); f = Folha(wb, "Pedido", [15, 25, 11, 11, 11, 8, 16, 13, 11, 12, 14])
    fo = l["forn"]; its, liq, bru, val = _totais(l)
    f.topo("PEDIDO DE ENVIO DE AMOSTRA", "Colocação do pedido de exportação", cab_lote(l), f"{_rev(l)}, gerado em {l['gerado']:%d/%m/%Y}")
    f.cartoes([("Pedidos", len(l["pedidos"]), "0", 2), ("Itens", len(its), "0", 1), ("Caixas", len(l["caixas"]), "0", 2),
               ("Peso líquido", liq, KG, 2), ("Peso bruto", bru, KG, 2), ("Valor total", val, USD, 2)])
    f.pares([("Cliente", fo["nome"], {"b": True}), ("Código EX", fo["ex"], {"b": True}), ("Endereço", fo["end"]), ("Contato", fo["contato"])],
            [("Tipo de pedido", "EXPORTAÇÃO", {"b": True}), ("Moeda", "DÓLAR (US$)"), ("Armazém de saída", "09 - DES", {"b": True}), ("TES", "575", {"b": True}),
             ("Tipo de volume", "CAIXA")], tit=("Cliente", "Dados do pedido"))
    f.pares([(f"Nº do pedido {i + 1}", None, {"bg": ENTRA}) for i in range(len(l["pedidos"]))] + [("Data do pedido", None, {"bg": ENTRA})], tit=("Preencher ao lançar", ""))
    for i, p in enumerate(l["pedidos"]):
        f.titulo(f"Pedido {i + 1}", f"{len(p)} {'item' if len(p) == 1 else 'itens'}")
        t = f.tabela([("Código PERFECT", 1), ("Descrição", 1), ("Aplicação", 3), ("Qtd.", 1), ("Valor unit.", 1), ("Peso líq.", 1), ("Peso bruto", 1), ("Valor total", 2)],
                     [[it["envio"], it["desc"], it["apl"], it["qtd"], it["valor"], it["liq"], it["bruto"], None] for it in p],
                     total={0: "Total", 3: "SUM", 5: "SUM", 6: "SUM", 7: "SUM"}, fmts={3: "0", 4: USD, 5: KG, 6: KG, 7: USD}, alinhar={3: MEIO})
        for rr in range(t["r0"], t["r1"] + 1): f.ws[f"{L(t['pos'][7][0])}{rr}"] = f"={L(t['pos'][4][0])}{rr}*{L(t['pos'][3][0])}{rr}"
        f.limite(f"{L(t['pos'][7][0])}{t['rt']}", f.r - 1)
    f.titulo("Caixas", _contencao(l)); _caixas(f, l)
    f.rodape(f"Gerado pelo PERFECT Shock Data em {l['gerado']:%d/%m/%Y às %H:%M} por {l['por']}.")
    return _salvar(wb, pasta, nomes(l)["pedido"])

def samples(l, pasta):
    wb = Workbook(); f = Folha(wb, "Samples", [14, 13, 36, 7, 14, 13, 16, 13, 16, 9, 10])
    fo = l["forn"]; its, liq, bru, val = _totais(l); n = fo["nome"]
    f.topo("SAMPLES SHIPMENT", "Price and drawing request", cab_lote(l, True), f"{_rev(l)}, {l['gerado']:%Y-%m-%d}")
    f.cartoes([("Items", len(its), "0", 2), ("Packages", len(l["caixas"]), "0", 1), ("Net weight", liq, KG, 2), ("Gross weight", bru, KG, 2), ("Total value", val, USD, 2)])
    f.pares([("Company", PERFECT["nome"], {"b": True}), ("Address", PERFECT["end"]), ("Phone", PERFECT["tel"])],
            [("Supplier", n, {"b": True}), ("Address", fo["end"]), ("Contact", fo["contato_en"])], tit=("From", "To"))
    f.pares([("Method", "AIR SHIPPING", {"b": True})], [("Payment", "Samples and air freight as previously agreed")], tit=("Shipment", ""))
    f.nota(f"Please fill in the yellow columns ({n} NO and FOB PRICE) and send your drawing for each item.", cor=FORN_TX, bg=FORN, alto=22)
    f.r += 1
    f.titulo("Samples")
    f.tabela([("Partnumber PERFECT", 1), ("PERFECT side", 1), ("Application", 1), ("Qty", 1), ("Sample code", 1), ("Sample side", 1), ("Value (USD)", 1), (f"{n} NO", 1), ("FOB PRICE (USD)", 1)],
             [[it["cod"], it["lado_en"], it["apl"], it["qtd"], it.get("amostra") or "", it["lado_en"], it["valor"] * it["qtd"], None, None] for it in its],
             total={0: "Total", 3: "SUM", 6: "SUM"}, fmts={3: "0", 6: USD, 8: USD}, forn=(7, 8), alinhar={1: MEIO, 3: MEIO, 5: MEIO})
    f.titulo("Packages"); _caixas(f, l, True)
    f.rodape(f"Sent by PERFECT Brasil on {l['gerado']:%Y-%m-%d}.")
    return _salvar(wb, pasta, nomes(l)["samples"])

def _salvar(wb, pasta, nome):
    os.makedirs(pasta, exist_ok=True); cam = os.path.join(pasta, nome); wb.save(cam); return cam

def gerar(l, pasta):
    """Grava as 3 planilhas na pasta e devolve os caminhos {envio, pedido, samples}."""
    return {"envio": envio(l, pasta), "pedido": pedido(l, pasta), "samples": samples(l, pasta)}
