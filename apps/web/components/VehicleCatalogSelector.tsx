'use client';

import { Check, Shield, Smartphone, Sparkles, Gift, PlusCircle } from 'lucide-react';
import {
  VEHICLE_CATALOG_CATEGORY_LABELS,
  groupCatalogItemsByCategory,
  type VehicleCatalogItem,
} from '@kibo/domain';
import { useTranslation } from '@/lib/LanguageContext';

export type CatalogSelectionMap = Record<
  string,
  { enabled: boolean; priceUsd: number; quantity: number }
>;

interface VehicleCatalogSelectorProps {
  catalogItems: readonly VehicleCatalogItem[];
  selections: CatalogSelectionMap;
  onChange: (next: CatalogSelectionMap) => void;
  onSyncAirportDelivery?: (enabled: boolean) => void;
}

export default function VehicleCatalogSelector({
  catalogItems,
  selections,
  onChange,
  onSyncAirportDelivery,
}: VehicleCatalogSelectorProps) {
  const { language } = useTranslation();
  const isEn = language === 'en';

  const featureGroups = groupCatalogItemsByCategory(catalogItems, 'vehicle_feature');
  const includedGroups = groupCatalogItemsByCategory(catalogItems, 'trip_included');
  const extraGroups = groupCatalogItemsByCategory(catalogItems, 'vehicle_extra');

  const toggleItem = (item: VehicleCatalogItem) => {
    const current = selections[item.slug];
    const nextEnabled = !current?.enabled;
    onChange({
      ...selections,
      [item.slug]: {
        enabled: nextEnabled,
        priceUsd: current?.priceUsd ?? item.default_price_usd,
        quantity: current?.quantity ?? 1,
      },
    });
    if (item.slug === 'airport-delivery-available' && onSyncAirportDelivery) {
      onSyncAirportDelivery(nextEnabled);
    }
  };

  const updateExtraField = (
    item: VehicleCatalogItem,
    patch: Partial<{ priceUsd: number; quantity: number }>
  ) => {
    const current = selections[item.slug] ?? {
      enabled: true,
      priceUsd: item.default_price_usd,
      quantity: 1,
    };
    onChange({
      ...selections,
      [item.slug]: {
        ...current,
        ...patch,
        enabled: true,
      },
    });
  };

  const selectedFeaturesCount = catalogItems.filter(
    (i) => i.item_type === 'vehicle_feature' && selections[i.slug]?.enabled
  ).length;
  const selectedExtrasCount = catalogItems.filter(
    (i) => i.item_type === 'vehicle_extra' && selections[i.slug]?.enabled
  ).length;

  return (
    <div className="space-y-6">
      {/* 1. Vehicle Features */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E36]">
              {isEn ? 'Vehicle features' : 'Características del vehículo'}
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              {isEn
                ? 'Select the equipment and comfort features available in your car.'
                : 'Selecciona el equipamiento de seguridad, conectividad y confort de tu vehículo.'}
            </p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#0F1E36] tabular-nums shrink-0">
            {selectedFeaturesCount} {isEn ? 'selected' : 'seleccionadas'}
          </span>
        </div>

        <div className="space-y-4">
          {featureGroups.map(({ category, items }) => {
            const CatIcon =
              category === 'safety'
                ? Shield
                : category === 'device_connectivity'
                  ? Smartphone
                  : Sparkles;
            return (
              <div
                key={category}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3.5 space-y-2.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F1E36]">
                  <CatIcon className="w-3.5 h-3.5 text-[#0086A8]" aria-hidden="true" />
                  <span>
                    {isEn
                      ? VEHICLE_CATALOG_CATEGORY_LABELS[category].en
                      : VEHICLE_CATALOG_CATEGORY_LABELS[category].es}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {items.map((item) => {
                    const active = Boolean(selections[item.slug]?.enabled);
                    return (
                      <button
                        key={item.slug}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleItem(item)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-[#0F1E36] text-white border-[#0F1E36] shadow-xs'
                            : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#0F1E36] hover:text-[#0F1E36]'
                        }`}
                      >
                        <Check
                          className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#00B4D8]' : 'opacity-25'}`}
                          aria-hidden="true"
                        />
                        <span>{isEn ? item.label_en : item.label_es}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Included with your trip */}
      <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
        <div>
          <h3 className="text-sm font-bold text-[#0F1E36] flex items-center gap-1.5">
            <Gift className="w-4 h-4 text-[#0086A8]" aria-hidden="true" />
            <span>{isEn ? 'Included with your trip' : 'Incluido con el viaje'}</span>
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            {isEn
              ? 'Standard convenience and peace-of-mind benefits shown on your listing.'
              : 'Beneficios de comodidad y tranquilidad incluidos sin costo extra en el anuncio.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {includedGroups.flatMap(({ category, items }) =>
            items.map((item) => {
              const active = Boolean(selections[item.slug]?.enabled);
              const desc = isEn ? item.description_en : item.description_es;
              return (
                <label
                  key={item.slug}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                    active
                      ? 'border-[#00B4D8]/60 bg-[#F0FDFA]/70'
                      : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleItem(item)}
                    className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F1E36] shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#0086A8]">
                      {isEn
                        ? VEHICLE_CATALOG_CATEGORY_LABELS[category].en
                        : VEHICLE_CATALOG_CATEGORY_LABELS[category].es}
                    </span>
                    <span className="block text-xs font-semibold text-[#0F1E36]">
                      {isEn ? item.label_en : item.label_es}
                    </span>
                    {desc && (
                      <span className="block text-[11px] text-[#64748B] mt-0.5 leading-snug">
                        {desc}
                      </span>
                    )}
                  </div>
                </label>
              );
            })
          )}
        </div>
      </div>

      {/* 3. Optional Extras (with price and quantity) */}
      <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E36] flex items-center gap-1.5">
              <PlusCircle className="w-4 h-4 text-[#0086A8]" aria-hidden="true" />
              <span>{isEn ? 'Optional extras (with price)' : 'Extras opcionales (con precio)'}</span>
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              {isEn
                ? 'Drivers can add these extras during checkout to increase your earnings.'
                : 'Los conductores podrán sumar estos extras al reservar con el precio y cantidad que definas.'}
            </p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#0F1E36] tabular-nums shrink-0">
            {selectedExtrasCount} {isEn ? 'active' : 'activos'}
          </span>
        </div>

        <div className="space-y-3">
          {extraGroups.map(({ category, items }) => (
            <div key={category} className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                {isEn
                  ? VEHICLE_CATALOG_CATEGORY_LABELS[category].en
                  : VEHICLE_CATALOG_CATEGORY_LABELS[category].es}
              </p>
              <div className="space-y-2">
                {items.map((item) => {
                  const sel = selections[item.slug];
                  const active = Boolean(sel?.enabled);
                  const desc = isEn ? item.description_en : item.description_es;
                  return (
                    <div
                      key={item.slug}
                      className={`rounded-xl border p-3 transition-colors ${
                        active
                          ? 'border-[#0F1E36] bg-[#F8FAFC]'
                          : 'border-[#E2E8F0] bg-white'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleItem(item)}
                            className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0F1E36] shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="block text-xs font-semibold text-[#0F1E36]">
                              {isEn ? item.label_en : item.label_es}
                            </span>
                            {desc && (
                              <span className="block text-[11px] text-[#64748B] mt-0.5">
                                {desc}
                              </span>
                            )}
                          </div>
                        </label>

                        {active && (
                          <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                            <div>
                              <label className="block text-[10px] font-medium text-[#64748B]">
                                {isEn ? 'Price (USD)' : 'Precio (USD)'}
                              </label>
                              <input
                                type="number"
                                min={0}
                                step="1"
                                value={sel?.priceUsd ?? item.default_price_usd}
                                onChange={(e) =>
                                  updateExtraField(item, {
                                    priceUsd: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-24 min-h-[34px] px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F1E36] tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-medium text-[#64748B]">
                                {isEn ? 'Max qty' : 'Cant. máx.'}
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                step="1"
                                value={sel?.quantity ?? 1}
                                onChange={(e) =>
                                  updateExtraField(item, {
                                    quantity: Math.max(1, Math.min(10, Math.floor(Number(e.target.value) || 1))),
                                  })
                                }
                                className="w-16 min-h-[34px] px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F1E36] tabular-nums"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
