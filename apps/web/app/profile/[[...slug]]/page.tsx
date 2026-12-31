import { Suspense } from 'react';
import ProfilePageClient from '@/components/ProfilePageClient';

type ProfileSection = 'identidad' | 'reservas' | 'publicaciones' | 'carros' | 'datos';

const SLUG_TO_TAB: Record<string, ProfileSection> = {
  identity: 'identidad',
  identidad: 'identidad',
  bookings: 'reservas',
  reservas: 'reservas',
  listings: 'publicaciones',
  publicaciones: 'publicaciones',
  vehicles: 'carros',
  carros: 'carros',
  payments: 'datos',
  pagos: 'datos',
  datos: 'datos',
};

export default async function PerfilCatchAllPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  const raw = slug?.[0]?.toLowerCase() ?? 'identidad';
  const initialTab: ProfileSection = SLUG_TO_TAB[raw] ?? 'identidad';

  return (
    <Suspense fallback={null}>
      <ProfilePageClient initialTab={initialTab} />
    </Suspense>
  );
}
