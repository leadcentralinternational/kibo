import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createAdminServiceClient, createServerSupabaseClient } from '@kibo/db';
import { SUPABASE_PRIVATE_BUCKETS } from '@kibo/types';

async function getAuthUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const userClient = createServerSupabaseClient({
    getAll() {
      return cookieStore.getAll();
    },
    setAll(cookiesToSet) {
      cookiesToSet.forEach(({ name, value, options }) => {
        try {
          cookieStore.set(name, value, options);
        } catch {
          // Ignore when headers already sent
        }
      });
    },
  });
  const { data } = await userClient.auth.getUser();
  return data.user?.id ?? null;
}

export async function GET(request: Request) {
  const userId = await getAuthUserId();
  if (!userId) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const bookingId = searchParams.get('bookingId');
  if (!bookingId) {
    return NextResponse.json({ error: 'bookingId requerido' }, { status: 400 });
  }

  const admin = createAdminServiceClient();
  const { data: booking } = await admin
    .from('bookings')
    .select('id, host_id, guest_id')
    .eq('id', bookingId)
    .maybeSingle();

  if (!booking || (booking.host_id !== userId && booking.guest_id !== userId)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  const { data: dispute } = await admin
    .from('disputes')
    .select('*')
    .eq('booking_id', bookingId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!dispute) {
    return NextResponse.json({ ok: true, dispute: null, messages: [] });
  }

  const { data: rawMessages } = await admin
    .from('dispute_messages')
    .select('*')
    .eq('dispute_id', dispute.id)
    .eq('is_internal_admin_note', false)
    .order('created_at', { ascending: true });

  const messages = await Promise.all(
    (rawMessages ?? []).map(async (m) => {
      const atts = Array.isArray(m.attachments_json) ? m.attachments_json : [];
      const resolvedAtts = await Promise.all(
        atts.map(async (att: { path?: string; name?: string; kind?: string; contentType?: string }) => {
          if (!att?.path) return att;
          const { data: signed } = await admin.storage
            .from(SUPABASE_PRIVATE_BUCKETS.KYC)
            .createSignedUrl(att.path, 60 * 60);
          return { ...att, signedUrl: signed?.signedUrl ?? null };
        })
      );
      return { ...m, attachments_json: resolvedAtts };
    })
  );

  return NextResponse.json({ ok: true, dispute, messages });
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const body = (await request.json()) as {
      disputeId?: string;
      body?: string;
      attachments?: Array<{ path: string; name: string; kind: string; contentType?: string }>;
    };

    if (!body.disputeId || (!body.body?.trim() && (!body.attachments || body.attachments.length === 0))) {
      return NextResponse.json({ error: 'Mensaje o adjunto requerido' }, { status: 400 });
    }

    const admin = createAdminServiceClient();
    const { data: dispute } = await admin
      .from('disputes')
      .select('id, booking_id, opened_by, against_user_id')
      .eq('id', body.disputeId)
      .maybeSingle();

    if (!dispute || (dispute.opened_by !== userId && dispute.against_user_id !== userId)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const { data: booking } = await admin
      .from('bookings')
      .select('host_id, guest_id')
      .eq('id', dispute.booking_id)
      .maybeSingle();

    const senderRole = booking?.host_id === userId ? 'host' : 'guest';

    const { data: inserted, error } = await admin
      .from('dispute_messages')
      .insert({
        dispute_id: dispute.id,
        sender_id: userId,
        sender_role: senderRole,
        body: body.body?.trim() || 'Evidencia adjunta',
        attachments_json: body.attachments ?? [],
        is_internal_admin_note: false,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, message: inserted });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error enviando mensaje' },
      { status: 500 }
    );
  }
}
