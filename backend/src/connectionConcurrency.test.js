import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ObjectId } from 'mongodb';
import { updateConnection } from './controllers/portalController.js';
import { memoryDatabase } from './test-support/memoryDatabase.js';

for (const [initialStatus, requestedStatus, concurrentStatus] of [
  ['pending', 'cancelled', 'accepted'],
  ['accepted', 'closed', 'closed'],
]) {
  test(`connection ${requestedStatus} reports a conflict when another request wins`, async () => {
    const db = memoryDatabase();
    const collection = db.collection('connections');
    await collection.insertOne({
      _id: 'alice:bob',
      members: ['alice', 'bob'],
      senderId: 'alice',
      recipientId: 'bob',
      status: initialStatus,
      createdAt: new Date(),
    });
    const request = {
      actorId: 'alice',
      params: { id: 'alice:bob' },
      body: { status: requestedStatus },
      db: {
        collection() {
          return {
            ...collection,
            async findOne(query) {
              const snapshot = await collection.findOne(query);
              // Another request changes the stored status after this read.
              await collection.updateOne(query, {
                $set: { status: concurrentStatus },
              });
              return snapshot;
            },
          };
        },
      },
    };
    await assert.rejects(updateConnection(request, {}), { status: 409 });
    assert.equal(
      (await collection.findOne({ _id: 'alice:bob' })).status,
      concurrentStatus,
    );
  });
}

for (const status of ['accepted', 'declined']) {
  for (const reverseDirection of [false, true]) {
    test(`a stale ${status} cannot change a replacement pending request (reversed: ${reverseDirection})`, async () => {
      const db = memoryDatabase();
      const collection = db.collection('connections');
      const alice = new ObjectId();
      const bob = new ObjectId();
      await db.collection('accounts').insertOne({
        _id: alice,
        name: 'Alice',
        teach: ['React'],
        learn: ['React'],
      });
      const original = {
        _id: 'alice:bob',
        members: [alice.toString(), bob.toString()],
        senderId: alice.toString(),
        recipientId: bob.toString(),
        status: 'pending',
        createdAt: new Date('2026-11-01T10:00:00Z'),
      };
      await collection.insertOne(original);
      const replacement = {
        senderId: (reverseDirection ? bob : alice).toString(),
        recipientId: (reverseDirection ? alice : bob).toString(),
        createdAt: new Date('2026-11-01T10:01:00Z'),
      };
      const request = {
        actorId: bob.toString(),
        account: { _id: bob, name: 'Bob', teach: ['React'], learn: ['React'] },
        params: { id: original._id },
        body: { status },
        db: {
          collection(name) {
            if (name !== 'connections') return db.collection(name);
            return {
              ...collection,
              async updateOne(query, update) {
                // After authorization, the sender cancels and a new request
                // replaces it. Its status is pending again under the same ID.
                await collection.updateOne(
                  { _id: original._id },
                  { $set: replacement },
                );
                return collection.updateOne(query, update);
              },
            };
          },
        },
      };
      await assert.rejects(updateConnection(request, {}), { status: 409 });
      const stored = await collection.findOne({ _id: original._id });
      assert.equal(stored.status, 'pending');
      assert.equal(stored.senderId, replacement.senderId);
      assert.equal(stored.recipientId, replacement.recipientId);
      assert.equal(stored.createdAt.getTime(), replacement.createdAt.getTime());
      assert.deepEqual(
        await db.collection('notifications').find({}).toArray(),
        [],
      );
    });
  }
}
