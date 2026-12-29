"""Mostra que buscas o Codex faz para responder às perguntas de um cliente.

Uso:  python -B buscas.py perguntas.json pasta-de-saida --site exemplo.com.br --nome "Nome da Pessoa"
      [--so 1 3] [--rodada b]

perguntas.json é uma lista de textos. Cada pergunta roda sozinha, em sessão limpa e pasta
vazia, sem memória nem contexto do projeto, três por vez. Gasta a cota do Codex, sem outra cobrança.
Repita algumas com --rodada b para ver o que é estável. Testado com o Codex CLI 0.180.0.
"""
import argparse
import csv
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit

sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")
arg = argparse.ArgumentParser(description=__doc__.splitlines()[0])
arg.add_argument("perguntas", type=Path)
arg.add_argument("saida", type=Path)
arg.add_argument("--site", required=True, help="domínio, sem https://")
arg.add_argument("--nome", required=True, help="pessoa ou marca, como aparece em público")
arg.add_argument("--so", type=int, nargs="+", help="números das perguntas, a partir de 1")
arg.add_argument("--rodada", default="a", help="letra da rodada, para não sobrescrever")
opc = arg.parse_args()

codex = shutil.which("codex.cmd") or shutil.which("codex")
if not codex:
    raise SystemExit("Codex CLI não encontrado.")
if not re.fullmatch("[a-z]", opc.rodada):
    arg.error("--rodada aceita uma letra de a a z")
perguntas = json.loads(opc.perguntas.read_text(encoding="utf-8-sig"))
numeros = opc.so or list(range(1, len(perguntas) + 1))
if not all(1 <= n <= len(perguntas) for n in numeros):
    arg.error(f"--so aceita de 1 a {len(perguntas)}")
opc.saida.mkdir(parents=True, exist_ok=True)

COMANDO = [codex, "exec", "--skip-git-repo-check", "--ignore-user-config", "--no-subagents",
           "--no-read-memories", "--ephemeral", "--sandbox", "read-only", "--web-search", "live",
           "--json", "--color", "never", "-"]


def dominio(url):
    return (urlsplit(url).hostname or "").lower().removeprefix("www.")


def simples(texto):
    """Minúsculas e sem acento, para José e Jose contarem como o mesmo nome."""
    return "".join(c for c in unicodedata.normalize("NFD", texto.lower()) if not unicodedata.combining(c))


def eh_site(url):
    d, alvo = dominio(url), opc.site.lower().removeprefix("www.")
    return d == alvo or d.endswith("." + alvo)


def rodar(numero):
    arquivo = opc.saida / f"{numero}{opc.rodada}.jsonl"
    if arquivo.exists():
        print(f"{arquivo.name} já existe, reaproveitado", flush=True)
        return arquivo
    with tempfile.TemporaryDirectory() as vazia:
        r = subprocess.run(COMANDO, input=perguntas[numero - 1].encode("utf-8"), cwd=vazia,
                           capture_output=True, timeout=600)
    if r.returncode:
        fim = r.stderr.decode("utf-8", "replace")[-600:]
        fim = re.sub(r"(?i)(bearer |sk-|token[=:]|key[=:])\S+", r"\1[oculto]", fim)
        raise SystemExit(f"Pergunta {numero}: o Codex saiu com código {r.returncode}.\n{fim}")
    arquivo.write_bytes(r.stdout)
    return arquivo


with ThreadPoolExecutor(3) as grupo:
    arquivos = list(grupo.map(rodar, numeros))

resumo = []
for n, arquivo in zip(numeros, arquivos):
    consultas, resultados, resposta = [], [], ""
    for linha in arquivo.read_text(encoding="utf-8").splitlines():
        if not linha.startswith("{"):
            continue
        item = json.loads(linha).get("item") or {}
        if item.get("type") == "web_search":
            acao = item.get("action") or {}
            if acao.get("type") == "search":
                consultas += acao.get("queries") or ([acao["query"]] if acao.get("query") else [])
            resultados += [r["url"] for r in item.get("results") or [] if r.get("url")]
        elif item.get("type") == "agent_message":
            resposta = item.get("text", "")
    citados = re.findall(r"https?://[^\s\])>]+", resposta)
    resumo.append({
        "sessao": f"{n}{opc.rodada}", "pergunta": perguntas[n - 1],
        "consultas": " | ".join(dict.fromkeys(consultas)) or "não pesquisou",
        "nome_na_resposta": simples(opc.nome) in simples(resposta),
        "site_nos_resultados": any(map(eh_site, resultados)),
        "site_na_resposta": opc.site.lower() in resposta.lower(),
        "dominios_citados": " | ".join(dict.fromkeys(filter(None, map(dominio, citados))))})
    r = resumo[-1]
    print(f"\n{r['sessao']}. {r['pergunta']}\n  buscas: {r['consultas']}\n  citados: {r['dominios_citados']}"
          f"\n  cita o nome: {r['nome_na_resposta']}, cita o site: {r['site_na_resposta']}", flush=True)

destino = opc.saida / f"resumo-{opc.rodada}.csv"
antigas = []
if destino.exists():
    feitas = {r["sessao"] for r in resumo}
    with destino.open(encoding="utf-8-sig", newline="") as f:
        antigas = [r for r in csv.DictReader(f) if r["sessao"] not in feitas]
with destino.open("w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, list(resumo[0]))
    w.writeheader()
    w.writerows(sorted(antigas + resumo, key=lambda r: int(r["sessao"][:-1])))
print(f"\nResumo em {destino}")
