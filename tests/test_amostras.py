"""Update 46: Compra de amostras em lote (amostras.py): arquivar, restaurar, excluir de vez, cotação para o Douglas e SCs.
Banco e pasta temporários. Nada é enviado: o e-mail é um link de rascunho do Gmail."""
import os, sys, tempfile, datetime, unittest, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from unittest import mock

PEDIDOS = [  # id, código, etapa, SC, aplicação, lado, preço escolhido
    (1, "amd0901", "cotacao", None, "FIAT - STRADA - DIANT. LD - 2020/2026", "direito", 100.5),
    (2, "AMD0902", "cotacao", "", "FIAT - STRADA - TRAS. LD/LE - 2020/2026", "ambos", 200),
    (3, "AMD0903", "cotacao", None, None, None, None),
    (4, "AMD0904", "finalizado", "7626", "HILUX", "direito", 300),
    (5, "AMD0905", "chegou", "7627", "HILUX", "direito", 400)]

class Amostras(unittest.TestCase):
    def setUp(self):
        import database as db, data_pipeline as dp, amostras, envios, rules
        self.tmp = tempfile.mkdtemp(prefix="psd_amostras_"); self.db = db; self.a = amostras; self.hoje = datetime.date(2026, 12, 28)
        self.ps = [mock.patch.object(db, "DB_PATH", os.path.join(self.tmp, "app.db")), mock.patch.object(amostras, "DIR", os.path.join(self.tmp, "cotacoes")), mock.patch.object(envios, "_PRONTA", {}),
                   mock.patch.object(amostras, "_hoje", lambda: self.hoje), mock.patch.object(amostras, "_agora", lambda: datetime.datetime(2026, 12, 28, 9, 30))]
        for p in self.ps: p.start()
        rules._CACHE.update(t=0.0, v={}); db.init_db(); dp.Store(); db.migrate()
        with db.session() as c:
            for i, code, st, sc, ap, lado, preco in PEDIDOS:
                c.execute("INSERT INTO sample_orders(id,perfect_code,stage,sc_number,application,side,sample_code,month,ship_code,notes) VALUES(?,?,?,?,?,?,?,?,?,?)", (i, code, st, sc, ap, lado, f"M{i}", "outubro", "D-" + code.upper(), "=1+1" if i == 1 else None))
                if preco: c.execute("INSERT INTO sample_quotes(order_id,price,link,chosen) VALUES(?,?,?,1)", (i, preco, "https://loja/x")); c.execute("INSERT INTO sample_quotes(order_id,price,link,chosen) VALUES(?,?,?,0)", (i, preco + 50, None))

    def tearDown(self):
        for p in reversed(self.ps): p.stop()

    def _ids(self, **f):
        import queries
        return {r["id"] for r in queries.samples(f)["rows"]}

    def test_arquivar_restaurar_e_excluir(self):
        import queries, orders, exporter, purchases
        self.assertEqual(self.a.arquivar([4, 5, 4]), 2)
        self.assertEqual((self._ids(), self._ids(arquivados=1)), ({1, 2, 3}, {4, 5}))
        self.assertEqual(queries.samples({})["totals"]["chosen"], 300.5)
        self.assertEqual(exporter._samples({})[1], 3)          # fora do Excel
        self.assertEqual(self.a.excluir([1, 4]), 1)          # só o arquivado sai de vez
        self.assertEqual(self._ids(), {1, 2, 3})
        self.assertEqual(queries.q("SELECT COUNT(*) n FROM sample_quotes WHERE order_id=4")[0]["n"], 0)
        self.assertEqual(self.a.restaurar([5, 1]), 1)
        self.assertEqual({r["id"]: r["stage"] for r in queries.samples({})["rows"]}[5], "chegou")          # volta na mesma etapa
        self.a.arquivar([1, 5])
        self.assertEqual(purchases.state_of(purchases._orders()["AMD0901"]), "comprada")          # arquivado em «Cotação» também não volta às sugestões
        df = orders.amostras_df(); self.assertFalse(bool(df[df.codigo == "AMD0905"].em_aberto.iloc[0]))
        with self.assertRaises(ValueError): self.a.arquivar([])
        with self.assertRaises(ValueError): self.a.lote({"acao": "sumir", "ids": [1]})

    def test_arquivado_e_o_envio_de_amostra(self):
        import shipments
        from queries import q
        self.a.arquivar([5]); shipments.sync()
        self.assertEqual(q("SELECT COUNT(*) n FROM sample_shipments")[0]["n"], 0)          # arquivado em «Chegou» não cria envio
        self.a.restaurar([5]); shipments.sync(); self.a.arquivar([5]); shipments.sync()
        self.assertEqual(q("SELECT COUNT(*) n FROM sample_shipments")[0]["n"], 0)          # update 49: nem o ativo em «Chegou» cria envio sozinho
        with self.db.session() as c: c.execute("INSERT INTO sample_shipments(order_id,perfect_code,status,origin) VALUES(5,'AMD0905','pendente_projeto','compra')")
        shipments.sync(); self.assertEqual([r["order_id"] for r in q("SELECT order_id FROM sample_shipments")], [5])          # o vínculo que já existe fica

    def test_levar_para_o_envio_e_desfazer(self):
        """Update 49 · Q1: só «Aprovado» com código; cria o envio liberado (ou libera o que já existia) para o fornecedor escolhido, e «Desfazer» volta."""
        import shipments
        from queries import q
        with self.assertRaises(ValueError): self.a.lote({"acao": "envio", "ids": [5], "fornecedor": "ZS"})          # está em «Chegou»
        with self.db.session() as c:
            c.execute("UPDATE sample_orders SET stage='aprovado' WHERE id IN (1,2)")
            c.execute("INSERT INTO sample_shipments(id,order_id,perfect_code,status,origin,supplier) VALUES(90,2,'AMD0902','pendente_projeto','compra','XGM')")
        r = self.a.lote({"acao": "envio", "ids": [1, 2], "fornecedor": "ZS"}); env = lambda: {s["order_id"]: (s["supplier"], bool(s["liberado_em"])) for s in q("SELECT * FROM sample_shipments")}
        self.assertEqual((r["n"], env()), (2, {1: ("ZS", True), 2: ("ZS", True)}))
        with self.assertRaises(ValueError): self.a.lote({"acao": "envio", "ids": [1], "fornecedor": "ZS"})          # já está no envio
        self.a.lote({"acao": "desfazer_envio", "itens": r["antes"]}); self.assertEqual(env(), {2: ("XGM", False)})

    def test_datas_pela_sc_do_servidor(self):
        """Update 49: a compra e a chegada vêm do pedido do servidor (SC + D-AMD…), só onde o app não tem, sem mudar a etapa."""
        from queries import q
        with self.db.session() as c:
            c.execute("INSERT INTO sample_shipments(order_id,perfect_code,status,origin) VALUES(5,'AMD0905','pendente_projeto','compra')")
            c.execute("INSERT INTO ds_compras(code,order_date,received_date,extra) VALUES('D-AMD0905','2026-11-03','2026-11-20','{\"NUM_SC\": \"007627\"}'),('D-AMD0904','2026-11-03',NULL,'{\"NUM_SC\": \"999\"}')")
        self.assertEqual(self.a.do_servidor(), {"compra": 1, "chegada": 1}); o = {r["id"]: r for r in q("SELECT * FROM sample_orders")}
        self.assertEqual((o[5]["bought_at"], o[5]["stage"], o[4]["bought_at"]), ("2026-11-03", "chegou", None)); self.assertEqual(self.a.do_servidor(), {"compra": 0, "chegada": 0})

    def test_marcar_chegada_e_desfazer(self):
        """Update 48: «SC aberta» → «Chegou» em lote, e «Desfazer». Update 49: a chegada não cria envio."""
        import shipments
        from queries import q
        with self.db.session() as c:
            c.execute("UPDATE sample_orders SET stage='sc_aberta' WHERE id IN (1,2)")
            c.execute("INSERT INTO sample_shipments(id,order_id,perfect_code,status,origin) VALUES(90,2,'AMD0902','pendente_projeto','compra')")
        with self.assertRaises(ValueError): self.a.lote({"acao": "chegada", "ids": [1, 3]})          # o 3 está em «Cotação»: ninguém muda
        etapa = lambda: {r["id"]: r["stage"] for r in q("SELECT id,stage FROM sample_orders")}
        self.assertEqual(etapa()[1], "sc_aberta")
        r = self.a.lote({"acao": "chegada", "ids": [1, 2]})
        self.assertEqual((etapa()[1], etapa()[2], r["n"]), ("chegou", "chegou", 2))
        self.assertEqual(q("SELECT status FROM sample_shipments WHERE order_id=1"), [])
        self.assertEqual(self.a.lote({"acao": "desfazer_chegada", "itens": r["antes"]})["n"], 2)
        self.assertEqual((etapa()[1], etapa()[2], etapa()[5]), ("sc_aberta", "sc_aberta", "chegou"))
        self.assertNotIn(1, {s["order_id"] for s in q("SELECT order_id FROM sample_shipments")}); self.assertEqual(q("SELECT id FROM sample_shipments WHERE order_id=2")[0]["id"], 90)

    def test_reimportar_nao_recria_o_arquivado(self):
        import loaders
        from queries import q
        for sync in (True, False):
            with self.db.session() as c:
                c.execute("INSERT OR IGNORE INTO sources(id,name) VALUES(77,'Compra')"); c.execute("UPDATE sample_orders SET source_id=77")
                c.execute("UPDATE sample_orders SET archived_at='2026-12-28' WHERE id=4")
                x = loaders.Ctx(c, 77, "Compra", sync=sync)
                loaders.L_amostras(x, [{"perfect_code": "AMD0904", "sample_code": "M4", "finished": "SIM"}])
            self.assertEqual([(r["id"], bool(r["archived_at"])) for r in q("SELECT id,archived_at FROM sample_orders WHERE perfect_code='AMD0904'")], [(4, True)], f"sync={sync}")

    def test_cotacao_planilha_e_email(self):
        from openpyxl import load_workbook
        c = self.a.cotacao()
        self.assertEqual([(i["code"], i["preco"]) for i in c["itens"]], [("AMD0901", 100.5), ("AMD0902", 200), ("AMD0903", None)])          # sem preço no fim
        self.assertEqual((c["arquivo"], c["para"], c["assunto"]), ("Cotacao - AMD - 28.12 - REV.00.xlsx", "douglas.jose@perfectbrasil.com.br", "Cotação - Amortecedores - 28/12"))
        self.assertTrue(c["corpo"].startswith("Bom dia, Douglas!")); self.assertTrue(c["cc"])
        with self.assertRaisesRegex(ValueError, "AMD0903"): self.a.gerar([1, 3])
        with self.assertRaisesRegex(ValueError, "Atualize"): self.a.gerar([1, 4])
        r = self.a.gerar([1, 2], "Oi, Douglas")
        self.assertEqual((r["n"], r["total"], r["arquivo"]), (2, 300.5, "Cotacao - AMD - 28.12 - REV.00.xlsx"))
        u = urllib.parse.parse_qs(urllib.parse.urlparse(r["gmail"]).query); self.assertEqual((u["view"], u["to"], u["body"]), (["cm"], [c["para"]], ["Oi, Douglas"])); self.assertEqual(u["cc"], [",".join(c["cc"])])
        cam = os.path.join(self.tmp, "cotacoes", "2026", r["arquivo"]); ws = load_workbook(cam)["Amostras"]
        self.assertEqual((ws["A1"].value, [x.value for x in ws[5]][:15]), ("Cotação de amostras", self.a.COLUNAS))          # update 47: o padrão do «Baixar Excel», mesmas colunas e ordem
        self.assertEqual([x.value for x in ws[6]][:15], ["AMD0901", "Diant. LD", "M1", None, "D-AMD0901", "FIAT - STRADA - DIANT. LD - 2020/2026", "OUTUBRO", 100.5, 100.5, "https://loja/x", 150.5, None, None, None, "=1+1"])
        self.assertEqual(ws["O6"].data_type, "s")          # observação não vira fórmula
        self.assertEqual((ws["B7"].value, ws["G8"].value, ws["H8"].value, ws.auto_filter.ref, ws.freeze_panes, ws["D6"].fill.fgColor.rgb[-6:]), ("Tras. LD/LE", "Total", "=SUM(H6:H7)", "A5:O7", "B6", "FFF9E3"))
        self.assertEqual(load_workbook(cam, data_only=True)["Amostras"]["H8"].value, 300.5)          # o total aparece no Modo Protegido
        self.assertEqual(self.a.gerar([1])["arquivo"], "Cotacao - AMD - 28.12 - REV.01.xlsx")

    def test_marcar_enviada_e_registrar_scs(self):
        import queries
        self.assertEqual(self.a.resumo(), {"prontas": 2, "prontas_valor": 300.5, "sem_preco": ["AMD0903"], "aguardando": 0, "finalizado": 1, "pedidos": 5, "arquivados": 0})
        self.assertEqual(len(self.a.marcar_enviada([1, 2, 4])), 2)          # só quem está em «Cotação»
        self.assertEqual((self.a.resumo()["prontas"], self.a.resumo()["aguardando"], [i["code"] for i in self.a.cotacao()["itens"]]), (0, 2, ["AMD0903"]))
        # reenvio (update 47): o já enviado entra quando escolhido, e o «Desfazer» devolve a data do 1º envio
        self.assertEqual([(i["code"], i["quoted_at"], i["preco"]) for i in self.a.cotacao([2])["itens"]], [("AMD0902", "2026-12-28", 200)]); self.assertEqual(self.a.gerar([2])["n"], 1)
        self.hoje = datetime.date(2026, 12, 30); r = self.a.lote({"acao": "enviada", "ids": [2]}); ped = lambda i: next(x for x in queries.samples({})["rows"] if x["id"] == i)
        self.assertEqual((r["n"], ped(2)["quoted_at"]), (1, "2026-12-30")); self.a.lote({"acao": "desfazer_enviada", "itens": r["antes"]}); self.assertEqual(ped(2)["quoted_at"], "2026-12-28")
        r = self.a.lote({"acao": "sc", "itens": [{"id": 1, "sc": " 8801 "}, {"id": 2, "sc": ""}]})
        self.assertEqual((r["n"], ped(1)["stage"], ped(1)["sc_number"], ped(2)["stage"]), (1, "sc_aberta", "8801", "cotacao")); self.assertEqual((ped(1)["month"], ped(1)["bought_at"]), ("DEZEMBRO", "2026-12-30"))          # mês e ano da compra
        self.a.lote({"acao": "desfazer_sc", "itens": r["antes"]}); self.assertEqual((ped(1)["stage"], ped(1)["sc_number"], ped(1)["month"], ped(1)["bought_at"]), ("cotacao", None, "outubro", None))
        with self.assertRaises(ValueError): self.a.registrar_scs([{"id": 4, "sc": "1"}])          # já saiu de «Cotação»
        with self.assertRaises(ValueError): self.a.registrar_scs([{"id": 1, "sc": " "}])

    def test_mes_da_compra_ao_salvar(self):
        import queries
        ped = lambda i: next(x for x in queries.samples({})["rows"] if x["id"] == i); salva = lambda i, **k: (queries.sample_save({**ped(i), **k}), (ped(i)["month"], ped(i)["bought_at"]))[1]
        self.assertEqual(salva(1, stage="chegou"), ("DEZEMBRO", "2026-12-28"))          # arrastar o cartão para fora de «Cotação»
        self.assertEqual(salva(1, stage="finalizado", notes="x"), ("DEZEMBRO", "2026-12-28"))
        self.assertEqual(salva(1, month="Novembro"), ("NOVEMBRO", "2026-11-01"))          # corrigido à mão
        self.assertEqual(salva(1, stage="cotacao"), ("NOVEMBRO", None))
        self.assertEqual(salva(4, month="Maio"), ("Maio", None))          # compra antiga: o ano continua desconhecido
        self.hoje = datetime.date(2027, 1, 5); self.assertEqual(salva(2, stage="sc_aberta", month="Dezembro"), ("DEZEMBRO", "2026-12-01"))

    def test_codigo_em_minusculas(self):
        import queries, amostras
        i = queries.sample_save({"perfect_code": " amd0999 ", "stage": "cotacao"}); r = next(x for x in queries.samples({})["rows"] if x["id"] == i)
        self.assertEqual((r["perfect_code"], r["ship_code"]), ("AMD0999", "D-AMD0999"))
        velho = [{"perfect_code": "amd0276", "application": "FORD - FOCUS", "side": None}]; amostras.partes(velho); self.assertEqual(velho[0]["perfect_code"], "AMD0276")

    def test_resumo_das_compras(self):
        import queries, exporter
        from openpyxl import load_workbook
        with self.db.session() as c:
            c.execute("UPDATE sample_quotes SET link='+55 11 99743-5789' WHERE order_id=4 AND chosen=1"); c.execute("UPDATE sample_quotes SET link='https://produto.mercadolivre.com.br/MLB-1' WHERE order_id=5 AND chosen=1")
            c.execute("UPDATE sample_orders SET application='VW - GOL - DIANT. - 1996/2000',supplier='EWIN',archived_at='2026-12-28' WHERE id=4"); c.execute("UPDATE sample_orders SET month=NULL,sc_number='-' WHERE id=5")
            c.execute("INSERT INTO sample_quotes(order_id,price,link,chosen) VALUES(5,150,'11 99743 5789',0)")
        d = {r["id"]: r for r in self.a.compras()["rows"]}
        self.assertEqual({i for i, r in d.items() if r["comprada"]}, {4, 5}); self.assertEqual(set(d), {1, 2, 4, 5})          # com as arquivadas; sem preço não entra
        self.assertEqual((d[4]["mk"], d[4]["ve"], d[4]["po"], d[4]["forn"], d[4]["mes"], d[4]["arquivada"]), ("VOLKSWAGEN", "VW GOL", "DIANT., 1996/2000, LD", "E-WIN", "OUTUBRO", True))
        self.assertEqual((d[4]["loja"]["k"], d[4]["loja"]["n"], d[4]["loja"]["u"], d[5]["loja"]["k"]), ("5511997435789", "(11) 99743-5789", "https://wa.me/5511997435789", "ml"))
        self.assertEqual((d[5]["mes"], d[5]["sc"], d[5]["preco"], d[5]["menor"], d[5]["maior"], d[5]["menor_loja"]), ("", "", 400, 150, 450, "(11) 99743-5789"))
        self.assertEqual(self.a.nomear_loja("5511997435789", "  Auto  Peças X ", "ana"), "Auto Peças X")
        self.assertEqual({(r["id"], r["loja"]["n"]) for r in self.a.compras_filtradas({"loja": "5511997435789"})}, {(4, "Auto Peças X")})          # o mesmo nome em todo pedido do contato
        self.assertEqual([r["id"] for r in self.a.compras_filtradas({"mes": "-"})], [5]); self.assertEqual([r["id"] for r in self.a.compras_filtradas({"q": "gol peças"})], [4])
        self.a.nomear_loja("5511997435789", ""); self.assertEqual(self.a.loja("55 (11) 99743-5789")["n"], "(11) 99743-5789")
        with self.assertRaises(ValueError): self.a.nomear_loja("ml", "x")
        for link, k in (("https://wa.me/5511997435789?text=oi", "5511997435789"), ("https://www.fegus.com.br/p", "fegus.com.br"), (None, "sem"), ("ramal 12", "sem")): self.assertEqual(self.a.loja(link, {})["k"], k)
        self.a.registrar_scs([{"id": 1, "sc": "9"}]); self.assertEqual([m["l"] for m in self.a.compras()["meses"]], ["Outubro", "Dezembro de 2026", "Sem mês"])
        bio, nome = exporter.build("compras_amostras", {"loja": "ml"}); wb = load_workbook(bio)
        self.assertEqual((wb.sheetnames, wb["Compras"]["A5"].value, wb["Totais"]["D5"].value), (["Compras", "Totais", "Em cotação", "Filtros aplicados"], "AMD0905", 400)); self.assertIn("Loja: Mercado Livre", wb["Compras"]["A2"].value)

    def test_excel_preco_e_link_legiveis(self):
        import xlsx_estilo as X
        from openpyxl import Workbook
        wb = Workbook(); ws = X.folha(wb, "A", ["Preço 1", "Link 1"], [[1049.37, "https://loja/" + "x" * 90], [1190, "=1+1"]], faixa=("T", "s"))
        self.assertGreaterEqual(ws.column_dimensions["A"].width, 12); self.assertIsNone(ws.row_dimensions[5].height)          # sem «####» e sem linha alta por causa do link
        self.assertEqual((ws["B5"].alignment.horizontal, ws["B6"].data_type), ("fill", "s"))

if __name__ == "__main__": unittest.main()
