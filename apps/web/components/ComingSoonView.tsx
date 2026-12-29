'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  MARGARITA_COAST_PATH,
  MARGARITA_HUBS,
  MARGARITA_PRIMARY_ROADS,
  MARGARITA_ROAD_ROUTES,
  MARGARITA_SECONDARY_ROADS,
} from '@/lib/margarita-gis';

const VENEZUELA_CITIES = [
  'Caracas',
  'Margarita Island',
  'Maiquetía Airport',
  'Lechería',
  'Valencia',
  'El Tigre',
  'Maturín',
];

export default function ComingSoonView() {
  const [step, setStep] = useState(0);
  const [prevStep, setPrevStep] = useState<number | null>(null);
  const [cityTick, setCityTick] = useState(0);

  useEffect(() => {
    const initial = Math.floor(Math.random() * MARGARITA_ROAD_ROUTES.length);
    setStep(initial);

    // Continuous chained routes (no dead pause between legs)
    const routeTimer = setInterval(() => {
      setStep((current) => {
        setPrevStep(current);
        return (current + 1) % MARGARITA_ROAD_ROUTES.length;
      });
    }, 5500);

    // Bottom Venezuela cities highlight every 10 seconds
    const cityTimer = setInterval(() => {
      setCityTick((prev) => (prev + 1) % VENEZUELA_CITIES.length);
    }, 10000);

    return () => {
      clearInterval(routeTimer);
      clearInterval(cityTimer);
    };
  }, []);

  const activeRoute = MARGARITA_ROAD_ROUTES[step];
  const fadingRoute = prevStep !== null ? MARGARITA_ROAD_ROUTES[prevStep] : null;
  const { fromIdx, toIdx } = activeRoute;
  const fromHub = MARGARITA_HUBS[fromIdx];
  const toHub = MARGARITA_HUBS[toIdx];
  const activeCityIndex = cityTick;

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#0A1628] text-white flex flex-col justify-between select-none">
      {/* Detailed Monochrome Navy GIS City Map (Isla de Margarita) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <svg
          viewBox="360 20 820 800"
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full sm:scale-125"
        >
          <defs>
            <filter id="kibo-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle GIS coordinate grid */}
          <g stroke="#172A45" strokeOpacity="0.6" strokeWidth="0.75">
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
            stroke="#1E3A5F"
            strokeOpacity="0.65"
            strokeWidth="0.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Monochrome primary avenues & highways */}
          <path
            d={MARGARITA_PRIMARY_ROADS}
            fill="none"
            stroke="#2B4C7E"
            strokeOpacity="0.85"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Monochrome coastline */}
          <path
            d={MARGARITA_COAST_PATH}
            fill="none"
            stroke="#3B629B"
            strokeOpacity="0.7"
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
                  fill={isEndpoint ? '#05D69E' : '#64748B'}
                  stroke="#0A1628"
                  strokeWidth="1.5"
                />
                <text
                  x={hub.x + 9}
                  y={hub.y + 4}
                  fontSize="11"
                  fontWeight={isEndpoint ? '700' : '600'}
                  fill={isEndpoint ? '#FFFFFF' : '#94A3B8'}
                >
                  {hub.name}
                </text>
              </g>
            );
          })}

          {/* Previous trail gently fading out while next route is already moving */}
          {fadingRoute && (
            <path
              key={`fade-${prevStep}-${step}`}
              d={fadingRoute.d}
              fill="none"
              stroke="#05D69E"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <animate
                attributeName="opacity"
                values="0.75;0"
                dur="1.8s"
                fill="freeze"
              />
            </path>
          )}

          {/* Animated Mint-Green Vehicle Route (#05D69E) — continuous, never stops */}
          <g key={`active-${step}`} filter="url(#kibo-glow)">
            {/* Origin pulse */}
            <circle cx={fromHub.x} cy={fromHub.y} r="5" fill="#05D69E">
              <animate
                attributeName="r"
                values="3;16;5"
                dur="1.8s"
                fill="freeze"
              />
              <animate
                attributeName="opacity"
                values="0.2;1;0.4"
                dur="5.5s"
                fill="freeze"
              />
            </circle>

            {/* Road-following animated route connecting origin -> destination */}
            <path
              d={activeRoute.d}
              fill="none"
              stroke="#05D69E"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={activeRoute.length}
              strokeDashoffset={activeRoute.length}
            >
              <animate
                attributeName="stroke-dashoffset"
                values={`${activeRoute.length};0`}
                dur="5.2s"
                fill="freeze"
              />
            </path>

            {/* Moving vehicle dot */}
            <circle r="5.5" fill="#05D69E" stroke="#FFFFFF" strokeWidth="1.8">
              <animateMotion dur="5.2s" fill="freeze" path={activeRoute.d} />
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
                keyTimes="0;0.75;0.9;1"
                dur="5.4s"
                fill="freeze"
              />
              <animate
                attributeName="r"
                values="5;5;18;26"
                keyTimes="0;0.75;0.9;1"
                dur="5.4s"
                fill="freeze"
              />
            </circle>
          </g>
        </svg>
      </div>

      {/* Top subtle status bar */}
      <header className="relative z-10 w-full max-w-[1200px] mx-auto px-6 pt-5 flex items-center justify-between text-xs">
        <span className="font-mono tracking-wider uppercase px-3 py-1 rounded-full bg-[#0F1E36]/85 border border-[#2B4C7E]/60 text-slate-200 font-semibold backdrop-blur-sm">
          kibovenezuela.com
        </span>
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0F1E36]/85 border border-[#2B4C7E]/60 text-white font-semibold backdrop-blur-sm">
          <span className="w-2 h-2 rounded-full bg-[#05D69E] animate-pulse" />
          Launching Soon in Venezuela
        </span>
      </header>

      {/* Centered Circular Navy KIBO Badge */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-6 text-center">
        <div className="rounded-full aspect-square w-[240px] sm:w-[390px] bg-[#0F1E36]/92 backdrop-blur-md border-2 border-[#05D69E]/45 p-6 sm:p-11 shadow-[0_0_90px_-10px_rgba(5,214,158,0.22),0_28px_80px_-16px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center">
          <Image
            src="/brand/kibo-logo-dark.svg"
            alt="KIBO"
            width={320}
            height={160}
            priority
            className="h-20 sm:h-36 w-auto mx-auto object-contain"
          />

          <div className="mt-4 sm:mt-6 inline-flex items-center gap-2.5 rounded-full bg-[#05D69E] text-[#0F1E36] px-4 py-1.5 sm:px-6 sm:py-2 text-xs sm:text-base font-extrabold tracking-widest uppercase">
            <span className="w-2 h-2 rounded-full bg-[#0F1E36]" />
            Coming Soon
          </div>
        </div>
      </section>

      {/* Bottom 10-second Cities Ticker */}
      <footer className="relative z-10 w-full border-t border-[#1E3A5F]/80 bg-[#0F1E36]/85 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {VENEZUELA_CITIES.map((city, idx) => {
              const isActive = idx === activeCityIndex;
              return (
                <span
                  key={city}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all duration-500 ${
                    isActive
                      ? 'bg-[#05D69E] text-[#0F1E36] shadow-xs'
                      : 'text-slate-300 bg-[#172A45]/80'
                  }`}
                >
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0F1E36]" />
                  )}
                  {city}
                </span>
              );
            })}
          </div>
          <p className="text-xs font-medium text-slate-400 whitespace-nowrap">
            Active route:{' '}
            <span className="font-bold text-white">{fromHub.name}</span>{' '}
            <span className="text-[#05D69E] font-bold">→</span>{' '}
            <span className="font-bold text-white">{toHub.name}</span>
          </p>
        </div>
      </footer>
    </main>
  );
}
