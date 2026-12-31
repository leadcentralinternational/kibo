import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createAdminServiceClient, createServerSupabaseClient } from '@kibo/db';
import type { AdminSectionId } from '@/lib/admin-logic';
import AdminDashboardShell from '@/components/admin/AdminDashboardShell';

export const dynamic = 'force-dynamic';

const VALID_SECTIONS = new Set<AdminSectionId>([
  'resumen',
  'reservas',
  'apelaciones',
  'flota',
  'verificaciones',
  'usuarios',
  'finanzas',
  'configuracion',
]);

async function requireAuthenticatedAdmin() {
  const cookieStore = await cookies();
  const userClient = createServerSupabaseClient({
    getAll() {
      return cookieStore.getAll();
    },
    setAll(cookiesToSet) {
      cookiesToSet.forEach(({ name, value, options }) => {
        try {
          cookieStore.set(name, value, options);
        } catch {
          // Ignored in Server Component
        }
      });
    },
  });

  const { data: authData } = await userClient.auth.getUser();
  if (!authData.user) {
    redirect('/login');
  }

  const adminClient = createAdminServiceClient();
  const { data: adminUser } = await adminClient
    .from('users')
    .select('id, full_name, email, admin_role, is_active')
    .eq('id', authData.user.id)
    .maybeSingle();

  if (!adminUser || !adminUser.is_active) {
    redirect('/login?error=not_admin');
  }

  return adminUser;
}

export default async function AdminCatchAllPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const adminUser = await requireAuthenticatedAdmin();
  const { slug } = await params;

  const rawSection = slug?.[0]?.toLowerCase() ?? 'resumen';
  const initialSection: AdminSectionId = VALID_SECTIONS.has(rawSection as AdminSectionId)
    ? (rawSection as AdminSectionId)
    : 'resumen';
  const initialRecordId = slug?.[1] ? decodeURIComponent(slug[1]) : null;

  return (
    <AdminDashboardShell
      initialSection={initialSection}
      initialRecordId={initialRecordId}
      adminUser={{
        fullName: adminUser.full_name,
        email: adminUser.email,
        role: adminUser.admin_role,
      }}
    />
  );
}
