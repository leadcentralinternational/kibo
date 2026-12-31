-- 0019_allow_pending_identity_vehicle_insert.sql
-- 1) Permite que un anfitrión con Identidad Nivel 1 en revisión ('pending_review')
--    pueda registrar su vehículo (quedará en 'pending_review'), pero bloquea
--    que un vehículo pase a 'approved' mientras el anfitrión no tenga Nivel 1 aprobado.
-- 2) Permite que administradores KIBO escriban mensajes en el chat de reserva (public.messages).

CREATE OR REPLACE FUNCTION public.guard_vehicle_host_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_client record;
BEGIN
  IF NEW.host_id IS NULL THEN
    RAISE EXCEPTION 'El vehículo requiere un anfitrión válido.';
  END IF;

  SELECT identity_status, is_suspended
  INTO v_client
  FROM public.clients
  WHERE id = NEW.host_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Perfil de anfitrión no encontrado.';
  END IF;

  IF v_client.is_suspended THEN
    RAISE EXCEPTION 'Tu cuenta está suspendida. Contacta a soporte.';
  END IF;

  IF NEW.status = 'approved' THEN
    IF v_client.identity_status <> 'approved' THEN
      RAISE EXCEPTION 'No se puede aprobar o publicar este vehículo hasta que el propietario tenga su Identidad (Nivel 1) aprobada.';
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    IF v_client.identity_status NOT IN ('pending_review', 'approved') THEN
      RAISE EXCEPTION 'Debes enviar tu Validación de Identidad (Nivel 1: Cédula + Selfie en vivo) antes de publicar un vehículo.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_vehicle_host_identity ON public.vehicles;
CREATE TRIGGER trg_guard_vehicle_host_identity
  BEFORE INSERT OR UPDATE OF status ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION public.guard_vehicle_host_identity();

-- Permitir mensajes de plataforma (admin) en public.messages
ALTER TABLE public.messages
  DROP CONSTRAINT IF EXISTS messages_sender_id_fkey;

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS sender_role text NOT NULL DEFAULT 'user'
  CHECK (sender_role IN ('user', 'admin'));
