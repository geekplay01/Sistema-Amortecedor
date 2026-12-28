"""Update 29 · Q1: o ano final da aplicação nunca fica vazio.
O servidor (ANO_FINAL) prevalece. Quando ele vem vazio, ou antes do ano inicial (`valido`), vale o ano pesquisado na internet e aprovado pelo usuário
(update 44: `anos_pesquisados.json`, marca + veículo + ano inicial exatos, com o link da fonte; fim vazio = ainda em produção).
Sem pesquisa, a Fraga (`fraga_veiculos`) decide pelo mesmo veículo (marca + veículo, início ±2 anos):
inativo → fim de fabricação da Fraga; ainda ativo → ano corrente («em produção»); sem casamento → ano corrente («sem ano final no servidor nem na Fraga»).
A origem fica em `year_note` (NULL = servidor) e é refeita a cada sincronização, carga da Fraga e abertura do app."""
import datetime, json, os          # notas: pesquisa <link> · pesquisa_producao <link> · fraga · producao · sem_fim (texto da dica em core.js, PSD.yrH)

PESQUISA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "anos_pesquisados.json")


def _n(s): return " ".join(str(s or "").upper().split())


def _fraga(c):
    idx = {}
    try:
        for mk, vh, ini, fim, st in c.execute("SELECT marca, veiculo, inicio, fim, status FROM fraga_veiculos"):
            try: yi = int(str(ini)[:4])
            except (TypeError, ValueError): continue
            try: yf = int(str(fim)[:4])
            except (TypeError, ValueError): yf = None
            idx.setdefault((_n(mk), _n(vh)), []).append((yi, yf, _n(st) == "ATIVO"))
    except Exception: pass          # banco sem a tabela da Fraga: tudo vira «sem ano final»
    return idx


def pesquisados():
    """{(marca, veículo, ano inicial): {fim ou None, antes, motivo, fonte}}: os anos aprovados."""
    try:
        with open(PESQUISA, encoding="utf-8") as fh: return {(_n(x["marca"]), _n(x["veiculo"]), x["ini"]): x for x in json.load(fh)}
    except FileNotFoundError: return {}


def _pesquisa(): return {k: (x["fim"], x["fonte"]) for k, x in pesquisados().items()}


def valido(ini, fim_):
    """O ano final do servidor ou da planilha; antes do inicial, é erro de digitação e conta como vazio."""
    return None if ini and fim_ and fim_ < ini else fim_


def fim(idx, make, model, year_from, ano=None, pesq=None):
    """(ano final, nota) para uma aplicação sem ano final no servidor."""
    ano = ano or datetime.date.today().year
    p = (pesq or {}).get((_n(make), _n(model), year_from))
    if p: return (p[0], f"pesquisa {p[1]}") if p[0] else (ano, f"pesquisa_producao {p[1]}")
    hits = [h for h in idx.get((_n(make), _n(model)), []) if year_from and abs(h[0] - year_from) <= 2]
    if any(h[2] for h in hits): return ano, "producao"
    fins = [h[1] for h in hits if h[1]]
    if fins: return max(max(fins), year_from), "fraga"
    return max(ano, year_from or ano), "sem_fim"


def preencher(c):
    """Preenche `year_to` (e `year_note`) em applications e rd_projects. Linhas já derivadas são refeitas (a Fraga ou o ano podem ter mudado)."""
    idx, pesq, n = _fraga(c), _pesquisa(), 0
    for tbl, mod in (("applications", "model"), ("rd_projects", "vehicle")):
        cols = {r[1] for r in c.execute(f"PRAGMA table_info({tbl})")}
        if "year_note" not in cols or "year_to" not in cols: continue
        rows = c.execute(f"SELECT id, make, {mod}, year_from FROM {tbl} WHERE year_from IS NOT NULL AND (year_to IS NULL OR year_to<year_from OR year_note IS NOT NULL)").fetchall()
        upd = [(*fim(idx, mk, md, yf, pesq=pesq), i) for i, mk, md, yf in rows]
        c.executemany(f"UPDATE {tbl} SET year_to=?, year_note=? WHERE id=?", upd); n += len(upd)
    return n
