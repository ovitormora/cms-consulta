import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { encaminharOuConsultar } from "../src/app/api/jucema/encaminhar";

const CHAVE = "chave-de-teste-com-mais-de-32-caracteres";
let ponte: ChildProcess;
let urlPonte = "";

async function portaLivre(): Promise<number> {
  const livre = createServer().listen(0, "127.0.0.1");
  await once(livre, "listening");
  const porta = (livre.address() as { port: number }).port;
  livre.close();
  return porta;
}

beforeAll(async () => {
  const porta = await portaLivre();

  ponte = spawn(process.execPath, ["ponte/servidor.ts"], {
    env: { ...process.env, PORT: String(porta), JUCEMA_PONTE_CHAVE: CHAVE },
    stdio: "ignore",
  });
  urlPonte = `http://127.0.0.1:${porta}`;
  for (let i = 0; i < 50; i++) {
    if (await fetch(urlPonte).catch(() => null)) return;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error("A ponte não subiu.");
});

afterAll(() => {
  ponte.kill();
});

const pedir = (caminho: string, chave?: string, cnpj = "123") =>
  fetch(`${urlPonte}${caminho}`, {
    method: "POST",
    headers: chave ? { Authorization: `Bearer ${chave}` } : {},
    body: JSON.stringify({ cnpj }),
  });

test("a ponte recusa pedidos sem a chave certa", async () => {
  expect((await pedir("/jucema")).status).toBe(401);
  expect((await pedir("/jucema", "chave-errada")).status).toBe(401);
});

test("a ponte valida o CNPJ antes de consultar a JUCEMA", async () => {
  for (const caminho of ["/jucema", "/jucema/atos"]) {
    const resposta = await pedir(caminho, CHAVE);
    expect(resposta.status).toBe(400);
    expect(await resposta.json()).toEqual({
      erro: "CNPJ inválido. Confira os números e letras digitados.",
    });
  }
});

test("a ponte só atende os endereços da JUCEMA, por POST", async () => {
  expect((await pedir("/outro", CHAVE)).status).toBe(404);
  expect((await fetch(`${urlPonte}/jucema`)).status).toBe(405);
});

test("o site repassa a consulta à ponte, com a chave", async () => {
  const consultar = vi.fn();
  const resposta = await encaminharOuConsultar(
    new Request("http://site/api/jucema", {
      method: "POST",
      body: JSON.stringify({ cnpj: "123" }),
    }),
    "/jucema",
    consultar,
    { url: urlPonte, chave: CHAVE },
  );
  expect(resposta.status).toBe(400);
  expect(consultar).not.toHaveBeenCalled();
});

test("o site avisa quando a ponte recusa a chave ou não responde", async () => {
  for (const [ponteErrada, detalhe] of [
    [{ url: urlPonte, chave: "chave-errada" }, "chave recusada"],
    [
      { url: `http://127.0.0.1:${await portaLivre()}`, chave: CHAVE },
      "TypeError ECONNREFUSED",
    ],
  ] as const) {
    const resposta = await encaminharOuConsultar(
      new Request("http://site/api/jucema", { method: "POST", body: "{}" }),
      "/jucema",
      vi.fn(),
      ponteErrada,
    );
    expect(resposta.status).toBe(502);
    expect(await resposta.json()).toEqual({
      erro: "A JUCEMA não pôde ser consultada: a ponte não respondeu.",
      detalhe,
    });
  }
});
