'use client';

import { useEffect, useRef, useState } from 'react';
import {
  MARGARITA_COAST_PATH,
  MARGARITA_HUBS,
  MARGARITA_PRIMARY_ROADS,
  MARGARITA_ROAD_ROUTES,
  MARGARITA_SECONDARY_ROADS,
} from '@/lib/margarita-gis';

const LEG_DURATION_MS = 5000;
const FADE_DURATION_MS = 2000;

export default function FooterGisMapBackground() {
  const [step, setStep] = useState(0);
  const [prevStep, setPrevStep] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [fadeOpacity, setFadeOpacity] = useState(0);
  const [dotPos, setDotPos] = useState<{ x: number; y: number } | null>(null);
  const activePathRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    setStep(Math.floor(Math.random() * MARGARITA_ROAD_ROUTES.length));
  }, []);

  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const p = Math.min(1, elapsed / LEG_DURATION_MS);
      setProgress(p);
      setFadeOpacity(
        prevStep !== null ? Math.max(0, 1 - elapsed / FADE_DURATION_MS) * 0.4 : 0
      );

      const pathEl = activePathRef.current;
      if (pathEl) {
        const total = pathEl.getTotalLength();
        const pt = pathEl.getPointAtLength(p * total);
        setDotPos({ x: pt.x, y: pt.y });
      }

      if (elapsed >= LEG_DURATION_MS) {
        setProgress(0);
        setFadeOpacity(0.4);
        setDotPos(null);
        setPrevStep(step);
        setStep((step + 1) % MARGARITA_ROAD_ROUTES.length);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [step, prevStep]);

  const activeRoute = MARGARITA_ROAD_ROUTES[step % MARGARITA_ROAD_ROUTES.length];
  const fadingRoute =
    prevStep !== null
      ? MARGARITA_ROAD_ROUTES[prevStep % MARGARITA_ROAD_ROUTES.length]
      : null;
  const { fromIdx, toIdx } = activeRoute;
  const fromHub = MARGARITA_HUBS[fromIdx];
  const toHub = MARGARITA_HUBS[toIdx];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <svg
        viewBox="360 20 820 800"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full opacity-75"
      >
        <defs>
          <filter id="kibo-footer-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle GIS coordinate grid */}
        <g stroke="#172A45" strokeOpacity="0.4" strokeWidth="0.5">
          {[150, 300, 450, 600, 750].map((y) => (
            <line key={`lat-${y}`} x1="0" y1={y} x2="1200" y2={y} />
          ))}
          {[200, 400, 600, 800, 1000].map((x) => (
            <line key={`lon-${x}`} x1={x} y1="0" x2={x} y2="900" />
          ))}
        </g>

        {/* Thin subtle secondary roads */}
        <path
          d={MARGARITA_SECONDARY_ROADS}
          fill="none"
          stroke="#1E3A5F"
          strokeOpacity="0.38"
          strokeWidth="0.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Thin primary roads */}
        <path
          d={MARGARITA_PRIMARY_ROADS}
          fill="none"
          stroke="#2B4C7E"
          strokeOpacity="0.48"
          strokeWidth="0.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Subtle coastline */}
        <path
          d={MARGARITA_COAST_PATH}
          fill="none"
          stroke="#3B629B"
          strokeOpacity="0.38"
          strokeWidth="0.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Minimal hub markers */}
        {MARGARITA_HUBS.map((hub, idx) => {
          const isEndpoint = idx === fromIdx || idx === toIdx;
          return (
            <circle
              key={hub.name}
              cx={hub.x}
              cy={hub.y}
              r={isEndpoint ? 3.2 : 1.8}
              fill={isEndpoint ? '#05D69E' : '#64748B'}
              fillOpacity={isEndpoint ? 0.75 : 0.45}
            />
          );
        })}

        {/* Previous trail gently fading out */}
        {fadingRoute && fadeOpacity > 0.01 && (
          <path
            d={fadingRoute.d}
            fill="none"
            stroke="#05D69E"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={fadeOpacity}
          />
        )}

        {/* Thin subtle continuous circuit route */}
        <g filter="url(#kibo-footer-glow)">
          <circle
            cx={fromHub.x}
            cy={fromHub.y}
            r={2.5 + Math.sin(progress * Math.PI) * 3.5}
            fill="#05D69E"
            opacity={0.25 + (1 - progress) * 0.35}
          />

          <path
            ref={activePathRef}
            d={activeRoute.d}
            fill="none"
            stroke="#05D69E"
            strokeOpacity="0.65"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={activeRoute.length}
            strokeDashoffset={activeRoute.length * (1 - progress)}
          />

          <circle
            cx={dotPos?.x ?? fromHub.x}
            cy={dotPos?.y ?? fromHub.y}
            r="3.2"
            fill="#05D69E"
            stroke="#FFFFFF"
            strokeOpacity="0.85"
            strokeWidth="1"
          />

          {progress > 0.78 && (
            <circle
              cx={toHub.x}
              cy={toHub.y}
              r={3 + ((progress - 0.78) / 0.22) * 10}
              fill="none"
              stroke="#05D69E"
              strokeWidth="1.2"
              opacity={(1 - (progress - 0.78) / 0.22) * 0.65}
            />
          )}
        </g>
      </svg>

      {/* Soft navy gradient scrim so footer text stays crisp */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0A1628]/70 via-[#0A1628]/45 to-[#0A1628]/85" />
    </div>
  );
}
