export type VehicleCatalogItemType =
  | 'vehicle_feature'
  | 'trip_included'
  | 'vehicle_extra';

export type VehicleCatalogCategory =
  | 'safety'
  | 'device_connectivity'
  | 'comfort_additional'
  | 'convenience'
  | 'peace_of_mind'
  | 'family_travel'
  | 'fuel_convenience';

export interface VehicleCatalogItem {
  id: string;
  item_type: VehicleCatalogItemType;
  category: VehicleCatalogCategory;
  slug: string;
  label_es: string;
  label_en: string;
  description_es?: string | null;
  description_en?: string | null;
  requires_price: boolean;
  default_price_usd: number;
  sort_order: number;
  active: boolean;
}

export interface VehicleSelectedItemState {
  catalogItemId: string;
  slug: string;
  enabled: boolean;
  priceUsd: number;
  quantity: number;
}

export interface VehicleCatalogDisplayItem {
  catalogItemId: string;
  slug: string;
  itemType: VehicleCatalogItemType;
  category: VehicleCatalogCategory;
  labelEs: string;
  labelEn: string;
  descriptionEs?: string | null;
  descriptionEn?: string | null;
  requiresPrice: boolean;
  priceUsd: number;
  quantity: number;
}

export const VEHICLE_CATALOG_CATEGORY_LABELS: Record<
  VehicleCatalogCategory,
  { es: string; en: string }
> = {
  safety: { es: 'Seguridad', en: 'Safety' },
  device_connectivity: { es: 'Conectividad', en: 'Device Connectivity' },
  comfort_additional: { es: 'Confort y adicionales', en: 'Comfort & Additional Features' },
  convenience: { es: 'Comodidad', en: 'Convenience' },
  peace_of_mind: { es: 'Tranquilidad', en: 'Peace of mind' },
  family_travel: { es: 'Familia y viaje', en: 'Family & Travel' },
  fuel_convenience: { es: 'Combustible y comodidad', en: 'Fuel & Convenience' },
};

export const VEHICLE_CATALOG_TYPE_LABELS: Record<
  VehicleCatalogItemType,
  { es: string; en: string }
> = {
  vehicle_feature: { es: 'Características del vehículo', en: 'Vehicle Features' },
  trip_included: { es: 'Incluido con tu viaje', en: 'Included with your trip' },
  vehicle_extra: { es: 'Extras opcionales', en: 'Optional Extras' },
};

export const DEFAULT_INCLUDED_SLUGS: readonly string[] = [
  'no-car-wash-necessary',
  'roadside-assistance-24-7',
  'customer-support-24-7',
] as const;

/**
 * Catálogo canónico de referencia (36 ítems exactos de la migración 0020 / Odoo #206).
 * Se usa como fallback en UI si aún no se cargó la tabla desde Supabase y en pruebas unitarias.
 */
export const VEHICLE_CATALOG_SEED: readonly Omit<VehicleCatalogItem, 'id'>[] = [
  // Vehicle Features · Safety (10)
  { item_type: 'vehicle_feature', category: 'safety', slug: 'awd-4x4', label_es: 'Tracción integral (AWD / 4x4)', label_en: 'All-wheel drive (AWD / 4x4)', requires_price: false, default_price_usd: 0, sort_order: 10, active: true },
  { item_type: 'vehicle_feature', category: 'safety', slug: 'brake-assist', label_es: 'Asistente de frenado', label_en: 'Brake assist', requires_price: false, default_price_usd: 0, sort_order: 20, active: true },
  { item_type: 'vehicle_feature', category: 'safety', slug: 'backup-camera', label_es: 'Cámara de reversa', label_en: 'Backup camera', requires_price: false, default_price_usd: 0, sort_order: 30, active: true },
  { item_type: 'vehicle_feature', category: 'safety', slug: 'parking-sensors', label_es: 'Sensores de estacionamiento', label_en: 'Parking sensors', requires_price: false, default_price_usd: 0, sort_order: 40, active: true },
  { item_type: 'vehicle_feature', category: 'safety', slug: 'blind-spot-warning', label_es: 'Alerta de punto ciego', label_en: 'Blind spot warning', requires_price: false, default_price_usd: 0, sort_order: 50, active: true },
  { item_type: 'vehicle_feature', category: 'safety', slug: 'lane-departure-warning', label_es: 'Alerta de cambio de carril', label_en: 'Lane departure warning', requires_price: false, default_price_usd: 0, sort_order: 60, active: true },
  { item_type: 'vehicle_feature', category: 'safety', slug: 'adaptive-cruise-control', label_es: 'Control crucero adaptativo', label_en: 'Adaptive cruise control', requires_price: false, default_price_usd: 0, sort_order: 70, active: true },
  { item_type: 'vehicle_feature', category: 'safety', slug: 'abs-brakes', label_es: 'Frenos ABS', label_en: 'ABS brakes', requires_price: false, default_price_usd: 0, sort_order: 80, active: true },
  { item_type: 'vehicle_feature', category: 'safety', slug: 'airbags-front-side', label_es: 'Airbags (frontales y laterales)', label_en: 'Airbags (front & side)', requires_price: false, default_price_usd: 0, sort_order: 90, active: true },
  { item_type: 'vehicle_feature', category: 'safety', slug: 'child-seat-anchors-isofix', label_es: 'Anclajes para silla infantil (ISOFIX)', label_en: 'Child seat anchors (ISOFIX)', requires_price: false, default_price_usd: 0, sort_order: 100, active: true },

  // Vehicle Features · Device Connectivity (8)
  { item_type: 'vehicle_feature', category: 'device_connectivity', slug: 'bluetooth', label_es: 'Bluetooth', label_en: 'Bluetooth', requires_price: false, default_price_usd: 0, sort_order: 110, active: true },
  { item_type: 'vehicle_feature', category: 'device_connectivity', slug: 'apple-carplay', label_es: 'Apple CarPlay', label_en: 'Apple CarPlay', requires_price: false, default_price_usd: 0, sort_order: 120, active: true },
  { item_type: 'vehicle_feature', category: 'device_connectivity', slug: 'android-auto', label_es: 'Android Auto', label_en: 'Android Auto', requires_price: false, default_price_usd: 0, sort_order: 130, active: true },
  { item_type: 'vehicle_feature', category: 'device_connectivity', slug: 'usb-charger', label_es: 'Cargador USB', label_en: 'USB charger', requires_price: false, default_price_usd: 0, sort_order: 140, active: true },
  { item_type: 'vehicle_feature', category: 'device_connectivity', slug: 'usb-input', label_es: 'Entrada USB', label_en: 'USB input', requires_price: false, default_price_usd: 0, sort_order: 150, active: true },
  { item_type: 'vehicle_feature', category: 'device_connectivity', slug: 'aux-input', label_es: 'Entrada AUX', label_en: 'AUX input', requires_price: false, default_price_usd: 0, sort_order: 160, active: true },
  { item_type: 'vehicle_feature', category: 'device_connectivity', slug: 'wireless-phone-charger', label_es: 'Cargador inalámbrico de teléfono', label_en: 'Wireless phone charger', requires_price: false, default_price_usd: 0, sort_order: 170, active: true },
  { item_type: 'vehicle_feature', category: 'device_connectivity', slug: 'gps-navigation', label_es: 'Navegación GPS', label_en: 'GPS navigation', requires_price: false, default_price_usd: 0, sort_order: 180, active: true },

  // Vehicle Features · Comfort & Additional (9)
  { item_type: 'vehicle_feature', category: 'comfort_additional', slug: 'air-conditioning', label_es: 'Aire acondicionado', label_en: 'Air conditioning', requires_price: false, default_price_usd: 0, sort_order: 190, active: true },
  { item_type: 'vehicle_feature', category: 'comfort_additional', slug: 'sunroof-moonroof', label_es: 'Techo panorámico / Sunroof', label_en: 'Sunroof / Moonroof', requires_price: false, default_price_usd: 0, sort_order: 200, active: true },
  { item_type: 'vehicle_feature', category: 'comfort_additional', slug: 'leather-seats', label_es: 'Asientos de cuero', label_en: 'Leather seats', requires_price: false, default_price_usd: 0, sort_order: 210, active: true },
  { item_type: 'vehicle_feature', category: 'comfort_additional', slug: 'keyless-entry', label_es: 'Acceso sin llave (Keyless entry)', label_en: 'Keyless entry', requires_price: false, default_price_usd: 0, sort_order: 220, active: true },
  { item_type: 'vehicle_feature', category: 'comfort_additional', slug: 'push-button-start', label_es: 'Encendido por botón', label_en: 'Push-button start', requires_price: false, default_price_usd: 0, sort_order: 230, active: true },
  { item_type: 'vehicle_feature', category: 'comfort_additional', slug: 'roof-rack', label_es: 'Parrilla / portaequipaje de techo', label_en: 'Roof rack', requires_price: false, default_price_usd: 0, sort_order: 240, active: true },
  { item_type: 'vehicle_feature', category: 'comfort_additional', slug: 'tinted-windows', label_es: 'Vidrios polarizados', label_en: 'Tinted windows', requires_price: false, default_price_usd: 0, sort_order: 250, active: true },
  { item_type: 'vehicle_feature', category: 'comfort_additional', slug: 'pet-friendly', label_es: 'Apto para mascotas (Pet-friendly)', label_en: 'Pet-friendly', requires_price: false, default_price_usd: 0, sort_order: 260, active: true },
  { item_type: 'vehicle_feature', category: 'comfort_additional', slug: 'long-term-friendly', label_es: 'Apto para alquileres largos', label_en: 'Long-term friendly', requires_price: false, default_price_usd: 0, sort_order: 270, active: true },

  // Included with your trip · Convenience (1) + Peace of mind (3)
  { item_type: 'trip_included', category: 'convenience', slug: 'airport-delivery-available', label_es: 'Entrega en aeropuerto', label_en: 'Airport delivery available', description_es: 'Entrega y devolución coordinada directamente en el aeropuerto.', description_en: 'Coordinated pickup and drop-off directly at the airport.', requires_price: false, default_price_usd: 0, sort_order: 280, active: true },
  { item_type: 'trip_included', category: 'peace_of_mind', slug: 'no-car-wash-necessary', label_es: 'No requiere lavado al devolver', label_en: 'No car wash necessary', description_es: 'Solo devuélvelo ordenado; no hace falta llevarlo a autolavado.', description_en: 'Just keep it tidy; no need to wash before returning.', requires_price: false, default_price_usd: 0, sort_order: 290, active: true },
  { item_type: 'trip_included', category: 'peace_of_mind', slug: 'roadside-assistance-24-7', label_es: 'Asistencia vial 24/7', label_en: '24/7 roadside assistance', description_es: 'Cobertura y soporte en ruta las 24 horas del día.', description_en: 'Round-the-clock roadside coverage and assistance.', requires_price: false, default_price_usd: 0, sort_order: 300, active: true },
  { item_type: 'trip_included', category: 'peace_of_mind', slug: 'customer-support-24-7', label_es: 'Soporte al cliente 24/7', label_en: '24/7 customer support', description_es: 'Equipo KIBO disponible 24/7 durante todo tu viaje.', description_en: 'KIBO support team available 24/7 throughout your trip.', requires_price: false, default_price_usd: 0, sort_order: 310, active: true },

  // Extras · Family & Travel (2) + Fuel & Convenience (3)
  { item_type: 'vehicle_extra', category: 'family_travel', slug: 'child-safety-seat', label_es: 'Silla de seguridad infantil', label_en: 'Child safety seat', description_es: 'Silla certificada para bebés o niños durante el viaje.', description_en: 'Certified child safety seat for your trip.', requires_price: true, default_price_usd: 10, sort_order: 320, active: true },
  { item_type: 'vehicle_extra', category: 'family_travel', slug: 'portable-wifi-hotspot', label_es: 'Wi-Fi portátil (Hotspot)', label_en: 'Portable Wi-Fi hotspot', description_es: 'Conexión Wi-Fi móvil para tus dispositivos en ruta.', description_en: 'Mobile Wi-Fi hotspot for your devices on the road.', requires_price: true, default_price_usd: 8, sort_order: 330, active: true },
  { item_type: 'vehicle_extra', category: 'fuel_convenience', slug: 'prepaid-refuel', label_es: 'Combustible prepagado', label_en: 'Prepaid refuel', description_es: 'Permite devolver el vehículo en cualquier nivel de tanque.', description_en: 'Return the vehicle at any fuel level.', requires_price: true, default_price_usd: 35, sort_order: 340, active: true },
  { item_type: 'vehicle_extra', category: 'fuel_convenience', slug: 'unlimited-mileage', label_es: 'Kilometraje ilimitado', label_en: 'Unlimited mileage', description_es: 'Conduce sin límite diario de kilómetros durante tu reserva.', description_en: 'Drive with no daily kilometer limit during your trip.', requires_price: true, default_price_usd: 20, sort_order: 350, active: true },
  { item_type: 'vehicle_extra', category: 'fuel_convenience', slug: 'pet-fee', label_es: 'Tarifa para viajar con mascota', label_en: 'Pet fee', description_es: 'Limpieza especializada incluida para viajar con tu mascota.', description_en: 'Specialized cleaning included when traveling with a pet.', requires_price: true, default_price_usd: 25, sort_order: 360, active: true },
] as const;

export function groupCatalogItemsByCategory<
  T extends { item_type: VehicleCatalogItemType; category: VehicleCatalogCategory; sort_order?: number }
>(items: readonly T[], itemType: VehicleCatalogItemType): Array<{
  category: VehicleCatalogCategory;
  items: T[];
}> {
  const filtered = items
    .filter((i) => i.item_type === itemType)
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  const map = new Map<VehicleCatalogCategory, T[]>();
  for (const item of filtered) {
    const list = map.get(item.category) ?? [];
    list.push(item);
    map.set(item.category, list);
  }

  return Array.from(map.entries()).map(([category, groupItems]) => ({
    category,
    items: groupItems,
  }));
}

export function calculateExtrasTotalUsd(
  extras: readonly { priceUsd: number; quantity: number }[]
): number {
  const total = extras.reduce((sum, item) => {
    const price = Number.isFinite(item.priceUsd) && item.priceUsd > 0 ? item.priceUsd : 0;
    const qty = Number.isFinite(item.quantity) && item.quantity >= 1 ? Math.floor(item.quantity) : 0;
    return sum + price * qty;
  }, 0);
  return Math.round(total * 100) / 100;
}

export function buildVehicleSelectedRowsForDb(params: {
  vehicleId: string;
  catalogItems: readonly VehicleCatalogItem[];
  selections: Record<string, { enabled: boolean; priceUsd: number; quantity: number }>;
}): Array<{
  vehicle_id: string;
  catalog_item_id: string;
  price_usd: number;
  quantity: number;
  enabled: boolean;
}> {
  const rows: Array<{
    vehicle_id: string;
    catalog_item_id: string;
    price_usd: number;
    quantity: number;
    enabled: boolean;
  }> = [];

  for (const item of params.catalogItems) {
    const sel = params.selections[item.slug];
    if (!sel?.enabled) continue;
    const price = item.requires_price
      ? Math.max(0, Math.round((Number.isFinite(sel.priceUsd) ? sel.priceUsd : item.default_price_usd) * 100) / 100)
      : 0;
    const quantity = item.requires_price
      ? Math.max(1, Math.floor(Number.isFinite(sel.quantity) ? sel.quantity : 1))
      : 1;

    rows.push({
      vehicle_id: params.vehicleId,
      catalog_item_id: item.id,
      price_usd: price,
      quantity,
      enabled: true,
    });
  }

  return rows;
}
