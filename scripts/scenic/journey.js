// A separate small contact sheet keeps guided shots out of the six manual slots.
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const weatherLayer=$('weatherLayer'),weatherBrush=weatherLayer.getContext('2d');
let arrival=-1,coverTime=0,showWeather=readLocal('weather')!==false;
let automatic=readLocal('automatic')!==false,showJournal=false,journalSaved=true;
const postcards=spots.map((_,i)=>{
 const photo=readLocal('view'+i);
 return typeof photo==='string'&&photo.startsWith('data:image/jpeg;base64,')?photo:null
});
let secretFound=readLocal('secret')===true;
function updateQuest(){
 $('questTitle').textContent=secretFound?'解锁新景 · '+place.reward[0]:'寻找隐藏机位';
 $('clue').textContent=secretFound?'返回首页，从第一处风景向左切换，欣赏隐藏全景。':place.clue+' 到站后点拍照，用 1.5× 对准景物。';
 $('autoBtn').textContent='导游自动旅拍 · '+(automatic?'开':'关');
 $('autoBtn').setAttribute('aria-pressed',String(automatic))
}
$('autoBtn').onclick=()=>{
 automatic=!automatic;writeLocal('automatic',automatic);updateQuest()
};
function weatherLabel(){
 $('weatherBtn').textContent=showWeather?place.weather:'晴朗';
 $('weatherBtn').setAttribute('aria-pressed',String(showWeather));
 $('weatherBtn').setAttribute('aria-label',showWeather?'切换晴天':'开启'+place.weather)
}
weatherLabel();
$('weatherBtn').onclick=()=>{
 showWeather=!showWeather;writeLocal('weather',showWeather);weatherLabel();
 msg(showWeather?place.weather+' · '+place.title:'天色放晴',1.4)
};
function drawWeather(){
 const W=innerWidth,H=innerHeight;
 if(weatherLayer.width!==W||weatherLayer.height!==H){
  weatherLayer.width=W;weatherLayer.height=H
 }
 const g=weatherBrush;
 g.clearRect(0,0,W,H);
 if(!showWeather)return;
 const t=calm.matches?0:clock,kind=place.weather;
 const snow=kind.includes('雪'),rain=kind.includes('雨'),sand=kind==='风沙';
 const fire=kind==='流萤',mist=kind.includes('雾');
 const wind=.73+.26*sin(t*.43);
 g.save();
 if(mist||rain||sand||snow){
  const tint=sand?'222,157,80':rain?'155,194,205':'211,231,239';
  const veil=g.createLinearGradient(0,0,0,H);
  veil.addColorStop(0,'rgba('+tint+','+(rain?.22:.055)+')');
  veil.addColorStop(.51,'rgba('+tint+','+(sand?.24:mist?.13:.075)+')');
  veil.addColorStop(1,'rgba('+tint+',0)');
  g.fillStyle=veil;g.fillRect(0,0,W,H);
  if(mist||sand||rain){
   g.scale(1,.24);
   for(let j=0;j<6;j++){
    const cx=W*(.49+.52*sin(t*(sand?.43:.087)+j*2.4)),cy=H*(1.35+.245*(j%4)+.09*sin(t*.23+j));
    const fog=g.createRadialGradient(cx,cy,0,cx,cy,W*.67);
    fog.addColorStop(0,'rgba('+tint+','+(.13+.06*sin(t*.31+j))+')');
    fog.addColorStop(1,'rgba('+tint+',0)');
    g.fillStyle=fog;g.fillRect(cx-W*.67,cy-W*.67,W*1.34,W*1.34)
   }
   g.setTransform(1,0,0,1,0,0)
  }
 }
 const wrap=(v,n)=>v-n*Math.floor(v/n);
 const count=mist?0:rain?120:snow?92:sand?76:fire?27:32;
 for(let j=0;j<count;j++){
  const size=.3+.7*((j*43)%71)/71,phase=j*2.319;
  const u=wrap(W*j*.618+t*(sand?123:rain?-54:13)*size+sin(t+phase)*(rain?2:15),W+24)-12;
  const v=fire?H*(.46+.31*size+.065*sin(phase+t*.8)):wrap(H*j*.367+t*size*(rain?570:sand?17:41),H+35)-17;
  g.globalAlpha=(.18+.59*size)*wind;
  if(rain||sand){
   g.strokeStyle=rain?'#e5fbff':'#d9994b';g.lineWidth=size;
   g.beginPath();g.moveTo(u,v);g.lineTo(u+size*(rain?-2:11),v+size*(rain?17:1));g.stroke()
  }else if(fire||snow){
   g.fillStyle=fire?'#ffe66a':'#fff';
   if(fire){g.globalAlpha=.48+.4*sin(t*2+phase);g.shadowColor='#ffd935';g.shadowBlur=7}
   g.beginPath();g.arc(u,v,size*(fire?2.3:2),0,Math.PI*2);g.fill()
  }else{
   g.fillStyle=kind==='落英'?'#ffcccf':'#f4b24a';
   g.beginPath();g.ellipse(u,v,4*size,1.9*size,t*1.6+phase,0,Math.PI*2);g.fill()
  }
 }
 g.restore()
}
function recordArrival(i){
 if(!automatic||postcards[i]||bird||look||clock<freeLookUntil)return;
 // Called in the arrival frame while WebGL still has the scene, before UI.
 try{
  const tile=document.createElement('canvas'),ctx=tile.getContext('2d');
  const scale=min(1,400/max(cv.width,cv.height));
  tile.width=Math.round(cv.width*scale);tile.height=Math.round(cv.height*scale);
  for(const layer of [cv,weatherLayer])ctx.drawImage(layer,0,0,tile.width,tile.height);
  const jpeg=tile.toDataURL('image/jpeg',.73);
  if(!jpeg.startsWith('data:image/jpeg'))return;
  postcards[i]=jpeg;
  if(!writeLocal('view'+i,jpeg))journalSaved=false
 }catch{journalSaved=false}
}
function composition(){
 const i=place.secret,near=hypot(x-spots[i][0],z-spots[i][1])<3;
 const hint=$('composeHint');
 if(!near||secretFound){hint.textContent='';return false}
 const [target,tilt]=siteView(i);
 const error=Math.atan2(sin(target-lensPose[3]),cos(target-lensPose[3]));
 const vertical=tilt-lensPose[4];
 const prompt=bird?'先落地再取景':photoZoom!==1.5?'切换到 1.5×':
  abs(error)>.12?(error>0?'向左滑动':'向右滑动'):
  abs(vertical)>.13?(vertical>0?'向下滑动':'向上滑动'):'';
 hint.textContent='隐藏机位 · '+(prompt||'构图完成，按下快门');
 return !prompt
}
function journalList(list){
 const count=postcards.filter(Boolean).length;
 $('albumNote').textContent='旅拍 '+count+' / '+spots.length+'　·　'+(secretFound?'私印已得':'私印待寻')+
  (!journalSaved?'　空间不足，仅本次可看':automatic?'　导游到站自动留影':'　自动旅拍已关闭');
 postcards.forEach((src,i)=>{
  const item=document.createElement('button');
  if(src){
   const image=new Image();image.src=src;image.alt=spots[i][2];item.append(image);
   item.onclick=()=>openPrint(i,src)
  }else item.disabled=true;
  item.append((secretFound&&i===place.secret?'◆ ':'')+spots[i][2]);list.append(item)
 })
}
