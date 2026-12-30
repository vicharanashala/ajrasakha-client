import { useLocalize } from '~/hooks';

export default function ChatLoadError({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean;
  onRetry: () => void;
}) {
  const localize = useLocalize();

  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center"
      role="alert"
      aria-live="assertive"
      aria-busy={isRetrying}
    >
      <p className="max-w-md text-sm text-text-secondary">{localize('com_ui_error_connection')}</p>
      <button
        type="button"
        onClick={onRetry}
        disabled={isRetrying}
        className="rounded-lg border border-border-medium px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
      >
        {localize(isRetrying ? 'com_ui_loading' : 'com_ui_retry')}
      </button>
    </div>
  );
}
