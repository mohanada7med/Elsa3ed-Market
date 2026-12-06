import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { validateAndGetEnv } from './env.ts';

const environmentKeys = [
  'NODE_ENV',
  'AUTH_SECRET',
  'JWT_SECRET',
  'MONGODB_URI',
  'MONGODB_CONNECTION_URL',
  'MONGO_URI',
  'DATABASE_URL',
  'CORS_ALLOWED_ORIGINS'
] as const;

const originalEnvironment = new Map(
  environmentKeys.map((key) => [key, process.env[key]])
);

afterEach(() => {
  originalEnvironment.forEach((value, key) => {
    if (value === undefined) delete process.env[key];
    else Reflect.set(process.env, key, value);
  });
});

test('production configuration requires an explicit authentication secret', () => {
  Reflect.set(process.env, 'NODE_ENV', 'production');
  delete process.env.AUTH_SECRET;
  delete process.env.JWT_SECRET;
  delete process.env.MONGODB_URI;
  delete process.env.MONGODB_CONNECTION_URL;
  delete process.env.MONGO_URI;
  delete process.env.DATABASE_URL;
  delete process.env.CORS_ALLOWED_ORIGINS;

  assert.throws(validateAndGetEnv, /AUTH_SECRET is missing/);
});

test('credentialed CORS origins must be valid HTTP origins without paths', () => {
  Reflect.set(process.env, 'NODE_ENV', 'production');
  process.env.AUTH_SECRET = 'test-secret-value-not-used-outside-tests';
  delete process.env.JWT_SECRET;
  process.env.CORS_ALLOWED_ORIGINS = 'https://trusted.example/path';

  assert.throws(validateAndGetEnv, /must be HTTP\(S\) origins without paths/);
});
