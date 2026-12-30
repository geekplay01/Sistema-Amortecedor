"""Update 32: Envio de amostra em lotes (envios.py + envios_xlsx.py) e Acompanhamento dos envios.
Banco e pastas temporários: a pasta do envio nunca é o G: real. Nada é enviado: os e-mails são links de rascunho do Gmail."""
import os, sys, json, tempfile, datetime, unittest, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from unittest import mock

class Regras(unittest.TestCase):
    def test_pasta_nunca_o_g(self):
        import envios
        self.assertNotEqual(os.path.normcase(envios.RAIZ), os.path.normcase(envios.G_REAL))          # tests/__init__.py aponta o banco para o temporário

    def test_pedidos_ate_mil_dolares(self):
        import envios
        its = [{"valor": v, "qtd": 1} for v in (400, 300, 650, 200, 1200, 90)]
        envios.dividir(its)
        tot = {}
        for i in its: tot[i["pedido"]] = tot.get(i["pedido"], 0) + i["valor"]
        self.assertEqual(sorted(tot.values()), [690, 950, 1200])          # 1.200 fica sozinho (passa do limite); o resto cabe em 2 pedidos
        self.assertEqual(envios.exportacao("Hilux", "", "AMD0128"), "HILUX VEHICLE COMERCIAL MODEL AMD0128 FOR PRODUCT DEVELOPMENT")
        self.assertEqual(envios.exportacao("hilux", "monroe", "AMD0128"), "HILUX VEHICLE COMERCIAL BRAND MONROE MODEL AMD0128 FOR PRODUCT DEVELOPMENT")
        self.assertEqual([envios.saudacao(h) for h in (8, 13, 19)], ["Bom dia", "Boa tarde", "Boa noite"])

class Fluxo(unittest.TestCase):
    def setUp(self):
        import database as db, data_pipeline as dp, dolar, envios, rules, viagens
        self.tmp = tempfile.mkdtemp(prefix="psd_envio_"); self.db = db; self.e = envios; self.v = viagens
        self.raiz = os.path.join(self.tmp, "7 - ENVIO DE AMOSTRA"); self.hoje = datetime.date(2026, 12, 11)
        self.ps = [mock.patch.object(db, "DB_PATH", os.path.join(self.tmp, "app.db")), mock.patch.object(envios, "RAIZ", self.raiz),
                   mock.patch.object(envios, "_hoje", lambda: self.hoje), mock.patch.object(envios, "_PRONTA", {}),
                   mock.patch.object(envios, "EMAILS", os.path.join(self.tmp, "envio_emails.json")), mock.patch.object(viagens, "_VISTOS", {}),
                   mock.patch.object(dolar, "_buscar", lambda h: {"venda": 5.0, "data": "2026-12-10"})]
        for p in self.ps: p.start()
        rules._CACHE.update(t=0.0, v={})
        db.init_db(); dp.Store(); db.migrate()
        with db.session() as c:
            c.execute("INSERT INTO supplier_ex(supplier,ex_code,full_name) VALUES('ZS','EX0002116','ZS') ON CONFLICT(supplier) DO UPDATE SET ex_code='EX0002116'")          # banco antigo
            for i, (code, preco, liq, bruto) in enumerate((("AMD0901", 600, 1.2, None), ("AMD0902", 300, 1.0, 1.6), ("AMD0903", 250, 0.8, 1.3), ("BAT0001", 10, 0.1, None))):
                c.execute("INSERT INTO sample_orders(id,perfect_code,sc_number,application,sample_code,supplier,stage,net_weight,gross_weight,price_usd,side) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                          (i + 1, code, f"SC{i}", "HILUX", "6608007606" if i == 0 else "-", "ZS", "chegou", liq, bruto, preco, "direito"))
                c.execute("INSERT INTO sample_shipments(order_id,perfect_code,description,application,side,supplier,status,origin,received_at,liberado_em) VALUES(?,?,?,?,?,?,?,?,?,'2026-12-05')",
                          (i + 1, code, "AMORTECEDOR DIANTEIRO LD" if code.startswith("AMD") else "BATENTE", "HILUX", "direito", "ZS", "pendente_projeto", "compra", "2026-12-01"))
            c.execute("INSERT INTO rd_projects(code,suggestion,status,supplier,make,vehicle,year_from,year_to,description) VALUES('AMD0901','DESENVOLVIMENTO','EM ANDAMENTO','ZS','TOYOTA','HILUX',2016,2024,'AMORTECEDOR DIANTEIRO LD')")
        os.makedirs(os.path.join(self.raiz, "2026", "AMORTECEDOR", "ZS", "12- Dezembro"))          # pasta do mês já existe com outro formato

    def tearDown(self):
        for p in reversed(self.ps): p.stop()

    def _lote(self):
        m = self.e.montar()
        its = [i for i in m["itens"] if i["sup"] == "ZS"]
        return m, {"fornecedor": "ZS", "ano": 2026, "mes": 12, "itens": its, "caixas": [{"c": 62.5, "l": 47, "a": 20, "pedidos": [1, 2]}]}

    def test_cadastro_e_ex_da_zs(self):
        f = self.e.fornecedor("zs")
        self.assertEqual(f["ex"], "EX0002117")          # migração uma vez só
        self.assertEqual([c["nome"] for c in f["contatos"]], ["Krystal", "Jack"])
        self.assertEqual(self.e.fornecedor("EWIN")["pasta"], "EWIN")
        f = self.e.salvar_fornecedor("XGM", {"ex": "EX0008042", "endereco": "Rua X", "contatos": [{"nome": "Elsie", "email": "elsie@xgmauto.com"}, {"nome": "", "email": ""}]})
        self.assertEqual((f["endereco"], len(f["contatos"])), ("Rua X", 1))
        with self.assertRaises(ValueError): self.e.salvar_fornecedor("XGM", {"ex": "EX0008042", "contatos": [{"nome": "x", "email": "sem-arroba"}]})

    def test_montar_sugere_so_amortecedor_com_pesos(self):
        m, d = self._lote()
        cods = {i["code"]: i for i in m["itens"]}
        self.assertNotIn("BAT0001", cods)
        self.assertEqual(cods["AMD0901"]["bruto"], 1.7)          # sem bruto na Compra: líquido + 0,5
        self.assertEqual(cods["AMD0901"]["apl"], "TOYOTA - HILUX - 2016/2024")
        self.assertEqual(cods["AMD0902"]["amostra"], "")          # «-» na Compra = sem código
        d = self.e.destino("ZS", 2026, 12)
        self.assertEqual((d["parte"], d["rev"], os.path.basename(d["pasta"])), (1, 0, "12- Dezembro"))          # a pasta do mês que já existe
        self.assertEqual(d["emails"][2]["assunto"], "Samples to ZS - DECEMBER PART I - 2026")
        self.assertEqual((len(cods), m["dolar"]["venda"]), (3, 5.0))

    def test_gerar_marcar_e_desfazer(self):
        m, d = self._lote()
        for i in d["itens"]: i["pedido"] = 1 if i["code"] == "AMD0901" else 2
        l = self.e.gerar(d, "italo")
        pasta = os.path.join(self.raiz, "2026", "AMORTECEDOR", "ZS", "12- Dezembro")
        self.assertEqual(os.path.normcase(l["pasta"]), os.path.normcase(pasta))          # reaproveita a pasta do mês
        for sub in ("Arquivos", "PROJETOS"): self.assertTrue(os.path.isdir(os.path.join(pasta, sub)))
        self.assertEqual(sorted(l["nomes"].values()), ["ENVIO DE AMOSTRA DEZEMBRO - ZS - REV.00.xlsx", "PEDIDO DE ENVIO DE AMOSTRA DEZEMBRO - ZS - REV.00.xlsx", "SAMPLES TO ZS - DECEMBER - REV.00.xlsx"])
        self.assertEqual((l["resumo"]["itens"], l["resumo"]["pedidos"], l["resumo"]["valor"]), (3, 2, 1150))
        from openpyxl import load_workbook
        ws = load_workbook(l["arquivos"]["samples"]).active
        txt = " ".join(str(c.value) for r in ws.iter_rows() for c in r if c.value)
        self.assertIn("ZS no.", txt); self.assertIn("FOB price (US$)", txt); self.assertIn("6608007606", txt); self.assertIn("PRIVATE BRASIL", txt)
        # e-mails: 3 rascunhos, time em cópia, assuntos do pedido do usuário
        em = {x["chave"]: x for x in l["emails"]}
        self.assertEqual(em["frete"]["assunto"], "Envio de amostra (Amortecedores) - Dezembro 2026 - ZS")
        self.assertEqual(em["pedido"]["assunto"], "Pedido: Envio de amostra (Amortecedores) - Dezembro 2026 - ZS")
        self.assertEqual(em["fornecedor"]["assunto"], "Samples to ZS - DECEMBER PART I - 2026")
        self.assertTrue(em["fornecedor"]["corpo"].startswith("Dear Krystal,"))
        self.assertEqual(em["fornecedor"]["para"], ["krystal@zsshock.com", "Jack@zsshock.com"])
        for x in em.values():
            self.assertTrue(set(self.e.time_envio()) <= set(x["cc"]) | set(x["para"]))
            self.assertIn("view=cm", x["gmail"])
        self.assertIn("mariana.agostinho@perfectbrasil.com.br", em["frete"]["cc"])
        # refazer = REV.01 na mesma pasta
        d["id"] = l["id"]; l2 = self.e.gerar(d, "italo")
        self.assertEqual(l2["rev"], 1); self.assertEqual(l2["id"], l["id"])
        # marcar enviadas: status, EX e data; o 2º lote do mês vira parte 2
        self.e.marcar_enviado(l["id"], "2026-12-11")
        st = self.db.conn().execute("SELECT status,ex_code,shipped_at FROM sample_shipments WHERE perfect_code='AMD0901'").fetchone()
        self.assertEqual(tuple(st), ("enviada", "EX0002116", "2026-12-11"))
        self.assertEqual(self.e.parte_sugerida("ZS", 2026, 12), 2)
        with self.assertRaises(ValueError): self.e.gerar(d, "italo")          # lote enviado não se refaz
        self.e.marcar_enviado(l["id"], desfazer=True)
        self.assertEqual(self.db.conn().execute("SELECT status FROM sample_shipments WHERE perfect_code='AMD0901'").fetchone()[0], "pendente_projeto")

    def test_falta_dado_nao_gera(self):
        m, d = self._lote()
        d["itens"][0]["valor"] = 0
        with self.assertRaises(ValueError) as e: self.e.gerar(d)
        self.assertIn("valor de", str(e.exception))

    def test_acompanhamento_fotos(self):
        with self.db.session() as c:
            c.execute("UPDATE sample_shipments SET status='enviada',shipped_at='2026-10-01' WHERE perfect_code IN ('AMD0901','AMD0902')")
            c.execute("UPDATE sample_shipments SET status='enviada',shipped_at='2026-10-20' WHERE perfect_code='AMD0903'")
            c.execute("INSERT INTO rd_projects(code,status,extra) VALUES('AMD0902','EM ANDAMENTO',?)", (json.dumps({"FOB_FINAL": "12,5"}),))          # já tinha FOB na 1ª foto
        self.hoje = datetime.date(2026, 11, 15); self.e.fotografar()          # update 49: sem aviso de entrega, a chegada é a saída + 14 dias, e os dias contam dela
        r = {x["code"]: x for x in self.e.acompanhamento()["linhas"]}
        self.assertEqual(r["AMD0902"]["situacao"], "completo"); self.assertIsNone(r["AMD0902"]["fob_dias"])          # FOB e desenho já estavam lá: sem contagem de dias
        self.assertIsNone(r["AMD0902"]["desenho_dias"]); self.assertEqual(r["AMD0902"]["desenho_fonte"], "foto")          # sem data real: fora da média do desenho
        self.assertEqual(r["AMD0901"]["situacao"], "fob"); self.assertTrue(r["AMD0901"]["atrasado"])          # 31 dias > meta de 30
        self.assertFalse(r["AMD0903"]["atrasado"])
        # FOB chega: «Pendente desenho fornecedor»; depois o sub status sai: retorno completo
        with self.db.session() as c:
            c.execute("UPDATE rd_projects SET extra=?,drawing_substatus='PENDENTE DESENHO FORNECEDOR' WHERE code='AMD0901'", (json.dumps({"FOB_FINAL": 20}),))
        self.hoje = datetime.date(2026, 11, 24); self.e.fotografar()
        r = {x["code"]: x for x in self.e.acompanhamento()["linhas"]}
        self.assertEqual((r["AMD0901"]["situacao"], r["AMD0901"]["fob_dias"], r["AMD0901"]["fob_valor"]), ("desenho", 40, 20))
        with self.db.session() as c: c.execute("UPDATE rd_projects SET drawing_substatus=NULL WHERE code='AMD0901'")
        self.hoje = datetime.date(2026, 12, 4)
        a = self.e.acompanhamento(); r = {x["code"]: x for x in a["linhas"]}
        self.assertEqual((r["AMD0901"]["situacao"], r["AMD0901"]["desenho_dias"]), ("completo", 50))
        self.assertEqual((a["geral"]["fob"]["media"], a["geral"]["fob"]["acima"]), (40, 1))          # «antes» fica fora da média do FOB (update 34: média)
        self.assertEqual((a["metas"]["desenho"], a["geral"]["desenho"]["media"], a["geral"]["desenho"]["acima"]), (30, 50, 1))          # update 34 · Q6: 30 dias
        self.assertEqual(r["AMD0901"]["lote"], "ZS, outubro de 2026"); self.assertEqual(r["AMD0903"]["lote"], "ZS, outubro de 2026, parte 2")
        # marcação manual
        self.e.marcar_retorno(r["AMD0903"]["id"], {"fob_em": "2026-11-19", "fob_valor": "9.9"}, "italo")
        r = {x["code"]: x for x in self.e.acompanhamento()["linhas"]}
        self.assertEqual((r["AMD0903"]["situacao"], r["AMD0903"]["fob_dias"], r["AMD0903"]["manual"]["por"]), ("desenho", 16, "italo"))

    def test_update34_data_real_do_desenho(self):
        """Q5: a data do desenho vem do G: (1º DES/RED ou F-008 do fornecedor na pasta do item), depois da DATA APROV do servidor; com ela, até o «antes»
        entra na média do desenho. Data anterior ao envio e arquivo de outro fornecedor não contam; marcação manual não é trocada."""
        import validacao as V
        with self.db.session() as c:
            c.execute("UPDATE sample_shipments SET status='enviada',shipped_at='2026-10-01' WHERE perfect_code IN ('AMD0901','AMD0902')")
            c.execute("UPDATE sample_shipments SET status='enviada',shipped_at='2026-10-20' WHERE perfect_code='AMD0903'")
            c.execute("INSERT INTO rd_projects(code,status,extra) VALUES('AMD0902','EM ANDAMENTO',?)", (json.dumps({"FOB_FINAL": "12,5", "DATA APROV": "01/09/2026"}),))
            c.execute("INSERT INTO rd_projects(code,status,extra) VALUES('AMD0903','EM ANDAMENTO',?)", (json.dumps({"DATA APROV": "15/11/2026"}),))
        sup = self.db.conn().execute("SELECT supplier FROM sample_shipments WHERE perfect_code='AMD0902'").fetchone()[0]
        p = mock.patch.object(V, "G_DES_RAIZ", os.path.join(self.tmp, "projetos")); p.start(); self.addCleanup(p.stop)
        pasta = os.path.join(V.G_DES_RAIZ, "7- AMD0902", "validação"); os.makedirs(os.path.join(V.G_DES_RAIZ, "7- AMD0902", "FOTOS"))
        os.makedirs(pasta)
        for nome in (f"DES - AMD0902 - {sup} - DQ1 - REV.00.pdf", "F-008 - Validation Test - Rev.00 - AMD0902 - OUTRO - X - REV.00.xlsx"):
            open(os.path.join(pasta, nome), "wb").write(b"x")
        open(os.path.join(V.G_DES_RAIZ, "7- AMD0902", "FOTOS", f"DES - AMD0902 - {sup} - FOTO.pdf"), "wb").write(b"x")
        self.hoje = datetime.date(2026, 12, 20); self.e.fotografar()
        a = self.e.acompanhamento(); r = {x["code"]: x for x in a["linhas"]}
        g = datetime.date.today().isoformat()
        self.assertEqual((r["AMD0902"]["desenho_em"], r["AMD0902"]["desenho_fonte"]), (g, "g"))          # G: vence a DATA APROV (que é de antes do envio)
        self.assertEqual(r["AMD0902"]["desenho_dias"], (datetime.date.today() - datetime.date(2026, 10, 15)).days)          # «antes» com data real: medido
        self.assertEqual((r["AMD0903"]["desenho_em"], r["AMD0903"]["desenho_fonte"], r["AMD0903"]["desenho_dias"]), ("2026-11-15", "servidor", 12))
        self.assertIsNone(r["AMD0901"]["desenho_em"])
        self.assertEqual(a["geral"]["desenho"]["n"], 2)
        self.e.marcar_retorno(r["AMD0903"]["id"], {"desenho_em": "2026-11-02"}, "italo"); self.hoje = datetime.date(2026, 12, 21); self.e.fotografar()
        r = {x["code"]: x for x in self.e.acompanhamento()["linhas"]}
        self.assertEqual((r["AMD0903"]["desenho_em"], r["AMD0903"]["desenho_fonte"]), ("2026-11-02", "manual"))

    def test_update38_datas_do_email(self):
        """Q1–Q6: data/envio_emails.json (lido pelo Claude no Gmail) vence G:, servidor e foto para o FOB e o desenho; o FOB «antes» passa a entrar na média;
        só a marcação manual vence o e-mail; o que não liga (sem fornecedor, fora do Envio de amostra, e-mail antes do envio) vai para «Para corrigir»."""
        with self.db.session() as c:
            c.execute("UPDATE sample_shipments SET status='enviada',shipped_at='2026-10-01' WHERE perfect_code IN ('AMD0901','AMD0902')")
            c.execute("UPDATE sample_shipments SET status='enviada',shipped_at='2026-10-20',supplier=NULL WHERE perfect_code='AMD0903'")
            c.execute("INSERT INTO rd_projects(code,status,extra) VALUES('AMD0902','EM ANDAMENTO',?)", (json.dumps({"FOB_FINAL": "12,5", "DATA APROV": "20/11/2026"}),))
        L = "https://mail.google.com/mail/u/0/#all/"
        arq = os.path.join(self.tmp, "envio_emails.json")
        json.dump({"lido_em": "2026-12-14T08:00:00", "lotes": [{"assunto": "Samples to ZS - October - 2026", "fornecedor": "ZS", "link": L + "t1", "itens": [
            {"code": "AMD0902", "fob_em": "2026-11-05", "fob_valor": 13.3, "fob_link": L + "m2", "desenho_em": "2026-10-28", "desenho_link": L + "m1"},
            {"code": "AMD0902", "desenho_em": "2026-11-30", "desenho_link": L + "m9"},          # desenho revisado depois: a 1ª data vale
            {"code": "AMD0901", "desenho_em": "2026-10-25", "desenho_link": L + "m3"},
            {"code": "AMD0903", "desenho_em": "2026-11-27", "desenho_link": L + "m4"},          # sem fornecedor no app
            {"code": "AMD0999", "desenho_em": "2026-11-27", "desenho_link": L + "m5"},          # fora do Envio de amostra
            {"code": "AMD0998", "desenho_em": "2026-10-22", "desenho_link": L + "m7"},          # o outro lado do AMD0901: vale pela amostra enviada
            {"code": "AMD0997", "desenho_em": "2026-11-27", "desenho_link": L + "m8"},          # o outro lado do AMD0903 (sem fornecedor): vai para corrigir
            {"code": "BAT0001", "fob_em": "2026-11-27", "fob_link": L + "m6"}]}]}, open(arq, "w", encoding="utf-8"))
        p = mock.patch.object(self.e, "EMAILS", arq); p.start(); self.addCleanup(p.stop)
        import validacao as V
        p = mock.patch.object(V, "par", lambda c: {"code": {"AMD0998": "AMD0901", "AMD0997": "AMD0903"}[c]} if c in ("AMD0998", "AMD0997") else None); p.start(); self.addCleanup(p.stop)
        self.hoje = datetime.date(2026, 12, 14); self.e.fotografar(g=False)
        a = self.e.acompanhamento(); r = {x["code"]: x for x in a["linhas"]}
        x = r["AMD0902"]          # já tinha FOB na 1ª foto («antes»), DATA APROV do servidor: o e-mail vence os dois
        self.assertEqual((x["fob_em"], x["fob_fonte"], x["fob_link"], x["fob_valor"], x["antes"], x["fob_dias"]), ("2026-11-05", "email", L + "m2", 13.3, False, 21))
        self.assertEqual((x["desenho_em"], x["desenho_fonte"], x["desenho_link"], x["desenho_dias"], x["lote_link"]), ("2026-10-28", "email", L + "m1", 13, L + "t1"))
        self.assertEqual((r["AMD0901"]["desenho_fonte"], r["AMD0901"]["desenho_em"], r["AMD0901"]["desenho_link"], r["AMD0901"]["fob_em"], r["AMD0901"]["situacao"]),
                         ("email", "2026-10-22", L + "m7", None, "fob"))          # a 1ª data entre os dois lados do par
        self.assertIsNone(r["AMD0903"]["desenho_em"])
        self.assertEqual((a["geral"]["fob"]["n"], a["emails"]["lido_em"], a["emails"]["datas"]), (1, "2026-12-14T08:00:00", 4))
        mot = {c["code"]: c["motivo"] for c in a["corrigir"]}
        self.assertEqual(mot["AMD0903"], "Sem fornecedor no Envio de amostra. No e-mail é da ZS.")
        self.assertNotIn("AMD0999", mot); self.assertNotIn("AMD0998", mot)
        # update 39 · Q1: AMD0999 não está no Envio de amostra → entra no estudo «só no e-mail» com a data de envio do lote (AMD0901/0902: 01/10)
        y = r["AMD0999"]
        self.assertEqual((y["id"] < 0, y["enviada"], y["desenho_em"], y["desenho_dias"], y["desenho_fonte"], y["situacao"], y["so_email"]["assunto"]),
                         (True, "2026-10-01", "2026-11-27", 43, "email", "fob", "Samples to ZS - October - 2026"))
        self.assertEqual(mot["AMD0997"], "Par do AMD0903: Sem fornecedor no Envio de amostra. No e-mail é da ZS.")
        self.assertEqual(mot["BAT0001"], "O envio está como «Pendente projeto».")
        # a próxima sincronização não troca o e-mail pela data do servidor; a marcação manual vence o e-mail e não apaga o outro campo
        self.e.fotografar(g=False)
        self.assertEqual({x["code"]: x for x in self.e.acompanhamento()["linhas"]}["AMD0902"]["desenho_fonte"], "email")
        self.e.marcar_retorno(x["id"], {"fob_em": "2026-11-06"}, "italo"); self.e.marcar_retorno(x["id"], {"desenho_em": "2026-10-29"}, "italo"); self.e.fotografar(g=False)
        x = {x["code"]: x for x in self.e.acompanhamento()["linhas"]}["AMD0902"]
        self.assertEqual((x["fob_em"], x["fob_fonte"], x["fob_link"], x["desenho_em"], x["desenho_fonte"]), ("2026-11-06", "manual", None, "2026-10-29", "manual"))
        self.assertEqual(sorted(x["manual"]["campos"]), ["desenho_em", "fob_em"])

    def _gerado(self):
        m, d = self._lote()
        for i in d["itens"]: i["pedido"] = 1 if i["code"] == "AMD0901" else 2
        return self.e.gerar(d, "italo")

    def _lote_da_tela(self): return self.v.ano(2026)["lotes"][0]

    def test_update49_etapas_ate_a_chegada(self):
        """Q4/Q5: frete → pedido → faturamento → fornecedor → coleta; o recibo da UPS na pasta tira o lote dali; os 30 dias contam da entrega na China."""
        import recibos_ups
        l = self._gerado(); etapa = lambda: self._lote_da_tela()["etapa"]
        self.assertEqual(etapa(), "frete")
        self.v.marcar_etapa(l["id"], {"frete": True}); self.v.marcar_etapa(l["id"], {"pedido": True}); self.assertEqual(etapa(), "pedido")
        with self.assertRaises(ValueError): self.v.marcar_etapa(l["id"], {"numeros": "637565"})          # o lote tem 2 pedidos
        self.v.marcar_etapa(l["id"], {"numeros": "637565, 637586", "solicitacao": "ABC-1"}); self.assertEqual(etapa(), "fat")
        r = self._lote_da_tela()["resposta"]; self.assertIn("637565 e 637586", r); self.assertIn("ABC-1", r)
        self.v.marcar_etapa(l["id"], {"nfs": "267847 267849"}); self.assertEqual(etapa(), "forn")
        self.v.marcar_etapa(l["id"], {"forn": True}); self.assertEqual(etapa(), "coleta")
        # recibo salvo na pasta Arquivos: o 1Z entra e o lote sai sozinho
        open(os.path.join(l["pasta"], "Arquivos", "Shipment Receipt _ UPS.pdf"), "wb").write(b"x"); t = "1Z01X06A6700000001"
        rec = {"trackings": [t], "saiu_em": "2026-12-14", "coleta_em": "2026-12-14", "kg": 16.0, "frete": 353.59, "fatura": None, "servico": "Express"}
        with mock.patch.object(recibos_ups, "ler", lambda p: rec):
            self.hoje = datetime.date(2026, 12, 14); self.assertEqual((self.v.ler_recibos(), self.v.ler_recibos()), (1, 0))          # o mesmo recibo não entra duas vezes
        x = self._lote_da_tela(); self.assertEqual((x["etapa"], x["saiu"], x["chegou"], x["est"]), ("caminho", "2026-12-14", "2026-12-28", True))
        self.hoje = datetime.date(2026, 12, 20); a = self.e.acompanhamento(2026); self.assertEqual([y["dias"] for y in a["linhas"]], [None] * 3); self.assertFalse(any(y["atrasado"] for y in a["linhas"]))          # ainda viaja
        for dia, et in (((2027, 1, 27), "caminho"), ((2027, 1, 28), "fim")):          # 45 dias sem aviso nem resposta: encerra na data estimada
            self.hoje = datetime.date(*dia); x = self._lote_da_tela(); self.assertEqual((x["etapa"], x["chegou"], x["est"]), (et, "2026-12-28", True))
        # exceção e entrega pelos e-mails da UPS (a exceção segura a viagem depois dos 45 dias)
        grava = lambda d: json.dump(d, open(self.e.EMAILS, "w", encoding="utf-8"))
        grava({"excecoes": [{"tracking": t, "em": "2026-12-19", "texto": "Retido na alfândega", "link": None}]}); self.v.ler_emails(); self.assertEqual(self._lote_da_tela()["etapa"], "alf")
        grava({"entregas": [{"tracking": t, "entregue_em": "2026-12-20"}]}); self.v.ler_emails(); x = self._lote_da_tela()
        self.assertEqual((x["etapa"], x["chegou"], x["est"]), ("fim", "2026-12-20", False))
        self.v.marcar_chegada(x["k"], None); self.assertEqual(self._lote_da_tela()["chegou"], "2026-12-20")          # desfazer só tira a data marcada à mão
        self.hoje = datetime.date(2026, 12, 29); self.assertEqual({y["dias"] for y in self.e.acompanhamento(2026)["linhas"]}, {9})
        self.assertEqual(self.v.buscar(t)["total"], 3); self.assertEqual(self.v.buscar("AMD0902")["total"], 1)

    def test_update49_numeros_pelo_email_e_chegada_a_mao(self):
        l = self._gerado(); assunto = "RE: " + self.e.lote(l["id"])["emails"][1]["assunto"]
        with open(self.e.EMAILS, "w", encoding="utf-8") as f: json.dump({"pedidos": [{"assunto": assunto, "link": "https://mail.google.com/x", "em": "2026-12-11", "numeros": ["1", "2"], "nfs": ["9"], "nfs_em": "2026-12-15"}]}, f)
        self.v.marcar_etapa(l["id"], {"frete": True}); self.v.ler_emails(); x = self._lote_da_tela(); self.assertEqual((x["etapa"], x["etapas"]["numeros"], x["conversa"]), ("forn", ["1", "2"], "https://mail.google.com/x"))
        with self.assertRaises(ValueError): self.v.marcar_chegada(x["k"], "2026-12-11")          # ainda não saiu
        self.e.marcar_enviado(l["id"], "2026-12-11"); self.hoje = datetime.date(2026, 12, 20)
        with self.assertRaises(ValueError): self.v.marcar_chegada(x["k"], "2026-12-01")          # antes da saída
        self.v.marcar_chegada(x["k"], "2026-12-18"); y = self._lote_da_tela(); self.assertEqual((y["etapa"], y["chegou"], y["est"]), ("fim", "2026-12-18", False))
        self.v.marcar_chegada(x["k"], None); self.assertEqual((self._lote_da_tela()["etapa"], len(self._lote_da_tela()["pacotes"])), ("caminho", 0))

    def test_update54_nota_do_email_nao_muda_a_data_do_faturamento(self):
        l = self._gerado(); assunto = self.e.lote(l["id"])["emails"][1]["assunto"]; self.v.marcar_etapa(l["id"], {"frete": True, "pedido": True, "numeros": "1 2", "fat": True})
        with open(self.e.EMAILS, "w", encoding="utf-8") as f: json.dump({"pedidos": [{"assunto": assunto, "nfs": ["267847", "267849"], "nfs_em": "2026-12-28"}]}, f)
        antes = self._lote_da_tela()["etapas"]["fat"]; self.v.ler_emails(); e = self._lote_da_tela()["etapas"]; self.assertEqual((e["nfs"], e["fat"]), (["267847", "267849"], antes)); self.assertNotEqual(antes, "2026-12-28")

    def test_update53_horario_das_paradas_e_data_da_coleta(self):
        """Data e hora das 4 paradas; mudar a coleta muda a saída do lote, das caixas e das amostras."""
        import recibos_ups
        r = recibos_ups.interpretar("Recibo da Remessa 28 de dezembro de 2026 1Z01X06A6700000001 Solicitado para 29/12/2026 , 11:00 - 16:00 , em Armazém")
        self.assertEqual((r["coleta_em"], r["coleta_hora"]), ("2026-12-29", "11:00 às 16:00"))
        l = self._gerado(); k = str(l["id"]); t = ["1Z01X06A6700000001", "1Z01X06A6700000002"]; mp = self.v.marcar_parada
        with self.assertRaises(ValueError): mp(k, 0, "2026-12-14", "09:00")          # ainda não saiu
        self.e.marcar_enviado(l["id"], "2026-12-14"); self.hoje = datetime.date(2026, 12, 16)
        with self.db.session() as c:
            c.execute("INSERT INTO envio_pacotes(tracking,fornecedor,lote_id,saiu_em,coleta_hora) VALUES(?,?,?,?,?)", (t[0], "ZS", l["id"], "2026-12-14", "11:00 às 16:00"))
            c.execute("INSERT INTO envio_pacotes(tracking,fornecedor,lote_id,saiu_em,coleta_em) VALUES(?,?,?,?,?)", (t[1], "ZS", l["id"], "2026-12-14", "2026-12-15"))
        p = self._lote_da_tela()["paradas"]; self.assertEqual((p[0], p[1:]), ({"em": "2026-12-14", "hora": "", "janela": "11:00 às 16:00"}, [None] * 3))
        mp(k, 0, "2026-12-15", "14:20"); x = self._lote_da_tela(); self.assertEqual((x["saiu"], x["paradas"][0]["hora"], x["data"], {y["coleta_em"] for y in x["pacotes"]}), ("2026-12-15", "14:20", "2026-12-15", {"2026-12-15"}))
        self.assertEqual({y["enviada"] for y in self.e.acompanhamento(2026)["linhas"]}, {"2026-12-15"})
        for n, d, h in ((1, "2026-12-15", "13:00"), (1, "2026-12-17", ""), (1, "2026-12-16", "25:00"), (0, None, None), (7, "2026-12-16", "")):          # antes da coleta, no futuro, hora errada, coleta sem data, parada que não existe
            with self.assertRaises(ValueError): mp(k, n, d, h)
        mp(k, 1, "2026-12-15", "19:40"); mp(k, 2, "2026-12-16", "08:05"); x = self._lote_da_tela(); self.assertEqual((x["etapa"], x["pos"], x["paradas"][1]["hora"], x["paradas"][2]["em"]), ("alf", 2, "19:40", "2026-12-16"))
        mp(k, 2); x = self._lote_da_tela(); self.assertEqual((x["etapa"], x["paradas"][2]), ("caminho", None))
        # avisos da UPS: a entrega no dia da coleta (caixa de volta) não é chegada na China; a de verdade traz a hora e trava a data
        grava = lambda d: (json.dump(d, open(self.e.EMAILS, "w", encoding="utf-8")), self.v.ler_emails())
        grava({"entregas": [{"tracking": t[0], "entregue_em": "2026-12-15", "hora": "15:26"}]}); self.assertIsNone(self._lote_da_tela()["pacotes"][0]["entregue_em"])
        self.hoje = datetime.date(2026, 12, 28); grava({"excecoes": [{"tracking": t[0], "em": "2026-12-24", "hora": "10:06", "texto": "Aguardando liberação"}], "entregas": [{"tracking": z, "entregue_em": "2026-12-26", "hora": "09:15"} for z in t]})
        x = self._lote_da_tela(); self.assertEqual((x["etapa"], x["paradas"][2]["hora"], x["paradas"][2]["fonte"], x["paradas"][3]), ("fim", "10:06", "aviso", {"em": "2026-12-26", "hora": "09:15"}))
        with self.assertRaises(ValueError): mp(k, 3, "2026-12-27", "10:00")
        mp(k, 3, "2026-12-26", "10:00"); self.assertEqual(self._lote_da_tela()["paradas"][3]["hora"], "10:00")
        with self.assertRaises(ValueError): mp(k, 0, "2026-12-27", "")          # coleta depois da entrega
        self.e.marcar_enviado(l["id"], desfazer=True); self.assertEqual(self.v.q("SELECT count(*) n FROM envio_horas")[0]["n"], 0)

    def test_update54_caixa_a_parte(self):
        """Entrega avisada menos de 5 dias depois da coleta, ou fora da China: a caixa espera a resposta e o lote segue sem ela."""
        l = self._gerado(); T = ["1Z01X06A6700000001", "1Z01X06A6700000002"]; novo = "1Z01X06A6700000009"; self.e.marcar_enviado(l["id"], "2026-12-14"); self.hoje = datetime.date(2026, 12, 16)
        with self.db.session() as c:
            for n, t in enumerate(T):
                c.execute("INSERT INTO envio_pacotes(tracking,fornecedor,lote_id,saiu_em,coleta_em,kg,fatura) VALUES(?,?,?,?,?,?,?)", (t, "ZS", l["id"], "2026-12-14", "2026-12-14", 5 + n, f"AM05{n}-26"))
            c.execute("UPDATE envio_lotes SET dados=json_set(dados,'$.caixas',json(?)) WHERE id=?", (json.dumps([{"c": 60, "l": 40, "a": 20, "pedidos": [1]}, {"c": 60, "l": 40, "a": 20, "pedidos": [2]}]), l["id"]))
        grava = lambda **d: (json.dump(d, open(self.e.EMAILS, "w", encoding="utf-8")), self.v.ler_emails())[1]; caixa = lambda t: next(p for p in self._lote_da_tela()["pacotes"] if p["tracking"] == t)
        ruim = {"tracking": T[0], "entregue_em": "2026-12-14", "hora": "15:26", "link": "https://mail.google.com/a"}
        self.assertEqual((grava(entregas=[ruim]), grava(entregas=[ruim])), (1, 0)); x = self._lote_da_tela(); p = x["pacotes"][0]
        self.assertEqual((p["fora"], p["aparte"]["estado"], p["entregue_em"], x["etapa"], x["fim"]), (True, "ver", None, "caminho", False)); n = sum(i["pk"] == 0 for i in x["itens"]); r = self.v.ano(2026)["resumo"]
        self.assertTrue(n); self.assertEqual((r["caminho"], r["caixas"], r["verificar"], r["brasil"], r["caminho_em"]), (3 - n, 1, n, 0, [2026, 12]))
        # as amostras dela não chegam com o lote: sem data, sem contagem e sem atraso, mesmo com o lote encerrado
        self.hoje = datetime.date(2027, 2, 20); grava(entregas=[ruim, {"tracking": T[1], "entregue_em": "2026-12-26", "pais": "CN"}]); x = self._lote_da_tela(); self.assertEqual((x["etapa"], x["chegou"], x["est"]), ("fim", "2026-12-26", False))
        ls = [y for y in self.e.acompanhamento(2026)["linhas"] if y["aparte"]]; self.assertEqual((len(ls), {y["chegou"] for y in ls}, {y["dias"] for y in ls}, any(y["atrasado"] for y in ls)), (n, {None}, {None}, False))
        self.v.marcar_chegada(x["k"], "2026-12-27"); self.assertIsNone(caixa(T[0])["entregue_em"])          # marcar a chegada do lote não vale para ela
        # o país completado depois não muda a resposta já anotada; «ver» desfaz
        self.v.responder(T[0], "brasil", obs="protocolo 123"); grava(entregas=[{**ruim, "pais": "BR", "local": "RECEPTION"}]); a = caixa(T[0])["aparte"]
        self.assertEqual((a["estado"], a["obs"], a["pais"], self.v.ano(2026)["resumo"]["brasil"]), ("brasil", "protocolo 123", "BR", n)); self.v.responder(T[0], "china"); self.assertFalse(caixa(T[0])["fora"]); self.v.responder(T[0], "ver"); self.assertTrue(caixa(T[0])["fora"])
        for t, resp in ((T[0], "x"), (T[0], "chegou"), (T[0], "novo")):          # resposta inválida, chegada sem data, nenhum rastreio novo
            with self.assertRaises(ValueError): self.v.responder(t, resp)
        with self.assertRaises(LookupError): self.v.responder(T[1], "china")
        # resposta do Erik com o rastreio novo: aparece na caixa e só vale depois de confirmada
        rs = [{"tracking": T[0], "em": "2026-12-20", "de": "Erik", "novo_tracking": novo, "texto": "saiu de novo", "link": "https://mail.google.com/b"}]
        self.assertEqual((grava(respostas=rs), grava(respostas=rs)), (1, 0)); self.assertEqual(caixa(T[0])["aparte"]["resp"]["novo"], novo); self.v.responder(T[0], "novo"); x = self._lote_da_tela(); p = x["pacotes"][0]
        self.assertEqual(([y["tracking"] for y in x["pacotes"]], p["antes"], p["fora"], p["kg"], p["saiu_em"], sum(i["pk"] == 0 for i in x["itens"])), ([novo, T[1]], T[0], False, 5, "2026-12-20", n)); self.assertEqual(self.v.buscar(T[0])["total"], n)
        self.assertEqual(grava(entregas=[ruim]), 0); grava(entregas=[{"tracking": novo, "entregue_em": "2027-01-05", "pais": "CN"}]); self.assertEqual(self._lote_da_tela()["chegou"], "2027-01-05")

    def test_update54_aviso_certo_e_recibo_novo(self):
        l = self._gerado(); T = ["1Z01X06A6700000001", "1Z01X06A6700000002"]; novo = "1Z01X06A6700000003"; self.e.marcar_enviado(l["id"], "2026-12-14"); self.hoje = datetime.date(2026, 12, 30); cx = len(l["dados"]["caixas"])
        with self.db.session() as c:
            for n, t in enumerate(T[:cx]): c.execute("INSERT INTO envio_pacotes(tracking,fornecedor,lote_id,saiu_em,coleta_em,fatura) VALUES(?,?,?,?,?,?)", (t, "ZS", l["id"], "2026-12-14", "2026-12-14", f"AM05{n}-26"))
        grava = lambda **d: (json.dump(d, open(self.e.EMAILS, "w", encoding="utf-8")), self.v.ler_emails())[1]
        fora = {"tracking": T[0], "entregue_em": "2026-12-24", "pais": "BR"}; grava(entregas=[fora]); self.assertTrue(self._lote_da_tela()["pacotes"][0]["fora"])          # 10 dias depois, mas no Brasil
        # recibo novo na pasta: vira a resposta da caixa à parte, e não uma caixa a mais
        with self.db.session() as c: c.execute("INSERT INTO envio_pacotes(tracking,fornecedor,lote_id,saiu_em,coleta_em,fatura,arquivo) VALUES(?,?,?,?,?,?,?)", (novo, "ZS", l["id"], "2026-12-28", "2026-12-28", "AM001-27", "x.pdf"))
        x = self._lote_da_tela(); self.assertEqual((len(x["pacotes"]), x["pacotes"][0]["aparte"]["resp"]["novo"]), (cx, novo))
        # o aviso certo, da China, traz a caixa de volta sozinho
        grava(entregas=[fora, {"tracking": T[0], "entregue_em": "2026-12-29", "hora": "10:00", "pais": "CN"}]); p = next(p for p in self._lote_da_tela()["pacotes"] if p["tracking"] == T[0]); self.assertEqual((p["fora"], p["aparte"], p["entregue_em"]), (False, None, "2026-12-29"))

    def test_update49_fob_de_antes_da_saida_nao_e_resposta(self):
        """O item que já tinha FOB e desenho de um envio anterior não faz o lote novo nascer «Entregue»."""
        with self.db.session() as c: c.execute("UPDATE rd_projects SET extra=? WHERE code='AMD0901'", (json.dumps({"FOB_FINAL": 20}),))
        l = self._gerado(); self.e.marcar_enviado(l["id"], "2026-12-11"); x = self._lote_da_tela()
        self.assertEqual((x["etapa"], x["fob_dias"], x["des_dias"]), ("caminho", None, None))

    def test_update49_so_entra_o_que_foi_levado(self):
        with self.db.session() as c: c.execute("UPDATE sample_shipments SET liberado_em=NULL WHERE perfect_code IN ('AMD0901','AMD0902')"); c.execute("UPDATE sample_shipments SET order_id=NULL,perfect_code='AMD0910' WHERE perfect_code='AMD0902'")
        m = self.e.montar(); self.assertEqual([i["code"] for i in m["itens"]], ["AMD0903"]); esp = {a["code"]: a for a in m["aguardando"]}; self.assertEqual(set(esp), {"AMD0901", "AMD0910"})
        with self.assertRaises(ValueError): self.e.liberar(esp["AMD0901"]["sid"], "ZS")          # tem pedido na Compra: aprova e leva por lá
        self.e.liberar(esp["AMD0910"]["sid"], "ZS"); self.assertIn("AMD0910", [i["code"] for i in self.e.montar()["itens"]])

    def test_update49_preco_em_dolar_do_dia(self):
        with self.db.session() as c: c.execute("UPDATE sample_orders SET best_price=500 WHERE id=1")
        i = next(i for i in self.e.montar()["itens"] if i["code"] == "AMD0901"); self.assertEqual((i["pago"], i["valor"]), (500, 100.0))

    def test_update39_codigo_do_email(self):
        """Q2: AMD0 + 4 dígitos que o app não conhece vira o código sem o zero, se esse existir; código de 5 dígitos real fica como está."""
        with self.db.session() as c: c.execute("INSERT INTO products(perfect_code) VALUES('AMD08100')")
        self.assertEqual(self.e._codigo_email("amd00901"), "AMD0901")
        self.assertEqual(self.e._codigo_email("AMD08100"), "AMD08100")
        self.assertEqual(self.e._codigo_email("AMD00777"), "AMD00777")

if __name__ == "__main__": unittest.main()
