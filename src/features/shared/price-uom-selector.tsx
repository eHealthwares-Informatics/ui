import { Badge, Group, Select, Stack, Text } from '@mantine/core';
import { useMemo, useState } from 'react';
import {
  buildPricedUomOptions,
  otherOrganizationPricesForUom,
  resolveUomName,
  type PricedUomOption,
  type ProductLikeForPricing,
} from './product-pricing';

type Props = {
  product: ProductLikeForPricing | null | undefined;
  organizationId: string | null | undefined;
  value?: string | null;
  onChange: (option: PricedUomOption | null) => void;
  uomNames?: Array<{ id?: string | null; code?: string | null; name?: string | null }>;
  showOtherOrganizations?: boolean;
  organizationNames?: Record<string, string>;
  testIdPrefix?: string;
  label?: string;
};

/** UOM selector ordered Sale -> Purchase -> Base -> remaining lowest price. */
export function ProductPriceUomSelector({
  product,
  organizationId,
  value,
  onChange,
  uomNames = [],
  showOtherOrganizations = false,
  organizationNames = {},
  testIdPrefix = 'price-uom',
  label = 'Price UOM',
}: Props) {
  const [showOthers, setShowOthers] = useState(false);
  const options = useMemo(
    () => buildPricedUomOptions(product, organizationId),
    [product, organizationId]
  );
  const selected = useMemo(() => {
    if (value) {
      const match = options.find((option) => option.uomId === value);
      if (match) return match;
    }
    return options[0] ?? null;
  }, [options, value]);
  const otherPrices = useMemo(
    () => otherOrganizationPricesForUom(product, organizationId, selected?.uomId),
    [product, organizationId, selected?.uomId]
  );

  const selectData = options.map((option) => ({
    value: option.uomId,
    label: `${resolveUomName(option.uomId, option.uomCode, uomNames)} — ₦${option.unitPrice.toLocaleString()}`,
  }));

  if (!options.length) {
    return (
      <Text size="sm" c="red" data-testid={`${testIdPrefix}-unavailable`}>
        No priced UOM available — price is required before adding or selling this product.
      </Text>
    );
  }

  const handleChange = (uomId: string | null) => {
    onChange(options.find((option) => option.uomId === uomId) ?? null);
  };

  return (
    <Stack gap={6}>
      <Select
        label={label}
        required
        value={selected?.uomId ?? null}
        data={selectData}
        allowDeselect={false}
        onChange={handleChange}
        data-testid={`${testIdPrefix}-select`}
      />
      {selected && (
        <Text size="xs" c="dimmed" data-testid={`${testIdPrefix}-price`}>
          Lowest {organizationId ? 'current-organisation ' : ''}price:{' '}
          <strong>
            {selected.currencyCode} {selected.unitPrice.toLocaleString()}
          </strong>{' '}
          for {resolveUomName(selected.uomId, selected.uomCode, uomNames)}
        </Text>
      )}
      {showOtherOrganizations && (
        <Stack gap={4}>
          <button
            type="button"
            className="mantine-Button-root"
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--mantine-color-teal-7)',
              cursor: 'pointer',
              textAlign: 'left',
              fontSize: 12,
            }}
            onClick={() => setShowOthers((open) => !open)}
            data-testid={`${testIdPrefix}-toggle-other-orgs`}
          >
            {showOthers ? 'Hide' : 'Show'} prices from other organisations
          </button>
          {showOthers &&
            (otherPrices.length ? (
              otherPrices.map((option) => (
                <Group key={option.organizationId} justify="space-between">
                  <Text size="xs">
                    {organizationNames[option.organizationId] ?? option.organizationId}
                  </Text>
                  <Badge variant="light">
                    {option.currencyCode} {option.unitPrice.toLocaleString()}
                  </Badge>
                </Group>
              ))
            ) : (
              <Text size="xs" c="dimmed">
                No other organisations price this UOM.
              </Text>
            ))}
        </Stack>
      )}
    </Stack>
  );
}
