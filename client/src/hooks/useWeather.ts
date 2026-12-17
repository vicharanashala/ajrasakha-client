import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

// Current weather returned by the /api/weather endpoint. Readings the station did not report are null.
export interface Weather {
  liveTemperature: number;
  humidity: number | null;
  rainfall: number | null;
  windSpeed: number | null;
  weatherCondition: string;
  feelsLikeTemperature: number | null;
  source: string | null;
  stationName: string | null;
  stationDistanceKm: number | null;
  // When the station recorded the reading, already formatted by the service, e.g. "06 Nov 2026, 10:30 AM IST".
  recordedAt: string | null;
  // True when the server sent sample data instead of a real reading.
  isSample?: boolean;
}

// Cache key for the current weather. Exported so other features can refresh it, e.g. after a location change.
export const WEATHER_QUERY_KEY = ['weather', 'current'] as const;

// How long weather data is treated as fresh before it is fetched again.
const WEATHER_STALE_TIME = 10 * 60 * 1000;
// Attempts made after a failed request before showing the error state.
const WEATHER_MAX_RETRIES = 2;

// True when the server answered that the farmer has no saved location, which retrying cannot fix.
export const isMissingLocationError = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 404;

// Fetches the current weather for the signed in user.
const fetchWeather = async (): Promise<Weather> => {
  const { data } = await axios.get<Weather>('/api/weather');
  return data;
};

// Provides the current weather with caching so the page does not refetch on every render.
export const useWeather = (enabled = true) => {
  return useQuery({
    queryKey: WEATHER_QUERY_KEY,
    queryFn: fetchWeather,
    staleTime: WEATHER_STALE_TIME,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) =>
      !isMissingLocationError(error) && failureCount < WEATHER_MAX_RETRIES,
    enabled,
  });
};

/** Normalised forecast conditions sent by /api/weather/forecast. */
export type ForecastConditionCode =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'haze'
  | 'fog'
  | 'rain'
  | 'thunderstorm'
  | 'duststorm'
  | 'snow'
  | 'windy'
  | 'hot'
  | 'heat_wave'
  | 'cold_wave'
  | 'unknown';

/** One day of the IMD forecast. Temperatures and texts IMD did not send are null. */
export interface ForecastDay {
  /** YYYY-MM-DD in India time. */
  date: string | null;
  day: string | null;
  /** 0 for today, up to 6. */
  dayIndex: number | null;
  minTemperature: number | null;
  maxTemperature: number | null;
  /** IMD's own forecast text, in English. */
  weatherCondition: string | null;
  conditionCode: ForecastConditionCode;
  rainPossible: boolean;
  /** HH:MM in India time, first day only. */
  sunrise: string | null;
  sunset: string | null;
}

/** Up to 7 days of forecast from the nearest IMD station. */
export interface WeatherForecast {
  source: string;
  stationName: string | null;
  stationDistanceKm: number | null;
  issuedFor: string | null;
  daysAvailable: number;
  isCached: boolean;
  /** e.g. "partial_forecast:6_of_7_days", "far_station", "stale_upstream", "served_from_stale_cache". */
  warnings: string[];
  forecast: ForecastDay[];
  /** True when the server sent sample data instead of a real forecast. */
  isSample?: boolean;
}

// Cache key for the forecast, so a location change can refresh it too.
export const WEATHER_FORECAST_QUERY_KEY = ['weather', 'forecast'] as const;

// IMD issues forecasts a few times a day, so a fetched forecast stays fresh for 30 minutes.
const FORECAST_STALE_TIME = 30 * 60 * 1000;

// True when the server says the farmer's location is outside the area IMD covers.
export const isOutsideForecastArea = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 400;

// Provides the 7 day forecast for the signed in farmer's saved location.
export const useWeatherForecast = (enabled = true) =>
  useQuery({
    queryKey: WEATHER_FORECAST_QUERY_KEY,
    queryFn: async () => {
      const { data } = await axios.get<WeatherForecast>('/api/weather/forecast');
      return data;
    },
    staleTime: FORECAST_STALE_TIME,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) =>
      !isMissingLocationError(error) && !isOutsideForecastArea(error) && failureCount < 2,
    enabled,
  });
