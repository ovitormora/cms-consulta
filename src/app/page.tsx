import { BotaoCurtir } from "./botao-curtir";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <section className="w-full max-w-xl text-center">
        <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-sm font-medium text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          <span
            aria-hidden="true"
            className="size-2 animate-pulse rounded-full bg-amber-500"
          />
          Em construção
        </p>

        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          CMS Consulta
        </h1>

        <p className="mt-4 text-lg text-foreground/70">
          Consultas rápidas de CNPJ para a equipe da CMS Consultoria
          Empresarial.
        </p>

        <p className="mt-8 text-sm text-foreground/50">
          Estamos preparando o site. Volte em breve.
        </p>

        <BotaoCurtir />
      </section>
    </main>
  );
}
