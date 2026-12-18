// Snap to the actual edge and account for the distance to either endpoint.
// A virtual node is needed because the closest endpoint can be a dead end.
function pathTo(id) {
 const hit=nearestRoad(x,z);
 if (!hit) return [];
 const {u,v,e}=hit, visitor=points.length;
 const distance=i=>i===visitor?0:hypot(points[i][0]-u,points[i][1]-v);
 // Apply the street graph's building penalty only to the part of this street
 // we actually need. A visitor on the clear side can leave by that endpoint.
 function accessCost(i) {
  const [a,b]=points[i],length=distance(i),n=Math.ceil(length/.15);
  for (let j=1;j<=n;j++) {
   if (blocked(u+(a-u)*j/n,v+(b-v)*j/n)) return length+5000;
  }
  return length;
 }
 function neighbours(i,offer) {
  for (const [j,cost] of graph[i]) offer(j,cost);
  if (i===e.i||i===e.k) offer(visitor,accessCost(i));
 }
 const path=seekRoute(stops[id],i=>i===visitor,neighbours,distance);
 if (!path.length) return [];
 const result=path.slice(1).map(i=>points[i]);
 if (hit.distance>.001) result.unshift([u,v]);
 return result;
}
