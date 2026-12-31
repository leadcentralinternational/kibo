import { Suspense } from 'react';
import BookingPaymentClient from '@/components/BookingPaymentClient';

export default async function PayBookingPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;
  return (
    <Suspense fallback={null}>
      <BookingPaymentClient bookingId={bookingId} />
    </Suspense>
  );
}
