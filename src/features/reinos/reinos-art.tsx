/** Ilustração do card: a clareira com a Árvore-Mãe, cerca viva e o bando chegando. Decorativa. */
export function ReinosArt() {
  const bush = (x: number, y: number) => (
    <g key={`${x},${y}`}>
      <circle cx={x} cy={y} r="7" fill="#3d8a3f" stroke="#1f3d22" strokeWidth="1.4" />
      <circle cx={x - 2} cy={y - 2.5} r="2.4" fill="#7cc266" />
    </g>
  );
  return (
    <div aria-hidden className="flex h-full items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_30%,#d9f2a0_0%,#5fa14a_50%,#1f4a2c_100%)]">
      <svg viewBox="0 0 200 110" className="w-[88%] max-w-80 transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none">
        <path d="M100 26 190 68 100 108 10 68Z" fill="#8cc663" stroke="#3f7a38" strokeWidth="2" />
        <path d="M100 34 172 68 100 101 28 68Z" fill="#a2d676" />
        {[0, 1, 2, 3, 4].map((i) => bush(48 + i * 11, 62 - i * 5))}
        {[0, 1, 2, 3, 4].map((i) => bush(152 - i * 11, 62 - i * 5))}
        <ellipse cx="100" cy="72" rx="26" ry="9" fill="rgb(30 50 20 / .3)" />
        <path d="M90 72c4-10 3-18 1-28h18c-2 10-3 18 1 28l6 3H84Z" fill="#8a5a34" stroke="#3a2415" strokeWidth="1.8" />
        <path d="M95 72v-8a5 5 0 0 1 10 0v8Z" fill="#33200f" />
        <g stroke="#1f3d22" strokeWidth="1.8">
          <circle cx="80" cy="34" r="16" fill="#3f8f45" />
          <circle cx="120" cy="34" r="16" fill="#3f8f45" />
          <circle cx="100" cy="24" r="20" fill="#58ad50" />
        </g>
        <circle cx="93" cy="16" r="5" fill="#9adb7c" />
        {[
          [84, 36],
          [112, 30],
          [102, 40],
        ].map(([x, y]) => (
          <path key={x} d={`M${x} ${y}l3 4-3 5-3-5Z`} fill="#ffb52e" stroke="#6d3a0c" strokeWidth="1" />
        ))}
        <g stroke="#33200f" strokeWidth="1.6" className="motion-safe:animate-pulse">
          <rect x="140" y="76" width="24" height="14" rx="7" fill="#a8703f" />
          <rect x="157" y="69" width="15" height="12" rx="5" fill="#b98049" />
          <circle cx="166" cy="73" r="1.2" fill="#1a0f06" />
          <path d="M160 69c1-5 8-5 10 0Z" fill="#e0632f" />
        </g>
        <g stroke="#33200f" strokeWidth="1.4">
          <circle cx="42" cy="82" r="7" fill="#8f5a38" />
          <path d="M36 77l1-5 4 3m6 2 0-5-4 3" fill="#8f5a38" />
          <path d="M47 83l6 1-6 2Z" fill="#5d3a22" />
        </g>
      </svg>
    </div>
  );
}
