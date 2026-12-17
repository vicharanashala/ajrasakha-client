import { useRecoilValue } from 'recoil';
import {
  AlertCircle,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Haze,
  Info,
  RadioTower,
  Snowflake,
  Sun,
  Sunrise,
  Sunset,
  ThermometerSnowflake,
  ThermometerSun,
  Tornado,
  Umbrella,
  Wind,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import SampleDataNotice from '~/components/Chat/SampleDataNotice';
import {
  CARD_HOVER_CLASS,
  getPageEntranceStyle,
  getSlideInClass,
  usePageEntranceBase,
} from '~/components/Chat/landingEntrance';
import type { TranslationKeys } from '~/hooks';
import { useLocalize } from '~/hooks';
import {
  isMissingLocationError,
  isOutsideForecastArea,
  useWeatherForecast,
} from '~/hooks/useWeather';
import type { ForecastConditionCode, ForecastDay } from '~/hooks/useWeather';
import { cn } from '~/utils';
import store from '~/store';

/** Icon and label for each forecast condition. */
const CONDITIONS: Record<ForecastConditionCode, { Icon: LucideIcon; labelKey: TranslationKeys }> = {
  clear: { Icon: Sun, labelKey: 'com_ui_forecast_cond_clear' },
  partly_cloudy: { Icon: CloudSun, labelKey: 'com_ui_forecast_cond_partly_cloudy' },
  cloudy: { Icon: Cloud, labelKey: 'com_ui_forecast_cond_cloudy' },
  haze: { Icon: Haze, labelKey: 'com_ui_forecast_cond_haze' },
  fog: { Icon: CloudFog, labelKey: 'com_ui_forecast_cond_fog' },
  rain: { Icon: CloudRain, labelKey: 'com_ui_forecast_cond_rain' },
  thunderstorm: { Icon: CloudLightning, labelKey: 'com_ui_forecast_cond_thunderstorm' },
  duststorm: { Icon: Tornado, labelKey: 'com_ui_forecast_cond_duststorm' },
  snow: { Icon: Snowflake, labelKey: 'com_ui_forecast_cond_snow' },
  windy: { Icon: Wind, labelKey: 'com_ui_forecast_cond_windy' },
  hot: { Icon: ThermometerSun, labelKey: 'com_ui_forecast_cond_hot' },
  heat_wave: { Icon: ThermometerSun, labelKey: 'com_ui_forecast_cond_heat_wave' },
  cold_wave: { Icon: ThermometerSnowflake, labelKey: 'com_ui_forecast_cond_cold_wave' },
  unknown: { Icon: Cloud, labelKey: 'com_ui_forecast_cond_unknown' },
};

// Formats a temperature as "32°", or a dash when IMD sent none.
const formatTemp = (value: number | null) => (value === null ? '—' : `${Math.round(value)}°`);

// Formats a YYYY-MM-DD date in the app language, e.g. weekday "Fri" or "18 Dec". Falls back to
// Indian English for language codes the browser cannot use.
function formatDate(date: string | null, lang: string, options: Intl.DateTimeFormatOptions) {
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

// Forecast page opened from the landing screen's Forecast card: today's outlook from the
// nearest IMD station, then the following days with a temperature range bar for each.
export default function ForecastPage() {
  const localize = useLocalize();
  const lang = useRecoilValue(store.lang);
  const { data, isLoading, isError, error, refetch, isFetching } = useWeatherForecast();
  // Opening delay for the slide-ins, so they follow the page sliding in.
  const entranceBase = usePageEntranceBase();

  // Name for a day: "Today", "Tomorrow", then the weekday in the app language.
  const dayName = (day: ForecastDay) => {
    if (day.dayIndex === 0) {
      return localize('com_ui_forecast_today');
    }
    if (day.dayIndex === 1) {
      return localize('com_ui_forecast_tomorrow');
    }
    return formatDate(day.date, lang, { weekday: 'long' }) || day.day || '';
  };

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 pt-4" aria-hidden="true">
        <div className="h-48 animate-pulse rounded-3xl bg-surface-tertiary" />
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-surface-tertiary" />
        ))}
      </div>
    );
  }

  if (isError) {
    const messageKey: TranslationKeys = isMissingLocationError(error)
      ? 'com_ui_forecast_no_location'
      : isOutsideForecastArea(error)
        ? 'com_ui_forecast_outside'
        : 'com_ui_forecast_error';
    const canRetry = messageKey === 'com_ui_forecast_error';
    return (
      <StateMessage
        tone={canRetry ? 'error' : 'info'}
        text={localize(messageKey)}
        onRetry={canRetry ? () => refetch() : undefined}
        retryLabel={localize('com_ui_retry')}
      />
    );
  }

  const days = data?.forecast ?? [];
  if (days.length === 0) {
    return <StateMessage tone="info" text={localize('com_ui_forecast_empty')} />;
  }

  const [today, ...nextDays] = days;
  // Coldest and hottest values across all days, so each day's bar sits on one shared scale.
  const temps = days.flatMap((d) => [d.minTemperature, d.maxTemperature]).filter((t): t is number => t !== null);
  const scaleMin = Math.min(...temps);
  const scaleMax = Math.max(...temps);
  const scaleSpan = Math.max(scaleMax - scaleMin, 1);

  const warnings = data?.warnings ?? [];
  const partial = warnings.find((w) => w.startsWith('partial_forecast:'));
  const isFar = warnings.includes('far_station');
  const isStale = warnings.includes('stale_upstream') || warnings.includes('served_from_stale_cache');
  const TodayIcon = CONDITIONS[today.conditionCode].Icon;

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden', isFetching && 'opacity-80')}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-6">
        {/* Where the forecast comes from. */}
        <p
          style={getPageEntranceStyle(0, entranceBase)}
          className="animate-slideInLeft flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-secondary"
        >
          <RadioTower className="size-4 shrink-0 text-green-600 dark:text-green-400" aria-hidden="true" />
          {data?.stationName && data.stationDistanceKm !== null
            ? localize('com_ui_forecast_source_station', {
                0: data.stationName,
                1: String(data.stationDistanceKm),
              })
            : localize('com_ui_forecast_source')}
          {data?.issuedFor && (
            <span>· {localize('com_ui_forecast_issued', { 0: formatDate(data.issuedFor, lang, { day: 'numeric', month: 'short' }) })}</span>
          )}
        </p>

        {(isFar || isStale) && (
          <div
            role="status"
            style={getPageEntranceStyle(1, entranceBase)}
            className="animate-slideInRight flex gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">
            <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              {isFar && <p>{localize('com_ui_forecast_far_station')}</p>}
              {isStale && <p>{localize('com_ui_forecast_stale')}</p>}
            </div>
          </div>
        )}

        {/* Today. */}
        <div style={getPageEntranceStyle(1, entranceBase)} className="animate-slideInLeft relative">
        <section
          className={cn(CARD_HOVER_CLASS, "card-glaze flex flex-col gap-4 rounded-3xl border border-border-light bg-surface-chat p-5 shadow-[0_2px_6px_0_rgba(0,0,0,0.09)] dark:bg-surface-secondary sm:p-6")}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-text-secondary">
                {dayName(today)} · {formatDate(today.date, lang, { day: 'numeric', month: 'short' })}
              </p>
              <p className="mt-1 text-4xl font-bold text-text-primary sm:text-5xl">
                {formatTemp(today.maxTemperature)}
                <span className="ms-2 text-2xl font-semibold text-text-secondary sm:text-3xl">
                  {formatTemp(today.minTemperature)}
                </span>
              </p>
              <p className="mt-1 text-base font-semibold text-text-primary" title={today.weatherCondition ?? undefined}>
                {localize(CONDITIONS[today.conditionCode].labelKey)}
              </p>
            </div>
            <TodayIcon className="size-16 shrink-0 text-green-600 dark:text-green-400 sm:size-20" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            {today.rainPossible && <RainChip label={localize('com_ui_forecast_rain_possible')} />}
            {today.sunrise && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-tertiary px-3 py-1 text-text-primary">
                <Sunrise className="size-4" aria-hidden="true" />
                {localize('com_ui_forecast_sunrise', { 0: today.sunrise })}
              </span>
            )}
            {today.sunset && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-tertiary px-3 py-1 text-text-primary">
                <Sunset className="size-4" aria-hidden="true" />
                {localize('com_ui_forecast_sunset', { 0: today.sunset })}
              </span>
            )}
          </div>
        </section>
        {data?.isSample && <SampleDataNotice />}
        </div>

        {/* Following days. */}
        {nextDays.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2
              style={getPageEntranceStyle(2, entranceBase)}
              className="animate-slideInRight text-base font-semibold text-text-primary"
            >
              {localize('com_ui_forecast_next_days')}
            </h2>
            <ul className="flex flex-col gap-2 p-1">
              {nextDays.map((day, index) => {
                const { Icon, labelKey } = CONDITIONS[day.conditionCode];
                const low = day.minTemperature ?? day.maxTemperature;
                const high = day.maxTemperature ?? day.minTemperature;
                return (
                  <li
                    key={day.date ?? day.dayIndex}
                    style={getPageEntranceStyle(index + 3, entranceBase)}
                    className={cn(
                      getSlideInClass(index),
                      CARD_HOVER_CLASS,
                      'card-glaze grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-2xl border border-border-light bg-white/60 shadow-[0_1px_3px_0_rgba(0,0,0,0.05)] dark:bg-white/[0.04] p-3 sm:grid-cols-[8rem_minmax(0,1fr)_12rem] sm:p-4',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-text-primary">{dayName(day)}</p>
                      <p className="text-xs text-text-secondary">{formatDate(day.date, lang, { day: 'numeric', month: 'short' })}</p>
                    </div>
                    <div className="flex min-w-0 items-center gap-2 sm:order-none">
                      <Icon className="size-6 shrink-0 text-green-600 dark:text-green-400" aria-hidden="true" />
                      <span className="truncate text-sm text-text-primary" title={day.weatherCondition ?? undefined}>
                        {localize(labelKey)}
                      </span>
                      {day.rainPossible && (
                        <Umbrella
                          className="size-4 shrink-0 text-blue-600 dark:text-blue-400"
                          aria-label={localize('com_ui_forecast_rain_possible')}
                          role="img"
                        />
                      )}
                    </div>
                    {/* Low, range bar on the shared scale, high. */}
                    <div className="col-span-2 flex items-center gap-2 text-sm sm:col-span-1">
                      <span className="w-9 text-end text-text-secondary">{formatTemp(day.minTemperature)}</span>
                      <span className="relative h-1.5 flex-1 rounded-full bg-surface-tertiary" aria-hidden="true">
                        {low !== null && high !== null && (
                          <span
                            className="absolute inset-y-0 rounded-full bg-gradient-to-r from-sky-400 via-green-500 to-amber-500"
                            style={{
                              insetInlineStart: `${((low - scaleMin) / scaleSpan) * 100}%`,
                              width: `${Math.max(((high - low) / scaleSpan) * 100, 4)}%`,
                            }}
                          />
                        )}
                      </span>
                      <span className="w-9 font-semibold text-text-primary">{formatTemp(day.maxTemperature)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* What the forecast does and does not include. */}
        <div
          style={getPageEntranceStyle(nextDays.length + 3, entranceBase)}
          className="animate-slideInRight flex gap-2 text-xs text-text-secondary"
        >
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            {partial && (
              <p>{localize('com_ui_forecast_partial', { 0: String(data?.daysAvailable ?? days.length) })}</p>
            )}
            <p>{localize('com_ui_forecast_not_published')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// "Rain possible" chip with an umbrella icon, so it is not shown by colour alone.
function RainChip({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
      <Umbrella className="size-4" aria-hidden="true" />
      {label}
    </span>
  );
}

// Empty, error or info message, with an optional retry button.
function StateMessage({
  tone,
  text,
  onRetry,
  retryLabel,
}: {
  tone: 'info' | 'error';
  text: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="mx-auto mt-8 flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-border-medium px-4 py-10 text-center text-sm text-text-secondary"
    >
      {tone === 'error' ? (
        <AlertCircle className="size-6 text-red-600 dark:text-red-400" aria-hidden="true" />
      ) : (
        <CloudSun className="size-6 text-text-secondary" aria-hidden="true" />
      )}
      <p>{text}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center rounded-xl bg-green-600 px-4 font-semibold text-white hover:bg-green-700"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}
