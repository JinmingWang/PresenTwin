// Exercise script animations that change neither attributes nor text. Run inside
// the real presenter and audience windows opened by the presentation-size test.
const assert = require('node:assert/strict');

module.exports = async function checkAudienceAnimations(page, audience) {
  const child = async (window, selector) => (await window.locator(selector).elementHandle()).contentFrame();
  const presenter = await child(page, '#stage');
  let mirror = await child(audience, 'iframe');
  const selector = '#motion-regression';
  await presenter.evaluate(() => {
    const element = document.createElement('div');
    element.id = 'motion-regression';
    document.body.append(element);
  });
  await mirror.locator(selector).waitFor({state:'attached'});
  await presenter.locator(selector).evaluate(element => {
    window.testMotion = element.animate([{opacity:0}, {opacity:1}], {
      duration:4000, direction:'reverse', iterations:Infinity
    });
  });
  const running = () => mirror.waitForFunction(() => {
    const animation = document.querySelector('#motion-regression')?.getAnimations()[0];
    return animation?.playState === 'running' && animation.startTime !== null;
  });
  async function checkClock() {
    const start = element => performance.timeOrigin + element.getAnimations()[0].startTime;
    const times = await Promise.all([presenter, mirror].map(frame => frame.locator(selector).evaluate(start)));
    assert.ok(Math.abs(times[0] - times[1]) < 5, 'same start instant across windows');
  }
  await running();
  await checkClock();
  await presenter.evaluate(() => {
    window.testMotion.pause();
    window.testMotion.currentTime = 1000;
  });
  const frozen = () => mirror.waitForFunction(() => {
    const element = document.querySelector('#motion-regression');
    return element?.getAnimations()[0]?.playState === 'paused' && getComputedStyle(element).opacity === '0.75';
  });
  await frozen();
  await audience.reload();
  await audience.frameLocator('iframe').locator(selector).waitFor({state:'attached'});
  mirror = await child(audience, 'iframe');
  await frozen();
  await presenter.evaluate(() => {
    window.testMotion.playbackRate = -0.5;
    window.testMotion.play();
  });
  await running();
  assert.equal(await mirror.locator(selector).evaluate(el => el.getAnimations()[0].playbackRate), -0.5);
  await checkClock();
  await presenter.evaluate(() => window.testMotion.cancel());
  await mirror.waitForFunction(() => !document.querySelector('#motion-regression').getAnimations().length);
  await presenter.locator(selector).evaluate(element => element.remove());
};
