import assert from 'node:assert/strict';
import { test } from 'node:test';
import { memoryDatabase } from './test-support/memoryDatabase.js';
import {
  seedDummyData,
  removeDummyData,
  seedTag,
  dummyPassword,
} from './dummyData.js';
import { validPassword } from './routes/auth.js';
import { getMatch } from '../../shared/matching.js';

test('dummy data has valid exchanges, hashed passwords, repeatable seeding and scoped cleanup', async () => {
  const db = memoryDatabase();
  await db
    .collection('accounts')
    .insertOne({ email: 'real-user@example.test', name: 'Existing account' });
  await db
    .collection('messages')
    .insertOne({
      _id: 'existing-private-message',
      members: ['real-a', 'real-b'],
      text: 'Preserve this message',
    });
  assert.deepEqual(await seedDummyData(db), {
    accounts: 8,
    connections: 7,
    exchangeSessions: 5,
    messages: 6,
    reviews: 4,
    notifications: 6,
  });
  const alex = await db
    .collection('accounts')
    .findOne({ email: 'alex.test@example.test' });
  assert.ok(await validPassword(alex, dummyPassword));
  assert.notEqual(alex.passwordHash, dummyPassword);
  const students = await db.collection('accounts').find({ seedTag }).toArray();
  for (const connection of await db
    .collection('connections')
    .find({ seedTag })
    .toArray()) {
    const from = students.find(
      (student) => student._id.toString() === connection.senderId,
    );
    const to = students.find(
      (student) => student._id.toString() === connection.recipientId,
    );
    assert.equal(getMatch(from, to).mutual, true);
  }
  for (const review of await db
    .collection('reviews')
    .find({ seedTag })
    .toArray()) {
    const session = await db
      .collection('exchangeSessions')
      .findOne({ _id: review.sessionId });
    assert.equal(session.status, 'completed');
    assert.ok(session.members.includes(review.authorId));
    assert.ok(session.members.includes(review.recipientId));
    assert.ok(
      session.startsAt.getTime() + session.duration * 60000 < Date.now(),
    );
  }
  await db
    .collection('accounts')
    .updateOne({ _id: alex._id }, { $set: { bio: 'Edited after seeding' } });
  assert.deepEqual(await seedDummyData(db), {});
  assert.equal(
    (await db.collection('accounts').findOne({ _id: alex._id })).bio,
    'Edited after seeding',
  );
  await db
    .collection('messages')
    .insertOne({
      _id: 'later-dummy-message',
      members: ['real-a', alex._id.toString()],
    });
  assert.equal(await removeDummyData(db), 8);
  assert.equal((await db.collection('accounts').find({}).toArray()).length, 1);
  assert.ok(
    await db
      .collection('accounts')
      .findOne({ email: 'real-user@example.test' }),
  );
  assert.ok(
    await db
      .collection('messages')
      .findOne({ _id: 'existing-private-message' }),
  );
  assert.equal(
    await db.collection('messages').findOne({ _id: 'later-dummy-message' }),
    null,
  );
  for (const collection of [
    'accounts',
    'connections',
    'exchangeSessions',
    'messages',
    'reviews',
    'notifications',
  ]) {
    assert.equal(
      (await db.collection(collection).find({ seedTag }).toArray()).length,
      0,
    );
  }
  assert.equal(await removeDummyData(db), 0);
});

test('dummy seeding refuses to take over an existing account with the same email', async () => {
  const db = memoryDatabase();
  await db
    .collection('accounts')
    .insertOne({ email: 'alex.test@example.test', name: 'Existing account' });
  await assert.rejects(
    () => seedDummyData(db),
    /already belongs to another account/,
  );
  assert.equal((await db.collection('accounts').find({}).toArray()).length, 1);
});
