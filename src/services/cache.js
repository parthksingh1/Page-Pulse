const config = require('../config');
const logger = require('../utils/logger');

/**
 * In-memory cache with TTL and max entry limit.
 *
 * Design decision: Using in-memory Map instead of Redis for the current scale.
 * This avoids an external dependency for deployment. For horizontal scaling,
 * swap this module with a Redis-backed implementation (see Task B architecture doc).
 */
class AuditCache {
  constructor(options = {}) {
    this.ttl = (options.ttlSeconds || config.cache.ttlSeconds) * 1000;
    this.maxEntries = options.maxEntries || config.cache.maxEntries;
    this.store = new Map();
  }

  /**
   * Generates a normalized cache key from a URL.
   * Strips trailing slashes and lowercases to avoid duplicate entries.
   */
  _key(url) {
    return url.toLowerCase().replace(/\/+$/, '');
  }

  /**
   * Returns cached result if it exists and hasn't expired.
   */
  get(url) {
    const key = this._key(url);
    const entry = this.store.get(key);

    if (!entry) return null;

    if (Date.now() - entry.timestamp > this.ttl) {
      this.store.delete(key);
      return null;
    }

    logger.info({ url, cacheHit: true }, 'Cache hit');
    return entry.data;
  }

  /**
   * Stores an audit result. Evicts oldest entry if at capacity.
   */
  set(url, data) {
    const key = this._key(url);

    // Evict oldest entry if at max capacity
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      this.store.delete(oldestKey);
    }

    this.store.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  /**
   * Clears the entire cache.
   */
  clear() {
    this.store.clear();
  }

  /**
   * Returns cache stats for monitoring.
   */
  stats() {
    return {
      size: this.store.size,
      maxEntries: this.maxEntries,
      ttlSeconds: this.ttl / 1000,
    };
  }
}

// Singleton instance
const cache = new AuditCache();

module.exports = { AuditCache, cache };
