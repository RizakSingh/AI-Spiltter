const { validationResult } = require('express-validator');
const ApiError = require('../utils/apiError');

// Runs after express-validator chains; turns validation errors into a
// consistent ApiError instead of each controller checking manually.
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ApiError(400, 'Validation failed', errors.array());
  }
  next();
};

module.exports = validate;
