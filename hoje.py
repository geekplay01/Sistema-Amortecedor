"""Tela «Hoje» (update 50; antigo Dashboard): o que espera em cada etapa (fila) e o que está sem andamento há 7 dias ou mais (parados).
Só junta o que as telas já calculam, com o mesmo número que abre a tela do link; nada é gravado aqui."""
import datetime
import envios, eco, ipi, validacao
from queries import q, q1

PARADO = 7          # dias sem andamento para entrar na lista
LIMITE = 30          # acima disso a barra fica vermelha

def _hoje(): return datetime.date.today()          # os testes trocam a data
def _dias(d, hoje): return (hoje - datetime.date.fromisoformat(d[:10])).days if d else 0

def resumo(stats):
    """{fila, parados, limite}. `stats` = database.stats() (compra e lote usam o mesmo número do menu)."""
    hoje = _hoje(); A = envios.acompanhamento(hoje.year, foto=False); V = validacao.listagem({}, com_familias=False); itens = eco.itens_alterados()["linhas"]
    ipi_k = ipi.tela({})["kpi"]; atr = [l for l in A["linhas"] if l["atrasado"]]; indo = [l["chegou"] for l in A["linhas"] if l["chegou"][:10] > hoje.isoformat()]
    ecos = {}
    for x in itens: ecos.setdefault(x["eco"], []).append(x)          # uma linha por ECO, não por item
    fila = {"compra": {"n": stats["pend_compras"], "cotacao": q1("SELECT COUNT(*) n FROM sample_orders WHERE stage='cotacao' AND archived_at IS NULL")["n"]},
            "lote": {"n": stats["ship_pendente"], "na_compra": len(envios.aguardando()), "a_caminho": len(indo), "chega": min(indo, default=None)},
            "cobrar": {"n": len(atr), "fob": sum(1 for l in atr if l["situacao"] == "fob"), "desenho": sum(1 for l in atr if l["situacao"] == "desenho"), "metas": A["metas"]},
            "validar": {k: V["counts"][c] for k, c in (("n", "pendentes"), ("andamento", "andamento"), ("reprovada", "reprovada"))},
            "ipi": {"n": ipi_k["aprovadores"], "total": ipi_k["aprovacao"]}, "eco": _ecos()}
    P = []
    def add(etapa, code, falta, quem, desde, acao, href, mais=0):
        d = _dias(desde, hoje)
        if d >= PARADO: P.append({"etapa": etapa, "code": code, "mais": mais, "falta": falta, "quem": quem or "", "desde": desde[:10], "dias": d, "acao": acao, "href": href})
    for l in atr: add("envio", l["code"], "Falta o FOB" if l["situacao"] == "fob" else "Falta o desenho", l["fornecedor"], l["chegou"], "Cobrar", f"/envio?vista=acomp&aq={l['code']}")
    for v in V["rows"]:
        if v["status"] == "andamento": add("validacao", v["code"], f"Em andamento na Rev.{v['revisao']:02d}", v["supplier"], v["updated_at"], "Continuar", f"/validacao?v={v['id']}")
        elif v["status"] == "reprovada": add("validacao", v["code"], f"Reprovada na Rev.{v['revisao']:02d}", v["supplier"], v["concluida_em"] or v["updated_at"], "Nova revisão", f"/validacao?v={v['id']}")
    for i, xs in ecos.items():
        x = xs[0]; n = f"ECO {x['numero']}" if x["numero"] else "ECO sem número"
        if x["situacao"] == "rascunho": add("eco", x["code"], n + " em rascunho", x["fornecedor"], x["data"], "Terminar", f"/eco?aba=f101&e={i}", len(xs) - 1)
        elif x["situacao"] == "aguardando": add("eco", x["code"], n + " sem e-mail marcado", x["fornecedor"], x["data"], "Marcar envio", f"/eco?aba=f101&e={i}", len(xs) - 1)
    P.sort(key=lambda p: (-p["dias"], p["code"]))
    return {"fila": fila, "parados": P, "limite": LIMITE}

def _ecos():
    """Contadas na tabela, com ou sem item (o rascunho sem item também espera)."""
    import json
    S = [eco.situacao(r["status"], json.loads(r["dados"] or "{}")) for r in q("SELECT status, dados FROM ecos")]
    return {"n": S.count("rascunho"), "sem_email": S.count("aguardando")}
