import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminServiceClient, createServerSupabaseClient } from '@kibo/db';
import { calculateTripDays, calculateTripPricing, calculatePublicVehicleRate } from '@kibo/domain';
import {
  BLOCKING_BOOKING_STATUSES,
  doesRangeOverlapBlocked,
  parsePgDateRange,
  type DateRange,
} from '@/lib/availability';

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
        { ok: false, error: 'Debes iniciar sesión para procesar tu solicitud.' },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      vehicleId?: string;
      startDate?: string;
      endDate?: string;
    };

    const vehicleId = (body.vehicleId ?? '').trim();
    const startDate = (body.startDate ?? '').trim();
    const endDate = (body.endDate ?? '').trim();

    if (!vehicleId || !startDate || !endDate) {
      return NextResponse.json(
        { ok: false, error: 'Faltan vehículo o fechas de viaje.' },
        { status: 400 }
      );
    }

    const days = calculateTripDays(startDate, endDate);
    if (days <= 0) {
      return NextResponse.json(
        { ok: false, error: 'Las fechas seleccionadas no son válidas.' },
        { status: 400 }
      );
    }

    const adminClient = createAdminServiceClient();

    const { data: clientRow, error: clientErr } = await adminClient
      .from('clients')
      .select('identity_status, driving_status')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (
      clientErr ||
      !clientRow ||
      clientRow.identity_status !== 'approved' ||
      clientRow.driving_status !== 'approved'
    ) {
      return NextResponse.json(
        {
          ok: false,
          code: 'kyc_required',
          error:
            'Debes completar y tener aprobada tu validación de Identidad (Nivel 1) y Conducción (Nivel 2) para solicitar un vehículo.',
        },
        { status: 403 }
      );
    }

    const { data: vehicle, error: vehErr } = await adminClient
      .from('vehicles')
      .select('id, host_id, status, daily_rate_usd, security_deposit_usd, city')
      .eq('id', vehicleId)
      .maybeSingle();

    if (vehErr || !vehicle || vehicle.status !== 'approved') {
      return NextResponse.json(
        { ok: false, error: 'Vehículo no encontrado o no disponible.' },
        { status: 404 }
      );
    }

    if (vehicle.host_id === authData.user.id) {
      return NextResponse.json(
        { ok: false, error: 'No puedes solicitar tu propio vehículo.' },
        { status: 400 }
      );
    }

    const { data: existingBookings } = await adminClient
      .from('bookings')
      .select('trip_range')
      .eq('vehicle_id', vehicle.id)
      .in('status', [...BLOCKING_BOOKING_STATUSES]);

    const blockedRanges: DateRange[] = [];
    for (const row of existingBookings ?? []) {
      const parsed = parsePgDateRange(row.trip_range as string | null);
      if (parsed) blockedRanges.push(parsed);
    }
    if (doesRangeOverlapBlocked(startDate, endDate, blockedRanges)) {
      return NextResponse.json(
        { ok: false, error: 'El vehículo no está disponible en las fechas seleccionadas.' },
        { status: 409 }
      );
    }

    const hostDailyRate = Number(vehicle.daily_rate_usd ?? 0);
    const publicDailyRate = calculatePublicVehicleRate(hostDailyRate);
    const deposit = Number(
      vehicle.security_deposit_usd ?? Math.max(120, Math.round(hostDailyRate * 2))
    );
    const pricing = calculateTripPricing({
      dailyRate: publicDailyRate,
      days,
      protectionPlan: 'basica',
      depositAmount: deposit,
    });
    const hostGross = Math.round(hostDailyRate * days);
    const hostCommission = Math.round(hostGross * 0.2);
    const hostNet = hostGross - hostCommission;
    const bookingCode = `KBO-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
    const paymentDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { data: inserted, error: insertErr } = await adminClient
      .from('bookings')
      .insert({
        booking_code: bookingCode,
        vehicle_id: vehicle.id,
        guest_id: authData.user.id,
        host_id: vehicle.host_id,
        trip_range: `[${startDate},${endDate})`,
        status: 'pending_payment',
        pickup_type: 'host_location',
        pickup_address: vehicle.city,
        days_count: days,
        daily_rate_usd: publicDailyRate,
        subtotal_usd: pricing.baseSubtotal,
        extras_usd: 0,
        guest_service_fee_usd: pricing.serviceFee,
        host_commission_usd: hostCommission,
        host_net_payout_usd: hostNet,
        security_deposit_usd: pricing.refundableDeposit,
        total_payable_usd: pricing.totalDueNow,
        payment_deadline_at: paymentDeadline,
        contract_signed_at: new Date().toISOString(),
      })
      .select('id, booking_code')
      .single();

    if (insertErr || !inserted) {
      const msg = insertErr?.message ?? '';
      return NextResponse.json(
        {
          ok: false,
          error: msg.includes('no_overlapping_active_bookings')
            ? 'Este vehículo ya no está disponible en esas fechas.'
            : msg || 'No se pudo registrar la solicitud pendiente de pago.',
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      ok: true,
      bookingId: inserted.id,
      bookingCode: inserted.booking_code,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Error creando solicitud.' },
      { status: 500 }
    );
  }
}
