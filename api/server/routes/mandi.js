const express = require('express');
const axios = require('axios');
const { logger } = require('@librechat/data-schemas');
const { requireJwtAuth } = require('~/server/middleware');

const router = express.Router();

// Temporary: while true the endpoints skip the Mandi API and return sample data in the same
// shape, so the mandi page can be built without MANDI_API_URL, MANDI_API_KEY or a saved farm
// location. Set to false to use the real Mandi API.
const USE_DUMMY_MANDI = true;

// How long to wait for the Mandi API before giving up.
const MANDI_REQUEST_TIMEOUT_MS = 10000;

// Limits the Mandi API accepts, checked here so bad input never reaches it.
const MAX_RADIUS_KM = 100;
const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;
const PRICE_SORTS = ['crop', 'price_high', 'price_low', 'newest'];
// Mandi ids are 24 character hex ids.
const MANDI_ID_PATTERN = /^[a-f0-9]{24}$/i;

// Removes surrounding quotes some .env files keep around values.
const cleanEnvValue = (value) => (value || '').trim().replace(/^["']|["']$/g, '');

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

/* ---------- Sample data, used while USE_DUMMY_MANDI is on ---------- */

// Returns the date that many days before today as YYYY-MM-DD, in India time.
function daysAgo(days) {
  const date = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

// Sample mandis, nearest first. The last one has no prices, like a real mandi can.
const DUMMY_MANDIS = [
  { id: '6a42036c9596217d979efa01', name: 'thrissur apmc', distance_km: 2.4, updatedDaysAgo: 0 },
  { id: '6a42036c9596217d979efa02', name: 'chalakudy market', distance_km: 9.8, updatedDaysAgo: 1 },
  { id: '6a42036c9596217d979efa03', name: 'irinjalakuda market', distance_km: 17.3, updatedDaysAgo: 2 },
  { id: '6a42036c9596217d979efa04', name: 'kunnamkulam market', distance_km: 21.6, updatedDaysAgo: 5 },
  { id: '6a42036c9596217d979efa05', name: 'wadakkanchery market', distance_km: 26.1, updatedDaysAgo: null },
];

// Sample crop prices: [crop, variety, grade, unit, modal, max, min, age in days].
const DUMMY_PRICE_ROWS = [
  ['banana', 'nendran', null, 'Rs/quintal', 4200, 4600, 3800, 0],
  ['banana', 'palayamthodan', null, 'Rs/quintal', 2600, 3000, 2300, 1],
  ['coconut', 'local', null, 'Rs/nag', 28, 32, 24, 0],
  ['copra', 'milling', 'fair average quality', 'Rs/quintal', 13800, 14200, 13400, 2],
  ['paddy', 'jyothi', null, 'Rs/quintal', 2850, 2950, 2750, 1],
  ['pepper', 'black', 'garbled', 'Rs/quintal', 62000, 64000, 60500, 4],
  ['ginger', 'green', null, 'Rs/quintal', 5200, 5800, 4700, 0],
  ['tapioca', 'local', null, 'Rs/quintal', 2400, 2700, 2100, 3],
  ['amla', 'other', 'local', 'Rs/quintal', 4000, 5000, 3000, 1],
  ['tomato', 'hybrid', null, 'Rs/quintal', 1800, 2200, 1500, 0],
  ['bitter gourd', 'local', null, 'Rs/quintal', 3500, 4000, 3000, 6],
  ['jackfruit', 'local', null, 'Rs/nag', 60, 80, 45, 2],
];

// Builds the sample price list for one mandi. Prices shift a little per mandi so each looks different.
function buildDummyPrices(mandiIndex) {
  const factor = 1 + (mandiIndex - 1) * 0.04;
  return DUMMY_PRICE_ROWS.map(([crop, variety, grade, unit, modal, max, min, age], i) => ({
    product_id: `6ae5c1cd3fb31865c9e98${String(100 + mandiIndex * 20 + i).padStart(3, '0')}`,
    crop,
    variety,
    grade,
    unit,
    modal: Math.round(modal * factor),
    max: Math.round(max * factor),
    min: Math.round(min * factor),
    price_date: daysAgo(age),
    age_days: age,
    stale: age > 3,
  }));
}

// Sorts prices the way the Mandi API documents: crop A to Z, by modal price, or newest first.
function sortPrices(prices, sort) {
  const sorted = [...prices];
  if (sort === 'price_high') {
    sorted.sort((a, b) => (b.modal ?? -Infinity) - (a.modal ?? -Infinity));
  } else if (sort === 'price_low') {
    sorted.sort((a, b) => (a.modal ?? Infinity) - (b.modal ?? Infinity));
  } else if (sort === 'newest') {
    sorted.sort((a, b) => (a.age_days ?? Infinity) - (b.age_days ?? Infinity));
  } else {
    sorted.sort((a, b) => a.crop.localeCompare(b.crop));
  }
  return sorted;
}

// Cuts one page out of a list and returns it with pagination in the Mandi API's shape.
function paginate(items, page, limit) {
  const total = items.length;
  return {
    data: items.slice((page - 1) * limit, page * limit),
    pagination: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

/* ---------- Real Mandi API ---------- */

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

/* ---------- Routes ---------- */

// Lists mandis near the signed in farmer's saved location, nearest first.
// Query: search, page, limit, radius_km (all optional).
router.get('/nearby', requireJwtAuth, async (req, res) => {
  const page = toPositiveInt(req.query.page, 1);
  const limit = toPositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const search = toSearchTerm(req.query.search);
  res.set('Cache-Control', 'no-store');

  if (USE_DUMMY_MANDI) {
    const term = search.toLowerCase();
    const mandis = DUMMY_MANDIS.filter((m) => !term || m.name.includes(term)).map((m) =>
      toMandi({ ...m, updated_time: m.updatedDaysAgo === null ? null : daysAgo(m.updatedDaysAgo) }),
    );
    // isSample tells the app to label these mandis as sample data.
    return res.status(200).json({ ...paginate(mandis, page, limit), isSample: true });
  }

  const coordinates = getFarmerCoordinates(req.user);
  if (!coordinates) {
    return res.status(404).json({ message: 'Farmer location is not set' });
  }
  const params = { lat: coordinates.lat, lng: coordinates.lng, page, limit };
  const radius = toPositiveInt(req.query.radius_km, 0, MAX_RADIUS_KM);
  if (radius) {
    params.radius_km = radius;
  }
  if (search) {
    params.search = search;
  }

  try {
    const { data } = await callMandiApi('/v1/mandis/nearby', params);
    return res.status(200).json({
      data: Array.isArray(data?.data) ? data.data.map(toMandi) : [],
      pagination: toPagination(data?.pagination, limit),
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

  if (USE_DUMMY_MANDI) {
    const mandiIndex = DUMMY_MANDIS.findIndex((m) => m.id === mandiId);
    if (mandiIndex === -1) {
      return res.status(404).json({ message: 'Mandi not found' });
    }
    // A mandi with no recent trade has no prices, as the real API can return.
    const all = DUMMY_MANDIS[mandiIndex].updatedDaysAgo === null ? [] : buildDummyPrices(mandiIndex);
    const term = search.toLowerCase();
    const matching = all.filter(
      (p) => !term || p.crop.includes(term) || (p.variety ?? '').toLowerCase().includes(term),
    );
    return res.status(200).json({
      ...paginate(sortPrices(matching, sort).map(toPrice), page, limit),
      isSample: true,
    });
  }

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

module.exports = router;
