"use client";

import dynamic from "next/dynamic";
import { useState, type MouseEvent } from "react";

// Fica fora do carregamento da página. O download começa quando a pessoa passa
// o mouse ou foca o botão; no toque, começa ao encostar o dedo, antes do clique.
const carregarConfetti = () => import("react-confetti");
const Confetti = dynamic(carregarConfetti, { ssr: false });

type Explosao = {
  id: number;
  largura: number;
  altura: number;
  origem: { x: number; y: number; w: number; h: number };
};

export function BotaoCurtir() {
  const [curtido, setCurtido] = useState(false);
  const [explosao, setExplosao] = useState<Explosao | null>(null);

  function aoClicar(evento: MouseEvent<HTMLButtonElement>) {
    if (curtido) {
      setCurtido(false);
      return;
    }

    setCurtido(true);

    // Respeita quem pediu menos animações no sistema.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const botao = evento.currentTarget.getBoundingClientRect();
    setExplosao((anterior) => ({
      id: (anterior?.id ?? 0) + 1,
      largura: document.documentElement.clientWidth,
      altura: window.innerHeight,
      origem: { x: botao.x, y: botao.y, w: botao.width, h: botao.height },
    }));
  }

  return (
    <>
      <button
        type="button"
        aria-pressed={curtido}
        onMouseEnter={carregarConfetti}
        onFocus={carregarConfetti}
        onPointerDown={carregarConfetti}
        onClick={aoClicar}
        className="mt-6 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-foreground/20 px-5 py-2 text-sm font-medium transition hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 active:scale-95 aria-pressed:border-rose-500"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill={curtido ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth={2}
          strokeLinejoin="round"
          className="size-5 text-rose-500"
        >
          <path d="M12 21 3.8 12.8a5.4 5.4 0 0 1 7.6-7.6l.6.6.6-.6a5.4 5.4 0 0 1 7.6 7.6Z" />
        </svg>
        Curtir
      </button>

      {explosao && (
        <Confetti
          key={explosao.id}
          aria-hidden="true"
          width={explosao.largura}
          height={explosao.altura}
          confettiSource={explosao.origem}
          numberOfPieces={200}
          recycle={false}
          tweenDuration={800}
          initialVelocityX={10}
          initialVelocityY={18}
          onConfettiComplete={() => setExplosao(null)}
          style={{ position: "fixed", inset: 0, pointerEvents: "none" }}
        />
      )}
    </>
  );
}
