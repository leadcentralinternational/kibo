import { Suspense } from 'react';
import CartCheckoutClient from '@/components/CartCheckoutClient';

export default function CartPage() {
  return (
    <Suspense fallback={null}>
      <CartCheckoutClient />
    </Suspense>
  );
}
