import { createBrowserSupabaseClient } from '@kibo/db';
import type { VehicleCatalogDisplayItem } from '@kibo/domain';
import {
  calculatePublicVehicleRate,
  normalizeFuelType,
  resolveVehiclePhotoUrl,
  type Vehicle,
} from '@/lib/rental-logic';

export async function fetchVehicleCatalogDisplayItems(
  vehicleIds: string[]
): Promise<Record<string, VehicleCatalogDisplayItem[]>> {
  if (vehicleIds.length === 0) return {};
  try {
    const supabase = createBrowserSupabaseClient();
    const { data, error } = await supabase
      .from('vehicle_selected_items')
      .select(
        'vehicle_id, catalog_item_id, price_usd, quantity, enabled, vehicle_catalog_items(id, slug, item_type, category, label_es, label_en, description_es, description_en, requires_price, sort_order)'
      )
      .in('vehicle_id', vehicleIds)
      .eq('enabled', true);

    if (error || !data) return {};

    const byVehicle: Record<string, VehicleCatalogDisplayItem[]> = {};
    for (const row of data as unknown as Array<{
      vehicle_id: string;
      catalog_item_id: string;
      price_usd: number;
      quantity: number;
      vehicle_catalog_items: {
        slug: string;
        item_type: VehicleCatalogDisplayItem['itemType'];
        category: VehicleCatalogDisplayItem['category'];
        label_es: string;
        label_en: string;
        description_es?: string | null;
        description_en?: string | null;
        requires_price: boolean;
        sort_order?: number;
      } | null;
    }>) {
      const cat = row.vehicle_catalog_items;
      if (!cat) continue;
      if (!byVehicle[row.vehicle_id]) byVehicle[row.vehicle_id] = [];
      byVehicle[row.vehicle_id].push({
        catalogItemId: row.catalog_item_id,
        slug: cat.slug,
        itemType: cat.item_type,
        category: cat.category,
        labelEs: cat.label_es,
        labelEn: cat.label_en,
        descriptionEs: cat.description_es ?? null,
        descriptionEn: cat.description_en ?? null,
        requiresPrice: Boolean(cat.requires_price),
        priceUsd: Number(row.price_usd ?? 0),
        quantity: Math.max(1, Number(row.quantity ?? 1)),
      });
    }
    return byVehicle;
  } catch {
    return {};
  }
}

export async function fetchApprovedVehicleById(vehicleId: string): Promise<Vehicle | null> {
  const supabase = createBrowserSupabaseClient();
  const { data: row, error } = await supabase
    .from('vehicles')
    .select(
      'id, host_id, make, model, year, body_type, transmission, fuel_type, seats, city, airport_delivery_available, daily_rate_usd, security_deposit_usd, description, vehicle_photos(public_url, object_key, is_cover, sort_order), clients!vehicles_host_id_fkey(full_name)'
    )
    .eq('id', vehicleId)
    .eq('status', 'approved')
    .maybeSingle();

  if (error || !row) return null;

  const photos = [...((row.vehicle_photos ?? []) as Array<{
    public_url?: string | null;
    object_key?: string | null;
    is_cover?: boolean;
    sort_order?: number;
  }>)].sort((a, b) =>
    a.is_cover === b.is_cover
      ? (a.sort_order ?? 0) - (b.sort_order ?? 0)
      : a.is_cover
        ? -1
        : 1
  );

  const imageList = photos
    .map((p) => resolveVehiclePhotoUrl(p.public_url, p.object_key))
    .filter((u): u is string => Boolean(u));
  const fallbackImg = '/images/car_xc40_suv.jpg';
  const images = imageList.length > 0 ? imageList : [fallbackImg];

  const bodyMap: Record<string, Vehicle['category']> = {
    suv: 'SUV',
    sedan: 'Sedán',
    '4x4': '4x4',
  };
  const category: Vehicle['category'] = bodyMap[(row.body_type ?? '').toLowerCase()] ?? 'SUV';
  const rawRate = Number(row.daily_rate_usd ?? 0);
  const dailyRate = calculatePublicVehicleRate(rawRate);
  const depositAmount = Number(
    row.security_deposit_usd ?? Math.max(120, Math.round(dailyRate * 2))
  );
  const clientObj = row.clients as { full_name?: string } | null;
  const catalogMap = await fetchVehicleCatalogDisplayItems([row.id]);
  const catalogItems = catalogMap[row.id] ?? [];

  return {
    id: row.id,
    title: `${row.make} ${row.model}`,
    brand: row.make,
    model: row.model,
    year: Number(row.year),
    category,
    city: row.city,
    airportDelivery: Boolean(row.airport_delivery_available),
    dailyRate,
    depositAmount,
    rating: 4.9,
    tripsCount: 1,
    seats: Number(row.seats ?? 5),
    transmission: row.transmission === 'manual' ? 'Sincrónico' : 'Automático',
    fuel: normalizeFuelType(row.fuel_type),
    mileagePolicy: '300 km/día incluidos',
    imageUrl: images[0],
    images,
    hostName: clientObj?.full_name || 'Anfitrión KIBO',
    hostTrips: 1,
    hostResponseMinutes: 15,
    instantBook: true,
    pickupZone: row.airport_delivery_available
      ? `${row.city} · Entrega en aeropuerto disponible`
      : `${row.city} · Punto acordado al confirmar`,
    description:
      row.description ||
      `${row.make} ${row.model} ${row.year} disponible en ${row.city}.`,
    features: [
      'Propietario verificado en KIBO',
      `${row.seats ?? 5} plazas · ${row.transmission === 'manual' ? 'Sincrónico' : 'Automático'}`,
      row.airport_delivery_available
        ? 'Entrega directa en aeropuerto'
        : 'Retiro coordinado en ciudad',
    ],
    catalogItems,
    isUserListed: true,
  };
}
