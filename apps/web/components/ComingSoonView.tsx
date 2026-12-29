'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { VENEZUELA_CITY_MAPS } from '@/lib/venezuela-gis';

const DEFAULT_CITY_INDEX = Math.max(
  0,
  VENEZUELA_CITY_MAPS.findIndex((city) => city.id === 'margarita')
);

const LEG_DURATION_MS = 4500;
const FADE_DURATION_MS = 1800;

export default function ComingSoonView() {
  const [cityIndex, setCityIndex] = useState<number>(DEFAULT_CITY_INDEX);
  const [step, setStep] = useState(0);
  const [prevStep, setPrevStep] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [fadeOpacity, setFadeOpacity] = useState(0);
  const [dotPos, setDotPos] = useState<{ x: number; y: number } | null>(null);
  const activePathRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    const cityRoutes = VENEZUELA_CITY_MAPS[DEFAULT_CITY_INDEX].routes;
    setStep(Math.floor(Math.random() * cityRoutes.length));
  }, []);

  const currentCity = VENEZUELA_CITY_MAPS[cityIndex] ?? VENEZUELA_CITY_MAPS[0];
  const routes = currentCity.routes;

  useEffect(() => {
    if (!currentCity || routes.length === 0) return;
    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const p = Math.min(1, elapsed / LEG_DURATION_MS);
      setProgress(p);
      setFadeOpacity(
        prevStep !== null ? Math.max(0, 1 - elapsed / FADE_DURATION_MS) * 0.75 : 0
      );

      const pathEl = activePathRef.current;
      if (pathEl) {
        const total = pathEl.getTotalLength();
        const pt = pathEl.getPointAtLength(p * total);
        setDotPos({ x: pt.x, y: pt.y });
      }

      if (elapsed >= LEG_DURATION_MS) {
        setProgress(0);
        setFadeOpacity(0.75);
        setDotPos(null);
        setPrevStep(step);
        setStep((step + 1) % routes.length);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cityIndex, currentCity, routes.length, step, prevStep]);

  const handleSelectCity = (idx: number) => {
    if (idx === cityIndex) return;
    setCityIndex(idx);
    setStep(0);
    setPrevStep(null);
    setProgress(0);
    setFadeOpacity(0);
    setDotPos(null);
  };

  const activeRoute = currentCity ? currentCity.routes[step % routes.length] : null;
  const fadingRoute =
    currentCity && prevStep !== null
      ? currentCity.routes[prevStep % routes.length]
      : null;
  const fromIdx = activeRoute?.fromIdx ?? -1;
  const toIdx = activeRoute?.toIdx ?? -1;
  const fromHub = currentCity && fromIdx >= 0 ? currentCity.hubs[fromIdx] : null;
  const toHub = currentCity && toIdx >= 0 ? currentCity.hubs[toIdx] : null;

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

          {currentCity && (
            <>
              {/* Monochrome secondary & tertiary city streets */}
              <path
                d={currentCity.secondaryRoads}
                fill="none"
                stroke="#1E3A5F"
                strokeOpacity="0.65"
                strokeWidth="0.85"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Monochrome primary avenues & highways */}
              <path
                d={currentCity.primaryRoads}
                fill="none"
                stroke="#2B4C7E"
                strokeOpacity="0.85"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Monochrome coastline (when present) */}
              {currentCity.coastPath && (
                <path
                  d={currentCity.coastPath}
                  fill="none"
                  stroke="#3B629B"
                  strokeOpacity="0.7"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* City hubs */}
              {currentCity.hubs.map((hub, idx) => {
                const isEndpoint = idx === fromIdx || idx === toIdx;
                return (
                  <g key={`${currentCity.id}-${hub.name}`}>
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
              {fadingRoute && fadeOpacity > 0.01 && (
                <path
                  d={fadingRoute.d}
                  fill="none"
                  stroke="#05D69E"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={fadeOpacity}
                />
              )}

              {/* Animated Mint-Green Vehicle Route (#05D69E) — smooth continuous circuit */}
              {activeRoute && fromHub && toHub && (
                <g filter="url(#kibo-glow)">
                  {/* Origin pulse */}
                  <circle
                    cx={fromHub.x}
                    cy={fromHub.y}
                    r={4 + Math.sin(progress * Math.PI) * 6}
                    fill="#05D69E"
                    opacity={0.35 + (1 - progress) * 0.55}
                  />

                  {/* Road-following animated route connecting origin -> destination */}
                  <path
                    ref={activePathRef}
                    d={activeRoute.d}
                    fill="none"
                    stroke="#05D69E"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={activeRoute.length}
                    strokeDashoffset={activeRoute.length * (1 - progress)}
                  />

                  {/* Moving vehicle dot */}
                  <circle
                    cx={dotPos?.x ?? fromHub.x}
                    cy={dotPos?.y ?? fromHub.y}
                    r="5.5"
                    fill="#05D69E"
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                  />

                  {/* Destination arrival ring */}
                  {progress > 0.78 && (
                    <circle
                      cx={toHub.x}
                      cy={toHub.y}
                      r={5 + ((progress - 0.78) / 0.22) * 18}
                      fill="none"
                      stroke="#05D69E"
                      strokeWidth="2.4"
                      opacity={1 - (progress - 0.78) / 0.22}
                    />
                  )}
                </g>
              )}
            </>
          )}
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
        <div className="rounded-full aspect-square w-[270px] sm:w-[430px] bg-[#0F1E36]/92 backdrop-blur-md border-2 border-[#05D69E]/45 p-8 sm:p-14 shadow-[0_0_90px_-10px_rgba(5,214,158,0.22),0_28px_80px_-16px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center">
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

      {/* Bottom Interactive City Selector */}
      <footer className="relative z-10 w-full border-t border-[#1E3A5F]/80 bg-[#0F1E36]/85 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {VENEZUELA_CITY_MAPS.map((city, idx) => {
              const isActive = idx === cityIndex;
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => handleSelectCity(idx)}
                  aria-pressed={isActive}
                  className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all duration-300 ${
                    isActive
                      ? 'bg-[#05D69E] text-[#0F1E36] shadow-xs'
                      : 'text-slate-300 bg-[#172A45]/80 hover:bg-[#1E3A5F] hover:text-white'
                  }`}
                >
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0F1E36]" />
                  )}
                  {city.name}
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </main>
  );
}
