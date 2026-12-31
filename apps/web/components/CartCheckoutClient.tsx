'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Calendar, MapPin, ShieldCheck, ShoppingCart } from 'lucide-react';
import { calculateExtrasTotalUsd } from '@kibo/domain';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useAuthStore } from '@/lib/use-auth-store';
import { useKiboStore } from '@/lib/use-kibo-store';
import { useTranslation } from '@/lib/LanguageContext';
import { fetchApprovedVehicleById } from '@/lib/vehicle-loader';
import {
  calculateTripDays,
  calculateTripPricing,
  getDefaultTripDates,
  type Vehicle,
} from '@/lib/rental-logic';

export default function CartCheckoutClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, language } = useTranslation();
  const { user, authLoading } = useAuthStore();
  const { allVehicles } = useKiboStore();

  const defaults = useMemo(() => getDefaultTripDates(), []);
  const vehicleId = searchParams.get('vehicleId') ?? '';
  const startDate = searchParams.get('start') || defaults.startDate;
  const endDate = searchParams.get('end') || defaults.endDate;
  const initialExtras = useMemo(() => {
    const raw = searchParams.get('extras') ?? '';
    const map: Record<string, number> = {};
    for (const part of raw.split(',')) {
      const [slug, qtyStr] = part.split(':');
      const qty = Number(qtyStr);
      if (slug && Number.isFinite(qty) && qty > 0) {
        map[slug] = Math.floor(qty);
      }
    }
    return map;
  }, [searchParams]);

  const storeMatch = useMemo(
    () => allVehicles.find((v) => v.id === vehicleId) ?? null,
    [allVehicles, vehicleId]
  );

  const [vehicle, setVehicle] = useState<Vehicle | null>(storeMatch);
  const [loading, setLoading] = useState<boolean>(Boolean(vehicleId) && !storeMatch);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedExtras, setSelectedExtras] = useState<Record<string, number>>(initialExtras);

  useEffect(() => {
    if (!vehicleId) {
      setLoading(false);
      return;
    }
    if (storeMatch) {
      setVehicle(storeMatch);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void fetchApprovedVehicleById(vehicleId)
      .then((v) => {
        if (active) setVehicle(v);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [vehicleId, storeMatch]);

  const days = useMemo(() => calculateTripDays(startDate, endDate), [startDate, endDate]);
  const pricing = useMemo(() => {
    if (!vehicle || days <= 0) return null;
    return calculateTripPricing({
      dailyRate: vehicle.dailyRate,
      days,
      protectionPlan: 'basica',
      depositAmount: vehicle.depositAmount,
    });
  }, [vehicle, days]);

  const vehicleExtras = useMemo(
    () => (vehicle?.catalogItems ?? []).filter((item) => item.itemType === 'vehicle_extra'),
    [vehicle]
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
  const totalPayableWithExtras = useMemo(() => {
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

  const handleProcessPayment = async () => {
    if (!vehicle || !pricing) return;
    if (!user) {
      router.push(
        `/login?next=${encodeURIComponent(`/cart?vehicleId=${vehicle.id}&start=${startDate}&end=${endDate}`)}`
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/bookings/create-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId: vehicle.id,
          startDate,
          endDate,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        bookingId?: string;
        error?: string;
        code?: string;
      };
      if (!res.ok || !data.ok || !data.bookingId) {
        throw new Error(data.error || 'No se pudo registrar la solicitud.');
      }
      router.push(`/pay/${encodeURIComponent(data.bookingId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error procesando solicitud.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      <Navbar />

      <main className="flex-1 py-10 sm:py-14">
        <div className="max-w-[920px] mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0086A8]">
                {t('bookingFlow.cartStepBadge')}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] mt-1 flex items-center gap-2.5">
                <ShoppingCart className="w-6 h-6 text-[#0086A8]" aria-hidden="true" />
                <span>{t('bookingFlow.cartTitle')}</span>
              </h1>
            </div>
            {vehicle && (
              <Link
                href={`/vehicles/${vehicle.id}?start=${encodeURIComponent(startDate)}&end=${encodeURIComponent(endDate)}`}
                className="text-xs font-semibold text-[#2B4C7E] hover:text-[#0F1E36] inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('bookingFlow.changeDates')}</span>
              </Link>
            )}
          </div>

          {loading || authLoading ? (
            <div className="h-64 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] animate-pulse" />
          ) : !vehicle || !pricing ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-[#0F1E36]">
                {t('bookingFlow.emptyCart')}
              </p>
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F1E36] text-white text-xs font-semibold"
              >
                <span>{t('bookingFlow.exploreBtn')}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex gap-4 items-start">
                  <div className="relative w-28 h-20 rounded-xl overflow-hidden bg-[#F1F5F9] shrink-0">
                    <Image
                      src={vehicle.imageUrl}
                      alt={vehicle.title}
                      fill
                      unoptimized
                      sizes="112px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0086A8]">{vehicle.category}</p>
                    <h2 className="font-display text-lg font-bold text-[#0F1E36] truncate">
                      {vehicle.title} ({vehicle.year})
                    </h2>
                    <p className="text-xs text-[#64748B] flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{vehicle.pickupZone}</span>
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-[#64748B] flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      {t('bookingFlow.pickup')}
                    </p>
                    <p className="font-bold text-[#0F1E36] mt-0.5 tabular-nums">{startDate}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B] flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      {t('bookingFlow.returnLabel')}
                    </p>
                    <p className="font-bold text-[#0F1E36] mt-0.5 tabular-nums">{endDate}</p>
                  </div>
                </div>

                {vehicleExtras.length > 0 && (
                  <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-2.5">
                    <p className="text-xs font-bold text-[#0F1E36]">
                      {language === 'en' ? 'Optional extras' : 'Extras opcionales'}
                    </p>
                    <div className="space-y-2">
                      {vehicleExtras.map((extra) => {
                        const qty = selectedExtras[extra.slug] ?? 0;
                        const checked = qty > 0;
                        return (
                          <label
                            key={extra.slug}
                            className="flex items-center justify-between gap-2 text-xs cursor-pointer"
                          >
                            <span className="flex items-center gap-2 text-[#0F1E36]">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleExtra(extra.slug)}
                                className="w-4 h-4 rounded border-[#CBD5E1] accent-[#0F1E36]"
                              />
                              <span className="font-medium">
                                {language === 'en' ? extra.labelEn : extra.labelEs}
                                {qty > 1 ? ` (×${qty})` : ''}
                              </span>
                            </span>
                            <span className="font-semibold text-[#0086A8] tabular-nums">
                              +${(extra.priceUsd * Math.max(1, qty)).toFixed(2)} USD
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {user && (
                  <div className="rounded-xl border border-[#E2E8F0] p-4 text-xs flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-[#0F1E36]">{t('bookingFlow.verifiedDriver')}: {user.fullName}</p>
                      <p className="text-[#64748B]">{user.email}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="md:col-span-5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#0F1E36]">
                  {t('bookingFlow.totalDetailTitle')}
                </h2>
                <div className="space-y-2 text-xs">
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
                  <div className="pt-3 border-t border-[#E2E8F0] flex justify-between text-base font-bold text-[#0F1E36]">
                    <span>{t('bookingFlow.totalPayable')}</span>
                    <span className="tabular-nums">${totalPayableWithExtras} USD</span>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleProcessPayment}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F1E36] hover:bg-[#2B4C7E] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>{submitting ? t('bookingFlow.registeringRequest') : t('bookingFlow.processPaymentBtn')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <p className="text-[11px] text-[#64748B] text-center">
                  {t('bookingFlow.pendingNotice')}
                </p>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
