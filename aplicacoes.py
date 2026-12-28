"""Update 45 · Q1: aplicações da planilha Motorcraft (sem montadora nem eixo na planilha).
A que o servidor já traz (mesmo produto, mesmo modelo, anos que se cruzam) sai: é repetida e o ano final dela é pior. A que só a Motorcraft tem fica como FORD,
com eixo e lado da descrição do produto. Roda na abertura do app, na sincronização e na carga das planilhas; os códigos OEM e a base Brands não mudam."""


def repetida(c, pid, model, ini, fim, src):
    """O servidor (ou outra fonte) já tem este produto neste modelo em anos que se cruzam?"""
    return c.execute("""SELECT 1 FROM applications WHERE product_id=? AND upper(trim(model))=upper(trim(?)) AND coalesce(source_id,0)<>? AND make IS NOT NULL
        AND coalesce(year_from,0)<=coalesce(?,9999) AND coalesce(year_to,9999)>=coalesce(?,0)""", (pid, model, src, fim, ini)).fetchone() is not None


def arrumar(c):
    """Tira as repetidas, completa as demais e refaz os anos finais (anos.preencher). Devolve quantas saíram."""
    import anos, loaders
    fora = 0
    for i, pid, md, a, b, src, desc in c.execute("""SELECT a.id,a.product_id,a.model,a.year_from,a.year_to,a.source_id,p.description FROM applications a JOIN products p ON p.id=a.product_id
            JOIN sources s ON s.id=a.source_id WHERE upper(s.name) LIKE '%MOTORCRAFT%'""").fetchall():
        if repetida(c, pid, md, a, b, src): c.execute("DELETE FROM applications WHERE id=?", (i,)); fora += 1
        else: c.execute("UPDATE applications SET make=coalesce(make,'FORD'),axle=coalesce(axle,?),side=coalesce(side,?) WHERE id=?", (*loaders._axle_side(desc), i))
    anos.preencher(c)
    return fora
