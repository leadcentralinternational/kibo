import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@kibo/db', '@kibo/domain', '@kibo/types'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
