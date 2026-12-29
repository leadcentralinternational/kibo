import KiboMarketplace from '@/components/KiboMarketplace';
import ComingSoonView from '@/components/ComingSoonView';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  if (process.env.NEXT_PUBLIC_COMING_SOON === 'true') {
    return <ComingSoonView />;
  }
  return <KiboMarketplace />;
}
