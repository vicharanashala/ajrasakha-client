import { Cloud, CloudLightning, CloudRain, Droplets, Sun, Thermometer } from 'lucide-react';
import type { TranslationKeys } from '~/hooks';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

/** Shown in place of any weather value until a weather data source is connected. */
const PLACEHOLDER = '—';

/** Weather conditions the card can animate. */
export type WeatherCondition = 'sunny' | 'cloudy' | 'rainy' | 'stormy';

/** Main icon and its colour for each condition. */
const CONDITION_ICONS: Record<
  WeatherCondition,
  { icon: React.ComponentType<{ className?: string }>; className: string }
> = {
  sunny: { icon: Sun, className: 'text-amber-500 dark:text-amber-400 animate-weatherSpin' },
  cloudy: { icon: Cloud, className: 'text-slate-400 dark:text-slate-300 animate-weatherFloat' },
  rainy: { icon: CloudRain, className: 'text-sky-500 dark:text-sky-400 animate-weatherFloat' },
  stormy: {
    icon: CloudLightning,
    className: 'text-violet-500 dark:text-violet-400 animate-weatherFloat',
  },
};

/** Muted, still icon shown while the condition is unknown, so no weather is implied. */
const UNKNOWN_CONDITION_ICON = { icon: Cloud, className: 'text-text-tertiary' };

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

/** Temperatures (°C) at which the card's tint switches from cool to mild and mild to hot. */
const COOL_BELOW_C = 15;
const HOT_ABOVE_C = 30;

/** Picks a soft background tint for the temperature: blue when cool, amber when hot,
 *  green in between, and no tint while the temperature is unknown. */
function getTemperatureTint(temperature: number | null): string {
  if (temperature === null) {
    return 'from-transparent to-transparent';
  }
  if (temperature < COOL_BELOW_C) {
    return 'from-sky-500/15 to-transparent';
  }
  if (temperature > HOT_ABOVE_C) {
    return 'from-orange-500/15 to-transparent';
  }
  return 'from-green-500/10 to-transparent';
}

/** Formats the temperature for display, falling back to a placeholder when unknown. */
function formatTemperature(temperature: number | null): string {
  return `${temperature === null ? PLACEHOLDER : Math.round(temperature)}°C`;
}

/** Decorative animated background for the current condition, drawn behind the card content. */
function WeatherBackdrop({ condition }: { condition: WeatherCondition }) {
  const hasRain = condition === 'rainy' || condition === 'stormy';
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {condition === 'sunny' && (
        <div className="animate-weatherGlow absolute -left-10 -top-10 size-40 rounded-full bg-amber-400/25 blur-2xl" />
      )}
      {condition !== 'sunny' && (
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

/** One detail row on the right side of the weather card. */
interface WeatherDetail {
  id: string;
  labelKey: TranslationKeys;
  icon: React.ComponentType<{ className?: string }>;
  value: string;
}

/** Details listed on the right side of the card, placeholders until real data is wired in. */
const WEATHER_DETAILS: WeatherDetail[] = [
  {
    id: 'feels-like',
    labelKey: 'com_ui_landing_weather_feels_like',
    icon: Thermometer,
    value: PLACEHOLDER,
  },
  {
    id: 'humidity',
    labelKey: 'com_ui_landing_weather_humidity',
    icon: Droplets,
    value: PLACEHOLDER,
  },
  { id: 'rain', labelKey: 'com_ui_landing_weather_rain', icon: CloudRain, value: PLACEHOLDER },
];

/** Today's weather summary at the top of the landing screen. The current temperature sits on
 *  the left and the detail rows on the right. The background animates to match the condition
 *  and is tinted by the temperature. Without real data it stays neutral, with no animation. */
export default function LandingWeatherCard({
  className,
  condition = null,
  temperature = null,
}: {
  className?: string;
  condition?: WeatherCondition | null;
  temperature?: number | null;
}) {
  const localize = useLocalize();
  const { icon: ConditionIcon, className: conditionIconClass } = condition
    ? CONDITION_ICONS[condition]
    : UNKNOWN_CONDITION_ICON;

  return (
    <section
      aria-label={localize('com_ui_landing_weather_today')}
      className={cn(
        'animate-slideInLeft card-glaze relative isolate flex w-full items-stretch gap-4 overflow-hidden rounded-2xl border border-border-light p-4 sm:gap-6 sm:p-6',
        'bg-surface-chat shadow-[0_2px_6px_0_rgba(0,0,0,0.09)] dark:bg-surface-secondary dark:shadow-[0_2px_8px_0_rgba(0,0,0,0.45)]',
        className,
      )}
    >
      <div
        className={cn(
          'pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br transition-colors duration-700',
          getTemperatureTint(temperature),
        )}
        aria-hidden="true"
      />
      {condition && <WeatherBackdrop condition={condition} />}

      {/* Left side: today's temperature. */}
      <div className="relative flex min-w-0 flex-1 flex-col justify-between gap-3">
        <p className="text-sm text-text-secondary">{localize('com_ui_landing_weather_today')}</p>
        <div className="flex items-center gap-3">
          <ConditionIcon
            className={cn('size-10 shrink-0 sm:size-12', conditionIconClass)}
            aria-hidden="true"
          />
          <p className="text-3xl font-bold leading-none text-text-primary sm:text-4xl">
            {formatTemperature(temperature)}
          </p>
        </div>
      </div>

      <div className="relative w-px shrink-0 bg-border-light" aria-hidden="true" />

      {/* Right side: feels like, humidity and rain. */}
      <dl className="relative flex shrink-0 flex-col justify-center gap-2.5 sm:gap-3">
        {WEATHER_DETAILS.map((detail) => {
          const Icon = detail.icon;
          return (
            <div key={detail.id} className="flex items-center gap-2 text-sm">
              <Icon
                className="size-4 shrink-0 text-green-600 dark:text-green-400"
                aria-hidden="true"
              />
              <dt className="text-text-secondary">{localize(detail.labelKey)}</dt>
              <dd className="ms-auto ps-3 font-semibold text-text-primary">{detail.value}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
