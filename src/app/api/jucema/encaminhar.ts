import { responderConsulta } from "../../../lib/consulta.ts";

// Mais que os 30 s que a ponte espera pelos atos.
const TEMPO_MAXIMO_PONTE_MS = 40_000;

export type Ponte = { url: string; chave: string };

// A JUCEMA não aceita conexões da Vercel. Com a ponte configurada, a consulta
// vai para o Cloud Run em São Paulo; sem ela (por exemplo, na máquina de quem
// desenvolve), o próprio Next.js consulta a JUCEMA.
export function ponteConfigurada(): Ponte | null {
  // trim: um espaço ou quebra de linha colado junto no painel da Vercel
  // invalidaria o endereço ou a chave.
  const url = process.env.JUCEMA_PONTE_URL?.trim();
  const chave = process.env.JUCEMA_PONTE_CHAVE?.trim();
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
      return erroDaPonte("chave recusada");
    }
    return new Response(await resposta.text(), {
      status: resposta.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (erro) {
    const tipo = tipoDaFalha(erro);
    console.error(`Ponte da JUCEMA: sem resposta (${tipo})`);
    return erroDaPonte(tipo);
  }
}

// Só o tipo da falha, para o log: nunca o endereço, a chave ou o CNPJ.
function tipoDaFalha(erro: unknown): string {
  if (!(erro instanceof Error)) return "desconhecida";
  const causa = (erro.cause as { code?: unknown } | undefined)?.code;
  return [erro.name, typeof causa === "string" ? causa : null]
    .filter(Boolean)
    .join(" ");
}

// detalhe: o tipo técnico da falha, para diagnóstico. Não traz dados.
function erroDaPonte(detalhe: string) {
  return Response.json(
    {
      erro: "A JUCEMA não pôde ser consultada: a ponte não respondeu.",
      detalhe,
    },
    { status: 502 },
  );
}
