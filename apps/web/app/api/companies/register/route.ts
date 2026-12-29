import { NextResponse } from 'next/server';
import { createAdminServiceClient } from '@kibo/db';
import { SUPABASE_PRIVATE_BUCKETS } from '@kibo/types';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const ownerId = String(formData.get('ownerId') ?? '').trim();
    const businessName = String(formData.get('businessName') ?? '').trim();
    const rif = String(formData.get('rif') ?? '').trim().toUpperCase();
    const address = String(formData.get('address') ?? '').trim();
    const actaFile = formData.get('actaFile');
    const rifFile = formData.get('rifFile');

    if (
      !ownerId ||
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

    const admin = createAdminServiceClient();

    // Ensure owner exists in clients (created by auth trigger on signUp) and has no existing company
    const [{ data: clientRow }, { data: existingCompany }] = await Promise.all([
      admin.from('clients').select('id').eq('id', ownerId).maybeSingle(),
      admin.from('companies').select('id').eq('owner_id', ownerId).maybeSingle(),
    ]);

    if (!clientRow) {
      return NextResponse.json(
        { error: 'Usuario no encontrado para asociar la empresa.' },
        { status: 404 }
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

    const { error: insertErr } = await admin.from('companies').insert({
      owner_id: ownerId,
      business_name: businessName,
      rif,
      address,
      acta_constitutiva_path: actaPath,
      rif_doc_path: rifDocPath,
      verification_status: 'pending_review',
    });

    if (insertErr) {
      throw new Error(insertErr.message);
    }

    return NextResponse.json({ ok: true });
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
