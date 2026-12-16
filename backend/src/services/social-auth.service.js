const { OAuth2Client } = require('google-auth-library');

const config = require('../config/env');
const authService = require('./auth.service');
const { ApiError } = require('../utils/api-error');

const PROVIDER_CONFIG = {
  google: {
    clientId: (clientId) => config.googleClientIds.includes(clientId),
    redirectUris: config.googleRedirectUris,
  },
  facebook: {
    clientId: (clientId) => clientId === config.facebookAppId && Boolean(config.facebookAppId),
    redirectUris: config.facebookRedirectUris,
  },
  x: {
    clientId: (clientId) => clientId === config.xClientId && Boolean(config.xClientId),
    redirectUris: config.xRedirectUris,
  },
};

function providerUnavailable(provider) {
  return new ApiError(
    503,
    'SOCIAL_PROVIDER_NOT_CONFIGURED',
    `${provider} sign-in is not configured on the GymPilot backend.`,
  );
}

function isProviderResponse(value) {
  return typeof value === 'object' && value !== null;
}

async function requestProvider(url, options) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...options?.headers,
      },
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !isProviderResponse(body)) {
      throw new ApiError(401, 'SOCIAL_AUTH_FAILED', 'The identity provider could not verify this sign-in.');
    }
    return body;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      502,
      'SOCIAL_PROVIDER_UNAVAILABLE',
      'The identity provider could not be reached. Try again shortly.',
    );
  } finally {
    clearTimeout(timeout);
  }
}

function getProviderConfig(provider, input) {
  const providerConfig = PROVIDER_CONFIG[provider];
  if (!providerConfig || !providerConfig.clientId(input.clientId)) {
    throw providerUnavailable(provider);
  }
  if (!providerConfig.redirectUris.includes(input.redirectUri)) {
    throw new ApiError(400, 'SOCIAL_REDIRECT_URI_INVALID', 'The sign-in redirect URI is not configured.');
  }
  if (provider === 'facebook' && !config.facebookAppSecret) {
    throw providerUnavailable(provider);
  }
  if (provider === 'google' && !config.googleClientIds.length) {
    throw providerUnavailable(provider);
  }
  return providerConfig;
}

async function exchangeCode(provider, input) {
  getProviderConfig(provider, input);
  const form = new URLSearchParams({
    client_id: input.clientId,
    code: input.code,
    redirect_uri: input.redirectUri,
  });

  if (provider === 'google') {
    form.set('grant_type', 'authorization_code');
    if (config.googleClientSecret) form.set('client_secret', config.googleClientSecret);
    form.set('code_verifier', input.codeVerifier);
    return requestProvider('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
    });
  }

  if (provider === 'facebook') {
    form.set('client_secret', config.facebookAppSecret);
    form.set('grant_type', 'authorization_code');
    form.set('code_verifier', input.codeVerifier);
    const tokenUrl = new URL('https://graph.facebook.com/v22.0/oauth/access_token');
    for (const [key, value] of form) tokenUrl.searchParams.set(key, value);
    return requestProvider(tokenUrl.toString());
  }

  form.set('grant_type', 'authorization_code');
  form.set('code_verifier', input.codeVerifier);
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
  if (config.xClientSecret) {
    headers.Authorization = `Basic ${Buffer.from(`${input.clientId}:${config.xClientSecret}`).toString('base64')}`;
  }
  return requestProvider('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers,
    body: form,
  });
}

async function verifyGoogle(tokenResponse, clientId) {
  if (typeof tokenResponse.id_token !== 'string') {
    throw new ApiError(401, 'SOCIAL_AUTH_FAILED', 'Google did not return a valid identity token.');
  }

  let payload;
  try {
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({
      idToken: tokenResponse.id_token,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'SOCIAL_AUTH_FAILED', 'Google could not verify this sign-in.');
  }

  if (
    !payload?.sub ||
    !payload.email ||
    payload.email_verified !== true
  ) {
    throw new ApiError(401, 'SOCIAL_PROFILE_INCOMPLETE', 'Use a Google account with a verified email and profile name.');
  }

  return {
    provider: 'google',
    providerId: payload.sub,
    email: payload.email.toLowerCase(),
    emailVerified: true,
    fullName: payload.name || payload.given_name || '',
  };
}

async function signInWithGoogleIdToken(idToken, deviceInfo) {
  if (!config.googleClientIds.length) {
    throw providerUnavailable('Google');
  }

  let payload;
  try {
    const client = new OAuth2Client();
    const ticket = await client.verifyIdToken({
      idToken,
      audience: config.googleClientIds,
    });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(
      401,
      'GOOGLE_ID_TOKEN_INVALID',
      'The Google sign-in token is invalid or expired. Try again.',
    );
  }

  const validIssuer =
    payload?.iss === 'accounts.google.com' ||
    payload?.iss === 'https://accounts.google.com';
  const tokenAudiences =
    typeof payload?.aud === 'string'
      ? [payload.aud]
      : Array.isArray(payload?.aud) && payload.aud.every((audience) => typeof audience === 'string')
        ? payload.aud
        : [];
  const validAudience =
    tokenAudiences.some((audience) => config.googleClientIds.includes(audience)) &&
    (tokenAudiences.length === 1 ||
      (tokenAudiences.length > 1 &&
        typeof payload?.azp === 'string' &&
        config.googleClientIds.includes(payload.azp)));
  if (
    !validIssuer ||
    !validAudience ||
    typeof payload?.sub !== 'string' ||
    typeof payload.email !== 'string' ||
    payload.email_verified !== true
  ) {
    throw new ApiError(
      401,
      'GOOGLE_IDENTITY_INVALID',
      'Google did not return a verified account identity.',
    );
  }

  return authService.signInWithSocialIdentity(
    {
      provider: 'google',
      providerId: payload.sub,
      email: payload.email.toLowerCase(),
      emailVerified: true,
      fullName: payload.name || payload.given_name || '',
    },
    deviceInfo,
  );
}

async function verifyFacebook(tokenResponse) {
  if (typeof tokenResponse.access_token !== 'string') {
    throw new ApiError(401, 'SOCIAL_AUTH_FAILED', 'Facebook did not return a valid sign-in token.');
  }

  const appToken = `${config.facebookAppId}|${config.facebookAppSecret}`;
  const debugUrl = new URL('https://graph.facebook.com/v22.0/debug_token');
  debugUrl.searchParams.set('input_token', tokenResponse.access_token);
  debugUrl.searchParams.set('access_token', appToken);
  const debugResponse = await requestProvider(debugUrl.toString());
  const tokenData = debugResponse.data;
  if (
    !isProviderResponse(tokenData) ||
    tokenData.is_valid !== true ||
    tokenData.app_id !== config.facebookAppId ||
    typeof tokenData.user_id !== 'string'
  ) {
    throw new ApiError(401, 'SOCIAL_AUTH_FAILED', 'Facebook could not verify this sign-in.');
  }

  const profileUrl = new URL('https://graph.facebook.com/v22.0/me');
  profileUrl.searchParams.set('fields', 'id,name,email');
  profileUrl.searchParams.set('access_token', tokenResponse.access_token);
  const profile = await requestProvider(profileUrl.toString());
  const email =
    typeof profile.email === 'string' && profile.email.trim()
      ? profile.email.trim().toLowerCase()
      : undefined;
  if (
    profile.id !== tokenData.user_id ||
    typeof profile.name !== 'string'
  ) {
    throw new ApiError(401, 'SOCIAL_PROFILE_INCOMPLETE', 'Facebook did not return a usable profile name.');
  }

  return {
    provider: 'facebook',
    providerId: profile.id,
    email,
    emailVerified: Boolean(email),
    fullName: typeof profile.name === 'string' ? profile.name : '',
  };
}

async function verifyX(tokenResponse) {
  if (typeof tokenResponse.access_token !== 'string') {
    throw new ApiError(401, 'SOCIAL_AUTH_FAILED', 'X did not return a valid sign-in token.');
  }

  const profileUrl = new URL('https://api.x.com/2/users/me');
  profileUrl.searchParams.set('user.fields', 'name,username');
  const profileResponse = await requestProvider(profileUrl.toString(), {
    headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
  });
  const profile = profileResponse.data;
  if (!isProviderResponse(profile) || typeof profile.id !== 'string') {
    throw new ApiError(401, 'SOCIAL_PROFILE_INCOMPLETE', 'X did not return a usable profile.');
  }

  const fullName =
    typeof profile.name === 'string' && profile.name.trim()
      ? profile.name.trim()
      : typeof profile.username === 'string'
        ? profile.username.trim()
        : '';

  return {
    provider: 'x',
    providerId: profile.id,
    email: undefined,
    emailVerified: false,
    fullName,
  };
}

async function signIn(provider, input, deviceInfo) {
  if (!PROVIDER_CONFIG[provider]) {
    throw new ApiError(400, 'SOCIAL_PROVIDER_UNSUPPORTED', 'This social sign-in provider is not supported.');
  }

  const tokenResponse = await exchangeCode(provider, input);
  const identity =
    provider === 'google'
      ? await verifyGoogle(tokenResponse, input.clientId)
      : provider === 'facebook'
        ? await verifyFacebook(tokenResponse)
        : await verifyX(tokenResponse);

  return authService.signInWithSocialIdentity(identity, deviceInfo);
}

module.exports = { signIn, signInWithGoogleIdToken };
