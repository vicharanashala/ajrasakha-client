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

// Builds the weather service URL from AGENT_HOST_IP and the fixed port, or null when the host is missing.
function getWeatherServiceUrl() {
  const host = cleanEnvValue(process.env.AGENT_HOST_IP).replace(/\/+$/, '');
  if (!host) {
    return null;
  }
  const base = /^https?:\/\//.test(host) ? host : `http://${host}`;
  return `${base}:${WEATHER_SERVICE_PORT}/live`;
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
    return res.status(200).json(toWeatherResponse(buildDummyWeather()));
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

module.exports = router;
