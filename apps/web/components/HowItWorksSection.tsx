'use client';

import { ShieldCheck, Lock, Clock, CreditCard } from 'lucide-react';
import { useTranslation } from '@/lib/LanguageContext';

export default function HowItWorksSection() {
  const { t } = useTranslation();

  const STEPS = [
    {
      number: '01.',
      title: t('howItWorks.step1Title'),
      description: t('howItWorks.step1Desc'),
    },
    {
      number: '02.',
      title: t('howItWorks.step2Title'),
      description: t('howItWorks.step2Desc'),
    },
    {
      number: '03.',
      title: t('howItWorks.step3Title'),
      description: t('howItWorks.step3Desc'),
    },
  ];

  const GUARANTEES = [
    {
      icon: Lock,
      title: t('howItWorks.g1Title'),
      detail: t('howItWorks.g1Desc'),
    },
    {
      icon: ShieldCheck,
      title: t('howItWorks.g2Title'),
      detail: t('howItWorks.g2Desc'),
    },
    {
      icon: Clock,
      title: t('howItWorks.g3Title'),
      detail: t('howItWorks.g3Desc'),
    },
    {
      icon: CreditCard,
      title: t('howItWorks.g4Title'),
      detail: t('howItWorks.g4Desc'),
    },
  ];

  return (
    <section
      id="como-funciona"
      className="bg-[#F8FAFC] py-16 sm:py-20 border-y border-[#E2E8F0]"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left column: Numbered editorial process */}
          <div className="lg:col-span-7">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E36] text-balance">
              {t('howItWorks.sectionTitle')}
            </h2>
            <p className="mt-3 text-base text-[#64748B] max-w-xl leading-relaxed">
              {t('howItWorks.sectionSubtitle')}
            </p>

            <ol className="mt-8 divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
              {STEPS.map((step) => (
                <li
                  key={step.number}
                  className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4"
                >
                  <span className="sm:col-span-2 font-display text-sm font-bold text-[#2B4C7E] tabular-nums">
                    {step.number}
                  </span>
                  <div className="sm:col-span-10">
                    <h3 className="font-display text-base font-semibold text-[#0F1E36]">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Right column: Protection summary */}
          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8">
            <h3 className="font-display text-xl font-bold text-[#0F1E36]">
              {t('howItWorks.guaranteesTitle')}
            </h3>
            <p className="mt-2 text-sm text-[#64748B]">
              {t('howItWorks.guaranteesSubtitle')}
            </p>

            <ul className="mt-6 space-y-5">
              {GUARANTEES.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#2B4C7E] shrink-0">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-[#0F1E36]">
                        {item.title}
                      </h4>
                      <p className="mt-1 text-xs sm:text-sm text-[#64748B] leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
