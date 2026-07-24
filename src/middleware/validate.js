const { body, validationResult } = require('express-validator');

const auditRules = [
  body('url')
    .trim()
    .notEmpty()
    .withMessage('URL is required')
    .isURL({ require_protocol: true, protocols: ['http', 'https'] })
    .withMessage('A valid URL with http:// or https:// protocol is required'),
];

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      errors: errors.array().map((e) => ({
        field: e.path,
        message: e.msg,
      })),
      requestId: req.id,
    });
  }
  next();
};

module.exports = { auditRules, validate };
