/* Cópia de segurança da NC Inventário (só o Administrador usa).
   Junta todos os dados do banco, compacta e tranca com uma senha (AES-GCM 256 bits,
   chave derivada da senha com PBKDF2-SHA256). O mesmo arquivo serve no navegador e no
   roteiro de restauração (.ferramentas/restaurar.mjs).
   Fica de fora: "avisos" (endereços de aviso dos aparelhos, que funcionam como tokens). */
(function (G) {
  "use strict";
  var FORMATO = "nc-copia", CIFRADO = "nc-copia-cifrada", VERS = 1, ITER = 600000;
  // Coleções do topo. "historico" e "copias" podem não existir ainda: se o banco negar, a cópia segue e avisa.
  // (junção) também: e-mails das contas (item 4), registro de inventários arquivados (item 10) e presença e consumo (item 12).
  var COLS = ["acesso", "pedidos", "team", "pessoas", "tarefas", "escala", "comunicados", "reconhecimentos", "historico", "copias", "contas", "arquivo_inv", "presenca", "uso"];
  var OPCIONAIS = ["historico", "copias", "contas", "arquivo_inv", "presenca", "uso"];
  // Partes de cada inventário (projects/{id}/...): também as fotos inteiras (item 12) e o registro de faixas arquivadas (item 9).
  var SUBS = ["meta", "ranges", "obs", "people", "issues", "fotos", "fotos_img", "arquivo", "posts"];
  var FORA = ["avisos"];

  /* ---- valores especiais do Firestore viram texto simples e voltam iguais ---- */
  function ehObj(v) { return v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype; }
  function paraTexto(v) {
    if (v === null || v === undefined || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map(paraTexto);
    if (typeof v.toMillis === "function" && "seconds" in v && "nanoseconds" in v) return { $nc: "ts", s: v.seconds, n: v.nanoseconds };
    if (typeof v.latitude === "number" && typeof v.longitude === "number" && typeof v.isEqual === "function") return { $nc: "geo", la: v.latitude, lo: v.longitude };
    if (typeof v.toBase64 === "function" && typeof v.toUint8Array === "function") return { $nc: "bytes", b: v.toBase64() };
    if (typeof v.path === "string" && v.firestore && typeof v.collection === "function") return { $nc: "ref", p: v.path };
    var o = {};
    Object.keys(v).forEach(function (k) { o[k] = paraTexto(v[k]); });
    if ("$nc" in v) return { $nc: "obj", v: o };
    return o;
  }
  // conv = { ts(s,n), geo(la,lo), bytes(b64), ref(path) }: quem restaura diz como recriar cada tipo.
  function deTexto(v, conv) {
    if (v === null || v === undefined || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map(function (x) { return deTexto(x, conv); });
    if (typeof v.$nc === "string") {
      if (v.$nc === "ts") return conv.ts(v.s, v.n);
      if (v.$nc === "geo") return conv.geo(v.la, v.lo);
      if (v.$nc === "bytes") return conv.bytes(v.b);
      if (v.$nc === "ref") return conv.ref(v.p);
      if (v.$nc === "obj") { var r = {}; Object.keys(v.v).forEach(function (k) { r[k] = deTexto(v.v[k], conv); }); return r; }
    }
    var o = {};
    Object.keys(v).forEach(function (k) { o[k] = deTexto(v[k], conv); });
    return o;
  }

  /* ---- juntar tudo ----
     ler(caminho) -> Promise de [{id, data}] (dados crus do Firestore). */
  async function coletar(ler, aviso) {
    aviso = aviso || function () {};
    var dados = {}, faltou = [], total = 0, leituras = 0, inicio = new Date().toISOString();
    async function pega(cam, opcional) {
      try {
        var L = await ler(cam), m = {};
        L.forEach(function (d) { m[d.id] = paraTexto(d.data); });
        leituras += Math.max(1, L.length); // o Firestore cobra 1 leitura mesmo quando a consulta volta vazia
        if (L.length) { dados[cam] = m; total += L.length; }
        aviso(cam, total);
        return L;
      } catch (e) {
        if (opcional && e && e.code === "permission-denied") { faltou.push(cam); return []; }
        throw e;
      }
    }
    for (var i = 0; i < COLS.length; i++) await pega(COLS[i], OPCIONAIS.indexOf(COLS[i]) >= 0);
    var P = await pega("projects", false);
    for (var j = 0; j < P.length; j++)
      for (var k = 0; k < SUBS.length; k++) await pega("projects/" + P[j].id + "/" + SUBS[k], false);
    return { formato: FORMATO, versao: VERS, criadoEm: new Date().toISOString(), inicio: inicio, docs: total, leituras: leituras, faltou: faltou, foraDeProposito: FORA.slice(), dados: dados };
  }

  /* ---- tranca com senha ---- */
  var C = G.crypto && G.crypto.subtle;
  function aleat(n) { var a = new Uint8Array(n); G.crypto.getRandomValues(a); return a; }
  function b64(u8) { var s = "", T = 0x8000; for (var i = 0; i < u8.length; i += T) s += String.fromCharCode.apply(null, u8.subarray(i, i + T)); return G.btoa(s); }
  function deB64(s) { var t = G.atob(s), u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; }
  async function corre(bytes, Tipo) {
    var s = new Blob([bytes]).stream().pipeThrough(new Tipo("gzip"));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function chave(senha, sal, iter) {
    var base = await C.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
    return C.deriveKey({ name: "PBKDF2", salt: sal, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  // Código de conferência do arquivo (SHA-256). Fica no registro da cópia; o roteiro de restauração mostra o mesmo código.
  async function codigo(bytes) {
    var u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes instanceof Blob ? await bytes.arrayBuffer() : bytes);
    return Array.from(new Uint8Array(await C.digest("SHA-256", u8))).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  function senhaBoa(s) { return typeof s === "string" && s.length >= 10; }

  // Devolve um Blob: 1ª linha = cabeçalho (sem dados pessoais), depois os bytes trancados.
  async function cifrar(obj, senha) {
    if (!senhaBoa(senha)) throw new Error("A senha precisa ter pelo menos 10 caracteres.");
    var sal = aleat(16), iv = aleat(12);
    var cab = { formato: CIFRADO, versao: VERS, kdf: "PBKDF2-SHA256", iter: ITER, sal: b64(sal), iv: b64(iv), comp: "gzip", cifra: "AES-GCM-256", criadoEm: obj.criadoEm, docs: obj.docs };
    var cabTx = JSON.stringify(cab), cabU8 = new TextEncoder().encode(cabTx);
    var claro = await corre(new TextEncoder().encode(JSON.stringify(obj)), G.CompressionStream);
    var k = await chave(senha, sal, ITER);
    var ct = new Uint8Array(await C.encrypt({ name: "AES-GCM", iv: iv, additionalData: cabU8, tagLength: 128 }, k, claro));
    return new Blob([cabU8, new Uint8Array([10]), ct], { type: "application/octet-stream" });
  }

  // Recebe os bytes do arquivo. Senha errada ou arquivo mexido = erro (nada é aberto pela metade).
  async function decifrar(bytes, senha) {
    var u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var nl = u8.indexOf(10);
    if (nl < 0) throw new Error("Este arquivo não é uma cópia da NC Inventário.");
    var cabU8 = u8.subarray(0, nl), cab;
    try { cab = JSON.parse(new TextDecoder().decode(cabU8)); } catch (e) { throw new Error("Este arquivo não é uma cópia da NC Inventário."); }
    if (!cab || cab.formato !== CIFRADO || cab.versao !== VERS) throw new Error("Este arquivo não é uma cópia da NC Inventário (ou é de uma versão diferente).");
    var k = await chave(senha, deB64(cab.sal), cab.iter), claro;
    try { claro = await C.decrypt({ name: "AES-GCM", iv: deB64(cab.iv), additionalData: cabU8, tagLength: 128 }, k, u8.subarray(nl + 1)); }
    catch (e) { throw new Error("Senha errada ou arquivo danificado."); }
    var obj = JSON.parse(new TextDecoder().decode(await corre(new Uint8Array(claro), G.DecompressionStream)));
    if (!obj || obj.formato !== FORMATO) throw new Error("Conteúdo da cópia não reconhecido.");
    return obj;
  }

  var API = { COLS: COLS, SUBS: SUBS, FORA: FORA, ITER: ITER, coletar: coletar, cifrar: cifrar, decifrar: decifrar, codigo: codigo, paraTexto: paraTexto, deTexto: deTexto, senhaBoa: senhaBoa };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else G.NC_COPIA = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
