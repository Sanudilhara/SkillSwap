import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { createApp } from './app.js';
import { initializeAuth } from './routes/auth.js';
import { memoryDatabase } from './test-support/memoryDatabase.js';

process.env.JWT_SECRET ||= randomBytes(48).toString('hex');

test('password changes, recovery, single-use tokens and session revocation', async () => {
  const db = memoryDatabase();
  await initializeAuth(db);
  const app = createApp();
  app.locals.db = db;
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const previousOrigin = process.env.APP_URL;
  process.env.APP_URL = origin;
  const email = 'password-test@example.test';
  const sent = [];
  async function call(path, body, cookie) {
    const response = await fetch(`${origin}/api/auth/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      body: await response.json(),
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    };
  }
  try {
    assert.equal(
      (
        await call('change-password', {
          currentPassword: 'none',
          password: 'Password-new-123!',
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await call('register', {
          fullName: 'Password Test',
          email,
          password: 'Password-old-123!',
        })
      ).status,
      201,
    );
    const first = await call('login', { email, password: 'Password-old-123!' });
    const second = await call('login', {
      email,
      password: 'Password-old-123!',
    });
    assert.equal(
      (
        await call(
          'change-password',
          { currentPassword: 'wrong', password: 'Password-new-123!' },
          first.cookie,
        )
      ).status,
      400,
    );
    const changed = await call(
      'change-password',
      { currentPassword: 'Password-old-123!', password: 'Password-new-123!' },
      first.cookie,
    );
    assert.equal(changed.status, 200);
    assert.equal((await call('me', undefined, first.cookie)).status, 401);
    assert.equal((await call('me', undefined, second.cookie)).status, 401);
    assert.equal((await call('me', undefined, changed.cookie)).status, 200);
    assert.equal(
      (await call('login', { email, password: 'Password-old-123!' })).status,
      401,
    );
    assert.equal((await call('forgot-password', { email })).status, 503);
    // Capture email contents in memory. No real email is sent by this test.
    app.locals.sendResetMail = async (to, url) => sent.push({ to, url });
    assert.equal(
      (await call('forgot-password', { email: 'missing@example.test' })).status,
      200,
    );
    assert.equal(sent.length, 0);
    assert.equal((await call('forgot-password', { email })).status, 200);
    assert.equal((await call('forgot-password', { email })).status, 200);
    const tokens = sent.map((item) =>
      new URL(item.url).searchParams.get('token'),
    );
    const record = await db
      .collection('passwordResets')
      .findOne({ _id: createHash('sha256').update(tokens[0]).digest('hex') });
    assert.ok(record);
    assert.notEqual(record._id, tokens[0]);
    assert.equal(
      (await call('reset-password', { token: tokens[0], password: 'short' }))
        .status,
      400,
    );
    assert.equal(
      (
        await call('reset-password', {
          token: 'invalid',
          password: 'Password-reset-123!',
        })
      ).status,
      400,
    );
    const expired = 'f'.repeat(64);
    await db
      .collection('passwordResets')
      .insertOne({
        _id: createHash('sha256').update(expired).digest('hex'),
        userId: record.userId,
        expiresAt: new Date(Date.now() - 1000),
      });
    assert.equal(
      (
        await call('reset-password', {
          token: expired,
          password: 'Password-reset-123!',
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call('reset-password', {
          token: tokens[0],
          password: 'Password-reset-123!',
        })
      ).status,
      200,
    );
    assert.equal((await call('me', undefined, changed.cookie)).status, 401);
    assert.equal(
      (
        await call('reset-password', {
          token: tokens[0],
          password: 'Password-reset-123!',
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call('reset-password', {
          token: tokens[1],
          password: 'Password-reset-123!',
        })
      ).status,
      400,
    );
    assert.equal(
      (await call('login', { email, password: 'Password-new-123!' })).status,
      401,
    );
    assert.equal(
      (await call('login', { email, password: 'Password-reset-123!' })).status,
      200,
    );
    app.locals.sendResetMail = async () => {
      throw new Error('Simulated delivery failure');
    };
    assert.equal((await call('forgot-password', { email })).status, 503);
    assert.equal(
      (await db.collection('passwordResets').find({}).toArray()).length,
      0,
    );
  } finally {
    if (previousOrigin === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousOrigin;
    await new Promise((resolve) => server.close(resolve));
  }
});

test('authentication attempts are rate limited', async () => {
  const app = createApp();
  app.locals.db = memoryDatabase();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const previousOrigin = process.env.APP_URL;
  process.env.APP_URL = origin;
  try {
    for (let attempt = 0; attempt < 31; attempt++) {
      const response = await fetch(`${origin}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: origin },
        body: '{}',
      });
      assert.equal(response.status, attempt < 30 ? 400 : 429);
      await response.json();
    }
  } finally {
    if (previousOrigin === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousOrigin;
    await new Promise((resolve) => server.close(resolve));
  }
});
