import type { MandiPrice } from '~/hooks/useMandi';

// Capitalises each word, since the Mandi API sends names in lower case ("pune apmc").
export const toTitleCase = (text: string) =>
  text.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());

// Formats a price in Indian digit grouping, e.g. 13,800. Shows a dash when there is no price.
export const formatPrice = (value: number | null) =>
  value === null ? '—' : `₹${value.toLocaleString('en-IN')}`;

// Turns "Rs/quintal" into "quintal" for "₹4,200 / quintal"; other units are shown as sent.
export const toUnitLabel = (unit: string) => unit.replace(/^Rs\s*\/\s*/i, '');

// The price with the most recent date, skipping rows with no price. Null when none has one.
export function findLatestPrice(prices: MandiPrice[]): MandiPrice | null {
  let latest: MandiPrice | null = null;
  for (const price of prices) {
    if (price.modal !== null && (!latest || (price.price_date ?? '') > (latest.price_date ?? ''))) {
      latest = price;
    }
  }
  return latest;
}
