const mongoose = require('mongoose');

const config = require('./config/env');
const { connectToDatabase } = require('./config/database');
const { createApp } = require('./app');

async function startServer() {
  let databaseConnected = await connectToDatabase(config.mongoUri);
  if (!databaseConnected && config.nodeEnv === 'production') {
    throw new Error('Production startup requires a MongoDB connection.');
  }

  let isShuttingDown = false;
  let reconnectTimer = null;
  if (!databaseConnected && config.mongoUri) {
    // Keep retrying in development so starting MongoDB later recovers without restarting Node.
    reconnectTimer = setInterval(async () => {
      if (isShuttingDown || databaseConnected) return;
      databaseConnected = await connectToDatabase(config.mongoUri, { quiet: true });
      if (databaseConnected && reconnectTimer) {
        clearInterval(reconnectTimer);
        reconnectTimer = null;
      }
    }, 5000);
    reconnectTimer.unref();
  }

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.info(
      JSON.stringify({
        level: 'info',
        event: 'server.listening',
        port: config.port,
        environment: config.nodeEnv,
      }),
    );
  });

  const shutdown = (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    if (reconnectTimer) {
      clearInterval(reconnectTimer);
      reconnectTimer = null;
    }

    console.info(JSON.stringify({ level: 'info', event: 'server.shutdown', signal }));
    server.close(() => {
      mongoose.disconnect().finally(() => process.exit(0));
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'server.start_failed',
        errorName: error instanceof Error ? error.name : 'UnknownError',
      }),
    );
    process.exitCode = 1;
  });
}

module.exports = { startServer };
