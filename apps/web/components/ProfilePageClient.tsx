'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { createBrowserSupabaseClient } from '@kibo/db';
import { calculateAgeFromIsoDate, getDocTypeLabel } from '@kibo/types';
import { VENEZUELAN_BANKS } from '@kibo/domain';
import { resolveVehiclePhotoUrl } from '@/lib/rental-logic';
import { uploadPrivateKyvDocument } from '@/lib/storage-client';
import PhoneInput from '@/components/PhoneInput';
import {
  LogOut,
  ShieldCheck,
  Car,
  User,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Upload,
  Pencil,
  Wallet,
  Plus,
  Trash2,
  Building2,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import IdentityVerificationSection, {
  type DbClientKycSnapshot,
} from '@/components/IdentityVerificationSection';
import TripExecutionPanel from '@/components/TripExecutionPanel';
import VehicleEditModal, {
  type EditableVehicleRecord,
} from '@/components/VehicleEditModal';
import { useNotifications } from '@/components/NotificationsProvider';
import { useAuthStore } from '@/lib/use-auth-store';
import { useTranslation } from '@/lib/LanguageContext';
import {
  computeIdentityProgress,
  getInitials,
  getProviderLabel,
  getStatusLabel,
  type SelfieCaptureMetadata,
  type UserRole,
} from '@/lib/auth-verification';

type ProfileTab = 'identidad' | 'reservas' | 'publicaciones' | 'carros' | 'datos';

interface DbKycDoc {
  id: string;
  doc_type: string;
  storage_path: string;
  status: string;
  reviewer_note: string | null;
  metadata_json?: SelfieCaptureMetadata | null;
  created_at: string;
}

type DbMyVehicle = EditableVehicleRecord;

interface DbVehicleDoc {
  id: string;
  vehicle_id: string;
  doc_type: string;
  storage_path: string;
  status: string;
  reviewer_note: string | null;
  created_at: string;
}

interface SystemPaymentMethodOption {
  id: string;
  name: string;
  fields_json: { label: string; value: string }[];
}

interface HostPayoutMethodConfig {
  payment_method_id?: string;
  method_name: string;
  fields: { label: string; value: string }[];
  updated_at?: string;
}

const DEFAULT_ENABLED_PAYMENTS = [
  'Cuenta bancaria',
  'Pago Móvil',
];

const DOC_PREFIXES = ['V', 'E', 'P', 'J', 'G'] as const;

function parseDocumentValue(raw: string | null | undefined): { prefix: string; digits: string } {
  const trimmed = (raw ?? '').trim().toUpperCase();
  const match = trimmed.match(/^([VEPJG])[- ]?(\d+)$/);
  if (match) {
    return { prefix: match[1], digits: match[2] };
  }
  return {
    prefix: 'V',
    digits: trimmed.replace(/[^\d]/g, ''),
  };
}

function getDefaultHostFieldsForMethod(
  methodName: string,
  adminMethods: SystemPaymentMethodOption[]
): { label: string; value: string }[] {
  const key = methodName.trim().toLowerCase();
  if (key.includes('móvil') || key.includes('movil')) {
    return [
      { label: 'Número de teléfono', value: '' },
      { label: 'Documento', value: '' },
      { label: 'Banco', value: '' },
    ];
  }
  if (key.includes('cuenta') || key.includes('banco') || key.includes('transfer')) {
    return [
      { label: 'Número de cuenta', value: '' },
      { label: 'Documento', value: '' },
      { label: 'Banco', value: '' },
    ];
  }
  const matched = adminMethods.find(
    (m) => m.name.trim().toLowerCase() === key
  );
  if (matched && matched.fields_json.length > 0) {
    return matched.fields_json.map((f) => ({ label: f.label, value: '' }));
  }
  if (key.includes('zelle')) {
    return [
      { label: 'Correo / Teléfono Zelle', value: '' },
      { label: 'Titular', value: '' },
    ];
  }
  if (key.includes('binance')) {
    return [
      { label: 'Correo / Pay ID', value: '' },
      { label: 'Titular', value: '' },
    ];
  }
  return [
    { label: 'Número de cuenta', value: '' },
    { label: 'Cédula', value: '' },
    { label: 'Banco', value: '' },
  ];
}

const TAB_TO_PATH: Record<ProfileTab, string> = {
  identidad: '/profile/identity',
  reservas: '/profile/bookings',
  publicaciones: '/profile/listings',
  carros: '/profile/vehicles',
  datos: '/profile/payments',
};

export default function ProfilePageClient({
  initialTab = 'identidad',
}: {
  initialTab?: ProfileTab;
} = {}) {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    authLoading,
    identity,
    updateProfile,
    signOut,
    submitIdentityDocument,
    submitIdentitySelfie,
    submitDriverLicense,
    submitMedicalCert,
  } = useAuthStore();
  const { lastEventTick } = useNotifications();

  const tabFromUrl = searchParams.get('tab') as ProfileTab | null;
  const validTabs: ProfileTab[] = ['identidad', 'reservas', 'publicaciones', 'carros', 'datos'];
  const [activeTab, setActiveTabState] = useState<ProfileTab>(
    tabFromUrl && validTabs.includes(tabFromUrl) ? tabFromUrl : initialTab
  );

  useEffect(() => {
    if (tabFromUrl && validTabs.includes(tabFromUrl)) {
      setActiveTabState(tabFromUrl);
    } else {
      setActiveTabState(initialTab);
    }
  }, [tabFromUrl, initialTab]);

  const setActiveTab = (tab: ProfileTab) => {
    setActiveTabState(tab);
    router.push(TAB_TO_PATH[tab]);
  };

  // Account edit fields (synced lazily on edit or from DB)
  const [editFirstName, setEditFirstName] = useState<string | null>(null);
  const [editLastName, setEditLastName] = useState<string | null>(null);
  const [editPhone, setEditPhone] = useState<string | null>(null);
  const [editCity, setEditCity] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<UserRole | null>(null);
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editDocType, setEditDocType] = useState<'V' | 'E' | 'P'>('V');
  const [editDocNumber, setEditDocNumber] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [vehicleActionBusyId, setVehicleActionBusyId] = useState<string | null>(null);
  const [counterOfferInputs, setCounterOfferInputs] = useState<Record<string, string>>({});

  const [dbClient, setDbClient] = useState<DbClientKycSnapshot | null>(null);
  const [dbKycStatus, setDbKycStatus] = useState<string>('not_submitted');
  const [dbKycReason, setDbKycReason] = useState<string | null>(null);
  const [dbIdentityStatus, setDbIdentityStatus] = useState<string>('not_submitted');
  const [dbDrivingStatus, setDbDrivingStatus] = useState<string>('not_submitted');
  const [dbKycDocs, setDbKycDocs] = useState<DbKycDoc[]>([]);
  const [myVehicles, setMyVehicles] = useState<DbMyVehicle[]>([]);
  const [myBookingsCount, setMyBookingsCount] = useState(0);
  const [myVehicleDocs, setMyVehicleDocs] = useState<Record<string, DbVehicleDoc[]>>({});
  const [kyvResendFiles, setKyvResendFiles] = useState<Record<string, File | null>>({});
  const [kyvResendBusy, setKyvResendBusy] = useState<string | null>(null);
  const [kyvToast, setKyvToast] = useState<string | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<DbMyVehicle | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Host payout method state (for Datos de cuenta)
  const [enabledPaymentOptions, setEnabledPaymentOptions] = useState<string[]>(
    DEFAULT_ENABLED_PAYMENTS
  );
  const [systemPaymentMethods, setSystemPaymentMethods] = useState<SystemPaymentMethodOption[]>([]);

  // Corporate account conversion state (Persona Jurídica)
  const [companyRecord, setCompanyRecord] = useState<{
    id: string;
    business_name: string;
    rif: string;
    address: string;
    verification_status: string;
  } | null>(null);
  const [showCorporateForm, setShowCorporateForm] = useState(false);
  const [corpName, setCorpName] = useState('');
  const [corpRifPrefix, setCorpRifPrefix] = useState<'J' | 'G' | 'V' | 'E'>('J');
  const [corpRif, setCorpRif] = useState('');
  const [corpAddress, setCorpAddress] = useState('');
  const [corpActaFile, setCorpActaFile] = useState<File | null>(null);
  const [corpRifFile, setCorpRifFile] = useState<File | null>(null);
  const [corpLegalRep, setCorpLegalRep] = useState(false);
  const [corpError, setCorpError] = useState<string | null>(null);
  const [corpBusy, setCorpBusy] = useState(false);

  // Host activation modal state ("Publicar vehículos")
  const [showHostModal, setShowHostModal] = useState(false);
  const [hostTermsAccepted, setHostTermsAccepted] = useState(false);
  const [hostActivating, setHostActivating] = useState(false);
  const [hostActivateError, setHostActivateError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    fetch('/api/companies/register')
      .then((r) => r.json())
      .then((d: { ok?: boolean; company?: typeof companyRecord }) => {
        if (d.ok && d.company) {
          setCompanyRecord(d.company);
        }
      })
      .catch(() => {
        // Ignore fetch errors
      });
  }, [user?.id, reloadTick]);
  const [savedPayoutMethod, setSavedPayoutMethod] = useState<HostPayoutMethodConfig | null>(null);
  const [selectedPayoutMethodName, setSelectedPayoutMethodName] = useState<string>(
    DEFAULT_ENABLED_PAYMENTS[0]
  );
  const [payoutCustomFields, setPayoutCustomFields] = useState<{ label: string; value: string }[]>(
    () => getDefaultHostFieldsForMethod(DEFAULT_ENABLED_PAYMENTS[0], [])
  );
  const payoutInitializedRef = useRef(false);
  const [payoutSaving, setPayoutSaving] = useState(false);
  const [payoutError, setPayoutError] = useState<string | null>(null);
  const [payoutSavedNotice, setPayoutSavedNotice] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const supabase = createBrowserSupabaseClient();

    const loadDbProfileData = async () => {
      await supabase.rpc('sync_expired_kyc_for_client', { p_client_id: user.id });
      const [profRes, docsRes, vehRes, methodsRes, settingsRes, bookingsCountRes] = await Promise.all([
        supabase
          .from('clients')
          .select(
            'kyc_status, kyc_rejection_reason, identity_status, identity_rejection_reason, driving_status, driving_rejection_reason, first_name, last_name, full_name, phone_whatsapp, birth_date, national_id_type, national_id_number, national_id_expires_at, driver_license_number, driver_license_grade, driver_license_expires_at, is_international_license, license_country, medical_cert_number, medical_cert_expires_at, payout_method_json'
          )
          .eq('id', user.id)
          .maybeSingle(),
        supabase
          .from('kyc_documents')
          .select('id, doc_type, storage_path, status, reviewer_note, metadata_json, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('vehicles')
          .select(
            'id, make, model, year, plate, city, body_type, transmission, fuel_type, seats, daily_rate_usd, airport_delivery_available, description, status, kyv_rejection_reason, vehicle_photos(id, object_key, public_url, is_cover, sort_order)'
          )
          .eq('host_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('payment_methods')
          .select('id, name, fields_json')
          .eq('is_active', true)
          .order('created_at', { ascending: true }),
        supabase
          .from('system_settings')
          .select('value_json')
          .eq('key', 'platform_settings')
          .maybeSingle(),
        supabase
          .from('bookings')
          .select('id', { count: 'exact', head: true })
          .or(`guest_id.eq.${user.id},host_id.eq.${user.id}`),
      ]);

      if (!active) return;
      setMyBookingsCount(bookingsCountRes.count ?? 0);
      const activeMethods = (methodsRes.data ?? []) as SystemPaymentMethodOption[];
      setSystemPaymentMethods(activeMethods);

      const settingsObj = settingsRes.data?.value_json as
        | { enabledPayments?: string[] }
        | null
        | undefined;
      const rawAllowed =
        Array.isArray(settingsObj?.enabledPayments) && settingsObj.enabledPayments.length > 0
          ? settingsObj.enabledPayments
          : DEFAULT_ENABLED_PAYMENTS;
      const filteredAllowed = rawAllowed.filter((m) => {
        const lower = m.trim().toLowerCase();
        return !lower.includes('binance') && !lower.includes('zelle');
      });
      const allowedList =
        filteredAllowed.length > 0 ? filteredAllowed : DEFAULT_ENABLED_PAYMENTS;
      setEnabledPaymentOptions(allowedList);

      if (profRes.data) {
        const p = profRes.data;
        setDbClient(p as DbClientKycSnapshot);
        setDbKycStatus(p.kyc_status ?? 'not_submitted');
        setDbKycReason(p.kyc_rejection_reason ?? null);
        setDbIdentityStatus(p.identity_status ?? 'not_submitted');
        setDbDrivingStatus(p.driving_status ?? 'not_submitted');
        if (p.first_name) setEditFirstName((prev) => prev ?? p.first_name);
        if (p.last_name) setEditLastName((prev) => prev ?? p.last_name);
        if (p.phone_whatsapp) setEditPhone((prev) => prev ?? p.phone_whatsapp);
        if (p.birth_date) setEditBirthDate((prev) => prev || p.birth_date);
        if (p.national_id_type) setEditDocType(p.national_id_type as 'V' | 'E' | 'P');
        if (p.national_id_number) setEditDocNumber((prev) => prev || p.national_id_number);

        const storedPayout = p.payout_method_json as HostPayoutMethodConfig | null;
        if (storedPayout && typeof storedPayout === 'object' && storedPayout.method_name) {
          setSavedPayoutMethod(storedPayout);
          if (!payoutInitializedRef.current) {
            const matchedAllowed = allowedList.find(
              (a) => a.trim().toLowerCase() === storedPayout.method_name.trim().toLowerCase()
            );
            const nextMethod = matchedAllowed ?? allowedList[0] ?? storedPayout.method_name;
            setSelectedPayoutMethodName(nextMethod);
            if (matchedAllowed && (storedPayout.fields?.length ?? 0) > 0) {
              setPayoutCustomFields(
                storedPayout.fields.map((f) => ({ label: f.label, value: f.value }))
              );
            } else {
              setPayoutCustomFields(getDefaultHostFieldsForMethod(nextMethod, activeMethods));
            }
            payoutInitializedRef.current = true;
          }
        } else if (!payoutInitializedRef.current) {
          const initialMethod = allowedList[0] ?? DEFAULT_ENABLED_PAYMENTS[0];
          setSelectedPayoutMethodName(initialMethod);
          setPayoutCustomFields(getDefaultHostFieldsForMethod(initialMethod, activeMethods));
          payoutInitializedRef.current = true;
        }
      } else if (!payoutInitializedRef.current) {
        const initialMethod = allowedList[0] ?? DEFAULT_ENABLED_PAYMENTS[0];
        setSelectedPayoutMethodName(initialMethod);
        setPayoutCustomFields(getDefaultHostFieldsForMethod(initialMethod, activeMethods));
        payoutInitializedRef.current = true;
      }
      if (docsRes.data) {
        const deduped = new Map<string, DbKycDoc>();
        for (const doc of docsRes.data as DbKycDoc[]) {
          if (!deduped.has(doc.doc_type)) {
            deduped.set(doc.doc_type, doc);
          }
        }
        setDbKycDocs(Array.from(deduped.values()));
      }
      if (vehRes.data) {
        const vehList = vehRes.data as DbMyVehicle[];
        setMyVehicles(vehList);
        if (vehList.length > 0) {
          const { data: vDocs } = await supabase
            .from('vehicle_documents')
            .select('id, vehicle_id, doc_type, storage_path, status, reviewer_note, created_at')
            .in('vehicle_id', vehList.map((v) => v.id))
            .order('created_at', { ascending: false });
          if (active && vDocs) {
            const grouped: Record<string, DbVehicleDoc[]> = {};
            const seen = new Set<string>();
            for (const vd of vDocs as DbVehicleDoc[]) {
              const key = `${vd.vehicle_id}:${vd.doc_type}`;
              if (seen.has(key)) continue;
              seen.add(key);
              if (!grouped[vd.vehicle_id]) grouped[vd.vehicle_id] = [];
              grouped[vd.vehicle_id].push(vd);
            }
            setMyVehicleDocs(grouped);
          }
        }
      }
    };

    void loadDbProfileData();

    const triggerRefresh = () => {
      if (active) void loadDbProfileData();
    };

    const channel = supabase
      .channel(`profile-live-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'clients', filter: `id=eq.${user.id}` },
        triggerRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kyc_documents', filter: `user_id=eq.${user.id}` },
        triggerRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vehicles', filter: `host_id=eq.${user.id}` },
        triggerRefresh
      )
      .subscribe();

    const onVisible = () => {
      if (document.visibilityState === 'visible') triggerRefresh();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
      void supabase.removeChannel(channel);
    };
  }, [user?.id, reloadTick, lastEventTick]);

  const dbDocStatuses = dbKycDocs.reduce<Record<string, string>>((acc, doc) => {
    acc[doc.doc_type] = doc.status;
    return acc;
  }, {});
  const dbDocNotes = dbKycDocs.reduce<Record<string, string | null>>((acc, doc) => {
    acc[doc.doc_type] = doc.reviewer_note ?? null;
    return acc;
  }, {});
  const dbDocFiles = dbKycDocs.reduce<Record<string, string>>((acc, doc) => {
    const rawName = doc.storage_path.split('/').pop() ?? doc.storage_path;
    const cleaned = rawName.replace(/^[a-z_]+-\d+-/, '');
    acc[doc.doc_type] = cleaned || rawName;
    return acc;
  }, {});
  const dbDocMetadata = dbKycDocs.reduce<Record<string, SelfieCaptureMetadata | null>>((acc, doc) => {
    acc[doc.doc_type] = (doc.metadata_json as SelfieCaptureMetadata | null | undefined) ?? null;
    return acc;
  }, {});
  const pendingDbDocs = dbKycDocs.filter((d) => d.status === 'pending_review');
  const rejectedDbDocs = dbKycDocs.filter((d) => d.status === 'rejected');

  const tabQuery = searchParams.get('tab');
  const docQuery = searchParams.get('doc');

  useEffect(() => {
    if (tabQuery === 'publicaciones' || tabQuery === 'carros' || tabQuery === 'datos' || tabQuery === 'identidad') {
      setActiveTab(tabQuery);
    }
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    const targetId = docQuery
      ? `doc-${docQuery}`
      : hash.startsWith('#doc-') || hash === '#nivel-1' || hash === '#nivel-2'
        ? hash.slice(1)
        : null;
    if (targetId) {
      setActiveTab('identidad');
      setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 250);
    }
  }, [tabQuery, docQuery, dbKycDocs.length]);

  const identityProgress = computeIdentityProgress(identity);

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
        <Navbar />
        <main className="flex-1 py-12">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6 animate-pulse">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#F1F5F9]" />
              <div className="space-y-2">
                <div className="h-6 w-48 rounded bg-[#F1F5F9]" />
                <div className="h-4 w-64 rounded bg-[#F1F5F9]" />
              </div>
            </div>
            <div className="h-24 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]" />
            <div className="h-64 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]" />
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
        <Navbar />

        <main className="flex-1 py-16 sm:py-24">
          <div className="max-w-lg mx-auto px-4 sm:px-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center mx-auto text-[#2B4C7E]">
              <User className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E36]">
              Inicia sesión para ver tu perfil
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#64748B] leading-relaxed">
              Desde tu perfil puedes completar los métodos de validación de
              identidad y subir la documentación de tus carros.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
              <Link
                href="/login"
                className="min-h-[46px] px-6 py-3 rounded-xl bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Iniciar sesión</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/register"
                className="min-h-[46px] px-6 py-3 rounded-xl border border-[#CBD5E1] text-[#0F1E36] text-sm font-medium hover:bg-[#F8FAFC] inline-flex items-center justify-center transition-colors"
              >
                Crear cuenta
              </Link>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    );
  }

  const nameParts = user.fullName.trim().split(/\s+/);
  const currentFirstName = editFirstName ?? nameParts[0] ?? '';
  const currentLastName = editLastName ?? nameParts.slice(1).join(' ');
  const currentName = `${currentFirstName} ${currentLastName}`.trim();
  const currentPhone = editPhone ?? user.phone;
  const currentCity = editCity ?? user.city;
  const currentRole = editRole ?? user.role;
  const validatedDocValue =
    companyRecord && companyRecord.verification_status === 'approved' && companyRecord.rif
      ? companyRecord.rif.trim().toUpperCase()
      : dbClient?.national_id_number
        ? `${(dbClient.national_id_type || 'V').toUpperCase()}-${String(dbClient.national_id_number).replace(/[^\d]/g, '')}`
        : '';
  const hasHostAccess =
    user.role === 'anfitrion' || user.role === 'ambos' || myVehicles.length > 0;
  const effectiveTab: ProfileTab =
    !hasHostAccess &&
    (activeTab === 'publicaciones' || activeTab === 'carros' || activeTab === 'datos')
      ? 'identidad'
      : activeTab;

  const handleVehicleStatusChange = async (
    vehicleId: string,
    nextStatus: 'approved' | 'paused' | 'rejected'
  ) => {
    setVehicleActionBusyId(vehicleId);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase
        .from('vehicles')
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', vehicleId)
        .eq('host_id', user.id);
      if (!error) {
        setMyVehicles((prev) =>
          prev.map((v) => (v.id === vehicleId ? { ...v, status: nextStatus } : v))
        );
      }
    } finally {
      setVehicleActionBusyId(null);
    }
  };

  const handleHostCounterOffer = async (vehicleId: string) => {
    const raw = Number(counterOfferInputs[vehicleId] ?? 0);
    if (Number.isNaN(raw) || raw < 10) return;
    setVehicleActionBusyId(vehicleId);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase
        .from('vehicles')
        .update({
          daily_rate_usd: Math.round(raw),
          status: 'pending_review',
          updated_at: new Date().toISOString(),
        })
        .eq('id', vehicleId)
        .eq('host_id', user.id);
      if (!error) {
        setMyVehicles((prev) =>
          prev.map((v) =>
            v.id === vehicleId
              ? { ...v, daily_rate_usd: Math.round(raw), status: 'pending_review' }
              : v
          )
        );
      }
    } finally {
      setVehicleActionBusyId(null);
    }
  };

  const handleResendVehicleDoc = async (
    vehicleId: string,
    docType: 'ownership_title' | 'rcv_policy'
  ) => {
    const key = `${vehicleId}:${docType}`;
    const file = kyvResendFiles[key];
    if (!file) return;
    setKyvResendBusy(key);
    setKyvToast(null);
    try {
      await uploadPrivateKyvDocument({
        userId: user.id,
        vehicleId,
        docType,
        file,
      });
      const supabase = createBrowserSupabaseClient();
      await supabase
        .from('vehicles')
        .update({ status: 'pending_review', updated_at: new Date().toISOString() })
        .eq('id', vehicleId)
        .eq('host_id', user.id);
      setKyvResendFiles((prev) => ({ ...prev, [key]: null }));
      setKyvToast('¡Documento vehicular reenviado con éxito! Quedó en revisión.');
      setReloadTick((t) => t + 1);
    } finally {
      setKyvResendBusy(null);
    }
  };

  const effectiveIdentityCompleted = [
    dbIdentityStatus === 'approved' ||
      dbDocStatuses['id_front'] === 'approved' ||
      dbDocStatuses['id_front'] === 'pending_review',
    dbIdentityStatus === 'approved' ||
      dbDocStatuses['selfie_with_id'] === 'approved' ||
      dbDocStatuses['selfie_with_id'] === 'pending_review',
    dbDrivingStatus === 'approved' ||
      ((dbDocStatuses['license_front'] === 'approved' ||
        dbDocStatuses['license_front'] === 'pending_review') &&
        (dbDocStatuses['license_back'] === 'approved' ||
          dbDocStatuses['license_back'] === 'pending_review')),
    Boolean(dbClient?.is_international_license) ||
      dbDrivingStatus === 'approved' ||
      dbDocStatuses['medical_cert'] === 'approved' ||
      dbDocStatuses['medical_cert'] === 'pending_review',
  ].filter(Boolean).length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setSavedNotice(false);

    if (currentFirstName.trim().length < 2 || currentLastName.trim().length < 2) {
      setProfileError('Ingresa tus nombres y apellidos.');
      return;
    }

    if (editBirthDate) {
      const age = calculateAgeFromIsoDate(editBirthDate);
      if (Number.isNaN(age) || age < 21) {
        setProfileError('Debes tener al menos 21 años para alquilar o publicar en KIBO.');
        return;
      }
    }

    await updateProfile({
      firstName: currentFirstName.trim(),
      lastName: currentLastName.trim(),
      fullName: currentName,
      phone: currentPhone.trim(),
      city: currentCity.trim(),
      role: currentRole,
      ...(editBirthDate ? { birthDate: editBirthDate } : {}),
      ...(editDocNumber.trim()
        ? { nationalIdType: editDocType, nationalIdNumber: editDocNumber.trim() }
        : {}),
    });
    setSavedNotice(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      <Navbar />

      <main className="flex-1 py-10 sm:py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          {/* Profile header */}
          <div className="pb-8 border-b border-[#E2E8F0] flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#0F1E36] text-white font-display text-lg font-bold flex items-center justify-center shrink-0">
                {getInitials(
                  companyRecord?.verification_status === 'approved'
                    ? companyRecord.business_name
                    : user.fullName
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E36] truncate">
                    {companyRecord?.verification_status === 'approved'
                      ? companyRecord.business_name
                      : user.fullName}
                  </h1>
                  {companyRecord?.verification_status === 'approved' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#0F1E36] text-[#05D69E] text-[11px] font-bold inline-flex items-center gap-1 shrink-0">
                      <Building2 className="w-3 h-3" aria-hidden="true" />
                      <span>{t('profile.companyAccountBadge')}</span>
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs sm:text-sm text-[#64748B] flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span>{user.email}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t('profile.accessWith')} {getProviderLabel(user.provider)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t('profile.level1Short')}{' '}
                    {dbIdentityStatus === 'approved'
                      ? t('profile.approved')
                      : dbIdentityStatus === 'rejected'
                        ? t('profile.needsAdjustment')
                        : dbIdentityStatus === 'pending_review'
                          ? t('profile.inReview')
                          : t('profile.pending')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t('profile.level2Short')}{' '}
                    {dbDrivingStatus === 'approved'
                      ? t('profile.approved')
                      : dbDrivingStatus === 'rejected'
                        ? t('profile.needsAdjustment')
                        : dbDrivingStatus === 'pending_review'
                          ? t('profile.inReview')
                          : t('profile.pending')}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Live DB Validation Status Banner (2 stages) */}
          {dbIdentityStatus === 'approved' && dbDrivingStatus === 'approved' && (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-[#0F1E36]">
                  {t('profile.allApprovedTitle')}
                </p>
                <p className="text-xs text-[#475569] mt-0.5">
                  {t('profile.allApprovedDesc')}
                </p>
              </div>
            </div>
          )}

          {/* Persistent bank/Pago Móvil reminder for hosts with registered vehicles (above menu) */}
          {myVehicles.length > 0 && !savedPayoutMethod && (
            <div
              role="alert"
              className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <Wallet className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-amber-950">
                    {t('profile.bankBannerTitle')}
                  </p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    {t('profile.bankBannerDesc')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('datos')}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-900 hover:bg-amber-950 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                {t('profile.bankBannerCta')}
              </button>
            </div>
          )}

          {hasHostAccess &&
            myVehicles.length === 0 &&
            dbIdentityStatus === 'approved' &&
            dbDrivingStatus !== 'approved' && (
            <div className="mt-6 rounded-xl border border-[#00B4D8]/40 bg-[#F0FDFA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#0086A8] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-[#0F1E36]">
                    {t('profile.level1ApprovedTitle')}
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {t('profile.level1ApprovedDesc')}
                  </p>
                </div>
              </div>
              <Link
                href="/publish"
                className="min-h-[38px] px-4 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <span>{t('profile.publishMyCar')}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          {pendingDbDocs.length > 0 && (
            <div className="mt-6 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#2B4C7E]">
                <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('profile.pendingFilesTitle')}</span>
              </div>
              <ul className="space-y-1 text-xs text-[#64748B]">
                {pendingDbDocs.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-[#0F1E36] shrink-0">{getDocTypeLabel(doc.doc_type)}</span>
                    <span className="truncate">· {doc.storage_path.split('/').pop()}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(dbIdentityStatus === 'rejected' || dbDrivingStatus === 'rejected' || rejectedDbDocs.length > 0) && (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 space-y-1.5">
              <p className="font-bold text-red-800">
                {t('profile.rejectedFilesTitle')}
              </p>
              {rejectedDbDocs.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1">
                  {rejectedDbDocs.map((doc) => (
                    <li key={doc.id}>
                      <strong>{getDocTypeLabel(doc.doc_type)}:</strong>{' '}
                      {doc.reviewer_note || dbKycReason || 'Por favor vuelve a subir este documento.'}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{dbKycReason ?? 'Por favor vuelve a subir los documentos observados.'}</p>
              )}
            </div>
          )}

          {/* Profile section links (independent routes) */}
          <nav
            aria-label="Secciones del perfil"
            className="mt-6 flex items-center gap-2 overflow-x-auto pb-2"
          >
            <Link
              href="/profile/identity"
              aria-current={effectiveTab === 'identidad' ? 'page' : undefined}
              className={`min-h-[42px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${effectiveTab === 'identidad'
                ? 'bg-[#0F1E36] text-white'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F1E36]'
                }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                {t('profile.tabIdentity')} ({effectiveIdentityCompleted}/
                {identityProgress.total})
              </span>
            </Link>

            {(myBookingsCount > 0 || hasHostAccess) && (
              <Link
                href="/profile/bookings"
                aria-current={effectiveTab === 'reservas' ? 'page' : undefined}
                className={`min-h-[42px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${effectiveTab === 'reservas'
                  ? 'bg-[#0F1E36] text-white'
                  : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F1E36]'
                  }`}
              >
                <Clock className="w-4 h-4" aria-hidden="true" />
                <span>{t('profile.tabBookings')} ({myBookingsCount})</span>
              </Link>
            )}

            {hasHostAccess && (
              <>
                <Link
                  href="/profile/listings"
                  aria-current={effectiveTab === 'publicaciones' ? 'page' : undefined}
                  className={`min-h-[42px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${effectiveTab === 'publicaciones'
                    ? 'bg-[#0F1E36] text-white'
                    : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F1E36]'
                    }`}
                >
                  <Car className="w-4 h-4" aria-hidden="true" />
                  <span>{t('profile.tabPublications')} ({myVehicles.length})</span>
                </Link>

                <Link
                  href="/profile/vehicles"
                  aria-current={effectiveTab === 'carros' ? 'page' : undefined}
                  className={`min-h-[42px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${effectiveTab === 'carros'
                    ? 'bg-[#0F1E36] text-white'
                    : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F1E36]'
                    }`}
                >
                  <Car className="w-4 h-4" aria-hidden="true" />
                  <span>{t('profile.tabCars')} ({myVehicles.length})</span>
                </Link>
              </>
            )}

            {hasHostAccess && (
              <Link
                href="/profile/payments"
                aria-current={effectiveTab === 'datos' ? 'page' : undefined}
                className={`min-h-[42px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${effectiveTab === 'datos'
                  ? 'bg-[#0F1E36] text-white'
                  : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F1E36]'
                  }`}
              >
                <User className="w-4 h-4" aria-hidden="true" />
                <span>{t('profile.tabAccount')}</span>
              </Link>
            )}

            {!hasHostAccess && (
              <button
                type="button"
                onClick={() => {
                  setHostTermsAccepted(false);
                  setHostActivateError(null);
                  setShowHostModal(true);
                }}
                className="min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 bg-[#05D69E]/15 text-[#0F1E36] border border-[#05D69E]/50 hover:bg-[#05D69E]/25"
              >
                <Car className="w-4 h-4 text-[#047857]" aria-hidden="true" />
                <span>{t('profile.publishVehiclesBtn')}</span>
              </button>
            )}
          </nav>

          {/* Active tab content */}
          <div className="mt-8">
            {effectiveTab === 'identidad' && (
              <>
                <IdentityVerificationSection
                  identity={identity}
                  dbClient={dbClient}
                  dbIdentityStatus={dbIdentityStatus}
                  hidePublishLink={!hasHostAccess || myVehicles.length > 0}
                  dbDrivingStatus={dbDrivingStatus}
                  dbDocStatuses={dbDocStatuses}
                  dbDocNotes={dbDocNotes}
                  dbDocFiles={dbDocFiles}
                  dbDocMetadata={dbDocMetadata}
                  onDocumentUploaded={() => setReloadTick((t) => t + 1)}
                  onSubmitDocument={submitIdentityDocument}
                  onSubmitSelfie={submitIdentitySelfie}
                  onSubmitLicense={submitDriverLicense}
                  onSubmitMedicalCert={submitMedicalCert}
                />

                <div className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F1E36] flex items-center gap-2">
                        <Building2 className="w-5 h-5 text-[#2B4C7E]" aria-hidden="true" />
                        <span>{t('auth.corporateToggle')}</span>
                      </h2>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {t('auth.corporateNameLabel')} · {t('auth.corporateRifLabel')} · {t('auth.corporateActaLabel')}
                      </p>
                    </div>
                    {companyRecord ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                        {companyRecord.verification_status === 'approved'
                          ? t('profile.approved')
                          : companyRecord.verification_status === 'rejected'
                            ? t('profile.needsAdjustment')
                            : t('profile.inReview')}
                      </span>
                    ) : dbIdentityStatus === 'approved' ? (
                      <button
                        type="button"
                        onClick={() => setShowCorporateForm((prev) => !prev)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold transition-colors"
                      >
                        {showCorporateForm ? '×' : t('auth.corporateToggle')}
                      </button>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                        {t('kyc.level1Title')}
                      </span>
                    )}
                  </div>

                  {!companyRecord && dbIdentityStatus !== 'approved' && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                      {t('auth.corporateRequiresLevel1')}
                    </div>
                  )}

                  {companyRecord ? (
                    <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <p className="text-[#64748B]">{t('auth.corporateNameLabel')}</p>
                        <p className="font-semibold text-[#0F1E36] mt-0.5">{companyRecord.business_name}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">{t('auth.corporateRifLabel')}</p>
                        <p className="font-semibold text-[#0F1E36] mt-0.5">{companyRecord.rif}</p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">{t('auth.corporateAddressLabel')}</p>
                        <p className="font-semibold text-[#0F1E36] mt-0.5">{companyRecord.address}</p>
                      </div>
                    </div>
                  ) : showCorporateForm && dbIdentityStatus === 'approved' ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setCorpError(null);
                        if (
                          corpName.trim().length < 3 ||
                          corpRif.trim().length < 6 ||
                          corpAddress.trim().length < 8
                        ) {
                          setCorpError(t('auth.corporateErrorRequired'));
                          return;
                        }
                        if (!corpActaFile || !corpRifFile) {
                          setCorpError(t('auth.corporateErrorDocs'));
                          return;
                        }
                        if (!corpLegalRep) {
                          setCorpError(t('auth.corporateErrorLegalRep'));
                          return;
                        }
                        setCorpBusy(true);
                        try {
                          const fd = new FormData();
                          fd.append('businessName', corpName.trim());
                          fd.append('rif', `${corpRifPrefix}-${corpRif.replace(/[^\d]/g, '')}`);
                          fd.append('address', corpAddress.trim());
                          fd.append('isLegalRepresentative', 'true');
                          fd.append('actaFile', corpActaFile);
                          fd.append('rifFile', corpRifFile);
                          const res = await fetch('/api/companies/register', {
                            method: 'POST',
                            body: fd,
                          });
                          const data = (await res.json()) as {
                            ok?: boolean;
                            error?: string;
                            company?: typeof companyRecord;
                          };
                          if (!res.ok || !data.ok) {
                            throw new Error(data.error || 'Error registrando empresa.');
                          }
                          if (data.company) setCompanyRecord(data.company);
                          setShowCorporateForm(false);
                        } catch (err) {
                          setCorpError(
                            err instanceof Error ? err.message : 'Error registrando empresa.'
                          );
                        } finally {
                          setCorpBusy(false);
                        }
                      }}
                      className="space-y-4 pt-2 border-t border-[#E2E8F0]"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="prof-corp-name" className="block text-xs font-medium text-[#0F1E36]">
                            {t('auth.corporateNameLabel')}
                          </label>
                          <input
                            id="prof-corp-name"
                            type="text"
                            value={corpName}
                            onChange={(e) => setCorpName(e.target.value)}
                            placeholder={t('auth.corporateNamePlaceholder')}
                            className="mt-1.5 w-full min-h-[42px] px-3 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                          />
                        </div>
                        <div>
                          <label htmlFor="prof-corp-rif" className="block text-xs font-medium text-[#0F1E36]">
                            {t('auth.corporateRifLabel')}
                          </label>
                          <div className="mt-1.5 flex min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white overflow-hidden focus-within:border-[#2B4C7E]">
                            <select
                              aria-label="Prefijo RIF"
                              value={corpRifPrefix}
                              onChange={(e) => setCorpRifPrefix(e.target.value as 'J' | 'G' | 'V' | 'E')}
                              className="border-r border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold text-[#0F1E36] focus:outline-none"
                            >
                              <option value="J">J</option>
                              <option value="G">G</option>
                              <option value="V">V</option>
                              <option value="E">E</option>
                            </select>
                            <input
                              id="prof-corp-rif"
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              value={corpRif}
                              onChange={(e) => setCorpRif(e.target.value.replace(/[^\d]/g, ''))}
                              placeholder="123456789"
                              className="w-full min-w-0 px-3 py-2 text-sm text-[#0F1E36] tabular-nums focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="prof-corp-address" className="block text-xs font-medium text-[#0F1E36]">
                          {t('auth.corporateAddressLabel')}
                        </label>
                        <input
                          id="prof-corp-address"
                          type="text"
                          value={corpAddress}
                          onChange={(e) => setCorpAddress(e.target.value)}
                          placeholder={t('auth.corporateAddressPlaceholder')}
                          className="mt-1.5 w-full min-h-[42px] px-3 py-2 text-sm text-[#0F1E36] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <span className="block text-xs font-medium text-[#0F1E36] mb-1.5">
                            {t('auth.corporateActaLabel')}
                          </span>
                          <label
                            htmlFor="prof-corp-acta"
                            className="flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#2B4C7E] text-xs font-medium text-[#0F1E36] cursor-pointer"
                          >
                            <Upload className="w-4 h-4 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {corpActaFile ? corpActaFile.name : t('auth.corporateUploadBtn')}
                            </span>
                          </label>
                          <input
                            id="prof-corp-acta"
                            type="file"
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            onChange={(e) => setCorpActaFile(e.target.files?.[0] ?? null)}
                            className="sr-only"
                          />
                        </div>

                        <div>
                          <span className="block text-xs font-medium text-[#0F1E36] mb-1.5">
                            {t('auth.corporateRifDocLabel')}
                          </span>
                          <label
                            htmlFor="prof-corp-rif-file"
                            className="flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#2B4C7E] text-xs font-medium text-[#0F1E36] cursor-pointer"
                          >
                            <Upload className="w-4 h-4 text-[#2B4C7E] shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {corpRifFile ? corpRifFile.name : t('auth.corporateUploadBtn')}
                            </span>
                          </label>
                          <input
                            id="prof-corp-rif-file"
                            type="file"
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            onChange={(e) => setCorpRifFile(e.target.files?.[0] ?? null)}
                            className="sr-only"
                          />
                        </div>
                      </div>

                      <label className="flex items-start gap-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs text-[#0F1E36] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={corpLegalRep}
                          onChange={(e) => setCorpLegalRep(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#0F1E36] focus:ring-[#2B4C7E]"
                        />
                        <span>{t('auth.corporateLegalRepLabel')}</span>
                      </label>

                      {corpError && (
                        <div
                          role="alert"
                          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700"
                        >
                          {corpError}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={corpBusy}
                        className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#0F1E36] hover:bg-[#2B4C7E] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                      >
                        {corpBusy ? t('kyc.sending') : t('profile.saveChanges')}
                      </button>
                    </form>
                  ) : null}
                </div>
              </>
            )}

            {(myBookingsCount > 0 || hasHostAccess) && effectiveTab === 'reservas' && (
              <TripExecutionPanel userId={user.id} />
            )}

            {hasHostAccess && effectiveTab === 'publicaciones' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F1E36]">
                      Mis publicaciones
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Vehículos registrados bajo tu cuenta y su estado de aprobación KYV.
                    </p>
                  </div>
                  <Link
                    href="/publish"
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Publicar vehículo</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {kyvToast && (
                  <div className="rounded-xl border border-[#00B4D8]/40 bg-[#F0FDFA] p-3.5 text-xs font-semibold text-[#0086A8]">
                    {kyvToast}
                  </div>
                )}

                {myVehicles.length === 0 ? (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-sm text-[#64748B]">
                    Aún no has publicado ningún vehículo.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {myVehicles.map((veh) => {
                      const sortedPhotos = [...(veh.vehicle_photos ?? [])].sort((a, b) =>
                        a.is_cover === b.is_cover
                          ? a.sort_order - b.sort_order
                          : a.is_cover
                            ? -1
                            : 1
                      );
                      const coverUrl = sortedPhotos[0]
                        ? resolveVehiclePhotoUrl(
                            sortedPhotos[0].public_url,
                            sortedPhotos[0].object_key
                          )
                        : null;
                      return (
                      <div
                        key={veh.id}
                        className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="relative w-16 h-12 rounded-lg overflow-hidden bg-[#F1F5F9] border border-[#E2E8F0] shrink-0">
                              {coverUrl ? (
                                <Image
                                  src={coverUrl}
                                  alt={`${veh.make} ${veh.model}`}
                                  fill
                                  unoptimized
                                  sizes="64px"
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#94A3B8]">
                                  <Car className="w-4 h-4" aria-hidden="true" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0F1E36] truncate">
                                {veh.make} {veh.model} ({veh.year})
                              </p>
                              <p className="text-xs text-[#64748B] mt-0.5">
                                Placa: {veh.plate} · {veh.city} ·{' '}
                                {veh.daily_rate_usd > 0
                                  ? `$${veh.daily_rate_usd}/día`
                                  : 'Tarifa por asignar'}
                                {' · '}
                                {sortedPhotos.length} foto(s)
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${veh.status === 'approved'
                              ? 'bg-[#F0FDFA] text-[#0086A8]'
                              : veh.status === 'price_pending_host'
                                ? 'bg-[#E6F9FD] text-[#0F1E36]'
                                : veh.status === 'paused'
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : veh.status === 'rejected'
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-[#F1F5F9] text-[#2B4C7E]'
                              }`}
                          >
                            {veh.status === 'approved'
                              ? 'Publicado'
                              : veh.status === 'price_pending_host'
                                ? 'Tarifa asignada'
                                : veh.status === 'paused'
                                  ? 'Pausado'
                                  : veh.status === 'rejected'
                                    ? 'Rechazado'
                                    : 'En validación'}
                          </span>
                        </div>

                        {veh.status === 'price_pending_host' && (
                          <div className="rounded-lg border border-[#00B4D8]/30 bg-[#F0FDFA] p-3 space-y-2.5">
                            <p className="text-xs text-[#0F1E36]">
                              <strong>Contraoferta de tarifa por 24h:</strong>{' '}
                              <strong>${veh.daily_rate_usd}/día</strong>. Puedes aceptarla o enviar una contraoferta a administración.
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={vehicleActionBusyId === veh.id}
                                onClick={() => void handleVehicleStatusChange(veh.id, 'approved')}
                                className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                              >
                                Aceptar y publicar
                              </button>
                              <input
                                type="number"
                                min={10}
                                max={1000}
                                value={counterOfferInputs[veh.id] ?? ''}
                                onChange={(e) =>
                                  setCounterOfferInputs((prev) => ({
                                    ...prev,
                                    [veh.id]: e.target.value,
                                  }))
                                }
                                placeholder="Tu contraoferta USD"
                                className="w-36 min-h-[34px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F1E36]"
                              />
                              <button
                                type="button"
                                disabled={vehicleActionBusyId === veh.id || Number(counterOfferInputs[veh.id] ?? 0) < 10}
                                onClick={() => void handleHostCounterOffer(veh.id)}
                                className="min-h-[34px] px-3.5 py-1.5 rounded-lg border border-[#2B4C7E] bg-white hover:bg-[#F8FAFC] text-[#2B4C7E] text-xs font-semibold transition-colors disabled:opacity-50"
                              >
                                Contraofertar
                              </button>
                              <button
                                type="button"
                                disabled={vehicleActionBusyId === veh.id}
                                onClick={() => void handleVehicleStatusChange(veh.id, 'paused')}
                                className="min-h-[34px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold transition-colors disabled:opacity-50"
                              >
                                Pausar
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingVehicle(veh)}
                            className="min-h-[34px] px-3.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F1E36] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#2B4C7E]" aria-hidden="true" />
                            <span>{t('profile.editVehiclePhotos')}</span>
                          </button>
                          {veh.status === 'approved' && (
                            <button
                              type="button"
                              disabled={vehicleActionBusyId === veh.id}
                              onClick={() => void handleVehicleStatusChange(veh.id, 'paused')}
                              className="min-h-[34px] px-3.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F1E36] text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                              {vehicleActionBusyId === veh.id ? 'Pausando...' : 'Pausar publicación'}
                            </button>
                          )}
                          {veh.status === 'paused' && (
                            <button
                              type="button"
                              disabled={vehicleActionBusyId === veh.id}
                              onClick={() => void handleVehicleStatusChange(veh.id, 'approved')}
                              className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                              {vehicleActionBusyId === veh.id ? 'Reactivando...' : 'Reactivar publicación'}
                            </button>
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {hasHostAccess && effectiveTab === 'carros' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F1E36]">
                      Detalle de validaciones de vehículos (KYV)
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Consulta el estado de cada recaudo, responde contraofertas de tarifa y reenvía documentos observados.
                    </p>
                  </div>
                  <Link
                    href="/publish"
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Publicar vehículo</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {kyvToast && (
                  <div className="rounded-xl border border-[#00B4D8]/40 bg-[#F0FDFA] p-3.5 text-xs font-semibold text-[#0086A8]">
                    {kyvToast}
                  </div>
                )}

                {myVehicles.length === 0 ? (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-sm text-[#64748B]">
                    Aún no has enviado vehículos a validación.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {myVehicles.map((veh) => {
                      const docs = myVehicleDocs[veh.id] ?? [];
                      return (
                        <div
                          key={veh.id}
                          className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                            <div>
                              <h3 className="font-display text-base font-bold text-[#0F1E36]">
                                {veh.make} {veh.model} ({veh.year})
                              </h3>
                              <p className="text-xs text-[#64748B]">
                                Placa: {veh.plate} · {veh.city} · Tarifa actual: ${veh.daily_rate_usd}/24h
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                              <button
                                type="button"
                                onClick={() => setEditingVehicle(veh)}
                                className="min-h-[32px] px-3 py-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F1E36] text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <Pencil className="w-3.5 h-3.5 text-[#2B4C7E]" aria-hidden="true" />
                                <span>{t('profile.editAndPhotos')} ({veh.vehicle_photos?.length ?? 0})</span>
                              </button>
                              <span
                                className={`text-xs font-semibold px-3 py-1 rounded-full ${veh.status === 'approved'
                                  ? 'bg-[#F0FDFA] text-[#0086A8]'
                                  : veh.status === 'price_pending_host'
                                    ? 'bg-[#E6F9FD] text-[#0F1E36]'
                                    : veh.status === 'paused'
                                      ? 'bg-[#FEF3C7] text-[#92400E]'
                                      : veh.status === 'rejected'
                                        ? 'bg-red-50 text-red-700'
                                        : 'bg-[#F1F5F9] text-[#2B4C7E]'
                                  }`}
                              >
                                {veh.status === 'approved'
                                  ? 'Publicado'
                                  : veh.status === 'price_pending_host'
                                    ? 'Contraoferta recibida'
                                    : veh.status === 'paused'
                                      ? 'Pausado'
                                      : veh.status === 'rejected'
                                        ? 'Requiere corrección'
                                        : 'En revisión (máx. 24h)'}
                              </span>
                            </div>
                          </div>

                          {veh.status === 'price_pending_host' && (
                            <div className="rounded-xl border border-[#00B4D8]/40 bg-[#F0FDFA] p-4 space-y-2.5">
                              <p className="text-xs text-[#0F1E36]">
                                <strong>Contraoferta de tarifa por 24h:</strong>{' '}
                                <strong>${veh.daily_rate_usd}/día</strong>. Puedes aceptarla para publicar de inmediato o enviar tu contraoferta.
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={vehicleActionBusyId === veh.id}
                                  onClick={() => void handleVehicleStatusChange(veh.id, 'approved')}
                                  className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                                >
                                  Aceptar y publicar
                                </button>
                                <input
                                  type="number"
                                  min={10}
                                  max={1000}
                                  value={counterOfferInputs[veh.id] ?? ''}
                                  onChange={(e) =>
                                    setCounterOfferInputs((prev) => ({
                                      ...prev,
                                      [veh.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Tu contraoferta USD"
                                  className="w-40 min-h-[36px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F1E36]"
                                />
                                <button
                                  type="button"
                                  disabled={vehicleActionBusyId === veh.id || Number(counterOfferInputs[veh.id] ?? 0) < 10}
                                  onClick={() => void handleHostCounterOffer(veh.id)}
                                  className="min-h-[36px] px-4 py-1.5 rounded-lg border border-[#2B4C7E] bg-white hover:bg-[#F8FAFC] text-[#2B4C7E] text-xs font-semibold transition-colors disabled:opacity-50"
                                >
                                  Contraofertar
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-[#64748B]">
                              Documentos enviados del vehículo
                            </p>
                            {docs.length === 0 ? (
                              <p className="text-xs text-[#64748B]">
                                Sin documentos registrados todavía.
                              </p>
                            ) : (
                              <ul className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl">
                                {docs.map((doc) => {
                                  const key = `${veh.id}:${doc.doc_type}`;
                                  const isRejected = doc.status === 'rejected';
                                  const isApproved = doc.status === 'approved';
                                  const resendFile = kyvResendFiles[key] ?? null;

                                  return (
                                    <li key={doc.id} className="p-3.5 space-y-2">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-[#0F1E36]">
                                            {getDocTypeLabel(doc.doc_type)}
                                          </p>
                                          <p className="text-[11px] text-[#64748B] truncate">
                                            {doc.storage_path.split('/').pop()}
                                          </p>
                                        </div>
                                        <span
                                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 self-start sm:self-auto ${isApproved
                                            ? 'bg-[#E6F9FD] text-[#0086A8]'
                                            : isRejected
                                              ? 'bg-red-50 text-red-700'
                                              : 'bg-[#F1F5F9] text-[#475569]'
                                            }`}
                                        >
                                          {isApproved
                                            ? 'Aprobado'
                                            : isRejected
                                              ? 'Actualización pedida'
                                              : 'En revisión'}
                                        </span>
                                      </div>

                                      {isRejected && (
                                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 space-y-2">
                                          <p className="text-xs text-red-700">
                                            <strong>Observación:</strong>{' '}
                                            {doc.reviewer_note || veh.kyv_rejection_reason || 'Por favor sube un documento legible.'}
                                          </p>
                                          <div className="flex flex-wrap items-center gap-2">
                                            <label className="min-h-[34px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F1E36] inline-flex items-center gap-1.5 cursor-pointer">
                                              <Upload className="w-3.5 h-3.5 text-[#2B4C7E]" aria-hidden="true" />
                                              <span>
                                                {resendFile ? resendFile.name : 'Seleccionar nuevo archivo'}
                                              </span>
                                              <input
                                                type="file"
                                                accept="image/*,.pdf"
                                                className="sr-only"
                                                onChange={(e) =>
                                                  setKyvResendFiles((prev) => ({
                                                    ...prev,
                                                    [key]: e.target.files?.[0] ?? null,
                                                  }))
                                                }
                                              />
                                            </label>
                                            <button
                                              type="button"
                                              disabled={!resendFile || kyvResendBusy === key}
                                              onClick={() =>
                                                void handleResendVehicleDoc(
                                                  veh.id,
                                                  doc.doc_type as 'ownership_title' | 'rcv_policy'
                                                )
                                              }
                                              className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold disabled:opacity-50"
                                            >
                                              {kyvResendBusy === key ? 'Enviando...' : 'Reenviar documento'}
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {effectiveTab === 'datos' && !hasHostAccess && (
              <div className="max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-[#0F1E36]">
                  Datos de cuenta
                </h2>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Tu información personal se gestiona en la pestaña <strong>Identidad</strong>. Cuando actives la publicación de vehículos, aquí podrás registrar tu cuenta bancaria o Pago Móvil para recibir cobros.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('identidad')}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#0F1E36] hover:bg-[#F8FAFC]"
                  >
                    Ir a Identidad
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHostTermsAccepted(false);
                      setHostActivateError(null);
                      setShowHostModal(true);
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold"
                  >
                    Publicar vehículos
                  </button>
                </div>
              </div>
            )}

            {effectiveTab === 'datos' && hasHostAccess && (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F1E36] flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-[#0086A8]" aria-hidden="true" />
                      <span>{t('profile.payoutTitle')}</span>
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {t('profile.payoutDesc')}
                    </p>
                  </div>
                  {savedPayoutMethod && (
                    <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                      {t('profile.payoutConfigured')} {savedPayoutMethod.method_name}
                    </span>
                  )}
                </div>

                {savedPayoutMethod && (
                  <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-1.5 text-xs">
                    <p className="font-semibold text-[#0F1E36]">
                      {t('profile.payoutSavedTitle')} ({savedPayoutMethod.method_name})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {(savedPayoutMethod.fields ?? []).map((f, idx) => (
                        <p key={idx} className="text-[#475569] break-all">
                          <span className="font-semibold text-[#0F1E36]">{f.label}:</span>{' '}
                          {f.value}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {enabledPaymentOptions.length === 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                    No hay métodos de pago habilitados actualmente por el administrador.
                  </div>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setPayoutError(null);
                      setPayoutSavedNotice(false);
                      if (!selectedPayoutMethodName) {
                        setPayoutError('Selecciona un método de pago habilitado.');
                        return;
                      }
                      const cleanedFields = payoutCustomFields
                        .map((f) => {
                          const normalizedLabel =
                            f.label.trim().toLowerCase() === 'cédula' ||
                            f.label.trim().toLowerCase() === 'cedula'
                              ? 'Documento'
                              : f.label.trim();
                          const isDocField = normalizedLabel.toLowerCase() === 'documento';
                          const resolvedValue =
                            isDocField && validatedDocValue
                              ? validatedDocValue
                              : f.value.trim();
                          return { label: normalizedLabel, value: resolvedValue };
                        })
                        .filter((f) => f.label.length > 0 || f.value.length > 0);
                      if (cleanedFields.length === 0) {
                        setPayoutError('Agrega al menos un campo con título y dato de tu cuenta.');
                        return;
                      }
                      const incomplete = cleanedFields.find(
                        (f) => f.label.length < 2 || f.value.length < 2
                      );
                      if (incomplete) {
                        setPayoutError(
                          'Cada campo debe tener título (ej. Correo, Banco, Titular) y su contenido completo.'
                        );
                        return;
                      }

                      setPayoutSaving(true);
                      try {
                        const matchedAdmin = systemPaymentMethods.find(
                          (m) =>
                            m.name.trim().toLowerCase() ===
                            selectedPayoutMethodName.trim().toLowerCase()
                        );
                        const payload: HostPayoutMethodConfig = {
                          ...(matchedAdmin ? { payment_method_id: matchedAdmin.id } : {}),
                          method_name: selectedPayoutMethodName,
                          fields: cleanedFields,
                          updated_at: new Date().toISOString(),
                        };
                        const supabase = createBrowserSupabaseClient();
                        const { error } = await supabase
                          .from('clients')
                          .update({ payout_method_json: payload })
                          .eq('id', user.id);
                        if (error) throw error;
                        setSavedPayoutMethod(payload);
                        setPayoutCustomFields(cleanedFields);
                        setPayoutSavedNotice(true);
                      } catch (err) {
                        setPayoutError(
                          err instanceof Error
                            ? err.message
                            : 'No se pudo guardar tu método de cobro.'
                        );
                      } finally {
                        setPayoutSaving(false);
                      }
                    }}
                    className="space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="host-payout-method-select"
                        className="block text-xs font-medium text-[#0F1E36]"
                      >
                        {t('profile.payoutMethodLabel')}
                      </label>
                      <select
                        id="host-payout-method-select"
                        value={selectedPayoutMethodName}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setSelectedPayoutMethodName(nextName);
                          setPayoutSavedNotice(false);
                          setPayoutError(null);
                          if (
                            savedPayoutMethod?.method_name &&
                            savedPayoutMethod.method_name.trim().toLowerCase() ===
                              nextName.trim().toLowerCase() &&
                            (savedPayoutMethod.fields?.length ?? 0) > 0
                          ) {
                            setPayoutCustomFields(
                              savedPayoutMethod.fields.map((f) => ({
                                label: f.label,
                                value: f.value,
                              }))
                            );
                          } else {
                            setPayoutCustomFields(
                              getDefaultHostFieldsForMethod(nextName, systemPaymentMethods)
                            );
                          }
                        }}
                        className="mt-1.5 w-full min-h-[44px] px-3.5 py-2 text-sm text-[#0F1E36] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#2B4C7E]"
                      >
                        {enabledPaymentOptions.map((methodName) => (
                          <option key={methodName} value={methodName}>
                            {methodName}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        Solo se muestran los métodos habilitados por el administrador. Personaliza o
                        agrega los campos de tu cuenta abajo.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <span className="block text-xs font-medium text-[#0F1E36]">
                        {t('profile.payoutFieldsTitle')} ({selectedPayoutMethodName})
                      </span>

                      {payoutCustomFields.map((field, idx) => {
                        const lowerLabel = field.label.trim().toLowerCase();
                        const displayLabel =
                          lowerLabel === 'cédula' || lowerLabel === 'cedula'
                            ? 'Documento'
                            : field.label;
                        const isBankField = lowerLabel.includes('banco');
                        const isPhoneField =
                          lowerLabel.includes('teléfono') || lowerLabel.includes('telefono');
                        const isNameField =
                          lowerLabel.includes('titular') || lowerLabel.includes('nombre');
                        const isDocField =
                          lowerLabel === 'documento' ||
                          lowerLabel === 'cédula' ||
                          lowerLabel === 'cedula';
                        const resolvedVal = isNameField && !field.value.trim() ? currentName : field.value;
                        const docSource = isDocField && validatedDocValue ? validatedDocValue : field.value;
                        const parsedDoc = parseDocumentValue(docSource);
                        const isDocLocked = Boolean(isDocField && validatedDocValue);

                        return (
                          <div
                            key={idx}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                          >
                            <div className="sm:col-span-5 min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 flex items-center text-xs font-semibold text-[#0F1E36] select-none">
                              {displayLabel}
                            </div>
                            {isBankField ? (
                              <select
                                required
                                value={field.value}
                                onChange={(e) => {
                                  setPayoutCustomFields((prev) =>
                                    prev.map((f, i) =>
                                      i === idx ? { ...f, value: e.target.value } : f
                                    )
                                  );
                                  setPayoutSavedNotice(false);
                                }}
                                className="sm:col-span-7 min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F1E36] focus:outline-none focus:border-[#2B4C7E]"
                              >
                                <option value="">Selecciona un banco...</option>
                                {VENEZUELAN_BANKS.map((bank) => {
                                  const label = `${bank.code} - ${bank.name}`;
                                  return (
                                    <option key={bank.code} value={label}>
                                      {label}
                                    </option>
                                  );
                                })}
                              </select>
                            ) : isDocField ? (
                              <div
                                className={`sm:col-span-7 flex min-h-[42px] rounded-lg border border-[#CBD5E1] overflow-hidden ${isDocLocked ? 'bg-[#F8FAFC]' : 'bg-white focus-within:border-[#2B4C7E]'}`}
                              >
                                <select
                                  aria-label="Tipo de documento"
                                  disabled={isDocLocked}
                                  value={parsedDoc.prefix}
                                  onChange={(e) => {
                                    if (isDocLocked) return;
                                    const nextPrefix = e.target.value;
                                    setPayoutCustomFields((prev) =>
                                      prev.map((f, i) =>
                                        i === idx
                                          ? {
                                              ...f,
                                              label: 'Documento',
                                              value: parsedDoc.digits
                                                ? `${nextPrefix}-${parsedDoc.digits}`
                                                : '',
                                            }
                                          : f
                                      )
                                    );
                                    setPayoutSavedNotice(false);
                                  }}
                                  className={`border-r border-[#CBD5E1] px-2.5 py-2 text-xs font-semibold focus:outline-none ${isDocLocked ? 'bg-[#F1F5F9] text-[#64748B] cursor-not-allowed' : 'bg-[#F8FAFC] text-[#0F1E36]'}`}
                                >
                                  {DOC_PREFIXES.map((p) => (
                                    <option key={p} value={p}>
                                      {p}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  required
                                  readOnly={isDocLocked}
                                  value={parsedDoc.digits}
                                  onChange={(e) => {
                                    if (isDocLocked) return;
                                    const onlyDigits = e.target.value.replace(/[^\d]/g, '');
                                    setPayoutCustomFields((prev) =>
                                      prev.map((f, i) =>
                                        i === idx
                                          ? {
                                              ...f,
                                              label: 'Documento',
                                              value: onlyDigits
                                                ? `${parsedDoc.prefix}-${onlyDigits}`
                                                : '',
                                            }
                                          : f
                                      )
                                    );
                                    setPayoutSavedNotice(false);
                                  }}
                                  placeholder="24567890"
                                  className={`w-full min-w-0 px-3 py-2 text-xs tabular-nums focus:outline-none ${isDocLocked ? 'bg-[#F8FAFC] text-[#64748B] cursor-not-allowed' : 'bg-white text-[#0F1E36]'}`}
                                />
                              </div>
                            ) : (
                              <input
                                type={isPhoneField ? 'tel' : 'text'}
                                required
                                readOnly={isNameField}
                                value={resolvedVal}
                                onChange={(e) => {
                                  if (isNameField) return;
                                  setPayoutCustomFields((prev) =>
                                    prev.map((f, i) =>
                                      i === idx ? { ...f, value: e.target.value } : f
                                    )
                                  );
                                  setPayoutSavedNotice(false);
                                }}
                                placeholder={
                                  isPhoneField
                                    ? 'Ej. 0412 555 1234'
                                    : lowerLabel.includes('cuenta')
                                      ? 'Ej. 0134 0000 00 0000000000'
                                      : `Ingresa ${displayLabel.toLowerCase()}`
                                }
                                className={`sm:col-span-7 min-h-[42px] rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F1E36] focus:outline-none focus:border-[#2B4C7E] ${isNameField ? 'bg-[#F8FAFC] text-[#64748B]' : 'bg-white'}`}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {payoutError && (
                      <div
                        role="alert"
                        className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700"
                      >
                        {payoutError}
                      </div>
                    )}

                    {payoutSavedNotice && (
                      <div
                        role="status"
                        className="rounded-xl bg-[#F0FDFA] border border-[#00B4D8]/40 px-4 py-3 text-xs font-medium text-[#0F1E36] flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#0086A8]" aria-hidden="true" />
                        <span>{t('profile.payoutSavedMsg')}</span>
                      </div>
                    )}

                    <div className="pt-1">
                      <button
                        type="submit"
                        disabled={payoutSaving}
                        className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#00B4D8] hover:bg-[#00A2C4] disabled:opacity-60 text-[#0F1E36] text-sm font-semibold transition-colors"
                      >
                        {payoutSaving
                          ? t('profile.payoutSavingBtn')
                          : t('profile.payoutSaveBtn')}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {showHostModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="host-activate-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E2E8F0] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#05D69E]/15 flex items-center justify-center shrink-0">
                  <Car className="w-5 h-5 text-[#047857]" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="host-activate-title" className="font-display text-lg font-bold text-[#0F1E36]">
                    Activar publicación de vehículos
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Modo Conductor y Anfitrión en KIBO
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setShowHostModal(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F1E36] hover:bg-[#F8FAFC]"
              >
                ×
              </button>
            </div>

            <p className="text-sm text-[#334155] leading-relaxed">
              ¿Deseas habilitar la publicación de vehículos en tu cuenta? Al aceptarlo, tu perfil pasará a ser <strong>Conductor y anfitrión</strong> y se activarán tus secciones de publicaciones, vehículos y cobros.
            </p>

            <label className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-[#0F1E36] cursor-pointer">
              <input
                type="checkbox"
                checked={hostTermsAccepted}
                onChange={(e) => {
                  setHostTermsAccepted(e.target.checked);
                  setHostActivateError(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#0F1E36] focus:ring-[#00B4D8]"
              />
              <span>
                Acepto los{' '}
                <Link
                  href="/terminos"
                  target="_blank"
                  className="font-semibold text-[#0086A8] underline underline-offset-2"
                >
                  Términos y Condiciones para anfitriones de KIBO
                </Link>
                .
              </span>
            </label>

            {hostActivateError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {hostActivateError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowHostModal(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:text-[#0F1E36]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={hostActivating}
                onClick={async () => {
                  if (!hostTermsAccepted) {
                    setHostActivateError('Debes aceptar los Términos y Condiciones para continuar.');
                    return;
                  }
                  setHostActivating(true);
                  setHostActivateError(null);
                  try {
                    await updateProfile({ role: 'ambos' });
                    setEditRole('ambos');
                    setShowHostModal(false);
                    setActiveTab('publicaciones');
                  } catch (err) {
                    setHostActivateError(
                      err instanceof Error ? err.message : 'No se pudo activar el modo anfitrión.'
                    );
                  } finally {
                    setHostActivating(false);
                  }
                }}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0F1E36] hover:bg-[#2B4C7E] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
              >
                {hostActivating ? 'Activando...' : 'Activar y continuar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingVehicle && (
        <VehicleEditModal
          vehicle={editingVehicle}
          hostId={user.id}
          onClose={() => setEditingVehicle(null)}
          onSaved={(msg) => {
            setEditingVehicle(null);
            setKyvToast(msg);
            setReloadTick((t) => t + 1);
          }}
        />
      )}

      <Footer />
    </div>
  );
}
