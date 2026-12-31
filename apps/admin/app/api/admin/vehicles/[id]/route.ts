import { NextResponse } from 'next/server';
import { requireActiveAdmin } from '@/lib/server-admin-auth';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireActiveAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = (await request.json()) as {
      status?: 'approved' | 'paused' | 'suspended' | 'pending_review';
      dailyRateUsd?: number;
    };

    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.status) {
      if (body.status === 'approved') {
        const { data: vehicleRow, error: vehicleFetchErr } = await auth.ctx.adminClient
          .from('vehicles')
          .select('host_id')
          .eq('id', id)
          .maybeSingle();

        if (vehicleFetchErr) {
          return NextResponse.json({ ok: false, error: vehicleFetchErr.message }, { status: 500 });
        }
        if (!vehicleRow?.host_id) {
          return NextResponse.json({ ok: false, error: 'Vehículo no encontrado.' }, { status: 404 });
        }

        const { data: hostClient, error: hostErr } = await auth.ctx.adminClient
          .from('clients')
          .select('identity_status')
          .eq('id', vehicleRow.host_id)
          .maybeSingle();

        if (hostErr) {
          return NextResponse.json({ ok: false, error: hostErr.message }, { status: 500 });
        }
        if (hostClient?.identity_status !== 'approved') {
          return NextResponse.json(
            {
              ok: false,
              error:
                'No se puede aprobar o publicar este vehículo hasta que el propietario tenga su Identidad (Nivel 1) aprobada.',
            },
            { status: 400 }
          );
        }
      }
      updatePayload.status = body.status;
    }
    if (typeof body.dailyRateUsd === 'number') {
      if (!Number.isFinite(body.dailyRateUsd) || body.dailyRateUsd < 10 || body.dailyRateUsd > 1000) {
        return NextResponse.json(
          { ok: false, error: 'Tarifa diaria fuera de rango ($10–$1000).' },
          { status: 400 }
        );
      }
      updatePayload.daily_rate_usd = Math.round(body.dailyRateUsd);
    }

    const { error } = await auth.ctx.adminClient
      .from('vehicles')
      .update(updatePayload)
      .eq('id', id);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Error interno' },
      { status: 500 }
    );
  }
}
