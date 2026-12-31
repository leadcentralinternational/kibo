-- ==============================================================================
-- KIBO - Migration 0020: Unified Vehicle Catalog (Features, Included, Extras)
-- Tarea Odoo #206:
--   1) Tabla única de catálogo `public.vehicle_catalog_items`
--   2) Tabla puente `public.vehicle_selected_items` (características + extras con precio/cantidad)
--   3) Seed inicial completo (Seguridad, Conectividad, Confort, Incluido, Familia/Viaje, Combustible)
--      Nota: Sin categoría Beach & Adventure.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.vehicle_catalog_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_type text NOT NULL
    CHECK (item_type IN ('vehicle_feature', 'trip_included', 'vehicle_extra')),
  category text NOT NULL
    CHECK (category IN (
      'safety',
      'device_connectivity',
      'comfort_additional',
      'convenience',
      'peace_of_mind',
      'family_travel',
      'fuel_convenience'
    )),
  slug text NOT NULL UNIQUE,
  label_es text NOT NULL,
  label_en text NOT NULL,
  description_es text,
  description_en text,
  requires_price boolean NOT NULL DEFAULT false,
  default_price_usd numeric(10, 2) NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vehicle_catalog_items_type_cat
  ON public.vehicle_catalog_items (item_type, category, sort_order)
  WHERE active = true;

ALTER TABLE public.vehicle_catalog_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads active vehicle_catalog_items" ON public.vehicle_catalog_items;
CREATE POLICY "Public reads active vehicle_catalog_items"
  ON public.vehicle_catalog_items
  FOR SELECT
  USING (active = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage vehicle_catalog_items" ON public.vehicle_catalog_items;
CREATE POLICY "Admins manage vehicle_catalog_items"
  ON public.vehicle_catalog_items
  FOR ALL
  USING (public.is_admin());

GRANT SELECT ON public.vehicle_catalog_items TO anon, authenticated;
GRANT ALL ON public.vehicle_catalog_items TO service_role;

-- Tabla puente vehículo <-> catálogo unificado
CREATE TABLE IF NOT EXISTS public.vehicle_selected_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  catalog_item_id uuid NOT NULL REFERENCES public.vehicle_catalog_items(id) ON DELETE RESTRICT,
  price_usd numeric(10, 2) NOT NULL DEFAULT 0 CHECK (price_usd >= 0),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vehicle_id, catalog_item_id)
);

CREATE INDEX IF NOT EXISTS idx_vehicle_selected_items_vehicle
  ON public.vehicle_selected_items (vehicle_id)
  WHERE enabled = true;

CREATE INDEX IF NOT EXISTS idx_vehicle_selected_items_catalog
  ON public.vehicle_selected_items (catalog_item_id);

ALTER TABLE public.vehicle_selected_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads selected items of approved vehicles or own" ON public.vehicle_selected_items;
CREATE POLICY "Public reads selected items of approved vehicles or own"
  ON public.vehicle_selected_items
  FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.vehicles v
      WHERE v.id = vehicle_id
        AND (v.status = 'approved' OR v.host_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Hosts insert selected items for own vehicles" ON public.vehicle_selected_items;
CREATE POLICY "Hosts insert selected items for own vehicles"
  ON public.vehicle_selected_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.vehicles v
      WHERE v.id = vehicle_id AND v.host_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Hosts update selected items for own vehicles" ON public.vehicle_selected_items;
CREATE POLICY "Hosts update selected items for own vehicles"
  ON public.vehicle_selected_items
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.vehicles v
      WHERE v.id = vehicle_id AND v.host_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.vehicles v
      WHERE v.id = vehicle_id AND v.host_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Hosts delete selected items for own vehicles" ON public.vehicle_selected_items;
CREATE POLICY "Hosts delete selected items for own vehicles"
  ON public.vehicle_selected_items
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.vehicles v
      WHERE v.id = vehicle_id AND v.host_id = auth.uid()
    )
  );

GRANT SELECT ON public.vehicle_selected_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.vehicle_selected_items TO authenticated;
GRANT ALL ON public.vehicle_selected_items TO service_role;

-- ==============================================================================
-- Seed idempotente del catálogo unificado (36 ítems exactos según Odoo #206)
-- ==============================================================================
INSERT INTO public.vehicle_catalog_items (
  item_type, category, slug, label_es, label_en, description_es, description_en, requires_price, default_price_usd, sort_order, active
)
VALUES
  -- 1. Vehicle Features · Safety (Seguridad)
  ('vehicle_feature', 'safety', 'awd-4x4', 'Tracción integral (AWD / 4x4)', 'All-wheel drive (AWD / 4x4)', NULL, NULL, false, 0, 10, true),
  ('vehicle_feature', 'safety', 'brake-assist', 'Asistente de frenado', 'Brake assist', NULL, NULL, false, 0, 20, true),
  ('vehicle_feature', 'safety', 'backup-camera', 'Cámara de reversa', 'Backup camera', NULL, NULL, false, 0, 30, true),
  ('vehicle_feature', 'safety', 'parking-sensors', 'Sensores de estacionamiento', 'Parking sensors', NULL, NULL, false, 0, 40, true),
  ('vehicle_feature', 'safety', 'blind-spot-warning', 'Alerta de punto ciego', 'Blind spot warning', NULL, NULL, false, 0, 50, true),
  ('vehicle_feature', 'safety', 'lane-departure-warning', 'Alerta de cambio de carril', 'Lane departure warning', NULL, NULL, false, 0, 60, true),
  ('vehicle_feature', 'safety', 'adaptive-cruise-control', 'Control crucero adaptativo', 'Adaptive cruise control', NULL, NULL, false, 0, 70, true),
  ('vehicle_feature', 'safety', 'abs-brakes', 'Frenos ABS', 'ABS brakes', NULL, NULL, false, 0, 80, true),
  ('vehicle_feature', 'safety', 'airbags-front-side', 'Airbags (frontales y laterales)', 'Airbags (front & side)', NULL, NULL, false, 0, 90, true),
  ('vehicle_feature', 'safety', 'child-seat-anchors-isofix', 'Anclajes para silla infantil (ISOFIX)', 'Child seat anchors (ISOFIX)', NULL, NULL, false, 0, 100, true),

  -- 2. Vehicle Features · Device Connectivity (Conectividad)
  ('vehicle_feature', 'device_connectivity', 'bluetooth', 'Bluetooth', 'Bluetooth', NULL, NULL, false, 0, 110, true),
  ('vehicle_feature', 'device_connectivity', 'apple-carplay', 'Apple CarPlay', 'Apple CarPlay', NULL, NULL, false, 0, 120, true),
  ('vehicle_feature', 'device_connectivity', 'android-auto', 'Android Auto', 'Android Auto', NULL, NULL, false, 0, 130, true),
  ('vehicle_feature', 'device_connectivity', 'usb-charger', 'Cargador USB', 'USB charger', NULL, NULL, false, 0, 140, true),
  ('vehicle_feature', 'device_connectivity', 'usb-input', 'Entrada USB', 'USB input', NULL, NULL, false, 0, 150, true),
  ('vehicle_feature', 'device_connectivity', 'aux-input', 'Entrada AUX', 'AUX input', NULL, NULL, false, 0, 160, true),
  ('vehicle_feature', 'device_connectivity', 'wireless-phone-charger', 'Cargador inalámbrico de teléfono', 'Wireless phone charger', NULL, NULL, false, 0, 170, true),
  ('vehicle_feature', 'device_connectivity', 'gps-navigation', 'Navegación GPS', 'GPS navigation', NULL, NULL, false, 0, 180, true),

  -- 3. Vehicle Features · Comfort & Additional Features (Confort y adicionales)
  ('vehicle_feature', 'comfort_additional', 'air-conditioning', 'Aire acondicionado', 'Air conditioning', NULL, NULL, false, 0, 190, true),
  ('vehicle_feature', 'comfort_additional', 'sunroof-moonroof', 'Techo panorámico / Sunroof', 'Sunroof / Moonroof', NULL, NULL, false, 0, 200, true),
  ('vehicle_feature', 'comfort_additional', 'leather-seats', 'Asientos de cuero', 'Leather seats', NULL, NULL, false, 0, 210, true),
  ('vehicle_feature', 'comfort_additional', 'keyless-entry', 'Acceso sin llave (Keyless entry)', 'Keyless entry', NULL, NULL, false, 0, 220, true),
  ('vehicle_feature', 'comfort_additional', 'push-button-start', 'Encendido por botón', 'Push-button start', NULL, NULL, false, 0, 230, true),
  ('vehicle_feature', 'comfort_additional', 'roof-rack', 'Parrilla / portaequipaje de techo', 'Roof rack', NULL, NULL, false, 0, 240, true),
  ('vehicle_feature', 'comfort_additional', 'tinted-windows', 'Vidrios polarizados', 'Tinted windows', NULL, NULL, false, 0, 250, true),
  ('vehicle_feature', 'comfort_additional', 'pet-friendly', 'Apto para mascotas (Pet-friendly)', 'Pet-friendly', NULL, NULL, false, 0, 260, true),
  ('vehicle_feature', 'comfort_additional', 'long-term-friendly', 'Apto para alquileres largos', 'Long-term friendly', NULL, NULL, false, 0, 270, true),

  -- 4. Included with your trip · Convenience (Comodidad)
  ('trip_included', 'convenience', 'airport-delivery-available', 'Entrega en aeropuerto', 'Airport delivery available', 'Entrega y devolución coordinada directamente en el aeropuerto.', 'Coordinated pickup and drop-off directly at the airport.', false, 0, 280, true),

  -- 5. Included with your trip · Peace of mind (Tranquilidad)
  ('trip_included', 'peace_of_mind', 'no-car-wash-necessary', 'No requiere lavado al devolver', 'No car wash necessary', 'Solo devuélvelo ordenado; no hace falta llevarlo a autolavado.', 'Just keep it tidy; no need to wash before returning.', false, 0, 290, true),
  ('trip_included', 'peace_of_mind', 'roadside-assistance-24-7', 'Asistencia vial 24/7', '24/7 roadside assistance', 'Cobertura y soporte en ruta las 24 horas del día.', 'Round-the-clock roadside coverage and assistance.', false, 0, 300, true),
  ('trip_included', 'peace_of_mind', 'customer-support-24-7', 'Soporte al cliente 24/7', '24/7 customer support', 'Equipo KIBO disponible 24/7 durante todo tu viaje.', 'KIBO support team available 24/7 throughout your trip.', false, 0, 310, true),

  -- 6. Extras · Family & Travel (Familia y viaje)
  ('vehicle_extra', 'family_travel', 'child-safety-seat', 'Silla de seguridad infantil', 'Child safety seat', 'Silla certificada para bebés o niños durante el viaje.', 'Certified child safety seat for your trip.', true, 10.00, 320, true),
  ('vehicle_extra', 'family_travel', 'portable-wifi-hotspot', 'Wi-Fi portátil (Hotspot)', 'Portable Wi-Fi hotspot', 'Conexión Wi-Fi móvil para tus dispositivos en ruta.', 'Mobile Wi-Fi hotspot for your devices on the road.', true, 8.00, 330, true),

  -- 7. Extras · Fuel & Convenience (Combustible y comodidad)
  ('vehicle_extra', 'fuel_convenience', 'prepaid-refuel', 'Combustible prepagado', 'Prepaid refuel', 'Permite devolver el vehículo en cualquier nivel de tanque.', 'Return the vehicle at any fuel level.', true, 35.00, 340, true),
  ('vehicle_extra', 'fuel_convenience', 'unlimited-mileage', 'Kilometraje ilimitado', 'Unlimited mileage', 'Conduce sin límite diario de kilómetros durante tu reserva.', 'Drive with no daily kilometer limit during your trip.', true, 20.00, 350, true),
  ('vehicle_extra', 'fuel_convenience', 'pet-fee', 'Tarifa para viajar con mascota', 'Pet fee', 'Limpieza especializada incluida para viajar con tu mascota.', 'Specialized cleaning included when traveling with a pet.', true, 25.00, 360, true)
ON CONFLICT (slug) DO UPDATE
SET
  item_type = EXCLUDED.item_type,
  category = EXCLUDED.category,
  label_es = EXCLUDED.label_es,
  label_en = EXCLUDED.label_en,
  description_es = EXCLUDED.description_es,
  description_en = EXCLUDED.description_en,
  requires_price = EXCLUDED.requires_price,
  default_price_usd = EXCLUDED.default_price_usd,
  sort_order = EXCLUDED.sort_order,
  active = EXCLUDED.active,
  updated_at = now();
