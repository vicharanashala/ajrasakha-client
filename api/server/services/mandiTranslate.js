const axios = require('axios');
const { logger } = require('@librechat/data-schemas');

// Puts the English names on the mandi page into the farmer's language with Bodhan AI: crops,
// varieties, grades and units are translated; mandi names are places, so they are only
// transliterated. Names repeat across farmers, so each is done once and kept in memory.
const BODHAN_URL = 'https://api.bodhan.ai/v1/chat/completions';
const REQUEST_TIMEOUT_MS = 15000;
const NAMES_PER_REQUEST = 40;
const MAX_CACHED_NAMES = 20000;

// Target language codes Bodhan accepts for the app's Indian languages.
const LANGUAGES = new Set(
  'as bn brx doi gu hi kn kok ks mai ml mni-Beng mr ne or pa sa sat sd-Arab ta te ur'.split(' '),
);

// Each kind of work is its own Bodhan model with its own key.
const MODELS = {
  translate: { model: 'indic-translate', keyName: 'BODHAN_TRANSLATE_API_KEY' },
  transliterate: { model: 'indic-transliterate', keyName: 'BODHAN_TRANSLITERATE_API_KEY' },
};

const cache = new Map();

async function requestBatch(names, language, model, apiKey) {
  const { data } = await axios.post(
    BODHAN_URL,
    {
      model,
      messages: [{ role: 'user', content: names.join('\n') }],
      target_language: language,
      script: 'native',
    },
    { headers: { Authorization: `Bearer ${apiKey}` }, timeout: REQUEST_TIMEOUT_MS },
  );
  const lines = String(data?.choices?.[0]?.message?.content ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  // One line must come back per name, or they cannot be matched up.
  if (lines.length !== names.length) {
    throw new Error(`expected ${names.length} lines, got ${lines.length}`);
  }
  return lines;
}

// Returns { english: converted } for the names it could do, by 'translate' or 'transliterate'.
// The page shows the rest in English, so a missing key, a rate limit or an outage never
// breaks it.
async function translateNames(names, language, kind = 'translate') {
  const { model, keyName } = MODELS[kind];
  const translations = {};
  const missing = [];
  for (const name of new Set(names)) {
    const cached = cache.get(`${kind}|${language}|${name}`);
    if (cached) {
      translations[name] = cached;
    } else {
      missing.push(name);
    }
  }
  const apiKey = (process.env[keyName] || '').trim();
  if (!apiKey) {
    return translations;
  }
  try {
    for (let start = 0; start < missing.length; start += NAMES_PER_REQUEST) {
      const batch = missing.slice(start, start + NAMES_PER_REQUEST);
      const lines = await requestBatch(batch, language, model, apiKey);
      if (cache.size + batch.length > MAX_CACHED_NAMES) {
        cache.clear();
      }
      batch.forEach((name, i) => {
        cache.set(`${kind}|${language}|${name}`, lines[i]);
        translations[name] = lines[i];
      });
    }
  } catch (error) {
    logger.warn(`[mandi] ${kind} failed`, {
      status: error.response?.status,
      message: error.message,
    });
  }
  return translations;
}

module.exports = { LANGUAGES, translateNames };
