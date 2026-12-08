(function () {
  'use strict';

  const script = document.currentScript;
  const image = new Image();
  const animated = new Set([
    'fire', 'hut', 'workshop', 'forge', 'windmill', 'watermill',
    'machineworks', 'steamplant', 'tram', 'factory'
  ]);
  const eras = ['village', 'medieval', 'industrial'];
  const regions = ['temperate', 'arid', 'tropical', 'cold'];
  const textures = new Map();
  let sprites;

  function textureLevel(sprite, level) {
    const [x, y, width, height] = sprite;
    const id = `${x}:${y}:${width}:${height}`;
    let levels = textures.get(id);
    if (!levels) {
      levels = [];
      textures.set(id, levels);
    }
    while (levels.length <= level) {
      const previous = levels.at(-1);
      const canvas = document.createElement('canvas');
      canvas.width = previous ? Math.ceil(previous.width / 2) : width;
      canvas.height = previous ? Math.ceil(previous.height / 2) : height;
      const c = canvas.getContext('2d');
      if (previous) {
        // Average neighboring texels before shrinking. Pad odd dimensions with
        // transparency so every level keeps the same scale and origin.
        let input = previous;
        if (previous.width % 2 || previous.height % 2) {
          input = document.createElement('canvas');
          input.width = canvas.width * 2;
          input.height = canvas.height * 2;
          input.getContext('2d').drawImage(previous, 0, 0);
        }
        c.drawImage(input, 0, 0, canvas.width, canvas.height);
      } else {
        c.drawImage(image, x, y, width, height, 0, 0, width, height);
      }
      levels.push(canvas);
    }
    return levels[level];
  }

  function key(building, land, era) {
    if (building.civicHall) return 'civicHall';
    if (animated.has(building.type)) return null;
    const variant = building.type === 'farm' ? land.groundRegion : land.region;
    return [building.type, era, regions.includes(variant) ? variant : 'temperate'].join(':');
  }

  window.CivilBuildingAtlas = {
    key, eras, regions,
    get ready() { return Boolean(sprites && image.complete && image.naturalWidth); },
    draw(context, building, land, era) {
      const id = key(building, land, era);
      const sprite = id && this.ready && sprites[id];
      if (!sprite) return false;
      const [, , width, height, offsetX, offsetY] = sprite;
      const transform = context.getTransform();
      const scale = Math.min(Math.hypot(transform.a, transform.b), Math.hypot(transform.c, transform.d));
      if (scale >= 1) {
        const [x, y] = sprite;
        context.drawImage(image, x, y, width, height, offsetX, offsetY, width, height);
        return true;
      }
      const maxLevel = Math.max(0, Math.floor(Math.log2(Math.min(width, height))) - 1);
      const level = Math.min(maxLevel, Math.max(0, Math.floor(-Math.log2(scale) + .8)));
      const source = textureLevel(sprite, level), step = 2 ** level;
      context.save();
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(source, offsetX, offsetY, source.width * step, source.height * step);
      context.restore();
      return true;
    },
    register(entries) { sprites = entries; textures.clear(); }
  };
  image.src = new URL('buildings.png?v=2', script.src).href;
})();
