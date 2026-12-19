import { useCallback, useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '@librechat/client';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ArrowRight,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  Store,
} from 'lucide-react';
import SampleDataNotice from '~/components/Chat/SampleDataNotice';
import {
  CARD_HOVER_CLASS,
  getPageEntranceStyle,
  getSlideInClass,
  usePageEntranceBase,
} from '~/components/Chat/landingEntrance';
import type { TranslationKeys } from '~/hooks';
import { useLocalize } from '~/hooks';
import { useMandiTranslation } from '~/hooks/useMandiTranslation';
import useDebounce from '~/hooks/Input/useDebounce';
import {
  isMandiLocationMissing,
  useMandiPrices,
  useNearbyMandis,
} from '~/hooks/useMandi';
import type { Mandi, MandiPagination, MandiPrice, MandiPriceSort } from '~/hooks/useMandi';
import { cn } from '~/utils';

/** Rows per page in each list. */
const MANDIS_PER_PAGE = 20;
const PRICES_PER_PAGE = 20;
/** Wait after typing before searching, so each keystroke does not send a request. */
const SEARCH_DEBOUNCE_MS = 350;
const DAY_MS = 24 * 60 * 60 * 1000;

const SORT_OPTIONS: { value: MandiPriceSort; labelKey: TranslationKeys }[] = [
  { value: 'crop', labelKey: 'com_ui_mandi_sort_crop' },
  { value: 'price_high', labelKey: 'com_ui_mandi_sort_price_high' },
  { value: 'price_low', labelKey: 'com_ui_mandi_sort_price_low' },
  { value: 'newest', labelKey: 'com_ui_mandi_sort_newest' },
];

const INPUT_CLASS =
  'h-11 w-full rounded-xl border border-border-medium bg-white/80 dark:bg-white/[0.04] ps-10 pe-3 text-sm text-text-primary placeholder:text-text-secondary focus:border-green-600 focus:outline-none focus:ring-4 focus:ring-green-600/15 dark:focus:border-green-400';

// Capitalises each word, since the Mandi API sends names in lower case ("pune apmc").
const toTitleCase = (text: string) => text.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());

// Formats a price in Indian digit grouping, e.g. 13,800. Shows a dash when there is no price.
const formatPrice = (value: number | null) =>
  value === null ? '—' : `₹${value.toLocaleString('en-IN')}`;

// Turns "Rs/quintal" into "quintal" for "₹4,200 / quintal"; other units are shown as sent.
const toUnitLabel = (unit: string) => unit.replace(/^Rs\s*\/\s*/i, '');

// Days between a YYYY-MM-DD date and today, or null when the date is missing.
function daysSince(date: string | null): number | null {
  if (!date) {
    return null;
  }
  const then = new Date(`${date}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - then.getTime()) / DAY_MS);
  return Number.isFinite(days) ? Math.max(days, 0) : null;
}

// Mandi prices page opened from the landing screen's Mandi prices card: nearby mandis on one
// side and the chosen mandi's latest crop prices on the other. On phones the two are separate
// steps: pick a mandi, then see its prices with a back button.
export default function MandiPricesPage({
  onBackOverrideChange,
  locale,
}: {
  /** Language of the labels and names, e.g. "hi-IN". */
  locale: string;
  /** Receives a handler the page header's back button should run instead of closing the page,
   *  or null when back should close it. Used on phones to return from a mandi to the list. */
  onBackOverrideChange?: (handler: (() => void) | null) => void;
}) {
  const translate = useLocalize();
  const localize = useCallback(
    (key: TranslationKeys, options?: Record<string, string>) =>
      translate(key, { ...options, lng: locale }) as string,
    [translate, locale],
  );
  const isWide = useMediaQuery('(min-width: 768px)');
  // Opening delay for the slide-ins, so they follow the page sliding in.
  const entranceBase = usePageEntranceBase();
  // The page's scroll area on phones, where the list and a mandi's prices take turns.
  const scrollRef = useRef<HTMLDivElement>(null);

  const [mandiSearch, setMandiSearch] = useState('');
  const [mandiPage, setMandiPage] = useState(1);
  const [selectedMandi, setSelectedMandi] = useState<Mandi | null>(null);
  const [cropSearch, setCropSearch] = useState('');
  const [sort, setSort] = useState<MandiPriceSort>('crop');
  const [pricePage, setPricePage] = useState(1);

  const debouncedMandiSearch = useDebounce(mandiSearch, SEARCH_DEBOUNCE_MS);
  const debouncedCropSearch = useDebounce(cropSearch, SEARCH_DEBOUNCE_MS);

  const mandis = useNearbyMandis({
    search: debouncedMandiSearch.trim(),
    page: mandiPage,
    limit: MANDIS_PER_PAGE,
  });
  const prices = useMandiPrices(selectedMandi?.id ?? null, {
    search: debouncedCropSearch.trim(),
    sort,
    page: pricePage,
    limit: PRICES_PER_PAGE,
  });

  // Names arrive in English from the Mandi API. Translate the ones on screen.
  const t = useMandiTranslation(
    locale,
    prices.data?.data.flatMap((price) => [
      toTitleCase(price.crop),
      toTitleCase(price.variety ?? ''),
      toTitleCase(price.grade ?? ''),
      toUnitLabel(price.unit),
    ]) ?? [],
    [
      ...(mandis.data?.data.map((mandi) => toTitleCase(mandi.name)) ?? []),
      selectedMandi ? toTitleCase(selectedMandi.name) : '',
    ],
  );

  // On wide screens both panels show, so the nearest mandi opens straight away.
  const firstMandi = mandis.data?.data[0] ?? null;
  useEffect(() => {
    if (isWide && !selectedMandi && firstMandi) {
      setSelectedMandi(firstMandi);
    }
  }, [isWide, selectedMandi, firstMandi]);

  // On phones the prices replace the list, so the header back arrow first returns to the list.
  useEffect(() => {
    onBackOverrideChange?.(!isWide && selectedMandi ? () => setSelectedMandi(null) : null);
    return () => onBackOverrideChange?.(null);
  }, [isWide, selectedMandi, onBackOverrideChange]);

  // On phones, switching between the list and a mandi's prices starts at the top.
  useEffect(() => {
    if (!isWide) {
      scrollRef.current?.scrollTo({ top: 0 });
    }
  }, [isWide, selectedMandi?.id]);

  // A new search starts again from the first page.
  useEffect(() => setMandiPage(1), [debouncedMandiSearch]);
  useEffect(() => setPricePage(1), [debouncedCropSearch, sort, selectedMandi?.id]);

  // Picks a mandi and clears the crop filters from the previous one.
  const selectMandi = (mandi: Mandi) => {
    setSelectedMandi(mandi);
    setCropSearch('');
    setSort('crop');
  };

  // Short "today / yesterday / 3 days ago" text for a date.
  const ageLabel = (days: number | null) => {
    if (days === null) {
      return '';
    }
    if (days === 0) {
      return localize('com_ui_mandi_today');
    }
    if (days === 1) {
      return localize('com_ui_mandi_yesterday');
    }
    return localize('com_ui_mandi_days_ago', { 0: String(days) });
  };

  const showList = isWide || !selectedMandi;
  const showPrices = isWide || !!selectedMandi;

  // Either list coming back as sample data is enough to label the page.
  const isSample = !!(mandis.data?.isSample || prices.data?.isSample);

  return (
    <div
      ref={scrollRef}
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden pb-4 pt-3 md:flex-row md:gap-6 md:overflow-hidden md:pb-0"
    >
      {showList && (
        <aside
          style={getPageEntranceStyle(0, entranceBase)}
          className="animate-slideInLeft flex flex-none flex-col gap-3 md:min-h-0 md:w-80 md:shrink-0 md:border-e md:border-border-light md:pe-6">
          <h2 className="text-base font-semibold text-text-primary">
            {localize('com_ui_mandi_nearby_title')}
          </h2>
          <label className="relative block">
            <span className="sr-only">{localize('com_ui_mandi_search_mandi')}</span>
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
            <input
              type="search"
              value={mandiSearch}
              onChange={(e) => setMandiSearch(e.target.value)}
              placeholder={localize('com_ui_mandi_search_mandi')}
              className={INPUT_CLASS}
            />
          </label>

          <div className="md:min-h-0 md:flex-1 md:overflow-y-auto md:overflow-x-hidden">
            {mandis.isLoading ? (
              <ListSkeleton rows={5} />
            ) : mandis.isError ? (
              <StateMessage
                tone={isMandiLocationMissing(mandis.error) ? 'info' : 'error'}
                text={localize(
                  isMandiLocationMissing(mandis.error)
                    ? 'com_ui_mandi_no_location'
                    : 'com_ui_mandi_error',
                )}
                onRetry={isMandiLocationMissing(mandis.error) ? undefined : () => mandis.refetch()}
                retryLabel={localize('com_ui_retry')}
              />
            ) : mandis.data?.data.length === 0 ? (
              <StateMessage tone="info" text={localize('com_ui_mandi_no_mandis')} />
            ) : (
              <ul className="flex flex-col gap-2 p-1" aria-label={localize('com_ui_mandi_nearby_title')}>
                {mandis.data?.data.map((mandi, index) => {
                  const isSelected = mandi.id === selectedMandi?.id;
                  const updatedDays = daysSince(mandi.updated_time);
                  return (
                    <li
                      key={mandi.id}
                      style={getPageEntranceStyle(index + 1, entranceBase)}
                      className="animate-slideInLeft"
                    >
                      <button
                        type="button"
                        onClick={() => selectMandi(mandi)}
                        aria-current={isSelected ? 'true' : undefined}
                        className={cn(
                          'card-glaze group flex w-full items-start gap-3 rounded-2xl border p-3 text-start',
                          CARD_HOVER_CLASS,
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600',
                          isSelected
                            ? 'border-green-600 bg-green-600/10 dark:border-green-400 dark:bg-green-400/10'
                            : 'border-border-light bg-white/60 shadow-[0_1px_3px_0_rgba(0,0,0,0.05)] dark:bg-white/[0.04] hover:border-green-600/50 hover:bg-white/80 dark:hover:bg-white/[0.07]',
                        )}
                      >
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-600/10 text-green-600 dark:bg-green-400/10 dark:text-green-400">
                          <Store className="size-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-text-primary">
                            {t(toTitleCase(mandi.name))}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-secondary">
                            {mandi.distance_km !== null && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="size-3.5" aria-hidden="true" />
                                {localize('com_ui_mandi_distance', { 0: String(mandi.distance_km) })}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3.5" aria-hidden="true" />
                              {updatedDays === null
                                ? localize('com_ui_mandi_no_prices_yet')
                                : localize('com_ui_mandi_updated', { 0: ageLabel(updatedDays) })}
                            </span>
                          </span>
                        </span>
                        {/* Arrow showing the card opens the mandi's prices. Always shown on phones
                            (no hover there); on wide screens it slides in on hover or focus and
                            stays on the selected mandi. */}
                        <ArrowRight
                          aria-hidden="true"
                          className={cn(
                            'size-5 shrink-0 self-center text-green-600 transition-[opacity,transform] duration-300 ease-out rtl:rotate-180 motion-reduce:transition-none dark:text-green-400',
                            !isSelected &&
                              'md:-translate-x-1 md:opacity-0 md:group-hover:translate-x-0 md:group-hover:opacity-100 md:group-focus-visible:translate-x-0 md:group-focus-visible:opacity-100',
                          )}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Pager locale={locale} pagination={mandis.data?.pagination} onChange={setMandiPage} />
        </aside>
      )}

      {showPrices && (
        <section
          style={getPageEntranceStyle(1, entranceBase)}
          className="animate-slideInRight flex flex-none flex-col gap-3 md:min-h-0 md:flex-1"
          aria-live="polite"
        >
          {selectedMandi && (
            <>
              {/* The selected mandi, as a small card that carries the sample data badge. */}
              <div className="relative rounded-2xl border border-border-light bg-white/60 shadow-[0_1px_3px_0_rgba(0,0,0,0.05)] dark:bg-white/[0.04] px-4 py-3">
                {isSample && <SampleDataNotice />}
                <h2 className="text-lg font-bold text-text-primary sm:text-xl">{t(toTitleCase(selectedMandi.name))}</h2>
                {selectedMandi.distance_km !== null && (
                  <p className="mt-0.5 text-sm text-text-secondary">
                    {localize('com_ui_mandi_distance', { 0: String(selectedMandi.distance_km) })}
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <label className="relative block min-w-0 flex-1">
                  <span className="sr-only">{localize('com_ui_mandi_search_crop')}</span>
                  <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
                  <input
                    type="search"
                    value={cropSearch}
                    onChange={(e) => setCropSearch(e.target.value)}
                    placeholder={localize('com_ui_mandi_search_crop')}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="flex shrink-0 items-center gap-2 text-sm text-text-secondary">
                  <span className="sr-only sm:not-sr-only sm:shrink-0">{localize('com_ui_mandi_sort')}</span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as MandiPriceSort)}
                    className="h-11 max-w-[9.5rem] rounded-xl border border-border-medium bg-white/80 px-3 text-sm dark:bg-white/[0.04] text-text-primary focus:border-green-600 focus:outline-none focus:ring-4 focus:ring-green-600/15"
                  >
                    {SORT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {localize(option.labelKey)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className={cn('md:min-h-0 md:flex-1 md:overflow-y-auto md:overflow-x-hidden', prices.isFetching && !prices.isLoading && 'opacity-70')}>
                {prices.isLoading ? (
                  <ListSkeleton rows={6} grid />
                ) : prices.isError ? (
                  <StateMessage
                    tone="error"
                    text={localize('com_ui_mandi_error')}
                    onRetry={() => prices.refetch()}
                    retryLabel={localize('com_ui_retry')}
                  />
                ) : prices.data?.data.length === 0 ? (
                  <StateMessage tone="info" text={localize('com_ui_mandi_no_crops')} />
                ) : (
                  <ul className="grid gap-3 p-1 sm:grid-cols-2 xl:grid-cols-3">
                    {prices.data?.data.map((price, index) => (
                      <PriceCard
                        key={price.product_id}
                        className={getSlideInClass(index)}
                        style={getPageEntranceStyle(index, entranceBase)}
                        price={price}
                        t={t}
                        ageText={ageLabel(price.age_days ?? daysSince(price.price_date))}
                        oldPriceLabel={localize('com_ui_mandi_old_price')}
                        rangeText={localize('com_ui_mandi_range', {
                          0: formatPrice(price.min),
                          1: formatPrice(price.max),
                        })}
                      />
                    ))}
                  </ul>
                )}
              </div>
              <Pager locale={locale} pagination={prices.data?.pagination} onChange={setPricePage} />
            </>
          )}
        </section>
      )}
    </div>
  );
}

// One crop price: crop and variety, the modal price with its unit, the min to max range and
// how old the price is. Prices older than 3 days carry an "Old price" badge.
function PriceCard({
  price,
  t,
  ageText,
  oldPriceLabel,
  rangeText,
  className,
  style,
}: {
  price: MandiPrice;
  t: (name: string) => string;
  ageText: string;
  oldPriceLabel: string;
  rangeText: string;
  /** Entrance animation class and its delay. */
  className?: string;
  style?: React.CSSProperties;
}) {
  const details = [price.variety, price.grade]
    .filter(Boolean)
    .map((value) => t(toTitleCase(value ?? '')))
    .join(' · ');
  return (
    <li
      style={style}
      className={cn(
        'card-glaze flex flex-col gap-1.5 rounded-2xl border border-border-light bg-white/60 shadow-[0_1px_3px_0_rgba(0,0,0,0.05)] dark:bg-white/[0.04] p-3 sm:gap-2 sm:p-4',
        CARD_HOVER_CLASS,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-text-primary">{t(toTitleCase(price.crop))}</p>
          {details && <p className="truncate text-sm text-text-secondary">{details}</p>}
        </div>
        {price.stale && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">
            <Clock className="size-3" aria-hidden="true" />
            {oldPriceLabel}
          </span>
        )}
      </div>
      <p className="flex items-baseline gap-1.5">
        <span className="text-xl font-bold text-text-primary sm:text-2xl">{formatPrice(price.modal)}</span>
        <span className="text-sm text-text-secondary">/ {t(toUnitLabel(price.unit))}</span>
      </p>
      {/* Range and price date share a line, so the card stays short on phones. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-sm text-text-secondary">{rangeText}</p>
        {ageText && (
          <p className="flex items-center gap-1 text-xs text-text-secondary">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {ageText}
          </p>
        )}
      </div>
    </li>
  );
}

// Previous / next buttons with "Page 1 of 3". Hidden when everything fits on one page.
function Pager({
  locale,
  pagination,
  onChange,
}: {
  locale: string;
  pagination?: MandiPagination;
  onChange: (page: number) => void;
}) {
  const translate = useLocalize();
  const localize = (key: TranslationKeys, options?: Record<string, string>) =>
    translate(key, { ...options, lng: locale }) as string;
  if (!pagination || pagination.total_pages <= 1) {
    return null;
  }
  const { page, total_pages: totalPages } = pagination;
  const buttonClass =
    'inline-flex min-h-11 items-center gap-1 rounded-xl border border-border-light px-3 text-sm font-medium text-text-primary hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <nav className="flex items-center justify-between gap-2" aria-label={localize('com_ui_mandi_pages')}>
      <button type="button" className={buttonClass} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
        {localize('com_ui_prev')}
      </button>
      <span className="text-sm text-text-secondary">
        {localize('com_ui_mandi_page_of', { 0: String(page), 1: String(totalPages) })}
      </span>
      <button type="button" className={buttonClass} disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        {localize('com_ui_next')}
        <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
      </button>
    </nav>
  );
}

// Grey placeholder rows shown while a list loads.
function ListSkeleton({ rows, grid = false }: { rows: number; grid?: boolean }) {
  return (
    <div className={cn('gap-3', grid ? 'grid sm:grid-cols-2 xl:grid-cols-3' : 'flex flex-col')} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={cn('animate-pulse rounded-2xl bg-surface-tertiary', grid ? 'h-36' : 'h-16')} />
      ))}
    </div>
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
      className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-medium px-4 py-10 text-center text-sm text-text-secondary"
    >
      {tone === 'error' ? (
        <AlertCircle className="size-6 text-red-600 dark:text-red-400" aria-hidden="true" />
      ) : (
        <Store className="size-6 text-text-secondary" aria-hidden="true" />
      )}
      <p className="max-w-xs">{text}</p>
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
