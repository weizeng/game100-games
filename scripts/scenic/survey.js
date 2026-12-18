const panel=$('survey'),canvas=$('landscape'),title=$('geoName');
let previous,draw,index=-1,tx=0,tz=0,range=size*.65,heading=0,tilt=.96,drag;
function terrain(){
 const g=canvas.getContext('webgl',{antialias:true,alpha:false});
 if(!g)throw Error('WebGL');
 const program=g.createProgram();
 function compile(type,src){
  const sh=g.createShader(type);g.shaderSource(sh,src);g.compileShader(sh);
  if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));
  g.attachShader(program,sh)
 }
 compile(g.VERTEX_SHADER,`
 attribute vec3 position,shade;
 uniform vec3 eye,right,up,front;
 uniform vec2 lens;
 varying vec3 tint;
 varying vec2 uv;
 uniform float span;
 void main(){
  tint=shade;uv=.5+position.xz/span;
  vec3 v=position-eye;float z=dot(front,v);
  gl_Position=vec4(dot(right,v)*lens.x,dot(up,v)*lens.y,z*1.00006-.55,z);
 }`);
 compile(g.FRAGMENT_SHADER,`
 precision highp float;
 varying vec3 tint;
 varying vec2 uv;
 uniform sampler2D base;
 void main(){
  vec3 c=tint;
  if(tint.r<0.){
   vec3 ground=texture2D(base,uv).rgb;
   float grain=fract(sin(dot(floor(uv*3500.),vec2(21.51,87.2)))*4315.);
   c=ground*(-tint.r)*(.96+.08*grain);
  }
  gl_FragColor=vec4(c,1.);
 }`);
 g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));
 g.useProgram(program);
 const map=document.createElement('canvas');map.width=map.height=2048;
 const pen=map.getContext('2d');pen.scale(2.048,2.048);
 const alpine=data.id==='greatwall',royal=['gugong','tiananmen'].includes(data.id);
 pen.fillStyle=layers.land?'#689fa7':alpine?'#698254':data.id==='mogao'?'#cbae82':'#d1c6aa';
 pen.fillRect(0,0,1000,1000);
 function layer(key,color,width){
  if(!layers[key])return;
  const path=new Path2D(layers[key]);
  if(width){pen.lineCap='round';pen.lineJoin='round';pen.strokeStyle=color;pen.lineWidth=width*1000/size;pen.stroke(path)}
  else{pen.fillStyle=color;pen.fill(path)}
 }
 layer('land','#c4be9d');layer('park',alpine?'#608051':'#8da56f');layer('water','#64979c');
 layer('island','#8eaa79');layer('stream','#64979c',5);layer('river','#659ca8',39);
 layer('road','#a59d8a',9);layer('road','#e7ddc3',7);layer('path','#e7d4aa',2.3);
 const waterMask=pen.getImageData(0,0,2048,2048).data;
 function isWater(a,b){
  const i=(clamp(Math.floor((b/size+.5)*2048),0,2047)*2048+clamp(Math.floor((a/size+.5)*2048),0,2047))*4;
  return waterMask[i+2]>waterMask[i]+23
 }
 const floor=dem.length?Math.min(...dem):0;
 const samples=[];
 for(let j=0;j<=64;j++)for(let i=0;i<=64;i++){
  const u=i/64-.5,v=j/64-.5;
  let y=dem.length?dem[j*65+i]-floor:0;
  if(['xihu','gulangyu'].includes(data.id))y=isWater(u*size,v*size)?0:max(0,y+floor-(data.id==='xihu'?5:0));
  samples.push(y)
 }
 function elevation(a,b){
  const u=clamp(32+64*a/size,0,63.9999),v=clamp(32+64*b/size,0,63.9999),i=Math.floor(u),j=Math.floor(v);
  const row=k=>samples[k*65+i]*(1-u+i)+samples[k*65+i+1]*(u-i);
  return row(j)*(1-v+j)+row(j+1)*(v-j)
 }
 const mesh=[];
 function face(a,b,c,rgb,light=1){
  for(const p of [a,b,c])mesh.push(...p,rgb[0]*light,rgb[1]*light,rgb[2]*light)
 }
 function panelFace(a,b,c,d,rgb,f=1){face(a,b,c,rgb,f);face(a,c,d,rgb,f)}
 const N=dem.length?128:1,step=size/N;
 function vertex(i,j){const a=i*step-size/2,b=j*step-size/2;return [a,elevation(a,b),b]}
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1);
  for(const p of [a,b,c,a,c,d]){
   const [u,,v]=p;
   const slope=elevation(u+step,v)-elevation(u-step,v)+.7*(elevation(u,v+step)-elevation(u,v-step));
   mesh.push(...p,-clamp(.99+.35*slope/step,.58,1.24),0,0)
  }
 }
 pen.setTransform(2048/size,0,0,2048/size,1024,1024);
 pen.fillStyle='#28362948';
 // Vegetation is indicative, restricted to green map surfaces.
 let seed=52817;
 function random(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let i=0;i<(alpine?9200:5400);i++){
  const a=random(),b=random(),pixel=(Math.floor(b*2048)*2048+Math.floor(a*2048))*4;
  if(waterMask[pixel+1]<waterMask[pixel]+14||waterMask[pixel+2]>=waterMask[pixel+1])continue;
  const u=(a-.5)*size,v=(b-.5)*size,y=elevation(u,v),r=1.3+random()*2.1;
  const leaf=[.19+random()*.14,.32+random()*.17,.18+random()*.09];
  // A shaded skirt and an offset crown give the tree depth from above.
  const pine=alpine||i%6===0,angle=i*2.4;
  const at=(j,h,R)=>[u+r*R*cos(j*PI*.4+angle),y+r*h,v+r*R*sin(j*PI*.4+angle)];
  for(let k=0;k<5;k++){
   const light=.79+.18*cos(k*PI*.4+angle);
   const A=at(k,.63,.91),B=at(k+1,.63,.91);
   face(A,B,[u,y-.24,v],leaf,.64);
   if(pine){
    face(A,B,[u,y+2.35*r,v],leaf,light);
    face(at(k,1.53,.68),at(k+1,1.53,.68),[u,y+3.06*r,v],leaf,light+.08)
   }else{
    const C=at(k+1,1.52,.76),D=at(k,1.52,.76);
    panelFace(A,B,C,D,leaf,light);
    face(D,C,at(0,2.06,.23),leaf,light+.2)
   }
  }
  pen.beginPath();pen.arc(u+r,v+r,r*1.25,0,PI*2);pen.fill()
 }
 if(place.id==='gulangyu'){
  // Share the walk mesh with the survey. The DEM alone smooths out the outcrop.
  for(const triangle of surveyDetails)face(...triangle);
  for(let i=0;i<24;i++){
   const p=(j,r,h)=>[950+r*cos(j*PI/12),h,237.8+r*sin(j*PI/12)];
   panelFace(p(i,16,6),p(i+1,16,6),p(i+1,4,20.3),p(i,4,20.3),[.67,.62,.54],.87+.15*sin(i*.26));
   face(p(i,4,20.3),p(i+1,4,20.3),p(0,0,20.3),[.69,.64,.56])
  }
 }
 // Landmark silhouettes at mapped centres. Tier proportions are illustrative.
 function tiered(a,b,width,depth,levels,rise,style){
  const ground=elevation(a,b);
  const color=style==='palace'?[.89,.61,.19]:[.28,.32,.31];
  const sides=style==='tower'?8:4;
  function point(i,w,d,h){
   const t=PI*(2*i+1)/sides;
   return [a+cos(t)*w*.5/cos(PI/sides),ground+h,b+sin(t)*d*.5/cos(PI/sides)]
  }
  for(let i=0;i<levels;i++){
   const y=i*rise,w=width*(1-i*.48/levels),d=depth*(1-i*.48/levels);
   for(let k=0;k<sides;k++){
    const shade=.81+.17*cos(k*2*PI/sides);
    const p=(j,r,h)=>point(j,w*r,d*r,y+h*rise);
    panelFace(p(k,.84,0),p(k+1,.84,0),p(k+1,.84,.76),p(k,.84,.76),[.65,.22,.12],shade);
    panelFace(p(k,.86,.24),p(k+1,.86,.24),p(k+1,.86,.58),p(k,.86,.58),[.31,.19,.13],shade);
    panelFace(p(k,1.1,.72),p(k+1,1.1,.72),p(k+1,.68,1),p(k,.68,1),color,shade);
    face(p(k,.68,1),p(k+1,.68,1),[a,ground+y+rise*(i===levels-1?1.45:1),b],color,shade)
   }
  }
 }
 for(const [name,a,b] of sites){
  if(name==='九层楼')tiered(a,b,23,17,9,4.6,'cliff');
  if(name==='雷峰塔')tiered(a,b,32,32,5,11,'tower');
  if(name==='万名塔')tiered(a,b,8,8,7,3,'tower');
  if(name==='天安门')tiered(a,b,74,29,2,15,'palace');
  if(name==='太和殿')tiered(a,b,65,36,2,13,'palace')
 }
 for(const [known,poly] of houses){
  const n=poly.length;
  if(n<3)continue;
  const a=poly.reduce((s,p)=>s+p[0],0)/n,b=poly.reduce((s,p)=>s+p[1],0)/n;
  const base=elevation(a,b),area=abs(poly.reduce((s,[u,v],i)=>s+u*poly[(i+1)%n][1]-v*poly[(i+1)%n][0],0))*.5;
  if(area<3||area>120000)continue;
  if(sites.some(([name,x,z])=>['九层楼','雷峰塔','万名塔','天安门','太和殿'].includes(name)&&hypot(a-x,b-z)<8))continue;
  const h=known||clamp(Math.sqrt(area)*.48,3,royal?21:12);
  const roof=royal&&area>100&&area<15500?[.82,.54,.19]:data.id==='gulangyu'?[.68,.32,.21]:[.33,.36,.34];
  const wall=royal?[.68,.29,.2]:[.85,.79,.66];
  pen.beginPath();for(const [u,v] of poly)pen.lineTo(u+h*.43,v+h*.55);pen.fill();
  const top=base+h*.8;
  for(let i=0;i<n;i++){
   const [u,v]=poly[i],[q,r]=poly[(i+1)%n],A=[u,top,v],B=[q,top,r];
   const shade=.65+.34*abs(q-u)/max(.01,hypot(q-u,r-v));
   panelFace([u,min(base,elevation(u,v))-1,v],[q,min(base,elevation(q,r))-1,r],B,A,wall,shade);
   // Inset dark openings along long walls near the surveyed landmarks.
   const len=hypot(q-u,r-v);
   if(len>4&&h>3.5&&sites.some(([,X,Z])=>hypot(a-X,b-Z)<105)){
    const bays=clamp(Math.floor(len/3),1,12);
    const point=(t,H)=>[u+(q-u)*t,H,v+(r-v)*t];
    for(let j=0;j<bays;j++){
     const l=(j+.23)/bays,m=(j+.77)/bays;
     for(let H=top-2.44;H>base+.24;H-=3.4){
      const L=point(l,H),R=point(m,H),D=point(l,H+1.6),C=point(m,H+1.6);
      // A small depth bias keeps the frame visible for both polygon windings.
      for(const P of [L,R,D,C]){
       const bias=((P[0]-a)*(r-v)-(P[2]-b)*(q-u)>0?.09:-.09)/len;
       P[0]+=(r-v)*bias;P[2]-=(q-u)*bias
      }
      panelFace(L,R,C,D,royal?[.32,.17,.12]:[.19,.29,.31],shade)
     }
    }
   }
  }
  // Fill horizontal spans rather than fanning across concave courtyards.
  const cuts=[...new Set(poly.map(p=>p[1]))].sort((l,r)=>l-r);
  const edges=[];
  for(let i=0;i<n;i++){
   const [u,v]=poly[i],[q,r]=poly[(i+1)%n];
   if(v!==r)edges.push({lo:min(v,r),hi:max(v,r),at:y=>u+(q-u)*(y-v)/(r-v)})
  }
  const ridge=(cuts[0]+cuts[cuts.length-1])/2;
  cuts.push(ridge);cuts.sort((l,r)=>l-r);
  const roofY=v=>top+.2*h*(1-abs(v-ridge)/max(.01,ridge-cuts[0]));
  for(let i=1;i<cuts.length;i++){
   const v=cuts[i-1],r=cuts[i],m=(v+r)/2;
   if(v===r)continue;
   const active=edges.filter(e=>e.lo<m&&e.hi>m).sort((l,r)=>l.at(m)-r.at(m));
   for(let j=1;j<active.length;j+=2){
    const l=active[j-1],k=active[j],A=[l.at(v),roofY(v),v],B=[k.at(v),roofY(v),v],C=[k.at(r),roofY(r),r],D=[l.at(r),roofY(r),r];
    panelFace(A,B,C,D,roof,m<ridge?.81:1.06);
    for(const [U,V] of [[A,D],[B,C]])panelFace(U,V,[V[0],top,V[2]],[U[0],top,U[2]],wall,.66)
   }
  }
 }
 for(const path of walls)for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],[c,d]=path[i],len=hypot(c-a,d-b);
  if(!len||len>size*.5)continue;
  const count=Math.ceil(len/3);
  const p=(t,k,h)=>{const u=a+(c-a)*t+(d-b)*k/len,v=b+(d-b)*t-(c-a)*k/len;return [u,elevation(a+(c-a)*t,b+(d-b)*t)+h,v]};
  for(let j=0;j<count;j++){
   const m=j/count,n=(j+1)/count;
   panelFace(p(m,-3,6),p(m,3,6),p(n,3,6),p(n,-3,6),[.8,.73,.58]);
   for(const k of [-3,3]){
    panelFace(p(m,k,-3),p(n,k,-3),p(n,k,7),p(m,k,7),[.53,.48,.37]);
    panelFace(p(m,k,7),p((m+n)/2,k,7),p((m+n)/2,k,7.8),p(m,k,7.8),[.77,.71,.58])
   }
  }
 }
 g.bindTexture(g.TEXTURE_2D,g.createTexture());g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,map);
 g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(mesh),g.STATIC_DRAW);
 const count=mesh.length/6;mesh.length=0;
 for(const [i,key] of ['position','shade'].entries()){
  const a=g.getAttribLocation(program,key);g.enableVertexAttribArray(a);g.vertexAttribPointer(a,3,g.FLOAT,false,24,i*12)
 }
 const loc=k=>g.getUniformLocation(program,k);
 g.uniform1f(loc('span'),size);g.enable(g.DEPTH_TEST);g.clearColor(.76,.83,.82,1);
 return ()=>{
  const W=canvas.clientWidth,H=canvas.clientHeight,dpr=min(devicePixelRatio,2);
  if(!W||!H)return;
  if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr)}
  g.viewport(0,0,canvas.width,canvas.height);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  const c=cos(heading),s=sin(heading),u=cos(tilt),v=sin(tilt);
  g.uniform3f(loc('eye'),tx-range*s*u,elevation(tx,tz)+range*v,tz+range*c*u);
  g.uniform3f(loc('front'),s*u,-v,-c*u);g.uniform3f(loc('up'),s*v,u,-c*v);g.uniform3f(loc('right'),c,0,s);
  g.uniform2f(loc('lens'),1.48*H/W,1.48);g.drawArrays(g.TRIANGLES,0,count);
  if(place.id!=='changan'){
  // Project the walker's ground point through the same camera as the terrain.
  const [px,pz]=currentPosition(),dx=px-tx,dz=pz-tz,dy=elevation(px,pz)-elevation(tx,tz);
  const along=s*dx-c*dz,depth=range+along*u-dy*v;
  const k=.74*H/depth,left=W/2+k*(dx*c+dz*s),top=H/2-k*(along*v+dy*u);
  const pin=$('geoPin');
  pin.hidden=depth<=0||left<0||left>W||top<0||top>H;
  // Keep the label clear of the viewport edge and zoom buttons. The dot stays on the projected point.
  const inset=pin.offsetWidth/2+6;
  const side=top>H*.35&&top<H*.35+204?76:0;
  const caption=clamp(left,inset,W-inset-side);
  pin.style.setProperty('--offset',(caption-left)+'px');
  pin.style.left=caption+'px';pin.style.top=top+'px';
  }
  $('geoBearing').style.transform='rotate('+(-heading)+'rad)';
  $('geoScale').textContent='视距 '+Math.round(range)+' 米';
 }
}
function locatePlayer(){
 if(place.id==='changan'){
  map();
  $('cityPlan').getContext('2d').drawImage(chart,0,0,300,174);
  $('cityInset').classList.remove('hidden');
  $('cityInset').animate([{opacity:.3},{opacity:1}],400);
  return
 }
 [tx,tz]=currentPosition();range=clamp(size*.24,95,600);tilt=1.15;heading=0;
 title.textContent=place.metres?'人物位置':'人物位置 · 估算';
 draw()
}
$('locateGeo').onclick=locatePlayer;
function select(i){
 index=(i+sites.length)%sites.length;
 const [name,a,b]=sites[index];tx=a;tz=b;title.textContent=name;
 range=clamp(size*.27,105,740);tilt=.91;heading=0;
 if(data.id==='greatwall'){heading=.8;tilt=.72}
 if(data.id==='mogao'){heading=-1.3;tilt=.64}
 if(name.includes('郑成功')){heading=-2.05;range=88;tilt=.72}
 if(name==='八卦楼'){heading=2.6;range=115;tilt=.83}
 draw()
}
function open(){
 rememberTrip();previous=mode;$(mode==='walk'?'play':'startScr').classList.add('hidden');resetInput();mode='survey';ac?.suspend();panel.classList.remove('hidden');
 try{
  draw=draw||terrain();
  if(previous!=='walk'||place.id==='changan')select(index<0?0:index);
  if(previous==='walk'||place.id==='changan')locatePlayer()
 }
 catch(e){close();console.error(e);msg('设备无法加载实地鸟瞰')}
}
function close(){panel.classList.add('hidden');mode=previous;$(mode==='walk'?'play':'startScr').classList.remove('hidden');drag=null;if(!muted&&mode==='walk')ac?.resume()}
$('openGeo').onclick=$('enterGeo').onclick=open;
$('exitGeo').onclick=close;
$('prevGeo').onclick=()=>select(index-1);$('nextGeo').onclick=()=>select(index+1);
function alpineLimit(){return data.id==='greatwall'?65:85}
function zoom(f){range=clamp(range*f,alpineLimit(),size*2.3);draw()}
$('inGeo').onclick=()=>zoom(.72);$('outGeo').onclick=()=>zoom(1/.72);
$('allGeo').onclick=()=>{tx=tz=heading=0;tilt=1.49;range=size*.8*max(1,canvas.clientHeight/canvas.clientWidth);title.textContent='全景';draw()};
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY]};
canvas.onlostpointercapture=()=>drag=null;
canvas.onpointermove=e=>{
 if(!drag||drag[0]!==e.pointerId)return;
 const u=e.clientX-drag[1],v=e.clientY-drag[2];drag=[e.pointerId,e.clientX,e.clientY];
 if($('panGeo').getAttribute('aria-pressed')==='true'){
  const f=range*1.35/canvas.clientHeight;
  tx=clamp(tx-(u*cos(heading)-v*sin(heading)/sin(tilt))*f,-size*.49,size*.49);
  tz=clamp(tz-(u*sin(heading)+v*cos(heading)/sin(tilt))*f,-size*.49,size*.49);
  title.textContent='自由查看'
 }else{heading-=u*.008;tilt=clamp(tilt+v*.006,.38,1.55)}
 draw()
};
$('panGeo').onclick=()=>{const b=$('panGeo'),pan=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',pan);b.textContent=pan?'拖动平移':'拖动旋转'};
canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.18:.84)};
addEventListener('resize',()=>{if(mode==='survey')draw()});
addEventListener('keydown',e=>{if(mode==='survey'&&e.key==='Escape')close()})
