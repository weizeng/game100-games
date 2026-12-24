// Shared walk controls. Keep the best-time keys and scene coordinates local to each game.
const storagePrefix='heritage:'+place.id+':';
function readLocal(key){
 try{return JSON.parse(localStorage.getItem(storagePrefix+key))}catch{return null}
}
function writeLocal(key,value){
 try{
  if(value==null)localStorage.removeItem(storagePrefix+key);
  else localStorage.setItem(storagePrefix+key,JSON.stringify(value));
  return true
 }catch{return false}
}
function validTrip(d){
 return d&&[d.x,d.z,d.yaw,d.pitch,d.elapsed].every(Number.isFinite)&&d.elapsed>=0&&
  abs(d.x)<3000&&abs(d.z)<3000&&ground(d.x,d.z)>=0&&Array.isArray(d.stamps)&&
  d.stamps.length<spots.length&&d.stamps.every(i=>Number.isInteger(i)&&i>=0&&i<spots.length)
}
let pendingTrip=readLocal('trip'),savedAt=0,activeTrip=false,coverIndex=0;
let lastView=null,photoZoom=1;
function updateCover(){
 const available=validTrip(pendingTrip);
 $('continueBtn').classList.toggle('hidden',!available);
 if(available)$('continueBtn').textContent='继续上次游览　'+pendingTrip.stamps.length+' / '+spots.length;
 $('startBtn').querySelector('span').textContent=available?'重新漫游':'开始漫游'
}
function rememberTrip(){
 if(!activeTrip)return;
 savedAt=clock;
 if(finished){activeTrip=false;pendingTrip=null}
 else pendingTrip={x,z,yaw,pitch,elapsed,night,third,bird,stamps:[...stamps]};
 writeLocal('trip',pendingTrip)
}
function sheet(kind,title,body){
 if(kind==='end'||kind==='pause'||kind==='map')rememberTrip();
 resetInput();ac?.suspend();mode=kind;
 $('play').classList.add('hidden');$('startScr').classList.add('hidden');$('sheet').classList.remove('hidden');
 $('paper').scrollTop=0;$('heading').textContent=title;$('note').textContent=body;
 const menu=kind==='pause'||kind==='end';
 for(const id of ['restartBtn','homeBtn','openAlbum'])$(id).classList.toggle('hidden',!menu);
 $('resumeBtn').textContent=kind==='about'?'返回':'继续游览';
 $('quest').classList.toggle('hidden',kind!=='map'&&!menu&&kind!=='about');
 updateQuest();
 $('guide').classList.toggle('hidden',kind!=='map');
 $('seals').replaceChildren();
 if(kind==='map')map();
 if(menu)for(const [i,[,,name]] of spots.entries()){
  const mark=document.createElement('span');
  mark.textContent=name.replace('皓月园·郑成功像','郑成功').slice(0,4);
  mark.classList.toggle('earned',stamps.has(i));mark.title=name+(stamps.has(i)?' 已集印':' 待寻访');
  $('seals').append(mark)
 }
}
function home(){
 if(activeTrip)rememberTrip();
 activeTrip=false;stopTour();coverTime=0;mode='title';ac?.suspend();lastView=null;
 $('sheet').classList.add('hidden');$('play').classList.add('hidden');$('startScr').classList.remove('hidden');
 updateCover()
}
function resume(){
 if(mode==='about'){home();return}
 if(!muted)ac?.resume();
 $('sheet').classList.add('hidden');$('startScr').classList.add('hidden');$('play').classList.remove('hidden');
 mode='walk';$('fly').textContent=bird?'落地':'鸟瞰'
}
function beginTrip(saved){
 resetInput();stopTour();stamps.clear();elapsed=0;freeLookUntil=0;focus=null;visit=-1;finished=false;
 resetPosition();wakePower=0;arrival=-1;
 if(saved){
  ({x,z,yaw,pitch,elapsed}=saved);
  third=saved.third!==false;night=saved.night?1:0;
  for(const i of saved.stamps)stamps.add(i)
 }
 bird=saved?.bird===true;height=bird?birdHeight:0;lastView=null;goal=spots.findIndex((_,i)=>!stamps.has(i));
 pace=1;$('speed').textContent='步速 1×';
 $('camera').textContent=third?'第一人称':'跟随视角';refreshLight();
 $('score').textContent=stamps.size;activeTrip=true;resume();
 if(place.id==='gulangyu'){chime([392,523,659,784]);surf()}
 else chime([392,523,587]);
 msg(saved?'已回到上次停留的位置':'左手推摇杆行走，滑动画面环顾\n点导游可沿途集印',3);
 updateBearing();rememberTrip()
}
function start(){beginTrip(null)}
function pause(){
 if(mode==='walk')sheet('pause','小憩片刻','已集 '+stamps.size+' / '+spots.length+' 枚'+place.seal+'　·　'+Math.floor(elapsed)+' 秒'+
  (best?'\n最快集齐 '+best+' 秒':'')+'\n推摇杆或按 WASD 行走，滑动环顾。')
}
$('homeBtn').onclick=home;
$('pauseBtn').onclick=pause;$('startBtn').onclick=$('restartBtn').onclick=start;
$('continueBtn').onclick=()=>beginTrip(validTrip(pendingTrip)?pendingTrip:null);
$('resumeBtn').onclick=resume;
$('about').onclick=()=>sheet('about',place.where,place.about+'\n\n沿途寻访 '+spots.length+' 处景点，集齐'+place.seal+'。点导览可选站，推摇杆随时接手。点拍照留影。打开导览可切换自动旅拍，按线索寻找隐藏机位，拍下指定构图领取私印。气象按钮可切换晴天。');
$('atlas').onclick=()=>sheet('map',place.title+'导览',(place.id==='gugong'?'左北右南':'上北下南')+' · 蓝点是你，点景名自动前往');
function changeIcon(id,key){
 $(id).parentElement.querySelector('path').setAttribute('d',symbols[key])
}
function refreshLight(){
 $('light').textContent=night?'日景':place.twilight?'夕阳':'暮色';
 changeIcon('light',night?'light':'night')
}
$('light').onclick=()=>{night=1-night;refreshLight();msg(night?(place.twilight?'夕阳西斜':'暮色渐浓'):'切换到日景',1.8)};
$('fly').onclick=()=>{bird=!bird;$('fly').textContent=bird?'落地':'鸟瞰';pitch=bird?(place.id==='gulangyu'?-1.05:-.65):.055};
$('sound').onclick=()=>{
 muted=!muted;$('sound').textContent=muted?'开声':'静音';changeIcon('sound',muted?'mute':'sound');
 if(!muted){ac?.resume();chime([523,784])}else ac?.suspend()
};
function background(){
 if(mode==='photo')closeLens();
 if(mode==='walk')pause();
 if(activeTrip)rememberTrip();
 ac?.suspend()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)background()});
addEventListener('pagehide',background);
addEventListener('blur',background);
addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(!$('album').classList.contains('hidden')){$('closeAlbum').click();return}
  if(mode==='photo'){closeLens();return}
  if(mode==='field'){closeField();return}
  if(mode==='walk')pause();else if(mode!=='title'&&mode!=='survey')resume();
  return
 }
 if(mode==='walk')keys[e.code]=true;
 else if(mode==='photo'&&e.code==='Space'&&!e.repeat){e.preventDefault();$('shutter').click()}
 else if(mode==='title'&&e.code==='ArrowLeft')pickView(-1);
 else if(mode==='title'&&e.code==='ArrowRight')pickView(1)
});
addEventListener('keyup',e=>delete keys[e.code]);
let guidedIcon=false;
function updateBearing(){
 if(clock>until&&$('msg').textContent)$('msg').textContent='';
 if(guidedIcon!==tour){guidedIcon=tour;changeIcon('tour',tour?'stop':'guide')}
 const i=tour?visit:goal;
 const target=spots[i];
 let label='';
 if(target){
  const [a,b]=tour&&route.length?route[0]:target;
  const dist=tour?routeDistance():hypot(a-x,b-z);
  const angle=Math.atan2(a-x,z-b)-yaw;
  $('bearing').style.transform='rotate('+angle+'rad)';
  $('bearing').style.display=dist<.4?'none':'flex';
  label=(tour?(dist<.4?'驻足 · ':'导游 · '):'')+target[2];
  if(dist>=.4)label+='　'+(tour?'':'直线 ')+Math.ceil(dist)+(place.metres?' 米':' 步')
 }
 if($('direction').textContent!==label)$('direction').textContent=label;
 $('waypoint').classList.toggle('hidden',!label);
 if(clock-savedAt>5)rememberTrip()
}
function pickView(step){
 coverTime=0;
 const total=place.views.length+Number(secretFound);
 coverIndex=(coverIndex+step+total)%total;
 $('viewName').textContent=(place.views[coverIndex]||place.reward)[0]
}
function panorama(){
 if(coverIndex===place.views.length){
  const [,a,b,c,heading,tilt]=place.reward;
  const arc=calm.matches?0:.23*sin(coverTime*.18);
  const reach=place.metres||place.id==='yuanmingyuan'?65:18;
  render(a+reach*(sin(heading)-sin(heading+arc)),b,c+reach*(cos(heading+arc)-cos(heading)),heading+arc,tilt,clock);
  return
 }
 if(place.id==='fenghuang'&&coverIndex===2&&!calm.matches){
  // The central vault runs from x=10.47 to 15.53 and rises to y=1.64.
  const t=clamp((coverTime-1)/10,0,1),s=t*t*(3-2*t);
  const lift=max(0,(s-.78)/.22);
  render(-3.2+25*s,.88+.44*(1-s)+1.4*lift,1.5*(1-s),1.48-.46*lift,.1-.11*sin(s*3.14)+.19*lift,clock);
  return
 }
 const [,u,v,w,h,p,drift]=place.views[coverIndex];
 const altitude=place.id!=='gulangyu'||coverIndex===0?v:v+(coverIndex===1?elev(85,-459):elev(-14.5,152.1));
 // Descend and orbit about a fixed point on the initial sightline.
 const still=calm.matches||coverIndex!==0;
 const intro=still?0:Math.exp(-coverTime*.78);
 const turn=still?0:sin(coverTime*.24)*.095;
 const radius=place.metres||place.id==='yuanmingyuan'?52:13;
 const rise=intro*min(9,radius*.39);
 const arc=turn*drift;
 render(u+radius*(sin(h)-sin(h+arc)),altitude+rise,w+radius*(cos(h+arc)-cos(h)),
  h+arc,Math.atan(Math.tan(p)-rise/radius),clock)
}
$('prevView').onclick=()=>pickView(-1);$('nextView').onclick=()=>pickView(1);
