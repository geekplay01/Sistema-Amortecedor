"""Etapa 24: módulo Validação (validacao.py) — regras do F-008 (Ap e damping), famílias pelos modelos, bancada completa com a leitura do Claude
substituída por um dublê (nada sai do PC no teste), máscara, F-008 gerado do modelo e desenho aprovado em Desenhos. Banco e pastas temporários."""
import os, sys, io, json, glob, shutil, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from unittest import mock

class Regras(unittest.TestCase):
    def test_pastas_de_arquivos_ficam_ao_lado_do_banco(self):
        """Com PSD_DB numa cópia, validações, desenhos e fotos usam as pastas ao lado da cópia — nunca as do banco real (25/11/2026)."""
        import database as db, validacao as V, drawings, auth
        real = os.path.join(db.BASE, "data")
        self.assertEqual(db.DATA_DIR, os.path.dirname(os.path.abspath(db.DB_PATH)))
        self.assertNotEqual(os.path.normcase(db.DATA_DIR), os.path.normcase(real))          # tests/__init__.py aponta o banco para o temporário
        for d in (V.DIR, drawings.DIR, auth.AVATAR_DIR): self.assertEqual(os.path.normcase(os.path.dirname(d)), os.path.normcase(db.DATA_DIR))

    def test_ap_igual_a_formula_do_modelo(self):
        import validacao as V
        L = lambda p, f, tm="", tn="": {"p": p, "f": f, "tm": tm, "tn": tn}
        casos = [(L("553", "552", "3", "-3"), "A"), (L("553", "557", "3", "-3"), "R"), (L("553", "550", "3", "-3"), "A"), (L("553", "549", "3", "-3"), "R"),
                 (L("157", "155"), "R"), (L("22", "22"), "A"), (L("12.1", "12", "0.15", "0"), "R"), (L("57,5", "57.5", "0.4", "-0.4"), "A"),
                 (L("M12X1.25-6h", "m12x1.25-6H"), "A"), (L("M12X1.25-6h", "M12X1.25-6g"), "R"), (L("GAS", "GAS"), "A"), (L("PA6", "PLASTIC"), "R"),
                 (L("PA6", "PLASTIC", "OK", "OK"), "A"), (L("75", "75", "N"), "R"), (L("", "10"), ""), (L("10", ""), ""), (L("Ø51", "51", "2.5", "-2.5"), "A")]
        for l, esperado in casos: self.assertEqual(V.ap(l), esperado, l)
        self.assertEqual(V.ap({**L("553", "552", "3", "-3"), "ap_manual": "R"}), "R"); self.assertEqual(V.ap({**L("75", "75", "N"), "ap_manual": "a"}), "A")          # update 12: decisão à mão vale
        self.assertEqual(V.ap({**L("553", "552", "3", "-3"), "ap_manual": "X"}), "A")

    def test_damping_e_familias(self):
        import validacao as V
        P, F = ["1155", "1360", "1575", "1745", "2000"], ["1100", "1300", "1500", "1700", "2050"]
        for regra in ("faixa", "relativa"):
            self.assertEqual(V.ap_damping(P, F, regra), "A", regra)
            self.assertEqual(V.ap_damping(P, ["455", "810", "1130", "1475", "1840"], regra), "R", regra)
            self.assertEqual(V.ap_damping(["", "", "", "", ""], ["1", "2", "3", "4", "5"], regra), "", regra)
        self.assertEqual(V.ap_damping(P[:4] + [""], F, "faixa"), "R")          # Cartucho: velocidade sem PERFECT conta 0 → fora da faixa
        self.assertEqual(V.ap_damping(P[:4] + [""], F, "relativa"), "")        # os outros: divisão por zero → o modelo mostra vazio
        self.assertEqual(V.ap_damping(["100", "200", "300", "400", "500"], ["129", "249", "344", "479", "574"], "relativa"), "A")
        self.assertEqual(V.ap_damping(["100", "200", "300", "400", "500"], ["129", "249", "344", "481", "574"], "relativa"), "R")
        f = {x["v"]: x for x in V.familias()}
        self.assertEqual({k: x["damping"] for k, x in f.items()}, {"CARTUCHO": "faixa", "CONVENCIONAL": "relativa", "ESTRUTURAL": "relativa", "SEMI-ESTRUTURAL": "relativa", "SEMI-ESTRUTURAL INTERFERENCIA": "relativa"})
        self.assertEqual(sorted(f), ["CARTUCHO", "CONVENCIONAL", "ESTRUTURAL", "SEMI-ESTRUTURAL", "SEMI-ESTRUTURAL INTERFERENCIA"])
        self.assertEqual(f["ESTRUTURAL"]["n"], 21); self.assertEqual(f["ESTRUTURAL"]["medidas"][:3], ["LMAX", "LMIN", "S"]); self.assertEqual(f["CARTUCHO"]["n"], 10)

class _Arq:
    """Arquivo enviado (como o FileStorage do Flask)."""
    def __init__(self, nome, dados): self.filename, self.dados = nome, dados
    def save(self, p):
        with open(p, "wb") as fh: fh.write(self.dados)

def _png(cor=(0, 0, 0), tam=(800, 560)):
    from PIL import Image, ImageDraw
    im = Image.new("RGB", tam, (255, 255, 255)); ImageDraw.Draw(im).rectangle([600, 450, 780, 540], fill=cor)      # «carimbo» no canto
    b = io.BytesIO(); im.save(b, "PNG"); return b.getvalue()

class Bancada(unittest.TestCase):
    def setUp(self):
        import database as db, data_pipeline as dp, validacao as V, drawings
        self.tmp = tempfile.mkdtemp(prefix="psd_val_"); self.db = db
        self.ps = [mock.patch.object(db, "DB_PATH", os.path.join(self.tmp, "app.db")), mock.patch.object(V, "DIR", os.path.join(self.tmp, "validacoes")),
                   mock.patch.object(drawings, "DIR", os.path.join(self.tmp, "drawings")), mock.patch.object(drawings, "TMP", os.path.join(self.tmp, "uploads")),
                   mock.patch.object(V, "G_RAIZ", os.path.join(self.tmp, "redes")), mock.patch.object(V, "G_DES_RAIZ", os.path.join(self.tmp, "projetos"))]          # update 23/29: nunca o G: real
        for p in self.ps: p.start()
        os.makedirs(os.path.join(self.tmp, "redes", "ControleRedesenvolvimento - ZS", "80- AMD9000"))          # só ZS: E-WIN sem pasta = G: fora do ar
        db.init_db(); c = db.conn(); c.executescript(dp.SCHEMA); c.commit(); c.close()
        with db.session() as c:
            c.execute("INSERT INTO products(perfect_code,description,family,catalog_position) VALUES('AMD0100','AMORTECEDOR DIANT. LD','ESTRUTURAL',1)")
            c.executemany("INSERT INTO rd_projects(code,suggestion,description,family,brand,status,validation_substatus,supplier,make,vehicle,year_from,year_to) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                          [("AMD0100", "REDESENVOLVIMENTO", "AMORTECEDOR DIANT. LD", "AMORTECEDOR", "PERFECT", "PEDIDO CONFIRMADO", "PENDENTE VALIDAÇÃO", "ZS", "NISSAN", "KICKS", 2017, 2024),
                           ("AMD0200", "REDESENVOLVIMENTO", "AMORTECEDOR TRAS.", "AMORTECEDOR", "PERFECT", "EM COTAÇÃO", None, "E-WIN", "VW", "T-CROSS", 2019, 2025)])
    def tearDown(self):
        for p in self.ps: p.stop()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_update36_des_fotos_ou_projeto_e_fornecedor_numerado(self):
        """Update 36: DES = desenho do fornecedor (obrigatório, recebe os números, como no R-D) + projeto PERFECT OU fotos (um anexo só: um tira o outro);
        o Claude lê o fornecedor (e o projeto, quando ele é o anexo); com fotos o PERFECT é digitado. F-008: fotos (ou projeto) em S10, fornecedor em A37,
        aba de damping com o fornecedor inteiro embaixo; o desenho do fornecedor vai para Desenhos; cópia para «<nº>- <código>\\VALIDAÇÃO»."""
        import validacao as V, openpyxl
        with self.db.session() as c:
            c.executemany("INSERT INTO rd_projects(code,suggestion,description,status,supplier,make,vehicle,application_text,year_from,year_to) VALUES(?,?,?,?,?,?,?,?,?,?)",
                          [(k, "DESENVOLVIMENTO", f"AMORTECEDOR TRAS. {s}", "EM DESENVOLVIMENTO", "EWIN", "BYD", "DOLPHIN", "TRASEIRO", 2023, 2026) for k, s in (("AMD2500", "LD"), ("AMD2501", "LE"))])
        raiz = V.G_DES_RAIZ; os.makedirs(os.path.join(raiz, "77 - AMD2500", "VALIDAÇÃO")); os.makedirs(os.path.join(raiz, "12- AMD0001"))
        with self.assertRaises(ValueError): V.foto(V.criar("rd", "AMD0100"), _Arq("f.png", _png()))          # fotos só em DES
        vid = V.criar("des", "AMD2501"); V.salvar(vid, {"family": "ESTRUTURAL", "supplier": "EWIN"})
        V.desenho(vid, "perfect", _Arq("PROJETO.png", _png()))
        for k in range(25): V.foto(vid, _Arq(f"f{k}.jpg", _png((k * 10, 0, 0), (400, 300 + k * 8))))
        v = V.obter(vid); self.assertEqual((v["imagens"]["perfect"], v["perfect_name"]), (False, None))          # a foto tirou o projeto
        self.assertEqual(glob.glob(os.path.join(V.DIR, str(vid), "perfect*")), [])
        with self.assertRaises(ValueError): V.foto(vid, _Arq("f26.png", _png()))          # até 25 (update 35)
        v = V.salvar(vid, {"fotos": [{"n": 3, "legenda": " Olhal maior "}, {"n": 1}, {"n": 2}]})          # ordem e legenda; as outras saem com o arquivo
        self.assertEqual([(f["n"], f["legenda"]) for f in v["dados"]["fotos"]], [(3, "Olhal maior"), (1, ""), (2, "")])
        self.assertIsNone(V.imagem(vid, "foto_5")); self.assertTrue(V.imagem(vid, "foto_3", tela=True))
        self.assertEqual(V.foto(vid, _Arq("colada.png", _png()))["dados"]["fotos"][-1]["n"], 26)          # o número não se repete (cache do navegador)
        # leitura pelo Claude: sem desenho do fornecedor não lê; com fotos, só o fornecedor (valor e posição); o PERFECT digitado fica
        ls = V.obter(vid)["dados"]["linhas"]; ls[1].update(p="400"); V.salvar(vid, {"linhas": ls})
        resp = {"medidas": [{"nome": "LMIN", "perfect": {"valor": "", "tol_mais": "", "tol_menos": "", "x": -1, "y": -1}, "fornecedor": {"valor": "401", "tol_mais": "", "tol_menos": "", "x": 0.4, "y": 0.2}, "observacao": ""}],
                "damping": {"perfect": {"pf": [""] * 5, "py": [""] * 5}, "fornecedor": {"pf": ["1", "2", "3", "4", "5"], "py": [""] * 5}}}
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": True, "motivo": ""}), mock.patch.object(V, "_chamar_claude", return_value=resp) as chamada:
            with self.assertRaises(ValueError): V.ler(vid)
            V.desenho(vid, "fornecedor", _Arq("desenho.png", _png((90, 90, 90), (900, 1200))))
            v = V.ler(vid)
        self.assertEqual(len(chamada.call_args[0][0]), 1)
        L = {l["nome"]: l for l in v["dados"]["linhas"]}; self.assertEqual((L["LMIN"]["p"], L["LMIN"]["f"], L["LMIN"]["pf"], L["LMIN"]["pp"]), ("400", "401", [0.4, 0.2], None))
        self.assertEqual(v["dados"]["damping"]["f"]["pf"], ["1", "2", "3", "4", "5"])
        ls = v["dados"]["linhas"]
        for l in ls: l["conferida"] = True
        V.salvar(vid, {"linhas": ls})
        v = V.gerar(vid, "aprovada", by="teste", pdf=False)          # sem código do fornecedor
        self.assertEqual((v["status"], v["xlsx"]), ("aprovada", "F-008 - Validation Test - Rev.00 - AMD2501 - EWIN - REV.00.xlsx"))
        self.assertTrue(v["drawing_file_id"])          # o desenho do fornecedor vai para Desenhos
        wb = openpyxl.load_workbook(V.arquivo_gerado(vid, "xlsx")[0]); ws, dm = wb.worksheets[0], wb.worksheets[1]
        self.assertEqual(sorted((i.anchor._from.col, i.anchor._from.row) for i in ws._images)[1:], [(0, 36), (18, 9)])          # logo + fornecedor (A37) + grade (S10)
        self.assertIn((0, 27), [(i.anchor._from.col, i.anchor._from.row) for i in dm._images]); self.assertEqual(len(dm._images), 2)          # damping: logo + fornecedor inteiro
        pg = v["pasta_g"]; dst = os.path.join(raiz, "77 - AMD2500", "VALIDAÇÃO")          # pasta do par LD/LE
        self.assertEqual((pg["ok"], pg["caminho"], pg["nova"], [a["nome"] for a in pg["arquivos"]][0]), (True, dst, False, v["xlsx"]))
        # nova revisão: o projeto entra e tira as fotos; DES em andamento com os dois (dado antigo) fica com as fotos ao abrir
        n = V.nova(vid); self.assertEqual(len(V.obter(n)["dados"]["fotos"]), 4)
        v = V.desenho(n, "perfect", _Arq("PROJETO.png", _png()))
        self.assertEqual((v["imagens"]["perfect"], v["dados"]["fotos"], glob.glob(os.path.join(V.DIR, str(n), "foto_*"))), (True, [], []))
        V.foto(n, _Arq("f.png", _png())); shutil.copy(V._arquivo(n, "foto_27.png"), os.path.join(V.DIR, str(n), "perfect.png"))
        self.assertFalse(V.obter(n)["imagens"]["perfect"]); self.assertIsNone(V._arquivo(n, "perfect.png"))
        # item sem pasta: maior nº + 1; reprovar acrescenta REPROVA; G: fora do ar = erro (a conclusão vale; «Copiar para a pasta» depois)
        d = V.pasta_destino({"kind": "des", "code": "AMD3000", "status": "reprovada"})
        self.assertEqual((d["pasta"], d["nova"], d["caminho"]), ("78- AMD3000", True, os.path.join(raiz, "78- AMD3000", "VALIDAÇÃO", "REPROVA")))
        with mock.patch.object(V, "G_DES_RAIZ", os.path.join(self.tmp, "nao_existe")): self.assertIn("erro", V.pasta_destino({"kind": "des", "code": "AMD3000"}))
        # a grade: 5 fotos = 3 × 2, cada uma na proporção, dentro da região
        from PIL import Image
        g = V._grade_fotos([(Image.new("RGB", (400, 300), (200, 0, 0)), "uma legenda bem comprida que não cabe na célula" * 3)] * 5, 1200, 600)
        self.assertEqual(g.size, (2400, 1200)); self.assertEqual(g.getpixel((2399, 1199)), (255, 255, 255))
        g = V._grade_fotos([(Image.new("RGB", (400, 300), (200, 0, 0)), "")] * 10, 1200, 600)          # update 33: 10 fotos = 5 × 2
        self.assertEqual([g.getpixel((round(2400 * (k + 0.5) / 5), 300))[1] for k in range(5)], [0] * 5)          # uma foto no meio de cada uma das 5 colunas

    def test_update33_desenho_do_fornecedor_em_des_carimbo_e_foto_damping(self):
        """Update 33: em DES o desenho do fornecedor (opcional) vai para Desenhos e para a pasta VALIDAÇÃO como «DES - <cód> - <forn> - <cód forn> - REV.rr»,
        com a revisão real de Desenhos; fornecedor e código lidos no carimbo entram só no campo vazio e o digitado fica; a foto do damping vai para R11:AI25 (update 36)."""
        import validacao as V, drawings, openpyxl
        with self.db.session() as c:
            c.execute("INSERT INTO rd_projects(code,suggestion,description,status) VALUES('AMD2600','DESENVOLVIMENTO','AMORTECEDOR DIANT.','EM DESENVOLVIMENTO')")
        up = os.path.join(self.tmp, "up"); os.makedirs(up)
        for rev in (0, 1):          # Desenhos já tem a REV.00 e a REV.01 do item: o aprovado entra como REV.02
            pa = os.path.join(up, f"AMD2600 REV{rev}.png")
            with open(pa, "wb") as fh: fh.write(_png((rev * 90, 0, 0)))
            drawings.apply({"kind": "desenho", "files": [{"name": os.path.basename(pa), "path": pa, "source": "teste", "folder": ""}]}, {"0": {"codes": "AMD2600", "rev": str(rev)}})
        os.makedirs(V.G_DES_RAIZ)
        vid = V.criar("des", "AMD2600"); V.salvar(vid, {"family": "ESTRUTURAL"})
        V.desenho(vid, "perfect", _Arq("PROJETO.png", _png())); V.desenho(vid, "fornecedor", _Arq("desenho.png", _png((90, 90, 90))))
        self.assertIsNone(V.obter(vid)["supplier"])
        resp = {"medidas": [], "damping": {"perfect": {"pf": [""] * 5, "py": [""] * 5}, "fornecedor": {"pf": [""] * 5, "py": [""] * 5}},
                "carimbo": {"fornecedor": "NINGBO E-WIN AUTO PARTS", "codigo_fornecedor": "dq50001"}}
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": True, "motivo": ""}), mock.patch.object(V, "_chamar_claude", return_value=resp) as chamada:
            v = V.ler(vid)
        self.assertEqual(len(chamada.call_args[0][0]), 2)          # com o projeto: PERFECT e fornecedor (update 36)
        self.assertEqual((v["supplier"], v["supplier_code"], v["dados"]["origem_forn"]), ("E-WIN", "DQ50001", {"supplier": "carimbo", "supplier_code": "carimbo"}))
        V.salvar(vid, {"supplier_code": "DQ50001-A"})          # digitado: o nome do arquivo não troca o código, mas troca o fornecedor lido
        v = V.desenho(vid, "fornecedor", _Arq("RED - AMD2600 - ZS - DQ77 - REV.03.png", _png((90, 90, 90))))
        self.assertEqual((v["supplier"], v["supplier_code"], v["nome_desenho"]), ("ZS", "DQ50001-A", "DES - AMD2600 - ZS - DQ50001-A - REV.02"))
        self.assertEqual(V.nome_desenho({"kind": "des", "code": "AMD2600", "supplier": "ZS", "supplier_code": None}, ".pdf", 2), "DES - AMD2600 - ZS - REV.02.pdf")          # sem código: o trecho sai
        # foto do damping: só DES; tirar apaga; a nova entra na aba DampingForce em A28:Q48
        with self.assertRaises(ValueError): V.foto_damping(V.criar("rd", "AMD0100"), _Arq("d.png", _png()))
        V.foto_damping(vid, _Arq("ensaio.jpg", _png((0, 0, 200), (600, 400)))); self.assertTrue(V.obter(vid)["imagens"]["foto_damping"])
        V.salvar(vid, {"foto_damping": None}); self.assertFalse(V.obter(vid)["imagens"]["foto_damping"])
        V.foto_damping(vid, _Arq("ensaio2.png", _png((0, 0, 200), (600, 400)))); self.assertTrue(V.imagem(vid, "foto_damping", tela=True))
        ls = V.obter(vid)["dados"]["linhas"]; ls[0].update(p="500", f="500", conferida=True); V.salvar(vid, {"linhas": ls})
        v = V.gerar(vid, "aprovada", by="teste", pdf=False); nome = "DES - AMD2600 - ZS - DQ50001-A - REV.02.pdf"          # update 34: sempre PDF
        c = self.db.conn()
        try: f = c.execute("SELECT filename, origin, rev_num, source FROM drawing_files WHERE id=?", (v["drawing_file_id"],)).fetchone()
        finally: c.close()
        self.assertEqual(tuple(f), (nome, "DESENVOLVIMENTO", 2, "Validação"))
        self.assertEqual(v["nome_desenho"], nome)
        pg = v["pasta_g"]; self.assertEqual((pg["caminho"], [a["nome"] for a in pg["arquivos"]]), (os.path.join(V.G_DES_RAIZ, "1- AMD2600", "VALIDAÇÃO"), [v["xlsx"], nome]))
        wb = openpyxl.load_workbook(V.arquivo_gerado(vid, "xlsx")[0]); ws, dm = wb.worksheets[0], wb.worksheets[1]
        self.assertEqual(sorted((i.anchor._from.col, i.anchor._from.row) for i in ws._images)[1:], [(0, 36), (18, 10)])          # update 36: projeto (S10) + fornecedor (A37); update 40 · Q10: centrado, desce uma linha
        self.assertEqual((len(dm._images), {(0, 27), (17, 10)} <= {(i.anchor._from.col, i.anchor._from.row) for i in dm._images}), (3, True))          # foto do damping em cima (R11), fornecedor embaixo (A28)
        n = V.obter(V.nova(vid)); self.assertTrue(n["imagens"]["foto_damping"]); self.assertIsNone(n["dados"].get("desenho_nome"))
        self.assertEqual(n["nome_desenho"], "DES - AMD2600 - ZS - DQ50001-A - REV.03")          # a próxima revisão de Desenhos

    def test_update37_damping_des_encontrado_e_tabela(self):
        """Update 37: em DES a linha de cima do damping (C:G) é o ensaio, digitado; o Claude lê só o damping do fornecedor (H:L), mesmo com o projeto.
        Em R11:AI25 a foto do damping e, ao lado, a tabela dos encontrados; a «Nova revisão» de uma DES concluída antes do ajuste inverte o damping."""
        import validacao as V, openpyxl, json
        with self.db.session() as c:
            c.execute("INSERT INTO rd_projects(code,suggestion,description,status) VALUES('AMD2602','DESENVOLVIMENTO','AMORTECEDOR DIANT.','EM DESENVOLVIMENTO')")
        os.makedirs(V.G_DES_RAIZ, exist_ok=True)
        vid = V.criar("des", "AMD2602"); V.salvar(vid, {"family": "ESTRUTURAL", "supplier": "ZS"})
        V.desenho(vid, "perfect", _Arq("PROJETO.png", _png())); V.desenho(vid, "fornecedor", _Arq("forn.png", _png((90, 90, 90))))
        dm = V.obter(vid)["dados"]["damping"]; dm["p"]["pf"] = ["95", "179", "446", "756", "944"]; V.salvar(vid, {"damping": dm})
        resp = {"medidas": [], "damping": {"perfect": {"pf": ["1"] * 5, "py": ["1"] * 5}, "fornecedor": {"pf": ["120", "270", "555", "770", "985"], "py": [""] * 5}}}
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": True, "motivo": ""}), mock.patch.object(V, "_chamar_claude", return_value=resp):
            v = V.ler(vid)
        self.assertEqual((v["dados"]["damping"]["p"]["pf"][0], v["dados"]["damping"]["f"]["pf"][0], v["dados"]["damping"]["p"]["py"][0]), ("95", "120", ""))
        ls = v["dados"]["linhas"]; ls[0].update(p="500", f="500", conferida=True); V.salvar(vid, {"linhas": ls})
        V.foto_damping(vid, _Arq("ensaio.png", _png((0, 0, 200), (400, 700))))
        v = V.gerar(vid, "aprovada", by="teste", pdf=False)
        self.assertEqual(v["dados"].get("damping_ordem"), "encontrado")
        dmp = openpyxl.load_workbook(V.arquivo_gerado(vid, "xlsx")[0]).worksheets[1]
        self.assertEqual((dmp["C11"].value, dmp["H11"].value), (95, 120))
        top = [i for i in dmp._images if (i.anchor._from.col, i.anchor._from.row) == (17, 10)]
        W, H = V._regiao_px(dmp, "R11:AI25"); self.assertEqual(len(top), 1)
        self.assertAlmostEqual(top[0].width / top[0].height, W / H, delta=0.05)          # foto e tabela lado a lado, na proporção do quadro
        n = V.obter(V.nova(vid)); self.assertEqual(n["dados"]["damping"]["p"]["pf"][0], "95")          # concluída depois do ajuste: não inverte
        with self.db.session() as c:          # concluída antes do ajuste (sem a marca): a nova revisão inverte
            c.execute("DELETE FROM validacoes WHERE id=?", (n["id"],))
            d = json.loads(c.execute("SELECT dados FROM validacoes WHERE id=?", (vid,)).fetchone()[0]); d.pop("damping_ordem")
            c.execute("UPDATE validacoes SET dados=? WHERE id=?", (json.dumps(d), vid))
        n = V.obter(V.nova(vid)); self.assertEqual((n["dados"]["damping"]["p"]["pf"][0], n["dados"]["damping"]["f"]["pf"][0]), ("120", "95"))
        self.assertEqual(V._tabela_damping({"pf": ["1"] * 5, "py": [""] * 5}).size, (1500, 470))

    def test_update34_f008_des_e_curvas(self):
        """Update 35/36: em DES com fotos, a grade vai em cima (S10, «picture of OEM/Reference») e o desenho do fornecedor embaixo (A37, «Sample received»);
        as fotos tiram o projeto PERFECT da validação. Grade automática (até 25 fotos).
        Update 34: «Gerar gráficos» grava «Curvas - … .pdf» (uma página), que vai para o G: com o F-008 e não passa para a nova revisão."""
        import validacao as V, openpyxl, pypdfium2 as pdfium
        with self.db.session() as c:
            c.execute("INSERT INTO rd_projects(code,suggestion,description,status) VALUES('AMD2601','DESENVOLVIMENTO','AMORTECEDOR DIANT.','EM DESENVOLVIMENTO')")
        os.makedirs(V.G_DES_RAIZ, exist_ok=True)
        vid = V.criar("des", "AMD2601"); V.salvar(vid, {"family": "ESTRUTURAL", "supplier": "ZS"})
        V.desenho(vid, "perfect", _Arq("PROJETO.png", _png(tam=(1600, 1000)))); V.desenho(vid, "fornecedor", _Arq("forn.png", _png((90, 90, 90), (900, 2400))))
        for k in range(3): V.foto(vid, _Arq(f"f{k}.png", _png((0, 80 * k, 0), (800, 600))))
        with self.assertRaises(ValueError): V.gerar_curvas(vid)          # sem os valores PERFECT do damping
        dm = V.obter(vid)["dados"]["damping"]
        dm["p"]["pf"] = ["300", "500", "800", "1100", "1400"]; dm["f"]["pf"] = ["310", "520", "1200", "1120", "1390"]
        dm["p"]["py"] = ["200", "350", "600", "900", "1200"]; dm["f"]["py"] = ["205", "340", "610", "905", ""]
        ls = V.obter(vid)["dados"]["linhas"]; ls[0].update(p="500", f="500", conferida=True); V.salvar(vid, {"linhas": ls, "damping": dm})
        v = V.gerar_curvas(vid, "teste"); nome = "Curvas - AMD2601 - ZS - REV.00.pdf"
        self.assertEqual(v["dados"]["curvas"]["nome"], nome)
        doc = pdfium.PdfDocument(V.arquivo_gerado(vid, "curvas")[0])
        try: self.assertEqual(len(doc), 1); w, h = doc[0].get_size(); self.assertGreater(w, h)          # A4 deitada
        finally: doc.close()
        self.assertEqual([tuple(round(x, 6) for x in V.faixa_damping(*a)) for a in ((500, 1, "relativa"), (800, 2, "faixa"))], [(375.0, 625.0), (710.0, 890.0)])
        v = V.gerar(vid, "aprovada", by="teste", pdf=False)
        self.assertIn(nome, [a["nome"] for a in v["pasta_g"]["arquivos"]]); self.assertTrue(os.path.isfile(os.path.join(v["pasta_g"]["caminho"], nome)))
        ws = openpyxl.load_workbook(V.arquivo_gerado(vid, "xlsx")[0]).worksheets[0]
        im = {(i.anchor._from.col, i.anchor._from.row): i for i in ws._images}
        self.assertIn((18, 9), im); self.assertIn((0, 36), im)
        self.assertAlmostEqual(im[(0, 36)].width / im[(0, 36)].height, 900 / 2400, delta=0.02)          # embaixo: o desenho do fornecedor, inteiro
        self.assertEqual(len(ws._images), 3)          # logo + fotos + fornecedor
        self.assertEqual(V.MAX_FOTOS, 25)
        from PIL import Image as PI
        g = V._grade_fotos([(PI.new("RGB", (800, 600)), "")] * 25, 1800, 1000)
        self.assertEqual(round(g.size[0] / g.size[1], 2), 1.8)          # a grade tem a proporção da região
        n = V.obter(V.nova(vid)); self.assertIsNone(n["dados"].get("curvas"))

    def test_fluxo_completo(self):
        import validacao as V, openpyxl
        vid = V.criar("rd", "amd0100", "teste")
        self.assertEqual(V.criar("rd", "AMD0100"), vid)                         # rascunho aberto: a mesma bancada
        v = V.obter(vid); self.assertEqual((v["family"], v["supplier"], len(v["dados"]["linhas"])), ("ESTRUTURAL", "ZS", 21))
        with self.assertRaises(ValueError): V.criar("rd", "AMD9999")             # fora do R-D
        # aba do R-D: o pendente de validação vem com o rascunho
        a = V.aba("rd", {}); self.assertEqual([r["code"] for r in a["rows"]], ["AMD0100", "AMD0200"]); self.assertEqual(a["rows"][0]["validacao"]["status"], "andamento")    # todos em andamento, pendente primeiro
        self.assertEqual([r["code"] for r in V.aba("rd", {"ver": "pendentes"})["rows"]], ["AMD0100"]); self.assertEqual(a["counts"], {"pendentes": 1, "todos": 2})
        self.assertEqual([r["code"] for r in V.aba("rd", {"q": "T-CROSS"})["rows"]], ["AMD0200"])
        # desenhos e máscara
        V.desenho(vid, "perfect", _Arq("PERFECT.png", _png())); V.desenho(vid, "fornecedor", _Arq("ZS DQ41746.png", _png((40, 40, 40))))
        with self.assertRaises(ValueError): V.desenho(vid, "fornecedor", _Arq("x.dwg", b"0"))
        v = V.salvar(vid, {"mascara": [{"t": "apagar", "r": [0.74, 0.79, 0.25, 0.19]}], "supplier_code": "DQ41746"})
        self.assertTrue(v["imagens"]["perfect_limpo"])
        from PIL import Image
        with Image.open(V.imagem(vid, "perfect_limpo")) as im: self.assertEqual(im.getpixel((round(im.width * 0.85), round(im.height * 0.88))), (255, 255, 255))
        V.salvar(vid, {"mascara": []}); self.assertFalse(V.obter(vid)["imagens"]["perfect_limpo"])          # desfazer tudo = desenho como veio
        V.salvar(vid, {"mascara": [{"t": "manter", "r": [0, 0, 0.5, 0.5]}]})
        # leitura (dublê do Claude): preenche, não confere, não aprova; linha já conferida fica
        V.salvar(vid, {"linhas": [{**l, "p": "1", "f": "1", "conferida": True} if l["nome"] == "BODY DIAMETER" else l for l in V.obter(vid)["dados"]["linhas"]]})
        resp = {"medidas": [{"nome": "LMAX", "perfect": {"valor": "553", "tol_mais": "3", "tol_menos": "3", "x": 0.5, "y": 0.1}, "fornecedor": {"valor": "552", "tol_mais": "3", "tol_menos": "-3", "x": 0.52, "y": 0.06}, "observacao": ""},
                            {"nome": "S", "perfect": {"valor": "157", "tol_mais": "", "tol_menos": "", "x": 0.53, "y": 0.13}, "fornecedor": {"valor": "155", "tol_mais": "", "tol_menos": "", "x": -1, "y": -1}, "observacao": ""},
                            {"nome": "BODY DIAMETER", "perfect": {"valor": "51", "tol_mais": "2.5", "tol_menos": "-2.5", "x": 0.4, "y": 0.4}, "fornecedor": {"valor": "51", "tol_mais": "", "tol_menos": "", "x": 0.7, "y": 0.35}, "observacao": ""}],
                "damping": {"perfect": {"pf": ["1155", "1360", "1575", "1745", ""], "py": ["110", "305", "460", "795", ""]}, "fornecedor": {"pf": ["455", "810", "1130", "1475", "1840"], "py": ["175", "240", "370", "590", "870"]}}}
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": True, "motivo": ""}), mock.patch.object(V, "_chamar_claude", return_value=resp) as chamada:
            v = V.ler(vid)
        self.assertEqual(len(chamada.call_args[0][0]), 2)                        # as duas imagens
        L = {l["nome"]: l for l in v["dados"]["linhas"]}
        self.assertEqual((L["LMAX"]["p"], L["LMAX"]["f"], L["LMAX"]["tm"], L["LMAX"]["tn"], L["LMAX"]["ap"], L["LMAX"]["conferida"]), ("553", "552", "3", "-3", "A", False))
        self.assertEqual((L["S"]["ap"], L["S"]["melhoria"], L["S"]["pf"]), ("R", "CHANGE TO 157", None))
        self.assertEqual((L["BODY DIAMETER"]["p"], L["BODY DIAMETER"]["conferida"]), ("1", True))                # conferida pelo usuário: a leitura não mexe
        self.assertEqual((v["damping_regra"], v["damping_ap"]["pf"], v["leitura_em"] is not None), ("relativa", "", True))      # Estrutural: 0,750 sem PERFECT → vazio, como o modelo
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": False, "motivo": "sem chave"}):
            with self.assertRaises(ValueError): V.ler(vid)
        # padrão: leitura pelo Claude desligada (nada vai para a API, nem com SDK e chave); ligada só em Configurações
        import rules
        with mock.patch.dict(os.environ, {"ANTHROPIC_API_KEY": "teste"}), mock.patch.object(V, "_chamar_claude") as nunca:
            self.assertEqual(V.ia_disponivel(), {"ok": False, "ligada": False, "motivo": ""})
            with self.assertRaises(ValueError): V.ler(vid)
            nunca.assert_not_called()
            rules.set_setting("validacao_ia", "1"); self.assertTrue(V.ia_disponivel()["ligada"]); rules.set_setting("validacao_ia", "0")
        # concluir só com tudo conferido
        with self.assertRaises(ValueError): V.gerar(vid, "aprovada", pdf=False)
        ls = V.obter(vid)["dados"]["linhas"]
        for l in ls: l["conferida"] = True
        ls[3].update(p="GAS", f="GAS"); ls[4].update(p="PA6", f="PLASTIC")         # SYSTEM, DUST COVER MATERIAL
        V.salvar(vid, {"linhas": ls})
        v = V.gerar(vid, "aprovada", by="teste", pdf=False)
        self.assertEqual((v["status"], v["xlsx"]), ("aprovada", "F-008 - Validation Test - Rev.00 - AMD0100 - ZS - DQ41746 - REV.00.xlsx"))
        wb = openpyxl.load_workbook(V.arquivo_gerado(vid, "xlsx")[0]); ws, dm, da = wb.worksheets[0], wb.worksheets[1], wb["Dados"]
        self.assertEqual((ws["B10"].value, ws["F10"].value, ws["I10"].value, ws["L10"].value, ws["M10"].value), ("LMAX", 553, 552, 3, -3))
        self.assertEqual((ws["O12"].value, ws["S50"].value, ws["S52"].value, dm["R41"].value, dm["C11"].value, dm["L12"].value), ("CHANGE TO 157", "X", None, "X", 1155, 870))
        self.assertEqual((ws["F13"].value, ws["L13"].value, ws["L14"].value), ("GAS", None, "N"))    # texto igual = A; texto diferente sem tolerância leva «N» (convenção do modelo)
        self.assertTrue(str(ws["N10"].value).startswith("=IF("))                   # a fórmula do modelo continua
        self.assertEqual((da["B9"].value, da["B19"].value, da["B22"].value, da["B23"].value, da["B26"].value), ("AMD0100", "ZS", "DQ41746", "R-D", "DRAWING"))
        self.assertEqual(len(ws._images), 3); self.assertEqual(len(dm._images), 3)  # logo + PERFECT + fornecedor
        # desenho aprovado em Desenhos, como revisão vigente
        c = self.db.conn()
        try: f = c.execute("SELECT f.filename,f.source,f.origin,l.code FROM drawing_files f JOIN drawing_links l ON l.file_id=f.id").fetchone()
        finally: c.close()
        self.assertEqual(tuple(f), ("RED - AMD0100 - ZS - DQ41746 - REV.00.pdf", "Validação", "REDESENVOLVIMENTO", "AMD0100"))
        self.assertEqual(v["drawing_file_id"] is not None, True)
        # update 23: cópia para a pasta do ZS no G: (nº 81 = maior + 1), com o F-008 e o desenho aprovado; copiar de novo substitui
        pg = v["pasta_g"]; dst = os.path.join(V.G_RAIZ, "ControleRedesenvolvimento - ZS", "81- AMD0100")
        self.assertEqual((pg["ok"], pg["caminho"], pg["nova"]), (True, dst, True))
        self.assertEqual(pg["arquivos"], [{"nome": v["xlsx"], "novo": True}, {"nome": "RED - AMD0100 - ZS - DQ41746 - REV.00.pdf", "novo": True}])
        self.assertEqual(sorted(os.listdir(dst)), sorted(x["nome"] for x in pg["arquivos"]))
        de_novo = V.copiar_para_pasta(vid); self.assertEqual((de_novo["caminho"], [x["novo"] for x in de_novo["arquivos"]]), (dst, [False, False]))
        self.assertEqual(V.obter(vid)["dados"]["pasta_g"]["caminho"], dst)
        # concluída: só leitura; nova validação abre outra
        with self.assertRaises(ValueError): V.salvar(vid, {"supplier": "X"})
        with self.assertRaises(ValueError): V.gerar(vid, "reprovada", pdf=False)
        # «Nova revisão» (no lugar de duplicar): Rev.01 com tudo da Rev.00; a lista mostra uma linha por validação (a revisão mais nova)
        nv = V.nova(vid); n = V.obter(nv); self.assertNotEqual(nv, vid); self.assertEqual(V.nova(vid), nv)          # uma revisão aberta por vez
        self.assertEqual((n["family"], n["revisao"], n["supplier_code"], n["conta"]["linhas"], n["imagens"]["fornecedor"]), ("ESTRUTURAL", 1, "DQ41746", 5, True))
        self.assertTrue(n["nome_f008"].endswith("DQ41746 - REV.01")); self.assertEqual([r["revisao"] for r in n["revisoes"]], [1, 0])
        lst = V.listagem({}); self.assertEqual((lst["counts"]["aprovada"], lst["counts"]["andamento"], lst["total"], lst["rows"][0]["n_revisoes"]), (0, 1, 1, 2))
        self.assertEqual(V.listagem({"status": "andamento"})["rows"][0]["conta"], {"linhas": 5, "conferidas": 5, "A": 3, "R": 2})      # só as linhas preenchidas contam
        V.excluir(nv); self.assertEqual((V.listagem({})["total"], V.listagem({})["counts"]["aprovada"]), (1, 1))
        self.assertIsNotNone(V.excluir(vid)["drawing_file_id"]); self.assertEqual(V.listagem({})["total"], 0)          # concluída também se exclui (o desenho fica em Desenhos)
        c = self.db.conn()
        try: self.assertEqual(c.execute("SELECT COUNT(*) FROM drawing_files").fetchone()[0], 1)
        finally: c.close()

    def test_mola_nome_imagem_leve_damping_e_pendentes_guardados(self):
        """Ajustes da etapa 24: «Item com mola» põe LMAX2 logo abaixo do LMAX (e tira), guardando o valor ao trocar de família; o nome da cota muda só nesta
        validação; a bancada usa a imagem leve (JPEG 1600 px) com chave que só muda quando a imagem muda; «1155±365» vira 1155; pendentes guardados até o banco mudar."""
        import validacao as V
        from PIL import Image
        vid = V.criar("rd", "AMD0100")
        v = V.salvar(vid, {"mola": True}); ls = v["dados"]["linhas"]
        self.assertEqual(([l["nome"] for l in ls[:3]], [l["n"] for l in ls[:3]], len(ls)), (["LMAX", "LMAX2", "LMIN"], [1, 2, 3], 22))
        ls[1]["p"] = "560"; ls[2]["nome"] = "lmin comprimido"; V.salvar(vid, {"linhas": ls})
        ls = V.obter(vid)["dados"]["linhas"]; self.assertEqual((ls[1]["mola"], ls[2]["nome"]), (True, "LMIN COMPRIMIDO"))
        v = V.salvar(vid, {"family": "CARTUCHO"}); self.assertEqual([(l["nome"], l["p"]) for l in v["dados"]["linhas"][:2]], [("LMAX", ""), ("LMAX2", "560")])
        v = V.salvar(vid, {"mola": False}); self.assertEqual((len(v["dados"]["linhas"]), "LMAX2" in [l["nome"] for l in v["dados"]["linhas"]]), (10, False))
        v = V.salvar(vid, {"damping": {"p": {"pf": ["1155±365", "1360", "", "", ""], "py": []}, "f": {}}}); self.assertEqual(v["dados"]["damping"]["p"]["pf"][:2], ["1155", "1360"])
        self.assertEqual(v["dados"]["damping"]["f"]["py"], [""] * 5)
        V.desenho(vid, "fornecedor", _Arq("F.png", _png(tam=(2400, 1700))))
        k1 = V.obter(vid)["img_ver"]["fornecedor"]; V.salvar(vid, {"supplier_code": "X"}); self.assertEqual(V.obter(vid)["img_ver"]["fornecedor"], k1)        # gravar não muda a chave
        with Image.open(V.imagem(vid, "fornecedor", tela=True)) as im: self.assertEqual((im.format, im.width), ("JPEG", 1600))
        with Image.open(V.imagem(vid, "fornecedor")) as im: self.assertEqual((im.format, im.width), ("PNG", 2400))
        p1 = V.pendentes_rd("rd"); self.assertIs(V.pendentes_rd("rd"), p1)          # mesmo banco: não recalcula
        with self.db.session() as c: c.execute("UPDATE rd_projects SET validation_substatus='PENDENTE VALIDAÇÃO' WHERE code='AMD0200'")
        self.assertEqual(sorted(V.pendentes_rd("rd")), ["AMD0100", "AMD0200"])

    def test_update28_aba_des_e_cancelados_fora(self):
        """Update 28: os pendentes valem para DES; status CANCEL* sai da lista e dos pendentes (R-D e DES); criar validação DES funciona."""
        import validacao as V
        ins = "INSERT INTO rd_projects(code,suggestion,description,family,brand,status,validation_substatus,supplier,make,vehicle,year_from,year_to) VALUES(?,?,?,'AMORTECEDOR','PERFECT',?,?,'ZS','FIAT','TORO',2020,2024)"
        with self.db.session() as c:
            c.execute(ins, ("AMD0500", "DESENVOLVIMENTO", "AMORTECEDOR DIANT. LD", "EM COTAÇÃO", "PENDENTE VALIDAÇÃO"))
            c.execute(ins, ("AMD0501", "DESENVOLVIMENTO", "AMORTECEDOR TRAS. LD", " cancelado ", "PENDENTE VALIDAÇÃO"))
            c.execute(ins, ("AMD0502", "REDESENVOLVIMENTO", "AMORTECEDOR TRAS. LE", "CANCELADO", "PENDENTE VALIDAÇÃO"))
        V._cache_pend.clear()
        d = V.aba("des", {}); self.assertEqual([r["code"] for r in d["rows"]], ["AMD0500"]); self.assertEqual(d["rows"][0]["flags"], ["pend_validacao"])
        self.assertEqual(sorted(V.pendentes_rd("des")), ["AMD0500"])
        self.assertNotIn("AMD0502", [r["code"] for r in V.aba("rd", {})["rows"]]); self.assertNotIn("AMD0502", V.pendentes_rd("rd"))
        # update 50: a tela lista os pendentes dos dois tipos, com o tipo em cada linha; validação começada sai da lista e volta na busca
        p = V.pendentes({}); self.assertEqual([(r["code"], r["kind"]) for r in p["rows"]], [("AMD0100", "rd"), ("AMD0500", "des")]); self.assertEqual((p["itens"], p["pares"], p["total"]), (2, 0, 2))
        self.assertEqual([r["code"] for r in V.pendentes({"kind": "des"})["rows"]], ["AMD0500"])
        vid = V.criar("des", "AMD0500"); self.assertEqual(V.obter(vid)["kind"], "des")
        self.assertEqual([r["code"] for r in V.pendentes({})["rows"]], ["AMD0100"]); self.assertEqual(V.pendentes({"q": "AMD0500"})["rows"][0]["validacao"]["id"], vid)
        c = V.listagem({})["counts"]; self.assertEqual((c["pendentes_des"], c["pendentes_rd"], c["pendentes"]), (0, 1, 1))
        self.assertEqual(V.listagem({"kind": "rd"})["counts"]["pendentes"], 1)

    def test_nome_do_arquivo_perfect_preenchido_e_par_ld_le(self):
        """Ajuste 3: fornecedor e código pelo nome do arquivo; PERFECT já preenchido (catálogo e validação anterior); validar um lado deixa o par pronto
        (medidas, posições, PERFECT vigente do par em Desenhos) com a decisão guardada; posições reaproveitadas e espelhadas."""
        import validacao as V, drawings
        self.assertEqual(V.ler_nome("RED - AMD0128 - ZS - DQ32713 - REV.06.pdf", "AMD0128"), {"supplier": "ZS", "supplier_code": "DQ32713", "rev": "06"})
        self.assertEqual(V.ler_nome("3_RED - AMD0100 - EWIN - DQF60333-02 - REV.03 (1).pdf"), {"supplier": "E-WIN", "supplier_code": "DQF60333-02", "rev": "03"})
        self.assertEqual(V.ler_nome("RED -AMD0122 - ZS - DQ43922 - REV.04.pdf")["supplier_code"], "DQ43922")
        self.assertNotIn("supplier_code", V.ler_nome("DES - 1BP31974AB - E-WIN - AMD0122 - REV.00.pdf"))       # depois do fornecedor vem o AMD: sem código
        self.assertEqual(V.ler_nome("desenho_final.pdf"), {})
        with self.db.session() as c:
            ids = {}
            for code, desc in (("AMD0138", "AMORTECEDOR DIANT. LD"), ("AMD0139", "AMORTECEDOR DIANT. LE")):
                ids[code] = c.execute("INSERT INTO products(perfect_code,description,family,catalog_position) VALUES(?,?,'ESTRUTURAL',2)", (code, desc)).lastrowid
                c.execute("INSERT INTO rd_projects(code,suggestion,description,family,brand,status,validation_substatus,supplier) VALUES(?,'REDESENVOLVIMENTO',?,'AMORTECEDOR','PERFECT','PEDIDO CONFIRMADO','PENDENTE VALIDAÇÃO','ZS')", (code, desc))
            c.execute("INSERT INTO side_pairs(right_product_id,left_product_id) VALUES(?,?)", (ids["AMD0138"], ids["AMD0139"]))
            c.execute("INSERT INTO dimensions(product_id,lmax_mm,lmin_mm,rod_diameter_mm) VALUES(?,553,396,22)", (ids["AMD0138"],))
        self.assertEqual(V.par("AMD0138"), {"code": "AMD0139", "side": "esquerdo", "meu_lado": "direito", "fonte": "planilha Lados"}); self.assertIsNone(V.par("AMD0100"))      # AMD0100 sem par
        # PERFECT vigente do par em Desenhos
        tmp = os.path.join(self.tmp, "up"); os.makedirs(tmp); pth = os.path.join(tmp, "RED - AMD0139 - ZS - DQ2 - REV.00.png"); open(pth, "wb").write(_png())
        drawings.apply({"kind": "desenho", "files": [{"name": os.path.basename(pth), "path": pth, "source": None, "folder": ""}]}, {"0": {"codes": "AMD0139"}})
        vid = V.criar("rd", "AMD0138"); L = {l["nome"]: l for l in V.obter(vid)["dados"]["linhas"]}
        self.assertEqual((L["LMAX"]["p"], L["LMAX"]["fonte_p"], L["S"]["p"], L["ROD DIAMETER"]["p"]), ("553", "catálogo", "157", "22"))
        V.desenho(vid, "perfect", _Arq("P.png", _png())); v = V.desenho(vid, "fornecedor", _Arq("RED - AMD0138 - ZS - DQ41746 - REV.00.png", _png()))
        self.assertEqual((v["supplier"], v["supplier_code"], v["lido_do_nome"]["supplier_code"]), ("ZS", "DQ41746", "DQ41746"))
        self.assertEqual((v["par"]["code"], v["par"]["lado"], v["par"]["meu"]), ("AMD0139", "LE", "LD"))
        ls = v["dados"]["linhas"]
        for l in ls:
            if l["p"]: l.update(f=l["p"], conferida=True)          # linha já preenchida pelo catálogo também precisa ser conferida
        for l in ls[:3]: l.update(pp=[0.2, 0.1], pf=[0.3, 0.1])
        V.salvar(vid, {"linhas": ls})
        r = V.gerar(vid, "aprovada", pdf=False)
        self.assertEqual((r["par_preparado"]["code"], r["par_preparado"]["lado"], r["par_preparado"]["perfect"]), ("AMD0139", "LE", True))
        w = V.obter(r["par_preparado"]["id"]); W = {l["nome"]: l for l in w["dados"]["linhas"]}
        self.assertEqual((w["family"], w["supplier"], w["supplier_code"], w["dados"]["origem_par"]["code"], w["dados"]["origem_par"]["decisao"]), ("ESTRUTURAL", "ZS", None, "AMD0138", "aprovada"))
        self.assertEqual((W["LMAX"]["f"], W["LMAX"]["conferida"], W["LMAX"]["pf"]), ("553", True, [0.3, 0.1])); self.assertTrue(w["imagens"]["perfect"])
        w = V.salvar(w["id"], {"espelhar": "ambos"}); self.assertEqual(w["dados"]["linhas"][0]["pf"], [0.7, 0.1])          # desenho do outro lado espelhado
        # validar de novo o lado já validado (próximo update): não nasce outra Rev.00 — é a Rev.01 da mesma série, com tudo da anterior
        nv = V.criar("rd", "AMD0138"); self.assertNotEqual(nv, vid); n = V.obter(nv)
        self.assertEqual((n["revisao"], n["serie"], n["dados"]["linhas"][0]["p"], n["dados"]["linhas"][0]["pp"], n["dados"]["linhas"][0]["pf"]), (1, vid, "553", [0.2, 0.1], [0.3, 0.1]))
        self.assertEqual(V.criar("rd", "AMD0138"), nv)                              # revisão aberta: a mesma bancada
        # posições reaproveitáveis de outro código do mesmo fornecedor e família (o par, já com números)
        self.assertEqual(V.obter(w["id"])["reaproveitar"], {})                      # o par já tem todos os números: nada a oferecer

    def test_reprovar_nao_sobe_desenho_e_familia_troca_guardando_valores(self):
        import validacao as V
        vid = V.criar("rd", "AMD0200"); self.assertIsNone(V.obter(vid)["family"])        # sem família no catálogo: escolher
        with self.assertRaises(ValueError): V.salvar(vid, {"family": "CABINE"})
        V.salvar(vid, {"family": "CARTUCHO"}); ls = V.obter(vid)["dados"]["linhas"]; ls[0].update(p="400", f="401", tm="2", tn="2", conferida=True)
        V.salvar(vid, {"linhas": ls})
        self.assertEqual(V.obter(vid)["dados"]["linhas"][0]["tn"], "-2")                  # tolerância − sempre negativa
        v = V.salvar(vid, {"family": "CONVENCIONAL"}); self.assertEqual((len(v["dados"]["linhas"]), v["dados"]["linhas"][0]["p"]), (16, "400"))
        V.desenho(vid, "perfect", _Arq("P.png", _png())); V.desenho(vid, "fornecedor", _Arq("F.png", _png()))
        V.salvar(vid, {"supplier_code": "DQF1"})
        ls = V.obter(vid)["dados"]["linhas"]; del ls[5]; V.salvar(vid, {"linhas": ls})          # cota excluída na bancada (próximo update): 15 linhas
        # update 12: Ap decidido à mão vale sobre a conta (400 × 401 ±2 daria A), guarda quem e quando, e vai para o F-008 no lugar da fórmula
        ls = V.obter(vid)["dados"]["linhas"]; self.assertEqual(ls[0]["ap"], "A"); ls[0]["ap_manual"] = "R"
        v = V.salvar(vid, {"linhas": ls, "damping_manual": {"pf": "A", "py": "x"}}, por="teste")
        l0 = v["dados"]["linhas"][0]; self.assertEqual((l0["ap"], l0["ap_auto"], l0["ap_por"]), ("R", "A", "teste")); self.assertTrue(l0["ap_em"])
        self.assertEqual((v["damping_ap"]["pf"], v["dados"]["damping_manual"]["py"]), ("A", None)); self.assertEqual(v["conta"]["R"], 1)
        em = l0["ap_em"]; v = V.salvar(vid, {"linhas": v["dados"]["linhas"]}, por="outro"); self.assertEqual((v["dados"]["linhas"][0]["ap_por"], v["dados"]["linhas"][0]["ap_em"]), ("teste", em))          # sem mudar a decisão, quem decidiu fica
        v = V.gerar(vid, "reprovada", pdf=False); self.assertEqual(v["status"], "reprovada")
        import openpyxl
        wb = openpyxl.load_workbook(V.arquivo_gerado(vid, "xlsx")[0]); self.assertEqual(wb.worksheets[0]["N10"].value, "R"); self.assertTrue(str(wb.worksheets[0]["N11"].value).startswith("="))
        self.assertEqual(wb.worksheets[1]["M11"].value, "A"); self.assertTrue(str(wb.worksheets[1]["M12"].value).startswith("="))
        c = self.db.conn()
        try: self.assertEqual(c.execute("SELECT COUNT(*) FROM drawing_files").fetchone()[0], 0)
        finally: c.close()
        import openpyxl
        ws = openpyxl.load_workbook(V.arquivo_gerado(vid, "xlsx")[0]).worksheets[0]; self.assertEqual((ws["S50"].value, ws["S52"].value), (None, "X"))
        self.assertEqual((ws["B24"].value, ws["B25"].value), (ls[14]["nome"].upper(), None))          # a linha que sobrou no modelo sai limpa (sem o nome antigo)
        # update 22: a aba de damping conclui pelo Ap do damping (Pf aprovado à mão) mesmo com as medidas reprovadas; X verde no APPROVED e vermelho no DISAPPROVED
        wb = openpyxl.load_workbook(V.arquivo_gerado(vid, "xlsx")[0]); dm = wb.worksheets[1]
        self.assertEqual((dm["R41"].value, dm["R43"].value), ("X", None))
        cores = lambda w: {str(cf.sqref): [r.dxf.fill.bgColor.rgb for r in rs] for cf, rs in w.conditional_formatting._cf_rules.items() if str(cf.sqref) in ("R41", "R43", "S50", "S52:T53")}
        self.assertEqual(cores(dm), {"R41": [V.VERDE], "R43": [V.VERMELHO]}); self.assertEqual(cores(wb.worksheets[0]), {"S50": [V.VERDE], "S52:T53": [V.VERMELHO]})

    def test_update22_revisao_damping_imagens_e_desenho_que_sai(self):
        """Update 22: número da revisão editável em andamento; conclusão do damping pelo Ap dele; imagens dentro da área (largura da coluna como no Excel);
        reprovar uma revisão tira de Desenhos o desenho que a anterior aprovou."""
        import validacao as V, openpyxl
        from openpyxl.utils import range_boundaries, get_column_letter
        vid = V.criar("rd", "AMD0200"); V.salvar(vid, {"family": "CONVENCIONAL"})
        V.desenho(vid, "perfect", _Arq("P.png", _png(tam=(2400, 900)))); V.desenho(vid, "fornecedor", _Arq("F.png", _png(tam=(900, 2400))))
        ls = V.obter(vid)["dados"]["linhas"]; ls[0].update(p="400", f="401", tm="2", tn="2", conferida=True)
        V.salvar(vid, {"linhas": ls, "supplier_code": "DQF9"})
        # revisão: 0 a 99, só número
        for ruim in ("100", "-1", "x", ""):
            with self.assertRaises(ValueError, msg=ruim): V.salvar(vid, {"revisao": ruim})
        v = V.salvar(vid, {"revisao": "3"}); self.assertEqual(v["revisao"], 3); self.assertTrue(v["nome_f008"].endswith("DQF9 - REV.03"))
        # damping: algum R = reprovada; sem R e com A = aprovada; sem Ap = None (segue o botão)
        d = V.obter(vid)["dados"]; self.assertIsNone(V.decisao_damping(V.obter(vid), d))
        d["damping_manual"] = {"pf": {"v": "A"}, "py": {"v": "R"}}; self.assertEqual(V.decisao_damping(V.obter(vid), d), "reprovada")
        d["damping_manual"] = {"pf": {"v": "A"}}; self.assertEqual(V.decisao_damping(V.obter(vid), d), "aprovada")
        V.salvar(vid, {"damping_manual": {"pf": "R"}})
        v = V.gerar(vid, "aprovada", by="teste", pdf=False); self.assertTrue(v["drawing_file_id"]); self.assertEqual(v["desenho_retirado"], [])
        self.assertEqual((v["status"], v["pasta_g"]["ok"], "não existe" in v["pasta_g"]["erro"]), ("aprovada", False, True))          # sem a pasta do EWIN: conclui mesmo assim
        wb = openpyxl.load_workbook(V.arquivo_gerado(vid, "xlsx")[0]); ws, dm = wb.worksheets[0], wb.worksheets[1]
        self.assertEqual((ws["S50"].value, dm["R41"].value, dm["R43"].value, wb["Dados"]["B25"].value), ("X", None, "X", 3))          # medidas aprovadas, damping reprovado
        # imagens inteiras dentro da área (largura de coluna como o Excel: 13 → 91 px; antes 96)
        w0 = openpyxl.Workbook().active; w0.column_dimensions["B"].width = 13; w0.column_dimensions["C"].hidden = True
        self.assertEqual((V._px_coluna(w0, "B"), V._px_coluna(w0, "C")), (91, 0))
        for w, faixas in ((ws, ("S10:AJ34", "A37:R57")), (dm, ("R11:AI25", "A28:Q48"))):
            imgs = [i for i in w._images if getattr(i.anchor, "to", None) is not None]          # presa nos dois cantos (TwoCellAnchor)
            for fx in faixas:
                c1, r1, c2, r2 = range_boundaries(fx)
                W = sum(V._px_coluna(w, get_column_letter(c)) for c in range(c1, c2 + 1)); H = sum(V._px_linha(w, r) for r in range(r1, r2 + 1))
                i = next(i for i in imgs if (i.anchor._from.col, i.anchor._from.row) == (c1 - 1, r1 - 1))
                a, t = i.anchor._from, i.anchor.to          # fim da imagem medido do canto da área (EMU → px)
                fx_, fy_ = sum(V._px_coluna(w, get_column_letter(c)) for c in range(c1, t.col + 1)) + t.colOff / 9525, sum(V._px_linha(w, r) for r in range(r1, t.row + 1)) + t.rowOff / 9525
                iw, ih = fx_ - a.colOff / 9525, fy_ - a.rowOff / 9525
                self.assertLessEqual((t.col, t.row), (c2 - 1, r2 - 1), fx); self.assertLessEqual(fx_ + 6, W + 0.01, fx); self.assertLessEqual(fy_ + 6, H + 0.01, fx)
                self.assertGreater(max(iw / (W - 12), ih / (H - 12)), 0.97, fx)          # cabe com folga de 6 px e ocupa a área
        # nova revisão: número = maior + 1; não repete; reprovar tira o desenho que a Rev.03 aprovou
        nv = V.nova(vid); self.assertEqual(V.obter(nv)["revisao"], 4)
        with self.assertRaises(ValueError): V.salvar(nv, {"revisao": 3})
        r = V.gerar(nv, "reprovada", by="teste", pdf=False); self.assertEqual(r["desenho_retirado"], ["RED - AMD0200 - E-WIN - DQF9 - REV.00.pdf"])
        c = self.db.conn()
        try: self.assertEqual(c.execute("SELECT COUNT(*) FROM drawing_files").fetchone()[0], 0)
        finally: c.close()
        a = V.obter(vid); self.assertIsNone(a["drawing_file_id"]); self.assertEqual((a["dados"]["desenho_retirado"]["pela_revisao"], a["dados"]["desenho_retirado"]["por"]), (4, "teste"))
        self.assertTrue(any(f.startswith("fornecedor_original") for f in os.listdir(os.path.join(V.DIR, str(vid)))))          # o original continua na validação

    def test_pasta_do_redesenvolvimento(self):
        """Update 23: só ZS, E-WIN e XGM têm pasta; nº = maior + 1 onde ficam as numeradas (EWIN numa subpasta); o item que já tem pasta usa a mais recente;
        reprovar vai para REPROVA; o nome compara sem hífen e espaço; G: fora do ar vira erro, sem exceção."""
        import validacao as V
        R = V.G_RAIZ
        for p in ("ControleRedesenvolvimento - ZS/20 - AMD3125", "ControleRedesenvolvimento - ZS/12- AMD0100", "ControleRedesenvolvimento - ZS/78- AMD0100",
                  "ControleRedesenvolvimento - EWIN/Controle-redesenvolvimento - EWIN/115- AMD0001", "ControleRedesenvolvimento - EWIN/Part 1",
                  "ControleRedesenvolvimento - XGM/52- AMD7"):
            os.makedirs(os.path.join(R, *p.split("/")))
        d = V.pasta_destino({"code": "AMD2442", "supplier": "ZS"})
        self.assertEqual((d["pasta"], d["numero"], d["nova"], d["trecho"]), ("81- AMD2442", 81, True, ["redes", "ControleRedesenvolvimento - ZS", "81- AMD2442"]))
        self.assertEqual(V.pasta_destino({"code": "AMD3125", "supplier": "ZS"})["pasta"], "20 - AMD3125")
        d = V.pasta_destino({"code": "AMD0100", "supplier": "ZS"}); self.assertEqual((d["pasta"], d["nova"]), ("78- AMD0100", False))          # a mais recente
        d = V.pasta_destino({"code": "AMD0100", "supplier": "ZS"}, "reprovada"); self.assertEqual(d["caminho"], os.path.join(R, "ControleRedesenvolvimento - ZS", "78- AMD0100", "REPROVA"))
        d = V.pasta_destino({"code": "AMD0200", "supplier": "E-WIN"})
        self.assertEqual(d["caminho"], os.path.join(R, "ControleRedesenvolvimento - EWIN", "Controle-redesenvolvimento - EWIN", "116- AMD0200"))
        self.assertEqual(V.pasta_destino({"code": "AMD0200", "supplier": "xgm"})["pasta"], "53- AMD0200")
        self.assertEqual(V.pasta_destino({"code": "AMD0200", "supplier": "BROKIT"}), {"sem_pasta": True, "fornecedor": "BROKIT"})
        self.assertFalse(os.path.exists(os.path.join(R, "ControleRedesenvolvimento - ZS", "81- AMD2442")))          # a prévia não cria nada
        with mock.patch.object(V, "G_RAIZ", os.path.join(self.tmp, "nao_existe")): self.assertIn("erro", V.pasta_destino({"code": "AMD1", "supplier": "ZS"}))
        with self.assertRaises(ValueError): V.copiar_para_pasta(V.criar("rd", "AMD0100"))          # em andamento: nada a copiar

    def test_par_pela_aplicacao_lista_com_pares_e_sem_duplicar(self):
        """Próximo update (26/11/2026): item fora do catálogo acha o par pela aplicação (mesma montadora, veículo, aplicação, anos e eixo; lado oposto;
        desempate por prefixo e tipo; ambíguo = sem par); a lista traz o par do pendente; concluir um lado não duplica o par já validado."""
        import validacao as V
        app = ("HONDA", "ZR-V", 2024, 2025)
        with self.db.session() as c:
            for code, sug, desc, sub in (("AMD0453", "REDESENVOLVIMENTO", "AMORTECEDOR DIANT. LD", "PENDENTE VALIDAÇÃO"), ("AMD0454", "REDESENVOLVIMENTO", "AMORTECEDOR DIANT. LE", None),
                                         ("NZ6Z/18124/P", "DESENVOLVIMENTO", "AMORTECEDOR DIANT. LE", None), ("AMD0458", "REDESENVOLVIMENTO", "AMORTECEDOR TRAS. LE", None)):
                c.execute("INSERT INTO rd_projects(code,suggestion,description,family,brand,status,validation_substatus,supplier,make,vehicle,year_from,year_to) VALUES(?,?,?,'AMORTECEDOR','PERFECT','PEDIDO CONFIRMADO',?,'ZS',?,?,?,?)",
                          (code, sug, desc, sub, *app))
        self.assertEqual(V.par("AMD0453"), {"code": "AMD0454", "side": "esquerdo", "meu_lado": "direito", "fonte": "aplicação"})       # NZ6Z (montadora) e o traseiro ficam fora
        self.assertEqual(V.par("AMD0454")["code"], "AMD0453")
        with self.db.session() as c:
            c.execute("INSERT INTO rd_projects(code,suggestion,description,make,vehicle,year_from,year_to) VALUES('AMD0459','REDESENVOLVIMENTO','AMORTECEDOR DIANT. LE',?,?,?,?)", app)
        self.assertIsNone(V.par("AMD0453"))                                          # dois candidatos AMD do R-D: não adivinha
        with self.db.session() as c: c.execute("DELETE FROM rd_projects WHERE code='AMD0459'")
        V._cache_pend.clear()
        a = {r["code"]: r for r in V.aba("rd", {"ver": "pendentes"})["rows"]}
        self.assertEqual((sorted(a), a["AMD0454"]["par_de"]), (["AMD0100", "AMD0453", "AMD0454"], "AMD0453"))          # o par do pendente vem junto
        # par já validado: concluir o outro lado não cria outra validação dele; validar de novo é a Rev.01
        pid = V.criar("rd", "AMD0454")
        with self.db.session() as c: c.execute("UPDATE validacoes SET status='reprovada', concluida_em='2026-11-26T10:00:00' WHERE id=?", (pid,))
        vid = V.criar("rd", "AMD0453"); pp = V.preparar_par(vid)
        self.assertEqual((pp["id"], pp["ja"]["status"]), (pid, "reprovada"))
        c = self.db.conn()
        try: self.assertEqual(c.execute("SELECT COUNT(*) FROM validacoes WHERE code='AMD0454'").fetchone()[0], 1)
        finally: c.close()
        r1 = V.criar("rd", "AMD0454"); n = V.obter(r1)
        self.assertEqual((n["revisao"], n["serie"], n["status"]), (1, pid, "andamento"))

    def test_update39_carimbo_ao_enviar_e_desenho_renomeado(self):
        """Q4–Q7: ao enviar o desenho do fornecedor (leitura ligada) o app lê só o carimbo, numa chamada curta, e confere código PERFECT, fornecedor e código
        do fornecedor; código diferente só avisa. «Baixar desenho renomeado» sai em PDF com o nome padrão; o original PNG fica como chegou."""
        import validacao as V
        with self.db.session() as c:
            c.execute("INSERT INTO rd_projects(code,suggestion,description,status) VALUES('AMD2700','DESENVOLVIMENTO','AMORTECEDOR DIANT.','EM DESENVOLVIMENTO')")
        vid = V.criar("des", "AMD2700"); V.salvar(vid, {"family": "ESTRUTURAL", "supplier": "ZS"})
        self.assertEqual(V.desenho_renomeado(vid), (None, None))
        cb = {"carimbo": {"fornecedor": "Zhejiang ZS Shock", "codigo_fornecedor": "dq41746", "codigo_perfect": "AMD 2700"}}
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": True, "motivo": ""}), mock.patch.object(V, "_chamar_claude", return_value=cb) as chamada:
            v = V.desenho(vid, "fornecedor", _Arq("desenho.png", _png((90, 90, 90))))
        self.assertEqual((len(chamada.call_args[0][0]), chamada.call_args[0][2], chamada.call_args[0][3]), (1, V.SCHEMA_CARIMBO, "low"))
        self.assertEqual((v["supplier_code"], v["confere"]["code"], v["confere"]["supplier"], v["confere"]["supplier_code"]), ("DQ41746", "ok", "ok", "ok"))
        V.salvar(vid, {"supplier_code": "DQ999"}); self.assertEqual(V.obter(vid)["confere"]["supplier_code"], "diferente")          # o digitado fica; a tela avisa
        cb["carimbo"]["codigo_perfect"] = "AMD0218"
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": True, "motivo": ""}), mock.patch.object(V, "_chamar_claude", return_value=cb):
            v = V.ler_carimbo(vid)
        self.assertEqual((v["confere"]["code"], v["confere"]["par"], v["confere"]["lido"]["codigo_perfect"]), ("diferente", False, "AMD0218"))
        # erro na leitura não desfaz o envio; desenho novo apaga a leitura anterior; leitura desligada: nada é chamado
        with mock.patch.object(V, "ia_disponivel", return_value={"ok": True, "motivo": ""}), mock.patch.object(V, "_chamar_claude", side_effect=ValueError("Sem conexão")):
            v = V.desenho(vid, "fornecedor", _Arq("novo.png", _png((10, 10, 10))))
        self.assertEqual((v["imagens"]["fornecedor"], v["confere"], v["carimbo_erro"]), (True, None, "Sem conexão"))
        with mock.patch.object(V, "_chamar_claude") as nunca: V.desenho(vid, "fornecedor", _Arq("outro.png", _png())); nunca.assert_not_called()
        p, nome = V.desenho_renomeado(vid)
        self.assertEqual(nome, "DES - AMD2700 - ZS - DQ999 - REV.00.pdf")
        with open(p, "rb") as fh: self.assertEqual(fh.read(5), b"%PDF-")
        self.assertEqual([os.path.basename(x) for x in glob.glob(os.path.join(V.DIR, str(vid), "fornecedor_original.*"))], ["fornecedor_original.png"])
        self.assertEqual(V.arquivo_gerado(vid, "desenho")[1], nome)

if __name__ == "__main__": unittest.main()
