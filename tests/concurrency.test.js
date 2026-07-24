const { ConcurrencyLimiter } = require('../src/services/concurrency');

describe('ConcurrencyLimiter', () => {
  it('should allow requests up to max concurrent', async () => {
    const limiter = new ConcurrencyLimiter(2);

    await limiter.acquire(); // slot 1
    await limiter.acquire(); // slot 2

    expect(limiter.stats().active).toBe(2);

    limiter.release();
    limiter.release();
    expect(limiter.stats().active).toBe(0);
  });

  it('should queue requests beyond max and release them in order', async () => {
    const limiter = new ConcurrencyLimiter(1);
    const order = [];

    await limiter.acquire();
    order.push('first');

    // This will queue
    const secondPromise = limiter.acquire().then(() => order.push('second'));

    expect(limiter.stats().queued).toBe(1);

    // Release first slot → second should proceed
    limiter.release();
    await secondPromise;

    expect(order).toEqual(['first', 'second']);
    limiter.release();
  });

  it('should report correct stats', () => {
    const limiter = new ConcurrencyLimiter(5);
    const stats = limiter.stats();

    expect(stats.active).toBe(0);
    expect(stats.queued).toBe(0);
    expect(stats.max).toBe(5);
  });
});
