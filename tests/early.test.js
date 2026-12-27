import { parseUpdateTime } from '../assets/normalize.js';
import { seenAt } from '../assets/derive.js';

// 27 December 2026: at 2:42 pm CBP had already stamped three bridges "3:00 pm".
// They were read as yesterday's, and shown as 23 hours old.
test('a reading posted early belongs to today', () => {
  expect(parseUpdateTime('At 3:00 pm MST', '12/27/2026', '2026-12-27T21:45:34Z')).toBe('2026-12-27T22:00:00.000Z');
});

test('around midnight, the day is still the right one', () => {
  expect(parseUpdateTime('At 11:00 pm MST', '12/28/2026', '2026-12-28T07:05:00Z')).toBe('2026-12-28T06:00:00.000Z');
  expect(parseUpdateTime('At 11:00 pm MST', '12/27/2026', '2026-12-28T05:42:00Z')).toBe('2026-12-28T06:00:00.000Z');
  expect(parseUpdateTime('At Midnight MST', '12/27/2026', '2026-12-28T06:42:00Z')).toBe('2026-12-28T07:00:00.000Z');
});

test('a reading that really is almost a day old stays old', () => {
  expect(parseUpdateTime('At 8:00 am MST', '12/27/2026', '2026-12-28T14:42:00Z')).toBe('2026-12-27T15:00:00.000Z');
});

test('a time never shown ahead of the clock: it is when the reading was seen', () => {
  const recent = [{ t: '2026-12-27T21:45:34.504Z', at: '2026-12-27T22:00:00.000Z' }];
  expect(seenAt(recent, '2026-12-27T22:00:00.000Z')).toBe('2026-12-27T21:45:34.504Z');
  expect(seenAt(recent, '2026-12-27T21:00:00.000Z')).toBe('2026-12-27T21:45:34.504Z');
  expect(seenAt(recent, '2026-12-27T18:00:00.000Z')).toBe('2026-12-27T18:00:00.000Z');
});
