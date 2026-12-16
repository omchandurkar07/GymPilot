const { ApiError } = require('../utils/api-error');

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(
        new ApiError(
          422,
          'VALIDATION_ERROR',
          'Please check the submitted fields.',
          result.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        ),
      );
    }

    req.validatedBody = result.data;
    return next();
  };
}

module.exports = { validate };
