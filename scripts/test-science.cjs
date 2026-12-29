// Run with the same Playwright setup as scripts/check-game.cjs.
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
const { createServer } = require("node:http");
const { chromium } = require("playwright");
const { enterGame } = require("./browser-game-flow.cjs");

const cases = {
  phtest: () => {
    if (typeof mixEqualVolumes !== "function") return "混合样本没有浓度计算";
    const x = mixEqualVolumes(2,4);
    if (Math.abs(x-2.2967)>.003 || Math.abs(mixEqualVolumes(2,12)-7)>.001 || Math.abs(mixEqualVolumes(2,14)-13.6946)>.003) return "混合 pH 错误";
    __T.kit.go(4); q.ph=3; q.opts=[1,2,3,4]; drift=9; updateColorForDrift();
    if(!q.opts.includes(q.ph)) return "漂移后没有正确选项";
  },
  pendulum: () => {
    __T.kit.go(4);
    gMul=1; task={ty:"T",L:100,target:theoT(100),label:"测量"};len=100;
    document.getElementById("goBtn").click();
    for(let i=0;i<400&&swing;i++)upd(1/120);
    const expected=2*Math.PI/Math.sqrt(9.81);
    if(Math.abs(measured-expected)>.03) return "100 cm 单摆周期读数偏差: "+measured;
    gMul=1; len=100; measured=theoT(100); task.target=measured;
    const hp=boss.hp;document.getElementById("okBtn").click();
    if(boss.hp!==hp-1) return "首领关不接受正确周期";
    __T.kit.go(0);document.getElementById("okBtn").click();
    if(ti!==0) return "未测量也能提交";
  },
  spring: () => {
    __T.kit.go(4); phase=0;osc=true;k=20;m=4;
    const oldRandom=Math.random;Math.random=()=>.99;try{upd(.1)}finally{Math.random=oldRandom}
    if(Math.abs(phase-.1*Math.sqrt(5))>1e-6) return "动画时间和周期相差三倍";
    k=20;A=40;task={ty:'F',target:8};const hp=boss.hp;
    document.getElementById("goBtn").click();
    if(boss.hp!==hp-1) return "40 cm 的弹力不是 8 N 或首领关不接受正确值";
  },
  indicator: () => {
    const i = tubes.findIndex(t=>t.k==="acid"); const t=tubes[i];
    selR=1;tapTube(i);tapTube(i);
    if(document.querySelectorAll("#judges button").length>1) return "酚酞无色仍要求区分酸和中性";
    selR=0;tapTube(i);tapTube(i);judge(i,"neutral");
    if(t.judged) return "答错后样本锁死";
    judge(i,"acid");
    if(!t.ok||done!==1) return "无法重试该样本";
  },
  acidbase: () => {
    if (typeof currentPH !== "function") return "没有可读的滴定 pH";
    vol=target;
    if(Math.abs(currentPH()-7)>.001) return "中和点不呈中性";
    vol=target*.5;
    if (currentPH()>=7) return "滴定不足时 pH 应小于 7";
    vol=target+10;
    if (currentPH()<=7) return "滴定过量时 pH 应大于 7";
    const add=document.getElementById("dropBtn");
    const check=document.getElementById("judgeBtn");
    if(!add||!check)return "加液与提交未分开";
    vol=0;const before=doneR;
    add.dispatchEvent(new PointerEvent("pointerdown",{button:0}));upd(.1);
    add.dispatchEvent(new PointerEvent("pointerup",{button:0}));const first=vol;
    add.dispatchEvent(new PointerEvent("pointerdown",{button:0}));upd(.1);
    add.dispatchEvent(new PointerEvent("pointerup",{button:0}));
    if(first<=0||vol<=first||before!==doneR)return "短按应累积滴加量";
  },
  chemreact: () => {
    const mix=document.getElementById("btnMix");
    for(let n=0;n<50;n++){
      nextRound();
      if(!pair.every(id=>available.some(r=>r.id===id)))return "题目缺试剂";
    }
    for(const id of pair){
      const index=available.findIndex(r=>r.id===id);
      document.querySelectorAll("#reags button")[index].click();
    }
    mix.click();
    upd(.4);if(phase!=="mix")return "混合动画被跳过";
    upd(.4);if(phase!=="ask"||reaction!==REACTIONS[key(...sel)])return "所选试剂与动画不一致";
    [...document.querySelectorAll("#choices button")].find(b=>b.textContent===phen).click();
    if(phase!=="review"||showEq!==reaction.eq)return "答题后没有显示核对反应式";
  },
  heattransfer: () => {
    for(const material of MATS){
      __T.kit.go(14);
      mat=material;resetRod();
      if(trueSec<1||trueSec>50)return "预测超出滑杆范围";
      const input=document.getElementById("pred");
      input.value=Math.round(trueSec*2)/2;
      document.getElementById("btnPred").click();
      document.getElementById("btnRun").click();
      for(let i=0;i<1600&&running;i++)upd(1/120);
      if(phase!=="review"||Math.abs(experimentTime-trueSec)>1/120 || tRight<60)return "实测与判定参考不一致";
    }
  },
  collision: () => {
    __T.kit.go(14);
    const m=document.getElementById("mr");m.value=1;m.dispatchEvent(new Event("input"));
    if(m2!==1)return "最小质量比分配不是 1:1";
    const set=(id,n)=>{const r=document.getElementById(id);r.value=n.toFixed(1);r.dispatchEvent(new Event("input"));};
    set("p1",tv1);set("p2",tv2);
    document.getElementById("btnPred").click();
    if(phase!=="run")return "正确预测无法提交";
    document.getElementById("btnRun").click();
    upd(.5);document.getElementById("btnRun").click();
    if(animT===0)return "碰撞期间重复点播放会重置实验";
    const a=elastic(1,1,4,0,1);
    if(a[0]!==0||a[1]!==4)return "同质量弹性碰撞没有交换速度";
  },
  buoyancy: () => {
    liq={d:1};
    for(const [d,kind] of [[.98,1],[1,0],[1.02,-1]]){
      obj={d};
      if(expect()!==kind)return "密度不同的样本误判悬浮";
    }
  },
  alchescale: () => {
    left=[4]; right=[4]; fulcrum=0;
    if(torque(left)!==torque(right))return "Centered pivot should give equal moments";
    fulcrum=8;
    if(torque(left)<=torque(right))return "Moving the pivot right must increase the left arm and shorten the right arm";
  },
  weightforge: () => {
    left=[{m:4,x:110}]; right=[{m:4,x:250}]; fulcrum=180;
    if(moment().diff!==0)return "Equal weights at equal distances should balance";
    fulcrum=188;
    if(moment().diff!==64)return "Moment still uses the distance to the old pivot";
  },
  pressurelab: () => {
    __T.kit.go(13); cur={n:'临界重物',w:5000};
    document.getElementById("ratio").value=10;document.getElementById("f1").value=480;
    document.getElementById("btnGo").click();
    if(ok||lifted)return "输出 4800 N 却举起 5000 N";
    if(Math.max(...WEIGHTS.map(x=>x.w))>500*20*.92*.95)return "有超出装置能力的重物";
  }
};

(async()=>{
  const server=createServer(async(req,res)=>{
    try {
      const id=new URL(req.url,"http://localhost").pathname.slice(1);
      if(!id.match(/^[a-z]+$/))return res.writeHead(404).end();
      res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});
      res.end(await fs.readFile(path.join(__dirname,"..","games",id,"index.html")));
    }catch{res.end();}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
  try{
    for(const [id,test] of Object.entries(cases)){
      const p=await browser.newPage({viewport:{width:360,height:640},hasTouch:true,isMobile:true});
      const errors=[];
      p.on("pageerror", error=>errors.push(error.message));
      try{
        await p.addInitScript(()=>{
          let seed=0x45809a;
          Math.random=()=>{
            seed=(Math.imul(seed,1664525)+1013904223)>>>0;
            return seed/0x100000000;
          };
        });
        await p.goto("http://127.0.0.1:"+server.address().port+"/"+id);
        await enterGame(p);
        const result=await p.evaluate(test);
        assert.equal(result,undefined);
        assert.deepEqual(errors,[]);
        console.log("PASS",id);
      }catch(e){console.log("FAIL",id,e.message);process.exitCode=1;}finally{await p.close();}
    }
  }finally{await browser.close();server.close();}
})();
