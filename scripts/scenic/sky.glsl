 // A thin high cloud deck over slower banks of cumulus, backlit at sunset.
 vec2 a=ray.xz/max(.045,h+.018)*vec2(1.17,1.85)+vec2(time*.009,time*.003);
 mat2 turn=mat2(.8,.6,-.6,.8);
 float broad=noise(a),fold=noise(turn*a*2.15+broad*.57);
 float drift=noise(a*4.7+fold)+.51*noise(turn*a*10.7)+.24*noise(a*23.3);
 float vapor=.49*broad+.26*fold+.144*drift;
 float cloud=smoothstep(.425,.64,vapor)*smoothstep(.018,.19,h);
 float r=length(ray-sun);
 float beam=exp(-r*2.7);
 vec3 blush=mix(vec3(1.,.928,.786),vec3(1.,.51,.265),dusk);
 vec3 rim=mix(vec3(1.,.993,.95),vec3(1.,.73,.48),dusk);
 vec3 shade=mix(vec3(.72,.82,.89),vec3(.48,.265,.4),dusk);
 vec3 bank=mix(rim,shade,smoothstep(.49,.76,vapor+.047*drift-.14*beam));
 sky=mix(sky,bank,cloud*(.87-.21*dusk));
 sky=mix(sky,blush,beam*.39+.19*dusk*exp(-abs(ray.y)*6.));
 sky+=vec3(1.,.67,.285)*(.43*exp(-r*8.)+.29*exp(-r*17.));
 sky=mix(sky,vec3(1.,1.,.872),1.-smoothstep(.041,.045,r));
 sky=mix(sky,haze*.83,smoothstep(.0,.29,-ray.y));
