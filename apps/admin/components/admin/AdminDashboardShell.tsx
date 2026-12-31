'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Menu, Plus, ChevronRight } from 'lucide-react';
import {
  computeCityMetrics,
  computeDashboardKpis,
  type AdminSectionId,
} from '@/lib/admin-logic';
import { useAdminStore } from '@/lib/use-admin-store';
import AdminSidebar from './AdminSidebar';
import AdminLogoutButton from '@/components/AdminLogoutButton';
import AdminOverviewSection from './AdminOverviewSection';
import AdminBookingsSection from './AdminBookingsSection';
import AdminFleetSection from './AdminFleetSection';
import AdminVerificationsSection from './AdminVerificationsSection';
import AdminUsersSection from './AdminUsersSection';
import AdminFinanceSection from './AdminFinanceSection';
import AdminSettingsSection from './AdminSettingsSection';
import AdminAppealsSection from './AdminAppealsSection';

const SECTION_LABELS: Record<AdminSectionId, string> = {
  resumen: 'Resumen operativo',
  reservas: 'Reservas y viajes',
  apelaciones: 'Apelaciones y disputas',
  flota: 'Flota y vehículos',
  verificaciones: 'Verificaciones KYC',
  usuarios: 'Usuarios y anfitriones',
  finanzas: 'Finanzas y custodia',
  configuracion: 'Configuración',
};

interface AdminDashboardShellProps {
  initialSection?: AdminSectionId;
  initialRecordId?: string | null;
  adminUser?: {
    fullName: string;
    email: string;
    role: string;
  };
}

export default function AdminDashboardShell({
  initialSection = 'resumen',
  initialRecordId = null,
  adminUser,
}: AdminDashboardShellProps) {
  const router = useRouter();
  const {
    bookings,
    vehicles,
    verifications,
    users,
    settings,
    refresh,
    addBooking,
    updateBookingAction,
    markPayoutSettled,
    updateDepositStatus,
    addVehicle,
    updateVehicleStatus,
    updateVehicleDailyRate,
    reviewVerification,
    toggleUserSuspension,
    updateUserRole,
    saveSettings,
    resetSettings,
  } = useAdminStore();

  const [activeSection, setActiveSection] = useState<AdminSectionId>(initialSection);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    initialSection === 'reservas' && initialRecordId && initialRecordId !== 'nueva'
      ? initialRecordId
      : null
  );
  const [openCreateBookingModal, setOpenCreateBookingModal] = useState(
    initialSection === 'reservas' && initialRecordId === 'nueva'
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    initialSection === 'flota' && initialRecordId && initialRecordId !== 'nuevo'
      ? initialRecordId
      : null
  );
  const [openAddVehicleDrawer, setOpenAddVehicleDrawer] = useState(
    initialSection === 'flota' && initialRecordId === 'nuevo'
  );
  const [selectedKycId, setSelectedKycId] = useState<string | null>(
    initialSection === 'verificaciones' && initialRecordId ? initialRecordId : null
  );
  const [selectedAppealId, setSelectedAppealId] = useState<string | null>(
    initialSection === 'apelaciones' && initialRecordId ? initialRecordId : null
  );

  useEffect(() => {
    setActiveSection(initialSection);
    setSelectedBookingId(
      initialSection === 'reservas' && initialRecordId && initialRecordId !== 'nueva'
        ? initialRecordId
        : null
    );
    setOpenCreateBookingModal(
      initialSection === 'reservas' && initialRecordId === 'nueva'
    );
    setSelectedVehicleId(
      initialSection === 'flota' && initialRecordId && initialRecordId !== 'nuevo'
        ? initialRecordId
        : null
    );
    setOpenAddVehicleDrawer(
      initialSection === 'flota' && initialRecordId === 'nuevo'
    );
    setSelectedKycId(
      initialSection === 'verificaciones' && initialRecordId ? initialRecordId : null
    );
    setSelectedAppealId(
      initialSection === 'apelaciones' && initialRecordId ? initialRecordId : null
    );
  }, [initialSection, initialRecordId]);

  const kpis = useMemo(
    () =>
      computeDashboardKpis({
        bookings,
        vehicles,
        verifications,
      }),
    [bookings, vehicles, verifications]
  );

  const cityMetrics = useMemo(
    () => computeCityMetrics(bookings, vehicles),
    [bookings, vehicles]
  );

  const handleSelectSection = (section: AdminSectionId) => {
    setActiveSection(section);
    setSelectedBookingId(null);
    setOpenCreateBookingModal(false);
    setSelectedVehicleId(null);
    setOpenAddVehicleDrawer(false);
    setSelectedKycId(null);
    setSelectedAppealId(null);
    router.push(section === 'resumen' ? '/resumen' : `/${section}`);
    void refresh();
  };

  const handleSelectBooking = (bookingKey: string | null) => {
    setSelectedBookingId(bookingKey);
    if (bookingKey) {
      const match = bookings.find(
        (b) => b.id === bookingKey || b.code.toLowerCase() === bookingKey.toLowerCase()
      );
      router.push(`/reservas/${encodeURIComponent(match?.code || bookingKey)}`);
    } else {
      router.push('/reservas');
    }
  };

  const handleSelectVehicle = (vehicleId: string | null) => {
    setSelectedVehicleId(vehicleId);
    if (vehicleId) {
      router.push(`/flota/${encodeURIComponent(vehicleId)}`);
    } else {
      router.push('/flota');
    }
  };

  const handleOpenManualBooking = () => {
    setActiveSection('reservas');
    setSelectedBookingId(null);
    setOpenCreateBookingModal(true);
    router.push('/reservas/nueva');
    void refresh();
  };

  const handleInspectKycFromOverview = (itemId: string) => {
    setSelectedKycId(itemId);
    setActiveSection('verificaciones');
    router.push(`/verificaciones/${encodeURIComponent(itemId)}`);
    void refresh();
  };

  const handleInspectBookingFromOverview = (bookingId: string) => {
    setActiveSection('reservas');
    handleSelectBooking(bookingId);
    void refresh();
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F1E36]">
      <AdminSidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        pendingVerificationsCount={kpis.pendingVerificationsCount}
        incidentsCount={kpis.incidentsCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        adminUser={adminUser}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar following SaaS Dashboard 3-zone Breadcrumb + Primary Action contract */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegación administrativa"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#0F1E36] hover:bg-[#F8FAFC] shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <nav
              aria-label="Ubicación actual"
              className="flex items-center gap-1.5 text-sm min-w-0"
            >
              <span className="text-[#64748B] whitespace-nowrap hidden sm:inline">
                KIBO Admin
              </span>
              <ChevronRight
                className="w-4 h-4 text-[#CBD5E1] shrink-0 hidden sm:inline"
                aria-hidden="true"
              />
              <span className="font-semibold text-[#0F1E36] truncate whitespace-nowrap">
                {SECTION_LABELS[activeSection]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeSection === 'flota' ? (
              <button
                type="button"
                onClick={() => {
                  setOpenAddVehicleDrawer(true);
                  router.push('/flota/nuevo');
                }}
                className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Registrar vehículo</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenManualBooking}
                className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Nueva reserva</span>
              </button>
            )}
            <AdminLogoutButton />
          </div>
        </header>

        {/* Main workspace viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeSection === 'resumen' && (
              <AdminOverviewSection
                kpis={kpis}
                cityMetrics={cityMetrics}
                bookings={bookings}
                verifications={verifications}
                onNavigate={handleSelectSection}
                onQuickApproveKyc={(itemId) => {
                  const target = verifications.find((v) => v.id === itemId);
                  if (target?.kind === 'vehiculo' && (!target.dailyRateUsd || target.dailyRateUsd < 10)) {
                    handleInspectKycFromOverview(itemId);
                    return;
                  }
                  reviewVerification(
                    itemId,
                    'verificado',
                    'Aprobado desde el resumen operativo.'
                  );
                }}
                onInspectKyc={handleInspectKycFromOverview}
                onInspectBooking={handleInspectBookingFromOverview}
              />
            )}

            {activeSection === 'reservas' && (
              <AdminBookingsSection
                bookings={bookings}
                vehicles={vehicles}
                settings={settings}
                selectedBookingId={selectedBookingId}
                onSelectBookingId={handleSelectBooking}
                onUpdateBookingAction={updateBookingAction}
                onCreateBooking={addBooking}
                openCreateModal={openCreateBookingModal}
                onCloseCreateModal={() => {
                  setOpenCreateBookingModal(false);
                  router.push('/reservas');
                }}
              />
            )}

            {activeSection === 'apelaciones' && (
              <AdminAppealsSection
                selectedDisputeId={selectedAppealId}
                onSelectDisputeId={(id) => {
                  setSelectedAppealId(id);
                  router.push(id ? `/apelaciones/${encodeURIComponent(id)}` : '/apelaciones');
                }}
                onUpdated={() => void refresh()}
              />
            )}

            {activeSection === 'flota' && (
              <AdminFleetSection
                vehicles={vehicles}
                selectedVehicleId={selectedVehicleId}
                onSelectVehicleId={handleSelectVehicle}
                onAddVehicle={addVehicle}
                onUpdateVehicleStatus={updateVehicleStatus}
                onUpdateDailyRate={updateVehicleDailyRate}
                openAddDrawer={openAddVehicleDrawer}
                onCloseAddDrawer={() => {
                  setOpenAddVehicleDrawer(false);
                  router.push('/flota');
                }}
              />
            )}

            {activeSection === 'verificaciones' && (
              <AdminVerificationsSection
                verifications={verifications}
                selectedItemId={selectedKycId}
                onSelectItemId={(id) => {
                  setSelectedKycId(id);
                  router.push(id ? `/verificaciones/${encodeURIComponent(id)}` : '/verificaciones');
                }}
                onReviewDecision={reviewVerification}
              />
            )}

            {activeSection === 'usuarios' && (
              <AdminUsersSection
                users={users}
                onToggleSuspension={toggleUserSuspension}
                onUpdateRole={updateUserRole}
              />
            )}

            {activeSection === 'finanzas' && (
              <AdminFinanceSection
                bookings={bookings}
                kpis={kpis}
                hostSharePercent={settings.hostSharePercent}
                enabledPayments={settings.enabledPayments}
                onMarkPayoutSettled={markPayoutSettled}
                onUpdateDepositStatus={updateDepositStatus}
              />
            )}

            {activeSection === 'configuracion' && (
              <AdminSettingsSection
                settings={settings}
                onSaveSettings={saveSettings}
                onResetSettings={resetSettings}
              />
            )}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
