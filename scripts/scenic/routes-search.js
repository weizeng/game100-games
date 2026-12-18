// A* from the landmark back to a visitor. Both a street graph and a walkable
// grid can provide neighbours. An improved score supersedes older heap entries.
function seekRoute(start, reached, neighbours, estimate) {
 const heap = [], costs = new Map();
 function offer(key, cost, previous) {
  if (cost >= (costs.get(key) ?? Infinity)) return;
  costs.set(key, cost);
  const node = {key, cost, priority: cost + estimate(key), previous};
  let i = heap.length;
  while (i) {
   const parent = (i - 1) >> 1;
   if (heap[parent].priority <= node.priority) break;
   heap[i] = heap[parent];
   i = parent;
  }
  heap[i] = node;
 }
 offer(start, 0, null);
 while (heap.length) {
  const node = heap[0], last = heap.pop();
  if (heap.length) {
   let i = 0;
   while (2*i + 1 < heap.length) {
    let child = 2*i + 1;
    if (child + 1 < heap.length && heap[child+1].priority < heap[child].priority) child++;
    if (last.priority <= heap[child].priority) break;
    heap[i] = heap[child];
    i = child;
   }
   heap[i] = last;
  }
  if (costs.get(node.key) !== node.cost) continue;
  if (reached(node.key)) {
   const path = [];
   for (let p = node; p; p = p.previous) path.push(p.key);
   return path;
  }
  neighbours(node.key, (key, step) => offer(key, node.cost + step, node));
 }
 return [];
}
