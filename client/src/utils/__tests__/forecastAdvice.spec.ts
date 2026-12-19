import type { ForecastDay } from '~/hooks/useWeather';
import { getFarmTip, getNextRainDay } from '../forecastAdvice';

// Builds a forecast day; only the fields the advice reads matter.
const day = (dayIndex: number, rain = false, conditionCode: ForecastDay['conditionCode'] = 'clear'): ForecastDay => ({
  date: `2026-12-${19 + dayIndex}`,
  day: null,
  dayIndex,
  minTemperature: 10,
  maxTemperature: 24,
  weatherCondition: null,
  conditionCode,
  rainPossible: rain,
  sunrise: null,
  sunset: null,
});

describe('getNextRainDay', () => {
  it('finds the first rainy day in order', () => {
    expect(getNextRainDay([day(3, true), day(0), day(2, true)])?.dayIndex).toBe(2);
  });

  it('counts a thunderstorm as rain', () => {
    expect(getNextRainDay([day(0), day(1, false, 'thunderstorm')])?.dayIndex).toBe(1);
  });

  it('returns null when no rain is expected', () => {
    expect(getNextRainDay([day(0), day(1)])).toBeNull();
  });
});

describe('getFarmTip', () => {
  it('warns when rain is expected tomorrow', () => {
    expect(getFarmTip([day(0), day(1, true), day(2)], 5)).toMatchObject({
      kind: 'rain_soon',
      day: { dayIndex: 1 },
    });
  });

  it('reports a dry spell that ends before rain, with spraying advice on a calm day', () => {
    expect(getFarmTip([day(0), day(1), day(2), day(3, true)], 12)).toMatchObject({
      kind: 'dry',
      dryDays: 3,
      lastDryDay: { dayIndex: 2 },
      untilForecastEnd: false,
      canSpray: true,
    });
  });

  it('leaves out spraying advice when it is windy or the wind is unknown', () => {
    expect(getFarmTip([day(0), day(1)], 20)).toMatchObject({ canSpray: false });
    expect(getFarmTip([day(0, false, 'windy'), day(1)], 5)).toMatchObject({ canSpray: false });
    expect(getFarmTip([day(0), day(1)], null)).toMatchObject({ canSpray: false });
  });

  it('marks a dry spell that runs to the end of the forecast', () => {
    expect(getFarmTip([day(0), day(1), day(2)], 5)).toMatchObject({ untilForecastEnd: true });
  });

  it('gives no tip for a single dry day, a missing today or an empty forecast', () => {
    expect(getFarmTip([day(0), day(2, true)], 5)).toBeNull();
    expect(getFarmTip([day(1), day(2)], 5)).toBeNull();
    expect(getFarmTip([], 5)).toBeNull();
  });
});
