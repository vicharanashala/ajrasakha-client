const express = require('express');
const request = require('supertest');

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('@librechat/data-schemas', () => ({ logger: { error: jest.fn() } }));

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
