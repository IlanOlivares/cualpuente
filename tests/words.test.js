import { T, clock, dur, hourLabel, hoursText, spoken, waitWords } from '../assets/strings.js';

test.each([[0, '0 min'], [45, '45 min'], [59.6, '1 h'], [60, '1 h'], [120, '2 h'], [124, '2 h 4 min']])('%s minutes reads %s in both languages', (min, text) => {
  expect(dur(min, 'es')).toBe(text);
  expect(dur(min, 'en')).toBe(text);
});

test('two minutes or less is no line', () => {
  expect([waitWords(2, 'es'), waitWords(2, 'en'), waitWords(3, 'es')]).toEqual(['Sin fila', 'No line', '3 min']);
});

test("clock times are El Paso's, 12-hour, am or pm", () => {
  for (const lang of ['es', 'en']) {
    expect(clock('2026-12-27T03:35:00Z', lang).replace(/\s/g, ' ')).toBe('8:35 pm');
    expect(clock('2026-07-04T15:05:00Z', lang).replace(/\s/g, ' ')).toBe('9:05 am');
  }
});

test('hour labels and opening hours', () => {
  expect([0, 6, 12, 18, 24].map(hourLabel)).toEqual(['12 am', '6 am', '12 pm', '6 pm', '12 am']);
  expect(hoursText('24 hrs/day', 'es')).toBe('24 horas');
  expect(hoursText('6 am-Midnight', 'es')).toBe('6 am a medianoche');
});

test('English has no string that Spanish lacks', () => {
  for (const key of Object.keys(T.en)) expect(T.es).toHaveProperty(key);
});

test('durations written out for a screen reader', () => {
  expect([1, 45, 60, 61, 124].map((m) => spoken(m, 'es'))).toEqual(['un minuto', '45 minutos', 'una hora', 'una hora y un minuto', '2 horas y 4 minutos']);
  expect([1, 60, 124].map((m) => spoken(m, 'en'))).toEqual(['one minute', 'one hour', '2 hours and 4 minutes']);
});
