// Simulate guide movement separately from browser rendering tests in check-scenic.cjs.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const games = path.resolve(__dirname, '../games');
const ids = fs.readdirSync(games).filter(id => {
  const meta = path.join(games, id, 'meta.json');
  return fs.existsSync(meta) && JSON.parse(fs.readFileSync(meta)).series === 'heritage3d';
});
function inspect() {
  start();
  const visits = [];
  const verifyStreet = typeof streets !== 'undefined';
  if (verifyStreet) {
    for (const part of ['body','arm','forearm','thigh','shin','dome']) {
      if (!figure[part]?.length) throw new Error('Missing Blender geometry ' + part);
    }
    for (let i = 0; i < spots.length; i++) {
      const path = pathTo(i);
      if (!path.length) throw new Error('Unreachable ' + spots[i][2]);
      let length = 0;
      for (const [a,b] of path) {
        const d = Math.hypot(x-a,z-b);
        for (let j=0; j<d; j+=.3) {
          const u=x+(a-x)*j/d, v=z+(b-z)*j/d;
          if (blocked(u,v) || ground(u,v)<0) throw new Error('Obstruction at '+[u,v]);
        }
        length += d;
        x=a; z=b;
      }
      visits.push(Math.round(length));
    }
    start();
  }
  document.getElementById('tour').click();
  for (let i=0; i<18000 && !finished; i++) {
    clock += .08;
    update(.08);
    if (![x,z,yaw,pitch].every(Number.isFinite)) throw new Error('Invalid pose');
  }
  return {score: stamps.size, total: spots.length, finished, visits};
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  let failures = 0;
  try {
    for (const id of ids) {
      const page = await browser.newPage({offline:true, viewport:{width:360,height:640}});
      try {
        const html = fs.readFileSync(path.join(games,id,'index.html'),'utf8');
        await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
        await page.setContent(html.replace('function frame(ms){', () =>
          'window.inspectTour = '+inspect.toString()+';function frame(ms){'));
        const result = await page.evaluate(() => window.inspectTour());
        assert.equal(result.score,result.total);
        assert.ok(result.finished);
        console.log('PASS',id,result.score,result.visits);
      } catch (e) {
        failures++;
        console.error('FAIL', id, e.message);
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
  if (failures) process.exitCode = 1;
})().catch(e => {console.error(e);process.exitCode=1;});
