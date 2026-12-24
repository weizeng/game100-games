// Offline mobile regression. Run with NODE_PATH / CHROME_PATH as for check-game.cjs.
// node scripts/scenic/walk-check.cjs [game-id ...]
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const places = require('./guidebook.json');

async function checkControls(page, selector) {
  await page.locator(selector).waitFor({ state:'visible' });
  const problems = await page.locator(selector).evaluate(root => {
    const issues = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > innerWidth || doc.scrollHeight > innerHeight) issues.push('scrollable page');
    for (const button of root.querySelectorAll('button, #stick')) {
      const r = button.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const id = button.id || button.innerText;
      if (r.width < 44 || r.height < 44) issues.push(id + ' smaller than 44px');
      if (r.left < -1 || r.right > innerWidth+1 || r.top < -1 || r.bottom > innerHeight+1) {
        issues.push(id + ' off screen');
      }
      const hit = document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
      if (!button.contains(hit)) issues.push(id + ' blocked by ' + (hit?.id || hit?.tagName));
    }
    return issues;
  });
  assert.deepEqual(problems, [], selector + ': ' + problems.join(', '));
}

// Real touch events exercise native pointer capture and the handoff from the guide.
async function drag(cdp, x, y, dx, dy, hold) {
  const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', { x, y });
  try {
    await send('touchMove', { x:x+dx, y:y+dy });
    if (hold) await hold();
    // Lift a stationary finger. A fling makes Chromium consume the next tap.
    await new Promise(resolve => setTimeout(resolve, 180));
  } finally { await send('touchEnd'); }
}

async function inspectPrint(page) {
  await page.tap('#prints button');
  const colors = await page.locator('#enlarged').evaluate(async img => {
    await img.decode();
    // Sample above the caption so a discarded (blank) WebGL buffer cannot pass.
    const c = document.createElement('canvas').getContext('2d');
    c.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * .7, 0, 0, 32, 32);
    return new Set(new Uint32Array(c.getImageData(0, 0, 32, 32).data.buffer)).size;
  });
  assert.ok(colors > 16, 'blank photo');
  await checkControls(page, '#album');
}

async function check(browser, id, width, height) {
  const page = await browser.newPage({
    viewport:{ width, height }, deviceScaleFactor:width === 360 ? 1 : 2,
    hasTouch:true, isMobile:true, offline:true,
  });
  page.setDefaultTimeout(12000);
  const cdp = await page.context().newCDPSession(page);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const tap = sel => page.tap(sel);
  const text = sel => page.textContent(sel);
  const trip = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), 'heritage:' + id + ':trip');
  try {
    await page.goto(pathToFileURL(path.resolve(__dirname, '../../games', id, 'index.html')).href);
    await checkControls(page, '#startScr');
    assert.ok(!await page.isVisible('#continueBtn'));
    const backdrop=await page.locator('#weatherLayer').evaluate(layer=>getComputedStyle(layer).backgroundColor);
    assert.equal(backdrop,'rgba(0, 0, 0, 0)','Weather must not obscure the landscape');
    const first = await text('#viewName');
    await tap('#nextView');
    assert.notEqual(await text('#viewName'), first);
    await tap('#prevView');
    assert.equal(await text('#viewName'), first);
    await tap('#about');
    assert.ok((await text('#note')).includes(places[id].about));
    await tap('#resumeBtn');
    await tap('#startBtn');
    const initial = await trip();
    assert.deepEqual(initial.stamps, []);
    assert.ok(await page.locator('#cv').evaluate(c => {
      const scale = devicePixelRatio > 1 ? 1.5 : 1;
      return c.width >= c.clientWidth*scale && c.height >= c.clientHeight*scale;
    }), 'low resolution viewport');
    await tap('#light');
    await tap('#fly');
    await tap('#camera');
    assert.equal(await text('#fly'), '鸟瞰');
    assert.equal(await text('#camera'), '跟随视角');
    await tap('#sound');
    assert.equal(await text('#sound'), '开声');
    await tap('#openGeo');
    await tap('#allGeo');
    assert.ok(await page.isVisible(id === 'changan' ? '#cityPlan' : '#geoPin'));
    await tap('#locateGeo');
    if (id !== 'changan') {
      await tap('#inGeo');
      const pin = await page.locator('#geoPin').boundingBox();
      assert.ok(pin && Math.abs(pin.x + pin.width/2 - width/2) < 2);
      assert.ok(Math.abs(pin.y + pin.height + 14 - height/2) < 2);
    }
    await tap('#exitGeo');

    await tap('#tour');
    await tap('#speed');
    await checkControls(page, '#play');
    await page.waitForFunction(() => Number(document.querySelector('#score').textContent) > 0,
      null, { timeout:40000 });
    await tap('#atlas');
    assert.equal(await page.locator('#sites button').count(), places[id].total);
    assert.ok(await page.locator('#sites button.done').count() > 0);
    await tap('#sites button:last-child');
    await page.waitForFunction(() => document.querySelector('#direction').textContent.includes('导游'));
    const stick = await page.locator('#stick').boundingBox();
    await drag(cdp, stick.x + stick.width/2, stick.y + stick.height/2, 0, -36,
      () => page.locator('#speed').waitFor({ state:'hidden' }));
    await drag(cdp, width/2, height/2, 52, 20);
    await tap('#takePhoto');
    const shot = await trip();
    assert.equal(shot.third, false);
    assert.notEqual(shot.night, initial.night);
    assert.ok(shot.stamps.length > 0 && shot.elapsed > 0);
    assert.ok(Math.hypot(shot.x-initial.x, shot.z-initial.z) > .1);
    await checkControls(page, '#lens');
    await drag(cdp, width/2, height/2, 36, 21);
    await tap('#gridToggle');
    assert.equal(await page.getAttribute('#gridToggle','aria-pressed'), 'false');
    await tap('#changeZoom');
    assert.equal(await text('#changeZoom'), '1.5×');
    await tap('#shutter');
    await page.waitForFunction(() => document.querySelector('#photoStatus').textContent.includes('已存入'));
    await tap('#lensAlbum');
    await inspectPrint(page);
    await tap('#closeAlbum');
    await tap('#closeLens');

    // A headless Chromium page stays visible even when a second tab is opened.
    await page.evaluate(() => {
      Object.defineProperty(document,'hidden',{ configurable:true, value:true });
      try { document.dispatchEvent(new Event('visibilitychange')); }
      finally { delete document.hidden; }
    });
    await checkControls(page, '#sheet');
    const saved = await trip();
    assert.deepEqual({ ...saved, elapsed:shot.elapsed }, shot, 'photo changed walker position');
    await tap('#homeBtn');
    await page.reload();
    await checkControls(page, '#startScr');
    await tap('#albumBtn');
    await inspectPrint(page);
    await tap('#deletePrint');
    assert.ok(await page.isVisible('#enlarged'));
    await tap('#deletePrint');
    assert.equal(await page.locator('#prints button').count(), 0);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), 'heritage:' + id + ':prints'), null);
    await tap('#closeAlbum');
    await tap('#continueBtn');
    assert.deepEqual(await trip(), saved, 'trip did not survive reload');
    assert.equal(await text('#score'), String(saved.stamps.length));
    assert.equal(await text('#camera'), '跟随视角');
    await tap('#pauseBtn');
    assert.equal(await page.locator('#seals .earned').count(), saved.stamps.length);
    await tap('#restartBtn');
    assert.deepEqual((await trip()).stamps, []);
    assert.deepEqual(errors, []);
    console.log('PASS', id, width, height);
  } catch (e) {
    console.error(id, width, height, errors);
    throw e;
  } finally { await page.close(); }
}

(async () => {
  const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(places);
  for (const id of ids) assert.ok(Object.hasOwn(places, id), 'Unknown scenic game: ' + id);
  const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH || undefined });
  try {
    for (const id of ids) {
      await check(browser, id, 360, 640);
      await check(browser, id, 390, 844);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
