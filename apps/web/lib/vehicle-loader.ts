import { createBrowserSupabaseClient } from '@kibo/db';
import {
  calculatePublicVehicleRate,
  normalizeFuelType,
  resolveVehiclePhotoUrl,
  type Vehicle,
} from '@/lib/rental-logic';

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
    isUserListed: true,
  };
}
