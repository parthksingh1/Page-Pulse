const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 4000,

  audit: {
    timeoutMs: parseInt(process.env.AUDIT_TIMEOUT_MS, 10) || 10000,
    maxConcurrent: parseInt(process.env.MAX_CONCURRENT_AUDITS, 10) || 10,
    maxRedirects: 5,
  },

  cache: {
    ttlSeconds: parseInt(process.env.CACHE_TTL_SECONDS, 10) || 300, // 5 min default
    maxEntries: parseInt(process.env.CACHE_MAX_ENTRIES, 10) || 500,
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX, 10) || 50,
  },

  cors: {
    origin: process.env.CORS_ORIGIN || '*',
  },
};

module.exports = config;
