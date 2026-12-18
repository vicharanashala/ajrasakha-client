import type { QueryClient } from '@tanstack/react-query';

/**
 * Drops everything loaded for the farmer's previous location: current weather, forecast and
 * mandi prices. Reset, not just invalidated, so the old place is never shown while reloading.
 */
export const resetLocationQueries = (queryClient: QueryClient) => {
  queryClient.resetQueries(['weather']);
  queryClient.resetQueries(['mandi']);
};
