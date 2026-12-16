import Constants from 'expo-constants';
import { Platform } from 'react-native';

const metroHost = Constants.expoConfig?.hostUri?.split(':')[0];
const defaultApiHost =
  Platform.OS !== 'web' && metroHost && metroHost !== 'localhost'
    ? metroHost
    : Platform.OS === 'android'
      ? '10.0.2.2'
      : 'localhost';
const defaultApiUrl = `http://${defaultApiHost}:3000/api/v1`;
const REQUEST_TIMEOUT_MS = 15_000;

export const apiBaseUrl = (
  process.env.EXPO_PUBLIC_API_URL?.trim() || defaultApiUrl
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  accessToken?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function apiRequest(path: string, options: RequestOptions = {}): Promise<unknown> {
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.accessToken ? { Authorization: `Bearer ${options.accessToken}` } : {}),
      },
      signal: controller.signal,
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError(
        `The GymPilot API did not respond within ${REQUEST_TIMEOUT_MS / 1000} seconds. Check that the backend is running and your phone is on the same network.`,
        0,
        'REQUEST_TIMEOUT',
      );
    }
    throw new ApiError(
      `Can't reach the GymPilot API at ${apiBaseUrl}. Start the backend and check that your phone and computer share the same network.`,
      0,
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 204) return undefined;

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError('The server returned an invalid response.', response.status, 'INVALID_RESPONSE');
  }

  if (!response.ok) {
    const error = isRecord(payload) && isRecord(payload.error) ? payload.error : {};
    const details =
      Array.isArray(error.details) && error.details.every(isRecord)
        ? error.details
            .filter(
              (detail): detail is Record<string, unknown> =>
                typeof detail.field === 'string' && typeof detail.message === 'string',
            )
            .map((detail) => `${detail.field}: ${detail.message}`)
            .join(' ')
        : '';
    throw new ApiError(
      [typeof error.message === 'string' ? error.message : 'The request could not be completed.', details]
        .filter(Boolean)
        .join(' '),
      response.status,
      typeof error.code === 'string' ? error.code : 'REQUEST_FAILED',
    );
  }

  if (!isRecord(payload) || payload.success !== true || !('data' in payload)) {
    throw new ApiError('The server returned an invalid response.', response.status, 'INVALID_RESPONSE');
  }

  return payload.data;
}
