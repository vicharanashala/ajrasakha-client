const express = require('express');
const request = require('supertest');

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('@librechat/data-schemas', () => ({ logger: { error: jest.fn(), warn: jest.fn() } }));

let mockUser;
jest.mock('~/server/middleware', () => ({
  requireJwtAuth: (req, _res, next) => {
    req.user = mockUser;
    next();
  },
}));

const axios = require('axios');
const router = require('../mandi');

const app = express();
app.use(express.json());
app.use('/api/mandi', router);

const MANDI_ID = '6a42036d9596217d979efcc9';
const pagination = { total: 1, page: 1, limit: 20, total_pages: 1 };

describe('mandi routes', () => {
  beforeEach(() => {
    process.env.MANDI_API_URL = 'http://mandi.test/';
    process.env.MANDI_API_KEY = 'secret';
    process.env.PROXY = '';
    mockUser = { farmerProfile: { location: { latitude: 30.9, longitude: 76.5 } } };
    axios.get.mockReset();
    axios.post.mockReset();
  });

  it('asks the Mandi API for mandis near the farmer, sending the key', async () => {
    const mandi = { id: MANDI_ID, name: 'ropar apmc', distance_km: 1, updated_time: '2026-12-17' };
    axios.get.mockResolvedValue({ data: { data: [mandi], pagination } });

    const res = await request(app).get('/api/mandi/nearby');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [mandi], pagination });
    const [url, options] = axios.get.mock.calls[0];
    expect(url).toBe('http://mandi.test/v1/mandis/nearby');
    expect(options.params).toMatchObject({ lat: 30.9, lng: 76.5 });
    expect(options.headers['X-API-Key']).toBe('secret');
  });

  it('leaves out mandis without prices and pages what is left', async () => {
    const mandi = (name, updated_time) => ({ id: MANDI_ID, name, distance_km: 1, updated_time });
    axios.get
      .mockResolvedValueOnce({
        data: {
          data: [mandi('a', '2026-12-17'), mandi('b', null)],
          pagination: { total_pages: 2 },
        },
      })
      .mockResolvedValueOnce({
        data: { data: [mandi('c', '2026-12-16')], pagination: { total_pages: 2 } },
      });

    const res = await request(app).get('/api/mandi/nearby?page=2&limit=1');

    expect(res.body.data.map((m) => m.name)).toEqual(['c']);
    expect(res.body.pagination).toEqual({ total: 2, page: 2, limit: 1, total_pages: 2 });
  });

  it('translates names once, then answers from memory', async () => {
    process.env.BODHAN_TRANSLATE_API_KEY = 'bodhan';
    axios.post.mockResolvedValue({ data: { choices: [{ message: { content: 'सेब\nधान' } }] } });
    const send = () =>
      request(app)
        .post('/api/mandi/translate')
        .send({ language: 'hi', texts: ['Apple', 'Paddy', 'Apple'] });

    expect((await send()).body.translations).toEqual({ Apple: 'सेब', Paddy: 'धान' });
    expect((await send()).body.translations).toEqual({ Apple: 'सेब', Paddy: 'धान' });
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('transliterates mandi names with their own model and key', async () => {
    process.env.BODHAN_TRANSLATE_API_KEY = 'translate-key';
    process.env.BODHAN_TRANSLITERATE_API_KEY = 'translit-key';
    axios.post.mockImplementation((_url, body) =>
      Promise.resolve({
        data: {
          choices: [{ message: { content: body.model === 'indic-translate' ? 'बैंगन' : 'खरड़' } }],
        },
      }),
    );

    const res = await request(app)
      .post('/api/mandi/translate')
      .send({ language: 'hi', texts: ['Brinjal'], places: ['Kharar'] });

    expect(res.body.translations).toEqual({ Brinjal: 'बैंगन', Kharar: 'खरड़' });
    const calls = axios.post.mock.calls.map(([, body, options]) => [
      body.model,
      options.headers.Authorization,
    ]);
    expect(calls).toEqual([
      ['indic-translate', 'Bearer translate-key'],
      ['indic-transliterate', 'Bearer translit-key'],
    ]);
  });

  it('leaves names in English when lines do not match, and rejects other languages', async () => {
    process.env.BODHAN_TRANSLATE_API_KEY = 'bodhan';
    axios.post.mockResolvedValue({ data: { choices: [{ message: { content: 'एक' } }] } });
    const res = await request(app)
      .post('/api/mandi/translate')
      .send({ language: 'hi', texts: ['Okra', 'Cabbage'] });
    expect(res.body.translations).toEqual({});

    const bad = await request(app).post('/api/mandi/translate').send({ language: 'fr', texts: [] });
    expect(bad.status).toBe(400);
  });

  it('asks for the farm location when none is saved', async () => {
    mockUser = {};
    const res = await request(app).get('/api/mandi/nearby');
    expect(res.status).toBe(404);
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('hides upstream errors from the browser', async () => {
    axios.get.mockRejectedValue({ response: { status: 401, data: { detail: 'bad key' } } });
    const res = await request(app).get(`/api/mandi/${MANDI_ID}/prices`);
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toContain('bad key');
  });
});
