// Top-down granite stones and regulation marking layers.
(function (sprites) {
  sprites.curlingStone = function (g, x, y, radius, color) {
    g.save();
    g.translate(x, y);
    g.scale(radius / 16, radius / 16);
    function disc(y, radius, fill) {
      g.fillStyle = fill;
      g.beginPath();
      g.arc(0, y, radius, 0, Math.PI * 2);
      g.fill();
    }
    const granite = g.createLinearGradient(-15, -9, 12, 9);
    granite.addColorStop(0, '#e2eef1');
    granite.addColorStop(.35, '#8da6b1');
    granite.addColorStop(1, '#435374');
    disc(3, 16, '#14284468');
    disc(1, 16, '#203046');
    disc(-1, 15.5, granite);
    disc(-2, 12, '#34435d');
    disc(-3, 10.5, color);
    g.lineCap = 'round';
    g.strokeStyle = '#18213699';
    g.lineWidth = 6;
    g.beginPath();g.moveTo(-6, 1);g.lineTo(7, 1);g.stroke();
    g.strokeStyle = color;
    g.beginPath();g.moveTo(-6, 0);g.lineTo(-6, -5);g.lineTo(7, -5);g.stroke();
    g.lineWidth = 1.8;
    g.strokeStyle = '#ffffffce';
    g.beginPath();g.moveTo(-6, -6);g.lineTo(7, -6);g.stroke();
    g.restore();
  };

  sprites.curlingSheet = function (g, width, height, house, inset) {
    g.save();
    const ice = g.createLinearGradient(inset, 0, width - inset, 0);
    ice.addColorStop(0, '#aacadd');
    ice.addColorStop(.12, '#e0f1f7');
    ice.addColorStop(.52, '#f9fcff');
    ice.addColorStop(.88, '#e0f1f7');
    ice.addColorStop(1, '#aacadd');
    g.fillStyle = ice;
    g.fillRect(inset, 0, width - inset * 2, height);
    for (const [size, color] of [[1,'#1769ae'],[.75,'#fff'],[.49,'#d84250'],[.21,'#fff']]) {
      g.fillStyle = color;
      g.beginPath();g.arc(house.x, house.y, size * house.r, 0, Math.PI * 2);g.fill();
    }
    g.fillStyle = '#2a455d65';
    g.fillRect(house.x - .75, 0, 1.5, height);
    g.fillRect(inset, house.y - .75, width - inset * 2, 1.5);
    g.fillStyle = '#df5164ba';
    g.fillRect(inset, house.y + house.r + 36, width - inset * 2, 5);
    for (let y = 15; y < height; y += 16) {
      const length = y % 80 === 15 ? 13 : 7;
      g.fillStyle = '#426c8d83';
      g.fillRect(inset, y, length, 2);
      g.fillRect(width - inset - length, y, length, 2);
    }
    g.restore();
  };
})(window.GameUI.equipment = {});
