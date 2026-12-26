// Browser regression for the local scenic games. Same NODE_PATH and CHROME_PATH as check-game.cjs.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const places = require('./scenic/guidebook.json');
const root = path.resolve(__dirname, '..');
const games = fs.readdirSync(path.join(root, 'games')).filter(id => {
  const file = path.join(root, 'games', id, 'meta.json');
  return fs.existsSync(file) && JSON.parse(fs.readFileSync(file)).series === 'heritage3d';
});

async function check(browser, id) {
  const page = await browser.newPage({
    viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, offline: true,
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(pathToFileURL(path.join(root, 'games', id, 'index.html')).href);
    await page.tap('#enterGeo');
    await page.locator('#survey').waitFor({ state: 'visible' });
    const first = await page.innerText('#geoName');
    assert.ok(first);
    await page.tap('#nextGeo');
    assert.notEqual(await page.innerText('#geoName'), first);
    const distance = await page.innerText('#geoScale');
    await page.tap('#inGeo');
    assert.notEqual(await page.innerText('#geoScale'), distance);
    await page.tap('#allGeo');
    assert.equal(await page.innerText('#geoName'), '全景');
    await page.tap('#exitGeo');
    await page.tap('#startBtn');
    await page.tap('#fly');
    assert.equal(await page.innerText('#fly'), '落地');
    await page.tap('#camera');
    assert.equal(await page.innerText('#fly'), '鸟瞰');
    assert.equal(await page.innerText('#camera'), '跟随视角');
    await page.tap('#camera');
    assert.equal(await page.innerText('#camera'), '第一人称');
    await page.tap('#openGeo');
    await page.tap('#allGeo');
    assert.ok(await page.isVisible(id === 'changan' ? '#cityPlan' : '#geoPin'));
    await page.tap('#locateGeo');
    if (id !== 'changan') {
      await page.tap('#inGeo');
      const pin = await page.locator('#geoPin').boundingBox();
      assert.ok(pin && Math.abs(pin.x + pin.width / 2 - 180) < 2);
      assert.ok(Math.abs(pin.y + pin.height + 14 - 320) < 2);
    }
    await page.tap('#exitGeo');
    assert.ok(await page.isVisible('#tour'));
    if (!places[id].field) {
      const twilight = places[id].twilight ? '夕阳' : '暮色';
      await page.tap('#light');
      assert.equal(await page.innerText('#light'), places[id].dark ? twilight : '日景');
      await page.tap('#light');
      assert.equal(await page.innerText('#light'), places[id].dark ? '日景' : twilight);
    } else {
      await page.tap('#fieldBtn');
      await page.locator('#onSite').evaluate(img => img.decode());
      await page.tap('#mapTab');
      const map = () => page.locator('#terrain').evaluate(cv => cv.toDataURL());
      const initial = await map();
      await page.tap('#bigger');
      assert.notEqual(await map(), initial, 'Zoom should change the map');
      await page.tap('#resetZoom');
      assert.equal(await map(), initial, 'Reset should restore the map');
      await page.tap('#returnWalk');
    }
    await page.tap('#tour');
    await page.tap('#speed');
    assert.match(await page.innerText('#speed'), /1\.6/);
    await page.tap('#atlas');
    assert.ok(await page.locator('#sites button').count() >= 6);
    if (id === 'gulangyu') {
      assert.equal(await page.locator('#sites button').count(), 7);
      assert.match(await page.innerText('#sites'), /郑成功/);
    }
    await page.tap('#resumeBtn');
    await page.keyboard.down('w');
    await page.waitForFunction(() => document.querySelector('#tour').textContent === '导游');
    await page.keyboard.up('w');
    await page.tap('#pauseBtn');
    await page.tap('#restartBtn');
    assert.equal(await page.innerText('#score'), '0');
    assert.deepEqual(errors, []);
    console.log('PASS', id);
  } finally {
    await page.close();
  }
}
(async () => {
  assert.ok(games.length >= 8);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    for (const id of games) await check(browser, id);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
