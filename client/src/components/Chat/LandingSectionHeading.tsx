/** Section title on the landing screen with a small tinted icon tile before it. */
export default function LandingSectionHeading({
  icon: Icon,
  title,
  entranceDelayMs = 0,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  entranceDelayMs?: number;
}) {
  return (
    <h2
      style={{ animationDelay: `${entranceDelayMs}ms` }}
      className="animate-slideInLeft flex items-center gap-3 text-lg font-bold text-text-primary sm:text-xl"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-green-500/15 text-green-600 dark:text-green-400 sm:size-10">
        <Icon className="size-4 sm:size-5" aria-hidden="true" />
      </span>
      {title}
    </h2>
  );
}
