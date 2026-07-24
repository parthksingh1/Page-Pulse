# Page Pulse — URL Audit Service

A production-grade URL audit service that analyzes any webpage for performance, SEO, security headers, and accessibility basics — with caching, rate limiting, concurrency control, and structured logging.

**[Live Demo →](YOUR_DEPLOYED_URL_HERE)**

Built for Digital Heroes Training Task · [digitalheroesco.com](https://digitalheroesco.com)

---

## API Contract

### Audit a URL

```
POST /api/audit
Content-Type: application/json

{
  "url": "https://example.com"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "url": "https://example.com",
    "finalUrl": "https://example.com/",
    "redirected": false,
    "statusCode": 200,
    "performance": {
      "responseTimeMs": 142,
      "contentLength": 1256,
      "contentType": "text/html; charset=UTF-8",
      "isHttps": true,
      "serverHeader": "ECAcc",
      "cacheControl": "max-age=604800",
      "hasCompression": true
    },
    "seo": {
      "title": "Example Domain",
      "titleLength": 14,
      "metaDescription": null,
      "metaDescriptionLength": 0,
      "canonical": null,
      "h1Tags": ["Example Domain"],
      "h1Count": 1,
      "openGraph": { "title": null, "description": null, "image": null },
      "robots": null,
      "hasStructuredData": false
    },
    "accessibility": {
      "imagesTotal": 0,
      "imagesWithoutAlt": 0,
      "hasLangAttribute": false,
      "hasViewportMeta": true
    },
    "content": {
      "wordCount": 28,
      "linkCount": 1,
      "internalLinks": 0,
      "externalLinks": 1
    },
    "security": {
      "headers": {
        "strictTransportSecurity": null,
        "contentSecurityPolicy": null,
        "xFrameOptions": null,
        "xContentTypeOptions": null,
        "referrerPolicy": null,
        "permissionsPolicy": null
      },
      "missingHeaders": ["strictTransportSecurity", "..."],
      "score": 17
    },
    "cached": false,
    "auditedAt": "2026-07-24T10:30:00.000Z"
  },
  "requestId": "abc-123-def"
}
```

### Other Endpoints

| Method | Endpoint          | Description                        |
| ------ | ----------------- | ---------------------------------- |
| GET    | `/api/health`     | Service health check               |
| GET    | `/api/cache/stats`| Cache size + concurrency stats     |
| DELETE | `/api/cache`      | Clear the audit cache              |

### Error Responses

| Code | Meaning                                    |
| ---- | ------------------------------------------ |
| 400  | Validation error (missing/invalid URL)     |
| 422  | Domain not found or connection refused     |
| 429  | Rate limit exceeded                        |
| 502  | Target URL returned an error               |
| 503  | Service at max concurrency, retry later    |
| 504  | Target URL timed out                       |

All error responses include `requestId` for debugging.

---

## Architecture

```
Request → RequestID → RateLimit → Validate → Controller
                                                  │
                                          ┌───────┴────────┐
                                          │  Check Cache   │
                                          │  (in-memory)   │
                                          └───┬───────┬────┘
                                          hit │       │ miss
                                              │       │
                                     return   │  ┌────┴──────────┐
                                     cached   │  │  Acquire       │
                                     result   │  │  Concurrency   │
                                              │  │  Slot          │
                                              │  └────┬──────────┘
                                              │       │
                                              │  ┌────┴──────────┐
                                              │  │  Auditor       │
                                              │  │  (fetch +      │
                                              │  │   parse HTML)  │
                                              │  └────┬──────────┘
                                              │       │
                                              │  ┌────┴──────────┐
                                              │  │  Store in      │
                                              │  │  Cache         │
                                              │  └────┬──────────┘
                                              │       │
                                              └───────┴──→ Response + RequestID
```

### Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| In-memory cache (Map) vs Redis | No external dependency for single-instance deployment. Cache module is swappable — see Task B for Redis-based architecture at scale |
| Semaphore-based concurrency | Prevents the service from opening too many outbound connections simultaneously, which would exhaust file descriptors and slow all requests |
| Cheerio for HTML parsing | Lightweight (~2MB) vs Puppeteer (~300MB). Sufficient for meta/header analysis. No JS execution needed for this audit scope |
| Pino for logging | Structured JSON logs, minimal overhead (~30x faster than Winston), native request ID support |
| No database | Audit results are ephemeral — cached briefly then discarded. No persistence needed at this scale |

---

## What Gets Audited

| Category | Checks |
|----------|--------|
| **Performance** | Response time, content length, HTTPS, compression, cache headers |
| **SEO** | Title, meta description, canonical, h1 count, Open Graph, structured data, robots |
| **Security** | 6 security headers checked, missing headers listed, security score (0-100) |
| **Accessibility** | Images without alt text, lang attribute, viewport meta |
| **Content** | Word count, internal/external link counts |

---

## Setup

```bash
git clone https://github.com/YOUR_USERNAME/page-pulse.git
cd page-pulse
cp .env.example .env
npm install
npm run dev      # Starts on :4000
```

### Run Tests

```bash
npm test
npm run test:coverage
```

### Configuration (.env)

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 4000 | Server port |
| `AUDIT_TIMEOUT_MS` | 10000 | Max time to wait for target URL |
| `MAX_CONCURRENT_AUDITS` | 10 | Max simultaneous outbound requests |
| `CACHE_TTL_SECONDS` | 300 | How long cached results live |
| `CACHE_MAX_ENTRIES` | 500 | Max cached URLs before eviction |
| `RATE_LIMIT_WINDOW_MS` | 900000 | Rate limit window (15 min) |
| `RATE_LIMIT_MAX` | 50 | Max requests per window per client |

---

## Deployment (Render)

1. Create Web Service → connect GitHub repo
2. Build Command: `npm install`
3. Start Command: `npm start`
4. Environment: set `NODE_ENV=production`
5. No database needed

---

## Project Structure

```
page-pulse/
├── src/
│   ├── config/index.js          # Environment config
│   ├── middleware/
│   │   ├── requestId.js         # UUID per request
│   │   ├── rateLimiter.js       # Per-client rate limiting
│   │   ├── validate.js          # Input validation rules
│   │   └── errorHandler.js      # Centralized error handling
│   ├── services/
│   │   ├── auditor.js           # Core audit logic
│   │   ├── cache.js             # In-memory TTL cache
│   │   └── concurrency.js       # Semaphore limiter
│   ├── controllers/
│   │   └── audit.controller.js  # Request orchestration
│   ├── routes/
│   │   └── audit.routes.js      # Route definitions
│   ├── utils/
│   │   ├── logger.js            # Pino structured logger
│   │   └── AppError.js          # Custom error class
│   ├── app.js                   # Express setup
│   └── server.js                # Entry point
├── tests/
│   ├── audit.test.js            # API integration tests
│   ├── cache.test.js            # Cache unit tests
│   └── concurrency.test.js      # Limiter unit tests
├── .github/workflows/ci.yml     # GitHub Actions CI
└── README.md
```

---

## License

Built as a qualification task for Digital Heroes. All rights reserved.
