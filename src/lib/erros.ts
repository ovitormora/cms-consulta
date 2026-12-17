// Falha de leitura de uma fonte (JUCEMA ou BrasilAPI). A mensagem nunca inclui
// dados da empresa, porque pode ir para os logs.
export class ErroDeFonte extends Error {}

export function motivoDaFalha(erro: unknown): string {
  if (erro instanceof ErroDeFonte) return erro.message;
  if (erro instanceof DOMException && erro.name === "TimeoutError") {
    return "tempo esgotado";
  }
  return "falha de conexão";
}
