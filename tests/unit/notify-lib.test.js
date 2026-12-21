'use strict';
// notify-match-start helpers (audit of 2026-12-19, lot A point 3): constant-time secret check, text of the notification.
const test = require('node:test');
const assert = require('node:assert/strict');

const lib = () => import('../../supabase/functions/notify-match-start/lib.mjs');

test('the webhook secret: equal only when identical, never when empty', async () => {
  const { safeEqual } = await lib();
  assert.equal(safeEqual('s3cret-value', 's3cret-value'), true);
  assert.equal(safeEqual('s3cret-valuE', 's3cret-value'), false, 'last byte differs');
  assert.equal(safeEqual('x3cret-value', 's3cret-value'), false, 'first byte differs');
  assert.equal(safeEqual('s3cret', 's3cret-value'), false, 'a prefix is not the secret');
  assert.equal(safeEqual('s3cret-value-and-more', 's3cret-value'), false, 'nor a longer value');
  assert.equal(safeEqual(null, 's3cret-value'), false, 'no header');
  assert.equal(safeEqual('', ''), false, 'an empty secret never matches');
  assert.equal(safeEqual('é', 'é'), true, 'compared as UTF-8 bytes');
});

test('the start notification names the two teams without the date', async () => {
  const { payloadFor } = await lib();
  const p = payloadFor({ title: 'Antibes U18_vs_Nice_2026-12-12' }, 'START', 'm1');
  assert.deepEqual(p, { title: 'Match commencé', body: 'Antibes U18 – Nice', matchId: 'm1', tag: 'start-m1' });
});

test('the end notification gives the winner and the points of each set', async () => {
  const { payloadFor } = await lib();
  const result = {
    setsA: 3,
    setsB: 1,
    sets: [
      { a: 25, b: 21 },
      { a: 22, b: 25 },
      { a: 25, b: 18 },
      { a: 25, b: 20 },
    ],
  };
  const p = payloadFor({ title: 'Biot U15_vs_Nice', result }, 'END', 'm2');
  assert.equal(p.title, 'Fin du match : Biot U15 gagne');
  assert.equal(p.body, 'Biot U15 – Nice : 3 sets à 1 (25-21, 22-25, 25-18, 25-20)');
  assert.equal(p.tag, 'end-m2');
  assert.equal(
    payloadFor({ title: 'A_vs_B', result: { setsA: 0, setsB: 0, sets: [] } }, 'END', 'm3').title,
    'Fin du match'
  );
});
