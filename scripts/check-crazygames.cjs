const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const dir = path.resolve(__dirname, '../.artifacts/crazygames/canyon-runway');
const html = fs.readFileSync(path.join(dir, 'game/index.html'));
const shell = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{width:100vw;height:100dvh;border:0;display:block}</style><iframe sandbox="allow-scripts allow-same-origin" src="/game"></iframe>';
const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (req.url === '/') return res.end(shell);
  if (req.url === '/game') return res.end(html);
  res.writeHead(404).end();
});

async function scenario(browser, base, viewport, touch, fullRoute) {
  const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  try {
    const page = await context.newPage();
    const errors = [];
    await context.route('**/*', route => {
      if (route.request().url().startsWith(base) || route.request().url().startsWith('data:')) return route.continue();
      errors.push(`Unexpected request: ${route.request().url()}`);
      return route.abort();
    });
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.install();
    const loadedAt = Date.now();
    await page.goto(base);
    const game = page.frameLocator('iframe');
    const doc = game.locator('html');
    assert.equal(await doc.getAttribute('lang'), 'en');
    const play = game.getByRole('button', { name: 'Play', exact: true });
    await play.waitFor();
    assert.ok(Date.now() - loadedAt < 20000, 'Start view must load within 20 seconds');
    assert.equal(await game.getByRole('heading', { name: 'Canyon Runway' }).count(), 1);
    assert.equal(await doc.evaluate(el => el.scrollHeight <= el.clientHeight), true);
    assert.equal(await doc.evaluate(() => typeof window.__T), 'undefined');
    const status = () => page.frames()[1].evaluate(() => ({
      state, mode, lvl, score, lives, holding, gliding: player.gliding, rider: player.mode, seg: player.seg,
      ready: player.u >= (cables[player.seg]?.winA + cables[player.seg]?.winB) / 2 + .025,
      cleared: clearedSegs, target: targetSegs, best
    }));
    const jumpWhenReady = async down => {
      for (let i = 0; i < 80; i++) {
        const current = await status();
        if (current.state !== 'play') throw new Error(`Unexpected ${current.state} before jump`);
        if (current.rider === 'zip' && current.ready) return down();
        await page.clock.runFor(34);
      }
      throw new Error('Green release zone was not reached');
    };
    if(touch)await play.tap();else await play.click();
    assert.equal((await status()).state, 'play');
    if(touch){
      const box=await game.getByRole('button',{name:'Jump or glide'}).boundingBox();
      assert.ok(box.width>=44&&box.height>=44,'Touch target below 44 px');
      const cdp=await context.newCDPSession(page);
      const contact={x:box.x+box.width/2,y:box.y+box.height/2};
      await jumpWhenReady(()=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[contact]}));
      assert.equal((await status()).rider,'air');
      assert.equal((await status()).gliding,true);
      await page.clock.runFor(110);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.equal((await status()).holding,false);
      await game.getByRole('button',{name:'Pause (P)'}).tap();
    }else{
      await jumpWhenReady(()=>page.keyboard.down('Space'));
      assert.equal((await status()).rider,'air');
      assert.equal((await status()).gliding,true);
      await page.keyboard.press('p');
      await page.keyboard.up('Space');
    }
    assert.equal((await status()).state, 'pause');
    assert.equal((await status()).holding, false);
    await page.clock.runFor(800);
    assert.equal((await status()).state, 'pause');
    const resume=game.getByRole('button',{name:'Resume'});
    if(touch)await resume.tap();else await resume.click();
    assert.equal((await status()).state, 'play');

    if(fullRoute){
      let held=false;
      for(let i=0;i<1100;i++){
        const current=await status();
        if(current.state==='over')break;
        if(current.rider==='zip'){
          if(held){await page.keyboard.up('Space');held=false;}
          if(current.ready){await page.keyboard.down('Space');held=true;}
        }else if(!held){await page.keyboard.down('Space');held=true;}
        await page.clock.runFor(34);
      }
      await page.keyboard.up('Space');
      const finish=await status();
      assert.equal(finish.state,'over');
      assert.equal(finish.cleared,finish.target,'Expected to clear Route 1 with browser input');
      await game.getByRole('heading',{name:'Route cleared!'}).waitFor();
      await game.getByRole('button',{name:'Next route'}).click();
      assert.equal((await status()).lvl,2);
      await page.reload();
      await game.getByRole('button',{name:'Routes'}).click();
      assert.match(await game.locator('#lvlInfo').innerText(),/Cleared 1\/20/);
      await game.getByRole('button',{name:'Workshop'}).click();
      await game.getByRole('heading',{name:'Workshop'}).waitFor();
      assert.equal(await game.getByRole('button',{name:'35 coins',exact:true}).isEnabled(),true);
      await game.getByRole('button',{name:'35 coins',exact:true}).click();
      assert.match(await game.locator('#shopList').innerText(),/Glider 1\/3/);
      await game.getByRole('button',{name:'Routes',exact:true}).click();
      await game.getByRole('button',{name:'Back',exact:true}).click();
      await game.getByRole('button',{name:'Endless',exact:true}).click();
      assert.equal((await status()).mode,'endless');
      await page.clock.runFor(20000);
      assert.equal((await status()).state,'over','An idle run should exhaust its safety lines');
      await game.getByRole('heading',{name:'Endless run complete'}).waitFor();
      await game.getByRole('button',{name:'Retry',exact:true}).click();
      assert.equal((await status()).lives,3);
      await game.getByRole('button',{name:'Mute sound',exact:true}).click();
      await page.reload();
      assert.equal(await game.getByRole('button',{name:'Unmute sound'}).getAttribute('aria-pressed'),'true');
      assert.ok((await status()).best>=finish.score,'Best score should survive a reload');
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${viewport.width}×${viewport.height} ${touch?'touch':'keyboard'}${fullRoute?' · route, unlock, upgrades, endless, retry and saved record':''}`);
  }finally{await context.close();}
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try{
    await scenario(browser,base,{width:800,height:450},false,!process.argv.includes('--smoke'));
    await scenario(browser,base,{width:360,height:640},true,false);
    await scenario(browser,base,{width:390,height:844},true,false);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
