'use client';

import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  doesRangeOverlapBlocked,
  isDateBlocked,
  type DateRange,
} from '@/lib/availability';

interface AirlineDateRangePickerProps {
  minDate: string;
  startDate: string;
  endDate: string;
  blockedRanges: DateRange[];
  startLabel: string;
  endLabel: string;
  unavailableLabel?: string;
  overlapWarning?: string;
  onChange: (next: { startDate: string; endDate: string }) => void;
}

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function parseMonthStart(iso: string): { year: number; month: number } {
  const m = iso.match(/^(\d{4})-(\d{2})-/);
  if (m) {
    return { year: Number(m[1]), month: Number(m[2]) - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

export default function AirlineDateRangePicker({
  minDate,
  startDate,
  endDate,
  blockedRanges,
  startLabel,
  endLabel,
  unavailableLabel = 'No disponible',
  overlapWarning = 'Esas fechas incluyen días ya alquilados. Elige un rango disponible.',
  onChange,
}: AirlineDateRangePickerProps) {
  const initialMonth = parseMonthStart(startDate || minDate);
  const [viewYear, setViewYear] = useState(initialMonth.year);
  const [viewMonth, setViewMonth] = useState(initialMonth.month);
  const [pickingEnd, setPickingEnd] = useState(false);
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [localWarning, setLocalWarning] = useState<string | null>(null);

  const monthLabel = useMemo(() => {
    const d = new Date(viewYear, viewMonth, 1);
    return d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const jsDay = firstDay.getDay(); // 0 = Sun
    const leadingEmpty = jsDay === 0 ? 6 : jsDay - 1;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < leadingEmpty; i++) {
      cells.push({ iso: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIsoDate(viewYear, viewMonth, d), day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayClick = (iso: string) => {
    if (iso < minDate || isDateBlocked(iso, blockedRanges)) return;
    setLocalWarning(null);

    if (!pickingEnd || !startDate || iso <= startDate) {
      onChange({ startDate: iso, endDate: '' });
      setPickingEnd(true);
      return;
    }

    if (doesRangeOverlapBlocked(startDate, iso, blockedRanges)) {
      setLocalWarning(overlapWarning);
      onChange({ startDate: iso, endDate: '' });
      setPickingEnd(true);
      return;
    }

    onChange({ startDate, endDate: iso });
    setPickingEnd(false);
    setHoverDate(null);
  };

  const previewEnd = pickingEnd && hoverDate && hoverDate > startDate ? hoverDate : endDate;

  return (
    <div className="space-y-3">
      {/* Selected dates summary pills (Airline style) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div
          className={`rounded-xl border px-3 py-2 bg-white transition-colors ${
            !pickingEnd ? 'border-[#0F1E36]' : 'border-[#CBD5E1]'
          }`}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
            <Calendar className="w-3 h-3" aria-hidden="true" />
            <span>{startLabel}</span>
          </p>
          <p className="mt-0.5 text-xs font-bold text-[#0F1E36] tabular-nums">
            {startDate || '—'}
          </p>
        </div>

        <div
          className={`rounded-xl border px-3 py-2 bg-white transition-colors ${
            pickingEnd ? 'border-[#0086A8]' : 'border-[#CBD5E1]'
          }`}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
            <Calendar className="w-3 h-3" aria-hidden="true" />
            <span>{endLabel}</span>
          </p>
          <p className="mt-0.5 text-xs font-bold text-[#0F1E36] tabular-nums">
            {endDate || (pickingEnd ? 'Selecciona regreso' : '—')}
          </p>
        </div>
      </div>

      {/* Interactive single-calendar range grid */}
      <div className="rounded-xl border border-[#CBD5E1] bg-white p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Mes anterior"
            className="w-8 h-8 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] flex items-center justify-center text-[#0F1E36]"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="text-xs font-bold capitalize text-[#0F1E36]">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Mes siguiente"
            className="w-8 h-8 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] flex items-center justify-center text-[#0F1E36]"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="text-[10px] font-semibold text-[#64748B] py-1">
              {wd}
            </div>
          ))}

          {calendarCells.map((cell, idx) => {
            if (!cell.iso || !cell.day) {
              return <div key={`empty-${idx}`} className="h-9" />;
            }
            const iso = cell.iso;
            const isPast = iso < minDate;
            const isBlocked = isDateBlocked(iso, blockedRanges);
            const disabled = isPast || isBlocked;

            const isStart = startDate === iso;
            const isEnd = endDate === iso;
            const inRange =
              Boolean(startDate && previewEnd && iso > startDate && iso < previewEnd) &&
              !isBlocked;

            return (
              <button
                key={iso}
                type="button"
                disabled={disabled}
                onClick={() => handleDayClick(iso)}
                onMouseEnter={() => {
                  if (pickingEnd && !disabled) setHoverDate(iso);
                }}
                title={isBlocked ? unavailableLabel : iso}
                className={`h-9 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                  isBlocked
                    ? 'bg-red-50 text-red-600 border border-red-200 line-through cursor-not-allowed'
                    : isPast
                      ? 'text-[#CBD5E1] cursor-not-allowed'
                      : isStart || isEnd
                        ? 'bg-[#0F1E36] text-white'
                        : inRange
                          ? 'bg-[#00B4D8]/20 text-[#0F1E36]'
                          : 'text-[#0F1E36] hover:bg-[#F1F5F9]'
                }`}
              >
                {cell.day}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#F1F5F9] text-[10px] text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-red-100 border border-red-300 inline-block" />
            <span>{unavailableLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-[#0F1E36] inline-block" />
            <span>Seleccionado</span>
          </span>
        </div>
      </div>

      {localWarning && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {localWarning}
        </p>
      )}
    </div>
  );
}
