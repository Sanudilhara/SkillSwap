import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { memoryDatabase } from './test-support/memoryDatabase.js';
import { test } from 'node:test';
import { createApp } from './app.js';
import { initializeAuth } from './routes/auth.js';
process.env.JWT_SECRET ||= randomBytes(48).toString('hex');

async function verifyAuth(database) {
  await initializeAuth(database);
  const app = createApp();
  app.locals.db = database;
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const previousOrigin = process.env.APP_URL;
  process.env.APP_URL = origin;
  const email = `auth-check-${randomUUID()}@example.test`;
  const credentials = {
    fullName: 'Account Test',
    email,
    password: randomUUID(),
  };
  let userId;
  const request = (path, body, cookie, extraHeaders = {}) =>
    fetch(`${origin}/api/auth/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
        ...extraHeaders,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  try {
    assert.equal((await request('me')).status, 401);
    assert.equal(
      (await request('register', { ...credentials, password: 'short' })).status,
      400,
    );
    assert.equal(
      (
        await request('register', credentials, undefined, {
          Origin: 'https://elsewhere.example',
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await request('register', {}, undefined, {
          Origin: 'http://127.0.0.1:5173',
          'Sec-Fetch-Site': 'same-origin',
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request('register', {}, undefined, {
          Origin: 'http://localhost:5173',
          'Sec-Fetch-Site': 'same-origin',
        })
      ).status,
      400,
    );
    const registration = await request('register', credentials);
    assert.equal(registration.status, 201);
    const result = await registration.json();
    userId = (await database.collection('accounts').findOne({ email }))._id;
    assert.deepEqual(Object.keys(result.user).sort(), ['email', 'id', 'name']);
    const stored = await database.collection('accounts').findOne({ email });
    assert.notEqual(stored.passwordHash, credentials.password);
    assert.equal(stored.password, undefined);
    assert.equal(registration.headers.get('set-cookie'), null);
    assert.equal((await request('me')).status, 401);
    const initialLogin = await request('login', {
      email,
      password: credentials.password,
    });
    const cookie = initialLogin.headers.get('set-cookie').split(';')[0];
    assert.match(initialLogin.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(initialLogin.headers.get('set-cookie'), /SameSite=Lax/i);
    const claims = jwt.verify(
      cookie.slice('skillswap_session='.length),
      process.env.JWT_SECRET,
      { algorithms: ['HS256'], issuer: 'skillswap', audience: 'skillswap-web' },
    );
    assert.equal(claims.sub, userId.toString());
    assert.ok(claims.exp > claims.iat);
    assert.equal(
      (await request('me', undefined, cookie + 'tampered')).status,
      401,
    );
    assert.equal(
      (await (await request('me', undefined, cookie)).json()).user.email,
      email,
    );
    assert.equal(
      (
        await request('register', {
          ...credentials,
          email: email.toUpperCase(),
        })
      ).status,
      409,
    );
    assert.equal(
      (await request('login', { email, password: 'incorrect-password' }))
        .status,
      401,
    );
    assert.equal((await request('logout', {}, cookie)).status, 200);
    assert.equal((await request('me', undefined, cookie)).status, 401);
    const login = await request('login', {
      email: email.toUpperCase(),
      password: credentials.password,
    });
    assert.equal(login.status, 200);
    const loginCookie = login.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('me', undefined, loginCookie)).status, 200);
    await database.collection('sessions').deleteMany({ userId });
    assert.equal((await request('me', undefined, loginCookie)).status, 401);
  } finally {
    if (previousOrigin === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousOrigin;
    if (userId) await database.collection('sessions').deleteMany({ userId });
    await database.collection('accounts').deleteOne({ email });
    await new Promise((resolve) => server.close(resolve));
  }
}

test('registration, validation, duplicate email, login, session and logout', async () => {
  await verifyAuth(memoryDatabase());
});

test(
  'MongoDB account lifecycle',
  { skip: process.env.AUTH_TEST_MONGODB !== '1' },
  async () => {
    await import('dotenv/config');
    const { connectDatabase, closeDatabase } = await import('./database.js');
    try {
      await verifyAuth(await connectDatabase());
    } finally {
      await closeDatabase();
    }
  },
);
