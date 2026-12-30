import { NextResponse } from 'next/server';
import type { AdminRole } from '@kibo/types';
import { sendKiboEmail } from '@kibo/db';
import { requireActiveAdmin } from '@/lib/server-admin-auth';

const VALID_ADMIN_ROLES: AdminRole[] = ['superadmin', 'operator', 'verifier'];

export async function GET() {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.ctx.adminClient
    .from('users')
    .select('id, email, full_name, admin_role, is_active, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    admins: data ?? [],
    currentAdminRole: auth.ctx.adminRow.admin_role,
    currentAdminId: auth.ctx.adminRow.id,
  });
}

export async function POST(request: Request) {
  const auth = await requireActiveAdmin(['superadmin']);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      email?: string;
      fullName?: string;
      password?: string;
      adminRole?: AdminRole;
    };

    const email = String(body.email ?? '').trim().toLowerCase();
    const fullName = String(body.fullName ?? '').trim();
    const password = String(body.password ?? '');
    const adminRole: AdminRole = VALID_ADMIN_ROLES.includes(
      body.adminRole as AdminRole
    )
      ? (body.adminRole as AdminRole)
      : 'operator';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, error: 'Ingresa un correo electrónico válido.' },
        { status: 400 }
      );
    }
    if (fullName.length < 3) {
      return NextResponse.json(
        { ok: false, error: 'El nombre completo debe tener al menos 3 caracteres.' },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { ok: false, error: 'La contraseña inicial debe tener al menos 8 caracteres.' },
        { status: 400 }
      );
    }

    const { data: existingAdmin } = await auth.ctx.adminClient
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existingAdmin) {
      return NextResponse.json(
        { ok: false, error: 'Ya existe un administrador registrado con ese correo.' },
        { status: 409 }
      );
    }

    let userId: string | null = null;
    const { data: createdAuth, error: createErr } =
      await auth.ctx.adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

    if (createdAuth?.user) {
      userId = createdAuth.user.id;
    } else if (
      createErr?.message.toLowerCase().includes('already') ||
      createErr?.message.toLowerCase().includes('registered')
    ) {
      const { data: listed } = await auth.ctx.adminClient.auth.admin.listUsers({
        perPage: 1000,
      });
      const existingAuth = listed?.users?.find(
        (u) => u.email?.toLowerCase() === email
      );
      if (existingAuth) {
        userId = existingAuth.id;
      }
    }

    if (!userId) {
      return NextResponse.json(
        {
          ok: false,
          error: createErr?.message ?? 'No se pudo crear la cuenta en Auth.',
        },
        { status: 400 }
      );
    }

    const { data: insertedAdmin, error: insertErr } = await auth.ctx.adminClient
      .from('users')
      .insert({
        id: userId,
        email,
        full_name: fullName,
        admin_role: adminRole,
        is_active: true,
      })
      .select('id, email, full_name, admin_role, is_active, created_at')
      .single();

    if (insertErr) {
      return NextResponse.json(
        { ok: false, error: insertErr.message },
        { status: 500 }
      );
    }

    const adminUrl =
      process.env.NEXT_PUBLIC_ADMIN_URL?.replace(/\/$/, '') ||
      'https://admin.kibovenezuela.com';
    void sendKiboEmail({
      to: email,
      subject: 'Tu acceso administrativo en KIBO está activo',
      heading: `Bienvenido al panel de KIBO, ${fullName}`,
      bodyHtml: `<p>Se ha creado tu cuenta administrativa con el rol <strong>${adminRole}</strong>.</p>
                 <p>Puedes ingresar usando tu correo <strong>${email}</strong> y la contraseña inicial asignada.</p>`,
      ctaLabel: 'Ir al Panel Admin',
      ctaUrl: `${adminUrl}/login`,
    });

    return NextResponse.json({ ok: true, admin: insertedAdmin }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo crear el administrador.',
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireActiveAdmin(['superadmin']);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id?: string;
      isActive?: boolean;
      adminRole?: AdminRole;
    };
    const id = String(body.id ?? '').trim();
    if (!id) {
      return NextResponse.json(
        { ok: false, error: 'ID de administrador requerido.' },
        { status: 400 }
      );
    }
    if (id === auth.ctx.adminRow.id && body.isActive === false) {
      return NextResponse.json(
        { ok: false, error: 'No puedes desactivar tu propia cuenta.' },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = {};
    if (typeof body.isActive === 'boolean') patch.is_active = body.isActive;
    if (body.adminRole && VALID_ADMIN_ROLES.includes(body.adminRole)) {
      patch.admin_role = body.adminRole;
    }

    const { data, error } = await auth.ctx.adminClient
      .from('users')
      .update(patch)
      .eq('id', id)
      .select('id, email, full_name, admin_role, is_active, created_at')
      .single();

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, admin: data });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo actualizar el administrador.',
      },
      { status: 500 }
    );
  }
}
