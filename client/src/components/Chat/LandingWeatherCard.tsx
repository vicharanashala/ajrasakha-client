import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useRecoilValue } from 'recoil';
import {
  Clock,
  Cloud,
  CloudLightning,
  CloudOff,
  CloudRain,
  Droplets,
  MapPin,
  RadioTower,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import type { IFarmerProfile } from 'librechat-data-provider';
import { isMissingLocationError, useWeather } from '~/hooks/useWeather';
import type { Weather } from '~/hooks/useWeather';
import { useAuthContext, useLocalize } from '~/hooks';
import type { TranslationKeys } from '~/hooks';
import { cn } from '~/utils';
import store from '~/store';
import SampleDataNotice from './SampleDataNotice';
import { AnimatedTemperature, RefreshProgressBar, ShakeOnMount, Shimmer } from './WeatherStatus';

/** Shown in place of a reading the station did not report. */
const MISSING_READING = '--';

/** Weather looks the card can animate. */
export type WeatherCondition = 'hot' | 'sunny' | 'cloudy' | 'rainy' | 'stormy';

/** Main icon and its colour and motion for each look. */
const CONDITION_ICONS: Record<
  WeatherCondition,
  { icon: React.ComponentType<{ className?: string }>; className: string }
> = {
  hot: { icon: Sun, className: 'text-orange-500 dark:text-orange-400 animate-weatherSpin' },
  sunny: { icon: Sun, className: 'text-amber-500 dark:text-amber-400 animate-weatherSpin' },
  cloudy: { icon: Cloud, className: 'text-slate-400 dark:text-slate-300 animate-weatherFloat' },
  rainy: { icon: CloudRain, className: 'text-sky-500 dark:text-sky-400 animate-weatherFloat' },
  stormy: {
    icon: CloudLightning,
    className: 'text-violet-500 dark:text-violet-400 animate-weatherFloat',
  },
};

/** Horizontal position (percent) and start delay (seconds) of each falling rain streak. */
const RAIN_DROPS = [
  { left: 8, delay: 0 },
  { left: 18, delay: 0.5 },
  { left: 29, delay: 0.2 },
  { left: 41, delay: 0.8 },
  { left: 52, delay: 0.35 },
  { left: 63, delay: 0.65 },
  { left: 74, delay: 0.1 },
  { left: 85, delay: 0.9 },
  { left: 94, delay: 0.45 },
];

/**
 * Temperature checkpoints (°C). They always set the tint, and they pick the animation when the
 * condition label is clear, sunny or not recognised:
 *   below COLD_BELOW_C            -> cold: drifting clouds, blue tint
 *   COLD_BELOW_C to HOT_ABOVE_C   -> mild: soft sun glow, green tint
 *   above HOT_ABOVE_C             -> hot: stronger orange sun glow, orange tint
 */
const COLD_BELOW_C = 15;
const HOT_ABOVE_C = 30;

/** Animation and tint for one temperature band. */
interface TemperatureBand {
  condition: WeatherCondition;
  tint: string;
}

/** What each temperature band looks like. */
const TEMPERATURE_BANDS: Record<'cold' | 'mild' | 'hot', TemperatureBand> = {
  cold: { condition: 'cloudy', tint: 'from-sky-500/15 to-transparent' },
  mild: { condition: 'sunny', tint: 'from-green-500/10 to-transparent' },
  hot: { condition: 'hot', tint: 'from-orange-500/20 to-transparent' },
};

/** Finds the band for a temperature using the checkpoints above. */
function getTemperatureBand(temperature: number): TemperatureBand {
  if (temperature < COLD_BELOW_C) {
    return TEMPERATURE_BANDS.cold;
  }
  if (temperature > HOT_ABOVE_C) {
    return TEMPERATURE_BANDS.hot;
  }
  return TEMPERATURE_BANDS.mild;
}

/** Condition words from the weather service mapped to a look, most specific first, so
 *  "Thundery rain" reads as a storm. Clear and sunny are left out on purpose: those fall
 *  back to the temperature band, so a clear hot day gets the hot look. */
const CONDITION_KEYWORDS: Array<{ keywords: string[]; condition: WeatherCondition }> = [
  { keywords: ['thunder', 'storm', 'lightning'], condition: 'stormy' },
  { keywords: ['rain', 'drizzle', 'shower'], condition: 'rainy' },
  { keywords: ['cloud', 'overcast', 'fog', 'mist', 'haze', 'smoke', 'dust'], condition: 'cloudy' },
];

/** Picks the look for the reading: the condition label first, then the temperature band. */
function resolveCondition(label: string, band: TemperatureBand): WeatherCondition {
  const normalized = label.toLowerCase();
  const match = CONDITION_KEYWORDS.find(({ keywords }) =>
    keywords.some((keyword) => normalized.includes(keyword)),
  );
  return match?.condition ?? band.condition;
}

/** Condition labels the weather service sends, mapped to translation keys. Matching ignores
 *  case. A label not listed here is shown exactly as the service sent it. */
const CONDITION_LABEL_KEYS: Record<string, TranslationKeys> = {
  clear: 'com_ui_weather_condition_clear',
  sunny: 'com_ui_weather_condition_sunny',
  'partly cloudy': 'com_ui_weather_condition_partly_cloudy',
  cloudy: 'com_ui_weather_condition_cloudy',
  overcast: 'com_ui_weather_condition_overcast',
  mist: 'com_ui_weather_condition_mist',
  fog: 'com_ui_weather_condition_fog',
  haze: 'com_ui_weather_condition_haze',
  drizzle: 'com_ui_weather_condition_drizzle',
  'light rain': 'com_ui_weather_condition_light_rain',
  rain: 'com_ui_weather_condition_rain',
  'heavy rain': 'com_ui_weather_condition_heavy_rain',
  thunderstorm: 'com_ui_weather_condition_thunderstorm',
};

/** Shortest time the refresh icon spins after a tap, so a fast reply still reads as a refresh. */
const MIN_REFRESH_SPIN_MS = 700;
/** How long the refresh button rests after a tap-driven refresh, so repeated taps cannot flood
 *  the weather service. */
const REFRESH_COOLDOWN_MS = 10000;
/** How often relative labels such as "2 minutes ago" are recalculated. */
const RELATIVE_TIME_TICK_MS = 30000;

// Resolves after the given number of milliseconds.
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Rounds a Celsius temperature for display, e.g. 32.5 becomes 33°C.
const formatTemperature = (value: number) => `${Math.round(value)}°C`;

// Rounds a reading and drops trailing zeros, e.g. 12.40 becomes 12.4.
const formatNumber = (value: number, decimals = 0) => String(Number(value.toFixed(decimals)));

// Formats when the weather was last fetched, e.g. 10:30 AM.
const formatUpdatedTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// Drops the station id the service appends, e.g. "Kotakpura tehsil (Annam AWS: #67)" becomes
// "Kotakpura tehsil". The full name is still shown on hover.
const getStationDisplayName = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name;

// Builds a relative time formatter for the app language. Some app language codes, such as
// as2-IN, are not valid locale tags, so it falls back to the base language and then English.
function getRelativeTimeFormat(lang: string) {
  const candidates = [lang, lang.split('-')[0].replace(/\d+$/, ''), 'en'];
  for (const candidate of candidates) {
    try {
      return new Intl.RelativeTimeFormat(candidate, { numeric: 'auto', style: 'long' });
    } catch {
      // Not a valid locale tag, the next candidate is tried.
    }
  }
  return new Intl.RelativeTimeFormat('en');
}

// Describes how long ago a timestamp was, e.g. "2 minutes ago", or null when under a minute.
function formatTimeAgo(timestamp: number, now: number, formatter: Intl.RelativeTimeFormat) {
  const minutes = Math.floor((now - timestamp) / 60000);
  if (minutes < 1) {
    return null;
  }
  if (minutes < 60) {
    return formatter.format(-minutes, 'minute');
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return formatter.format(-hours, 'hour');
  }
  return formatter.format(-Math.floor(hours / 24), 'day');
}

// Current time that updates on an interval, so relative labels stay accurate while the page is open.
function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

// Decorative animated background for the current look, drawn behind the card content.
function WeatherBackdrop({ condition }: { condition: WeatherCondition }) {
  const isSunny = condition === 'sunny' || condition === 'hot';
  const hasRain = condition === 'rainy' || condition === 'stormy';
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {condition === 'sunny' && (
        <div className="animate-weatherGlow absolute -left-10 -top-10 size-40 rounded-full bg-amber-400/25 blur-2xl" />
      )}
      {condition === 'hot' && (
        <div
          className="animate-weatherGlow absolute -left-12 -top-12 size-52 rounded-full bg-orange-500/30 blur-2xl"
          style={{ animationDuration: '2.5s' }}
        />
      )}
      {!isSunny && (
        <>
          <div className="animate-weatherDrift absolute inset-x-0 top-2">
            <Cloud className="size-16 fill-current text-slate-400/15 dark:text-slate-300/10" />
          </div>
          <div
            className="animate-weatherDrift absolute inset-x-0 bottom-3"
            style={{ animationDelay: '-11s', animationDuration: '30s' }}
          >
            <Cloud className="size-10 fill-current text-slate-400/15 dark:text-slate-300/10" />
          </div>
        </>
      )}
      {hasRain &&
        RAIN_DROPS.map((drop) => (
          <span
            key={drop.left}
            className="animate-weatherRain absolute top-0 h-4 w-px rounded-full bg-sky-500/40 dark:bg-sky-300/40"
            style={{ left: `${drop.left}%`, animationDelay: `${drop.delay}s` }}
          />
        ))}
      {condition === 'stormy' && (
        <div className="animate-weatherFlash absolute inset-0 bg-white/20 dark:bg-white/10" />
      )}
    </div>
  );
}

// Muted "Refreshed 2 minutes ago" note. It shares a grid cell with the location label and the
// two cross-fade, so the note never overlaps the readings below and nothing shifts. It
// recalculates every half minute and is not a live region, so screen readers are not interrupted.
function RefreshedAgo({ updatedAt, visible }: { updatedAt: number; visible: boolean }) {
  const localize = useLocalize();
  const lang = useRecoilValue(store.lang);
  const relativeTimeFormat = useMemo(() => getRelativeTimeFormat(lang), [lang]);
  const now = useNow(RELATIVE_TIME_TICK_MS);
  const refreshedAgo = formatTimeAgo(updatedAt, now, relativeTimeFormat);
  return (
    <span
      aria-hidden={!visible}
      className={cn(
        'col-start-1 row-start-1 self-center justify-self-end truncate text-xs text-text-tertiary transition-opacity duration-300 motion-reduce:transition-none',
        visible ? 'opacity-100' : 'invisible opacity-0',
      )}
    >
      {refreshedAgo
        ? localize('com_ui_weather_refreshed', { 0: refreshedAgo })
        : localize('com_ui_weather_refreshed_just_now')}
    </span>
  );
}

// One detail row on the right side: icon, label and value.
function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <Icon className="size-4 shrink-0 text-green-600 dark:text-green-400" aria-hidden="true" />
      <dt className="text-text-secondary">{label}</dt>
      <dd className="ms-auto ps-3 font-semibold tabular-nums text-text-primary">{value}</dd>
    </div>
  );
}

// Small muted line with an icon, used for the update time and the station source.
function FooterLine({
  icon: Icon,
  children,
  title,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: ReactNode;
  title?: string;
}) {
  return (
    <p title={title} className="flex min-w-0 items-start gap-1.5">
      <Icon
        className="mt-px size-3.5 shrink-0 text-green-600 dark:text-green-400"
        aria-hidden="true"
      />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

// Placeholder with the same two-sided shape as the loaded card, so nothing jumps when data arrives.
function WeatherCardSkeleton({ label }: { label: string }) {
  return (
    <div className="flex items-stretch gap-4 sm:gap-6" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div className="flex flex-1 items-center gap-3">
        <Shimmer className="size-10 rounded-full sm:size-12" />
        <Shimmer className="h-10 w-24 rounded-lg" />
      </div>
      <div className="w-px shrink-0 bg-border-light" aria-hidden="true" />
      <div className="flex w-32 flex-col justify-center gap-2.5 sm:w-40">
        <Shimmer className="h-4 rounded" />
        <Shimmer className="h-4 rounded" />
        <Shimmer className="h-4 rounded" />
        <Shimmer className="h-4 rounded" />
      </div>
    </div>
  );
}

type WeatherCardErrorProps = {
  message: string;
  retryLabel: string;
  isRetrying: boolean;
  // Left out when retrying cannot help, such as when the farmer has no saved location.
  onRetry?: () => void;
};

// Inline error with an optional retry action. Shakes once when it appears.
function WeatherCardError({ message, retryLabel, isRetrying, onRetry }: WeatherCardErrorProps) {
  return (
    <ShakeOnMount
      role="alert"
      className="bg-surface-tertiary/60 flex flex-col items-center gap-3 rounded-xl px-4 py-4 text-center sm:flex-row sm:text-start"
    >
      <CloudOff className="size-6 shrink-0 text-text-secondary" aria-hidden="true" />
      <p className="flex-1 text-sm text-text-secondary">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
          className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-border-medium px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-primary disabled:opacity-60 motion-reduce:transition-none"
        >
          <RefreshCw
            className={cn('size-4', isRetrying && 'animate-spin motion-reduce:animate-none')}
            aria-hidden="true"
          />
          {retryLabel}
        </button>
      )}
    </ShakeOnMount>
  );
}

type WeatherCardBodyProps = {
  weather: Weather;
  condition: WeatherCondition;
  updatedAt: number;
  isRefreshing: boolean;
};

// Loaded state: temperature and condition on the left, readings on the right, then when and
// where the reading came from. Values dim slightly while a refresh is in flight.
function WeatherCardBody({ weather, condition, updatedAt, isRefreshing }: WeatherCardBodyProps) {
  const localize = useLocalize();
  const { icon: ConditionIcon, className: conditionIconClass } = CONDITION_ICONS[condition];
  const conditionKey = CONDITION_LABEL_KEYS[weather.weatherCondition.trim().toLowerCase()];
  const conditionLabel = conditionKey ? localize(conditionKey) : weather.weatherCondition;
  const stationName = weather.stationName ? getStationDisplayName(weather.stationName) : null;

  return (
    <div
      className={cn(
        'relative flex flex-col gap-4 transition-opacity duration-300 motion-reduce:transition-none',
        isRefreshing && 'opacity-60',
      )}
      aria-busy={isRefreshing}
    >
      <div className="flex items-stretch gap-4 sm:gap-6">
        {/* Left side: temperature and condition. */}
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
          <div className="flex items-center gap-3">
            <ConditionIcon
              className={cn('size-10 shrink-0 sm:size-12', conditionIconClass)}
              aria-hidden="true"
            />
            <p className="text-3xl font-bold leading-none text-text-primary sm:text-4xl">
              <span aria-hidden="true">
                <AnimatedTemperature value={weather.liveTemperature} suffix="°C" animateOnMount />
              </span>
              <span className="sr-only">{formatTemperature(weather.liveTemperature)}</span>
            </p>
          </div>
          {conditionLabel && (
            <p className="truncate text-sm font-medium text-text-secondary">{conditionLabel}</p>
          )}
        </div>

        <div className="w-px shrink-0 bg-border-light" aria-hidden="true" />

        {/* Right side: feels like, humidity, rainfall and wind. */}
        <dl className="flex shrink-0 flex-col justify-center gap-2 sm:gap-2.5">
          <DetailRow
            icon={Thermometer}
            label={localize('com_ui_landing_weather_feels_like')}
            value={
              weather.feelsLikeTemperature === null
                ? MISSING_READING
                : formatTemperature(weather.feelsLikeTemperature)
            }
          />
          <DetailRow
            icon={Droplets}
            label={localize('com_ui_weather_humidity')}
            value={
              weather.humidity === null ? MISSING_READING : `${formatNumber(weather.humidity)}%`
            }
          />
          <DetailRow
            icon={CloudRain}
            label={localize('com_ui_weather_rainfall')}
            value={
              weather.rainfall === null
                ? MISSING_READING
                : localize('com_ui_weather_rainfall_value', {
                    0: formatNumber(weather.rainfall, 1),
                  })
            }
          />
          <DetailRow
            icon={Wind}
            label={localize('com_ui_weather_wind')}
            value={
              weather.windSpeed === null
                ? MISSING_READING
                : localize('com_ui_weather_wind_value', { 0: formatNumber(weather.windSpeed, 1) })
            }
          />
        </dl>
      </div>

      {/* When and where the reading came from. */}
      {updatedAt > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-border-light pt-3 text-xs text-text-tertiary sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <FooterLine icon={Clock}>
            {/* Keyed on the fetch time so the label flashes softly whenever fresh data lands. */}
            <motion.span
              key={updatedAt}
              initial={{ opacity: 0.3 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              aria-live="polite"
            >
              {/* The station's own reading time is more accurate than the fetch time. */}
              {localize('com_ui_weather_updated', {
                0: weather.recordedAt ?? formatUpdatedTime(updatedAt),
              })}
            </motion.span>
          </FooterLine>
          {stationName && weather.stationName && (
            <FooterLine icon={RadioTower} title={weather.stationName}>
              {weather.stationDistanceKm === null
                ? stationName
                : localize('com_ui_weather_station', {
                    0: stationName,
                    1: formatNumber(weather.stationDistanceKm, 1),
                  })}
            </FooterLine>
          )}
        </div>
      )}
    </div>
  );
}

/** Today's weather for the farmer's saved location, at the top of the landing screen. The
 *  temperature sits on the left and the readings on the right. The background animates to
 *  match the condition and is tinted by the temperature band. */
export default function LandingWeatherCard({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  const localize = useLocalize();
  const { user, isAuthenticated } = useAuthContext();
  const profile = user?.farmerProfile as IFarmerProfile | undefined;
  const {
    data: weather,
    isLoading,
    isError,
    error,
    isRefetching,
    dataUpdatedAt,
    refetch,
  } = useWeather(isAuthenticated);
  const isLocationMissing = isMissingLocationError(error);
  // True from a refresh tap until the new reading is in and the minimum spin has played.
  const [isManualRefresh, setIsManualRefresh] = useState(false);
  // Covers taps on the refresh button and background refetches such as after a location change.
  const isRefreshing = !!weather && (isManualRefresh || isRefetching);
  // When the rest after a tap-driven refresh ends, as a timestamp. Zero when the button is not resting.
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const isCoolingDown = cooldownUntil > 0;

  // Ends the rest when its time is up. Derived from the stored end time, so if this effect runs
  // again (hot reload, strict mode) the timer is rescheduled and the button never stays disabled.
  useEffect(() => {
    if (!cooldownUntil) {
      return;
    }
    const remaining = cooldownUntil - Date.now();
    if (remaining <= 0) {
      setCooldownUntil(0);
      return;
    }
    const timer = window.setTimeout(() => setCooldownUntil(0), remaining);
    return () => window.clearTimeout(timer);
  }, [cooldownUntil]);

  // Fetches fresh weather on demand, then rests the button for a few seconds.
  // Ignores taps while a refresh is running or the button is resting.
  const handleRefresh = async () => {
    if (isRefreshing || isCoolingDown) {
      return;
    }
    setIsManualRefresh(true);
    try {
      await Promise.all([refetch(), wait(MIN_REFRESH_SPIN_MS)]);
    } finally {
      setIsManualRefresh(false);
      setCooldownUntil(Date.now() + REFRESH_COOLDOWN_MS);
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  const band = weather ? getTemperatureBand(weather.liveTemperature) : null;
  const condition = weather && band ? resolveCondition(weather.weatherCondition, band) : null;
  const locationLabel = [profile?.district, profile?.state].filter(Boolean).join(', ');
  // The "Refreshed" note replaces the location while the refresh button is busy or resting.
  const isNoteVisible = !!weather && (isRefreshing || isCoolingDown);

  return (
    // The wrapper slides in and holds the sample data badge, which floats over the card's
    // corner; the card itself clips anything outside its edges.
    <div style={style} className={cn('animate-slideInLeft relative w-full', className)}>
    <section
      aria-label={localize('com_ui_weather_today')}
      className={cn(
        'card-glaze relative isolate flex w-full flex-col gap-3 overflow-hidden rounded-2xl border border-border-light p-4 sm:gap-4 sm:p-6',
        'bg-surface-chat shadow-[0_2px_6px_0_rgba(0,0,0,0.09)] dark:bg-surface-secondary dark:shadow-[0_2px_8px_0_rgba(0,0,0,0.45)]',
      )}
    >
      <div
        className={cn(
          'pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br transition-colors duration-700',
          band?.tint ?? 'from-transparent to-transparent',
        )}
        aria-hidden="true"
      />
      {condition && <WeatherBackdrop condition={condition} />}
      <RefreshProgressBar active={isRefreshing} />

      {/* Header: title on the left, location and refresh on the right. */}
      <div className="relative flex items-center justify-between gap-3">
        <h2 className="text-sm text-text-secondary">{localize('com_ui_weather_today')}</h2>
        <div className="flex min-w-0 items-center gap-1">
          {/* Location and the "Refreshed" note share one cell and cross-fade: the note shows
              while the refresh button rests, the location the rest of the time. */}
          <div className="grid min-w-0 grid-cols-1">
            {locationLabel && (
              <p
                aria-hidden={isNoteVisible}
                className={cn(
                  'col-start-1 row-start-1 flex min-w-0 items-center gap-1 justify-self-end text-xs capitalize text-text-secondary transition-opacity duration-300 motion-reduce:transition-none',
                  isNoteVisible && 'invisible opacity-0',
                )}
              >
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{locationLabel}</span>
              </p>
            )}
            {weather && dataUpdatedAt > 0 && (
              <RefreshedAgo updatedAt={dataUpdatedAt} visible={isNoteVisible} />
            )}
          </div>
          {weather && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing || isCoolingDown}
              aria-label={localize('com_ui_weather_refresh')}
              title={localize('com_ui_weather_refresh')}
              className="-my-2 -mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-primary disabled:cursor-default disabled:hover:bg-transparent motion-reduce:transition-none"
            >
              <RefreshCw
                className={cn(
                  'size-4 transition-[color,opacity] duration-300',
                  isCoolingDown && !isRefreshing && 'opacity-40',
                  isRefreshing &&
                    'animate-spin text-green-600 motion-reduce:animate-none dark:text-green-400',
                )}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>

      {isLoading && !weather && <WeatherCardSkeleton label={localize('com_ui_weather_loading')} />}
      {isError && !weather && (
        <WeatherCardError
          message={localize(
            isLocationMissing ? 'com_ui_weather_no_location' : 'com_ui_weather_error',
          )}
          retryLabel={localize('com_ui_retry')}
          isRetrying={isRefetching}
          onRetry={isLocationMissing ? undefined : () => refetch()}
        />
      )}
      {weather && condition && (
        <WeatherCardBody
          weather={weather}
          condition={condition}
          updatedAt={dataUpdatedAt}
          isRefreshing={isRefreshing}
        />
      )}
    </section>
    {weather?.isSample && <SampleDataNotice />}
    </div>
  );
}
