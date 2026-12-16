const { ApiError } = require('../utils/api-error');

function notFoundHandler(req, res, next) {
  next(new ApiError(404, 'NOT_FOUND', 'The requested resource was not found.'));
}

function isDatabaseUnavailableError(error) {
  const name = error?.name ?? '';
  const message = typeof error?.message === 'string' ? error.message : '';
  return (
    name === 'MongooseServerSelectionError' ||
    name === 'MongoServerSelectionError' ||
    name === 'MongoNotConnectedError' ||
    (name === 'MongooseError' && /buffering timed out|Client must be connected/i.test(message))
  );
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const parserStatus = error?.status ?? error?.statusCode;
  const isClientError = Number.isInteger(parserStatus) && parserStatus >= 400 && parserStatus < 500;
  const isDatabaseDown = !(error instanceof ApiError) && isDatabaseUnavailableError(error);
  const statusCode =
    error instanceof ApiError
      ? error.statusCode
      : isDatabaseDown
        ? 503
        : isClientError
          ? parserStatus
          : 500;
  const code =
    error instanceof ApiError
      ? error.code
      : isDatabaseDown
        ? 'SERVICE_NOT_READY'
        : parserStatus === 413
          ? 'PAYLOAD_TOO_LARGE'
          : isClientError
            ? 'BAD_REQUEST'
            : 'INTERNAL';
  const message =
    error instanceof ApiError
      ? error.message
      : isDatabaseDown
        ? 'The database is not connected. Start MongoDB and try again.'
        : parserStatus === 413
          ? 'The request body is too large.'
          : isClientError
            ? 'The request is invalid.'
            : 'An unexpected server error occurred.';
  const details = error instanceof ApiError ? error.details : [];

  if (statusCode >= 500) {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'http.request_failed',
        requestId: req.requestId,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      }),
    );
  }

  res.status(statusCode).json({
    success: false,
    error: { code, message, details },
  });
}

module.exports = { errorHandler, notFoundHandler };
