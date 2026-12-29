#!/usr/bin/env python3
# TESTE DE RESTAURAÇÃO do backup, num banco ISOLADO que existe só dentro do Cloud Shell (emulador do Firestore).
#   python3 restaurar-teste.py                 -> usa o backup mais novo em ~/backup-nc
#   python3 restaurar-teste.py ARQUIVO.json.enc
# Abre o arquivo com a senha, sobe um banco de teste local (sem internet do Firebase, sem projeto real), grava nele
# todos os registros do backup, lê tudo de volta e compara campo a campo. No fim, o banco local é desligado e some.
# Não acessa a produção nem o projeto de testes, não muda nada no Firebase, não usa cota e não tem custo.
import getpass, glob, hashlib, json, os, shutil, signal, socket, subprocess, sys, tempfile, time, urllib.error, urllib.request

PORTA = 8095
PROJ = "demo-restauro-isolado"           # projeto "demo-": o emulador não liga para nenhum projeto real
BASE = f"http://127.0.0.1:{PORTA}/v1/projects/{PROJ}/databases/(default)/documents"
FT = os.environ.get("NC_FIREBASE_BIN", "")  # só nos testes do Claude; no Cloud Shell usa npx firebase-tools@13.35.1
EMU = None; PASTA_TMP = None

def fim(msg, cod=1):
    desliga()
    print("PARADO: " + msg); print("NADA FOI MUDADO NO FIREBASE (o teste é só no banco local do Cloud Shell)."); sys.exit(cod)

def desliga():
    global EMU
    if EMU and EMU.poll() is None:
        try: os.killpg(EMU.pid, signal.SIGTERM); EMU.wait(timeout=20)
        except Exception:
            try: os.killpg(EMU.pid, signal.SIGKILL)
            except Exception: pass
    EMU = None
    if PASTA_TMP: shutil.rmtree(PASTA_TMP, ignore_errors=True)

def local(metodo, u, corpo=None):
    # trava: este comando só conversa com o banco local (127.0.0.1)
    if not u.startswith(f"http://127.0.0.1:{PORTA}/"): fim("TRAVA: tentou acessar um endereço que não é o banco local: " + u)
    dados = json.dumps(corpo).encode() if corpo is not None else None
    req = urllib.request.Request(u, data=dados, method=metodo, headers={"Authorization": "Bearer owner", "Content-Type": "application/json"})
    sem_proxy = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with sem_proxy.open(req, timeout=60) as r: return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e: return e.code, {"_erro": e.read().decode()[:300]}
    except Exception as e: return 0, {"_erro": str(e)}

def porta_livre():
    with socket.socket() as s: return s.connect_ex(("127.0.0.1", PORTA)) != 0

def normal(v):
    """valor do REST sem detalhes que não mudam o dado (ex.: ordem das chaves)"""
    return json.dumps(v, sort_keys=True, ensure_ascii=False)

def main():
    global EMU, PASTA_TMP
    print("== Teste de restauração do backup (banco isolado, só dentro do Cloud Shell) ==")
    arq = sys.argv[1] if len(sys.argv) > 1 else ""
    if not arq:
        L = sorted(glob.glob(os.path.expanduser("~/backup-nc/backup-*.json.enc")), key=os.path.getmtime)
        if not L: fim("não achei nenhum backup em ~/backup-nc. Rode o backup antes.")
        arq = L[-1]
    if not os.path.isfile(arq): fim("o arquivo não existe: " + arq)
    print("ok   arquivo: " + arq)
    if not shutil.which("java"): fim("o Java não está instalado neste terminal (o Cloud Shell já vem com ele).")
    if not FT and not shutil.which("npx"): fim("o Node (npx) não está instalado neste terminal (o Cloud Shell já vem com ele).")
    if not porta_livre(): fim(f"a porta {PORTA} já está em uso. Feche outros testes e rode de novo.")

    senha = getpass.getpass("Senha do arquivo de backup: ")
    r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "600000", "-md", "sha256", "-pass", "env:NC_SENHA", "-in", arq],
                       env=dict(os.environ, NC_SENHA=senha), capture_output=True)
    if r.returncode != 0: fim("não abriu: a senha está errada ou o arquivo está danificado.")
    try: b = json.loads(r.stdout)
    except Exception: fim("o arquivo abriu, mas o conteúdo não é um backup válido.")
    docs = b.get("documentos") or {}
    if not docs: fim("o backup está vazio.")
    cont = {}
    for nome in docs:
        partes = nome.split("/"); chave = partes[0] if len(partes) == 2 else "*/" + partes[-2]
        cont[chave] = cont.get(chave, 0) + 1
    if b.get("contagens") and b["contagens"] != cont: fim("as contagens gravadas no backup não batem com os registros dentro dele.")
    print(f"ok   backup de {b.get('projeto')} feito em {b.get('feito_em')}: {len(docs)} registros em {len(cont)} coleções")

    print("== Subindo o banco isolado (pode levar 1 a 2 minutos na primeira vez) ==")
    PASTA_TMP = tempfile.mkdtemp(prefix="nc-restauro-")
    open(os.path.join(PASTA_TMP, "firebase.json"), "w").write(json.dumps({"emulators": {"firestore": {"host": "127.0.0.1", "port": PORTA}, "ui": {"enabled": False}}}))
    cmd = ([FT] if FT else ["npx", "-y", "firebase-tools@13.35.1"]) + ["emulators:start", "--only", "firestore", "--project", PROJ]
    log = open(os.path.join(PASTA_TMP, "emulador.log"), "w")
    EMU = subprocess.Popen(cmd, cwd=PASTA_TMP, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    for i in range(180):
        if EMU.poll() is not None: fim("o banco isolado não subiu. Detalhes: " + open(os.path.join(PASTA_TMP, "emulador.log")).read()[-400:])
        s, _ = local("GET", f"{BASE}/conferencia/x")
        if s in (200, 404): break
        time.sleep(1)
    else: fim("o banco isolado demorou demais para subir.")
    print(f"ok   banco isolado no ar (só neste terminal, porta {PORTA})")

    print("== Restaurando os registros no banco isolado ==")
    falhas = []
    for i, (nome, d) in enumerate(sorted(docs.items())):
        s, j = local("PATCH", f"{BASE}/{urllib.parse.quote(nome, safe='/')}", {"fields": d.get("fields", {})})
        if s != 200: falhas.append((nome, s, j.get("_erro", "")[:120]))
        if (i + 1) % 500 == 0: print(f"     {i + 1} gravados…")
    if falhas: fim(f"{len(falhas)} registros não foram gravados no banco isolado. Primeiro: {falhas[0]}")
    print(f"ok   {len(docs)} registros gravados no banco isolado")

    print("== Conferindo: lendo tudo de volta e comparando campo a campo ==")
    dif = []
    for nome, d in sorted(docs.items()):
        s, j = local("GET", f"{BASE}/{urllib.parse.quote(nome, safe='/')}")
        if s != 200: dif.append((nome, "não voltou")); continue
        if normal(j.get("fields", {})) != normal(d.get("fields", {})): dif.append((nome, "voltou diferente"))
    # nada a mais: conta o que existe no banco isolado por coleção
    def lista(pai):
        out = []; tok = ""
        while True:
            s, j = local("POST", f"{BASE}{'/' + pai if pai else ''}:listCollectionIds", {"pageSize": 300, "pageToken": tok} if tok else {"pageSize": 300})
            out += j.get("collectionIds", []); tok = j.get("nextPageToken", "")
            if not tok: return out
    total, fila = 0, [""]
    while fila:
        pai = fila.pop(0)
        for c in lista(pai):
            tok = ""
            while True:
                s, j = local("GET", f"{BASE}/{pai + '/' if pai else ''}{c}?pageSize=300&showMissing=true" + (f"&pageToken={tok}" if tok else ""))
                for x in j.get("documents", []):
                    n = x["name"].split("/documents/", 1)[1]
                    if "fields" in x or "createTime" in x: total += 1
                    fila.append(n)
                tok = j.get("nextPageToken", "")
                if not tok: break
    h = hashlib.sha256(json.dumps({k: docs[k].get("fields", {}) for k in sorted(docs)}, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    desliga()
    print("\n== RESULTADO ==")
    if dif or total != len(docs):
        print(f"RESTAURAÇÃO COM PROBLEMA: {len(dif)} registros diferentes; no banco isolado havia {total} de {len(docs)}.")
        for n, m in dif[:10]: print(f"  - {n.split('/')[0]}/…: {m}")
        print("O banco isolado foi desligado. Copie este texto e mande para o Claude."); sys.exit(1)
    print(f"RESTAURAÇÃO OK: os {len(docs)} registros voltaram iguais, campo a campo, num banco isolado.")
    print(f"Código de conferência do conteúdo: {h}")
    print("O banco isolado já foi desligado e apagado. Nada foi mudado no Firebase.")
    print("Copie este resultado e mande para o Claude (não tem dados pessoais).")

if __name__ == "__main__":
    import urllib.parse
    try: main()
    except KeyboardInterrupt: fim("interrompido.")
    finally: desliga()
