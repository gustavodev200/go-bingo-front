import type { BrawlHeroId } from '@/contracts';
import { cn } from '@/lib/utils';

export const HERO_META: Record<
  BrawlHeroId,
  { accent: string; badgeClass: string; attackLabel: string; superLabel: string }
> = {
  titan: {
    accent: '#f59e0b',
    badgeClass: 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40',
    attackLabel: 'Golpe em cone',
    superLabel: 'Salto sísmico',
  },
  blaster: {
    accent: '#f97316',
    badgeClass: 'bg-orange-500/20 text-orange-200 ring-1 ring-orange-400/40',
    attackLabel: 'Leque de 5 tiros',
    superLabel: 'Super rajada',
  },
  spark: {
    accent: '#38bdf8',
    badgeClass: 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-300/40',
    attackLabel: 'Raio ricochete',
    superLabel: 'Torreta automática',
  },
  bard: {
    accent: '#2dd4bf',
    badgeClass: 'bg-teal-400/20 text-teal-200 ring-1 ring-teal-300/40',
    attackLabel: 'Onda sonora',
    superLabel: 'Cura em área',
  },
};

function TitanPortrait() {
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
      <defs>
        <radialGradient id="ab-titan-bg" cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="55%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>
        <linearGradient id="ab-titan-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="ab-titan-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="18" fill="url(#ab-titan-bg)" />
      {/* Halo de energia */}
      <circle cx="50" cy="48" r="34" fill="#f59e0b" opacity="0.12" />
      {/* Ombreiras douradas */}
      <path d="M12 72 Q14 48 30 50 L36 68 L22 86 Z" fill="url(#ab-titan-gold)" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
      <path d="M88 72 Q86 48 70 50 L64 68 L78 86 Z" fill="url(#ab-titan-gold)" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
      {/* Peitoral */}
      <path d="M26 60 L74 60 L78 96 L22 96 Z" fill="url(#ab-titan-steel)" stroke="#0f172a" strokeWidth="3" />
      <polygon points="50,65 59,74 50,83 41,74" fill="#38bdf8" stroke="#0f172a" strokeWidth="2.5" />
      <polygon points="50,68 55,74 50,80 45,74" fill="#e0f2fe" />
      {/* Manoplas */}
      <rect x="10" y="72" width="18" height="22" rx="6" fill="url(#ab-titan-gold)" stroke="#0f172a" strokeWidth="3" />
      <rect x="72" y="72" width="18" height="22" rx="6" fill="url(#ab-titan-gold)" stroke="#0f172a" strokeWidth="3" />
      <line x1="14" y1="80" x2="24" y2="80" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="76" y1="80" x2="86" y2="80" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
      {/* Capacete */}
      <path d="M30 52 Q30 24 50 22 Q70 24 70 52 L66 64 L34 64 Z" fill="url(#ab-titan-steel)" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
      {/* Crista dourada */}
      <path d="M44 16 L56 16 L54 34 L46 34 Z" fill="url(#ab-titan-gold)" stroke="#0f172a" strokeWidth="2.5" />
      {/* Viseira brilhante */}
      <rect x="34" y="38" width="32" height="12" rx="5" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
      <path d="M37 44 L48 44" stroke="#fbbf24" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M52 44 L63 44" stroke="#fbbf24" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M39 43 L45 43" stroke="#fef9c3" strokeWidth="2" strokeLinecap="round" />
      <path d="M55 43 L61 43" stroke="#fef9c3" strokeWidth="2" strokeLinecap="round" />
      {/* Queixo blindado */}
      <path d="M38 56 L62 56 L58 63 L42 63 Z" fill="url(#ab-titan-gold)" stroke="#0f172a" strokeWidth="2" />
    </svg>
  );
}

function BlasterPortrait() {
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
      <defs>
        <radialGradient id="ab-blaster-bg" cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#9a3412" />
          <stop offset="60%" stopColor="#450a0a" />
          <stop offset="100%" stopColor="#1f080a" />
        </radialGradient>
        <linearGradient id="ab-blaster-jacket" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="55%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="18" fill="url(#ab-blaster-bg)" />
      {/* Clarão de disparo ao fundo */}
      <polygon points="82,58 98,46 92,62 99,70 84,72 86,84 74,70" fill="#fbbf24" opacity="0.85" />
      <polygon points="84,60 93,53 89,64 93,69 82,68" fill="#fef9c3" />
      {/* Jaqueta */}
      <path d="M18 96 L22 64 Q36 56 50 58 Q64 56 76 64 L80 96 Z" fill="url(#ab-blaster-jacket)" stroke="#1c1917" strokeWidth="3" strokeLinejoin="round" />
      {/* Camisa interna */}
      <path d="M40 60 L60 60 L56 96 L44 96 Z" fill="#fef3c7" stroke="#1c1917" strokeWidth="2.5" />
      {/* Bandoleira */}
      <path d="M30 62 L66 92" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
      <rect x="38" y="69" width="6" height="8" rx="1" fill="#fbbf24" stroke="#1c1917" strokeWidth="1.5" transform="rotate(38 41 73)" />
      <rect x="48" y="77" width="6" height="8" rx="1" fill="#fbbf24" stroke="#1c1917" strokeWidth="1.5" transform="rotate(38 51 81)" />
      {/* Rosto */}
      <rect x="33" y="28" width="34" height="32" rx="12" fill="#fed7aa" stroke="#1c1917" strokeWidth="3" />
      {/* Cabelo espetado */}
      <path d="M28 34 L25 20 L38 24 L48 12 L58 24 L72 18 L70 36 Z" fill="#451a03" stroke="#1c1917" strokeWidth="3" strokeLinejoin="round" />
      {/* Faixa vermelha */}
      <path d="M30 33 Q50 29 70 33 L70 40 Q50 36 30 40 Z" fill="#ef4444" stroke="#1c1917" strokeWidth="2.5" />
      <path d="M68 35 L84 28 L80 39 L86 44 L69 40 Z" fill="#dc2626" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" />
      {/* Olhos determinados */}
      <circle cx="42" cy="46" r="3" fill="#1c1917" />
      <circle cx="58" cy="46" r="3" fill="#1c1917" />
      <path d="M37 41 L46 44" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M63 41 L54 44" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
      {/* Sorriso confiante */}
      <path d="M43 54 Q52 57 59 52" fill="none" stroke="#7c2d12" strokeWidth="2.5" strokeLinecap="round" />
      {/* Escopeta chunky */}
      <rect x="44" y="64" width="44" height="14" rx="4" fill="#334155" stroke="#0f172a" strokeWidth="3" />
      <rect x="52" y="61" width="22" height="6" rx="2" fill="#94a3b8" stroke="#0f172a" strokeWidth="2" />
      <rect x="78" y="62" width="12" height="18" rx="3" fill="#f97316" stroke="#0f172a" strokeWidth="2.5" />
      <rect x="40" y="71" width="14" height="10" rx="3" fill="#92400e" stroke="#0f172a" strokeWidth="2.5" />
    </svg>
  );
}

function SparkPortrait() {
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
      <defs>
        <radialGradient id="ab-spark-bg" cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#0369a1" />
          <stop offset="60%" stopColor="#0c4a6e" />
          <stop offset="100%" stopColor="#082f49" />
        </radialGradient>
        <linearGradient id="ab-spark-helmet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="18" fill="url(#ab-spark-bg)" />
      {/* Torreta fofa atrás */}
      <g transform="translate(60, 44)">
        <rect x="6" y="18" width="22" height="18" rx="6" fill="#0ea5e9" stroke="#0f172a" strokeWidth="2.5" />
        <rect x="11" y="12" width="12" height="8" rx="3" fill="#f97316" stroke="#0f172a" strokeWidth="2" />
        <rect x="24" y="17" width="11" height="7" rx="2.5" fill="#334155" stroke="#0f172a" strokeWidth="2" />
        <circle cx="17" cy="26" r="4" fill="#fef08a" stroke="#0f172a" strokeWidth="1.8" />
        <line x1="17" y1="6" x2="17" y2="12" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="17" cy="5" r="3" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
      </g>
      {/* Faísca decorativa */}
      <path d="M19 28 L22 35 L29 38 L22 41 L19 48 L16 41 L9 38 L16 35 Z" fill="#fef08a" opacity="0.9" />
      {/* Macacão azul */}
      <path d="M16 96 L20 66 Q38 58 58 66 L62 96 Z" fill="#2563eb" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
      <rect x="26" y="64" width="26" height="32" rx="4" fill="#38bdf8" stroke="#0f172a" strokeWidth="2.5" />
      {/* Botões dourados do macacão */}
      <circle cx="31" cy="70" r="3" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
      <circle cx="47" cy="70" r="3" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
      {/* Rosto alegre */}
      <rect x="22" y="30" width="34" height="32" rx="14" fill="#fde68a" stroke="#0f172a" strokeWidth="3" />
      {/* Cabelo ruivo nas laterais */}
      <path d="M18 42 Q15 56 24 60 L25 44 Z" fill="#ea580c" stroke="#0f172a" strokeWidth="2.5" />
      <path d="M60 42 Q63 56 54 60 L53 44 Z" fill="#ea580c" stroke="#0f172a" strokeWidth="2.5" />
      {/* Olhos */}
      <circle cx="32" cy="46" r="3.2" fill="#0f172a" />
      <circle cx="33" cy="45" r="1.2" fill="#ffffff" />
      <circle cx="46" cy="46" r="3.2" fill="#0f172a" />
      <circle cx="47" cy="45" r="1.2" fill="#ffffff" />
      {/* Bochechas e sorriso */}
      <circle cx="27" cy="51" r="2.6" fill="#fb7185" opacity="0.65" />
      <circle cx="51" cy="51" r="2.6" fill="#fb7185" opacity="0.65" />
      <path d="M33 53 Q39 59 45 53" fill="none" stroke="#92400e" strokeWidth="2.5" strokeLinecap="round" />
      {/* Capacete de engenheira */}
      <path d="M18 35 Q18 14 39 14 Q60 14 60 35 Z" fill="url(#ab-spark-helmet)" stroke="#0f172a" strokeWidth="3" />
      {/* Óculos dourados no capacete */}
      <rect x="22" y="23" width="16" height="12" rx="5" fill="#7dd3fc" stroke="#0f172a" strokeWidth="2.5" />
      <rect x="40" y="23" width="16" height="12" rx="5" fill="#7dd3fc" stroke="#0f172a" strokeWidth="2.5" />
      <line x1="38" y1="29" x2="40" y2="29" stroke="#0f172a" strokeWidth="3" />
      <line x1="25" y1="26" x2="31" y2="26" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
      <line x1="43" y1="26" x2="49" y2="26" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function BardPortrait() {
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
      <defs>
        <radialGradient id="ab-bard-bg" cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#0f766e" />
          <stop offset="60%" stopColor="#064e3b" />
          <stop offset="100%" stopColor="#022c22" />
        </radialGradient>
        <linearGradient id="ab-bard-cloak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="65%" stopColor="#ccfbf1" />
          <stop offset="100%" stopColor="#5eead4" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="18" fill="url(#ab-bard-bg)" />
      {/* Aura mística */}
      <circle cx="48" cy="46" r="32" fill="#2dd4bf" opacity="0.16" />
      {/* Cajado dourado */}
      <line x1="78" y1="18" x2="72" y2="96" stroke="#d97706" strokeWidth="5" strokeLinecap="round" />
      <line x1="78" y1="18" x2="72" y2="96" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="79" cy="19" r="9" fill="#042f2e" stroke="#f59e0b" strokeWidth="3" />
      <circle cx="79" cy="19" r="4.5" fill="#5eead4" />
      <circle cx="79" cy="19" r="2" fill="#ffffff" />
      {/* Nota musical flutuando */}
      <g transform="translate(11, 20)">
        <ellipse cx="7" cy="16" rx="4.5" ry="3.2" fill="#5eead4" transform="rotate(-20 7 16)" />
        <line x1="10.5" y1="15" x2="10.5" y2="3" stroke="#5eead4" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M10.5 3 Q18 5 16 11" fill="none" stroke="#99f6e4" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      {/* Manto */}
      <path d="M14 96 L22 58 Q46 50 70 58 L78 96 Z" fill="url(#ab-bard-cloak)" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
      {/* Estola verde-esmeralda */}
      <path d="M36 58 L46 72 L56 58 L62 96 L30 96 Z" fill="#0d9488" stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Broche dourado */}
      <circle cx="46" cy="64" r="5" fill="#fbbf24" stroke="#0f172a" strokeWidth="2" />
      {/* Capuz branco/turquesa */}
      <path d="M20 58 Q18 18 46 14 Q74 18 72 58 Q58 66 46 62 Q34 66 20 58 Z" fill="url(#ab-bard-cloak)" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
      {/* Sombra interna do capuz */}
      <path d="M28 52 Q28 27 46 25 Q64 27 64 52 Q54 58 46 56 Q38 58 28 52 Z" fill="#042f2e" stroke="#0f172a" strokeWidth="2" />
      {/* Olhos ciano brilhantes */}
      <ellipse cx="39" cy="42" rx="4.5" ry="3.2" fill="#2dd4bf" />
      <ellipse cx="53" cy="42" rx="4.5" ry="3.2" fill="#2dd4bf" />
      <ellipse cx="39" cy="42" rx="2.2" ry="1.6" fill="#ecfeff" />
      <ellipse cx="53" cy="42" rx="2.2" ry="1.6" fill="#ecfeff" />
      {/* Runa na testa do capuz */}
      <path d="M46 16 L49 21 L46 24 L43 21 Z" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.2" />
    </svg>
  );
}

const PORTRAITS: Record<BrawlHeroId, () => React.JSX.Element> = {
  titan: TitanPortrait,
  blaster: BlasterPortrait,
  spark: SparkPortrait,
  bard: BardPortrait,
};

/** Retrato SVG original do herói (sem Three.js). */
export function HeroAvatar({
  heroId,
  className,
}: {
  heroId: BrawlHeroId;
  className?: string;
}) {
  const Portrait = PORTRAITS[heroId];
  return (
    <span className={cn('block aspect-square overflow-hidden', className)}>
      <Portrait />
    </span>
  );
}

/** Miniatura decorativa do Arena Brawl para o catálogo de jogos. */
export function ArenaBrawlArt() {
  return (
    <div
      aria-hidden
      className="relative flex h-full items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_45%,#4c1d95_0%,#2e1065_55%,#140726_100%)]"
    >
      {/* Brilho da tempestade tóxica nas bordas */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,rgb(34_197_94/0.45),transparent_42%),radial-gradient(circle_at_100%_100%,rgb(74_222_128/0.4),transparent_45%),radial-gradient(circle_at_100%_0%,rgb(168_85_247/0.4),transparent_40%)]" />

      {/* Arena isométrica estilizada */}
      <div className="relative h-[86%] w-[86%] max-w-80 transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none">
        <svg viewBox="0 0 280 160" className="size-full drop-shadow-[0_12px_24px_rgb(0_0_0/0.65)]">
          <defs>
            <linearGradient id="ab-art-floor" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6d28d9" />
              <stop offset="50%" stopColor="#581c87" />
              <stop offset="100%" stopColor="#3b0764" />
            </linearGradient>
            <linearGradient id="ab-art-rim" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#4ade80" />
              <stop offset="50%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#4ade80" />
            </linearGradient>
          </defs>

          {/* Base da plataforma */}
          <polygon points="140,14 266,80 140,148 14,80" fill="#1e1b4b" stroke="url(#ab-art-rim)" strokeWidth="4" />
          <polygon points="140,18 258,80 140,142 22,80" fill="url(#ab-art-floor)" />

          {/* Grade sutil */}
          <g stroke="#f59e0b" strokeOpacity="0.22" strokeWidth="1">
            <line x1="81" y1="49" x2="199" y2="111" />
            <line x1="51" y1="64" x2="229" y2="96" />
            <line x1="110" y1="33" x2="170" y2="127" />
            <line x1="199" y1="49" x2="81" y2="111" />
            <line x1="170" y1="33" x2="110" y2="127" />
            <line x1="229" y1="64" x2="51" y2="96" />
          </g>

          {/* Arbustos verdes */}
          <g fill="#16a34a" stroke="#052e16" strokeWidth="1.5">
            <circle cx="96" cy="58" r="9" />
            <circle cx="107" cy="55" r="8" />
            <circle cx="104" cy="63" r="8" />
            <circle cx="176" cy="100" r="9" />
            <circle cx="187" cy="96" r="8" />
            <circle cx="183" cy="105" r="7" />
          </g>
          <g fill="#4ade80" opacity="0.65">
            <circle cx="94" cy="55" r="3.5" />
            <circle cx="106" cy="52" r="3" />
            <circle cx="174" cy="97" r="3.5" />
          </g>

          {/* Caixas de madeira */}
          <g transform="translate(132, 72)">
            <polygon points="0,0 12,-6 24,0 12,6" fill="#fbbf24" stroke="#451a03" strokeWidth="1.5" />
            <polygon points="0,0 12,6 12,18 0,12" fill="#d97706" stroke="#451a03" strokeWidth="1.5" />
            <polygon points="12,6 24,0 24,12 12,18" fill="#b45309" stroke="#451a03" strokeWidth="1.5" />
          </g>
          <g transform="translate(154, 62)">
            <polygon points="0,0 10,-5 20,0 10,5" fill="#fde047" stroke="#451a03" strokeWidth="1.5" />
            <polygon points="0,0 10,5 10,15 0,10" fill="#ca8a04" stroke="#451a03" strokeWidth="1.5" />
            <polygon points="10,5 20,0 20,10 10,15" fill="#a16207" stroke="#451a03" strokeWidth="1.5" />
          </g>

          {/* Projeteis dourados voando */}
          <line x1="112" y1="90" x2="152" y2="70" stroke="#fef08a" strokeWidth="3.5" strokeLinecap="round" opacity="0.9" />
          <circle cx="152" cy="70" r="4.5" fill="#fbbf24" />
          <line x1="116" y1="96" x2="146" y2="85" stroke="#fb923c" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />

          {/* Herói aliado (anel dourado) */}
          <g transform="translate(98, 92)">
            <ellipse cx="0" cy="8" rx="18" ry="10" fill="none" stroke="#facc15" strokeWidth="3.5" />
            <ellipse cx="0" cy="8" rx="14" ry="7" fill="#f59e0b" opacity="0.3" />
            <circle cx="0" cy="-6" r="12" fill="#38bdf8" stroke="#0f172a" strokeWidth="2.5" />
            <rect x="-8" y="-12" width="16" height="6" rx="2.5" fill="#0f172a" />
            <rect x="-6" y="-10" width="12" height="2.5" rx="1" fill="#fde047" />
          </g>

          {/* Rivais (anéis vermelhos) */}
          <g transform="translate(174, 52)">
            <ellipse cx="0" cy="7" rx="15" ry="8" fill="none" stroke="#f43f5e" strokeWidth="3" />
            <ellipse cx="0" cy="7" rx="11" ry="5.5" fill="#e11d48" opacity="0.3" />
            <circle cx="0" cy="-5" r="10" fill="#dc2626" stroke="#1f080a" strokeWidth="2" />
            <rect x="-6" y="-9" width="12" height="3.5" rx="1.5" fill="#fef08a" />
          </g>
          <g transform="translate(206, 78)">
            <ellipse cx="0" cy="7" rx="14" ry="7.5" fill="none" stroke="#f43f5e" strokeWidth="3" />
            <ellipse cx="0" cy="7" rx="10" ry="5" fill="#e11d48" opacity="0.3" />
            <circle cx="0" cy="-5" r="9.5" fill="#10b981" stroke="#052e16" strokeWidth="2" />
            <circle cx="-3" cy="-6" r="2" fill="#ecfeff" />
            <circle cx="3" cy="-6" r="2" fill="#ecfeff" />
          </g>
        </svg>
      </div>
    </div>
  );
}
