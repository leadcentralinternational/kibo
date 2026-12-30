'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import HowItWorksSection from '@/components/HowItWorksSection';
import FaqAccordion from '@/components/FaqAccordion';
import { useTranslation } from '@/lib/LanguageContext';

export default function ComoFuncionaPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      <Navbar />

      <main className="flex-1">
        {/* Header */}
        <section className="bg-white py-10 sm:py-12">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="max-w-2xl">
              <h1 className="font-display text-[clamp(1.85rem,3.2vw,2.6rem)] leading-[1.1] font-bold tracking-tight text-[#0F1E36] text-balance">
                {t('howItWorks.pageTitle')}
              </h1>
              <p className="mt-3 text-base text-[#64748B] leading-relaxed">
                {t('howItWorks.pageSubtitle')}
              </p>
            </div>
          </div>
        </section>

        <HowItWorksSection />

        {/* FAQs */}
        <section className="bg-[#F8FAFC] border-t border-[#E2E8F0] py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-4">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F1E36]">
                  {t('howItWorks.faqTitle')}
                </h2>
                <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
                  {t('howItWorks.faqSubtitle')}
                </p>
                <div className="mt-6">
                  <Link
                    href="/explorar"
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>{t('howItWorks.exploreCars')}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-8">
                <FaqAccordion />
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
