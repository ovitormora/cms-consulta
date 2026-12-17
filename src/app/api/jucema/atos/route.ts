import { consultarAtos } from "@/lib/jucema";
import { encaminharOuConsultar } from "../encaminhar";

export const maxDuration = 60;

// Histórico de atos, separado do resto por ser lento.
export async function POST(request: Request) {
  return encaminharOuConsultar(request, "/jucema/atos", consultarAtos);
}
