// Broken stone revetments. Ring radii vary together along a fissure, and
// layers lean away from the water rather than forming regular cylinders.
function crag(x,y,z,r,h,seed){
 function vertex(j,k){
  const a=j*PI/4,tilt=sin(seed*1.4);
  const R=r*(1+.14*sin(3*a+seed)+.13*cos(5*a-seed))*[.84,1,.72,.45][k];
  const H=h*([-.17,.32,.84,1][k]+.086*sin(2*a+seed+k*.47));
  return [x+R*cos(a)+tilt*H*.21,y+H,z+R*sin(a)*.77+.14*H*cos(seed)]
 }
 const colors=['565b51','797d6d','959384','aaa895'];
 for(let j=0;j<8;j++){
  for(let k=0;k<3;k++){
   const A=vertex(j,k),B=vertex(j+1,k),C=vertex(j+1,k+1),D=vertex(j,k+1);
   const value=.88+.12*cos(j+seed)+.055*sin(seed*6);
   tri(A,B,C,colors[k],value);tri(A,C,D,colors[k],value+.05)
  }
  tri(vertex(j,3),vertex(j+1,3),[x+.21*h*sin(seed*1.4),y+h,z],colors[3],.93+.07*cos(j))
 }
}
function reeds(x,y,z,r,seed){
 for(let k=0;k<13;k++){
  const a=k*2.4+seed,b=cos(a),d=sin(a);
  const u=x+.31*r*b,v=z+.31*r*d,w=r*(.013+.029*cos(k*4)**2);
  const h=r*(.38+.29*sin(a*2)+.25*cos(5*k+seed)**2);
  const A=[u,y,v],B=[u+.1*b*r,y+.71*h,v+.12*d*r];
  const left=[B[0]+w*d,B[1],B[2]-w*b],right=[B[0]-w*d,B[1],B[2]+w*b];
  tri(A,left,right,'425739');
  tri(left,right,[u+.28*b*r,y+h,v+.26*d*r],['799043','698643','a1a352'][k%3])
 }
}
