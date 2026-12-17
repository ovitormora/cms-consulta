// Opção pelo Simples Nacional e pelo MEI, pela BrasilAPI. Use só no servidor.
// A BrasilAPI repete dados da Receita e pode estar desatualizada: a tela
// mostra a fonte e oferece a confirmação na consulta oficial.
import { ErroDeFonte } from "./erros.ts";

const TEMPO_MAXIMO_MS = 15_000;

// optante null: a BrasilAPI não informou.
export type Opcao = {
  optante: boolean | null;
  desde: string | null; // AAAA-MM-DD
  exclusao: string | null; // AAAA-MM-DD; pode ser uma data futura
};

export type SimplesBrasilApi = {
  fonte: "BrasilAPI";
  consultadoEm: string;
  razaoSocial: string | null;
  uf: string | null;
  simples: Opcao;
  mei: Opcao;
};

const texto = (valor: unknown) =>
  typeof valor === "string" && valor.trim() ? valor.trim() : null;
const data = (valor: unknown) =>
  typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : null;
const simNao = (valor: unknown) => (typeof valor === "boolean" ? valor : null);

// Devolve null quando a BrasilAPI não conhece o CNPJ. Guarda só os campos que
// a tela usa: sócios e contatos são descartados aqui.
export async function consultarSimples(
  cnpj: string,
): Promise<SimplesBrasilApi | null> {
  const resposta = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
    // A BrasilAPI recusa (403) o identificador padrão do Node.
    headers: { "User-Agent": "cms-consulta" },
    cache: "no-store",
    signal: AbortSignal.timeout(TEMPO_MAXIMO_MS),
  });
  if (resposta.status === 404) return null;
  if (resposta.status === 400) {
    throw new ErroDeFonte("o CNPJ não foi aceito");
  }
  if (!resposta.ok) throw new ErroDeFonte(`erro ${resposta.status}`);

  const dados: unknown = await resposta.json().catch(() => null);
  if (!dados || typeof dados !== "object") {
    throw new ErroDeFonte("resposta em formato inesperado");
  }
  const campo = (nome: string) => (dados as Record<string, unknown>)[nome];
  return {
    fonte: "BrasilAPI",
    consultadoEm: new Date().toISOString(),
    razaoSocial: texto(campo("razao_social")),
    uf: texto(campo("uf")),
    simples: {
      optante: simNao(campo("opcao_pelo_simples")),
      desde: data(campo("data_opcao_pelo_simples")),
      exclusao: data(campo("data_exclusao_do_simples")),
    },
    mei: {
      optante: simNao(campo("opcao_pelo_mei")),
      desde: data(campo("data_opcao_pelo_mei")),
      exclusao: data(campo("data_exclusao_do_mei")),
    },
  };
}
