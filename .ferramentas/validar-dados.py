#!/usr/bin/env python3
# Conferência dos dados antigos contra as regras novas, SÓ COM LEITURA DO ARQUIVO DE BACKUP.
# - Não acessa o Firebase: lê o arquivo criptografado feito pelo backup-dados.py (pede a senha).
# - Baixa do GitHub só as regras novas e o config.js do app de hoje, em versões fixas, e confere o código (sha256).
# - Mostra só contagens e códigos mascarados: nunca nomes, CPF, PIX, e-mails completos ou textos.
# Uso: python3 validar-dados.py ~/backup-nc/backup-<projeto>-<data>.json.enc
import getpass, hashlib, json, os, re, subprocess, sys, urllib.request

REGRAS_SHA = "f90f599aff3893dc7cc6d58413ff3868a050e05d"   # versão final, nc-v121 (PR 48)
REGRAS_H = "fa1a760f77442ed4c76e062c40c816ba2b1a117d1ce316fb72c38d9ef99623c1"
CONFIG_SHA = "3776f0e743d76a88f7fadecd9ca727aabc731fb4"                                     # main de hoje (nc-v80), app em produção
CONFIG_H = "0c5ff2dcdaa7c46860fe58052cf299d1f2e8c6b110ff11332218019ec876dd26"
ADMIN_TESTE = ["nc.teste.admin@example.com"]

def fim(msg):
    print("\nPARADO: " + msg + "\nNada foi mudado (esta ferramenta só lê o arquivo).\nCopie este texto e mande para o Claude."); sys.exit(1)

def baixa(arq, sha, h):
    u = f"https://raw.githubusercontent.com/Naianeandrade/Inventario-NC/{sha}/{arq}"
    try: t = urllib.request.urlopen(u, timeout=60).read()
    except Exception as e: fim(f"não consegui baixar {arq} do GitHub ({e}).")
    if hashlib.sha256(t).hexdigest() != h: fim(f"o arquivo {arq} baixado não é o que o Claude testou.")
    return t.decode()

def val(v):
    """Valor do formato do Firestore (REST) para Python."""
    if "stringValue" in v: return v["stringValue"]
    if "integerValue" in v: return int(v["integerValue"])
    if "doubleValue" in v: return v["doubleValue"]
    if "booleanValue" in v: return v["booleanValue"]
    if "nullValue" in v: return None
    if "timestampValue" in v: return v["timestampValue"]
    if "mapValue" in v: return {k: val(x) for k, x in v["mapValue"].get("fields", {}).items()}
    if "arrayValue" in v: return [val(x) for x in v["arrayValue"].get("values", [])]
    return ("?", list(v)[:1])

def limites(regras):
    """Limites de tamanho (ate('campo', N)) por coleção, lidos das regras novas."""
    funcs = {}
    for m in re.finditer(r"function (\w+)\(\)\s*\{([^}]*)\}", regras):
        funcs[m.group(1)] = re.findall(r"ate\('(\w+)',\s*(\d+)\)", m.group(2))
    out, pilha, prof = {}, [], 0
    for linha in regras.split("\n"):
        m = re.search(r"match /([A-Za-z_]+)/\{?", linha)
        if m and m.group(1) != "databases": pilha.append((m.group(1), prof))
        achados = re.findall(r"ate\('(\w+)',\s*(\d+)\)", linha)
        for f, defs in funcs.items():
            if re.search(r"\b" + f + r"\(\)", linha) and "function " + f not in linha: achados += defs
        if pilha and achados and "allow" in linha or (pilha and achados and linha.strip().startswith("&&")):
            chave = "/".join(c for c, _ in pilha)
            for campo, n in achados:
                n = int(n); d = out.setdefault(chave, {})
                d[campo] = min(d.get(campo, n), n)
        prof += linha.count("{") - linha.count("}")
        while pilha and prof <= pilha[-1][1]: pilha.pop()
    return out

def mascara(t):
    """Mostra o caminho do registro, mas esconde CPF (números longos) e e-mails."""
    def um(x):
        if "@" in x: u, d = x.split("@", 1); return u[:2] + "***@" + d
        if re.fullmatch(r"\d{6,}", x): return x[:3] + "*" * (len(x) - 3)
        return x
    return "/".join(um(p) for p in str(t).split("/"))

def main():
    if len(sys.argv) < 2: fim("diga o arquivo do backup. Exemplo: python3 validar-dados.py ~/backup-nc/backup-...json.enc")
    arq = os.path.expanduser(sys.argv[1])
    if not os.path.isfile(arq): fim("arquivo não encontrado: " + arq)
    senha = getpass.getpass("Senha do arquivo de backup: ")
    r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "600000", "-md", "sha256", "-pass", "env:NC_SENHA", "-in", arq],
                       env=dict(os.environ, NC_SENHA=senha), capture_output=True)
    if r.returncode != 0: fim("não abriu: senha errada ou arquivo danificado.")
    b = json.loads(r.stdout); P = b["projeto"]
    D = {k: {f: val(v) for f, v in x["fields"].items()} for k, x in b["documentos"].items()}
    regras = baixa("firestore.rules", REGRAS_SHA, REGRAS_H)
    LIM = limites(regras)
    if P == "nc-inventario-teste": adms = ADMIN_TESTE
    else:
        cfg = baixa("config.js", CONFIG_SHA, CONFIG_H)
        bloco = re.search(r"admins\s*:\s*\[([^\]]*)\]", cfg)
        adms = re.findall(r'"([^"]+@[^"]+)"', bloco.group(1)) if bloco else []
    R = []   # (nível, tema, quantos, detalhe)
    def item(nivel, tema, lista, acao):
        R.append((nivel if lista else "ok", tema, len(lista), acao, [mascara(x) for x in lista[:10]]))

    # 1. Administradores fixos precisam de admins/{e-mail} antes das regras novas
    sem = [e for e in adms if "admins/" + e.lower() not in D and "admins/" + e not in D]
    item("IMPORTANTE", "Administradores sem o registro admins/{e-mail}", sem, "criar no console antes de publicar as regras")
    # 2. Mensagens sem tipo
    item("aviso", "Mensagens sem tipo (só o Administrador vê até abrir o inventário)",
         [k for k, d in D.items() if re.fullmatch(r"projects/[^/]+/posts/[^/]+", k) and not isinstance(d.get("kind"), str)],
         "o Administrador abre cada inventário uma vez depois da implantação")
    # 3. Quem marcou no formato antigo
    item("info", "Faixas com 'quem marcou' só no formato antigo (mostra 'registro antigo, não conferido')",
         [k for k, d in D.items() if "/ranges/" in k and isinstance(d.get("qm"), dict)
          and any(isinstance(x, dict) and x.get("por") for x in d["qm"].values()) and not d.get("qmu")], "nada; é o esperado")
    # 4. Limites de tamanho e tipo
    grandes = []
    for k, d in D.items():
        partes = k.split("/"); chave = "/".join(partes[0::2])
        for campo, n in LIM.get(chave, {}).items():
            if campo in d and (not isinstance(d[campo], str) or len(d[campo]) > n): grandes.append(f"{k}:{campo}")
    item("IMPORTANTE", "Campos acima do limite novo ou com tipo diferente (o registro não poderia mais ser editado)", grandes,
         "decidir com a Nai antes; nada é cortado sozinho")
    # 5. Inventariantes x Cadastro Geral
    sem_cad, difer = [], []
    for k, d in D.items():
        m = re.fullmatch(r"projects/[^/]+/people/([^/]+)", k)
        if not m: continue
        cad = D.get("pessoas/" + m.group(1))
        if not cad: sem_cad.append(m.group(1))
        elif (d.get("pix") or "") != (cad.get("pix") or "") or (d.get("cpf") or "") != (cad.get("cpf") or ""): difer.append(m.group(1))
    item("info", "Inventariantes sem registro no Cadastro Geral (continuam funcionando)", sem_cad, "lista só para a Nai")
    item("aviso", "Inventariantes com PIX ou CPF diferente do Cadastro Geral", difer, "lista só para a Nai; nada é mudado")
    # 6. E-mails no perfil da equipe
    item("info", "Perfis da equipe ainda com e-mail (o app novo move para um lugar só da administração)",
         [k.split("/")[1] for k, d in D.items() if re.fullmatch(r"team/[^/]+", k) and d.get("email")], "o Administrador abre o app uma vez")
    # 7. Campos de arquivamento que não deveriam existir antes do item 10
    item("aviso", "Inventários ou faixas já com campo de arquivamento",
         [k for k, d in D.items() if (re.fullmatch(r"projects/[^/]+", k) or "/ranges/" in k) and "arq" in d], "conferir com a Nai")
    # 8. Registros de inventário sem o inventário (sobras de inventários excluídos no app antigo)
    projs = {k for k in D if re.fullmatch(r"projects/[^/]+", k)}
    orf = sorted({"projects/" + k.split("/")[1] for k in D if k.startswith("projects/") and k.count("/") >= 3} - projs)
    item("info", "Inventários excluídos no app antigo que ainda têm registros guardados (não aparecem no app)", orf, "nada; ficam guardados")
    # 9. Acessos com nível estranho
    item("aviso", "Acessos com nível fora de 1 a 4",
         [k.split("/")[1] for k, d in D.items() if re.fullmatch(r"acesso/[^/]+", k) and d.get("nivel") not in (1, 2, 3, 4, None)], "conferir com a Nai")

    linhas = [f"Conferência dos dados de {P} (backup de {b.get('feito_em', '?')}): {len(D)} registros", ""]
    for nivel, tema, n, acao, ex in R:
        linhas.append(f"[{'OK' if nivel == 'ok' else nivel.upper()}] {tema}: {n}" + ("" if nivel == "ok" else f"  → {acao}"))
        if n and nivel != "ok": linhas.append("      exemplos (mascarados): " + ", ".join(ex))
    linhas += ["", "Registros por coleção:"] + [f"  {k}: {v}" for k, v in sorted(b.get("contagens", {}).items())]
    imp = sum(1 for x in R if x[0] == "IMPORTANTE")
    linhas += ["", "RESULTADO: " + ("NADA IMPEDE A IMPLANTAÇÃO." if not imp else f"{imp} ponto(s) IMPORTANTE(S): a implantação espera a decisão da Nai.")]
    txt = "\n".join(linhas); print("\n" + txt)
    saida = arq.replace(".json.enc", "") + "-conferencia.txt"
    open(saida, "w").write(txt + "\n")
    print(f"\nResumo salvo em {saida} (sem dados pessoais). Pode mandar este arquivo para o Claude.")

if __name__ == "__main__":
    main()
