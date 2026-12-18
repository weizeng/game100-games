// Foliage uses the same buffers as the rest of the mesh. A negative red
// component identifies the species and exposure. Green and blue carry UVs.
// The intersecting sprays follow the branches in world space, even from above.
function crown3(x,y,z,r,c,light,phase,leaves){
 const blossom=light==='ffe0cc',willow=light==='acc455';
 const tint=light==='autumn'?7:blossom?5:willow?3:1;
 const size=r*(willow?1.09:1.26),n=leaves?6:4;
 const level=color(c)[1];
 const buffer=typeof tileVertices==='function'?tileVertices(x,z):verts;
 for(let j=0;j<n;j++){
  const a=phase+2.4*j,b=cos(a),d=sin(a);
  const rise=j===n-1?.08:.66+.26*sin(5*a);
  const spread=Math.sqrt(1-rise*rise);
  const ox=x+.25*r*b,oy=y+.18*r*cos(j*3.3+phase),oz=z+.25*r*d;
  const shade=.65+level*.42+.095*sin(a*7)+.14*(oy-y)/r;
  function vertex(u,v){
   const s=(u*2-1)*size,t=(1-2*v)*size*.89;
   buffer.push(ox-s*d+t*b*spread,oy+rise*t,oz+s*b+t*d*spread,-tint-shade,u,v);
   if(withNormals)buffer.push(0,1,0)
  }
  vertex(0,0);vertex(1,0);vertex(1,1);
  vertex(0,0);vertex(1,1);vertex(0,1)
 }
}
