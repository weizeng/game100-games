// Coordinates are centered on the swimmer's collision circle.
(function (ui) {
  const kit = ui.equipment || (ui.equipment = {});
  kit.diver = function(ctx,x,y,r,swimming){
    ctx.save();ctx.translate(x,y);ctx.scale(r/14,r/14);
    const kick=swimming?Math.sin(performance.now()*.015)*2:0;
    const oval=(x,y,w,h,col)=>{
      ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,7);ctx.fill();
    };
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      ctx.strokeStyle='#092644';ctx.lineWidth=4;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(4,3);ctx.lineTo(10,5);ctx.lineTo(12,2);ctx.stroke();
      oval(12,2,2.5,2.5,'#ffaf30');
      ctx.fillStyle='#ffd54f';ctx.beginPath();ctx.moveTo(1,9);
      ctx.lineTo(6,9);ctx.lineTo(9,15+side*kick);ctx.lineTo(2,14+side*kick);ctx.fill();
      ctx.restore();
    }
    oval(0,6,7,6,'#092644');ctx.fillStyle='#ff982d';ctx.fillRect(-5,5,10,4);
    oval(0,-4,11,10.5,'#071c35');
    ctx.strokeStyle='#ffad32';ctx.lineWidth=2.6;ctx.beginPath();
    ctx.moveTo(5,3);ctx.quadraticCurveTo(13,3,12,-6);ctx.lineTo(12,-15);ctx.stroke();
    oval(0,-4,10,7,'#fff7c5');oval(0,-4,8.5,5.5,'#32bacd');
    oval(-3,-4,1.4,2.5,'#12243d');oval(3,-4,1.4,2.5,'#12243d');
    oval(-5,-7,2,1,'white');oval(0,2,4,3,'#142448');oval(0,2,2,1.6,'#95dae8');
    oval(13,-19,1.6,1.6,'#b0f2ff');oval(9,-23,1,1,'#d1f4ff');
    ctx.restore();
  };
})(window.GameUI);
