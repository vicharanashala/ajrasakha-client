const express = require('express');
const axios = require('axios');
const { HttpsProxyAgent } = require('https-proxy-agent');
const { logger } = require('@librechat/data-schemas');
const { requireJwtAuth } = require('~/server/middleware');
const { LANGUAGES, translateNames } = require('~/server/services/mandiTranslate');

const router = express.Router();

// How long to wait for the Mandi API before giving up.
const MANDI_REQUEST_TIMEOUT_MS = 10000;

// Limits the Mandi API accepts, checked here so bad input never reaches it.
const MAX_RADIUS_KM = 100;
const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;
// Most names one translation request may carry: a page of mandis and of prices.
const MAX_TRANSLATE_TEXTS = 200;
const PRICE_SORTS = ['crop', 'price_high', 'price_low', 'newest'];
// Mandi ids are 24 character hex ids.
const MANDI_ID_PATTERN = /^[a-f0-9]{24}$/i;

// Removes surrounding quotes some .env files keep around values.
const cleanEnvValue = (value) => (value || '').trim().replace(/^["']|["']$/g, '');

// Proxy agent built once from PROXY. Undefined while not created, null when PROXY is empty.
let cachedProxyAgent;

// Sends the request through PROXY when it is set, as the weather route does: on Cloud Run the
// Mandi API is only reachable over the Tailscale network, through Tailscale's proxy.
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

// Reads the farmer's saved coordinates, the same way the weather route does.
function getFarmerCoordinates(user) {
  const location = user?.farmerProfile?.location ?? {};
  const lat = Number(location.latitude ?? location.geo_latitude);
  const lng = Number(location.longitude ?? location.geo_longitude);
  const isValid =
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  return isValid ? { lat, lng } : null;
}

// Parses a positive whole number from the query, falling back to the default and capping it.
function toPositiveInt(value, fallback, max) {
  const number = Number.parseInt(value, 10);
  if (!Number.isFinite(number) || number < 1) {
    return fallback;
  }
  return max ? Math.min(number, max) : number;
}

// Trims a free text search term and caps its length.
const toSearchTerm = (value) => (typeof value === 'string' ? value.trim().slice(0, 80) : '');

// Converts a value to a number, or null when nothing usable was sent.
const toNumberOrNull = (value) => {
  const number = Number(value);
  return value === null || value === undefined || !Number.isFinite(number) ? null : number;
};
const toStringOrNull = (value) => (typeof value === 'string' && value ? value : null);

// Keeps only the pagination fields the app uses.
function toPagination(pagination, fallbackLimit) {
  return {
    total: toNumberOrNull(pagination?.total) ?? 0,
    page: toNumberOrNull(pagination?.page) ?? 1,
    limit: toNumberOrNull(pagination?.limit) ?? fallbackLimit,
    total_pages: toNumberOrNull(pagination?.total_pages) ?? 0,
  };
}

// Keeps only the documented mandi fields, so unexpected upstream data never reaches the browser.
const toMandi = (mandi) => ({
  id: String(mandi?.id ?? ''),
  name: typeof mandi?.name === 'string' ? mandi.name : '',
  distance_km: toNumberOrNull(mandi?.distance_km),
  updated_time: toStringOrNull(mandi?.updated_time),
});

// Keeps only the documented price fields.
const toPrice = (price) => ({
  product_id: String(price?.product_id ?? ''),
  crop: typeof price?.crop === 'string' ? price.crop : '',
  variety: toStringOrNull(price?.variety),
  grade: toStringOrNull(price?.grade),
  unit: typeof price?.unit === 'string' && price.unit ? price.unit : 'Rs/quintal',
  modal: toNumberOrNull(price?.modal),
  max: toNumberOrNull(price?.max),
  min: toNumberOrNull(price?.min),
  price_date: toStringOrNull(price?.price_date),
  age_days: toNumberOrNull(price?.age_days),
  stale: price?.stale === true,
});

/* ---------- Mandi API ---------- */

// Calls the Mandi API with the key from the environment. Returns { status, data }.
// Throws a tagged error when the API is not configured, so the route can answer 500.
async function callMandiApi(path, params) {
  const baseUrl = cleanEnvValue(process.env.MANDI_API_URL).replace(/\/+$/, '');
  const apiKey = cleanEnvValue(process.env.MANDI_API_KEY);
  if (!baseUrl || !apiKey) {
    const error = new Error('Mandi API is not configured');
    error.notConfigured = true;
    throw error;
  }
  return axios.get(`${baseUrl}${path}`, {
    params,
    headers: { accept: 'application/json', 'X-API-Key': apiKey },
    timeout: MANDI_REQUEST_TIMEOUT_MS,
    ...getProxyOptions(),
  });
}

// Turns a Mandi API failure into the response the browser gets. Upstream details stay in the
// server log; the browser only gets a short message, and the key is never logged.
function sendMandiError(res, error, label) {
  if (error.notConfigured) {
    logger.error('[mandi] MANDI_API_URL or MANDI_API_KEY is not set');
    return res.status(500).json({ message: 'Mandi prices are not configured' });
  }
  const status = error.response?.status;
  logger.error(`[mandi] ${label} failed`, {
    status,
    code: error.code,
    detail: error.response?.data?.detail,
    message: error.message,
  });
  if (status === 404) {
    return res.status(404).json({ message: 'Mandi not found' });
  }
  return res.status(502).json({ message: 'Mandi prices are unavailable right now' });
}

// Most pages of MAX_LIMIT mandis to read from the Mandi API for one request.
const MAX_MANDI_PAGES = 5;

// Returns every nearby mandi that has at least one price, nearest first. A mandi without a
// price has no updated_time. The Mandi API cannot filter these out, so all its pages are read.
async function fetchMandisWithPrices(params) {
  const mandis = [];
  let totalPages = 1;
  for (let page = 1; page <= Math.min(totalPages, MAX_MANDI_PAGES); page++) {
    const { data } = await callMandiApi('/v1/mandis/nearby', { ...params, page, limit: MAX_LIMIT });
    mandis.push(...(Array.isArray(data?.data) ? data.data.map(toMandi) : []));
    totalPages = toNumberOrNull(data?.pagination?.total_pages) ?? 1;
  }
  return mandis.filter((mandi) => mandi.updated_time);
}

/* ---------- Routes ---------- */

// Lists mandis with prices near the signed in farmer's saved location, nearest first.
// Query: search, page, limit, radius_km (all optional).
router.get('/nearby', requireJwtAuth, async (req, res) => {
  const page = toPositiveInt(req.query.page, 1);
  const limit = toPositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const search = toSearchTerm(req.query.search);
  res.set('Cache-Control', 'no-store');

  const coordinates = getFarmerCoordinates(req.user);
  if (!coordinates) {
    return res.status(404).json({ message: 'Farmer location is not set' });
  }
  const params = { lat: coordinates.lat, lng: coordinates.lng };
  const radius = toPositiveInt(req.query.radius_km, 0, MAX_RADIUS_KM);
  if (radius) {
    params.radius_km = radius;
  }
  if (search) {
    params.search = search;
  }

  try {
    const mandis = await fetchMandisWithPrices(params);
    return res.status(200).json({
      data: mandis.slice((page - 1) * limit, page * limit),
      pagination: {
        total: mandis.length,
        page,
        limit,
        total_pages: Math.ceil(mandis.length / limit),
      },
    });
  } catch (error) {
    return sendMandiError(res, error, 'nearby mandis');
  }
});

// Lists the newest price for each crop at one mandi.
// Query: search, sort (crop, price_high, price_low, newest), page, limit (all optional).
router.get('/:mandiId/prices', requireJwtAuth, async (req, res) => {
  const { mandiId } = req.params;
  if (!MANDI_ID_PATTERN.test(mandiId)) {
    return res.status(400).json({ message: 'Invalid mandi id' });
  }
  const page = toPositiveInt(req.query.page, 1);
  const limit = toPositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const search = toSearchTerm(req.query.search);
  const sort = PRICE_SORTS.includes(req.query.sort) ? req.query.sort : 'crop';
  res.set('Cache-Control', 'no-store');

  const params = { sort, page, limit };
  if (search) {
    params.search = search;
  }

  try {
    const { data } = await callMandiApi(`/v1/mandi/${mandiId}/prices/nearby`, params);
    return res.status(200).json({
      data: Array.isArray(data?.data) ? data.data.map(toPrice) : [],
      pagination: toPagination(data?.pagination, limit),
    });
  } catch (error) {
    return sendMandiError(res, error, `prices for mandi ${mandiId}`);
  }
});

// One name per line is sent on, so line breaks inside a name are removed.
const toNameList = (values) =>
  values
    .filter((value) => typeof value === 'string')
    .map((value) => value.replace(/\s+/g, ' ').trim().slice(0, 80))
    .filter(Boolean);

// Puts the names shown on the mandi page into a language. Body: { language, texts, places },
// where texts are translated and places (mandi names) are transliterated.
router.post('/translate', requireJwtAuth, async (req, res) => {
  const { language, texts = [], places = [] } = req.body ?? {};
  const isList = (value) => Array.isArray(value) && value.length <= MAX_TRANSLATE_TEXTS;
  if (!LANGUAGES.has(language) || !isList(texts) || !isList(places)) {
    return res.status(400).json({ message: 'Invalid translation request' });
  }
  const [translated, transliterated] = await Promise.all([
    translateNames(toNameList(texts), language, 'translate'),
    translateNames(toNameList(places), language, 'transliterate'),
  ]);
  return res.status(200).json({ translations: { ...translated, ...transliterated } });
});

module.exports = router;
