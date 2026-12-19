import { useMemo, useState } from 'react';
import { useRecoilValue, useSetRecoilState } from 'recoil';
import { ChevronRight, CloudRain, IndianRupee, Lightbulb, MapPin, Plus, Store, Sun } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuthContext, useLocalize } from '~/hooks';
import { isMandiLocationMissing, useMandiPrices, useNearbyMandis } from '~/hooks/useMandi';
import { useMandiTranslation } from '~/hooks/useMandiTranslation';
import type { ForecastDay } from '~/hooks/useWeather';
import { isMissingLocationError, useWeather, useWeatherForecast } from '~/hooks/useWeather';
import { openQuickActionState, quickActionLocaleState } from '~/store/quickAction';
import type { QuickActionId } from '~/utils/quickActionLink';
import { formatForecastDate, getFarmTip, getNextRainDay } from '~/utils/forecastAdvice';
import { findCropPrice, formatPrice, parseCrops, toTitleCase, toUnitLabel } from '~/utils/mandiFormat';
import { cn } from '~/utils';
import store from '~/store';
import LandingSectionHeading from './LandingSectionHeading';
import NearestMandiCropSheet from './NearestMandiCropSheet';
import { LANDING_ENTRANCE_DELAYS_MS, LANDING_ENTRANCE_STEP_MS, getSlideInClass } from './landingEntrance';

// Most crop prices read from the nearest mandi, enough for the crop match and the crop picker.
const MAX_MANDI_PRICES = 100;

// Shared look of the three tiles, matching the landing cards.
const TILE_CLASS =
  'flex min-h-[112px] w-full min-w-0 flex-col items-start gap-1.5 rounded-2xl border p-3 text-start transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-medium motion-reduce:transition-none sm:p-4';
const TILE_SURFACE_CLASS =
  'border-border-light bg-surface-chat shadow-[0_2px_6px_0_rgba(0,0,0,0.09)] hover:border-green-500/40 dark:bg-surface-secondary dark:shadow-[0_2px_8px_0_rgba(0,0,0,0.45)] dark:hover:border-green-400/40';

/** Colour of a tile's icon badge and, for warnings, its label. */
type TileTone = 'green' | 'blue' | 'amber';

const TONE_BADGE_CLASS: Record<TileTone, string> = {
  green: 'bg-green-500/15 text-green-700 dark:text-green-400',
  blue: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
};

interface GlanceTileProps {
  icon: LucideIcon;
  tone: TileTone;
  value: string;
  label: string;
  /** Shows the label in the warning colour, e.g. for a crop the mandi does not trade. */
  warnLabel?: boolean;
  onClick: () => void;
  index: number;
}

// One number tile: an icon badge, a large value and a short label. Opens a page when tapped.
function GlanceTile({ icon: Icon, tone, value, label, warnLabel = false, onClick, index }: GlanceTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ animationDelay: `${LANDING_ENTRANCE_DELAYS_MS.areaGlance + index * LANDING_ENTRANCE_STEP_MS}ms` }}
      className={cn(TILE_CLASS, TILE_SURFACE_CLASS, getSlideInClass(index))}
    >
      <span className={cn('flex size-8 items-center justify-center rounded-lg', TONE_BADGE_CLASS[tone])}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="w-full truncate text-lg font-bold leading-tight text-text-primary sm:text-xl">
        {value}
      </span>
      <span
        className={cn(
          'line-clamp-2 text-xs leading-snug sm:text-sm',
          warnLabel ? 'text-amber-700 dark:text-amber-300' : 'text-text-secondary',
        )}
      >
        {label}
      </span>
    </button>
  );
}

// Placeholder with the tile's size while its data loads.
function TileSkeleton() {
  return <div className="min-h-[112px] animate-pulse rounded-2xl bg-surface-tertiary" aria-hidden="true" />;
}

/** Landing section under the quick actions: next rain, the nearest mandi, the price of the
 *  farmer's crop there, and one tip worked out from the forecast. */
export default function LandingAreaGlance() {
  const localize = useLocalize();
  const lang = useRecoilValue(store.lang);
  const { isAuthenticated, user } = useAuthContext();
  const setOpenAction = useSetRecoilState(openQuickActionState);
  const setActionLocale = useSetRecoilState(quickActionLocaleState);
  const [isCropSheetOpen, setIsCropSheetOpen] = useState(false);

  const forecastQuery = useWeatherForecast(isAuthenticated);
  const weatherQuery = useWeather(isAuthenticated);
  const mandisQuery = useNearbyMandis({ search: '', page: 1, limit: 1 });
  const nearestMandi = mandisQuery.data?.data[0] ?? null;
  const pricesQuery = useMandiPrices(nearestMandi?.id ?? null, {
    search: '',
    sort: 'crop',
    page: 1,
    limit: MAX_MANDI_PRICES,
  });

  const prices = useMemo(() => pricesQuery.data?.data ?? [], [pricesQuery.data]);
  const forecastDays = useMemo(() => forecastQuery.data?.forecast ?? [], [forecastQuery.data]);
  const crops = useMemo(() => parseCrops(user?.farmerProfile?.primaryCrop), [user?.farmerProfile?.primaryCrop]);
  const cropMatch = useMemo(() => findCropPrice(prices, crops), [prices, crops]);
  const nextRain = useMemo(() => getNextRainDay(forecastDays), [forecastDays]);
  const tip = useMemo(
    () => getFarmTip(forecastDays, weatherQuery.data?.windSpeed ?? null),
    [forecastDays, weatherQuery.data?.windSpeed],
  );

  const translate = useMandiTranslation(
    lang,
    [...prices.map((price) => toTitleCase(price.crop)), ...crops.map(toTitleCase)],
    nearestMandi ? [toTitleCase(nearestMandi.name)] : [],
  );

  // Opens a quick action page in the current app language, as the quick action cards do.
  const openAction = (id: QuickActionId) => {
    setActionLocale(null);
    setOpenAction(id);
  };

  // Name for a forecast day: "Today", "Tomorrow", then the weekday in the app language.
  const dayName = (day: ForecastDay, weekday: 'short' | 'long') => {
    if (day.dayIndex === 0) {
      return localize('com_ui_forecast_today');
    }
    if (day.dayIndex === 1) {
      return localize('com_ui_forecast_tomorrow');
    }
    return formatForecastDate(day.date, lang, { weekday }) || day.day || '';
  };

  // Without a saved location the weather card already asks for one, so nothing is shown here.
  if (isMissingLocationError(forecastQuery.error) || isMandiLocationMissing(mandisQuery.error)) {
    return null;
  }

  const unavailable = localize('com_ui_glance_unavailable');

  // Value and label of the rain tile: the next rainy day, no rain in the forecast, or unavailable.
  const rainText = (() => {
    if (forecastQuery.isError) {
      return { value: '—', label: unavailable };
    }
    if (nextRain) {
      return { value: dayName(nextRain, 'short'), label: localize('com_ui_glance_next_rain') };
    }
    return {
      value: localize('com_ui_glance_no_rain'),
      label: localize('com_ui_glance_no_rain_days', { 0: String(forecastDays.length) }),
    };
  })();

  const rainTile = forecastQuery.isLoading ? (
    <TileSkeleton />
  ) : (
    <GlanceTile
      index={0}
      icon={CloudRain}
      tone="blue"
      value={rainText.value}
      label={rainText.label}
      onClick={() => openAction('forecast')}
    />
  );

  // Label of the mandi tile: the nearest mandi, a failed request, or no mandi nearby.
  let mandiLabel = localize('com_ui_glance_no_mandi');
  if (nearestMandi) {
    mandiLabel = localize('com_ui_glance_nearest_mandi');
  } else if (mandisQuery.isError) {
    mandiLabel = unavailable;
  }

  const mandiTile = mandisQuery.isLoading ? (
    <TileSkeleton />
  ) : (
    <GlanceTile
      index={1}
      icon={MapPin}
      tone="green"
      value={
        nearestMandi && nearestMandi.distance_km !== null
          ? localize('com_ui_glance_km', { 0: String(nearestMandi.distance_km) })
          : '—'
      }
      label={mandiLabel}
      onClick={() => openAction('mandi-prices')}
    />
  );

  const renderCropTile = () => {
    // No crop saved: a dashed tile that opens the crop picker.
    if (!cropMatch) {
      return (
        <button
          type="button"
          onClick={() => setIsCropSheetOpen(true)}
          style={{ animationDelay: `${LANDING_ENTRANCE_DELAYS_MS.areaGlance + 2 * LANDING_ENTRANCE_STEP_MS}ms` }}
          className={cn(
            TILE_CLASS,
            getSlideInClass(2),
            'border-dashed border-border-medium bg-transparent hover:border-green-500/60 hover:bg-green-500/5 dark:hover:border-green-400/60',
          )}
        >
          <span className={cn('flex size-8 items-center justify-center rounded-lg', TONE_BADGE_CLASS.green)}>
            <Plus className="size-4" aria-hidden="true" />
          </span>
          <span className="text-base font-bold leading-tight text-green-700 dark:text-green-400 sm:text-lg">
            {localize('com_ui_glance_add_crop')}
          </span>
          <span className="line-clamp-2 text-xs leading-snug text-text-secondary sm:text-sm">
            {localize('com_ui_glance_add_crop_hint')}
          </span>
        </button>
      );
    }
    if (mandisQuery.isLoading || (nearestMandi && pricesQuery.isLoading)) {
      return <TileSkeleton />;
    }
    const cropName = translate(toTitleCase(cropMatch.crop));
    if (cropMatch.price) {
      return (
        <GlanceTile
          index={2}
          icon={IndianRupee}
          tone="green"
          value={formatPrice(cropMatch.price.modal)}
          label={localize('com_ui_glance_crop_price', {
            0: translate(toTitleCase(cropMatch.price.crop)),
            1: toUnitLabel(cropMatch.price.unit),
          })}
          onClick={() => openAction('mandi-prices')}
        />
      );
    }
    // A failed price request is not the same as the mandi not trading the crop.
    const pricesFailed = mandisQuery.isError || pricesQuery.isError;
    return (
      <GlanceTile
        index={2}
        icon={Store}
        tone="amber"
        value={cropName}
        label={
          pricesFailed
            ? localize('com_ui_glance_crop_price_unavailable')
            : localize('com_ui_glance_crop_not_available')
        }
        warnLabel={!pricesFailed}
        onClick={() => openAction('mandi-prices')}
      />
    );
  };

  // Tip text: rain soon, or the dry spell with spraying advice when today is calm.
  const tipText = (() => {
    if (!tip) {
      return null;
    }
    if (tip.kind === 'rain_soon') {
      return tip.day.dayIndex === 0
        ? localize('com_ui_glance_tip_rain_today')
        : localize('com_ui_glance_tip_rain_tomorrow');
    }
    const dry = tip.untilForecastEnd
      ? localize('com_ui_glance_tip_dry_days', { 0: String(tip.dryDays) })
      : localize('com_ui_glance_tip_dry_until', { 0: dayName(tip.lastDryDay, 'long') });
    return tip.canSpray ? `${dry} ${localize('com_ui_glance_tip_spray')}` : dry;
  })();

  return (
    <section className="flex w-full flex-col gap-3">
      <LandingSectionHeading
        icon={Sun}
        title={localize('com_ui_glance_title')}
        entranceDelayMs={LANDING_ENTRANCE_DELAYS_MS.areaGlanceHeading}
      />
      <div className="grid w-full grid-cols-3 gap-2 sm:gap-3">
        {rainTile}
        {mandiTile}
        {renderCropTile()}
      </div>
      {tipText && (
        <button
          type="button"
          onClick={() => openAction('forecast')}
          style={{ animationDelay: `${LANDING_ENTRANCE_DELAYS_MS.areaGlance + 3 * LANDING_ENTRANCE_STEP_MS}ms` }}
          className="animate-slideInLeft flex min-h-11 w-full items-center gap-3 rounded-2xl bg-amber-500/10 px-4 py-3 text-start transition-colors duration-200 hover:bg-amber-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-medium motion-reduce:transition-none dark:bg-amber-400/10 dark:hover:bg-amber-400/15"
        >
          <Lightbulb className="size-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
          <span className="flex-1 text-sm text-text-primary sm:text-base">{tipText}</span>
          <ChevronRight className="size-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
        </button>
      )}
      <NearestMandiCropSheet
        open={isCropSheetOpen}
        onOpenChange={setIsCropSheetOpen}
        mandiName={nearestMandi ? translate(toTitleCase(nearestMandi.name)) : null}
        distanceKm={nearestMandi?.distance_km ?? null}
        prices={prices}
        isLoading={mandisQuery.isLoading || (!!nearestMandi && pricesQuery.isLoading)}
        isError={mandisQuery.isError || pricesQuery.isError}
        onRetry={() => (nearestMandi ? pricesQuery.refetch() : mandisQuery.refetch())}
        translateCrop={(crop) => translate(toTitleCase(crop))}
      />
    </section>
  );
}
