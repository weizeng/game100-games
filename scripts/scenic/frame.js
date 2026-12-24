pickView(0);updateCover();
function frame(ms){
 requestAnimationFrame(frame);
 const dt=clamp((ms-last)*.001,0,.08);last=ms;
 if(mode==='photo'){
  // The scene clock is frozen. A shutter press still needs a fresh buffer.
  if(!lensDirty&&!pendingShot)return;
  lensDirty=false;
  render(...lensPose,clock);
  drawWeather();composition();
  if(pendingShot)expose();
  return
 }
 if(mode!=='walk'&&mode!=='title')return;
 clock+=dt;
 if(place.twilight){
  const target=night?1:.21+.69*min(1,clock/205);
  solar+=(target-solar)*(1-Math.exp(-dt*1.2));
  dusk=clamp((solar-.51)*1.93,0,1)
 }else dusk+=(night-dusk)*min(1,dt*2.5);
 if(mode==='title'){coverTime+=dt;panorama()}
 else if(place.id==='gulangyu'){update(dt);followView()}
 else walkFrame(dt);
 drawWeather();
 if(arrival>=0){recordArrival(arrival);arrival=-1}
}
requestAnimationFrame(frame)
