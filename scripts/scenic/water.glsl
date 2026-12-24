 // Blend out subpixel ripples towards the far shore. Keep a broad swell
 // underneath, so the sky and roof reflections still move at a distance.
 vec2 uv=p.xz;
 float t=time*.62;
 float fine=1.-smoothstep(9.,46.,dist);
 float middle=1.-smoothstep(34.,115.,dist);
 float breeze=noise(uv*vec2(.25,.65)+vec2(.15,-.24)*t);
 breeze=mix(.5+.38*(noise(uv*vec2(.079,.24)-t*.08)-.5),breeze,middle);
 float swell=noise(uv*vec2(1.3,4.6)+vec2(t*.34,t)+breeze);
 float wave=mix(breeze,swell,middle*.72);
 wave=mix(wave,noise(uv*vec2(5.4,16.3)-vec2(t,t*.7)),fine*.32);
 vec2 slope=vec2(sin(uv.y*9.+swell*5.+t*2.)*.028*middle,(wave-.5)*(.04+.19*middle));
 vec3 Nw=normalize(vec3(slope.x,1.,slope.y));
 vec3 V=normalize(eye-p);
 float glancing=pow(1.-clamp(dot(Nw,V),0.,1.),3.);
 vec3 lake=mix(WATER_DAY,WATER_DUSK,dusk);
 float spark=pow(max(0.,dot(V,reflect(-sun,Nw))),106.);
 if(mirrorSize.x>0.){
  vec2 offset=slope*vec2(.13,.26)*(.23+.77*middle);
  vec3 reflected=texture2D(mirrorMap,clamp(gl_FragCoord.xy/mirrorSize+offset,.001,.999)).rgb;
  lake=mix(lake,reflected,.32+.51*glancing);
 }
 float sweep=sin(uv.y*18.+wave*8.-t*2.+uv.x*1.33);
 float streak=smoothstep(.84,1.,sweep)*smoothstep(.56,.8,wave)*fine;
 lake+=vec3(.64,.87,.83)*(.16*(wave-.5)+.08*(breeze-.5)+.17*streak);
 lake+=vec3(1.,.82,.49)*spark*(.38+.43*middle);
 // Expanding capillary rings break up the near reflection.
 if(fine>0.){
  vec2 cell=floor(uv*.78);
  float phase=fract(time*.58+hash(cell));
  float ring=length(fract(uv*.78)-.5)-phase*.43;
  lake+=vec3(.11,.16,.15)*(1.-smoothstep(.0,.017,abs(ring)))*fine*(1.-phase)*step(.81,hash(cell+5.));
 }
// RAFT_WAKE
 lake=mix(lake,haze,.53*smoothstep(95.,600.,dist));
 gl_FragColor=vec4(lake,1.);return;
