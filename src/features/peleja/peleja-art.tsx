'use client';

import { Logo, NightScene, Portrait } from './ui';

/** Ilustração do card no catálogo. Decorativa. */
export function PelejaArt() {
  return (
    <div aria-hidden className="relative flex h-full items-end justify-center overflow-hidden bg-[#17112a]">
      <NightScene className="absolute inset-0" />
      <Portrait id="arquimago" className="relative -mr-6 h-[82%] transition-transform duration-500 group-hover:-translate-y-1 group-hover:-rotate-3 motion-reduce:transition-none" />
      <Logo as="span" className="relative z-10 self-center text-3xl" />
      <Portrait id="cavaleiro" side={1} mirror className="relative -ml-6 h-[82%] transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-3 motion-reduce:transition-none" />
    </div>
  );
}
