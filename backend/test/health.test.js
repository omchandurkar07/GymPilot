process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_IDS = 'test-google-client';
process.env.GOOGLE_REDIRECT_URIS = '';
if (!process.env.JWT_ACCESS_SECRET) {
  process.env.JWT_ACCESS_SECRET = 'gympilot-test-only-secret-with-32-chars';
}

const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const request = require('supertest');

const { createApp } = require('../src/app');
const User = require('../src/models/user.model');

const app = createApp();

test('GET /health reports the API is alive', async () => {
  const response = await request(app).get('/health');

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    success: true,
    data: { status: 'ok' },
  });
  assert.ok(response.headers['x-request-id']);
});

test('GET /ready reports unavailable when MongoDB is disconnected', async () => {
  await mongoose.disconnect();
  const response = await request(app).get('/ready');

  assert.equal(response.status, 503);
  assert.equal(response.body.success, false);
  assert.equal(response.body.error.code, 'SERVICE_NOT_READY');
});

test('unknown routes use the standard error envelope', async () => {
  const response = await request(app).get('/unknown');

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
      details: [],
    },
  });
});

test('malformed JSON uses a safe client error response', async () => {
  const response = await request(app)
    .post('/api/v1')
    .set('Content-Type', 'application/json')
    .send('{"invalid":');

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    success: false,
    error: {
      code: 'BAD_REQUEST',
      message: 'The request is invalid.',
      details: [],
    },
  });
});

test('owner registration validates input before touching the database', async () => {
  const response = await request(app)
    .post('/api/v1/auth/register/owner')
    .send({
      fullName: 'A',
      email: 'not-an-email',
      phone: '123',
      password: 'weak',
      gymName: '',
      address: {},
    });

  assert.equal(response.status, 422);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.ok(response.body.error.details.length > 0);
});

test('manager registration validates the requested gym and branch before database access', async () => {
  const response = await request(app)
    .post('/api/v1/auth/register/manager')
    .send({
      fullName: 'Manager Name',
      email: 'manager@example.test',
      phone: '+919876543210',
      password: 'GymPilot123',
      gymName: '',
      requestedBranch: '',
    });

  assert.equal(response.status, 422);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.ok(response.body.error.details.length > 0);
});

test('social registration validates its ticket before any account creation', async () => {
  const response = await request(app)
    .post('/api/v1/auth/social/register')
    .send({
      registrationToken: 'invalid-social-registration-ticket-value',
      role: 'owner',
      fullName: 'Owner Name',
      email: 'owner@example.test',
      phone: '+919876543210',
      gymName: 'Test Gym',
      address: {
        line1: '1 Test Road',
        city: 'Pune',
        state: 'Maharashtra',
        postalCode: '411001',
      },
    });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'SOCIAL_REGISTRATION_EXPIRED');
});

test('social login reports missing provider configuration without attempting an exchange', async () => {
  const response = await request(app)
    .post('/api/v1/auth/social/google')
    .send({
      clientId: 'unconfigured-client',
      code: 'authorization-code',
      codeVerifier: 'a'.repeat(43),
      redirectUri: 'gympilot://oauth/callback',
    });

  assert.equal(response.status, 503);
  assert.equal(response.body.error.code, 'SOCIAL_PROVIDER_NOT_CONFIGURED');
});

test('Google ID-token login validates its request body before token verification', async () => {
  const response = await request(app)
    .post('/api/v1/auth/google')
    .send({ idToken: '', email: 'attacker@example.test', role: 'owner' });

  assert.equal(response.status, 422);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('social login rejects redirect URIs outside the provider allow-list', async () => {
  const response = await request(app)
    .post('/api/v1/auth/social/google')
    .send({
      clientId: 'test-google-client',
      code: 'authorization-code',
      codeVerifier: 'a'.repeat(43),
      redirectUri: 'gympilot://oauth/callback',
    });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'SOCIAL_REDIRECT_URI_INVALID');
});

test('protected auth profile requires a bearer token', async () => {
  const response = await request(app).get('/api/v1/auth/me');

  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, 'UNAUTHENTICATED');
});

test('login endpoint blocks more than five attempts in 15 minutes', async (t) => {
  t.mock.method(User, 'findOne', () => ({
    select: async () => null,
  }));

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'blocked@example.test', password: 'WrongPass1' });
    assert.equal(response.status, 401);
  }

  const blocked = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'blocked@example.test', password: 'WrongPass1' });

  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, 'AUTH_RATE_LIMITED');
  assert.ok(blocked.headers['retry-after']);
});

test('owner registration reports 503 SERVICE_NOT_READY when database is unavailable', async (t) => {
  const dbError = new Error("Operation `users.findOne()` buffering timed out after 10000ms");
  dbError.name = 'MongooseError';
  t.mock.method(User, 'exists', async () => {
    throw dbError;
  });

  const response = await request(app)
    .post('/api/v1/auth/register/owner')
    .send({
      fullName: 'Owner Name',
      email: 'owner@example.test',
      phone: '+919876543210',
      password: 'GymPilot123',
      gymName: 'Test Gym',
      address: {
        line1: '1 Test Road',
        city: 'Pune',
        state: 'Maharashtra',
        postalCode: '411001',
      },
    });

  assert.equal(response.status, 503);
  assert.equal(response.body.error.code, 'SERVICE_NOT_READY');
  assert.equal(
    response.body.error.message,
    'The database is not connected. Start MongoDB and try again.',
  );
});
