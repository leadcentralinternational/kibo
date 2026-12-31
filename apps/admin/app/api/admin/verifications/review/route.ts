import { NextResponse } from 'next/server';
import { getDocTypeLabel } from '@kibo/types';
import { sendKiboNotificationEmail } from '@kibo/db';
import { requireActiveAdmin } from '@/lib/server-admin-auth';

type AdminClient = Extract<Awaited<ReturnType<typeof requireActiveAdmin>>, { ok: true }>['ctx']['adminClient'];

async function ensureVehicleHostIdentityApproved(
  adminClient: AdminClient,
  vehicleId: string
): Promise<NextResponse | null> {
  const { data: vehOwnerRow, error: vehOwnerErr } = await adminClient
    .from('vehicles')
    .select('host_id')
    .eq('id', vehicleId)
    .maybeSingle();

  if (vehOwnerErr) {
    return NextResponse.json({ ok: false, error: vehOwnerErr.message }, { status: 500 });
  }
  if (!vehOwnerRow?.host_id) {
    return NextResponse.json({ ok: false, error: 'Vehículo no encontrado.' }, { status: 404 });
  }

  const { data: hostClient, error: hostErr } = await adminClient
    .from('clients')
    .select('identity_status')
    .eq('id', vehOwnerRow.host_id)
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
  return null;
}

export async function POST(request: Request) {
  try {
    const auth = await requireActiveAdmin();
    if (!auth.ok) return auth.response;
    const { adminClient, adminRow } = auth.ctx;

    const body = (await request.json()) as {
      itemId?: string;
      kind?: 'identidad' | 'conduccion' | 'vehiculo' | 'empresa';
      decision?: 'verificado' | 'rechazado';
      reviewerNote?: string;
      documentId?: string;
      dailyRateUsd?: number;
      counterOfferOnly?: boolean;
    };

    if (
      !body.itemId ||
      (body.kind !== 'identidad' &&
        body.kind !== 'conduccion' &&
        body.kind !== 'vehiculo' &&
        body.kind !== 'empresa') ||
      (body.decision !== 'verificado' && body.decision !== 'rechazado')
    ) {
      return NextResponse.json({ ok: false, error: 'Datos o parámetros inválidos' }, { status: 400 });
    }

    if (
      body.dailyRateUsd !== undefined &&
      (!Number.isFinite(body.dailyRateUsd) || body.dailyRateUsd < 10 || body.dailyRateUsd > 1000)
    ) {
      return NextResponse.json(
        { ok: false, error: 'La tarifa diaria debe estar entre $10 y $1000 USD.' },
        { status: 400 }
      );
    }

    const approved = body.decision === 'verificado';
    const now = new Date().toISOString();

    if (body.kind === 'empresa') {
      const companyId = body.itemId.replace(/^company:/, '');
      const { data: updatedCo, error: coErr } = await adminClient
        .from('companies')
        .update({
          verification_status: approved ? 'approved' : 'rejected',
          updated_at: now,
        })
        .eq('id', companyId)
        .select('owner_id, business_name, rif')
        .maybeSingle();

      if (coErr || !updatedCo) {
        return NextResponse.json(
          { ok: false, error: coErr?.message ?? 'Empresa no encontrada' },
          { status: 500 }
        );
      }

      await adminClient.from('notifications').insert({
        user_id: updatedCo.owner_id,
        type: approved ? 'company_approved' : 'company_rejected',
        title: approved
          ? 'Cuenta jurídica aprobada'
          : 'Observación en solicitud de empresa',
        body: approved
          ? `${updatedCo.business_name} (${updatedCo.rif}) fue aprobada. Tu perfil ahora opera como Cuenta de empresa.`
          : body.reviewerNote?.trim() || 'Por favor revisa los recaudos de tu empresa.',
        link_url: '/profile',
      });

      await sendKiboNotificationEmail(adminClient, {
        userId: updatedCo.owner_id,
        subject: approved
          ? `Cuenta jurídica aprobada: ${updatedCo.business_name}`
          : 'Observación en tu solicitud de cuenta jurídica',
        heading: approved
          ? '¡Tu cuenta jurídica fue aprobada!'
          : 'Revisión requerida en tu solicitud empresarial',
        message: approved
          ? `${updatedCo.business_name} (${updatedCo.rif}) quedó verificada en KIBO.`
          : body.reviewerNote?.trim() || 'Revisa los documentos de tu empresa en Mi perfil.',
        ctaLabel: 'Ir a Mi perfil',
        ctaPath: '/profile',
      });

      return NextResponse.json({ ok: true });
    }

    if (body.kind === 'identidad' || body.kind === 'conduccion') {
      const clientId = body.itemId.replace(/^driving:/, '');
      const isLevel1 = body.kind === 'identidad';
      const stageDocTypes = isLevel1
        ? ['id_front', 'id_back', 'selfie_with_id']
        : ['license_front', 'license_back', 'medical_cert'];
      const requiredDocs = isLevel1
        ? ['id_front', 'selfie_with_id']
        : ['license_front', 'license_back', 'medical_cert'];

      const computeAggregateStatus = (l1: string, l2: string) => {
        if (l1 === 'rejected' || l2 === 'rejected') return 'rejected';
        if (l1 === 'approved' && l2 === 'approved') return 'approved';
        if (
          l1 === 'pending_review' ||
          l1 === 'approved' ||
          l2 === 'pending_review' ||
          l2 === 'approved'
        ) {
          return 'pending_review';
        }
        return 'not_submitted';
      };

      const { data: currClient } = await adminClient
        .from('clients')
        .select('identity_status, identity_rejection_reason, driving_status, driving_rejection_reason')
        .eq('id', clientId)
        .maybeSingle();

      if (body.documentId) {
        const { data: updatedDoc, error: docErr } = await adminClient
          .from('kyc_documents')
          .update({
            status: approved ? 'approved' : 'rejected',
            reviewer_note: body.reviewerNote ?? null,
            reviewed_by: adminRow.id,
            reviewed_at: now,
          })
          .eq('id', body.documentId)
          .eq('user_id', clientId)
          .select('doc_type')
          .maybeSingle();

        if (docErr) {
          return NextResponse.json({ ok: false, error: docErr.message }, { status: 500 });
        }

        const { data: allDocs } = await adminClient
          .from('kyc_documents')
          .select('doc_type, status, created_at')
          .eq('user_id', clientId)
          .in('doc_type', stageDocTypes)
          .order('created_at', { ascending: false });

        const latestByType = new Map<string, string>();
        for (const d of allDocs ?? []) {
          if (!latestByType.has(d.doc_type)) {
            latestByType.set(d.doc_type, d.status);
          }
        }
        const statuses = Array.from(latestByType.values());
        const hasRejected = statuses.includes('rejected');
        const allApproved = requiredDocs.every((req) => latestByType.get(req) === 'approved');

        const nextStageStatus = hasRejected
          ? 'rejected'
          : allApproved
            ? 'approved'
            : 'pending_review';

        const nextL1 = isLevel1 ? nextStageStatus : (currClient?.identity_status ?? 'not_submitted');
        const nextL2 = isLevel1 ? (currClient?.driving_status ?? 'not_submitted') : nextStageStatus;
        const nextAgg = computeAggregateStatus(nextL1, nextL2);

        const clientUpdate: Record<string, unknown> = {
          kyc_status: nextAgg,
          updated_at: now,
        };
        if (isLevel1) {
          clientUpdate.identity_status = nextStageStatus;
          clientUpdate.identity_rejection_reason = hasRejected
            ? body.reviewerNote ?? 'Uno o más recaudos de Identidad requieren corrección.'
            : null;
        } else {
          clientUpdate.driving_status = nextStageStatus;
          clientUpdate.driving_rejection_reason = hasRejected
            ? body.reviewerNote ?? 'Uno o más recaudos de Conducción requieren corrección.'
            : null;
        }
        clientUpdate.kyc_rejection_reason =
          nextL1 === 'rejected'
            ? (clientUpdate.identity_rejection_reason ?? currClient?.identity_rejection_reason ?? null)
            : nextL2 === 'rejected'
              ? (clientUpdate.driving_rejection_reason ?? currClient?.driving_rejection_reason ?? null)
              : null;

        const { error: clientErr } = await adminClient
          .from('clients')
          .update(clientUpdate)
          .eq('id', clientId);

        if (clientErr) {
          return NextResponse.json({ ok: false, error: clientErr.message }, { status: 500 });
        }

        if (!approved) {
          const docLabel = getDocTypeLabel(updatedDoc?.doc_type ?? 'documento');
          const notifTitle = `Actualización requerida (${isLevel1 ? 'Nivel 1' : 'Nivel 2'}): ${docLabel}`;
          const notifBody =
            body.reviewerNote ?? 'Por favor vuelve a subir este documento en Mi Perfil.';
          const notifUrl = updatedDoc?.doc_type
            ? `/profile?doc=${updatedDoc.doc_type}#doc-${updatedDoc.doc_type}`
            : isLevel1
              ? '/profile/identity#nivel-1'
              : '/profile/identity#nivel-2';
          await adminClient.from('notifications').insert({
            user_id: clientId,
            type: 'kyc_rejected',
            title: notifTitle,
            body: notifBody,
            link_url: notifUrl,
          });
          void sendKiboNotificationEmail(adminClient, {
            userId: clientId,
            subject: `KIBO — ${notifTitle}`,
            heading: notifTitle,
            message: notifBody,
            ctaLabel: 'Actualizar documento',
            ctaPath: notifUrl,
          });
        } else if (nextStageStatus === 'approved') {
          const notifTitle = isLevel1
            ? '¡Nivel 1 (Identidad) aprobado!'
            : '¡Nivel 2 (Conducción) aprobado!';
          const notifBody = isLevel1
            ? 'Tu identidad fue verificada. Ya puedes publicar tus vehículos en KIBO. Completa Nivel 2 cuando desees alquilar.'
            : 'Tu licencia y certificado médico fueron aprobados. Ya estás habilitado para alquilar vehículos en KIBO.';
          const notifUrl = isLevel1 ? '/publish' : '/explore';
          await adminClient.from('notifications').insert({
            user_id: clientId,
            type: 'kyc_approved',
            title: notifTitle,
            body: notifBody,
            link_url: notifUrl,
          });
          void sendKiboNotificationEmail(adminClient, {
            userId: clientId,
            subject: `KIBO — ${notifTitle}`,
            heading: notifTitle,
            message: notifBody,
            ctaLabel: isLevel1 ? 'Publicar mi carro' : 'Explorar carros',
            ctaPath: notifUrl,
          });
        }

        return NextResponse.json({ ok: true, status: nextStageStatus });
      }

      // Revisión global de la etapa seleccionada: actualiza solo la última versión de cada doc_type de esa etapa
      const { data: latestDocs } = await adminClient
        .from('kyc_documents')
        .select('id, doc_type, created_at')
        .eq('user_id', clientId)
        .in('doc_type', stageDocTypes)
        .order('created_at', { ascending: false });

      const latestIds: string[] = [];
      const seenTypes = new Set<string>();
      for (const d of latestDocs ?? []) {
        if (!seenTypes.has(d.doc_type)) {
          seenTypes.add(d.doc_type);
          latestIds.push(d.id);
        }
      }

      if (latestIds.length > 0) {
        await adminClient
          .from('kyc_documents')
          .update({
            status: approved ? 'approved' : 'rejected',
            reviewer_note: body.reviewerNote ?? null,
            reviewed_by: adminRow.id,
            reviewed_at: now,
          })
          .in('id', latestIds);
      }

      const nextStageStatus = approved ? 'approved' : 'rejected';
      const nextL1 = isLevel1 ? nextStageStatus : (currClient?.identity_status ?? 'not_submitted');
      const nextL2 = isLevel1 ? (currClient?.driving_status ?? 'not_submitted') : nextStageStatus;
      const nextAgg = computeAggregateStatus(nextL1, nextL2);

      const clientUpdate: Record<string, unknown> = {
        kyc_status: nextAgg,
        updated_at: now,
      };
      if (isLevel1) {
        clientUpdate.identity_status = nextStageStatus;
        clientUpdate.identity_rejection_reason = approved
          ? null
          : body.reviewerNote ?? 'Documentación de Identidad rechazada.';
      } else {
        clientUpdate.driving_status = nextStageStatus;
        clientUpdate.driving_rejection_reason = approved
          ? null
          : body.reviewerNote ?? 'Documentación de Conducción rechazada.';
      }
      clientUpdate.kyc_rejection_reason =
        nextL1 === 'rejected'
          ? (clientUpdate.identity_rejection_reason ?? currClient?.identity_rejection_reason ?? null)
          : nextL2 === 'rejected'
            ? (clientUpdate.driving_rejection_reason ?? currClient?.driving_rejection_reason ?? null)
            : null;

      const { error: clientErr } = await adminClient
        .from('clients')
        .update(clientUpdate)
        .eq('id', clientId);

      if (clientErr) {
        return NextResponse.json({ ok: false, error: clientErr.message }, { status: 500 });
      }

      const globalTitle = approved
        ? isLevel1
          ? '¡Nivel 1 (Identidad) aprobado!'
          : '¡Nivel 2 (Conducción) aprobado!'
        : isLevel1
          ? 'Tu Validación de Identidad (Nivel 1) requiere ajustes'
          : 'Tu Validación de Conducción (Nivel 2) requiere ajustes';
      const globalBody = approved
        ? isLevel1
          ? 'Tu identidad fue verificada. Ya puedes publicar tus vehículos en KIBO. Completa Nivel 2 cuando desees alquilar.'
          : 'Tu licencia y certificado médico fueron aprobados. Ya puedes alquilar vehículos en KIBO.'
        : body.reviewerNote ?? 'Revisa tus documentos en Mi Perfil.';
      const globalPath = approved
        ? isLevel1
          ? '/publish'
          : '/explore'
        : isLevel1
          ? '/profile/identity#nivel-1'
          : '/profile/identity#nivel-2';

      await adminClient.from('notifications').insert({
        user_id: clientId,
        type: approved ? 'kyc_approved' : 'kyc_rejected',
        title: globalTitle,
        body: globalBody,
        link_url: globalPath,
      });
      void sendKiboNotificationEmail(adminClient, {
        userId: clientId,
        subject: `KIBO — ${globalTitle}`,
        heading: globalTitle,
        message: globalBody,
        ctaLabel: approved ? (isLevel1 ? 'Publicar mi carro' : 'Explorar carros') : 'Ir a Mi Perfil',
        ctaPath: globalPath,
      });

      return NextResponse.json({ ok: true, status: nextStageStatus });
    }

    // kind === 'vehiculo'
    if (body.counterOfferOnly && typeof body.dailyRateUsd === 'number' && body.dailyRateUsd > 0) {
      const { data: vehicleRow, error: vehErr } = await adminClient
        .from('vehicles')
        .update({
          daily_rate_usd: Math.round(body.dailyRateUsd),
          status: 'price_pending_host',
          updated_at: now,
        })
        .eq('id', body.itemId)
        .select('host_id, make, model, daily_rate_usd')
        .single();

      if (vehErr) {
        return NextResponse.json({ ok: false, error: vehErr.message }, { status: 500 });
      }

      if (vehicleRow?.host_id) {
        await adminClient.from('notifications').insert({
          user_id: vehicleRow.host_id,
          type: 'kyv_approved',
          title: `Contraoferta de tarifa: ${vehicleRow.make} ${vehicleRow.model} ($${vehicleRow.daily_rate_usd}/24h)`,
          body: `Administración propuso una tarifa de $${vehicleRow.daily_rate_usd}/24h. Ingresa a Validación de carros para aceptar o contraofertar.`,
          link_url: '/profile/vehicles',
        });
      }

      return NextResponse.json({ ok: true, status: 'price_pending_host' });
    }

    if (body.documentId) {
      const { data: updatedVehDoc, error: vDocErr } = await adminClient
        .from('vehicle_documents')
        .update({
          status: approved ? 'approved' : 'rejected',
          reviewer_note: body.reviewerNote ?? null,
          reviewed_by: adminRow.id,
          reviewed_at: now,
        })
        .eq('id', body.documentId)
        .eq('vehicle_id', body.itemId)
        .select('doc_type')
        .maybeSingle();

      if (vDocErr) {
        return NextResponse.json({ ok: false, error: vDocErr.message }, { status: 500 });
      }

      const { data: allVehDocs } = await adminClient
        .from('vehicle_documents')
        .select('doc_type, status, created_at')
        .eq('vehicle_id', body.itemId)
        .order('created_at', { ascending: false });

      const latestVehByType = new Map<string, string>();
      for (const d of allVehDocs ?? []) {
        if (!latestVehByType.has(d.doc_type)) {
          latestVehByType.set(d.doc_type, d.status);
        }
      }
      const vehStatuses = Array.from(latestVehByType.values());
      const hasRejected = vehStatuses.includes('rejected');
      const allApproved = vehStatuses.length > 0 && vehStatuses.every((s) => s === 'approved');
      const isCounterOffer = typeof body.dailyRateUsd === 'number' && body.dailyRateUsd > 0;
      const nextVehStatus = hasRejected
        ? 'rejected'
        : allApproved
          ? isCounterOffer
            ? 'price_pending_host'
            : 'approved'
          : 'pending_review';

      if (nextVehStatus === 'approved') {
        const identityBlock = await ensureVehicleHostIdentityApproved(adminClient, body.itemId);
        if (identityBlock) return identityBlock;
      }

      const vehicleUpdatePayload: Record<string, unknown> = {
        status: nextVehStatus,
        kyv_rejection_reason: hasRejected
          ? body.reviewerNote ?? 'Uno o más recaudos requieren actualización.'
          : null,
        updated_at: now,
      };
      if (allApproved && isCounterOffer) {
        vehicleUpdatePayload.daily_rate_usd = Math.round(body.dailyRateUsd!);
      }

      const { data: vehicleRow, error: vehErr } = await adminClient
        .from('vehicles')
        .update(vehicleUpdatePayload)
        .eq('id', body.itemId)
        .select('host_id, make, model, daily_rate_usd')
        .single();

      if (vehErr) {
        return NextResponse.json({ ok: false, error: vehErr.message }, { status: 500 });
      }

      if (
        vehicleRow?.host_id &&
        (!approved || nextVehStatus === 'price_pending_host' || nextVehStatus === 'approved')
      ) {
        const vehDocLabel = getDocTypeLabel(updatedVehDoc?.doc_type ?? 'documento');
        const assignedRate = Number(vehicleRow.daily_rate_usd ?? body.dailyRateUsd ?? 0);
        await adminClient.from('notifications').insert({
          user_id: vehicleRow.host_id,
          type: nextVehStatus === 'rejected' ? 'kyv_rejected' : 'kyv_approved',
          title:
            nextVehStatus === 'approved'
              ? `Vehículo aprobado y publicado: ${vehicleRow.make} ${vehicleRow.model}`
              : nextVehStatus === 'price_pending_host'
                ? `Contraoferta de tarifa: ${vehicleRow.make} ${vehicleRow.model} ($${assignedRate}/24h)`
                : `Actualización requerida (${vehDocLabel}) · ${vehicleRow.make} ${vehicleRow.model}`,
          body:
            nextVehStatus === 'approved'
              ? `Tu vehículo fue aprobado con la tarifa propuesta de $${assignedRate}/24h y ya está publicado.`
              : nextVehStatus === 'price_pending_host'
                ? `Administración propuso una tarifa de $${assignedRate}/24h. Ingresa a Validación de carros para aceptar o contraofertar.`
                : body.reviewerNote ?? 'Revisa los documentos de tu vehículo.',
          link_url: '/profile/vehicles',
        });
      }

      return NextResponse.json({ ok: true, status: nextVehStatus });
    }

    const isCounterOffer = approved && typeof body.dailyRateUsd === 'number' && body.dailyRateUsd > 0;
    const nextGlobalVehStatus = !approved
      ? 'rejected'
      : isCounterOffer
        ? 'price_pending_host'
        : 'approved';

    if (nextGlobalVehStatus === 'approved') {
      const identityBlock = await ensureVehicleHostIdentityApproved(adminClient, body.itemId);
      if (identityBlock) return identityBlock;
    }

    // Revisión global KYV: actualiza solo la última versión de cada doc_type
    const { data: latestVehDocs } = await adminClient
      .from('vehicle_documents')
      .select('id, doc_type, created_at')
      .eq('vehicle_id', body.itemId)
      .order('created_at', { ascending: false });

    const latestVehIds: string[] = [];
    const seenVehTypes = new Set<string>();
    for (const d of latestVehDocs ?? []) {
      if (!seenVehTypes.has(d.doc_type)) {
        seenVehTypes.add(d.doc_type);
        latestVehIds.push(d.id);
      }
    }

    if (latestVehIds.length > 0) {
      await adminClient
        .from('vehicle_documents')
        .update({
          status: approved ? 'approved' : 'rejected',
          reviewer_note: body.reviewerNote ?? null,
          reviewed_by: adminRow.id,
          reviewed_at: now,
        })
        .in('id', latestVehIds);
    }

    const globalUpdatePayload: Record<string, unknown> = {
      status: nextGlobalVehStatus,
      kyv_rejection_reason: approved ? null : body.reviewerNote ?? 'Documentación rechazada.',
      updated_at: now,
    };
    if (isCounterOffer) {
      globalUpdatePayload.daily_rate_usd = Math.round(body.dailyRateUsd!);
    }

    const { data: vehicleRow, error: vehErr } = await adminClient
      .from('vehicles')
      .update(globalUpdatePayload)
      .eq('id', body.itemId)
      .select('host_id, make, model, daily_rate_usd')
      .single();

    if (vehErr) {
      return NextResponse.json({ ok: false, error: vehErr.message }, { status: 500 });
    }

    if (vehicleRow?.host_id) {
      const assignedRate = Number(vehicleRow.daily_rate_usd ?? body.dailyRateUsd ?? 0);
      await adminClient.from('notifications').insert({
        user_id: vehicleRow.host_id,
        type: approved ? 'kyv_approved' : 'kyv_rejected',
        title:
          nextGlobalVehStatus === 'approved'
            ? `Vehículo aprobado y publicado: ${vehicleRow.make} ${vehicleRow.model}`
            : nextGlobalVehStatus === 'price_pending_host'
              ? `Contraoferta de tarifa: ${vehicleRow.make} ${vehicleRow.model} ($${assignedRate}/24h)`
              : `Publicación rechazada: ${vehicleRow.make} ${vehicleRow.model}`,
        body:
          nextGlobalVehStatus === 'approved'
            ? `Tu vehículo fue aprobado con la tarifa propuesta de $${assignedRate}/24h y ya está publicado.`
            : nextGlobalVehStatus === 'price_pending_host'
              ? `Administración propuso una tarifa de $${assignedRate}/24h. Ingresa a Validación de carros para aceptar o contraofertar.`
              : body.reviewerNote ?? 'Revisa los documentos de tu vehículo.',
        link_url: '/profile/vehicles',
      });
    }

    return NextResponse.json({ ok: true, status: nextGlobalVehStatus });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Error interno' },
      { status: 500 }
    );
  }
}
