'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ChevronDown, Globe } from 'lucide-react';
import { POPULAR_CITIES } from '@/lib/catalog';
import type { VehicleCategory } from '@/lib/rental-logic';
import FooterGisMapBackground from '@/components/FooterGisMapBackground';
import { useTranslation } from '@/lib/LanguageContext';
import { LANGUAGE_OPTIONS, type Language } from '@/lib/translations';

const FOOTER_CATEGORY_VALUES: VehicleCategory[] = [
  'SUV',
  'Eléctricos',
  '4x4',
  'Sedán',
  'Aeropuerto',
];

export default function Footer() {
  const { language, setLanguage, t } = useTranslation();

  return (
    <footer className="relative overflow-hidden bg-[#0A1628] border-t border-[#1E3A5F] text-white">
      <FooterGisMapBackground />
      <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand column + Dropdown Language Selector */}
          <div className="md:col-span-4">
            <Link href="/" aria-label="KIBO inicio" className="inline-block">
              <Image
                src="/brand/kibo-logo-dark.svg"
                alt="KIBO"
                width={180}
                height={44}
                referrerPolicy="no-referrer"
                className="h-10 sm:h-11 w-auto object-contain"
              />
            </Link>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-xs">
              {t('footer.tagline')}
            </p>

            {/* Dropdown Language Selector */}
            <div className="mt-5">
              <label htmlFor="footer-language-select" className="sr-only">
                {t('footer.languageLabel')}
              </label>
              <div className="relative inline-flex items-center">
                <Globe
                  className="w-4 h-4 text-[#05D69E] absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id="footer-language-select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  aria-label={t('footer.languageLabel')}
                  className="appearance-none cursor-pointer rounded-xl border border-[#1E3A5F] bg-[#0F1E36]/90 hover:border-[#05D69E]/60 pl-9 pr-9 py-2 text-xs font-semibold text-white focus:outline-none focus:border-[#05D69E] transition-colors"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option
                      key={opt.code}
                      value={opt.code}
                      className="bg-[#0F1E36] text-white"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          {/* Destinos */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t('footer.destinations')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              {POPULAR_CITIES.map((city) => (
                <li key={city}>
                  <Link
                    href={`/explorar?ciudad=${encodeURIComponent(city)}`}
                    className="hover:text-[#05D69E] transition-colors"
                  >
                    {city}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Categorías */}
          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t('footer.categories')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              {FOOTER_CATEGORY_VALUES.map((cat) => (
                <li key={cat}>
                  <Link
                    href={`/explorar?categoria=${encodeURIComponent(cat)}`}
                    className="hover:text-[#05D69E] transition-colors"
                  >
                    {t(`catalog.categories.${cat}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Plataforma */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              KIBO
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li>
                <Link
                  href="/como-funciona"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  {t('footer.howItWorks')}
                </Link>
              </li>
              <li>
                <Link
                  href="/anfitriones"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  {t('footer.earnOnKibo')}
                </Link>
              </li>
              <li>
                <Link
                  href="/publicar"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  {t('footer.listCar')}
                </Link>
              </li>
              <li>
                <Link
                  href="/mis-viajes"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  {t('footer.myTrips')}
                </Link>
              </li>
              <li>
                <Link
                  href="/ingresar"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  {t('footer.login')}
                </Link>
              </li>
              <li>
                <Link
                  href="/perfil"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  {t('footer.profile')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#1E3A5F]/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} KIBO. {t('footer.rights')}
          </p>
          <p>{t('footer.payments')}</p>
        </div>
      </div>
    </footer>
  );
}
