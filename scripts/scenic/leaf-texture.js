// One deterministic light/alpha texture for all leaves and blossoms.
// The light map has a dense centre, separate twigs and translucent tips.
function uploadLeaves(){
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
 canvas.width=canvas.height=256;
 let state=3827;
 const random=()=>((state=state*16807%2147483647)/2147483647);
 const shade=v=>'rgb('+Math.round(v)+',0,0)';
 g.lineCap='round';
 for(let k=0;k<66;k++){
  const angle=2.4*k,len=k<24?63+random()*39:random()*85;
  const u=128+cos(angle)*len,v=132+sin(angle)*len*.89;
  g.lineWidth=1.35;g.strokeStyle=shade(55);
  g.beginPath();g.moveTo(128,155);g.quadraticCurveTo(126+.4*(u-128),v+16,u,v);g.stroke();
  const exposure=93+random()*72+(132-v)*.39;
  for(let j=0;j<36;j++){
   const a=j*2.4+k,L=Math.sqrt(random())*(k<24?23:32);
   const X=u+L*cos(a),Y=v+L*sin(a)*.78;
   g.fillStyle=shade(clamp(exposure+(v-Y)*1.2+random()*82-39,40,252));
   g.beginPath();g.ellipse(X,Y,3.4+random()*4.3,1.6+random()*1.75,a+random()*.8,0,2*PI);g.fill()
  }
 }
 gl.activeTexture(gl.TEXTURE2);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
 gl.uniform1i(gl.getUniformLocation(program,'leaves'),2);
 gl.activeTexture(gl.TEXTURE0)
}
uploadLeaves();
