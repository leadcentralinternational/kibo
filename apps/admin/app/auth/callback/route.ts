import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminServiceClient, createServerSupabaseClient } from '@kibo/db';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error');
  const oauthDescription = searchParams.get('error_description');

  if (oauthError) {
    const params = new URLSearchParams({ error: oauthError });
    if (oauthDescription) params.set('detail', oauthDescription);
    return NextResponse.redirect(`${origin}/login?${params.toString()}`);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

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
          // Ignored
        }
      });
    },
  });

  const { data, error } = await userClient.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    const params = new URLSearchParams({ error: 'auth_failed' });
    if (error?.message) params.set('detail', `exchange: ${error.message}`);
    return NextResponse.redirect(`${origin}/login?${params.toString()}`);
  }

  const adminClient = createAdminServiceClient();
  const { count, error: countError } = await adminClient
    .from('users')
    .select('id', { count: 'exact', head: true });

  if (countError || count === null) {
    await userClient.auth.signOut();
    const params = new URLSearchParams({ error: 'auth_failed' });
    if (countError?.message) params.set('detail', `users_count: ${countError.message}`);
    return NextResponse.redirect(`${origin}/login?${params.toString()}`);
  }

  if (count === 0) {
    // Bootstrap del primer Superadmin cuando no existe ninguno en public.users
    const bootstrapAllowEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    const userEmail = (data.user.email ?? '').toLowerCase();
    if (bootstrapAllowEmail && userEmail !== bootstrapAllowEmail) {
      await userClient.auth.signOut();
      return NextResponse.redirect(`${origin}/login?error=not_admin`);
    }

    const fullName =
      (data.user.user_metadata?.full_name as string | undefined) ||
      (data.user.user_metadata?.name as string | undefined) ||
      data.user.email?.split('@')[0] ||
      'Superadmin';

    const { error: insertErr } = await adminClient.from('users').insert({
      id: data.user.id,
      email: userEmail,
      full_name: fullName,
      admin_role: 'superadmin',
      is_active: true,
    });

    if (insertErr) {
      await userClient.auth.signOut();
      const params = new URLSearchParams({ error: 'bootstrap_failed' });
      if (insertErr.message) params.set('detail', `bootstrap: ${insertErr.message}`);
      return NextResponse.redirect(`${origin}/login?${params.toString()}`);
    }

    return NextResponse.redirect(`${origin}/`);
  }

  // Si ya existen administradores, solo permitir acceso a cuentas activas en public.users
  const { data: existingAdmin } = await adminClient
    .from('users')
    .select('id, is_active')
    .eq('id', data.user.id)
    .maybeSingle();

  if (!existingAdmin || !existingAdmin.is_active) {
    await userClient.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=not_admin`);
  }

  return NextResponse.redirect(`${origin}/`);
}
