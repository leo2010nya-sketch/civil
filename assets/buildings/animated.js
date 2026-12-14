(function () {
  'use strict';

  const image = new Image();
  image.src = new URL('animated.png?v=6', document.currentScript.src).href;
  // Tile order matches the reference sheet. Coordinates are in source pixels.
  const sprites = {
    fire:         { index: 0, anchor: [70, 69], scale: .32, smoke: [72, 18], glow: [72, 40, 19] },
    hut:          { index: 1, anchor: [86, 128], scale: .29, smoke: [114, 7] },
    workshop:     { index: 2, anchor: [88, 124], scale: .32, smoke: [132, 8] },
    forge:        { index: 3, anchor: [87, 134], scale: .39, smoke: [127, 7], glow: [50, 120, 24] },
    windmill:     { index: 4, anchor: [91, 145], scale: .39, motion: 'sails' },
    watermill:    { index: 5, anchor: [87, 132], scale: .41, wheel: [118, 94, 14, 26], glow: [43, 114, 13] },
    machineworks: { index: 6, anchor: [86, 149], scale: .43, smoke: [121, 9], wheel: [131, 124, 17, 22] },
    steamplant:   { index: 7, anchor: [88, 145], scale: .45, smoke: [120, 9], wheel: [144, 125, 13, 17] },
    tram:         { index: 8, anchor: [87, 144], scale: .44, motion: 'tram' },
    factory:      { index: 9, anchor: [90, 146], scale: .47, smoke: [140, 8] }
  };
  const tile = 192;
  const density = 2;
  const srcTile = tile * density;
  const textures = new Map();
  function layer(c, x, y, dx=0, dy=0, smoothOverride=null) {
    const key = x + ':' + y;
    if (!textures.has(key)) {
      const full = document.createElement('canvas');
      full.width = full.height = srcTile;
      const fctx = full.getContext('2d');
      fctx.imageSmoothingEnabled = false;
      fctx.drawImage(image, x * density, y * density, srcTile, srcTile, 0, 0, srcTile, srcTile);
      const art = document.createElement('canvas');
      art.width = art.height = tile;
      const actx = art.getContext('2d');
      actx.imageSmoothingEnabled = false;
      actx.drawImage(full, 0, 0, tile, tile);
      const small = document.createElement('canvas');
      small.width = small.height = tile / 2;
      const sctx = small.getContext('2d');
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = 'high';
      sctx.drawImage(art, 0, 0, tile / 2, tile / 2);
      textures.set(key, [full, art, small]);
    }
    const [full, art, small] = textures.get(key);
    const transform = c.getTransform();
    const tScale = Math.hypot(transform.a, transform.b);
    const source = tScale >= .80 ? full : tScale >= .21 ? art : small;
    const smooth = smoothOverride !== null ? smoothOverride : (tScale < .52);
    c.save();
    c.imageSmoothingEnabled = smooth;
    c.imageSmoothingQuality = 'high';
    c.drawImage(source, dx, dy, tile, tile);
    c.restore();
  }

  function draw(c, building, time, active, smoke) {
    const sprite = sprites[building.type];
    if (!sprite || building.civicHall || !image.complete || !image.naturalWidth) return false;
    const { index, anchor, scale, motion, wheel, glow } = sprite;
    const phase = active ? time + (building.x || 0) * 19 : 0;
    c.save();
    c.scale(scale, scale);
    c.translate(-anchor[0], -anchor[1]);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    layer(c, index % 5 * tile, Math.floor(index / 5) * tile);
    if (motion === 'sails') {
      c.save();
      c.translate(90, 68);
      c.rotate(phase * .00042);
      layer(c, 0, 384, -90, -68, true);
      c.restore();
    } else if (motion === 'tram') {
      const travel = Math.sin(phase * .0007) * 14;
      layer(c, 192, 384, travel, -travel * .45);
    }
    if (wheel) {
      const [x, y, rx, ry] = wheel;
      c.save();
      c.translate(x, y);
      c.scale(rx, ry);
      c.fillStyle = '#554834';
      c.beginPath();
      c.arc(0, 0, .77, 0, Math.PI * 2);
      c.fill();
      c.rotate(phase * .0011);
      c.strokeStyle = '#9e8767';
      c.lineWidth = .12;
      for (let spoke = 0; spoke < 8; spoke++) {
        c.rotate(Math.PI / 4);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(.83, 0);
        c.stroke();
      }
      c.fillStyle = '#b49c76';
      c.fillRect(-.15, -.15, .3, .3);
      c.restore();
    }
    if (active && glow) {
      const [x, y, radius] = glow;
      const light = c.createRadialGradient(x, y, 1, x, y, radius);
      const intensity = .08 + .072 * (1 + Math.sin(phase * .017));
      light.addColorStop(0, building.type === 'watermill' ? `rgba(172,224,233,${intensity})` : `rgba(240,185,93,${intensity})`);
      light.addColorStop(1, 'transparent');
      c.fillStyle = light;
      c.fillRect(x-radius, y-radius, radius*2, radius*2);
      if (building.type === 'fire') {
        c.fillStyle = '#dfb16f';
        for (let i = 0; i < 4; i++) {
          const lift = (phase / 35 + i * 10) % 36;
          c.fillRect(x + Math.sin(i * 9 + lift * .16) * 9, y - lift, 2, 2);
        }
      }
    }
    c.restore();
    if (active && sprite.smoke) {
      const [x, y] = sprite.smoke;
      smoke((x-anchor[0])*scale, (y-anchor[1])*scale, time, building.x || 0);
    }
    return true;
  }

  window.CivilAnimatedBuildings = {
    has: type => Object.hasOwn(sprites, type),
    draw
  };
})();
