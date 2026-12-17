import { consultarSimples } from "@/lib/brasilapi";
import { responderConsulta } from "@/lib/consulta";

export const maxDuration = 30;

// Simples Nacional e MEI. A BrasilAPI aceita conexões da Vercel, então esta
// rota não passa pela ponte.
export async function POST(request: Request) {
  return responderConsulta(request, consultarSimples, "BrasilAPI");
}
