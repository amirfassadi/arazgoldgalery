import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';

const origin = 'http://127.0.0.1:34182';
const server = spawn(process.execPath, ['.next/standalone/server.js'], {
  env: {...process.env, HOSTNAME: '127.0.0.1', PORT: '34182', NODE_ENV: 'production'},
  stdio: ['ignore', 'inherit', 'inherit'],
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) throw new Error(`Runtime exited: ${server.exitCode}`);
    try { ready = (await fetch(origin)).ok; } catch {}
    if (ready) break;
    await delay(250);
  }
  assert(ready, 'Standalone runtime did not become ready');
  browser = await chromium.launch({headless: true});
  for (const width of [320, 390, 1440]) {
    const context = await browser.newContext({viewport: {width, height: 1000}});
    const page = await context.newPage();
    const errors = [];
    const bff = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);});
    page.on('request', request => {if (new URL(request.url()).pathname.startsWith('/bff')) bff.push(request.url());});
    for (const route of ['/', '/preview']) {
      const response = await page.goto(origin + route, {waitUntil: 'networkidle'});
      assert.equal(response.status(), 200);
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => ({
        lang: document.documentElement.lang, dir: document.documentElement.dir,
        overflow: document.documentElement.scrollWidth > innerWidth,
        font: document.fonts.check('14px Vazirmatn'),
      }));
      assert.deepEqual(layout, {lang: 'fa', dir: 'rtl', overflow: false, font: true});
      if (route === '/') {
        assert(await page.locator('#mobile').isDisabled());
        assert(await page.getByRole('button', {name: 'ورود — به‌زودی'}).isDisabled());
      } else {
        assert(await page.getByText('داده نمونه — واقعی نیست', {exact: true}).isVisible());
      }
    }
    await page.getByRole('link', {name: 'بازگشت به ورود'}).click();
    await page.waitForURL(origin + '/');
    await page.getByRole('link', {name: /پیش‌نمایش طراحی/}).click();
    await page.waitForURL(origin + '/preview');
    assert.deepEqual(errors, []);
    assert.deepEqual(bff, []);
    await context.close();
    console.log(`PASS browser and navigation at width ${width}`);
  }
  for (const asset of ['/icon.svg', '/fonts/vazirmatn-arabic.woff2', '/fonts/vazirmatn-latin.woff2']) {
    assert.equal((await fetch(origin + asset)).status, 200);
  }
  assert.equal((await fetch(origin + '/ci-missing-page')).status, 404);
  console.log('PASS standalone assets and 404');
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    const closed = new Promise(resolve => server.once('exit', resolve));
    server.kill('SIGTERM');
    await Promise.race([closed, delay(5000)]);
    if (server.exitCode === null) server.kill('SIGKILL');
  }
}
