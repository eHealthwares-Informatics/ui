export type ProductPriceListItem = {
  priceListId: string;
  organizationId: string;
  uomId: string;
  uomCode: string | null;
  unitPrice: number;
  currencyCode: string;
};

export type PricedUomOption = {
  uomId: string;
  uomCode: string | null;
  unitPrice: number;
  currencyCode: string;
  priceListId: string;
  organizationId: string;
};

export type ProductLikeForPricing = {
  baseUomId?: string | null;
  purchaseUomId?: string | null;
  saleUomId?: string | null;
  priceListItems?: ProductPriceListItem[];
};

const priceOf = (row: ProductPriceListItem) => Number(row.unitPrice);

/**
 * Available priced UOMs ordered by Sale UOM -> Purchase UOM -> Base UOM ->
 * remaining UOMs by lowest price. Each option carries the lowest current-org
 * price for that UOM.
 */
export function buildPricedUomOptions(
  product: ProductLikeForPricing | null | undefined,
  organizationId: string | null | undefined
): PricedUomOption[] {
  const rows = (product?.priceListItems ?? []).filter(
    (row) =>
      !!organizationId && row.organizationId === organizationId && Number.isFinite(priceOf(row))
  );
  if (!rows.length) return [];

  const byUom = new Map<string, ProductPriceListItem[]>();
  for (const row of rows) {
    const list = byUom.get(row.uomId) ?? [];
    list.push(row);
    byUom.set(row.uomId, list);
  }

  const toOption = (rowsForUom: ProductPriceListItem[]): PricedUomOption => {
    const best = [...rowsForUom].sort((a, b) => priceOf(a) - priceOf(b))[0];
    return {
      uomId: best.uomId,
      uomCode: best.uomCode,
      unitPrice: priceOf(best),
      currencyCode: best.currencyCode,
      priceListId: best.priceListId,
      organizationId: best.organizationId,
    };
  };

  const priorityIds = [product?.saleUomId, product?.purchaseUomId, product?.baseUomId].filter(
    (id): id is string => Boolean(id)
  );

  const orderedIds: string[] = [];
  for (const id of priorityIds) {
    if (byUom.has(id) && !orderedIds.includes(id)) orderedIds.push(id);
  }
  const rest = [...byUom.keys()]
    .filter((id) => !orderedIds.includes(id))
    .map((id) => toOption(byUom.get(id)!))
    .sort((a, b) => a.unitPrice - b.unitPrice)
    .map((option) => option.uomId);

  return [...orderedIds, ...rest].map((id) => toOption(byUom.get(id)!));
}

export function lowestPriceForUom(
  product: ProductLikeForPricing | null | undefined,
  organizationId: string | null | undefined,
  uomId: string | null | undefined
): PricedUomOption | null {
  if (!organizationId || !uomId) return null;
  const options = buildPricedUomOptions(product, organizationId);
  return options.find((option) => option.uomId === uomId) ?? null;
}

/** Other organisations that have an active priced row for this UOM (lowest first). */
export function otherOrganizationPricesForUom(
  product: ProductLikeForPricing | null | undefined,
  currentOrganizationId: string | null | undefined,
  uomId: string | null | undefined
): PricedUomOption[] {
  if (!uomId) return [];
  const rows = (product?.priceListItems ?? []).filter(
    (row) =>
      row.uomId === uomId &&
      (!currentOrganizationId || row.organizationId !== currentOrganizationId) &&
      Number.isFinite(priceOf(row))
  );
  const byOrg = new Map<string, ProductPriceListItem>();
  for (const row of rows) {
    const existing = byOrg.get(row.organizationId);
    if (!existing || priceOf(row) < priceOf(existing)) {
      byOrg.set(row.organizationId, row);
    }
  }
  return [...byOrg.values()]
    .map((row) => ({
      uomId: row.uomId,
      uomCode: row.uomCode,
      unitPrice: priceOf(row),
      currencyCode: row.currencyCode,
      priceListId: row.priceListId,
      organizationId: row.organizationId,
    }))
    .sort((a, b) => a.unitPrice - b.unitPrice);
}

export function resolveUomName(
  uomId: string | undefined | null,
  uomCode: string | null | undefined,
  known: Array<{ id?: string | null; code?: string | null; name?: string | null }> = []
): string {
  if (!uomId && !uomCode) return '—';
  const match = known.find((u) => (uomId && u.id === uomId) || (uomCode && u.code === uomCode));
  return match?.name || uomCode || uomId || '—';
}
