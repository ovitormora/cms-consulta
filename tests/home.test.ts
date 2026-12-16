import { expect, inject, test } from "vitest";

const urlBase = inject("urlBase");

test("a página inicial responde 200 e mostra o aviso de construção", async () => {
  const resposta = await fetch(`${urlBase}/`);

  expect(resposta.status).toBe(200);
  expect(await resposta.text()).toContain(
    "Estamos preparando o site. Volte em breve.",
  );
});

test("um endereço que não existe responde 404", async () => {
  const resposta = await fetch(`${urlBase}/pagina-que-nao-existe`);

  expect(resposta.status).toBe(404);
});
