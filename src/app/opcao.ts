import type { Opcao } from "@/lib/brasilapi";
import { dataBr } from "./formatar";

export type Tom = "regular" | "atencao" | "neutro";

// Descreve a opção pelo Simples ou pelo MEI numa frase. hoje: AAAA-MM-DD.
export function descreverOpcao(
  opcao: Opcao,
  regime: "Simples" | "MEI",
  hoje: string,
): { texto: string; tom: Tom } {
  const { optante, desde, exclusao } = opcao;
  const nome = regime === "Simples" ? "pelo Simples Nacional" : "pelo MEI";
  if (optante === null) {
    return {
      texto: `Opção ${nome} não disponível: a BrasilAPI não informou.`,
      tom: "neutro",
    };
  }
  const inicio = desde ? ` desde ${dataBr(desde)}` : "";
  if (optante && exclusao && exclusao >= hoje) {
    return {
      texto: `Optante ${nome}${inicio}, com exclusão prevista para ${dataBr(exclusao)}.`,
      tom: "atencao",
    };
  }
  if (optante && exclusao) {
    return {
      texto: `Optante ${nome}${inicio}, mas com exclusão em ${dataBr(exclusao)}. Confirme na Receita.`,
      tom: "atencao",
    };
  }
  if (optante) return { texto: `Optante ${nome}${inicio}.`, tom: "regular" };
  if (desde && exclusao) {
    return {
      texto: `Não optante ${nome}. Foi optante de ${dataBr(desde)} a ${dataBr(exclusao)}.`,
      tom: "neutro",
    };
  }
  return { texto: `Não optante ${nome}.`, tom: "neutro" };
}
