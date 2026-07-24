const { AuditCache } = require('../src/services/cache');

describe('AuditCache', () => {
  let cache;

  beforeEach(() => {
    cache = new AuditCache({ ttlSeconds: 2, maxEntries: 3 });
  });

  it('should store and retrieve a value', () => {
    cache.set('https://example.com', { statusCode: 200 });
    const result = cache.get('https://example.com');
    expect(result).toEqual({ statusCode: 200 });
  });

  it('should return null for missing keys', () => {
    const result = cache.get('https://nonexistent.com');
    expect(result).toBeNull();
  });

  it('should normalize URLs (case + trailing slash)', () => {
    cache.set('https://Example.Com/', { statusCode: 200 });
    const result = cache.get('https://example.com');
    expect(result).toEqual({ statusCode: 200 });
  });

  it('should expire entries after TTL', async () => {
    cache = new AuditCache({ ttlSeconds: 0.1, maxEntries: 10 }); // 100ms TTL
    cache.set('https://example.com', { statusCode: 200 });

    // Should exist immediately
    expect(cache.get('https://example.com')).toBeTruthy();

    // Wait for expiry
    await new Promise((r) => setTimeout(r, 150));

    expect(cache.get('https://example.com')).toBeNull();
  });

  it('should evict oldest entry when at max capacity', () => {
    cache.set('https://a.com', { id: 'a' });
    cache.set('https://b.com', { id: 'b' });
    cache.set('https://c.com', { id: 'c' });

    // At capacity (3). Adding a 4th should evict 'a'
    cache.set('https://d.com', { id: 'd' });

    expect(cache.get('https://a.com')).toBeNull();
    expect(cache.get('https://d.com')).toEqual({ id: 'd' });
    expect(cache.store.size).toBe(3);
  });

  it('should clear all entries', () => {
    cache.set('https://a.com', { id: 'a' });
    cache.set('https://b.com', { id: 'b' });

    cache.clear();

    expect(cache.get('https://a.com')).toBeNull();
    expect(cache.store.size).toBe(0);
  });

  it('should return correct stats', () => {
    cache.set('https://a.com', { id: 'a' });
    const stats = cache.stats();

    expect(stats.size).toBe(1);
    expect(stats.maxEntries).toBe(3);
    expect(stats.ttlSeconds).toBe(2);
  });
});
