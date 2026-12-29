'use client';

import dynamic from 'next/dynamic';

/** O three.js só baixa quando a partida começa. */
export const MatchLazy = dynamic(() => import('./match-screen').then((m) => m.MatchScreen), {
  ssr: false,
  loading: () => (
    <div role="status" className="fixed inset-0 grid place-items-center bg-[#8fd0f5] text-lg font-bold text-slate-900">
      Montando os blocos…
    </div>
  ),
});
