"""Leitura das planilhas no padrão do update 25 (xlsx_estilo): a faixa de título (e a linha de grupos) fica acima do cabeçalho.
A linha do cabeçalho é a de cima do painel congelado; sem painel, a 1."""
import re

def cab(ws):
    fp = ws.freeze_panes
    return int(re.sub(r"\D", "", fp)) - 1 if fp else 1

def head(ws): return [c.value for c in ws[cab(ws)]]
def n(ws): return ws.max_row - cab(ws)
def linhas(ws): return [[c.value for c in r] for r in ws.iter_rows(min_row=cab(ws) + 1)]
def dicts(ws): h = head(ws); return [dict(zip(h, r)) for r in linhas(ws)]
