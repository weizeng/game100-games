// Walk view only. Keep the original triangle order and VBO offsets so that
// surfaces at equal depth, the shadow pass and all animated models stay intact.
function createSceneBatches(gl){
 const multi=gl.getExtension('WEBGL_multi_draw');
 const span=3*96;
 let starts=new Int32Array(0),lengths=new Int32Array(0);
 const planes=new Float64Array(16);

 // Bounds cover every vertex of a group, including triangles crossing a tile.
 function build(vertices,stride,count){
  const groups=Math.ceil(count/span);
  if(starts.length<groups){
   starts=new Int32Array(groups);
   lengths=new Int32Array(groups)
  }
  const bounds=new Float32Array(groups*6);
  for(let i=0;i<groups;i++){
   const stop=Math.min(count,(i+1)*span)*stride;
   let l=Infinity,b=Infinity,n=Infinity,r=-Infinity,t=-Infinity,f=-Infinity;
   for(let j=i*span*stride;j<stop;j+=stride){
    const x=vertices[j],y=vertices[j+1],z=vertices[j+2];
    l=Math.min(l,x);b=Math.min(b,y);n=Math.min(n,z);
    r=Math.max(r,x);t=Math.max(t,y);f=Math.max(f,z)
   }
   const k=i*6;
   // Include the maximum leaf displacement from wind.glsl.
   bounds[k]=l-.06;bounds[k+1]=b;bounds[k+2]=n-.025;
   bounds[k+3]=r+.06;bounds[k+4]=t;bounds[k+5]=f+.025
  }
  return {bounds,count}
 }

 // Shader clip inequalities are front ± horizontal*right and front ± vertical*up.
 // The four sides suffice. Near/far clipping is left to the GPU.
 function view(x,y,z,yaw,pitch,horizontal,vertical){
  const s=Math.sin(yaw),c=Math.cos(yaw),v=Math.sin(pitch),u=Math.cos(pitch);
  function plane(i,a,b,d){
   planes[i]=a;planes[i+1]=b;planes[i+2]=d;
   planes[i+3]=.02-(a*x+b*y+d*z)
  }
  plane(0,s*u+horizontal*c,v,-c*u+horizontal*s);
  plane(4,s*u-horizontal*c,v,-c*u-horizontal*s);
  plane(8,s*(u-vertical*v),v+vertical*u,-c*(u-vertical*v));
  plane(12,s*(u+vertical*v),v-vertical*u,-c*(u+vertical*v))
 }

 // Reject only if even the furthest corner is outside the same half-space.
 // Mirroring across the water negates only the plane's y coefficient.
 function visible(box,k,flip){
  for(let i=0;i<16;i+=4){
   const a=planes[i],b=planes[i+1]*flip,c=planes[i+2];
   if(a*box[k+(a<0?0:3)]+b*box[k+(b<0?1:4)]+c*box[k+(c<0?2:5)]+planes[i+3]<0)return false
  }
  return true
 }

 function draw(mesh,reflected=false){
  const box=mesh.bounds,flip=reflected?-1:1;
  // Older WebViews benefit from coalescing small gaps into a single draw.
  const gap=multi?0:span*2;
  let runs=0,end=0;
  for(let k=0,start=0;k<box.length;k+=6,start+=span){
   if(!visible(box,k,flip))continue;
   if(!runs||start-end>gap)starts[runs++]=start;
   end=Math.min(start+span,mesh.count);
   lengths[runs-1]=end-starts[runs-1]
  }
  if(multi&&runs>1)multi.multiDrawArraysWEBGL(gl.TRIANGLES,starts,0,lengths,0,runs);
  else for(let i=0;i<runs;i++)gl.drawArrays(gl.TRIANGLES,starts[i],lengths[i])
 }
 return {build,view,draw}
}
const sceneBatches=createSceneBatches(gl);
