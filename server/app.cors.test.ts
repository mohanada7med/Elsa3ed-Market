import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRequestOrigins } from './app.ts';

function createMockReq(headers: Record<string, string>, protocol = 'http') {
  const lowered = new Map<string, string>(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );
  return {
    protocol,
    get(name: string) {
      return lowered.get(name.toLowerCase());
    }
  } as any;
}

test('resolveRequestOrigins honors X-Forwarded-Host and X-Forwarded-Proto behind reverse proxy', () => {
  const req = createMockReq(
    {
      host: 'localhost:3000',
      'x-forwarded-host': 'ais-dev-example.europe-west2.run.app',
      'x-forwarded-proto': 'https'
    },
    'https'
  );

  const origins = resolveRequestOrigins(req);
  assert.equal(origins.has('https://ais-dev-example.europe-west2.run.app'), true);
  assert.equal(origins.has('https://evil.example.com'), false);
});

test('resolveRequestOrigins supports direct localhost requests without proxy headers', () => {
  const req = createMockReq({ host: 'localhost:3000' }, 'http');
  const origins = resolveRequestOrigins(req);

  assert.equal(origins.has('http://localhost:3000'), true);
  assert.equal(origins.has('https://localhost:3000'), false);
});

test('resolveRequestOrigins supports multi-hop X-Forwarded-Host and X-Forwarded-Proto headers', () => {
  const req = createMockReq(
    {
      host: '127.0.0.1:3000',
      'x-forwarded-host': 'waaaaah.vercel.app, internal.proxy',
      'x-forwarded-proto': 'https, http'
    },
    'http'
  );

  const origins = resolveRequestOrigins(req);
  assert.equal(origins.has('https://waaaaah.vercel.app'), true);
  assert.equal(origins.has('https://attacker.com'), false);
});
