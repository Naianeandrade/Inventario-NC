#!/usr/bin/env python3
# VALIDAÇÃO DO PR 54 (Escala ligada aos inventários, nc-v88-escala) SÓ no projeto de testes nc-inventario-teste, com a sua conta do Cloud Shell.
#   python3 ensaio-escala.py escala -> põe no site de TESTE o app do PR 54 com as regras IGUAIS às da produção (só a lista de
#                                      administradores trocada pela administradora fictícia de teste): é como a produção fica depois do merge.
#                                      Se você informar o e-mail da sua conta de teste, ela fica com nível Coordenação (3) durante o teste,
#                                      para poder salvar turnos e mudar a data do inventário. O nível de antes fica guardado em
#                                      ~/nc-escala-teste/nivel-antes.json.
#   python3 ensaio-escala.py volta  -> devolve à sua conta de teste o nível de antes. A linha de volta, logo em seguida, roda a ferramenta
#                                      da nc-v121 (modo novo), que recoloca o app e as regras de agora.
# Não cria chave, não mexe na produção (inventario-nc-46116), não apaga nada, não liga cobrança.
# Só muda alguma coisa depois que você digitar PUBLICAR (escala) ou VOLTAR (volta).
import gzip, hashlib, io, json, os, re, subprocess, sys, tarfile, time, urllib.error, urllib.parse, urllib.request

P = "nc-inventario-teste"; N = "956454427386"; PROD = "inventario-nc-46116"
MODO = sys.argv[1] if len(sys.argv) > 1 else ""
if MODO not in ("escala", "volta"):
    print("PARADO: diga o modo: python3 ensaio-escala.py escala   (ou)   volta"); print("NADA FOI MUDADO NEM PUBLICADO."); sys.exit(1)
SHA = "0261fd80950cc7bf59ffd09861a6966107a94674"   # PR 54: produção de hoje (nc-v85-escala) + Escala ligada aos inventários e turno noturno (+ loja do dia sem trocar de aba, avisos verdes)
VERSAO = "nc-v88-escala"
# Regras: as da produção (main, sha 9a0f6057...), com a lista de administradores trocada pela administradora FICTÍCIA de teste. Nada mais muda.
REGRAS_ANTIGAS_H = "c9dcb8dcae95af93a4449fc94fe65db8c4943323de54f6d30aa37f1f19549604"
MANIFESTO = {  # sha256 dos arquivos do PR 54, iguais aos testados pelo Claude
    "fundo-barra.jpg": "f08bb31884a6be9cf4cbc8e0f0d5f3708e88a59058bf9617f97b2a547194249c",
    "fundo-marca.jpg": "439c335709a22b3e6d71c2b75cdb572e5ce5813e76f464b58e9aef5cf48a4e93",
    "icon-192.png": "0680b8a11d68a69a09ac15b321263c030cf63d11e42120bf6b751434513c24e6",
    "icon-512.png": "72422db8b6d827e7c05d3635e8f976564129e8e1553a835b66dd78b2b56ea3b5",
    "icon-maskable-512.png": "bc77c0266e0ff9905b3b9cc411797e1f25fc72116603c266ca3fd0670b93454a",
    "index.html": "21dae2c73a02b53e0c8e619f7bf7e35dcd87218366e2136942cd0ac82dbbbbc3",
    "logo-app-192.png": "eb7427037c0c590113286b488db69318b8ff196b599d64c0a3fdc7922a26a11f",
    "logo-app.png": "3071f5b0b8ce0022b88f383efa6fc5df62e746fca3d084d218cf86a3b4ac8b57",
    "logo-barra.jpg": "a213c08fc1107f0f0f972076fa33df273c1c7ec36235ced3cfcaac5b82233cc6",
    "logo-marca.jpg": "6256a5c00636803cbae1e96e08f27a523902c7775ed6e2c09cb80d6248f89bb0",
    "logo-nc.jpg": "f5699c30c99ab3dbd036fed1139072d02ff91ea6f500b99e4301fb118a0842ea",
    "manifest-visitante.webmanifest": "8509486a4876762e1d3c1f73300259cbbff9ce6a6c572b5044bb7c80b93243ba",
    "manifest.webmanifest": "faa77aaa5dc48c6ce9a35a20abb81ec2f9987528ea518bc612b5ae99bb8103e3",
    "robo-192.png": "a1e1e98d9e282c82b5254c68c6a99c8a8356b4d9175ae19927254e5b7d2fea15",
    "robo-512.png": "7b28703a9d69e75c1f3d400a19a7da742bb9809356a1b083013832a44c103c69",
    "robo-maskable-512.png": "d26f4e7c7c4925a6994122ff5a0478aa0d00f819abbe05340199c7a36d164a05",
    "robo-splash.svg": "f603b47aad36561005541ecbe128f5380e287a4f7328f852206b8c223938de21",
    "shim.js": "8bca04b54bcd5f6618fe3ae89b4aba1c4b2324ea00a34f332586f8ff3ba5ab4d",
    "sw.js": "8843cd57253578366673f183283de06e70407bcbec9dd97f55589462c318e7c9",
    "firestore.rules": "9a0f60575b2aceafb4ca4f86b2128a165e1c28b9b59999fb4ab49dbf0205c27e",
}
ADMIN_TESTE = "nc.teste.admin@example.com"
ARQ_NIVEL = os.path.expanduser("~/nc-escala-teste/nivel-antes.json")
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
CONFIG_TESTE = CONFIG_TESTE.replace('  vapidKey: ""\n};', '  vapidKey: "",\n  admins: ["nc.teste.admin@example.com"]\n};')  # este app lê os administradores do config.js
FASE = "antes"
FEITO = []

def fim(msg):
    print("\nPARADO: " + msg)
    if FASE == "antes" or not FEITO: print("NADA FOI MUDADO NEM PUBLICADO.")
    else:
        print("ATENÇÃO: algumas etapas já tinham sido feitas: " + (", ".join(FEITO) or "nenhuma confirmada") + ".")
        print("Tudo isso fica só no projeto de testes. Rodar este comando de novo é seguro.")
    print("Copie este texto e mande para o Claude.")
    sys.exit(1)

# Trava: este comando só fala com o projeto de testes, com o site de teste e com o GitHub (para baixar a versão).
PERMITIDOS = (
    f"https://codeload.github.com/Naianeandrade/Inventario-NC/tar.gz/{SHA}",
    f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}",
    f"https://firestore.googleapis.com/v1/projects/{P}/",
    f"https://identitytoolkit.googleapis.com/admin/v2/projects/{P}/",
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

DOCS = f"https://firestore.googleapis.com/v1/projects/{P}/databases/(default)/documents"
def doc_acesso(em): return DOCS + "/acesso/" + urllib.parse.quote(em, safe="@")  # "+" vira %2B (cru, o Google lê como espaço)
def le_nivel(em):
    s, d = chama("GET", doc_acesso(em), aceita=(404,))
    if s == 404: return None, None
    if s != 200: fim(f"não consegui ler o acesso da conta ({s} {d.get('_erro','')}).")
    f = d.get("fields", {}).get("nivel", {})
    v = f.get("integerValue", f.get("doubleValue"))
    return (int(v) if v is not None else 1), d
def grava_nivel(em, n):
    s, d = chama("PATCH", doc_acesso(em) + "?updateMask.fieldPaths=nivel&currentDocument.exists=true", {"fields": {"nivel": {"integerValue": str(n)}}})
    if s != 200: fim(f"não consegui gravar o nível da conta ({s} {d.get('_erro','')}).")

# ---------------- Conferências (só leitura) ----------------
print("== 1. Projeto ==")
pc = gcloud("config", "get-value", "project")
if pc != P: fim(f"o projeto escolhido no Cloud Shell é \"{pc}\", não {P}. Troque o projeto no topo da página e rode de novo.")
TK = gcloud("auth", "print-access-token")
if not TK: fim("não consegui o acesso da sua conta no Cloud Shell.")
s, d = chama("GET", f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}")
if s != 200 or d.get("projectNumber") != N: fim(f"não consegui confirmar o projeto de testes ({s} {d.get('_erro','')}).")
print(f"ok   projeto de testes {P} ({N})")

if MODO == "volta":
    print("== 2. Nível da sua conta de teste ==")
    if not os.path.isfile(ARQ_NIVEL):
        print("ok   nenhum nível guardado: a sua conta de teste não foi mudada pela validação. Nada a devolver.")
        print("\nRESULTADO: nada a fazer aqui. Pode seguir com a ferramenta da nc-v121 (a linha de volta faz isso sozinha)."); sys.exit(0)
    g = json.load(open(ARQ_NIVEL))
    em, antes = g["email"], g["nivel"]
    agora, _ = le_nivel(em)
    if agora is None: fim("o acesso da conta guardada não existe mais no projeto de testes.")
    print(f"ok   conta guardada: {em[:3]}...{em[em.index('@'):] if '@' in em else ''}; nível agora {agora}, nível de antes {antes}")
    if agora == antes:
        os.replace(ARQ_NIVEL, ARQ_NIVEL + ".devolvido")
        print("\nRESULTADO: o nível já é o de antes. Nada mudou. Pode seguir."); sys.exit(0)
    try: r = input(f"Para devolver o nível {antes}, digite VOLTAR e aperte Enter: ").strip()
    except EOFError: r = ""
    if r != "VOLTAR": fim("você não digitou VOLTAR.")
    FASE = "durante"
    grava_nivel(em, antes); FEITO.append("nível devolvido")
    confere, _ = le_nivel(em)
    if confere != antes: fim("gravei o nível de antes, mas a conferência mostrou outro valor.")
    os.replace(ARQ_NIVEL, ARQ_NIVEL + ".devolvido")
    print(f"\nRESULTADO: nível {antes} devolvido à sua conta de teste (conferido). Pode seguir."); sys.exit(0)

print("== 2. Baixando o PR 54 do GitHub ==")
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
regras = arqs.pop("firestore.rules").decode()
regras, n = re.subn(r"email\(\) in \[[^\]]*\]", "email() in ['nc.teste.admin@example.com']", regras)
if n != 1 or hashlib.sha256(regras.encode()).hexdigest() != REGRAS_ANTIGAS_H: fim("as regras da produção adaptadas para o teste não ficaram iguais às que o Claude conferiu.")
if re.search(r"@(?!example\.com)[a-z0-9.-]+\.[a-z]", regras): fim("apareceu um e-mail que não é fictício nas regras.")
site = dict(arqs); site["config.js"] = CONFIG_TESTE.encode()
site["index.html"] = site["index.html"].replace(b"https://naianeandrade.github.io/Inventario-NC/", f"https://{P}.web.app/".encode())
for nome, c in site.items():
    if PROD.encode() in c or b"761785879656" in c or b"naianeandrade.github.io" in c or re.search(rb"@(gmail|hotmail|outlook|yahoo)\.", c): fim(f"apareceu endereço ou configuração do ambiente oficial em {nome}.")
if b'projectId: "nc-inventario-teste"' not in site["config.js"]: fim("o config.js de teste não ficou certo.")
print(f"ok   {len(MANIFESTO)} arquivos conferidos, iguais aos testados (versão {VERSAO})")
print("ok   nenhum arquivo aponta para o ambiente oficial (config.js e links só do projeto de testes)")

print("== 3. Situação atual do projeto de testes (só leitura) ==")
s, _ = chama("GET", f"https://firestore.googleapis.com/v1/projects/{P}/databases/(default)")
if s != 200: fim("o banco Firestore do projeto de testes não existe ou não pôde ser lido.")
s, cfg = chama("GET", f"https://identitytoolkit.googleapis.com/admin/v2/projects/{P}/config")
if s != 200 or not cfg.get("signIn", {}).get("email", {}).get("enabled"): fim("o login por e-mail e senha do projeto de testes não está ligado.")
s, rel = chama("GET", f"https://firebaserules.googleapis.com/v1/projects/{P}/releases/cloud.firestore")
if s != 200: fim(f"não consegui ler as regras atuais do banco de testes ({s}).")
s2, rs = chama("GET", f"https://firebaserules.googleapis.com/v1/{rel['rulesetName']}")
if s2 != 200: fim("não consegui ler as regras atuais do banco de testes.")
regras_ok = sem_espaco("".join(f["content"] for f in rs["source"]["files"])) == sem_espaco(regras)
print("ok   regras do banco de testes: " + ("já são as da produção" if regras_ok else "hoje são as novas (nc-v121); vão virar as da produção durante a validação"))
s, ss = chama("GET", f"https://firebasehosting.googleapis.com/v1beta1/projects/{P}/sites")
nomes = [x.get("name", "") for x in ss.get("sites", [])] if s == 200 else []
if s != 200 or nomes != [f"projects/{P}/sites/{P}"]: fim("o site do app de teste não está como esperado (deve existir só nc-inventario-teste.web.app).")
print("ok   site do app de teste existe")
try:
    atual = urllib.request.urlopen(url(f"https://{P}.web.app/sw.js?c={int(time.time())}"), timeout=20).read().decode()
    m = re.search(r'VERSAO = "([^"]+)"', atual); print("ok   app no ar agora: " + (m.group(1) if m else "versão não identificada"))
except Exception: print("aviso: não consegui ver a versão do app no ar agora (segue mesmo assim)")

print("\n== 4. Sua conta de teste (opcional) ==")
print("Para salvar turnos e mudar a data do inventário a conta precisa ser Coordenação (3) ou Administrador.")
print("Digite o e-mail da SUA CONTA DE TESTE (a do app de teste) para ela ficar com nível 3 durante a validação,")
print("ou só aperte Enter para não mudar nenhuma conta.")
try: em = input("E-mail da conta de teste: ").strip().lower()
except EOFError: em = ""
mudar_nivel = None
if em:
    if "@" not in em or " " in em: fim("isso não parece um e-mail.")
    agora, _ = le_nivel(em)
    if agora is None: fim("essa conta não tem acesso liberado no projeto de testes (confira o e-mail).")
    antes = agora
    if os.path.isfile(ARQ_NIVEL):
        g = json.load(open(ARQ_NIVEL))
        if g.get("email") != em: fim("já existe um nível guardado de OUTRA conta (" + ARQ_NIVEL + "). Rode a volta antes.")
        antes = g["nivel"]  # o nível ORIGINAL, guardado da primeira vez (a volta devolve este)
    if agora >= 3: print(f"ok   conta encontrada; nível agora {agora}, já serve: não muda" + (f" (o nível original {antes} continua guardado para a volta)" if os.path.isfile(ARQ_NIVEL) else ""))
    else: print(f"ok   conta encontrada; nível original {antes} (vai ficar 3 durante a validação)"); mudar_nivel = (em, antes)

print("\nVai fazer, SÓ no projeto de testes nc-inventario-teste:")
if not regras_ok: print("  - publicar no banco de TESTES as regras IGUAIS às da produção (só com a administradora fictícia); as da produção não mudam")
if mudar_nivel: print(f"  - mudar o nível da sua conta de teste de {mudar_nivel[1]} para 3 (o de antes fica guardado; a volta devolve)")
print(f"  - publicar o app do PR 54 (versão {VERSAO}) em https://{P}.web.app")
print("Nada é apagado. Nenhum registro de inventário, ponto, pagamento ou endereço é mudado por este comando.")
print("A produção (inventario-nc-46116), o GitHub e o main não são tocados: o comando é travado para só acessar o projeto de testes.")
try: r = input("Para continuar, digite PUBLICAR e aperte Enter: ").strip()
except EOFError: r = ""
if r != "PUBLICAR": fim("você não digitou PUBLICAR.")

FASE = "durante"
INICIO = time.time()
print("== 4. Preparando ==")
if mudar_nivel:
    os.makedirs(os.path.dirname(ARQ_NIVEL), exist_ok=True)
    if not os.path.isfile(ARQ_NIVEL): json.dump({"email": mudar_nivel[0], "nivel": mudar_nivel[1], "em": time.strftime("%Y-%m-%dT%H:%M:%S%z")}, open(ARQ_NIVEL, "w"))
    grava_nivel(mudar_nivel[0], 3); FEITO.append("nível 3 na sua conta de teste (o de antes está em " + ARQ_NIVEL + ")")
    print("ok   sua conta de teste está com nível 3")
if not regras_ok:
    s, rs = chama("POST", f"https://firebaserules.googleapis.com/v1/projects/{P}/rulesets", {"source": {"files": [{"name": "firestore.rules", "content": regras}]}})
    if s != 200: fim(f"o Google recusou as regras ({s} {rs.get('_erro','')}).")
    nome_rel = f"projects/{P}/releases/cloud.firestore"
    s, d = chama("PATCH", f"https://firebaserules.googleapis.com/v1/{nome_rel}", {"release": {"name": nome_rel, "rulesetName": rs["name"]}})
    if s != 200: fim(f"não consegui publicar as regras de teste ({s} {d.get('_erro','')}).")
    FEITO.append("regras iguais às da produção no banco de testes"); print("ok   regras iguais às da produção publicadas no banco de testes")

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
s, d = chama("POST", f"https://firebasehosting.googleapis.com/v1beta1/sites/{P}/releases?versionName={vn}", {"message": f"validação PR 54: app de teste {VERSAO} ({SHA[:7]})"})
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
print(f"PUBLICADO: https://{P}.web.app (versão {VERSAO}, app do PR 54 com as regras da produção, só no projeto de testes)")
print(f"Tempo: {int(time.time() - INICIO)} segundos. Avise o Claude antes de começar o roteiro.")
