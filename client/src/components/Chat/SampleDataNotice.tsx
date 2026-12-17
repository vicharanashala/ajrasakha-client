import { FlaskConical } from 'lucide-react';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

/** Labels data the server marked as sample (dummy) data, so farmers do not act on it.
 *  "pill" is a short tag for small cards; "banner" is the full notice for pages. */
export default function SampleDataNotice({
  variant = 'banner',
  className,
}: {
  variant?: 'pill' | 'banner';
  className?: string;
}) {
  const localize = useLocalize();
  const notice = localize('com_ui_sample_data_notice');

  if (variant === 'pill') {
    return (
      <span
        title={notice}
        className={cn(
          'inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
          className,
        )}
      >
        <FlaskConical className="size-3 shrink-0" aria-hidden="true" />
        <span aria-hidden="true">{localize('com_ui_sample_data')}</span>
        {/* The full sentence for screen readers, since the title tooltip is not read reliably. */}
        <span className="sr-only">{notice}</span>
      </span>
    );
  }

  return (
    <p
      role="note"
      className={cn(
        'flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200',
        className,
      )}
    >
      <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{notice}</span>
    </p>
  );
}
