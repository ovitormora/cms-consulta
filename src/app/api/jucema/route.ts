import { consultarJucema } from "@/lib/jucema";
import { responderConsulta } from "./consulta";

export const maxDuration = 60;

// Cadastro, último arquivamento, atividades e filiais. Os atos ficam em
// /api/jucema/atos, porque demoram mais.
export async function POST(request: Request) {
  return responderConsulta(request, consultarJucema);
}
