const { auditUrl } = require('../services/auditor');
const { cache } = require('../services/cache');
const { limiter } = require('../services/concurrency');
const logger = require('../utils/logger');

/**
 * POST /api/audit
 * Accepts a URL, returns a comprehensive audit report.
 * Uses caching to avoid refetching within the TTL window.
 * Uses concurrency limiting to prevent overloading outbound connections.
 */
const runAudit = async (req, res, next) => {
  const { url } = req.body;
  const requestId = req.id;

  try {
    // Check cache first
    const cached = cache.get(url);
    if (cached) {
      return res.json({
        success: true,
        data: { ...cached, cached: true },
        requestId,
      });
    }

    // Acquire concurrency slot
    await limiter.acquire();

    let result;
    try {
      result = await auditUrl(url, requestId);
    } finally {
      // Always release the slot, even on error
      limiter.release();
    }

    // Store in cache
    cache.set(url, result);

    res.json({
      success: true,
      data: { ...result, cached: false },
      requestId,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/cache/stats
 * Returns cache and concurrency stats for monitoring.
 */
const getStats = (req, res) => {
  res.json({
    success: true,
    data: {
      cache: cache.stats(),
      concurrency: limiter.stats(),
    },
    requestId: req.id,
  });
};

/**
 * DELETE /api/cache
 * Clears the audit cache. Useful for admin/debugging.
 */
const clearCache = (req, res) => {
  cache.clear();
  logger.info({ requestId: req.id }, 'Cache cleared');
  res.json({
    success: true,
    message: 'Cache cleared',
    requestId: req.id,
  });
};

module.exports = { runAudit, getStats, clearCache };
