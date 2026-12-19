import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Search, Store } from 'lucide-react';
import {
  Button,
  Input,
  OGDialog,
  OGDialogContent,
  OGDialogHeader,
  OGDialogTitle,
  useToastContext,
} from '@librechat/client';
import { QueryKeys } from 'librechat-data-provider';
import type { IFarmerProfile, TUser } from 'librechat-data-provider';
import { useSaveFarmerProfileMutation } from '~/data-provider';
import { useLocalize } from '~/hooks';
import type { MandiPrice } from '~/hooks/useMandi';
import { formatPrice, toUnitLabel } from '~/utils/mandiFormat';
import { cn } from '~/utils';

interface NearestMandiCropSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nearest mandi's display name, or null when no mandi with prices was found. */
  mandiName: string | null;
  distanceKm: number | null;
  prices: MandiPrice[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  /** Gives a crop's display name in the app language. */
  translateCrop: (crop: string) => string;
}

// One row per crop, keeping the first row that has a price, since a mandi can list a crop once
// per variety.
function uniqueCrops(prices: MandiPrice[]): MandiPrice[] {
  const byCrop = new Map<string, MandiPrice>();
  for (const price of prices) {
    const key = price.crop.trim().toLowerCase();
    const current = byCrop.get(key);
    if (!current || (current.modal === null && price.modal !== null)) {
      byCrop.set(key, price);
    }
  }
  return [...byCrop.values()];
}

/** Lets a farmer without a saved crop pick one from the crops traded at the nearest mandi,
 *  and saves it as their primary crop. */
export default function NearestMandiCropSheet({
  open,
  onOpenChange,
  mandiName,
  distanceKm,
  prices,
  isLoading,
  isError,
  onRetry,
  translateCrop,
}: NearestMandiCropSheetProps) {
  const localize = useLocalize();
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();
  const [query, setQuery] = useState('');
  const [selectedCrop, setSelectedCrop] = useState<string | null>(null);

  const crops = useMemo(() => uniqueCrops(prices), [prices]);
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) {
      return crops;
    }
    return crops.filter(
      (price) =>
        price.crop.toLowerCase().includes(search) ||
        translateCrop(price.crop).toLowerCase().includes(search),
    );
  }, [crops, query, translateCrop]);

  // Clears the search and choice when the sheet closes, so it opens fresh next time.
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setQuery('');
      setSelectedCrop(null);
    }
    onOpenChange(isOpen);
  };

  const saveMutation = useSaveFarmerProfileMutation({
    onSuccess: () => {
      // Shows the new crop at once; the server stores crop names in lower case.
      const primaryCrop = (selectedCrop ?? '').trim().toLowerCase();
      queryClient.setQueryData<TUser>([QueryKeys.user], (old) =>
        old ? { ...old, farmerProfile: { ...old.farmerProfile, primaryCrop } as IFarmerProfile } : old,
      );
      queryClient.invalidateQueries([QueryKeys.user]);
      handleOpenChange(false);
    },
    onError: () => {
      showToast({ message: localize('com_ui_crop_sheet_save_error'), status: 'error' });
    },
  });

  // Saves only the primary crop: the profile endpoint updates just the fields it is sent.
  const handleSave = () => {
    if (!selectedCrop || saveMutation.isLoading) {
      return;
    }
    saveMutation.mutate({ primaryCrop: selectedCrop } as IFarmerProfile);
  };

  // Names the mandi the crops come from, with its distance when known.
  let subtitle: string | null = null;
  if (mandiName !== null) {
    subtitle =
      distanceKm === null
        ? localize('com_ui_crop_sheet_subtitle_no_distance', { 0: mandiName })
        : localize('com_ui_crop_sheet_subtitle', { 0: mandiName, 1: String(distanceKm) });
  }

  const renderBody = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col gap-2" aria-busy="true">
          <span className="sr-only">{localize('com_ui_loading')}</span>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-surface-tertiary" aria-hidden="true" />
          ))}
        </div>
      );
    }
    if (isError) {
      return (
        <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="text-sm text-text-secondary">{localize('com_ui_crop_sheet_error')}</p>
          <Button type="button" variant="outline" onClick={onRetry}>
            {localize('com_ui_retry')}
          </Button>
        </div>
      );
    }
    if (mandiName === null || crops.length === 0) {
      return (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <Store className="size-6" aria-hidden="true" />
          </span>
          <p className="text-base font-semibold text-text-primary">
            {localize('com_ui_crop_sheet_empty_title')}
          </p>
          <p className="max-w-xs text-sm text-text-secondary">
            {mandiName === null
              ? localize('com_ui_crop_sheet_no_mandi')
              : localize('com_ui_crop_sheet_empty_body', { 0: mandiName })}
          </p>
        </div>
      );
    }
    if (filtered.length === 0) {
      return (
        <p className="py-8 text-center text-sm text-text-secondary">
          {localize('com_ui_crop_sheet_no_match')}
        </p>
      );
    }
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">{localize('com_ui_crop_sheet_title')}</legend>
        {filtered.map((price) => {
          const isSelected = selectedCrop === price.crop;
          return (
            <label
              key={price.product_id}
              className={cn(
                'flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-border-medium motion-reduce:transition-none',
                isSelected
                  ? 'border-green-600 bg-green-500/10 dark:border-green-400'
                  : 'border-border-light hover:bg-surface-hover',
              )}
            >
              <input
                type="radio"
                name="nearest-mandi-crop"
                value={price.crop}
                checked={isSelected}
                onChange={() => setSelectedCrop(price.crop)}
                className="size-4 shrink-0 accent-green-600"
              />
              <span className="min-w-0 flex-1 truncate text-base font-medium text-text-primary">
                {translateCrop(price.crop)}
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-text-primary">
                {formatPrice(price.modal)}
                <span className="font-normal text-text-secondary"> / {toUnitLabel(price.unit)}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
    );
  };

  const canPick = !isLoading && !isError && mandiName !== null && crops.length > 0;

  return (
    <OGDialog open={open} onOpenChange={handleOpenChange}>
      <OGDialogContent className="flex max-h-[92dvh] w-11/12 max-w-md flex-col p-0 sm:max-h-[85vh] sm:p-0">
        <OGDialogHeader className="shrink-0 border-b border-border-light px-4 py-3">
          <OGDialogTitle className="text-base font-semibold sm:text-lg">
            {localize('com_ui_crop_sheet_title')}
          </OGDialogTitle>
          {subtitle && <p className="text-sm text-text-secondary">{subtitle}</p>}
        </OGDialogHeader>

        {canPick && (
          <div className="shrink-0 px-4 pt-3">
            <label className="relative block">
              <span className="sr-only">{localize('com_ui_crop_sheet_search')}</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-secondary"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={localize('com_ui_crop_sheet_search')}
                className="rounded-full bg-surface-tertiary pl-9"
              />
            </label>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{renderBody()}</div>

        <div className="flex shrink-0 gap-2 border-t border-border-light px-4 py-3">
          <Button type="button" variant="outline" className="flex-1" onClick={() => handleOpenChange(false)}>
            {localize('com_ui_close')}
          </Button>
          {canPick && (
            <Button
              type="button"
              className="flex-1 bg-green-600 text-white hover:bg-green-700"
              disabled={!selectedCrop || saveMutation.isLoading}
              onClick={handleSave}
            >
              {saveMutation.isLoading
                ? localize('com_ui_crop_sheet_saving')
                : localize('com_ui_crop_sheet_save')}
            </Button>
          )}
        </div>
      </OGDialogContent>
    </OGDialog>
  );
}
