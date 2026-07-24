const cheerio = require('cheerio');
const config = require('../config');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

/**
 * Audits a URL by fetching it and analyzing response characteristics.
 * Returns a structured report covering performance, SEO, security, and accessibility basics.
 */
const auditUrl = async (url, requestId) => {
  const startTime = Date.now();

  let response;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      config.audit.timeoutMs
    );

    response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'PagePulse/1.0 (URL Audit Service)',
        Accept: 'text/html,application/xhtml+xml,*/*',
      },
    });

    clearTimeout(timeout);
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new AppError(
        `Request timed out after ${config.audit.timeoutMs}ms`,
        504
      );
    }
    if (error.cause?.code === 'ENOTFOUND') {
      throw new AppError(`Domain not found: ${new URL(url).hostname}`, 422);
    }
    if (error.cause?.code === 'ECONNREFUSED') {
      throw new AppError(`Connection refused by ${new URL(url).hostname}`, 422);
    }
    throw new AppError(`Failed to fetch URL: ${error.message}`, 502);
  }

  const responseTimeMs = Date.now() - startTime;
  const body = await response.text();
  const contentLength = parseInt(response.headers.get('content-length'), 10) || Buffer.byteLength(body);
  const contentType = response.headers.get('content-type') || '';

  // Parse HTML if applicable
  const isHtml = contentType.includes('text/html');
  let seo = {};
  let accessibility = {};
  let content = {};

  if (isHtml) {
    const $ = cheerio.load(body);

    // SEO checks
    const title = $('title').first().text().trim();
    const metaDescription = $('meta[name="description"]').attr('content') || '';
    const canonical = $('link[rel="canonical"]').attr('href') || '';
    const h1Tags = $('h1').map((_, el) => $(el).text().trim()).get();
    const ogTitle = $('meta[property="og:title"]').attr('content') || '';
    const ogDescription = $('meta[property="og:description"]').attr('content') || '';
    const ogImage = $('meta[property="og:image"]').attr('content') || '';
    const robots = $('meta[name="robots"]').attr('content') || '';

    seo = {
      title: title || null,
      titleLength: title.length,
      metaDescription: metaDescription || null,
      metaDescriptionLength: metaDescription.length,
      canonical: canonical || null,
      h1Tags,
      h1Count: h1Tags.length,
      openGraph: {
        title: ogTitle || null,
        description: ogDescription || null,
        image: ogImage || null,
      },
      robots: robots || null,
      hasStructuredData: body.includes('application/ld+json'),
    };

    // Basic accessibility checks
    const images = $('img');
    const imagesWithoutAlt = images.filter((_, el) => !$(el).attr('alt')).length;
    const hasLangAttr = !!$('html').attr('lang');
    const hasViewport = !!$('meta[name="viewport"]').attr('content');

    accessibility = {
      imagesTotal: images.length,
      imagesWithoutAlt,
      hasLangAttribute: hasLangAttr,
      hasViewportMeta: hasViewport,
    };

    // Content stats
    const links = $('a[href]');
    const internalLinks = links.filter((_, el) => {
      const href = $(el).attr('href') || '';
      try {
        const linkHost = new URL(href, url).hostname;
        const pageHost = new URL(url).hostname;
        return linkHost === pageHost;
      } catch {
        return href.startsWith('/') || href.startsWith('#');
      }
    }).length;

    content = {
      wordCount: body.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length,
      linkCount: links.length,
      internalLinks,
      externalLinks: links.length - internalLinks,
    };
  }

  // Security headers
  const securityHeaders = {
    strictTransportSecurity: response.headers.get('strict-transport-security') || null,
    contentSecurityPolicy: response.headers.get('content-security-policy') ? 'present' : null,
    xFrameOptions: response.headers.get('x-frame-options') || null,
    xContentTypeOptions: response.headers.get('x-content-type-options') || null,
    referrerPolicy: response.headers.get('referrer-policy') || null,
    permissionsPolicy: response.headers.get('permissions-policy') ? 'present' : null,
  };

  const missingSecurityHeaders = Object.entries(securityHeaders)
    .filter(([, v]) => !v)
    .map(([k]) => k);

  // Performance indicators
  const performance = {
    responseTimeMs,
    contentLength,
    contentType,
    isHttps: url.startsWith('https'),
    serverHeader: response.headers.get('server') || null,
    cacheControl: response.headers.get('cache-control') || null,
    hasCompression: !!response.headers.get('content-encoding'),
  };

  logger.info(
    { requestId, url, responseTimeMs, statusCode: response.status },
    'Audit completed'
  );

  return {
    url,
    finalUrl: response.url,
    redirected: response.redirected,
    statusCode: response.status,
    performance,
    seo: isHtml ? seo : { note: 'Not an HTML page — SEO checks skipped' },
    accessibility: isHtml ? accessibility : { note: 'Not an HTML page' },
    content: isHtml ? content : { note: 'Not an HTML page' },
    security: {
      headers: securityHeaders,
      missingHeaders: missingSecurityHeaders,
      score: Math.round(
        ((6 - missingSecurityHeaders.length) / 6) * 100
      ),
    },
    auditedAt: new Date().toISOString(),
  };
};

module.exports = { auditUrl };
