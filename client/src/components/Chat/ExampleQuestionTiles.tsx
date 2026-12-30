import { cn } from '~/utils';
import LandingWeatherCard from './LandingWeatherCard';
import LandingQuickActions from './LandingQuickActions';
import LandingAreaGlance from './LandingAreaGlance';
import LandingQuestionSuggestions from './LandingQuestionSuggestions';

/** Farmer-focused landing content above the message input: starter questions, live weather,
 *  market and forecast actions, then the area summary. */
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
        <LandingQuestionSuggestions />
        <LandingWeatherCard />
        <LandingQuickActions />
        <LandingAreaGlance />
      </div>
    </div>
  );
}
