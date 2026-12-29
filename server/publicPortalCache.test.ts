import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPublicPortalCache,
  decodeFirestoreDocument,
  decodeFirestoreValue,
} from './publicPortalCache.ts';

test('decodeFirestoreValue converts typed REST values accurately', () => {
  assert.equal(decodeFirestoreValue({ stringValue: 'GHS' }), 'GHS');
  assert.equal(decodeFirestoreValue({ integerValue: '42' }), 42);
  assert.equal(decodeFirestoreValue({ doubleValue: 98.5 }), 98.5);
  assert.equal(decodeFirestoreValue({ booleanValue: true }), true);
  assert.equal(decodeFirestoreValue({ nullValue: null }), null);
  assert.equal(
    decodeFirestoreValue({ timestampValue: '2026-12-28T00:00:00Z' }),
    '2026-12-28T00:00:00Z'
  );
  assert.deepEqual(
    decodeFirestoreValue({
      arrayValue: { values: [{ stringValue: 'a' }, { integerValue: '2' }] },
    }),
    ['a', 2]
  );
  assert.deepEqual(
    decodeFirestoreValue({
      mapValue: { fields: { role: { stringValue: 'Clerk' } } },
    }),
    { role: 'Clerk' }
  );
});

test('decodeFirestoreDocument extracts document id and fields', () => {
  const doc = decodeFirestoreDocument({
    name: 'projects/demo/databases/ghs/documents/faculty/fac_1',
    fields: {
      fullName: { stringValue: 'Suresh' },
      teachingLevel: { stringValue: 'Clerk' },
      experienceYears: { integerValue: '8' },
    },
  });
  assert.deepEqual(doc, {
    id: 'fac_1',
    fullName: 'Suresh',
    teachingLevel: 'Clerk',
    experienceYears: 8,
  });
});

test('createPublicPortalCache coalesces 50 concurrent cold requests into 1 upstream fetch', async () => {
  let fetchCalls = 0;
  let now = 1000;

  const cache = createPublicPortalCache({
    ttlMs: 60_000,
    staleTtlMs: 300_000,
    now: () => now,
    fetcher: async () => {
      fetchCalls += 1;
      await new Promise((r) => setTimeout(r, 25));
      return { count: fetchCalls };
    },
  });

  const results = await Promise.all(Array.from({ length: 50 }, () => cache.get()));
  assert.equal(fetchCalls, 1);
  assert.ok(results.every((r) => r.value.count === 1));

  // Warm hit within TTL triggers zero additional fetches
  const warm = await cache.get();
  assert.equal(warm.source, 'cache-fresh');
  assert.equal(fetchCalls, 1);

  // Stale hit serves old value immediately and refreshes once in background
  now += 90_000;
  const stale = await cache.get();
  assert.equal(stale.source, 'cache-stale');
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(fetchCalls, 2);

  // Invalidate forces next read to fetch fresh
  cache.invalidate();
  const afterInvalidate = await cache.get();
  assert.equal(afterInvalidate.source, 'origin');
  assert.equal(fetchCalls, 3);
});
