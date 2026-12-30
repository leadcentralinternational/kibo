'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, ShieldCheck, UserPlus } from 'lucide-react';
import type { AdminRole } from '@kibo/types';
import {
  DEFAULT_PLATFORM_SETTINGS,
  validatePlatformSettings,
  type PlatformSettings,
} from '@/lib/admin-logic';
import { POPULAR_CITIES } from '@/lib/catalog';
import type { PaymentMethod } from '@/lib/rental-logic';

interface AdminSettingsSectionProps {
  settings: PlatformSettings;
  onSaveSettings: (next: PlatformSettings) => void;
  onResetSettings: () => void;
}

const ALL_PAYMENT_METHODS: PaymentMethod[] = [
  'Tarjeta',
  'Stripe',
  'Zelle',
  'Binance Pay',
  'Pago Móvil',
];

export default function AdminSettingsSection({
  settings,
  onSaveSettings,
  onResetSettings,
}: AdminSettingsSectionProps) {
  const [draft, setDraft] = useState<PlatformSettings>(settings);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Admin accounts management state
  const [admins, setAdmins] = useState<
    Array<{
      id: string;
      email: string;
      full_name: string;
      admin_role: AdminRole;
      is_active: boolean;
      created_at?: string;
    }>
  >([]);
  const [currentAdminRole, setCurrentAdminRole] = useState<string>('');
  const [currentAdminId, setCurrentAdminId] = useState<string>('');
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('operator');
  const [adminCreateError, setAdminCreateError] = useState<string | null>(null);
  const [adminCreateSuccess, setAdminCreateSuccess] = useState<string | null>(null);
  const [adminCreating, setAdminCreating] = useState(false);

  const loadAdmins = async () => {
    setAdminsLoading(true);
    try {
      const res = await fetch('/api/admin/admins');
      const data = (await res.json()) as {
        ok?: boolean;
        admins?: typeof admins;
        currentAdminRole?: string;
        currentAdminId?: string;
      };
      if (data.ok && Array.isArray(data.admins)) {
        setAdmins(data.admins);
        setCurrentAdminRole(data.currentAdminRole ?? '');
        setCurrentAdminId(data.currentAdminId ?? '');
      }
    } catch {
      // Ignore fetch errors
    } finally {
      setAdminsLoading(false);
    }
  };

  useEffect(() => {
    void loadAdmins();
  }, []);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminCreateError(null);
    setAdminCreateSuccess(null);
    setAdminCreating(true);
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newAdminName,
          email: newAdminEmail,
          password: newAdminPassword,
          adminRole: newAdminRole,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        admin?: (typeof admins)[number];
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo crear el administrador.');
      }
      if (data.admin) {
        setAdmins((prev) => [data.admin!, ...prev]);
      }
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setNewAdminRole('operator');
      setAdminCreateSuccess('Administrador creado y activado correctamente.');
    } catch (err) {
      setAdminCreateError(
        err instanceof Error ? err.message : 'Error creando administrador.'
      );
    } finally {
      setAdminCreating(false);
    }
  };

  const handleToggleAdminActive = async (id: string, nextActive: boolean) => {
    setAdminCreateError(null);
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isActive: nextActive }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        admin?: (typeof admins)[number];
      };
      if (!res.ok || !data.ok || !data.admin) {
        throw new Error(data.error || 'No se pudo actualizar el estado.');
      }
      setAdmins((prev) => prev.map((a) => (a.id === id ? data.admin! : a)));
    } catch (err) {
      setAdminCreateError(
        err instanceof Error ? err.message : 'Error actualizando administrador.'
      );
    }
  };

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const toggleCity = (city: string) => {
    setDraft((prev) => {
      const exists = prev.enabledCities.includes(city);
      return {
        ...prev,
        enabledCities: exists
          ? prev.enabledCities.filter((c) => c !== city)
          : [...prev.enabledCities, city],
      };
    });
    setSavedNotice(null);
  };

  const togglePayment = (method: PaymentMethod) => {
    setDraft((prev) => {
      const exists = prev.enabledPayments.includes(method);
      return {
        ...prev,
        enabledPayments: exists
          ? prev.enabledPayments.filter((m) => m !== method)
          : [...prev.enabledPayments, method],
      };
    });
    setSavedNotice(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePlatformSettings(draft);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setSavedNotice(null);
      return;
    }
    setErrors({});
    onSaveSettings(draft);
    setSavedNotice('Configuración guardada y aplicada a la operación.');
  };

  const handleReset = () => {
    setDraft(DEFAULT_PLATFORM_SETTINGS);
    setErrors({});
    onResetSettings();
    setSavedNotice('Valores predeterminados restablecidos.');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F1E36] text-balance">
          Configuración de plataforma
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Reglas de reparto para anfitriones, tarifas de servicio, plazas activas y métodos de pago aceptados.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Economics & Fees */}
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F1E36]">
              Esquema de comisiones y custodia
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Afecta el cálculo de nuevas reservas manuales y proyecciones de liquidación.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="set-host-share"
                className="block text-xs font-semibold text-[#0F1E36] mb-1.5"
              >
                Participación anfitrión (%)
              </label>
              <input
                id="set-host-share"
                type="number"
                min={50}
                max={95}
                value={draft.hostSharePercent}
                onChange={(e) => {
                  setDraft((prev) => ({
                    ...prev,
                    hostSharePercent: Number(e.target.value),
                  }));
                  setSavedNotice(null);
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-[#CBD5E1] font-mono text-sm tabular-nums text-[#0F1E36] focus:outline-none focus:border-[#00B4D8]"
              />
              {errors.hostSharePercent && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {errors.hostSharePercent}
                </p>
              )}
              <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                Comisión plataforma: {Math.max(0, 100 - draft.hostSharePercent)}%
              </p>
            </div>

            <div>
              <label
                htmlFor="set-service-fee"
                className="block text-xs font-semibold text-[#0F1E36] mb-1.5"
              >
                Tarifa de servicio conductor (%)
              </label>
              <input
                id="set-service-fee"
                type="number"
                min={0}
                max={25}
                value={draft.driverServiceFeePercent}
                onChange={(e) => {
                  setDraft((prev) => ({
                    ...prev,
                    driverServiceFeePercent: Number(e.target.value),
                  }));
                  setSavedNotice(null);
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-[#CBD5E1] font-mono text-sm tabular-nums text-[#0F1E36] focus:outline-none focus:border-[#00B4D8]"
              />
              {errors.driverServiceFeePercent && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {errors.driverServiceFeePercent}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="set-escrow-hours"
                className="block text-xs font-semibold text-[#0F1E36] mb-1.5"
              >
                Liberación de depósito (horas)
              </label>
              <input
                id="set-escrow-hours"
                type="number"
                min={1}
                max={168}
                value={draft.escrowReleaseHours}
                onChange={(e) => {
                  setDraft((prev) => ({
                    ...prev,
                    escrowReleaseHours: Number(e.target.value),
                  }));
                  setSavedNotice(null);
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-[#CBD5E1] font-mono text-sm tabular-nums text-[#0F1E36] focus:outline-none focus:border-[#00B4D8]"
              />
              {errors.escrowReleaseHours && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {errors.escrowReleaseHours}
                </p>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#0F1E36] cursor-pointer pt-2 border-t border-[#E2E8F0]">
            <input
              type="checkbox"
              checked={draft.autoApproveVerifiedHosts}
              onChange={(e) => {
                setDraft((prev) => ({
                  ...prev,
                  autoApproveVerifiedHosts: e.target.checked,
                }));
                setSavedNotice(null);
              }}
              className="w-4 h-4 accent-[#0F1E36]"
            />
            <span>
              Publicar automáticamente vehículos nuevos de anfitriones con KYC aprobado
            </span>
          </label>
        </section>

        {/* Active Cities & Payment Methods */}
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F1E36]">
                Destinos operativos activos
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Ciudades habilitadas para búsqueda y entregas
              </p>
            </div>
            <div className="space-y-2">
              {POPULAR_CITIES.map((city) => (
                <label
                  key={city}
                  className="flex items-center gap-2.5 text-sm text-[#0F1E36] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={draft.enabledCities.includes(city)}
                    onChange={() => toggleCity(city)}
                    className="w-4 h-4 accent-[#0F1E36]"
                  />
                  <span>{city}</span>
                </label>
              ))}
            </div>
            {errors.enabledCities && (
              <p className="text-xs text-[#B91C1C]">{errors.enabledCities}</p>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F1E36]">
                Métodos de pago habilitados
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Medios aceptados en checkout, Finanzas y cuentas de cobro de anfitriones
              </p>
            </div>
            <div className="space-y-2">
              {ALL_PAYMENT_METHODS.map((method) => (
                <label
                  key={method}
                  className="flex items-center gap-2.5 text-sm text-[#0F1E36] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={draft.enabledPayments.includes(method)}
                    onChange={() => togglePayment(method)}
                    className="w-4 h-4 accent-[#0F1E36]"
                  />
                  <span>
                    {method}
                    {method === 'Binance Pay' && (
                      <span className="ml-1.5 text-[11px] text-[#64748B]">
                        (QR configurable en Finanzas → Métodos de pago)
                      </span>
                    )}
                    {method === 'Stripe' && (
                      <span className="ml-1.5 text-[11px] text-[#64748B]">
                        (Embedded Checkout · pago automático con tarjeta)
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </div>
            {errors.enabledPayments && (
              <p className="text-xs text-[#B91C1C]">{errors.enabledPayments}</p>
            )}
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-h-[20px]">
            {savedNotice && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{savedNotice}</span>
              </p>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#0F1E36] hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
              <span>Restablecer</span>
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-5 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold transition-colors"
            >
              Guardar cambios
            </button>
          </div>
        </div>
      </form>

      {/* Admin Users Management */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F1E36] inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#00B4D8]" aria-hidden="true" />
              <span>Administradores del panel</span>
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Crea y gestiona cuentas administrativas autorizadas en <code>users</code>.
            </p>
          </div>
        </div>

        {currentAdminRole === 'superadmin' && (
          <form
            onSubmit={handleCreateAdmin}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#0F1E36]">
              <UserPlus className="w-4 h-4 text-[#2B4C7E]" aria-hidden="true" />
              <span>Crear nuevo administrador</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label
                  htmlFor="new-admin-name"
                  className="block text-xs font-medium text-[#0F1E36] mb-1"
                >
                  Nombre completo
                </label>
                <input
                  id="new-admin-name"
                  type="text"
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Ej. María Gómez"
                  className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#00B4D8]"
                />
              </div>

              <div>
                <label
                  htmlFor="new-admin-email"
                  className="block text-xs font-medium text-[#0F1E36] mb-1"
                >
                  Correo electrónico
                </label>
                <input
                  id="new-admin-email"
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="admin@kibovenezuela.com"
                  className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#00B4D8]"
                />
              </div>

              <div>
                <label
                  htmlFor="new-admin-password"
                  className="block text-xs font-medium text-[#0F1E36] mb-1"
                >
                  Contraseña inicial
                </label>
                <input
                  id="new-admin-password"
                  type="password"
                  required
                  minLength={8}
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#00B4D8]"
                />
              </div>

              <div>
                <label
                  htmlFor="new-admin-role"
                  className="block text-xs font-medium text-[#0F1E36] mb-1"
                >
                  Rol
                </label>
                <select
                  id="new-admin-role"
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as AdminRole)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#00B4D8]"
                >
                  <option value="operator">Operator</option>
                  <option value="verifier">Verifier (KYC)</option>
                  <option value="superadmin">Superadmin</option>
                </select>
              </div>
            </div>

            {adminCreateError && (
              <p role="alert" className="text-xs text-[#B91C1C]">
                {adminCreateError}
              </p>
            )}
            {adminCreateSuccess && (
              <p className="text-xs text-[#15803D] font-medium">
                {adminCreateSuccess}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={adminCreating}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F1E36] hover:bg-[#2B4C7E] text-white text-xs font-semibold transition-colors disabled:opacity-60"
              >
                {adminCreating ? 'Creando...' : 'Crear administrador'}
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          {adminsLoading ? (
            <p className="text-xs text-[#64748B]">Cargando administradores...</p>
          ) : admins.length === 0 ? (
            <p className="text-xs text-[#64748B]">No hay administradores registrados.</p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                  <th className="py-2 pr-4 font-semibold">Nombre</th>
                  <th className="py-2 pr-4 font-semibold">Correo</th>
                  <th className="py-2 pr-4 font-semibold">Rol</th>
                  <th className="py-2 pr-4 font-semibold">Estado</th>
                  {currentAdminRole === 'superadmin' && (
                    <th className="py-2 text-right font-semibold">Acción</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {admins.map((adm) => (
                  <tr key={adm.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#0F1E36]">
                      {adm.full_name}
                    </td>
                    <td className="py-2.5 pr-4 text-[#64748B]">{adm.email}</td>
                    <td className="py-2.5 pr-4 uppercase font-mono text-[11px] text-[#2B4C7E]">
                      {adm.admin_role}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          adm.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {adm.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    {currentAdminRole === 'superadmin' && (
                      <td className="py-2.5 text-right">
                        {adm.id !== currentAdminId && (
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleAdminActive(adm.id, !adm.is_active)
                            }
                            className="text-xs font-semibold text-[#2B4C7E] hover:text-[#0F1E36] underline underline-offset-2"
                          >
                            {adm.is_active ? 'Desactivar' : 'Activar'}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
