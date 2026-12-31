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

export async function POST(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const formData = await request.formData();
    const disputeId = String(formData.get('disputeId') ?? '').trim();
    const file = formData.get('file');

    if (!disputeId || !(file instanceof File)) {
      return NextResponse.json({ error: 'Archivo o disputa inválida' }, { status: 400 });
    }

    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      return NextResponse.json(
        { error: 'Solo se permiten fotografías o videos.' },
        { status: 400 }
      );
    }

    const admin = createAdminServiceClient();
    const { data: dispute } = await admin
      .from('disputes')
      .select('id, opened_by, against_user_id')
      .eq('id', disputeId)
      .maybeSingle();

    if (!dispute || (dispute.opened_by !== userId && dispute.against_user_id !== userId)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `appeals/${disputeId}/${Date.now()}-${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await admin.storage
      .from(SUPABASE_PRIVATE_BUCKETS.KYC)
      .upload(storagePath, buffer, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || 'application/octet-stream',
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const { data: signed } = await admin.storage
      .from(SUPABASE_PRIVATE_BUCKETS.KYC)
      .createSignedUrl(storagePath, 60 * 60 * 24);

    return NextResponse.json({
      ok: true,
      attachment: {
        path: storagePath,
        name: file.name,
        contentType: file.type,
        kind: isVideo ? 'video' : 'image',
        signedUrl: signed?.signedUrl ?? null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error subiendo evidencia' },
      { status: 500 }
    );
  }
}
