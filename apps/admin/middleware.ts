import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@kibo/db';

const PUBLIC_PATHS = [
  '/login',
  '/auth/callback',
  '/api/health',
  '/api/auth/bootstrap-status',
  '/api/cron/daily-maintenance',
  '/assets',
  '/images',
];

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

  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    pathname.startsWith('/_next') ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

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

    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { ok: false, error: 'No autenticado' },
          { status: 401 }
        );
      }
      return NextResponse.redirect(new URL('/login', request.url));
    }
  } catch {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { ok: false, error: 'Error de autenticación' },
        { status: 401 }
      );
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|assets/|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
