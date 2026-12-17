import { expect, inject, test } from "vitest";

const urlBase = inject("urlBase");

test("a página inicial é a consulta de CNPJ", async () => {
  const resposta = await fetch(`${urlBase}/`);

  expect(resposta.status).toBe(200);
  const html = await resposta.text();
  expect(html).toContain("CNPJ da empresa");
  expect(html).toContain("Consultar");
});

test("um endereço que não existe responde 404", async () => {
  const resposta = await fetch(`${urlBase}/pagina-que-nao-existe`);

  expect(resposta.status).toBe(404);
});
