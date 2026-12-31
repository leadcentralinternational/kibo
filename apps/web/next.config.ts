import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Allow Cloudflare R2 CDN, Supabase Storage, and HTTPS vehicle photos
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
        pathname: '/**',
      },
    ],
  },
  output: 'standalone',
  transpilePackages: ['@kibo/db', '@kibo/domain', '@kibo/types'],
  async redirects() {
    return [
      { source: '/anfitriones', destination: '/hosts', permanent: false },
      { source: '/carrito', destination: '/cart', permanent: false },
      { source: '/como-funciona', destination: '/how-it-works', permanent: false },
      { source: '/explorar', destination: '/explore', permanent: false },
      { source: '/ingresar', destination: '/login', permanent: false },
      { source: '/mis-viajes', destination: '/trips', permanent: false },
      { source: '/viajes', destination: '/trips', permanent: false },
      { source: '/pagar/:bookingId', destination: '/pay/:bookingId', permanent: false },
      { source: '/pagos/stripe/retorno', destination: '/payments/stripe/return', permanent: false },
      { source: '/perfil', destination: '/profile', permanent: false },
      { source: '/perfil/identidad', destination: '/profile/identity', permanent: false },
      { source: '/perfil/reservas', destination: '/profile/bookings', permanent: false },
      { source: '/perfil/publicaciones', destination: '/profile/listings', permanent: false },
      { source: '/perfil/carros', destination: '/profile/vehicles', permanent: false },
      { source: '/perfil/pagos', destination: '/profile/payments', permanent: false },
      { source: '/perfil/datos', destination: '/profile/payments', permanent: false },
      { source: '/perfil/:slug*', destination: '/profile/:slug*', permanent: false },
      { source: '/publicar', destination: '/publish', permanent: false },
      { source: '/recuperar-clave', destination: '/forgot-password', permanent: false },
      { source: '/registro', destination: '/register', permanent: false },
      { source: '/vehiculos/:id', destination: '/vehicles/:id', permanent: false },
    ];
  },
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
