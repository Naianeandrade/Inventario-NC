#!/usr/bin/env python3
# Backup completo dos dados do Firestore, SÓ COM LEITURA, rodado por você no Cloud Shell com a sua própria conta.
# - Não grava, não muda e não apaga nada no Firebase (só usa leitura; qualquer outro pedido é bloqueado pela trava abaixo).
# - Lê todas as coleções e subcoleções, inclusive as que o app não lista (ex.: config), e as regras publicadas.
# - O arquivo sai CRIPTOGRAFADO com uma senha que só você digita (CPF, PIX e conversas nunca aparecem na tela).
# - Não liga cobrança, não cria chave, não usa serviço pago.
# Uso: python3 backup-dados.py      (ele pergunta o projeto e a senha)
import getpass, hashlib, json, os, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

PROJETOS = {"inventario-nc-46116": "761785879656", "nc-inventario-teste": "956454427386"}
PASTA = os.path.expanduser("~/backup-nc")

def fim(msg):
    print("\nPARADO: " + msg)
    print("NADA FOI MUDADO NO FIREBASE (esta ferramenta só lê).")
    print("Copie este texto e mande para o Claude.")
    sys.exit(1)

P = None; TK = None; LEITURAS = 0; AVISOS = set()
# Cota grátis do Firestore: 50.000 leituras por dia, dividida com a equipe que usa o app.
# O Firestore cobra 1 leitura por documento devolvido numa lista (mínimo 1 por pedido) e 1 por pedido de nomes de coleções.
# Para nunca gastar a cota da equipe, a ferramenta para (sem mudar nada) se passar deste limite.
LIMITE_LEITURAS = 20000
def trava(metodo, u):
    """Só deixa passar leitura do projeto escolhido. Qualquer outra coisa para a ferramenta."""
    fs = f"https://firestore.googleapis.com/v1/projects/{P}/databases/(default)/documents"
    ok = (metodo == "GET" and (u.startswith(fs) or u.startswith(f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}")
                                or u.startswith(f"https://firebaserules.googleapis.com/v1/projects/{P}/")))
    ok = ok or (metodo == "POST" and u.startswith(fs) and u.split("?")[0].endswith(":listCollectionIds"))
    outro = [x for x in PROJETOS if x != P]
    if not ok or any(o in u for o in outro) or any(PROJETOS[o] in u for o in outro):
        fim("TRAVA: a ferramenta tentou um pedido que não é leitura do projeto escolhido (" + metodo + " " + u[:100] + "). Nada foi feito.")
    return u

def chama(metodo, u, corpo=None):
    global LEITURAS
    h = {"Authorization": "Bearer " + TK, "X-Goog-User-Project": P}
    dados = None
    if corpo is not None: dados = json.dumps(corpo).encode(); h["Content-Type"] = "application/json"
    for tentativa in range(5):
        req = urllib.request.Request(trava(metodo, u), data=dados, method=metodo, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                t = r.read(); j = json.loads(t) if t else {}
                if "firestore.googleapis.com" in u:   # só o Firestore conta na cota de leituras
                    LEITURAS += max(1, len(j.get("documents", [])))
                    if LEITURAS > LIMITE_LEITURAS:
                        fim(f"o backup já usou mais de {LIMITE_LEITURAS} leituras e parou para não gastar a cota grátis da equipe. Nenhum arquivo de backup foi criado.")
                return r.status, j
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 503) and tentativa < 4: time.sleep(2 * (tentativa + 1)); continue
            return e.code, {"_erro": e.read()[:300].decode("utf-8", "replace")}
        except Exception as e:
            if tentativa < 4: time.sleep(2 * (tentativa + 1)); continue
            return 0, {"_erro": str(e)}

def gcloud(*a):
    r = subprocess.run(["gcloud", *a], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else None

def colecoes(doc_nome):
    """Nomes das coleções dentro de um documento ('' = raiz)."""
    base = f"https://firestore.googleapis.com/v1/projects/{P}/databases/(default)/documents" + ("/" + doc_nome if doc_nome else "")
    out, tok = [], None
    while True:
        s, j = chama("POST", base + ":listCollectionIds", dict({"pageSize": 300}, **({"pageToken": tok} if tok else {})))
        if s != 200: fim(f"não consegui listar as coleções de '{doc_nome or 'raiz'}' ({s} {j.get('_erro', '')[:120]}).")
        out += j.get("collectionIds", []); tok = j.get("nextPageToken")
        if not tok: return out

def documentos(caminho):
    """Todos os documentos de uma coleção, inclusive os 'vazios' que só têm subcoleções."""
    base = f"https://firestore.googleapis.com/v1/projects/{P}/databases/(default)/documents/{caminho}"
    out, tok, vazios = [], None, True
    while True:
        q = {"pageSize": 300}
        if vazios: q["showMissing"] = "true"
        if tok: q["pageToken"] = tok
        s, j = chama("GET", base + "?" + urllib.parse.urlencode(q))
        if s == 403 and vazios and not tok:   # sem permissão para ver documentos vazios: lê os normais e avisa
            vazios = False; AVISOS.add("sem documentos vazios em: " + caminho); continue
        if s != 200: fim(f"não consegui ler a coleção '{caminho}' ({s} {j.get('_erro', '')[:120]}).")
        out += j.get("documents", []); tok = j.get("nextPageToken")
        if not tok: return out

def main():
    global P, TK
    print("== Backup dos dados (só leitura) ==")
    atual = gcloud("config", "get-value", "project")
    so = sys.argv[1] if len(sys.argv) > 1 else ""   # ex.: python3 backup-dados.py nc-inventario-teste  -> aceita SÓ esse projeto
    if so and so not in PROJETOS: fim("projeto desconhecido. Só estes dois são aceitos: " + ", ".join(PROJETOS) + ".")
    P = input(f"Digite o nome do projeto para o backup ({so or ' ou '.join(PROJETOS)}): ").strip()
    if so and P != so: fim(f'este comando aceita só o projeto "{so}".')
    if P not in PROJETOS: fim("projeto desconhecido. Só estes dois são aceitos: " + ", ".join(PROJETOS) + ".")
    if atual != P: fim(f'o projeto escolhido no Cloud Shell é "{atual}", não "{P}". Rode: gcloud config set project {P}')
    TK = gcloud("auth", "print-access-token")
    if not TK: fim("não consegui o acesso da sua conta no Cloud Shell.")
    s, j = chama("GET", f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}")
    if s != 200 or j.get("projectNumber") != PROJETOS[P]: fim(f"não confirmei o número do projeto {P} ({s}).")
    print(f"ok   projeto {P} ({PROJETOS[P]})")
    senha = getpass.getpass("Crie uma senha para o arquivo (mínimo 12 caracteres; guarde em lugar seguro): ")
    if len(senha) < 12: fim("a senha precisa ter pelo menos 12 caracteres.")
    if getpass.getpass("Digite a senha de novo: ") != senha: fim("as duas senhas não são iguais.")

    # 1) dados: percorre todas as coleções e subcoleções
    docs, cont, fila = {}, {}, [""]
    while fila:
        pai = fila.pop(0)
        for c in colecoes(pai):
            cam = (pai + "/" if pai else "") + c
            for d in documentos(cam):
                nome = d["name"].split("/documents/", 1)[1]
                if "fields" in d or "createTime" in d:
                    docs[nome] = {"fields": d.get("fields", {}), "createTime": d.get("createTime"), "updateTime": d.get("updateTime")}
                    chave = c if not pai else "*/" + c
                    cont[chave] = cont.get(chave, 0) + 1
                fila.append(nome)
        if len(docs) and len(docs) % 500 < 5: print(f"     {len(docs)} registros lidos…")
    print(f"ok   {len(docs)} registros lidos em {len(cont)} coleções")
    if AVISOS: print("ATENÇÃO: a conta não pôde ver documentos vazios (só com subcoleções) em " + str(len(AVISOS)) + " coleções. Com a conta de dona do projeto isso não acontece.")
    # 2) regras publicadas (texto)
    regras = None
    s, j = chama("GET", f"https://firebaserules.googleapis.com/v1/projects/{P}/releases/cloud.firestore")
    if s == 200 and j.get("rulesetName"):
        s2, r = chama("GET", f"https://firebaserules.googleapis.com/v1/{j['rulesetName']}")
        if s2 == 200: regras = "".join(f.get("content", "") for f in r.get("source", {}).get("files", []))
    print("ok   regras publicadas lidas" if regras else "ATENÇÃO: não consegui ler as regras publicadas; copie à mão em Firestore > Regras.")

    quando = time.strftime("%Y%m%d-%H%M")
    os.makedirs(PASTA, exist_ok=True); os.chmod(PASTA, 0o700)
    corpo = json.dumps({"projeto": P, "feito_em": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "contagens": cont,
                        "regras": regras, "documentos": docs}, ensure_ascii=False, sort_keys=True).encode()
    h_claro = hashlib.sha256(corpo).hexdigest()
    arq = f"{PASTA}/backup-{P}-{quando}.json.enc"
    env = dict(os.environ, NC_SENHA=senha)
    cmd = ["openssl", "enc", "-aes-256-cbc", "-pbkdf2", "-iter", "600000", "-md", "sha256", "-salt", "-pass", "env:NC_SENHA"]
    r = subprocess.run(cmd + ["-out", arq], input=corpo, env=env, capture_output=True)
    if r.returncode != 0: fim("não consegui criptografar o arquivo (openssl).")
    os.chmod(arq, 0o600)
    # 3) confere: abre de volta e compara
    r = subprocess.run(cmd + ["-d", "-in", arq], env=env, capture_output=True)
    if r.returncode != 0 or hashlib.sha256(r.stdout).hexdigest() != h_claro: fim("a conferência do arquivo falhou (não abriu igual).")
    volta = json.loads(r.stdout)
    if len(volta["documentos"]) != len(docs) or volta["contagens"] != cont: fim("a contagem do arquivo não bate.")
    h_arq = hashlib.sha256(open(arq, "rb").read()).hexdigest()
    if regras:
        ra = f"{PASTA}/regras-{P}-{quando}.txt"; open(ra, "w").write(regras)
    res = f"{PASTA}/resumo-{P}-{quando}.txt"
    with open(res, "w") as f:
        f.write(f"Backup de {P} em {quando}\nregistros: {len(docs)}\nleituras feitas: {LEITURAS}\navisos: {len(AVISOS)}\n")
        f.write(f"sha256 do conteúdo: {h_claro}\nsha256 do arquivo criptografado: {h_arq}\n\nRegistros por coleção:\n")
        for k in sorted(cont): f.write(f"  {k}: {cont[k]}\n")
    print(f"ok   arquivo conferido: abre com a senha e tem os mesmos {len(docs)} registros")
    print(f"\nBACKUP PRONTO (nada foi mudado no Firebase).\n  arquivo: {arq}\n  resumo:  {res}" + (f"\n  regras:  {ra}" if regras else ""))
    print(f"  leituras usadas: {LEITURAS} (o plano gratuito permite 50.000 por dia, contando o uso da equipe)")
    print("Para baixar para o seu aparelho, rode:\n  cloudshell download " + arq + "\n  cloudshell download " + res)
    print("Mande para o Claude só o arquivo de resumo (ele não tem dados pessoais). O arquivo .enc e a senha ficam só com você.")

if __name__ == "__main__":
    main()
