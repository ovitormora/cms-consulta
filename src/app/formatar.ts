// Formatação dos dados para a tela. Não altera o conteúdo, só a forma.

export function formatarCnpj(cnpj: string): string {
  return cnpj.length === 14
    ? `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`
    : cnpj;
}

// AAAA-MM-DD (BrasilAPI) para DD/MM/AAAA.
export function dataBr(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

// Hora local de um instante ISO, como "14:32".
export function hora(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const SIGLAS = /\b(mei|me|epp|eireli|ltda|cnpj|nire|cnae|s\/a)\b/g;

// O portal escreve tudo em maiúsculas. Na tela, só a primeira letra fica
// maiúscula, mais as siglas.
export function frase(texto: string): string {
  const minusculo = texto.toLocaleLowerCase("pt-BR");
  const comSiglas = minusculo.replace(SIGLAS, (sigla) =>
    sigla.toLocaleUpperCase("pt-BR"),
  );
  return comSiglas.charAt(0).toLocaleUpperCase("pt-BR") + comSiglas.slice(1);
}

const MINUSCULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

// Nomes próprios, como logradouro, bairro e município: cada palavra com
// inicial maiúscula, menos as preposições.
export function nomeProprio(texto: string): string {
  return texto
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((palavra, i) =>
      i > 0 && MINUSCULAS.has(palavra)
        ? palavra
        : palavra.charAt(0).toLocaleUpperCase("pt-BR") + palavra.slice(1),
    )
    .join(" ");
}

// DD/MM/AAAA para um número que ordena por data.
export function chaveDeData(data: string | null): number {
  const [dia, mes, ano] = (data ?? "").split("/");
  return Number(`${ano ?? 0}${mes ?? 0}${dia ?? 0}`) || 0;
}
