import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

/** A mandi near the farmer, from /api/mandi/nearby. */
export interface Mandi {
  id: string;
  /** Mandi name in lower case, as the Mandi API sends it. */
  name: string;
  distance_km: number | null;
  /** Date (YYYY-MM-DD) of the newest price at this mandi, or null when it has no prices. */
  updated_time: string | null;
}

/** The newest price for one crop at a mandi, from /api/mandi/:mandiId/prices. */
export interface MandiPrice {
  product_id: string;
  crop: string;
  variety: string | null;
  grade: string | null;
  /** Price unit, e.g. "Rs/quintal" or "Rs/nag". Always shown next to the price. */
  unit: string;
  modal: number | null;
  max: number | null;
  min: number | null;
  /** Date of this price (YYYY-MM-DD). */
  price_date: string | null;
  age_days: number | null;
  /** True when the price is more than 3 days old. */
  stale: boolean;
}

/** Paging details returned with every mandi list. */
export interface MandiPagination {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface MandiListResponse<T> {
  data: T[];
  pagination: MandiPagination;
  /** True when the server sent sample data instead of real mandi data. */
  isSample?: boolean;
}

/** Ways the price list can be sorted, as the Mandi API accepts them. */
export type MandiPriceSort = 'crop' | 'price_high' | 'price_low' | 'newest';

/** Mandi prices change every few hours, so a list stays fresh for five minutes. */
const MANDI_STALE_TIME = 5 * 60 * 1000;

// True when the server answered that the farmer has no saved location, which retrying cannot fix.
export const isMandiLocationMissing = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 404;

// Lists mandis near the farmer's saved location, nearest first.
export const useNearbyMandis = (params: { search: string; page: number; limit?: number }) =>
  useQuery({
    queryKey: ['mandi', 'nearby', params],
    queryFn: async () => {
      const { data } = await axios.get<MandiListResponse<Mandi>>('/api/mandi/nearby', {
        params: { search: params.search || undefined, page: params.page, limit: params.limit },
      });
      return data;
    },
    staleTime: MANDI_STALE_TIME,
    keepPreviousData: true,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) => !isMandiLocationMissing(error) && failureCount < 2,
  });

// Lists the newest price for each crop at one mandi. Waits until a mandi is chosen.
export const useMandiPrices = (
  mandiId: string | null,
  params: { search: string; sort: MandiPriceSort; page: number; limit?: number },
) =>
  useQuery({
    queryKey: ['mandi', 'prices', mandiId, params],
    queryFn: async () => {
      const { data } = await axios.get<MandiListResponse<MandiPrice>>(
        `/api/mandi/${mandiId}/prices`,
        {
          params: {
            search: params.search || undefined,
            sort: params.sort,
            page: params.page,
            limit: params.limit,
          },
        },
      );
      return data;
    },
    enabled: !!mandiId,
    staleTime: MANDI_STALE_TIME,
    keepPreviousData: true,
    refetchOnWindowFocus: false,
    retry: 1,
  });
