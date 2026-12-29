/** Ilustração do card: visão em primeira pessoa com dois bonecos de blocos. Decorativa. */
export function TijoladaArt() {
  const figure = (x: number, y: number, k: number, color: string, dark: string) => (
    <g transform={`translate(${x} ${y}) scale(${k})`} stroke="rgb(0 0 0 / .35)" strokeWidth="1">
      <rect x="-12" y="26" width="11" height="22" fill={dark} />
      <rect x="1" y="26" width="11" height="22" fill={dark} />
      <path d="M-11 2h22l4 24h-30z" fill={color} />
      <rect x="-5" y="-22" width="10" height="5" rx="1" fill="#f7cf3d" />
      <rect x="-10" y="-18" width="20" height="19" rx="4" fill="#f7cf3d" />
      <circle cx="-4" cy="-10" r="1.7" fill="#1d1a16" stroke="none" />
      <circle cx="4" cy="-10" r="1.7" fill="#1d1a16" stroke="none" />
      <path d="M-5-5q5 4 10 0" fill="none" stroke="#1d1a16" strokeWidth="1.5" />
      <path d="M-17 6l8-2 6 12-5 4zM17 6l-8-2-8 12 5 4z" fill={color} />
      <path d="M-12 14h26v5h-14v5h-5v-5h-7z" fill="#23272e" />
    </g>
  );
  const studs = (x: number, y: number, n: number, fill: string) => Array.from({ length: n }, (_, i) => <rect key={i} x={x + i * 13} y={y - 4} width="8" height="4" fill={fill} stroke="rgb(0 0 0 / .25)" strokeWidth="0.8" />);
  return (
    <div aria-hidden className="h-full overflow-hidden bg-[#8fd0f5]">
      <svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMid slice" className="size-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none">
        <path d="M0 62h200v48H0z" fill="#d9b77e" />
        <g stroke="rgb(0 0 0 / .25)" strokeWidth="0.8">
          <path d="M0 22h46v46H0z" fill="#d63a2f" />
          <path d="M0 34h46M0 46h46M0 58h46M23 22v12M10 34v12M34 34v12M23 46v12" fill="none" />
          <path d="M150 28h50v40h-50z" fill="#2468c9" />
          <path d="M150 38h50M150 48h50M150 58h50M175 28v10M163 38v10M188 38v10M175 48v10" fill="none" />
          <path d="M78 50h40v18H78z" fill="#f5c22b" />
          <path d="M78 59h40M98 50v9M88 59v9M108 59v9" fill="none" />
        </g>
        {studs(3, 22, 3, '#d63a2f')}
        {studs(155, 28, 4, '#2468c9')}
        {studs(82, 50, 3, '#f5c22b')}
        {figure(66, 46, 0.62, '#e5483c', '#7d1f18')}
        {figure(133, 42, 0.8, '#3b82f6', '#1b3d80')}
        <path d="M97 84l33-34" stroke="#ffe9a0" strokeWidth="1.6" strokeDasharray="9 7" />
        <g fill="none" stroke="#1b7a37" strokeWidth="1.8">
          <path d="M100 47v-6M100 61v6M93 54h-6M107 54h6" />
        </g>
        <g stroke="rgb(0 0 0 / .4)" strokeWidth="1">
          <path d="M96 86l6-5 34 26-5 7-26-12z" fill="#5b6470" />
          <path d="M108 90l10 7-5 16h-10z" fill="#ef7f24" />
          <path d="M120 98l16-3 26 20h-40z" fill="#f7cf3d" />
          <path d="M136 95l16-3 34 23h-28z" fill="#e5483c" />
        </g>
      </svg>
    </div>
  );
}
