const mongoose = require('mongoose');
const SocialIdentity = require('../models/social-identity.model');

let pendingConnection = null;

async function connectToDatabase(uri, { quiet = false } = {}) {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (!uri) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'database.not_configured',
        message: 'Set MONGODB_URI to enable database-backed features.',
      }),
    );
    return false;
  }

  if (!pendingConnection) {
    pendingConnection = (async () => {
      try {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
        await SocialIdentity.init();
        console.info(JSON.stringify({ level: 'info', event: 'database.connected' }));
        return true;
      } catch (error) {
        if (!quiet) {
          console.error(
            JSON.stringify({
              level: 'error',
              event: 'database.connection_failed',
              errorName: error instanceof Error ? error.name : 'UnknownError',
            }),
          );
        }
        return false;
      } finally {
        pendingConnection = null;
      }
    })();
  }

  return pendingConnection;
}

module.exports = { connectToDatabase };
