import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VEHICLE_CATALOG_SEED,
  buildVehicleSelectedRowsForDb,
  calculateExtrasTotalUsd,
  groupCatalogItemsByCategory,
  type VehicleCatalogItem,
} from '@kibo/domain';

test('VEHICLE_CATALOG_SEED contains all 36 required items and excludes Beach & Adventure', () => {
  assert.equal(VEHICLE_CATALOG_SEED.length, 36);

  const features = VEHICLE_CATALOG_SEED.filter((i) => i.item_type === 'vehicle_feature');
  const included = VEHICLE_CATALOG_SEED.filter((i) => i.item_type === 'trip_included');
  const extras = VEHICLE_CATALOG_SEED.filter((i) => i.item_type === 'vehicle_extra');

  assert.equal(features.length, 27);
  assert.equal(included.length, 4);
  assert.equal(extras.length, 5);

  const slugs = new Set(VEHICLE_CATALOG_SEED.map((i) => i.slug));
  assert.equal(slugs.size, 36, 'All slugs must be unique');

  // Verify no Beach & Adventure category or items
  for (const item of VEHICLE_CATALOG_SEED) {
    assert.ok(!/beach|adventure/i.test(item.category));
    assert.ok(!/beach|adventure/i.test(item.slug));
  }
});

test('groupCatalogItemsByCategory groups features into safety, device_connectivity, and comfort_additional', () => {
  const groups = groupCatalogItemsByCategory(VEHICLE_CATALOG_SEED, 'vehicle_feature');
  assert.deepEqual(
    groups.map((g) => g.category),
    ['safety', 'device_connectivity', 'comfort_additional']
  );
  assert.equal(groups[0].items.length, 10);
  assert.equal(groups[1].items.length, 8);
  assert.equal(groups[2].items.length, 9);
});

test('calculateExtrasTotalUsd computes price * quantity cleanly', () => {
  assert.equal(
    calculateExtrasTotalUsd([
      { priceUsd: 10, quantity: 2 },
      { priceUsd: 35, quantity: 1 },
    ]),
    55
  );
  assert.equal(calculateExtrasTotalUsd([]), 0);
});

test('buildVehicleSelectedRowsForDb serializes selected features and priced extras accurately', () => {
  const catalogWithIds: VehicleCatalogItem[] = VEHICLE_CATALOG_SEED.map((item, idx) => ({
    ...item,
    id: `cat-${idx + 1}`,
  }));

  const rows = buildVehicleSelectedRowsForDb({
    vehicleId: 'veh-123',
    catalogItems: catalogWithIds,
    selections: {
      bluetooth: { enabled: true, priceUsd: 99, quantity: 3 },
      'child-safety-seat': { enabled: true, priceUsd: 12.5, quantity: 2 },
      'pet-fee': { enabled: false, priceUsd: 25, quantity: 1 },
    },
  });

  assert.equal(rows.length, 2);
  const bt = rows.find((r) => r.catalog_item_id === catalogWithIds.find((c) => c.slug === 'bluetooth')?.id);
  const seat = rows.find((r) => r.catalog_item_id === catalogWithIds.find((c) => c.slug === 'child-safety-seat')?.id);

  assert.equal(bt?.price_usd, 0, 'Non-priced feature must store price_usd = 0');
  assert.equal(bt?.quantity, 1, 'Non-priced feature must store quantity = 1');
  assert.equal(seat?.price_usd, 12.5);
  assert.equal(seat?.quantity, 2);
});
