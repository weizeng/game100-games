import {build} from 'vite';
import {chromium} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const r=await build({configFile:false,plugins:[{name:'test-only-hooks',transform(code,id){if(id.endsWith('/src/main.js'))return code+`;window.testGame={reset,
 through(i,offset=0,delay=1){
   const c=skyRings[i].position;
   elapsed+=delay;
   player.position.set(c.x+offset,c.y,c.z-1);
   flyThrough(c.x+offset,c.y,c.z+1);
   return [nextRing,chain,score];
 },setTime:(t)=>{elapsed=t;update(.01)},step:(seconds)=>{for(let t=0;t<seconds&&state==='play';t+=.05)update(.05);},move:(x,y,z)=>player.position.set(x,y,z),fly,sailing,pulse,spawn,get hp(){return hp},get core(){return coreHp},get boss(){return !!boss},get dawn(){return dawn},get phase(){return phase},get state(){return state},get score(){return score},get travel(){return travel},get position(){return player.position.toArray()},damage:()=>hurt(200),bossPulse:()=>{if(boss){player.position.copy(boss.m.position);boss.hp=1;pulseCD=0;pulse();}}};`;}}],build:{write:false,lib:{entry:'src/main.js',name:'Test',formats:['iife']},minify:true}});
const js=(Array.isArray(r)?r[0]:r).output.find(x=>x.type==='chunk').code;
const html=fs.readFileSync('index.html','utf8').replace('<script type="module" src="/src/main.js"></script>',()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**',r=>r.abort());await page.route('http://**',r=>r.abort());await page.addInitScript(()=>window.requestAnimationFrame=()=>0);await page.goto('about:blank');await page.setContent(html);await page.locator('#startBtn').click();
assert.deepEqual(await page.evaluate(()=>{
 const g=testGame;
 g.reset();
 const grounded=g.through(0);
 g.fly();
 const checks=[grounded,g.through(0,5),g.through(0),g.through(0),g.through(1),g.through(2,2,7)];
 g.reset();return checks
}),[[0,0,0],[0,0,0],[1,1,35],[1,1,35],[2,2,90],[3,1,110]]);
await page.evaluate(()=>{testGame.fly();testGame.move(0,30,15);});assert.equal(await page.evaluate(()=>testGame.travel),'fly');await page.evaluate(()=>testGame.fly());assert.equal(await page.evaluate(()=>testGame.travel),'walk');await page.evaluate(()=>{testGame.move(0,2,66);testGame.sailing();});assert.equal(await page.evaluate(()=>testGame.travel),'boat');await page.evaluate(()=>testGame.sailing());assert.equal(await page.evaluate(()=>testGame.travel),'walk');
await page.locator('#pauseBtn').click();assert.equal(await page.evaluate(()=>testGame.state),'pause');await page.locator('#resumeBtn').click();
await page.evaluate(()=>{testGame.reset();testGame.fly();testGame.move(-9,8,-13);testGame.step(.1);});assert.equal(await page.evaluate(()=>testGame.dawn),1);
await page.evaluate(()=>{testGame.reset();testGame.move(200,85,200);testGame.fly();testGame.step(46);});assert.equal(await page.evaluate(()=>testGame.phase),1);
await page.evaluate(()=>testGame.step(45));assert.equal(await page.evaluate(()=>testGame.phase),2);
// Move to nighttime directly after reset to isolate the boss encounter from core defence.
await page.evaluate(()=>{testGame.reset();});
// A fresh scripted simulation with regular resets of health is unnecessary: the state transition is tested via the same update with a large delta.
await page.evaluate(()=>testGame.setTime(136));assert.equal(await page.evaluate(()=>testGame.boss),true);await page.evaluate(()=>testGame.bossPulse());assert.equal(await page.evaluate(()=>testGame.state),'end');await page.locator('#menuBtn').click();await page.locator('[data-mode=endless]').click();await page.locator('#startBtn').click();await page.evaluate(()=>{testGame.setTime(136);testGame.bossPulse();});assert.equal(await page.evaluate(()=>testGame.state),'play');await page.evaluate(()=>testGame.setTime(181));assert.equal(await page.evaluate(()=>testGame.phase),0);
await page.evaluate(()=>testGame.damage());assert.equal(await page.evaluate(()=>testGame.state),'end');await page.locator('#againBtn').click();assert.equal(await page.evaluate(()=>testGame.state),'play');assert.equal(await page.evaluate(()=>testGame.score),0);
const live=await browser.newPage({viewport:{width:390,height:844}});await live.goto(new URL('../../games/skywarden/index.html',import.meta.url).href);await live.locator('#startBtn').click();await live.waitForTimeout(500);await live.screenshot({path:'../../.artifacts/skywarden-mobile.png'});assert.deepEqual(errors,[]);await browser.close();console.log('PASS flight, landing, boarding, disembarking, dawn pickup, daytime/dusk transition, pause, defeat and restart');

