"""Update 49: o recibo da UPS («Shipment Receipt _ UPS*.pdf») lido só com a biblioteca padrão, e a API de rastreio da UPS (opcional).

ler(pdf) → {trackings, saiu_em, coleta_em, coleta_hora, kg, frete, fatura, servico}. O PDF vem do Chrome: os fluxos são descompactados e os códigos viram texto pelo ToUnicode.
A API só é usada com UPS_CLIENT_ID e UPS_CLIENT_SECRET no .env; sem as chaves tudo funciona pelos recibos e pelos e-mails."""
import os, re, json, zlib, time, base64, uuid, urllib.parse, urllib.request

MES = {m: i + 1 for i, m in enumerate("janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split())}
UPS = "https://onlinetools.ups.com"

# ---------------- texto do PDF ----------------
def _objetos(b):
    out = {}
    for m in re.finditer(rb"(\d+) 0 obj(.*?)endobj", b, re.S):
        corpo = m.group(2); st = re.search(rb"stream\r?\n(.*?)\r?\nendstream", corpo, re.S); dados = b""
        if st:
            dados = st.group(1)
            if b"FlateDecode" in corpo[:st.start()]:
                try: dados = zlib.decompressobj().decompress(dados)
                except zlib.error: dados = b""
        out[int(m.group(1))] = (corpo[:st.start()] if st else corpo, dados)
    for cab, d in list(out.values()):          # objetos guardados dentro de outro fluxo (ObjStm)
        if b"/ObjStm" not in cab: continue
        n = int(re.search(rb"/N (\d+)", cab).group(1)); f = int(re.search(rb"/First (\d+)", cab).group(1)); idx = [int(x) for x in d[:f].split()][:2 * n]
        for i in range(n):
            out.setdefault(idx[2 * i], (d[f + idx[2 * i + 1]:f + idx[2 * i + 3] if i + 1 < n else len(d)], b""))
    return out

def _cmap(d):
    m = {}; h = lambda x: "".join(chr(int(x[i:i + 4], 16)) for i in range(0, len(x), 4)); H = rb"<([0-9A-Fa-f]+)>"
    for bl in re.findall(rb"beginbfchar(.*?)endbfchar", d, re.S):
        for a, c in re.findall(H + rb"\s*" + H, bl): m[int(a, 16)] = h(c.decode())
    for bl in re.findall(rb"beginbfrange(.*?)endbfrange", d, re.S):
        for a, z, c in re.findall(H + rb"\s*" + H + rb"\s*" + H, bl):
            for k in range(int(a, 16), int(z, 16) + 1): m[k] = chr(int(c, 16) + k - int(a, 16))
        for a, _z, lst in re.findall(H + rb"\s*" + H + rb"\s*\[(.*?)\]", bl, re.S):
            for k, c in enumerate(re.findall(H, lst)): m[int(a, 16) + k] = h(c.decode())
    return m

def texto(pdf):
    with open(pdf, "rb") as f: o = _objetos(f.read())
    fontes, nomes, out = {}, {}, []
    for n, (cab, _d) in o.items():
        t = re.search(rb"/ToUnicode (\d+) 0 R", cab)
        if t and int(t.group(1)) in o: fontes[n] = _cmap(o[int(t.group(1))][1])
    for cab, _d in o.values():
        for nm, r in re.findall(rb"/(F\d+) (\d+) 0 R", cab):
            if int(r) in fontes: nomes[nm] = fontes[int(r)]
    for _cab, d in o.values():
        if b"Tj" not in d and b"TJ" not in d: continue
        f = {}
        for tok in re.finditer(rb"/(F\d+) [\d.]+ Tf|<([0-9A-Fa-f]+)>|(Tj|TJ|Td|Tm|ET)", d):
            if tok.group(1): f = nomes.get(tok.group(1), {})
            elif tok.group(2): x = tok.group(2); out.append("".join(f.get(int(x[i:i + 4], 16), "") for i in range(0, len(x), 4)))
            elif tok.group(3) in (b"ET", b"Tm"): out.append("\n")
    return "".join(out)

# ---------------- o que o recibo diz ----------------
def interpretar(t):
    """A data de saída é a do recibo (o 1º «dd de mês de aaaa» depois do título), nunca a «Entrega estimada»."""
    um = re.sub(r"\s+", " ", t); acha = lambda p: (re.search(p, um) or [None, None])[1]
    num = lambda s: round(float(s.replace(".", "").replace(",", ".") if "," in s else s), 2) if s else None
    ini = re.search(r"(?i)Recibo da Remessa|Shipment Receipt", um); d = re.search(r"(\d{1,2}) de (\w+) de (\d{4})", um[ini.end():] if ini else um)
    if d and "stimada" in um[max(0, (ini.end() if ini else 0) + d.start() - 25):(ini.end() if ini else 0) + d.start()]: d = None
    c = acha(r"Solicitado para (\d\d/\d\d/\d{4})"); jan = re.search(r"Solicitado para \d\d/\d\d/\d{4} ?, ?(\d\d:\d\d) ?- ?(\d\d:\d\d)", um)
    return {"trackings": sorted(set(re.findall(r"1Z[0-9A-Z]{16}", re.sub(r"\s", "", t)))), "saiu_em": f"{d[3]}-{MES[d[2].lower()]:02d}-{int(d[1]):02d}" if d and d[2].lower() in MES else None,
            "coleta_em": f"{c[6:]}-{c[3:5]}-{c[:2]}" if c else None, "coleta_hora": f"{jan[1]} às {jan[2]}" if jan else None, "kg": num(acha(r"Peso Total da Remessa: ([\d,.]*\d)") or acha(r"Peso ([\d,.]*\d) kg")),          # há dois modelos de recibo
            "frete": num(acha(r"Contrato de preços ([\d.,]*\d) USD") or acha(r"\(Com desconto\) USD ([\d.,]*\d)")),
            "fatura": acha(r"(AM\d{3}-\d\d)"), "servico": acha(r"(UPS Worldwide \w+)")}

def ler(pdf): return interpretar(texto(pdf))

# ---------------- API da UPS (opcional) ----------------
_TOKEN = {"t": 0, "v": None}
def tem_api(): return bool(os.environ.get("UPS_CLIENT_ID") and os.environ.get("UPS_CLIENT_SECRET"))

def _pedir(url, dados=None, cab=None):
    with urllib.request.urlopen(urllib.request.Request(url, data=dados, headers=cab or {}), timeout=20) as r: return json.load(r)

def _token():
    if _TOKEN["v"] and time.time() < _TOKEN["t"]: return _TOKEN["v"]
    b = base64.b64encode(f"{os.environ['UPS_CLIENT_ID']}:{os.environ['UPS_CLIENT_SECRET']}".encode()).decode()
    r = _pedir(UPS + "/security/v1/oauth/token", b"grant_type=client_credentials", {"Authorization": "Basic " + b, "Content-Type": "application/x-www-form-urlencoded"})
    _TOKEN.update(v=r["access_token"], t=time.time() + int(r.get("expires_in") or 3600) - 120); return _TOKEN["v"]

def rastrear(tracking):
    """{entregue_em, eventos: [{em, hora, tipo, texto, local, pais}]} (o mais novo primeiro). A UPS guarda 120 dias."""
    r = _pedir(f"{UPS}/api/track/v1/details/{urllib.parse.quote(tracking)}?locale=pt_BR", cab={"Authorization": "Bearer " + _token(), "transId": uuid.uuid4().hex, "transactionSrc": "rastreio"})
    p = r["trackResponse"]["shipment"][0]["package"][0]; iso = lambda d: f"{d[:4]}-{d[4:6]}-{d[6:8]}" if d else None; ev = []
    for a in p.get("activity") or []:
        s, e = a.get("status") or {}, (a.get("location") or {}).get("address") or {}
        ev.append({"em": iso(a.get("date")), "hora": f"{a['time'][:2]}:{a['time'][2:4]}" if a.get("time") else "", "tipo": s.get("type"), "texto": (s.get("description") or "").strip(), "local": e.get("city") or "", "pais": e.get("countryCode") or ""})
    return {"entregue_em": next((iso(d.get("date")) for d in p.get("deliveryDate") or [] if d.get("type") == "DEL"), None), "eventos": ev}
