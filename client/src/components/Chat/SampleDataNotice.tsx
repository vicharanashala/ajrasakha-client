import { TestTubeDiagonal } from 'lucide-react';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

/** Floating "Sample data" badge for a card the server filled with sample (dummy) data, so farmers
 *  do not act on it. It sits over the card's top right corner, like the "Coming soon" badge, so
 *  the card's parent must be `relative` and must not clip it (put it on a wrapper, not inside a
 *  card with overflow-hidden). Hovering shows the full notice; screen readers read it out. */
export default function SampleDataNotice({ className }: { className?: string }) {
  const localize = useLocalize();
  const notice = localize('com_ui_sample_data_notice');

  return (
    <span
      title={notice}
      className={cn(
        'absolute -top-2.5 right-3 z-10 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold leading-tight text-amber-950 shadow-sm ring-2 ring-presentation sm:text-[11px]',
        className,
      )}
    >
      <TestTubeDiagonal className="size-3 shrink-0" aria-hidden="true" />
      <span aria-hidden="true">{localize('com_ui_sample_data')}</span>
      <span className="sr-only">{notice}</span>
    </span>
  );
}
