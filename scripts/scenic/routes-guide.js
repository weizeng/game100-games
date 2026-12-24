let tailDistance=0;
function routeDistance() {
 if (!route.length) return 0;
 return hypot(route[0][0]-x,route[0][1]-z)+tailDistance;
}
function stopTour() {
 tour=false;route=[];rest=0;goal=-1;tailDistance=0;
 $('speed').classList.add('hidden');
 $('tour').textContent='导游';
}
function guide(id,single=false) {
 if (!Number.isInteger(id)||!spots[id]) return false;
 const path=pathTo(id);
 if (!path.length) {
  msg('前方不通，请移到步道上再试');
  return false;
 }
 // Commit the new destination only once we have a path to it.
 focus=null;goal=id;visit=id;oneStop=single;rest=0;
 route=path;tour=true;tailDistance=0;
 for (let i=1;i<path.length;i++) {
  tailDistance+=hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
 }
 $('speed').classList.remove('hidden');
 $('tour').textContent='停步';
 msg('前往 '+spots[id][2]+' · 推摇杆可接手',1.8);
 return true;
}
$('tour').onclick=()=>{
 if (tour) {
  focus=null;stopTour();msg('自由漫游',1);
  return;
 }
 const next=spots.findIndex((_,i)=>!stamps.has(i));
 guide(next<0?(visit+1)%spots.length:next);
};
// Aim ahead around bends without cutting corners on the actual walking path.
function guideCamera(a,b,distance,speed,dt) {
 let ahead=speed*.45-distance;
 for (let i=1;ahead>0&&i<route.length;i++) {
  const [u,v]=route[i],len=hypot(u-a,v-b);
  if (!len) continue;
  const t=min(1,ahead/len);
  a+=(u-a)*t;b+=(v-b)*t;
  ahead-=len;
 }
 const range=hypot(a-x,b-z);
 let angle=range>.001?Math.atan2(a-x,z-b):yaw;
 let tilt=range>.001?legTilt(a,b,range):pitch;
 // Ease into the stop's composition before the seal appears. Measure the
 // remaining walk along the route, even across switchbacks and waterways.
 const remaining=(distance+tailDistance)/speed;
 if (!bird&&remaining<2) {
  const [target,elevation]=siteView(visit);
  const t=min(1,(2-remaining)/1.3),mix=t*t*(3-2*t);
  const road=Math.atan2(sin(angle-yaw),cos(angle-yaw));
  const site=Math.atan2(sin(target-yaw),cos(target-yaw));
  angle=yaw+road*(1-mix)+site*mix;
  tilt+=(elevation-tilt)*mix;
 }
 turnTo(angle,tilt,dt);
}
function follow(dt) {
 if (clock<rest) return;
 if (!route.length) {
  const next=spots.findIndex((_,i)=>!stamps.has(i));
  if (next<0||!guide(next)) stopTour();
  return;
 }
 // Preserve the time left over when passing a bend. Short edges no longer
 // consume a whole frame, even with a low frame rate or the fastest pace.
 while (route.length&&dt>0) {
  const [a,b]=route[0],distance=hypot(a-x,b-z);
  const speed=legSpeed()*pace;
  const step=min(dt,distance/speed);
  if (!look&&clock>=freeLookUntil&&distance>0) {
   guideCamera(a,b,distance,speed,step);
  }
  if (distance>speed*dt) {
   x+=(a-x)*speed*dt/distance;
   z+=(b-z)*speed*dt/distance;
   return;
  }
  x=a;z=b;dt-=step;route.shift();
  if (route.length) {
   tailDistance=max(0,tailDistance-hypot(route[0][0]-a,route[0][1]-b));
  }
 }
 if (route.length) return;
 tailDistance=0;
 rest=clock+4.5;arrival=visit;
 if (!bird&&!look&&clock>=freeLookUntil) focus=siteView(visit);
 if (stamps.has(visit)) msg(spots[visit][2]+'\n'+spots[visit][3],4.5);
 if (oneStop||finished) stopTour();
}
function stampCandidate(dist) {
 // Never collect a different seal while travelling to a selected stop.
 if (tour) return !route.length&&!stamps.has(visit)?visit:null;
 let nearest=null,range=Infinity;
 for (let i=0;i<spots.length;i++) {
  if (stamps.has(i)) continue;
  const d=dist(i);
  if (d<range) {nearest=i;range=d}
 }
 return nearest;
}
