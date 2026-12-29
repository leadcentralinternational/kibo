'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { KIBO_GIS_CITIES, VENEZUELA_GIS_STATES } from '@/lib/venezuela-gis';

const ROUTE_PAIRS: [number, number][] = [
  [2, 0], // Caracas -> Valencia
  [2, 3], // Caracas -> Lechería
  [3, 4], // Lechería -> Isla de Margarita
  [3, 5], // Lechería -> El Tigre
  [5, 6], // El Tigre -> Maturín
  [6, 4], // Maturín -> Isla de Margarita
  [1, 2], // Aeropuerto Maiquetía -> Caracas
  [0, 1], // Valencia -> Aeropuerto Maiquetía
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
  // Subtle northward/perpendicular arc for realistic flight/highway visual
  const arcOffset = Math.min(48, Math.max(18, dist * 0.22));
  const nx = -dy / dist;
  const ny = dx / dist;
  const cx = mx + nx * arcOffset * (ny < 0 ? 1 : -1);
  const cy = my + ny * arcOffset * (ny < 0 ? 1 : -1);
  return {
    d: `M ${x1} ${y1} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2} ${y2}`,
    approxLength: dist * 1.15,
  };
}

export default function ComingSoonView() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStep((prev) => (prev + 1) % ROUTE_PAIRS.length);
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const [fromIdx, toIdx] = ROUTE_PAIRS[step];
  const fromCity = KIBO_GIS_CITIES[fromIdx];
  const toCity = KIBO_GIS_CITIES[toIdx];
  const activeRoute = buildCurvedRoute(
    fromCity.x,
    fromCity.y,
    toCity.x,
    toCity.y
  );

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#F1F5F9] text-[#0F1E36] flex flex-col justify-between select-none">
      {/* Real Venezuela GIS Vector Map Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <svg
          viewBox="90 30 980 650"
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
          <g stroke="#E2E8F0" strokeWidth="0.8">
            {[100, 220, 340, 460, 580].map((y) => (
              <line key={`lat-${y}`} x1="0" y1={y} x2="1200" y2={y} />
            ))}
            {[180, 340, 500, 660, 820, 980].map((x) => (
              <line key={`lon-${x}`} x1={x} y1="0" x2={x} y2="800" />
            ))}
          </g>

          {/* Real Venezuelan states GIS geometry */}
          <g>
            {VENEZUELA_GIS_STATES.map((state) => (
              <path
                key={state.name}
                d={state.d}
                fill="#FFFFFF"
                fillOpacity="0.85"
                stroke="#CBD5E1"
                strokeWidth="1"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* Background city-to-city network lines */}
          <g fill="none" stroke="#94A3B8" strokeOpacity="0.28" strokeWidth="1.1" strokeDasharray="3 4">
            {ROUTE_PAIRS.map(([a, b], idx) => {
              const ca = KIBO_GIS_CITIES[a];
              const cb = KIBO_GIS_CITIES[b];
              const { d } = buildCurvedRoute(ca.x, ca.y, cb.x, cb.y);
              return <path key={idx} d={d} />;
            })}
          </g>

          {/* City markers & labels */}
          {KIBO_GIS_CITIES.map((city, idx) => {
            const isOrigin = idx === fromIdx;
            const isDest = idx === toIdx;
            const isEndpoint = isOrigin || isDest;
            // Offset Maiquetía label slightly up-left so it never overlaps Caracas
            const labelDx = city.name === 'Aeropuerto Maiquetía' ? -105 : 9;
            const labelDy =
              city.name === 'Aeropuerto Maiquetía'
                ? -8
                : city.name === 'Caracas'
                  ? 12
                  : 4;
            return (
              <g key={city.name}>
                <circle
                  cx={city.x}
                  cy={city.y}
                  r={isEndpoint ? 5 : 3}
                  fill={isEndpoint ? '#05D69E' : '#64748B'}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <text
                  x={city.x + labelDx}
                  y={city.y + labelDy}
                  fontSize="10.5"
                  fontWeight={isEndpoint ? '700' : '600'}
                  fill={isEndpoint ? '#0F1E36' : '#64748B'}
                >
                  {city.name}
                </text>
              </g>
            );
          })}

          {/* Animated Mint-Green Vehicle Route (#05D69E) */}
          <g key={step} filter="url(#kibo-glow)">
            {/* Origin dot pulse */}
            <circle cx={fromCity.x} cy={fromCity.y} r="5" fill="#05D69E">
              <animate
                attributeName="r"
                values="3;15;5"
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

            {/* Animated curved route line connecting origin -> destination */}
            <path
              d={activeRoute.d}
              fill="none"
              stroke="#05D69E"
              strokeWidth="2.8"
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
                keyTimes="0;0.08;0.8;1"
                dur="9.8s"
                fill="freeze"
              />
            </path>

            {/* Moving vehicle dot along the curved path */}
            <circle r="5" fill="#05D69E" stroke="#FFFFFF" strokeWidth="1.5">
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
              cx={toCity.x}
              cy={toCity.y}
              r="5"
              fill="none"
              stroke="#05D69E"
              strokeWidth="2.2"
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
                values="5;5;20;26"
                keyTimes="0;0.5;0.78;1"
                dur="9.8s"
                fill="freeze"
              />
            </circle>
          </g>
        </svg>
      </div>

      {/* Top subtle status bar */}
      <header className="relative z-10 w-full max-w-[1200px] mx-auto px-6 pt-6 flex items-center justify-between text-xs">
        <span className="font-mono tracking-wider uppercase px-3 py-1 rounded-full bg-white/85 border border-[#CBD5E1] text-[#0F1E36] font-semibold shadow-2xs">
          kibovenezuela.com
        </span>
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0F1E36] text-white font-semibold shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-[#05D69E] animate-pulse" />
          Próximamente en Venezuela
        </span>
      </header>

      {/* Centered Navy KIBO Card */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-end sm:justify-center px-6 pb-8 sm:pb-0 text-center">
        <div className="rounded-3xl bg-[#0F1E36]/95 backdrop-blur-md border border-[#1E3A5F] px-8 py-9 sm:px-14 sm:py-11 shadow-[0_28px_70px_-20px_rgba(15,30,54,0.45)] max-w-lg w-full">
          <Image
            src="/brand/kibo-logo-dark.svg"
            alt="KIBO"
            width={340}
            height={170}
            priority
            className="h-28 sm:h-36 w-auto mx-auto object-contain"
          />

          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#05D69E] text-[#0F1E36] px-4 py-1.5 text-xs font-extrabold tracking-widest uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0F1E36]" />
            Coming Soon
          </div>

          <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
            Alquiler de carros entre particulares en Venezuela, directo con sus dueños.
          </p>
        </div>
      </section>

      {/* Bottom 10-second Cities Ticker */}
      <footer className="relative z-10 w-full border-t border-[#CBD5E1]/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {KIBO_GIS_CITIES.map((city, idx) => {
              const isFrom = idx === fromIdx;
              const isTo = idx === toIdx;
              return (
                <span
                  key={city.name}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all duration-500 ${
                    isFrom || isTo
                      ? 'bg-[#0F1E36] text-white shadow-xs'
                      : 'text-[#64748B] bg-[#F1F5F9]'
                  }`}
                >
                  {(isFrom || isTo) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#05D69E]" />
                  )}
                  {city.name}
                </span>
              );
            })}
          </div>
          <p className="text-xs font-medium text-[#64748B] whitespace-nowrap">
            Trayecto:{' '}
            <span className="font-bold text-[#0F1E36]">{fromCity.name}</span>{' '}
            <span className="text-[#05D69E] font-bold">→</span>{' '}
            <span className="font-bold text-[#0F1E36]">{toCity.name}</span>
          </p>
        </div>
      </footer>
    </main>
  );
}
