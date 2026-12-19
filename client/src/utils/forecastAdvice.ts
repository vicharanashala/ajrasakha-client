import type { ForecastDay } from '~/hooks/useWeather';

// Formats a YYYY-MM-DD date in the app language, e.g. weekday "Fri" or "18 Dec". Falls back to
// Indian English for language codes the browser cannot use.
export function formatForecastDate(
  date: string | null,
  lang: string,
  options: Intl.DateTimeFormatOptions,
) {
  if (!date) {
    return '';
  }
  const value = new Date(`${date}T00:00:00`);
  try {
    return new Intl.DateTimeFormat(lang, options).format(value);
  } catch {
    return new Intl.DateTimeFormat('en-IN', options).format(value);
  }
}

// Forecast conditions that mean rain is expected that day.
const RAIN_CODES = new Set<ForecastDay['conditionCode']>(['rain', 'thunderstorm']);
// Conditions under which spraying is not advised even on a dry day.
const NO_SPRAY_CODES = new Set<ForecastDay['conditionCode']>(['windy', 'duststorm']);
// Fewest dry days in a row, counting today, before a dry spell is mentioned.
export const MIN_DRY_DAYS = 2;
// Highest current wind speed (km/h) at which spraying is still advised. To be confirmed by
// agronomists.
export const MAX_SPRAY_WIND_KMH = 15;

// True when the forecast expects rain on that day.
export const isRainDay = (day: ForecastDay) =>
  day.rainPossible || RAIN_CODES.has(day.conditionCode);

// Forecast days in order from today, leaving out days the forecast did not number.
function orderDays(forecast: ForecastDay[]): ForecastDay[] {
  return forecast
    .filter((day): day is ForecastDay & { dayIndex: number } => day.dayIndex !== null)
    .sort((a, b) => a.dayIndex - b.dayIndex);
}

// First day in the forecast with rain expected, or null when none is.
export function getNextRainDay(forecast: ForecastDay[]): ForecastDay | null {
  return orderDays(forecast).find(isRainDay) ?? null;
}

/** A short piece of advice for the farmer worked out from the forecast. */
export type FarmTip =
  | { kind: 'rain_soon'; day: ForecastDay }
  | {
      kind: 'dry';
      /** Last day of the dry spell. */
      lastDryDay: ForecastDay;
      /** Number of dry days in a row from today. */
      dryDays: number;
      /** True when the dry spell runs to the end of the forecast, so its real end is unknown. */
      untilForecastEnd: boolean;
      /** True when today is also calm enough to spray. */
      canSpray: boolean;
    };

// Works out the tip for the landing page: rain today or tomorrow, else a dry spell of at least
// MIN_DRY_DAYS days. Returns null when the forecast does not start today or neither applies.
export function getFarmTip(forecast: ForecastDay[], windSpeedKmh: number | null): FarmTip | null {
  const days = orderDays(forecast);
  if (days[0]?.dayIndex !== 0) {
    return null;
  }

  const rainSoon = days.find((day) => (day.dayIndex ?? 0) <= 1 && isRainDay(day));
  if (rainSoon) {
    return { kind: 'rain_soon', day: rainSoon };
  }

  // Counts dry days from today, stopping at rain or at a gap in the forecast.
  let dryDays = 0;
  while (dryDays < days.length && days[dryDays].dayIndex === dryDays && !isRainDay(days[dryDays])) {
    dryDays += 1;
  }
  if (dryDays < MIN_DRY_DAYS) {
    return null;
  }

  const today = days[0];
  return {
    kind: 'dry',
    lastDryDay: days[dryDays - 1],
    dryDays,
    untilForecastEnd: dryDays === days.length,
    canSpray:
      windSpeedKmh !== null &&
      windSpeedKmh <= MAX_SPRAY_WIND_KMH &&
      !NO_SPRAY_CODES.has(today.conditionCode),
  };
}
