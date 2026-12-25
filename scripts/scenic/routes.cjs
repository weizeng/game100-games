// Shared routing code is inlined by scripts/scenic/sync.cjs. Bundle only the
// planner used by a given walk (road network, ridge, lake, or ground grid).
const fs = require('node:fs');
const path = require('node:path');
const source = kind => fs.readFileSync(path.join(__dirname, 'routes-' + kind + '.js'), 'utf8').trim();
const wallPath = `function pathTo(id) {
 const [,target]=spots[id],path=[],dir=Math.sign(target-z);
 if (abs(x-winding(z))>.001) path.push([winding(z),z]);
 for (let a=z+dir*.7;dir*(target-a)>0;a+=dir*.7) path.push([winding(a),a]);
 path.push([winding(target),target]);
 return path;
}`;
const gridPath = `function pathTo(id) {
 const [u,v]=spots[id];
 return gridRoute(u,v,(a,b)=>ground(a,b)>=0);
}`;
function bundle(id) {
 const wall = id==='greatwall', island = id==='gulangyu', lake = id==='yuanmingyuan';
 const pieces = [];
 if (!wall) pieces.push(source('search'));
 if (!wall && !island) pieces.push(source('grid'));
 pieces.push(wall ? wallPath : island ? source('island') : lake ? source('lake') : gridPath);
 pieces.push('function legSpeed(){return '+(lake?'water(x,z)?12:5.4':island?'6.6':'5.4')+'}');
 if (id==='zhongshanling') {
  // Look up or down the nearest flight even on a long, straight leg.
  pieces.push('function legTilt(a,b,d){return approachAngle(z,(b-z)/d)}');
 } else {
  pieces.push(island ? 'function legTilt(a,b,d){return .055+clamp(Math.atan2(elev(a,b)-elev(x,z),d),-.28,.32)}' : 'function legTilt(){return .065}');
 }
 pieces.push(source('guide'));
 return pieces.join('\n');
}
module.exports = {bundle};
