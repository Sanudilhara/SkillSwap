import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getMatch } from '../../shared/matching.js';

test('matching normalizes case, whitespace and duplicates', () => {
  const match = getMatch(
    { teach: [' React ', 'react'], learn: ['Photography', ' photography '] },
    { teach: ['photography'], learn: ['REACT'] },
  );
  assert.deepEqual(match, {
    canLearn: ['photography'],
    canTeach: ['REACT'],
    mutual: true,
    score: 100,
  });
});
test('empty wishlists and one-way overlap do not qualify as mutual exchanges', () => {
  const empty = { teach: [], learn: [] };
  assert.equal(getMatch(empty, empty).score, 0);
  assert.equal(getMatch(empty, empty).mutual, false);
  const oneWay = getMatch(
    { teach: ['React'], learn: ['Guitar'] },
    { teach: ['Photography'], learn: ['React'] },
  );
  assert.equal(oneWay.score, 50);
  assert.equal(oneWay.mutual, false);
});
