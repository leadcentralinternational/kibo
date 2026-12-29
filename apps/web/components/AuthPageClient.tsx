'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { captureFirstTouchUtm } from '@/lib/utm';
import {
  Mail,
  Lock,
  User,
  Phone,
  ShieldCheck,
  Car,
  IdCard,
  Chrome,
  ArrowRight,
  Building2,
  Upload,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useAuthStore } from '@/lib/use-auth-store';
import { useTranslation } from '@/lib/LanguageContext';
import {
  validateLoginForm,
  validateRegisterForm,
  type UserRole,
} from '@/lib/auth-verification';

interface AuthPageClientProps {
  mode: 'login' | 'register';
}

export default function AuthPageClient({ mode }: AuthPageClientProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');
  const nextRaw = searchParams.get('next');
  const safeNext =
    nextRaw && nextRaw.startsWith('/') && !nextRaw.startsWith('//') && !nextRaw.includes('\\')
      ? nextRaw
      : '/perfil';
  const { user, signInWithEmail, signUpWithEmail, signInWithGoogle } =
    useAuthStore();

  const [authStatusMessage, setAuthStatusMessage] = useState<string | null>(null);
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(
    urlError === 'admin_not_allowed'
      ? 'Las cuentas administrativas deben ingresar exclusivamente por el Backoffice Admin.'
      : urlError === 'auth_callback_failed'
        ? 'No se pudo completar el inicio de sesión. Intenta nuevamente.'
        : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    captureFirstTouchUtm();
  }, []);

  useEffect(() => {
    if (user && !urlError) {
      router.replace(safeNext);
    }
  }, [user, urlError, safeNext, router]);

  // Email login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Email register state
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('ambos');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  // Corporate registration state (Persona Jurídica)
  const [isCorporate, setIsCorporate] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyRif, setCompanyRif] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [actaFile, setActaFile] = useState<File | null>(null);
  const [rifFile, setRifFile] = useState<File | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleGoogleSignIn = async () => {
    setAuthErrorMessage(null);
    setAuthStatusMessage(null);
    setIsSubmitting(true);
    try {
      await signInWithGoogle(safeNext);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo iniciar con Google.';
      setAuthErrorMessage(
        msg.toLowerCase().includes('provider') || msg.toLowerCase().includes('enabled')
          ? 'Google OAuth aún no está habilitado en Supabase Auth; puedes registrarte o ingresar con correo y clave.'
          : msg
      );
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErrorMessage(null);
    setAuthStatusMessage(null);
    const validationErrors = validateLoginForm({
      email: loginEmail,
      password: loginPassword,
    });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      await signInWithEmail({ email: loginEmail, password: loginPassword });
      router.push('/perfil');
    } catch (err) {
      setAuthErrorMessage(
        err instanceof Error ? err.message : 'Correo o contraseña inválidos.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErrorMessage(null);
    setAuthStatusMessage(null);
    const validationErrors = validateRegisterForm({
      fullName,
      email: regEmail,
      phone: regPhone,
      password: regPassword,
      confirmPassword: regConfirm,
    });
    if (isCorporate) {
      if (
        companyName.trim().length < 3 ||
        companyRif.trim().length < 6 ||
        companyAddress.trim().length < 8
      ) {
        validationErrors.company = t('auth.corporateErrorRequired');
      }
      if (!actaFile || !rifFile) {
        validationErrors.companyDocs = t('auth.corporateErrorDocs');
      }
    }
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      const data = await signUpWithEmail({
        fullName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
        role: regRole,
      });

      if (isCorporate && data.user?.id && actaFile && rifFile) {
        const fd = new FormData();
        fd.append('ownerId', data.user.id);
        fd.append('businessName', companyName.trim());
        fd.append('rif', companyRif.trim().toUpperCase());
        fd.append('address', companyAddress.trim());
        fd.append('actaFile', actaFile);
        fd.append('rifFile', rifFile);
        const compRes = await fetch('/api/companies/register', {
          method: 'POST',
          body: fd,
        });
        if (!compRes.ok) {
          const compErr = (await compRes.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(compErr.error || 'No se pudo registrar la empresa.');
        }
      }

      if (data.session) {
        router.push('/perfil');
      } else {
        setAuthStatusMessage(t('auth.accountCreated'));
      }
    } catch (err) {
      setAuthErrorMessage(
        err instanceof Error ? err.message : 'No se pudo completar el registro.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      <Navbar />

      <main className="flex-1 py-10 sm:py-16">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Left column: Minimalist trust context */}
            <div className="lg:col-span-5 space-y-6 lg:pt-4">
              <div>
                <h1 className="font-display text-[clamp(1.9rem,3.2vw,2.65rem)] leading-[1.1] font-bold tracking-tight text-[#0F1E36] text-balance">
                  {mode === 'login'
                    ? t('auth.loginTitle')
                    : t('auth.registerTitle')}
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#64748B] leading-relaxed">
                  {t('auth.subtitle')}
                </p>
              </div>

              {user && (
                <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-[#64748B]">{t('auth.activeSession')}</p>
                    <p className="text-sm font-semibold text-[#0F1E36] truncate">
                      {user.fullName}
                    </p>
                  </div>
                  <Link
                    href="/perfil"
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F1E36] text-white text-xs font-semibold hover:bg-[#2B4C7E] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                  >
                    <span>{t('auth.goProfile')}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}

              <ul className="pt-4 border-t border-[#E2E8F0] space-y-4">
                <li className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#2B4C7E] shrink-0">
                    <IdCard className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F1E36]">
                      {t('auth.feat1Title')}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                      {t('auth.feat1Desc')}
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#2B4C7E] shrink-0">
                    <Car className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F1E36]">
                      {t('auth.feat2Title')}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                      {t('auth.feat2Desc')}
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#2B4C7E] shrink-0">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F1E36]">
                      {t('auth.feat3Title')}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                      {t('auth.feat3Desc')}
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            {/* Right column: Auth form card */}
            <div className="lg:col-span-7">
              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-[0_14px_34px_-18px_rgba(15,30,54,0.12)]">
                {/* Mode switcher */}
                <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-6 text-sm font-semibold">
                    <Link
                      href="/ingresar"
                      aria-current={mode === 'login' ? 'page' : undefined}
                      className={`pb-2 -mb-[21px] border-b-2 transition-colors ${
                        mode === 'login'
                          ? 'text-[#0F1E36] border-[#00B4D8]'
                          : 'text-[#64748B] border-transparent hover:text-[#0F1E36]'
                      }`}
                    >
                      {t('auth.tabLogin')}
                    </Link>
                    <Link
                      href="/registro"
                      aria-current={mode === 'register' ? 'page' : undefined}
                      className={`pb-2 -mb-[21px] border-b-2 transition-colors ${
                        mode === 'register'
                          ? 'text-[#0F1E36] border-[#00B4D8]'
                          : 'text-[#64748B] border-transparent hover:text-[#0F1E36]'
                      }`}
                    >
                      {t('auth.tabRegister')}
                    </Link>
                  </div>
                </div>

                {authErrorMessage && (
                  <div
                    role="alert"
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                  >
                    {authErrorMessage}
                  </div>
                )}

                {authStatusMessage && (
                  <div
                    role="status"
                    className="mt-4 rounded-lg border border-[#00B4D8]/40 bg-[#F0FDFA] px-3.5 py-2.5 text-xs text-[#0F1E36]"
                  >
                    {authStatusMessage}
                  </div>
                )}

                {/* Google SSO Button (Apple hidden) */}
                <div className="mt-6">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleGoogleSignIn}
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0F1E36] hover:bg-[#F8FAFC] text-sm font-semibold text-[#0F1E36] inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
                  >
                    <Chrome
                      className="w-4 h-4 text-[#2B4C7E] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{t('auth.googleBtn')}</span>
                  </button>
                </div>

                    {/* Hairline divider */}
                    <div className="my-6 flex items-center gap-3 text-xs text-[#64748B]">
                      <span className="h-px flex-1 bg-[#E2E8F0]" />
                      <span>{t('auth.divider')}</span>
                      <span className="h-px flex-1 bg-[#E2E8F0]" />
                    </div>

                    {mode === 'login' ? (
                      <form
                        onSubmit={handleLoginSubmit}
                        noValidate
                        className="space-y-4"
                      >
                        <div>
                          <label
                            htmlFor="login-email"
                            className="block text-xs font-medium text-[#0F1E36]"
                          >
                            {t('auth.emailLabel')}
                          </label>
                          <div className="mt-1.5 relative">
                            <Mail
                              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              id="login-email"
                              type="email"
                              value={loginEmail}
                              onChange={(e) => setLoginEmail(e.target.value)}
                              placeholder={t('auth.emailPlaceholder')}
                              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                            />
                          </div>
                          {errors.email && (
                            <p role="alert" className="mt-1 text-xs text-red-700">
                              {errors.email}
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor="login-password"
                              className="block text-xs font-medium text-[#0F1E36]"
                            >
                              {t('auth.passwordLabel')}
                            </label>
                            <Link
                              href="/recuperar-clave"
                              className="text-xs font-medium text-[#2B4C7E] hover:underline"
                            >
                              {t('auth.forgotPassword')}
                            </Link>
                          </div>
                          <div className="mt-1.5 relative">
                            <Lock
                              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              id="login-password"
                              type="password"
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder={t('auth.passwordPlaceholder')}
                              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                            />
                          </div>
                          {errors.password && (
                            <p role="alert" className="mt-1 text-xs text-red-700">
                              {errors.password}
                            </p>
                          )}
                        </div>

                        <button
                          type="submit"
                          className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] font-semibold text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F1E36]"
                        >
                          {t('auth.loginSubmit')}
                        </button>

                        <p className="pt-2 text-center text-xs text-[#64748B]">
                          {t('auth.firstTime')}{' '}
                          <Link
                            href="/registro"
                            className="font-semibold text-[#2B4C7E] hover:text-[#0F1E36] underline underline-offset-4"
                          >
                            {t('auth.createAccountLink')}
                          </Link>
                        </p>
                      </form>
                    ) : (
                      <form
                        onSubmit={handleRegisterSubmit}
                        noValidate
                        className="space-y-4"
                      >
                        {/* Corporate / Persona Jurídica registration */}
                        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
                          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm font-semibold text-[#0F1E36]">
                            <input
                              type="checkbox"
                              checked={isCorporate}
                              onChange={(e) => setIsCorporate(e.target.checked)}
                              className="w-4 h-4 rounded border-[#CBD5E1] accent-[#0F1E36]"
                            />
                            <Building2 className="w-4 h-4 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                            <span>{t('auth.corporateToggle')}</span>
                          </label>

                          {isCorporate && (
                            <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label
                                    htmlFor="corp-name"
                                    className="block text-xs font-medium text-[#0F1E36]"
                                  >
                                    {t('auth.corporateNameLabel')}
                                  </label>
                                  <input
                                    id="corp-name"
                                    type="text"
                                    value={companyName}
                                    onChange={(e) => setCompanyName(e.target.value)}
                                    placeholder={t('auth.corporateNamePlaceholder')}
                                    className="mt-1 w-full min-h-[42px] px-3 py-2 text-sm text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor="corp-rif"
                                    className="block text-xs font-medium text-[#0F1E36]"
                                  >
                                    {t('auth.corporateRifLabel')}
                                  </label>
                                  <input
                                    id="corp-rif"
                                    type="text"
                                    value={companyRif}
                                    onChange={(e) => setCompanyRif(e.target.value)}
                                    placeholder={t('auth.corporateRifPlaceholder')}
                                    className="mt-1 w-full min-h-[42px] px-3 py-2 text-sm text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                                  />
                                </div>
                              </div>

                              <div>
                                <label
                                  htmlFor="corp-address"
                                  className="block text-xs font-medium text-[#0F1E36]"
                                >
                                  {t('auth.corporateAddressLabel')}
                                </label>
                                <input
                                  id="corp-address"
                                  type="text"
                                  value={companyAddress}
                                  onChange={(e) => setCompanyAddress(e.target.value)}
                                  placeholder={t('auth.corporateAddressPlaceholder')}
                                  className="mt-1 w-full min-h-[42px] px-3 py-2 text-sm text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                                />
                              </div>

                              {errors.company && (
                                <p role="alert" className="text-xs text-red-700">
                                  {errors.company}
                                </p>
                              )}

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <div>
                                  <span className="block text-xs font-medium text-[#0F1E36] mb-1">
                                    {t('auth.corporateActaLabel')}
                                  </span>
                                  <label
                                    htmlFor="corp-acta-file"
                                    className="flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] bg-white hover:border-[#2B4C7E] text-xs font-medium text-[#0F1E36] cursor-pointer"
                                  >
                                    <Upload className="w-3.5 h-3.5 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                                    <span className="truncate">
                                      {actaFile ? actaFile.name : t('auth.corporateUploadBtn')}
                                    </span>
                                  </label>
                                  <input
                                    id="corp-acta-file"
                                    type="file"
                                    accept=".pdf,image/jpeg,image/png,image/webp"
                                    onChange={(e) => setActaFile(e.target.files?.[0] ?? null)}
                                    className="sr-only"
                                  />
                                </div>

                                <div>
                                  <span className="block text-xs font-medium text-[#0F1E36] mb-1">
                                    {t('auth.corporateRifDocLabel')}
                                  </span>
                                  <label
                                    htmlFor="corp-rif-file"
                                    className="flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] bg-white hover:border-[#2B4C7E] text-xs font-medium text-[#0F1E36] cursor-pointer"
                                  >
                                    <Upload className="w-3.5 h-3.5 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                                    <span className="truncate">
                                      {rifFile ? rifFile.name : t('auth.corporateUploadBtn')}
                                    </span>
                                  </label>
                                  <input
                                    id="corp-rif-file"
                                    type="file"
                                    accept=".pdf,image/jpeg,image/png,image/webp"
                                    onChange={(e) => setRifFile(e.target.files?.[0] ?? null)}
                                    className="sr-only"
                                  />
                                </div>
                              </div>

                              {errors.companyDocs && (
                                <p role="alert" className="text-xs text-red-700">
                                  {errors.companyDocs}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label
                              htmlFor="reg-name"
                              className="block text-xs font-medium text-[#0F1E36]"
                            >
                              {t('auth.nameLabel')}
                            </label>
                            <div className="mt-1.5 relative">
                              <User
                                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <input
                                id="reg-name"
                                type="text"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder={t('auth.namePlaceholder')}
                                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                              />
                            </div>
                            {errors.fullName && (
                              <p
                                role="alert"
                                className="mt-1 text-xs text-red-700"
                              >
                                {errors.fullName}
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="reg-phone"
                              className="block text-xs font-medium text-[#0F1E36]"
                            >
                              {t('auth.phoneLabel')}
                            </label>
                            <div className="mt-1.5 relative">
                              <Phone
                                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <input
                                id="reg-phone"
                                type="tel"
                                value={regPhone}
                                onChange={(e) => setRegPhone(e.target.value)}
                                placeholder="+58 412 555 1234"
                                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                              />
                            </div>
                            {errors.phone && (
                              <p
                                role="alert"
                                className="mt-1 text-xs text-red-700"
                              >
                                {errors.phone}
                              </p>
                            )}
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-email"
                            className="block text-xs font-medium text-[#0F1E36]"
                          >
                            {t('auth.emailLabel')}
                          </label>
                          <div className="mt-1.5 relative">
                            <Mail
                              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              id="reg-email"
                              type="email"
                              value={regEmail}
                              onChange={(e) => setRegEmail(e.target.value)}
                              placeholder={t('auth.emailPlaceholder')}
                              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                            />
                          </div>
                          {errors.email && (
                            <p role="alert" className="mt-1 text-xs text-red-700">
                              {errors.email}
                            </p>
                          )}
                        </div>

                        <div>
                          <span className="block text-xs font-medium text-[#0F1E36]">
                            {t('auth.roleQuestion')}
                          </span>
                          <div className="mt-1.5 grid grid-cols-3 gap-2">
                            {(
                              [
                                { id: 'conductor', label: t('auth.roleRenter') },
                                { id: 'anfitrion', label: t('auth.roleHost') },
                                { id: 'ambos', label: t('auth.roleBoth') },
                              ] as { id: UserRole; label: string }[]
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                aria-pressed={regRole === opt.id}
                                onClick={() => setRegRole(opt.id)}
                                className={`min-h-[40px] px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                                  regRole === opt.id
                                    ? 'bg-[#0F1E36] text-white border-[#0F1E36]'
                                    : 'bg-white text-[#64748B] border-[#CBD5E1] hover:text-[#0F1E36]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Corporate / Persona Jurídica registration */}
                        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
                          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm font-semibold text-[#0F1E36]">
                            <input
                              type="checkbox"
                              checked={isCorporate}
                              onChange={(e) => setIsCorporate(e.target.checked)}
                              className="w-4 h-4 rounded border-[#CBD5E1] accent-[#0F1E36]"
                            />
                            <Building2 className="w-4 h-4 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                            <span>{t('auth.corporateToggle')}</span>
                          </label>

                          {isCorporate && (
                            <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label
                                    htmlFor="corp-name"
                                    className="block text-xs font-medium text-[#0F1E36]"
                                  >
                                    {t('auth.corporateNameLabel')}
                                  </label>
                                  <input
                                    id="corp-name"
                                    type="text"
                                    value={companyName}
                                    onChange={(e) => setCompanyName(e.target.value)}
                                    placeholder={t('auth.corporateNamePlaceholder')}
                                    className="mt-1 w-full min-h-[42px] px-3 py-2 text-sm text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor="corp-rif"
                                    className="block text-xs font-medium text-[#0F1E36]"
                                  >
                                    {t('auth.corporateRifLabel')}
                                  </label>
                                  <input
                                    id="corp-rif"
                                    type="text"
                                    value={companyRif}
                                    onChange={(e) => setCompanyRif(e.target.value)}
                                    placeholder={t('auth.corporateRifPlaceholder')}
                                    className="mt-1 w-full min-h-[42px] px-3 py-2 text-sm text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                                  />
                                </div>
                              </div>

                              <div>
                                <label
                                  htmlFor="corp-address"
                                  className="block text-xs font-medium text-[#0F1E36]"
                                >
                                  {t('auth.corporateAddressLabel')}
                                </label>
                                <input
                                  id="corp-address"
                                  type="text"
                                  value={companyAddress}
                                  onChange={(e) => setCompanyAddress(e.target.value)}
                                  placeholder={t('auth.corporateAddressPlaceholder')}
                                  className="mt-1 w-full min-h-[42px] px-3 py-2 text-sm text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                                />
                              </div>

                              {errors.company && (
                                <p role="alert" className="text-xs text-red-700">
                                  {errors.company}
                                </p>
                              )}

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <div>
                                  <span className="block text-xs font-medium text-[#0F1E36] mb-1">
                                    {t('auth.corporateActaLabel')}
                                  </span>
                                  <label
                                    htmlFor="corp-acta-file"
                                    className="flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] bg-white hover:border-[#2B4C7E] text-xs font-medium text-[#0F1E36] cursor-pointer"
                                  >
                                    <Upload className="w-3.5 h-3.5 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                                    <span className="truncate">
                                      {actaFile ? actaFile.name : t('auth.corporateUploadBtn')}
                                    </span>
                                  </label>
                                  <input
                                    id="corp-acta-file"
                                    type="file"
                                    accept=".pdf,image/jpeg,image/png,image/webp"
                                    onChange={(e) => setActaFile(e.target.files?.[0] ?? null)}
                                    className="sr-only"
                                  />
                                </div>

                                <div>
                                  <span className="block text-xs font-medium text-[#0F1E36] mb-1">
                                    {t('auth.corporateRifDocLabel')}
                                  </span>
                                  <label
                                    htmlFor="corp-rif-file"
                                    className="flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] bg-white hover:border-[#2B4C7E] text-xs font-medium text-[#0F1E36] cursor-pointer"
                                  >
                                    <Upload className="w-3.5 h-3.5 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                                    <span className="truncate">
                                      {rifFile ? rifFile.name : t('auth.corporateUploadBtn')}
                                    </span>
                                  </label>
                                  <input
                                    id="corp-rif-file"
                                    type="file"
                                    accept=".pdf,image/jpeg,image/png,image/webp"
                                    onChange={(e) => setRifFile(e.target.files?.[0] ?? null)}
                                    className="sr-only"
                                  />
                                </div>
                              </div>

                              {errors.companyDocs && (
                                <p role="alert" className="text-xs text-red-700">
                                  {errors.companyDocs}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label
                              htmlFor="reg-password"
                              className="block text-xs font-medium text-[#0F1E36]"
                            >
                              {t('auth.passwordLabel')}
                            </label>
                            <input
                              id="reg-password"
                              type="password"
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder={t('auth.passwordPlaceholder')}
                              className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                            />
                            {errors.password && (
                              <p
                                role="alert"
                                className="mt-1 text-xs text-red-700"
                              >
                                {errors.password}
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="reg-confirm"
                              className="block text-xs font-medium text-[#0F1E36]"
                            >
                              {t('auth.confirmPasswordLabel')}
                            </label>
                            <input
                              id="reg-confirm"
                              type="password"
                              value={regConfirm}
                              onChange={(e) => setRegConfirm(e.target.value)}
                              placeholder={t('auth.confirmPasswordPlaceholder')}
                              className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                            />
                            {errors.confirmPassword && (
                              <p
                                role="alert"
                                className="mt-1 text-xs text-red-700"
                              >
                                {errors.confirmPassword}
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="submit"
                          className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] font-semibold text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F1E36]"
                        >
                          {t('auth.registerSubmit')}
                        </button>

                        <p className="pt-2 text-center text-xs text-[#64748B]">
                          {t('auth.alreadyAccount')}{' '}
                          <Link
                            href="/ingresar"
                            className="font-semibold text-[#2B4C7E] hover:text-[#0F1E36] underline underline-offset-4"
                          >
                            {t('auth.loginLink')}
                          </Link>
                        </p>
                      </form>
                    )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
