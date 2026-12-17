"use client";

import type { SimplesBrasilApi } from "@/lib/brasilapi";
import type { AtosJucema, ResultadoJucema } from "@/lib/jucema";
import { useState, type ReactNode } from "react";
import {
  chaveDeData,
  formatarCnpj,
  frase,
  hora,
  nomeProprio,
} from "./formatar";
import { descreverOpcao, type Tom } from "./opcao";

export type Estado<T> =
  | { fase: "carregando" }
  | { fase: "pronto"; dados: T }
  | { fase: "ausente"; mensagem: string }
  | { fase: "falhou"; mensagem: string };

const CONSULTA_DA_RECEITA =
  "https://consopt.www8.receita.fazenda.gov.br/consultaoptantes";

const COR_DO_TOM: Record<Tom, string> = {
  regular: "text-regular",
  atencao: "text-atencao",
  neutro: "text-tinta",
};

function NaoDisponivel({ motivo }: { motivo?: string }) {
  return (
    <span className="text-tinta-suave">
      não disponível{motivo ? `: ${motivo}` : ""}
    </span>
  );
}

const valor = (texto: string | null | undefined) =>
  texto ? texto : <NaoDisponivel />;

function Secao({
  id,
  titulo,
  fonte,
  children,
}: {
  id: string;
  titulo: string;
  fonte?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-12">
      <h2 id={id} className="text-secao font-bold">
        {titulo}
      </h2>
      <div className="mt-3">{children}</div>
      {fonte && <p className="mt-3 text-nota text-tinta-suave">{fonte}</p>}
    </section>
  );
}

const fonteJucema = (consultadoEm: string) =>
  `Fonte: JUCEMA, consultada às ${hora(consultadoEm)}.`;

export function Ficha({
  cnpj,
  empresa,
  atos,
  simples,
}: {
  cnpj: string;
  empresa: Estado<ResultadoJucema>;
  atos: Estado<AtosJucema>;
  simples: Estado<SimplesBrasilApi>;
}) {
  const dados = empresa.fase === "pronto" ? empresa.dados : null;
  const pelaBrasilApi =
    !dados && simples.fase === "pronto" ? simples.dados.razaoSocial : null;

  return (
    <article className="mt-12" aria-busy={empresa.fase === "carregando"}>
      <header className="border-t border-pauta pt-8">
        <p
          className={`text-nome font-bold text-balance ${dados || pelaBrasilApi ? "" : "text-tinta-suave"}`}
        >
          {dados?.empresa.nomeEmpresarial ??
            pelaBrasilApi ??
            (empresa.fase === "carregando"
              ? "Consultando a JUCEMA…"
              : "Nome não disponível")}
        </p>
        {pelaBrasilApi && (
          <p className="text-nota text-tinta-suave">Nome pela BrasilAPI.</p>
        )}
        <p className="mt-2 flex flex-wrap gap-x-6 text-tinta-suave">
          <span>CNPJ {formatarCnpj(cnpj)}</span>
          {dados?.empresa.nire && <span>NIRE {dados.empresa.nire}</span>}
        </p>
        <SituacaoNaJunta empresa={empresa} simples={simples} />
        <Simples cnpj={cnpj} simples={simples} />
      </header>

      {dados && dados.avisos.length > 0 && (
        <section aria-labelledby="avisos" className="mt-8 text-atencao">
          <h2 id="avisos" className="font-bold">
            O que a JUCEMA não informou
          </h2>
          <ul className="mt-1 list-disc pl-5">
            {dados.avisos.map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        </section>
      )}

      {dados && <Cadastro dados={dados} />}
      {empresa.fase !== "ausente" && <Historico atos={atos} />}
    </article>
  );
}

function SituacaoNaJunta({
  empresa,
  simples,
}: {
  empresa: Estado<ResultadoJucema>;
  simples: Estado<SimplesBrasilApi>;
}) {
  if (empresa.fase === "carregando") return null;
  if (empresa.fase === "pronto") {
    const situacao = empresa.dados.ultimoArquivamento?.situacao;
    if (!situacao) {
      return (
        <p className="mt-4">
          Situação na JUCEMA: <NaoDisponivel motivo="veio vazia do portal" />
        </p>
      );
    }
    const ativo = /\bATIVO\b/i.test(situacao);
    return (
      <p
        className={`mt-4 font-bold ${ativo ? "text-regular" : "text-atencao"}`}
      >
        {frase(situacao)} na JUCEMA
      </p>
    );
  }
  if (empresa.fase === "ausente") {
    const uf = simples.fase === "pronto" ? simples.dados.uf : null;
    return (
      <p className="mt-4 max-w-[60ch] text-atencao">
        A JUCEMA não tem registro deste CNPJ.
        {uf && uf !== "MA"
          ? ` Pela BrasilAPI, a sede fica em ${uf}, e a JUCEMA só registra empresas do Maranhão.`
          : ""}
      </p>
    );
  }
  return (
    <p className="mt-4 max-w-[60ch] text-atencao">
      {empresa.mensagem} Consulte de novo em instantes.
    </p>
  );
}

function Simples({
  cnpj,
  simples,
}: {
  cnpj: string;
  simples: Estado<SimplesBrasilApi>;
}) {
  const [copiado, setCopiado] = useState<string | null>(null);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(cnpj);
      setCopiado(
        "CNPJ copiado. Cole na página da Receita e faça a verificação.",
      );
    } catch {
      setCopiado(`Copie o CNPJ ${cnpj} e cole na página da Receita.`);
    }
  }

  let linhas: ReactNode;
  if (simples.fase === "carregando") {
    linhas = (
      <p className="text-tinta-suave">Consultando o Simples Nacional…</p>
    );
  } else if (simples.fase === "pronto") {
    // Data local de hoje, AAAA-MM-DD, para comparar com a exclusão.
    const hoje = new Date().toLocaleDateString("sv-SE");
    linhas = (["Simples", "MEI"] as const).map((regime) => {
      const { texto, tom } = descreverOpcao(
        regime === "Simples" ? simples.dados.simples : simples.dados.mei,
        regime,
        hoje,
      );
      return (
        <p key={regime} className={COR_DO_TOM[tom]}>
          {texto}
        </p>
      );
    });
  } else {
    linhas = (
      <p className="text-atencao">
        {simples.fase === "ausente"
          ? "A BrasilAPI não encontrou este CNPJ."
          : simples.mensagem}{" "}
        Confirme na Receita.
      </p>
    );
  }

  return (
    <div className="mt-4 max-w-[60ch]">
      {linhas}
      {simples.fase === "pronto" && (
        <p className="mt-1 text-nota text-tinta-suave">
          Fonte: BrasilAPI, consultada às {hora(simples.dados.consultadoEm)}.
          Pode estar desatualizada em relação à Receita.
        </p>
      )}
      <a
        href={CONSULTA_DA_RECEITA}
        target="_blank"
        rel="noopener noreferrer"
        onClick={copiar}
        className="mt-3 inline-flex min-h-11 items-center rounded-sm border border-carimbo px-4 font-bold text-carimbo hover:bg-carimbo/10"
      >
        Confirmar na Receita
      </a>
      <p aria-live="polite" className="mt-1 text-nota text-tinta-suave">
        {copiado}
      </p>
    </div>
  );
}

function Cadastro({ dados }: { dados: ResultadoJucema }) {
  const { empresa, ultimoArquivamento: arquivamento } = dados;
  const partes = [empresa.logradouro, empresa.bairro, empresa.municipio]
    .filter((parte): parte is string => Boolean(parte))
    .map(nomeProprio);
  const endereco =
    partes.length > 0 || empresa.cep ? (
      <>
        {partes.join(", ")}
        {empresa.cep && (
          <>
            {partes.length > 0 && ", "}
            <span className="whitespace-nowrap">CEP {empresa.cep}</span>
          </>
        )}
      </>
    ) : null;
  const linhas: [string, ReactNode][] = [
    [
      "Natureza jurídica",
      valor(empresa.naturezaJuridica && frase(empresa.naturezaJuridica)),
    ],
    ["Porte", valor(empresa.porte)],
    ["Capital social", valor(empresa.capitalSocial)],
    ["Capital integralizado", valor(empresa.capitalIntegralizado)],
    ["Ato constitutivo", valor(empresa.dataAtoConstitutivo)],
    ["Início da atividade", valor(empresa.inicioAtividade)],
    ["Endereço", endereco ?? <NaoDisponivel />],
    [
      "Último arquivamento",
      arquivamento ? (
        <>
          {valor(arquivamento.data)}, nº {valor(arquivamento.numero)}:{" "}
          {valor(arquivamento.descricao && frase(arquivamento.descricao))}
        </>
      ) : (
        <NaoDisponivel />
      ),
    ],
  ];
  const fonte = fonteJucema(dados.consultadoEm);

  return (
    <>
      <Secao id="empresa" titulo="Empresa" fonte={fonte}>
        <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[minmax(0,12rem)_1fr]">
          {linhas.map(([rotulo, conteudo]) => (
            <div key={rotulo} className="contents">
              <dt className="text-tinta-suave">{rotulo}</dt>
              <dd className="max-sm:-mt-3">{conteudo}</dd>
            </div>
          ))}
        </dl>
      </Secao>

      <Secao id="atividades" titulo="Atividades" fonte={fonte}>
        {dados.atividades === null ? (
          <NaoDisponivel motivo="veja o que a JUCEMA não informou, acima" />
        ) : dados.atividades.length === 0 ? (
          <p>Nenhuma atividade registrada.</p>
        ) : (
          <ul className="max-w-[70ch] space-y-2">
            {[...dados.atividades]
              .sort((a, b) =>
                a.tipo === "Principal" ? -1 : b.tipo === "Principal" ? 1 : 0,
              )
              .map((atividade, i) => (
                <li
                  key={`${atividade.codigo}-${i}`}
                  className={atividade.tipo === "Principal" ? "font-bold" : ""}
                >
                  {atividade.tipo === "Principal" && "Principal: "}
                  {valor(atividade.nome && frase(atividade.nome))}{" "}
                  <span className="whitespace-nowrap font-normal text-tinta-suave">
                    {atividade.codigo}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </Secao>

      <Secao id="filiais" titulo="Filiais" fonte={fonte}>
        {dados.filiais === null ? (
          <NaoDisponivel motivo="veja o que a JUCEMA não informou, acima" />
        ) : dados.filiais.length === 0 ? (
          <p>Nenhuma filial registrada.</p>
        ) : (
          <ul className="space-y-1">
            {dados.filiais.map((filial, i) => (
              <li key={`${filial.nire}-${i}`}>
                {filial.cnpj ? `CNPJ ${filial.cnpj}` : "CNPJ não informado"}
                <span className="text-tinta-suave">
                  {filial.nire ? `, NIRE ${filial.nire}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </>
  );
}

function Historico({ atos }: { atos: Estado<AtosJucema> }) {
  let conteudo: ReactNode;
  if (atos.fase === "carregando") {
    conteudo = (
      <p className="text-tinta-suave">
        Buscando os atos na JUCEMA. Pode levar até 30 segundos.
      </p>
    );
  } else if (atos.fase !== "pronto") {
    conteudo = <p className="text-atencao">{atos.mensagem}</p>;
  } else if (atos.dados.atos === null) {
    conteudo = <p className="text-atencao">{atos.dados.avisos.join(" ")}</p>;
  } else if (atos.dados.atos.length === 0) {
    conteudo = <p>Nenhum ato registrado.</p>;
  } else {
    // Do mais recente para o mais antigo. O portal não mantém a ordem dos
    // atos de mesma data, então a tela fixa uma.
    const ordenados = [...atos.dados.atos].sort(
      (a, b) =>
        chaveDeData(b.data) - chaveDeData(a.data) ||
        (a.ato ?? "").localeCompare(b.ato ?? ""),
    );
    const porAno = new Map<string, typeof ordenados>();
    for (const ato of ordenados) {
      const ano = ato.data?.slice(-4) ?? "Sem data";
      porAno.set(ano, [...(porAno.get(ano) ?? []), ato]);
    }
    conteudo = (
      <ol className="chegar">
        {[...porAno].map(([ano, doAno]) => (
          <li
            key={ano}
            className="grid grid-cols-[3.5rem_1fr] gap-x-4 sm:grid-cols-[4.5rem_1fr]"
          >
            <p className="pt-1 font-bold text-carimbo">{ano}</p>
            <ol className="border-l-2 border-carimbo pb-4 pl-4">
              {doAno.map((ato, i) => (
                <li key={`${ato.numero}-${ato.ato}-${i}`} className="py-1">
                  <span className="mr-3 text-tinta-suave">
                    {ato.data?.slice(0, 5) ?? "sem data"}
                  </span>
                  {valor(ato.ato && frase(ato.ato))}
                  <span className="block text-nota text-tinta-suave">
                    nº {valor(ato.numero)}
                  </span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <Secao
      id="atos"
      titulo="Histórico de atos"
      fonte={
        atos.fase === "pronto"
          ? fonteJucema(atos.dados.consultadoEm)
          : undefined
      }
    >
      <div aria-live="polite" aria-busy={atos.fase === "carregando"}>
        {conteudo}
      </div>
    </Secao>
  );
}
