 // Warm reflected light on walls, cool ambient light under the eaves.
 vec3 gaze=normalize(p-eye);
 float towards=max(0.,dot(gaze,sun));
 float backlight=towards*towards;
 backlight*=backlight;
 float luminance=dot(paint,vec3(.24,.64,.12));
 paint=mix(vec3(luminance),paint,1.095);
 paint=paint*(1.08-.08*paint)+vec3(.007,.014,.026)*(1.-luminance);
 paint+=vec3(1.,.56,.235)*backlight*backlight*(.029+.045*dusk);
 if(pass==0.||pass==1.){
  // Preserve the red silks and amber window lights against the dark wood.
  float glow=smoothstep(.75,.94,c.r)*(1.-smoothstep(.49,.75,c.b));
  paint+=glow*dusk*vec3(.28,.129,.035);
  float bounce=clamp(1.-abs(p.y-.16)*.46,0.,1.);
  paint*=1.-.115*bounce*(1.-luminance);
 }
