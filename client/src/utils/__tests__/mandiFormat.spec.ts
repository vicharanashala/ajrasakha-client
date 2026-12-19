import type { MandiPrice } from '~/hooks/useMandi';
import { findCropPrice, parseCrops } from '../mandiFormat';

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

describe('parseCrops', () => {
  it('splits and trims the profile crop field', () => {
    expect(parseCrops(' wheat, rice ,')).toEqual(['wheat', 'rice']);
    expect(parseCrops(undefined)).toEqual([]);
  });
});

describe('findCropPrice', () => {
  it('matches the crop ignoring case and prefers a row with a price', () => {
    const rows = [price('Onion'), price('wheat', null), price('Wheat (Dara)', 2275)];
    expect(findCropPrice(rows, ['WHEAT'])).toEqual({ crop: 'WHEAT', price: rows[2] });
  });

  it('uses the next crop when the first is not traded', () => {
    const rows = [price('rice')];
    expect(findCropPrice(rows, ['wheat', 'rice'])?.price).toBe(rows[0]);
  });

  it('does not match a crop hidden inside another word', () => {
    expect(findCropPrice([price('licorice')], ['rice'])).toEqual({ crop: 'rice', price: null });
  });

  it('returns null when the farmer has no crop', () => {
    expect(findCropPrice([price('rice')], [])).toBeNull();
  });
});
