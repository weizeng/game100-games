const terrain=$('terrain'),pen=terrain.getContext('2d');
let zoom=1,ox=0,oy=0,pan=null;
const shapes={};
function paintMap(){
 const scale=.8*zoom;
 pen.setTransform(1,0,0,1,0,0);
 pen.fillStyle=geography.paths.land?'#7fbccc':'#f3eddd';pen.fillRect(0,0,800,800);
 pen.save();pen.translate(400+ox,400+oy);pen.scale(scale,scale);pen.translate(-500,-500);
 const layer=(key,color,width=0)=>{
 if(!geography.paths[key])return;
 const shape=shapes[key]||(shapes[key]=new Path2D(geography.paths[key]));
 pen.lineCap=pen.lineJoin='round';
 if(width){pen.strokeStyle=color;pen.lineWidth=width;pen.stroke(shape)}
 else{pen.fillStyle=color;pen.fill(shape)}
 };
 layer('land','#f5eed8');layer('park','#b1ce9b');layer('water','#80c3d2');
 layer('island','#d4deaa');layer('stream','#79b4cc',5);layer('river','#78bdd2',38);
 layer('house','#d0aa86');layer('house','#b88d6c',.85);
 layer('road','#c6b89a',8);layer('road','#fffdf5',5);
 layer('path','#bc9861',2.2);layer('path','#fff5ce',1.1);
 pen.restore();
 const pin=place.id==='changan'?null:currentPosition();
 const Xp=pin&&400+ox+pin[0]*800*zoom/geography.size,Yp=pin&&400+oy+pin[1]*800*zoom/geography.size;
 const occupied=pin?[[Xp,Yp,18]]:[];
 for(const [name,u,v] of geography.labels){
 const X=400+ox+(u-500)*scale,Y=400+oy+(v-500)*scale;
 if(X<0||X>800||Y<0||Y>800)continue;
 pen.fillStyle='#af3928';pen.strokeStyle='#fffaf0';pen.lineWidth=4;
 pen.beginPath();pen.arc(X,Y,9,0,Math.PI*2);pen.fill();pen.stroke();
 pen.font='bold 30px sans-serif';pen.textAlign='center';
 const w=pen.measureText(name).width/2,tx=clamp(X,w+9,791-w);
 for(const ty of [Y-21,Y+43,Y-61,Y+83]){
 if(ty<34||ty>764||occupied.some(([a,b,c])=>abs(a-tx)<c+w+10&&abs(b-ty)<38))continue;
 occupied.push([tx,ty,w]);pen.lineWidth=9;pen.strokeText(name,tx,ty);pen.fillStyle='#183f3b';pen.fillText(name,tx,ty);break
 }
 }
 const metres=[1,2,5,10,20,50,100,200,500,1000].filter(m=>m*800*zoom/geography.size<172).pop()||1;
 const len=metres*800*zoom/geography.size;
 pen.fillStyle='#fffdf0e8';pen.fillRect(8,731,len+54,61);
 pen.fillStyle='#143531';pen.font='bold 24px sans-serif';pen.textAlign='left';
 pen.fillText(metres+' 米',20,762);pen.fillRect(20,773,len,6);
 pen.fillText('↑ 北',707,45);
 if(!pin)return;
 pen.save();pen.translate(Xp,Yp);pen.rotate(place.metres?yaw:0);
 pen.fillStyle='#087bff';pen.strokeStyle='white';pen.lineWidth=5;
 pen.beginPath();
 if(place.metres){pen.moveTo(0,-23);pen.lineTo(13,12);pen.lineTo(0,7);pen.lineTo(-13,12);pen.closePath()}
 else pen.arc(0,0,16,0,2*PI);
 pen.fill();pen.stroke();pen.restore();
 const label=place.metres?'我在这里':'大致位置';
 const tx=clamp(Xp,66,734),ty=Yp>736?Yp-33:Yp+49;
 pen.font='bold 29px sans-serif';pen.lineWidth=6;pen.strokeStyle='white';
 pen.textAlign='center';pen.fillStyle='#064995';pen.strokeText(label,tx,ty);pen.fillText(label,tx,ty)
}
function boundMap(){
 const r=(zoom-1)*400;ox=clamp(ox,-r,r);oy=clamp(oy,-r,r);paintMap()
}
function changeScale(value){
 const next=clamp(value,1,5);
 if(zoom===1&&place.id!=='changan'){
  const [px,pz]=currentPosition();ox=-px*800/geography.size*next;oy=-pz*800/geography.size*next
 }else{ox*=next/zoom;oy*=next/zoom}
 zoom=next;boundMap()
}
$('smaller').onclick=()=>changeScale(zoom/1.5);
$('bigger').onclick=()=>changeScale(zoom*1.5);
$('resetZoom').onclick=()=>changeScale(1);
terrain.onpointerdown=e=>{
 terrain.setPointerCapture(e.pointerId);pan=[e.pointerId,e.clientX,e.clientY,ox,oy]
};
terrain.onpointermove=e=>{
 if(!pan||pan[0]!==e.pointerId)return;
 const r=terrain.getBoundingClientRect();
 ox=pan[3]+(e.clientX-pan[1])*800/r.width;oy=pan[4]+(e.clientY-pan[2])*800/r.height;boundMap()
};
terrain.onlostpointercapture=()=>pan=null;
function showReference(map){
 $('photoView').classList.toggle('hidden',map);$('mapView').classList.toggle('hidden',!map);
 $('photoTab').setAttribute('aria-pressed',String(!map));$('mapTab').setAttribute('aria-pressed',String(map));
 if(map)paintMap()
}
$('photoTab').onclick=()=>showReference(false);
$('mapTab').onclick=()=>showReference(true);
$('thumb').src=$('onSite').src;
$('fieldBtn').onclick=()=>{
 rememberTrip();resetInput();mode='field';$('play').classList.add('hidden');$('field').classList.remove('hidden');
 $('fieldBox').scrollTop=0;showReference(false);ac?.suspend()
};
function closeField(){
 $('field').classList.add('hidden');resume()
}
$('returnWalk').onclick=$('returnX').onclick=closeField;
