import { Sun } from 'lucide-react';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

/** Shown in place of any weather value until a weather data source is connected. */
const PLACEHOLDER = '—';
/** Temperature shown until a weather data source is connected. */
const TEMPERATURE_PLACEHOLDER = `${PLACEHOLDER}°C`;

/** Today's weather summary shown at the top of the landing screen. Values are placeholders
 *  for now, the layout is ready for real data once a weather source is wired in. */
export default function LandingWeatherCard({ className }: { className?: string }) {
  const localize = useLocalize();

  return (
    <section
      aria-label={localize('com_ui_landing_weather_today')}
      className={cn(
        'animate-riseIn flex w-full items-center gap-4 rounded-2xl border border-border-light p-4 sm:gap-6 sm:p-6',
        'bg-surface-chat shadow-[0_2px_6px_0_rgba(0,0,0,0.09)] dark:bg-surface-secondary dark:shadow-[0_2px_8px_0_rgba(0,0,0,0.45)]',
        className,
      )}
    >
      <Sun
        className="size-12 shrink-0 text-amber-500 dark:text-amber-400 sm:size-14"
        aria-hidden="true"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm text-text-secondary">{localize('com_ui_landing_weather_today')}</p>
        <p className="text-3xl font-bold leading-tight text-text-primary sm:text-4xl">
          {TEMPERATURE_PLACEHOLDER}
        </p>
        <p className="text-sm text-text-secondary">
          {localize('com_ui_landing_weather_feels_like')} {PLACEHOLDER}
        </p>
        <p className="text-sm text-text-secondary">
          {localize('com_ui_landing_weather_humidity')} {PLACEHOLDER} ·{' '}
          {localize('com_ui_landing_weather_rain')} {PLACEHOLDER}
        </p>
      </div>
    </section>
  );
}
