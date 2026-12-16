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
  const replacements = new Map();
  let sprites, density = 1;

  function textureLevel(sprite, level) {
    const [x, y, width, height] = sprite;
    const sx = x * density, sy = y * density, sw = width * density, sh = height * density;
    const id = `${sx}:${sy}:${sw}:${sh}`;
    let levels = textures.get(id);
    if (!levels) {
      levels = [];
      textures.set(id, levels);
    }
    while (levels.length <= level) {
      const previous = levels.at(-1);
      const canvas = document.createElement('canvas');
      canvas.width = previous ? Math.ceil(previous.width / 2) : sw;
      canvas.height = previous ? Math.ceil(previous.height / 2) : sh;
      const c = canvas.getContext('2d');
      if (previous) {
        // Level 1 on 4x pixel-art sprites extracts exact 2x art-pixels losslessly;
        // deeper levels average neighboring texels before shrinking.
        let input = previous;
        if (previous.width % 2 || previous.height % 2) {
          input = document.createElement('canvas');
          input.width = canvas.width * 2;
          input.height = canvas.height * 2;
          input.getContext('2d').drawImage(previous, 0, 0);
        }
        c.imageSmoothingEnabled = levels.length > 1 || density < 4;
        c.imageSmoothingQuality = 'high';
        c.drawImage(input, 0, 0, canvas.width, canvas.height);
      } else {
        c.imageSmoothingEnabled = false;
        c.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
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
    artType(type) { return type === 'forge' ? 'toolworks' : type === 'toolworks' ? 'forge' : type; },
    key, eras, regions,
    get ready() { return Boolean(sprites && image.complete && image.naturalWidth); },
    draw(context, building, land, era) {
      const replacement = replacements.get(building.type);
      if (replacement?.complete && replacement.naturalWidth) {
        const [x, y, width, height] = replacement.bounds;
        context.save();
        context.imageSmoothingEnabled = false;
        context.drawImage(replacement, x, y, width, height);
        context.restore();
        return true;
      }
      const id = key(building, land, era);
      const sprite = id && this.ready && sprites[id];
      if (!sprite) return false;
      const [x, y, width, height, offsetX, offsetY] = sprite;
      const transform = context.getTransform();
      const scale = Math.min(Math.hypot(transform.a, transform.b), Math.hypot(transform.c, transform.d));
      const artDensity = density >= 4 ? density / 2 : density;
      if (scale >= artDensity * 0.85) {
        context.save();
        context.imageSmoothingEnabled = false;
        context.drawImage(image, x * density, y * density, width * density, height * density, offsetX, offsetY, width, height);
        context.restore();
        return true;
      }
      const sw = width * density, sh = height * density;
      const maxLevel = Math.max(0, Math.floor(Math.log2(Math.min(sw, sh))) - 1);
      const minLevel = density >= 4 ? 1 : 0;
      const level = Math.min(maxLevel, Math.max(minLevel, Math.floor(Math.log2(density / Math.max(scale, 0.01)) - 0.45)));
      const source = textureLevel(sprite, level), step = 2 ** level;
      context.save();
      const crisp = level === minLevel && scale >= artDensity * 0.55;
      context.imageSmoothingEnabled = !crisp;
      context.imageSmoothingQuality = 'high';
      context.drawImage(source, offsetX, offsetY, source.width * step / density, source.height * step / density);
      context.restore();
      return true;
    },
    drawLinearSegment(context, type, length) {
      const sprite=this.ready&&sprites[`${type}:village:temperate`];
      if(!sprite)return false;
      const [x,y]=sprite;
      // Sample wall posts and channel surfaces from the original atlas.
      const crop={
        wall:[30,67,13,20,-18,20],
        palisade:[20,49,10,21,-19,21],
        aqueduct:[40,7,25,11,-4,8],
        sewer:[21,8,23,10,-4,8]
      }[type];
      if(!crop)return false;
      const [left,top,width,height,offset,depth]=crop;
      const tiles=Math.max(1,Math.round(length/16)),step=length/tiles;
      context.save();
      context.imageSmoothingEnabled=false;
      for(let tile=0;tile<tiles;tile++){
        context.drawImage(image,(x+left)*density,(y+top)*density,width*density,height*density,tile*step,offset,step+.15,depth);
      }
      context.restore();
      return true;
    },
    get density() { return density; },
    register(entries, scale = 1) { sprites = entries; density = scale; textures.clear(); },
    registerReplacement(type, source, bounds) {
      const replacement = new Image();
      replacement.bounds = bounds;
      replacement.onload = () => {
        const world = window.CivilApp?.world;
        if (world) { world.clearMapCache(); world.dirty = true; }
      };
      replacement.src = source;
      replacements.set(type, replacement);
    }
  };
  image.src = new URL('buildings.png?v=5', script.src).href;
})();
