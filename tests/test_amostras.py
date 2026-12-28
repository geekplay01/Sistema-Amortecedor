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
        self.assertEqual([r["order_id"] for r in q("SELECT order_id FROM sample_shipments")], [5])          # o vínculo que já existe fica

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
        self.assertEqual([x.value for x in ws[1]], [n for n, _ in self.a.COLUNAS])
        self.assertEqual([x.value for x in ws[2]], ["AMD0901", "Diant. LD", "M1", None, "D-AMD0901", "FIAT - STRADA - DIANT. LD - 2020/2026", "OUTUBRO", 100.5, 100.5, "https://loja/x", 150.5, "-", "-", "-", "=1+1"])
        self.assertEqual(ws["O2"].data_type, "s")          # observação não vira fórmula
        self.assertEqual((ws["B3"].value, ws["A4"].value, ws["H4"].value, ws.auto_filter.ref, ws.freeze_panes), ("Tras. LD/LE", "Total:", "=SUM(H2:H3)", "A1:O3", "A2"))
        self.assertEqual(load_workbook(cam, data_only=True)["Amostras"]["H4"].value, 300.5)          # o total aparece no Modo Protegido
        self.assertEqual(self.a.gerar([1])["arquivo"], "Cotacao - AMD - 28.12 - REV.01.xlsx")

    def test_marcar_enviada_e_registrar_scs(self):
        import queries
        self.assertEqual(self.a.resumo(), {"prontas": 2, "prontas_valor": 300.5, "sem_preco": ["AMD0903"], "aguardando": 0, "finalizado": 1, "pedidos": 5, "arquivados": 0})
        self.assertEqual(self.a.marcar_enviada([1, 2, 4]), 2)          # só quem está em «Cotação»
        self.assertEqual((self.a.resumo()["prontas"], self.a.resumo()["aguardando"], [i["code"] for i in self.a.cotacao()["itens"]]), (0, 2, ["AMD0903"]))
        self.assertEqual(self.a.marcar_enviada([2], desfazer=True), 1); self.a.marcar_enviada([2])
        r = self.a.lote({"acao": "sc", "itens": [{"id": 1, "sc": " 8801 "}, {"id": 2, "sc": ""}]})
        ped = lambda i: next(x for x in queries.samples({})["rows"] if x["id"] == i)
        self.assertEqual((r["n"], ped(1)["stage"], ped(1)["sc_number"], ped(2)["stage"]), (1, "sc_aberta", "8801", "cotacao"))
        self.a.lote({"acao": "desfazer_sc", "itens": r["antes"]}); self.assertEqual((ped(1)["stage"], ped(1)["sc_number"]), ("cotacao", None))
        with self.assertRaises(ValueError): self.a.registrar_scs([{"id": 4, "sc": "1"}])          # já saiu de «Cotação»
        with self.assertRaises(ValueError): self.a.registrar_scs([{"id": 1, "sc": " "}])

if __name__ == "__main__": unittest.main()
