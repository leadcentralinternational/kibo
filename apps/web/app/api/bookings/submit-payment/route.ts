import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminServiceClient, createServerSupabaseClient } from '@kibo/db';

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const userClient = createServerSupabaseClient({
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        // Read-only in this route
      },
    });

    const { data: authData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !authData.user) {
      return NextResponse.json(
        { ok: false, error: 'Debes iniciar sesión para reportar el pago.' },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      bookingId?: string;
      method?: string;
      referenceCode?: string;
      paidAtDate?: string;
      receiptStoragePath?: string;
    };

    const bookingId = (body.bookingId ?? '').trim();
    const method = (body.method ?? '').trim();
    const referenceCode = (body.referenceCode ?? '').trim();
    const paidAtDate = (body.paidAtDate ?? '').trim();
    const receiptStoragePath = (body.receiptStoragePath ?? '').trim();

    if (!bookingId || !method || !referenceCode || !paidAtDate || !receiptStoragePath) {
      return NextResponse.json(
        { ok: false, error: 'Completa método, referencia, fecha y comprobante de pago.' },
        { status: 400 }
      );
    }

    const adminClient = createAdminServiceClient();
    const { data: booking, error: bookErr } = await adminClient
      .from('bookings')
      .select('id, guest_id, status, total_payable_usd, booking_code')
      .eq('id', bookingId)
      .maybeSingle();

    if (bookErr || !booking) {
      return NextResponse.json(
        { ok: false, error: 'Reserva no encontrada.' },
        { status: 404 }
      );
    }

    if (booking.guest_id !== authData.user.id) {
      return NextResponse.json(
        { ok: false, error: 'No autorizado para esta reserva.' },
        { status: 403 }
      );
    }

    if (booking.status !== 'pending_payment' && booking.status !== 'requested') {
      return NextResponse.json(
        { ok: false, error: 'Esta reserva ya tiene un pago registrado o procesado.' },
        { status: 400 }
      );
    }

    const { error: payErr } = await adminClient.from('payments').insert({
      booking_id: booking.id,
      user_id: authData.user.id,
      method,
      mode: 'manual_assisted',
      amount_usd: Number(booking.total_payable_usd ?? 0),
      reference_code: referenceCode,
      receipt_storage_path: receiptStoragePath,
      paid_at_date: paidAtDate,
      status: 'under_review',
      terms_accepted_at: new Date().toISOString(),
    });

    if (payErr) {
      return NextResponse.json(
        { ok: false, error: `No se pudo registrar el pago: ${payErr.message}` },
        { status: 500 }
      );
    }

    const { error: updErr } = await adminClient
      .from('bookings')
      .update({
        status: 'payment_under_review',
        updated_at: new Date().toISOString(),
      })
      .eq('id', booking.id);

    if (updErr) {
      return NextResponse.json(
        { ok: false, error: `Pago guardado pero no se actualizó la reserva: ${updErr.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      bookingId: booking.id,
      bookingCode: booking.booking_code,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Error procesando pago.' },
      { status: 500 }
    );
  }
}
