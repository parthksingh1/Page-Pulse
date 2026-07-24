const pino = require('pino');
const config = require('../config');

const logger = pino({
  level: config.env === 'test' ? 'silent' : 'info',
  transport:
    config.env === 'development'
      ? { target: 'pino-pretty', options: { colorize: true } }
      : undefined,
  base: { service: 'page-pulse' },
});

module.exports = logger;
