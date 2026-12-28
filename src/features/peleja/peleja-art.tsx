'use client';

import { Portrait, Slab } from './ui';

/** Ilustração do card no catálogo. Decorativa. */
export function PelejaArt() {
  return (
    <div aria-hidden className="relative flex h-full items-center justify-center overflow-hidden bg-[repeating-conic-gradient(from_0deg_at_50%_60%,#f2b632_0_12deg,#e6a01f_12deg_24deg)]">
      <Portrait id="curupira" className="h-[78%] transition-transform duration-500 group-hover:-rotate-6 motion-reduce:transition-none" />
      <Slab as="span" className="z-10 -mx-3 text-4xl text-[#c62f22] [text-shadow:0_3px_0_#1d1411,2px_0_0_#f7e9c9,-2px_0_0_#f7e9c9,0_-2px_0_#f7e9c9]">
        Peleja
      </Slab>
      <Portrait id="saci" side={1} className="h-[78%] transition-transform duration-500 group-hover:rotate-6 motion-reduce:transition-none" />
    </div>
  );
}
