const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const requestId = require('./middleware/requestId');
const rateLimiter = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const auditRoutes = require('./routes/audit.routes');
const logger = require('./utils/logger');

const app = express();

// ── Security ────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: config.cors.origin }));

// ── Request tracking ────────────────────────────────────
app.use(requestId);

// ── Request logging ─────────────────────────────────────
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (config.env !== 'test') {
      logger.info({
        requestId: req.id,
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: Date.now() - start,
      });
    }
  });
  next();
});

// ── Rate limiting ───────────────────────────────────────
app.use('/api', rateLimiter);

// ── Body parsing ────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));

// ── Routes ──────────────────────────────────────────────
app.use('/api', auditRoutes);

// ── Health check ────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'page-pulse',
    timestamp: new Date().toISOString(),
    requestId: req.id,
  });
});

// ── Landing page ────────────────────────────────────────
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Page Pulse — URL Audit Service</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f9fafb; color: #111827; }
        .container { max-width: 640px; margin: 80px auto; padding: 0 24px; }
        h1 { font-size: 2rem; font-weight: 700; margin-bottom: 8px; }
        .subtitle { color: #6b7280; margin-bottom: 32px; }
        .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px; margin-bottom: 16px; }
        .card h2 { font-size: 0.875rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; margin-bottom: 12px; }
        code { background: #f3f4f6; padding: 2px 6px; border-radius: 4px; font-size: 0.875rem; }
        pre { background: #1f2937; color: #e5e7eb; padding: 16px; border-radius: 8px; overflow-x: auto; font-size: 0.8rem; line-height: 1.6; margin-top: 8px; }
        .footer { text-align: center; margin-top: 48px; font-size: 0.75rem; color: #9ca3af; }
        .footer a { color: #3b82f6; text-decoration: none; }
        .footer a:hover { text-decoration: underline; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>Page Pulse</h1>
        <p class="subtitle">Production-grade URL audit service</p>

        <div class="card">
          <h2>Audit a URL</h2>
          <p><code>POST /api/audit</code></p>
          <pre>{
  "url": "https://example.com"
}</pre>
        </div>

        <div class="card">
          <h2>Check Service Health</h2>
          <p><code>GET /api/health</code></p>
        </div>

        <div class="card">
          <h2>Cache Stats</h2>
          <p><code>GET /api/cache/stats</code></p>
        </div>

        <p class="footer">
          <a href="https://digitalheroesco.com" target="_blank" rel="noopener noreferrer">
            Built for Digital Heroes Training Task
          </a>
        </p>
      </div>
    </body>
    </html>
  `);
});

// ── 404 ─────────────────────────────────────────────────
app.all('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.originalUrl} not found`,
    requestId: req.id,
  });
});

// ── Error handler ───────────────────────────────────────
app.use(errorHandler);

module.exports = app;
