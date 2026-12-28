"""Padrão único das planilhas Excel (update 25 · Q7). Toda exportação do app passa por aqui, menos o F-008 da Validação (formulário oficial).

Uma aba de dados tem: faixa de título azul-marinho com o logo (update 44; nome da tela, gerado em, por quem, filtros e nº de linhas), a linha fina com as
cores da marca, uma linha opcional de grupos de colunas em cores suaves, o cabeçalho azul do app com texto branco, a situação em cor de selo, linhas zebradas, códigos PERFECT em negrito marinho, formatos pelo nome da coluna
(US$/R$ com centavos, IPI com uma casa, kg com três, datas dd/mm/aaaa, milhar com ponto), largura pelo conteúdo até um limite, cabeçalho (e as
primeiras colunas, se pedido) congelado, filtro em todas as colunas e impressão em paisagem cabendo na largura, com o título repetido em cada página.
`faixa=None` deixa o cabeçalho na linha 1 (planilhas de IPI que vão para a Prexx: só o estilo muda, Q8)."""
import os, re, datetime
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

COBALTO = "2F4A8C"          # azul das etiquetas de código do app
MARINHO, CAB, ZEBRA, LINHA, APOIO = "202D56", "E8EDF6", "F6F8FC", "DDE3EC", "C9D3EA"
FONTE = "Segoe UI"
FAIXAS = ("64C4E9", "E72B3B", "F6A019")          # as cores do logo na linha fina embaixo da faixa (a quarta, o azul-marinho, é a própria faixa)
LOGO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static", "img", "logo-planilha.png")
# situação em cor de selo, como no app (texto, fundo)
TOM = {("047857", "DFF5EA"): ("aprovada", "aprovado", "approved", "ok", "gerado", "vigente", "enviada", "concluída", "retorno completo"),
       ("B3162A", "FDE5E7"): ("reprovada", "reprovado", "disapproved", "ruptura", "rejeitada"),
       ("8A5200", "FFF1D6"): ("em andamento", "rascunho", "risco", "incompleto", "sem pedido", "aguardando fob", "aguardando desenho", "aguardando o doug"),
       ("1D4FA8", "E3EDFB"): ("em cotação", "excesso")}
TOM = {v: cor for cor, vs in TOM.items() for v in vs}
_SIT = re.compile(r"^(situaç|status|resultado)", re.I)
GRUPO = {"Identificação": "E8EDF6", "Fiscal": "FCEBD9", "Medidas": "E2F2E7", "Embalagem": "EFE9FA", "Aplicações": "DDF0F8", "Cross": "FBE4E9", "Comercial": "FFF4CC"}

_f = lambda **k: Font(name=FONTE, size=k.pop("size", 10), **k)
_fill = lambda c: PatternFill("solid", fgColor=c)
_DATA = re.compile(r"^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$")
_ID = re.compile(r"(c[óo]digo|^cód|ean|ncm|pedido|nº|^#$|pos\.|^ano|ano |sc$|^nf$|lote|^id$|validação|ensaio)", re.I)

def _tipo(h):
    """Formato da coluna pelo nome do cabeçalho."""
    t = h.lower()
    if "ipi" in t and "sugest" not in t and "regra" not in t and "assinatura" not in t and "pedido" not in t: return "ipi"
    if "us$" in t or "r$" in t or ("valor" in t and t != "com valor") or t.startswith("fob") or "preço" in t: return "moeda"
    if "(kg)" in t or "peso" in t: return "kg"
    if "%" in t or "índice" in t: return "pct"
    if _ID.search(h): return "id"
    return ""

def _data(v):
    if isinstance(v, str) and _DATA.match(v.strip()):
        s = v.strip().replace("T", " ")
        try: return datetime.datetime.fromisoformat(s) if len(s) > 10 else datetime.date.fromisoformat(s)
        except ValueError: return v
    return v

def _larg(ws, j): return ws.column_dimensions[get_column_letter(j)].width or 13

def _faixa(ws, n, titulo, sub):
    """Linhas 1–2: faixa azul-marinho com o logo à esquerda e o título ao lado (recuo da célula, que não acompanha o zoom da impressão: 24 passa do logo em
    100%); linha 3: a linha fina com as cores do logo. Chame depois de acertar as larguras: tabela estreita ganha colunas de faixa até caber o texto."""
    m = max(n, 6)
    while sum(_larg(ws, j + 1) for j in range(m)) < 105: m += 1
    ult = get_column_letter(m)
    ws.merge_cells(f"A1:{ult}1"); ws.merge_cells(f"A2:{ult}2")
    ws["A1"] = titulo; ws["A2"] = sub
    for r, (fn, h, v) in ((1, (_f(size=15, bold=True, color="FFFFFF"), 29, "bottom")), (2, (_f(size=9, color=APOIO), 23, "top"))):
        ws.row_dimensions[r].height = h
        for c in ws[r][:m]: c.fill = _fill(MARINHO)
        ws.cell(r, 1).font = fn; ws.cell(r, 1).alignment = Alignment(vertical=v, indent=24)
    ws.row_dimensions[3].height = 4
    im = XLImage(LOGO); im.width, im.height = 190, 38
    from openpyxl.drawing.spreadsheet_drawing import AbsoluteAnchor
    from openpyxl.drawing.xdr import XDRPoint2D, XDRPositiveSize2D
    im.anchor = AbsoluteAnchor(pos=XDRPoint2D(12 * 9525, 15 * 9525), ext=XDRPositiveSize2D(190 * 9525, 38 * 9525)); ws.add_image(im)
    ac, tot = 0, min(170, sum(_larg(ws, j + 1) for j in range(m)))          # muda de cor pela largura que aparece na tela (≈ 170 caracteres), não pelo nº de colunas
    for j in range(m): ws.cell(3, j + 1).fill = _fill(FAIXAS[min(int(ac * 3 / tot), 2)]); ac += _larg(ws, j + 1)

def folha(wb, nome, cab, linhas, faixa=None, grupos=None, congela=0):
    """Cria a aba `nome` com o cabeçalho `cab` e as `linhas`.
    faixa=(título, subtítulo) põe a faixa azul-marinho no topo; None deixa o cabeçalho na linha 1.
    grupos=[(rótulo, nº de colunas), ...] põe a linha de grupos acima do cabeçalho (cores de GRUPO).
    congela=n mantém as n primeiras colunas visíveis ao rolar para a direita."""
    ws = wb.create_sheet(nome[:31]); n = len(cab); ws.sheet_view.showGridLines = False
    r0 = 1
    if faixa: r0 = 4
    if grupos:
        c = 1
        for rot, k in grupos:
            if k > 1: ws.merge_cells(start_row=r0, start_column=c, end_row=r0, end_column=c + k - 1)
            cel = ws.cell(r0, c, rot); cel.font = _f(size=9, bold=True, color=MARINHO); cel.alignment = Alignment(horizontal="left", vertical="center", indent=1)
            for j in range(c, c + k):
                x = ws.cell(r0, j); x.fill = _fill(GRUPO.get(rot, CAB)); x.border = Border(left=Side("thin", "FFFFFF") if j == c else None)
            c += k
        ws.row_dimensions[r0].height = 18; r0 += 1
    hr = r0; tipos = [_tipo(h) for h in cab]
    fim = Border(bottom=Side("medium", MARINHO)); fina = Border(bottom=Side("thin", LINHA))
    for j, h in enumerate(cab, 1):
        x = ws.cell(hr, j, h); x.font = _f(bold=True, color="FFFFFF" if faixa else MARINHO); x.fill = _fill(COBALTO if faixa else CAB); x.border = fim if not faixa else Border(right=Side("thin", "4A66A8"))
        x.alignment = Alignment(vertical="center", wrap_text=True, horizontal="center" if tipos[j - 1] == "ipi" else None)
    cod = [j for j, h in enumerate(cab) if h in ("Código PERFECT", "Código", "Nosso código")]
    larg = [max(len(w) for w in str(h).split()) + (5 if faixa else 3) for h in cab]
    sit = [bool(_SIT.search(h)) for h in cab]; data_col = [False] * n; num = [False] * n; quebra = [False] * n
    fz = _fill(ZEBRA); fonte, fcod = _f(), _f(bold=True, color=MARINHO)
    for i, lin in enumerate(linhas):
        r = hr + 1 + i; altura = 1
        for j in range(n):
            v = lin[j] if j < len(lin) else None
            v = None if v == "" else _data(v)
            x = ws.cell(r, j + 1, v); x.font = fcod if j in cod else fonte; x.border = fina
            if x.data_type == "f": x.data_type = "s"          # texto digitado que começa com «=» não vira fórmula
            if i % 2: x.fill = fz
            t = tipos[j]
            if isinstance(v, (datetime.date, datetime.datetime)):
                data_col[j] = True; x.number_format = "dd/mm/yyyy hh:mm" if isinstance(v, datetime.datetime) else "dd/mm/yyyy"
                x.alignment = Alignment(horizontal="center", vertical="top")
            elif isinstance(v, (int, float)) and not isinstance(v, bool):
                x.number_format = {"moeda": "#,##0.00", "ipi": "0.0", "kg": "0.000", "pct": "0.0"}.get(t) or ("0" if t == "id" else "#,##0" if float(v).is_integer() else "#,##0.##")
                meio = t in ("ipi", "id") or cab[j].startswith("Ano"); num[j] = True; x.alignment = Alignment(horizontal=("center" if meio else "right") if faixa or t == "ipi" or cab[j].startswith("Ano") else None, vertical="top", indent=1 if faixa and not meio else 0)
            else:
                s = "" if v is None else str(v); ls = s.split("\n")
                if len(s) > 30 and s.startswith("http"): x.alignment = Alignment(horizontal="fill", vertical="top"); larg[j] = max(larg[j], 42); continue          # link: uma linha, cortado na borda da coluna
                if len(ls) > 1: quebra[j] = True; altura = max(altura, min(len(ls), 12))
                x.alignment = Alignment(vertical="top", wrap_text=len(ls) > 1 or len(s) > 60)
                if len(s) > 60: altura = max(altura, min(-(-len(s) // 58), 4))
            tom = TOM.get(v.strip().lower()) if faixa and sit[j] and isinstance(v, str) else None
            if tom: x.font = _f(bold=True, color=tom[0]); x.fill = _fill(tom[1]); x.alignment = Alignment(horizontal="center", vertical="top")
            if i < 1500:
                w = max((len(p) for p in str(v).split("\n")), default=0) if v is not None else 0
                if data_col[j]: w = 16 if isinstance(v, datetime.datetime) else 11
                elif isinstance(v, float) or (t == "moeda" and num[j]): w = len(f"{v:,.2f}" if isinstance(v, (int, float)) else str(v)) + (2 if faixa else 0)          # o recuo da célula: sem a folga, 1.049,37 saía «####»
                larg[j] = max(larg[j], min(w + 2, 52))
        if altura > 1: ws.row_dimensions[r].height = (16 if faixa else 14) * altura + 2
    for j in range(n): ws.column_dimensions[get_column_letter(j + 1)].width = max(12 if j in cod else 8, min(larg[j] + (2 if j in cod else 0), 52))
    if faixa:
        _faixa(ws, n, *faixa)
        for j in range(n):          # o título da coluna acompanha os números, as datas e as situações
            meio = sit[j] or data_col[j] or tipos[j] in ("id", "ipi")
            if meio or num[j]: ws.cell(hr, j + 1).alignment = Alignment(vertical="center", wrap_text=True, horizontal="center" if meio and (num[j] or not tipos[j]) else "right" if num[j] else None, indent=1 if num[j] and not meio else 0)
        ws.sheet_format.defaultRowHeight = 17; ws.sheet_format.customHeight = True
    linhas_cab = max(-(-len(str(h)) // max(larg[j] - 2, 1)) for j, h in enumerate(cab)) if cab else 1
    ws.row_dimensions[hr].height = 15 * min(linhas_cab, 3) + 8
    ws.freeze_panes = ws.cell(hr + 1, congela + 1)
    if linhas: ws.auto_filter.ref = f"A{hr}:{get_column_letter(n)}{hr + len(linhas)}"
    ws.page_setup.orientation = "landscape"; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.print_title_rows = f"1:{hr}"
    ws.page_margins.left = ws.page_margins.right = 0.4; ws.page_margins.top = ws.page_margins.bottom = 0.5
    ws.oddFooter.left.text = nome; ws.oddFooter.right.text = "Página &P de &N"
    ws.oddFooter.left.size = ws.oddFooter.right.size = 8
    ws.sheet_properties.tabColor = FAIXAS[(len(wb.sheetnames) - 1) % 3] if faixa else MARINHO
    return ws

def filtros(wb, titulo, pares, sub=None):
    """Aba «Filtros aplicados» no mesmo padrão: faixa de título e a lista Campo / Valor."""
    ws = folha(wb, "Filtros aplicados", ["Campo", "Valor"], [[k, v if v not in (None, "") else "—"] for k, v in pares], faixa=(titulo, sub or "O que estava escolhido na tela quando a planilha foi gerada."))
    ws.column_dimensions["A"].width = 26; ws.column_dimensions["B"].width = 80; ws.auto_filter.ref = None
    for c in ws["A"][4:]: c.font = _f(bold=True, color=MARINHO)
    ws.sheet_properties.tabColor = "8A93A8"
    return ws

def subtitulo(usuario, filtros_txt, n):
    agora = datetime.datetime.now()
    quem = f" por {usuario}" if usuario else ""
    return f"Gerado em {agora:%d/%m/%Y} às {agora:%H:%M}{quem}.  Filtros: {filtros_txt or 'nenhum'}.  {n:,} linha{'s' if n != 1 else ''}.".replace(",", ".")
