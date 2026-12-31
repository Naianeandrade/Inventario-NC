#!/usr/bin/env python3
# COMPARA dois backups do mesmo projeto (feitos com backup-dados.py): o de ANTES e o de DEPOIS de uma validação.
#   python3 comparar-backups.py ANTES.json.enc DEPOIS.json.enc
#   python3 comparar-backups.py            -> usa os dois backups mais novos em ~/backup-nc (o mais velho é o ANTES)
# Diz se algum registro SUMIU (deve ser zero), quantos mudaram e quantos são novos, por coleção, e confere um por um
# os endereços com situação fora das três válidas (pendente, contagem, contado), que não podem ter mudado.
# Só lê os dois arquivos no Cloud Shell. Não acessa o Firebase, não muda nada, não usa cota e não tem custo.
# O resumo mostra só nomes de coleções e números (CPFs nos caminhos aparecem mascarados): pode mandar para o Claude.
import getpass, glob, json, os, re, subprocess, sys

def _val(v):
    if not isinstance(v, dict): return v
    if "stringValue" in v: return v["stringValue"]
    if "integerValue" in v: return int(v["integerValue"])
    if "doubleValue" in v: return float(v["doubleValue"])
    if "booleanValue" in v: return v["booleanValue"]
    if "nullValue" in v: return None
    if "timestampValue" in v: return v["timestampValue"]
    if "referenceValue" in v: return v["referenceValue"]
    if "bytesValue" in v: return v["bytesValue"]
    if "geoPointValue" in v: return v["geoPointValue"]
    if "mapValue" in v: return {k: _val(x) for k, x in (v["mapValue"].get("fields") or {}).items()}
    if "arrayValue" in v: return [_val(x) for x in (v["arrayValue"].get("values") or [])]
    return v
def plano(d):
    """o backup guarda o registro como o Firestore entrega ({"fields": {...}, "updateTime": ...}); aqui vira só os valores"""
    if isinstance(d, dict) and "fields" in d and ("updateTime" in d or "createTime" in d):
        return {k: _val(x) for k, x in (d.get("fields") or {}).items()}
    return d

def fim(msg):
    print("\nPARADO: " + msg + "\nNada foi mudado (esta ferramenta só lê os arquivos)."); sys.exit(1)

def abre(arq, senha):
    r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "600000", "-md", "sha256", "-pass", "env:NC_SENHA", "-in", arq],
                       env=dict(os.environ, NC_SENHA=senha), capture_output=True)
    if r.returncode != 0: return None
    try: b = json.loads(r.stdout)
    except Exception: fim("o arquivo " + arq + " abriu, mas não é um backup válido.")
    if not b.get("documentos"): fim("o backup " + arq + " está vazio.")
    return b

def colecao(nome):
    p = nome.split("/"); return p[0] if len(p) == 2 else "*/" + p[-2]

def mascara(nome):
    return re.sub(r"\d{6,}", lambda m: m.group(0)[:3] + "*" * (len(m.group(0)) - 3), nome)

OK3 = {"pendente", "contagem", "contado"}
def invalidos(docs):
    """endereços (faixas) com situação fora das 3 válidas: caminho -> conteúdo"""
    r = {}
    for nome, d in docs.items():
        if colecao(nome) != "*/ranges" or not isinstance(d, dict): continue
        ruim = d.get("cont") not in OK3 or any(v not in OK3 for v in (d.get("ov") or {}).values() if isinstance(d.get("ov"), dict))
        if ruim: r[nome] = d
    return r

def main():
    a = sys.argv[1:]
    if not a:
        L = sorted(glob.glob(os.path.expanduser("~/backup-nc/backup-*.json.enc")), key=os.path.getmtime)
        if len(L) < 2: fim("preciso de dois backups em ~/backup-nc (o de antes e o de depois).")
        a = L[-2:]
    if len(a) != 2: fim("diga os dois arquivos: o de ANTES e o de DEPOIS.")
    for x in a:
        if not os.path.isfile(x): fim("o arquivo não existe: " + x)
    print("ANTES : " + a[0]); print("DEPOIS: " + a[1])
    s1 = getpass.getpass("Senha do backup de ANTES: ")
    A = abre(a[0], s1)
    if A is None: fim("o backup de ANTES não abriu: senha errada ou arquivo danificado.")
    D = abre(a[1], s1)
    if D is None:
        s2 = getpass.getpass("Senha do backup de DEPOIS (é outra): ")
        D = abre(a[1], s2)
        if D is None: fim("o backup de DEPOIS não abriu: senha errada ou arquivo danificado.")
    if A.get("projeto") != D.get("projeto"): fim("os dois backups são de projetos diferentes.")
    if (A.get("feito_em") or "") >= (D.get("feito_em") or ""): fim("o primeiro arquivo precisa ser o MAIS VELHO (o de antes).")
    ra, rd = A["documentos"], D["documentos"]
    da = {n: plano(d) for n, d in ra.items()}; dd = {n: plano(d) for n, d in rd.items()}  # compara os VALORES (a hora da última gravação fica à parte)
    sumiu = sorted(set(da) - set(dd)); novo = sorted(set(dd) - set(da))
    mudou = sorted(n for n in set(da) & set(dd) if json.dumps(da[n], sort_keys=True) != json.dumps(dd[n], sort_keys=True))
    L = [f"Projeto {A.get('projeto')}: antes {len(da)} registros ({A.get('feito_em')}), depois {len(dd)} ({D.get('feito_em')})"]
    cols = sorted({colecao(n) for n in list(da) + list(dd)})
    L.append(f"{'coleção':<28}{'antes':>7}{'depois':>8}{'sumiu':>7}{'mudou':>7}{'novo':>6}")
    for c in cols:
        f = lambda xs: sum(1 for n in xs if colecao(n) == c)
        L.append(f"{c:<28}{f(da):>7}{f(dd):>8}{f(sumiu):>7}{f(mudou):>7}{f(novo):>6}")
    L.append("")
    L.append(("OK   nenhum registro sumiu" if not sumiu else f"ATENÇÃO: {len(sumiu)} registro(s) SUMIRAM:"))
    L += ["       " + mascara(n) for n in sumiu]
    regrav = sorted(n for n in set(da) & set(dd) if n not in mudou and json.dumps(ra[n], sort_keys=True) != json.dumps(rd[n], sort_keys=True))
    if regrav: L.append(f"Regravados sem mudar nenhum valor (só a hora da gravação mudou): {len(regrav)}: " + ", ".join(sorted({colecao(n) for n in regrav})))
    if mudou:
        L.append(f"Mudaram {len(mudou)} registro(s) (o esperado são só os que você mexeu no roteiro):")
        L += ["       " + mascara(n) for n in mudou]
    ia, idd = invalidos(da), invalidos(dd)
    iguais = [n for n in ia if n in dd and json.dumps(dd[n], sort_keys=True) == json.dumps(ia[n], sort_keys=True)]
    L.append(f"Endereços com situação fora das 3 válidas (pendente, contagem, contado) ou sem situação: antes {len(ia)}, depois {len(idd)}; iguais ao de antes: {len(iguais)} de {len(ia)}")
    L.append("OK   os endereços com situação inválida ficaram exatamente como estavam" if len(iguais) == len(ia) else "ATENÇÃO: algum endereço com situação inválida mudou ou sumiu")
    txt = "\n".join(L); print("\n" + txt)
    saida = os.path.expanduser("~/backup-nc/comparacao-" + os.path.basename(a[1]).replace(".json.enc", ".txt"))
    open(saida, "w").write(txt + "\n")
    print(f"\nResumo salvo em {saida} (sem dados pessoais). Pode mandar este texto para o Claude.")
    sys.exit(0 if not sumiu and len(iguais) == len(ia) else 2)

main()
