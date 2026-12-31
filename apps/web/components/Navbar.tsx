'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, CalendarRange, ChevronDown, LogOut, Menu, User, X } from 'lucide-react';
import NotificationBell from '@/components/NotificationBell';
import { getInitials } from '@/lib/auth-verification';
import { useAuthStore } from '@/lib/use-auth-store';
import { useTranslation } from '@/lib/LanguageContext';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const { user, authLoading, signOut } = useAuthStore();
  const { t } = useTranslation();
  const [approvedCompanyName, setApprovedCompanyName] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) {
      setApprovedCompanyName(null);
      return;
    }
    let active = true;
    fetch('/api/companies/register')
      .then((r) => r.json())
      .then((d: { ok?: boolean; company?: { business_name?: string; verification_status?: string } | null }) => {
        if (!active) return;
        if (d.ok && d.company?.verification_status === 'approved' && d.company.business_name) {
          setApprovedCompanyName(d.company.business_name);
        } else {
          setApprovedCompanyName(null);
        }
      })
      .catch(() => {
        if (active) setApprovedCompanyName(null);
      });
    return () => {
      active = false;
    };
  }, [user?.id, pathname]);

  const displayAccountName = approvedCompanyName ?? user?.fullName ?? '';

  useEffect(() => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [userMenuOpen]);

  const navItems = [
    { href: '/explorar', label: t('nav.explore') },
    { href: '/como-funciona', label: t('nav.howItWorks') },
  ];

  const isActive = (href: string) =>
    pathname === href ||
    pathname.startsWith(`${href}/`) ||
    (href === '/ingresar' && pathname === '/registro');

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand mark only */}
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="KIBO inicio"
          className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00B4D8] rounded"
        >
          <Image
            src="/brand/kibo-wordmark.svg"
            alt="KIBO"
            width={148}
            height={34}
            priority
            referrerPolicy="no-referrer"
            className="h-8 w-auto object-contain"
          />
        </Link>

        {/* Zone 2: 5 clean single-line independent page navigation links */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#64748B]"
        >
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 tabular-nums ${
                  active
                    ? 'text-[#0F1E36] border-[#00B4D8]'
                    : 'border-transparent hover:text-[#0F1E36] hover:border-[#00B4D8]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Host CTA + Notification bell + User/Login primary CTA on the right */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/anfitriones"
            aria-current={isActive('/anfitriones') ? 'page' : undefined}
            className={`hidden md:inline-flex items-center justify-center px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8] ${
              isActive('/anfitriones')
                ? 'border-[#00B4D8] bg-[#F0FDFA] text-[#0F1E36]'
                : 'border-[#CBD5E1] text-[#0F1E36] hover:bg-[#F8FAFC]'
            }`}
          >
            {t('nav.earnOnKibo')}
          </Link>

          {authLoading ? (
            <div
              aria-hidden="true"
              className="hidden sm:inline-block w-28 h-9 rounded-full bg-[#F1F5F9] animate-pulse"
            />
          ) : user ? (
            <>
              <NotificationBell userId={user.id} />
              <div ref={userMenuRef} className="relative hidden sm:block">
                <button
                  type="button"
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive('/perfil') || userMenuOpen
                      ? 'border-[#00B4D8] bg-[#F0FDFA] text-[#0F1E36]'
                      : 'border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F1E36]'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-[#00B4D8] text-[#0F1E36] text-[10px] font-bold flex items-center justify-center shrink-0">
                    {getInitials(displayAccountName)}
                  </span>
                  <span className="max-w-[140px] truncate">{displayAccountName}</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" aria-hidden="true" />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E2E8F0] bg-white shadow-lg py-1.5 z-50"
                  >
                    {approvedCompanyName && (
                      <div className="px-3.5 py-2 border-b border-[#E2E8F0]">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0F1E36] text-[#05D69E] text-[10px] font-bold">
                          <Building2 className="w-3 h-3" aria-hidden="true" />
                          <span>{t('profile.companyAccountBadge')}</span>
                        </span>
                      </div>
                    )}
                    <Link
                      href="/perfil"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F1E36] hover:bg-[#F8FAFC]"
                    >
                      <User className="w-3.5 h-3.5 text-[#2B4C7E]" aria-hidden="true" />
                      <span>{t('nav.profileMobile')}</span>
                    </Link>
                    <Link
                      href="/viajes"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F1E36] hover:bg-[#F8FAFC]"
                    >
                      <CalendarRange className="w-3.5 h-3.5 text-[#0086A8]" aria-hidden="true" />
                      <span>{t('profile.tripsTitle')}</span>
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setUserMenuOpen(false);
                        await signOut();
                        router.push('/ingresar');
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('profile.signOut')}</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Link
              href="/ingresar"
              aria-current={isActive('/ingresar') ? 'page' : undefined}
              className={`hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F1E36] ${
                isActive('/ingresar')
                  ? 'bg-[#00A2C4] text-[#0F1E36]'
                  : 'bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36]'
              }`}
            >
              {t('nav.login')}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#0F1E36] hover:bg-[#F8FAFC] transition-colors"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-[#E2E8F0] px-4 py-4 space-y-1.5">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3 py-2.5 text-sm font-medium rounded-lg tabular-nums ${
                  active
                    ? 'bg-[#F8FAFC] text-[#0F1E36] font-semibold'
                    : 'text-[#0F1E36] hover:bg-[#F8FAFC]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
            <Link
              href="/anfitriones"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-center px-4 py-2.5 text-sm font-medium text-[#0F1E36] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors"
            >
              {t('nav.earnOnKibo')}
            </Link>
            {user ? (
              <div className="space-y-2">
                <Link
                  href="/perfil"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full text-center px-4 py-3 text-sm font-semibold text-[#0F1E36] bg-[#00B4D8] rounded-lg hover:bg-[#00A2C4] transition-colors"
                >
                  {t('nav.profileMobile')} ({user.fullName})
                </Link>
                <Link
                  href="/viajes"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full text-center px-4 py-2.5 text-sm font-semibold text-[#0F1E36] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors"
                >
                  {t('profile.tripsTitle')}
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await signOut();
                    router.push('/ingresar');
                  }}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-red-700 border border-red-200 bg-red-50 rounded-lg hover:bg-red-100 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>{t('profile.signOut')}</span>
                </button>
              </div>
            ) : (
              <Link
                href="/ingresar"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full text-center px-4 py-3 text-sm font-semibold text-[#0F1E36] bg-[#00B4D8] rounded-lg hover:bg-[#00A2C4] transition-colors"
              >
                {t('nav.loginMobile')}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
