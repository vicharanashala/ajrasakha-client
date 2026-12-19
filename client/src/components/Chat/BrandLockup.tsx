import { cn } from '~/utils';

/** Logo and product name shown at the top of the chat. Names are not translated. */
export default function BrandLockup({ className }: { className?: string }) {
  return (
    <div className={cn('flex min-w-0 items-center gap-2 md:gap-2.5', className)}>
      <img
        src="/assets/annam-logo.png"
        alt=""
        className="size-8 shrink-0 object-contain md:size-9"
      />
      <span className="flex min-w-0 flex-col leading-none">
        <span className="truncate text-base font-bold tracking-tight text-text-primary md:text-lg">
          AjraSakha
        </span>
        <span className="mt-1 truncate text-[10px] font-semibold uppercase tracking-wider text-green-700 dark:text-green-400 md:text-[11px]">
          by ANNAM.AI
        </span>
      </span>
    </div>
  );
}
