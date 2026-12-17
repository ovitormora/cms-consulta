import { consultarAtos } from "@/lib/jucema";
import { responderConsulta } from "../consulta";

export const maxDuration = 60;

// Histórico de atos, separado do resto por ser lento.
export async function POST(request: Request) {
  return responderConsulta(request, consultarAtos);
}
