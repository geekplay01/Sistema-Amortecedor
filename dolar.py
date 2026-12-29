"""Update 49: dólar do dia (PTAX de venda, Banco Central) para passar o preço da Compra de reais para dólar no lote de envio.
Uma consulta por dia; em dia sem cotação vale o último dia útil. Sem internet: a última cotação guardada."""
import json, datetime, urllib.request
import rules

URL = ("https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@i,dataFinalCotacao=@f)?@i='{i:%m-%d-%Y}'&@f='{f:%m-%d-%Y}'"
       "&$top=1&$orderby=dataHoraCotacao%20desc&$format=json&$select=cotacaoVenda,dataHoraCotacao")

def _buscar(hoje):
    with urllib.request.urlopen(URL.format(i=hoje - datetime.timedelta(12), f=hoje), timeout=8) as r: v = json.load(r)["value"]
    return {"venda": round(float(v[0]["cotacaoVenda"]), 4), "data": v[0]["dataHoraCotacao"][:10]} if v else None

def do_dia(hoje=None):
    """{"venda": 5.6691, "data": "2026-12-28"} ou None (nunca houve consulta que desse certo)."""
    hoje = hoje or datetime.date.today()
    try: g = json.loads(rules._setting("dolar_ptax") or "null")
    except ValueError: g = None
    if not g or g.get("lido") != hoje.isoformat():
        try: n = _buscar(hoje)
        except (OSError, ValueError, KeyError): n = None
        if n: g = {**n, "lido": hoje.isoformat()}; rules.set_setting("dolar_ptax", json.dumps(g))
    return {"venda": g["venda"], "data": g["data"]} if g else None
