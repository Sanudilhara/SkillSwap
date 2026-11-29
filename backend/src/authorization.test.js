import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { ObjectId } from 'mongodb';
import jwt from 'jsonwebtoken';
import { createApp } from './app.js';
import { createSession } from './models/authModel.js';
import { memoryDatabase } from './test-support/memoryDatabase.js';

process.env.JWT_SECRET ||= randomBytes(48).toString('hex');

async function fixture(t) {
  const db = memoryDatabase();
  const users = ['Sender', 'Recipient', 'Stranger'].map((name) => ({
    _id: new ObjectId(),
    name,
    email: `${name.toLowerCase()}@example.test`,
    teach: ['React'],
    learn: ['React'],
  }));
  const cookies = [];
  for (const user of users) {
    await db.collection('accounts').insertOne(user);
    const token = jwt.sign({}, process.env.JWT_SECRET, {
      subject: user._id.toString(),
      issuer: 'skillswap',
      audience: 'skillswap-web',
      expiresIn: '1h',
    });
    await createSession(db, token, user._id, new Date(Date.now() + 3600000));
    cookies.push(`skillswap_session=${token}`);
  }
  const app = createApp();
  app.locals.db = db;
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const previousOrigin = process.env.APP_URL;
  process.env.APP_URL = origin;
  t.after(async () => {
    if (previousOrigin === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousOrigin;
    await new Promise((resolve) => server.close(resolve));
  });
  async function call(path, body, cookie, method = 'PUT') {
    const response = await fetch(`${origin}/api/portal/${path}`, {
      method,
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }
  return { db, users, cookies, call };
}

test('profile and skills ownership comes from the JWT, despite forged IDs', async (t) => {
  const {
    db,
    users: [owner, other],
    cookies: [cookie],
    call,
  } = await fixture(t);
  const otherBefore = { ...other };
  const forged = {
    id: other._id.toString(),
    userId: other._id.toString(),
    _id: other._id.toString(),
    email: 'changed@example.test',
    passwordHash: 'changed',
    teach: ['Changed'],
    name: 'Updated owner',
  };
  assert.equal(
    (await call(`profile?userId=${other._id}`, forged, cookie)).status,
    200,
  );
  assert.deepEqual(
    await db.collection('accounts').findOne({ _id: other._id }),
    otherBefore,
  );
  const updated = await db.collection('accounts').findOne({ _id: owner._id });
  assert.equal(updated.name, 'Updated owner');
  assert.equal(updated.email, owner.email);
  assert.equal(updated.passwordHash, undefined);
  assert.deepEqual(updated.teach, ['React']);
  for (const type of ['teach', 'learn']) {
    assert.equal(
      (
        await call(
          'skills',
          {
            type,
            values: ['Photography'],
            userId: other._id.toString(),
          },
          cookie,
        )
      ).status,
      200,
    );
    assert.deepEqual(
      (await db.collection('accounts').findOne({ _id: owner._id }))[type],
      ['Photography'],
    );
  }
  // There is deliberately no API that edits a profile by a supplied student ID.
  assert.equal(
    (await call(`profile/${other._id}`, forged, cookie)).status,
    404,
  );
  assert.deepEqual(
    await db.collection('accounts').findOne({ _id: other._id }),
    otherBefore,
  );
});

test('profile changes and request decisions reject missing or invalid JWTs without writes', async (t) => {
  const {
    db,
    users: [sender, recipient],
    call,
  } = await fixture(t);
  const record = {
    _id: 'protected-request',
    members: [sender._id.toString(), recipient._id.toString()],
    senderId: sender._id.toString(),
    recipientId: recipient._id.toString(),
    status: 'pending',
    createdAt: new Date(),
  };
  await db.collection('connections').insertOne(record);
  for (const cookie of [undefined, 'skillswap_session=invalid']) {
    for (const [path, body, method] of [
      ['profile', { name: 'Unauthorized' }, 'PUT'],
      ['skills', { type: 'teach', values: ['Unauthorized'] }, 'PUT'],
      ['connections/protected-request', { status: 'accepted' }, 'PATCH'],
      ['connections/protected-request', { status: 'declined' }, 'PATCH'],
    ])
      assert.equal((await call(path, body, cookie, method)).status, 401);
  }
  assert.deepEqual(
    await db.collection('accounts').findOne({ _id: sender._id }),
    sender,
  );
  assert.deepEqual(
    await db.collection('connections').findOne({ _id: record._id }),
    record,
  );
  assert.deepEqual(await db.collection('notifications').find({}).toArray(), []);
});

for (const status of ['accepted', 'declined']) {
  test(`only the recipient can set a pending request to ${status}`, async (t) => {
    const { db, users, cookies, call } = await fixture(t);
    const [senderId, recipientId] = users.map((user) => user._id.toString());
    const record = {
      _id: 'recipient-only',
      members: [senderId, recipientId],
      senderId,
      recipientId,
      status: 'pending',
      createdAt: new Date(),
    };
    await db.collection('connections').insertOne(record);
    const path = 'connections/recipient-only';
    // Identity fields in a request body cannot impersonate the recipient.
    const body = {
      status,
      recipientId,
      actorId: recipientId,
      senderId: recipientId,
    };
    assert.equal((await call(path, body, cookies[0], 'PATCH')).status, 403);
    assert.equal((await call(path, body, cookies[2], 'PATCH')).status, 404);
    assert.deepEqual(
      await db.collection('connections').findOne({ _id: record._id }),
      record,
    );
    assert.deepEqual(
      await db.collection('notifications').find({}).toArray(),
      [],
    );
    assert.equal(
      (await call('connections/missing', body, cookies[1], 'PATCH')).status,
      404,
    );
    assert.equal((await call(path, body, cookies[1], 'PATCH')).status, 200);
    assert.equal(
      (await db.collection('connections').findOne({ _id: record._id })).status,
      status,
    );
    assert.equal((await call(path, body, cookies[1], 'PATCH')).status, 403);
    const notifications = await db
      .collection('notifications')
      .find({})
      .toArray();
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].userId, senderId);
  });
}
