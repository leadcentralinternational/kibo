'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Menu, X, Wallet } from 'lucide-react';
import { createBrowserSupabaseClient } from '@kibo/db';
import NotificationBell from '@/components/NotificationBell';
import { getInitials } from '@/lib/auth-verification';
import { useAuthStore } from '@/lib/use-auth-store';
import { useTranslation } from '@/lib/LanguageContext';

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, authLoading } = useAuthStore();
  const { t } = useTranslation();
  const [needsBankSetup, setNeedsBankSetup] = useState(false);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setNeedsBankSetup(false);
      return;
    }
    const checkHostBank = async () => {
      try {
        const supabase = createBrowserSupabaseClient();
        const [vehRes, clientRes] = await Promise.all([
          supabase
            .from('vehicles')
            .select('id', { count: 'exact', head: true })
            .eq('host_id', user.id),
          supabase
            .from('clients')
            .select('payout_method_json')
            .eq('id', user.id)
            .maybeSingle(),
        ]);
        if (!active) return;
        const hasVehicles = (vehRes.count ?? 0) > 0;
        const hasPayout = Boolean(
          clientRes.data?.payout_method_json &&
            typeof clientRes.data.payout_method_json === 'object' &&
            (clientRes.data.payout_method_json as { method_name?: string }).method_name
        );
        setNeedsBankSetup(hasVehicles && !hasPayout);
      } catch {
        // Ignore non-blocking check errors
      }
    };
    void checkHostBank();
    return () => {
      active = false;
    };
  }, [user?.id, pathname]);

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
              <Link
                href="/perfil"
                aria-current={isActive('/perfil') ? 'page' : undefined}
                className={`hidden sm:inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive('/perfil')
                    ? 'border-[#00B4D8] bg-[#F0FDFA] text-[#0F1E36]'
                    : 'border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F1E36]'
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-[#00B4D8] text-[#0F1E36] text-[10px] font-bold flex items-center justify-center shrink-0">
                  {getInitials(user.fullName)}
                </span>
                <span className="max-w-[120px] truncate">{user.fullName}</span>
              </Link>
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
              <Link
                href="/perfil"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full text-center px-4 py-3 text-sm font-semibold text-[#0F1E36] bg-[#00B4D8] rounded-lg hover:bg-[#00A2C4] transition-colors"
              >
                {t('nav.profileMobile')} ({user.fullName})
              </Link>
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

      {needsBankSetup && (
        <div
          role="status"
          className="bg-amber-50 border-t border-amber-200 px-4 py-2 text-xs text-amber-950"
        >
          <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-medium">
              <Wallet className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              <span>
                Tienes vehículos registrados: registra tu cuenta bancaria o Pago Móvil en tu perfil para recibir pagos.
              </span>
            </span>
            <Link
              href="/perfil?tab=datos"
              className="font-bold text-amber-900 underline underline-offset-2 whitespace-nowrap shrink-0 hover:text-amber-700"
            >
              Registrar cuenta
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
