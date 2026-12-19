import { cn } from '~/utils';
import LandingWeatherCard from './LandingWeatherCard';
import LandingQuickActions from './LandingQuickActions';
import LandingAreaGlance from './LandingAreaGlance';

/** Landing screen content above the message input: the weather card, the quick actions, then
 *  the area summary (next rain, nearest mandi, crop price and a forecast tip).
 *  The common questions section was removed on request; its question list still lives in
 *  exampleQuestions.config.ts if it is brought back. */
export default function ExampleQuestionTiles() {
  return (
    <div
      className={cn(
        'flex w-full max-w-xl flex-col items-center px-4 md:max-w-3xl',
        // The bottom margin lifts the block clear of the composer on phones.
        'mb-6 sm:mb-0',
      )}
    >
      <div className="flex w-full flex-col gap-6">
        <LandingWeatherCard />
        <LandingQuickActions />
        <LandingAreaGlance />
      </div>
    </div>
  );
}
