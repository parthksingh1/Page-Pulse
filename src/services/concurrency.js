const config = require('../config');
const AppError = require('../utils/AppError');

/**
 * Semaphore-based concurrency limiter.
 * Prevents the service from being overwhelmed by too many
 * simultaneous outbound HTTP requests during audits.
 */
class ConcurrencyLimiter {
  constructor(maxConcurrent) {
    this.max = maxConcurrent || config.audit.maxConcurrent;
    this.current = 0;
    this.queue = [];
  }

  async acquire() {
    if (this.current < this.max) {
      this.current++;
      return;
    }

    // Wait in queue with a timeout
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        const idx = this.queue.indexOf(resolve);
        if (idx !== -1) this.queue.splice(idx, 1);
        reject(
          new AppError(
            'Service is at capacity. Please retry in a few seconds.',
            503
          )
        );
      }, 30000); // 30s queue timeout

      this.queue.push(() => {
        clearTimeout(timeout);
        resolve();
      });
    });
  }

  release() {
    this.current--;
    if (this.queue.length > 0) {
      this.current++;
      const next = this.queue.shift();
      next();
    }
  }

  stats() {
    return {
      active: this.current,
      queued: this.queue.length,
      max: this.max,
    };
  }
}

const limiter = new ConcurrencyLimiter();

module.exports = { ConcurrencyLimiter, limiter };
