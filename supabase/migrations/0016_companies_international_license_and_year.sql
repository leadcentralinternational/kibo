-- ============================================================================
-- KIBO - Migration 0016:
--   1) Separate `public.companies` table for corporate (Persona Jurídica) accounts.
--   2) International driver's license flag and country on `public.clients`.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES public.clients(id) ON DELETE CASCADE,
  business_name text NOT NULL,
  rif text NOT NULL,
  address text NOT NULL,
  acta_constitutiva_path text,
  rif_doc_path text,
  verification_status text NOT NULL DEFAULT 'pending_review'
    CHECK (verification_status IN ('pending_review', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_companies_owner_id ON public.companies(owner_id);

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners read own company" ON public.companies;
CREATE POLICY "Owners read own company"
  ON public.companies
  FOR SELECT
  TO authenticated
  USING (auth.uid() = owner_id OR public.is_admin());

DROP POLICY IF EXISTS "Owners insert own company" ON public.companies;
CREATE POLICY "Owners insert own company"
  ON public.companies
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id OR public.is_admin());

DROP POLICY IF EXISTS "Owners update own company" ON public.companies;
CREATE POLICY "Owners update own company"
  ON public.companies
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id OR public.is_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_admin());

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS is_international_license boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS license_country text;
