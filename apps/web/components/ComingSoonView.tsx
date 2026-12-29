'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  MARGARITA_COAST_PATH,
  MARGARITA_HUBS,
  MARGARITA_PRIMARY_ROADS,
  MARGARITA_SECONDARY_ROADS,
} from '@/lib/margarita-gis';

const VENEZUELA_CITIES = [
  'Caracas',
  'Isla de Margarita',
  'Aeropuerto Maiquetía',
  'Lechería',
  'Valencia',
  'El Tigre',
  'Maturín',
];

const MARGARITA_ROUTES: [number, number][] = [
  [0, 1], // Aeropuerto Santiago Mariño -> Porlamar
  [1, 2], // Porlamar -> Pampatar
  [2, 3], // Pampatar -> La Asunción
  [3, 5], // La Asunción -> Playa El Agua
  [5, 4], // Playa El Agua -> Juan Griego
  [4, 0], // Juan Griego -> Aeropuerto Santiago Mariño
];

function buildCurvedRoute(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { d: string; approxLength: number } {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const arcOffset = Math.min(52, Math.max(22, dist * 0.2));
  const nx = -dy / dist;
  const ny = dx / dist;
  const cx = mx + nx * arcOffset;
  const cy = my + ny * arcOffset;
  return {
    d: `M ${x1} ${y1} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2} ${y2}`,
    approxLength: dist * 1.18,
  };
}

export default function ComingSoonView() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStep((prev) => (prev + 1) % MARGARITA_ROUTES.length);
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const [fromIdx, toIdx] = MARGARITA_ROUTES[step];
  const fromHub = MARGARITA_HUBS[fromIdx];
  const toHub = MARGARITA_HUBS[toIdx];
  const activeRoute = buildCurvedRoute(
    fromHub.x,
    fromHub.y,
    toHub.x,
    toHub.y
  );
  const activeCityIndex = step % VENEZUELA_CITIES.length;

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#F8FAFC] text-[#0F1E36] flex flex-col justify-between select-none">
      {/* Detailed Monochrome GIS City Map (Isla de Margarita) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <svg
          viewBox="60 30 1080 840"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <defs>
            <filter id="kibo-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle GIS coordinate grid */}
          <g stroke="#E2E8F0" strokeOpacity="0.65" strokeWidth="0.75">
            {[150, 300, 450, 600, 750].map((y) => (
              <line key={`lat-${y}`} x1="0" y1={y} x2="1200" y2={y} />
            ))}
            {[200, 400, 600, 800, 1000].map((x) => (
              <line key={`lon-${x}`} x1={x} y1="0" x2={x} y2="900" />
            ))}
          </g>

          {/* Monochrome secondary & tertiary city streets */}
          <path
            d={MARGARITA_SECONDARY_ROADS}
            fill="none"
            stroke="#CBD5E1"
            strokeOpacity="0.65"
            strokeWidth="0.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Monochrome primary avenues & highways */}
          <path
            d={MARGARITA_PRIMARY_ROADS}
            fill="none"
            stroke="#94A3B8"
            strokeOpacity="0.75"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Monochrome coastline */}
          <path
            d={MARGARITA_COAST_PATH}
            fill="none"
            stroke="#64748B"
            strokeOpacity="0.6"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Margarita hubs */}
          {MARGARITA_HUBS.map((hub, idx) => {
            const isEndpoint = idx === fromIdx || idx === toIdx;
            return (
              <g key={hub.name}>
                <circle
                  cx={hub.x}
                  cy={hub.y}
                  r={isEndpoint ? 5.5 : 3}
                  fill={isEndpoint ? '#05D69E' : '#475569'}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <text
                  x={hub.x + 9}
                  y={hub.y + 4}
                  fontSize="11"
                  fontWeight={isEndpoint ? '700' : '600'}
                  fill={isEndpoint ? '#0F1E36' : '#64748B'}
                >
                  {hub.name}
                </text>
              </g>
            );
          })}

          {/* Animated Mint-Green Vehicle Route (#05D69E) */}
          <g key={step} filter="url(#kibo-glow)">
            {/* Origin pulse */}
            <circle cx={fromHub.x} cy={fromHub.y} r="5" fill="#05D69E">
              <animate
                attributeName="r"
                values="3;16;5"
                dur="2.4s"
                fill="freeze"
              />
              <animate
                attributeName="opacity"
                values="0;0.95;0.35;0"
                dur="9.8s"
                fill="freeze"
              />
            </circle>

            {/* Curved animated route connecting origin -> destination */}
            <path
              d={activeRoute.d}
              fill="none"
              stroke="#05D69E"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={activeRoute.approxLength}
              strokeDashoffset={activeRoute.approxLength}
            >
              <animate
                attributeName="stroke-dashoffset"
                values={`${activeRoute.approxLength};0;0`}
                keyTimes="0;0.55;1"
                dur="9.8s"
                fill="freeze"
              />
              <animate
                attributeName="opacity"
                values="0;1;1;0"
                keyTimes="0;0.08;0.82;1"
                dur="9.8s"
                fill="freeze"
              />
            </path>

            {/* Moving vehicle dot */}
            <circle r="5.5" fill="#05D69E" stroke="#FFFFFF" strokeWidth="1.8">
              <animateMotion dur="5.4s" fill="freeze" path={activeRoute.d} />
              <animate
                attributeName="opacity"
                values="0;1;1;0"
                keyTimes="0;0.08;0.85;1"
                dur="6.5s"
                fill="freeze"
              />
            </circle>

            {/* Destination arrival ring */}
            <circle
              cx={toHub.x}
              cy={toHub.y}
              r="5"
              fill="none"
              stroke="#05D69E"
              strokeWidth="2.4"
              opacity="0"
            >
              <animate
                attributeName="opacity"
                values="0;0;1;0"
                keyTimes="0;0.5;0.68;1"
                dur="9.8s"
                fill="freeze"
              />
              <animate
                attributeName="r"
                values="5;5;20;28"
                keyTimes="0;0.5;0.78;1"
                dur="9.8s"
                fill="freeze"
              />
            </circle>
          </g>
        </svg>
      </div>

      {/* Top subtle status bar */}
      <header className="relative z-10 w-full max-w-[1200px] mx-auto px-6 pt-5 flex items-center justify-between text-xs">
        <span className="font-mono tracking-wider uppercase px-3 py-1 rounded-full bg-white/90 border border-[#CBD5E1] text-[#0F1E36] font-semibold shadow-2xs">
          kibovenezuela.com
        </span>
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0F1E36] text-white font-semibold shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-[#05D69E] animate-pulse" />
          Próximamente en Venezuela
        </span>
      </header>

      {/* Centered Circular Navy KIBO Badge */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-6 text-center">
        <div className="rounded-full aspect-square w-[310px] sm:w-[390px] bg-[#0F1E36]/95 backdrop-blur-md border-2 border-[#05D69E]/35 p-8 sm:p-11 shadow-[0_28px_80px_-16px_rgba(15,30,54,0.5)] flex flex-col items-center justify-center">
          <Image
            src="/brand/kibo-logo-dark.svg"
            alt="KIBO"
            width={300}
            height={150}
            priority
            className="h-24 sm:h-32 w-auto mx-auto object-contain"
          />

          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#05D69E] text-[#0F1E36] px-4 py-1 text-[11px] font-extrabold tracking-widest uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0F1E36]" />
            Coming Soon
          </div>

          <p className="mt-3.5 text-xs sm:text-sm text-slate-300 leading-relaxed max-w-[230px] sm:max-w-[260px]">
            Alquiler de carros entre particulares en Venezuela, directo con sus dueños.
          </p>
        </div>
      </section>

      {/* Bottom 10-second Cities Ticker */}
      <footer className="relative z-10 w-full border-t border-[#CBD5E1]/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {VENEZUELA_CITIES.map((city, idx) => {
              const isActive = idx === activeCityIndex;
              return (
                <span
                  key={city}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all duration-500 ${
                    isActive
                      ? 'bg-[#0F1E36] text-white shadow-xs'
                      : 'text-[#64748B] bg-[#F1F5F9]'
                  }`}
                >
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#05D69E]" />
                  )}
                  {city}
                </span>
              );
            })}
          </div>
          <p className="text-xs font-medium text-[#64748B] whitespace-nowrap">
            Ruta en mapa:{' '}
            <span className="font-bold text-[#0F1E36]">{fromHub.name}</span>{' '}
            <span className="text-[#05D69E] font-bold">→</span>{' '}
            <span className="font-bold text-[#0F1E36]">{toHub.name}</span>
          </p>
        </div>
      </footer>
    </main>
  );
}
