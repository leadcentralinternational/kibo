'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Phone,
  MessageSquare,
  Send,
  ShieldCheck,
  CheckCircle2,
  Gauge,
  Fuel,
  FileText,
  ZoomIn,
  Camera,
  Clock,
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import { createBrowserSupabaseClient } from '@kibo/db';
import CameraCaptureInput from '@/components/CameraCaptureInput';
import ImageLightbox, { type LightboxImageItem } from '@/components/ImageLightbox';
import { useNotifications } from '@/components/NotificationsProvider';
import { useTranslation } from '@/lib/LanguageContext';

interface DbBookingRow {
  id: string;
  booking_code: string;
  vehicle_id: string;
  guest_id: string;
  host_id: string;
  status: string;
  total_payable_usd: number;
  days_count: number;
  created_at: string;
}

interface CounterpartInfo {
  full_name: string;
  phone_whatsapp: string | null;
}

interface ChatMessage {
  id: string;
  sender_id: string;
  sender_role?: 'user' | 'admin';
  body: string;
  created_at: string;
}

interface AppealAttachment {
  path: string;
  name: string;
  kind: 'image' | 'video' | string;
  contentType?: string;
  signedUrl?: string | null;
}

interface AppealDispute {
  id: string;
  dispute_code: string;
  status: string;
  description: string;
  created_at: string;
}

interface AppealMessage {
  id: string;
  sender_id: string;
  sender_role: 'host' | 'guest' | 'admin';
  body: string;
  attachments_json?: AppealAttachment[];
  created_at: string;
}

interface InspectionRow {
  id: string;
  inspection_type: 'check_in' | 'check_out';
  odometer_km: number;
  fuel_level_eighths: number;
  notes: string | null;
  photos_json: { angle: string; storage_path: string }[];
  confirmed_by_host_at: string | null;
  confirmed_by_guest_at: string | null;
}

const REQUIRED_ANGLES = [
  { key: 'dashboard_fuel', label: 'Tablero encendido (tanque full)' },
  { key: 'bodywork', label: 'Carrocería exterior' },
  { key: 'interior', label: 'Interior y asientos' },
  { key: 'trunk', label: 'Baúl / maletero' },
] as const;

const ANGLE_LABEL_MAP: Record<string, string> = {
  dashboard_fuel: 'Tablero encendido (combustible)',
  bodywork: 'Carrocería exterior',
  interior: 'Interior y asientos',
  trunk: 'Baúl / maletero',
};
const BOOKING_STATUS_LABELS: Record<string, string> = {
  requested: 'Solicitada',
  pending_payment: 'Pendiente de pago',
  payment_under_review: 'Pago en revisión',
  confirmed: 'Confirmada',
  in_progress: 'En curso',
  completed: 'Completada',
  closed: 'Cerrada',
  disputed: 'En disputa',
  cancelled: 'Cancelada',
  rejected: 'Rechazada',
  expired: 'Expirada',
};

const PROCESS_STEPS = [
  { key: 'requested', label: 'Solicitud' },
  { key: 'pending_payment', label: 'Pago pendiente' },
  { key: 'payment_under_review', label: 'En revisión' },
  { key: 'confirmed', label: 'Confirmada' },
  { key: 'in_progress', label: 'En curso' },
  { key: 'completed', label: 'Completada' },
] as const;

function getProcessStepIndex(status: string): number {
  if (status === 'requested') return 0;
  if (status === 'pending_payment') return 1;
  if (status === 'payment_under_review') return 2;
  if (status === 'confirmed') return 3;
  if (status === 'in_progress') return 4;
  if (status === 'completed' || status === 'closed') return 5;
  return -1;
}


function InspectionEvidenceCard({
  title,
  inspection,
  previousInspection,
  onOpenLightbox,
}: {
  title: string;
  inspection: InspectionRow;
  previousInspection?: InspectionRow | null;
  onOpenLightbox: (images: LightboxImageItem[], initialIndex: number) => void;
}) {
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingPhotos, setLoadingPhotos] = useState(true);

  const photosList = Array.isArray(inspection.photos_json) ? inspection.photos_json : [];
  const pathsKey = photosList.map((p) => p.storage_path).join('|');

  useEffect(() => {
    let active = true;
    const paths = photosList.map((p) => p.storage_path).filter(Boolean);
    if (paths.length === 0) {
      setLoadingPhotos(false);
      return;
    }

    setLoadingPhotos(true);
    const supabase = createBrowserSupabaseClient();
    void supabase.storage
      .from('trip-inspections')
      .createSignedUrls(paths, 3600)
      .then(({ data }) => {
        if (!active) return;
        const map: Record<string, string> = {};
        for (const item of data ?? []) {
          if (item.path && item.signedUrl) {
            map[item.path] = item.signedUrl;
          }
        }
        setSignedUrls(map);
        setLoadingPhotos(false);
      })
      .catch(() => {
        if (active) setLoadingPhotos(false);
      });

    return () => {
      active = false;
    };
  }, [inspection.id, pathsKey]);

  const kmDelta =
    previousInspection != null
      ? inspection.odometer_km - previousInspection.odometer_km
      : null;

  const lightboxGallery: LightboxImageItem[] = photosList
    .filter((p) => Boolean(signedUrls[p.storage_path]))
    .map((p) => ({
      src: signedUrls[p.storage_path],
      alt: ANGLE_LABEL_MAP[p.angle] ?? p.angle,
      caption: `${title} · ${ANGLE_LABEL_MAP[p.angle] ?? p.angle}`,
    }));

  const fuelEighths = Math.max(0, Math.min(8, Number(inspection.fuel_level_eighths) || 0));

  return (
    <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
        <p className="text-xs font-bold text-[#0F1E36]">{title}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span
            className={`px-2 py-0.5 rounded-full font-semibold ${
              inspection.confirmed_by_host_at
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            Anfitrión: {inspection.confirmed_by_host_at ? 'Confirmado' : 'Pendiente'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-semibold ${
              inspection.confirmed_by_guest_at
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            Conductor: {inspection.confirmed_by_guest_at ? 'Confirmado' : 'Pendiente'}
          </span>
        </div>
      </div>

      {/* Telemetry metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
            <Gauge className="w-3.5 h-3.5 text-[#2B4C7E]" aria-hidden="true" />
            <span>Odómetro registrado</span>
          </div>
          <p className="mt-1 text-base font-bold text-[#0F1E36] tabular-nums">
            {inspection.odometer_km.toLocaleString('es-VE')} km
          </p>
          {kmDelta !== null && (
            <p className="mt-0.5 text-[11px] font-medium text-[#0086A8] tabular-nums">
              {kmDelta >= 0
                ? `+${kmDelta.toLocaleString('es-VE')} km recorridos en este viaje`
                : `Diferencia vs entrega: ${kmDelta.toLocaleString('es-VE')} km`}
            </p>
          )}
        </div>

        <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <Fuel className="w-3.5 h-3.5 text-[#2B4C7E]" aria-hidden="true" />
              <span>Nivel de combustible</span>
            </span>
            <span className="font-bold text-[#0F1E36] tabular-nums">
              {fuelEighths}/8 {fuelEighths === 8 ? '(Full)' : ''}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-8 gap-1" aria-hidden="true">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className={`h-2.5 rounded-sm ${
                  idx < fuelEighths ? 'bg-[#00B4D8]' : 'bg-[#E2E8F0]'
                }`}
              />
            ))}
          </div>
          {previousInspection != null &&
            previousInspection.fuel_level_eighths !== inspection.fuel_level_eighths && (
              <p className="mt-1 text-[11px] text-amber-700 font-medium">
                Entrega inicial: {previousInspection.fuel_level_eighths}/8
              </p>
            )}
        </div>
      </div>

      {/* Observations / notes */}
      <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B]">
          <FileText className="w-3.5 h-3.5 text-[#2B4C7E]" aria-hidden="true" />
          <span>Observaciones registradas</span>
        </p>
        <p className="mt-1 text-[#0F1E36] leading-relaxed">
          {inspection.notes && inspection.notes.trim().length > 0
            ? inspection.notes
            : 'Sin observaciones adicionales registradas.'}
        </p>
      </div>

      {/* Captured camera evidence photos */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-[#0F1E36] inline-flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-[#0086A8]" aria-hidden="true" />
            <span>Evidencia fotográfica capturada en vivo ({photosList.length})</span>
          </p>
          <span className="text-[11px] text-[#64748B]">
            Haz clic en cualquier foto para ampliar con zoom
          </span>
        </div>

        {loadingPhotos ? (
          <div className="grid grid-cols-2 gap-2.5">
            {Array.from({ length: Math.max(4, photosList.length) }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[4/3] rounded-lg bg-[#E2E8F0] animate-pulse"
              />
            ))}
          </div>
        ) : photosList.length === 0 ? (
          <p className="text-xs text-[#64748B]">No se registraron fotografías.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {photosList.map((photo) => {
              const url = signedUrls[photo.storage_path];
              const label = ANGLE_LABEL_MAP[photo.angle] ?? photo.angle;
              const galleryIdx = lightboxGallery.findIndex((item) => item.src === url);
              return (
                <div
                  key={`${photo.angle}-${photo.storage_path}`}
                  className="rounded-lg border border-[#E2E8F0] overflow-hidden bg-[#F8FAFC]"
                >
                  {url ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenLightbox(lightboxGallery, galleryIdx >= 0 ? galleryIdx : 0)
                      }
                      className="group relative block w-full aspect-[4/3] overflow-hidden cursor-zoom-in"
                      aria-label={`Ampliar ${label}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={label}
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 flex items-center justify-center transition-colors">
                        <span className="px-2 py-1 rounded-full bg-black/70 text-white text-[11px] font-semibold inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ampliar</span>
                        </span>
                      </span>
                    </button>
                  ) : (
                    <div className="aspect-[4/3] flex items-center justify-center text-[11px] text-[#94A3B8] px-2 text-center">
                      No se pudo cargar esta foto
                    </div>
                  )}
                  <p className="px-2.5 py-1.5 text-[11px] font-medium text-[#0F1E36] truncate border-t border-[#E2E8F0] bg-white">
                    {label}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function TripExecutionPanel({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const { lastEventTick } = useNotifications();
  const [bookings, setBookings] = useState<DbBookingRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [counterpart, setCounterpart] = useState<CounterpartInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [appealDispute, setAppealDispute] = useState<AppealDispute | null>(null);
  const [appealMessages, setAppealMessages] = useState<AppealMessage[]>([]);
  const [appealDraft, setAppealDraft] = useState('');
  const [appealAttachments, setAppealAttachments] = useState<AppealAttachment[]>([]);
  const [appealBusy, setAppealBusy] = useState(false);
  const [appealUploading, setAppealUploading] = useState(false);
  const [appealError, setAppealError] = useState<string | null>(null);
  const [inspections, setInspections] = useState<InspectionRow[]>([]);

  const [odometer, setOdometer] = useState('');
  const [fuelEighths, setFuelEighths] = useState('8');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    images: LightboxImageItem[];
    initialIndex: number;
  } | null>(null);

  const loadBookings = async () => {
    const supabase = createBrowserSupabaseClient();
    const { data } = await supabase
      .from('bookings')
      .select('id, booking_code, vehicle_id, guest_id, host_id, status, total_payable_usd, days_count, created_at')
      .or(`guest_id.eq.${userId},host_id.eq.${userId}`)
      .order('created_at', { ascending: false });

    const list = (data ?? []) as DbBookingRow[];
    setBookings(list);
    if (!selectedId && list.length > 0) {
      setSelectedId(list[0].id);
    }
  };

  useEffect(() => {
    let active = true;
    const supabase = createBrowserSupabaseClient();

    const syncBookings = async () => {
      if (!active) return;
      await loadBookings();
    };

    void syncBookings();

    const channel = supabase
      .channel(`user-bookings-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `guest_id=eq.${userId}` },
        () => void syncBookings()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `host_id=eq.${userId}` },
        () => void syncBookings()
      )
      .subscribe();

    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncBookings();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
      void supabase.removeChannel(channel);
    };
  }, [userId, lastEventTick]);

  const activeBooking = bookings.find((b) => b.id === selectedId) ?? null;
  const isHost = activeBooking ? activeBooking.host_id === userId : false;
  const [detailsTick, setDetailsTick] = useState(0);

  const isPaidAndOpen = activeBooking
    ? ['confirmed', 'in_progress', 'completed', 'closed', 'disputed'].includes(activeBooking.status)
    : false;

  useEffect(() => {
    if (!activeBooking) return;
    let active = true;
    const supabase = createBrowserSupabaseClient();

    const loadDetails = async () => {
      const [msgRes, inspRes, cpRes, appealRes] = await Promise.all([
        supabase
          .from('messages')
          .select('*')
          .eq('booking_id', activeBooking.id)
          .order('created_at', { ascending: true }),
        supabase
          .from('booking_inspections')
          .select('*')
          .eq('booking_id', activeBooking.id),
        isPaidAndOpen
          ? supabase.rpc('get_booking_counterpart_contact', {
              p_booking_id: activeBooking.id,
            })
          : Promise.resolve({ data: null }),
        fetch(`/api/trips/appeal/message?bookingId=${encodeURIComponent(activeBooking.id)}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      if (!active) return;
      if (msgRes.data) setMessages(msgRes.data as ChatMessage[]);
      if (inspRes.data) setInspections(inspRes.data as InspectionRow[]);
      const cpRow = Array.isArray(cpRes.data) ? cpRes.data[0] : cpRes.data;
      if (cpRow) setCounterpart(cpRow as CounterpartInfo);
      else setCounterpart(null);
      if (appealRes?.ok) {
        setAppealDispute(appealRes.dispute ?? null);
        setAppealMessages(appealRes.messages ?? []);
      } else {
        setAppealDispute(null);
        setAppealMessages([]);
      }
    };

    void loadDetails();

    const channel = supabase
      .channel(`booking-chat-${activeBooking.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `booking_id=eq.${activeBooking.id}`,
        },
        () => {
          void loadDetails();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'booking_inspections',
          filter: `booking_id=eq.${activeBooking.id}`,
        },
        () => {
          void loadDetails();
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [activeBooking?.id, activeBooking?.status, isHost, isPaidAndOpen, detailsTick]);

  if (bookings.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-16 text-center">
        <h2 className="font-display text-lg font-bold text-[#0F1E36]">
          Todavía no tienes reservas registradas
        </h2>
        <p className="mt-2 text-sm text-[#64748B] max-w-md mx-auto">
          Explora la flota disponible, selecciona tus fechas y reserva con pago protegido en minutos.
        </p>
        <a
          href="/explore"
          className="mt-6 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#0F1E36] text-white text-sm font-semibold hover:bg-[#2B4C7E] transition-colors inline-flex items-center gap-2"
        >
          Explorar vehículos →
        </a>
      </div>
    );
  }

  const checkInRow = inspections.find((i) => i.inspection_type === 'check_in');
  const checkOutRow = inspections.find((i) => i.inspection_type === 'check_out');

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBooking || !chatDraft.trim()) return;
    const supabase = createBrowserSupabaseClient();
    const { data } = await supabase
      .from('messages')
      .insert({
        booking_id: activeBooking.id,
        sender_id: userId,
        body: chatDraft.trim(),
      })
      .select('id, sender_id, body, created_at')
      .single();

    if (data) {
      setMessages((prev) => [...prev, data as ChatMessage]);
    }
    setChatDraft('');
  };

  const handlePublishInspection = async (kind: 'check_in' | 'check_out') => {
    if (!activeBooking) return;
    setFormNotice(null);
    const odo = Number(odometer);
    if (odometer.trim() === '' || !Number.isInteger(odo) || odo < 0) {
      setFormNotice('Ingresa el kilometraje entero actual del tablero (0 o mayor).');
      return;
    }
    const missing = REQUIRED_ANGLES.find((a) => !photos[a.key]);
    if (missing) {
      setFormNotice(`Falta capturar con cámara: ${missing.label}`);
      return;
    }

    const supabase = createBrowserSupabaseClient();
    const now = new Date().toISOString();
    const photosArr = REQUIRED_ANGLES.map((a) => ({
      angle: a.key,
      storage_path: photos[a.key],
    }));

    const { error } = await supabase.from('booking_inspections').insert({
      booking_id: activeBooking.id,
      inspection_type: kind,
      odometer_km: odo,
      fuel_level_eighths: Number(fuelEighths),
      notes: notes.trim() || null,
      photos_json: photosArr,
      confirmed_by_host_at: kind === 'check_in' ? now : null,
      confirmed_by_guest_at: kind === 'check_out' ? now : null,
    });

    if (error) {
      setFormNotice(error.message);
      return;
    }

    setOdometer('');
    setNotes('');
    setPhotos({});
    setFormNotice(
      kind === 'check_in'
        ? 'Formulario de entrega publicado. Esperando aceptación del conductor.'
        : 'Formulario de devolución publicado. Esperando aceptación del anfitrión.'
    );
    await loadBookings();
    setDetailsTick((t) => t + 1);
  };

  const handleAcceptInspection = async (
    inspection: InspectionRow,
    kind: 'check_in' | 'check_out'
  ) => {
    if (!activeBooking) return;
    setFormNotice(null);
    const supabase = createBrowserSupabaseClient();
    const now = new Date().toISOString();

    const { error: inspErr } = await supabase
      .from('booking_inspections')
      .update(
        kind === 'check_in'
          ? { confirmed_by_guest_at: now }
          : { confirmed_by_host_at: now }
      )
      .eq('id', inspection.id);

    if (inspErr) {
      setFormNotice(inspErr.message);
      return;
    }

    const { error: bkErr } = await supabase
      .from('bookings')
      .update({
        status: kind === 'check_in' ? 'in_progress' : 'completed',
        updated_at: now,
      })
      .eq('id', activeBooking.id);

    if (bkErr) {
      setFormNotice(bkErr.message);
      return;
    }

    await loadBookings();
    setDetailsTick((t) => t + 1);
  };

  const handleReceiveAndAppeal = async (
    inspection: InspectionRow,
    kind: 'check_in' | 'check_out'
  ) => {
    if (!activeBooking) return;
    setAppealError(null);
    setAppealBusy(true);
    try {
      const res = await fetch('/api/trips/appeal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: activeBooking.id,
          inspectionId: inspection.id,
          kind,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo abrir la apelación.');
      }
      await loadBookings();
      setDetailsTick((t) => t + 1);
    } catch (err) {
      setAppealError(err instanceof Error ? err.message : 'Error abriendo apelación.');
    } finally {
      setAppealBusy(false);
    }
  };

  const handleAppealFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !appealDispute) return;
    setAppealError(null);
    setAppealUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('disputeId', appealDispute.id);
        fd.append('file', file);
        const res = await fetch('/api/trips/appeal/upload', {
          method: 'POST',
          body: fd,
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          attachment?: AppealAttachment;
        };
        if (!res.ok || !data.ok || !data.attachment) {
          throw new Error(data.error || 'No se pudo subir el archivo.');
        }
        setAppealAttachments((prev) => [...prev, data.attachment!]);
      }
    } catch (err) {
      setAppealError(err instanceof Error ? err.message : 'Error subiendo archivo.');
    } finally {
      setAppealUploading(false);
    }
  };

  const handleSendAppealMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealDispute) return;
    if (!appealDraft.trim() && appealAttachments.length === 0) return;
    setAppealError(null);
    setAppealBusy(true);
    try {
      const res = await fetch('/api/trips/appeal/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          disputeId: appealDispute.id,
          body: appealDraft.trim(),
          attachments: appealAttachments.map(({ path, name, kind, contentType }) => ({
            path,
            name,
            kind,
            contentType,
          })),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo enviar el mensaje.');
      }
      setAppealDraft('');
      setAppealAttachments([]);
      setDetailsTick((t) => t + 1);
    } catch (err) {
      setAppealError(err instanceof Error ? err.message : 'Error enviando mensaje.');
    } finally {
      setAppealBusy(false);
    }
  };

  const statusLabel = (status: string) => {
    switch (status) {
      case 'requested':
        return t('profile.statusRequested');
      case 'pending_payment':
        return t('profile.statusPendingPayment');
      case 'payment_under_review':
        return t('profile.statusUnderReview');
      case 'confirmed':
        return t('profile.statusConfirmed');
      case 'in_progress':
        return t('profile.statusInProgress');
      case 'completed':
        return t('profile.statusCompleted');
      case 'closed':
        return t('profile.statusClosed');
      case 'disputed':
        return t('profile.statusDisputed');
      case 'cancelled':
        return t('profile.statusCancelled');
      case 'rejected':
        return t('profile.statusRejected');
      case 'expired':
        return t('profile.statusExpired');
      default:
        return status;
    }
  };

  const processSteps = [
    { key: 'requested', label: t('profile.stepRequest') },
    { key: 'pending_payment', label: t('profile.stepPendingPayment') },
    { key: 'payment_under_review', label: t('profile.stepUnderReview') },
    { key: 'confirmed', label: t('profile.stepConfirmed') },
    { key: 'in_progress', label: t('profile.stepInProgress') },
    { key: 'completed', label: t('profile.stepCompleted') },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#0F1E36]">
          {t('profile.bookingsTitle')}
        </h2>
        <p className="text-xs text-[#64748B] mt-1">
          {t('profile.bookingsSubtitle')}
        </p>
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
          {t('profile.bookingsEmpty')}
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          {bookings.map((b) => {
            const isSelected = selectedId === b.id;
            const isUnpaid = b.status === 'pending_payment' || b.status === 'requested';
            return (
              <div
                key={b.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  isSelected ? 'bg-[#F0FDFA]/70' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F1E36]">
                      {b.booking_code}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#2B4C7E] text-[11px] font-semibold">
                      {b.host_id === userId ? t('profile.bookingRoleHost') : t('profile.bookingRoleDriver')}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        b.status === 'confirmed' || b.status === 'in_progress' || b.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : ['cancelled', 'rejected', 'expired'].includes(b.status)
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {statusLabel(b.status)}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    {b.days_count} {b.days_count === 1 ? t('bookingFlow.daySingular') : t('bookingFlow.dayPlural')} · ${Number(b.total_payable_usd ?? 0).toFixed(2)} USD
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isUnpaid && b.guest_id === userId && (
                    <Link
                      href={`/pay/${encodeURIComponent(b.id)}`}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('profile.completePaymentBtn')}</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(b.id);
                      setOdometer('');
                      setFuelEighths('8');
                      setNotes('');
                      setPhotos({});
                      setFormNotice(null);
                      setChatDraft('');
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#0F1E36] text-white border-[#0F1E36]'
                        : 'bg-white text-[#0F1E36] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {t('profile.viewDetailsBtn')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeBooking && getProcessStepIndex(activeBooking.status) >= 0 && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-3">
            {t('profile.processStatusTitle')} · {activeBooking.booking_code}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {processSteps.map((step, idx) => {
              const currentIdx = getProcessStepIndex(activeBooking.status);
              const isDone = idx < currentIdx;
              const isCurrent = idx === currentIdx;
              return (
                <div
                  key={step.key}
                  className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold flex items-center gap-1.5 ${
                    isCurrent
                      ? 'border-[#00B4D8] bg-[#F0FDFA] text-[#0F1E36]'
                      : isDone
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? 'bg-[#00B4D8] text-[#0F1E36]'
                        : isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    {isDone ? '✓' : idx + 1}
                  </span>
                  <span className="truncate">{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeBooking && !isPaidAndOpen && (
        <div
          className={`rounded-xl border p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            ['cancelled', 'rejected', 'expired'].includes(activeBooking.status)
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <div>
            <strong>{activeBooking.booking_code} · {statusLabel(activeBooking.status)}</strong>
          </div>
          {(activeBooking.status === 'pending_payment' || activeBooking.status === 'requested') &&
            activeBooking.guest_id === userId && (
              <Link
                href={`/pay/${encodeURIComponent(activeBooking.id)}`}
                className="min-h-[38px] px-4 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('profile.completePaymentBtn')}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
        </div>
      )}

      {activeBooking && isPaidAndOpen && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Contact + Chat Box */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0086A8]">
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>Contacto de tu contraparte</span>
              </div>
              <p className="text-sm font-bold text-[#0F1E36]">
                {counterpart?.full_name ?? 'Contraparte verificada'}
              </p>
              <p className="text-xs font-mono text-[#2B4C7E]">
                WhatsApp / Teléfono: {counterpart?.phone_whatsapp || 'Por registrar'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col h-[360px]">
              <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-2 text-xs font-semibold text-[#0F1E36]">
                <MessageSquare className="w-4 h-4 text-[#2B4C7E]" aria-hidden="true" />
                <span>Chat de coordinación · {activeBooking.booking_code}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
                {messages.length === 0 ? (
                  <p className="text-[#94A3B8] text-center py-6">
                    Inicia la conversación para coordinar punto y hora de entrega.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isPlatform = m.sender_role === 'admin';
                    const mine = !isPlatform && m.sender_id === userId;
                    return (
                      <div
                        key={m.id}
                        className={`max-w-[85%] rounded-xl px-3 py-2 ${
                          isPlatform
                            ? 'mr-auto bg-[#0086A8]/12 border border-[#00B4D8]/40 text-[#0F1E36]'
                            : mine
                              ? 'ml-auto bg-[#0F1E36] text-white'
                              : 'mr-auto bg-[#F1F5F9] text-[#0F1E36]'
                        }`}
                      >
                        {isPlatform && (
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#0086A8] mb-0.5">
                            KIBO · Plataforma
                          </p>
                        )}
                        <p>{m.body}</p>
                      </div>
                    );
                  })
                )}
              </div>
              <form
                onSubmit={handleSendChat}
                className="p-3 border-t border-[#E2E8F0] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder="Escribe un mensaje..."
                  className="flex-1 min-h-[38px] px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#00B4D8] text-[#0F1E36] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Enviar</span>
                </button>
              </form>
            </div>
          </div>

          {/* Check-in (Host publishes, Guest accepts) & Check-out (Guest publishes, Host accepts) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#2B4C7E]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#0F1E36]">
                    {activeBooking.status === 'confirmed'
                      ? 'Paso 1: Liberación / Entrega del vehículo'
                      : activeBooking.status === 'in_progress'
                        ? 'Paso 2: Devolución del vehículo'
                        : 'Viaje completado'}
                  </h3>
                </div>
                <span className="text-xs font-mono text-[#64748B]">
                  {activeBooking.status}
                </span>
              </div>

              {activeBooking.status === 'confirmed' && isHost && !checkInRow && (
                <div className="space-y-3">
                  <p className="text-xs text-[#64748B]">
                    Como <strong>Anfitrión</strong>, registra el odómetro, nivel de combustible y toma las fotos obligatorias con cámara web para liberar el servicio.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="number"
                      value={odometer}
                      onChange={(e) => setOdometer(e.target.value)}
                      placeholder="Odómetro actual (km)"
                      className="min-h-[40px] px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg"
                    />
                    <select
                      value={fuelEighths}
                      onChange={(e) => setFuelEighths(e.target.value)}
                      className="min-h-[40px] px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg bg-white"
                    >
                      <option value="8">Combustible: 8/8 (Full)</option>
                      <option value="6">Combustible: 6/8</option>
                      <option value="4">Combustible: 4/8</option>
                      <option value="2">Combustible: 2/8</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {REQUIRED_ANGLES.map((a) => (
                      <CameraCaptureInput
                        key={a.key}
                        label={a.label}
                        angle={a.key}
                        userId={userId}
                        bookingId={activeBooking.id}
                        kind="check_in"
                        capturedPath={photos[a.key]}
                        onCaptured={(path) =>
                          setPhotos((prev) => ({ ...prev, [a.key]: path }))
                        }
                      />
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Observaciones de entrega (opcional)"
                    className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg"
                  />
                  {formNotice && <p className="text-xs text-[#B45309]">{formNotice}</p>}
                  <button
                    type="button"
                    onClick={() => void handlePublishInspection('check_in')}
                    className="min-h-[42px] px-5 py-2 rounded-lg bg-[#00B4D8] text-[#0F1E36] text-xs font-semibold"
                  >
                    Publicar formulario de entrega
                  </button>
                </div>
              )}

              {activeBooking.status === 'confirmed' && !isHost && !checkInRow && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
                  <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Esperando acta de entrega del Anfitrión</p>
                    <p className="mt-1 text-amber-800 leading-relaxed">
                      Cuando el anfitrión suba el odómetro, nivel de combustible, observaciones y
                      las 4 fotografías tomadas en vivo, aparecerán aquí para que las revises
                      detalladamente antes de aceptar la entrega conforme.
                    </p>
                  </div>
                </div>
              )}

              {activeBooking.status === 'confirmed' && checkInRow && (
                <div className="space-y-3">
                  <InspectionEvidenceCard
                    title="Acta de entrega publicada por el Anfitrión"
                    inspection={checkInRow}
                    onOpenLightbox={(images, initialIndex) =>
                      setLightboxState({ images, initialIndex })
                    }
                  />
                  {!isHost && !checkInRow.confirmed_by_guest_at ? (
                    <div className="rounded-xl bg-[#F0FDFA] border border-[#00B4D8]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-[#0F1E36]">
                        Verifica el kilometraje, nivel de combustible y las 4 fotos anteriores antes
                        de confirmar que recibes el vehículo conforme.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={appealBusy}
                          onClick={() => void handleReceiveAndAppeal(checkInRow, 'check_in')}
                          className="min-h-[42px] px-4 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <span>Recibir y apelar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAcceptInspection(checkInRow, 'check_in')}
                          className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          <span>Aceptar entrega conforme</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B] px-1">
                      Esperando aceptación conforme del Conductor tras revisar la evidencia.
                    </p>
                  )}
                </div>
              )}

              {activeBooking.status === 'in_progress' && isHost && !checkOutRow && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[#00B4D8]/35 bg-[#F0FDFA] p-4 flex items-start gap-3 text-xs text-[#0F1E36]">
                    <Clock className="w-4 h-4 text-[#0086A8] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Viaje en curso · Esperando devolución</p>
                      <p className="mt-1 text-[#475569] leading-relaxed">
                        Cuando el conductor devuelva el vehículo y cargue las 4 fotos en vivo con el
                        odómetro y combustible final, podrás revisar toda la evidencia aquí antes de
                        aceptar la devolución.
                      </p>
                    </div>
                  </div>
                  {checkInRow && (
                    <InspectionEvidenceCard
                      title="Referencia: Acta de entrega inicial"
                      inspection={checkInRow}
                      onOpenLightbox={(images, initialIndex) =>
                        setLightboxState({ images, initialIndex })
                      }
                    />
                  )}
                </div>
              )}

              {activeBooking.status === 'in_progress' && !isHost && !checkOutRow && (
                <div className="space-y-3">
                  <p className="text-xs text-[#64748B]">
                    Como <strong>Conductor</strong>, al devolver el vehículo toma las fotos con cámara web y publica el formulario de devolución.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="number"
                      value={odometer}
                      onChange={(e) => setOdometer(e.target.value)}
                      placeholder="Odómetro final (km)"
                      className="min-h-[40px] px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg"
                    />
                    <select
                      value={fuelEighths}
                      onChange={(e) => setFuelEighths(e.target.value)}
                      className="min-h-[40px] px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg bg-white"
                    >
                      <option value="8">Combustible: 8/8 (Full)</option>
                      <option value="6">Combustible: 6/8</option>
                      <option value="4">Combustible: 4/8</option>
                      <option value="2">Combustible: 2/8</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {REQUIRED_ANGLES.map((a) => (
                      <CameraCaptureInput
                        key={a.key}
                        label={a.label}
                        angle={a.key}
                        userId={userId}
                        bookingId={activeBooking.id}
                        kind="check_out"
                        capturedPath={photos[a.key]}
                        onCaptured={(path) =>
                          setPhotos((prev) => ({ ...prev, [a.key]: path }))
                        }
                      />
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Observaciones de devolución (opcional)"
                    className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg"
                  />
                  {formNotice && <p className="text-xs text-[#B45309]">{formNotice}</p>}
                  <button
                    type="button"
                    onClick={() => void handlePublishInspection('check_out')}
                    className="min-h-[42px] px-5 py-2 rounded-lg bg-[#00B4D8] text-[#0F1E36] text-xs font-semibold"
                  >
                    Publicar formulario de devolución
                  </button>
                </div>
              )}

              {activeBooking.status === 'in_progress' && checkOutRow && (
                <div className="space-y-3">
                  <InspectionEvidenceCard
                    title="Acta de devolución publicada por el Conductor"
                    inspection={checkOutRow}
                    previousInspection={checkInRow}
                    onOpenLightbox={(images, initialIndex) =>
                      setLightboxState({ images, initialIndex })
                    }
                  />
                  {isHost && !checkOutRow.confirmed_by_host_at ? (
                    <div className="rounded-xl bg-[#F0FDFA] border border-[#00B4D8]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-[#0F1E36]">
                        Revisa el odómetro, combustible, observaciones y las 4 fotos del conductor
                        antes de aceptar la devolución y cerrar el contrato.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={appealBusy}
                          onClick={() => void handleReceiveAndAppeal(checkOutRow, 'check_out')}
                          className="min-h-[42px] px-4 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <span>Recibir y apelar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAcceptInspection(checkOutRow, 'check_out')}
                          className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          <span>Aceptar devolución conforme</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B] px-1">
                      Esperando aceptación conforme del Anfitrión tras revisar la evidencia de devolución.
                    </p>
                  )}
                </div>
              )}

              {['completed', 'closed'].includes(activeBooking.status) && (
                <div className="space-y-4">
                  <div className="rounded-lg bg-[#F0FDFA] border border-[#00B4D8]/40 p-4 text-xs text-[#0F1E36] space-y-1">
                    <p>
                      <strong>¡Viaje completado con éxito!</strong> Entrega y devolución
                      aceptadas conforme por ambas partes.
                    </p>
                    {isHost && (
                      <p className="text-[#0086A8]">
                        Se generó automáticamente tu orden de liquidación pendiente en el panel de
                        Finanzas KIBO. Asegúrate de tener tu método de cobro configurado en Mi
                        Perfil → Datos de cuenta.
                      </p>
                    )}
                  </div>
                  {checkInRow && (
                    <InspectionEvidenceCard
                      title="Historial · Acta de entrega inicial"
                      inspection={checkInRow}
                      onOpenLightbox={(images, initialIndex) =>
                        setLightboxState({ images, initialIndex })
                      }
                    />
                  )}
                  {checkOutRow && (
                    <InspectionEvidenceCard
                      title="Historial · Acta de devolución final"
                      inspection={checkOutRow}
                      previousInspection={checkInRow}
                      onOpenLightbox={(images, initialIndex) =>
                        setLightboxState({ images, initialIndex })
                      }
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeBooking && (appealDispute || activeBooking.status === 'disputed') && (
        <div className="rounded-2xl border border-amber-200 bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-amber-200 bg-amber-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0F1E36]">
                Apelación de la orden {appealDispute?.dispute_code ?? activeBooking.booking_code}
              </h3>
              <p className="text-xs text-amber-900">
                Continuidad del chat para revisar motivos con fotografías y videos entre anfitrión, conductor y KIBO.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-amber-900 text-[11px] font-semibold">
              {appealDispute?.status ?? 'open'}
            </span>
          </div>

          <div className="p-5 space-y-3 max-h-[420px] overflow-y-auto text-xs">
            {appealMessages.length === 0 ? (
              <p className="text-[#64748B]">Cargando mensajes de la apelación...</p>
            ) : (
              appealMessages.map((m) => {
                const isAdmin = m.sender_role === 'admin';
                const mine = !isAdmin && m.sender_id === userId;
                return (
                  <div
                    key={m.id}
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 space-y-2 ${
                      isAdmin
                        ? 'mr-auto bg-[#0086A8]/12 border border-[#00B4D8]/40 text-[#0F1E36]'
                        : mine
                          ? 'ml-auto bg-[#0F1E36] text-white'
                          : 'mr-auto bg-[#F1F5F9] text-[#0F1E36]'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                      {isAdmin
                        ? 'KIBO · Plataforma'
                        : m.sender_role === 'host'
                          ? 'Anfitrión'
                          : 'Conductor'}
                    </p>
                    <p className="leading-relaxed">{m.body}</p>
                    {Array.isArray(m.attachments_json) && m.attachments_json.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {m.attachments_json.map((att, idx) =>
                          att.kind === 'video' && att.signedUrl ? (
                            <video
                              key={idx}
                              src={att.signedUrl}
                              controls
                              className="w-full max-h-48 rounded-lg bg-black"
                            />
                          ) : att.signedUrl ? (
                            <a
                              key={idx}
                              href={att.signedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={att.signedUrl}
                                alt={att.name || 'Evidencia'}
                                className="w-full h-36 object-cover rounded-lg border border-black/10"
                              />
                            </a>
                          ) : (
                            <span key={idx} className="text-[11px] underline">
                              {att.name}
                            </span>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {appealError && (
            <p className="px-5 pb-2 text-xs font-medium text-red-700">{appealError}</p>
          )}

          {appealDispute && (
            <form
              onSubmit={handleSendAppealMessage}
              className="p-4 border-t border-[#E2E8F0] bg-[#F8FAFC] space-y-3"
            >
              {appealAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {appealAttachments.map((att, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#CBD5E1] text-[11px] text-[#0F1E36]"
                    >
                      <span>{att.kind === 'video' ? '🎬' : '📷'} {att.name}</span>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={appealDraft}
                  onChange={(e) => setAppealDraft(e.target.value)}
                  placeholder="Explica los motivos de la apelación..."
                  className="flex-1 min-w-[200px] min-h-[40px] px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                />
                <label className="min-h-[40px] px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#2B4C7E] text-xs font-medium text-[#0F1E36] cursor-pointer inline-flex items-center gap-1.5">
                  <span>{appealUploading ? 'Subiendo...' : 'Foto / Video'}</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    disabled={appealUploading}
                    onChange={(e) => void handleAppealFileUpload(e.target.files)}
                    className="sr-only"
                  />
                </label>
                <button
                  type="submit"
                  disabled={appealBusy || appealUploading}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Enviar</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {lightboxState && (
        <ImageLightbox
          images={lightboxState.images}
          initialIndex={lightboxState.initialIndex}
          onClose={() => setLightboxState(null)}
        />
      )}
    </section>
  );
}
