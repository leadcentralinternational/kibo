'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, CreditCard, Upload } from 'lucide-react';
import { createBrowserSupabaseClient } from '@kibo/db';
import { getLocalTodayIso } from '@kibo/types';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useAuthStore } from '@/lib/use-auth-store';
import { useTranslation } from '@/lib/LanguageContext';
import { uploadPaymentReceipt } from '@/lib/storage-client';
import { resolveVehiclePhotoUrl } from '@/lib/rental-logic';

interface BookingPaymentRow {
  id: string;
  booking_code: string;
  status: string;
  days_count: number;
  daily_rate_usd: number;
  subtotal_usd: number;
  guest_service_fee_usd: number;
  security_deposit_usd: number;
  total_payable_usd: number;
  vehicles?: {
    id: string;
    make: string;
    model: string;
    year: number;
    city: string;
    vehicle_photos?: Array<{
      public_url?: string | null;
      object_key?: string | null;
      is_cover?: boolean;
    }>;
  } | null;
}

interface SystemPaymentMethod {
  id: string;
  name: string;
  fields_json: Array<{ label: string; value: string }>;
}

export default function BookingPaymentClient({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { user, authLoading } = useAuthStore();

  const [booking, setBooking] = useState<BookingPaymentRow | null>(null);
  const [methods, setMethods] = useState<SystemPaymentMethod[]>([]);
  const [selectedMethod, setSelectedMethod] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [paidAtDate, setPaidAtDate] = useState(getLocalTodayIso());
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paidDone, setPaidDone] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      setLoading(false);
      return;
    }
    let active = true;
    const supabase = createBrowserSupabaseClient();
    Promise.all([
      supabase
        .from('bookings')
        .select(
          'id, booking_code, status, days_count, daily_rate_usd, subtotal_usd, guest_service_fee_usd, security_deposit_usd, total_payable_usd, vehicles(id, make, model, year, city, vehicle_photos(public_url, object_key, is_cover))'
        )
        .eq('id', bookingId)
        .eq('guest_id', user.id)
        .maybeSingle(),
      supabase
        .from('payment_methods')
        .select('id, name, fields_json')
        .eq('is_active', true)
        .order('created_at', { ascending: true }),
    ])
      .then(([bookRes, methRes]) => {
        if (!active) return;
        if (bookRes.data) {
          setBooking(bookRes.data as unknown as BookingPaymentRow);
        }
        const rawMethods = (methRes.data ?? []) as SystemPaymentMethod[];
        const defaultMethods: SystemPaymentMethod[] = [
          {
            id: 'pago-movil',
            name: 'Pago Móvil',
            fields_json: [{ label: 'Info', value: t('bookingFlow.pmInstruction') }],
          },
          {
            id: 'transferencia',
            name: 'Transferencia Bancaria',
            fields_json: [{ label: 'Info', value: t('bookingFlow.pmInstruction') }],
          },
          {
            id: 'zelle',
            name: 'Zelle',
            fields_json: [{ label: 'Info', value: t('bookingFlow.zelleInstruction') }],
          },
          {
            id: 'paypal',
            name: 'PayPal',
            fields_json: [{ label: 'Info', value: t('bookingFlow.zelleInstruction') }],
          },
          {
            id: 'binance-pay',
            name: 'Binance Pay',
            fields_json: [{ label: 'Info', value: t('bookingFlow.binanceInstruction') }],
          },
        ];
        const mergedMethods = [...rawMethods];
        for (const def of defaultMethods) {
          const exists = mergedMethods.some(
            (m) => m.name.trim().toLowerCase() === def.name.trim().toLowerCase()
          );
          if (!exists) mergedMethods.push(def);
        }
        setMethods(mergedMethods);
        setSelectedMethod(mergedMethods[0]?.name ?? 'Pago Móvil');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId, user?.id, authLoading]);

  const handleSubmitReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !user) return;
    setError(null);
    if (!selectedMethod || referenceCode.trim().length < 4 || !receiptFile) {
      setError(t('bookingFlow.missingPaymentFieldsErr'));
      return;
    }

    setSubmitting(true);
    try {
      const { storagePath } = await uploadPaymentReceipt({
        userId: user.id,
        bookingCode: booking.booking_code,
        file: receiptFile,
      });

      const res = await fetch('/api/bookings/submit-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: booking.id,
          method: selectedMethod,
          referenceCode: referenceCode.trim(),
          paidAtDate,
          receiptStoragePath: storagePath,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo enviar el pago.');
      }
      setPaidDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('bookingFlow.submitPaymentErr'));
    } finally {
      setSubmitting(false);
    }
  };

  const activeMethodObj = methods.find((m) => m.name === selectedMethod);
  const coverPhoto =
    booking?.vehicles?.vehicle_photos?.find((p) => p.is_cover) ??
    booking?.vehicles?.vehicle_photos?.[0];
  const vehicleImage =
    resolveVehiclePhotoUrl(coverPhoto?.public_url, coverPhoto?.object_key) ??
    '/images/car_xc40_suv.jpg';

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      <Navbar />

      <main className="flex-1 py-10 sm:py-14">
        <div className="max-w-[820px] mx-auto px-4 sm:px-6 space-y-6">
          <Link
            href="/viajes"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B4C7E] hover:text-[#0F1E36]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t('bookingFlow.goToTrips')}</span>
          </Link>

          {loading || authLoading ? (
            <div className="h-64 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] animate-pulse" />
          ) : !user ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center space-y-3">
              <p className="text-sm font-semibold">{t('bookingFlow.loginToPay')}</p>
              <Link
                href={`/ingresar?next=${encodeURIComponent(`/pagar/${bookingId}`)}`}
                className="inline-flex px-5 py-2.5 rounded-xl bg-[#0F1E36] text-white text-xs font-semibold"
              >
                {t('bookingFlow.loginBtn')}
              </Link>
            </div>
          ) : !booking ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center">
              <p className="text-sm font-semibold">{t('bookingFlow.bookingNotFound')}</p>
            </div>
          ) : paidDone || booking.status !== 'pending_payment' ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" aria-hidden="true" />
              <h1 className="font-display text-xl font-bold text-[#0F1E36]">
                {t('bookingFlow.paymentReportedTitle')} · {booking.booking_code}
              </h1>
              <p className="text-sm text-[#475569]">
                {t('bookingFlow.paymentReportedDesc')}
              </p>
              <button
                type="button"
                onClick={() => router.push('/viajes')}
                className="mt-2 px-5 py-2.5 rounded-xl bg-[#0F1E36] text-white text-xs font-semibold"
              >
                {t('bookingFlow.viewMyTripsBtn')}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-16 h-12 rounded-lg overflow-hidden bg-[#F1F5F9] shrink-0">
                    <Image
                      src={vehicleImage}
                      alt={booking.vehicles ? `${booking.vehicles.make} ${booking.vehicles.model}` : 'KIBO'}
                      fill
                      unoptimized
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#0086A8]">
                      {t('bookingFlow.requestPendingBadge').replace('{code}', booking.booking_code)}
                    </p>
                    <h1 className="font-display text-xl font-bold text-[#0F1E36]">
                      {booking.vehicles
                        ? `${booking.vehicles.make} ${booking.vehicles.model} (${booking.vehicles.year})`
                        : t('bookingFlow.payTitleFallback')}
                    </h1>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#64748B]">{t('bookingFlow.totalPayable')}</p>
                  <p className="font-display text-2xl font-bold text-[#0F1E36] tabular-nums">
                    ${Number(booking.total_payable_usd).toFixed(2)} USD
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmitReceipt} className="space-y-5">
                <div>
                  <label htmlFor="pay-method" className="block text-xs font-semibold text-[#0F1E36]">
                    {t('bookingFlow.paymentMethodLabel')}
                  </label>
                  <select
                    id="pay-method"
                    value={selectedMethod}
                    onChange={(e) => setSelectedMethod(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 text-sm text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                  >
                    {methods.map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                {activeMethodObj && activeMethodObj.fields_json?.length > 0 && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5 text-xs">
                    {activeMethodObj.fields_json.map((f, idx) => (
                      <p key={idx} className="text-[#475569]">
                        <span className="font-semibold text-[#0F1E36]">{f.label}:</span> {f.value}
                      </p>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pay-ref" className="block text-xs font-semibold text-[#0F1E36]">
                      {t('bookingFlow.referenceLabel')}
                    </label>
                    <input
                      id="pay-ref"
                      type="text"
                      required
                      value={referenceCode}
                      onChange={(e) => setReferenceCode(e.target.value)}
                      placeholder={t('bookingFlow.referencePlaceholder')}
                      className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pay-date" className="block text-xs font-semibold text-[#0F1E36]">
                      {t('bookingFlow.paymentDateLabel')}
                    </label>
                    <input
                      id="pay-date"
                      type="date"
                      required
                      value={paidAtDate}
                      onChange={(e) => setPaidAtDate(e.target.value)}
                      className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#0F1E36] mb-1.5">
                    {t('bookingFlow.receiptLabel')}
                  </span>
                  <label
                    htmlFor="pay-receipt"
                    className="flex items-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#2B4C7E] text-xs font-medium text-[#0F1E36] cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {receiptFile ? receiptFile.name : t('bookingFlow.receiptPlaceholder')}
                    </span>
                  </label>
                  <input
                    id="pay-receipt"
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#00B4D8] hover:bg-[#00A2C4] disabled:opacity-60 text-[#0F1E36] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <CreditCard className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? t('bookingFlow.sendingReceipt') : t('bookingFlow.confirmPaymentBtn')}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
