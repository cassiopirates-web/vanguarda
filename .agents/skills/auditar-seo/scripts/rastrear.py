"""Confere os sinais de SEO de um site pequeno, sem licença e sem instalar nada.

Uso:  python -B rastrear.py https://exemplo.com.br/ pasta-de-saida [--limite 50]

Python 3.10 ou mais novo, só biblioteca padrão. Faz apenas GET na origem informada,
respeita o robots.txt e lê o HTML que o servidor entrega. Não executa JavaScript.
Grava paginas, imagens, links e http em JSON e CSV, e imprime os pontos de atenção.
"""
import argparse
import csv
import json
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urldefrag, urljoin, urlsplit
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree

AGENTE = "ConferenciaSEO/1.0"
TITULO_MAX = 60
DESCRICAO_MAX = 155
IMAGEM_MAX = 100_000
IGNORAR = ("script", "style", "noscript", "svg")
CABECALHOS = ("location", "x-robots-tag", "x-frame-options", "content-security-policy",
              "referrer-policy", "x-content-type-options")

sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")
arg = argparse.ArgumentParser(description=__doc__.splitlines()[0])
arg.add_argument("site")
arg.add_argument("saida", type=Path)
arg.add_argument("--limite", type=int, default=50, help="máximo de páginas lidas")
opc = arg.parse_args()

base = opc.site.rstrip("/") + "/"
if urlsplit(base).scheme not in ("http", "https"):
    arg.error("informe o endereço completo, com https://")
opc.saida.mkdir(parents=True, exist_ok=True)


def interno(url):
    return urlsplit(url)[:2] == urlsplit(base)[:2]


def normal(url):
    u = urlsplit(url)
    return u._replace(path=u.path or "/", fragment="").geturl()


def limpo(texto):
    return " ".join(texto.split())


def gravar(nome, linhas):
    (opc.saida / f"{nome}.json").write_text(
        json.dumps(linhas, ensure_ascii=False, indent=2), encoding="utf-8")
    colunas = list(dict.fromkeys(k for linha in linhas for k in linha))
    with (opc.saida / f"{nome}.csv").open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, colunas)
        w.writeheader()
        for linha in linhas:
            w.writerow({k: json.dumps(v, ensure_ascii=False) if isinstance(v, (list, dict)) else v
                        for k, v in linha.items()})


class SoOrigem(urllib.request.HTTPRedirectHandler):
    """Segue redirecionamento só dentro da origem informada."""

    def redirect_request(self, req, fp, code, msg, headers, novo):
        return super().redirect_request(req, fp, code, msg, headers, novo) if interno(novo) else None


abridor = urllib.request.build_opener(SoOrigem)
regras = RobotFileParser()
regras.parse([])
respostas = {}


def baixar(url):
    if url in respostas:
        return respostas[url], b""
    info = respostas[url] = {"url": url, "status": None}
    if not regras.can_fetch(AGENTE, url):
        info["erro"] = "bloqueado pelo robots.txt"
        return info, b""
    for tentativa in range(2):
        try:
            pedido = urllib.request.Request(
                url, headers={"User-Agent": AGENTE, "Accept-Encoding": "identity"})
            try:
                resposta = abridor.open(pedido, timeout=22)
            except urllib.error.HTTPError as e:
                resposta = e
            with resposta as r:
                corpo = r.read()
                info.update(status=r.status, final=r.geturl(), mime=r.headers.get_content_type(),
                            bytes=len(corpo), **{k: r.headers.get(k) for k in CABECALHOS})
                return info, corpo
        except OSError as e:
            info["erro"] = str(e)
            time.sleep(0.5)
    return info, b""


def tipos(obj):
    if isinstance(obj, dict):
        t = obj.get("@type", [])
        yield from [t] if isinstance(t, str) else t
        for v in obj.values():
            yield from tipos(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from tipos(v)


class Pagina(HTMLParser):
    def __init__(self, url):
        super().__init__()
        self.url = url
        self.meta, self.canonical = {}, None
        self.ids, self.links, self.imagens, self.recursos, self.jsonld = [], [], [], [], []
        self.titulos = {k: [] for k in ("title", "h1", "h2", "h3")}
        self.texto, self._buf = [], []
        self._tag = self._link = None
        self._corpo = self._ignora = self._ld = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.append(a["id"])
        if tag == "body":
            self._corpo = True
        elif tag == "meta":
            nome = (a.get("name") or a.get("property") or a.get("http-equiv") or "").lower()
            if nome:
                self.meta[nome] = a.get("content") or ""
        elif tag == "link" and a.get("href"):
            alvo = urljoin(self.url, a["href"])
            if a.get("rel") == "canonical":
                self.canonical = alvo
            elif a.get("rel") == "stylesheet" or a.get("as") in ("style", "script"):
                self.recursos.append(alvo)
        elif tag == "img" and a.get("src") and not a["src"].startswith("data:"):
            self.imagens.append({"url": urljoin(self.url, a["src"]), "alt": a.get("alt"),
                                 "width": a.get("width"), "height": a.get("height")})
        elif tag == "a" and a.get("href"):
            self._link = {"href": a["href"], "aria_label": a.get("aria-label"), "texto": ""}
            self.links.append(self._link)
        if tag in self.titulos and not self._ignora:
            self._tag, self._buf = tag, []
        if tag in IGNORAR:
            self._ignora = True
            if tag == "script" and a.get("src"):
                self.recursos.append(urljoin(self.url, a["src"]))
            self._ld = tag == "script" and a.get("type") == "application/ld+json"
        self.texto.append(" ")

    def handle_data(self, dado):
        if self._ld:
            try:
                self.jsonld.extend(tipos(json.loads(dado)))
            except ValueError:
                self.jsonld.append("JSON inválido")
        if self._ignora:
            return
        if self._tag:
            self._buf.append(dado)
        if self._link is not None:
            self._link["texto"] += dado
        if self._corpo:
            self.texto.append(dado)

    def handle_endtag(self, tag):
        if tag in IGNORAR:
            self._ignora = self._ld = False
        if tag == "a":
            self._link = None
        if tag == self._tag:
            self.titulos[tag].append(limpo("".join(self._buf)))
            self._tag = None
        if tag == "body":
            self._corpo = False
        self.texto.append(" ")


atencao = []

# Robôs e sitemap
info, corpo = baixar(urljoin(base, "robots.txt"))
if info["status"] == 200 and info["mime"] == "text/plain":
    regras = RobotFileParser()
    regras.parse(corpo.decode("utf-8-sig", "replace").splitlines())
else:
    atencao.append(("site", "robots.txt ausente"))

no_sitemap = []
info, corpo = baixar(urljoin(base, "sitemap.xml"))
try:
    if info["status"] != 200:
        raise ValueError
    arvore = ElementTree.fromstring(corpo)
    no_sitemap = [normal(e.text.strip()) for e in arvore.findall(".//{*}url/{*}loc") if e.text]
    if arvore.tag.endswith("sitemapindex"):
        atencao.append(("site", "sitemap é um índice; este script não abre os arquivos internos dele"))
except (ValueError, ElementTree.ParseError):
    atencao.append(("site", "sitemap.xml ausente ou inválido"))

# Páginas
fila = list(dict.fromkeys([normal(base)] + [u for u in no_sitemap if interno(u)]))
paginas, links, imagens, recursos = [], [], [], []
for url in fila:
    if len(paginas) >= opc.limite:
        atencao.append(("site", f"parou no limite de {opc.limite} páginas"))
        break
    info, corpo = baixar(url)
    if info.get("mime") != "text/html" or info["status"] != 200:
        continue
    p = Pagina(info["final"])
    p.feed(corpo.decode("utf-8", "replace"))
    p.close()
    for a in p.links:
        destino, fragmento = urldefrag(urljoin(p.url, a["href"]))
        eh_interno = interno(destino)
        a.update(origem=url, interno=eh_interno, fragmento=unquote(fragmento),
                 destino=normal(destino) if eh_interno else destino, texto=limpo(a["texto"]))
        links.append(a)
        if eh_interno and a["destino"] not in fila:
            fila.append(a["destino"])
    for i in p.imagens:
        i["origem"] = url
        imagens.append(i)
        recursos.append(i["url"])
    recursos.extend(p.recursos)
    compartilha = {urljoin(p.url, p.meta[k]) for k in ("og:image", "twitter:image") if p.meta.get(k)}
    recursos.extend(compartilha)
    if not compartilha:
        atencao.append((url, "sem imagem de compartilhamento"))
    titulo = (p.titulos["title"] or [""])[0]
    descricao = p.meta.get("description", "")
    paginas.append({
        "url": url, "no_sitemap": url in no_sitemap,
        "titulo": titulo, "titulo_caracteres": len(titulo),
        "descricao": descricao, "descricao_caracteres": len(descricao),
        **{k: p.titulos[k] for k in ("h1", "h2", "h3")},
        "canonical": p.canonical, "robots": p.meta.get("robots"), "x_robots": info["x-robots-tag"],
        "og": {k: v for k, v in p.meta.items() if k.startswith("og:")},
        "twitter": {k: v for k, v in p.meta.items() if k.startswith("twitter:")},
        "jsonld": list(dict.fromkeys(p.jsonld)), "palavras": len("".join(p.texto).split()),
        "ids": p.ids})

with ThreadPoolExecutor(4) as grupo:
    for r, _ in grupo.map(baixar, [u for u in dict.fromkeys(recursos) if interno(u)]):
        if r["status"] is None or r["status"] >= 400:
            atencao.append(("site", f"recurso não carregou ({r['status'] or r.get('erro')}): {r['url']}"))
for i in imagens:
    r = respostas.get(i["url"], {})
    i.update(status=r.get("status"), bytes=r.get("bytes"))

ids = {p["url"]: p["ids"] for p in paginas}
for a in links:
    status = respostas.get(a["destino"], {}).get("status")
    if not a["interno"]:
        a["resultado"] = "externo, não verificado"
    elif not status:
        a["resultado"] = "não verificado"
    elif status >= 400:
        a["resultado"] = "quebrado"
    elif a["fragmento"] and a["destino"] in ids and a["fragmento"] not in ids[a["destino"]]:
        a["resultado"] = "seção inexistente"
    else:
        a["resultado"] = "ok"

# Pontos de atenção: fatos para conferir, não uma lista de tarefas
for p in paginas:
    u = p["url"]
    if not p["titulo"]:
        atencao.append((u, "sem título"))
    elif p["titulo_caracteres"] > TITULO_MAX:
        atencao.append((u, f"título com {p['titulo_caracteres']} caracteres"))
    if not p["descricao"]:
        atencao.append((u, "sem descrição"))
    elif p["descricao_caracteres"] > DESCRICAO_MAX:
        atencao.append((u, f"descrição com {p['descricao_caracteres']} caracteres"))
    if len(p["h1"]) != 1:
        atencao.append((u, f"{len(p['h1'])} H1"))
    if "noindex" in f"{p['robots']} {p['x_robots']}".lower():
        atencao.append((u, "noindex: fora da busca"))
    if not p["canonical"]:
        atencao.append((u, "sem canonical"))
    elif normal(p["canonical"]) != u:
        atencao.append((u, f"canonical aponta para {p['canonical']}"))
    if p["og"].get("og:url") and p["canonical"] and normal(p["og"]["og:url"]) != normal(p["canonical"]):
        atencao.append((u, "og:url diferente do canonical"))
for i in imagens:
    if i["alt"] is None:
        atencao.append((i["origem"], f"imagem sem atributo alt: {i['url']}"))
    if (i["bytes"] or 0) > IMAGEM_MAX:
        atencao.append((i["origem"], f"imagem de {i['bytes'] // 1000} kB no src: {i['url']}"))
for a in links:
    if a["resultado"] in ("quebrado", "seção inexistente"):
        atencao.append((a["origem"], f"link {a['resultado']}: {a['href']}"))

for nome, linhas in (("paginas", paginas), ("imagens", imagens), ("links", links),
                     ("http", list(respostas.values()))):
    gravar(nome, linhas)

print(f"{len(paginas)} páginas, {len(imagens)} imagens, {len(links)} links em {base}")
for p in paginas:
    print(f"\n{p['url']}\n  título: {p['titulo']}\n  H1: {' / '.join(p['h1']) or 'nenhum'}")
print("\nPara conferir:" if atencao else "\nNenhum ponto de atenção.")
for onde, oque in dict.fromkeys(atencao):
    print(f"  {onde}  {oque}")
if not paginas:
    raise SystemExit("Nenhuma página lida. Confira o endereço, o robots.txt e o arquivo http.json.")
