import { memo } from 'react';
import { BookOpen, ExternalLink, CheckCircle2 } from 'lucide-react';
import AnswerContent from './AnswerContent';
import MessageAudio from '~/components/Chat/Messages/MessageAudio';
import { cn } from '~/utils';

export interface ExpertAnswerPayload {
  question?: string;
  answer: string;
  metadata?: {
    answeredBy?: string;
    sources?: Array<string | Record<string, any>>;
    notices?: string[];
    disclaimers?: string[];
  };
  answeredAt?: string | Date;
}

export type RawSource = string | Record<string, any>;

export interface SourceDisplay {
  name: string;
  url: string;
  page: string;
}

export function getSourceDisplay(source: RawSource): SourceDisplay {
  let name = '';
  let url = '';
  let page = '';

  if (typeof source === 'string') {
    const mdMatch = source.match(/^\[(.*?)\]\((.*?)\)$/);
    if (mdMatch) {
      name = mdMatch[1];
      url = mdMatch[2];
    } else {
      try {
        url = new URL(source).href;
      } catch {
        name = source;
      }
    }
  } else if (typeof source === 'object' && source !== null) {
    name = source.sourceName || source.name || source.title || '';
    url = source.source || source.url || source.link || '';
    page = source.page || '';
  }

  if (!name && url) {
    try {
      name = new URL(url).hostname.replace('www.', '');
    } catch {
      name = url;
    }
  }

  return { name: name || 'Unknown source', url, page: page ? String(page) : '' };
}

export function SoundBars() {
  return (
    <span aria-hidden="true" className="flex h-[18px] w-[18px] items-center justify-center gap-[3px]">
      {[0, 0.3, 0.15].map((delay) => (
        <span
          key={delay}
          className="h-4 w-[3px] origin-center animate-sound-bar rounded-full bg-current motion-reduce:animate-none motion-reduce:scale-y-75"
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  );
}

export function formatPages(page: string): string {
  const spaced = page.replace(/\s*,\s*/g, ', ').trim();
  return /[,\-–]/.test(spaced) ? `Pages ${spaced}` : `Page ${spaced}`;
}

export interface ExpertAnswerCardProps {
  answerData: ExpertAnswerPayload;
  messageId?: string;
  className?: string;
  isStandalone?: boolean;
}

function ExpertAnswerCard({
  answerData,
  messageId,
  className,
  isStandalone = false,
}: ExpertAnswerCardProps) {
  const expertName = answerData.metadata?.answeredBy || 'Agriculture Expert';
  const sources = answerData.metadata?.sources ?? [];

  return (
    <div className={cn('flex flex-col gap-4 w-full', className)}>
      <article
        aria-label="Expert answer"
        className={cn(
          'rounded-2xl border border-border-light bg-surface-primary shadow-sm transition-all',
          isStandalone ? 'p-4 sm:p-6 lg:px-5 lg:py-8' : 'p-3.5 sm:p-5',
        )}
      >
        <div className="mb-4 flex items-center gap-3 border-b border-border-light pb-3.5">
          <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-500/10 ring-1 ring-green-500/20">
            <img src="/assets/annam-logo.png" alt="" className="size-5.5 object-contain" />
          </span>
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-semibold text-text-primary text-sm sm:text-base">{expertName}</span>
              <CheckCircle2 className="size-3.5 text-green-600 dark:text-green-400 shrink-0" aria-label="Verified Expert" />
            </div>
            <span className="text-xs text-text-tertiary">Expert answer</span>
          </div>

          {/* Audio listen button */}
          {messageId && (
            <div className="ml-auto shrink-0">
              <MessageAudio
                index={0}
                messageId={messageId}
                content={answerData.answer}
                renderButton={({ onClick, title, icon, isActive }) => (
                  <button
                    type="button"
                    onClick={onClick}
                    aria-label={title}
                    aria-pressed={isActive}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-primary ${
                      isActive
                        ? 'border-green-500/40 bg-green-500/10 text-green-500 dark:text-green-400'
                        : 'border-border-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                    }`}
                  >
                    {isActive ? <SoundBars /> : icon}
                    <span className="hidden sm:inline">{title}</span>
                  </button>
                )}
              />
            </div>
          )}
        </div>

        <AnswerContent answer={answerData.answer} />
      </article>

      {/* Sources list */}
      {sources.length > 0 && (
        <section aria-labelledby={`answer-sources-${messageId || 'default'}`} className="flex flex-col gap-2.5">
          <h4 id={`answer-sources-${messageId || 'default'}`} className="text-xs font-semibold uppercase tracking-wider text-text-tertiary">
            Sources & References
          </h4>
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {sources.map((source, idx) => {
              const { name, url, page } = getSourceDisplay(source);
              const cardInner = (
                <>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-green-500/10 text-green-500 dark:text-green-400">
                    <BookOpen className="size-4" aria-hidden="true" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                    <span
                      title={name}
                      className="line-clamp-2 w-full [overflow-wrap:anywhere] text-xs font-semibold text-text-primary sm:text-sm"
                    >
                      {name}
                    </span>
                    {page && (
                      <span className="rounded bg-surface-tertiary px-1.5 py-0.5 text-[11px] font-medium text-text-secondary">
                        {formatPages(page)}
                      </span>
                    )}
                  </span>
                  {url && (
                    <ExternalLink
                      className="size-3.5 shrink-0 text-text-tertiary transition-colors group-hover:text-text-primary"
                      aria-hidden="true"
                    />
                  )}
                </>
              );

              const cardClasses =
                'group flex min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border border-border-light bg-surface-secondary p-2.5 no-underline transition-colors [&_*]:no-underline';

              return (
                <li key={idx} className="min-w-0">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${cardClasses} hover:border-border-medium hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-primary`}
                    >
                      {cardInner}
                    </a>
                  ) : (
                    <div className={cardClasses}>{cardInner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

export default memo(ExpertAnswerCard);
