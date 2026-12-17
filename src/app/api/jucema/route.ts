import { consultarJucema } from "@/lib/jucema";
import { encaminharOuConsultar } from "./encaminhar";

export const maxDuration = 60;

// Cadastro, último arquivamento, atividades e filiais. Os atos ficam em
// /api/jucema/atos, porque demoram mais.
export async function POST(request: Request) {
  return encaminharOuConsultar(request, "/jucema", consultarJucema);
}
