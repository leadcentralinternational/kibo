import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServerSupabaseClient } from '@kibo/db';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error');
  const oauthDescription = searchParams.get('error_description');
  const next = searchParams.get('next') ?? '/perfil';
  const safeNext =
    next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')
      ? next
      : '/perfil';

  if (oauthError) {
    const params = new URLSearchParams({ error: oauthError });
    if (oauthDescription) params.set('detail', oauthDescription);
    return NextResponse.redirect(`${origin}/ingresar?${params.toString()}`);
  }

  let exchangeErrorMsg: string | null = null;
  if (code) {
    const cookieStore = await cookies();
    const supabase = createServerSupabaseClient({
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

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      exchangeErrorMsg = error.message;
    }
    if (!error && data.user) {
      const { data: isAdmin } = await supabase.rpc('is_admin');
      if (isAdmin) {
        await supabase.auth.signOut();
        return NextResponse.redirect(`${origin}/ingresar?error=admin_account_blocked`);
      }

      const fullName =
        (data.user.user_metadata?.full_name as string | undefined) ||
        (data.user.user_metadata?.name as string | undefined) ||
        data.user.email?.split('@')[0] ||
        'Usuario KIBO';

      await supabase.from('clients').upsert(
        {
          id: data.user.id,
          full_name: fullName,
          avatar_url: (data.user.user_metadata?.avatar_url as string | undefined) ?? null,
          phone_whatsapp:
            (data.user.user_metadata?.phone_whatsapp as string | undefined) ?? null,
          user_mode:
            (data.user.user_metadata?.user_mode as string | undefined) ?? 'conductor',
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );

      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  const errParams = new URLSearchParams({ error: 'auth_callback_failed' });
  if (exchangeErrorMsg) errParams.set('detail', exchangeErrorMsg);
  else if (!code) errParams.set('detail', 'missing_code');
  return NextResponse.redirect(`${origin}/ingresar?${errParams.toString()}`);
}
