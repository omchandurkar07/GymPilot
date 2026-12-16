const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGODB_URI: z.string().optional(),
  CORS_ORIGINS: z.string().default('http://localhost:8081'),
  JWT_ACCESS_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().email().optional(),
  GOOGLE_CLIENT_IDS: z.string().default(''),
  GOOGLE_REDIRECT_URIS: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  FACEBOOK_APP_ID: z.string().default(''),
  FACEBOOK_APP_SECRET: z.string().optional(),
  FACEBOOK_REDIRECT_URIS: z.string().default(''),
  X_CLIENT_ID: z.string().default(''),
  X_CLIENT_SECRET: z.string().optional(),
  X_REDIRECT_URIS: z.string().default(''),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'configuration.invalid',
      issues: result.error.issues.map(({ path, message }) => ({
        field: path.join('.'),
        message,
      })),
    }),
  );
  process.exit(1);
}

const config = {
  nodeEnv: result.data.NODE_ENV,
  port: result.data.PORT,
  mongoUri: result.data.MONGODB_URI?.trim() || undefined,
  jwtAccessSecret: result.data.JWT_ACCESS_SECRET,
  accessTokenTtl: result.data.ACCESS_TOKEN_TTL,
  refreshTokenTtlDays: result.data.REFRESH_TOKEN_TTL_DAYS,
  smtpHost: result.data.SMTP_HOST?.trim() || undefined,
  smtpPort: result.data.SMTP_PORT,
  smtpSecure: result.data.SMTP_SECURE === 'true',
  smtpUser: result.data.SMTP_USER?.trim() || undefined,
  smtpPassword: result.data.SMTP_PASSWORD || undefined,
  emailFrom: result.data.EMAIL_FROM?.trim() || undefined,
  emailConfigured: Boolean(result.data.SMTP_HOST?.trim() && result.data.EMAIL_FROM?.trim()),
  googleClientIds: parseList(result.data.GOOGLE_CLIENT_IDS),
  googleRedirectUris: parseList(result.data.GOOGLE_REDIRECT_URIS),
  googleClientSecret: result.data.GOOGLE_CLIENT_SECRET || undefined,
  facebookAppId: result.data.FACEBOOK_APP_ID.trim(),
  facebookAppSecret: result.data.FACEBOOK_APP_SECRET || undefined,
  facebookRedirectUris: parseList(result.data.FACEBOOK_REDIRECT_URIS),
  xClientId: result.data.X_CLIENT_ID.trim(),
  xClientSecret: result.data.X_CLIENT_SECRET || undefined,
  xRedirectUris: parseList(result.data.X_REDIRECT_URIS),
  corsOrigins: result.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

function parseList(value) {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

module.exports = config;
