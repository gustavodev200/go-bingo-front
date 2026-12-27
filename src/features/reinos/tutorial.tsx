'use client';

import { useState } from 'react';
import type { ReinosSnapshot } from '@/contracts';
import { sfx } from './audio';
import { useReinos } from './store';
import { Btn, Portrait } from './ui';

interface Step {
  done: boolean;
  text: string;
  action?: [string, () => void];
}

/** Guia inicial: cada passo se cumpre pelo que o servidor registrou, então sobrevive a recarregar a página. */
export function Tutorial({ snap }: { snap: ReinosSnapshot }) {
  const [welcomed, setWelcomed] = useState(false);
  const { act, open } = useReinos.getState();
  const s = snap.state.stats;
  const started = welcomed || (s.collected ?? 0) > 0;
  const steps: Step[] = [
    { done: started, text: 'Bem-vindo à clareira! Sou a Capitã Capivara. Você governa este reino: vamos erguer a vila, juntar um bando e invadir os vizinhos.', action: ['Vamos lá', () => setWelcomed(true)] },
    { done: (s.collected ?? 0) > 0, text: 'As formigas já trabalharam. Toque no balão sobre o Garimpo de Âmbar para recolher.' },
    { done: (s.hedges ?? 0) > 0 || (s.built ?? 0) > 0, text: 'Agora proteja a Árvore-Mãe. Em Construir → Cerca, plante uma cerca viva.', action: ['Construir', () => open('build')] },
    { done: (s.trained ?? 0) > 0, text: 'Dez quatis já estão no acampamento. Treine mais alguns para encher as vagas.', action: ['Exército', () => open('army')] },
    { done: (s.attacks ?? 0) > 0, text: 'Hora da primeira invasão! Toque em Invadir, espie a vila e solte os guerreiros fora da área vermelha.' },
  ];
  const index = steps.findIndex((x) => !x.done);
  const step = steps[index];
  const finish = async () => {
    if (await act('tutorial_done', {})) sfx('win');
  };
  return (
    <section aria-label="Guia inicial" className="pointer-events-none absolute inset-x-2 bottom-28 z-10 mx-auto max-w-md">
      <div className="pointer-events-auto flex items-center gap-3 rounded-[28px_8px_28px_8px] border-2 border-[#8a5a34] bg-[#fbf3dc] p-3 text-[#33261a] shadow-xl">
        <Portrait unit="capivara" size={64} />
        <div className="flex-1" aria-live="polite">
          <p className="text-sm">{step ? step.text : 'Você está pronto para reinar! Leve 50 cristais. O livro amarelo ali em cima guarda o manual completo.'}</p>
          <div className="mt-2 flex items-center gap-2">
            {step?.action && <Btn onClick={step.action[1]}>{step.action[0]}</Btn>}
            {!step && <Btn onClick={() => void finish()}>Receber 50 cristais</Btn>}
            {step && (
              <button type="button" onClick={() => void finish()} className="min-h-11 px-2 text-xs font-semibold text-[#6b563d] underline">
                Pular guia
              </button>
            )}
            {step && <span className="ml-auto text-xs font-bold text-[#7a6446]">{index + 1}/{steps.length}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}
