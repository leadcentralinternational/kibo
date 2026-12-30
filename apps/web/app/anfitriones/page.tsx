'use client';

import Link from 'next/link';
import {
  ShieldCheck,
  Wallet,
  CalendarCheck,
  FileCheck,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import HostSection from '@/components/HostSection';
import { useTranslation } from '@/lib/LanguageContext';

export default function AnfitrionesPage() {
  const { t } = useTranslation();

  const HOST_STEPS = [
    {
      number: '01',
      title: t('hosts.step1Title'),
      description: t('hosts.step1Desc'),
    },
    {
      number: '02',
      title: t('hosts.step2Title'),
      description: t('hosts.step2Desc'),
    },
    {
      number: '03',
      title: t('hosts.step3Title'),
      description: t('hosts.step3Desc'),
    },
  ];

  const OWNER_PILLARS = [
    {
      icon: Wallet,
      title: t('hosts.p1Title'),
      description: t('hosts.p1Desc'),
    },
    {
      icon: ShieldCheck,
      title: t('hosts.p2Title'),
      description: t('hosts.p2Desc'),
    },
    {
      icon: CalendarCheck,
      title: t('hosts.p3Title'),
      description: t('hosts.p3Desc'),
    },
    {
      icon: FileCheck,
      title: t('hosts.p4Title'),
      description: t('hosts.p4Desc'),
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      <Navbar />

      <main className="flex-1">
        {/* Turo-style Host Hero */}
        <section className="bg-[#0A1628] text-white py-16 sm:py-24 border-b border-[#1E3A5F]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#05D69E]/15 border border-[#05D69E]/40 px-3.5 py-1 text-xs font-semibold text-[#05D69E]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {t('hosts.badge')}
              </span>
              <h1 className="mt-5 font-display text-[clamp(2.2rem,4.4vw,3.5rem)] leading-[1.08] font-bold tracking-tight text-balance">
                {t('hosts.heroTitle')}
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                {t('hosts.heroSubtitle')}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/publicar"
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#05D69E] hover:bg-[#04BF8D] text-[#0A1628] text-sm font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <span>{t('hosts.listCar')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#calculadora"
                  className="min-h-[48px] px-6 py-3 rounded-xl border border-[#2B4C7E] hover:border-[#05D69E]/60 text-white text-sm font-semibold inline-flex items-center transition-colors"
                >
                  {t('hosts.calcCta')}
                </a>
              </div>
            </div>

            {/* Key host metrics */}
            <div className="mt-12 pt-8 border-t border-[#1E3A5F] grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-[#05D69E]">
                  80%
                </p>
                <p className="mt-1 text-sm text-slate-300">{t('hosts.stat1')}</p>
              </div>
              <div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-white">
                  100%
                </p>
                <p className="mt-1 text-sm text-slate-300">{t('hosts.stat2')}</p>
              </div>
              <div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-white">
                  &lt; 3 min
                </p>
                <p className="mt-1 text-sm text-slate-300">{t('hosts.stat3')}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Live earnings calculator */}
        <div id="calculadora">
          <HostSection />
        </div>

        {/* 3 steps for hosts */}
        <section className="bg-white py-16 border-t border-[#E2E8F0]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E36]">
              {t('hosts.stepsTitle')}
            </h2>
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {HOST_STEPS.map((step) => (
                <div
                  key={step.number}
                  className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6"
                >
                  <span className="font-display text-sm font-bold text-[#0086A8]">
                    {step.number}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#0F1E36]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Owner pillars */}
        <section className="bg-[#F8FAFC] border-t border-[#E2E8F0] py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E36]">
                {t('hosts.pillarsTitle')}
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#64748B]">
                {t('hosts.pillarsSubtitle')}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              {OWNER_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl bg-white border border-[#E2E8F0] p-6 flex items-start gap-4"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#2B4C7E] shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0F1E36]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-[#1E3A5F] bg-[#0A1628] text-white p-6 sm:p-8">
              <div>
                <h3 className="font-display text-lg font-bold">
                  {t('hosts.ctaTitle')}
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  {t('hosts.ctaSubtitle')}
                </p>
              </div>
              <Link
                href="/publicar"
                className="min-h-[46px] px-6 py-3 rounded-xl bg-[#05D69E] hover:bg-[#04BF8D] text-[#0A1628] text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t('hosts.listCar')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
