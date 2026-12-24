 if(raftWake.w>.001){
  vec2 delta=uv-raftWake.xy;
  vec2 axis=vec2(sin(raftWake.z),-cos(raftWake.z));
  float aft=-dot(delta,axis);
  float side=abs(dot(delta,vec2(axis.y,-axis.x)));
  float line=side-(.78+.27*aft+.09*sin(aft*4.-t*6.));
  float foam=(1.-smoothstep(.02,.24,abs(line)))*smoothstep(-1.3,.3,aft)*(1.-smoothstep(1.,6.,aft));
  lake=mix(lake,vec3(.83,.98,.94),foam*raftWake.w*(.27+.5*wave));
 }
