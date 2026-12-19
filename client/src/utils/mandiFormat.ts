import type { MandiPrice } from '~/hooks/useMandi';

// Capitalises each word, since the Mandi API sends names in lower case ("pune apmc").
export const toTitleCase = (text: string) =>
  text.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());

// Formats a price in Indian digit grouping, e.g. 13,800. Shows a dash when there is no price.
export const formatPrice = (value: number | null) =>
  value === null ? '—' : `₹${value.toLocaleString('en-IN')}`;

// Turns "Rs/quintal" into "quintal" for "₹4,200 / quintal"; other units are shown as sent.
export const toUnitLabel = (unit: string) => unit.replace(/^Rs\s*\/\s*/i, '');

// Splits the profile's crop field, which may hold several crops ("wheat, rice"), into names.
export function parseCrops(value: string | null | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((crop) => crop.trim())
    .filter(Boolean);
}

/** The farmer's crop to show, with its price at the mandi or null when the mandi does not trade it. */
export interface CropPriceMatch {
  crop: string;
  price: MandiPrice | null;
}

// True when a mandi crop name is the farmer's crop, either exactly or as one of its words
// ("wheat" matches "wheat" and "wheat (dara)"), ignoring case.
function isSameCrop(mandiCrop: string, crop: string): boolean {
  const mandiName = mandiCrop.trim().toLowerCase();
  const name = crop.trim().toLowerCase();
  return mandiName === name || mandiName.split(/[^\p{L}\p{N}]+/u).includes(name);
}

// Finds the first of the farmer's crops traded at the mandi, preferring a row with a price.
// When none is traded there, returns the first crop with no price. Null when there are no crops.
export function findCropPrice(prices: MandiPrice[], crops: string[]): CropPriceMatch | null {
  if (crops.length === 0) {
    return null;
  }
  for (const crop of crops) {
    const matches = prices.filter((price) => isSameCrop(price.crop, crop));
    if (matches.length > 0) {
      return { crop, price: matches.find((price) => price.modal !== null) ?? matches[0] };
    }
  }
  return { crop: crops[0], price: null };
}
