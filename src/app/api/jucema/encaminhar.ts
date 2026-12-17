import { responderConsulta } from "../../../lib/consulta.ts";

// Mais que os 30 s que a ponte espera pelos atos.
const TEMPO_MAXIMO_PONTE_MS = 40_000;

export type Ponte = { url: string; chave: string };

// A JUCEMA não aceita conexões da Vercel. Com a ponte configurada, a consulta
// vai para o Cloud Run em São Paulo; sem ela (por exemplo, na máquina de quem
// desenvolve), o próprio Next.js consulta a JUCEMA.
export function ponteConfigurada(): Ponte | null {
  const url = process.env.JUCEMA_PONTE_URL;
  const chave = process.env.JUCEMA_PONTE_CHAVE;
  return url && chave ? { url: url.replace(/\/$/, ""), chave } : null;
}

export async function encaminharOuConsultar(
  request: Request,
  caminho: "/jucema" | "/jucema/atos",
  consultar: (cnpj: string) => Promise<object | null>,
  ponte = ponteConfigurada(),
): Promise<Response> {
  if (!ponte) return responderConsulta(request, consultar);

  try {
    const resposta = await fetch(`${ponte.url}${caminho}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ponte.chave}`,
        "Content-Type": "application/json",
      },
      body: await request.text(),
      cache: "no-store",
      signal: AbortSignal.timeout(TEMPO_MAXIMO_PONTE_MS),
    });
    if (resposta.status === 401) {
      console.error("Ponte da JUCEMA: chave recusada");
      return erroDaPonte();
    }
    return new Response(await resposta.text(), {
      status: resposta.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    console.error("Ponte da JUCEMA: sem resposta");
    return erroDaPonte();
  }
}

function erroDaPonte() {
  return Response.json(
    { erro: "A JUCEMA não pôde ser consultada: a ponte não respondeu." },
    { status: 502 },
  );
}
