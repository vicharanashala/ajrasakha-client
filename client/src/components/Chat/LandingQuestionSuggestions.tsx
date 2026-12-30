import { CloudSun, ShieldCheck, Store, Wheat } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { isAssistantsEndpoint } from 'librechat-data-provider';
import { useAssistantsMapContext, useChatContext } from '~/Providers';
import { useLocalize } from '~/hooks';
import useRequiresKey from '~/hooks/Input/useRequiresKey';
import useSubmitMessage from '~/hooks/Messages/useSubmitMessage';
import { cn } from '~/utils';
import LandingSectionHeading from './LandingSectionHeading';
import { EXAMPLE_QUESTIONS } from './exampleQuestions.config';

const QUESTION_ICONS: Record<string, LucideIcon> = {
  'wheat-yellow-rust': Wheat,
  'weather-forecast': CloudSun,
  'mandi-price-paddy': Store,
  'pmfby-info': ShieldCheck,
  'pmkusum-info': ShieldCheck,
};

/** Localized starter questions sent through the same chat submission path as typed messages. */
export default function LandingQuestionSuggestions() {
  const localize = useLocalize();
  const { isSubmitting, conversation } = useChatContext();
  const assistantMap = useAssistantsMapContext();
  const { requiresKey } = useRequiresKey();
  const { submitMessage } = useSubmitMessage();
  const endpoint = conversation?.endpointType ?? conversation?.endpoint;
  const assistantId = conversation?.assistant_id;
  const invalidAssistant =
    isAssistantsEndpoint(endpoint) &&
    (!assistantId || !assistantMap?.[endpoint ?? '']?.[assistantId]);
  const isDisabled = isSubmitting || requiresKey || invalidAssistant;

  return (
    <section className="flex w-full flex-col gap-3" aria-busy={isSubmitting}>
      <LandingSectionHeading icon={Wheat} title={localize('com_ui_landing_common_questions')} />
      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
        {EXAMPLE_QUESTIONS.map((question) => {
          const Icon = QUESTION_ICONS[question.id] ?? Wheat;
          return (
            <button
              key={question.id}
              type="button"
              disabled={isDisabled}
              onClick={() => {
                void submitMessage({ text: localize(question.textKey) });
              }}
              className={cn(
                'flex min-h-16 items-center gap-3 rounded-xl border border-border-light bg-surface-chat px-3 py-3 text-start text-base font-medium leading-snug text-text-primary shadow-sm transition-[background-color,border-color,transform] duration-200',
                'hover:-translate-y-px hover:border-green-500/40 hover:bg-surface-tertiary active:translate-y-0',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-2',
                'disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0',
                'motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:bg-surface-secondary dark:hover:border-green-400/40',
              )}
            >
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-green-500/15 text-green-700 dark:text-green-400"
              >
                <Icon className="size-4" />
              </span>
              <span>{localize(question.textKey)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
