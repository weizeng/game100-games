// Regression checks for mode selection and the original campaign boundaries.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const root = path.resolve(__dirname,'../games');
const cases = {
  neonfish() {
    const initial=time;
    earned=10000;
    tick(.04);
    if (state!=='play'||time!==initial) return false;
    fish=[]; pearls=0; tick(.04);
    return state==='play' && pearls>=SP.neon.cost;
  },
  neonmirror() {
    const before=time, amount=ink;
    begin(__mr.toPx([-.4,.2])); move(__mr.toPx([-.2,.4])); endStroke();
    $('bDone').click(); tick(.04);
    if (ops.length!==4 || ink!==amount || time!==before || !strokes.length) return false;
    $('bDone').click();
    return state==='play' && ops.length===12;
  },
  blackjack() {
    hand=handsMax(); chips=T.target+5;finish([]);
    if(state!=='bet')return false;
    chips=0;finish([]);
    return state==='over';
  },
  metromap() {return !!LV[li].endless;},
  pulsegrid() {
    if(!endless) return false;
    score=100;startRun(1,true);
    return score===0 && movesLeft>0;
  },
  watersort() {
    for(let n=1;n<=4;n++)prog.stars[n]=1;
    if(nextPlayable()!==6)return false;
    lvl=4; $('nextBtn').click();
    if(lvl!==6)return false;
    openLevels();
    return !document.querySelector('#lvlScr button.lvl:disabled');
  },
  saltpan() {
    for(let i=0;i<11;i++)$('nextBtn').click();
    return day===12 && state==='play';
  }
};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  let count=0;
  try {
    for(const id of fs.readdirSync(root)){
      if(process.argv.length>2 && !process.argv.slice(2).includes(id))continue;
      const file=path.join(root,id,'index.html');
      if(!fs.existsSync(file))continue;
      const html=fs.readFileSync(file,'utf8');
      const mode=html.includes('id="swapTask"')?'practice':html.includes('function casualResult(')?'casual':html.includes('K.finishClassic=')?'classic':null;
      if(!mode&&!cases[id])continue;
      const p=await browser.newPage({viewport:{width:360,height:640},hasTouch:true});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(pathToFileURL(file).href);
      await p.locator(id==='saltpan'?'#labBtn':'#startBtn').click({timeout:6500});
      if(cases[id])assert.ok(await p.evaluate(cases[id]),id);
      if(mode) {
        const result=await p.evaluate(async mode=>{
          const kit=window.__T.kit;
          if(kit.state!=='play'||!kit[mode])return 'wrong mode';
          if(kit.afterRound){
            let called=0;
            const wait=()=>new Promise(resolve=>setTimeout(resolve,25));
            kit.afterRound(()=>called++,1);
            kit.pause();
            await wait();
            if(called)return 'result during pause';
            kit.resume();
            if(called!==1)return 'missing result on resume';
            kit.afterRound(()=>called++,1);
            kit.pause();
            document.getElementById('restartBtn').click();
            await wait();
            if(called!==1)return 'stale result after restart';
          }
          kit.pause();
          if(mode==='practice'){
            for(let i=0;i<4;i++){
              document.getElementById('swapTask').click();
              if(kit.state!=='play'||kit.isBoss(kit.lv))return 'practice rotation';
              kit.pause();
            }
          }
          document.getElementById('restartBtn').click();
          if(!kit[mode]||kit.state!=='play')return 'restart';
          kit.pause(); document.getElementById('menuBtn').click();
          return document.getElementById('startScr').classList.contains('hidden')?'return to menu':'ok';
        },mode);
        assert.equal(result,'ok',id+' '+result);
      }
      assert.deepEqual(errors,[],id);
      await p.close();count++;
    }
    console.log('Passed',count,'mode checks');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
