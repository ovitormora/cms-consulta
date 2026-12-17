export function limparCnpj(texto: string): string {
  return texto.toUpperCase().replace(/[^0-9A-Z]/g, "");
}

// Vale para o CNPJ numérico e o alfanumérico: cada caractere vale o seu código
// ASCII menos 48.
export function cnpjValido(cnpj: string): boolean {
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj) || new Set(cnpj).size === 1) {
    return false;
  }
  return [12, 13].every((tamanho) => {
    const soma = [...cnpj.slice(0, tamanho)]
      .reverse()
      .reduce(
        (s, letra, i) => s + (letra.charCodeAt(0) - 48) * (2 + (i % 8)),
        0,
      );
    const resto = soma % 11;
    return Number(cnpj[tamanho]) === (resto < 2 ? 0 : 11 - resto);
  });
}
