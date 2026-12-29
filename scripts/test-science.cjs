// Run with the same Playwright setup as scripts/check-game.cjs.
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
const { createServer } = require("node:http");
const { chromium } = require("playwright");
const { enterGame } = require("./browser-game-flow.cjs");

const cases = {
  cellstruct: () => {
    for(let i=0;i<LV.length;i++){
      __T.kit.go(i);
      const seen=new Set(orgs.map(o=>o.id));
      if(seen.size!==orgs.length||(!boss&&orgs.filter(o=>!o.decoy).length!==L.n))return "关卡 "+(i+1)+" 细胞器不全";
      const total=boss?boss.hp:L.n;
      for(let step=0;step<total;step++){
        const oldRandom=Math.random;
        Math.random=()=>0;
        try{upd(.033);}finally{Math.random=oldRandom;}
        if(!target||target.eaten||target.decoy||target.done||!orgs.includes(target))return "询问了不可点选的目标";
        const wanted=target;
        __T.tapOrg(wanted.id);
        const solution=[...document.querySelectorAll("#quiz button")].find(button=>button.textContent===wanted.fn);
        if(!solution)return "没有正确答案";
        solution.click();
      }
      if(!ended)return "关卡 "+(i+1)+" 无法完成";
    }
  },
  photosynthesis: () => {
    const originalRandom=Math.random;
    try{
      for(const [i,rule] of LV.entries()){
        for(let lock=0;lock<Math.max(1,rule.lock||0);lock++){
          let random=[(lock+.001)/Math.max(1,rule.lock||0),0];
          Math.random=()=>random.shift()??.999;
          __T.kit.go(i);
          for(const [id,value] of [["lightR",100],["co2R",100],["tempR",25],["h2oR",100]]){
            const input=$(id);
            if(input.disabled)continue;
            input.value=value;input.dispatchEvent(new Event("input"));
          }
          for(let step=0;step<600&&!ended;step++){
            upd(.033);
            if(!ended&&+$("goalT").textContent.match(/速率 (\d+)/)[1]!==rate())return "画面与实际速率不一致";
          }
          if(!ended||score===0||(boss&&boss.hp>0))return "最低锁定值无法完成第 "+(i+1)+" 关";
        }
      }
    }finally{Math.random=originalRandom;}
  },
  fruitbattery: () => {
    for(const [i,entry] of LV.entries()){
      __T.kit.go(i);
      const max=(entry.boss||entry).maxN;
      let viable=false;
      for(let a=0;a<FRUITS.length;a++)for(let b=0;b<ELECS.length;b++)for(let c=1;c<=max;c++){
        fruit=a;elec=b;n=c;calc();
        if(canPower())viable=true;
      }
      if(!viable)return "无升级时第 "+(i+1)+" 关无解";
      $("fruitRow").firstElementChild.click();$("elecRow").firstElementChild.click();
      for(let j=1;j<max;j++)$("addBtn").click();
      $("lightBtn").click();
      if(!ended)return "最佳电池组合无法通过第 "+(i+1)+" 关";
    }
  },
  bridgeload: () => {
    for(let level=1;level<=TOTAL;level++){
      __T.go(level);
      let playable=false;
      for(let mask=0;mask<(1<<slots.length)&&!playable;mask++){
        piers=slots.filter((_,i)=>mask&(1<<i));
        if(piers.length>avail)continue;
        for(const material of MEMB){
          if(!memOk(material))continue;
          mem=material.id;
          if(okF()){playable=true;break;}
        }
      }
      if(!playable)return "无升级时第 "+level+" 关没有合规方案";
      runConvoy();
      for(let i=0;i<120&&state==="play";i++)update(.04);
      if(state!=="over"||!prog.stars[level])return "合规构件没有通过第 "+level+" 关";
    }
  },
  wavelab: () => {
    const input=$("freq");
    const fq=+input.step;
    const choices=Array.from({length:1+Math.round((+input.max-input.min)/fq)},(_,i)=>+input.min+i*fq);
    for(const [i,entry] of LV.entries()){
      const config=entry.boss||entry;
      for(const nominal of config.targets){
        for(let tick=config.drift?-60:0;tick<=(config.drift?60:0);tick++){
          const goal=nominal+tick/100;
          if(!choices.some(f=>Math.abs(V/f-goal)<=config.tol))return "第 "+(i+1)+" 关有滑块不可达题";
        }
      }
    }
    __T.kit.go(3);ok=1;nextT();
    input.value=(V/target).toFixed(2);$("btnFire").click();
    if(ok!==2)return "第 4 关的 16 cm 目标仍不可提交";
    const record=frequency=>{
      input.value=frequency;sync();t=0;mode="trans";
      const points=[],line=ctx.lineTo;
      ctx.lineTo=function(x,y){points.push([x,y]);return line.call(this,x,y);};
      try{draw();}finally{ctx.lineTo=line;}
      return JSON.stringify(points);
    };
    if(record(1)===record(4))return "频率变化时横波空间形状没变";
  },
  friction: () => {
    for(let i=0;i<LV.length;i++){
      __T.kit.go(i);
      const distances=MATS.map(surface=>{mat=surface;recalc();return motion.distance;});
      if(distances.some((d,j)=>j>0&&d>=distances[j-1]))return "材料越粗糙却没有缩短滑行距离";
    }
    __T.kit.go(0);mat=MATS[0];recalc();
    const expected=v0*v0/(2*G*mat.mu)*100;
    $("pred").value=Math.round(expected);$("btnPred").click();$("btnRun").click();
    for(let i=0;i<600&&running;i++)upd(.01);
    if(lastDist===null||Math.abs(lastDist-expected)>.01)return "动画终点和判定距离不相同";
  },
  solubility: () => {
    if(Math.abs(solubility("CaOH2",20)-.16)>1e-9||Math.abs(solubility("KNO3",20)-31.6)>.01)return "溶解度参照值错误";
    __T.kit.go(1);curT=60;curM=26;
    if(isReady())return "把未饱和氯化钠样本判为饱和";
    for(let i=0;i<LV.length;i++){
      __T.kit.go(i);
      for(const entry of (L.boss||L).orders){
        curT=entry.t;curM=entry.m;
        if(!isReady())return "第 "+(i+1)+" 关订单无法满足";
        lockOrder();
      }
      if(!ended)return "订单未结算";
    }
  },
  metalreact: () => {
    __T.kit.go(14);
    for(const id of ["Cu","Ag"]){
      sel=tubes.findIndex(t=>t.m.s===id);const tube=tubes[sel];
      dropMetal();
      if(tube.bub||!tube.reacted)return id+" 在稀盐酸中仍模拟放氢";
    }
    upd(.033);
    if(bubbles.length)return "铜银反应生成了气泡";
  },
  digestion: () => {
    __T.kit.go(13);
    if(FOOD_PATH.map(i=>ST[i].n).join("→")!=="口腔→食道→胃→小肠→大肠→肛门")return "支线器官仍在食物路径";
    for(let i=0;i<need&&!ended;i++){
      const station=ST[order[cur]];
      [...$("quiz").querySelectorAll("button")].find(b=>b.textContent===station.o[station.a]).click();
    }
    if(!ended)return "完整消化器官题组未结算";
  },
  mitosis: () => {
    const segments=[],move=ctx.moveTo,line=ctx.lineTo;
    ctx.moveTo=function(x,y){if(ctx.getLineDash().length)segments.push([x,y]);return move.call(this,x,y);};
    ctx.lineTo=function(x,y){if(ctx.getLineDash().length)segments.push([x,y]);return line.call(this,x,y);};
    try{drawPhase(1,180,150);}finally{ctx.moveTo=move;ctx.lineTo=line;}
    if(segments.length!==2||segments[0][0]!==segments[1][0]||segments[0][1]===segments[1][1])return "中期赤道板方向错误";
  },
  ecobottle: () => {
    __T.kit.go(0);plant=5;fish=1;snail=1;
    const available=o2;$("bLamp").click();upd(.55);
    if(oxygenFlux(1).production!==0||o2>=available)return "黑暗中植物仍在产氧";
    $("bLamp").click();const dark=o2;upd(.55);
    if(o2<=dark)return "亮灯后未显示正向产氧";
  },
  saltpan: () => {
    area=300;day=1;Wt=100;S=30;C=0;wx[0]={t:25,w:4,r:0};applyMorning();
    if(Wt!==0||S!==0||C!==30)return "蒸干后盐没有全部结晶";
    Wt=25;settleSalt();
    if(C+S!==30||S!==9)return "兑水后盐量不守恒或溶解上限错误";
  },
  crystal: () => {
    if(!SYSTEMS.octa.formula.includes("12H₂O")||!SYSTEMS.mono.formula.includes("5H₂O")||LV.some(level=>level.name.includes("蓝铜矿")))return "仍有晶体化学式或矿物名称错误";
    __T.kit.go(11);hud();
    if(!$("hint").textContent.includes("类比"))return "金刚石玩法没有标注为类比";
  },
  electrolysis: () => {
    __T.kit.go(10);
    if(LV.flatMap(level=>(level.boss||level).orders).some(entry=>/g ?盐/.test(entry.tag)))return "订单仍把硫酸钠简称为盐";
    if(!$("hint").textContent.includes("Na₂SO₄"))return "读数面板缺少电解质名称";
  },
  seriesparallel: () => {
    __T.kit.go(2);bulbs.forEach((b,i)=>b.br=sol[i]);
    $("chkBtn").click();check();
    if(ri!==1||!$("chkBtn").disabled)return "同一配线可以反复计数";
    update(.71);
    if(settling>0||$("chkBtn").disabled)return "下一题生成后没有恢复按钮";
  },
  pulley: () => {
    __T.kit.go(0);
    setN(4);holding=true;upd(.5);holding=false;setN(1);
    if(Math.abs(remainingRope()-(needH-lifted))>.001||Math.abs(pulled+remainingRope()-2.45)>.001)return "换挡后剩余绳长错误";
  },
  microscopelab: () => {
    __T.kit.go(0);
    const specimen=cells.find(c=>!c.target);
    ox=specimen.x;oy=specimen.y;
    const rect=cv.getBoundingClientRect(),capture=cv.setPointerCapture;
    cv.setPointerCapture=()=>{};
    const dispatch=(type,x,y)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:21,pointerType:"touch",clientX:rect.left+x*rect.width/W,clientY:rect.top+y*rect.height/H}));
    const before=lives;
    let badDrag;
    try{
      dispatch("pointerdown",W/2,H/2);
      dispatch("pointermove",W/2+32,H/2);
      dispatch("pointerup",W/2+32,H/2);
      badDrag=lives!==before||found!==0||ox===specimen.x;
      ox=specimen.x+(W/2-3)/zoom;oy=specimen.y+(H/2-3)/zoom;
      dispatch("pointerdown",3,3);dispatch("pointerup",3,3);
    }finally{cv.setPointerCapture=capture;}
    if(badDrag||lives!==before||found!==0)return "拖动或点圆形视野外的样本会判成答题";
    const currentZoom=zoom,oldFocus=focus;$("focusBtn").click();
    if(zoom!==currentZoom||focus===oldFocus)return "调焦仍和放大倍率绑定";
  },
  punnett: () => {
    const [dominant,recessive]=phenotypeRatio(cross("AA","AA"),"a");
    if(dominant!==0||recessive!==4||cross("Aa","Aa").join(",")!=="AA,Aa,Aa,aa")return "孟德尔棋盘基因型或替换显性规则错误";
    __T.kit.go(4);
    if(!q.dominant||q.dominant!==q.dominant.toLowerCase()||!q.opts.includes(q.correct))return "Boss 没按题目的显性规则生成答案";
  },
  heartpump: () => {
    __T.kit.go(0);
    const firstPositions=new Set();
    for(let i=0;i<40;i++){showChoices();firstPositions.add(choices.indexOf(PATH[cur]));}
    if(firstPositions.size<2||$("goalLbl").textContent===PATH[0].n)return "普通关仍把答案固定在首位或提示栏";
    for(let i=0;i<need;i++)pick(PATH[i]);
    if(!ended||need>=PATH.length)return "第一关没有作为局部血流路径结算";
  },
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
