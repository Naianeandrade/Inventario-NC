#!/usr/bin/env python3
# ENSAIO da implantação e da reversão, SÓ no projeto de testes nc-inventario-teste, com a sua conta do Cloud Shell.
#   python3 ensaio-implantacao.py antigo  -> põe no site de TESTE o app e as regras de HOJE da produção (nc-v80), como ponto de partida
#                                            NÃO use como reversão depois que a versão nova recebeu dados: as regras antigas deixam mudanças
#                                            sem histórico e mostram arquivados/retirados como normais. Para reverter, use "retorno".
#   python3 ensaio-implantacao.py novo    -> a "janela": troca regras e app pela versão nova (nc-v124) juntos, e mede quanto tempo levou
#   python3 ensaio-implantacao.py retorno -> REVERSÃO SEGURA: volta o app de hoje (nc-v80) com a "ponte" retorno.js e MANTÉM as regras novas
#                                            (nada fica sem histórico, arquivado/retirado continuam protegidos, ponto e cadastro não travam)
# Não cria chave, não mexe na produção (inventario-nc-46116), não apaga nada, não liga cobrança.
# Só muda alguma coisa depois que você digitar PUBLICAR.
import gzip, hashlib, io, json, os, re, subprocess, sys, tarfile, time, urllib.error, urllib.request

P = "nc-inventario-teste"; N = "956454427386"; PROD = "inventario-nc-46116"
MODO = sys.argv[1] if len(sys.argv) > 1 else ""
if MODO not in ("antigo", "novo", "retorno"):
    print("PARADO: diga o modo: python3 ensaio-implantacao.py antigo   (ou)   novo   (ou)   retorno"); print("NADA FOI MUDADO NEM PUBLICADO."); sys.exit(1)
SHA_NOVO = "2236b0c89633db1a06e7f07f3719638be40071d6"   # versão integrada das correções (nc-v124: A8 + iPhone PR 49 com o visual de antes + avisos PR 50 + gráficos PR 51 + trava da situação PR 52)
SHA_ANTIGO = "3776f0e743d76a88f7fadecd9ca727aabc731fb4"  # app de hoje da produção (main, nc-v80)
SHA_RETORNO = "02efd78600df59590fc16625a6d59ae02aed320e"  # app de hoje + ponte retorno.js (ramo claude/app-retorno)
SHA = {"novo": SHA_NOVO, "antigo": SHA_ANTIGO, "retorno": SHA_RETORNO}[MODO]
VERSAO = {"novo": "nc-v124", "antigo": "nc-v80", "retorno": "nc-v80-retorno"}[MODO]
# Regras antigas: as de hoje (main), com a lista de administradores trocada pela administradora FICTÍCIA de teste. Nada mais muda.
REGRAS_ANTIGAS_H = "c9dcb8dcae95af93a4449fc94fe65db8c4943323de54f6d30aa37f1f19549604"
MANIFESTO_NOVO = {  # sha256 dos arquivos testados nesta versão
    "copia.js": "78856cb730b34dd89932a69394405e5f502e1d1b017a431233d8b52f2bbea672",
    "envio.js": "ecd9a08bab6e491452180f8685b3e22a5585654f46bf376e3eea006a69688776",
    "firestore.rules": "d1a2ece7606f4935c55e7d373684f299debb2390c5e47fd0956c62bb22f46d89",
    "fundo-barra.jpg": "f08bb31884a6be9cf4cbc8e0f0d5f3708e88a59058bf9617f97b2a547194249c",
    "fundo-marca.jpg": "439c335709a22b3e6d71c2b75cdb572e5ce5813e76f464b58e9aef5cf48a4e93",
    "icon-192.png": "0680b8a11d68a69a09ac15b321263c030cf63d11e42120bf6b751434513c24e6",
    "icon-512.png": "72422db8b6d827e7c05d3635e8f976564129e8e1553a835b66dd78b2b56ea3b5",
    "icon-maskable-512.png": "bc77c0266e0ff9905b3b9cc411797e1f25fc72116603c266ca3fd0670b93454a",
    "index.html": "2058b0734a2779351092a3e4f31ddc524ef5067be485ad6389dd39ecaf6adb9e",
    "limpa.js": "c4c15439b1bcebb1ed5d6a3eec40524e895f8b78261453bcee19510396a54ac3",
    "logo-app-192.png": "eb7427037c0c590113286b488db69318b8ff196b599d64c0a3fdc7922a26a11f",
    "logo-app.png": "3071f5b0b8ce0022b88f383efa6fc5df62e746fca3d084d218cf86a3b4ac8b57",
    "logo-barra.jpg": "a213c08fc1107f0f0f972076fa33df273c1c7ec36235ced3cfcaac5b82233cc6",
    "logo-marca.jpg": "6256a5c00636803cbae1e96e08f27a523902c7775ed6e2c09cb80d6248f89bb0",
    "logo-nc.jpg": "f5699c30c99ab3dbd036fed1139072d02ff91ea6f500b99e4301fb118a0842ea",
    "manifest-visitante.webmanifest": "8509486a4876762e1d3c1f73300259cbbff9ce6a6c572b5044bb7c80b93243ba",
    "manifest.webmanifest": "99858c523ccf473a286f8490293f94279979c82f1b36bf67901f2e09ead8e5d3",
    "robo-192.png": "a1e1e98d9e282c82b5254c68c6a99c8a8356b4d9175ae19927254e5b7d2fea15",
    "robo-512.png": "7b28703a9d69e75c1f3d400a19a7da742bb9809356a1b083013832a44c103c69",
    "robo-maskable-512.png": "d26f4e7c7c4925a6994122ff5a0478aa0d00f819abbe05340199c7a36d164a05",
    "robo-splash.svg": "f603b47aad36561005541ecbe128f5380e287a4f7328f852206b8c223938de21",
    "saida.js": "7fc43fdeb1a1532cdf0d8076f05d4750375707534266a0d681c20220e277e4a0",
    "shim.js": "b6109f01facd60f97627b04b930d87caaa0af4472fc8563d7da56f9eb283f86b",
    "sw.js": "a356b074f84a6bb2f978528c9bfc8d3867885572eda707bf8572214bf258eca8",
    "uso.js": "0692397457fcc8c7cb9969278906122baf73fb582fc14f261ce590a0ab822447",
}
MANIFESTO_ANTIGO = {  # sha256 dos arquivos do app de hoje (main 3776f0e, nc-v80)
    "firestore.rules": "9a0f60575b2aceafb4ca4f86b2128a165e1c28b9b59999fb4ab49dbf0205c27e",
    "fundo-barra.jpg": "f08bb31884a6be9cf4cbc8e0f0d5f3708e88a59058bf9617f97b2a547194249c",
    "fundo-marca.jpg": "439c335709a22b3e6d71c2b75cdb572e5ce5813e76f464b58e9aef5cf48a4e93",
    "icon-192.png": "0680b8a11d68a69a09ac15b321263c030cf63d11e42120bf6b751434513c24e6",
    "icon-512.png": "72422db8b6d827e7c05d3635e8f976564129e8e1553a835b66dd78b2b56ea3b5",
    "icon-maskable-512.png": "bc77c0266e0ff9905b3b9cc411797e1f25fc72116603c266ca3fd0670b93454a",
    "index.html": "823a25664d6eae088e627298920d3404098e1b9e47fc4583c7d0f1feb43c7e0c",
    "logo-app-192.png": "eb7427037c0c590113286b488db69318b8ff196b599d64c0a3fdc7922a26a11f",
    "logo-app.png": "3071f5b0b8ce0022b88f383efa6fc5df62e746fca3d084d218cf86a3b4ac8b57",
    "logo-barra.jpg": "a213c08fc1107f0f0f972076fa33df273c1c7ec36235ced3cfcaac5b82233cc6",
    "logo-marca.jpg": "6256a5c00636803cbae1e96e08f27a523902c7775ed6e2c09cb80d6248f89bb0",
    "logo-nc.jpg": "f5699c30c99ab3dbd036fed1139072d02ff91ea6f500b99e4301fb118a0842ea",
    "manifest-visitante.webmanifest": "8509486a4876762e1d3c1f73300259cbbff9ce6a6c572b5044bb7c80b93243ba",
    "manifest.webmanifest": "99858c523ccf473a286f8490293f94279979c82f1b36bf67901f2e09ead8e5d3",
    "robo-192.png": "a1e1e98d9e282c82b5254c68c6a99c8a8356b4d9175ae19927254e5b7d2fea15",
    "robo-512.png": "7b28703a9d69e75c1f3d400a19a7da742bb9809356a1b083013832a44c103c69",
    "robo-maskable-512.png": "d26f4e7c7c4925a6994122ff5a0478aa0d00f819abbe05340199c7a36d164a05",
    "robo-splash.svg": "f603b47aad36561005541ecbe128f5380e287a4f7328f852206b8c223938de21",
    "shim.js": "8bca04b54bcd5f6618fe3ae89b4aba1c4b2324ea00a34f332586f8ff3ba5ab4d",
    "sw.js": "c022cf659a26c5a13d222a16b0f9163f80acfc1ee57b58c08dfaa45c7db95284",
}
# App de retorno = app de hoje com 3 mudanças: index.html carrega retorno.js, sw.js com versão nova (os aparelhos atualizam) e o próprio retorno.js.
# As regras NÃO vêm desse ramo: no retorno ficam as regras NOVAS (as mesmas da versão nova, conferidas pelo MANIFESTO_NOVO).
MANIFESTO_RETORNO = {k: v for k, v in MANIFESTO_ANTIGO.items() if k != "firestore.rules"}
MANIFESTO_RETORNO.update({
    "index.html": "bb22ef4558e1c8cbf13e7a48af40bf91e3e054f0642b0a5311dd106fef7546c1",
    "sw.js": "0ce665fcea138fd0284a5da5c2e3b0f38249b9befedf505cb3ea5461018bb568",
    "retorno.js": "9e1cc285f20cff24a6ba6b4f15c1eedaded5ec1dc72468ce2a28a9f32900ae59",
})
MANIFESTO = {"novo": MANIFESTO_NOVO, "antigo": MANIFESTO_ANTIGO, "retorno": MANIFESTO_RETORNO}[MODO]
# Contas FICTÍCIAS de teste (domínio example.com, reservado: nenhum e-mail real). Só estas são marcadas como verificadas.
CONTAS = {
    "admin": {"email": "nc.teste.admin@example.com", "uid": "iuDbpPMFZVTFP5qK8xXyBQIlMVE2"},
    "coord": {"email": "nc.teste.coord@example.com", "uid": "SW7b1qq7GRPN3osrC979bbVGDzl1"},
    "lider": {"email": "nc.teste.lider@example.com", "uid": "Yj8th8Flu3fFnkpEtC7z8470gVE2"},
    "inv": {"email": "nc.teste.inv@example.com", "uid": "NNmp62qCCfMc3gGSOMXVK61Lf0o2"},
    "vis": {"email": "nc.teste.vis@example.com", "uid": "rxpCgF2Q9ERRsfEKEy89ZxcRRxI3"},
}
ADMIN_TESTE = "nc.teste.admin@example.com"
CONFIG_TESTE = """// Configuração do PROJETO DE TESTES (nc-inventario-teste). Não é a produção.
window.NC_CONFIG = {
  firebase: {
    apiKey: "AIzaSyCCPDm4OrOOhviwraqTGBs0Bdi0smrpr-s",
    authDomain: "nc-inventario-teste.firebaseapp.com",
    projectId: "nc-inventario-teste",
    storageBucket: "nc-inventario-teste.firebasestorage.app",
    messagingSenderId: "956454427386",
    appId: "1:956454427386:web:22bfc052f0d72ec23e0743"
  },
  vapidKey: ""
};
"""
if MODO in ("antigo", "retorno"):  # o app antigo lê os administradores do config.js
    CONFIG_TESTE = CONFIG_TESTE.replace('  vapidKey: ""\n};', '  vapidKey: "",\n  admins: ["nc.teste.admin@example.com"]\n};')
FASE = "antes"   # antes | durante | depois
FEITO = []

def fim(msg):
    print("\nPARADO: " + msg)
    if FASE == "antes" or not FEITO: print("NADA FOI MUDADO NEM PUBLICADO.")
    else:
        print("ATENÇÃO: algumas etapas já tinham sido feitas: " + (", ".join(FEITO) or "nenhuma confirmada") + ".")
        print("Tudo isso fica só no projeto de testes. Rodar este comando de novo é seguro (ele pula o que já está certo).")
    print("Copie este texto e mande para o Claude.")
    sys.exit(1)

# Trava: este comando só fala com o projeto de testes, com o site de teste e com o GitHub (para baixar a versão).
PERMITIDOS = (
    f"https://codeload.github.com/Naianeandrade/Inventario-NC/tar.gz/{SHA}",
    f"https://codeload.github.com/Naianeandrade/Inventario-NC/tar.gz/{SHA_NOVO}",  # no retorno, só para as regras novas
    f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}",
    f"https://firestore.googleapis.com/v1/projects/{P}/",
    f"https://identitytoolkit.googleapis.com/admin/v2/projects/{P}/",
    f"https://identitytoolkit.googleapis.com/v1/projects/{P}/",
    f"https://firebaserules.googleapis.com/v1/projects/{P}/",
    f"https://firebasehosting.googleapis.com/v1beta1/projects/{P}/",
    f"https://firebasehosting.googleapis.com/v1beta1/sites/{P}/",
    f"https://upload-firebasehosting.googleapis.com/upload/sites/{P}/",
    f"https://{P}.web.app/",
)
def url(u):
    if not u.startswith(PERMITIDOS) or PROD in u or "761785879656" in u:
        fim("TRAVA: o comando tentou acessar um endereço fora do projeto de testes (" + u[:120] + "). Nada foi feito nesse endereço.")
    return u

TK = None
def chama(metodo, u, corpo=None, cru=None, tipo="application/json", aceita=(200,)):
    h = {"Authorization": "Bearer " + TK, "X-Goog-User-Project": P}
    dados = None
    if corpo is not None: dados = json.dumps(corpo).encode(); h["Content-Type"] = "application/json"
    if cru is not None: dados = cru; h["Content-Type"] = tipo
    req = urllib.request.Request(url(u), data=dados, method=metodo, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            t = r.read(); return r.status, (json.loads(t) if t and t[:1] in b"{[" else {})
    except urllib.error.HTTPError as e:
        t = e.read()
        if e.code in aceita: return e.code, {}
        return e.code, {"_erro": t[:500].decode("utf-8", "replace")}
    except Exception as e:
        return 0, {"_erro": str(e)}

def gcloud(*a):
    r = subprocess.run(["gcloud", *a], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else None

def sem_espaco(t): return hashlib.sha256(re.sub(r"\s+", "", t).encode()).hexdigest()

# ---------------- 1. Conferências (só leitura) ----------------
print("== 1. Projeto ==")
pc = gcloud("config", "get-value", "project")
if pc != P: fim(f"o projeto escolhido no Cloud Shell é \"{pc}\", não {P}. Troque o projeto no topo da página e rode de novo.")
TK = gcloud("auth", "print-access-token")
if not TK: fim("não consegui o acesso da sua conta no Cloud Shell.")
s, d = chama("GET", f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}")
if s != 200 or d.get("projectNumber") != N: fim(f"não consegui confirmar o projeto de testes ({s} {d.get('_erro','')}).")
print(f"ok   projeto de testes {P} ({N})")

print("== 2. Baixando a versão integrada ==")
def baixa(sha, manifesto):
    try:
        with urllib.request.urlopen(url(f"https://codeload.github.com/Naianeandrade/Inventario-NC/tar.gz/{sha}"), timeout=120) as r: tgz = r.read()
    except Exception as e: fim("não consegui baixar a versão do GitHub: " + str(e))
    a = {}
    try:
        with tarfile.open(fileobj=io.BytesIO(tgz)) as t:
            for m in t.getmembers():
                nome = m.name.split("/", 1)[1] if "/" in m.name else ""
                if nome in manifesto and m.isfile(): a[nome] = t.extractfile(m).read()
    except Exception: fim("o arquivo baixado do GitHub está corrompido ou não é o que o Claude testou.")
    for nome, h in manifesto.items():
        if nome not in a or hashlib.sha256(a[nome]).hexdigest() != h: fim(f"o arquivo {nome} não é igual ao que o Claude testou.")
    return a
arqs = baixa(SHA, MANIFESTO)
if MODO == "retorno":  # regras novas, da versão nova conferida
    regras = baixa(SHA_NOVO, {"firestore.rules": MANIFESTO_NOVO["firestore.rules"]})["firestore.rules"].decode()
else:
    regras = arqs.pop("firestore.rules").decode()
if MODO == "antigo":
    regras, n = re.subn(r"email\(\) in \[[^\]]*\]", "email() in ['nc.teste.admin@example.com']", regras)
    if n != 1 or hashlib.sha256(regras.encode()).hexdigest() != REGRAS_ANTIGAS_H: fim("as regras antigas adaptadas para o teste não ficaram iguais às que o Claude conferiu.")
if re.search(r"@(?!example\.com)[a-z0-9.-]+\.[a-z]", regras): fim("apareceu um e-mail que não é fictício nas regras.")
site = dict(arqs); site["config.js"] = CONFIG_TESTE.encode()
# As 3 marcas de pré-visualização de link (og:url/og:image/twitter:image) apontam para o site oficial: no app de teste, apontam para o site de teste.
site["index.html"] = site["index.html"].replace(b"https://naianeandrade.github.io/Inventario-NC/", f"https://{P}.web.app/".encode())
for nome, c in site.items():
    if PROD.encode() in c or b"761785879656" in c or b"naianeandrade.github.io" in c or re.search(rb"@(gmail|hotmail|outlook|yahoo)\.", c): fim(f"apareceu endereço ou configuração do ambiente oficial em {nome}.")
if b'projectId: "nc-inventario-teste"' not in site["config.js"]: fim("o config.js de teste não ficou certo.")
print(f"ok   {len(MANIFESTO)} arquivos conferidos, iguais aos testados")
print(f"ok   app com {len(site)} arquivos; nenhum aponta para o ambiente oficial (config.js e links de pré-visualização só do projeto de testes)")

print("== 3. Situação atual do projeto de testes (só leitura) ==")
s, _ = chama("GET", f"https://firestore.googleapis.com/v1/projects/{P}/databases/(default)")
if s != 200: fim("o banco Firestore do projeto de testes não existe ou não pôde ser lido.")
print("ok   banco Firestore criado")
s, cfg = chama("GET", f"https://identitytoolkit.googleapis.com/admin/v2/projects/{P}/config")
if s != 200: fim(f"não consegui ler a configuração do login ({s}).")
if not cfg.get("signIn", {}).get("email", {}).get("enabled"): fim("o login por e-mail e senha não está ligado (Authentication > Método de login).")
print("ok   login por e-mail e senha ligado")
s, rel = chama("GET", f"https://firebaserules.googleapis.com/v1/projects/{P}/releases/cloud.firestore", aceita=(404,))
regras_ok = False; rel_existe = s == 200
if s == 200:
    s2, rs = chama("GET", f"https://firebaserules.googleapis.com/v1/{rel['rulesetName']}")
    if s2 != 200: fim("não consegui ler as regras atuais do banco de testes.")
    regras_ok = sem_espaco("".join(f["content"] for f in rs["source"]["files"])) == sem_espaco(regras)
elif s != 404: fim(f"não consegui ler as regras atuais do banco de testes ({s}).")
print("ok   regras do banco de testes: " + ("já são as testadas" if regras_ok else "precisam ser trocadas pelas testadas"))
pend_contas = []
for k, c in CONTAS.items():
    s, d = chama("POST", f"https://identitytoolkit.googleapis.com/v1/projects/{P}/accounts:lookup", {"localId": [c["uid"]]})
    us = d.get("users", []) if s == 200 else None
    if us is None: fim(f"não consegui consultar a conta de teste {c['email']} ({s}).")
    if len(us) != 1 or us[0].get("email") != c["email"] or not c["email"].endswith("@example.com"): fim(f"a conta de teste {c['email']} não está como o Claude criou.")
    if not us[0].get("emailVerified"): pend_contas.append(k)
print(f"ok   5 contas fictícias de teste encontradas; {len(pend_contas)} a marcar como verificadas")
s, _ = chama("GET", f"https://firestore.googleapis.com/v1/projects/{P}/databases/(default)/documents/admins/{ADMIN_TESTE}", aceita=(404,))
if s not in (200, 404): fim(f"não consegui consultar admins ({s}).")
admin_ok = s == 200
print("ok   administradora fictícia de teste: " + ("já existe" if admin_ok else "a criar em admins"))
s, ss = chama("GET", f"https://firebasehosting.googleapis.com/v1beta1/projects/{P}/sites")
if s == 403 and "SERVICE_DISABLED" in ss.get("_erro", ""): site_ok = None
elif s == 200:
    nomes = [x.get("name", "") for x in ss.get("sites", [])]
    if any(not n.endswith("/sites/" + P) for n in nomes): fim("o projeto de testes tem outro site além do app de teste: " + ", ".join(nomes))
    site_ok = any(n.endswith("/sites/" + P) for n in nomes)
else: fim(f"não consegui ler o Hosting do projeto de testes ({s}).")
print("ok   site do app de teste: " + ("existe" if site_ok else "a criar"))

# ---------------- 2. Confirmação ----------------
print("\nVai fazer, SÓ no projeto de testes nc-inventario-teste:")
if not regras_ok: print("  - publicar no banco de TESTES as regras " + ("ANTIGAS (as de hoje, com a administradora fictícia)" if MODO == "antigo" else "NOVAS") + " (as da produção não mudam)")
if pend_contas: print("  - marcar como verificadas as contas fictícias: " + ", ".join(CONTAS[k]["email"] for k in pend_contas))
if not admin_ok: print(f"  - criar a administradora fictícia {ADMIN_TESTE} em admins")
if not site_ok: print(f"  - criar o site {P}.web.app")
print(f"  - publicar o app (versão {VERSAO}, " + {"novo": "NOVO", "antigo": "ANTIGO, igual ao da produção de hoje", "retorno": "de RETORNO: o de hoje com a ponte, telas iguais"}[MODO] + f") em https://{P}.web.app")
print("Nada é apagado. Nenhum dado real é lido ou alterado: só as 5 contas fictícias e a administradora fictícia.")
print("A produção (inventario-nc-46116), o GitHub e o main não são tocados: o comando é travado para só acessar o projeto de testes.")
try: r = input("Para continuar, digite PUBLICAR e aperte Enter: ").strip()
except EOFError: r = ""
if r != "PUBLICAR": fim("você não digitou PUBLICAR.")

# ---------------- 3. Mudanças (só no projeto de testes) ----------------
FASE = "durante"
INICIO = time.time()
print("== 4. Preparando ==")
if not regras_ok:
    s, rs = chama("POST", f"https://firebaserules.googleapis.com/v1/projects/{P}/rulesets", {"source": {"files": [{"name": "firestore.rules", "content": regras}]}})
    if s != 200: fim(f"o Google recusou as regras ({s} {rs.get('_erro','')}).")
    nome_rel = f"projects/{P}/releases/cloud.firestore"
    if rel_existe:
        s, d = chama("PATCH", f"https://firebaserules.googleapis.com/v1/{nome_rel}", {"release": {"name": nome_rel, "rulesetName": rs["name"]}})
    else:
        s, d = chama("POST", f"https://firebaserules.googleapis.com/v1/projects/{P}/releases", {"name": nome_rel, "rulesetName": rs["name"]})
    if s != 200: fim(f"não consegui publicar as regras de teste ({s} {d.get('_erro','')}).")
    FEITO.append("regras de teste publicadas"); print("ok   regras testadas publicadas no banco de testes")
for k in pend_contas:
    s, d = chama("POST", f"https://identitytoolkit.googleapis.com/v1/projects/{P}/accounts:update", {"localId": CONTAS[k]["uid"], "emailVerified": True})
    if s != 200: fim(f"não consegui marcar {CONTAS[k]['email']} como verificada ({s}).")
    FEITO.append("conta " + CONTAS[k]["email"] + " verificada")
if pend_contas: print("ok   contas fictícias marcadas como verificadas")
if not admin_ok:
    hoje = time.strftime("%d/%m/%Y")
    s, d = chama("POST", f"https://firestore.googleapis.com/v1/projects/{P}/databases/(default)/documents/admins?documentId={ADMIN_TESTE}",
                 {"fields": {"desde": {"stringValue": hoje}, "obs": {"stringValue": "conta fictícia de teste"}}}, aceita=(409,))
    if s not in (200, 409): fim(f"não consegui criar a administradora fictícia ({s} {d.get('_erro','')}).")
    FEITO.append("administradora fictícia criada"); print("ok   administradora fictícia criada em admins")
if site_ok is None:
    if gcloud("services", "enable", "firebasehosting.googleapis.com", "--project=" + P) is None: fim("não consegui ligar o Hosting (gratuito) no projeto de testes.")
    FEITO.append("Hosting ligado"); site_ok = False
if not site_ok:
    s, d = chama("POST", f"https://firebasehosting.googleapis.com/v1beta1/projects/{P}/sites?siteId={P}", {}, aceita=(409,))
    if s not in (200, 409): fim(f"não consegui criar o site de teste ({s} {d.get('_erro','')}).")
    FEITO.append("site criado"); print(f"ok   site {P}.web.app pronto")

print("== 5. Publicando o app ==")
FASE = "depois"
s, v = chama("POST", f"https://firebasehosting.googleapis.com/v1beta1/sites/{P}/versions",
             {"config": {"headers": [{"glob": "**/@(sw.js|index.html|config.js)", "headers": {"Cache-Control": "no-cache"}}]}})
if s != 200: fim(f"a publicação falhou ao começar ({s} {v.get('_erro','')}). Provavelmente nada mudou no site.")
vn = v["name"]; gz = {}; mapa = {}
for nome, c in site.items():
    z = gzip.compress(c, mtime=0); hz = hashlib.sha256(z).hexdigest(); gz[hz] = z; mapa["/" + nome] = hz
s, pf = chama("POST", f"https://firebasehosting.googleapis.com/v1beta1/{vn}:populateFiles", {"files": mapa})
if s != 200: fim(f"a publicação falhou ao enviar a lista de arquivos ({s}). Provavelmente nada mudou no site.")
for hz in pf.get("uploadRequiredHashes", []):
    s, d = chama("POST", pf["uploadUrl"] + "/" + hz, cru=gz[hz], tipo="application/octet-stream")
    if s != 200: fim(f"a publicação falhou ao enviar um arquivo ({s}). Provavelmente nada mudou no site.")
s, d = chama("PATCH", f"https://firebasehosting.googleapis.com/v1beta1/{vn}?update_mask=status", {"status": "FINALIZED"})
if s != 200: fim(f"a publicação falhou ao fechar a versão ({s}). Provavelmente nada mudou no site.")
s, d = chama("POST", f"https://firebasehosting.googleapis.com/v1beta1/sites/{P}/releases?versionName={vn}", {"message": f"ensaio {MODO}: app de teste {VERSAO} ({SHA[:7]})"})
if s != 200: fim(f"A PUBLICAÇÃO FALHOU no último passo ({s}). Abra https://{P}.web.app para ver se mudou algo.")
FEITO.append("app publicado")
print("== 6. Conferindo o app no ar (pode levar até 2 minutos) ==")
ok = False
for i in range(24):
    try:
        c1 = urllib.request.urlopen(url(f"https://{P}.web.app/config.js?c={i}"), timeout=20).read().decode()
        c2 = urllib.request.urlopen(url(f"https://{P}.web.app/sw.js?c={i}"), timeout=20).read().decode()
        if '"nc-inventario-teste"' in c1 and f'"{VERSAO}"' in c2: ok = True; break
    except Exception: pass
    time.sleep(5)
print("\n== RESULTADO ==")
if not ok:
    print(f"PUBLICADO, MAS NÃO CONFIRMADO: o Firebase aceitou, mas em 2 minutos o site ainda não mostrou a versão {VERSAO}.")
    print("Espere alguns minutos e abra https://" + P + ".web.app . Copie este texto e mande para o Claude."); sys.exit(1)
print(f"PUBLICADO: https://{P}.web.app (versão {VERSAO}, " + {"novo": "app e regras NOVOS", "antigo": "app e regras ANTIGOS", "retorno": "app de RETORNO com as regras NOVAS"}[MODO] + ", só no projeto de testes)")
print(f"Tempo entre trocar as regras e o app aparecer no ar: {int(time.time() - INICIO)} segundos.")
print("Avise o Claude: ele faz os testes reais com as contas fictícias antes do próximo passo.")
