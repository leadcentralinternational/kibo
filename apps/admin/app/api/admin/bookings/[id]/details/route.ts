import { NextResponse } from 'next/server';
import { SUPABASE_PRIVATE_BUCKETS } from '@kibo/types';
import { requireActiveAdmin } from '@/lib/server-admin-auth';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireActiveAdmin();
    if (!auth.ok) return auth.response;
    const { adminClient } = auth.ctx;
    const { id } = await context.params;

    const [{ data: rawMessages }, { data: rawInspections }, { data: dispute }] =
      await Promise.all([
        adminClient
          .from('messages')
          .select('*')
          .eq('booking_id', id)
          .order('created_at', { ascending: true }),
        adminClient
          .from('booking_inspections')
          .select('*')
          .eq('booking_id', id)
          .order('created_at', { ascending: true }),
        adminClient
          .from('disputes')
          .select('*')
          .eq('booking_id', id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

    const inspections = await Promise.all(
      (rawInspections ?? []).map(async (insp) => {
        const rawPhotos = Array.isArray(insp.photos_json) ? insp.photos_json : [];
        const resolvedPhotos = await Promise.all(
          rawPhotos.map(async (p: { angle?: string; storage_path?: string }) => {
            if (!p?.storage_path) return p;
            const { data: signed } = await adminClient.storage
              .from(SUPABASE_PRIVATE_BUCKETS.TRIP_INSPECTIONS)
              .createSignedUrl(p.storage_path, 60 * 60);
            return { ...p, signedUrl: signed?.signedUrl ?? null };
          })
        );
        return { ...insp, photos_json: resolvedPhotos };
      })
    );

    let disputeMessages: Array<Record<string, unknown>> = [];
    if (dispute) {
      const { data: rawDispMsgs } = await adminClient
        .from('dispute_messages')
        .select('*')
        .eq('dispute_id', dispute.id)
        .order('created_at', { ascending: true });

      disputeMessages = await Promise.all(
        (rawDispMsgs ?? []).map(async (m) => {
          const atts = Array.isArray(m.attachments_json) ? m.attachments_json : [];
          const resolvedAtts = await Promise.all(
            atts.map(async (att: { path?: string; name?: string; kind?: string; contentType?: string }) => {
              if (!att?.path) return att;
              const { data: signed } = await adminClient.storage
                .from(SUPABASE_PRIVATE_BUCKETS.KYC)
                .createSignedUrl(att.path, 60 * 60);
              return { ...att, signedUrl: signed?.signedUrl ?? null };
            })
          );
          return { ...m, attachments_json: resolvedAtts };
        })
      );
    }

    return NextResponse.json({
      ok: true,
      messages: rawMessages ?? [],
      inspections,
      dispute: dispute ?? null,
      disputeMessages,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Error cargando detalle' },
      { status: 500 }
    );
  }
}
