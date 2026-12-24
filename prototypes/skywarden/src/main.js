import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

const worlds={dunes:{name:'月海沙丘',sky:'#cbb3cf',ground:'#d6a076',rock:'#c7896c',seed:73},crystal:{name:'紫晶荒原',sky:'#9fa9ca',ground:'#a597bc',rock:'#777ba1',seed:146},lagoon:{name:'青绿盐湖',sky:'#bdd7cd',ground:'#cbd1b0',rock:'#8cae9c',seed:219}};
const worldKey='lagoon';const world=worlds[worldKey]||worlds.dunes;const sceneId=worldKey in worlds?worldKey:'dunes';
const $=id=>document.getElementById(id), cv=$('cv');
let renderer;
try {renderer=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'});} catch(e){$('startScr').innerHTML='<h1>需要 3D 支持</h1><p>当前 WebView 无法启动 WebGL，请更新 Android System WebView 后重试。</p>';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();scene.background=new THREE.Color(world.sky);scene.fog=new THREE.Fog(world.sky,95,290);
const camera=new THREE.PerspectiveCamera(55,1,.2,650);
scene.add(new THREE.HemisphereLight('#fff0da','#976d8e',1.3));
const sun=new THREE.DirectionalLight('#fff1d6',1.6);sun.position.set(-60,100,40);scene.add(sun);
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
// Screen-space ink outlines. Sampling the flat-shaded image also picks up architectural seams.
const ink=new ShaderPass({uniforms:{tDiffuse:{value:null},resolution:{value:new THREE.Vector2(1,1)}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 resolution;varying vec2 vUv;void main(){vec2 p=1./resolution;vec4 c=texture2D(tDiffuse,vUv);vec3 dx=texture2D(tDiffuse,vUv+vec2(p.x,0.)).rgb-texture2D(tDiffuse,vUv-vec2(p.x,0.)).rgb;vec3 dy=texture2D(tDiffuse,vUv+vec2(0.,p.y)).rgb-texture2D(tDiffuse,vUv-vec2(0.,p.y)).rgb;float e=smoothstep(.11,.29,length(dx)+length(dy));gl_FragColor=vec4(mix(c.rgb,vec3(.095,.075,.11),e*.91),1.);}`});composer.addPass(ink);composer.addPass(new OutputPass());
const palette={sand:world.ground,rock:world.rock,stone:'#9ea9a3',cream:'#ead3a6',ink:'#34313e',orange:'#df7b39',teal:'#82bcb2'};
const mats={};function mat(c){return mats[c] ||=new THREE.MeshToonMaterial({color:c});}
function mesh(g,c,parent=scene,x=0,y=0,z=0,edge=true){const m=new THREE.Mesh(g,mat(c));m.position.set(x,y,z);parent.add(m);if(edge){const lines=new THREE.LineSegments(new THREE.EdgesGeometry(g,35),new THREE.LineBasicMaterial({color:palette.ink,transparent:true,opacity:.55}));m.add(lines);}return m;}
function box(w,h,d,c,p,x,y,z){return mesh(new THREE.BoxGeometry(w,h,d),c,p,x,y,z);}
function height(x,z){if(z>70)return -5;const scale=sceneId==='lagoon'?.45:sceneId==='crystal'?1.5:1;return scale*(2.8*Math.sin(x*.038+z*.017)+2.3*Math.cos(z*.055)+1.4*Math.sin(x*.085-z*.035));}
const terrain=new THREE.PlaneGeometry(800,800,160,160);terrain.rotateX(-Math.PI/2);const pos=terrain.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i)));terrain.computeVertexNormals();mesh(terrain,palette.sand,scene,0,0,0,false);
let seed=world.seed;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
// Giant moon and its smaller companion are geometry, without image textures.
const moon=new THREE.Mesh(new THREE.SphereGeometry(43,48,32),new THREE.MeshBasicMaterial({color:'#f4dbc1',fog:false}));moon.position.set(-95,108,-270);scene.add(moon);
const moonRing=new THREE.Mesh(new THREE.TorusGeometry(48,.22,4,100),new THREE.MeshBasicMaterial({color:'#e4c4bd',fog:false}));moonRing.position.copy(moon.position);moonRing.rotation.z=.3;scene.add(moonRing);
mesh(new THREE.SphereGeometry(7,20,16),'#d9d0c9',scene,112,73,-220,false);
const colliders=[];function obstacle(x,z,r){colliders.push({x,z,r});}
function arch(x,z,s=1){const g=new THREE.Group();g.position.set(x,height(x,z)-1,z);g.scale.setScalar(s);scene.add(g);const curve=new THREE.EllipseCurve(0,0,13,22,0,Math.PI,false,0);const points=curve.getPoints(32).map(p=>new THREE.Vector3(p.x,p.y,0));const tube=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),32,2.6,6,false);mesh(tube,palette.rock,g,0,0,0);for(const side of [-1,1])obstacle(x+side*13*s,z,3.1*s);}
arch(-20,-44,1.2);arch(95,-145,1.7);arch(-120,-170,2.1);
function tower(x,z){const base=height(x,z);mesh(new THREE.CylinderGeometry(3,7,43,9),palette.stone,scene,x,base+21,z);obstacle(x,z,7);const points=[];for(let i=0;i<=150;i++){const a=i/150*Math.PI*6,r=9-i/150*5;points.push(new THREE.Vector3(x+Math.cos(a)*r,base+3+i/150*43,z+Math.sin(a)*r));}mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),150,1.1,5,false),palette.cream);mesh(new THREE.ConeGeometry(4,8,8),palette.cream,scene,x,base+47,z);}
tower(44,-92);tower(-100,-125);
function colonnade(x,z){const y=height(x,z);for(let i=0;i<6;i++){const px=x+i*7;for(const dz of [-4,4]){mesh(new THREE.CylinderGeometry(.9,1.3,16,8),palette.cream,scene,px,y+8,z+dz);box(2.6,1,2.7,palette.stone,scene,px,y+16,z+dz);obstacle(px,z+dz,1.8);}}box(39,1.8,12,palette.stone,scene,x+17.5,y+17,z);}
colonnade(-60,-112);
// Raised skybridge, seen across the open valley.
for(const x of [60,100]){mesh(new THREE.CylinderGeometry(4,6,27,7),palette.rock,scene,x,height(x,-160)+13,-160);obstacle(x,-160,6);}
box(45,2,6,palette.cream,scene,80,31,-160);box(45,1,0.4,palette.stone,scene,80,33,-163);box(45,1,.4,palette.stone,scene,80,33,-157);
for(let i=0;i<90;i++){const x=(rand()-.5)*510,z=(rand()-.6)*500;if(Math.hypot(x,z)<18)continue;const r=1+rand()*4;const m=mesh(new THREE.DodecahedronGeometry(r,0),i%3?palette.rock:palette.stone,scene,x,height(x,z)+r*.4,z);m.scale.set(1,1+rand()*2,.8);m.rotation.y=rand()*6;obstacle(x,z,r);}
// Each destination has distinct local landmarks and ground dressing.
const details=new THREE.Group();scene.add(details);
const detailGeometry=sceneId==='crystal'?new THREE.ConeGeometry(1,5,5):new THREE.DodecahedronGeometry(1,0);
const detailMat=mat(sceneId==='crystal'?'#b7d4df':sceneId==='lagoon'?'#ece4c3':'#b98d6b');
const stones=new THREE.InstancedMesh(detailGeometry,detailMat,180);const dummy=new THREE.Object3D();
for(let i=0;i<180;i++){const x=(rand()-.5)*260,z=(rand()-.7)*270;const size=.15+rand()*(sceneId==='crystal'?1.5:.65);dummy.position.set(x,height(x,z)+size*.4,z);dummy.scale.set(size,size*(1+rand()),size);dummy.rotation.set(0,rand()*6,sceneId==='crystal'?(rand()-.5)*.35:0);dummy.updateMatrix();stones.setMatrixAt(i,dummy.matrix);}details.add(stones);
// Fine contour strokes follow the dunes instead of relying on texture maps.
const contour=[];for(let k=0;k<24;k++){const z=-180+k*10;for(let i=0;i<65;i++){const x=-160+i*5;contour.push(x,height(x,z)+.07,z,x+4,height(x+4,z)+.07,z);}}
const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(contour,3));details.add(new THREE.LineSegments(cg,new THREE.LineBasicMaterial({color:world.rock,transparent:true,opacity:.22})));
if(sceneId==='crystal'){
 for(const [x,z] of [[-30,-25],[22,-55],[-68,-92],[65,-130]]){const h=height(x,z);for(let i=0;i<5;i++){const a=i*1.25;const crystal=mesh(new THREE.ConeGeometry(1.8,10+i*2,5),'#8eafc4',details,x+Math.cos(a)*3,h+4+i,z+Math.sin(a)*3);crystal.rotation.z=(i-2)*.13;}obstacle(x,z,5);}
 const halo=mesh(new THREE.TorusGeometry(17,.7,6,70),'#d9c7e4',details,0,31,-115);halo.rotation.x=.35;
}else if(sceneId==='lagoon'){
 for(const [x,z,r] of [[-40,-30,16],[28,-62,18],[-58,-145,24]]){const water=new THREE.Mesh(new THREE.CircleGeometry(r,60),new THREE.MeshBasicMaterial({color:'#6caba4',transparent:true,opacity:.8,side:THREE.DoubleSide}));water.rotation.x=-Math.PI/2;water.position.set(x,height(x,z)+.15,z);details.add(water);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const px=x+Math.cos(a)*(r+2),pz=z+Math.sin(a)*(r+2);mesh(new THREE.CylinderGeometry(.12,.3,4,5),'#618f84',details,px,height(px,pz)+2,pz);mesh(new THREE.SphereGeometry(1.6,8,5),'#aec6a2',details,px,height(px,pz)+4,pz,false);}}
}else{
 for(const [x,z] of [[-10,-18],[16,-48],[-48,-76]]){box(3,.6,3,palette.cream,details,x,height(x,z)+.3,z);mesh(new THREE.CylinderGeometry(.6,.9,5,7),palette.rock,details,x,height(x,z)+2.8,z);}
}
// High, thin cloud bands frame the moon.
for(let i=0;i<7;i++){const cloud=mesh(new THREE.SphereGeometry(1,16,8),'#e5d3db',details,-160+i*49,58+(i%3)*12,-230-i*5,false);cloud.scale.set(18+i%3*9,1.2,3);}

const player=new THREE.Group();scene.add(player);const body=new THREE.Group();player.add(body);
box(.9,1.3,.6,palette.orange,body,0,1.5,0);mesh(new THREE.SphereGeometry(.37,10,8),palette.cream,body,0,2.5,0);box(.6,.15,.5,palette.ink,body,0,2.55,-.2);for(const side of [-1,1]){box(.28,.9,.3,palette.ink,body,side*.25,.45,0);box(.25,.9,.3,palette.orange,body,side*.62,1.5,0);}
const wings=new THREE.Group();player.add(wings);for(const side of [-1,1])for(let i=0;i<5;i++){const feather=box(.45,.12,2.7-i*.3,'#e2e7cc',wings,side*(.8+i*.45),1.8,.5+i*.2);feather.rotation.z=side*.15;}wings.visible=false;
const boat=new THREE.Group();player.add(boat);mesh(new THREE.CylinderGeometry(1.6,1,1,6),palette.teal,boat,0,-.2,0).scale.z=2.4;box(2,.2,4.5,palette.cream,boat,0,.35,0);box(.12,3,.12,palette.ink,boat,0,1.6,1.3);const sail=mesh(new THREE.ConeGeometry(1.2,2.4,3),'#f2cd91',boat,0,2,1.3);sail.rotation.z=.25;boat.visible=false;
const waterY=-1;const sea=new THREE.Mesh(new THREE.PlaneGeometry(800,300),new THREE.MeshToonMaterial({color:'#609eae',transparent:true,opacity:.92}));sea.rotation.x=-Math.PI/2;sea.position.set(0,waterY,220);scene.add(sea);box(12,.6,18,palette.cream,scene,0,1,66);for(const x of [-5,5])box(.6,7,.6,palette.rock,scene,x,-1,68);
const core=mesh(new THREE.OctahedronGeometry(3),'#8ee3cb',scene,0,height(0,0)+4,0);mesh(new THREE.TorusGeometry(5,.2,6,40),palette.cream,scene,0,height(0,0)+4,0);
const enemyGeo=new THREE.OctahedronGeometry(1.1),bulletGeo=new THREE.SphereGeometry(.25,6,4);const enemies=[],shots=[],crystals=[];
for(const [x,z,y] of [[-9,-13,7],[12,-24,15],[-10,-38,23]]){const m=mesh(new THREE.OctahedronGeometry(1),'#f7da8c',scene,x,height(x,z)+y,z);crystals.push({m,taken:false});}
let state='start',mode='journey',travel='walk',elapsed=0,day=1,phase=0,score=0,hp=100,coreHp=150,level=1,kills=0,dawn=0,dusk=0,spawnTimer=0,fireTimer=0,pulseCD=0,invuln=0,boss=null,bossDone=false,phaseIndex=-1,yaw=0,pitch=.12,muted=false,audio,noticeTime=0,best=0;
const keys=new Set(),stick={x:0,y:0,id:null},held={up:false,down:false};const velocity=new THREE.Vector3();
function tone(f=400){if(muted)return;try{audio ||=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.frequency.setValueAtTime(f,audio.currentTime);g.gain.setValueAtTime(.04,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.2);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.2);}catch{}}
function say(t){$('notice').textContent=t;noticeTime=6;}
function show(id,on){$(id).classList.toggle('hidden',!on);}
function clearInput(){keys.clear();stick.x=stick.y=0;stick.id=null;held.up=held.down=false;velocity.set(0,0,0);$('nub').style.transform='';drag=null;}
function readBest(){try{best=Number(localStorage.getItem('skywarden-'+mode))||0;}catch{best=0;}$('best').textContent='最佳 '+best;}
function setTravel(t){travel=t;wings.visible=t==='fly';boat.visible=t==='boat';$('flyBtn').textContent=t==='fly'?'降落 E':'起飞 E';$('boatBtn').textContent=t==='boat'?'下船 R':'灵舟 R';}
function fly(){if(state!=='play')return;if(travel==='fly'){if(player.position.z>70){say('水面无法步行降落：按 R 召唤灵舟');return;}setTravel('walk');}else{setTravel('fly');player.position.y+=3;}tone(550);}
function sailing(){if(state!=='play')return;if(travel==='boat'){if(player.position.z>80){say('驶回岸边（Z ≤ 80）后才能下船，或按 E 起飞');return;}player.position.z=65;setTravel('walk');}else{if(player.position.z<55||player.position.z>80&&travel!=='fly'){say('向南前往码头登船，或飞到海面召唤灵舟');return;}player.position.z=Math.max(76,player.position.z);player.position.y=waterY+1;setTravel('boat');}tone(280);}
function finish(win){state='end';clearInput();score+=win?500:0;if(score>best){best=score;try{localStorage.setItem('skywarden-'+mode,best);}catch{}}$('endTitle').textContent=win?'破晓凯旋':'守夜结束';$('result').textContent=`存活 ${Math.floor(elapsed)} 秒 · 第 ${day} 天 · 击败 ${kills} 只敌人 · 积分 ${score} · 最佳 ${best}`;show('endScr',true);readBest();}
function hurt(n){if(invuln>0)return;hp-=n;invuln=.65;tone(130);if(hp<=0)finish(false);}
function kill(e){if(e.dead)return;e.dead=true;scene.remove(e.m);kills++;score+=e.boss?250:20;hp=Math.min(100,hp+(e.boss?25:2));if(phase===2)dusk++;if(e.boss){bossDone=true;boss=null;say('巨灵陨落！灵核恢复，下一轮将更凶险');coreHp=Math.min(150,coreHp+40);if(mode==='journey')finish(true);}const next=1+Math.floor(kills/5);if(next>level){level=next;hp=Math.min(100,hp+15);say('升至 '+level+' 级：攻击增强，生命恢复');}tone(700);}
function hit(e,n){e.hp-=n;if(e.hp<=0)kill(e);}
function spawn(isBoss=false){const a=Math.random()*Math.PI*2;const p=isBoss?player.position:phase===2?core.position:player.position;const m=new THREE.Mesh(enemyGeo,mat(isBoss?'#9d697f':'#b17789'));m.position.set(THREE.MathUtils.clamp(p.x+Math.sin(a)*28,-210,210),Math.max(height(p.x,p.z)+5,p.y+8),THREE.MathUtils.clamp(p.z+Math.cos(a)*28,-210,210));scene.add(m);if(isBoss){m.scale.set(5,5,5);const ring=mesh(new THREE.TorusGeometry(1.5,.12,5,24),palette.cream,m);ring.rotation.x=Math.PI/2;}const e={m,hp:isBoss?230+day*70:22+day*5,max:isBoss?230+day*70:22+day*5,boss:isBoss,dead:false,cool:2,wind:0};enemies.push(e);if(isBoss){boss=e;say('蚀日巨灵现身：亮环蓄力后发射追击弹，保持移动！');}}
function projectile(from,to,hostile){const m=new THREE.Mesh(bulletGeo,mat(hostile?'#f19d83':'#d9ffe2'));m.position.copy(from);const v=to.clone().sub(from).normalize().multiplyScalar(hostile?18:65);scene.add(m);shots.push({m,v,hostile,life:hostile?6:1.2});}
function pulse(){if(state!=='play'||pulseCD>0)return;pulseCD=8;let count=0;for(const e of enemies)if(!e.dead&&e.m.position.distanceTo(player.position)<24){hit(e,60+level*12);count++;}hp=Math.min(100,hp+5);say('灵爆命中 '+count+' 个目标，恢复少量生命');tone(850);}
// Dawn slalom. Test a swept crossing so dropping a frame can't skip a hoop.
const archMaterial=new THREE.MeshBasicMaterial({color:0xffc54a});
const haloMaterial=new THREE.MeshBasicMaterial({color:0x92fff0});
const ringRoute=[[0,9,-6],[-5,11,-24],[3,14,-43],[9,17,-62],[-2,21,-82]];
const skyRings=ringRoute.map(([x,y,z])=>{
 const gate=new THREE.Group();scene.add(gate);gate.position.set(x,y,z);
 const loop=new THREE.Mesh(new THREE.TorusGeometry(4,.19,7,48),archMaterial);
 const halo=new THREE.Mesh(new THREE.TorusGeometry(4.45,.065,5,48),haloMaterial);
 gate.add(loop,halo);
 for(let j=0;j<4;j++){
  const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.48),haloMaterial);
  gem.position.set(4.4*Math.cos(j*Math.PI/2),4.4*Math.sin(j*Math.PI/2),0);gate.add(gem);
 }
 gate.visible=false;
 return gate
});
let nextRing=0,chain=0,ringDeadline=0;
function resetRings(){
 nextRing=chain=ringDeadline=0;
 skyRings.forEach(g=>g.visible=false)
}
function flyThrough(px,py,pz){
 if(chain&&elapsed>ringDeadline)chain=0;
 for(const [i,g] of skyRings.entries()){
  g.visible=phase===0&&i>=nextRing;
  if(!g.visible)continue;
  g.rotation.z=elapsed*.62;
  g.children[0].material=i===nextRing?archMaterial:haloMaterial;
 }
 const g=skyRings[nextRing];
 if(phase!==0||!g||travel!=='fly')return;
 const p=player.position,c=g.position;
 if((pz<c.z)===(p.z<c.z)||pz===p.z)return;
 const t=(c.z-pz)/(p.z-pz);
 const offset=Math.hypot(px+(p.x-px)*t-c.x,py+(p.y-py)*t-c.y);
 if(offset>3.9){chain=0;return}
 nextRing++;g.visible=false;
 chain++;ringDeadline=elapsed+6;
 const gain=20*chain+(offset<1.6?15:0);
 score+=gain;
 say((offset<1.6?'精准穿环':'穿环')+' ×'+chain+'　+'+gain+' 分'+(nextRing===skyRings.length?' · 全线完成':''));
 noticeTime=2
}
function reset(){resetRings();for(const e of enemies)scene.remove(e.m);for(const b of shots)scene.remove(b.m);enemies.length=shots.length=0;elapsed=score=kills=dawn=dusk=0;day=level=1;phase=0;hp=100;coreHp=150;phaseIndex=-1;boss=null;bossDone=false;spawnTimer=3;fireTimer=pulseCD=invuln=0;player.position.set(0,height(0,12),12);yaw=0;setTravel('walk');clearInput();crystals.forEach(c=>{c.taken=false;c.m.visible=true;});for(const id of ['startScr','pauseScr','endScr'])show(id,false);state='play';readBest();say('日出：起飞收集前方三枚灵晶。灵舟码头在身后南岸');updateCamera(1,true);tone();}
function pause(){if(state!=='play')return;state='pause';clearInput();show('pauseScr',true);}
$('startBtn').onclick=$('restartBtn').onclick=$('againBtn').onclick=reset;$('pauseBtn').onclick=pause;$('resumeBtn').onclick=()=>{state='play';show('pauseScr',false);};$('menuBtn').onclick=()=>{state='start';show('endScr',false);show('startScr',true);};$('flyBtn').onclick=fly;$('boatBtn').onclick=sailing;$('pulseBtn').onclick=pulse;$('muteBtn').onclick=()=>{muted=!muted;$('muteBtn').textContent=muted?'静音':'音效';};document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));readBest();});
for(const [id,key] of [['upBtn','up'],['downBtn','down']]){const b=$(id);b.onpointerdown=e=>{if(state!=='play')return;b.setPointerCapture(e.pointerId);held[key]=true;if(key==='up'&&travel!=='fly')fly();};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>held[key]=false;}
window.addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Escape'){if(state==='pause')$('resumeBtn').click();else pause();}if(state!=='play')return;keys.add(e.code);if(!e.repeat){if(e.code==='KeyE')fly();if(e.code==='KeyR')sailing();if(e.code==='KeyF')pulse();if(e.code==='Space'&&travel!=='fly')fly();}});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
const stickEl=$('stick');function moveStick(e){const r=stickEl.getBoundingClientRect();let x=(e.clientX-r.left)*112/r.width-56,y=(e.clientY-r.top)*112/r.height-56;const k=Math.max(1,Math.hypot(x,y)/36);stick.x=x/k/36;stick.y=y/k/36;$('nub').style.transform=`translate(${x/k}px,${y/k}px)`;}stickEl.onpointerdown=e=>{if(state!=='play'||stick.id!==null)return;stick.id=e.pointerId;stickEl.setPointerCapture(e.pointerId);moveStick(e);};stickEl.onpointermove=e=>{if(e.pointerId===stick.id)moveStick(e);};stickEl.onpointerup=stickEl.onpointercancel=stickEl.onlostpointercapture=()=>{stick.id=null;stick.x=stick.y=0;$('nub').style.transform='';};let drag=null;cv.onpointerdown=e=>{if(state==='play'){drag={id:e.pointerId,x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);}};cv.onpointermove=e=>{if(drag?.id!==e.pointerId)return;const r=cv.getBoundingClientRect();yaw-=(e.clientX-drag.x)/r.width*4;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-drag.y)/r.height*2,-.2,.7);drag.x=e.clientX;drag.y=e.clientY;};cv.onpointerup=cv.onpointercancel=()=>drag=null;
function resize(){renderer.setSize(innerWidth,innerHeight,false);composer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.fov=innerWidth<600?70:58;camera.updateProjectionMatrix();ink.uniforms.resolution.value.set(innerWidth*renderer.getPixelRatio(),innerHeight*renderer.getPixelRatio());}window.addEventListener('resize',resize);resize();
function updateCamera(dt,snap=false){const d=travel==='walk'?12:17;const t=new THREE.Vector3(player.position.x+Math.sin(yaw)*d,player.position.y+5+pitch*d,player.position.z+Math.cos(yaw)*d);t.y=Math.max(height(t.x,t.z)+3,t.y);camera.position.lerp(t,snap?1:1-Math.exp(-5*dt));camera.lookAt(player.position.x,player.position.y+3,player.position.z);}
const skies=['#e3bdab','#b9d8da','#d09a91','#687494'];const skyA=new THREE.Color(),skyB=new THREE.Color();const sunOrb=new THREE.Mesh(new THREE.SphereGeometry(10,20,16),new THREE.MeshBasicMaterial({color:'#ffdbab',fog:false}));scene.add(sunOrb);
function update(dt){elapsed+=dt;day=1+Math.floor(elapsed/180);phase=Math.floor(elapsed%180/45);const idx=Math.floor(elapsed/45);if(idx!==phaseIndex){phaseIndex=idx;if(phase===0){resetRings();dawn=0;bossDone=false;crystals.forEach(c=>{c.taken=false;c.m.visible=true;});say('起飞穿金环，6 秒内连续通过可连击');}if(phase===2){dusk=0;say('日落：敌人转攻灵核！返回中心守住它');}if(phase===3&&!boss){spawn(true);}}
const t=(elapsed%45)/45;scene.background.copy(skyA.set(skies[phase]).lerp(skyB.set(skies[(phase+1)%4]),t));scene.fog.color.copy(scene.background);sun.intensity=.6+Math.max(0,Math.sin(elapsed/180*Math.PI*2))*1.1;sunOrb.position.set(Math.cos(elapsed/180*Math.PI*2)*180,Math.sin(elapsed/180*Math.PI*2)*120,-210);sun.position.copy(sunOrb.position);moon.visible=phase>=2;
const {x:px,y:py,z:pz}=player.position;
let x=stick.x+Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=stick.y+Number(keys.has('KeyS'))-Number(keys.has('KeyW'));const l=Math.max(1,Math.hypot(x,z));x/=l;z/=l;const speed=travel==='fly'?20:travel==='boat'?25:9;velocity.x=THREE.MathUtils.damp(velocity.x,(x*Math.cos(yaw)+z*Math.sin(yaw))*speed,7,dt);velocity.z=THREE.MathUtils.damp(velocity.z,(-x*Math.sin(yaw)+z*Math.cos(yaw))*speed,7,dt);player.position.x=THREE.MathUtils.clamp(player.position.x+velocity.x*dt,-230,230);player.position.z=THREE.MathUtils.clamp(player.position.z+velocity.z*dt,-230,300);if(travel==='walk')player.position.z=Math.min(69,player.position.z);if(travel==='boat')player.position.z=Math.max(74,player.position.z);
const floor=height(player.position.x,player.position.z);if(travel==='fly'){player.position.y+=(Number(held.up||keys.has('Space'))-Number(held.down||keys.has('KeyQ')))*15*dt;player.position.y=THREE.MathUtils.clamp(player.position.y,Math.max(floor+2,waterY+2),90);}else{player.position.y=THREE.MathUtils.damp(player.position.y,travel==='boat'?waterY+1:floor,6,dt);}for(const o of colliders){const d=Math.hypot(player.position.x-o.x,player.position.z-o.z);if(travel==='walk'&&d<o.r+.6){const a=Math.atan2(player.position.z-o.z,player.position.x-o.x);player.position.x=o.x+Math.cos(a)*(o.r+.6);player.position.z=o.z+Math.sin(a)*(o.r+.6);}}
flyThrough(px,py,pz);
if(velocity.length()>.2){const a=Math.atan2(-velocity.x,-velocity.z);player.rotation.y+=Math.atan2(Math.sin(a-player.rotation.y),Math.cos(a-player.rotation.y))*(1-Math.exp(-8*dt));}wings.rotation.z=Math.sin(elapsed*5)*.06;boat.rotation.z=Math.sin(elapsed*2)*.035;core.rotation.y+=dt*.6;
for(const c of crystals){c.m.rotation.y+=dt;if(phase===0&&!c.taken&&c.m.position.distanceTo(player.position)<3.5){c.taken=true;c.m.visible=false;dawn++;score+=40;hp=Math.min(100,hp+12);coreHp=Math.min(150,coreHp+20);say('晨曦灵晶 '+dawn+'/3：生命与灵核已恢复');tone(800);}}
spawnTimer-=dt;if(spawnTimer<=0){spawnTimer=Math.max(1.1,4-day*.25);if(enemies.filter(e=>!e.dead&&!e.boss).length<Math.min(22,8+day*2))spawn();}
invuln=Math.max(0,invuln-dt);pulseCD=Math.max(0,pulseCD-dt);fireTimer-=dt;let nearest=null,range=52;for(const e of enemies){if(e.dead)continue;const d=e.m.position.distanceTo(player.position);if(d<range){range=d;nearest=e;}}if(nearest&&fireTimer<=0){fireTimer=Math.max(.25,.75-level*.04);const from=player.position.clone();from.y+=1.5;projectile(from,nearest.m.position,false);tone(430);}
for(const e of enemies){if(e.dead)continue;const target=phase===2&&!e.boss?core.position:player.position;const delta=target.clone().sub(e.m.position);const dist=delta.length();if(dist> (e.boss?16:2)){e.m.position.addScaledVector(delta.normalize(),dt*(e.boss?5:5+day*.4));}e.m.rotation.y+=dt;e.cool-=dt;if(e.boss){e.m.scale.setScalar(5+Math.max(0,1-e.cool)*.4);if(e.cool<=0){e.cool=3;for(let k=-1;k<=1;k++){const dest=player.position.clone();dest.x+=k*4;projectile(e.m.position,dest,true);}}}else if(dist<3&&e.cool<=0){e.cool=1.2;if(phase===2){coreHp-=8;if(coreHp<=0)finish(false);}else hurt(9+day);}}
for(let i=shots.length-1;i>=0;i--){const b=shots[i];b.life-=dt;b.m.position.addScaledVector(b.v,dt);if(b.hostile){if(b.m.position.distanceTo(player.position)<2.5){hurt(18);b.life=0;}}else for(const e of enemies){if(!e.dead&&b.m.position.distanceTo(e.m.position)<(e.boss?6:1.8)){hit(e,16+level*5);b.life=0;break;}}if(b.life<=0){scene.remove(b.m);shots.splice(i,1);}}
for(let i=enemies.length-1;i>=0;i--)if(enemies[i].dead)enemies.splice(i,1);
$('phase').textContent=`第 ${day} 天 · ${['日出','白昼','日落','夜晚'][phase]} ${45-Math.floor(elapsed%45)}s`;$('score').textContent=score;$('vitals').textContent=`生命 ${Math.max(0,Math.ceil(hp))} · 灵核 ${Math.max(0,Math.ceil(coreHp))} · 等级 ${level}`;$('hpBar').style.width=Math.max(0,hp)+'%';$('quest').textContent=phase===0?`日出任务：晨曦灵晶 ${dawn}/3`:phase===1?`白昼清剿：击败敌人升级（累计 ${kills}）`:phase===2?`日落任务：守护中心灵核，击退 ${dusk} 只`:bossDone?'夜晚任务完成：迎接下一个黎明':'夜晚任务：击败蚀日巨灵';$('flightInfo').textContent=`${{walk:'步行',fly:'飞行',boat:'灵舟'}[travel]} · 高度 ${Math.round(player.position.y-Math.max(floor,waterY))}m · 自动锁敌 · 南岸码头 Z 66`;$('pulseBtn').textContent=pulseCD>0?`灵爆 ${Math.ceil(pulseCD)}s`:'灵爆 F';show('bossPanel',!!boss);if(boss){$('bossBar').style.width=Math.max(0,boss.hp/boss.max*100)+'%';$('bossLabel').textContent=`蚀日巨灵 · ${Math.ceil(boss.hp)}/${boss.max}`;}noticeTime-=dt;if(noticeTime<=0)$('notice').textContent='WASD 移动 · E 飞行/降落 · R 灵舟 · F 灵爆';if(phase===0)$('quest').textContent+=' · 穿环 '+nextRing+'/'+skyRings.length+(chain?' ×'+chain:'');updateCamera(dt);}
// Small in-memory FX sprite marks the sanctuary; no external texture is loaded.
const fx=window.GameUI?.fx,fc=document.createElement('canvas'),fg=fc.getContext('2d');if(fx){fx.hidpi(fc,fg,64,64);fx.orb(fg,32,32,22,'#82bcb2');}else{fc.width=fc.height=64;fg.fillStyle='#82bcb2';fg.beginPath();fg.arc(32,32,22,0,Math.PI*2);fg.fill();}const marker=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(fc),transparent:true}));marker.position.copy(core.position).add(new THREE.Vector3(0,6,0));marker.scale.set(3,3,1);scene.add(marker);
player.position.set(0,height(0,12),12);updateCamera(1,true);readBest();let last=performance.now();function frame(now){requestAnimationFrame(frame);const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;if(document.hidden)return;if(state==='play')update(dt);composer.render();}requestAnimationFrame(frame);
window.skywarden={get state(){return state;},get travel(){return travel;},get position(){return player.position.toArray();},get elapsed(){return elapsed;},get phase(){return phase;},get mode(){return mode;},get enemies(){return enemies.length;},get hp(){return hp;},get score(){return score;}};
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();$('pauseScr').querySelector('p').textContent='画面已中断，请重新打开游戏。';});

