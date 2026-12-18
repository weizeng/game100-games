 if(c.r<-.5){
  vec4 sprig=texture2D(leaves,c.gb);
  if(sprig.a<.42)discard;
  if(pass!=6.){
   float family=c.r< -7.?7.:c.r< -5.?5.:c.r< -3.?3.:1.;
   float brightness=clamp(sprig.r/max(.55,sprig.a)*(-c.r-family),0.,1.);
   vec3 low=family>4.?vec3(.49,.16,.24):vec3(.045,.16,.125);
   vec3 mid=family>4.?vec3(1.,.62,.61):family>2.?vec3(.40,.61,.16):vec3(.21,.46,.18);
   vec3 high=family>4.?vec3(1.,.94,.81):vec3(.81,.86,.36);
   if(family>6.){
    low=vec3(.26,.086,.045);mid=vec3(.78,.335,.084);high=vec3(1.,.77,.25);
   }
   vec3 leaf=mix(low,mid,smoothstep(.14,.66,brightness));
   leaf=mix(leaf,high,smoothstep(.61,1.,brightness));
   leaf*=mix(vec3(1.),vec3(.61,.55,.7),dusk);
   leaf*=1.-.32*shadeAt(p);
   float fade=smoothstep(6.,LEAF_RANGE,length(p-eye));
   gl_FragColor=vec4(mix(leaf,haze,fade*.78),1.);
   return;
  }
 }
