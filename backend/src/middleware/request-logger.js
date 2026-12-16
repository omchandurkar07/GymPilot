function requestLogger(req, res, next) {
  const startedAt = Date.now();

  res.on('finish', () => {
    console.info(
      JSON.stringify({
        level: 'info',
        event: 'http.request',
        requestId: req.requestId,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt,
      }),
    );
  });

  next();
}

module.exports = { requestLogger };
