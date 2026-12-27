import { readFileSync } from 'node:fs';
import { T } from '../assets/strings.js';

const page = (file) => [...readFileSync(file, 'utf8').matchAll(/<summary>([^<]+)<\/summary><p>([^<]+)<\/p>/g)].map((m) => [m[1], m[2]]);

test('the app answers the same questions as the site, in the same words', () => {
  expect(T.es.questions).toEqual(page('index.html'));
  // On the site the last English answer speaks of "the site".
  const own = ([q, a]) => [q, a.replace('for now the site only covers', 'for now we only cover')];
  expect(T.en.questions).toEqual(page('en/index.html').map(own));
});
