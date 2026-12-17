import { afterEach, expect, inject, test, vi } from "vitest";
import {
  chaveDeData,
  formatarCnpj,
  frase,
  nomeProprio,
} from "../src/app/formatar";
import { descreverOpcao } from "../src/app/opcao";
import { consultarSimples } from "../src/lib/brasilapi";

const HOJE = "2026-12-17";

afterEach(() => vi.unstubAllGlobals());

test("descreve a opção pelo Simples e pelo MEI", () => {
  const casos = [
    [
      { optante: true, desde: "2025-07-10", exclusao: null },
      "Simples",
      "Optante pelo Simples Nacional desde 10/07/2025.",
      "regular",
    ],
    [
      { optante: true, desde: "2025-07-10", exclusao: "2026-12-31" },
      "Simples",
      "Optante pelo Simples Nacional desde 10/07/2025, com exclusão prevista para 31/12/2026.",
      "atencao",
    ],
    [
      { optante: false, desde: "2017-01-01", exclusao: "2018-12-31" },
      "Simples",
      "Não optante pelo Simples Nacional. Foi optante de 01/01/2017 a 31/12/2018.",
      "neutro",
    ],
    [
      { optante: false, desde: null, exclusao: null },
      "MEI",
      "Não optante pelo MEI.",
      "neutro",
    ],
    [
      { optante: null, desde: null, exclusao: null },
      "MEI",
      "Opção pelo MEI não disponível: a BrasilAPI não informou.",
      "neutro",
    ],
  ] as const;
  for (const [opcao, regime, texto, tom] of casos) {
    expect(descreverOpcao(opcao, regime, HOJE)).toEqual({ texto, tom });
  }
});

test("formata CNPJ, frases do portal e datas", () => {
  expect(formatarCnpj("12ABC34501DE35")).toBe("12.ABC.345/01DE-35");
  expect(frase("DESENQUADRAMENTO DE MEI")).toBe("Desenquadramento de MEI");
  expect(nomeProprio("RUA DAS FLORES DE SÃO LUÍS")).toBe(
    "Rua das Flores de São Luís",
  );
  expect(frase("SOCIEDADE EMPRESÁRIA LIMITADA")).toBe(
    "Sociedade empresária limitada",
  );
  expect(chaveDeData("16/07/2026")).toBeGreaterThan(chaveDeData("25/08/2017"));
});

test("guarda da BrasilAPI só o Simples, o MEI, o nome e a UF", async () => {
  const simulado = vi.fn<typeof fetch>(async () =>
    Response.json({
      razao_social: "EXEMPLO LTDA",
      uf: "MA",
      qsa: [{ nome_socio: "PESSOA" }],
      opcao_pelo_simples: true,
      data_opcao_pelo_simples: "2025-07-10",
      data_exclusao_do_simples: null,
      opcao_pelo_mei: false,
      data_opcao_pelo_mei: null,
      data_exclusao_do_mei: null,
    }),
  );
  vi.stubGlobal("fetch", simulado);
  const resultado = await consultarSimples("12ABC34501DE35");

  // Sem um identificador próprio, a BrasilAPI responde 403.
  expect(simulado.mock.calls[0][1]?.headers).toEqual({
    "User-Agent": "cms-consulta",
  });
  expect(resultado).toMatchObject({
    fonte: "BrasilAPI",
    razaoSocial: "EXEMPLO LTDA",
    uf: "MA",
    simples: { optante: true, desde: "2025-07-10", exclusao: null },
    mei: { optante: false, desde: null, exclusao: null },
  });
  expect(JSON.stringify(resultado)).not.toContain("PESSOA");
});

test("a BrasilAPI sem o CNPJ devolve null", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({ message: "não encontrado" }, { status: 404 }),
  );
  expect(await consultarSimples("12ABC34501DE35")).toBeNull();
});

test("/api/simples recusa CNPJ inválido sem consultar a BrasilAPI", async () => {
  const resposta = await fetch(`${inject("urlBase")}/api/simples`, {
    method: "POST",
    body: JSON.stringify({ cnpj: "123" }),
  });
  expect(resposta.status).toBe(400);
});
