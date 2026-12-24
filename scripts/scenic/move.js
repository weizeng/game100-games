let keys={},move=null,look=null,dx=0,dy=0,pace=1,freeLookUntil=0;
let route=[],tour=false,rest=0,visit=-1,oneStop=false,focus=null;
let afloat=false,wakeAngle=0,wakePower=0;
const birdHeight=place.metres?110:place.id==='greatwall'?23:25;
function resetInput(){
 keys={};move=look=null;dx=dy=0;$('nub').style.transform='none'
}
const stick=$('stick');
function joystick(e){
 const r=stick.getBoundingClientRect(),u=(e.clientX-r.left)*112/r.width-56,v=(e.clientY-r.top)*112/r.height-56;
 const d=max(36,hypot(u,v));dx=u/d;dy=v/d;
 $('nub').style.transform='translate('+dx*34+'px,'+dy*34+'px)'
}
stick.onpointerdown=e=>{
 if(mode!=='walk'||move!==null)return;
 move=e.pointerId;stick.setPointerCapture(move);joystick(e)
};
stick.onpointermove=e=>{if(e.pointerId===move)joystick(e)};
stick.onlostpointercapture=e=>{
 if(e.pointerId===move){move=null;dx=dy=0;$('nub').style.transform='none'}
};
function point(e){
 const r=cv.getBoundingClientRect();
 return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]
}
cv.onpointerdown=e=>{
 if(mode!=='walk'||look)return;
 look=[e.pointerId,...point(e)];cv.setPointerCapture(e.pointerId)
};
cv.onpointermove=e=>{
 if(e.pointerId!==look?.[0])return;
 freeLookUntil=clock+3;
 const [u,v]=point(e);
 yaw-=(u-look[1])*3.6/cv.width;
 pitch=clamp(pitch+(v-look[2])*2.7/cv.height,-1.4,1.1);
 look=[e.pointerId,u,v]
};
cv.onlostpointercapture=e=>{if(e.pointerId===look?.[0])look=null};
$('camera').onclick=()=>{
 if(bird){bird=false;height=0;pitch=.055;$('fly').textContent='鸟瞰'}
 third=!third;$('camera').textContent=third?'第一人称':'跟随视角'
};
$('speed').onclick=()=>{
 pace=pace===1?1.6:pace===1.6?.7:1;
 $('speed').textContent='步速 '+pace+'×'
};
function siteView(i){
 return place.id==='gulangyu'&&i===3&&!third?[-2.34,.52]:views[i]
}
function turnTo(angle,elevation,dt){
 const turn=Math.atan2(sin(angle-yaw),cos(angle-yaw));
 yaw+=clamp(turn*(1-Math.exp(-5*dt)),-2.75*dt,2.75*dt);
 if(!bird)pitch+=(elevation-pitch)*(1-Math.exp(-4*dt));
 if(abs(turn)<.002&&abs(pitch-elevation)<.002)focus=null
}
function stamp(i){
 const [,,name,desc]=spots[i];
 stamps.add(i);$('score').textContent=stamps.size;goal=-1;
 chime(Array.isArray(stampNotes[0])?stampNotes[i]:stampNotes);
 msg('印记 '+stamps.size+' · '+name+'\n'+desc,5);
 if(stamps.size!==spots.length){rememberTrip();return}
 stopTour();finished=true;
 const secs=Math.ceil(elapsed);best=best?min(best,secs):secs;
 try{localStorage.setItem(recordKey,best)}catch{}
 sheet('end',finishTitle,'最后一印　'+name+'\n'+desc+'\n\n游历 '+secs+' 秒　·　最快 '+best+' 秒\n已集齐全部印记，可继续自由漫游。')
}
function update(dt){
 if(place.twilight)updateWaterSound();
 if(!finished)elapsed+=dt;
 const u=dx+Number(!!keys.KeyD)-Number(!!keys.KeyA),v=-dy+Number(!!(keys.KeyW||keys.ArrowUp))-Number(!!(keys.KeyS||keys.ArrowDown));
 yaw+=dt*1.8*(Number(!!keys.ArrowRight)-Number(!!keys.ArrowLeft));
 height+=((bird?birdHeight:0)-height)*min(1,dt*4);
 if(u||v||keys.ArrowLeft||keys.ArrowRight){
  focus=null;if(tour)stopTour()
 }
 if(look||bird)focus=null;
 if(focus)turnTo(focus[0],focus[1],dt);
 const oldX=x,oldZ=z;
 if(tour)follow(dt);
 else if(u||v){
  const speed=place.id==='yuanmingyuan'&&water(x,z)?10:4.8;
  const step=dt*speed/max(1,hypot(u,v));
  const X=x+(cos(yaw)*u+sin(yaw)*v)*step,Z=z+(sin(yaw)*u-cos(yaw)*v)*step;
  if(ground(X,z)>=0)x=X;
  if(ground(x,Z)>=0)z=Z
 }
 const distance=hypot(x-oldX,z-oldZ);
 if(place.id==='guilin'){
  if(distance>.001)wakeAngle=Math.atan2(x-oldX,oldZ-z);
  wakePower+=((distance>.001?1:0)-wakePower)*(1-Math.exp(-dt*3))
 }
 moving=distance>.001;stride+=min(dt*11,distance*3.8);
 if(place.id==='xihu'||place.id==='yuanmingyuan'){
  const boat=ground(x,z)<.1;
  if(afloat!==boat){afloat=boat;msg(boat?'已登舟 · 摇杆划行':'已靠岸 · 步行游览',1.7)}
 }
 if(!finished){
  const dist=i=>hypot(x-spots[i][0],z-spots[i][1]);
  const nearest=stampCandidate(dist);
  const radius=place.id==='yuanmingyuan'?3.2-stamps.size*.32:3.1-stamps.size*(spots.length>7?.15:.25);
  if(nearest!=null&&dist(nearest)<radius)stamp(nearest);
  if(!tour&&goal<0)goal=spots.findIndex((_,i)=>!stamps.has(i))
 }
 updateBearing()
}
