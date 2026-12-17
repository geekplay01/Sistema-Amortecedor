"""Update 40/41: Projeto PERFECT (projetos.py) — rascunho com o cabeçalho do Desenvolvimento, medidas da família (com prato no Semi-estrutural), nome e revisão,
desenho com edições, até 13 fotos, geração do xlsx pelo modelo (sem Excel no teste: números pintados), cópia para «<nº>- <código>\\PROJETO», entrada em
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
        with self.assertRaises(ValueError): P.foto(pid, _Arq("f14.png", _png()))          # até 13, numa fileira
        p = P.salvar(pid, {"fotos": [{"n": 2}, {"n": 1}] + [{"n": n} for n in range(3, 12)]})          # ordem; 12 e 13 saem com o arquivo
        self.assertEqual([f["n"] for f in p["dados"]["fotos"]][:3], [2, 1, 3]); self.assertIsNone(P.imagem(pid, "foto_13"))
        ls = p["dados"]["linhas"]; ls[0]["valor"] = "553"; P.salvar(pid, {"linhas": ls})
        with self.assertRaises(ValueError): P.gerar(pid, pdf=False)          # valor sem número no desenho
        self._medir(pid); P.salvar(pid, {"damping": {"pf": ["1155±365", "1360"], "py": []}})
        self.assertEqual(P.obter(pid)["dados"]["damping"]["pf"][:3], ["1155", "1360", ""])          # só o nominal, como na Validação
        vv = V._row(vid); vv["dados"]["damping"]["p"]["pf"][1] = "999"; V._gravar(vid, dados=vv["dados"])          # valor já na validação: fica
        p = P.gerar(pid, "italo", pdf=False)
        self.assertEqual((p["status"], p["xlsx"], p["pdf"]), ("gerado", "PROJ - AMD2600 - PERFECT - SA-1 - REV.00.xlsx", None))
        wb = openpyxl.load_workbook(os.path.join(P.DIR, str(pid), p["xlsx"])); ws = wb.worksheets[0]
        self.assertEqual((ws["I1"].value, ws["E9"].value, ws["E11"].value, ws["E13"].value, ws["E19"].value), ("PERFECT PRODUCT (DRAWING)", "AMD2600", "Amortecedor", "BYD", "REAR LH"))
        self.assertEqual((ws["AE4"].value, ws["AH4"].value, ws["AI4"].value, ws["AH38"].value), (1, "LMAX", 400, "-"))
        self.assertIn("Code: SA-1", ws["Z36"].value); self.assertEqual(len(ws._images), 3)          # logo, desenho numerado e a faixa (fotos + tabela do damping)
        self.assertEqual(wb.sheetnames[1], "Damping force"); self.assertEqual(len(wb["Damping force"]._images), 1)          # foto e tabela lado a lado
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

    def test_faixa_com_tabela_do_damping(self):
        import projetos as P, validacao as V
        from PIL import Image
        tab = V._tabela_damping({"pf": ["1155"] * 5, "py": ["480"] * 5}); foto = Image.new("RGB", (300, 600), (0, 120, 0))
        so = P._faixa([foto], None, 1000, 200); com = P._faixa([foto], tab, 1000, 200)
        self.assertEqual(com.size, (2400, 480)); self.assertEqual(so.size, com.size)
        escuro = lambda im, cx: sum(1 for x in range(cx[0], cx[2], 4) for y in range(cx[1], cx[3], 4) if sum(im.getpixel((x, y))) < 200)
        self.assertGreater(escuro(com, (1600, 240, 2390, 470)), 50); self.assertEqual(escuro(so, (1600, 240, 2390, 470)), 0)          # a tabela no canto inferior direito
        self.assertEqual(escuro(com, (1600, 0, 2390, 60)), 0)          # e embaixo: o alto do canto direito fica branco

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
