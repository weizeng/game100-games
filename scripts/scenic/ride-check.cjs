// Exercise Harbin's moving ride cameras without waiting for real-time revolutions.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

// Injected into the game's closure. Only the test clock and starting coordinates
// are synthetic. The actual buttons, camera, WebGL passes and saves are used.
function inspect() {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const eye = () => Array.from(gl.getUniform(program,loc.eye));
  const near = (a,b) => Math.abs(a-b)<.01;
  const visible = id => $(id).getBoundingClientRect().width>0;
  function reachable(id) {
    const button=$(id), r=button.getBoundingClientRect();
    check(r.width>=44 && r.height>=44 && button.contains(
      document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)), id+' unreachable');
  }
  muted=true;
  $('startBtn').click();
  walkFrame(0);
  check(!visible('rideBtn'),'Unexpected ride at entrance');
  for (const [id,kind,seconds] of [[5,'wheel',24],[6,'slide',10.8]]) {
    [x,z]=spots[id];
    [yaw,pitch]=views[id];
    const initial=[x,z];
    walkFrame(0);
    check(stamps.has(id),'Missing stamp');
    $('fly').click(); walkFrame(0);
    check(!visible('rideBtn'),'Boarded from bird view');
    $('fly').click(); walkFrame(0);
    reachable('rideBtn');
    const board=()=>{
      $('rideBtn').click();
      check(ride?.kind===kind && mode==='ride' && !visible('play'),'Board '+kind);
      reachable('ridePause'); reachable('rideExit');
    };
    board();
    window.dispatchEvent(new Event('blur'));
    check(ride.paused && $('ridePause').textContent==='继续','Background pause');
    const elapsed=ride.elapsed;
    drawRide(ride.last+1000);
    check(ride.elapsed===elapsed,'Paused clock moved');
    $('ridePause').click();
    check(!ride.paused,'Resume');
    $('rideExit').click();
    check(!ride && mode==='walk' && x===initial[0] && z===initial[1],'Early exit');
    board();
    const startEye=eye();
    ride.elapsed=seconds/2;
    drawRide(ride.last);
    const midway=eye();
    if (kind==='wheel') {
      check(midway[1]>60 && startEye[1]<5,'Wheel height');
      check(near(midway[0],wheel[0]+radius*Math.cos(spinAngle(clock)+ride.cabin)),'Cabin drift');
    } else {
      check(near(midway[0],slideX(.5)) && near(midway[2],chute(.5)[2]),'Outside chute');
      check(startEye[1]>17 && midway[1]<4,'Slide height');
    }
    $('ridePause').click();
    check(ride.paused,'Pause by button');
    $('ridePause').click();
    ride.elapsed=seconds;
    drawRide(ride.last);
    check(ride===null && mode==='walk' && !visible('ridePanel'),'Disembark');
    check(kind==='wheel' ? x===initial[0] && z===initial[1] :
      x===slideX(1) && z>chute(1)[2] && !visible('rideBtn'),'Exit position');
    check(ground(x,z)>=0 && pathTo(7).length,'Unreachable exit');
    check(validTrip(pendingTrip) && pendingTrip.x===x && pendingTrip.z===z &&
      pendingTrip.stamps.includes(id),'Lost position or stamp');
    check(gl.getError()===gl.NO_ERROR,'WebGL error');
  }
}

(async () => {
  const html=fs.readFileSync(path.join(__dirname,'../../games/harbinice/index.html'),'utf8');
  const browser=await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    for (const [width,height] of [[360,640],[390,844]]) {
      const page=await browser.newPage({ viewport:{width,height}, offline:true, hasTouch:true, isMobile:true });
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{ if (/^https?:/.test(r.url())) errors.push(r.url()); });
      await page.evaluate(()=>{ window.requestAnimationFrame=()=>0; });
      await page.setContent(html.replace('function frame(ms){',()=>
        'window.inspectRides='+inspect.toString()+';function frame(ms){'));
      await page.evaluate(()=>window.inspectRides());
      assert.deepEqual(errors,[]);
      console.log('PASS harbinice',width+'x'+height,'wheel + slide, pause, exit, resume, landing');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
