# /// script
# requires-python = ">=3.11"
# dependencies = ["beautifulsoup4==4.*", "lxml", "requests==2.*"]
# ///
"""Teste da consulta de optantes do Simples Nacional com BeautifulSoup.

Uso: uv run script/consultar_simples.py <CNPJ> [<CNPJ> ...]

Segue a página da Receita até o formulário e verifica se ele tem captcha. Se
tiver, para sem enviar o CNPJ: o projeto não automatiza nem contorna captchas.
Não grava nada em disco.
"""

import json
import re
import sys
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

from consultar_jucema import cnpj_valido, limpar_cnpj

URL = "https://www8.receita.fazenda.gov.br/simplesnacional/aplicacoes.aspx?id=21"
TEMPO_MAXIMO = 15  # segundos por requisição
MAX_PASSOS = 5


def achar_formulario(sessao):
    """Segue iframe e redirecionamento até a página com o campo de CNPJ."""
    url, caminho = URL, []
    for _ in range(MAX_PASSOS):
        resposta = sessao.get(url, timeout=TEMPO_MAXIMO)
        resposta.raise_for_status()
        caminho.append(resposta.url)
        html = BeautifulSoup(resposta.text, "lxml")
        campo = html.find("input", {"name": re.compile("cnpj", re.I)})
        if campo:
            return html, caminho
        iframe = html.find("iframe", src=True)
        refresh = html.find("meta", {"http-equiv": re.compile("refresh", re.I)})
        destino = iframe["src"] if iframe else None
        if refresh:
            achado = re.search(r"url\s*=\s*['\"]?([^'\"]+)", refresh["content"], re.I)
            destino = achado[1] if achado else destino
        if not destino:
            break
        url = urljoin(resposta.url, destino)
    return None, caminho


def achar_captcha(html):
    if html.select_one(".h-captcha, script[src*='hcaptcha']"):
        return "hCaptcha"
    if html.select_one(".g-recaptcha, script[src*='recaptcha']"):
        return "reCAPTCHA"
    if html.select_one(".cf-turnstile, script[src*='turnstile']"):
        return "Turnstile"
    return None


def main():
    cnpjs = [limpar_cnpj(c) for c in sys.argv[1:]]
    if not cnpjs:
        sys.exit("Uso: uv run script/consultar_simples.py <CNPJ> [<CNPJ> ...]")
    if not all(cnpj_valido(c) for c in cnpjs):
        sys.exit("CNPJ inválido: confira os números e letras digitados.")

    try:
        html, caminho = achar_formulario(requests.Session())
    except requests.Timeout:
        sys.exit("Receita: tempo esgotado.")
    except requests.RequestException:
        sys.exit("Receita: falha de conexão ou erro no portal.")
    if html is None:
        sys.exit("Receita: o formulário de consulta não foi encontrado.")

    captcha = achar_captcha(html)
    motivo = (
        f"a consulta oficial exige {captcha}"
        if captcha
        else "nenhum captcha conhecido foi detectado, mas a leitura do resultado "
        "ainda não foi escrita"
    )
    resultado = {
        "fonte": "Receita Federal",
        "caminho": caminho,
        "captcha": captcha,
        "consultas": [
            {
                "cnpj": c,
                "simples": None,
                "mei": None,
                "aviso": f"Não disponível: {motivo}.",
            }
            for c in cnpjs
        ],
    }
    print(json.dumps(resultado, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
