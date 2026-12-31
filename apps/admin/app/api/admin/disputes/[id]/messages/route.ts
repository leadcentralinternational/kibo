import { NextResponse } from 'next/server';
import { requireActiveAdmin } from '@/lib/server-admin-auth';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireActiveAdmin();
    if (!auth.ok) return auth.response;
    const { adminClient, adminRow } = auth.ctx;
    const { id } = await context.params;

    const body = (await request.json()) as { body?: string };
    const text = body.body?.trim() ?? '';
    if (!text) {
      return NextResponse.json(
        { ok: false, error: 'Escribe un mensaje.' },
        { status: 400 }
      );
    }

    const { data: inserted, error } = await adminClient
      .from('dispute_messages')
      .insert({
        dispute_id: id,
        sender_id: adminRow.id,
        sender_role: 'admin',
        body: text,
        attachments_json: [],
        is_internal_admin_note: false,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, message: inserted });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Error enviando mensaje' },
      { status: 500 }
    );
  }
}
