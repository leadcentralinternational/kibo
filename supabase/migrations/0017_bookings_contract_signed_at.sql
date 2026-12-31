-- Add missing contract_signed_at column referenced by booking RPC
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS contract_signed_at TIMESTAMPTZ;
