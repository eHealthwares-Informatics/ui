import { describe, expect, it } from 'vitest';
import {
  buildPricedUomOptions,
  lowestPriceForUom,
  otherOrganizationPricesForUom,
} from './product-pricing';

const rows = [
  {
    priceListId: 'pl-a',
    organizationId: 'org-1',
    uomId: 'base',
    uomCode: 'TAB',
    unitPrice: 100,
    currencyCode: 'NGN',
  },
  {
    priceListId: 'pl-b',
    organizationId: 'org-1',
    uomId: 'sale',
    uomCode: 'PACK',
    unitPrice: 900,
    currencyCode: 'NGN',
  },
  {
    priceListId: 'pl-c',
    organizationId: 'org-1',
    uomId: 'purchase',
    uomCode: 'BOX',
    unitPrice: 80000,
    currencyCode: 'NGN',
  },
  {
    priceListId: 'pl-d',
    organizationId: 'org-1',
    uomId: 'other',
    uomCode: 'SACHET',
    unitPrice: 500,
    currencyCode: 'NGN',
  },
  {
    priceListId: 'pl-e',
    organizationId: 'org-2',
    uomId: 'sale',
    uomCode: 'PACK',
    unitPrice: 850,
    currencyCode: 'NGN',
  },
];

const product = {
  saleUomId: 'sale',
  purchaseUomId: 'purchase',
  baseUomId: 'base',
  priceListItems: rows,
};

describe('product pricing helpers', () => {
  it('orders UOMs Sale -> Purchase -> Base -> remaining lowest price', () => {
    expect(buildPricedUomOptions(product, 'org-1').map((o) => o.uomId)).toEqual([
      'sale',
      'purchase',
      'base',
      'other',
    ]);
  });

  it('returns the lowest current-organisation price for a selected UOM', () => {
    expect(lowestPriceForUom(product, 'org-1', 'sale')?.unitPrice).toBe(900);
  });

  it('returns other organisations with a price for the selected UOM', () => {
    expect(otherOrganizationPricesForUom(product, 'org-1', 'sale')).toEqual([
      expect.objectContaining({ organizationId: 'org-2', unitPrice: 850 }),
    ]);
  });
});
