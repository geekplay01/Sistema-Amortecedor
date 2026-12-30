"""Perfect Shock Data - rotas Flask."""
from flask import Flask, send_file, Response, render_template, jsonify, request, abort, send_from_directory, g
import os, re, glob, uuid, shutil, datetime, threading, time
import database as db, importer, loaders, queries, equivalence, damping, exporter, rd, updater, drawings, purchases, brands, shipments, sides
import kinds, statuses, data_pipeline, goals, analytics, price_search, auth, rules, metas, orders, curva_abc, fob_merge, regras_telas

data_pipeline.load_env()          # lê o .env (usuário/senha do servidor, chaves do Mercado Livre...)
app = Flask(__name__)
auth.init_app(app)                # login de administrador (desligar só em desenvolvimento: PSD_AUTH=off)
app.config['MAX_CONTENT_LENGTH'] = 1024 * 1024 * 1024   # desenhos CAD podem ser grandes
ASSET_V = datetime.datetime.now().strftime("%Y%m%d%H%M%S")   # muda a cada vez que o app abre: o navegador baixa JS/CSS novos (sem Ctrl+F5)

@app.url_defaults
def _asset_version(endpoint, values):
    if endpoint == "static" and "v" not in values and str(values.get("filename", "")).endswith((".js", ".css", ".svg")): values["v"] = ASSET_V      # .svg: arquivo único de ícones
UPLOADS = os.path.join(db.BASE, 'data', 'uploads')
CATEGORIES = ['Produtos / códigos', 'Aplicações', 'Dimensões técnicas', 'Fornecedores / concorrentes', 'Dados comerciais / logísticos', 'Personalizada']
db.init_db()
shipments.sync()   # envios coerentes com Compra de amostra e os itens em desenvolvimento
goals.ensure()
import envios, amostras, viagens
try: envios.fotografar()          # update 32: acompanhamento dos envios (1ª foto ao abrir o app; depois a cada sincronização)
except Exception: pass
import ipi; ipi.ensure()          # update 9: envios e respostas da aprovação de IPI

# slug, rótulo, ícone (nome em static/img/icones.svg — tools/icones.py), etapa em que foi implementada
PAGES = [
 ("dashboard", "Dashboard", "layout-dashboard", 1),
 ("pesquisa", "Pesquisa de amortecedores", "search", 3),
 ("produtos", "Produtos e códigos", "package", 3),
 ("aplicacoes", "Aplicações veiculares", "car", 3),
 ("comparacao", "Comparação técnica", "git-compare-arrows", 4),
 ("anomalias", "Anomalias", "triangle-alert", 4),          # antiga «Equivalências» (agora uma das abas); /equivalencias redireciona
 ("cobertura", "Cobertura de concorrentes", "swords", 17),          # etapa 17: concorrentes × nossos itens (catálogo) e curva dos DES pela frota
 ("lados", "Lados", "arrow-left-right", 3),
 ("envio", "Envio de amostra", "send", 3),
 ("metas", "Metas & Validação", "target", 1),
 ("pedidos-aberto", "Pedidos em Aberto", "clipboard-list", 1),
 ("vendas", "Vendas (Curva A)", "chart-column", 1),
 ("estoque", "Estoque", "warehouse", 1),          # vendas × estoque (etapa 16 · C)
 ("fob", "FOB (preços de compra)", "circle-dollar-sign", 2),
 ("garantia", "Garantia", "shield-check", 1),
 ("brands", "Brands", "tags", 1),
 ("desenhos", "Desenhos", "drafting-compass", 1),
 ("desenvolvimento", "Desenvolvimento", "amortecedor", 3),
 ("redesenvolvimento", "Redesenvolvimento", "rotate-ccw", 3),
 ("validacao", "Validação", "clipboard-check", 24),          # etapa 24: validação de desenho (PERFECT × fornecedor) que gera o F-008
 ("eco", "ECO", "eco", 24),          # update 26: notificação de alteração de engenharia (F-101) de um desenho vigente
 ("amostras", "Compra de amostras", "shopping-cart", 3),
 ("damping", "Damping force", "activity", 3),
 ("monitoramento-ipi", "Monitoramento de IPI", "file-spreadsheet", 24),          # update 9: aprovação do IPI dos itens em desenvolvimento
 ("dados", "Dados e importação", "database", 2),          # update 50: Atualização, Importação, Histórico e Fontes em quatro abas
 ("configuracoes", "Configurações e backup", "settings", 5),
]
HIDDEN = [("guia-visual", "Guia visual", "sparkles", 17)]          # telas fora do menu (abertas pelo endereço): guia do design da etapa 17
CARDS = [  # chave, rótulo, destino, dica — produtos, DES e R-D ficam só na fileira de destaque do Dashboard (etapa 21: antes apareciam duas vezes)
 # etapa 23 · Q5: lista em duas colunas — primeiro o que pede ação, depois os cadastros; os zerados vão para o fim (app.js)
 ("pend_compras", "Pendente compras", "amostras?tab=pendentes", "Itens aguardando compra de amostra"),
 ("equivalences_pending", "Equivalências a validar", "anomalias?tab=sugestoes", "Sugestões aguardando decisão"),
 ("ship_pendente", "Amostras a enviar", "envio?vista=montar", "Projeto aprovado, esperando o lote"),
 ("duplicates", "Possíveis duplicidades", "anomalias?tab=dup", "Mesmo código em produtos diferentes"),
 ("pendencies", "Pendências técnicas", "anomalias?tab=pend", "Dados ausentes ou inconsistentes"),
 ("val_reprovada", "Validação reprovada", "desenvolvimento?flag=val_reprovada", "Itens com validação reprovada"),
 ("oem_codes", "Códigos OEM relacionados", "pesquisa?code_type=oem", "Códigos OEM distintos"),
 ("applications", "Aplicações cadastradas", "aplicacoes", "Veículo, modelo, ano e eixo"),
 ("drawings", "Códigos com desenho", "desenhos", "Desenho vigente cadastrado"),
 ("imports", "Bases importadas", "dados?aba=historico", "Planilhas já importadas"),
]
# endereços antigos → tela e aba onde o assunto está hoje (os outros parâmetros do link continuam valendo)
ANTIGAS = {"equivalencias": ("anomalias", {"tab": "sugestoes"}), "pendencias": ("anomalias", {"tab": "pend"}), "itens-alterados": ("eco", {"aba": "itens"}), "acompanhamento-envios": ("envio", {"vista": "acomp"}),
           "atualizacao": ("dados", {}), "importacao": ("dados", {"aba": "mapear"}), "fontes": ("dados", {"aba": "historico"})}
# Menu (update 50 · Q1): Dashboard em cima, o que se acompanha, o fluxo do produto (desenvolve → compra → envia → desenha → valida → altera) e o catálogo; dados e configurações no pé
MENU = [("Painel executivo", "gauge", ["metas", "pedidos-aberto", "vendas", "estoque", "garantia", "fob"]),
        ("Desenvolvimento", "lightbulb", ["desenvolvimento", "redesenvolvimento", "amostras", "envio", "desenhos", "validacao", "eco", "damping", "monitoramento-ipi"]),
        ("Catálogo", "layers", ["pesquisa", "produtos", "aplicacoes", "lados", "comparacao", "cobertura", "brands", "anomalias"])]
MENU_PE = ["dados", "configuracoes"]
_NAMES = {"pesquisa": "Pesquisa de amortecedores", "aplicacoes": "Aplicações veiculares", "comparacao": "Comparação técnica", "desenvolvimento": "Desenvolvimento", "redesenvolvimento": "Redesenvolvimento"}

@app.context_processor
def inject():
    byslug = {p[0]: p for p in PAGES}
    return {"pages": PAGES, "tw_local": os.path.exists(os.path.join(app.root_path, "static", "vendor", "tailwind.js")), "menu": [(t, g, [byslug[s] for s in ss if s in byslug]) for t, g, ss in MENU],
            "menu_topo": byslug["dashboard"], "menu_pe": [byslug[s] for s in MENU_PE], "status_defs": statuses.public(), "regras_slugs": regras_telas.slugs()}

@app.get("/api/regras-telas")
def api_regras_telas(): return jsonify(regras_telas.lista())          # etapa 21: os textos de regra das telas ficam em Configurações › Regras das telas

_memo = {}
def _ate_o_banco_mudar(nome, f, *chave):
    """Etapa 22: guarda o resultado até o banco mudar (qualquer gravação: sincronização, importação ou edição no app) ou o dia virar.
    Antes o menu recalculava a cada 20 s e o Dashboard a cada abertura (≈ 0,6 s e 1,6 s no banco real)."""
    import datetime
    k = (db.versao(), datetime.date.today(), *chave); m = _memo.get((nome, *chave))
    if m and m[0] == k: return m[1]
    v = f(); _memo[(nome, *chave)] = (k, v); return v

def _menu_counts():
    return _ate_o_banco_mudar("menu", lambda: {"envio": queries.q1("SELECT COUNT(*) n FROM sample_shipments WHERE status='pendente_projeto' AND liberado_em IS NOT NULL")["n"], "amostras": purchases.pending({})["summary"]["total"]})
@app.get("/api/menu/counts")
def api_menu_counts(): return jsonify(_menu_counts())

def _aquecer():
    """Calcula menu e Dashboard antes de alguém abrir (ao iniciar o app e ao fim de cada sincronização): a 1ª abertura já sai do cache."""
    try: _menu_counts(); _dashboard()
    except Exception: pass
    try: validacao.familias(); validacao.pendentes_rd("rd"); validacao.pendentes_rd("des")        # etapa 24: modelos F-008 e pendentes de validação prontos antes da 1ª abertura
    except Exception: pass

@app.get("/favicon.ico")
def favicon():
    # um ícone só na aba, em todas as páginas e no login (pedido do usuário em 26/11/2026): o logo ShockAbsorberData.ico; o favicon.svg não é mais ligado
    r = send_file(os.path.join(app.root_path, "static", "img", "ShockAbsorberData.ico"), mimetype="image/x-icon"); r.headers["Cache-Control"] = "public, max-age=3600"; return r

@app.get("/sw.js")          # update 16: «Reiniciando o Shock Data…» enquanto o app reinicia (escopo «/», sem cache)
def service_worker():
    r = send_file(os.path.join(app.root_path, "static", "sw.js"), mimetype="application/javascript"); r.headers["Service-Worker-Allowed"] = "/"; r.headers["Cache-Control"] = "no-cache"; return r

@app.route("/")
def home():
    return render_template("home.html", s=db.stats(), user=auth.current_user())

@app.route("/<slug>")
def page(slug):
    from flask import redirect
    from urllib.parse import urlencode
    a = request.args.to_dict()
    if slug in ("desenvolvimento", "redesenvolvimento") and a.get("aba") == "validar":          # update 50 · Q5: a aba «Validar itens» é a tela Validação, filtrada pelo tipo
        return redirect("/validacao?" + urlencode({"v": a["v"]} if a.get("v") else {"kind": "des" if slug == "desenvolvimento" else "rd"}))
    if slug in ANTIGAS:
        if slug == "acompanhamento-envios" and a.get("q"): a["aq"] = a.pop("q")          # a busca da aba é «aq» (a de todos os envios é «q»)
        para, fixo = ANTIGAS[slug]; u = urlencode({**a, **fixo, **({"tab": "dup"} if a.get("tab") == "dup" else {})})
        return redirect(f"/{para}" + ("?" + u if u else ""))
    p = next((x for x in PAGES + HIDDEN if x[0] == slug), None)
    if not p: abort(404)
    return render_template("page.html", cur=p, cards=CARDS, user=auth.current_user(), tw_page=True)

@app.get("/api/stats")
def api_stats(): return jsonify(db.stats())

@app.get("/api/quick-search")
def api_quick():
    q = request.args.get("q", "").strip()
    return jsonify(db.quick_search(q) if len(q) >= 2 else [])


# ---- Importação: upload, abas e prévia (nada é gravado no banco nesta etapa) ----
def _upload_path(fid):
    if not re.fullmatch(r"[0-9a-f]{32}", fid or ""): abort(400)
    m = glob.glob(os.path.join(UPLOADS, fid + "__*"))
    if not m: abort(404)
    return m[0]

@app.post("/api/import/upload")
def api_upload():
    f = request.files.get("file")
    if not f or not f.filename.lower().endswith((".xlsx", ".xls", ".csv")):
        return jsonify(error="Selecione um arquivo .xlsx, .xls ou .csv."), 400
    os.makedirs(UPLOADS, exist_ok=True)
    fid = uuid.uuid4().hex; name = re.sub(r"[^\w.\- ]", "_", os.path.basename(f.filename))
    path = os.path.join(UPLOADS, f"{fid}__{name}"); f.save(path)
    try: sheets = importer.list_sheets(path)
    except Exception as e:
        os.remove(path); return jsonify(error=f"Não foi possível abrir o arquivo: {e}"), 400
    return jsonify(file_id=fid, name=name, sheets=sheets, categories=CATEGORIES)

@app.get("/api/import/preview")
def api_preview():
    path = _upload_path(request.args.get("file_id")); sheet = request.args.get("sheet") or None
    try: p = importer.preview(path, sheet)
    except Exception as e: return jsonify(error=f"Erro ao ler a planilha: {e}"), 400
    p["fields"] = list(importer.ALIASES); return jsonify(p)

@app.post("/api/import/run")
def api_run():
    d = request.get_json(force=True); path = _upload_path(d.get("file_id")); fname = os.path.basename(path).split("__", 1)[1]
    confirm = bool(d.get("confirm")); backup = None
    if confirm and os.path.exists(db.DB_PATH):  # backup ANTES de gravar
        os.makedirs(os.path.join(db.BASE, "backups"), exist_ok=True)
        backup = os.path.join("backups", "pre_import_" + datetime.datetime.now().strftime("%Y%m%d_%H%M%S") + ".db")
        shutil.copy2(db.DB_PATH, os.path.join(db.BASE, backup))
    try: res = loaders.run(path, d.get("sheet"), d.get("mapping"), d.get("category"), fname, confirm, "overwrite" if d.get("policy") == "overwrite" else "keep")
    except ValueError as e: return jsonify(error=str(e)), 400
    except Exception as e: return jsonify(error=f"Erro na importação; o banco foi preservado. Detalhe: {e}"), 500
    res["backup"] = backup; return jsonify(res)

# ---- Atualização de dados: lê as planilhas, compara com o banco e insere só o que falta ----
@app.post("/api/update/check")
def api_upd_check():
    try:
        if request.form.get("folder"): files, tok = updater.folder_files(), "folder"
        else:
            tok, files = updater.stash(request.files.getlist("files"))
            if not files: return jsonify(error="Selecione planilhas .xlsx, .xls ou .csv."), 400
        if not files: return jsonify(error="A pasta bases_exemplo está vazia ou não existe."), 400
        res = updater.run(files, confirm=False); res["token"] = tok; return jsonify(res)
    except Exception as e: return jsonify(error=f"Erro ao verificar: {e}"), 500
@app.post("/api/update/apply")
def api_upd_apply():
    tok = (request.get_json(force=True) or {}).get("token")
    files = updater.folder_files() if tok == "folder" else updater.stashed(tok)
    if not files: return jsonify(error="Verificação expirada. Envie as planilhas novamente."), 400
    try: res = updater.run(files, confirm=True)
    except Exception as e: return jsonify(error=f"Erro na atualização; o banco foi preservado. Detalhe: {e}"), 500
    if tok != "folder": updater.discard(tok)
    return jsonify(res)

@app.get("/api/sources/<int:sid>/rows")
def api_src_rows(sid):
    import json
    s = queries.q1("SELECT id,name,notes FROM sources WHERE id=?", (sid,))
    if not s: abort(404)
    cols = (json.loads(s["notes"]) if s["notes"] and s["notes"].startswith("{") else {}).get("columns", [])
    page = max(1, int(request.args.get("page") or 1)); tot = queries.q1("SELECT COUNT(*) n FROM generic_rows WHERE source_id=?", (sid,))["n"]
    rows = [json.loads(r["payload"]) for r in queries.q("SELECT payload FROM generic_rows WHERE source_id=? ORDER BY row_no,id LIMIT 100 OFFSET ?", (sid, (page - 1) * 100))]
    return jsonify(name=s["name"], columns=cols, rows=rows, total=tot, page=page, size=100)
@app.get("/api/sources/<int:sid>/export.xlsx")
def api_src_xlsx(sid):
    import json
    from openpyxl import Workbook
    s = queries.q1("SELECT name,notes FROM sources WHERE id=?", (sid,))
    if not s: abort(404)
    cols = (json.loads(s["notes"]) if s["notes"] and s["notes"].startswith("{") else {}).get("columns", [])
    wb = exporter.Workbook(); wb.remove(wb.active)
    exporter._sheet(wb, "Dados", cols, [[json.loads(r["payload"]).get(c, "") for c in cols] for r in queries.q("SELECT payload FROM generic_rows WHERE source_id=? ORDER BY row_no,id", (sid,))],
                    tela="Dados avulsos", ftxt=f"Fonte: {s['name']}", usuario=(auth.current_user() or {}).get("username"))
    base = re.sub(r"\.(xlsx?|csv)", "", s["name"], flags=re.I)
    return send_file(exporter._finish(wb, {"Fonte": s["name"]}, tela="Dados avulsos"), as_attachment=True, download_name=exporter.friendly_name("fontes").replace("Fontes e histórico", "Dados avulsos"), mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

# ---- Lados e Envio de amostra ----
@app.get("/api/sides")
def api_sides(): return jsonify(sides.listing(request.args.to_dict()))
@app.get("/api/shipments")
def api_ship_list(): return jsonify(shipments.listing(request.args.to_dict()))
@app.post("/api/shipments")
def api_ship_new():
    try: return jsonify(id=shipments.create(request.get_json(force=True) or {}))
    except ValueError as e: return jsonify(error=str(e)), 400
@app.put("/api/shipments/<int:sid>")
def api_ship_upd(sid): shipments.update_one(sid, request.get_json(force=True) or {}); return jsonify(ok=True)
@app.delete("/api/shipments/<int:sid>")
def api_ship_del(sid): shipments.delete(sid); return jsonify(ok=True)
@app.post("/api/shipments/send")
def api_ship_send():
    b = request.get_json(force=True) or {}
    try: return jsonify(updated=shipments.mark_sent([int(i) for i in b.get("ids", [])], b.get("supplier"), b.get("date"), b.get("tracking"), b.get("notes")))
    except ValueError as e: return jsonify(error=str(e)), 400
@app.post("/api/shipments/status")
def api_ship_status():
    b = request.get_json(force=True) or {}
    try: return jsonify(updated=shipments.set_status([int(i) for i in b.get("ids", [])], b.get("status")))
    except ValueError as e: return jsonify(error=str(e)), 400
@app.put("/api/supplier-ex")
def api_sup_ex():
    b = request.get_json(force=True) or {}
    try: shipments.set_ex(b.get("supplier"), b.get("ex_code"), b.get("full_name")); return jsonify(ok=True)
    except ValueError as e: return jsonify(error=str(e)), 400

# ---- Compras pendentes e Brands (as pendências de DES / R-D vêm só do servidor: etapa 20 · Q3) ----
@app.get("/api/purchases/pending")
def api_pend_buy(): return jsonify({**purchases.pending(request.args.to_dict()), "acoes": amostras.resumo()})
@app.get("/api/brands")
def api_brands(): return jsonify(brands.summary())
@app.get("/api/brands/<brand>/items")
def api_brand_items(brand): return jsonify(brands.items(brand.upper(), request.args.to_dict()))
@app.post("/api/brands/vinculo")
def api_brand_link():
    """Etapa 22: liga um item de outra marca aos códigos PERFECT relativos (conjunto completo; vazio = sem relação). Body: code, codigos. → {anterior, codigos}"""
    d = request.get_json(force=True) or {}
    try: return jsonify(brands.vincular(d.get("code"), d.get("codigos") or [], (auth.current_user() or {}).get("username")))
    except ValueError as e: return jsonify(error=str(e)), 400
@app.post("/api/brands/vinculo/desfazer")
def api_brand_link_undo():
    d = request.get_json(force=True) or {}; brands.desvincular(d.get("code"), d.get("anterior")); return jsonify(ok=True)

# ---- Desenhos: qualquer formato; nome do arquivo => código + revisão; cadastros mostram só a revisão vigente ----
@app.get("/api/drawings")
def api_drw_list():
    drawings.relink(); return jsonify(drawings.gallery(request.args.to_dict()))
@app.get("/api/drawings/stats")
def api_drw_stats(): return jsonify(drawings.stats(request.args.get("kind", "desenho")))
@app.get("/api/drawings/lookup")
def api_drw_lookup(): return jsonify(drawings.lookup([c for c in request.args.get("codes", "").split(",") if c], request.args.get("kind", "desenho")))
@app.get("/api/drawings/code/<path:code>")
def api_drw_detail(code):
    d = drawings.detail(code, request.args.get("kind", "desenho"))
    return (jsonify(d), 200) if d else (jsonify(error="Sem desenho cadastrado."), 404)
@app.get("/api/drawings/file/<int:fid>")
def api_drw_file(fid):
    f, p = drawings.file_path(fid)
    if not f: abort(404)
    inline = f["ext"] in drawings.INLINE and not request.args.get("download")
    r = send_file(p, as_attachment=not inline, download_name=f["filename"], mimetype="image/svg+xml" if f["ext"] == ".svg" else None)
    r.headers["X-Content-Type-Options"] = "nosniff"
    if f["ext"] != ".pdf": r.headers["Content-Security-Policy"] = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:"   # PDF precisa do leitor do navegador (sem sandbox)
    return r
@app.get("/api/drawings/thumb/<int:fid>")
def api_drw_thumb(fid):
    t = drawings.thumb(fid, 1400 if request.args.get("big") else 560)
    if not t: abort(404)
    r = send_file(t, mimetype="image/jpeg"); r.headers["Cache-Control"] = "public, max-age=86400"; return r
@app.post("/api/drawings/check")
def api_drw_check():
    ups = [f for f in request.files.getlist("files") if f.filename]
    if not ups: return jsonify(error="Selecione os arquivos de desenho."), 400
    tok, man = drawings.stash(ups, request.form.get("kind", "desenho"))
    items = drawings.plan(man); return jsonify(token=tok, kind=man["kind"], zips=man.get("zips", []), warnings=man.get("warnings", []), items=[{k: v for k, v in i.items() if k not in ("path", "sha")} for i in items])
@app.post("/api/drawings/apply")
def api_drw_apply():
    b = request.get_json(force=True) or {}; man = drawings.stashed(b.get("token"))
    if not man: return jsonify(error="Verificação expirada. Envie os arquivos novamente."), 400
    try: res = drawings.apply(man, b.get("overrides") or {})
    except Exception as e: return jsonify(error=f"Não foi possível gravar os desenhos: {e}"), 500
    drawings.discard(b.get("token")); return jsonify(res)
@app.post("/api/drawings/file/<int:fid>/assign")
def api_drw_assign(fid):
    b = request.get_json(force=True) or {}
    try: drawings.assign(fid, b.get("codes"), b.get("rev"))
    except ValueError as e: return jsonify(error=str(e)), 400
    return jsonify(ok=True)
@app.delete("/api/drawings/file/<int:fid>")
def api_drw_del(fid): return jsonify(ok=drawings.delete_file(fid))

# ---- Consulta, fichas, comparação, equivalências, pendências, fontes, backup, amostras ----
def admin_only():
    if not auth.is_admin(): abort(403, description="Somente administradores.")
@app.errorhandler(403)
def _forbidden(e): return (jsonify(error=getattr(e, "description", "Acesso negado.")), 403) if request.path.startswith("/api/") else (e.description, 403)
@app.errorhandler(Exception)
def _unexpected(e):
    """Erro inesperado numa rota /api/: devolve JSON legível (e registra no log) em vez de uma página HTML de erro 500."""
    from werkzeug.exceptions import HTTPException
    if isinstance(e, HTTPException): return e
    app.logger.exception("Erro em %s", request.path)
    if request.path.startswith("/api/"): return jsonify(error=f"Erro interno: {e.__class__.__name__}: {e}"), 500
    raise e
A = lambda: request.args.to_dict()
@app.get("/api/products")
def api_products(): return jsonify(queries.products(A()))
@app.get("/api/products/facets")
def api_products_facets(): return jsonify(queries.product_facets())
@app.get("/api/products/<int:pid>")
def api_ficha(pid):
    d = queries.ficha(pid) or abort(404); code = (d.get("product") or d).get("perfect_code") if isinstance(d, dict) else None
    if code: d["sales"] = analytics.sales_of(code); d["stock"] = analytics.stock_of(code); d["purchases"] = analytics.purchases_of(code)
    return jsonify(d)
@app.get("/api/item/<path:code>")
def api_item(code):
    import item
    return jsonify(item.ficha(code) or abort(404))
@app.get("/api/cobertura")
def api_cobertura():
    """Cobertura de concorrentes (etapa 17/18): tab=catalogo (padrão), desenvolvimento ou cofap; filtros e atalhos com contagem = lista."""
    import cobertura
    a = request.args.to_dict(); fn = {"desenvolvimento": cobertura.desenvolvimento, "cofap": cobertura.cofap}.get(a.get("tab"), cobertura.catalogo)
    return jsonify(fn(a, a.get("page")))
@app.post("/api/cobertura/cross")
def api_cobertura_cross():
    """Etapa 19 · Q7: corrige o «Nosso código» de uma referência de concorrente (vale sobre o CrossCatalogo e o servidor). Body: concorrente, referencia e
    de/para (troca um código) ou codigos (conjunto completo). → {anterior, codigos} — «anterior» serve para o «Desfazer»."""
    import cobertura
    d = request.get_json(force=True) or {}
    try: return jsonify(cobertura.corrigir(d.get("concorrente"), d.get("referencia") or "", d.get("de"), d.get("para"), d.get("codigos"), (auth.current_user() or {}).get("username")))
    except ValueError as e: return jsonify(error=str(e)), 400
@app.post("/api/cobertura/cross/desfazer")
def api_cobertura_cross_undo():
    import cobertura
    d = request.get_json(force=True) or {}; cobertura.desfazer(d.get("concorrente"), d.get("referencia") or "", d.get("anterior")); return jsonify(ok=True)
@app.get("/item-id/<int:pid>")
def item_by_id(pid):
    """Links antigos de ficha (data-ficha = id do produto) → página do item pelo código."""
    from flask import redirect
    from urllib.parse import quote
    p = queries.q1("SELECT perfect_code FROM products WHERE id=?", (pid,)) or abort(404)
    return redirect("/item/" + quote(p["perfect_code"]))
@app.get("/api/item-id/<int:pid>/previa")
def api_item_previa(pid):
    """Update 20: resumo da prévia da ficha (etiqueta do código, ao passar o mouse)."""
    import item
    return jsonify(item.previa(pid) or abort(404))
@app.get("/api/item-previa/<path:code>")
def api_item_previa_codigo(code):
    """Update 21: a mesma prévia pelo código (etiqueta nas telas que não têm o id do produto); fora do catálogo diz se está em DES/R-D."""
    import item
    return jsonify(item.previa_codigo(code) or abort(404))
@app.get("/api/modelos3d")          # update 30: modelos próprios (static/modelos3d/<montadora>-<modelo>.glb) trocam a carroceria gerada pelas medidas
def api_modelos3d():
    d = os.path.join(app.static_folder, "modelos3d")
    return jsonify(sorted(os.path.splitext(f)[0] for f in os.listdir(d) if f.lower().endswith(".glb")) if os.path.isdir(d) else [])
@app.get("/item/<path:code>")
def item_page(code):
    """Página do item (etapa 17 · Q9): aberta pela Pesquisa e por qualquer código clicável."""
    code = re.sub(r"\s+", "", code).upper()
    return render_template("page.html", cur=("item", f"Item {code}", "amortecedor", 17), user=auth.current_user(), tw_page=True)
@app.get("/api/compare")
def api_compare(): return jsonify(queries.compare([int(i) for i in re.findall(r"\d+", request.args.get("ids", ""))]))
@app.get("/api/applications")
def api_apps(): return jsonify(queries.applications(A()))
@app.get("/api/pendencies")
def api_pend(): return jsonify(queries.pendencies(A()))
@app.post("/api/pendencies/<int:i>")
def api_pend_set(i):
    s = (request.get_json(force=True) or {}).get("status")
    if s not in ("aberta", "resolvida", "ignorada"): abort(400)
    queries.run("UPDATE pendencies SET status=? WHERE id=?", (s, i)); return jsonify(ok=True)
@app.post("/api/pendencies/<int:i>/apply")
def api_pend_apply(i):          # conflito: grava no produto o valor que veio da planilha (clique do usuário) e resolve
    try: return jsonify(queries.pendency_apply(i))
    except ValueError as e: return jsonify(error=str(e)), 400
@app.get("/api/duplicates")
def api_dups(): return jsonify(queries.duplicates())
@app.get("/api/history")
def api_hist(): return jsonify(queries.history())
@app.post("/api/sources/<int:i>")
def api_src(i):
    pr = int((request.get_json(force=True) or {}).get("priority", 5)); queries.run("UPDATE sources SET priority=? WHERE id=?", (max(1, min(pr, 9)), i)); return jsonify(ok=True)
def _eqf():
    g = request.args; lst = lambda k: [x for v in g.getlist(k) for x in v.split("|") if x]          # crit/dif/miss: repetidos (crit=a&crit=b) ou juntos por «|» (URL da tela)
    return dict(status=g.get("status") or None, conf=g.get("confidence") or None, qtxt=g.get("q") or None, crit=lst("crit"), dif=lst("dif"), miss=lst("miss"), diff=g.get("diff") or None, minscore=g.get("minscore") or None)
@app.get("/api/anomalies")
def api_anomalies():
    import anomalias
    q = request.args.get("q", ""); tab = request.args.get("tab") or "familia"
    if tab == "protheus":
        f = {k: request.args.get(k) for k in anomalias.PROT_FILTROS if request.args.get(k)}
        return jsonify(rows=anomalias.com_itens(tab, anomalias.protheus(q, f)), counts=anomalias.counts(q), atalhos=anomalias.protheus_counts(q, f), tab=tab)
    tab = tab if tab in anomalias.TABS else "familia"
    return jsonify(rows=anomalias.com_itens(tab, anomalias.TABS[tab](q)), counts=anomalias.counts(q), tab=tab)
@app.get("/api/anomalies/export.xlsx")
def api_anomalies_xlsx():
    import anomalias
    from flask import send_file
    bio, _ = anomalias.export_xlsx(request.args.get("q", ""))
    return send_file(bio, as_attachment=True, download_name=exporter.friendly_name("anomalias", {"q": request.args.get("q")}), mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
@app.get("/api/equivalences")
def api_eq(): return jsonify(equivalence.listing(page=int(request.args.get("page") or 1), **_eqf()))
@app.get("/api/equivalences/export.xlsx")
def api_eq_xlsx():
    from flask import send_file
    bio, n = equivalence.export_xlsx(**_eqf())
    return send_file(bio, as_attachment=True, download_name=exporter.friendly_name("equivalencias", {"status": request.args.get("status"), "q": request.args.get("q")}), mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
@app.post("/api/equivalences/generate")
def api_eq_gen(): return jsonify(equivalence.generate())
@app.post("/api/equivalences/<int:i>")
def api_eq_set(i):
    s = (request.get_json(force=True) or {}).get("status")
    if s not in ("pendente", "aprovada", "rejeitada"): abort(400)
    queries.run("UPDATE equivalence_suggestions SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", (s, i)); return jsonify(ok=True)
@app.get("/api/samples")
def api_samples(): d = queries.samples(A()); amostras.partes(d["rows"]); projetos.nos_pedidos(d["rows"]); return jsonify({**d, "acoes": amostras.resumo()})
@app.get("/api/samples/prefill")
def api_sample_prefill():
    code = request.args.get("code", ""); d = queries.sample_prefill(code); d.update(purchases.for_code(d.get("code") or code)); return jsonify(d)
@app.get("/api/samples/codes")
def api_sample_codes():
    """Sugestões do campo «Código PERFECT» do pedido de amostra: códigos AMD de Desenvolvimento/Redesenvolvimento e do catálogo (etapa 19 · Q3: pedido manual de item já desenvolvido)."""
    t = "%" + (request.args.get("q") or "").strip().upper() + "%"
    return jsonify(rows=queries.q("""SELECT c perfect_code, MAX(d) description FROM (SELECT upper(code) c, description d FROM rd_projects UNION ALL SELECT upper(perfect_code), description FROM products)
                                     WHERE c LIKE 'AMD%' AND (c LIKE ? OR upper(coalesce(d,'')) LIKE ?) GROUP BY c ORDER BY 1 LIMIT 8""", (t, t)))
@app.post("/api/samples")
def api_sample_save():
    d = request.get_json(force=True) or {}
    old = queries.q1("SELECT perfect_code FROM sample_orders WHERE id=?", (d["id"],)) if d.get("id") else None
    if not old or purchases._base(old.get("perfect_code")) != purchases._base(d.get("perfect_code")):     # pedido novo ou código trocado: só PERFECT em desenvolvimento
        err = purchases.code_problem(d.get("perfect_code"))
        if err: return jsonify(error=err), 400
    oid = queries.sample_save(d); shipments.sync(); return jsonify(id=oid)   # etapa «Chegou» gera o envio «Pendente projeto»
@app.get("/api/backups")
def api_bk(): return jsonify(backups=queries.backups(), db=db.DB_PATH, size=os.path.getsize(db.DB_PATH) if os.path.exists(db.DB_PATH) else 0)
@app.post("/api/backups")
def api_bk_new(): admin_only(); return jsonify(name=queries.backup_create())
@app.post("/api/backups/restore")
def api_bk_restore():
    admin_only()
    try: return jsonify(safety=queries.backup_restore((request.get_json(force=True) or {}).get("name")))
    except ValueError as e: return jsonify(error=str(e)), 400
@app.get("/api/backups/<name>")
def api_bk_dl(name):
    if not re.fullmatch(r"[\w\-]+\.db", name): abort(400)
    return send_from_directory(queries.BK, name, as_attachment=True)

# ---- Damping force ----
@app.get("/api/damping/rules")          # update 23: a regra fica no código (damping.REGRA); não há mais envio da planilha
def api_dr(): return jsonify(damping.rules())
@app.get("/api/damping/tests")
def api_dt(): return jsonify(damping.listing(request.args.get("q"), request.args.get("res")))
@app.get("/api/damping/tests/<int:i>")
def api_dt1(i): return jsonify(damping.get_test(i) or abort(404))
@app.post("/api/damping/tests")
def api_dt_save():
    try: return jsonify(id=damping.save_test(request.get_json(force=True)))
    except (ValueError, KeyError) as e: return jsonify(error=str(e)), 400
@app.delete("/api/damping/tests/<int:i>")
def api_dt_del(i): queries.run("DELETE FROM damping_tests WHERE id=?", (i,)); return jsonify(ok=True)
@app.get("/api/damping/prefill")
def api_dpre(): return jsonify(damping.prefill(request.args.get("code", "")))
@app.get("/api/damping/tests/<int:i>/export.xlsx")
def api_dt_xlsx(i):
    from flask import send_file
    if not damping.get_test(i): abort(404)
    t = damping.get_test(i); tt = t.get("test", t) if isinstance(t, dict) else {}
    nm = exporter.friendly_name("damping").replace(".xlsx", f" - {tt.get('perfect_code') or tt.get('label') or f'ensaio {i}'}.xlsx")
    return send_file(damping.test_workbook(i), as_attachment=True, download_name=nm, mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
@app.get("/api/export/<name>.xlsx")
def api_export(name):
    from flask import send_file
    try: bio, fn = exporter.build(name, request.args.to_dict(), usuario=(auth.current_user() or {}).get("username"))
    except ValueError as e: return jsonify(error=str(e)), 400
    return send_file(bio, as_attachment=True, download_name=fn, mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

# ---- Em desenvolvimento (DES) / Em redesenvolvimento (R-D) ----
def _rdk(k): return rd.KINDS.get(k) or abort(404)
@app.get("/api/rd/<kind>")
def api_rd(kind): return jsonify(rd.items(_rdk(kind), A()))
@app.get("/api/rd/<kind>/facets")
def api_rd_f(kind): return jsonify(rd.facets(_rdk(kind), request.args.get("status"), {k: request.args.get(k) for k in ("linha", "marca")}))
@app.get("/api/rd/<kind>/item/<path:code>")
def api_rd_d(kind, code): return jsonify(rd.detail(_rdk(kind), code) or abort(404))
@app.get("/api/filters")
def api_filters(): return jsonify(rd.filter_lists(request.args.get("make") or None))

# ---- Validação de desenho (etapa 24): bancada do R-D e tela do menu; gera o F-008 ----
import validacao
def _val(f):
    """Erros da validação: regra (ValueError) = 400 com a frase para o usuário; validação inexistente = 404."""
    from functools import wraps
    @wraps(f)
    def g(*a, **k):
        try: return f(*a, **k)
        except LookupError as e: return jsonify(error=str(e)), 404
        except ValueError as e: return jsonify(error=str(e)), 400
    return g
def _quem(): return (auth.current_user() or {}).get("username")
@app.get("/api/validacao")
@_val
def api_val_lista(): return jsonify(validacao.listagem(A()))
@app.get("/api/validacao/pendentes")
@_val
def api_val_pendentes(): return jsonify(validacao.pendentes(A()))
@app.post("/api/validacao")
@_val
def api_val_criar():
    b = request.get_json(force=True) or {}; return jsonify(id=validacao.criar(b.get("kind") or "rd", b.get("code"), _quem()))
@app.get("/api/validacao/<int:vid>")
@_val
def api_val_obter(vid): return jsonify(validacao.obter(vid))
@app.patch("/api/validacao/<int:vid>")
@_val
def api_val_salvar(vid): return jsonify(validacao.salvar(vid, request.get_json(force=True) or {}, _quem()))
@app.delete("/api/validacao/<int:vid>")
@_val
def api_val_excluir(vid): return jsonify(ok=True, **validacao.excluir(vid))
@app.post("/api/validacao/<int:vid>/desenho/<lado>")
@_val
def api_val_desenho(vid, lado):
    f = request.files.get("file")
    if not f or not f.filename: raise ValueError("Escolha o arquivo do desenho.")
    return jsonify(validacao.desenho(vid, lado, f))
@app.post("/api/validacao/<int:vid>/foto")          # update 29: fotos e diferenças da validação de desenvolvimento
@_val
def api_val_foto(vid):
    f = request.files.get("file")
    if not f: raise ValueError("Escolha a foto.")
    return jsonify(validacao.foto(vid, f))
@app.post("/api/validacao/<int:vid>/foto-damping")          # update 33: foto do ensaio de damping force (desenvolvimento)
@_val
def api_val_foto_damping(vid):
    f = request.files.get("file")
    if not f: raise ValueError("Escolha a foto.")
    return jsonify(validacao.foto_damping(vid, f))
@app.get("/api/validacao/<int:vid>/img/<nome>.png")
def api_val_img(vid, nome):
    tela = request.args.get("tela") == "1"; p = validacao.imagem(vid, nome, tela)
    if not p: abort(404)
    r = send_file(p, mimetype="image/jpeg" if tela else "image/png")
    r.headers["Cache-Control"] = "private, max-age=604800" if request.args.get("u") else "no-store"     # o endereço leva a versão da imagem (img_ver)
    return r
@app.post("/api/validacao/<int:vid>/ler")
@_val
def api_val_ler(vid): return jsonify(validacao.ler(vid))
@app.post("/api/validacao/<int:vid>/carimbo")          # update 39 · Q5: lê de novo só o carimbo do desenho do fornecedor
@_val
def api_val_carimbo(vid): return jsonify(validacao.ler_carimbo(vid))
@app.post("/api/validacao/<int:vid>/concluir")
@_val
def api_val_concluir(vid): return jsonify(validacao.gerar(vid, (request.get_json(force=True) or {}).get("decisao"), _quem()))
@app.post("/api/validacao/<int:vid>/curvas")          # update 34 · Q7: PDF das curvas Pf e Py (vai para o G: com o F-008)
@_val
def api_val_curvas(vid): return jsonify(validacao.gerar_curvas(vid, _quem()))
@app.post("/api/validacao/<int:vid>/nova")
@_val
def api_val_nova(vid): return jsonify(id=validacao.nova(vid, _quem()))
@app.post("/api/validacao/<int:vid>/preparar-par")          # próximo update: validação concluída antes da correção do par pela aplicação
@_val
def api_val_preparar_par(vid): return jsonify(validacao.preparar_par(vid, _quem()) or {})
@app.get("/api/validacao/<int:vid>/pasta")          # update 23: para onde o F-008 vai no G: (aparece antes do clique)
@_val
def api_val_pasta(vid): return jsonify(validacao.destino(vid))
@app.post("/api/validacao/<int:vid>/pasta/copiar")
@_val
def api_val_pasta_copiar(vid): return jsonify(validacao.copiar_para_pasta(vid))
@app.post("/api/validacao/<int:vid>/pasta/abrir")
@_val
def api_val_pasta_abrir(vid): validacao.abrir_pasta(vid); return jsonify(ok=True)
@app.get("/api/validacao/<int:vid>/arquivo/<tipo>")
@_val
def api_val_arquivo(vid, tipo):
    p, nome = validacao.arquivo_gerado(vid, tipo)
    if not p: abort(404)
    return send_file(p, as_attachment=True, download_name=nome)

# ---- Projeto PERFECT (update 40): Desenhos › Projeto PERFECT; rascunho → gera o xlsx e o pdf na pasta PROJETO do item no G: ----
import projetos
def _arq_enviado(msg):
    f = request.files.get("file")
    if not f or not f.filename: raise ValueError(msg)
    return f
@app.get("/api/projetos")
@_val
def api_proj_lista(): return jsonify(projetos.listagem())
@app.post("/api/projetos")
@_val
def api_proj_criar(): return jsonify(id=projetos.criar((request.get_json(force=True) or {}).get("code"), _quem()))
@app.post("/api/projetos/amostras")          # update 48: «Projetar agora» dos pedidos em «Chegou»
@_val
def api_proj_amostras(): return jsonify(projetos=projetos.projetar((request.get_json(force=True) or {}).get("ids"), _quem()))
@app.get("/api/projetos/<int:pid>")
@_val
def api_proj_obter(pid): return jsonify((projetos.ficha if request.args.get("ficha") else projetos.obter)(pid))          # update 43: ?ficha=1 = a página de leitura
@app.patch("/api/projetos/<int:pid>")
@_val
def api_proj_salvar(pid): return jsonify(projetos.salvar(pid, request.get_json(force=True) or {}, _quem()))
@app.delete("/api/projetos/<int:pid>")
@_val
def api_proj_excluir(pid): return jsonify(ok=True, **projetos.excluir(pid))
@app.post("/api/projetos/<int:pid>/desenho")
@_val
def api_proj_desenho(pid): return jsonify(projetos.desenho(pid, _arq_enviado("Escolha o arquivo do desenho.")))
@app.post("/api/projetos/<int:pid>/foto")
@_val
def api_proj_foto(pid): return jsonify(projetos.foto(pid, _arq_enviado("Escolha a foto.")))
@app.post("/api/projetos/<int:pid>/desenho-editado")          # update 41 · Q3: o PNG do editor de tela cheia
@_val
def api_proj_editado(pid): return jsonify(projetos.editado(pid, _arq_enviado("O editor não mandou a imagem.")))
@app.post("/api/projetos/<int:pid>/foto-damping")          # update 41 · Q6: a foto do ensaio de damping force
@_val
def api_proj_foto_damping(pid): return jsonify(projetos.foto_damping(pid, _arq_enviado("Escolha a foto do damping force.")))
@app.get("/api/projetos/<int:pid>/img/<nome>.png")
def api_proj_img(pid, nome):
    tela = request.args.get("tela") == "1"; f = projetos.imagem(pid, nome, tela)
    if not f: abort(404)
    r = send_file(f, mimetype="image/jpeg" if tela else "image/png")
    r.headers["Cache-Control"] = "private, max-age=604800" if request.args.get("u") else "no-store"
    return r
@app.post("/api/projetos/<int:pid>/ler")
@_val
def api_proj_ler(pid): return jsonify(projetos.ler(pid))
@app.post("/api/projetos/<int:pid>/gerar")
@_val
def api_proj_gerar(pid): return jsonify(projetos.gerar(pid, _quem()))
@app.post("/api/projetos/<int:pid>/nova")
@_val
def api_proj_nova(pid): return jsonify(id=projetos.nova(pid, _quem()))
@app.post("/api/projetos/<int:pid>/pasta/abrir")
@_val
def api_proj_pasta(pid): projetos.abrir_pasta(pid); return jsonify(ok=True)
@app.get("/api/projetos/<int:pid>/arquivo/<tipo>")
@_val
def api_proj_arquivo(pid, tipo):
    f, nome = projetos.arquivo(pid, tipo)
    if not f: abort(404)
    return send_file(f, as_attachment=True, download_name=nome)

# ---- ECO (update 26): F-101 de alteração de desenho vigente; xlsx e pdf na pasta do mês, rascunho do e-mail no Gmail ----
import eco
@app.get("/api/eco/config")
@_val
def api_eco_config(): return jsonify(eco.config())
@app.get("/api/eco")
@_val
def api_eco_lista(): return jsonify(eco.listagem(request.args.get("ano")))
@app.post("/api/eco")
@_val
def api_eco_novo():
    b = request.get_json(force=True, silent=True) or {}
    if b.get("de_id") or b.get("de_arquivo"): return jsonify(id=eco.nova_a_partir(_quem(), eid=b.get("de_id"), rel=b.get("de_arquivo")))
    return jsonify(id=eco.novo(_quem()))
@app.get("/api/eco/itens")
@_val
def api_eco_itens(): return jsonify(eco.itens_alterados({k: request.args.get(k) for k in ("q", "fornecedor", "medida", "ano", "situacao")}))
@app.get("/api/eco/item/<path:code>")
@_val
def api_eco_item(code): return jsonify(eco.item(code, request.args.get("fornecedor") or ""))
@app.get("/api/eco/dicas/<path:code>")
@_val
def api_eco_dicas(code): return jsonify(eco.dicas(code, request.args.get("fornecedor") or ""))
@app.get("/api/eco/<int:eid>")
@_val
def api_eco_obter(eid): return jsonify(eco.obter(eid))
@app.patch("/api/eco/<int:eid>")
@_val
def api_eco_salvar(eid): return jsonify(eco.salvar(eid, request.get_json(force=True) or {}))
@app.delete("/api/eco/<int:eid>")
@_val
def api_eco_descartar(eid): eco.descartar(eid); return jsonify(ok=True)
@app.post("/api/eco/<int:eid>/desenho/<int:i>/<lado>")
@_val
def api_eco_desenho(eid, i, lado):
    f = request.files.get("file")
    if f and f.filename: return jsonify(eco.enviar_desenho(eid, i, lado, f))
    b = request.get_json(force=True, silent=True) or {}
    if b.get("file_id") and lado == "atual": return jsonify(eco.usar_desenho(eid, i, b["file_id"]))
    if b.get("copiar_de") is not None and lado == "proposto": return jsonify(eco.copiar_desenho(eid, i, b["copiar_de"]))          # update 27: o mesmo desenho do LD
    raise ValueError("Escolha o arquivo do desenho.")
@app.delete("/api/eco/<int:eid>/desenho/<int:i>/<lado>")
@_val
def api_eco_desenho_tirar(eid, i, lado): return jsonify(eco.tirar_desenho(eid, i, lado))
@app.get("/api/eco/<int:eid>/img/<int:i>/<lado>.jpg")
def api_eco_img(eid, i, lado):
    try: p = eco.imagem(eid, i, lado)
    except LookupError: p = None
    if not p: abort(404)
    r = send_file(p, mimetype="image/jpeg"); r.headers["Cache-Control"] = "private, max-age=604800" if request.args.get("u") else "no-store"
    return r
@app.post("/api/eco/<int:eid>/textos")
@_val
def api_eco_textos(eid): return jsonify(eco.sugerir_textos(eid))
@app.get("/api/eco/<int:eid>/destino")
@_val
def api_eco_destino(eid): return jsonify(eco.destino(eid))
@app.post("/api/eco/<int:eid>/gerar")
@_val
def api_eco_gerar(eid):
    b = request.get_json(force=True, silent=True) or {}; return jsonify(eco.gerar(eid, _quem(), sobrescrever=bool(b.get("sobrescrever"))))
@app.post("/api/eco/<int:eid>/rejeitar")
@_val
def api_eco_rejeitar(eid): return jsonify(eco.rejeitar(eid, _quem()))
@app.post("/api/eco/<int:eid>/enviada")
@_val
def api_eco_enviada(eid):
    b = request.get_json(force=True, silent=True) or {}; return jsonify(eco.marcar_enviada(eid, _quem(), desfazer=bool(b.get("desfazer"))))
@app.post("/api/eco/pasta/abrir")
@_val
def api_eco_pasta():
    b = request.get_json(force=True, silent=True) or {}; eco.abrir_pasta(b.get("id"), b.get("rel"), bool(b.get("anexos"))); return jsonify(ok=True)
@app.get("/api/eco/arquivo")
@_val
def api_eco_arquivo():
    p = eco.arquivo(request.args.get("rel"))
    return send_file(p, as_attachment=request.args.get("baixar") == "1", download_name=os.path.basename(p))
@app.get("/api/eco/<int:eid>/arquivo/<path:nome>")
@_val
def api_eco_arquivo_app(eid, nome):
    p = eco.arquivo_app(eid, nome)
    return send_file(p, as_attachment=request.args.get("baixar") == "1", download_name=os.path.basename(p))

@app.post("/api/samples/lote")          # update 46: arquivar, restaurar, excluir de vez, marcar enviada, registrar SCs (e os desfazer)
@_val
def api_samples_lote(): return jsonify(amostras.lote(request.get_json(force=True) or {}))
@app.get("/api/samples/compras")          # update 47: aba Resumo
def api_samples_compras(): return jsonify({**amostras.compras(), "acoes": amostras.resumo()})
@app.post("/api/samples/loja")
@_val
def api_samples_loja(): b = request.get_json(force=True) or {}; return jsonify(nome=amostras.nomear_loja(b.get("numero"), b.get("nome"), (auth.current_user() or {}).get("username")))
@app.get("/api/samples/cotacao")
@_val
def api_samples_cotacao(): return jsonify(amostras.cotacao(request.args["ids"].split(",") if request.args.get("ids") else None))
@app.post("/api/samples/cotacao")
@_val
def api_samples_cotacao_gerar(): b = request.get_json(force=True) or {}; return jsonify(amostras.gerar(b.get("ids"), b.get("corpo")))
@app.post("/api/samples/cotacao/pasta")
@_val
def api_samples_cotacao_pasta(): amostras.abrir_pasta(); return jsonify(ok=True)
# ---- Envio de amostra em lotes e Acompanhamento dos envios (update 32): 3 planilhas na pasta do lote, 3 rascunhos no Gmail, prazo do FOB e do desenho ----
@app.get("/api/envios/montar")
@_val
def api_envios_montar(): return jsonify(envios.montar())
@app.get("/api/envios/destino")
@_val
def api_envios_destino():
    a = request.args
    return jsonify(envios.destino(a.get("fornecedor"), a.get("ano"), a.get("mes"), a.get("parte"), int(a.get("id") or 0) or None))
# update 49: a viagem de cada lote (viagens.py): os lotes do ano, a busca por código, as etapas antes de sair, a chegada e os recibos da UPS
@app.get("/api/envios")
@_val
def api_envios(): return jsonify(viagens.ano(request.args.get("ano")))
@app.get("/api/envios/busca")
@_val
def api_envios_busca(): return jsonify(viagens.buscar(request.args.get("q")))
@app.post("/api/envios/atualizar")
@_val
def api_envios_atualizar(): return jsonify(viagens.atualizar(bool((request.get_json(force=True, silent=True) or {}).get("forcar"))))
@app.post("/api/envios/chegada")
@_val
def api_envios_chegada(): b = request.get_json(force=True) or {}; viagens.marcar_chegada(b.get("k"), b.get("data"), b.get("tracking")); return jsonify(ok=True)
@app.post("/api/envios/parada")
@_val
def api_envios_parada(): b = request.get_json(force=True) or {}; viagens.marcar_parada(b.get("k"), b.get("n"), b.get("data"), b.get("hora")); return jsonify(ok=True)
@app.post("/api/envios/aparte")
@_val
def api_envios_aparte(): b = request.get_json(force=True) or {}; viagens.responder(b.get("tracking"), b.get("resposta"), b.get("data"), b.get("obs")); return jsonify(ok=True)
@app.post("/api/envios/pasta")
@_val
def api_envios_pasta(): viagens.abrir_pasta((request.get_json(force=True) or {}).get("k")); return jsonify(ok=True)
@app.post("/api/envios/lotes/<int:lid>/etapa")
@_val
def api_envios_etapa(lid): return jsonify(viagens.marcar_etapa(lid, request.get_json(force=True) or {}))
@app.post("/api/envios/liberar")
@_val
def api_envios_liberar(): b = request.get_json(force=True) or {}; envios.liberar(b.get("sid"), b.get("fornecedor")); return jsonify(ok=True)
@app.post("/api/envios/lotes")
@_val
def api_envios_gerar(): return jsonify(envios.gerar(request.get_json(force=True) or {}, _quem()))
@app.get("/api/envios/lotes/<int:lid>")
@_val
def api_envios_lote(lid): return jsonify(envios.lote(lid))
@app.delete("/api/envios/lotes/<int:lid>")
@_val
def api_envios_descartar(lid): envios.descartar(lid); return jsonify(ok=True)
@app.post("/api/envios/lotes/<int:lid>/enviado")
@_val
def api_envios_enviado(lid):
    b = request.get_json(force=True, silent=True) or {}; return jsonify(envios.marcar_enviado(lid, b.get("data"), desfazer=bool(b.get("desfazer"))))
@app.put("/api/envios/lotes/<int:lid>/corpos")
@_val
def api_envios_corpos(lid): return jsonify(envios.salvar_corpos(lid, (request.get_json(force=True) or {}).get("corpos")))
@app.get("/api/envios/lotes/<int:lid>/arquivo/<chave>")
@_val
def api_envios_arquivo(lid, chave):
    p = envios.lote(lid)["arquivos"].get(chave)
    if not p or not os.path.isfile(p) or not envios._dentro(p, envios.RAIZ): raise LookupError("Planilha não encontrada na pasta do lote.")
    return send_file(p, as_attachment=True, download_name=os.path.basename(p))
@app.get("/api/envios/fornecedores")
@_val
def api_envios_forn(): return jsonify(envios.fornecedores())
@app.put("/api/envios/fornecedores/<path:sup>")
@_val
def api_envios_forn_salvar(sup): admin_only(); return jsonify(envios.salvar_fornecedor(sup, request.get_json(force=True) or {}))
@app.get("/api/envios/acompanhamento")
@_val
def api_envios_acomp(): return jsonify(envios.acompanhamento(request.args.get("ano")))
@app.put("/api/envios/acompanhamento/<int:sid>")
@_val
def api_envios_retorno(sid): envios.marcar_retorno(sid, request.get_json(force=True) or {}, _quem()); return jsonify(ok=True)

# ---- Plotly servido localmente (pip install plotly) — sem CDN, funciona atrás do firewall da empresa ----
@app.get("/vendor/plotly.min.js")
def vendor_plotly():
    try:
        import plotly, os as _os
        p = _os.path.join(_os.path.dirname(plotly.__file__), "package_data", "plotly.min.js")
        if _os.path.isfile(p): r = send_file(p, mimetype="application/javascript"); r.headers["Cache-Control"] = "public, max-age=86400"; return r
    except ImportError: pass
    abort(404)

# ---- Servidor SQL: sincronização, status e histórico ----
def _after_sync(result):
    try: shipments.sync(); goals.ensure(); envios.fotografar(); _aquecer(); viagens.atualizar(True)
    except Exception: pass
@app.get("/api/pipeline/status")
def api_pipe_status(): return jsonify(data_pipeline.status())
@app.post("/api/pipeline/sync")
def api_pipe_sync():
    st = data_pipeline.status()
    if not st["configured"]: return jsonify(error="Preencha DEV_DB_USER e DEV_DB_PASSWORD no arquivo .env e reinicie o sistema."), 400
    started = data_pipeline.sync_async(on_done=_after_sync, conn_factory=app.config.get("PIPELINE_CONN_FACTORY"))
    return jsonify(started=started, running=True, message=None if started else "Já existe uma sincronização em andamento.")
@app.get("/api/pipeline/runs")
def api_pipe_runs():
    runs = queries.q("SELECT id,started_at,finished_at,status,baseline,source_rows,items,events,new_items,removed_items,error,warnings FROM dev_sync_runs ORDER BY id DESC LIMIT 15")
    ds = queries.q("SELECT dataset,object,rows,status,note,at FROM ds_runs WHERE id IN (SELECT MAX(id) FROM ds_runs GROUP BY dataset) ORDER BY dataset")
    return jsonify(runs=runs, datasets=ds, tracking=goals.tracking_info())

# ---- Configurações de regras (aba Administração) ----
@app.get("/api/settings")
def api_settings():
    admin_only(); return jsonify(only_description=rules.only_desc(), goal_valid_user=rules.valid_user(), goal_basis=rules.goal_basis(), leadtime_meta_dias=__import__("leadtime").meta_dias(), validacao_ia=rules.validacao_ia(),
                                 eco_ia=eco.ia_ligada(), eco_time="\n".join(eco.time_eco()), envio_time="\n".join(envios.time_envio()),
                                 envio_meta_fob=envios.metas()["fob"], envio_meta_desenho=envios.metas()["desenho"], fornecedores=envios.fornecedores(),
                                 defaults={"only_description": "AMORTECEDOR", "goal_valid_user": "ITALOC", "goal_basis": "validacao", "leadtime_meta_dias": 180, "validacao_ia": False,
                                           "eco_ia": True, "eco_time": "\n".join(eco.TIME_PADRAO), "envio_meta_fob": 30, "envio_meta_desenho": 30})
@app.put("/api/settings")
def api_settings_set():
    admin_only(); b = request.get_json(force=True) or {}; u = (auth.current_user() or {}).get("username")
    if "only_description" in b: rules.set_setting("only_description", str(b["only_description"] or "").strip().upper()[:60], u)
    if "goal_valid_user" in b:
        v = str(b["goal_valid_user"] or "").strip().upper()[:40]
        if not v: return jsonify(error="Informe o usuário validador (ex.: ITALOC)."), 400
        rules.set_setting("goal_valid_user", v, u)
    if "goal_basis" in b:
        v = str(b["goal_basis"] or "").strip().lower()
        if v not in ("validacao", "recebido"): return jsonify(error="Base de contagem inválida (use «validacao» ou «recebido»)."), 400
        rules.set_setting("goal_basis", v, u)
    if "leadtime_meta_dias" in b:
        try: v = int(float(b["leadtime_meta_dias"]))
        except (TypeError, ValueError): v = 0
        if not 30 <= v <= 720: return jsonify(error="Meta de lead time inválida (use de 30 a 720 dias; padrão 180 = 6 meses)."), 400
        rules.set_setting("leadtime_meta_dias", str(v), u)
    if "validacao_ia" in b: rules.set_setting("validacao_ia", "1" if str(b["validacao_ia"]).strip().lower() in ("1", "true", "sim", "on") else "0", u)      # etapa 24: leitura pelo Claude (padrão desligada)
    if "eco_ia" in b: rules.set_setting("eco_ia", "1" if str(b["eco_ia"]).strip().lower() in ("1", "true", "sim", "on") else "0", u)      # update 26: tradução e resumo da ECO pelo Claude (padrão ligada)
    if "eco_time" in b:          # update 26: «Time da ECO» = cópia do e-mail
        import re as _re
        lst = [x.strip().lower() for x in _re.split(r"[\s,;]+", str(b["eco_time"] or "")) if x.strip()]
        ruins = [x for x in lst if not _re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", x)]
        if ruins: return jsonify(error=f"E-mail inválido no Time da ECO: {ruins[0]}"), 400
        rules.set_setting("eco_time", "\n".join(dict.fromkeys(lst)), u)
    if "envio_time" in b:          # update 32: «Time do envio de amostra» = cópia dos 3 e-mails do lote
        import re as _re
        lst = [x.strip().lower() for x in _re.split(r"[\s,;]+", str(b["envio_time"] or "")) if x.strip()]
        ruins = [x for x in lst if not _re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", x)]
        if ruins: return jsonify(error=f"E-mail inválido no Time do envio de amostra: {ruins[0]}"), 400
        rules.set_setting("envio_time", "\n".join(dict.fromkeys(lst)), u)
    for k, nome in (("envio_meta_fob", "do FOB"), ("envio_meta_desenho", "do desenho")):          # update 32: metas do acompanhamento dos envios
        if k in b:
            try: v = int(float(b[k]))
            except (TypeError, ValueError): v = 0
            if not 1 <= v <= 365: return jsonify(error=f"Meta {nome} inválida (use de 1 a 365 dias)."), 400
            rules.set_setting(k, str(v), u)
    db.rebuild_flags_view(); _memo.clear()
    return jsonify(only_description=rules.only_desc(), goal_valid_user=rules.valid_user(), goal_basis=rules.goal_basis(), leadtime_meta_dias=__import__("leadtime").meta_dias(), validacao_ia=rules.validacao_ia(),
                   eco_ia=eco.ia_ligada(), eco_time="\n".join(eco.time_eco()), envio_time="\n".join(envios.time_envio()), envio_meta_fob=envios.metas()["fob"], envio_meta_desenho=envios.metas()["desenho"])

# ---- Metas e validações ----
@app.get("/api/goals")
def api_goals():
    y = request.args.get("year"); out = goals.progress(y); out["tracking"] = goals.tracking_info(); out["years"] = sorted({datetime.date.today().year, out["year"], *[r["year"] for r in queries.q("SELECT DISTINCT year FROM goals")]}, reverse=True)
    return jsonify(out)
@app.put("/api/goals")
def api_goal_set():
    admin_only(); b = request.get_json(force=True) or {}
    try: goals.set_goal(b.get("year"), b.get("kind"), b.get("target"), b.get("prior_done"), b.get("note"))
    except ValueError as e: return jsonify(error=str(e)), 400
    return jsonify(goals.progress(b.get("year")))
@app.get("/api/goals/rd-validations")
def api_goal_rd_val(): return jsonify(goals.rd_validations(request.args.get("year")))
@app.get("/api/goals/validacoes")          # próximo update: DES e R-D numa lista, com os meses de cada validação (clique no gráfico de Metas filtra o mês)
def api_goal_validacoes(): return jsonify(goals.validacoes_ano(request.args.get("year")))
@app.get("/api/goals/events")
def api_goal_events(): return jsonify(goals.events_list(request.args.get("year"), request.args.get("kind"), max(request.args.get("limit", 80, type=int), 1)))
@app.get("/api/validations/pending")
def api_val_pending(): return jsonify(goals.pending_validations())
@app.post("/api/validations")
def api_val_send():
    b = request.get_json(force=True) or {}; u = auth.current_user()
    try: return jsonify(id=goals.send_validation(b.get("code"), b.get("kind"), (u or {}).get("username"), b.get("note"), b.get("sent_at")))
    except ValueError as e: return jsonify(error=str(e)), 400
@app.delete("/api/validations/<int:vid>")
def api_val_undo(vid): goals.undo_validation(vid); return jsonify(ok=True)

# ---- Dashboard, vendas e estoque ----
def _dashboard(y=""):
    def calc():
        funnel, fl, tot = {}, {}, {}
        for k in (kinds.DES, kinds.RD):       # cada barra do funil = itens distintos no status = total da lista DES/R-D com ?status= (test_24)
            fc = rd.facets(k); rank = data_pipeline.STATUS_RANK
            funnel[k] = sorted([{"status": r["v"], "n": r["n"]} for r in fc["status"]], key=lambda r: rank.get(r["status"], -1)); fl[k] = fc["flags"]; tot[k] = fc["total"]
        return dict(stats=db.stats(), goals=goals.progress(y or None), funnel=funnel, flags=fl, totals=tot, sales=analytics.sales_summary(), stock=analytics.stock_summary(),
                    system=queries.q("SELECT coalesce(system_type,'nd') s, COUNT(*) n FROM products GROUP BY 1"))
    return _ate_o_banco_mudar("dashboard", calc, y or "")
@app.get("/api/dashboard")
def api_dashboard():
    # pipeline (sincronização em curso) e rastreio são lidos na hora: mudam sem gravar no banco
    return jsonify(**_dashboard(request.args.get("year") or ""), tracking=goals.tracking_info(), pipeline=data_pipeline.status(), groups=statuses.public())
@app.get("/api/analytics/sales")
def api_sales(): return jsonify(analytics.sales_summary(int(request.args.get("months") or 12), int(request.args.get("top") or 10)))

# ---- Novos módulos: validações (metas), pedidos em aberto, vendas (Curva A), garantia, FOB ----
@app.get("/api/metas/validacoes")
def api_metas_valid(): return jsonify(metas.dashboard(request.args.get("year")))

@app.get("/api/pedidos-em-aberto")
def api_open_orders():
    a = request.args
    try: return jsonify(orders.payload(a.get("q"), a.get("fornecedor"), a.get("status"), a.get("recebidos") == "1", a.get("page") or 1, a.get("size") or 200, a.get("tipo") or "compra"))
    except ValueError as e: return jsonify(error=str(e)), 400

@app.post("/api/vendas/conciliar")
def api_vendas_conciliar():
    import conciliacao
    f = request.files.get("file")
    if not f or not f.filename: return jsonify(error="Envie o export do BI (VENDA_POR_SKU .xlsx ou .csv) no campo «file»."), 400
    try: return jsonify(conciliacao.vendas(f.stream, f.filename))
    except ValueError as e: return jsonify(error=str(e)), 400
    except Exception as e: return jsonify(error=f"Arquivo ilegível ({e.__class__.__name__}). Envie .xlsx ou .csv."), 400

@app.get("/api/pedidos/leadtime")
def api_leadtime():
    import leadtime
    try: return jsonify(leadtime.payload())
    except ValueError as e: return jsonify(error=str(e)), 400

@app.get("/api/pedidos/previsao/acerto")
def api_previsao_acerto():      # previsão × realizado (etapa 16 · A2)
    import leadtime
    return jsonify(leadtime.acerto())
@app.get("/api/pedidos/previsao/linhas")
def api_previsao_linhas():      # lista da previsão com filtros e atalhos (etapa 16 · A3/A4)
    import leadtime
    return jsonify(leadtime.previsao_linhas({k: request.args.get(k, "") for k in ("etapa", "fornecedor", "alerta", "q", "page")}))
@app.get("/api/pedidos/previsao")
def api_previsao():
    """Previsão de embarques e chegadas (etapas produção → mar → desembaraço medidas no histórico de cada fornecedor)."""
    import leadtime
    return jsonify(leadtime.forecast_cached())

@app.get("/api/vendas/resumo")
def api_vendas_resumo():
    return jsonify(curva_abc.overview(request.args.get("months") or 24, request.args.get("linhas"), busca=request.args.get("q")))

@app.get("/api/inmetro")          # update 8: aba Inmetro de Produtos e códigos
def api_inmetro():
    import inmetro
    f = {k: request.args.get(k, "") for k in ("sit", "familia", "forn", "q")}
    return jsonify(inmetro.tela(f, request.args.get("page", 1, type=int)))

# ---- update 9 · Monitoramento de IPI (ipi.py) ----
@app.get("/api/ipi")
def api_ipi(): return jsonify(**ipi.publico({k: request.args.get(k, "") for k in ("lista", "sit", "ipi", "q")}), proximos_aprovadores=rules.ipi_proximos_aprovadores())

@app.put("/api/ipi/proximos-aprovadores")          # ajuste do update 25: mostrar ou ocultar os próximos cadastros na tela dos aprovadores (só o administrador)
def api_ipi_proximos_aprovadores():
    admin_only(); b = request.get_json(force=True, silent=True) or {}
    rules.set_setting("ipi_proximos_aprovadores", "1" if b.get("mostrar") is True else "0", (auth.current_user() or {}).get("username"))
    return jsonify(ok=True, proximos_aprovadores=rules.ipi_proximos_aprovadores())

def _ipi_quem():
    """(chave do aprovador ou None, é o master?) do usuário logado."""
    u = auth.current_user(); k = ipi.aprovador_de(u)
    return k, auth.is_admin() and not k

def _ipi_link():
    """Endereço da tela dos aprovadores pela rede (para o aviso por e-mail); None se o acesso pela rede não estiver ativo.
    Update 20: sempre o endereço fixo (rules.endereco_celular), o mesmo do QR code."""
    c = _celular()
    return c["endereco"] + "/aprovacao-ipi" if c["ativo"] else None

@app.get("/api/ipi/aprovador")          # tela do perfil «Aprovador IPI» (update 19: cada um vê a sua etapa e os aprovados do mês)
def api_ipi_aprovador():
    u = auth.current_user(); k, master = _ipi_quem()
    d = ipi.aprovador(k, master, (u or {}).get("username"))
    voce = next(({"chave": a["chave"], "nome": a["nome"], "etapa": a["etapa"]} for a in ipi.APROVADORES if a["chave"] == k), None)
    return jsonify(**d, voce=voce, master=master, usuario=(u or {}).get("username"))          # update 25 · Q6: os próximos cadastros voltam (ipi.proximos)

_IPI_RESUMO = {}
@app.get("/api/ipi/resumo")          # update 11: número do botão «Aprovação de IPI» do topo (só administrador; guardado 60 s)
def api_ipi_resumo():
    admin_only()
    if time.time() - _IPI_RESUMO.get("t", 0) > 60:
        k = ipi.tela({})["kpi"]; _IPI_RESUMO.update(t=time.time(), d={"falta": k["aprovadores"], "total": k["aprovacao"]})
    return jsonify(_IPI_RESUMO["d"])

@app.post("/api/ipi/status")          # update 19: status manual da lista (liberar · aguardar · ja), só o administrador
def api_ipi_status():
    admin_only(); b = request.get_json(force=True) or {}; _IPI_RESUMO.clear()
    if b.get("acao") not in ("liberar", "aguardar", "ja"): return jsonify(error="Ação desconhecida."), 400
    try: r = ipi.acao(None, b["acao"], b.get("ids") or [], por=_quem(), admin=True)
    except ValueError as e: return jsonify(error=str(e)), 400
    if b["acao"] == "liberar" and r["ids"]:
        try: r["aviso"] = ipi.aviso(1, _ipi_link(), set(r["ids"]))["gmail"]          # rascunho para a Mariana e o Gabriel Santos (em teste)
        except ValueError: pass
    return jsonify(ok=True, **r)

@app.get("/api/ipi/aviso/<int:etapa>")          # update 19: rascunho do Gmail avisando a etapa 1 ou 2 dos itens que esperam por ela
def api_ipi_aviso(etapa):
    admin_only()
    try: return jsonify(ipi.aviso(etapa, _ipi_link()))
    except ValueError as e: return jsonify(error=str(e)), 400

def _ipi_prexx_ok():
    k, master = _ipi_quem()
    if not (master or k == ipi.PREXX): abort(403)

@app.post("/api/ipi/aprovador/prexx")          # update 19: «Enviar para a Prexx» (Mariana ou master): planilha + rascunho no Gmail de quem clica
def api_ipi_prexx():
    _ipi_prexx_ok(); b = request.get_json(force=True, silent=True) or {}
    try: return jsonify(ipi.prexx_preparar(set(map(str, b.get("ids") or [])) or None))
    except ValueError as e: return jsonify(error=str(e)), 400

@app.get("/api/ipi/aprovador/prexx.xlsx")
def api_ipi_prexx_xlsx():
    _ipi_prexx_ok(); ids = {i for i in (request.args.get("ids") or "").split(",") if i}
    try: bio, nome = ipi.prexx_planilha(ids or None)
    except ValueError as e: return jsonify(error=str(e)), 404
    return send_file(bio, as_attachment=True, download_name=nome, mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

@app.post("/api/ipi/aprovador/prexx/marcar")          # update 25: depois de «Enviar para a Prexx», itens → «Pendente aprovação Prexx» + registro do envio
def api_ipi_prexx_marcar():
    _ipi_prexx_ok(); b = request.get_json(force=True, silent=True) or {}; _IPI_RESUMO.clear()
    try: return jsonify(ok=True, **ipi.prexx_marcar(b.get("ids") or [], _quem()))
    except ValueError as e: return jsonify(error=str(e)), 400

@app.delete("/api/ipi/aprovador/prexx/envio/<int:eid>")          # update 25: «Desfazer» da marcação
def api_ipi_prexx_desfazer(eid):
    _ipi_prexx_ok(); _IPI_RESUMO.clear()
    try: return jsonify(ok=True, **ipi.prexx_desfazer(eid, _quem()))
    except ValueError as e: return jsonify(error=str(e)), 400

@app.post("/api/ipi/aprovador/acao")          # assinar · desfazer · outro · retirar · prexx (ipi.acao)
def api_ipi_aprovador_acao():
    b = request.get_json(force=True) or {}; u = auth.current_user(); quem = ipi.aprovador_de(u)
    if not quem and auth.is_admin() and b.get("como") in ipi.CHAVES: quem = b["como"]          # update 11: o master age como qualquer aprovador (fica «por <login>»)
    if b.get("acao") in ("liberar", "aguardar", "ja"): return jsonify(error="O status da lista muda pelo Monitoramento de IPI."), 400
    _IPI_RESUMO.clear()
    try:
        return jsonify(ok=True, **ipi.acao(quem, b.get("acao"), b.get("ids") or [], ipi.LEVE if b.get("ipi") == 10.4 else ipi.PESADO if b.get("ipi") == 2.6 else None,
                                           b.get("obs"), b.get("estado"), _quem(), admin=auth.is_admin()))
    except PermissionError as e: return jsonify(error=str(e)), 403
    except ValueError as e: return jsonify(error=str(e)), 400

@app.get("/api/ipi/aprovador/planilha.xlsx")          # «Baixar planilha» da tela dos aprovadores: os itens de agora no modelo IPI.xlsx
def api_ipi_aprovador_planilha():
    u = auth.current_user(); k, master = _ipi_quem()
    bio, nome = ipi.planilha_atual(ipi.aprovador(k, master, (u or {}).get("username"))["itens"])          # update 19: o que a pessoa vê
    return send_file(bio, as_attachment=True, download_name=nome, mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

@app.post("/api/ipi/envio")
def api_ipi_envio():
    admin_only()
    try: return jsonify(ipi.preparar_envio(_quem()))
    except ValueError as e: return jsonify(error=str(e)), 400

@app.get("/api/ipi/envio/<int:eid>.xlsx")
def api_ipi_envio_xlsx(eid):
    try: bio, nome = ipi.planilha(eid)
    except ValueError as e: return jsonify(error=str(e)), 404
    return send_file(bio, as_attachment=True, download_name=nome, mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

@app.post("/api/ipi/envio/<int:eid>/<acao>")
def api_ipi_envio_acao(eid, acao):
    admin_only()
    try:
        if acao == "confirmar": ipi.confirmar_envio(eid)
        elif acao == "cancelar": ipi.cancelar_envio(eid)
        else: abort(404)
    except ValueError as e: return jsonify(error=str(e)), 400
    return jsonify(ok=True)

@app.post("/api/ipi/resposta")          # resposta da aprovadora (lida no Gmail a pedido do usuário, ou colada na tela)
def api_ipi_resposta():
    admin_only(); b = request.get_json(force=True) or {}
    try: return jsonify(ipi.registrar_resposta(b.get("envio_id"), b.get("autor"), b.get("recebido_em"), b.get("texto") or "", _quem()))
    except (ValueError, TypeError) as e: return jsonify(error=str(e)), 400

@app.get("/aprovacao-ipi")
def aprovacao_ipi():
    u = auth.current_user(); ipi.visitou((u or {}).get("username"))          # update 19: base do «itens novos desde a sua última visita»
    return render_template("aprovacao_ipi.html", user=u, master=auth.is_admin())

@app.get("/api/vendas/uf")          # update 8: mapa da tela Vendas (peças e R$ por UF + os 10 códigos mais vendidos de cada UF)
def api_vendas_uf():
    try: return jsonify(curva_abc.por_uf(request.args.get("year"), request.args.get("month"), request.args.get("linhas"), busca=request.args.get("q")))
    except ValueError as e: return jsonify(error=str(e)), 400

@app.get("/api/vendas/busca")          # update 46: sugestões da busca que filtra a tela Vendas inteira
def api_vendas_busca(): return jsonify(curva_abc.sugestoes(request.args.get("q"), request.args.get("linhas")))

@app.get("/api/vendas/curva-a")
def api_curva_a():
    try: return jsonify(curva_abc.payload(request.args.get("year"), request.args.get("month"), request.args.get("limit"), request.args.get("linhas"), request.args.get("q")))
    except ValueError as e: return jsonify(error=str(e)), 400

@app.get("/api/estoque")
def api_estoque():              # vendas × estoque (etapa 16 · C2–C4)
    import estoque
    return jsonify(estoque.listing({k: request.args.get(k, "") for k in ("situacao", "classe", "q", "falta", "conta", "page")}))
@app.get("/api/garantias")
def api_garantias():            # tela Garantia: só o servidor (etapa 18 · Q1; garantias.build a cada sincronização); sem dados → available=False
    import garantias
    f = {k: request.args.get(k, "") for k in garantias.FILTROS}
    return jsonify(garantias.summary(f, request.args.get("page", 1, type=int)))

@app.get("/api/fob")
def api_fob_list():
    a = request.args; return jsonify(fob_merge.listing(a.get("q"), a.get("filtro") or "", a.get("page") or 1, a.get("size") or 100))

@app.put("/api/fob/<path:code>")          # update 11: muda o FOB de um fornecedor (valor null = volta ao da planilha); só administrador
def api_fob_editar(code):
    admin_only(); b = request.get_json(force=True) or {}
    try: return jsonify(ok=True, **fob_merge.editar(code, b.get("fornecedor"), b.get("valor"), _quem()))
    except ValueError as e: return jsonify(error=str(e)), 400

@app.post("/api/fob/import")
def api_fob_import():
    admin_only(); f = request.files.get("file")
    if not f or not f.filename: return jsonify(error="Envie a planilha FOB (.xlsx ou .csv) no campo «file»."), 400
    p = os.path.join(UPLOADS, "fob_" + uuid.uuid4().hex[:8] + os.path.splitext(f.filename)[1].lower()); os.makedirs(UPLOADS, exist_ok=True); f.save(p)
    try: return jsonify(fob_merge.apply_to_db(p))
    except ValueError as e: return jsonify(error=str(e)), 400
    finally: os.path.exists(p) and os.remove(p)

# ---- Pesquisa de preços na web (Compra de amostras) ----
@app.post("/api/prices/search")
def api_price_search():
    b = request.get_json(force=True) or {}
    try: return jsonify(price_search.search(b.get("refs"), int(b.get("limit") or 5), refresh=bool(b.get("refresh")), strict=b.get("strict", True), fetch=app.config.get("PRICE_FETCH")))
    except ValueError as e: return jsonify(error=str(e)), 400
@app.post("/api/prices/save")
def api_price_save():
    b = request.get_json(force=True) or {}
    try: return jsonify(id=price_search.save_quote(b.get("order_id"), b.get("price"), b.get("link"), b.get("chosen", True)))
    except ValueError as e: return jsonify(error=str(e)), 400

# ---- etapa 24 · próximo update Q1: o sistema roda sem a janela do cmd (pythonw); «Fechar o sistema» no topo encerra o servidor ----
@app.get("/api/sistema")          # update 5: seção «Sistema» de Configurações (o botão «Fechar o sistema» saiu da barra do topo)
def api_sistema():
    log = os.path.join(db.BASE, "data", "app_log.txt")
    return jsonify(aberto_em=datetime.datetime.strptime(ASSET_V, "%Y%m%d%H%M%S").isoformat(timespec="seconds"), endereco=request.host,
                   log="data\\app_log.txt" if os.path.isfile(log) else None, autofechar=bool(app.config.get("AUTOFECHAR")), celular=_celular())

# ---- update 8: fechar o sistema quando a última aba fecha (abas.py) e acesso pelo celular ----
_em_curso = [0]; _em_curso_lock = threading.Lock()
@app.before_request
def _conta_inicio():
    if request.path.startswith("/api/") and not request.path.startswith("/api/aba"):
        with _em_curso_lock: _em_curso[0] += 1
        g._psd_conta = True
@app.teardown_request
def _conta_fim(_exc=None):
    if g.pop("_psd_conta", None):
        with _em_curso_lock: _em_curso[0] -= 1

def _ocupado():
    """Sincronização, importação, backup ou qualquer outra requisição da API em andamento: o fechamento automático espera."""
    return bool(data_pipeline._STATE.get("running")) or _em_curso[0] > 0

@app.post("/api/aba")
def api_aba():
    """Sinal de cada página aberta: {id, ev: "ping" | "saiu"} (saiu vem por sendBeacon). Aba do PC = endereço local."""
    import abas
    b = request.get_json(force=True, silent=True) or {}
    if b.get("ev") == "saiu": abas.saiu(b.get("id"))
    else: abas.ping(b.get("id"), request.remote_addr in ("127.0.0.1", "::1"))
    return ("", 204)

def _enderecos():
    import socket
    try: ips = socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError: ips = []
    return sorted({i for i in ips if not i.startswith("127.")})

def _ip_atual(locais=None):
    """Update 24: o IP que o PC usa agora na rede (o da rota de saída: Wi-Fi ou cabo). Um socket UDP «conectado» não envia nada; só escolhe a interface.
    Sem rede: o primeiro IP que não seja 169.254 (endereço automático do Windows quando não há DHCP)."""
    import socket
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s: s.connect(("10.254.254.254", 1)); ip = s.getsockname()[0]
        if ip and not ip.startswith(("127.", "0.", "169.254.")): return ip
    except OSError: pass
    for i in (locais if locais is not None else _enderecos()):
        if not i.startswith("169.254."): return i
    return "127.0.0.1"

def _celular():
    """Update 24: o endereço é automático (o IP atual do PC). O IP escolhido à mão só vale enquanto o PC estiver com ele.
    «anterior»: o endereço usado no último convite, quando é outro (os links enviados com ele não abrem mais)."""
    host = app.config.get("HOST_ATIVO") or "127.0.0.1"; porta = app.config.get("PORTA_ATIVA") or 5000; locais = _enderecos()
    manual = rules.endereco_celular(); atual = _ip_atual(locais)
    ip = manual if manual and manual in locais else atual
    ult = (rules._setting("endereco_convites") or "").split("|")
    anterior = {"ip": ult[0], "em": ult[1] if len(ult) > 1 else ""} if ult[0] and ult[0] != ip else None
    return {"ligado": rules.acesso_celular(), "ativo": host not in ("127.0.0.1", "localhost", "::1"),
            "enderecos": [f"http://{i}:{porta}" for i in locais],
            "ip": ip, "endereco": f"http://{ip}:{porta}", "presente": ip in locais, "ips": [i for i in locais if not i.startswith("169.254.")],
            "auto": not manual, "manual": manual or None, "manual_ausente": bool(manual) and manual not in locais, "anterior": anterior}

@app.put("/api/sistema/celular")
def api_sistema_celular():
    admin_only(); b = request.get_json(force=True) or {}; quem = (auth.current_user() or {}).get("username")
    if "ligado" in b: rules.set_setting("acesso_celular", "1" if str(b.get("ligado")).strip().lower() in ("1", "true", "sim", "on") else "0", quem)
    if b.get("ip") == "auto": rules.set_setting("endereco_celular", "", quem)          # update 24: volta ao automático (o IP atual do PC)
    elif b.get("ip"):          # update 20: troca o endereço (só um IPv4 da rede local); update 24: vale enquanto o PC estiver com ele
        ip = str(b["ip"]).strip()
        if not re.fullmatch(r"(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)", ip) or ip.startswith("127."): return jsonify(error="Endereço inválido: use um IP da rede, como 192.168.11.107."), 400
        rules.set_setting("endereco_celular", ip, quem)
    return jsonify(_celular())

def _qr_url():
    """Update 20: o QR code leva ao endereço fixo + um caminho do próprio app (ex.: /login?u=mariana)."""
    d = request.args.get("d") or "/"
    if not d.startswith("/") or d.startswith("//"): d = "/"
    return _celular()["endereco"] + d

def _link_pessoal(usuario, role, endereco=None):
    """Update 25 · Q4: endereço dos próximos acessos. Aprovador IPI: o link pessoal /ipi/<usuário> (abre direto a aprovação); os outros: o app."""
    import urllib.parse
    e = endereco or _celular()["endereco"]
    return f"{e}/ipi/{urllib.parse.quote(usuario)}" if role == "aprovador_ipi" else e + "/"

def _convite_msg(usuario, url, ate, prox=None, ipi_=False):
    """Update 24 (Q5): o texto do convite. Update 25 · Q5: formatado para o WhatsApp (*negrito*, cada link na sua linha, passos numerados);
    o mesmo texto vai no «Copiar mensagem». Para o e-mail sai sem os asteriscos (_convite_txt_email) e em cartão HTML (_convite_html)."""
    d = datetime.datetime.fromisoformat(ate)
    linhas = ["*PERFECT Shock Data*", f"Olá, {usuario}! Seu acesso está pronto.", "", f"*1. Crie a sua senha* (vale até {d:%d/%m}):", url]
    if prox: linhas += ["", f"*2. Nos próximos acessos{', a aprovação de IPI' if ipi_ else ''}:*", prox]
    return "\n".join(linhas + ["", f"Usuário: *{usuario}*", "Abra no computador ou no celular conectado ao Wi-Fi da empresa."])

def _convite_txt_email(texto): return texto.replace("*", "")

def _convite_html(usuario, url, ate, prox, ipi_=False):
    """Update 25 · Q5: o e-mail formatado (cartão com o botão «Criar minha senha»), copiado como HTML para colar no rascunho do Gmail.
    Tabela com estilo na própria tag (é o que sobrevive ao colar); sem imagem nem degradê (o Gmail não busca imagem na rede da empresa)."""
    from html import escape as h
    d = datetime.datetime.fromisoformat(ate); u, lk, px = h(usuario), h(url, quote=True), h(prox, quote=True)
    faixa = "".join(f'<td style="height:4px;padding:0;background:{c}"></td>' for c in ("#64C4E9", "#E72B3B", "#F6A019", "#202D56"))
    lin = 'style="padding:8px 0;border-top:1px solid #DCE2EC'
    nota = '<br><span style="color:#5A6378;font-size:12.5px">abre direto a aprovação de IPI</span>' if ipi_ else ""
    return (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;border-collapse:collapse;font-family:\'Segoe UI\',Arial,sans-serif;color:#1B2238">'
            f'<tr><td style="background:#202D56;padding:18px 24px"><div style="color:#FFFFFF;font-size:20px;font-weight:700;letter-spacing:.08em">PERFECT</div>'
            f'<div style="color:#9FB3E0;font-size:12px;margin-top:2px">Shock Data</div></td></tr>'
            f'<tr><td style="padding:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>{faixa}</tr></table></td></tr>'
            f'<tr><td style="padding:24px;border:1px solid #DCE2EC;border-top:0">'
            f'<p style="margin:0 0 6px;font-size:20px;font-weight:600">Olá, {u}!</p>'
            f'<p style="margin:0 0 18px;font-size:15px;line-height:1.5;color:#3A4358">Seu acesso ao PERFECT Shock Data está pronto. Crie a sua senha pelo botão abaixo, no computador ou no celular conectado ao Wi-Fi da empresa.</p>'
            f'<a href="{lk}" style="display:inline-block;background:#202D56;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">Criar minha senha</a>'
            f'<p style="margin:10px 0 0;font-size:13px;color:#5A6378">O link vale até {d:%d/%m} e só funciona uma vez.</p>'
            f'<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:20px;width:100%;border-collapse:collapse;font-size:14px">'
            f'<tr><td {lin};color:#5A6378;width:9.5em">Usuário</td><td {lin};font-weight:600">{u}</td></tr>'
            f'<tr><td {lin};color:#5A6378">Próximos acessos</td><td {lin}"><a href="{px}" style="color:#2F4A8C">{px}</a>'
            f'{nota}</td></tr></table>'
            f'<p style="margin:18px 0 0;font-size:12px;color:#7A8291">Se o botão não abrir, copie este endereço no navegador: <span style="color:#2F4A8C">{lk}</span></p></td></tr></table>')

@app.post("/api/admin/users/<int:uid>/convite")
def api_convite(uid):
    """Update 24: gera o link de uso único da pessoa (cancela o anterior) e devolve a mensagem pronta, o WhatsApp e o rascunho do Gmail. Nada é enviado sozinho."""
    admin_only(); import urllib.parse
    u = next((x for x in auth.list_users() if x["id"] == uid), None)
    if not u: return jsonify(error="Usuário não encontrado."), 404
    try: tok, ate = auth.criar_convite(uid, (auth.current_user() or {}).get("username"))
    except ValueError as e: return jsonify(error=str(e)), 400
    c = _celular(); path = "/convite/" + tok; url = c["endereco"] + path; ap = u.get("role") == "aprovador_ipi"
    prox = _link_pessoal(u["username"], u.get("role"), c["endereco"]); texto = _convite_msg(u["username"], url, ate, prox, ap); email = _convite_txt_email(texto)
    rules.set_setting("endereco_convites", f"{c['ip']}|{datetime.date.today().isoformat()}", (auth.current_user() or {}).get("username"))          # para avisar quando o IP mudar
    tel = u.get("telefone") or ""; tel = ("55" + tel) if tel and len(tel) in (10, 11) else tel
    wa = f"https://wa.me/{tel}?text=" + urllib.parse.quote(texto)
    return jsonify(ok=True, usuario=u["username"], path=path, url=url, ate=ate, texto=texto, texto_email=email, html=_convite_html(u["username"], url, ate, prox, ap), proximo=prox,
                   whatsapp=wa, telefone=u.get("telefone"), email=u.get("email"),
                   gmail=ipi._gmail([u["email"]] if u.get("email") else [], [], "Seu acesso ao PERFECT Shock Data", email), celular=c)          # c de antes de gravar: «anterior» = o IP dos convites de antes

@app.get("/api/sistema/qr.svg")
def api_sistema_qr_svg():
    import segno, io
    buf = io.BytesIO(); segno.make(_qr_url(), error="m").save(buf, kind="svg", scale=8, border=2, dark="#202D56", light="#FFFFFF", xmldecl=False, svgns=True)
    r = app.response_class(buf.getvalue(), mimetype="image/svg+xml"); r.headers["Cache-Control"] = "no-store"; return r

@app.get("/api/sistema/qr.png")
def api_sistema_qr_png():
    import segno, io
    buf = io.BytesIO(); segno.make(_qr_url(), error="m").save(buf, kind="png", scale=12, border=3, dark="#202D56")
    nome = re.sub(r"[^\w.-]+", "_", (request.args.get("nome") or "acesso-celular"))[:40]
    r = app.response_class(buf.getvalue(), mimetype="image/png"); r.headers["Content-Disposition"] = f'attachment; filename="QR {nome}.png"'; return r

@app.post("/api/sistema/fechar")
def api_sistema_fechar():
    if app.config.get("TESTING"): return jsonify(ok=True, teste=True)          # nos testes não derruba o processo
    import threading, time
    def _sair():          # 27/11/2026: fechar no meio de uma sincronização deixava a trava e cortava a carga — espera ela terminar (até 15 min)
        t0 = time.time()
        while data_pipeline._STATE.get("running") and time.time() - t0 < 900: time.sleep(1)
        time.sleep(0.6); os._exit(0)
    threading.Thread(target=_sair, daemon=True).start()
    return jsonify(ok=True, espera_sincronizacao=bool(data_pipeline._STATE.get("running")))

def _ja_aberto(porta):
    """Já há um sistema respondendo nesta porta? (abrir de novo só abre o navegador)"""
    import socket
    with socket.socket() as s:
        s.settimeout(0.6)
        return s.connect_ex(("127.0.0.1", porta)) == 0

if __name__ == "__main__":
    import sys, threading, webbrowser
    porta = int(os.environ.get("PORT", 5000)); url = f"http://127.0.0.1:{porta}"
    _sem_janela = sys.stdout is None or sys.stderr is None
    if _sem_janela:          # aberto pelo pythonw (sem janela): as mensagens vão para data\app_log.txt
        os.makedirs(os.path.join(db.BASE, "data"), exist_ok=True)
        _log = open(os.path.join(db.BASE, "data", "app_log.txt"), "a", encoding="utf-8", buffering=1); sys.stdout = sys.stderr = _log
        print(f"\n=== {datetime.datetime.now():%d/%m/%Y %H:%M:%S} · sistema aberto ===")
    if _ja_aberto(porta):
        if os.environ.get("PSD_ABRIR") == "1": webbrowser.open(url)
        print("O sistema já está aberto nesta porta: só abri o navegador."); sys.exit(0)
    if os.environ.get("PSD_SCHEDULER", "on") != "off": data_pipeline.start_scheduler(on_done=_after_sync)      # sincronização diária automática (DEV_SYNC_HOURS, padrão 24)
    threading.Thread(target=_aquecer, daemon=True).start()
    if auth.enabled():          # update 20: contas dos aprovadores de IPI (sem senha; o administrador define a provisória em Configurações › Usuários)
        try:
            _novos = auth.garantir_aprovadores()
            if _novos: print("Contas criadas (perfil Aprovador IPI, sem senha ainda):", ", ".join(_novos))
        except Exception as e: print("Contas dos aprovadores:", e)
    if os.environ.get("PSD_ABRIR") == "1": threading.Timer(1.5, webbrowser.open, (url,)).start()
    host = os.environ.get("HOST") or ("0.0.0.0" if rules.acesso_celular() else "127.0.0.1")      # update 8: «Acesso pelo celular» atende a rede
    # update 8: pelo atalho (pythonw, sem janela) o sistema fecha sozinho quando a última aba fecha; PSD_AUTOFECHAR=0 desliga.
    # update 9: com o acesso pela rede ligado (aprovadores de IPI), não fecha sozinho — os outros aparelhos dependem do app aberto
    if _sem_janela and os.environ.get("PSD_AUTOFECHAR", "1") != "0" and host in ("127.0.0.1", "localhost"):
        import abas
        def _fechar_sozinho(): print(f"{datetime.datetime.now():%d/%m/%Y %H:%M:%S} · última aba fechada: sistema encerrado"); os._exit(0)
        app.config["AUTOFECHAR"] = True; abas.iniciar(_ocupado, _fechar_sozinho)
    app.config.update(HOST_ATIVO=host, PORTA_ATIVA=porta)
    app.run(host=host, port=porta, debug=False)
