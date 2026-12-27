'use client';

import dynamic from 'next/dynamic';

/** three.js only travels to who actually opens an island. */
export const MareScreenLazy = dynamic(() => import('./mare-screen'), {
  ssr: false,
  loading: () => <div role="status" aria-label="Carregando a ilha" className="fixed inset-0 bg-[#0a2429]" />,
});
