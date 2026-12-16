process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'gympilot-test-only-secret-with-32-chars';
process.env.GOOGLE_CLIENT_IDS = 'test-google-client';
process.env.GOOGLE_REDIRECT_URIS = 'gympilot://oauth/callback';
process.env.FACEBOOK_APP_ID = 'test-facebook-app';
process.env.FACEBOOK_APP_SECRET = 'test-facebook-secret';
process.env.FACEBOOK_REDIRECT_URIS = 'gympilot://oauth/callback';
process.env.X_CLIENT_ID = 'test-x-client';
process.env.X_REDIRECT_URIS = 'gympilot://oauth/callback';

const assert = require('node:assert/strict');
const test = require('node:test');
const { OAuth2Client } = require('google-auth-library');

const authService = require('../src/services/auth.service');
const socialAuthService = require('../src/services/social-auth.service');

function providerResponse(body) {
  return {
    ok: true,
    json: async () => body,
  };
}

function authorizationInput(clientId) {
  return {
    clientId,
    code: 'one-time-code',
    codeVerifier: 'a'.repeat(43),
    redirectUri: 'gympilot://oauth/callback',
  };
}

test('Google OAuth exchanges the code and accepts only a verified ID-token identity', async (t) => {
  let verifiedIdentity;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://oauth2.googleapis.com/token');
    assert.equal(options.method, 'POST');
    const body = new URLSearchParams(options.body);
    assert.equal(body.get('client_id'), 'test-google-client');
    assert.equal(body.get('code_verifier'), 'a'.repeat(43));
    return providerResponse({ id_token: 'verified-google-id-token' });
  });
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ idToken, audience }) => {
    assert.equal(idToken, 'verified-google-id-token');
    assert.equal(audience, 'test-google-client');
    return {
      getPayload: () => ({
        sub: 'google-subject',
        email: 'google@example.test',
        email_verified: true,
        name: 'Google User',
      }),
    };
  });
  t.mock.method(authService, 'signInWithSocialIdentity', async (identity) => {
    verifiedIdentity = identity;
    return identity;
  });

  await socialAuthService.signIn('google', authorizationInput('test-google-client'), 'test-agent');

  assert.deepEqual(verifiedIdentity, {
    provider: 'google',
    providerId: 'google-subject',
    email: 'google@example.test',
    emailVerified: true,
    fullName: 'Google User',
  });
});

test('native Google sign-in verifies the ID-token audience and builds identity from Google claims', async (t) => {
  let verifiedIdentity;
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ idToken, audience }) => {
    assert.equal(idToken, 'native-google-id-token');
    assert.deepEqual(audience, ['test-google-client']);
    return {
      getPayload: () => ({
        iss: 'https://accounts.google.com',
        aud: 'test-google-client',
        sub: 'native-google-subject',
        email: 'native@example.test',
        email_verified: true,
        name: 'Native Google User',
      }),
    };
  });
  t.mock.method(authService, 'signInWithSocialIdentity', async (identity, deviceInfo) => {
    verifiedIdentity = { identity, deviceInfo };
    return identity;
  });

  await socialAuthService.signInWithGoogleIdToken('native-google-id-token', 'test-agent');

  assert.deepEqual(verifiedIdentity, {
    identity: {
      provider: 'google',
      providerId: 'native-google-subject',
      email: 'native@example.test',
      emailVerified: true,
      fullName: 'Native Google User',
    },
    deviceInfo: 'test-agent',
  });
});

test('native Google sign-in rejects expired or invalid ID tokens', async (t) => {
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async () => {
    throw new Error('Token expired');
  });

  await assert.rejects(
    socialAuthService.signInWithGoogleIdToken('expired-google-id-token', 'test-agent'),
    { code: 'GOOGLE_ID_TOKEN_INVALID' },
  );
});

test('native Google sign-in rejects an ID token with an unexpected issuer', async (t) => {
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async () => ({
    getPayload: () => ({
      iss: 'https://attacker.example',
      aud: 'test-google-client',
      sub: 'unexpected-subject',
      email: 'attacker@example.test',
      email_verified: true,
    }),
  }));
  t.mock.method(authService, 'signInWithSocialIdentity', async () => {
    assert.fail('Untrusted identity must not reach GymPilot account linking.');
  });

  await assert.rejects(
    socialAuthService.signInWithGoogleIdToken('wrong-issuer-token', 'test-agent'),
    { code: 'GOOGLE_IDENTITY_INVALID' },
  );
});

test('native Google sign-in rejects an ID token with an unexpected audience', async (t) => {
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async () => ({
    getPayload: () => ({
      iss: 'https://accounts.google.com',
      aud: 'different-google-client',
      sub: 'unexpected-subject',
      email: 'attacker@example.test',
      email_verified: true,
    }),
  }));
  t.mock.method(authService, 'signInWithSocialIdentity', async () => {
    assert.fail('Tokens for another audience must not reach GymPilot account linking.');
  });

  await assert.rejects(
    socialAuthService.signInWithGoogleIdToken('wrong-audience-token', 'test-agent'),
    { code: 'GOOGLE_IDENTITY_INVALID' },
  );
});

test('Facebook OAuth checks that the access token belongs to this app before accepting its profile', async (t) => {
  const requestedUrls = [];
  let verifiedIdentity;
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input);
    requestedUrls.push(url);
    if (url.pathname.endsWith('/oauth/access_token')) {
      assert.equal(url.searchParams.get('client_id'), 'test-facebook-app');
      assert.equal(url.searchParams.get('client_secret'), 'test-facebook-secret');
      return providerResponse({ access_token: 'facebook-access-token' });
    }
    if (url.pathname.endsWith('/debug_token')) {
      assert.equal(url.searchParams.get('input_token'), 'facebook-access-token');
      assert.equal(
        url.searchParams.get('access_token'),
        'test-facebook-app|test-facebook-secret',
      );
      return providerResponse({
        data: { is_valid: true, app_id: 'test-facebook-app', user_id: 'facebook-user' },
      });
    }
    return providerResponse({
      id: 'facebook-user',
      name: 'Facebook User',
      email: 'facebook@example.test',
    });
  });
  t.mock.method(authService, 'signInWithSocialIdentity', async (identity) => {
    verifiedIdentity = identity;
    return identity;
  });

  await socialAuthService.signIn('facebook', authorizationInput('test-facebook-app'), 'test-agent');

  assert.equal(requestedUrls.length, 3);
  assert.deepEqual(verifiedIdentity, {
    provider: 'facebook',
    providerId: 'facebook-user',
    email: 'facebook@example.test',
    emailVerified: true,
    fullName: 'Facebook User',
  });
});

test('Facebook rejects a valid token issued to a different application', async (t) => {
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input);
    if (url.pathname.endsWith('/oauth/access_token')) {
      return providerResponse({ access_token: 'facebook-access-token' });
    }
    return providerResponse({
      data: { is_valid: true, app_id: 'different-app', user_id: 'facebook-user' },
    });
  });

  await assert.rejects(
    socialAuthService.signIn('facebook', authorizationInput('test-facebook-app'), 'test-agent'),
    { code: 'SOCIAL_AUTH_FAILED' },
  );
});

test('X exchanges a PKCE code and resolves the authenticated provider ID server-side', async (t) => {
  let verifiedIdentity;
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    if (input === 'https://api.x.com/2/oauth2/token') {
      const body = new URLSearchParams(options.body);
      assert.equal(body.get('grant_type'), 'authorization_code');
      assert.equal(body.get('client_id'), 'test-x-client');
      assert.equal(body.get('code_verifier'), 'a'.repeat(43));
      return providerResponse({ access_token: 'x-access-token' });
    }
    assert.equal(options.headers.Authorization, 'Bearer x-access-token');
    return providerResponse({ data: { id: 'x-user-id', name: 'X User' } });
  });
  t.mock.method(authService, 'signInWithSocialIdentity', async (identity) => {
    verifiedIdentity = identity;
    return identity;
  });

  await socialAuthService.signIn('x', authorizationInput('test-x-client'), 'test-agent');

  assert.deepEqual(verifiedIdentity, {
    provider: 'x',
    providerId: 'x-user-id',
    email: undefined,
    emailVerified: false,
    fullName: 'X User',
  });
});
