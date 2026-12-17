const express = require('express');
const axios = require('axios');
const { HttpsProxyAgent } = require('https-proxy-agent');
const { logger } = require('@librechat/data-schemas');
const { requireJwtAuth } = require('~/server/middleware');

const router = express.Router();

// How long to wait for the weather service before giving up.
const WEATHER_REQUEST_TIMEOUT_MS = 10000;

// Port the weather service listens on. Fixed in code, only the host comes from the environment.
const WEATHER_SERVICE_PORT = 8085;

// Temporary: while true the endpoint skips the weather service and returns a sample reading, so
// the card can be built and tested without AGENT_HOST_IP or a saved farm location. Set to
// false to use the real weather service.
const USE_DUMMY_WEATHER = true;

// Returns a random number between min and max, rounded to one decimal place.
const randomBetween = (min, max) => Math.round((min + Math.random() * (max - min)) * 10) / 10;

// Formats a date like the weather service does, e.g. "16 Dec 2026, 10:30 AM IST".
const formatIndianTime = (date) =>
  `${date
    .toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/\b(am|pm)\b/, (period) => period.toUpperCase())} IST`;

// Sample reading returned while USE_DUMMY_WEATHER is on: always 10 °C.
const DUMMY_TEMPERATURE = 10;

// Builds a sample reading in the same raw shape the weather service sends, so it goes through
// toWeatherResponse exactly like real data. The condition is "Clear" so the card picks its look
// from the temperature alone, and the reading time is now so a refresh visibly updates the card.
function buildDummyWeather() {
  return {
    liveTemperature: DUMMY_TEMPERATURE,
    humidity: Math.round(randomBetween(50, 70)),
    rainfall: 0,
    windSpeed: randomBetween(8, 15),
    weatherCondition: 'Clear',
    feelsLikeTemperature: DUMMY_TEMPERATURE + 2,
    source: 'dummy',
    station_name: 'Sample station (Annam AWS: #0)',
    station_distance_km: 4.2,
    recorded_at: formatIndianTime(new Date()),
  };
}

// Removes surrounding quotes some .env files keep around values.
const cleanEnvValue = (value) => (value || '').trim().replace(/^["']|["']$/g, '');

// Proxy agent built once from PROXY. Undefined while not created, null when PROXY is empty.
let cachedProxyAgent;

// Returns the axios options that send the request through PROXY when it is set. On Cloud Run the
// weather service is only reachable over the Tailscale network, and the container reaches it
// through Tailscale's proxy that PROXY points to. Locally PROXY is usually empty and the machine
// is on the tailnet itself, so the request goes direct.
function getProxyOptions() {
  if (cachedProxyAgent === undefined) {
    const proxyUrl = cleanEnvValue(process.env.PROXY);
    cachedProxyAgent = proxyUrl ? new HttpsProxyAgent(proxyUrl) : null;
  }
  if (!cachedProxyAgent) {
    return {};
  }
  // proxy: false stops axios applying its own env proxy handling on top of the agent.
  return { httpAgent: cachedProxyAgent, httpsAgent: cachedProxyAgent, proxy: false };
}

// Builds a weather service URL from AGENT_HOST_IP, the fixed port and the given path (live
// weather by default), or null when the host is missing.
function getWeatherServiceUrl(path = '/live') {
  const host = cleanEnvValue(process.env.AGENT_HOST_IP).replace(/\/+$/, '');
  if (!host) {
    return null;
  }
  const base = /^https?:\/\//.test(host) ? host : `http://${host}`;
  return `${base}:${WEATHER_SERVICE_PORT}${path}`;
}

// Reads the farmer's saved coordinates. The database stores latitude and longitude, and the
// geo_ prefixed names are accepted too because the shared client type uses them.
function getFarmerCoordinates(user) {
  const location = user?.farmerProfile?.location ?? {};
  const lat = Number(location.latitude ?? location.geo_latitude);
  const long = Number(location.longitude ?? location.geo_longitude);
  const isValid =
    Number.isFinite(lat) && Number.isFinite(long) && Math.abs(lat) <= 90 && Math.abs(long) <= 180;
  return isValid ? { lat, long } : null;
}

// Converts a value to a number, or null when the service sent nothing usable.
const toNumberOrNull = (value) => {
  const number = Number(value);
  return value === null || value === undefined || !Number.isFinite(number) ? null : number;
};

// Keeps only the fields the app shows, so unexpected upstream data never reaches the browser.
function toWeatherResponse(data) {
  return {
    liveTemperature: toNumberOrNull(data?.liveTemperature),
    humidity: toNumberOrNull(data?.humidity),
    rainfall: toNumberOrNull(data?.rainfall),
    windSpeed: toNumberOrNull(data?.windSpeed),
    weatherCondition: typeof data?.weatherCondition === 'string' ? data.weatherCondition : '',
    feelsLikeTemperature: toNumberOrNull(data?.feelsLikeTemperature),
    source: typeof data?.source === 'string' ? data.source : null,
    stationName: typeof data?.station_name === 'string' ? data.station_name : null,
    stationDistanceKm: toNumberOrNull(data?.station_distance_km),
    recordedAt: typeof data?.recorded_at === 'string' ? data.recorded_at : null,
  };
}

// Returns live weather for the signed in farmer's saved location from the weather service.
router.get('/', requireJwtAuth, async (req, res) => {
  if (USE_DUMMY_WEATHER) {
    res.set('Cache-Control', 'no-store');
    // isSample tells the app to label this reading as sample data.
    return res.status(200).json({ ...toWeatherResponse(buildDummyWeather()), isSample: true });
  }

  const serviceUrl = getWeatherServiceUrl();
  if (!serviceUrl) {
    logger.error('[weather] AGENT_HOST_IP is not set');
    return res.status(500).json({ message: 'Weather service is not configured' });
  }

  const coordinates = getFarmerCoordinates(req.user);
  if (!coordinates) {
    return res.status(404).json({ message: 'Farmer location is not set' });
  }

  // Full request URL, included in the error log so a failed call can be traced.
  const requestUrl = `${serviceUrl}?${new URLSearchParams({
    lat: String(coordinates.lat),
    long: String(coordinates.long),
  })}`;

  try {
    const { data } = await axios.get(requestUrl, {
      headers: { accept: 'application/json' },
      timeout: WEATHER_REQUEST_TIMEOUT_MS,
      ...getProxyOptions(),
    });

    const weather = toWeatherResponse(data);
    if (weather.liveTemperature === null) {
      logger.error('[weather] Weather service returned no live temperature');
      return res.status(502).json({ message: 'Weather is unavailable right now' });
    }

    // No browser caching: the app caches weather itself and must get fresh data right after the
    // farmer changes location, which a cached response for the same URL would block.
    res.set('Cache-Control', 'no-store');
    return res.status(200).json(weather);
  } catch (error) {
    // Upstream details stay in the server log only, they are never sent to the browser.
    logger.error(`[weather] Failed to fetch live weather from ${requestUrl}`, {
      viaProxy: !!cachedProxyAgent,
      code: error.code,
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
    });
    return res.status(502).json({ message: 'Weather is unavailable right now' });
  }
});


/* ---------- 7 day forecast (IMD), GET /api/weather/forecast ---------- */

// Temporary: while true the forecast endpoint returns a sample IMD forecast in the same shape,
// so the forecast page can be built without the forecast service. Set to false to use it.
const USE_DUMMY_FORECAST = true;

// Area the IMD forecast covers (India); the service rejects points outside it.
const FORECAST_LAT_RANGE = [6.7, 37.1];
const FORECAST_LON_RANGE = [68.1167, 97.4167];

// Normalised condition codes the forecast service sends; anything else becomes "unknown".
const FORECAST_CONDITION_CODES = [
  'clear', 'partly_cloudy', 'cloudy', 'haze', 'fog', 'rain', 'thunderstorm', 'duststorm',
  'snow', 'windy', 'hot', 'heat_wave', 'cold_wave', 'unknown',
];

const toStringOrNull = (value) => (typeof value === 'string' && value ? value : null);

// Keeps only the documented fields of one forecast day.
const toForecastDay = (day) => ({
  date: toStringOrNull(day?.date),
  day: toStringOrNull(day?.day),
  dayIndex: toNumberOrNull(day?.dayIndex),
  minTemperature: toNumberOrNull(day?.minTemperature),
  maxTemperature: toNumberOrNull(day?.maxTemperature),
  weatherCondition: toStringOrNull(day?.weatherCondition),
  conditionCode: FORECAST_CONDITION_CODES.includes(day?.conditionCode) ? day.conditionCode : 'unknown',
  rainPossible: day?.rainPossible === true,
  sunrise: toStringOrNull(day?.sunrise),
  sunset: toStringOrNull(day?.sunset),
});

// Keeps only the documented top level forecast fields.
const toForecastResponse = (data) => ({
  source: toStringOrNull(data?.source) ?? 'imd',
  stationName: toStringOrNull(data?.station_name),
  stationDistanceKm: toNumberOrNull(data?.station_distance_km),
  issuedFor: toStringOrNull(data?.issued_for),
  daysAvailable: toNumberOrNull(data?.days_available) ?? 0,
  isCached: data?.is_cached === true,
  warnings: Array.isArray(data?.warnings) ? data.warnings.filter((w) => typeof w === 'string') : [],
  forecast: Array.isArray(data?.forecast) ? data.forecast.map(toForecastDay) : [],
});

// Sample days: [conditionCode, IMD text, min °C, max °C, rain possible].
const DUMMY_FORECAST_DAYS = [
  ['partly_cloudy', 'Partly cloudy sky with possibility of rain or Thunderstorm', 23, 32, true],
  ['haze', 'Partly cloudy sky with haze', 22, 33, false],
  ['clear', 'Mainly clear sky', 21, 33, false],
  ['thunderstorm', 'Generally cloudy sky with Thunderstorm', 22, 29, true],
  ['rain', 'Generally cloudy sky with light rain', 22, 28, true],
  ['cloudy', 'Generally cloudy sky', 23, 30, false],
];

// Builds a sample 6 day IMD forecast starting today (India time), like IMD often sends.
function buildDummyForecast() {
  const dayMs = 24 * 60 * 60 * 1000;
  const forecast = DUMMY_FORECAST_DAYS.map(([conditionCode, text, min, max, rain], index) => {
    const date = new Date(Date.now() + index * dayMs);
    return {
      date: date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
      day: date.toLocaleDateString('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short' }),
      dayIndex: index,
      minTemperature: min,
      maxTemperature: max,
      weatherCondition: text,
      conditionCode,
      rainPossible: rain,
      sunrise: index === 0 ? '06:16' : null,
      sunset: index === 0 ? '17:43' : null,
    };
  });
  return {
    source: 'imd',
    station_name: 'Sample station',
    station_distance_km: 7.44,
    issued_for: forecast[0].date,
    days_available: forecast.length,
    is_cached: false,
    warnings: [`partial_forecast:${forecast.length}_of_7_days`],
    forecast,
  };
}

// Returns up to 7 days of IMD forecast for the signed in farmer's saved location.
router.get('/forecast', requireJwtAuth, async (req, res) => {
  // No browser caching, for the same reason as live weather: it must follow location changes.
  res.set('Cache-Control', 'no-store');
  if (USE_DUMMY_FORECAST) {
    return res.status(200).json({ ...toForecastResponse(buildDummyForecast()), isSample: true });
  }

  const serviceUrl = getWeatherServiceUrl('/weather-forecast');
  if (!serviceUrl) {
    logger.error('[weather] AGENT_HOST_IP is not set');
    return res.status(500).json({ message: 'Weather service is not configured' });
  }

  const coordinates = getFarmerCoordinates(req.user);
  if (!coordinates) {
    return res.status(404).json({ message: 'Farmer location is not set' });
  }
  const { lat, long } = coordinates;
  const isInIndia =
    lat >= FORECAST_LAT_RANGE[0] && lat <= FORECAST_LAT_RANGE[1] &&
    long >= FORECAST_LON_RANGE[0] && long <= FORECAST_LON_RANGE[1];
  if (!isInIndia) {
    return res.status(400).json({ message: 'Forecast is only available for locations in India' });
  }

  const requestUrl = `${serviceUrl}?${new URLSearchParams({ lat: String(lat), lon: String(long) })}`;
  try {
    const { data } = await axios.get(requestUrl, {
      headers: { accept: 'application/json' },
      timeout: WEATHER_REQUEST_TIMEOUT_MS,
      ...getProxyOptions(),
    });
    return res.status(200).json(toForecastResponse(data));
  } catch (error) {
    // Upstream details stay in the server log only.
    logger.error(`[weather] Failed to fetch forecast from ${requestUrl}`, {
      viaProxy: !!cachedProxyAgent,
      code: error.code,
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
    });
    return res.status(502).json({ message: 'Forecast is unavailable right now' });
  }
});

module.exports = router;
