import { CAMERAS } from '../assets/derive.js';
import { BRIDGES } from '../assets/logic.js';
import worker from '../worker/src/index.js';
import { PAGE, VIEWS } from '../worker/src/cameras.js';

const ask = async (id) => {
  const res = await worker.fetch(new Request(`https://x.test/camera/${id}`), {});
  return [res.status, res.headers.get('location')];
};
const forwardsTo = (location) => { global.fetch = jest.fn(async () => new Response(null, { status: 302, headers: { location } })); };

test('every bridge that shows the link has a camera, and the other way round', () => {
  expect([...CAMERAS].sort()).toEqual(Object.keys(VIEWS).sort());
  expect(CAMERAS.every((id) => BRIDGES.some((b) => b.id === id))).toBe(true);
});

test('a camera opens the video its fixed address points to at that moment', async () => {
  forwardsTo('https://www.youtube.com/embed/KX-bm-Lhy3w?autoplay=1&mute=1');
  expect(await ask('zaragoza')).toEqual([302, 'https://www.youtube.com/watch?v=KX-bm-Lhy3w']);
  forwardsTo('https://www.youtube.com/embed/aaaaaaaaaaa');
  expect(await ask('zaragoza')).toEqual([302, 'https://www.youtube.com/watch?v=aaaaaaaaaaa']);
});

test('when the video is missing, elsewhere or slow, it opens the trust\'s page', async () => {
  for (const to of ['https://elsewhere.test/embed/KX-bm-Lhy3w', 'https://www.youtube.com/embed/']) {
    forwardsTo(to);
    expect(await ask('pdn')).toEqual([302, PAGE]);
  }
  global.fetch = jest.fn(async () => new Response('no such camera'));
  expect(await ask('pdn')).toEqual([302, PAGE]);
  global.fetch = jest.fn(async () => { throw new Error('timed out'); });
  expect(await ask('pdn')).toEqual([302, PAGE]);
});

test('a bridge without a camera, or a made-up one, is not found', async () => {
  for (const id of ['santa-teresa', 'constructor', '']) expect((await ask(id))[0]).toBe(404);
});
