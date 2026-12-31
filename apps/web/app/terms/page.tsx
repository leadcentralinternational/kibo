import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import Link from 'next/link';

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      <Navbar />
      <main className="flex-1 py-12 sm:py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#0F1E36]">
            KIBO Terms &amp; Conditions
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            By using KIBO as a driver or host, you agree to provide accurate identity,
            vehicle, and payment information, comply with inspection check-in and
            check-out procedures, and resolve any trip disputes through the KIBO
            appeals channel.
          </p>
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-3 text-sm text-[#334155]">
            <h2 className="font-display text-base font-bold text-[#0F1E36]">
              Host &amp; Vehicle Requirements
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Level 1 identity validation must be approved before a vehicle can be published.</li>
              <li>Hosts must maintain valid vehicle registration, insurance, and accurate payout details.</li>
              <li>Check-in and check-out photographic inspections are required for trip protection.</li>
            </ul>
          </div>
          <div>
            <Link
              href="/profile"
              className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#0F1E36] text-white text-sm font-semibold hover:bg-[#2B4C7E] transition-colors"
            >
              Back to profile
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
