function pathTo(id) {
 const [tx,tz]=spots[id];
 // Keep the three islands connected by their real bridge paths.
 const onIsland=(u,v)=>u>=-144&&u<=7&&v>=-39&&v<=47&&ground(u,v)>0;
 if (onIsland(x,z)&&onIsland(tx,tz)) {
  const walk=gridRoute(tx,tz,onIsland);
  if (walk.length) return walk;
 }
 // Elsewhere a boat can cross open water. Test the entire segment against
 // each hall rather than taking thousands of elevation samples on long legs.
 const nodes=[[tx,tz],[x,z]];
 for (const [a,b,w,h] of blocks) for (const i of [-1,1]) for (const j of [-1,1]) {
  const u=a+i*(w+.65),v=b+j*(h+.65);
  if (ground(u,v)>=0) nodes.push([u,v]);
 }
 function visible([a,b],[c,d]) {
  return !blocks.some(([u,v,w,h])=>{
   let lo=0,hi=1;
   for (const [p,delta,half] of [[a-u,c-a,w+.24],[b-v,d-b,h+.24]]) {
    if (!delta) {
     if (abs(p)>=half) return false;
    } else {
     lo=max(lo,-p/delta-half/abs(delta));
     hi=min(hi,-p/delta+half/abs(delta));
    }
   }
   return lo<hi;
  });
 }
 function neighbours(p,offer) {
  for (const q of nodes) if (q!==p&&visible(p,q)) offer(q,hypot(q[0]-p[0],q[1]-p[1]));
 }
 return seekRoute(nodes[0],p=>p===nodes[1],neighbours,([u,v])=>hypot(u-x,v-z)).slice(1);
}
