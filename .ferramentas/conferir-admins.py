#!/usr/bin/env python3
# CONFERE as administradoras fixas na PRODUÇÃO, SÓ COM LEITURA, no Cloud Shell com a sua conta.
#   python3 conferir-admins.py
# Para cada e-mail da lista de administradores do app oficial (config.js do main), confere:
#   1) se existe o documento admins/{e-mail} no Firestore (sem ele, a versão nova abre a administradora SEM acesso);
#   2) se a conta existe no login do Firebase e se o e-mail está confirmado (as regras novas exigem e-mail confirmado).
# Não cria, não muda e não apaga nada. Usa no máximo umas 5 leituras da cota grátis. E-mails aparecem mascarados.
import json, re, subprocess, sys, urllib.error, urllib.request

P, NUM = "inventario-nc-46116", "761785879656"
SHA_MAIN = "3776f0e"   # versão oficial de hoje (nc-v80)
CONFIG = f"https://raw.githubusercontent.com/Naianeandrade/Inventario-NC/{SHA_MAIN}/config.js"
FS = f"https://firestore.googleapis.com/v1/projects/{P}/databases/(default)/documents"
TK = None

def fim(msg):
    print("\nPARADO: " + msg); print("NADA FOI MUDADO NO FIREBASE (esta ferramenta só lê)."); sys.exit(1)

def trava(metodo, u):
    ok = (metodo == "GET" and (u.startswith(FS + "/admins") or u == CONFIG or u == f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}"))
    ok = ok or (metodo == "POST" and u == f"https://identitytoolkit.googleapis.com/v1/projects/{P}/accounts:lookup")
    if not ok or "nc-inventario-teste" in u or "956454427386" in u: fim("TRAVA: pedido que não é leitura permitida (" + metodo + " " + u[:90] + ").")
    return u

def chama(metodo, u, corpo=None, login=True):
    h = {"X-Goog-User-Project": P, "Authorization": "Bearer " + TK} if login else {}
    dados = None
    if corpo is not None: dados = json.dumps(corpo).encode(); h["Content-Type"] = "application/json"
    req = urllib.request.Request(trava(metodo, u), data=dados, method=metodo, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            t = r.read(); return r.status, (t.decode() if not login else (json.loads(t) if t else {}))
    except urllib.error.HTTPError as e: return e.code, {"_erro": e.read()[:200].decode("utf-8", "replace")}
    except Exception as e: return 0, {"_erro": str(e)}

def mascara(e):
    n, _, d = e.partition("@"); return (n[:1] + "***@" + d) if d else "***"

def main():
    global TK
    print("== Conferência das administradoras fixas (produção, só leitura) ==")
    r = subprocess.run(["gcloud", "config", "get-value", "project"], capture_output=True, text=True)
    if r.stdout.strip() != P: fim(f'o projeto escolhido no Cloud Shell é "{r.stdout.strip()}". Rode: gcloud config set project {P}')
    r = subprocess.run(["gcloud", "auth", "print-access-token"], capture_output=True, text=True)
    TK = r.stdout.strip()
    if r.returncode != 0 or not TK: fim("não consegui o acesso da sua conta no Cloud Shell.")
    s, j = chama("GET", f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}")
    if s != 200 or j.get("projectNumber") != NUM: fim(f"não confirmei o número do projeto ({s}).")
    print(f"ok   projeto {P} ({NUM})")
    s, txt = chama("GET", CONFIG, login=False)
    if s != 200: fim("não consegui ler a lista de administradores do app oficial.")
    m = re.search(r"admins\s*:\s*\[([^\]]*)\]", txt)
    emails = [x.lower() for x in re.findall(r"[\"']([^\"']+@[^\"']+)[\"']", m.group(1))] if m else []
    if not emails: fim("não achei e-mails na lista de administradores do app oficial.")
    print(f"ok   {len(emails)} e-mails na lista de administradores do app oficial")

    s, j = chama("POST", f"https://identitytoolkit.googleapis.com/v1/projects/{P}/accounts:lookup", {"email": emails})
    LK = s
    contas = {u.get("email", "").lower(): u for u in (j.get("users", []) if s == 200 else [])}
    if s != 200: print(f"aviso: não consegui conferir as contas de login ({s}); confira em Authentication > Users.")

    falta = 0
    for e in emails:
        s, d = chama("GET", f"{FS}/admins/{urllib.request.quote(e, safe='@.')}")
        doc = "TEM documento admins" if s == 200 else ("FALTA o documento admins" if s == 404 else f"não consegui ler ({s})")
        if s != 200: falta += 1
        u = contas.get(e)
        if u is None:
            conta = "conta de login: NÃO ACHADA" if LK == 200 else "conta de login: não conferida"
            if LK == 200: falta += 1
        else:
            prov = ",".join(sorted(x.get("providerId", "") for x in u.get("providerUserInfo", []))) or "?"
            conta = f"conta de login: existe ({prov}), e-mail {'CONFIRMADO' if u.get('emailVerified') else 'NÃO confirmado'}" + (", DESATIVADA" if u.get("disabled") else "")
            if not u.get("emailVerified") or u.get("disabled"): falta += 1
        print(f"  {mascara(e)}: {doc}; {conta}")
    print("\n== RESULTADO ==")
    if falta: print("FALTA AJUSTE ANTES DA IMPLANTAÇÃO. Copie este texto e mande para o Claude (os e-mails estão mascarados).")
    else: print("ADMINISTRADORAS PRONTAS: documentos admins existem e e-mails confirmados.")
    print("Nada foi mudado no Firebase.")

if __name__ == "__main__":
    main()
