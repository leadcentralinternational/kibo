'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Fuel,
  Gauge,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { createBrowserSupabaseClient } from '@kibo/db';
import {
  calculateExtrasTotalUsd,
  VEHICLE_CATALOG_CATEGORY_LABELS,
  type VehicleCatalogCategory,
  type VehicleCatalogDisplayItem,
} from '@kibo/domain';
import { getLocalTodayIso } from '@kibo/types';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import AirlineDateRangePicker from '@/components/AirlineDateRangePicker';
import { useAuthStore } from '@/lib/use-auth-store';
import { useKiboStore } from '@/lib/use-kibo-store';
import { useTranslation } from '@/lib/LanguageContext';
import { fetchApprovedVehicleById } from '@/lib/vehicle-loader';
import { doesRangeOverlapBlocked, type DateRange } from '@/lib/availability';
import {
  calculateTripDays,
  calculateTripPricing,
  getDefaultTripDates,
  type Vehicle,
} from '@/lib/rental-logic';

interface VehicleDetailClientProps {
  vehicleId: string;
}

export default function VehicleDetailClient({ vehicleId }: VehicleDetailClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, language } = useTranslation();
  const { user } = useAuthStore();
  const { allVehicles } = useKiboStore();

  const defaults = useMemo(() => getDefaultTripDates(), []);
  const initialStart = searchParams.get('start') || defaults.startDate;
  const initialEnd = searchParams.get('end') || defaults.endDate;

  const storeMatch = useMemo(
    () => allVehicles.find((v) => v.id === vehicleId) ?? null,
    [allVehicles, vehicleId]
  );

  const [vehicle, setVehicle] = useState<Vehicle | null>(storeMatch);
  const [loading, setLoading] = useState<boolean>(!storeMatch);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [needsValidationNotice, setNeedsValidationNotice] = useState(false);
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const [blockedRanges, setBlockedRanges] = useState<DateRange[]>([]);
  const [selectedExtras, setSelectedExtras] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    fetch(`/api/vehicles/${encodeURIComponent(vehicleId)}/availability`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; blockedRanges?: DateRange[] } | null) => {
        if (!active || !data?.ok || !Array.isArray(data.blockedRanges)) return;
        setBlockedRanges(data.blockedRanges);
        setStartDate((currStart) => {
          setEndDate((currEnd) => {
            if (
              currStart &&
              currEnd &&
              doesRangeOverlapBlocked(currStart, currEnd, data.blockedRanges!)
            ) {
              return '';
            }
            return currEnd;
          });
          if (
            currStart &&
            data.blockedRanges!.some((r) => currStart >= r.start && currStart < r.end)
          ) {
            return '';
          }
          return currStart;
        });
      })
      .catch(() => {
        // Ignore availability fetch failure
      });
    return () => {
      active = false;
    };
  }, [vehicleId]);

  useEffect(() => {
    if (storeMatch) {
      setVehicle(storeMatch);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void fetchApprovedVehicleById(vehicleId)
      .then((v) => {
        if (!active) return;
        setVehicle(v);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [vehicleId, storeMatch]);

  const todayIso = getLocalTodayIso();
  const days = useMemo(() => calculateTripDays(startDate, endDate), [startDate, endDate]);
  const pricing = useMemo(() => {
    if (!vehicle) return null;
    return calculateTripPricing({
      dailyRate: vehicle.dailyRate,
      days: Math.max(1, days),
      protectionPlan: 'basica',
      depositAmount: vehicle.depositAmount,
    });
  }, [vehicle, days]);

  const catalogItems = useMemo(() => vehicle?.catalogItems ?? [], [vehicle]);
  const groupDisplayByCategory = (items: VehicleCatalogDisplayItem[]) => {
    const map = new Map<VehicleCatalogCategory, VehicleCatalogDisplayItem[]>();
    for (const item of items) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries()).map(([category, groupItems]) => ({
      category,
      items: groupItems,
    }));
  };
  const vehicleFeatureGroups = useMemo(
    () =>
      groupDisplayByCategory(
        catalogItems.filter((item) => item.itemType === 'vehicle_feature')
      ),
    [catalogItems]
  );
  const tripIncludedGroups = useMemo(
    () =>
      groupDisplayByCategory(
        catalogItems.filter((item) => item.itemType === 'trip_included')
      ),
    [catalogItems]
  );
  const vehicleExtras = useMemo(
    () => catalogItems.filter((item) => item.itemType === 'vehicle_extra'),
    [catalogItems]
  );
  const extrasTotalUsd = useMemo(
    () =>
      calculateExtrasTotalUsd(
        vehicleExtras.map((extra) => ({
          priceUsd: extra.priceUsd,
          quantity: selectedExtras[extra.slug] ?? 0,
        }))
      ),
    [vehicleExtras, selectedExtras]
  );
  const totalEstimatedWithExtras = useMemo(() => {
    if (!pricing) return 0;
    return Number((pricing.totalDueNow + extrasTotalUsd).toFixed(2));
  }, [pricing, extrasTotalUsd]);

  const toggleExtra = (slug: string) => {
    setSelectedExtras((prev) => {
      const next = { ...prev };
      if (next[slug]) {
        delete next[slug];
      } else {
        next[slug] = 1;
      }
      return next;
    });
  };

  const setExtraQty = (slug: string, qty: number) => {
    setSelectedExtras((prev) => {
      const next = { ...prev };
      if (qty <= 0) {
        delete next[slug];
      } else {
        next[slug] = qty;
      }
      return next;
    });
  };

  const handleRequestVehicle = async () => {
    if (!vehicle) return;
    setRequestError(null);
    setNeedsValidationNotice(false);

    if (days <= 0) {
      setRequestError(t('bookingFlow.invalidDatesErr'));
      return;
    }

    if (doesRangeOverlapBlocked(startDate, endDate, blockedRanges)) {
      setRequestError('El vehículo no está disponible en las fechas seleccionadas.');
      return;
    }

    if (!user) {
      router.push(
        `/login?next=${encodeURIComponent(`/vehicles/${vehicle.id}?start=${startDate}&end=${endDate}`)}`
      );
      return;
    }

    setCheckingEligibility(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { data: clientRow } = await supabase
        .from('clients')
        .select('identity_status, driving_status')
        .eq('id', user.id)
        .maybeSingle();

      if (
        !clientRow ||
        clientRow.identity_status !== 'approved' ||
        clientRow.driving_status !== 'approved'
      ) {
        setNeedsValidationNotice(true);
        return;
      }

      const extrasParam = Object.entries(selectedExtras)
        .filter(([, qty]) => qty > 0)
        .map(([slug, qty]) => `${slug}:${qty}`)
        .join(',');
      const cartUrl = `/cart?vehicleId=${encodeURIComponent(vehicle.id)}&start=${encodeURIComponent(startDate)}&end=${encodeURIComponent(endDate)}${
        extrasParam ? `&extras=${encodeURIComponent(extrasParam)}` : ''
      }`;
      router.push(cartUrl);
    } catch {
      setRequestError(t('bookingFlow.verifyCheckErr'));
    } finally {
      setCheckingEligibility(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
        <Navbar />
        <main className="flex-1 py-12">
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6 space-y-6 animate-pulse">
            <div className="h-6 w-40 rounded bg-[#F1F5F9]" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 h-80 rounded-2xl bg-[#F1F5F9]" />
              <div className="lg:col-span-5 h-80 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]" />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!vehicle || !pricing) {
    return (
      <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
        <Navbar />
        <main className="flex-1 py-16 px-4 text-center max-w-lg mx-auto">
          <h1 className="font-display text-2xl font-bold text-[#0F1E36]">
            {t('bookingFlow.vehicleUnavailableTitle')}
          </h1>
          <p className="mt-2 text-sm text-[#64748B]">
            {t('bookingFlow.vehicleUnavailableDesc')}
          </p>
          <Link
            href="/explore"
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F1E36] text-white text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t('bookingFlow.backToCatalog')}</span>
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const photos =
    vehicle.images && vehicle.images.length > 0 ? vehicle.images : [vehicle.imageUrl];
  const currentPhoto = photos[activePhotoIndex % photos.length] ?? vehicle.imageUrl;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      <Navbar />

      <main className="flex-1 py-8 sm:py-12">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 space-y-6">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B4C7E] hover:text-[#0F1E36]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t('bookingFlow.backToExplore')}</span>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Gallery & Vehicle Info */}
            <div className="lg:col-span-7 space-y-6">
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#F1F5F9] border border-[#E2E8F0]">
                <Image
                  src={currentPhoto}
                  alt={vehicle.title}
                  fill
                  unoptimized
                  priority
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  className="object-cover"
                />
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label={t('bookingFlow.prevPhoto')}
                      onClick={() =>
                        setActivePhotoIndex((i) => (i - 1 + photos.length) % photos.length)
                      }
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#0F1E36] flex items-center justify-center shadow"
                    >
                      <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('bookingFlow.nextPhoto')}
                      onClick={() => setActivePhotoIndex((i) => (i + 1) % photos.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#0F1E36] flex items-center justify-center shadow"
                    >
                      <ChevronRight className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>

              {photos.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {photos.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActivePhotoIndex(idx)}
                      className={`relative w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 ${
                        idx === activePhotoIndex ? 'border-[#00B4D8]' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <Image
                        src={url}
                        alt={`${vehicle.title} ${idx + 1}`}
                        fill
                        unoptimized
                        sizes="80px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#0F1E36] font-semibold">
                    {vehicle.category}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0086A8]" aria-hidden="true" />
                    {vehicle.city}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#0F1E36] font-semibold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {vehicle.rating.toFixed(1)}
                  </span>
                </div>

                <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#0F1E36]">
                  {vehicle.title} <span className="text-[#64748B] font-normal">({vehicle.year})</span>
                </h1>
                <p className="mt-3 text-sm text-[#475569] leading-relaxed">
                  {vehicle.description}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('bookingFlow.transmission')}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#0F1E36]">{vehicle.transmission}</p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <Fuel className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('bookingFlow.fuel')}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#0F1E36]">{vehicle.fuel}</p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('bookingFlow.seats')}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#0F1E36]">
                    {vehicle.seats} {t('bookingFlow.people')}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('bookingFlow.host')}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#0F1E36] truncate">{vehicle.hostName}</p>
                </div>
              </div>

              {/* Características del vehículo (#206) */}
              {vehicleFeatureGroups.length > 0 && (
                <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#0086A8]" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-[#0F1E36]">
                      {language === 'en' ? 'Vehicle features' : 'Características del vehículo'}
                    </h2>
                  </div>
                  <div className="space-y-3.5">
                    {vehicleFeatureGroups.map(({ category, items }) => {
                      const catLabel = VEHICLE_CATALOG_CATEGORY_LABELS[category];
                      return (
                        <div key={category} className="space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                            {language === 'en' ? catLabel.en : catLabel.es}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {items.map((item) => (
                              <span
                                key={item.slug}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F1E36]"
                              >
                                <Check className="w-3.5 h-3.5 text-[#0086A8]" aria-hidden="true" />
                                <span>{language === 'en' ? item.labelEn : item.labelEs}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Incluido en tu viaje (#206) */}
              {tripIncludedGroups.length > 0 && (
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-[#0F1E36]">
                      {language === 'en' ? 'Included with your trip' : 'Incluido en tu viaje'}
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {tripIncludedGroups.map(({ category, items }) => {
                      const catLabel = VEHICLE_CATALOG_CATEGORY_LABELS[category];
                      return (
                        <div key={category} className="space-y-1.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                            {language === 'en' ? catLabel.en : catLabel.es}
                          </p>
                          <ul className="space-y-1.5">
                            {items.map((item) => (
                              <li
                                key={item.slug}
                                className="flex items-center gap-2 text-xs font-medium text-[#0F1E36]"
                              >
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                                <span>{language === 'en' ? item.labelEn : item.labelEs}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Extras opcionales (#206) */}
              {vehicleExtras.length > 0 && (
                <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0F1E36]">
                      {language === 'en' ? 'Optional extras' : 'Extras opcionales'}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {language === 'en'
                        ? 'Add optional services offered by the host to your trip.'
                        : 'Agrega servicios opcionales ofrecidos por el anfitrión a tu viaje.'}
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    {vehicleExtras.map((extra) => {
                      const qty = selectedExtras[extra.slug] ?? 0;
                      const checked = qty > 0;
                      const maxQty = Math.max(1, extra.quantity || 1);
                      return (
                        <div
                          key={extra.slug}
                          className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                            checked
                              ? 'border-[#0086A8] bg-[#F0F9FF]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC]'
                          }`}
                        >
                          <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleExtra(extra.slug)}
                              className="w-4 h-4 rounded border-[#CBD5E1] accent-[#0F1E36]"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#0F1E36]">
                                {language === 'en' ? extra.labelEn : extra.labelEs}
                              </p>
                              <p className="text-[11px] text-[#64748B]">
                                +${extra.priceUsd.toFixed(2)} USD
                              </p>
                            </div>
                          </label>
                          {checked && maxQty > 1 && (
                            <select
                              aria-label={language === 'en' ? extra.labelEn : extra.labelEs}
                              value={qty}
                              onChange={(e) => setExtraQty(extra.slug, Number(e.target.value))}
                              className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs font-semibold text-[#0F1E36]"
                            >
                              {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
                                <option key={n} value={n}>
                                  ×{n}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>

            {/* Right: Dates + Summary + Solicitar */}
            <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-5 lg:sticky lg:top-24">
              <div className="flex items-baseline justify-between border-b border-[#E2E8F0] pb-4">
                <div>
                  <span className="font-display text-2xl font-bold text-[#0F1E36] tabular-nums">
                    ${vehicle.dailyRate}
                  </span>
                  <span className="text-xs text-[#64748B]"> {t('bookingFlow.perDay')}</span>
                </div>
                <span className="text-xs font-semibold text-[#0086A8]">
                  {vehicle.pickupZone}
                </span>
              </div>

              <AirlineDateRangePicker
                minDate={todayIso}
                startDate={startDate}
                endDate={endDate}
                blockedRanges={blockedRanges}
                startLabel={t('bookingFlow.tripStart')}
                endLabel={t('bookingFlow.tripEnd')}
                onChange={({ startDate: nextStart, endDate: nextEnd }) => {
                  setStartDate(nextStart);
                  setEndDate(nextEnd);
                  setRequestError(null);
                }}
              />

              {days > 0 && (
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2 text-xs">
                  <div className="flex justify-between text-[#475569]">
                    <span>
                      ${vehicle.dailyRate} × {days} {days === 1 ? t('bookingFlow.daySingular') : t('bookingFlow.dayPlural')}
                    </span>
                    <span className="font-semibold text-[#0F1E36] tabular-nums">
                      ${pricing.baseSubtotal} USD
                    </span>
                  </div>
                  <div className="flex justify-between text-[#475569]">
                    <span>{t('bookingFlow.serviceFee')}</span>
                    <span className="font-semibold text-[#0F1E36] tabular-nums">
                      ${pricing.serviceFee} USD
                    </span>
                  </div>
                  <div className="flex justify-between text-[#475569]">
                    <span>{t('bookingFlow.deposit')}</span>
                    <span className="font-semibold text-[#0F1E36] tabular-nums">
                      ${pricing.refundableDeposit} USD
                    </span>
                  </div>
                  {extrasTotalUsd > 0 && (
                    <div className="flex justify-between text-[#0086A8]">
                      <span>{language === 'en' ? 'Optional extras' : 'Extras opcionales'}</span>
                      <span className="font-semibold tabular-nums">
                        +${extrasTotalUsd.toFixed(2)} USD
                      </span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-[#E2E8F0] flex justify-between text-sm font-bold text-[#0F1E36]">
                    <span>{t('bookingFlow.estimatedTotal')}</span>
                    <span className="tabular-nums">${totalEstimatedWithExtras} USD</span>
                  </div>
                </div>
              )}

              {requestError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {requestError}
                </div>
              )}

              {needsValidationNotice && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="text-xs text-amber-950">
                      <p className="font-bold">{t('bookingFlow.validationRequiredTitle')}</p>
                      <p className="mt-0.5 text-amber-900">
                        {t('bookingFlow.validationRequiredDesc')}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/profile/identity#nivel-1"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold"
                  >
                    <span>{t('bookingFlow.completeValidationCta')}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}

              <button
                type="button"
                disabled={checkingEligibility}
                onClick={handleRequestVehicle}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#00B4D8] hover:bg-[#00A2C4] disabled:opacity-60 text-[#0F1E36] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{checkingEligibility ? t('bookingFlow.checking') : t('bookingFlow.requestBtn')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
