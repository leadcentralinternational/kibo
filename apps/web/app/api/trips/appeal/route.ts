import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createAdminServiceClient, createServerSupabaseClient } from '@kibo/db';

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

export async function POST(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const body = (await request.json()) as {
      bookingId?: string;
      inspectionId?: string;
      kind?: 'check_in' | 'check_out';
      reason?: string;
    };

    if (!body.bookingId || (body.kind !== 'check_in' && body.kind !== 'check_out')) {
      return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 });
    }

    const admin = createAdminServiceClient();
    const { data: booking, error: bkErr } = await admin
      .from('bookings')
      .select('id, booking_code, host_id, guest_id, status')
      .eq('id', body.bookingId)
      .maybeSingle();

    if (bkErr || !booking) {
      return NextResponse.json(
        { error: bkErr?.message ?? 'Reserva no encontrada' },
        { status: 404 }
      );
    }

    const isHost = booking.host_id === userId;
    const isGuest = booking.guest_id === userId;
    if (!isHost && !isGuest) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const now = new Date().toISOString();

    // 1. Marcar la inspección como recibida por la parte receptora
    if (body.inspectionId) {
      await admin
        .from('booking_inspections')
        .update(
          body.kind === 'check_in'
            ? { confirmed_by_guest_at: now }
            : { confirmed_by_host_at: now }
        )
        .eq('id', body.inspectionId)
        .eq('booking_id', booking.id);
    }

    // 2. Pasar la reserva a estado 'disputed' (en apelación)
    await admin
      .from('bookings')
      .update({ status: 'disputed', updated_at: now })
      .eq('id', booking.id);

    // 3. Reutilizar disputa abierta o crear nueva apelación
    const { data: existingDispute } = await admin
      .from('disputes')
      .select('*')
      .eq('booking_id', booking.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    let dispute = existingDispute;
    if (!dispute) {
      const disputeCode = `APL-${booking.booking_code}`;
      const { data: created, error: dispErr } = await admin
        .from('disputes')
        .insert({
          dispute_code: disputeCode,
          booking_id: booking.id,
          opened_by: userId,
          opened_by_role: isHost ? 'host' : 'guest',
          against_user_id: isHost ? booking.guest_id : booking.host_id,
          category: 'vehicle_condition',
          status: 'open',
          description:
            body.reason?.trim() ||
            'Apelación abierta durante la recepción del vehículo.',
          created_at: now,
          updated_at: now,
        })
        .select('*')
        .single();

      if (dispErr) {
        return NextResponse.json({ error: dispErr.message }, { status: 500 });
      }
      dispute = created;

      // 4. Mensaje automático de la plataforma KIBO solicitando motivos y evidencias
      await admin.from('dispute_messages').insert({
        dispute_id: dispute.id,
        sender_id: userId,
        sender_role: 'admin',
        body: 'Plataforma KIBO: Se ha abierto una apelación para esta orden. Por favor, ambas partes (anfitrión y conductor) expliquen detalladamente los motivos de la apelación y adjunten fotografías o videos de respaldo para que nuestro equipo pueda revisarlo.',
        attachments_json: [],
        is_internal_admin_note: false,
        created_at: now,
      });
    }

    return NextResponse.json({ ok: true, dispute });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error abriendo apelación' },
      { status: 500 }
    );
  }
}
