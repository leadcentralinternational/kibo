import { Suspense } from 'react';
import VehicleDetailClient from '@/components/VehicleDetailClient';

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <VehicleDetailClient vehicleId={id} />
    </Suspense>
  );
}
