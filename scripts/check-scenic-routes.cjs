// Simulate guide movement separately from browser rendering tests in scenic/walk-check.cjs.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const games = path.resolve(__dirname, '../games');
const allIds = fs.readdirSync(games).filter(id => {
  const meta = path.join(games, id, 'meta.json');
  return fs.existsSync(meta) && JSON.parse(fs.readFileSync(meta)).series === 'heritage3d';
});
const ids = process.argv.length>2 ? process.argv.slice(2) : allIds;
for (const id of ids) assert.ok(allIds.includes(id), 'Unknown scenic game '+id);
function inspect() {
  start();
  const visits = [];
  const verifyStreet = typeof streets !== 'undefined';
  if (place.id === 'zhongshanling') {
    // Sample both sides of every landing, including the last nine steps.
    // The display reports elevation, so descending must undo the count.
    const originalZ = z;
    const steps = [24,20,20,29,40,31,31,31,31,30,42,54,9];
    if (flights.length !== steps.length) throw Error('Missing staircase');
    const samples = [[z,0]];
    let total = 0;
    for (const [i,n] of steps.entries()) {
      const {foot,top} = flights[i];
      samples.push([foot+.01,total]);
      for (let k=1;k<=n;k++) samples.push([foot+(top-foot)*(k-.5)/n,++total]);
      samples.push([top-.01,total]);
    }
    for (const [position,count] of samples.concat([...samples].reverse())) {
      z=position;
      readSteps();
      if (ground(0,z)<0 || altimeter.children[1].textContent!==count+' / 392 级')
        throw Error('Step counter or collision failed at '+position+', expected '+count);
    }
    z=originalZ;
    if (ground(0,11)>=0 || ground(0,5.47)>=0 || ground(0,44)<0 || ground(0,147)<0)
      throw Error('Blocked entrance or missing stele/rail collision');
  }
  if (verifyStreet) {
    for (const part of ['body','arm','forearm','thigh','shin','dome']) {
      if (!figure[part]?.length) throw new Error('Missing Blender geometry ' + part);
    }
  }
  // A full tour alone can miss broken direct routes and false stamps en route.
  const spawn = [x,z];
  let pairs = 0;
  for (const [x0,z0] of [spawn,...spots]) for (let i=0; i<spots.length; i++) {
    x=x0;z=z0;
    if (!guide(i,true)) throw new Error('Unreachable '+spots[i][2]+' from '+[x0,z0]);
    const expected = routeDistance();
    let total=0;
    for (const [a,b] of route) {
      const d=Math.hypot(a-x,b-z), n=Math.max(1,Math.ceil(d/(verifyStreet?.24:.09)));
      for (let j=1; j<=n; j++) {
        const u=x+(a-x)*j/n, v=z+(b-z)*j/n;
        if (ground(u,v)<0 || (verifyStreet&&blocked(u,v))) throw new Error('Obstruction en route to '+spots[i][2]+' at '+[u,v]+' from '+[x0,z0]);
      }
      total+=d;x=a;z=b;
    }
    if (!Number.isFinite(total+expected) || Math.abs(total-expected)>.001 || Math.hypot(x-spots[i][0],z-spots[i][1])>.001)
      throw new Error('Wrong length or endpoint at '+spots[i][2]);
    pairs++;
  }
  start();
  const advance = () => {
    clock+=.08; update(.08);
    if (![x,z,yaw,pitch].every(Number.isFinite) || ground(x,z)<0) throw new Error('Invalid pose at '+[x,z]);
    if (!tour || routeDistance()<.4) return;
    const [a,b]=route[0], heading=Math.atan2(a-x,z-b)-yaw;
    const needle=document.getElementById('bearing').style;
    const actual=Number.parseFloat(needle.transform.slice(7));
    const label=document.getElementById('direction').textContent;
    if (needle.display==='none' || !Number.isFinite(actual) || Math.abs(Math.sin((actual-heading)/2))>.0001
      || !label.includes(spots[visit][2]) || !label.includes(String(Math.ceil(routeDistance()))))
      throw new Error('Wrong bearing or distance on the way to '+spots[visit][2]+': '+label);
  };
  guide(spots.length-1,true);
  const manual=[yaw,pitch];
  freeLookUntil=clock+3;
  advance();
  if (yaw!==manual[0]||pitch!==manual[1]) throw new Error('Guide interrupted free look');
  freeLookUntil=0;
  keys.KeyW=true;
  advance();
  keys.KeyW=false;
  if (tour||route.length||routeDistance()!==0) throw new Error('Manual takeover failed');
  if (!guide(spots.length-1,true)) throw new Error('Could not resume at a fractional position');
  document.getElementById('speed').click();
  if (pace!==1.6) throw new Error('Fast guide unavailable');
  let previous=routeDistance();
  for (let i=0; tour&&i<14000; i++) {
    advance();
    const distance=routeDistance();
    if (!Number.isFinite(distance)||distance>previous+.001) throw new Error('Invalid route distance');
    previous=distance;
  }
  if (tour||stamps.size!==1||!stamps.has(spots.length-1)) throw new Error('Unexpected single-stop stamps '+[...stamps]);
  // Leave for the next missing stamp, save mid-leg and reopen at that exact
  // point. The guide must skip the collected last stop after relaunch.
  document.getElementById('tour').click();
  advance();
  if (!tour||visit!==0) throw new Error('Wrong destination after a single stop');
  const saved=[x,z,yaw,pitch,elapsed];
  pause();
  document.getElementById('homeBtn').click();
  document.getElementById('continueBtn').click();
  if (![x,z,yaw,pitch,elapsed].every((n,i)=>n===saved[i]) || !stamps.has(spots.length-1))
    throw new Error('Lost mid-route progress');
  if (!tour) document.getElementById('tour').click();
  for (let i=0; i<18000 && !finished; i++) {
    advance();
    if (tour&&visit===spots.length-1) throw new Error('Returning to a collected stop');
  }
  if (!finished||pendingTrip||tour) throw new Error('Resumed tour did not finish cleanly');
  start();
  if (stamps.size||tour||pace!==1) throw new Error('Restart left stale guide progress');
  document.getElementById('tour').click();
  for (let i=0; i<18000 && !finished; i++) {
    advance();
    if (stamps.size>visits.length) {
      if (!stamps.has(visits.length)) throw new Error('Unordered stamps '+[...stamps]);
      const [heading,tilt]=views[visits.length];
      const offset=Math.atan2(Math.sin(heading-yaw),Math.cos(heading-yaw));
      if (Math.abs(offset)>Math.PI/12||Math.abs(tilt-pitch)>Math.PI/12)
        throw new Error('Landmark out of frame on arrival at '+spots[visits.length][2]);
      visits.push(spots[visits.length][2]);
    }
  }
  return {score: stamps.size, total: spots.length, finished, visits, pairs};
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
        console.log('PASS',id,result.score,'stops,',result.pairs,'paths',result.visits.join(' → '));
      } catch (e) {
        failures++;
        console.error('FAIL', id, e.message);
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
  if (failures) process.exitCode = 1;
})().catch(e => {console.error(e);process.exitCode=1;});
