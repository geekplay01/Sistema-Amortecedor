"""Update 26: módulo ECO (eco.py) — nº pela pasta, desenho atual achado em Desenhos pelo fornecedor, dicas dos impactos, textos (Claude substituído
por um dublê: nada sai do PC), F-101 gerado do modelo na pasta do mês, anexos do e-mail, desenho novo em Desenhos, rejeição, lista e rascunho no Gmail.
Banco e pastas temporários: a pasta das ECOs nunca é o G: real."""
import os, sys, io, json, shutil, tempfile, datetime, unittest, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from unittest import mock

class _Arq:
    def __init__(self, nome, dados): self.filename, self.dados = nome, dados
    def save(self, p):
        with open(p, "wb") as fh: fh.write(self.dados)

def _sem_google(t): raise ValueError("O Google Tradutor não respondeu (teste).")          # nada sai do PC nos testes

def _png(cor=(0, 0, 0), tam=(800, 560)):
    from PIL import Image, ImageDraw
    im = Image.new("RGB", tam, (255, 255, 255)); ImageDraw.Draw(im).rectangle([100, 100, 700, 300], outline=cor, width=6)
    b = io.BytesIO(); im.save(b, "PNG"); return b.getvalue()

class Regras(unittest.TestCase):
    def test_pastas_ao_lado_do_banco_e_nunca_o_g(self):
        import database as db, eco
        self.assertEqual(os.path.normcase(os.path.dirname(eco.DIR)), os.path.normcase(db.DATA_DIR))
        self.assertNotEqual(os.path.normcase(eco.RAIZ), os.path.normcase(eco.G_REAL))          # tests/__init__.py aponta o banco para o temporário

    def test_nomes_e_textos(self):
        import eco
        self.assertEqual(eco.posicao_en("REAR RH/LH SHOCK ABSORBER", ""), "REAR RH/LH")
        self.assertEqual(eco.posicao_en("", "AMORTECEDOR TRAS. LD/LE"), "REAR RH/LH")
        self.assertEqual(eco.posicao_en("", "AMORTECEDOR DIANTEIRO LD"), "FRONT RH")
        self.assertEqual(eco.posicao_en("", "BATENTE"), "")
        self.assertEqual(eco.forn_arquivo("E-WIN"), "EWIN"); self.assertEqual(eco.forn_arquivo("ZS"), "ZS"); self.assertEqual(eco.forn_arquivo("fect fabrica"), "FECT FABRICA")
        self.assertEqual(eco.nome_anexo("AMD0128", "E-WIN", "DYF51676", 5, ".pdf"), "AMD0128 - EWIN - DYF51676 - REV.05.pdf")
        self.assertEqual(eco.nome_anexo("PP041M", "APAX", "", 1, ".png"), "PP041M - APAX - REV.01.png")
        self.assertEqual(eco.nome_anexo("AMD0128", "E-WIN", "DYF51676", 5, ".pdf", "DES"), "DES - AMD0128 - EWIN - DYF51676 - REV.05.pdf")          # update 33
        e = {"dados": eco._completar({"numero": 19609, "fornecedor": "E-WIN", "itens": [{"code": "AMD0128", "forn_novo": "DYF51676", "rev_nova": 5}]})}
        self.assertEqual(eco.nome_eco(e), "F-101 ECO - 19609 - AMD0128 - EWIN - DYF51676 - REV.05")
        self.assertEqual(eco.resumo_regra("Inclusão da medida em destaque: entre a capa e a solda do suporte, mínimo de 13mm."),
                         "inclusão da medida em destaque: entre a capa e a solda do suporte, mínimo de 13mm")
        self.assertEqual(eco.resumo_regra("Inclusão da cota entre o suporte e a capa protetora: 13 mm mínimo, padronizada com o desenho ZS do mesmo item."),
                         "inclusão da cota entre o suporte e a capa protetora: 13 mm mínimo")
        self.assertFalse(eco.resumo_regra("Alteração " + "do comprimento total do amortecedor traseiro " * 3).endswith((" do", " o")))
        self.assertEqual([eco.saudacao(h) for h in (8, 13, 19)], ["Bom dia", "Boa tarde", "Boa noite"])
        self.assertIn("diante da medida entre o suporte.", eco.corpo_padrao("Medida entre o suporte", 9))
        self.assertIn("diante da ZS nova.", eco.corpo_padrao("ZS nova", 9))
        c = eco.corpo_padrao("inclusão da cota", 9)
        self.assertTrue(c.startswith("Bom dia, Douglas!\n\nEspero que estejam bem!\n\nSegue a ECO para aprovação diante da inclusão da cota."))
        self.assertTrue(c.endswith("Desde já agradeço!"))

class Fluxo(unittest.TestCase):
    def setUp(self):
        import database as db, data_pipeline as dp, eco, drawings, rules
        self.tmp = tempfile.mkdtemp(prefix="psd_eco_"); self.db = db
        self.raiz = os.path.join(self.tmp, "ECO - Control")
        self.ps = [mock.patch.object(db, "DB_PATH", os.path.join(self.tmp, "app.db")), mock.patch.object(eco, "DIR", os.path.join(self.tmp, "eco")),
                   mock.patch.object(eco, "RAIZ", self.raiz), mock.patch.object(eco, "_hoje", lambda: datetime.date(2026, 12, 8)),
                   mock.patch.object(drawings, "DIR", os.path.join(self.tmp, "drawings")), mock.patch.object(drawings, "TMP", os.path.join(self.tmp, "uploads"))]
        for p in self.ps: p.start()
        rules._CACHE.update(t=0.0, v={})
        db.init_db(); dp.Store(); db.migrate()
        nov = os.path.join(self.raiz, "ECO 2026", "2026.11 - Novembro"); os.makedirs(nov)
        for n in ("F-101 ECO - 19608 - PP041M - APAX - REV.00.xlsx", "F-101 ECO - 19608 - PP041M - APAX - REV.00.pdf", "F-101 ECO - 19598 - AMD0128 - EWIN- DYF51676 - REV.05.xlsx", "outro.txt"):
            open(os.path.join(nov, n), "wb").close()
        with db.session() as c:
            c.execute("INSERT INTO products(perfect_code,description,description_en) VALUES('AMD0128','AMORTECEDOR TRASEIRO LD/LE','REAR RH/LH SHOCK ABSORBER')")
            c.executemany("INSERT INTO supplier_items(supplier_name,erp_code,item_type,supplier_code,description) VALUES(?,?,?,?,?)",
                          [("ZHEJIANG CHANGJIN SHOCK ABSORBER CO.,LTD", "AMD0128", "PA", "DYF50603", "AMORTECEDOR TRAS. LD/LE"),
                           ("ZHEJIANG ZHENGSHENG SHOCK ABSORBER CO LT", "AMD0128", "PA", "DQ32713", "AMORTECEDOR TRAS. LD/LE")])
            c.executemany("INSERT INTO ds_compras(pedido,supplier,supplier_name,code,order_date,qty_pending,qty_transit,status) VALUES(?,?,?,?,?,?,?,?)",
                          [("006843", "E-WIN", "ZHEJIANG CHANGJIN", "MP-AMD0128", "2026-07-10", 500, 0, "PENDENTE"), ("006001", "E-WIN", "ZHEJIANG CHANGJIN", "MP-AMD0128", "2026-03-01", 0, 0, "ENTREGUE"),
                           ("007677", "ZS", "ZHEJIANG ZHENGSHENG", "AMD0128", "2026-10-26", 3400, 0, "PENDENTE")])
            c.execute("INSERT INTO ds_embarques(pedido,supplier,code,qty,eta_date,arrival_date,status_macro) VALUES('005999','E-WIN','MP-AMD0128',800,'2027-01-15',NULL,'02-Em trânsito')")
            c.execute("INSERT INTO ds_situacao(code,stock_total) VALUES('AMD0128',5481.9)")
            c.execute("INSERT INTO ds_vendas(code,qty,sale_date) VALUES('AMD0128',1200,'2026-10-01')")
        # desenhos vigentes em Desenhos: E-WIN REV.04 e ZS REV.06 (a revisão do Desenhos é por código, não por fornecedor)
        up = os.path.join(self.tmp, "up"); os.makedirs(up)
        for nome, cor in (("AMD0128 - EWIN - DYF50603 - REV.04.png", (0, 0, 200)), ("AMD0128 - ZS - DQ32713 - REV.06.png", (200, 0, 0))):
            p = os.path.join(up, nome)
            with open(p, "wb") as fh: fh.write(_png(cor))
            drawings.apply({"kind": "desenho", "files": [{"name": nome, "path": p, "source": None, "folder": ""}]})

    def tearDown(self):
        for p in self.ps: p.stop()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_prefixo_des_red(self):
        """Update 33 · Q4: DES/RED pela origem do desenho vigente do fornecedor; sem origem, pelo tipo do código em DES/R-D; sem nada, RED."""
        import eco
        self.assertEqual(eco.prefixo_origem("AMD0128", "E-WIN"), "RED")
        with self.db.session() as c:
            c.executemany("INSERT INTO rd_projects(code,suggestion,supplier) VALUES(?,?,?)", [("AMD0999", "des ", None), ("AMD0998", "DESENVOLVIMENTO", "ZS"), ("AMD0998", "REDESENVOLVIMENTO", "E-WIN")])
        self.assertEqual((eco.prefixo_origem("AMD0999", "ZS"), eco.prefixo_origem("", "ZS")), ("DES", "RED"))
        self.assertEqual((eco.prefixo_origem("AMD0998", "ZS"), eco.prefixo_origem("AMD0998", "EWIN"), eco.prefixo_origem("AMD0998", "XGM")), ("DES", "RED", "RED"))          # vale a linha do fornecedor
        with self.db.session() as c: c.execute("UPDATE drawing_files SET origin='DESENVOLVIMENTO' WHERE filename LIKE '%- ZS -%'")
        self.assertEqual((eco.prefixo_origem("AMD0128", "ZS"), eco.prefixo_origem("AMD0128", "E-WIN")), ("DES", "RED"))
        self.assertEqual(eco.prefixo_origem("AMD0128"), "DES")          # sem fornecedor: o desenho mais recente do código (o ZS, REV.06)

    def test_fluxo_completo(self):
        import eco, drawings, openpyxl
        from queries import q
        self.assertEqual(eco.proximo_numero(), 19609)
        self.assertEqual(eco.pasta_mes(criar=False), os.path.join(self.raiz, "ECO 2026", "2026.12 - Dezembro"))
        eid = eco.novo("teste"); e = eco.obter(eid)
        self.assertEqual((e["dados"]["numero"], e["dados"]["elaborador"], e["dados"]["revisor"], e["status"]), (19609, "Ítalo Cuellas", "Douglas Shiraishi", "rascunho"))
        # desenho novo: o nome traz código, fornecedor, código do fornecedor e revisão; o atual vem de Desenhos (o do E-WIN, não o ZS de revisão maior)
        e = eco.enviar_desenho(eid, 0, "proposto", _Arq("AMD0128 - EWIN - DYF51676 - REV.05.png", _png((0, 120, 0))))
        d = e["dados"]; it = d["itens"][0]
        self.assertEqual(d["fornecedor"], "E-WIN")
        self.assertEqual((it["code"], it["desc"], it["pos_en"], it["forn_atual"], it["forn_novo"], it["rev_atual"], it["rev_nova"]),
                         ("AMD0128", "AMORTECEDOR TRAS. LD/LE", "REAR RH/LH", "DYF50603", "DYF51676", 4, 5))
        self.assertEqual(e["atual_auto"]["nome"], "AMD0128 - EWIN - DYF50603 - REV.04.png"); self.assertTrue(d["pares"][0]["atual"]["file_id"])
        self.assertTrue(eco.imagem(eid, 0, "atual") and eco.imagem(eid, 0, "proposto"))
        with self.assertRaises(ValueError): eco.enviar_desenho(eid, 0, "proposto", _Arq("x.dwg", b"0"))
        # trocar o atual por outro de Desenhos e voltar
        zs = next(x for x in eco.item("AMD0128")["desenhos"] if x["fornecedor"] == "ZS")
        self.assertEqual(eco.usar_desenho(eid, 0, zs["id"])["dados"]["pares"][0]["atual"]["nome"], "AMD0128 - ZS - DQ32713 - REV.06.png")
        ew = next(x for x in eco.item("AMD0128")["desenhos"] if x["fornecedor"] == "E-WIN"); eco.usar_desenho(eid, 0, ew["id"])
        # dicas: nada vem marcado; o último pedido em aberto do fornecedor vai para a aba SUPPLIER
        dc = eco.dicas("AMD0128", "E-WIN")
        self.assertEqual(dc["ultimo_pedido"], {"numero": "006843", "data": "2026-07-10"})
        self.assertEqual(dc["transito"]["sugere"], "S"); self.assertIn("800", dc["transito"]["texto"]); self.assertEqual(dc["pedidos"]["sugere"], "S")
        self.assertIn("5.482", dc["estoque"]["texto"]); self.assertIn("1.200", dc["mercado"]["texto"]); self.assertIn("E-WIN, ZS", dc["fornecedor"]["texto"])
        self.assertEqual(eco.obter(eid)["dados"]["itens"][0]["imp"], {k: "" for k, *_ in eco.IMPACTOS})
        # textos: o Claude (dublê) traduz e resume; desligado, só o resumo pela regra
        e = eco.salvar(eid, {"descricao": "Inclusão da medida em destaque: entre a capa e a solda do suporte, mínimo de 13mm."})
        with mock.patch.object(eco, "ia_disponivel", lambda: {"ok": True, "ligada": True, "motivo": ""}), \
             mock.patch.object(eco, "_chamar_claude", lambda t: {"overview": "Inclusion of the highlighted dimension.", "resumo": "inclusão da cota de 13 mm."}) as _:
            s = eco.sugerir_textos(eid)
        self.assertEqual((s["fonte"], s["overview"], s["resumo"]), ("ia", "Inclusion of the highlighted dimension.", "inclusão da cota de 13 mm"))
        with mock.patch.object(eco, "ia_disponivel", lambda: {"ok": False, "ligada": False, "motivo": ""}), mock.patch.object(eco, "_traduzir_google", _sem_google):
            x = eco.sugerir_textos(eid)
            self.assertEqual((x["fonte"], x["overview"]), ("regra", "")); self.assertIn("Google", x["aviso"])
            self.assertTrue(x["traduzir"].startswith("https://translate.google.com/?sl=pt&tl=en&text=Inclus%C3%A3o"))
        # pendências: sem impactos não gera
        self.assertIn("Impactos: Estoque, Mercado, Trânsito, Pedidos, Fornecedor, Garantia", e["falta"])
        with self.assertRaises(ValueError): eco.gerar(eid, "teste", pdf=False)
        it = dict(e["dados"]["itens"][0]); it["imp"] = {"estoque": "A", "mercado": "D", "transito": "S", "pedidos": "S", "fornecedor": "S", "garantia": "1"}
        e = eco.salvar(eid, {"itens": [it], "prioridade": "c", "overview": s["overview"], "resumo": s["resumo"], "production": eco.PRODUCTION[0], "stock": eco.STOCK[0],
                             "ultimo_pedido": "006843", "ultimo_pedido_data": "2026-07-10"})
        self.assertEqual(e["falta"], [])
        self.assertEqual(e["dados"]["itens"][0]["imp"]["garantia"], "1"); self.assertEqual(e["dados"]["prioridade"], "C")
        # gerar: pasta do mês criada, xlsx no G:, anexos renomeados, desenho novo em Desenhos com fonte ECO e revisão acima da maior
        r = eco.gerar(eid, "teste", pdf=False)
        nome = "F-101 ECO - 19609 - AMD0128 - EWIN - DYF51676 - REV.05"
        pasta = os.path.join(self.raiz, "ECO 2026", "2026.12 - Dezembro")
        self.assertEqual(r["status"], "gerada"); self.assertTrue(os.path.isfile(os.path.join(pasta, nome + ".xlsx")))
        self.assertEqual(r["gerou"]["anexos"], ["RED - AMD0128 - EWIN - DYF51676 - REV.05.pdf", "RED - AMD0128 - EWIN - DYF50603 - REV.04.pdf"])          # update 33: DES/RED na frente; update 34: sempre PDF
        novos = q("SELECT f.filename, f.rev_num, f.source FROM drawing_files f JOIN drawing_links l ON l.file_id=f.id WHERE l.code='AMD0128' AND f.source='ECO'")
        self.assertEqual([(x["filename"], x["rev_num"]) for x in novos], [("RED - AMD0128 - EWIN - DYF51676 - REV.05.pdf", 7)])
        wb = openpyxl.load_workbook(os.path.join(pasta, nome + ".xlsx")); ws, sp = wb["ECO - PERFECT"], wb["ECO - SUPPLIER"]
        self.assertEqual((ws["C3"].value, ws["G3"].value, ws["C4"].value, ws["C5"].value, ws["N4"].value, ws["N5"].value, ws["E7"].value),
                         (19609, "C", "Ítalo Cuellas", "Douglas Shiraishi", "X", None, "E-WIN"))
        self.assertEqual(ws["G4"].value.date(), datetime.date(2026, 12, 8))
        self.assertEqual((ws["A10"].value, ws["D10"].value, ws["H10"].value, ws["I10"].value, ws["N10"].value), ("AMD0128\nAMORTECEDOR TRAS. LD/LE", 4, 5, "A", 1))
        self.assertTrue(ws.row_dimensions[11].hidden and ws.row_dimensions[12].hidden)
        self.assertIn("I10:I12", [str(v.sqref) for v in ws.data_validations.dataValidation])
        self.assertEqual((sp["E6"].value, sp["E7"].value, sp["E9"].value, sp["H9"].value.date()), ("Inclusion of the highlighted dimension.", eco.PRODUCTION[0], "006843", datetime.date(2026, 7, 10)))
        self.assertEqual((sp["A12"].value, sp["C12"].value, sp["E12"].value, sp["H12"].value, sp["J12"].value), ("AMD0128\nREAR RH/LH", "DYF50603", 4, "DYF51676", 5))
        self.assertEqual(sp["C3"].value, "='ECO - PERFECT'!C3:D3")          # o resto da aba SUPPLIER continua por fórmula
        self.assertEqual(len(ws._images), 3); self.assertEqual(len(sp._images), 3)          # logo + Atual + Proposto
        self.assertEqual((ws.print_area, sp.print_area), ("'ECO - PERFECT'!$A$1:$N$35", "'ECO - SUPPLIER'!$A$1:$N$25"))
        wb.close()
        with self.assertRaises(ValueError): eco.salvar(eid, {"descricao": "x"})          # gerada não muda (só o corpo do e-mail)
        # e-mail: só o rascunho (link do Gmail), para o Douglas com o time em cópia
        m = eco.obter(eid)["email"]
        self.assertEqual(m["assunto"], "ECO Nº 19609 - AMD0128 (inclusão da cota de 13 mm) - EWIN")
        self.assertEqual(m["para"], eco.PARA); self.assertEqual(m["cc"], eco.TIME_PADRAO)
        u = urllib.parse.parse_qs(urllib.parse.urlparse(m["gmail"]).query)
        self.assertEqual((u["view"], u["su"], u["to"]), (["cm"], [m["assunto"]], [eco.PARA])); self.assertIn("diante da inclusão da cota de 13 mm.", u["body"][0])
        # lista do ano: as da pasta e a do app (ligada ao arquivo)
        L = eco.listagem(2026)["linhas"]
        self.assertEqual([x["numero"] for x in L], [19609, 19608, 19598]); self.assertEqual(L[0]["id"], eid)
        self.assertEqual((L[1]["xlsx"] is not None, L[1]["pdf"] is not None, L[1]["fornecedor"]), (True, True, "APAX"))
        self.assertTrue(eco.arquivo(L[1]["pdf"]).endswith(".pdf"))
        with self.assertRaises(ValueError): eco.arquivo("..\\..\\app.db")
        self.assertEqual(eco.proximo_numero(), 19610)
        # nº já usado por outro arquivo: conflito com o próximo; mesmo nome na pasta: pergunta antes de substituir
        e2 = eco.nova_a_partir("teste", eid=eid); d2 = eco.obter(e2)["dados"]
        self.assertEqual((d2["numero"], d2["itens"][0]["rev_atual"], d2["itens"][0]["rev_nova"], d2["itens"][0]["forn_atual"], d2["fornecedor"]), (19610, 5, 6, "DYF51676", "E-WIN"))
        eco.salvar(e2, {"numero": 19609})
        e2d = eco.obter(e2); e2d["dados"]["descricao"] = "x"
        with mock.patch.object(eco, "pendencias", lambda e: []):
            self.assertEqual(eco.gerar(e2, "teste", pdf=False), {"conflito": True, "numero": 19609, "proximo": 19610})
        # rejeitada: mesmo nº, pasta e nome, X em Rejeitado
        r = eco.rejeitar(eid, "douglas", pdf=False)
        self.assertEqual(r["status"], "rejeitada"); self.assertTrue(r["email"]["assunto"].startswith("REJEITADA - "))
        wb = openpyxl.load_workbook(os.path.join(pasta, nome + ".xlsx"))
        self.assertEqual((wb["ECO - PERFECT"]["N4"].value, wb["ECO - PERFECT"]["N5"].value), (None, "X")); wb.close()
        self.assertEqual(len(q("SELECT 1 FROM drawing_files WHERE source='ECO'")), 1)          # refazer não sobe o desenho de novo
        # rascunho descartado sai do app (gerada não)
        eco.descartar(e2); self.assertFalse(os.path.isdir(os.path.join(eco.DIR, str(e2))))
        with self.assertRaises(ValueError): eco.descartar(eid)

    def test_mesmo_nome_na_pasta_pergunta(self):
        import eco
        eid = eco.novo("teste")
        eco.enviar_desenho(eid, 0, "proposto", _Arq("AMD0128 - EWIN - DYF51676 - REV.05.png", _png()))
        it = eco.obter(eid)["dados"]["itens"][0]; it["imp"] = {k: op[0][0] for k, _c, _t, op in eco.IMPACTOS}
        eco.salvar(eid, {"itens": [it], "prioridade": "S", "descricao": "Alteração.", "overview": "Change.", "resumo": "alteração", "production": eco.PRODUCTION[1], "stock": eco.STOCK[2]})
        pasta = eco.pasta_mes(); nome = eco.nome_eco(eco._row(eid))
        open(os.path.join(pasta, nome + ".pdf"), "wb").close()
        with mock.patch.object(eco, "_numero_usado", lambda n, e: False):
            self.assertEqual(eco.gerar(eid, pdf=False)["existe"], True)
            self.assertEqual(eco.gerar(eid, pdf=False, sobrescrever=True)["status"], "gerada")
        self.assertEqual(eco.obter(eid)["dados"]["ultimo_pedido"], "")          # sem último pedido informado: «-» no F-101

    def test_par_medidas_envio_e_itens_alterados(self):
        """Update 27: o par LD/LE entra como 2º item com o vigente dele; medidas da família da última validação geram a 1ª frase e o resumo;
        marcas vão no F-101 e no anexo (Desenhos recebe o limpo); Google Tradutor; «Enviada» com desfazer; lista dos itens alterados e o Excel."""
        import eco, drawings, exporter, openpyxl
        from queries import q
        with self.db.session() as c:
            c.execute("INSERT INTO products(perfect_code,description) VALUES('AMD0612','AMORTECEDOR DIANT. LD')")
            c.execute("INSERT INTO products(perfect_code,description) VALUES('AMD0613','AMORTECEDOR DIANT. LE')")
            c.execute("INSERT INTO side_pairs(right_product_id,left_product_id) SELECT a.id, b.id FROM products a, products b WHERE a.perfect_code='AMD0612' AND b.perfect_code='AMD0613'")
            c.execute("INSERT INTO validacoes(kind,code,supplier,family,updated_at) VALUES('des','AMD0612','E-WIN','ESTRUTURAL','2026-12-03T10:00:00')")
        up = os.path.join(self.tmp, "up2"); os.makedirs(up)
        for nome in ("AMD0612 - EWIN - DYF40211 - REV.03.png", "AMD0613 - EWIN - DYF40212 - REV.03.png"):
            p = os.path.join(up, nome)
            with open(p, "wb") as fh: fh.write(_png())
            drawings.apply({"kind": "desenho", "files": [{"name": nome, "path": p, "source": None, "folder": ""}]})
        eid = eco.novo("teste")
        e = eco.enviar_desenho(eid, 0, "proposto", _Arq("AMD0612 - EWIN - DYF40388 - REV.04.png", _png((0, 120, 0))))
        d = e["dados"]
        self.assertEqual({k: d["par_lado"][k] for k in ("code", "lado", "meu", "fonte", "incluido")}, {"code": "AMD0613", "lado": "LE", "meu": "LD", "fonte": "planilha Lados", "incluido": True})
        i1 = d["itens"][1]
        self.assertEqual((i1["code"], i1["par_de"], i1["desc"], i1["rev_atual"], i1["rev_nova"], i1["forn_atual"], i1["forn_novo"]), ("AMD0613", "AMD0612", "AMORTECEDOR DIANT. LE", 3, 4, "DYF40212", ""))
        self.assertEqual((d["pares"][1]["atual"]["nome"], d["pares"][1]["proposto"]["nome"]), ("AMD0613 - EWIN - DYF40212 - REV.03.png", ""))
        self.assertEqual((d["familia"], d["familia_fonte"]), ("ESTRUTURAL", "da última validação do AMD0612 (03/12/2026)"))
        self.assertIn("Desenho novo do LE", e["falta"])
        # medida alterada: 1ª frase da descrição e resumo; marca no desenho novo do LD
        # update 28: região [x, y, largura, altura] por par e por desenho; arrastada ao contrário vale; par que não existe e região minúscula não ficam
        REG, REGA = [0.4, 0.25, 0.2, 0.1], [0.1, 0.6, 0.3, 0.2]
        e = eco.salvar(eid, {"medidas": [{"nome": "LMAX", "atual": "455", "nova": "460",
                                          "pos": {"0:proposto": REG, "0:atual": [0.4, 0.8, -0.3, -0.2], "9:proposto": REG, "0:x": REG, "1:atual": [0.1, 0.1, 0.001, 0.2]}}]})
        d = e["dados"]
        self.assertEqual((d["descricao"], d["resumo"]), ("Alteração da medida LMAX: 455 → 460 mm.", "alteração da medida LMAX (455 → 460 mm)"))
        self.assertEqual(d["medidas"][0]["pos"], {"0:proposto": REG, "0:atual": REGA})
        self.assertEqual(eco._regiao([0.5, 0.3]), [0.48, 0.28, 0.04, 0.04])          # o ponto do update 27 vira um quadrado pequeno
        # o mesmo desenho do LD vale para o LE (as regiões do desenho novo vêm junto)
        e = eco.copiar_desenho(eid, 1, 0); d = e["dados"]
        self.assertEqual((d["pares"][1]["proposto"]["nome"], d["itens"][1]["forn_novo"], d["medidas"][0]["pos"]["1:proposto"]), ("AMD0612 - EWIN - DYF40388 - REV.04.png", "DYF40388", REG))
        self.assertNotIn("Desenho novo do LE", e["falta"])
        # texto digitado depois da 1ª frase fica; a frase e o resumo seguem as medidas; o resumo digitado fica
        eco.salvar(eid, {"descricao": d["descricao"] + " Conforme o desenho do fornecedor."})
        d = eco.salvar(eid, {"medidas": [{"nome": "LMAX", "atual": "455", "nova": "462", "pos": {"0": [0.5, 0.3], "0:atual": REGA}}, {"nome": "Altura do suporte", "nova": "13", "livre": True}]})["dados"]
        self.assertEqual(d["medidas"][0]["pos"], {"0:proposto": [0.48, 0.28, 0.04, 0.04], "0:atual": REGA})
        self.assertEqual(d["descricao"], "Alteração da medida LMAX: 455 → 462 mm; inclusão da medida Altura do suporte: 13 mm. Conforme o desenho do fornecedor.")
        self.assertEqual(d["resumo"], "alteração das medidas LMAX e Altura do suporte")
        eco.salvar(eid, {"resumo": "padronização do LMAX"})
        self.assertEqual(eco.salvar(eid, {"medidas": d["medidas"][:1]})["dados"]["resumo"], "padronização do LMAX")
        self.assertEqual(eco.textos_medidas([{"nome": "Ø HASTE", "atual": "Ø20", "nova": "Ø22"}]), ("Alteração da medida Ø HASTE: Ø20 → Ø22.", "alteração da medida Ø HASTE (Ø20 → Ø22)"))
        self.assertEqual(eco.textos_medidas([{"nome": "LMIN", "atual": "290"}])[1], "exclusão da medida LMIN (290 mm)")
        # Google Tradutor quando o Claude não está pronto
        with mock.patch.object(eco, "ia_disponivel", lambda: {"ok": False, "ligada": True, "motivo": "x"}), mock.patch.object(eco, "_traduzir_google", lambda t: "Change of the LMAX dimension."):
            s = eco.sugerir_textos(eid)
        self.assertEqual((s["fonte"], s["overview"], s["resumo"]), ("google", "Change of the LMAX dimension.", "alteração da medida LMAX (455 → 462 mm)"))
        e = eco.salvar(eid, {"overview": s["overview"], "overview_fonte": "google"})
        self.assertEqual((e["dados"]["overview_fonte"], e["dados"]["overview_auto"]), ("google", "Change of the LMAX dimension."))
        self.assertEqual(eco.salvar(eid, {"overview": "Change of LMAX."})["dados"]["overview_fonte"], "")          # digitado: deixa de ser do Google
        # tirar e devolver o par
        e = eco.salvar(eid, {"par": False}); d = e["dados"]
        self.assertEqual((len(d["itens"]), len(d["pares"]), d["par_lado"]["incluido"]), (1, 1, False))
        self.assertFalse(eco.imagem(eid, 1, "atual"))
        d = eco.salvar(eid, {"par": True})["dados"]
        self.assertEqual((len(d["itens"]), d["itens"][1]["code"], d["pares"][1]["atual"]["nome"]), (2, "AMD0613", "AMD0613 - EWIN - DYF40212 - REV.03.png"))
        eco.copiar_desenho(eid, 1, 0)
        # gerar: 2 itens no F-101, anexo do desenho novo marcado (PDF), Desenhos recebe o arquivo limpo nos dois códigos
        it = eco.obter(eid)["dados"]["itens"]
        for x in it: x["imp"] = {k: op[0][0] for k, _c, _t, op in eco.IMPACTOS}
        e = eco.salvar(eid, {"itens": it, "prioridade": "B", "production": eco.PRODUCTION[0], "stock": eco.STOCK[0]})
        self.assertEqual(e["falta"], [])
        with mock.patch.object(eco, "_numero_usado", lambda n, e: False):
            r = eco.gerar(eid, "teste", pdf=False)
        self.assertEqual((r["status"], r["situacao"], r["situacao_label"]), ("gerada", "aguardando", "Aguardando o Doug"))
        wb = openpyxl.load_workbook(os.path.join(eco.pasta_mes(), r["xlsx"]))
        self.assertEqual((wb["ECO - PERFECT"]["A10"].value, wb["ECO - PERFECT"]["A11"].value), ("AMD0612\nAMORTECEDOR DIANT. LD", "AMD0613\nAMORTECEDOR DIANT. LE")); wb.close()
        self.assertIn("RED - AMD0613 - EWIN - DYF40388 - REV.04.pdf", r["gerou"]["anexos"])
        import pypdfium2 as pdfium
        for anexo in ("RED - AMD0612 - EWIN - DYF40388 - REV.04.pdf", "RED - AMD0612 - EWIN - DYF40211 - REV.03.pdf"):          # o novo e o anterior saem marcados, em PDF
            doc = pdfium.PdfDocument(os.path.join(eco.DIR, str(eid), "anexos", anexo))
            try: im = doc[0].render(scale=1).to_pil().convert("RGB"); self.assertEqual(len(doc), 1)
            finally: doc.close()
            self.assertTrue(any(r > 190 and g < 90 and b < 100 for _n, (r, g, b) in im.getcolors(1 << 22)), anexo)          # a borda vermelha da região
        limpos = q("SELECT l.code, f.stored_name, f.ext FROM drawing_files f JOIN drawing_links l ON l.file_id=f.id WHERE f.source='ECO' ORDER BY l.code")
        self.assertEqual([(x["code"], x["ext"]) for x in limpos], [("AMD0612", ".pdf"), ("AMD0613", ".pdf")])
        doc = pdfium.PdfDocument(os.path.join(drawings.DIR, limpos[0]["stored_name"]))
        try: im = doc[0].render(scale=1).to_pil().convert("RGB")
        finally: doc.close()
        self.assertFalse(any(r > 190 and g < 90 and b < 100 for _n, (r, g, b) in im.getcolors(1 << 22)))          # Desenhos recebe o limpo (sem a marca)
        # enviada ao Douglas (o app só registra) e desfazer
        with self.assertRaises(ValueError): eco.marcar_enviada(eco.novo("teste"))
        self.assertEqual(eco.marcar_enviada(eid, "teste")["situacao"], "enviada")
        self.assertTrue(next(l for l in eco.listagem(2026)["linhas"] if l.get("id") == eid)["enviada"])
        # itens alterados: uma linha por item (o par com a indicação), filtros e contagem
        L = eco.itens_alterados({})
        self.assertEqual([(l["code"], l["par_de"], l["situacao"]) for l in L["linhas"]], [("AMD0612", "", "enviada"), ("AMD0613", "AMD0612", "enviada")])
        self.assertEqual((L["contagem"]["enviada"], L["contagem"]["rascunho"], L["ecos"], L["medidas"], L["anos"]), (2, 0, 1, ["LMAX"], ["2026"]))
        self.assertEqual(eco.itens_alterados({"medida": "LMIN"})["total"], 0)
        self.assertEqual(eco.itens_alterados({"q": "amd0613", "situacao": "enviada"})["total"], 1)
        self.assertEqual(eco.itens_alterados({"situacao": "aguardando"})["contagem"]["enviada"], 2)
        self.assertEqual(eco.marcar_enviada(eid, "teste", desfazer=True)["situacao"], "aguardando")
        bio, nome = exporter.build("itens-alterados", {"medida": "LMAX"}, usuario="teste")
        self.assertIn("Itens alterados", nome)
        ws = openpyxl.load_workbook(bio).worksheets[0]
        txt = [str(c.value) for row in ws.iter_rows() for c in row if c.value is not None]
        self.assertIn("LMAX: 455 → 462", txt); self.assertIn("Aguardando o Doug", txt)

if __name__ == "__main__": unittest.main()
