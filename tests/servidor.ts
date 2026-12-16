import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    urlBase: string;
  }
}

const TEMPO_PARA_SUBIR_MS = 30_000;
const TEMPO_PARA_DESLIGAR_MS = 5_000;

// Pede ao sistema uma porta livre, para não colidir com um `npm run dev` aberto.
async function portaLivre(): Promise<number> {
  const servidor = createServer().listen(0, "127.0.0.1");
  await once(servidor, "listening");
  const endereco = servidor.address();
  servidor.close();
  if (endereco === null || typeof endereco === "string") {
    throw new Error("Não foi possível obter uma porta livre.");
  }
  return endereco.port;
}

// Sobe o build de produção (`next start`), espera responder e, no fim dos
// testes, desliga o servidor. Exige um `next build` antes: veja `npm test`.
export default async function iniciarServidor(project: TestProject) {
  const porta = await portaLivre();
  const urlBase = `http://127.0.0.1:${porta}`;
  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");

  const processo = spawn(
    process.execPath,
    [next, "start", "--port", String(porta), "--hostname", "127.0.0.1"],
    {
      // Grupo de processos próprio, para desligar também os filhos.
      detached: true,
      stdio: ["ignore", "ignore", "pipe"],
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    },
  );
  let erros = "";
  processo.stderr.on("data", (parte) => (erros += parte));
  const encerrado = once(processo, "exit");

  async function desligar() {
    if (processo.exitCode !== null || processo.signalCode !== null) return;
    process.kill(-processo.pid!, "SIGTERM");
    const prazo = setTimeout(
      () => process.kill(-processo.pid!, "SIGKILL"),
      TEMPO_PARA_DESLIGAR_MS,
    );
    await encerrado;
    clearTimeout(prazo);
  }

  try {
    await esperarResponder(
      urlBase,
      () => processo.exitCode !== null,
      () => erros,
    );
  } catch (erro) {
    await desligar();
    throw erro;
  }

  project.provide("urlBase", urlBase);
  return desligar;
}

async function esperarResponder(
  urlBase: string,
  saiu: () => boolean,
  erros: () => string,
) {
  const limite = Date.now() + TEMPO_PARA_SUBIR_MS;
  while (Date.now() < limite) {
    if (saiu()) {
      throw new Error(
        `O servidor encerrou antes de responder. Rode \`npm run build\` antes.\n${erros()}`,
      );
    }
    try {
      await fetch(urlBase);
      return;
    } catch {
      await new Promise((ok) => setTimeout(ok, 200));
    }
  }
  throw new Error(
    `O servidor não respondeu em ${TEMPO_PARA_SUBIR_MS / 1000} s.`,
  );
}
