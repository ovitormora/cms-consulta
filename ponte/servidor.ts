// Ponte da JUCEMA no Cloud Run, em São Paulo. A JUCEMA não aceita conexões da
// Vercel, então o site repassa as consultas para cá. O Node roda este arquivo
// direto, sem build: veja ponte/Dockerfile.
import { createHash, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { responderConsulta } from "../src/lib/consulta.ts";
import { consultarAtos, consultarJucema } from "../src/lib/jucema.ts";

const TAMANHO_MAXIMO_CORPO = 1_000; // bytes; o corpo é só {"cnpj": "..."}

const CONSULTAS: Record<string, (cnpj: string) => Promise<object | null>> = {
  "/jucema": consultarJucema,
  "/jucema/atos": consultarAtos,
};

const chave = process.env.JUCEMA_PONTE_CHAVE ?? "";
if (chave.length < 32) {
  console.error("Defina JUCEMA_PONTE_CHAVE com pelo menos 32 caracteres.");
  process.exit(1);
}

const resumo = (texto: string) => createHash("sha256").update(texto).digest();
const resumoDaChave = resumo(chave);

function autorizado(cabecalho: string | undefined): boolean {
  const recebida = cabecalho?.match(/^Bearer (.+)$/)?.[1] ?? "";
  return timingSafeEqual(resumo(recebida), resumoDaChave);
}

const servidor = createServer(async (pedido, resposta) => {
  const responder = (status: number, corpo: unknown) => {
    resposta.writeHead(status, { "Content-Type": "application/json" });
    resposta.end(JSON.stringify(corpo));
  };

  try {
    const consultar = CONSULTAS[pedido.url ?? ""];
    if (!consultar) return responder(404, { erro: "Endereço não encontrado." });
    if (pedido.method !== "POST") {
      return responder(405, { erro: "Use POST." });
    }
    if (!autorizado(pedido.headers.authorization)) {
      return responder(401, { erro: "Não autorizado." });
    }

    let corpo = "";
    for await (const parte of pedido) {
      corpo += parte;
      if (corpo.length > TAMANHO_MAXIMO_CORPO) {
        return responder(413, { erro: "Requisição grande demais." });
      }
    }

    const final = await responderConsulta(
      new Request("http://ponte/", { method: "POST", body: corpo }),
      consultar,
    );
    resposta.writeHead(final.status, { "Content-Type": "application/json" });
    resposta.end(await final.text());
  } catch {
    console.error("Ponte da JUCEMA: falha inesperada");
    if (!resposta.headersSent) responder(500, { erro: "Falha na ponte." });
  }
});

servidor.listen(Number(process.env.PORT ?? 8080));
