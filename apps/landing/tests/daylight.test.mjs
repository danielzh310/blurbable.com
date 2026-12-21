import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

// Run the same pre-paint scripts as the published demo, without a location API.
const source = await Promise.all(
  ['data/zone-points.js', 'shell/daylight.js'].map((path) =>
    readFile(new URL('../public/demo/' + path, import.meta.url), 'utf8'),
  ),
);
const { isDaylight, zonePoints } = runInNewContext(
  source.join('\n') + '\n({ isDaylight, zonePoints })',
);

test('sunrise and sunset can fall on different UTC dates', () => {
  const city = zonePoints['America/New_York'];
  for (const [at, expected] of [
    ['2026-06-21T09:10Z', false],
    ['2026-06-21T09:40Z', true],
    ['2026-06-22T00:20Z', true],
    ['2026-06-22T00:50Z', false],
  ]) {
    assert.equal(isDaylight(new Date(at), city), expected, at);
  }
});

test('opposite seasons and polar day or night', () => {
  const june = new Date('2026-06-21T12:00Z');
  const december = new Date('2026-12-21T12:00Z');
  for (const hour of [0, 6, 12, 18]) {
    june.setUTCHours(hour);
    december.setUTCHours(hour);
    for (const latitude of [80, -80]) {
      assert.equal(isDaylight(june, [latitude, 0]), latitude > 0);
      assert.equal(isDaylight(december, [latitude, 0]), latitude < 0);
    }
  }
});

test('same instant, different locations', () => {
  const now = new Date('2024-02-29T12:00Z');
  assert.equal(isDaylight(now, zonePoints['Europe/London']), true);
  assert.equal(isDaylight(now, zonePoints['Australia/Sydney']), false);
});
