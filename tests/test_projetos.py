"""Update 40 a 43: Projeto PERFECT (projetos.py) — rascunho com o cabeçalho do Desenvolvimento, medidas da família (com prato no Semi-estrutural), nome e revisão,
desenho com edições, até 30 fotos, geração do xlsx pelo modelo (sem Excel no teste: números pintados), cópia para «<nº>- <código>\\PROJETO», entrada em
Desenhos e anexo PERFECT da validação DES em andamento. Banco e pastas temporários; o G: e o Excel nunca são tocados."""
import os, sys, io, json, glob, shutil, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from unittest import mock
from tests.test_validacao import _Arq, _png

class Projetos(unittest.TestCase):
    def setUp(self):
        import database as db, data_pipeline as dp, validacao as V, drawings, projetos as P
        self.tmp = tempfile.mkdtemp(prefix="psd_proj_"); self.db = db
        self.ps = [mock.patch.object(db, "DB_PATH", os.path.join(self.tmp, "app.db")), mock.patch.object(V, "DIR", os.path.join(self.tmp, "validacoes")),
                   mock.patch.object(P, "DIR", os.path.join(self.tmp, "projetos_app")), mock.patch.object(drawings, "DIR", os.path.join(self.tmp, "drawings")),
                   mock.patch.object(drawings, "TMP", os.path.join(self.tmp, "uploads")), mock.patch.object(V, "G_DES_RAIZ", os.path.join(self.tmp, "g_projetos"))]
        for p in self.ps: p.start()
        os.makedirs(os.path.join(self.tmp, "g_projetos", "77 - AMD2600", "VALIDAÇÃO")); os.makedirs(os.path.join(self.tmp, "g_projetos", "80- AMD0001"))
        db.init_db(); c = db.conn(); c.executescript(dp.SCHEMA); c.commit(); c.close()
        with db.session() as c:
            c.executemany("INSERT INTO rd_projects(code,suggestion,description,status,supplier,make,vehicle,application_text,year_from,year_to) VALUES(?,?,?,?,?,?,?,?,?,?)",
                          [("AMD2600", "DESENVOLVIMENTO", "AMORTECEDOR TRAS. LE", "EM DESENVOLVIMENTO", "EWIN", "BYD", "DOLPHIN", "TRASEIRO", 2023, 2026),
                           ("AMD2700", "DESENVOLVIMENTO", "AMORTECEDOR DIANT. LD", "EM DESENVOLVIMENTO", "ZS", "VW", "T-CROSS", None, 2019, 2025)])
    def tearDown(self):
        for p in self.ps: p.stop()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def _medir(self, pid, n=3):
        import projetos as P
        ls = P.obter(pid)["dados"]["linhas"]
        for i, l in enumerate(ls[:n]): l.update(valor=str(400 + i), pos=[0.2 + i * 0.1, 0.3])
        return P.salvar(pid, {"linhas": ls})

    def test_rascunho_familia_prato_nome_e_revisao(self):
        import projetos as P, validacao as V
        pid = P.criar("amd2600")
        p = P.obter(pid); c = p["dados"]["cab"]
        self.assertEqual((p["code"], p["revisao"], p["origem"], p["status"], p["family"]), ("AMD2600", 0, "PERFECT", "rascunho", None))
        self.assertEqual((c["vehicle"], c["model"], c["application"], c["description"], c["ano_de"], c["ano_ate"]), ("BYD", "DOLPHIN", "TRASEIRO", "REAR LH", "2023", "2026"))
        self.assertEqual(P.criar("AMD2600"), pid)          # o rascunho do código reabre
        self.assertEqual(P._desc_en("AMORTECEDOR DIANT. LD/LE"), "FRONT RH/LH")
        p = P.salvar(pid, {"family": "SEMI-ESTRUTURAL", "prato": True})
        nomes = [l["nome"] for l in p["dados"]["linhas"]]; i = [n.upper() for n in nomes].index("BODY LENGTH")
        self.assertEqual(nomes[i + 1:i + 3], list(V.PRATO)); self.assertEqual([l["n"] for l in p["dados"]["linhas"]], list(range(1, len(nomes) + 1)))
        ls = p["dados"]["linhas"]; ls[0]["valor"] = "553"; ls.append({"nome": "CUSTOM GAP", "valor": "2", "extra": True}); P.salvar(pid, {"linhas": ls})
        p = P.salvar(pid, {"family": "ESTRUTURAL"})          # troca de família: sai o prato, o valor de mesmo nome e a linha acrescentada ficam
        self.assertFalse(p["dados"]["prato"]); self.assertNotIn(V.PRATO[0], [l["nome"] for l in p["dados"]["linhas"]])
        self.assertEqual(p["dados"]["linhas"][0]["valor"], "553"); self.assertEqual(p["dados"]["linhas"][-1]["nome"], "CUSTOM GAP")
        with self.assertRaises(ValueError): P.salvar(pid, {"prato": True})          # prato só no Semi-estrutural
        with self.assertRaises(ValueError): P.salvar(pid, {"origem": "XYZ"})
        p = P.salvar(pid, {"origem": "OEM", "referencia": " sa-2905200b ", "cab": {"peso": "4,57", "notas": "ver detalhe"}})
        self.assertEqual(p["nome"], "PROJ - AMD2600 - OEM - SA-2905200B - REV.00")
        self.assertEqual(P.salvar(pid, {"referencia": ""})["nome"], "PROJ - AMD2600 - OEM - REV.00")
        self.assertTrue(p["dados"]["cab_dig"]["peso"])
        self.assertEqual(p["destino"]["trecho"][-2:], ["77 - AMD2600", "PROJETO"])          # a pasta do item, subpasta PROJETO (Q15)
        self.assertEqual(P.obter(P.criar("AMD2700"))["destino"]["pasta"], "81- AMD2700")          # sem pasta: a próxima da sequência
        lst = P.listagem(); self.assertEqual(lst["kpis"]["rascunhos"], 2)
        self.assertEqual({x["code"] for x in lst["candidatos"]}, {"AMD2600", "AMD2700"})
        P.excluir(pid); self.assertEqual(P.listagem()["kpis"]["rascunhos"], 1)

    def test_excluir_medida_da_familia(self):
        """Update 44 · Q5: qualquer medida sai do projeto, renumera e não volta ao ligar o prato; trocar de família traz a lista inteira da nova."""
        import projetos as P, validacao as V
        pid = P.criar("AMD2600"); p = P.salvar(pid, {"family": "SEMI-ESTRUTURAL"}); ls = p["dados"]["linhas"]; fora = ls[1]["nome"]
        p = P.salvar(pid, {"linhas": ls[:1] + ls[2:]}); self.assertEqual([l["n"] for l in p["dados"]["linhas"]], list(range(1, len(ls))))
        p = P.salvar(pid, {"prato": True}); nomes = [l["nome"] for l in p["dados"]["linhas"]]
        self.assertNotIn(fora, nomes); self.assertEqual(len(nomes), len(ls) + 1); self.assertTrue(set(V.PRATO) <= set(nomes))
        self.assertEqual(len(P.salvar(pid, {"family": "ESTRUTURAL"})["dados"]["linhas"]), len(V._medidas("ESTRUTURAL")))

    def test_desenho_fotos_gerar_desenhos_validacao_e_nova_revisao(self):
        import projetos as P, validacao as V, drawings, openpyxl
        vid = V.criar("des", "AMD2600"); V.salvar(vid, {"family": "ESTRUTURAL", "supplier": "EWIN"})
        pid = P.criar("AMD2600"); P.salvar(pid, {"family": "ESTRUTURAL", "referencia": "SA-1"})
        with self.assertRaises(ValueError): P.gerar(pid, pdf=False)          # sem desenho
        P.desenho(pid, _Arq("REF.png", _png((0, 0, 0), (1200, 800))))
        p = P.salvar(pid, {"edicoes": [{"t": "ret", "c": "#E11D2A", "e": 2, "a": [0.1, 0.1], "b": [0.3, 0.3]}]})
        self.assertTrue(p["imagens"]["desenho_limpo"]); self.assertEqual(len(p["dados"]["edicoes"]), 1)
        self.assertFalse(P.desenho(pid, _Arq("REF2.png", _png()))["imagens"]["desenho_limpo"])          # desenho novo: as edições saem
        p = P.editado(pid, _Arq("e.png", _png((225, 29, 42), (1000, 700))))          # update 41: o PNG do editor de tela cheia; o enviado fica
        self.assertTrue(p["imagens"]["desenho_editado"] and p["imagens"]["desenho"]); self.assertTrue(P._img_desenho(pid).endswith("desenho_editado.png"))
        self.assertFalse(P.salvar(pid, {"original": True})["imagens"]["desenho_editado"])          # «Voltar ao original»
        P.editado(pid, _Arq("e.png", _png((225, 29, 42), (1000, 700))))
        p = P.foto_damping(pid, _Arq("ensaio.jpg", _png((0, 90, 0), (400, 600)))); self.assertTrue(p["imagens"]["foto_damping"])
        for k in range(P.MAX_FOTOS): P.foto(pid, _Arq(f"f{k}.jpg", _png((k * 15, 0, 0), (300, 600))))
        with self.assertRaises(ValueError): P.foto(pid, _Arq("f14.png", _png()))          # até 30
        p = P.salvar(pid, {"fotos": [{"n": 2}, {"n": 1}] + [{"n": n} for n in range(3, 12)]})          # ordem; as outras saem com o arquivo
        self.assertEqual([f["n"] for f in p["dados"]["fotos"]][:3], [2, 1, 3]); self.assertIsNone(P.imagem(pid, "foto_13"))
        ls = p["dados"]["linhas"]; ls[0]["valor"] = "553"; P.salvar(pid, {"linhas": ls})
        with self.assertRaises(ValueError): P.gerar(pid, pdf=False)          # nenhuma medida no desenho
        self._medir(pid); ls = P.obter(pid)["dados"]["linhas"]; ls[1]["pos"] = None; ls[3].update(valor="77", pos=[0.6, 0.6]); P.salvar(pid, {"linhas": ls})          # a 2ª tem valor e ficou fora do desenho
        P.salvar(pid, {"damping": {"pf": ["1155±365", "1360"], "py": []}})
        self.assertEqual(P.obter(pid)["dados"]["damping"]["pf"][:3], ["1155", "1360", ""])          # só o nominal, como na Validação
        vv = V._row(vid); vv["dados"]["damping"]["p"]["pf"][1] = "999"; V._gravar(vid, dados=vv["dados"])          # valor já na validação: fica
        p = P.gerar(pid, "italo", pdf=False)
        self.assertEqual((p["status"], p["xlsx"], p["pdf"]), ("gerado", "PROJ - AMD2600 - PERFECT - SA-1 - REV.00.xlsx", None))
        wb = openpyxl.load_workbook(os.path.join(P.DIR, str(pid), p["xlsx"])); ws = wb.worksheets[0]
        self.assertEqual((ws["I1"].value, ws["E9"].value, ws["E11"].value, ws["E13"].value, ws["E19"].value), ("PERFECT PRODUCT (DRAWING)", "AMD2600", "Amortecedor", "BYD", "REAR LH"))
        self.assertEqual([(l["n"], l["valor"]) for l in p["dados"]["linhas"]], [(1, "400"), (2, "402"), (3, "77")])          # update 44 · Q6: a que ficou fora sai, e o total diminui
        self.assertEqual([ws["AE6"].value, ws["AI6"].value, ws["AH7"].value], [3, 77, "-"])
        self.assertEqual((ws["AE4"].value, ws["AH4"].value, ws["AI4"].value, ws["AH38"].value), (1, "LMAX", 400, "-"))
        self.assertIn("Code: SA-1", ws["Z36"].value); self.assertEqual(len(ws._images), 1 + 1 + 1 + 1 + 11)          # logo, desenho, tabela do damping, foto do ensaio e as 11 fotos soltas
        cel = [(i.anchor._from.col, i.anchor._from.row) for i in ws._images[2:]]          # índices a partir de 0: V25 = (21, 24), A25 = (0, 24), A41 = (0, 40)
        self.assertTrue(cel[0][0] >= 21 and 24 <= cel[0][1] < 32); self.assertTrue(cel[1][0] < 8 and 24 <= cel[1][1] < 37); self.assertTrue(all(r >= 40 for _c, r in cel[2:]))
        self.assertNotIn("Damping force", wb.sheetnames)          # update 43 · Q2: uma página só
        g = os.path.join(V.G_DES_RAIZ, "77 - AMD2600", "PROJETO", p["xlsx"]); self.assertTrue(os.path.isfile(g))
        self.assertEqual([(f["rev_num"], f["ext"]) for f in drawings._rows_for("AMD2600", "projeto")], [(0, ".xlsx")])          # entrou em Desenhos › Projeto PERFECT
        v = V.obter(vid); self.assertTrue(v["imagens"]["perfect"]); self.assertEqual(p["validacao"]["valores"], 3)
        self.assertEqual(v["dados"]["damping"]["p"]["pf"][:2], ["1155", "999"]); self.assertEqual(p["validacao"]["damping"], 1)          # Q9: só onde estava vazio
        self.assertTrue(v["imagens"]["foto_damping"] and p["validacao"]["foto_damping"])
        self.assertEqual([(l["p"], l["fonte_p"]) for l in v["dados"]["linhas"][:1]], [("400", "projeto REV.00")])
        with self.assertRaises(ValueError): P.salvar(pid, {"origem": "OEM"})          # gerado não muda
        nid = P.nova(pid); n = P.obter(nid)
        self.assertEqual((n["revisao"], n["status"], n["referencia"], len(n["dados"]["fotos"])), (1, "rascunho", "SA-1", 11))
        self.assertTrue(n["imagens"]["desenho"] and n["imagens"]["desenho_editado"] and n["imagens"]["foto_damping"]); self.assertEqual(P.criar("AMD2600"), nid)
        self.assertEqual(n["nome"], "PROJ - AMD2600 - PERFECT - SA-1 - REV.01")
        P.excluir(pid); self.assertFalse(os.path.isdir(os.path.join(P.DIR, str(pid)))); self.assertTrue(os.path.isfile(g))          # update 44 · Q4: gerado também sai; o arquivo no G: e o documento em Desenhos ficam
        self.assertEqual(len(drawings._rows_for("AMD2600", "projeto")), 1); self.assertEqual([x["id"] for x in P.listagem()["projetos"]], [nid])

    def _pedidos(self, *ps):
        with self.db.session() as c:
            c.executemany("INSERT INTO sample_orders(id,perfect_code,stage,sample_code,application,side,net_weight) VALUES(?,?,?,?,?,?,?)", ps)

    def test_da_amostra_ao_projeto(self):
        """Update 48: «Projetar agora» cria o rascunho com os dados do pedido, completa só o que está vazio e, ao gerar, leva o pedido para «Projeto finalizado»."""
        import projetos as P, concorrentes as K, amostras, queries
        K.ensure()
        with self.db.session() as c:
            c.executemany("INSERT INTO concorrentes(code,kind,status,dev_id,competitor,reference,ref_key,is_oem) VALUES(?,?,?,?,?,?,?,?)",
                          [("AMD2600", "DESENVOLVIMENTO", "", "1", "COFAP", "GP33.475", "GP33475", 0), ("AMD2700", "DESENVOLVIMENTO", "", "2", "OEM", "31429956 / 31476452", "3142995631476452", 1)])
        self._pedidos((1, "amd2600", "chegou", "GP33475 (DIR)", "BYD - DOLPHIN GS - TRAS. LE - 2021/2022", "esquerdo", 4.36), (2, "AMD2700", "chegou", "31476452", "VW - T-CROSS - DIANT. LD - 2019/2025", "direito", None),
                      (3, "AMD9001", "chegou", "GB48337 (COFAP)", "FORD - EDGE - SEL - TRAS. LD/LE- 2015...2025", "ambos", 2), (4, "AMD9002", "cotacao", "X1", None, None, None), (5, "AMD9003", "chegou", "-", "FORD - KA - 2014/2018 - Front", "direito", None))
        self.assertEqual([a["perfect_code"] for a in P.listagem()["amostras"]], ["AMD2600", "AMD2700", "AMD9001", "AMD9003"])
        with self.assertRaises(ValueError): P.projetar([1, 4])          # o 4 ainda está em «Cotação»
        with self.assertRaises(ValueError): P.projetar([])
        ps = {p["code"]: p for p in P.projetar([1, 2, 3, 5])}; o = {c: P.obter(p["id"]) for c, p in ps.items()}; cab = lambda c: o[c]["dados"]["cab"]
        self.assertEqual({c: (p["origem"], p["referencia"]) for c, p in o.items()}, {"AMD2600": ("COFAP", "GP33.475"), "AMD2700": ("OEM", "31476452"), "AMD9001": ("COFAP", "GB48337"), "AMD9003": ("PERFECT", None)})
        self.assertEqual([cab("AMD2600")[k] for k in ("model", "ano_de", "peso")], ["DOLPHIN", "2023", "4,36"])          # o Desenvolvimento vale; do pedido, só o que falta
        self.assertEqual([cab("AMD9001")[k] for k in ("vehicle", "model", "application", "description", "ano_de", "ano_ate", "peso")], ["FORD", "EDGE", "SEL", "REAR RH/LH", "2015", "2025", "2"])
        self.assertEqual(cab("AMD9003")["description"], "FRONT RH")          # o lado vem do campo do pedido
        self.assertEqual((P.listagem()["amostras"], P.listagem()["kpis"]["amostras"]), ([], 0))
        import exporter; self.assertEqual(exporter._projetos({"so": f"{ps['AMD2600']['id']},{ps['AMD9001']['id']}"})[1], 2)          # a lista aberta só com a seleção, também no Excel
        P.salvar(ps["AMD2600"]["id"], {"cab": {"peso": "5"}, "origem": "OEM", "referencia": "SA-1"})          # o digitado fica
        r = P.projetar([1])[0]; p = P.obter(r["id"]); self.assertEqual((r["id"], r["novo"], p["dados"]["cab"]["peso"], p["origem"], p["referencia"]), (ps["AMD2600"]["id"], False, "5", "OEM", "SA-1"))
        etapa = lambda i: [x for x in queries.samples({})["rows"] if x["id"] == i][0]["stage"]
        pid = r["id"]; P.salvar(pid, {"family": "ESTRUTURAL"}); P.desenho(pid, _Arq("REF.png", _png((0, 0, 0), (600, 400)))); P.foto(pid, _Arq("f.jpg", _png((9, 0, 0), (300, 600)))); self._medir(pid)
        g = P.gerar(pid, pdf=False); self.assertEqual((g["pedidos"], etapa(1), etapa(2)), ([1], "finalizado", "chegou"))
        rows = queries.samples({})["rows"]; P.nos_pedidos(rows); self.assertEqual({x["id"]: x["projeto"] and x["projeto"]["status"] for x in rows}, {1: "gerado", 2: "rascunho", 3: "rascunho", 4: None, 5: "rascunho"})
        self.assertEqual(amostras.lote({"acao": "desfazer_projeto", "ids": g["pedidos"]})["n"], 1); self.assertEqual(etapa(1), "chegou")
        r = P.projetar([1])[0]; self.assertEqual((r["id"], r["status"]), (pid, "gerado"))          # já gerado: abre o que existe, sem criar revisão

    def test_origem_do_cross_e_excel_da_lista(self):
        """Update 42 · Q1/Q2: origem = PERFECT, OEM ou marca do cross (as do item primeiro, com o código); a lista sai em Excel com os filtros."""
        import projetos as P, concorrentes as K, exporter, openpyxl
        K.ensure()
        with self.db.session() as c:
            c.executemany("INSERT INTO concorrentes(code,kind,status,dev_id,competitor,reference,ref_key,is_oem) VALUES(?,?,?,?,?,?,?,?)",
                          [("AMD2600", "DESENVOLVIMENTO", "", "1", "COFAP", "HG33001", "HG33001", 0), ("AMD2600", "DESENVOLVIMENTO", "", "1", "OEM", "5390030", "5390030", 1),
                           ("AMD2700", "DESENVOLVIMENTO", "", "2", "MONROE", "SP0482", "SP0482", 0)])
        pid = P.criar("AMD2600"); o = P.obter(pid)["origens"]
        self.assertEqual(o["base"], ["PERFECT", "OEM"]); self.assertEqual(o["marcas"], ["COFAP", "MONROE"])
        self.assertEqual(o["item"], [{"marca": "COFAP", "codigo": "HG33001"}, {"marca": "OEM", "codigo": "5390030"}])
        p = P.salvar(pid, {"origem": "cofap", "referencia": "HG33001"}); self.assertEqual(p["nome"], "PROJ - AMD2600 - COFAP - HG33001 - REV.00")
        self.assertEqual(P.salvar(pid, {"origem": "MONROE"})["origem"], "MONROE")          # marca do cross de outro item também vale
        with self.assertRaises(ValueError): P.salvar(pid, {"origem": "XYZ"})
        P.criar("AMD2700"); bio, _ = exporter.build("projetos", {"origem": "MONROE"})
        ws = openpyxl.load_workbook(bio).worksheets[0]; vals = [c.value for r in ws.iter_rows() for c in r]
        self.assertIn("PROJ - AMD2600 - MONROE - HG33001 - REV.00", vals); self.assertNotIn("AMD2700", vals)

    def test_fileiras_das_fotos_girar_e_tabela_sobre_o_desenho(self):
        """Update 43 · Q1/Q3: mesma altura, dentro da faixa, uma fileira até 16 e duas de 17 a 30; girar muda o arquivo; a tabela não cobre o desenho."""
        import projetos as P, validacao as V, openpyxl
        from PIL import Image, ImageDraw
        for n, filas in ((1, 1), (16, 1), (17, 2), (30, 2)):
            cx = P._fileiras([0.5625] * n, 1633, 328)
            self.assertEqual((len(cx), len({round(y) for _x, y, _w, _h in cx}), len({round(h, 3) for *_r, h in cx})), (n, filas, 1))
            self.assertTrue(all(x >= -.01 and y >= -.01 and x + w <= 1633.01 and y + h <= 328.01 for x, y, w, h in cx))
            self.assertTrue(all(a[0] + a[2] < b[0] or a[1] < b[1] for a, b in zip(cx, cx[1:])))          # sem encostar
        pid = P.criar("AMD2600"); P.salvar(pid, {"family": "ESTRUTURAL"}); P.desenho(pid, _Arq("a.png", _png((255, 255, 255), (1200, 800))))
        P.foto(pid, _Arq("f.jpg", _png((9, 9, 9), (300, 600)))); p = P.salvar(pid, {"girar": 1}); self.assertEqual(p["dados"]["fotos"][0]["v"], 1)
        with Image.open(P.imagem(pid, "foto_1")) as im: self.assertEqual(im.size, (600, 300))
        with self.assertRaises(ValueError): P.salvar(pid, {"girar": 9})
        ws = openpyxl.load_workbook(P.modelo()).worksheets[0]; self.assertFalse(P._tabela_cobre(ws, P._row(pid)))          # desenho sem nada no canto
        im = Image.new("RGB", (1200, 800), "white"); ImageDraw.Draw(im).rectangle((900, 620, 1100, 700), fill="black"); im.save(P._arquivo(pid, "desenho.png"))
        self.assertTrue(P._tabela_cobre(ws, P._row(pid)))

    def test_ficha_do_projeto(self):
        """Update 43 · Q5/Q6: faixa aceita pela regra da família, os pontos do fornecedor da última validação com valores, revisões e recorte do desenho."""
        import projetos as P, validacao as V
        vid = V.criar("des", "AMD2600"); V.salvar(vid, {"family": "ESTRUTURAL", "supplier": "EWIN"})
        pid = P.criar("AMD2600"); P.salvar(pid, {"family": "ESTRUTURAL"}); f = P.ficha(pid)["ficha"]
        self.assertEqual((f["faixa"]["pf"], f["fornecedor"], f["recorte"]), ([None] * 5, None, None)); self.assertEqual([x["id"] for x in f["validacoes"]], [vid])
        P.desenho(pid, _Arq("a.png", _png())); self._medir(pid); P.salvar(pid, {"damping": {"pf": ["312", "784", "", "1075", "1200"], "py": ["-291"]}})
        v = V._row(vid); v["dados"]["damping"]["f"]["pf"][1] = "690"; V._gravar(vid, dados=v["dados"]); f = P.ficha(pid)["ficha"]
        self.assertEqual(f["faixa"]["pf"], [[218, 406], [588, 980], None, [860, 1290], [1020, 1380]]); self.assertEqual(f["faixa"]["py"][0], [204, 378])
        self.assertEqual((f["fornecedor"]["id"], f["fornecedor"]["damping"]["pf"][1]), (vid, 690.0)); self.assertEqual([r["id"] for r in f["revisoes"]], [pid])
        self.assertTrue(all(0 <= x <= 1 for x in f["recorte"]))

    def test_reaproveitar_posicoes_e_leitura_pelo_claude(self):
        import projetos as P, validacao as V
        a = P.criar("AMD2700"); P.salvar(a, {"family": "ESTRUTURAL"}); P.desenho(a, _Arq("a.png", _png())); self._medir(a, 2)
        b = P.criar("AMD2600"); P.salvar(b, {"family": "ESTRUTURAL"}); P.desenho(b, _Arq("b.png", _png()))
        p = P.obter(b); self.assertEqual((p["reaproveitar"]["code"], p["reaproveitar"]["n"]), ("AMD2700", 2))
        p = P.salvar(b, {"reaproveitar": True}); self.assertEqual(p["dados"]["linhas"][1]["pos"], [0.3, 0.3]); self.assertIsNone(p["reaproveitar"])
        resp = {"medidas": [{"nome": "LMAX", "valor": "999", "x": 0.5, "y": 0.5}, {"nome": "S", "valor": "152", "x": 0.6, "y": 0.4}]}
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": False, "motivo": "desligada"}):
            with self.assertRaises(ValueError): P.ler(b)
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": True, "motivo": ""}), mock.patch.object(V, "_chamar_claude", return_value=resp) as ch:
            p = P.ler(b)
        self.assertEqual(ch.call_args.kwargs["sistema"], P.SISTEMA_IA)
        ls = {l["nome"]: l for l in p["dados"]["linhas"]}
        self.assertEqual((ls["S"]["valor"], ls["S"]["pos"], p["lidas"]), ("152", [0.6, 0.4], 2))
        self.assertEqual(ls["LMAX"]["pos"], [0.2, 0.3])          # a posição já posta fica

if __name__ == "__main__":
    unittest.main()
