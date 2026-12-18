// Runs the userscript in headless Chromium:  node tests/ctrl-w-guard.test.js
// Needs the `playwright` package. No request leaves the machine: every URL is answered here.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const SCRIPT = fs.readFileSync(path.join(__dirname, '..', 'ctrl-w-guard.user.js'), 'utf8');

async function newTab(browser) {
  const page = await browser.newPage();
  await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: '<title>t</title><body>x</body>' }));
  // The test decides whether the tab is the active one.
  await page.addInitScript(() => {
    window.testVisible = false;
    Object.defineProperty(document, 'visibilityState', { get: () => (window.testVisible ? 'visible' : 'hidden') });
  });
  await page.addInitScript(SCRIPT);
  await page.goto('https://example.com/');
  await page.click('body'); // Chrome prompts only on a page the user has interacted with.
  return page;
}

async function becomeActive(page) {
  await page.evaluate(() => { window.testVisible = true; document.dispatchEvent(new Event('visibilitychange')); });
}

// Leaves the page; returns whether Chrome asked first. Closing a tab and navigating away
// fire the same beforeunload; headless Chromium only shows the prompt for navigation,
// so that is what the test does.
async function close(page) {
  let asked = false;
  page.on('dialog', (d) => { asked = d.type() === 'beforeunload'; d.dismiss(); });
  page.evaluate(() => { location.href = 'https://example.com/next'; }).catch(() => {});
  await page.waitForTimeout(500);
  await page.close();
  return asked;
}

async function main() {
  const browser = await chromium.launch();

  // Closed right after becoming active: asks.
  let page = await newTab(browser);
  await becomeActive(page);
  assert.strictEqual(await close(page), true, 'fast close should ask');

  // Closed after the guard ran out: closes.
  page = await newTab(browser);
  await becomeActive(page);
  await page.waitForTimeout(1700);
  assert.strictEqual(await close(page), false, 'late close should not ask');

  // A click in the tab ends the guard.
  page = await newTab(browser);
  await becomeActive(page);
  await page.click('body');
  assert.strictEqual(await close(page), false, 'close after a click should not ask');

  // A Ctrl combo does not end the guard.
  page = await newTab(browser);
  await becomeActive(page);
  await page.keyboard.press('Control+w');
  assert.strictEqual(await close(page), true, 'Ctrl+W keydown should not end the guard');

  // A tab that is not active: closes.
  page = await newTab(browser);
  assert.strictEqual(await close(page), false, 'background close should not ask');

  await browser.close();
  console.log('ok');
}

main().catch((e) => { console.error(e); process.exit(1); });
