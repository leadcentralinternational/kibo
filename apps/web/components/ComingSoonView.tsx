'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';

interface CityNode {
  name: string;
  region: string;
  // Projected onto a 1200x760 minimalist GIS canvas of Venezuela
  x: number;
  y: number;
}

const CITIES: CityNode[] = [
  { name: 'Valencia', region: 'Carabobo', x: 430, y: 215 },
  { name: 'Aeropuerto Maiquetía', region: 'La Guaira', x: 525, y: 170 },
  { name: 'Caracas', region: 'Distrito Capital', x: 545, y: 192 },
  { name: 'Lechería', region: 'Anzoátegui', x: 745, y: 218 },
  { name: 'Isla de Margarita', region: 'Nueva Esparta', x: 830, y: 148 },
  { name: 'El Tigre', region: 'Anzoátegui', x: 785, y: 345 },
  { name: 'Maturín', region: 'Monagas', x: 890, y: 255 },
];

// Minimalist GIS coastline, borders & primary highway corridors (Venezuela)
const VENEZUELA_COASTLINE =
  'M 180 215 L 220 155 L 265 130 L 315 170 L 340 130 L 395 150 L 435 190 L 495 175 L 545 170 L 620 185 L 690 210 L 755 210 L 820 185 L 915 195 L 975 235 L 1030 295 L 1070 365 L 1015 445 L 950 515 L 890 595 L 810 660 L 725 690 L 650 640 L 605 565 L 530 515 L 430 480 L 330 445 L 245 395 L 195 335 L 175 270 Z';

const GIS_HIGHWAY_LINES = [
  'M 225 250 L 315 245 L 430 215 L 545 192 L 650 215 L 745 218 L 890 255',
  'M 545 192 L 525 170',
  'M 745 218 L 785 345 L 890 255',
  'M 745 218 L 830 148',
  'M 430 215 L 365 310 L 245 395',
  'M 545 192 L 575 335 L 680 420 L 785 345',
];

const ROUTE_PAIRS: [number, number][] = [
  [2, 1], // Caracas -> Aeropuerto Maiquetía
  [2, 0], // Caracas -> Valencia
  [2, 3], // Caracas -> Lechería
  [3, 4], // Lechería -> Isla de Margarita
  [3, 5], // Lechería -> El Tigre
  [5, 6], // El Tigre -> Maturín
  [6, 4], // Maturín -> Isla de Margarita
];

export default function ComingSoonView() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStep((prev) => (prev + 1) % ROUTE_PAIRS.length);
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const [fromIdx, toIdx] = ROUTE_PAIRS[step];
  const fromCity = CITIES[fromIdx];
  const toCity = CITIES[toIdx];

  const dx = toCity.x - fromCity.x;
  const dy = toCity.y - fromCity.y;
  const routeLength = Math.hypot(dx, dy);

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-white text-[#0F1E36] flex flex-col justify-between select-none">
      {/* Minimalist GIS Vector Map Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <svg
          viewBox="0 0 1200 760"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full opacity-90"
        >
          {/* Subtle lat/lon GIS graticule */}
          <g stroke="#F1F5F9" strokeWidth="1">
            {[150, 300, 450, 600].map((y) => (
              <line key={`lat-${y}`} x1="0" y1={y} x2="1200" y2={y} />
            ))}
            {[200, 400, 600, 800, 1000].map((x) => (
              <line key={`lon-${x}`} x1={x} y1="0" x2={x} y2="760" />
            ))}
          </g>

          {/* Venezuela outline (GIS line-only) */}
          <path
            d={VENEZUELA_COASTLINE}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />

          {/* Primary road corridors */}
          <g fill="none" stroke="#E2E8F0" strokeWidth="1.1" strokeDasharray="4 4">
            {GIS_HIGHWAY_LINES.map((d, idx) => (
              <path key={idx} d={d} />
            ))}
          </g>

          {/* Static city nodes */}
          {CITIES.map((city, idx) => {
            const isEndpoint = idx === fromIdx || idx === toIdx;
            return (
              <g key={city.name}>
                <circle
                  cx={city.x}
                  cy={city.y}
                  r={isEndpoint ? 4.5 : 2.5}
                  fill={isEndpoint ? '#05D69E' : '#CBD5E1'}
                  className="transition-all duration-700"
                />
                <text
                  x={city.x + 8}
                  y={city.y + 3}
                  fontSize="10"
                  fontWeight={isEndpoint ? '700' : '500'}
                  fill={isEndpoint ? '#0F1E36' : '#94A3B8'}
                  className="transition-colors duration-700"
                >
                  {city.name}
                </text>
              </g>
            );
          })}

          {/* Animated Mint-Green Vehicle Route (#05D69E) */}
          <g key={step}>
            {/* Origin pulse */}
            <circle cx={fromCity.x} cy={fromCity.y} r="5" fill="#05D69E">
              <animate
                attributeName="r"
                values="3;14;4"
                dur="2.2s"
                fill="freeze"
              />
              <animate
                attributeName="opacity"
                values="0;0.9;0.2;0"
                dur="9.8s"
                fill="freeze"
              />
            </circle>

            {/* Line drawing from origin to destination and fading out */}
            <line
              x1={fromCity.x}
              y1={fromCity.y}
              x2={toCity.x}
              y2={toCity.y}
              stroke="#05D69E"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={routeLength}
              strokeDashoffset={routeLength}
            >
              <animate
                attributeName="stroke-dashoffset"
                values={`${routeLength};0;0`}
                keyTimes="0;0.55;1"
                dur="9.8s"
                fill="freeze"
              />
              <animate
                attributeName="opacity"
                values="0;1;1;0"
                keyTimes="0;0.1;0.78;1"
                dur="9.8s"
                fill="freeze"
              />
            </line>

            {/* Moving vehicle dot */}
            <circle r="4.5" fill="#05D69E">
              <animateMotion
                dur="5.4s"
                fill="freeze"
                path={`M ${fromCity.x} ${fromCity.y} L ${toCity.x} ${toCity.y}`}
              />
              <animate
                attributeName="opacity"
                values="0;1;1;0"
                keyTimes="0;0.08;0.82;1"
                dur="7s"
                fill="freeze"
              />
            </circle>

            {/* Destination arrival ring */}
            <circle
              cx={toCity.x}
              cy={toCity.y}
              r="4"
              fill="none"
              stroke="#05D69E"
              strokeWidth="2"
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
                values="4;4;18;24"
                keyTimes="0;0.5;0.78;1"
                dur="9.8s"
                fill="freeze"
              />
            </circle>
          </g>
        </svg>
      </div>

      {/* Top subtle status bar */}
      <header className="relative z-10 w-full max-w-[1200px] mx-auto px-6 pt-6 flex items-center justify-between text-xs text-[#64748B]">
        <span className="font-mono tracking-wider uppercase text-[#0F1E36]/70">
          kibovenezuela.com
        </span>
        <span className="inline-flex items-center gap-2 font-semibold text-[#0F1E36]">
          <span className="w-2 h-2 rounded-full bg-[#05D69E] animate-pulse" />
          Próximamente en Venezuela
        </span>
      </header>

      {/* Centered Hero Logo & Coming Soon */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="rounded-3xl bg-white/85 backdrop-blur-md border border-[#E2E8F0]/80 px-8 py-10 sm:px-14 sm:py-12 shadow-[0_20px_60px_-24px_rgba(15,30,54,0.12)] max-w-xl w-full">
          <Image
            src="/brand/kibo-logo-light.svg"
            alt="KIBO"
            width={340}
            height={170}
            priority
            className="h-28 sm:h-36 w-auto mx-auto object-contain"
          />

          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0F1E36] text-white px-4 py-1.5 text-xs font-bold tracking-widest uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#05D69E]" />
            Coming Soon
          </div>

          <p className="mt-4 text-sm sm:text-base text-[#64748B] leading-relaxed">
            Alquiler de carros entre particulares en Venezuela, directo con sus dueños.
          </p>
        </div>
      </section>

      {/* Bottom 10-second Cities Ticker */}
      <footer className="relative z-10 w-full border-t border-[#E2E8F0]/80 bg-white/90 backdrop-blur-sm">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {CITIES.map((city, idx) => {
              const isFrom = idx === fromIdx;
              const isTo = idx === toIdx;
              return (
                <span
                  key={city.name}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all duration-500 ${
                    isFrom || isTo
                      ? 'bg-[#0F1E36] text-white shadow-xs'
                      : 'text-[#64748B] bg-[#F8FAFC]'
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
          <p className="text-[11px] font-medium text-[#64748B] whitespace-nowrap">
            Ruta activa:{' '}
            <span className="font-bold text-[#0F1E36]">{fromCity.name}</span>{' '}
            <span className="text-[#05D69E]">→</span>{' '}
            <span className="font-bold text-[#0F1E36]">{toCity.name}</span>
          </p>
        </div>
      </footer>
    </main>
  );
}
