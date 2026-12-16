const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { rateLimit } = require('express-rate-limit');

const config = require('./config/env');
const authRoutes = require('./routes/auth.routes');
const gymOpsRoutes = require('./routes/gym-ops.routes');
const managerRoutes = require('./routes/manager.routes');
const ownerRoutes = require('./routes/owner.routes');
const { ApiError } = require('./utils/api-error');
const { requestId } = require('./middleware/request-id');
const { requestLogger } = require('./middleware/request-logger');
const { errorHandler, notFoundHandler } = require('./middleware/error-handler');

function createApp() {
  const app = express();
  const allowedOrigins = new Set(config.corsOrigins);

  app.disable('x-powered-by');
  app.use(requestId);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new ApiError(403, 'CORS_ORIGIN_DENIED', 'This origin is not allowed.'));
      },
    }),
  );
  app.use(express.json({ limit: '250kb' }));
  app.use(requestLogger);
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      limit: 100,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler(req, res) {
        res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests. Try again shortly.',
            details: [],
          },
        });
      },
    }),
  );

  app.get('/health', (req, res) => {
    res.status(200).json({ success: true, data: { status: 'ok' } });
  });

  app.get('/ready', (req, res) => {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        error: {
          code: 'SERVICE_NOT_READY',
          message: 'The database is not connected.',
          details: [],
        },
      });
    }

    return res.status(200).json({ success: true, data: { status: 'ready' } });
  });

  app.get('/api/v1', (req, res) => {
    res.status(200).json({
      success: true,
      data: { name: 'GymPilot API', version: '1' },
    });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/owner', ownerRoutes);
  app.use('/api/v1/manager', managerRoutes);
  app.use('/api/v1', gymOpsRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
