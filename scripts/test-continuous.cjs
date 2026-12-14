// Deterministic boundary scenarios in the offline pages. No cheatWin or level solver.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    for (const id of ['tetris', 'snake', 'game2048', 'flappy', 'dino', 'rainlane', 'freefall']) {
      const page = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true });
      page.setDefaultTimeout(3500);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(pathToFileURL(path.resolve(__dirname, '../games', id, 'index.html')).href);
      await page.tap('#startBtn');
      await page.tap('#pauseBtn');
      await page.tap('#resumeBtn');
      const result = await page.evaluate(id => {
        const press = key => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        switch (id) {
          case 'tetris':
            for (let i = 0; i < 10; i++) {
              board[ROWS-1] = Array(COLS).fill('#123456');
              board[ROWS-1].fill(null,3,7);
              nextK='I';spawn();press(' ');
            }
            if (lines !== 10 || spd >= .7 || ended) return false;
            press('c');
            if (canHold || !holdK) return false;
            for(let i=0;i<30&&!ended;i++)press(' ');
            break;
          case 'snake':
            for(let i=0;i<6;i++){food={x:snake[0].x+1,y:8};step();}
            if(ended || snake.length!==9)return false;
            for(let i=0;i<N&&!ended;i++)step();
            break;
          case 'game2048':
            for(const v of [64,1024,2048]){
              B=Array(16).fill(null);B[0]={v};B[1]={v};press('ArrowLeft');
              if(ended || maxTile()!==2*v)return false;
            }
            B=[2,2,4,8,4,8,16,32,8,16,32,64,16,32,64,128].map(v=>({v}));
            check();if(ended)return false;
            B[0]={v:16};check();
            break;
          case 'flappy':
            for(let i=0;i<7;i++){
              bird.y=180;bird.vy=0;
              pipes[0]={x:bird.x-53,w:52,top:100,gap:140,passed:false};
              upd(.01);
            }
            if(ended || passed!==7)return false;
            bird.y=0;upd(.01);
            break;
          case 'dino':
            dist=399.9;upd(.02);
            if(ended || dist<=400)return false;
            jump();for(let i=0;i<16;i++)upd(.02);
            const obstacle=()=>({x:dino.x+5,y:GY,w:22,h:48,fly:false});
            obs=[obstacle()];upd(.01);if(ended)return false;
            obs=[];for(let i=0;i<28;i++)upd(.02);
            obs=[obstacle()];upd(.01);
            break;
          case 'rainlane':
            press('ArrowUp');
            for(let i=0;i<15;i++)update(.02);
            objs=[{lane,z:95,kind:'pit'}];update(.02);
            if(onG||lives!==3)return false;
            objs=[{lane,z:95,kind:'block'}];update(.02);
            if(lives!==2)return false;
            dist=need*10-1;update(.02);
            if(state!=='play'||!endless)return false;
            for(let i=0;i<3000&&state==='play';i++)update(.02);
            return state==='over'&&lives===0;
          case 'freefall':
            for(let i=0;i<2;i++){
              $('acts').lastChild.click();
              for(let j=0;j<300;j++)upd(.025);
              if(phase!=='done'||ya!==yb||!Kit.lab)return false;
              if(i===0){
                if(landing(5)!==landing(.36))return false;
                $('acts').firstChild.click();$('acts').children[1].click();
              }
            }
            return h===20&&air===1&&landing(5)<landing(.36);
        }
        return Kit.classic && Kit.state==='over';
      },id);
      assert.ok(result,id+' boundary');
      if(id!=='freefall'){
        await page.tap('#againBtn');
        assert.ok(await page.evaluate(id=>id==='rainlane'?endless&&state==='play':Kit.classic&&Kit.state==='play',id));
      }
      await page.tap('#pauseBtn');
      await page.tap('#menuBtn');
      await page.tap('#levelsBtn');
      if(await page.isVisible('#tutSkip'))await page.tap('#tutSkip');
      await page.tap('#lvgrid button:first-child');
      if(await page.isVisible('#tutSkip'))await page.tap('#tutSkip');
      assert.ok(await page.evaluate(id=>id==='rainlane'?!endless&&state==='play':!Kit.classic&&!Kit.lab&&Kit.state==='play',id), id+' challenge');
      assert.deepEqual(errors,[],id);
      await page.close();
      console.log('PASS',id);
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
