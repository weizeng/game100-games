 // Bend the leaf tips in world space before the reflection pass.
 if(col.r<-.5 && (pass==0.||pass==1.)){
  float gust=sin(time*1.56+pos.z*.63+pos.x*.4);
  float tip=clamp(col.b,0.,1.);
  q.x+=tip*(.038*gust+.018*sin(pos.y*3.4+time*3.));
  q.z+=tip*.023*gust;
  p=q;
 }
