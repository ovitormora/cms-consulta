// Leitura da consulta pública da JUCEMA. Use só no servidor: roda no Next.js
// e na ponte do Cloud Run (ponte/servidor.ts), que o Node executa sem build.
// Por isso, só sintaxe de TypeScript que o Node sabe apagar.
import * as cheerio from "cheerio";
import { limparCnpj } from "./cnpj.ts";

const URL_CONSULTA =
  "https://portal.jucema.ma.gov.br/consulta-empresarial/f/pages/consulta-empresarial/consulta-empresarial-simples.xhtml";
const TEMPO_MAXIMO_MS = 15_000; // por requisição
// O histórico de atos demora mais: levou até 19 s nos testes.
const TEMPO_MAXIMO_ATOS_MS = 30_000;
const MAX_PAGINAS = 30;
const ABAS = "frmVisualizar:tabViewSolucaoMunicipio";

const CAMPOS_EMPRESA = {
  nomeEmpresarial: "Nome Empresarial",
  naturezaJuridica: "Natureza Jurídica",
  porte: "Porte",
  logradouro: "Logradouro",
  bairro: "Bairro",
  cep: "CEP",
  municipio: "Município",
  nire: "NIRE",
  cnpj: "CNPJ",
  dataAtoConstitutivo: "Data Ato Constitutivo",
  inicioAtividade: "Início da Atividade",
  capitalSocial: "Capital Social",
  capitalIntegralizado: "Capital Integralizado",
};
const CAMPOS_ARQUIVAMENTO = {
  data: "Data",
  numero: "Número",
  descricao: "Descrição",
  situacao: "Situação",
};
const ATIVIDADES = {
  nome: "Atividades",
  aba: "atividadeEconomica",
  indice: "1",
  colunas: { tipo: "Tipo", nome: "Nome", codigo: "Código" },
};
const FILIAIS = {
  nome: "Filiais",
  aba: "filiais",
  indice: "2",
  colunas: { nome: "Nome", nire: "NIRE", cnpj: "CNPJ" },
};
const ATOS = {
  nome: "Atos",
  aba: "historicoAtos",
  indice: "3",
  colunas: { numero: "Número", data: "Data", ato: "Ato" },
};

type Campos<K extends string> = Record<K, string | null>;
type Tabela<K extends string> = {
  nome: string;
  aba: string;
  indice: string;
  colunas: Record<K, string>;
};

export type ResultadoJucema = {
  fonte: "JUCEMA";
  consultadoEm: string;
  empresa: Campos<keyof typeof CAMPOS_EMPRESA>;
  ultimoArquivamento: Campos<keyof typeof CAMPOS_ARQUIVAMENTO> | null;
  // null: não foi possível ler, e o motivo está em avisos.
  atividades: Campos<keyof typeof ATIVIDADES.colunas>[] | null;
  filiais: Campos<keyof typeof FILIAIS.colunas>[] | null;
  avisos: string[];
};

export type AtosJucema = {
  fonte: "JUCEMA";
  consultadoEm: string;
  // null: não foi possível ler, e o motivo está em avisos.
  atos: Campos<keyof typeof ATOS.colunas>[] | null;
  avisos: string[];
};

// A mensagem nunca inclui dados da empresa, porque pode ir para os logs.
export class ErroJucema extends Error {}

const limpar = (texto: string) => texto.replace(/\s+/g, " ").trim();

// Seletor por atributo, porque os ids do JSF têm dois-pontos.
const porId = (id: string) => `[id="${id}"]`;

// Lê pares rótulo/valor pelo rótulo, porque os ids j_idt podem mudar.
function lerCampos<K extends string>(
  $: cheerio.CheerioAPI,
  dentroDe: string,
  campos: Record<K, string>,
): Campos<K> {
  const valores = new Map<string, string>();
  $(dentroDe)
    .find("label")
    .each((_, rotulo) => {
      const celula = $(rotulo).parent().clone();
      celula.children("label").remove();
      const nome = limpar($(rotulo).text()).replace(/:$/, "");
      if (!valores.has(nome)) valores.set(nome, limpar(celula.text()));
    });
  return Object.fromEntries(
    Object.entries<string>(campos).map(([chave, rotulo]) => [
      chave,
      valores.get(rotulo) || null,
    ]),
  ) as Campos<K>;
}

function lerLinhas<K extends string>(
  $: cheerio.CheerioAPI,
  posicoes: [K, number][],
): Campos<K>[] {
  return $("tr[data-ri]")
    .toArray()
    .map((linha) => {
      const celulas = $(linha).children("td");
      return Object.fromEntries(
        posicoes.map(([chave, posicao]) => {
          if (posicao >= celulas.length) {
            throw new ErroJucema("linha da tabela em formato inesperado");
          }
          return [chave, limpar(celulas.eq(posicao).text()) || null];
        }),
      ) as Campos<K>;
    });
}

// Sessão JSF: cookie JSESSIONID mais o campo javax.faces.ViewState.
class Portal {
  private tempoMaximoMs = TEMPO_MAXIMO_MS;
  private cookie: string;
  private viewState: string;

  private constructor(cookie: string, viewState: string) {
    this.cookie = cookie;
    this.viewState = viewState;
  }

  static async abrir(): Promise<Portal> {
    const resposta = await requisitar(TEMPO_MAXIMO_MS);
    const cookie = resposta.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    const $ = cheerio.load(await resposta.text());
    const viewState = $('input[name="javax.faces.ViewState"]').attr("value");
    if (!viewState) {
      throw new ErroJucema("a página inicial veio em formato inesperado");
    }
    return new Portal(cookie, viewState);
  }

  // Repete a requisição AJAX do PrimeFaces e devolve o HTML da parte pedida.
  private async ajax(
    formulario: string,
    origem: string,
    executar: string,
    atualizar: string,
    parte: string,
    extras: Record<string, string>,
  ): Promise<string> {
    const resposta = await requisitar(this.tempoMaximoMs, {
      method: "POST",
      headers: {
        Cookie: this.cookie,
        "Faces-Request": "partial/ajax",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: new URLSearchParams({
        "javax.faces.partial.ajax": "true",
        "javax.faces.source": origem,
        "javax.faces.partial.execute": executar,
        "javax.faces.partial.render": atualizar,
        [formulario]: formulario,
        "javax.faces.ViewState": this.viewState,
        ...extras,
      }),
    });
    const $ = cheerio.load(await resposta.text(), { xml: true });
    if ($("partial-response").length === 0 || $("error").length > 0) {
      throw new ErroJucema("o portal devolveu um erro ou formato inesperado");
    }
    const novo = $('update[id*="javax.faces.ViewState"]').text();
    if (novo) this.viewState = novo;
    return $(`update${porId(parte)}`).text();
  }

  // Abre o detalhe da empresa com o CNPJ exato, ou devolve null.
  async buscar(cnpj: string): Promise<string | null> {
    const botao = "frmConsulta:btnBuscar";
    const busca = { "frmConsulta:nome": cnpj };
    const $ = cheerio.load(
      await this.ajax(
        "frmConsulta",
        botao,
        "@all",
        "frmConsulta frmConsulta:messages",
        "frmConsulta",
        { [botao]: botao, ...busca },
      ),
    );
    const corpo = $(porId("frmConsulta:dtPessoasJuridicas_data"));
    if (corpo.length === 0) {
      throw new ErroJucema("a lista de empresas não veio na resposta");
    }
    const linha = corpo
      .find("tr[data-ri]")
      .filter((_, tr) =>
        $(tr)
          .find("td")
          .toArray()
          .some((td) => limparCnpj($(td).text()) === cnpj),
      )
      .first();
    if (linha.length === 0) {
      if (corpo.find(".ui-datatable-empty-message").length > 0) return null;
      throw new ErroJucema("a busca não trouxe o CNPJ exato");
    }
    const visualizar = linha.find('button[id$=":btnVisualizar"]').attr("id");
    if (!visualizar) {
      throw new ErroJucema("o botão de visualizar não foi encontrado");
    }
    return this.ajax(
      "frmConsulta",
      visualizar,
      visualizar,
      "frmVisualizar frmConsulta:messages",
      "frmVisualizar",
      { [visualizar]: visualizar, ...busca },
    );
  }

  // Carrega uma aba, que só vem sob demanda, com todas as páginas.
  async lerTabela<K extends string>(
    { aba, indice, colunas }: Tabela<K>,
    tempoMaximoMs = TEMPO_MAXIMO_MS,
  ) {
    this.tempoMaximoMs = tempoMaximoMs;
    const $ = cheerio.load(
      await this.ajax("frmVisualizar", ABAS, ABAS, ABAS, ABAS, {
        [`${ABAS}_contentLoad`]: "true",
        [`${ABAS}_newTab`]: `${ABAS}:${aba}`,
        [`${ABAS}_tabindex`]: indice,
        [`${ABAS}_activeIndex`]: indice,
      }),
    );
    const idCorpo = $('tbody[id$="_data"]').attr("id");
    const contagem = /Foram encontrados (\d+) registro/.exec($.text());
    if (!idCorpo || !contagem) {
      throw new ErroJucema("a tabela não veio na resposta");
    }
    const titulos = $("th")
      .toArray()
      .map((th) => limpar($(th).text()));
    const posicoes = Object.entries<string>(colunas).map(
      ([chave, titulo]): [K, number] => [chave as K, titulos.indexOf(titulo)],
    );
    if (posicoes.some(([, posicao]) => posicao < 0)) {
      throw new ErroJucema("as colunas da tabela mudaram");
    }

    const total = Number(contagem[1]);
    const linhas = lerLinhas($, posicoes);
    const porPagina = linhas.length;
    const tabela = idCorpo.replace(/_data$/, "");
    for (let i = 0; i < MAX_PAGINAS; i++) {
      if (linhas.length === 0 || linhas.length >= total) break;
      const html = await this.ajax(
        "frmVisualizar",
        tabela,
        tabela,
        tabela,
        tabela,
        {
          [tabela]: tabela,
          [`${tabela}_pagination`]: "true",
          [`${tabela}_first`]: String(linhas.length),
          [`${tabela}_rows`]: String(porPagina),
          [`${tabela}_skipChildren`]: "true",
          [`${tabela}_encodeFeature`]: "true",
          [`${ABAS}_activeIndex`]: indice,
        },
      );
      // A resposta traz só as linhas (<tr>), sem a tabela em volta.
      const pagina = cheerio.load(`<table><tbody>${html}</tbody></table>`);
      const novas = lerLinhas(pagina, posicoes);
      if (novas.length === 0) break;
      linhas.push(...novas);
    }
    return { linhas, total };
  }
}

async function requisitar(
  tempoMaximoMs: number,
  opcoes?: RequestInit,
): Promise<Response> {
  const resposta = await fetch(URL_CONSULTA, {
    ...opcoes,
    cache: "no-store",
    signal: AbortSignal.timeout(tempoMaximoMs),
  });
  if (!resposta.ok) throw new ErroJucema("o portal devolveu um erro");
  return resposta;
}

export function motivoDaFalha(erro: unknown): string {
  if (erro instanceof ErroJucema) return erro.message;
  if (erro instanceof DOMException && erro.name === "TimeoutError") {
    return "tempo esgotado";
  }
  return "falha de conexão";
}

// Abre o detalhe da empresa e confere o CNPJ. null: não está na JUCEMA.
async function abrirEmpresa(cnpj: string) {
  const portal = await Portal.abrir();
  const detalhe = await portal.buscar(cnpj);
  if (detalhe === null) return null;
  const $ = cheerio.load(detalhe);
  const empresa = lerCampos($, "body", CAMPOS_EMPRESA);
  if (limparCnpj(empresa.cnpj ?? "") !== cnpj) {
    throw new ErroJucema("o detalhe aberto não é o da empresa consultada");
  }
  return { portal, $, empresa };
}

async function lerComAviso<K extends string>(
  portal: Portal,
  tabela: Tabela<K>,
  avisos: string[],
  tempoMaximoMs?: number,
) {
  try {
    const { linhas, total } = await portal.lerTabela(tabela, tempoMaximoMs);
    if (linhas.length !== total) {
      avisos.push(
        `${tabela.nome}: ${linhas.length} de ${total} registros lidos.`,
      );
    }
    return linhas;
  } catch (erro) {
    avisos.push(`${tabela.nome} não disponíveis: ${motivoDaFalha(erro)}.`);
    return null;
  }
}

// Tudo menos os atos, que são lentos e vêm de consultarAtos.
// Devolve null quando a empresa não está na JUCEMA.
export async function consultarJucema(
  cnpj: string,
): Promise<ResultadoJucema | null> {
  const aberta = await abrirEmpresa(cnpj);
  if (aberta === null) return null;
  const { portal, $, empresa } = aberta;
  const avisos: string[] = [];
  const avisarVazios = (grupo: string, campos: object, nomes: object) => {
    for (const [chave, rotulo] of Object.entries(nomes)) {
      if ((campos as Campos<string>)[chave] === null) {
        avisos.push(
          `${grupo}: ${rotulo} não disponível (veio vazio do portal).`,
        );
      }
    }
  };
  avisarVazios("Empresa", empresa, CAMPOS_EMPRESA);

  const ultimoArquivamento =
    $("fieldset").length > 0
      ? lerCampos($, "fieldset", CAMPOS_ARQUIVAMENTO)
      : null;
  if (ultimoArquivamento) {
    avisarVazios(
      "Último arquivamento",
      ultimoArquivamento,
      CAMPOS_ARQUIVAMENTO,
    );
  } else {
    avisos.push("Último arquivamento não disponível: o quadro não veio.");
  }

  // Uma aba de cada vez: todas usam a mesma sessão do portal.
  const atividades = await lerComAviso(portal, ATIVIDADES, avisos);
  const filiais = await lerComAviso(portal, FILIAIS, avisos);

  return {
    fonte: "JUCEMA",
    consultadoEm: new Date().toISOString(),
    empresa,
    ultimoArquivamento,
    atividades,
    filiais,
    avisos,
  };
}

// Histórico de atos, numa consulta própria por ser lento.
// Devolve null quando a empresa não está na JUCEMA.
export async function consultarAtos(cnpj: string): Promise<AtosJucema | null> {
  const aberta = await abrirEmpresa(cnpj);
  if (aberta === null) return null;
  const avisos: string[] = [];
  const atos = await lerComAviso(
    aberta.portal,
    ATOS,
    avisos,
    TEMPO_MAXIMO_ATOS_MS,
  );
  return {
    fonte: "JUCEMA",
    consultadoEm: new Date().toISOString(),
    atos,
    avisos,
  };
}
