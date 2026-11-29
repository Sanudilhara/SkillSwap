import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from './app.js';
import { initializeAuth } from './routes/auth.js';
import { initializePortal } from './routes/portal.js';
import { memoryDatabase } from './test-support/memoryDatabase.js';

process.env.JWT_SECRET ||= randomBytes(48).toString('hex');

async function verifyJourney(database) {
  await initializeAuth(database);
  await initializePortal(database);
  const app = createApp();
  app.locals.db = database;
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const previousOrigin = process.env.APP_URL;
  process.env.APP_URL = origin;
  const users = [];
  const cookies = [];
  const runId = randomUUID();
  async function call(
    path,
    body,
    cookie,
    method = body === undefined ? 'GET' : 'POST',
  ) {
    const response = await fetch(`${origin}/api/${path}`, {
      method,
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
  const workspace = async (cookie) =>
    (await call('portal/workspace', undefined, cookie)).body;
  try {
    assert.equal((await call('portal/workspace')).status, 401);
    assert.equal(
      (await call('portal/skills', { type: 'teach', values: ['React'] }))
        .status,
      401,
    );
    assert.equal((await call('workspace')).status, 404);
    assert.equal((await call('users')).status, 404);
    for (let index = 0; index < 3; index++) {
      const email = `journey-${runId}-${index}@example.test`;
      const password = randomUUID();
      const registered = await call('auth/register', {
        fullName: `Journey ${index}`,
        email,
        password,
      });
      assert.equal(registered.status, 201);
      const stored = await database.collection('accounts').findOne({ email });
      users.push(stored);
      assert.equal(registered.cookie, undefined);
      const loggedIn = await call('auth/login', { email, password });
      assert.equal(loggedIn.status, 200);
      cookies.push(loggedIn.cookie);
      assert.equal(
        (await workspace(loggedIn.cookie)).profile.id,
        stored._id.toString(),
      );
    }
    const [a, b, stranger] = users.map((user) => user._id.toString());
    const [cookieA, cookieB, cookieStranger] = cookies;
    assert.equal((await call(`portal/students/${b}/reviews`)).status, 401);
    assert.deepEqual(
      (await call(`portal/students/${b}/reviews`, undefined, cookieStranger))
        .body,
      { reviews: [] },
    );
    assert.equal(
      (await call('portal/students/not-an-id/reviews', undefined, cookieA))
        .status,
      404,
    );
    assert.equal(
      (
        await call(
          `portal/students/${'0'.repeat(24)}/reviews`,
          undefined,
          cookieA,
        )
      ).status,
      404,
    );
    for (const [path, body, method = 'POST'] of [
      ['portal/profile', { name: '' }, 'PUT'],
      ['portal/skills', { type: 'other', values: ['React'] }, 'PUT'],
      ['portal/skills', { type: 'teach', values: [''] }, 'PUT'],
      [
        'portal/skills',
        { type: 'teach', values: Array(31).fill('React') },
        'PUT',
      ],
      ['portal/settings', { discoverable: 'yes' }, 'PUT'],
      ['portal/connections', { recipientId: a }],
      ['portal/connections', { recipientId: a.toUpperCase() }],
    ])
      assert.equal((await call(path, body, cookieA, method)).status, 400, path);
    assert.equal(
      (await call('portal/connections', { recipientId: 'not-an-id' }, cookieA))
        .status,
      404,
    );
    assert.equal((await workspace(cookieA)).profile.teach.length, 0);
    assert.equal((await workspace(cookieA)).connections.length, 0);
    assert.equal(
      (
        await call(
          'portal/profile',
          {
            name: 'Student A',
            bio: 'My profile',
            university: 'My university',
            id: b,
          },
          cookieA,
          'PUT',
        )
      ).status,
      200,
    );
    assert.equal((await workspace(cookieB)).profile.name, 'Journey 1');
    assert.equal((await workspace(cookieA)).profile.name, 'Student A');
    const picture =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1sAAAAASUVORK5CYII=';
    assert.equal(
      (
        await call(
          'portal/profile',
          { name: 'Student A', profilePicture: picture },
          cookieA,
          'PUT',
        )
      ).status,
      200,
    );
    assert.equal((await workspace(cookieA)).profile.profilePicture, picture);
    assert.equal(
      (await workspace(cookieB)).students.find((student) => student.id === a)
        .profilePicture,
      picture,
    );
    // Editing text without a picture field must preserve the stored picture.
    await call('portal/profile', { name: 'Student A' }, cookieA, 'PUT');
    assert.equal((await workspace(cookieA)).profile.profilePicture, picture);
    for (const invalid of [
      null,
      123,
      'https://example.test/photo.png',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'data:image/png;base64,aGVsbG8=',
      'x'.repeat(140001),
    ]) {
      assert.equal(
        (
          await call(
            'portal/profile',
            { name: 'Student A', profilePicture: invalid },
            cookieA,
            'PUT',
          )
        ).status,
        400,
      );
      assert.equal((await workspace(cookieA)).profile.profilePicture, picture);
    }
    assert.equal((await workspace(cookieB)).profile.profilePicture, '');
    assert.equal(
      (
        await call(
          'portal/profile',
          { name: 'Student A', profilePicture: '' },
          cookieA,
          'PUT',
        )
      ).status,
      200,
    );
    assert.equal((await workspace(cookieA)).profile.profilePicture, '');
    for (const [cookie, teach, learn] of [
      [cookieA, ['React'], ['Photography']],
      [cookieB, ['photography'], ['react']],
    ]) {
      assert.equal(
        (
          await call(
            'portal/skills',
            { type: 'teach', values: teach, userId: stranger },
            cookie,
            'PUT',
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await call(
            'portal/skills',
            { type: 'learn', values: learn },
            cookie,
            'PUT',
          )
        ).status,
        200,
      );
    }
    assert.equal((await workspace(cookieStranger)).profile.teach.length, 0);
    const discovered = (await workspace(cookieA)).students.find(
      (user) => user.id === b,
    );
    assert.equal(discovered.match.mutual, true);
    assert.equal(discovered.match.score, 100);
    for (const field of ['email', 'passwordHash', 'salt'])
      assert.equal(discovered[field], undefined);
    const forged = jwt.sign({}, 'wrong-signing-secret', {
      subject: a,
      expiresIn: '1h',
    });
    assert.equal(
      (await call('portal/workspace', undefined, `skillswap_session=${forged}`))
        .status,
      401,
    );
    const expired = jwt.sign({}, process.env.JWT_SECRET, {
      subject: a,
      expiresIn: -1,
      issuer: 'skillswap',
      audience: 'skillswap-web',
    });
    await database.collection('sessions').insertOne({
      _id: createHash('sha256').update(expired).digest('hex'),
      userId: users[0]._id,
      expiresAt: new Date(Date.now() + 60000),
    });
    assert.equal(
      (
        await call(
          'portal/workspace',
          undefined,
          `skillswap_session=${expired}`,
        )
      ).status,
      401,
    );
    assert.equal(
      (
        await call(
          'portal/messages',
          { recipientId: b, text: 'Before acceptance' },
          cookieA,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await call(
          'portal/connections',
          { recipientId: b.toUpperCase() },
          cookieA,
        )
      ).status,
      201,
    );
    const connection = (await workspace(cookieB)).connections.find(
      (item) => item.studentId === a,
    );
    const connectionPath = `portal/connections/${encodeURIComponent(connection.id)}`;
    assert.equal(
      (await call('portal/connections', { recipientId: b }, cookieA)).status,
      409,
    );
    assert.equal(
      (await call(connectionPath, { status: 'accepted' }, cookieA, 'PATCH'))
        .status,
      403,
    );
    assert.equal(
      (
        await call(
          connectionPath,
          { status: 'accepted' },
          cookieStranger,
          'PATCH',
        )
      ).status,
      404,
    );
    assert.equal(
      (await call(connectionPath, { status: 'declined' }, cookieB, 'PATCH'))
        .status,
      200,
    );
    assert.equal(
      (await call('portal/connections', { recipientId: b }, cookieA)).status,
      201,
    );
    assert.equal(
      (await call(connectionPath, { status: 'cancelled' }, cookieA, 'PATCH'))
        .status,
      200,
    );
    assert.equal(
      (await call('portal/connections', { recipientId: b }, cookieA)).status,
      201,
    );
    await call('portal/skills', { type: 'learn', values: [] }, cookieB, 'PUT');
    assert.equal(
      (await call(connectionPath, { status: 'accepted' }, cookieB, 'PATCH'))
        .status,
      409,
    );
    await call(
      'portal/skills',
      { type: 'learn', values: ['react'] },
      cookieB,
      'PUT',
    );
    assert.equal(
      (await call(connectionPath, { status: 'accepted' }, cookieB, 'PATCH'))
        .status,
      200,
    );
    assert.equal(
      (
        await call(
          'portal/messages',
          { recipientId: b, text: 'Let us exchange skills.' },
          cookieA,
        )
      ).status,
      201,
    );
    assert.equal((await workspace(cookieB)).messages.length, 1);
    assert.equal((await workspace(cookieStranger)).messages.length, 0);
    assert.equal(
      (await call('portal/messages', { recipientId: b, text: '  ' }, cookieA))
        .status,
      400,
    );
    for (const body of [
      {
        studentId: b,
        topic: 'Invalid time',
        startsAt: 'invalid',
        duration: 30,
      },
      {
        studentId: b,
        topic: 'Past session',
        startsAt: new Date(Date.now() - 60000).toISOString(),
        duration: 30,
      },
      {
        studentId: b,
        topic: 'Invalid duration',
        startsAt: new Date(Date.now() + 3600000).toISOString(),
        duration: 1,
      },
    ])
      assert.equal((await call('portal/sessions', body, cookieA)).status, 400);
    const scheduled = await call(
      'portal/sessions',
      {
        studentId: b,
        topic: 'React and photography',
        startsAt: new Date(Date.now() + 3600000).toISOString(),
        duration: 30,
      },
      cookieA,
    );
    assert.equal(scheduled.status, 201);
    const sessionPath = `portal/sessions/${scheduled.body.id}`;
    assert.equal(
      (
        await call(
          sessionPath,
          { status: 'cancelled' },
          cookieStranger,
          'PATCH',
        )
      ).status,
      404,
    );
    assert.equal(
      (await call(sessionPath, { status: 'completed' }, cookieB, 'PATCH'))
        .status,
      400,
    );
    assert.equal(
      (
        await call(
          'portal/reviews',
          { sessionId: scheduled.body.id, rating: 5 },
          cookieA,
        )
      ).status,
      403,
    );
    // Advance only this test session's date instead of waiting for its end.
    await database
      .collection('exchangeSessions')
      .updateOne(
        { _id: scheduled.body.id },
        { $set: { startsAt: new Date(Date.now() - 3600000) } },
      );
    assert.equal(
      (await call(sessionPath, { status: 'completed' }, cookieB, 'PATCH'))
        .status,
      200,
    );
    assert.equal(
      (
        await call(
          'portal/reviews',
          {
            sessionId: scheduled.body.id,
            rating: 5,
            comment: 'Helpful exchange',
          },
          cookieStranger,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await call(
          'portal/reviews',
          {
            sessionId: scheduled.body.id,
            rating: 5,
            comment: 'Helpful exchange',
          },
          cookieA,
        )
      ).status,
      201,
    );
    assert.equal(
      (
        await call(
          'portal/reviews',
          { sessionId: scheduled.body.id, rating: 5 },
          cookieA,
        )
      ).status,
      409,
    );
    assert.equal(
      (
        await call(
          'portal/reviews',
          { sessionId: scheduled.body.id, rating: 6 },
          cookieB,
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await call(
          'portal/reviews',
          { sessionId: scheduled.body.id, rating: 4 },
          cookieB,
        )
      ).status,
      201,
    );
    const studentReviews = await call(
      `portal/students/${b}/reviews`,
      undefined,
      cookieStranger,
    );
    assert.equal(studentReviews.status, 200);
    assert.deepEqual(studentReviews.body.reviews, [
      {
        id: `${scheduled.body.id}:${a}`,
        rating: 5,
        comment: 'Helpful exchange',
        createdAt: (
          await database
            .collection('reviews')
            .findOne({ _id: `${scheduled.body.id}:${a}` })
        ).createdAt.toISOString(),
        authorName: 'Student A',
      },
    ]);
    const cancelled = await call(
      'portal/sessions',
      {
        studentId: b,
        topic: 'Session to cancel',
        startsAt: new Date(Date.now() + 3600000).toISOString(),
        duration: 30,
      },
      cookieA,
    );
    assert.equal(
      (
        await call(
          'portal/sessions/' + cancelled.body.id,
          { status: 'cancelled' },
          cookieB,
          'PATCH',
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await call(
          'portal/sessions/' + cancelled.body.id,
          { status: 'completed' },
          cookieA,
          'PATCH',
        )
      ).status,
      409,
    );
    const privateWorkspace = await workspace(cookieStranger);
    assert.equal(privateWorkspace.sessions.length, 0);
    assert.equal(privateWorkspace.connections.length, 0);
    assert.equal(privateWorkspace.reviews.length, 0);
    assert.equal(privateWorkspace.notifications.length, 0);
    assert.ok(
      (await workspace(cookieB)).notifications.some((item) => !item.read),
    );
    await call('portal/notifications/read', {}, cookieA);
    assert.ok(
      (await workspace(cookieB)).notifications.some((item) => !item.read),
    );
    assert.equal(
      (await call('portal/settings', { discoverable: false }, cookieB, 'PUT'))
        .status,
      200,
    );
    assert.ok(
      !(await workspace(cookieStranger)).students.some((item) => item.id === b),
    );
    assert.equal(
      (await call(`portal/students/${b}/reviews`, undefined, cookieStranger))
        .status,
      404,
    );
    assert.equal(
      (await call(`portal/students/${b}/reviews`, undefined, cookieA)).status,
      200,
    );
    assert.ok(
      (await workspace(cookieA)).students.some((item) => item.id === b),
    );
    assert.equal(
      (await call(connectionPath, { status: 'closed' }, cookieB, 'PATCH'))
        .status,
      200,
    );
    assert.equal(
      (
        await call(
          'portal/messages',
          { recipientId: b, text: 'Should be blocked' },
          cookieA,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await call(
          'portal/sessions',
          {
            studentId: b,
            topic: 'Blocked session',
            startsAt: new Date(Date.now() + 3600000).toISOString(),
            duration: 30,
          },
          cookieA,
        )
      ).status,
      403,
    );
    assert.equal((await call('auth/logout', {}, cookieA)).status, 200);
    assert.equal(
      (await call('portal/workspace', undefined, cookieA)).status,
      401,
    );
  } finally {
    const ids = users.map((user) => user._id.toString());
    for (const name of ['connections', 'messages', 'exchangeSessions'])
      await database.collection(name).deleteMany({ members: { $in: ids } });
    await database.collection('reviews').deleteMany({
      $or: [{ authorId: { $in: ids } }, { recipientId: { $in: ids } }],
    });
    await database
      .collection('notifications')
      .deleteMany({ userId: { $in: ids } });
    await database
      .collection('sessions')
      .deleteMany({ userId: { $in: users.map((user) => user._id) } });
    await database
      .collection('accounts')
      .deleteMany({ _id: { $in: users.map((user) => user._id) } });
    if (previousOrigin === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousOrigin;
    await new Promise((resolve) => server.close(resolve));
  }
}

test('real-user journey, JWT protection and private-data isolation', async () =>
  verifyJourney(memoryDatabase()));
test(
  'MongoDB registration-to-dashboard and skill exchange journey',
  { skip: process.env.AUTH_TEST_MONGODB !== '1' },
  async () => {
    await import('dotenv/config');
    const { connectDatabase, closeDatabase } = await import('./database.js');
    try {
      await verifyJourney(await connectDatabase());
    } finally {
      await closeDatabase();
    }
  },
);
