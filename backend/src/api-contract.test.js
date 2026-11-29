import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createApp } from './app.js';
import { authRoutes } from './routes/auth.js';
import { portalRoutes } from './routes/portal.js';
import { healthRoutes } from './routes/health.js';
import { memoryDatabase } from './test-support/memoryDatabase.js';

const portalEndpoints = [
  ['GET', '/workspace'],
  ['GET', '/students/:studentId/reviews'],
  ['PUT', '/profile'],
  ['PUT', '/skills'],
  ['PUT', '/settings'],
  ['POST', '/connections'],
  ['PATCH', '/connections/:id'],
  ['POST', '/messages'],
  ['POST', '/sessions'],
  ['PATCH', '/sessions/:id'],
  ['POST', '/reviews'],
  ['POST', '/notifications/read'],
];

test('API exposes the expected endpoint URLs and methods', () => {
  const endpoints = (prefix, router) =>
    router.stack
      .filter((layer) => layer.route)
      .flatMap((layer) =>
        Object.keys(layer.route.methods).map(
          (method) => `${method.toUpperCase()} ${prefix}${layer.route.path}`,
        ),
      );
  const actual = [
    ...endpoints('/api/auth', authRoutes()),
    ...endpoints('/api/portal', portalRoutes()),
    ...endpoints('/api', healthRoutes()),
  ];
  const expected = [
    'GET /api/health',
    'POST /api/auth/register',
    'POST /api/auth/login',
    'GET /api/auth/me',
    'POST /api/auth/logout',
    'POST /api/auth/change-password',
    'POST /api/auth/forgot-password',
    'POST /api/auth/reset-password',
    ...portalEndpoints.map(([method, path]) => `${method} /api/portal${path}`),
  ];
  assert.deepEqual(actual.sort(), expected.sort());
});

test('protected endpoints, request checks and error response formats stay unchanged', async () => {
  const app = createApp();
  app.locals.db = memoryDatabase();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const previousOrigin = process.env.APP_URL;
  process.env.APP_URL = origin;
  async function expect(path, status, body, options = {}) {
    const response = await fetch(origin + path, {
      ...options,
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
    assert.equal(response.status, status, path);
    assert.deepEqual(await response.json(), body, path);
    return response;
  }
  try {
    await expect('/api/health', 200, {
      status: 'ok',
      message: 'SkillSwap API is running',
    });
    for (const [method, path] of portalEndpoints) {
      const response = await expect(
        '/api/portal' +
          path.replace(':id', 'missing').replace(':studentId', 'missing'),
        401,
        { error: 'Please log in to open your student portal.' },
        { method, ...(method === 'GET' ? {} : { body: '{}' }) },
      );
      assert.equal(response.headers.get('cache-control'), 'no-store');
    }
    await expect('/api/auth/me', 401, {
      error: 'Please log in to view your account.',
    });
    await expect('/api/not-found', 404, { error: 'API route not found.' });
    await expect(
      '/api/auth/register',
      400,
      { error: 'Invalid JSON body.' },
      { method: 'POST', body: '{' },
    );
    await expect(
      '/api/auth/register',
      415,
      { error: 'Send a JSON request.' },
      {
        method: 'POST',
        body: 'text',
        headers: { 'Content-Type': 'text/plain' },
      },
    );
    await expect(
      '/api/auth/register',
      403,
      { error: 'Please submit this form from SkillSwap.' },
      {
        method: 'POST',
        body: '{}',
        headers: { Origin: 'https://elsewhere.example' },
      },
    );
    await expect(
      '/api/portal/skills',
      403,
      { error: 'Use SkillSwap to submit changes.' },
      {
        method: 'PUT',
        body: '{}',
        headers: { Origin: 'https://elsewhere.example' },
      },
    );
    app.locals.db = {
      collection() {
        throw new Error('Private database diagnostic');
      },
    };
    await expect(
      '/api/auth/register',
      500,
      { error: 'Unable to process request. Please try again.' },
      {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Contract Test',
          email: 'contract@example.test',
          password: 'Password-123!',
        }),
      },
    );
    app.locals.db = null;
    await expect('/api/auth/me', 503, {
      error: 'Database unavailable. Please try again shortly.',
    });
    await expect('/api/portal/workspace', 503, {
      error: 'Database unavailable.',
    });
    await expect('/api/health', 200, {
      status: 'ok',
      message: 'SkillSwap API is running',
    });
  } finally {
    if (previousOrigin === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousOrigin;
    await new Promise((resolve) => server.close(resolve));
  }
});

test('routes, controllers and middleware delegate MongoDB operations to models', async () => {
  for (const path of [
    'routes/auth.js',
    'routes/portal.js',
    'routes/health.js',
    'controllers/authController.js',
    'controllers/portalController.js',
    'controllers/healthController.js',
    'middleware/auth.js',
    'middleware/requestChecks.js',
    'middleware/errorHandler.js',
  ]) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\.collection\s*\(/, path);
  }
});
