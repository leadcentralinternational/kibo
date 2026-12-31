import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  createAdminServiceClient,
  createServerSupabaseClient,
  sendKiboNotificationEmail,
} from '@kibo/db';
import { SUPABASE_PRIVATE_BUCKETS } from '@kibo/types';

async function getAuthenticatedUserId(): Promise<string | null> {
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
          // Ignored when headers already sent
        }
      });
    },
  });
  const { data } = await userClient.auth.getUser();
  return data.user?.id ?? null;
}

export async function GET() {
  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }
  const admin = createAdminServiceClient();
  const { data, error } = await admin
    .from('companies')
    .select('id, business_name, rif, address, verification_status, created_at')
    .eq('owner_id', ownerId)
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, company: data ?? null });
}

export async function POST(request: Request) {
  try {
    const ownerId = await getAuthenticatedUserId();
    if (!ownerId) {
      return NextResponse.json(
        { error: 'Debes iniciar sesión para convertir tu cuenta a jurídica.' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const businessName = String(formData.get('businessName') ?? '').trim();
    const rif = String(formData.get('rif') ?? '').trim().toUpperCase();
    const address = String(formData.get('address') ?? '').trim();
    const isLegalRepresentative = formData.get('isLegalRepresentative') === 'true';
    const actaFile = formData.get('actaFile');
    const rifFile = formData.get('rifFile');

    if (
      businessName.length < 3 ||
      rif.length < 6 ||
      address.length < 8 ||
      !(actaFile instanceof File) ||
      !(rifFile instanceof File)
    ) {
      return NextResponse.json(
        { error: 'Completa todos los datos y documentos de la empresa.' },
        { status: 400 }
      );
    }

    if (!isLegalRepresentative) {
      return NextResponse.json(
        { error: 'Debes confirmar que estás autorizado como representante legal de la empresa.' },
        { status: 400 }
      );
    }

    const admin = createAdminServiceClient();

    const [{ data: clientRow }, { data: existingCompany }] = await Promise.all([
      admin.from('clients').select('id, identity_status').eq('id', ownerId).maybeSingle(),
      admin.from('companies').select('id').eq('owner_id', ownerId).maybeSingle(),
    ]);

    if (!clientRow) {
      return NextResponse.json(
        { error: 'Perfil de cliente no encontrado.' },
        { status: 404 }
      );
    }

    if (clientRow.identity_status !== 'approved') {
      return NextResponse.json(
        { error: 'Debes tener tu Identidad (Nivel 1) aprobada antes de registrar una cuenta jurídica.' },
        { status: 400 }
      );
    }

    if (existingCompany) {
      return NextResponse.json(
        { error: 'Ya existe una empresa registrada para esta cuenta.' },
        { status: 409 }
      );
    }

    const uploadDoc = async (prefix: string, file: File) => {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${ownerId}/${prefix}-${Date.now()}-${safeName}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      const { error } = await admin.storage
        .from(SUPABASE_PRIVATE_BUCKETS.KYC)
        .upload(storagePath, buffer, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type || 'application/octet-stream',
        });
      if (error) throw new Error(error.message);
      return storagePath;
    };

    const [actaPath, rifDocPath] = await Promise.all([
      uploadDoc('company-acta', actaFile),
      uploadDoc('company-rif', rifFile),
    ]);

    const { data: inserted, error: insertErr } = await admin
      .from('companies')
      .insert({
        owner_id: ownerId,
        business_name: businessName,
        rif,
        address,
        acta_constitutiva_path: actaPath,
        rif_doc_path: rifDocPath,
        verification_status: 'pending_review',
      })
      .select('id, business_name, rif, address, verification_status, created_at')
      .single();

    if (insertErr) {
      throw new Error(insertErr.message);
    }

    void sendKiboNotificationEmail(admin, {
      userId: ownerId,
      subject: `KIBO — Solicitud de cuenta jurídica recibida (${businessName})`,
      heading: 'Recibimos los documentos de tu empresa',
      message: `Registramos la solicitud para <strong>${businessName}</strong> (RIF: <strong>${rif}</strong>). Nuestro equipo revisará tu Acta Constitutiva y RIF en menos de 24 horas.`,
      ctaLabel: 'Ver mi perfil',
      ctaPath: '/profile/payments',
    });

    return NextResponse.json({ ok: true, company: inserted });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo registrar la empresa.',
      },
      { status: 500 }
    );
  }
}
