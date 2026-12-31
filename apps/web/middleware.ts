import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@kibo/db';

export async function middleware(request: NextRequest) {
  const host = (
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (host.startsWith('www.')) {
    const targetUrl = request.nextUrl.clone();
    targetUrl.protocol = 'https:';
    targetUrl.host = host.slice(4);
    return NextResponse.redirect(targetUrl, 308);
  }

  if (
    process.env.NEXT_PUBLIC_COMING_SOON === 'true' &&
    request.nextUrl.pathname !== '/' &&
    !request.nextUrl.pathname.startsWith('/api/')
  ) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return response;
  }

  try {
    const supabase = createServerSupabaseClient({
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request: { headers: request.headers },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    });

    await supabase.auth.getUser();
  } catch {
    // Env vars not configured in static/test context
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
