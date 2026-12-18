// Endpoints can be fractional after manual movement. Keep a small lateral
// margin on shortcuts so they cannot clip the corner of a wall or a bridge.
function clearWay(a,b,c,d,passable) {
 const len=hypot(c-a,d-b), n=Math.ceil(len*10);
 if (!passable(c,d)) return false;
 for (let j=1;j<n;j++) {
  const u=a+(c-a)*j/n, v=b+(d-b)*j/n;
  if (!passable(u,v)) return false;
  if (c!==a && d!==b) {
   const du=.06*(d-b)/len, dv=.06*(a-c)/len;
   if (!passable(u+du,v+dv) || !passable(u-du,v-dv)) return false;
  }
 }
 return true;
}
function gridRoute(tx,tz,passable) {
 if (clearWay(x,z,tx,tz,passable)) return [[tx,tz]];
 // The integer grid is enough for most roads. Only subdivide if a narrow
 // entrance or a visitor standing at the very edge needs a closer connection.
 for (const step of [1,.5]) {
  const cells=new Map(), obstructions=new Set();
  function cell(a,b) {
   const key=a+','+b;
   if (!cells.has(key)) cells.set(key, passable(a,b)?[a,b]:null);
   return cells.get(key);
  }
  const start=cell(tx,tz);
  if (!start) return [];
  const edge=([a,b],[c,d])=>(a===c?'v':'h')+min(a,c)+','+min(b,d);
  const distance=([a,b])=>hypot(a-x,b-z);
  const reached=p=>distance(p)<step*1.8 && clearWay(x,z,p[0],p[1],passable);
  function neighbours(p,offer) {
   const [a,b]=p;
   for (const [u,v] of [[a-step,b],[a+step,b],[a,b-step],[a,b+step]]) {
    const next=cell(u,v);
    if (next&&(!obstructions.size||!obstructions.has(edge(p,next)))) offer(next,step);
   }
  }
  for (;;) {
   const path=seekRoute(start,reached,neighbours,distance);
   if (!path.length) break;
   const result=[];
   let a=x,b=z,j=0;
   while (j<path.length) {
    // Test only segments the visitor will walk. If two adjacent cells straddle
    // an obstruction, close that edge and repeat the search on the same grid.
    if (j&&!clearWay(a,b,...path[j],passable)) {
     obstructions.add(edge(path[j-1],path[j]));
     break;
    }
    // Use bisection to skip redundant waypoints on long, open stretches.
    let high=path.length;
    if (j&&clearWay(a,b,tx,tz,passable)) j=high-1;
    while (high-j>1) {
     const mid=(high+j)>>1;
     if (clearWay(a,b,...path[mid],passable)) j=mid;
     else high=mid;
    }
    [a,b]=path[j++];
    result.push([a,b]);
   }
   if (j===path.length) return result;
  }
 }
 return [];
}
