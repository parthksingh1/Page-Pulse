const request = require('supertest');
const app = require('../src/app');
const { cache } = require('../src/services/cache');

beforeEach(() => {
  cache.clear();
});

describe('POST /api/audit', () => {
  it('should reject request without URL', async () => {
    const res = await request(app).post('/api/audit').send({});

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors[0].field).toBe('url');
  });

  it('should reject invalid URL format', async () => {
    const res = await request(app)
      .post('/api/audit')
      .send({ url: 'not-a-url' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('should reject URL without protocol', async () => {
    const res = await request(app)
      .post('/api/audit')
      .send({ url: 'example.com' });

    expect(res.status).toBe(400);
  });

  it('should successfully audit a live URL', async () => {
    const res = await request(app)
      .post('/api/audit')
      .send({ url: 'https://example.com' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.url).toBe('https://example.com');
    expect(res.body.data.statusCode).toBe(200);
    expect(res.body.data.performance).toBeDefined();
    expect(res.body.data.performance.responseTimeMs).toBeGreaterThan(0);
    expect(res.body.data.security).toBeDefined();
    expect(res.body.data.cached).toBe(false);
    expect(res.body.requestId).toBeDefined();
  }, 15000);

  it('should return cached result for repeat requests', async () => {
    // First request — fresh
    const first = await request(app)
      .post('/api/audit')
      .send({ url: 'https://example.com' });

    expect(first.body.data.cached).toBe(false);

    // Second request — should come from cache
    const second = await request(app)
      .post('/api/audit')
      .send({ url: 'https://example.com' });

    expect(second.status).toBe(200);
    expect(second.body.data.cached).toBe(true);
  }, 15000);

  it('should handle unreachable domains gracefully', async () => {
    const res = await request(app)
      .post('/api/audit')
      .send({ url: 'https://this-domain-definitely-does-not-exist-xyz123.com' });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.requestId).toBeDefined();
  }, 15000);

  it('should include request ID in all responses', async () => {
    const customId = 'test-request-123';
    const res = await request(app)
      .post('/api/audit')
      .set('X-Request-ID', customId)
      .send({ url: 'https://example.com' });

    expect(res.headers['x-request-id']).toBe(customId);
    expect(res.body.requestId).toBe(customId);
  }, 15000);
});

describe('GET /api/health', () => {
  it('should return ok status', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('page-pulse');
  });
});

describe('GET /api/cache/stats', () => {
  it('should return cache and concurrency stats', async () => {
    const res = await request(app).get('/api/cache/stats');

    expect(res.status).toBe(200);
    expect(res.body.data.cache).toBeDefined();
    expect(res.body.data.cache.size).toBeDefined();
    expect(res.body.data.concurrency).toBeDefined();
  });
});

describe('DELETE /api/cache', () => {
  it('should clear the cache', async () => {
    // Populate cache
    cache.set('https://test.com', { data: 'test' });
    expect(cache.stats().size).toBe(1);

    const res = await request(app).delete('/api/cache');

    expect(res.status).toBe(200);
    expect(cache.stats().size).toBe(0);
  });
});

describe('404 handling', () => {
  it('should return 404 for unknown API routes', async () => {
    const res = await request(app).get('/api/nonexistent');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
