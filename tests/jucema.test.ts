import { afterEach, expect, inject, test, vi } from "vitest";
import { cnpjValido, limparCnpj } from "../src/lib/cnpj";
import { consultarAtos, consultarJucema } from "../src/lib/jucema";

// Empresa fictícia, no formato das respostas do portal.
const CNPJ = "12ABC34501DE35";
const ABAS = "frmVisualizar:tabViewSolucaoMunicipio";

const parcial = (id: string, html: string) =>
  `<?xml version='1.0' encoding='UTF-8'?><partial-response><changes><update id="${id}"><![CDATA[${html}]]></update><update id="j_id1:javax.faces.ViewState:0"><![CDATA[2:2]]></update></changes></partial-response>`;
const campo = (rotulo: string, valor: string) =>
  `<div><label>${rotulo}:</label><br />${valor}</div>`;
const linhas = (registros: string[][], inicio = 0) =>
  registros
    .map(
      (r, i) =>
        `<tr data-ri="${inicio + i}">${r.map((c) => `<td>${c}</td>`).join("")}</tr>`,
    )
    .join("");
const tabela = (titulos: string[], registros: string[][], total: number) =>
  `<table><thead><tr>${titulos.map((t) => `<th>${t}</th>`).join("")}</tr></thead><tbody id="${ABAS}:tabela_data">${linhas(registros)}</tbody></table>Foram encontrados ${total} registro(s).`;

function simularPortal({ encontrada = true, atosComErro = true } = {}) {
  vi.stubGlobal("fetch", async (_url: string, opcoes?: RequestInit) => {
    if (!opcoes?.body) {
      return new Response(
        '<input name="javax.faces.ViewState" value="1:1" />',
        { headers: { "Set-Cookie": "JSESSIONID=abc; path=/" } },
      );
    }
    const dados = opcoes.body as URLSearchParams;
    const origem = dados.get("javax.faces.source")!;
    const aba = dados.get(`${ABAS}_newTab`);
    if (origem === "frmConsulta:btnBuscar") {
      const corpo = encontrada
        ? '<tr data-ri="0"><td>EXEMPLO LTDA</td><td>12.ABC.345/01DE-35</td><td><button id="frmConsulta:dtPessoasJuridicas:0:btnVisualizar"></button></td></tr>'
        : '<tr class="ui-datatable-empty-message"><td>Nenhum</td></tr>';
      return new Response(
        parcial(
          "frmConsulta",
          `<table><tbody id="frmConsulta:dtPessoasJuridicas_data">${corpo}</tbody></table>`,
        ),
      );
    }
    if (origem.endsWith(":btnVisualizar")) {
      return new Response(
        parcial(
          "frmVisualizar",
          campo("Nome Empresarial", "EXEMPLO LTDA") +
            campo("CNPJ", "12.ABC.345/01DE-35") +
            `<fieldset>${campo("Data", "01/02/2026")}${campo("Descrição", "")}</fieldset>`,
        ),
      );
    }
    if (aba?.endsWith(":atividadeEconomica")) {
      return new Response(
        parcial(
          ABAS,
          tabela(["Tipo", "Nome", "Código"], [["Principal", "A", "1"]], 2),
        ),
      );
    }
    if (dados.get(`${ABAS}:tabela_first`) === "1") {
      return new Response(
        parcial(`${ABAS}:tabela`, linhas([["Secundária", "B", "2"]], 1)),
      );
    }
    if (aba?.endsWith(":filiais")) {
      return new Response(
        parcial(ABAS, tabela(["Nome", "NIRE", "CNPJ"], [], 0)),
      );
    }
    if (aba?.endsWith(":historicoAtos") && !atosComErro) {
      return new Response(
        parcial(
          ABAS,
          tabela(
            ["Número", "Data", "Ato"],
            [["123", "01/02/2026", "CONTRATO"]],
            1,
          ),
        ),
      );
    }
    return new Response("", { status: 502 });
  });
}

afterEach(() => vi.unstubAllGlobals());

test("valida CNPJ numérico e alfanumérico, com ou sem pontuação", () => {
  expect(cnpjValido(limparCnpj("00.000.000/0001-91"))).toBe(true);
  expect(cnpjValido(limparCnpj("12.abc.345/01de-35"))).toBe(true);
  expect(cnpjValido("12ABC34501DE36")).toBe(false);
  expect(cnpjValido("00000000000000")).toBe(false);
  expect(cnpjValido("123")).toBe(false);
});

test("lê a empresa, todas as páginas e avisa o que faltou", async () => {
  simularPortal();
  const resultado = await consultarJucema(CNPJ);

  expect(resultado?.empresa.nomeEmpresarial).toBe("EXEMPLO LTDA");
  expect(resultado?.ultimoArquivamento?.data).toBe("01/02/2026");
  expect(resultado?.atividades).toEqual([
    { tipo: "Principal", nome: "A", codigo: "1" },
    { tipo: "Secundária", nome: "B", codigo: "2" },
  ]);
  expect(resultado?.filiais).toEqual([]);
  expect(resultado).not.toHaveProperty("atos");
  expect(resultado?.avisos).toContain(
    "Último arquivamento: Descrição não disponível (veio vazio do portal).",
  );
});

test("lê o histórico de atos numa consulta própria", async () => {
  simularPortal({ atosComErro: false });
  const resultado = await consultarAtos(CNPJ);

  expect(resultado?.atos).toEqual([
    { numero: "123", data: "01/02/2026", ato: "CONTRATO" },
  ]);
  expect(resultado?.avisos).toEqual([]);
});

test("avisa quando os atos não puderam ser lidos", async () => {
  simularPortal();
  const resultado = await consultarAtos(CNPJ);

  expect(resultado?.atos).toBeNull();
  expect(resultado?.avisos).toEqual([
    "Atos não disponíveis: o portal devolveu um erro.",
  ]);
});

test("devolve null quando a empresa não está na JUCEMA", async () => {
  simularPortal({ encontrada: false });
  expect(await consultarJucema(CNPJ)).toBeNull();
  expect(await consultarAtos(CNPJ)).toBeNull();
});

test.each(["/api/jucema", "/api/jucema/atos"])(
  "%s recusa CNPJ inválido sem consultar a JUCEMA",
  async (rota) => {
    const resposta = await fetch(`${inject("urlBase")}${rota}`, {
      method: "POST",
      body: JSON.stringify({ cnpj: "123" }),
    });
    expect(resposta.status).toBe(400);
  },
);
