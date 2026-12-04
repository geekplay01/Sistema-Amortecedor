"""Login de administrador (um usuário local por enquanto; já preparado para mais perfis via coluna `role`).
  • Primeiro acesso: o app pede para CRIAR o administrador (nenhuma senha padrão).
  • Depois: login por sessão. Senha guardada com hash (werkzeug/scrypt), nunca em texto.
  • Desligar (só em desenvolvimento):  PSD_AUTH=off
  • Esqueceu a senha:  python auth.py reset   (apaga os usuários; no próximo acesso o app pede um novo administrador)
"""
import os, re, sys, time, secrets
from flask import request, session, redirect, url_for, render_template, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
import database as db

OPEN_PREFIXES = ("/login", "/setup", "/logout", "/cadastro", "/convite/", "/ipi/", "/static/", "/vendor/", "/favicon.ico", "/api/auth/me", "/sw.js")          # update 25: /ipi/<usuário> = link pessoal da aprovação de IPI
BOOT = secrets.token_hex(8)          # update 16: muda a cada vez que o app abre — sessão de antes do reinício não vale (todos entram de novo)
_FAILS = {}      # ip -> [timestamps] (bloqueio simples contra tentativas em sequência)

def enabled(): return os.environ.get("PSD_AUTH", "on").lower() != "off"

def _ensure():
    c = db.conn()
    try:
        c.execute("CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL COLLATE NOCASE, pw_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'admin', created_at TEXT DEFAULT CURRENT_TIMESTAMP, last_login TEXT)")
        cols = {r[1] for r in c.execute("PRAGMA table_info(users)")}
        if "avatar" not in cols: c.execute("ALTER TABLE users ADD COLUMN avatar TEXT")
        if "trocar_senha" not in cols: c.execute("ALTER TABLE users ADD COLUMN trocar_senha INTEGER NOT NULL DEFAULT 0")          # update 20: senha provisória, trocar no 1º acesso
        if "sem_senha" not in cols: c.execute("ALTER TABLE users ADD COLUMN sem_senha INTEGER NOT NULL DEFAULT 0")          # update 20: conta criada pelo sistema; o administrador define a provisória
        if "telefone" not in cols: c.execute("ALTER TABLE users ADD COLUMN telefone TEXT")          # update 24: contato opcional (preenche o WhatsApp do convite)
        if "email" not in cols: c.execute("ALTER TABLE users ADD COLUMN email TEXT")          # update 24: contato opcional (preenche o Gmail do convite)
        # update 24: convite de primeiro acesso, uso único, 7 dias; guarda só o hash do token (o link em si não fica no banco)
        c.execute("CREATE TABLE IF NOT EXISTS convites(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, token_hash TEXT UNIQUE NOT NULL, criado_em TEXT NOT NULL, expira_em TEXT NOT NULL, usado_em TEXT, por TEXT)")
        c.commit()
    finally: c.close()

def n_users():
    _ensure(); c = db.conn()
    try: return c.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    finally: c.close()

def secret_key():
    if os.environ.get("FLASK_SECRET"): return os.environ["FLASK_SECRET"]
    p = os.path.join(os.path.dirname(db.DB_PATH), ".secret_key"); os.makedirs(os.path.dirname(p), exist_ok=True)
    if not os.path.exists(p): open(p, "w").write(secrets.token_hex(32))
    return open(p).read().strip()

PROVISORIA_MIN = 6          # update 20: a senha provisória (que o administrador passa) pode ter 6 caracteres; a definitiva, 8

def create_user(username, password, role="admin", trocar=False):
    """trocar=True: senha provisória (mínimo 6); a pessoa cria a dela no primeiro acesso.
    Update 24: trocar=True sem senha = conta sem senha (não entra) até a pessoa usar o convite."""
    username = (username or "").strip()
    if len(username) < 3: raise ValueError("O usuário precisa ter ao menos 3 caracteres.")
    if not re.fullmatch(r"[\w.\-@]+", username): raise ValueError("Use apenas letras, números, ponto, hífen, sublinhado ou @ no usuário.")
    mn = PROVISORIA_MIN if trocar else 8; sem = trocar and not password
    if not sem and len(password or "") < mn: raise ValueError(f"A senha precisa ter ao menos {mn} caracteres.")
    _ensure(); c = db.conn()
    try:
        c.execute("INSERT INTO users(username,pw_hash,role,trocar_senha,sem_senha) VALUES(?,?,?,?,?)",
                  (username, generate_password_hash(secrets.token_hex(32) if sem else password), role, 1 if trocar else 0, 1 if sem else 0)); c.commit()
    except Exception as e:
        if "UNIQUE" in str(e): raise ValueError("Esse usuário já existe.")
        raise
    finally: c.close()

def check(username, password):
    _ensure(); c = db.conn()
    try:
        r = c.execute("SELECT id,username,pw_hash,role,avatar,trocar_senha,sem_senha FROM users WHERE username=?", ((username or "").strip(),)).fetchone()
        if r and not r["sem_senha"] and check_password_hash(r["pw_hash"], password or ""):          # update 20: conta sem senha definida não entra
            if r["role"] != "pendente": c.execute("UPDATE users SET last_login=CURRENT_TIMESTAMP WHERE id=?", (r["id"],)); c.commit()
            return {"id": r["id"], "username": r["username"], "role": r["role"], "avatar": bool(r["avatar"]), "trocar": bool(r["trocar_senha"])}
    finally: c.close()
    return None

def change_password(username, old, new):
    if not check(username, old): raise ValueError("Senha atual incorreta.")
    if len(new or "") < 8: raise ValueError("A nova senha precisa ter ao menos 8 caracteres.")
    c = db.conn()
    try: c.execute("UPDATE users SET pw_hash=?, trocar_senha=0 WHERE username=?", (generate_password_hash(new), username)); c.commit()
    finally: c.close()

def set_own_password(uid, new):
    """Update 20: a troca obrigatória do primeiro acesso (a pessoa já entrou com a senha provisória). Update 24: também a do convite; os convites abertos da pessoa deixam de valer."""
    if len(new or "") < 8: raise ValueError("A nova senha precisa ter ao menos 8 caracteres.")
    c = db.conn()
    try:
        c.execute("UPDATE users SET pw_hash=?, trocar_senha=0, sem_senha=0 WHERE id=?", (generate_password_hash(new), uid))
        c.execute("DELETE FROM convites WHERE user_id=? AND usado_em IS NULL", (uid,)); c.commit()
    finally: c.close()

# ---- update 24: convite de primeiro acesso (link de uso único, 7 dias) ----
CONVITE_DIAS = 7

def _hash_token(t): import hashlib; return hashlib.sha256((t or "").encode()).hexdigest()

def criar_convite(uid, por=None):
    """Gera o link da pessoa: cancela o convite anterior (ainda não usado) e devolve (token, expira_em ISO). Não vale para pedido de acesso nem para conta inexistente."""
    import datetime as dt
    r = _row(uid)
    if not r: raise ValueError("Usuário não encontrado.")
    if r["role"] == "pendente": raise ValueError("Libere o pedido de acesso antes: a pessoa já escolheu a senha dela.")
    t = secrets.token_urlsafe(24); agora = dt.datetime.now().replace(microsecond=0); ate = agora + dt.timedelta(days=CONVITE_DIAS)
    c = db.conn()
    try:
        c.execute("DELETE FROM convites WHERE user_id=? AND usado_em IS NULL", (uid,))
        c.execute("INSERT INTO convites(user_id,token_hash,criado_em,expira_em,por) VALUES(?,?,?,?,?)", (uid, _hash_token(t), agora.isoformat(), ate.isoformat(), por)); c.commit()
    finally: c.close()
    return t, ate.isoformat()

def convite_valido(token):
    """A conta do convite, se o link ainda vale (não usado, no prazo, conta existente e liberada); senão None."""
    import datetime as dt
    if not token or len(token) > 100: return None
    _ensure(); c = db.conn()
    try:
        r = c.execute("SELECT v.id cid, u.id, u.username, u.role FROM convites v JOIN users u ON u.id=v.user_id WHERE v.token_hash=? AND v.usado_em IS NULL AND v.expira_em>?",
                      (_hash_token(token), dt.datetime.now().replace(microsecond=0).isoformat())).fetchone()
        return dict(r) if r and r["role"] != "pendente" else None
    finally: c.close()

def usar_convite(token, senha):
    """A pessoa cria a senha pelo convite: grava a senha, marca o convite como usado e devolve o usuário para entrar."""
    import datetime as dt
    v = convite_valido(token)
    if not v: raise LookupError("convite")
    if len(senha or "") < 8: raise ValueError("A nova senha precisa ter ao menos 8 caracteres.")
    c = db.conn()
    try: c.execute("UPDATE convites SET usado_em=? WHERE id=?", (dt.datetime.now().replace(microsecond=0).isoformat(), v["cid"])); c.commit()          # antes da senha: set_own_password apaga os convites não usados
    finally: c.close()
    set_own_password(v["id"], senha)
    return check(v["username"], senha)

def set_contato(uid, telefone=None, email=None):
    """Update 24: celular e e-mail opcionais (vazio apaga). Celular: só números, DDD + número (10 ou 11 dígitos) ou com o 55 na frente."""
    if not _row(uid): raise ValueError("Usuário não encontrado.")
    sets = {}
    if telefone is not None:
        d = re.sub(r"\D", "", str(telefone))
        if d and not (len(d) in (10, 11) or (d.startswith("55") and len(d) in (12, 13))): raise ValueError("Celular inválido: use DDD e número, como (11) 98765-4321.")
        sets["telefone"] = d or None
    if email is not None:
        e = str(email).strip()
        if e and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", e): raise ValueError("E-mail inválido.")
        sets["email"] = e or None
    if not sets: return
    c = db.conn()
    try: c.execute(f"UPDATE users SET {', '.join(k + '=?' for k in sets)} WHERE id=?", (*sets.values(), uid)); c.commit()
    finally: c.close()

def _row(uid):
    _ensure(); c = db.conn()
    try: return c.execute("SELECT id,username,role,avatar,created_at,last_login,trocar_senha,sem_senha FROM users WHERE id=?", (uid,)).fetchone()
    finally: c.close()

SESSAO = {"aprovador_ipi": 7 * 24 * 3600}          # update 10: aprovador entra pelo celular e fica 7 dias; os demais 12 h
SESSAO_PADRAO = 12 * 3600

def _entrar(u):
    session.clear(); session["user"] = u; session.permanent = True; session["ate"] = time.time() + SESSAO.get(u.get("role"), SESSAO_PADRAO); session["boot"] = BOOT

def current_user():
    u = session.get("user")
    if not u: return None
    if session.get("ate") and time.time() > session["ate"]: session.clear(); return None
    if session.get("boot") != BOOT: session.clear(); return None          # update 16: entrou antes do último reinício do app
    r = _row(u["id"])          # sempre o estado atual (usuário renomeado, perfil alterado, conta removida)
    if not r: session.clear(); return None
    return {"id": r["id"], "username": r["username"], "role": r["role"], "avatar": bool(r["avatar"]), "trocar": bool(r["trocar_senha"])}

AVATAR_DIR = os.path.join(db.DATA_DIR, "avatars")          # ao lado do banco (cópia de teste ≠ pasta real)

def change_username(uid, password, new):
    new = (new or "").strip()
    if len(new) < 3: raise ValueError("O usuário precisa ter ao menos 3 caracteres.")
    if not re.fullmatch(r"[\w.\-@]+", new): raise ValueError("Use apenas letras, números, ponto, hífen, sublinhado ou @.")
    r = _row(uid)
    if not r or not check(r["username"], password): raise ValueError("Senha atual incorreta.")
    c = db.conn()
    try: c.execute("UPDATE users SET username=? WHERE id=?", (new, uid)); c.commit()
    except Exception as e:
        if "UNIQUE" in str(e): raise ValueError("Esse usuário já existe.")
        raise
    finally: c.close()

def set_avatar(uid, data):
    """Foto de perfil: aceita PNG/JPG/WEBP/GIF, recorta quadrado e grava 256×256 PNG (remove metadados)."""
    from PIL import Image
    import io
    if len(data) > 8 * 1024 * 1024: raise ValueError("A foto precisa ter até 8 MB.")
    try: im = Image.open(io.BytesIO(data)); im.load()
    except Exception: raise ValueError("Arquivo não é uma imagem válida (use PNG, JPG ou WEBP).")
    im = im.convert("RGBA"); w, h = im.size; s = min(w, h); im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((256, 256), Image.LANCZOS)
    os.makedirs(AVATAR_DIR, exist_ok=True); im.save(os.path.join(AVATAR_DIR, f"{int(uid)}.png"), "PNG")
    c = db.conn()
    try: c.execute("UPDATE users SET avatar=? WHERE id=?", (f"{int(uid)}.png", uid)); c.commit()
    finally: c.close()

def clear_avatar(uid):
    p = os.path.join(AVATAR_DIR, f"{int(uid)}.png")
    if os.path.exists(p): os.remove(p)
    c = db.conn()
    try: c.execute("UPDATE users SET avatar=NULL WHERE id=?", (uid,)); c.commit()
    finally: c.close()

# ---- administração de usuários ----
def list_users():
    import datetime as dt
    _ensure(); c = db.conn(); agora = dt.datetime.now().replace(microsecond=0).isoformat()
    try: return [dict(r) | {"avatar": bool(r["avatar"]), "trocar_senha": bool(r["trocar_senha"]), "sem_senha": bool(r["sem_senha"])}
                 for r in c.execute("SELECT id,username,role,avatar,created_at,last_login,trocar_senha,sem_senha,telefone,email,"          # update 24: contato e o prazo do convite aberto
                                    "(SELECT max(expira_em) FROM convites v WHERE v.user_id=users.id AND v.usado_em IS NULL AND v.expira_em>?) convite_ate FROM users ORDER BY role='pendente' DESC, username", (agora,))]
    finally: c.close()

def _admins():
    c = db.conn()
    try: return c.execute("SELECT COUNT(*) FROM users WHERE role='admin'").fetchone()[0]
    finally: c.close()

ROLES = ("admin", "user", "aprovador_ipi", "pendente")          # update 9: «Aprovador IPI» só vê a aprovação de IPI (APROVADOR_OK); update 20: «pendente» = pediu acesso no login, ainda não liberado
APROVADOR_OK = ("/aprovacao-ipi", "/api/ipi/aprovador", "/api/aba", "/api/auth/")

def admin_set_role(uid, role):
    if role not in ROLES: raise ValueError("Perfil inválido.")
    r = _row(uid)
    if not r: raise ValueError("Usuário não encontrado.")
    if r["role"] == "admin" and role != "admin" and _admins() <= 1: raise ValueError("Precisa existir ao menos um administrador.")
    c = db.conn()
    try: c.execute("UPDATE users SET role=? WHERE id=?", (role, uid)); c.commit()
    finally: c.close()

def admin_reset_password(uid, new, by_id=None):
    """Update 20: a senha que o administrador define para OUTRA pessoa é provisória (mínimo 6): ela cria a dela no primeiro acesso."""
    outro = uid != by_id; mn = PROVISORIA_MIN if outro else 8
    if len(new or "") < mn: raise ValueError(f"A nova senha precisa ter ao menos {mn} caracteres.")
    if not _row(uid): raise ValueError("Usuário não encontrado.")
    c = db.conn()
    try: c.execute("UPDATE users SET pw_hash=?, trocar_senha=?, sem_senha=0 WHERE id=?", (generate_password_hash(new), 1 if outro else 0, uid)); c.commit()
    finally: c.close()

def n_pendentes():
    _ensure(); c = db.conn()
    try: return c.execute("SELECT COUNT(*) FROM users WHERE role='pendente'").fetchone()[0]
    finally: c.close()

APROVADORES_IPI = ("mariana", "gabriel.santos", "gabriel.gusmao")          # update 20: contas dos aprovadores de IPI (ipi.APROVADORES)

def garantir_aprovadores():
    """Update 20: cria as contas dos três aprovadores que ainda não existem, perfil «Aprovador IPI», SEM senha utilizável:
    o administrador define a provisória em Configurações › Usuários e cada um cria a sua no primeiro acesso. Só depois que o administrador existe."""
    _ensure(); c = db.conn(); feitos = []
    try:
        if not c.execute("SELECT 1 FROM users WHERE role='admin'").fetchone(): return feitos
        for u in APROVADORES_IPI:
            if c.execute("SELECT 1 FROM users WHERE username=?", (u,)).fetchone(): continue
            c.execute("INSERT INTO users(username,pw_hash,role,trocar_senha,sem_senha) VALUES(?,?,'aprovador_ipi',1,1)", (u, generate_password_hash(secrets.token_hex(32)))); feitos.append(u)
        c.commit(); return feitos
    finally: c.close()

def admin_delete(uid, by_id):
    r = _row(uid)
    if not r: raise ValueError("Usuário não encontrado.")
    if uid == by_id: raise ValueError("Você não pode remover a si mesmo.")
    if r["role"] == "admin" and _admins() <= 1: raise ValueError("Precisa existir ao menos um administrador.")
    clear_avatar(uid); c = db.conn()
    try: c.execute("DELETE FROM convites WHERE user_id=?", (uid,)); c.execute("DELETE FROM users WHERE id=?", (uid,)); c.commit()
    finally: c.close()
def is_admin(): return (current_user() or {}).get("role") == "admin" or not enabled()

def _blocked(ip):
    t = time.time(); _FAILS[ip] = [x for x in _FAILS.get(ip, []) if t - x < 600]; return len(_FAILS[ip]) >= 5

def init_app(app):
    app.secret_key = secret_key(); app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax", PERMANENT_SESSION_LIFETIME=max(SESSAO.values()))          # o prazo de cada perfil é conferido em current_user()

    @app.before_request
    def gate():
        if not enabled() or request.path.startswith(OPEN_PREFIXES): return None
        if n_users() == 0: return (jsonify(error="Crie o administrador em /setup.", setup=True), 401) if request.path.startswith("/api/") else redirect(url_for("setup"))
        u = current_user()
        if u and u.get("role") == "pendente": session.clear(); u = None          # update 20: voltou a «aguardando liberação»
        if u and u.get("trocar") and request.path != "/trocar-senha":          # update 20: senha provisória — só segue depois de criar a sua
            return (jsonify(error="Crie a sua senha antes de continuar.", trocar=True), 403) if request.path.startswith("/api/") else redirect(url_for("trocar_senha", next=request.full_path.rstrip("?")))
        if u and u.get("role") == "aprovador_ipi" and not request.path.startswith(APROVADOR_OK):          # update 9: o aprovador só vê a tela dele
            return (jsonify(error="Sem acesso a esta parte do sistema.", aprovador=True), 403) if request.path.startswith("/api/") else redirect("/aprovacao-ipi")
        if u: return None
        return (jsonify(error="Faça login.", login=True), 401) if request.path.startswith("/api/") else redirect(url_for("login", next=request.full_path.rstrip("?")))

    def _safe_next(n): return n if n and n.startswith("/") and not n.startswith("//") else "/"

    @app.route("/setup", methods=["GET", "POST"])
    def setup():
        if n_users() > 0: return redirect(url_for("login"))
        err = None
        if request.method == "POST":
            f = request.form
            try:
                if f.get("password") != f.get("password2"): raise ValueError("As senhas não conferem.")
                create_user(f.get("username"), f.get("password"), "admin"); u = check(f.get("username"), f.get("password")); _entrar(u); return redirect("/")
            except ValueError as e: err = str(e)
        return render_template("login.html", mode="setup", error=err, next="/")

    @app.route("/login", methods=["GET", "POST"])
    def login():
        if enabled() and n_users() == 0: return redirect(url_for("setup"))
        err = None; nxt = _safe_next(request.values.get("next")); usuario = (request.values.get("u") or request.form.get("username") or "").strip()[:60]
        if request.method == "POST":
            ip = request.remote_addr or "?"
            if _blocked(ip): err = "Muitas tentativas. Aguarde alguns minutos."
            else:
                u = check(request.form.get("username"), request.form.get("password"))
                if u and u["role"] == "pendente": err = "Seu pedido de acesso ainda não foi liberado. Fale com o administrador."          # update 20
                elif u:
                    _FAILS.pop(ip, None); _entrar(u)
                    return redirect(url_for("trocar_senha", next=nxt) if u.get("trocar") else nxt)
                else: _FAILS.setdefault(ip, []).append(time.time()); err = "Usuário ou senha incorretos."
        return render_template("login.html", mode="login", error=err, next=nxt, usuario=usuario)

    @app.route("/cadastro", methods=["GET", "POST"])
    def cadastro():
        """Update 20: «Criar acesso» na tela de login. A conta nasce «pendente»: não entra até o administrador liberar e escolher o perfil."""
        if enabled() and n_users() == 0: return redirect(url_for("setup"))
        err = ok = None; usuario = (request.form.get("username") or "").strip()[:60]
        if request.method == "POST":
            ip = request.remote_addr or "?"
            if _blocked(ip): err = "Muitas tentativas. Aguarde alguns minutos."
            else:
                try:
                    if request.form.get("password") != request.form.get("password2"): raise ValueError("As senhas não conferem.")
                    create_user(usuario, request.form.get("password"), "pendente"); ok = f"Pedido enviado. Assim que o administrador liberar, entre com o usuário {usuario} e a sua senha."
                except ValueError as e: _FAILS.setdefault(ip, []).append(time.time()); err = str(e)
        return render_template("login.html", mode="cadastro", error=err, ok=ok, next="/", usuario=usuario)

    @app.route("/trocar-senha", methods=["GET", "POST"])
    def trocar_senha():
        """Update 20: primeiro acesso com senha provisória — a pessoa cria a dela (mínimo 8) e segue para onde ia."""
        u = current_user()
        if not u: return redirect(url_for("login"))
        nxt = _safe_next(request.values.get("next"))
        if not u.get("trocar"): return redirect(nxt)
        err = None
        if request.method == "POST":
            try:
                if request.form.get("password") != request.form.get("password2"): raise ValueError("As senhas não conferem.")
                if check(u["username"], request.form.get("password")): raise ValueError("Escolha uma senha diferente da provisória.")
                set_own_password(u["id"], request.form.get("password")); _entrar(current_user()); return redirect(nxt)
            except ValueError as e: err = str(e)
        return render_template("login.html", mode="trocar", error=err, next=nxt, usuario=u["username"])

    @app.route("/convite/<token>", methods=["GET", "POST"])
    def convite(token):
        """Update 24: o link do convite (uso único, 7 dias) abre direto em «Crie a sua senha»; salvou, já entra. Sem senha provisória."""
        ip = request.remote_addr or "?"
        if _blocked(ip): return render_template("login.html", mode="convite_ruim", error="Muitas tentativas. Aguarde alguns minutos.", next="/"), 429
        v = convite_valido(token)
        if not v:
            _FAILS.setdefault(ip, []).append(time.time())          # link inventado ou vencido conta como tentativa
            return render_template("login.html", mode="convite_ruim", next="/"), 410
        err = None
        if request.method == "POST":
            try:
                if request.form.get("password") != request.form.get("password2"): raise ValueError("As senhas não conferem.")
                u = usar_convite(token, request.form.get("password")); _FAILS.pop(ip, None); _entrar(u); return redirect("/")
            except ValueError as e: err = str(e)
            except LookupError: return render_template("login.html", mode="convite_ruim", next="/"), 410
        return render_template("login.html", mode="convite", error=err, next="/", usuario=v["username"])

    @app.get("/ipi/<usuario>")
    def ipi_pessoal(usuario):
        """Update 25 · Q4: link pessoal da aprovação de IPI. Já entrou: abre a tela. Não entrou: login com o usuário preenchido e, depois, a tela."""
        if not enabled() or current_user(): return redirect("/aprovacao-ipi")
        return redirect(url_for("login", u=usuario.strip()[:60], next="/aprovacao-ipi"))

    @app.route("/logout")
    def logout(): session.clear(); return redirect(url_for("login"))

    @app.get("/api/auth/me")
    def me():
        u = current_user(); r = _row(u["id"]) if u else None
        return jsonify(user=(dict(u) | {"created_at": r["created_at"], "last_login": r["last_login"]}) if u else None, auth=enabled(), admin=is_admin(),
                       pendentes=n_pendentes() if is_admin() else 0)          # update 20: pedidos de acesso esperando o administrador

    def _need_user():
        u = current_user()
        if not u: raise PermissionError("Faça login.")
        return u
    def _need_admin():
        if not is_admin(): raise PermissionError("Somente administradores.")
        return current_user()
    @app.errorhandler(PermissionError)
    def _denied(e): return jsonify(error=str(e)), 403

    @app.post("/api/auth/username")
    def uname():
        b = request.get_json(force=True) or {}; u = _need_user()
        try: change_username(u["id"], b.get("password"), b.get("username"))
        except ValueError as e: return jsonify(error=str(e)), 400
        return jsonify(ok=True, username=(b.get("username") or "").strip())

    @app.post("/api/auth/avatar")
    def avatar_up():
        u = _need_user(); f = request.files.get("file")
        if not f: return jsonify(error="Escolha uma imagem."), 400
        try: set_avatar(u["id"], f.read())
        except ValueError as e: return jsonify(error=str(e)), 400
        return jsonify(ok=True)

    @app.delete("/api/auth/avatar")
    def avatar_del(): clear_avatar(_need_user()["id"]); return jsonify(ok=True)

    @app.get("/avatar/<int:uid>")
    def avatar_get(uid):
        from flask import send_file, abort
        _need_user(); r = _row(uid); p = os.path.join(AVATAR_DIR, f"{uid}.png")
        if not r or not r["avatar"] or not os.path.exists(p): abort(404)
        resp = send_file(p, mimetype="image/png"); resp.headers["Cache-Control"] = "private, max-age=60"; return resp

    @app.get("/api/admin/users")
    def adm_users(): _need_admin(); return jsonify(users=list_users(), me=(current_user() or {}).get("id"))

    @app.post("/api/admin/users")
    def adm_user_new():
        """Update 20: um ou vários de uma vez ({usuarios: [{username, role}], password}); a senha é provisória (mínimo 6) e cada um cria a sua no 1º acesso.
        Update 24: a senha provisória é opcional; sem ela a conta fica sem senha até a pessoa usar o convite. Devolve os ids para abrir os convites."""
        _need_admin(); b = request.get_json(force=True) or {}
        lista = b.get("usuarios") if isinstance(b.get("usuarios"), list) else [{"username": b.get("username"), "role": b.get("role")}]
        lista = [x for x in lista if (x.get("username") or "").strip()]
        if not lista: return jsonify(error="Informe ao menos um usuário."), 400
        criados, erros = [], []
        for x in lista:
            role = x.get("role") if x.get("role") in ROLES and x.get("role") != "pendente" else "user"
            try: create_user(x.get("username"), b.get("password"), role, trocar=True); criados.append(x["username"].strip())
            except ValueError as e: erros.append(f"{(x.get('username') or '').strip()}: {e}")
        if not criados: return jsonify(error="; ".join(erros)), 400
        ids = {u["username"].lower(): u["id"] for u in list_users()}
        return jsonify(ok=True, criados=criados, erros=erros, ids=[ids[n.lower()] for n in criados if n.lower() in ids])

    @app.put("/api/admin/users/<int:uid>")
    def adm_user_set(uid):
        me_ = _need_admin(); b = request.get_json(force=True) or {}
        try:
            if "telefone" in b or "email" in b: set_contato(uid, b.get("telefone"), b.get("email"))          # update 24
            if b.get("role"): admin_set_role(uid, b["role"])
            if b.get("password"): admin_reset_password(uid, b["password"], (me_ or {}).get("id"))
        except ValueError as e: return jsonify(error=str(e)), 400
        return jsonify(ok=True)

    @app.delete("/api/admin/users/<int:uid>")
    def adm_user_del(uid):
        me_ = _need_admin()
        try: admin_delete(uid, (me_ or {}).get("id"))
        except ValueError as e: return jsonify(error=str(e)), 400
        return jsonify(ok=True)

    @app.post("/api/auth/password")
    def pw():
        b = request.get_json(force=True) or {}; u = current_user()
        if not u: return jsonify(error="Faça login."), 401
        try: change_password(u["username"], b.get("old"), b.get("new"))
        except ValueError as e: return jsonify(error=str(e)), 400
        return jsonify(ok=True)

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "reset":
        if input("Apagar TODOS os usuários? (digite SIM) ").strip() == "SIM":
            _ensure(); c = db.conn(); c.execute("DELETE FROM users"); c.commit(); c.close(); print("Pronto. No próximo acesso o app pede a criação do administrador.")
    else: print("uso: python auth.py reset")
