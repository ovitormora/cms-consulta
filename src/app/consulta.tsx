"use client";

import type { SimplesBrasilApi } from "@/lib/brasilapi";
import { cnpjValido, limparCnpj } from "@/lib/cnpj";
import type { AtosJucema, ResultadoJucema } from "@/lib/jucema";
import { useRef, useState, type FormEvent } from "react";
import { Ficha, type Estado } from "./ficha";

type Consultado = {
  cnpj: string;
  empresa: Estado<ResultadoJucema>;
  atos: Estado<AtosJucema>;
  simples: Estado<SimplesBrasilApi>;
};

async function buscar<T>(
  rota: string,
  cnpj: string,
  sinal: AbortSignal,
): Promise<Estado<T>> {
  try {
    const resposta = await fetch(rota, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cnpj }),
      signal: sinal,
    });
    const corpo: unknown = await resposta.json().catch(() => null);
    if (resposta.ok && corpo) return { fase: "pronto", dados: corpo as T };
    const mensagem =
      corpo && typeof corpo === "object" && "erro" in corpo
        ? String(corpo.erro)
        : "A consulta falhou. Tente de novo.";
    return resposta.status === 404
      ? { fase: "ausente", mensagem }
      : { fase: "falhou", mensagem };
  } catch {
    return {
      fase: "falhou",
      mensagem: "Sem resposta do servidor. Confira a internet e tente de novo.",
    };
  }
}

export function Consulta() {
  const [digitado, setDigitado] = useState("");
  const [erroCampo, setErroCampo] = useState<string | null>(null);
  const [consultado, setConsultado] = useState<Consultado | null>(null);
  const controle = useRef<AbortController | null>(null);

  function consultar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const cnpj = limparCnpj(digitado);
    if (!cnpjValido(cnpj)) {
      setErroCampo(
        "CNPJ inválido. Confira os 14 números e letras: os dois últimos são sempre números.",
      );
      return;
    }
    setErroCampo(null);

    // Uma consulta nova cancela a anterior, para respostas atrasadas não
    // misturarem duas empresas na tela.
    controle.current?.abort();
    const atual = new AbortController();
    controle.current = atual;
    setConsultado({
      cnpj,
      empresa: { fase: "carregando" },
      atos: { fase: "carregando" },
      simples: { fase: "carregando" },
    });

    const guardar = (parte: Partial<Consultado>) => {
      if (!atual.signal.aborted) {
        setConsultado((antes) => (antes ? { ...antes, ...parte } : antes));
      }
    };
    // As três ao mesmo tempo. Cada seção aparece quando a sua chega; os atos
    // são os mais lentos.
    void buscar<ResultadoJucema>("/api/jucema", cnpj, atual.signal).then(
      (empresa) => guardar({ empresa }),
    );
    void buscar<AtosJucema>("/api/jucema/atos", cnpj, atual.signal).then(
      (atos) => guardar({ atos }),
    );
    void buscar<SimplesBrasilApi>("/api/simples", cnpj, atual.signal).then(
      (simples) => guardar({ simples }),
    );
  }

  return (
    <>
      <header>
        <h1 className="text-corpo font-bold text-carimbo">CMS Consulta</h1>
        <form onSubmit={consultar} noValidate className="mt-6">
          <label htmlFor="cnpj" className="block font-bold">
            CNPJ da empresa
          </label>
          <p id="cnpj-ajuda" className="text-nota text-tinta-suave">
            Com ou sem pontuação. Aceita o CNPJ com letras.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <input
              id="cnpj"
              name="cnpj"
              value={digitado}
              onChange={(evento) => setDigitado(evento.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={24}
              aria-invalid={erroCampo !== null}
              aria-describedby={
                erroCampo ? "cnpj-ajuda cnpj-erro" : "cnpj-ajuda"
              }
              className="min-h-12 w-full max-w-[22rem] rounded-sm border border-pauta bg-white/60 px-3 text-secao tracking-wide uppercase placeholder:text-tinta-suave/60 aria-invalid:border-atencao dark:bg-black/20"
              placeholder="00.000.000/0000-00"
            />
            <button
              type="submit"
              className="min-h-12 cursor-pointer rounded-sm bg-carimbo px-6 font-bold text-papel active:translate-y-px"
            >
              Consultar
            </button>
          </div>
          {erroCampo && (
            <p id="cnpj-erro" role="alert" className="mt-2 text-atencao">
              {erroCampo}
            </p>
          )}
        </form>
      </header>

      {consultado ? (
        <Ficha {...consultado} />
      ) : (
        <p className="mt-12 max-w-[60ch] text-tinta-suave">
          Digite o CNPJ para ver o registro da empresa na JUCEMA e a situação no
          Simples Nacional.
        </p>
      )}
    </>
  );
}
