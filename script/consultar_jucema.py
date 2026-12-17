# /// script
# requires-python = ">=3.11"
# dependencies = ["beautifulsoup4==4.*", "lxml", "requests==2.*"]
# ///
"""Teste de leitura da consulta pública da JUCEMA com BeautifulSoup.

Uso: uv run script/consultar_jucema.py 00.000.000/0000-00

Escreve o resultado em JSON na tela e não grava nada em disco. Toda parte que
não puder ser lida aparece em "avisos", nunca como campo vazio sem explicação.
"""

import json
import re
import sys
import time
from datetime import datetime

import requests
from bs4 import BeautifulSoup

URL = (
    "https://portal.jucema.ma.gov.br/consulta-empresarial/f/pages/"
    "consulta-empresarial/consulta-empresarial-simples.xhtml"
)
TEMPO_MAXIMO = 15  # segundos por requisição
MAX_PAGINAS = 30  # trava de segurança da paginação
ABAS = "frmVisualizar:tabViewSolucaoMunicipio"

CAMPOS = {
    "nome_empresarial": "Nome Empresarial",
    "natureza_juridica": "Natureza Jurídica",
    "porte": "Porte",
    "logradouro": "Logradouro",
    "bairro": "Bairro",
    "cep": "CEP",
    "municipio": "Município",
    "nire": "NIRE",
    "cnpj": "CNPJ",
    "data_ato_constitutivo": "Data Ato Constitutivo",
    "inicio_atividade": "Início da Atividade",
    "capital_social": "Capital Social",
    "capital_integralizado": "Capital Integralizado",
}
CAMPOS_ARQUIVAMENTO = {
    "data": "Data",
    "numero": "Número",
    "descricao": "Descrição",
    "situacao": "Situação",
}
# Resultado -> (id da aba no portal, {campo: título da coluna}).
TABELAS = {
    "atividades": (
        "atividadeEconomica",
        {"tipo": "Tipo", "nome": "Nome", "codigo": "Código"},
    ),
    "filiais": ("filiais", {"nome": "Nome", "nire": "NIRE", "cnpj": "CNPJ"}),
    "atos": ("historicoAtos", {"numero": "Número", "data": "Data", "ato": "Ato"}),
}


class ErroJucema(Exception):
    """Falha de leitura. A mensagem nunca inclui dados da empresa."""


def limpar_cnpj(texto):
    return re.sub(r"[^0-9A-Z]", "", texto.upper())


def cnpj_valido(cnpj):
    """Valida o CNPJ numérico ou alfanumérico (valor = código ASCII - 48)."""
    if not re.fullmatch(r"[0-9A-Z]{12}[0-9]{2}", cnpj) or len(set(cnpj)) == 1:
        return False
    for tamanho in (12, 13):
        soma = sum(
            (ord(letra) - 48) * (2 + i % 8)
            for i, letra in enumerate(reversed(cnpj[:tamanho]))
        )
        resto = soma % 11
        if int(cnpj[tamanho]) != (0 if resto < 2 else 11 - resto):
            return False
    return True


def texto(elemento):
    return " ".join(elemento.get_text(" ", strip=True).split())


def ler_campos(html, campos):
    """Lê pares rótulo/valor. Usa o rótulo, porque os ids j_idt podem mudar."""
    valores = {}
    for rotulo in html.find_all("label"):
        nome = texto(rotulo).rstrip(":")
        valor = texto(rotulo.parent).removeprefix(texto(rotulo)).strip()
        valores.setdefault(nome, valor)
    return {chave: valores.get(rotulo) or None for chave, rotulo in campos.items()}


def ler_linhas(corpo, posicoes):
    linhas = []
    for tr in corpo.find_all("tr", attrs={"data-ri": True}):
        celulas = tr.find_all("td", recursive=False)
        if len(celulas) <= max(posicoes.values()):
            raise ErroJucema("linha da tabela em formato inesperado")
        linhas.append({c: texto(celulas[i]) or None for c, i in posicoes.items()})
    return linhas


class Portal:
    """Sessão JSF: cookie JSESSIONID mais o campo javax.faces.ViewState."""

    def __init__(self):
        self.sessao = requests.Session()
        resposta = self.sessao.get(URL, timeout=TEMPO_MAXIMO)
        resposta.raise_for_status()
        pagina = BeautifulSoup(resposta.text, "lxml")
        campo = pagina.find("input", {"name": "javax.faces.ViewState"})
        if not campo:
            raise ErroJucema("a página inicial veio em formato inesperado")
        self.view_state = campo["value"]

    def _ajax(self, formulario, origem, atualizar, executar, extras):
        """Repete a requisição AJAX do PrimeFaces e devolve {id: html}."""
        resposta = self.sessao.post(
            URL,
            data={
                "javax.faces.partial.ajax": "true",
                "javax.faces.source": origem,
                "javax.faces.partial.execute": executar,
                "javax.faces.partial.render": atualizar,
                formulario: formulario,
                "javax.faces.ViewState": self.view_state,
                **extras,
            },
            headers={
                "Faces-Request": "partial/ajax",
                "X-Requested-With": "XMLHttpRequest",
            },
            timeout=TEMPO_MAXIMO,
        )
        resposta.raise_for_status()
        xml = BeautifulSoup(resposta.content, "xml")
        if not xml.find("partial-response") or xml.find("error"):
            raise ErroJucema("o portal devolveu um erro ou um formato inesperado")
        partes = {p["id"]: p.get_text() for p in xml.find_all("update")}
        for chave, valor in partes.items():
            if "javax.faces.ViewState" in chave:
                self.view_state = valor
        return partes

    def buscar(self, cnpj):
        """Abre o detalhe da empresa com o CNPJ exato, ou devolve None."""
        botao = "frmConsulta:btnBuscar"
        busca = {"frmConsulta:nome": cnpj}
        partes = self._ajax(
            "frmConsulta",
            botao,
            "frmConsulta frmConsulta:messages",
            "@all",
            {botao: botao, **busca},
        )
        html = BeautifulSoup(partes.get("frmConsulta", ""), "lxml")
        corpo = html.find(id="frmConsulta:dtPessoasJuridicas_data")
        if corpo is None:
            raise ErroJucema("a lista de empresas não veio na resposta")

        for linha in corpo.find_all("tr", attrs={"data-ri": True}):
            if cnpj not in [limpar_cnpj(texto(td)) for td in linha.find_all("td")]:
                continue
            visualizar = linha.find("button", id=re.compile(r":btnVisualizar$"))
            if not visualizar:
                raise ErroJucema("o botão de visualizar não foi encontrado")
            origem = visualizar["id"]
            partes = self._ajax(
                "frmConsulta",
                origem,
                "frmVisualizar frmConsulta:messages",
                origem,
                {origem: origem, **busca},
            )
            return BeautifulSoup(partes.get("frmVisualizar", ""), "lxml")

        if corpo.find(class_="ui-datatable-empty-message"):
            return None
        raise ErroJucema("a busca trouxe empresas, mas nenhuma com o CNPJ exato")

    def ler_tabela(self, aba, colunas):
        """Carrega uma aba, que só vem sob demanda, com todas as páginas."""
        indice = {"atividadeEconomica": "1", "filiais": "2", "historicoAtos": "3"}[aba]
        partes = self._ajax(
            "frmVisualizar",
            ABAS,
            ABAS,
            ABAS,
            {
                f"{ABAS}_contentLoad": "true",
                f"{ABAS}_newTab": f"{ABAS}:{aba}",
                f"{ABAS}_tabindex": indice,
                f"{ABAS}_activeIndex": indice,
            },
        )
        html = BeautifulSoup(partes.get(ABAS, ""), "lxml")
        corpo = html.find("tbody", id=re.compile(r"_data$"))
        total = re.search(r"Foram encontrados (\d+) registro", html.get_text())
        if corpo is None or total is None:
            raise ErroJucema("a tabela não veio na resposta")
        titulos = [texto(th) for th in html.find_all("th")]
        try:
            posicoes = {c: titulos.index(titulo) for c, titulo in colunas.items()}
        except ValueError:
            raise ErroJucema("as colunas da tabela mudaram") from None

        total = int(total[1])
        linhas = ler_linhas(corpo, posicoes)
        tabela = corpo["id"].removesuffix("_data")
        por_pagina = len(linhas)
        for _ in range(MAX_PAGINAS):
            if not linhas or len(linhas) >= total:
                break
            partes = self._ajax(
                "frmVisualizar",
                tabela,
                tabela,
                tabela,
                {
                    tabela: tabela,
                    f"{tabela}_pagination": "true",
                    f"{tabela}_first": str(len(linhas)),
                    f"{tabela}_rows": str(por_pagina),
                    f"{tabela}_skipChildren": "true",
                    f"{tabela}_encodeFeature": "true",
                    f"{ABAS}_activeIndex": indice,
                },
            )
            # A resposta traz só as linhas (<tr>), sem a tabela em volta.
            pagina = BeautifulSoup(
                f"<table><tbody>{partes.get(tabela, '')}</tbody></table>", "lxml"
            )
            novas = ler_linhas(pagina, posicoes)
            if not novas:
                break
            linhas += novas
        return linhas, total


def consultar(cnpj):
    inicio = time.monotonic()
    portal = Portal()
    detalhe = portal.buscar(cnpj)
    resultado = {
        "fonte": "JUCEMA",
        "consultado_em": datetime.now().astimezone().isoformat(timespec="seconds"),
        "encontrada": detalhe is not None,
    }
    if detalhe is None:
        return resultado

    avisos = ["Sócios não disponíveis: o portal não tem essa informação na consulta."]
    empresa = ler_campos(detalhe, CAMPOS)
    if limpar_cnpj(empresa["cnpj"] or "") != cnpj:
        raise ErroJucema("o detalhe aberto não é o da empresa consultada")
    quadro = detalhe.find("fieldset")
    arquivamento = ler_campos(quadro, CAMPOS_ARQUIVAMENTO) if quadro else {}
    for grupo, campos in (("", empresa), ("último arquivamento: ", arquivamento)):
        for chave, valor in campos.items():
            if valor is None:
                avisos.append(f"Campo não disponível: {grupo}{chave}.")
    if not arquivamento:
        avisos.append("Último arquivamento não disponível: o quadro não veio.")
    resultado |= {"empresa": empresa, "ultimo_arquivamento": arquivamento or None}

    tempos = {"cadastro": round(time.monotonic() - inicio, 2)}
    for nome, (aba, colunas) in TABELAS.items():
        comeco = time.monotonic()
        try:
            linhas, total = portal.ler_tabela(aba, colunas)
            resultado[nome] = linhas
            if len(linhas) != total:
                avisos.append(
                    f"{nome.capitalize()}: {len(linhas)} de {total} registros lidos."
                )
        except requests.Timeout:
            resultado[nome] = None
            avisos.append(f"{nome.capitalize()} não disponíveis: tempo esgotado.")
        except requests.RequestException:
            resultado[nome] = None
            avisos.append(f"{nome.capitalize()} não disponíveis: falha de conexão.")
        except ErroJucema as erro:
            resultado[nome] = None
            avisos.append(f"{nome.capitalize()} não disponíveis: {erro}.")
        tempos[nome] = round(time.monotonic() - comeco, 2)
    tempos["total"] = round(time.monotonic() - inicio, 2)
    return resultado | {"tempos_s": tempos, "avisos": avisos}


def main():
    if len(sys.argv) != 2:
        sys.exit("Uso: uv run script/consultar_jucema.py <CNPJ>")
    cnpj = limpar_cnpj(sys.argv[1])
    if not cnpj_valido(cnpj):
        sys.exit("CNPJ inválido: confira os números e letras digitados.")
    try:
        resultado = consultar(cnpj)
    except requests.Timeout:
        sys.exit("JUCEMA: tempo esgotado.")
    except requests.RequestException:
        sys.exit("JUCEMA: falha de conexão.")
    except ErroJucema as erro:
        sys.exit(f"JUCEMA: {erro}.")
    print(json.dumps(resultado, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
