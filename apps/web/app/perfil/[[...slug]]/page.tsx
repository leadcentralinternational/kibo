import { Suspense } from 'react';
import ProfilePageClient from '@/components/ProfilePageClient';

type ProfileSection = 'identidad' | 'reservas' | 'publicaciones' | 'carros' | 'datos';

const SLUG_TO_TAB: Record<string, ProfileSection> = {
  identidad: 'identidad',
  reservas: 'reservas',
  publicaciones: 'publicaciones',
  carros: 'carros',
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
