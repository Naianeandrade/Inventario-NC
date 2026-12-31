#!/usr/bin/env python3
# CONFERE se o backup do PROJETO DE TESTES tem algum dado pessoal que também existe no backup da PRODUÇÃO
# (CPF, PIX, telefone, e-mail, nome completo). Mostra só contagens por coleção: NENHUM dado é impresso nem salvo.
#   python3 conferir-dados-reais.py                      -> usa o backup de teste mais novo e o da produção mais novo em ~/backup-nc
#   python3 conferir-dados-reais.py TESTE.json.enc PRODUCAO.json.enc
# Pede as duas senhas (uma para cada arquivo). Só lê os arquivos no Cloud Shell: não usa a internet, não acessa o Firebase,
# não muda nada, não usa cota e não tem custo. Os dados abertos ficam só na memória e somem no fim.
# Conta de teste com "+" (ex.: nome+teste@...) cujo e-mail sem o "+..." existe na produção é a exceção conhecida
# (a sua própria conta de teste): ela e os registros ligados a ela são contados À PARTE e não reprovam.
import getpass, glob, json, os, re, subprocess, sys, unicodedata
# Textos do inventário de EXEMPLO do app ("Carregar exemplo (Serrano teste)", função seed() e loadExample() do index.html).
# Copiados do código: iguais em toda a história do app (sha256 da função seed: 4c742b036da6482d1be061d02a79c7a78ef2c45897133483d9e64f2ca0b8d809).
# Só um texto IDÊNTICO a um destes (sem diferença de maiúsculas, acentos e espaços) conta como "texto do exemplo"; o resto continua reprovando.
EXEMPLO = ["50 e 51 cancelados (usados no pulmão)","Avaria","Avaria rua 2 entrada da rua","Avaria sala da perfumaria","Avarias não contadas – 30 e 70","Açougue e padaria","Bebidas frente de loja","Caixa entrada do estoque (variedade)","Caixas na entrada da loja","Caixas soltas rua 1","Carvão entrada do estoque","Chinela","Consumo","Corredor","Corredor 1 – molhes e massas","Corredor 2 – biscoito","Corredor 2 – leite e doces","Corredor 3 – perfumaria lado 1","Corredor 3 – perfumaria lado 2","Corredor 4 – limpeza","Corredor de cima (pulmão) não contado","Câmara Fria","Câmara fria estoque LJ – 137","Câmara fria fora D/LJ","Câmara fria fora d/LJ – Leonardo responsável","Câmara nova – Sandy","Estoque","Estoque dos cereais – Leonardo responsável","Estoque fora da loja","FLV estoque não coletado","Frente de caixa","Geladeiras de hort","Ilhas","Ilhas e meio das ilhas","Leonardo","Módulo 106 – Açougue","Módulo 110 – FLV","Módulo 137 – Câmara fria do estoque","Módulo 139 – Consumo","Módulos 134, 135 e 136 – Estoque de pulmão (frios)","Módulos cancelados – 03","Módulos de hort (FLV coletado junto ao estoque)","Módulos de pulmão estoque – 22, 50, 51 e 68","Ovos – 02 e 20","Padaria","Paletes meio rua 1","Paredão","Paredão dos frios","Paredão entrada de loja","Ponto Extra","Ponto extra biscoito corredor 1 (frente aos caixas)","Ponto extra café corredor 2","Ponto extra corredor 3 – gomas e kapo","Ponto extra corredor 4 – líquida","Ponto extra corredor 4 – perfumaria","Ponto extra líquida corredor 1","Pontos extras ao redor das ilhas","Pulmão","Pulmão entrada do estoque","Pulmão estoque – 22, 50, 51 e 68","Pães – 15 e 16","Rua 1 ao lado da entrada do estoque","Rua 1 módulos faltantes (lado 2)","Rua 2 lateral das salas","Rua 2 líquida","Sala de perfumaria","Sandy","Serrano (teste)","Setor","alerta","cancel","ok"]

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

def fim(msg, cod=1):
    print("\nPARADO: " + msg + "\nNada foi mudado (esta ferramenta só lê os arquivos)."); sys.exit(cod)

def abre(arq, rotulo):
    senha = getpass.getpass(f"Senha do backup {rotulo}: ")
    r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "600000", "-md", "sha256", "-pass", "env:NC_SENHA", "-in", arq],
                       env=dict(os.environ, NC_SENHA=senha), capture_output=True)
    if r.returncode != 0: fim(f"o backup {rotulo} não abriu: senha errada ou arquivo danificado.")
    try: b = json.loads(r.stdout)
    except Exception: fim(f"o backup {rotulo} abriu, mas não é um backup válido.")
    if not b.get("documentos"): fim(f"o backup {rotulo} está vazio.")
    b["documentos"] = {n: plano(d) for n, d in b["documentos"].items()}
    return b

def colecao(nome):
    p = nome.split("/"); return p[0] if len(p) == 2 else "*/" + p[-2]

def cpf_ok(d):
    if len(d) != 11 or d == d[0] * 11: return False
    for n in (9, 10):
        s = sum(int(d[i]) * (n + 1 - i) for i in range(n)); v = (s * 10) % 11 % 10
        if v != int(d[n]): return False
    return True

def sem_acento(t): return "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn")
def nome_n(t):
    t = re.sub(r"\s+", " ", sem_acento(str(t)).lower()).strip()
    return t if len(t.split(" ")) >= 2 and len(t) >= 6 and not re.search(r"[0-9@=]", t) else None
RE_EMAIL = re.compile(r"[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}")
def emails(t): return set(RE_EMAIL.findall(str(t).lower()))
def sem_tag(e): u, _, d = e.partition("@"); return u.split("+", 1)[0] + "@" + d
def digitos(t): return re.sub(r"\D", "", str(t))
TEL = re.compile(r"tel|fone|cel|whats|contato", re.I)

def folhas(v, chave=""):
    """(chave, texto) de todos os valores de texto/número do documento"""
    if isinstance(v, dict):
        for k, x in v.items(): yield from folhas(x, str(k))
    elif isinstance(v, list):
        for x in v: yield from folhas(x, chave)
    elif isinstance(v, (str, int)) and not isinstance(v, bool):
        yield chave, str(v)

def itens(nome, doc, campos=None):
    """tipo -> valores normalizados encontrados no registro (caminho + campos); campos: (tipo, valor) -> nomes dos campos"""
    r = {"CPF": set(), "PIX": set(), "telefone": set(), "e-mail": set(), "nome completo": set()}
    def poe(tipo, v, k):
        r[tipo].add(v)
        if campos is not None: campos.setdefault((tipo, v), set()).add("(id do registro)" if k == "_id" else k)
    pares = [("_id", seg) for seg in nome.split("/")] + list(folhas(doc))
    for k, t in pares:
        d = digitos(t)
        if re.fullmatch(r"[\d.\-\s/]+", t.strip() or "x") and cpf_ok(d): poe("CPF", d, k)
        for e in emails(t): poe("e-mail", e, k)
        if k.lower() == "pix" and t.strip(): poe("PIX", d if re.fullmatch(r"[\d.\-\s()+/]+", t.strip()) else t.strip().lower(), k)
        if TEL.search(k) and 10 <= len(d) <= 13: poe("telefone", d[-11:] if len(d) >= 11 else d, k)
        if k != "_id":
            n = nome_n(t)
            if n: poe("nome completo", n, k)
    return r

def main():
    a = sys.argv[1:]
    B = os.path.expanduser("~/backup-nc")
    if not a:
        T = sorted(glob.glob(B + "/backup-nc-inventario-teste-*.json.enc"), key=os.path.getmtime)
        Pr = sorted(glob.glob(B + "/backup-inventario-nc-46116-*.json.enc"), key=os.path.getmtime)
        if not T: fim("não achei backup do projeto de testes em ~/backup-nc. Rode o backup de teste (T1) antes.")
        a = [T[-1], Pr[-1] if Pr else ""]
    if len(a) != 2: fim("diga os dois arquivos: o do TESTE e o da PRODUÇÃO.")
    if not os.path.isfile(a[0]): fim("o arquivo do teste não existe: " + a[0])
    print("TESTE   : " + a[0]); print("PRODUÇÃO: " + (a[1] or "(não encontrado)"))
    t = abre(a[0], "de TESTE")
    if t.get("projeto") != "nc-inventario-teste": fim("o primeiro arquivo não é backup do projeto de testes.")
    dt = t["documentos"]
    prod = None
    if a[1] and os.path.isfile(a[1]):
        prod = abre(a[1], "da PRODUÇÃO (é outra senha)")
        if prod.get("projeto") != "inventario-nc-46116": fim("o segundo arquivo não é backup da produção.")
    L = [f"Backup de teste: {len(dt)} registros ({t.get('feito_em')})"]

    # índice dos valores do teste
    CAMPOS = {}
    it = {n: itens(n, d, CAMPOS.setdefault(n, {})) for n, d in dt.items()}
    EXN = {x for x in (nome_n(e) for e in EXEMPLO) if x}
    # a sua conta de teste: e-mail com "+" cujo e-mail sem "+..." existe na produção (ou, sem produção, qualquer e-mail com "+" fora de example.com)
    todos_t = set().union(*[x["e-mail"] for x in it.values()]) if it else set()
    if prod:
        ip = {}
        for n, d in prod["documentos"].items():
            for k, vs in itens(n, d).items(): ip.setdefault(k, set()).update(vs)
        prod_em = ip.get("e-mail", set())
        # nomes de PESSOAS da produção (campo nome de pessoas, inventariantes, equipe e acessos), para achar o nome dentro de um texto maior
        PESSOAS_P = set()
        for n, d in prod["documentos"].items():
            if colecao(n) in ("pessoas", "*/people", "team", "acesso") and isinstance(d, dict):
                x = nome_n(d.get("nome", ""))
                if x: PESSOAS_P.add(x)
        propria = {e for e in todos_t if "+" in e.split("@")[0] and sem_tag(e) in prod_em and e not in prod_em}
    else:
        propria = {e for e in todos_t if "+" in e.split("@")[0] and not e.endswith("@example.com")}
    uids = {n.split("/")[1] for n, d in dt.items() if colecao(n) == "contas" and isinstance(d, dict) and str(d.get("email", "")).lower() in propria}
    def ligado(n, d):
        if any(e in propria for e in it[n]["e-mail"]): return True
        return bool(uids) and any(seg in uids for seg in n.split("/")) or any(v in uids for _, v in folhas(d))
    lig = {n for n, d in dt.items() if ligado(n, d)}
    nomes_proprios = set().union(*[it[n]["nome completo"] for n in lig]) if lig else set()  # o seu nome, que aparece na sua conta de teste
    L.append(f"Sua conta de teste (e-mail com \"+\"): {len(propria)} conta(s); {len(lig)} registro(s) ligados a ela, contados à parte")

    tipos = ["CPF", "PIX", "telefone", "e-mail", "nome completo"]
    if prod:
        L.append(f"Backup da produção: {len(prod['documentos'])} registros ({prod.get('feito_em')})")
        L.append("Procurando no teste valores que também existem na produção (nada é mostrado, só contagens).")
        achou = {}; apart = {}; exemplo = {}
        def soma(alvo, k, n, vs):
            for v in vs:
                for c in sorted(CAMPOS[n].get((k, v), {"?"})):
                    ch = colecao(n) + "." + c
                    alvo.setdefault(k, {}).setdefault(ch, [set(), set()]); alvo[k][ch][0].add(n); alvo[k][ch][1].add(v)
        for n in dt:
            for k in tipos:
                comuns = it[n][k] & ip.get(k, set())
                if k == "e-mail": comuns -= propria
                if not comuns: continue
                if n in lig: soma(apart, k, n, comuns); continue
                if k == "nome completo":
                    ex = comuns & EXN; soma(exemplo, k, n, ex); comuns -= ex
                    pr = comuns & nomes_proprios; soma(apart, k, n, pr); comuns -= pr
                soma(achou, k, n, comuns)
            # nome de pessoa da produção DENTRO de um texto maior (ex.: observação "falar com Fulano de Tal")
            if n not in lig:
                for c, tx in folhas(dt[n]):
                    tn = " " + re.sub(r"\s+", " ", sem_acento(tx).lower()) + " "
                    for pn in PESSOAS_P - nomes_proprios:
                        if tn.strip() != pn and re.search(r"(?<![a-z])" + re.escape(pn) + r"(?![a-z])", tn):
                            achou.setdefault("nome de pessoa dentro de texto", {}).setdefault(colecao(n) + "." + c, [set(), set()])
                            achou["nome de pessoa dentro de texto"][colecao(n) + "." + c][0].add(n); achou["nome de pessoa dentro de texto"][colecao(n) + "." + c][1].add(pn)
        def linha(d): return "; ".join(f"{ch}: {len(v[0])} registro(s), {len(v[1])} valor(es)" for ch, v in sorted(d.items()))
        L.append("")
        for k in tipos + ["nome de pessoa dentro de texto"]:
            L.append((f"ATENÇÃO {k} (coleção.campo): " + linha(achou[k])) if k in achou else f"OK   {k}: nenhum igual à produção")
        if "nome completo" in exemplo:
            L.append("Texto do inventário de EXEMPLO do app (Serrano teste), idêntico ao do código; não é dado de pessoa: " + linha(exemplo["nome completo"]))
        if apart:
            L.append("À parte (sua conta de teste e o seu nome): " + "; ".join(f"{k}: " + linha(apart[k]) for k in tipos if k in apart))
        res = not achou
    else:
        L.append("ATENÇÃO: o backup da PRODUÇÃO não está em ~/backup-nc (pode ter sido apagado ou o Cloud Shell foi limpo).")
        L.append("Sem ele, a conferência só procura no teste o que PARECE dado real (não compara com a produção):")
        suspeito = {}
        for n in dt:
            if n in lig: continue
            r = it[n]
            sus = {"CPF válido": r["CPF"], "e-mail fora de example.com": {e for e in r["e-mail"] if not e.endswith("@example.com")},
                   "telefone": r["telefone"], "PIX": {x for x in r["PIX"] if not x.endswith("@example.com")}}
            for k, vs in sus.items():
                if vs: suspeito.setdefault(k, {}).setdefault(colecao(n), 0); suspeito[k][colecao(n)] += 1
        for k in ["CPF válido", "e-mail fora de example.com", "telefone", "PIX"]:
            L.append((f"ver  {k}: " + "; ".join(f"{c}: {v}" for c, v in sorted(suspeito[k].items()))) if k in suspeito else f"OK   {k}: nenhum")
        L.append("Nomes não dá para julgar sem a produção. Para a conferência completa: refaça o backup da produção (linha P2) e rode de novo.")
        res = None
    L.append("")
    if res is True: L.append("APROVADO: nenhum CPF, PIX, telefone, e-mail ou nome completo da produção está no ambiente de testes (fora a sua conta de teste e os textos do exemplo do app, contados à parte).")
    elif res is False: L.append("REPROVADO: há valores iguais aos da produção no ambiente de testes. Não publique; mande este texto para o Claude.")
    else: L.append("INCOMPLETO: sem o backup da produção não dá para aprovar. Mande este texto para o Claude.")
    txt = "\n".join(L); print("\n" + txt)
    print("\n(Nenhum dado foi mostrado nem salvo. Pode mandar este texto para o Claude.)")
    sys.exit(0 if res else 2)

main()
