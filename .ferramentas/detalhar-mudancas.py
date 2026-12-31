#!/usr/bin/env python3
# DETALHA as mudanças entre dois backups (o de ANTES e o de DEPOIS) sem mostrar dados pessoais:
#   - para cada registro que MUDOU: os NOMES dos campos que mudaram, entraram ou saíram (nunca os valores);
#   - acesso: o nível antes e depois (só o número);
#   - Inventariantes (*/people): se algum campo de ponto ou pagamento mudou (ent, sai, extra, pago, diaria);
#   - Escala: cada turno com data, horário e código da loja (sem o nome da pessoa), marcando novo/igual/mudou.
#   python3 detalhar-mudancas.py ANTES.json.enc DEPOIS.json.enc   (sem nada: os dois backups de teste mais novos em ~/backup-nc)
# Só lê os arquivos no Cloud Shell. Não usa a internet, não acessa o Firebase, não muda nada.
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

def fim(msg): print("\nPARADO: " + msg + "\nNada foi mudado (esta ferramenta só lê os arquivos)."); sys.exit(1)
def abre(arq, senha):
    r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "600000", "-md", "sha256", "-pass", "env:NC_SENHA", "-in", arq],
                       env=dict(os.environ, NC_SENHA=senha), capture_output=True)
    if r.returncode != 0: return None
    try: return json.loads(r.stdout)
    except Exception: fim("o arquivo " + arq + " não é um backup válido.")
def colecao(n): p = n.split("/"); return p[0] if len(p) == 2 else "*/" + p[-2]
def mascara(t):
    t = re.sub(r"([a-z0-9._%+-]{1,3})[a-z0-9._%+-]*@([a-z0-9.-]+)", r"\1***@\2", t, flags=re.I)
    return re.sub(r"\d{6,}", lambda m: m.group(0)[:3] + "*" * (len(m.group(0)) - 3), t)
def achata(v, pre=""):
    out = {}
    if isinstance(v, dict) and v:
        for k, x in v.items():
            if isinstance(x, dict) and x and pre.count(".") < 1: out.update(achata(x, pre + k + "."))
            else: out[pre + k] = json.dumps(x, sort_keys=True)
    else: out[pre[:-1] if pre else "(registro)"] = json.dumps(v, sort_keys=True)
    return out
PONTO = {"ent", "sai", "extra", "pago", "diaria"}

def main():
    a = sys.argv[1:]
    if not a:
        L = sorted(glob.glob(os.path.expanduser("~/backup-nc/backup-nc-inventario-teste-*.json.enc")), key=os.path.getmtime)
        if len(L) < 2: fim("preciso de dois backups de teste em ~/backup-nc.")
        a = L[-2:]
    if len(a) != 2 or not all(os.path.isfile(x) for x in a): fim("diga os dois arquivos: ANTES e DEPOIS.")
    print("ANTES : " + a[0]); print("DEPOIS: " + a[1])
    s = getpass.getpass("Senha do backup de ANTES: ")
    A = abre(a[0], s)
    if A is None: fim("o backup de ANTES não abriu (senha errada?).")
    D = abre(a[1], s)
    if D is None:
        D = abre(a[1], getpass.getpass("Senha do backup de DEPOIS (é outra): "))
        if D is None: fim("o backup de DEPOIS não abriu (senha errada?).")
    if (A.get("feito_em") or "") >= (D.get("feito_em") or ""): fim("o primeiro arquivo precisa ser o MAIS VELHO.")
    ra, rd = A["documentos"], D["documentos"]
    da = {n: plano(d) for n, d in ra.items()}; dd = {n: plano(d) for n, d in rd.items()}
    regrav = sorted(n for n in set(da) & set(dd) if json.dumps(da[n], sort_keys=True) == json.dumps(dd[n], sort_keys=True) and json.dumps(ra[n], sort_keys=True) != json.dumps(rd[n], sort_keys=True))
    L = []
    mud = sorted(n for n in set(da) & set(dd) if json.dumps(da[n], sort_keys=True) != json.dumps(dd[n], sort_keys=True))
    L.append(f"== Regravados sem mudar nenhum valor (só a hora da gravação mudou): {len(regrav)}")
    L += ["  " + mascara(n) for n in regrav]
    L.append(f"== Registros com valor diferente: {len(mud)} (só nomes de campos, sem valores)")
    for n in mud:
        fa, fd = achata(da[n]), achata(dd[n])
        mudou = sorted(k for k in set(fa) & set(fd) if fa[k] != fd[k]); entrou = sorted(set(fd) - set(fa)); saiu = sorted(set(fa) - set(fd))
        L.append("  " + mascara(n))
        ca, cd = (ra[n] or {}).get("createTime"), (rd[n] or {}).get("createTime")
        if ca and cd and ca != cd: L.append(f"     APAGADO E CRIADO DE NOVO: criado em {ca} antes; agora criado em {cd} (gravado por último em {(rd[n] or {}).get('updateTime')})")
        elif ca and cd: L.append(f"     mesmo registro (criado em {ca}); gravado por último em {(rd[n] or {}).get('updateTime')}")
        if mudou: L.append("     mudaram: " + ", ".join(mudou))
        if entrou: L.append("     entraram: " + ", ".join(entrou))
        if saiu: L.append("     saíram: " + ", ".join(saiu))
        if colecao(n) == "acesso":
            L.append(f"     nível: antes {da[n].get('nivel')!r}, depois {dd[n].get('nivel')!r}")
        if colecao(n) == "*/people":
            pm = sorted(k for k in set(fa) | set(fd) if k.split(".")[0] in PONTO and fa.get(k) != fd.get(k))
            L.append("     ponto/pagamento: " + ("MUDOU (" + ", ".join(pm) + ")" if pm else "nada mudou (ent, sai, extra, pago, diaria iguais)"))
    L.append("")
    L.append("== Escala (data, horário, código da loja; sem nomes)")
    lojas = {n.split("/")[1]: i + 1 for i, n in enumerate(sorted(x for x in set(da) | set(dd) if re.fullmatch(r"projects/[^/]+", x)))}
    L.append("   lojas: " + ", ".join(f"L{v} = projects/{k}" for k, v in sorted(lojas.items(), key=lambda x: x[1])))
    for n in sorted(set(da) | set(dd), key=lambda x: ((dd.get(x) or da.get(x) or {}).get("data", ""), x)):
        if colecao(n) != "escala": continue
        e = dd.get(n) or da.get(n)
        st = "SUMIU" if n not in dd else "novo" if n not in da else ("igual" if json.dumps(da[n], sort_keys=True) == json.dumps(dd[n], sort_keys=True) else "mudou")
        L.append(f"   {st:<6} {e.get('data','?')} {e.get('ini','?')}-{e.get('fim','?')}  loja L{lojas.get(e.get('loja',''), '?')}  ({n.split('/')[1][:6]}…)")
    txt = "\n".join(L); print("\n" + txt)
    saida = os.path.expanduser("~/backup-nc/detalhe-" + os.path.basename(a[1]).replace(".json.enc", ".txt"))
    os.makedirs(os.path.dirname(saida), exist_ok=True); open(saida, "w").write(txt + "\n"); print(f"\nResumo salvo em {saida} (sem dados pessoais).")
main()
