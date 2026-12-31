import { NextResponse } from 'next/server';
import { requireActiveAdmin } from '@/lib/server-admin-auth';

export async function GET() {
  try {
    const auth = await requireActiveAdmin();
    if (!auth.ok) return auth.response;
    const { adminClient } = auth.ctx;

    const { data: disputes, error } = await adminClient
      .from('disputes')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    const bookingIds = Array.from(
      new Set((disputes ?? []).map((d) => d.booking_id).filter(Boolean))
    );
    const userIds = Array.from(
      new Set(
        (disputes ?? [])
          .flatMap((d) => [d.opened_by, d.against_user_id])
          .filter(Boolean)
      )
    );

    const [{ data: bookings }, { data: clients }] = await Promise.all([
      bookingIds.length > 0
        ? adminClient
            .from('bookings')
            .select('id, booking_code, vehicle_id, vehicles(make, model, year)')
            .in('id', bookingIds)
        : Promise.resolve({ data: [] }),
      userIds.length > 0
        ? adminClient
            .from('clients')
            .select('id, full_name, email')
            .in('id', userIds)
        : Promise.resolve({ data: [] }),
    ]);

    const bookingMap = new Map<string, { booking_code: string; vehicleTitle: string }>();
    for (const b of bookings ?? []) {
      const veh = Array.isArray(b.vehicles) ? b.vehicles[0] : b.vehicles;
      bookingMap.set(b.id, {
        booking_code: b.booking_code,
        vehicleTitle: veh ? `${veh.make} ${veh.model} ${veh.year}` : 'Vehículo',
      });
    }

    const clientMap = new Map<string, string>();
    for (const c of clients ?? []) {
      clientMap.set(c.id, c.full_name || c.email || c.id);
    }

    const enriched = (disputes ?? []).map((d) => {
      const bk = bookingMap.get(d.booking_id);
      return {
        ...d,
        booking_code: bk?.booking_code ?? '',
        vehicle_title: bk?.vehicleTitle ?? 'Vehículo',
        opened_by_name: clientMap.get(d.opened_by) ?? 'Usuario',
        against_user_name: clientMap.get(d.against_user_id) ?? 'Usuario',
      };
    });

    return NextResponse.json({ ok: true, disputes: enriched });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Error cargando apelaciones' },
      { status: 500 }
    );
  }
}
