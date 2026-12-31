'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, MessageSquare, Send, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface AdminDisputeItem {
  id: string;
  dispute_code: string;
  booking_id: string;
  booking_code: string;
  vehicle_title: string;
  opened_by_name: string;
  opened_by_role: 'host' | 'guest';
  against_user_name: string;
  status: string;
  description: string;
  created_at: string;
}

interface DisputeMessageAttachment {
  path?: string;
  name?: string;
  kind?: string;
  signedUrl?: string | null;
}

interface DisputeMessageItem {
  id: string;
  sender_role: 'host' | 'guest' | 'admin';
  body: string;
  attachments_json?: DisputeMessageAttachment[];
  created_at: string;
}

interface InspectionEvidence {
  id: string;
  inspection_type: 'check_in' | 'check_out';
  odometer_km: number;
  fuel_level_eighths: number;
  notes: string | null;
  photos_json?: Array<{ angle?: string; signedUrl?: string | null }>;
  confirmed_by_host_at: string | null;
  confirmed_by_guest_at: string | null;
}

export default function AdminAppealsSection({
  selectedDisputeId,
  onSelectDisputeId,
  onUpdated,
}: {
  selectedDisputeId: string | null;
  onSelectDisputeId: (id: string | null) => void;
  onUpdated?: () => void;
}) {
  const [disputes, setDisputes] = useState<AdminDisputeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<DisputeMessageItem[]>([]);
  const [inspections, setInspections] = useState<InspectionEvidence[]>([]);
  const [replyDraft, setReplyDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDisputes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/disputes');
      const data = (await res.json()) as { ok?: boolean; disputes?: AdminDisputeItem[] };
      if (data.ok && data.disputes) {
        setDisputes(data.disputes);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDisputes();
  }, [loadDisputes]);

  const activeDispute =
    disputes.find(
      (d) =>
        d.id === selectedDisputeId ||
        (selectedDisputeId && d.dispute_code.toLowerCase() === selectedDisputeId.toLowerCase())
    ) ?? null;

  const loadDetails = useCallback(async (bookingId: string) => {
    const res = await fetch(`/api/admin/bookings/${encodeURIComponent(bookingId)}/details`);
    const data = (await res.json()) as {
      ok?: boolean;
      disputeMessages?: DisputeMessageItem[];
      inspections?: InspectionEvidence[];
    };
    if (data.ok) {
      setMessages(data.disputeMessages ?? []);
      setInspections(data.inspections ?? []);
    }
  }, []);

  useEffect(() => {
    if (!activeDispute) {
      setMessages([]);
      setInspections([]);
      return;
    }
    void loadDetails(activeDispute.booking_id);
  }, [activeDispute?.id, activeDispute?.booking_id, loadDetails]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDispute || !replyDraft.trim()) return;
    setErrorMsg(null);
    setSending(true);
    try {
      const res = await fetch(`/api/admin/disputes/${encodeURIComponent(activeDispute.id)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: replyDraft.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo enviar el mensaje.');
      }
      setReplyDraft('');
      await loadDetails(activeDispute.booking_id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error enviando respuesta.');
    } finally {
      setSending(false);
    }
  };

  const handleResolve = async (
    resolution: 'resolved_host_favor' | 'resolved_guest_favor' | 'dismissed'
  ) => {
    if (!activeDispute) return;
    setResolving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/disputes/${encodeURIComponent(activeDispute.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: resolution,
          resolutionNotes: replyDraft.trim() || 'Apelación evaluada y cerrada por operaciones KIBO.',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo resolver la apelación.');
      }
      await loadDisputes();
      await loadDetails(activeDispute.booking_id);
      onUpdated?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error resolviendo apelación.');
    } finally {
      setResolving(false);
    }
  };

  if (activeDispute) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectDisputeId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B4C7E] hover:text-[#0F1E36]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver a Apelaciones</span>
          </button>
          <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
            {activeDispute.status}
          </span>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div>
            <p className="text-xs font-mono text-[#64748B]">
              {activeDispute.dispute_code} · Orden {activeDispute.booking_code}
            </p>
            <h1 className="font-display text-xl font-bold text-[#0F1E36] mt-1">
              {activeDispute.vehicle_title}
            </h1>
            <p className="text-xs text-[#475569] mt-1">
              Abierta por <strong>{activeDispute.opened_by_name}</strong> ({activeDispute.opened_by_role}) contra{' '}
              <strong>{activeDispute.against_user_name}</strong>
            </p>
            <p className="text-sm text-[#0F1E36] mt-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
              {activeDispute.description}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-2 text-xs font-semibold text-[#0F1E36]">
              <MessageSquare className="w-4 h-4 text-[#2B4C7E]" aria-hidden="true" />
              <span>Chat de apelación (Anfitrión, Conductor y KIBO)</span>
            </div>

            <div className="p-5 space-y-3 max-h-[460px] overflow-y-auto text-xs">
              {messages.map((m) => {
                const isAdmin = m.sender_role === 'admin';
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl px-4 py-3 space-y-2 ${
                      isAdmin
                        ? 'bg-[#0086A8]/12 border border-[#00B4D8]/40 text-[#0F1E36]'
                        : m.sender_role === 'host'
                          ? 'bg-[#F1F5F9] text-[#0F1E36]'
                          : 'bg-[#0F1E36] text-white'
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
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={att.signedUrl}
                                alt={att.name || 'Evidencia'}
                                className="w-full h-36 object-cover rounded-lg border border-black/10"
                              />
                            </a>
                          ) : (
                            <span key={idx} className="underline">
                              {att.name}
                            </span>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {errorMsg && (
              <p className="px-5 pb-2 text-xs text-red-700 font-medium">{errorMsg}</p>
            )}

            <form
              onSubmit={handleSendReply}
              className="p-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-2"
            >
              <input
                type="text"
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                placeholder="Escribir mensaje como KIBO en la apelación..."
                className="flex-1 min-h-[40px] px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
              />
              <button
                type="submit"
                disabled={sending}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Enviar como KIBO</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F1E36]">
                Resolución operativa
              </h2>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={resolving}
                  onClick={() => void handleResolve('resolved_host_favor')}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Resolver a favor del Anfitrión</span>
                </button>
                <button
                  type="button"
                  disabled={resolving}
                  onClick={() => void handleResolve('resolved_guest_favor')}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Resolver a favor del Conductor</span>
                </button>
                <button
                  type="button"
                  disabled={resolving}
                  onClick={() => void handleResolve('dismissed')}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:text-[#0F1E36]"
                >
                  Desestimar y cerrar apelación
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#0F1E36]">
                Entregas e inspecciones ({inspections.length})
              </h2>
              {inspections.length === 0 ? (
                <p className="text-xs text-[#64748B]">Sin actas registradas.</p>
              ) : (
                inspections.map((insp) => (
                  <div
                    key={insp.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2 text-xs"
                  >
                    <p className="font-semibold text-[#0F1E36]">
                      {insp.inspection_type === 'check_in' ? 'Entrega (Check-in)' : 'Devolución (Check-out)'} · {insp.odometer_km} km · {insp.fuel_level_eighths}/8
                    </p>
                    {insp.notes && <p className="text-[#475569]">{insp.notes}</p>}
                    {Array.isArray(insp.photos_json) && insp.photos_json.length > 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        {insp.photos_json.map((p, idx) =>
                          p.signedUrl ? (
                            <a key={idx} href={p.signedUrl} target="_blank" rel="noopener noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={p.signedUrl}
                                alt={p.angle || 'Foto'}
                                className="w-full h-24 object-cover rounded-lg border border-[#CBD5E1]"
                              />
                            </a>
                          ) : null
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F1E36]">
          Apelaciones y disputas
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Revisa los motivos, fotografías y videos enviados por anfitriones y conductores y participa directamente como KIBO.
        </p>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-sm text-[#64748B]">
          Cargando apelaciones...
        </div>
      ) : disputes.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
          No hay apelaciones registradas actualmente.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {disputes.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelectDisputeId(d.id)}
              className="w-full text-left rounded-2xl border border-[#E2E8F0] bg-white hover:border-[#2B4C7E] p-5 transition-colors flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  <span className="font-mono text-xs font-semibold text-[#0F1E36]">
                    {d.dispute_code}
                  </span>
                  <span className="text-xs text-[#64748B]">· Orden {d.booking_code}</span>
                </div>
                <p className="font-semibold text-sm text-[#0F1E36]">{d.vehicle_title}</p>
                <p className="text-xs text-[#64748B]">
                  {d.opened_by_name} vs {d.against_user_name}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                {d.status}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
