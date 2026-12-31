'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Fuel,
  Gauge,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { createBrowserSupabaseClient } from '@kibo/db';
import { getLocalTodayIso } from '@kibo/types';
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

interface VehicleDetailClientProps {
  vehicleId: string;
}

export default function VehicleDetailClient({ vehicleId }: VehicleDetailClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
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

  const handleRequestVehicle = async () => {
    if (!vehicle) return;
    setRequestError(null);
    setNeedsValidationNotice(false);

    if (days <= 0) {
      setRequestError(t('bookingFlow.invalidDatesErr'));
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

      router.push(
        `/cart?vehicleId=${encodeURIComponent(vehicle.id)}&start=${encodeURIComponent(startDate)}&end=${encodeURIComponent(endDate)}`
      );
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="veh-start" className="block text-xs font-medium text-[#0F1E36]">
                    {t('bookingFlow.tripStart')}
                  </label>
                  <div className="mt-1 relative">
                    <Calendar
                      className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="veh-start"
                      type="date"
                      min={todayIso}
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        setRequestError(null);
                      }}
                      className="w-full min-h-[42px] pl-8 pr-2.5 py-2 text-xs text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="veh-end" className="block text-xs font-medium text-[#0F1E36]">
                    {t('bookingFlow.tripEnd')}
                  </label>
                  <div className="mt-1 relative">
                    <Calendar
                      className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="veh-end"
                      type="date"
                      min={startDate || todayIso}
                      value={endDate}
                      onChange={(e) => {
                        setEndDate(e.target.value);
                        setRequestError(null);
                      }}
                      className="w-full min-h-[42px] pl-8 pr-2.5 py-2 text-xs text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                    />
                  </div>
                </div>
              </div>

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
                  <div className="pt-2 border-t border-[#E2E8F0] flex justify-between text-sm font-bold text-[#0F1E36]">
                    <span>{t('bookingFlow.estimatedTotal')}</span>
                    <span className="tabular-nums">${pricing.totalDueNow} USD</span>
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
