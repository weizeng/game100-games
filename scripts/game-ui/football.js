// Football equipment shared by the overhead pitch and penalty camera.
(function (sprites) {
  sprites.football = function (g, x, y, radius, angle) {
    g.save();
    g.translate(x, y);
    g.scale(radius / 16, radius / 16);
    g.fillStyle = '#082a37a0';
    g.beginPath();
    g.ellipse(1, 12, 15, 6, 0, 0, Math.PI * 2);
    g.fill();
    const leather = g.createRadialGradient(-6, -8, 1, 0, 0, 16);
    leather.addColorStop(0, '#ffffff');
    leather.addColorStop(.72, '#f3f6ed');
    leather.addColorStop(1, '#96acbf');
    g.fillStyle = leather;
    g.beginPath();
    g.arc(0, 0, 16, 0, Math.PI * 2);
    g.fill();
    g.clip();
    g.rotate(angle);
    g.fillStyle = '#14243c';
    g.strokeStyle = '#5d6a75';
    g.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      g.rotate(Math.PI * .4);
      g.beginPath();
      g.moveTo(0, -6);
      g.lineTo(0, -12);
      g.stroke();
      g.beginPath();
      g.moveTo(0, -12);
      g.lineTo(5, -15);
      g.lineTo(3, -19);
      g.lineTo(-5, -15);
      g.fill();
    }
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4;
      g.lineTo(6 * Math.sin(a), -6 * Math.cos(a));
    }
    g.fill();
    g.restore();
  };

  sprites.footballer = function (g, x, y, size, keeper, tilt) {
    g.save();
    g.translate(x, y);
    g.scale(size / 20, size / 20);
    g.fillStyle = '#0b243460';
    g.beginPath();
    g.ellipse(1, 17, 15, 4, 0, 0, Math.PI * 2);
    g.fill();
    g.rotate(tilt);
    function part(x, y, w, h, color) {
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(x, y, w, h, Math.min(w, h) * .38);
      g.fill();
    }
    const kit = keeper ? '#ffbf2f' : '#ed384e';
    for (const d of [-1, 1]) {
      g.save();
      g.scale(d, 1);
      part(2, 7, 6, 11, '#e9f4ff');
      part(2, 15, 9, 5, '#14233b');
      part(6, -6, keeper ? 16 : 8, 7, kit);
      part(keeper ? 19 : 11, -8, 7, 9, keeper ? '#e0f6ff' : '#f5bb88');
      g.restore();
    }
    part(-9, 5, 18, 7, '#152642');
    part(-9, -8, 18, 15, kit);
    part(-2, -5, 4, 10, keeper ? '#17263b' : '#fff');
    part(-9, -19, 18, 15, '#ffc490');
    part(-10, -22, 20, 8, '#412332');
    part(-10, -17, 4, 6, '#412332');
    for (const dx of [-5, 3]) part(dx, -12, 2.5, 3.5, '#261d27');
    g.restore();
  };

  sprites.goalNet = function (g, x, y, w, h) {
    g.save();
    g.translate(x, y);
    g.fillStyle = '#0c344b8a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c8f3f682';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 1; i < 18; i++) {
      g.moveTo(w * i / 18, 0);
      g.lineTo(w * i / 18, h);
    }
    for (let i = 1; i < 9; i++) {
      g.moveTo(0, h * i / 9);
      g.lineTo(w, h * i / 9);
    }
    g.stroke();
    g.lineWidth = 4;
    g.strokeStyle = '#fff';
    g.strokeRect(0, 0, w, h);
    g.restore();
  };
})(window.GameUI.equipment = {});
