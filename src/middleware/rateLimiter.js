const rateLimit = require('express-rate-limit');
const config = require('../config');

/**
 * Per-client rate limiting based on IP address.
 * In production behind a proxy, trust the X-Forwarded-For header.
 */
const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Use API key if provided, otherwise fall back to IP
    return req.headers['x-api-key'] || req.ip;
  },
  message: {
    success: false,
    error: 'Rate limit exceeded. Please try again later.',
    retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
  },
});

module.exports = apiLimiter;
