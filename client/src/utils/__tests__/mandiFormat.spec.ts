import type { MandiPrice } from '~/hooks/useMandi';
import { findLatestPrice } from '../mandiFormat';

// Builds a mandi price row; only the crop and price matter here.
const price = (crop: string, modal: number | null = 2000): MandiPrice => ({
  product_id: crop,
  crop,
  variety: null,
  grade: null,
  unit: 'Rs/quintal',
  modal,
  max: null,
  min: null,
  price_date: null,
  age_days: null,
  stale: false,
});

describe('findLatestPrice', () => {
  const row = (crop: string, price_date: string | null, modal: number | null = 100) => ({
    ...price(crop),
    price_date,
    modal,
  });

  it('picks the most recently dated price, whatever the order', () => {
    const rows = [
      row('paddy', '2026-12-10'),
      row('onion', '2026-12-21'),
      row('rice', '2026-12-18'),
    ];
    expect(findLatestPrice(rows)).toBe(rows[1]);
  });

  it('skips rows without a price', () => {
    const rows = [row('apple', '2026-12-22', null), row('onion', '2026-12-21')];
    expect(findLatestPrice(rows)).toBe(rows[1]);
  });

  it('returns null when nothing has a price', () => {
    expect(findLatestPrice([])).toBeNull();
    expect(findLatestPrice([row('apple', '2026-12-22', null)])).toBeNull();
  });
});
