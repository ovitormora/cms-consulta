import { cnpjValido, limparCnpj } from "./cnpj.ts";
import { motivoDaFalha } from "./erros.ts";

// Valida o CNPJ do corpo da requisição, consulta e monta a resposta. O CNPJ
// vem no corpo, e não no endereço, para não aparecer nos logs de acesso.
// Usada pelas rotas do Next.js e pela ponte do Cloud Run.
export async function responderConsulta(
  request: Request,
  consultar: (cnpj: string) => Promise<object | null>,
  fonte = "JUCEMA",
): Promise<Response> {
  const corpo: unknown = await request.json().catch(() => null);
  const digitado =
    corpo && typeof corpo === "object" && "cnpj" in corpo ? corpo.cnpj : null;
  const cnpj = typeof digitado === "string" ? limparCnpj(digitado) : "";
  if (!cnpjValido(cnpj)) {
    return Response.json(
      { erro: "CNPJ inválido. Confira os números e letras digitados." },
      { status: 400 },
    );
  }

  try {
    const resultado = await consultar(cnpj);
    if (!resultado) {
      return Response.json(
        { erro: `Empresa não encontrada na ${fonte}.` },
        { status: 404 },
      );
    }
    return Response.json(resultado);
  } catch (erro) {
    const motivo = motivoDaFalha(erro);
    console.error(`${fonte}: ${motivo}`);
    return Response.json(
      { erro: `A ${fonte} não pôde ser consultada: ${motivo}.` },
      { status: 502 },
    );
  }
}
