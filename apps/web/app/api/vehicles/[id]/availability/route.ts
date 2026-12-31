import { NextResponse } from 'next/server';
import { createAdminServiceClient } from '@kibo/db';
import {
  BLOCKING_BOOKING_STATUSES,
  parsePgDateRange,
  type DateRange,
} from '@/lib/availability';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const admin = createAdminServiceClient();

    const { data, error } = await admin
      .from('bookings')
      .select('trip_range')
      .eq('vehicle_id', id)
      .in('status', [...BLOCKING_BOOKING_STATUSES]);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    const blockedRanges: DateRange[] = [];
    for (const row of data ?? []) {
      const parsed = parsePgDateRange(row.trip_range as string | null);
      if (parsed) blockedRanges.push(parsed);
    }

    return NextResponse.json({ ok: true, blockedRanges });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Error cargando disponibilidad',
      },
      { status: 500 }
    );
  }
}
