(function () {
  'use strict';

  const specialtyRoofs = {
    seedbank:'#868741',relief:'#a46244',forestry:'#426140',sawmill:'#855539',brickkiln:'#8e4736',survey:'#4e6c76',
    scriptorium:'#56677a',observatory:'#384861',apprentice:'#9c6942',patent:'#4d6860',hostel:'#974735'
  };
  const SIZE = 4096;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const fade = (zoom, start, end) => smooth(clamp((zoom - start) / (end - start), 0, 1));
  const objectOpacity = zoom => fade(zoom, .36, .48);
  const makeCanvas = (width, height) => { const c = document.createElement('canvas'); c.width = width; c.height = height; return c; };
  const blendColor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  // Separable box blur for whole-image fields. It only runs when the map is
  // generated, and it is what gives each biome a wide blended border.
  function blurField(src, size, radius, Out) {
    const tmp = new Float32Array(src.length);
    const out = new Out(src.length);
    const inv = 1 / (radius * 2 + 1);
    for (let y = 0; y < size; y++) {
      const row = y * size;
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += src[row + clamp(k, 0, size - 1)];
      for (let x = 0; x < size; x++) {
        tmp[row + x] = sum * inv;
        sum -= src[row + clamp(x - radius, 0, size - 1)];
        sum += src[row + clamp(x + radius + 1, 0, size - 1)];
      }
    }
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += tmp[clamp(k, 0, size - 1) * size + x];
      for (let y = 0; y < size; y++) {
        out[y * size + x] = sum * inv;
        sum -= tmp[clamp(y - radius, 0, size - 1) * size + x];
        sum += tmp[clamp(y + radius + 1, 0, size - 1) * size + x];
      }
    }
    return out;
  }
  const clearingRadii = {farm:35,estate:68,quarry:30,factory:44,hospital:38,power:45,research:46,palisade:40,watchtower:17,wall:55,windmill:28,watermill:32,warehouse:32,townhouse:25,apartment:34,clinic:26,academy:32,machineworks:38,publicschool:37,railstation:45,steamplant:40,shrine:18,temple:37,plaza:32,theater:37,printing:29,museum:43,manor:44,castle:55,guildhall:34,inn:29,harbor:46,fair:40,aqueduct:52,sewer:33,tram:48,taxoffice:33,brickhouse:27,barracks:38,bank:39,mint:30,exchange:38,postoffice:27,claypit:27,ironmine:34,coalmine:34,toolworks:29,weaving:27,apothecary:28,storehouse:26,expo:64};

  function hash(x, y, seed) {
    let h = Math.imul((x | 0) ^ seed, 374761393) + Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function noise(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
    return mix(mix(hash(ix, iy, seed), hash(ix + 1, iy, seed), fx), mix(hash(ix, iy + 1, seed), hash(ix + 1, iy + 1, seed), fx), fy);
  }
  function fbm(x, y, seed) {
    return noise(x, y, seed) * .56 + noise(x * 2.07, y * 2.07, seed + 31) * .28 + noise(x * 4.11, y * 4.11, seed + 83) * .16;
  }
  function riverX(y, seed) {
    const d = y - 2048, amplitude = 66 + (seed % 83), slope = ((seed % 31) - 15) * .006;
    const meander = (noise(0, y / 740, seed + 982) - noise(0, 2048 / 740, seed + 982)) * 250;
    return 1920 + Math.sin(d / 310) * amplitude + Math.sin(d / 115) * 21 + d * slope + meander;
  }

  function makeGeography(seed) {
    const north = hash(1, 1, seed + 910) > .5 ? -1 : 1;
    const side = hash(2, 2, seed + 911) > .5 ? -1 : 1;
    const joinY = 2048 + north * (570 + hash(3, 3, seed + 912) * 220);
    const joinX = riverX(joinY, seed), length = 580 + hash(4, 4, seed + 913) * 390;
    const slope = .3 + hash(5, 5, seed + 914) * .32;
    const sourceX = joinX + side * length, sourceY = joinY + north * length * slope;
    const angle = hash(6, 6, seed + 915) * TAU, distance = 780 + hash(7, 7, seed + 916) * 320;
    return {
      joinX, joinY, length, side, north, slope,
      lakes: [
        { x: sourceX, y: sourceY, rx: 62 + hash(8, 8, seed + 917) * 58, ry: 46 + hash(9, 9, seed + 918) * 45 },
        { x: 2048 + Math.cos(angle) * distance, y: 2048 + Math.sin(angle) * distance, rx: 48 + hash(10, 10, seed + 919) * 65, ry: 35 + hash(11, 11, seed + 920) * 58 }
      ]
    };
  }

  class CivilWorld {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      // Paint the world on a small raster. Map labels use the display canvas.
      this.sceneCanvas = makeCanvas(1, 1);
      this.sceneCtx = this.sceneCanvas.getContext('2d', { alpha: false });
      this.pixelRatio = .5;
      this.callbacks = callbacks || {};
      this.state = null;
      this.seed = null;
      this.geography = makeGeography(40721);
      this._view = { x: 2048, y: 2048, zoom: 1.62 };
      this.target = { ...this._view };
      this.layer = 'natural';
      this.mode = null;
      this.buildType = null;
      this.buildSize = 1;
      this.pointer = null;
      this.selected = null;
      this.width = 1;
      this.height = 1;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.terrain = null;
      this.trees = [];
      this.rocks = [];
      this.reeds = [];
      this.fogCanvas = makeCanvas(1, 1);
      this.cacheEnabled = true;
      this.mapCache = { terrain: null, surface: null, objects: null, fogKey: null };
      // Bound extra object-layer memory; terrain and surface each use one viewport.
      this.cachePixelLimit = 8 * 1024 * 1024;
      this.cacheStats = { terrainBuilds: 0, surfaceBuilds: 0, objectBuilds: 0, fogBuilds: 0, hits: 0 };
      this.lastNotice = '';
      this.lastPaint = 0;
      this.dirty = true;
      this.handlers = [];
      this.setupPointer();
      this.resize();
      this.observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.resize()) : null;
      if (this.observer) this.observer.observe(canvas);
    }

    get view() {
      const z = this._view.zoom;
      return { ...this._view, level: z < .42 ? 'world' : z < .95 ? 'region' : 'village' };
    }

    setState(state) {
      if (this.state !== state) { this.clearMapCache(); this.groundwork = null; }
      this.state = state;
      if (!state) return;
      const seed = Number.isFinite(Number(state.seed)) ? Number(state.seed) : 40721;
      if (this.seed !== seed || this.geographyVersion !== (state.geographyVersion||1)) {
        this.geographyVersion=state.geographyVersion||1;
        this.seed = seed;
        this.geography = makeGeography(seed);
        this.generate();
        const home = state.settlements && state.settlements[0];
        this._view.x = this.target.x = home ? home.x : 2048;
        this._view.y = this.target.y = home ? home.y : 2048;
        this._view.zoom = this.target.zoom = 1.62;
      }
      this.dirty = true;
    }

    clearMapCache() {
      if (!this.mapCache) return;
      for (const layer of [this.mapCache.terrain, this.mapCache.surface, ...(this.mapCache.objects?.runs || [])]) {
        if (layer?.canvas) { layer.canvas.width = 1; layer.canvas.height = 1; }
      }
      this.mapCache = { terrain: null, surface: null, objects: null, fogKey: null };
      this.foreignBuildingKey = null;
    }

    cacheInfo() {
      const layers = [this.mapCache.terrain, this.mapCache.surface, ...(this.mapCache.objects?.runs || [])];
      return { ...this.cacheStats, pixels: layers.reduce((sum, layer) => sum + (layer?.canvas ? layer.canvas.width * layer.canvas.height : 0), 0), objectPixels: this.mapCache.objects?.pixels || 0, objectPixelLimit: this.cachePixelLimit };
    }

    // A viewport layer uses exactly the scene's pixel grid. Cropping never
    // changes the raster scale, so cached and live objects keep the same edges.
    makeMapLayer(c, paint, bounds) {
      const w = this.sceneCanvas.width, h = this.sceneCanvas.height;
      const left = bounds ? clamp(Math.floor(bounds.left), 0, w) : 0;
      const top = bounds ? clamp(Math.floor(bounds.top), 0, h) : 0;
      const right = bounds ? clamp(Math.ceil(bounds.right), 0, w) : w;
      const bottom = bounds ? clamp(Math.ceil(bounds.bottom), 0, h) : h;
      if (right <= left || bottom <= top) return null;
      const canvas = makeCanvas(right - left, bottom - top), context = canvas.getContext('2d');
      const m = c.getTransform();
      context.setTransform(m.a, m.b, m.c, m.d, m.e - left, m.f - top);
      context.imageSmoothingEnabled = c.imageSmoothingEnabled;
      paint(context);
      return { canvas, left, top };
    }

    compositeMapLayer(c, layer) {
      if (!layer) return;
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(layer.canvas, layer.left, layer.top); c.restore();
    }

    mapKeys() {
      const s = this.state;
      const view = `${this.width}:${this.height}:${this.sceneCanvas.width}:${this.sceneCanvas.height}:${this._view.x}:${this._view.y}:${this._view.zoom}`;
      const settlements = (s.settlements || []).map(p => `${p.id}:${p.x}:${p.y}`).join('|');
      const buildings = (s.buildings || []).map(b => `${b.id}:${b.type}:${b.x}:${b.y}:${b.size}:${b.status}:${b.settlementId}:${b.flipX?1:0}:${Math.round((b.waterAngle||0)*100)}`).join('|');
      const explored = (s.explored || []).map(p => `${p.x}:${p.y}:${p.radius}`).join('|');
      const nations = this.nationCities().map(n => `${n.nationId}:${n.id}:${(n.assets||[]).map(b=>b.id+b.status).join(',')}:${n.x}:${n.y}:${n.population >= 1000}:${Math.min(8,Math.max(0,Math.floor(Math.log2(Math.max(1,n.population/1000)))))}`).join('|');
      const forest = Object.keys(s.forest?.removed || {}).filter(id => s.forest.removed[id]).join('|');
      const ground = `${this.seed}:${view}:${settlements}`;
      const objects = `${ground}:${window.CivilBuildingAtlas?.ready}:${this.currentEra}:${buildings}:${explored}:${nations}:${forest}`;
      return { ground, surface: `${ground}:${this.currentEra}:${buildings}:${forest}`, objects, fog: `${this.seed}:${view}:${explored}` };
    }

    sample(x, y) {
      return window.CivilTerrain.sample(x,y,this.seed ?? 40721,this.geographyVersion||1);
    }

    // Original per-biome ground colours. Returns [r, g, b, category]; the
    // category marks biome borders so only those get a blended band.
    groundColor(p, wx, wy) {
      const grassPatch = (fbm(wx / 83, wy / 83, this.seed + 600) - .48) * 35;
      let red, green, blue, kind;
      if(p.region==='arid'&&!p.water){red=170+p.n*36;green=143+p.n*32;blue=86+p.n*22;kind=1;}
      else if(p.region==='tropical'&&!p.water){red=40+p.n*34;green=104+p.n*46;blue=54+p.n*28;kind=2;}
      else if(p.landform==='basin'&&!p.water){red=88+p.n*36;green=128+p.n*52;blue=70+p.n*26;kind=3;}
      else if(p.landform==='hill'&&!p.water){const contour=Math.sin((p.ridge-.5)*125)*5;red=104+p.n*34+contour;green=120+p.n*40+contour;blue=74+p.n*24;kind=4;}
      else if(p.region==='cold'&&!p.water){red=128+p.n*40;green=146+p.n*38;blue=140+p.n*40;kind=5;}
      else if (p.water) {
        const ripple = noise(wx / 65, wy / 65, this.seed + 33);
        red = 40 + ripple * 16; green = 98 + ripple * 24; blue = 128 + ripple * 26; kind = 6;
      } else if (p.shore) {
        red = 196 + p.n * 28; green = 178 + p.n * 26; blue = 128 + p.n * 20; kind = 7;
      } else if (p.mountain) {
        const shade = (p.ridge - .69) * 205;
        red = 128 + shade; green = 142 + shade; blue = 132 + shade; kind = 8;
        // Snow highlight cap on highest ridges
        if (p.ridge > .92) { const snowBlend = (p.ridge - .92) / .08; red = clamp(red + snowBlend * 60, 0, 255); green = clamp(green + snowBlend * 55, 0, 255); blue = clamp(blue + snowBlend * 55, 0, 255); }
      } else {
        const rolling = noise(wx / 155, wy / 155, this.seed + 8);
        red = 78 + p.n * 50 + rolling * 13;
        green = 110 + p.n * 58 + rolling * 14;
        blue = 58 + p.n * 30 + rolling * 7;
        red += grassPatch * .65; green += grassPatch; blue += grassPatch * .35;
        const dry = noise(wx / 48, wy / 48, this.seed + 411);
        // Increased dry patch contrast
        if (dry > .66) { red += (dry - .66) * 90; green += (dry - .66) * 36; blue -= (dry - .66) * 22; }
        kind = 9;
        if (p.forest) {
          // Forest ambient occlusion: darken forest floor
          red -= 14; green -= 16; blue -= 8;
          // Dappled light variation
          const dapple = noise(wx / 22, wy / 22, this.seed + 777);
          if (dapple > .72) { red += 18; green += 22; blue += 10; }
          kind = 10;
        }
      }
      return [red, green, blue, kind];
    }

    generate() {
      const step = window.CivilTerrain.pixelSize, res = SIZE / step, total = res * res;
      this.terrain = makeCanvas(res, res);
      const c = this.terrain.getContext('2d');
      const img = c.createImageData(res, res);
      const red = new Float32Array(total), green = new Float32Array(total), blue = new Float32Array(total);
      const kind = new Uint8Array(total), height = new Float32Array(total);
      for (let y = 0; y < res; y++) {
        for (let x = 0; x < res; x++) {
          const wx = x * step, wy = y * step;
          const p = this.sample(wx, wy);
          const i = y * res + x;
          const rgb = this.groundColor(p, wx, wy);
          red[i] = rgb[0]; green[i] = rgb[1]; blue[i] = rgb[2]; kind[i] = rgb[3];
          // Relief follows the continuous ridge value, so ground rises from
          // flat plain through gentle hills into steep mountains without a
          // step at any biome border. Below the hill band it is perfectly flat.
          if (!p.water) {
            // hill starts at ridge ~0.5 (gentle swell), peak ramps up steeply
            // above 0.68 (true mountain). The two bands overlap naturally.
            const hill = smooth(clamp((p.ridge - .54) / .18, 0, 1));
            const peak = smooth(clamp((p.ridge - .68) / .22, 0, 1));
            const crag = (noise(wx / 44, wy / 44, this.seed + 650) - .5) * peak;
            height[i] = hill * .18 + peak * 3.8 + crag * 1.4;
          }
        }
      }
      // Pixels next to a different biome form the border; they alone are blended.
      const edge = new Float32Array(total), r = 2;
      for (let y = 0; y < res; y++) {
        for (let x = 0; x < res; x++) {
          const i = y * res + x, k = kind[i];
          let mixed = 0;
          for (let dy = -r; dy <= r && !mixed; dy++) {
            const yy = clamp(y + dy, 0, res - 1) * res;
            for (let dx = -r; dx <= r; dx++) if (kind[yy + clamp(x + dx, 0, res - 1)] !== k) { mixed = 1; break; }
          }
          edge[i] = mixed;
        }
      }
      const blend = blurField(edge, res, 2, Float32Array);
      const br = blurField(red, res, 3, Float32Array);
      const bg = blurField(green, res, 3, Float32Array);
      const bb = blurField(blue, res, 3, Float32Array);
      const bh = blurField(height, res, 2, Float32Array);
      for (let y = 0; y < res; y++) {
        for (let x = 0; x < res; x++) {
          const i = y * res + x, o = i * 4;
          const t = edge[i] ? Math.max(blend[i], .55) : blend[i] * .5;
          let shade = 1;
          if (bh[i] > 0) {
            const xl = x > 0 ? i - 1 : i, xr = x < res - 1 ? i + 1 : i;
            const yu = y > 0 ? i - res : i, yd = y < res - 1 ? i + res : i;
            // Light from the upper left, matching the building shadows. A soft
            // curve instead of a hard clamp keeps steep faces from banding.
            const slope = (bh[xr] - bh[xl] + bh[yd] - bh[yu]) * 5;
            shade = 1 + Math.tanh(slope) * .34;
          }
          const grain = (hash(x, y, this.seed + 191) - .5) * 7;
          img.data[o] = mix(red[i], br[i], t) * shade + grain;
          img.data[o + 1] = mix(green[i], bg[i], t) * shade + grain;
          img.data[o + 2] = mix(blue[i], bb[i], t) * shade + grain;
          img.data[o + 3] = 255;
        }
      }
      c.putImageData(img, 0, 0);
      this.trees = []; this.rocks = []; this.reeds = [];
      for (let gy = 0; gy < SIZE; gy += 23) {
        for (let gx = 0; gx < SIZE; gx += 23) {
          const h = hash(gx, gy, this.seed + 22);
          const x = gx + hash(gx, gy, this.seed + 23) * 22;
          const y = gy + hash(gx, gy, this.seed + 24) * 22;
          const p = this.sample(x, y);
          const clearing = Math.hypot((x - 2048) * .94, y - 2048);
          if (!p.water && !p.shore && clearing > 112 && h > (p.region==='arid'?.992:p.forest ? .25 : .93)) this.trees.push({ id:`${gx}:${gy}`, x, y, size: 9 + hash(gx, gy, this.seed + 25) * 10, kind:p.region==='tropical'?'palm':p.region==='arid'?'dry':h > .74 ? 'pine' : 'leaf', shade: hash(gx, gy, this.seed + 26) });
          else if (!p.water && (p.mountain ? h > .45 : h > .982) && clearing > 90) this.rocks.push({ x, y, size: 4 + h * 4, shade: hash(gx, gy, this.seed + 21) });
          else if (p.shore && h > .5) this.reeds.push({ x, y, size: 5 + h * 4 });
        }
      }
    }

    resize() {
      const box = this.canvas.getBoundingClientRect();
      this.width = Math.max(1, box.width);
      this.height = Math.max(1, box.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(this.width * this.dpr), h = Math.round(this.height * this.dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w; this.canvas.height = h;
      }
      // One extra raster pixel on each side covers fractional presentation.
      const sw = Math.max(1, Math.ceil(this.width * this.pixelRatio)) + 2;
      const sh = Math.max(1, Math.ceil(this.height * this.pixelRatio)) + 2;
      if (this.sceneCanvas.width !== sw || this.sceneCanvas.height !== sh) {
        this.clearMapCache();
        this.sceneCanvas.width = sw; this.sceneCanvas.height = sh;
        this.fogCanvas.width = sw; this.fogCanvas.height = sh;
      }
      this.dirty = true;
    }

    mapOrigin() {
      const { x, y, zoom } = this._view;
      const ratio = this.pixelRatio;
      return {
        x: (this.width / 2 - x * zoom) * ratio,
        y: (this.height / 2 - y * zoom) * ratio,
      };
    }

    screenToWorld(clientX, clientY) {
      const r = this.canvas.getBoundingClientRect(), origin = this.mapOrigin(), z = this._view.zoom;
      return {
        x: ((clientX - r.left) * this.pixelRatio - origin.x) / (z * this.pixelRatio),
        y: ((clientY - r.top) * this.pixelRatio - origin.y) / (z * this.pixelRatio),
      };
    }

    worldToScene(x, y) {
      const origin = this.mapOrigin(), scale = this._view.zoom * this.pixelRatio;
      return { x: x * scale + origin.x, y: y * scale + origin.y };
    }

    worldToScreen(x, y) {
      const p = this.worldToScene(x, y);
      return { x: p.x / this.pixelRatio, y: p.y / this.pixelRatio };
    }

    setZoom(zoom, anchor) {
      const next = clamp(zoom, .15, 3.5);
      if (next === this.target.zoom) return;
      if (anchor && typeof anchor.x === 'number') {
        const factor = this._view.zoom / next;
        this.target.x = anchor.x + (this._view.x - anchor.x) * factor;
        this.target.y = anchor.y + (this._view.y - anchor.y) * factor;
      }
      this.target.zoom = next; this.dirty = true;
    }
    zoomBy(factor) { this.setZoom(this.target.zoom * factor); }
    setLayer(layer) { this.layer = layer || 'natural'; this.dirty = true; }
    centerOn(x, y) { this.target.x = x ?? this.state.settlements?.[0]?.x ?? 2048; this.target.y = y ?? this.state.settlements?.[0]?.y ?? 2048; this.dirty = true; }
    setMode(mode, type, size = 1) { this.mode = mode; this.buildType = type; this.buildSize = clamp(Number(size) || 1, 1, 3); this.canvas.style.cursor = ['build','planning'].includes(mode) ? 'crosshair' : 'grab'; this.dirty = true; }
    setPlanPreview(buildings, count=0, valid=true, anchor=null) {
      this.planPreview={buildings,count,valid,anchor};
      this.dirty=true;
    }
    isExplored(x, y) { return !!(this.state && this.state.explored && this.state.explored.some(p => Math.hypot(p.x - x, p.y - y) < p.radius * .90)); }

    showGroundwork({x, y}) {
      this.groundwork = {x, y, start: performance.now()};
      this.dirty = true;
    }

    drawGroundwork(c, time) {
      const {x, y, start} = this.groundwork;
      const t = Math.max(0, (time - start) / 460);
      if (t >= 1) { this.groundwork = null; return; }
      c.save();
      c.translate(x, y + 4);
      c.globalAlpha = .85 * (1 - t * t);
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        const dx = side * (5 + (13 + i) * t + (i % 3) * 3);
        const dy = (i % 3) * 2 - (7 + i) * t * (2 - t);
        c.fillStyle = i % 3 ? '#e5bd82' : '#fff0c2';
        c.fillRect(Math.round(dx), Math.round(dy), 3 - t, 2);
      }
      c.restore();
    }

    render(time) {
      if (!this.state || !this.terrain) return;
      const distance = Math.abs(this._view.x - this.target.x) + Math.abs(this._view.y - this.target.y) + Math.abs(this._view.zoom - this.target.zoom) * 500;
      const moving = distance > .15;
      if (!this.dirty && distance === 0 && time - this.lastPaint < 70) return;
      this.lastPaint = time;
      const previousZoom = this._view.zoom, nextZoom = moving ? mix(previousZoom, this.target.zoom, .22) : this.target.zoom;
      for (const axis of ['x', 'y']) {
        // Interpolate screen-space translation to hold a wheel zoom's anchor.
        this._view[axis] = moving ? mix(this._view[axis] * previousZoom, this.target[axis] * this.target.zoom, .22) / nextZoom : this.target[axis];
      }
      this._view.zoom = nextZoom;
      this.currentEra = this.visualEra();
      const c = this.sceneCtx, z = this._view.zoom;
      const ratio = this.pixelRatio;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = '#0d2a3f'; c.fillRect(0, 0, this.sceneCanvas.width, this.sceneCanvas.height);
      const origin = this.mapOrigin(), scale = z * this.pixelRatio;
      // Rasterize at an integer origin, then restore the fractional offset
      // when presenting the complete scene. The camera never snaps on screen.
      const rasterX = Math.round(origin.x) + 1, rasterY = Math.round(origin.y) + 1;
      c.save(); c.setTransform(scale, 0, 0, scale, rasterX, rasterY);
      c.imageSmoothingEnabled = true;
      const view = { left: this._view.x - this.width / z / 2 - 50, right: this._view.x + this.width / z / 2 + 50, top: this._view.y - this.height / z / 2 - 60, bottom: this._view.y + this.height / z / 2 + 60 };
      const cached = this.cacheEnabled && !moving, keys = cached ? this.mapKeys() : null;
      if (cached) {
        if (this.mapCache.terrain?.key !== keys.ground) {
          this.releaseLayer(this.mapCache.terrain);
          const water = [];
          this.mapCache.terrain = { ...this.makeMapLayer(c, ctx => {
            ctx.drawImage(this.terrain, 0, 0, SIZE, SIZE);
            this.drawGroundDetail(ctx, view, water);
          }), key: keys.ground, water };
          this.cacheStats.terrainBuilds++;
        } else this.cacheStats.hits++;
        this.compositeMapLayer(c, this.mapCache.terrain);
        this.drawWater(c, this.mapCache.terrain.water, time);
      } else {
        c.drawImage(this.terrain, 0, 0, SIZE, SIZE);
        const water = []; this.drawGroundDetail(c, view, water); this.drawWater(c, water, time);
      }
      this.drawNations(c, time);
      this.drawNationalBorders(c);
      if (cached) {
        if (this.mapCache.surface?.key !== keys.surface) {
          this.releaseLayer(this.mapCache.surface);
          this.mapCache.surface = { ...this.makeMapLayer(c, ctx => this.drawSurface(ctx, view)), key: keys.surface };
          this.cacheStats.surfaceBuilds++;
        } else this.cacheStats.hits++;
        this.compositeMapLayer(c, this.mapCache.surface);
      } else this.drawSurface(c, view);
      const detail = objectOpacity(z);
      if (detail < 1) {
        c.save(); c.globalAlpha = 1 - detail;
        this.drawCitySymbols(c);
        c.restore();
      }
      if (detail > 0) {
        if (cached) {
          if (this.mapCache.objects?.key !== keys.objects) this.buildObjectCache(c, view, keys.objects, time);
          else this.cacheStats.hits++;
          for (const run of this.mapCache.objects.runs) {
            if (run.canvas) this.compositeMapLayer(c, run);
            else for (const o of run.objects) this.drawMapObject(c, o, time);
          }
        } else for (const o of this.visibleObjects(view)) this.drawMapObject(c, o, time);
      }
      const people = fade(z, .76, .88);
      if (people > 0) {
        c.save(); c.globalAlpha = people;
        this.drawPeople(c, time);
        c.restore();
      }
      if (this.layer !== 'natural') this.drawDataLayer(c);
      if (this.groundwork) this.drawGroundwork(c, time);
      this.drawSelection(c);
      this.drawNationFlags(c);
      this.drawWarFronts(c);
      this.drawPoliticalState(c);
      for(const h of this.state.hostiles||[]){c.save();c.translate(h.x,h.y);const scale=Math.max(1,.6/z);c.scale(scale,scale);c.strokeStyle='#bd9566';c.lineWidth=2;c.beginPath();c.moveTo(0,8);c.lineTo(0,-23);c.stroke();c.fillStyle='#a85443';c.beginPath();c.moveTo(1,-23);c.quadraticCurveTo(18,-27,16,-11);c.lineTo(1,-14);c.fill();c.fillStyle='#927455';c.fillRect(-12,2,10,7);c.fillRect(5,4,9,8);c.restore();}
      if (this.mode === 'build') {
        if (this.pointer) this.drawPreview(c, view);
        else this.drawExistingFootprints(c, view, []);
      }
      if (this.mode?.startsWith('planning')) this.drawPlanPreview(c, view);
      c.restore();
      c.setTransform(ratio, 0, 0, ratio, rasterX - origin.x, rasterY - origin.y);
      this.drawFog(c, cached ? keys.fog : null, rasterX, rasterY);
      const vignette = c.createRadialGradient(this.width / 2, this.height / 2, this.height * .22, this.width / 2, this.height / 2, Math.max(this.width, this.height) * .68);
      vignette.addColorStop(0, '#06101100'); vignette.addColorStop(1, '#06101255');
      c.fillStyle = vignette; c.fillRect(0, 0, this.width, this.height);
      const display = this.ctx;
      display.setTransform(this.canvas.width / this.width, 0, 0, this.canvas.height / this.height, 0, 0);
      // Filter the low-resolution scene consistently, including the last frame
      // of a zoom, so high-contrast edges do not jump between display pixels.
      display.imageSmoothingEnabled = true;
      display.drawImage(this.sceneCanvas, (origin.x - rasterX) / ratio, (origin.y - rasterY) / ratio,
        this.sceneCanvas.width / ratio, this.sceneCanvas.height / ratio);
      this.drawSettlementLabels(display);
      this.drawExpeditions(display);
      const key = `${this.view.level}:${Math.round(z * 10)}:${Math.round(this._view.x / 100)}:${Math.round(this._view.y / 100)}`;
      if (key !== this.lastNotice) {
        this.lastNotice = key;
        if (this.callbacks.onViewChange) this.callbacks.onViewChange({ ...this.view, label: this.view.level === 'village' ? '聚落视野' : this.view.level === 'region' ? '地区视野' : '已知世界', scale: Math.round(120 / z) });
      }
      this.dirty = false;
    }

    releaseLayer(layer) {
      if (layer?.canvas) { layer.canvas.width = 1; layer.canvas.height = 1; }
    }

    drawSurface(c, view) {
      this.drawRoads(c);
    }

    visibleObjects(view) {
      const objects = [], buildings = [...(this.state.buildings || []), ...this.nationBuildings()], clearing = new Map();
      for (const b of buildings) if (b.status !== 'failed') {
        const key = `${Math.floor(b.x / 128)}:${Math.floor(b.y / 128)}`;
        if (!clearing.has(key)) clearing.set(key, []);
        const field=['farm','estate','horsefarm'].includes(b.type) ? window.CivilEngine.buildingBounds(b) : null;
        clearing.get(key).push({ ...b, field, clearRadius: (b.segment ? 13 : clearingRadii[b.type] || 23) * Math.sqrt(b.size || 1) });
      }
      const occupied = tree => {
        const gx = Math.floor(tree.x / 128), gy = Math.floor(tree.y / 128);
        for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++)
          if (clearing.get(`${x}:${y}`)?.some(b => {
            const f=b.field,pad=tree.size||8;
            if(f && tree.x>=f.left-pad && tree.x<=f.right+pad && tree.y>=f.top-pad && tree.y<=f.bottom+pad)return true;
            return Math.hypot(b.x-tree.x,b.y-tree.y)<b.clearRadius;
          })) return true;
        return false;
      };
      for (const t of this.trees) if (!this.state.forest?.removed[t.id] && this.inView(t, view) && !occupied(t)) objects.push({ ...t, objectType: 'tree' });
      for (const r of this.rocks) if (this.inView(r, view) && !occupied(r)) objects.push({ ...r, objectType: 'rock' });
      for (const r of this.reeds) if (this.inView(r, view)) objects.push({ ...r, objectType: 'reed' });
      // Keep live references: construction progress changes without rebuilding static runs.
      for (const b of buildings) if (this.inView(b, view)) objects.push({ x: b.x, y: b.y, source: b, objectType: 'building' });
      return objects.sort((a, b) => a.y - b.y);
    }

    dynamicObject(o) {
      if (o.objectType !== 'building') return false;
      const b = o.source;
      return b.type==='expo' || b.status !== 'complete' || window.CivilAnimatedBuildings?.has(window.CivilBuildingAtlas?.artType(b.type) ?? b.type);
    }

    drawMapObject(c, o, time) {
      const opacity = objectOpacity(this._view.zoom);
      if (opacity < 1) { c.save(); c.globalAlpha *= opacity; }
      if (o.objectType === 'tree') this.drawTree(c, o);
      else if (o.objectType === 'rock') this.drawRock(c, o);
      else if (o.objectType === 'reed') this.drawReed(c, o);
      else this.drawBuilding(c, o.source, time);
      if (opacity < 1) c.restore();
    }

    buildObjectCache(c, view, key, time) {
      for (const run of this.mapCache.objects?.runs || []) this.releaseLayer(run);
      const runs = []; let pending = [], pixels = 0;
      const flush = () => {
        if (!pending.length) return;
        const m = c.getTransform(), bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        for (const o of pending) {
          const pad = o.objectType === 'building' ? 120 * Math.sqrt(o.source.size || 1) : 2 * o.size + 8;
          bounds.left = Math.min(bounds.left, (o.x - pad) * m.a + m.e);
          bounds.right = Math.max(bounds.right, (o.x + pad) * m.a + m.e);
          bounds.top = Math.min(bounds.top, (o.y - pad) * m.d + m.f);
          bounds.bottom = Math.max(bounds.bottom, (o.y + pad) * m.d + m.f);
        }
        const area = Math.max(0, Math.min(this.sceneCanvas.width, Math.ceil(bounds.right)) - Math.max(0, Math.floor(bounds.left)))
          * Math.max(0, Math.min(this.sceneCanvas.height, Math.ceil(bounds.bottom)) - Math.max(0, Math.floor(bounds.top)));
        const layer = pixels + area <= this.cachePixelLimit ? this.makeMapLayer(c, ctx => {
          for (const o of pending) this.drawMapObject(ctx, o, time);
        }, bounds) : null;
        if (layer) { runs.push(layer); pixels += area; }
        else runs.push({ objects: pending });
        pending = [];
      };
      for (const o of this.visibleObjects(view)) {
        if (this.dynamicObject(o)) { flush(); runs.push({ objects: [o] }); }
        else pending.push(o);
      }
      flush(); this.mapCache.objects = { key, runs, pixels }; this.cacheStats.objectBuilds++;
    }

    inView(o, v) { return o.x > v.left && o.x < v.right && o.y > v.top && o.y < v.bottom; }

    visualEra() {
      if (!this.state) return 'village';
      if (this.state.industrialized || this.state.era === 'industrial' || this.state.era === 'modern') return 'industrial';
      if (this.state.era === 'medieval' || this.state.startEra === 'medieval' || (this.state.settlements || []).some(s => s.population >= 1000)) return 'medieval';
      return 'village';
    }

    nationCities() {
      return (this.state.neighbors||[]).flatMap(n=>n.cities?.length?n.cities.map((c,i)=>({...n,...c,id:c.id,nationId:n.id,capital:i===0,nationName:n.name})): [{...n,nationId:n.id,capital:true,nationName:n.name}]);
    }

    nationBuildings() {
      const nations = this.nationCities().map(n => n.assets ? {
        ...n, assets:n.assets.filter(b => this.isExplored(b.x,b.y))
      } : n).filter(n => n.assets ? n.assets.length : this.isExplored(n.x,n.y));
      const key = `${this.seed}:${this.currentEra}:${nations.map(n => `${n.nationId}:${n.id}:${n.assetVersion||0}:${(n.assets||[]).map(b=>b.id+b.status).join(',')}:${n.x}:${n.y}:${n.population >= 1000}:${Math.min(8,Math.max(0,Math.floor(Math.log2(Math.max(1,n.population/1000)))))}`).join('|')}`;
      if (this.foreignBuildingKey === key) return this.foreignBuildings;
      this.foreignBuildingKey = key;
      this.foreignBuildings = [];
      for (const n of nations) {
        if(n.assets?.length){this.foreignBuildings.push(...n.assets.map(b=>({...b,nationId:n.nationId})));continue;}
        const developed = this.currentEra !== 'village' || n.population >= 1000;
        const hall = { x:n.x, y:n.y, type:developed?'castle':'council', size:1.5, status:'complete', nationId:n.nationId };
        const buildings = window.CivilEngine.buildingTerrain(this.state,hall).ok ? [hall] : [];
        for (let i = 0; i < 28 + 4 * Math.min(8,Math.max(0,Math.floor(Math.log2(Math.max(1,n.population/1000))))); i++) {
          const angle = i * 2.399963 + hash(i, 9, this.seed) * .18;
          const radius = 38 + Math.sqrt(i) * 19;
          const x = n.x + Math.cos(angle) * radius, y = n.y + Math.sin(angle) * radius * .8;
          const asset = { x, y, type:i===2?'market':i===5?'granary':i===8?'workshop':i>23?'farm':developed?'townhouse':'hut', size:i>23?1:1.25, status:'complete', nationId:n.nationId };
          if (buildings.some(b => Math.hypot(b.x-x, b.y-y) < 25) || !window.CivilEngine.buildingTerrain(this.state,asset).ok) continue;
          buildings.push(asset);
        }
        this.foreignBuildings.push(...buildings);
      }
      return this.foreignBuildings;
    }

    nationColor(n) { return /^#[0-9a-f]{6}$/i.test(n.color || '') ? n.color : '#ba9773'; }

    drawNations(c, time) {
      const home = this.state.settlements?.[0], z = this._view.zoom;
      if (!home) return;
      c.save();
      for (const n of this.nationCities()) {
        if (!this.isExplored(n.x, n.y)) continue;
        const color = this.nationColor(n), radius = n.radius || 230;
        const points = Array.from({length:32}, (_,i) => {
          const a = i * TAU / 32, r = radius * (.94 + noise(Math.cos(a)*2+6,Math.sin(a)*2+6,this.seed+n.x) * .13);
          return {x:n.x+Math.cos(a)*r,y:n.y+Math.sin(a)*r};
        });
        c.beginPath();
        for(let i=0;i<points.length;i++){
          const p=points[i],next=points[(i+1)%points.length],mid={x:(p.x+next.x)/2,y:(p.y+next.y)/2};
          if(!i)c.moveTo(mid.x,mid.y);else c.quadraticCurveTo(p.x,p.y,mid.x,mid.y);
        }
        c.closePath();c.fillStyle=color+'0c';c.fill();
        c.strokeStyle=color+(n.tension>60?'a8':'68');c.lineWidth=1.15/z;c.setLineDash([8/z,6/z]);c.stroke();c.setLineDash([]);
        if(n.capital&&n.tradeOpen&&!n.embargo&&n.tension<65&&n.relation>=15&&!(this.state.warfare?.wars||[]).some(w=>w.nationId===n.nationId)){
          const dx=n.x-home.x,dy=n.y-home.y,bend=Math.min(100,Math.hypot(dx,dy)*.1);
          const path=()=>{c.beginPath();c.moveTo(home.x,home.y);c.bezierCurveTo(home.x+dx*.35-dy*.08,home.y+dy*.35+bend,home.x+dx*.72+dy*.04,home.y+dy*.72-bend*.3,n.x,n.y);};
          c.strokeStyle='#554f372f';c.lineWidth=6;path();c.stroke();
          c.strokeStyle=color+'89';c.lineWidth=1.35/z;c.setLineDash([3/z,7/z]);c.lineDashOffset=-time*.008;path();c.stroke();c.setLineDash([]);c.lineDashOffset=0;
        }
        c.fillStyle='#bba67720';c.beginPath();c.ellipse(n.x,n.y,135,104,-.12,0,TAU);c.fill();
        const detail = objectOpacity(z);
        if (detail < 1) {
          c.globalAlpha = 1 - detail;
          this.drawCitySymbol(c,n,color);
        }
        if (detail > 0) {
          c.globalAlpha = detail;
          c.strokeStyle='#af9a6a49';c.lineWidth=4;c.lineCap='round';
          for(let i=0;i<4;i++){const a=i*TAU/4+.3;c.beginPath();c.moveTo(n.x,n.y);c.quadraticCurveTo(n.x+Math.cos(a+.1)*55,n.y+Math.sin(a+.1)*45,n.x+Math.cos(a)*105,n.y+Math.sin(a)*80);c.stroke();}
        }
        c.globalAlpha = 1;
      }
      c.restore();
    }

    drawNationalBorders(c) {
      const z=this._view.zoom;c.save();
      for(const city of this.state.settlements||[]){
        const radius=city.territoryRadius||city.radius||420;
        c.beginPath();c.ellipse(city.x,city.y,radius,radius*.84,0,0,TAU);c.strokeStyle='rgba(236,232,197,.78)';c.lineWidth=1.7/z;c.setLineDash([]);c.stroke();
      }
      for(const n of this.nationCities()){
        if(!n.capital||!this.isExplored(n.x,n.y))continue;
        const radius=n.radius||230,points=Array.from({length:48},(_,i)=>{const a=i*TAU/48,r=radius*(.94+noise(Math.cos(a)*2+6,Math.sin(a)*2+6,this.seed+n.x)*.13);return{x:n.x+Math.cos(a)*r,y:n.y+Math.sin(a)*r};});
        c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();
        c.strokeStyle='rgba(235,240,218,.72)';c.lineWidth=1.7/z;c.setLineDash([]);c.stroke();
      }
      c.restore();
    }

    drawNationFlags(c) {
      const z=this._view.zoom;
      c.save();
      for(const n of this.nationCities()){
        if(!this.isExplored(n.x,n.y))continue;
        c.save();c.translate(n.x+22,n.y-12);c.scale(Math.max(1,.48/z),Math.max(1,.48/z));
        c.strokeStyle='#c2b18b';c.lineWidth=1.8;c.beginPath();c.moveTo(0,9);c.lineTo(0,-32);c.stroke();
        c.fillStyle=this.nationColor(n);c.beginPath();c.moveTo(1,-32);c.bezierCurveTo(10,-36,18,-28,24,-31);c.lineTo(22,-17);c.bezierCurveTo(13,-14,7,-23,1,-19);c.closePath();c.fill();
        c.fillStyle='#e1d7b5';c.fillRect(7,-28,3,5);c.restore();
      }
      c.restore();
    }

    drawPoliticalState(c){
      const z=this._view.zoom;c.save();
      for(const city of this.state.settlements||[]){const r=this.state.unrest?.regions?.[city.id];if(!r?.strike&&!r?.revolt&&!city.integrationUntil)continue;
        if(r?.strike||r?.revolt){c.save();c.translate(city.x-26,city.y-28);c.scale(1/z,1/z);c.fillStyle=r.revolt?'#c17d61':'#d2b973';c.beginPath();c.arc(0,0,10,0,TAU);c.fill();c.fillStyle='#263127';c.font='bold 14px serif';c.textAlign='center';c.fillText('!',0,5);c.restore();}
        if(city.integrationUntil>this.state.elapsed){c.strokeStyle='#c8b27a66';c.lineWidth=1.2/z;c.setLineDash([6/z,8/z]);c.beginPath();c.ellipse(city.x,city.y,city.territoryRadius||350,(city.territoryRadius||350)*.85,0,0,TAU);c.stroke();c.setLineDash([]);}
      }
      for(const war of this.state.warfare?.wars||[]){for(const [goal,ours] of [[war.goal,true],[war.enemyGoal,false]]){if(goal?.type!=='territory')continue;const city=ours?(this.state.neighbors.find(n=>n.id===war.nationId)?.cities||[]).find(c=>c.id===goal.cityId):this.state.settlements.find(c=>c.id===goal.cityId);if(!city||!this.isExplored(city.x,city.y))continue;
        c.save();c.translate(city.x,city.y);c.scale(1/z,1/z);c.strokeStyle=ours?'#d0bd83':'#c17d61';c.lineWidth=2;c.setLineDash([7,6]);c.beginPath();c.arc(0,0,35,0,TAU);c.stroke();c.setLineDash([]);c.fillStyle=ours?'#e0cfa4':'#e0a68a';c.font='11px sans-serif';c.textAlign='center';c.fillText(ours?'领土目标':'对方领土目标',0,-44);c.restore();
      }}c.restore();
    }

    drawWarFronts(c) {
      const homes=this.state.settlements||[],z=this._view.zoom;
      if(!homes.length)return;
      for(const war of this.state.warfare?.wars||[]){
        const nation=(this.state.neighbors||[]).find(n=>n.id===war.nationId);
        if(!nation)continue;
        const home=homes.reduce((a,b)=>Math.hypot(a.x-nation.x,a.y-nation.y)<Math.hypot(b.x-nation.x,b.y-nation.y)?a:b);
        const x=mix(home.x,nation.x,.55),y=mix(home.y,nation.y,.55);
        if(!this.isExplored(x,y))continue;
        c.save();c.translate(x,y);c.scale(Math.max(1,.55/z),Math.max(1,.55/z));
        c.fillStyle='#342b27d9';c.beginPath();c.ellipse(0,0,20,17,0,0,TAU);c.fill();
        c.strokeStyle='#d2b798';c.lineWidth=2.5;c.lineCap='round';c.beginPath();c.moveTo(-9,10);c.lineTo(9,-11);c.moveTo(9,10);c.lineTo(-9,-11);c.stroke();
        c.strokeStyle='#a96450';c.lineWidth=3;c.beginPath();c.moveTo(-11,5);c.lineTo(-4,11);c.moveTo(11,5);c.lineTo(4,11);c.stroke();
        c.fillStyle='#c4c2a6';c.beginPath();c.moveTo(6,-11);c.lineTo(11,-14);c.lineTo(10,-8);c.moveTo(-6,-11);c.lineTo(-11,-14);c.lineTo(-10,-8);c.fill();c.restore();
      }
    }

    expeditionPoint(e) {
      const progress=clamp(Number(e.progress)||0,0,100)/100;
      return {x:mix(e.fromX,e.x,progress),y:mix(e.fromY,e.y,progress),progress};
    }

    drawExpeditions(c) {
      c.save();c.textAlign='center';c.lineCap='round';
      for(const e of this.state.expeditions||[]){
        const from=this.worldToScreen(e.fromX,e.fromY),to=this.worldToScreen(e.x,e.y),party=this.expeditionPoint(e),p=this.worldToScreen(party.x,party.y);
        c.strokeStyle='#b8b68d70';c.lineWidth=1;c.setLineDash([2,7]);c.beginPath();c.moveTo(from.x,from.y);c.lineTo(to.x,to.y);c.stroke();c.setLineDash([]);
        c.strokeStyle='#c0bd9280';c.beginPath();c.arc(to.x,to.y,8,0,TAU);c.stroke();
        c.fillStyle='#1a2b25df';c.beginPath();c.arc(p.x,p.y,11,0,TAU);c.fill();
        c.strokeStyle='#d6c9a0';c.lineWidth=1.5;c.beginPath();c.moveTo(p.x,p.y+4);c.lineTo(p.x,p.y-5);c.lineTo(p.x+5,p.y-2);c.lineTo(p.x,p.y);c.stroke();
        c.strokeStyle='#d6c9a0a0';c.lineWidth=1;c.beginPath();c.arc(p.x,p.y,13,-Math.PI/2,-Math.PI/2+TAU*party.progress);c.stroke();
        c.fillStyle='#d5cfb2';c.font='11px sans-serif';c.shadowColor='#06130f';c.shadowBlur=4;c.fillText(`${Math.round(party.progress*100)}%`,p.x,p.y+26);c.shadowBlur=0;
      }
      c.restore();
    }

    drawGroundDetail(c, view, water) {
      const z = this._view.zoom;
      c.save();
      const fine = fade(z, .9, 1.1);
      for (const [step, opacity] of [[48, fade(z, .55, .68) * (1 - fine)], [27, fine]]) {
        if (opacity === 0) continue;
        c.globalAlpha = opacity;
        for (let y = Math.floor(view.top / step) * step; y < view.bottom; y += step) {
          for (let x = Math.floor(view.left / step) * step; x < view.right; x += step) {
            const s = this.sample(x, y), h = hash(x, y, this.seed);
            if (s.water) {
              if (h < .5) water.push({ x, y, opacity });
            } else if (s.region === 'arid') {
              // Long wind ripples, warm in the trough and pale on the crest.
              if (h > .28) {
                c.strokeStyle = '#e2cc9160'; c.lineWidth = 1.3;
                c.beginPath(); c.moveTo(x - 12, y + 4);
                c.quadraticCurveTo(x + 4, y - 6, x + 24, y + 3); c.stroke();
                c.strokeStyle = '#a98d5c33'; c.lineWidth = 1;
                c.beginPath(); c.moveTo(x - 10, y + 7);
                c.quadraticCurveTo(x + 4, y - 2, x + 22, y + 6); c.stroke();
              }
              if (h > .972) { c.fillStyle = '#7b7748'; c.fillRect(x, y - 7, 2, 9); c.fillStyle = '#cbbd8a'; c.fillRect(x, y - 7, 1, 3); }
            } else if (s.landform === 'hill') {
              // Contour ribbons echo the terraced faces on the buildings.
              c.strokeStyle = '#cbc48a2e'; c.lineWidth = 1;
              c.beginPath(); c.ellipse(x, y, 20 + h * 12, 7 + h * 5, -.2, Math.PI, Math.PI * 2); c.stroke();
              c.strokeStyle = '#4c5a3d20'; c.lineWidth = 1;
              c.beginPath(); c.ellipse(x + 1, y + 2, 18 + h * 10, 6 + h * 4, -.2, Math.PI, Math.PI * 2); c.stroke();
            } else if (s.mountain) {
              // Short angular fractures read as crags instead of soft grey blobs.
              if (h > .34) {
                const a = -0.55 + h * 1.1, len = 7 + h * 9;
                c.strokeStyle = h > .68 ? '#d8d2c04a' : '#3f3a2d4a'; c.lineWidth = 1.15;
                c.beginPath(); c.moveTo(x - Math.cos(a) * len, y - Math.sin(a) * len * .6);
                c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * .6); c.stroke();
                c.strokeStyle = '#4a443340'; c.lineWidth = .9;
                c.beginPath(); c.moveTo(x + 2, y + 2);
                c.lineTo(x + 2 + Math.cos(a + .9) * len * .5, y + 2 + Math.sin(a + .9) * len * .35); c.stroke();
              }
            } else if (!s.mountain) {
              // Soft light pools and shade pockets carry the ground's texture;
              // the blades are only the last, lowest-contrast layer.
              if (h > .76) {
                const patch = c.createRadialGradient(x + 8, y + 6, 1, x + 8, y + 6, 17);
                patch.addColorStop(0, h > .93 ? '#c9bc7a1c' : '#22392a15'); patch.addColorStop(1, '#405c3000');
                c.fillStyle = patch; c.fillRect(x - 10, y - 12, 36, 36);
              }
              if (h > .58) {
                const dx = h * 12 + 2, dy = hash(x, y, this.seed + 3) * 12 + 2;
                c.strokeStyle = h > .8 ? '#c9cc8a3d' : '#31452f33'; c.lineWidth = .9;
                c.beginPath();
                c.moveTo(x + dx, y + dy); c.lineTo(x + dx - 1.3, y + dy - 3.4);
                c.moveTo(x + dx + .4, y + dy); c.lineTo(x + dx + 1.8, y + dy - 3.1);
                c.moveTo(x + dx + .2, y + dy); c.lineTo(x + dx + .6, y + dy - 4.2);
                c.stroke();
              }
            }
          }
        }
      }
      c.globalAlpha = objectOpacity(z);
      for (const home of this.state.settlements || []) if (c.globalAlpha > 0) {
        const dirt = c.createRadialGradient(home.x, home.y, 12, home.x, home.y, 111);
        dirt.addColorStop(0, '#b6a07324'); dirt.addColorStop(.6, '#ae996820'); dirt.addColorStop(1, '#aa976700');
        c.fillStyle = dirt; c.fillRect(home.x - 115, home.y - 115, 230, 230);
      }
      c.restore();
    }

    drawWater(c, points, time) {
      c.save(); c.strokeStyle = '#78c8e855'; c.lineWidth = .75 / this._view.zoom;
      for (const {x, y, opacity} of points) {
        c.globalAlpha = opacity;
        const shift = Math.sin(time * .0005 + y) * 3;
        c.beginPath(); c.moveTo(x - 4 + shift, y); c.quadraticCurveTo(x + shift, y - 1.4, x + 5 + shift, y); c.stroke();
      }
      // Specular glint highlights on bright water pixels
      c.fillStyle = '#e8f8ff66';
      for (const {x, y, opacity} of points) {
        const glint = Math.sin(time * .0007 + x * .08 + y * .11);
        if (glint > .82) { c.globalAlpha = opacity; c.fillRect(x + 2, y - 1, 2, 1); }
      }
      c.restore();
    }

    drawRoads(c) {
      const buildings = this.state.buildings || [];
      const settlements = this.state.settlements || [];
      c.save(); c.lineCap = 'round';
      for (let index = 0; index < buildings.length; index++) {
        const b = buildings[index];
        if (b.type === 'fire' || b.status === 'failed') continue;
        const home = settlements.find(s => s.id === b.settlementId) || settlements[0];
        if (!home || Math.hypot(b.x - home.x, b.y - home.y) > 520) continue;
        let from = home, distance = Math.hypot(b.x - home.x, b.y - home.y);
        for (let j = 0; j < index; j++) {
          const previous = buildings[j];
          if (previous.settlementId !== b.settlementId || previous.status === 'failed' || previous.type === 'farm') continue;
          const d = Math.hypot(b.x - previous.x, b.y - previous.y);
          if (d < distance) { from = previous; distance = d; }
        }
        const bend = Math.min(18, distance * .18), dx = b.x - from.x, dy = b.y - from.y;
        const offset = (hash(Math.round(b.x), Math.round(b.y), this.seed + 761) - .5) * bend * 2;
        const curve = () => { c.beginPath(); c.moveTo(from.x, from.y); c.bezierCurveTo(from.x + dx * .35 - dy / Math.max(1, distance) * offset, from.y + dy * .35 + dx / Math.max(1, distance) * offset, from.x + dx * .72 + dy / Math.max(1, distance) * offset * .4, from.y + dy * .72 - dx / Math.max(1, distance) * offset * .4, b.x, b.y); };
        c.strokeStyle = '#4a4b333e'; c.lineWidth = b.type === 'path' ? 9 : 5.4; curve(); c.stroke();
        c.strokeStyle = '#ad9e7055'; c.lineWidth = b.type === 'path' ? 5 : 2.6; curve(); c.stroke();
      }
      c.restore();
    }

    drawTree(c, o) {
      const s = o.size, n = o.shade;
      c.save(); c.translate(o.x, o.y);
      c.fillStyle = '#13201c4f'; c.beginPath(); c.ellipse(3, 3, s * .9, s * .46, -.35, 0, TAU); c.fill();
      c.fillStyle = '#554f38'; c.fillRect(-1.4, -s * .15, 2.8, s * .45);
      if(o.kind==='palm'){
        c.strokeStyle='#7c7350';c.lineWidth=2.5;c.beginPath();c.moveTo(0,4);c.quadraticCurveTo(-4,-s*.6,0,-s*1.4);c.stroke();
        for(let i=0;i<7;i++){const a=i*TAU/7;c.strokeStyle=i%2?'#4d8060':'#2a6649';c.lineWidth=3;c.beginPath();c.moveTo(0,-s*1.4);c.quadraticCurveTo(Math.cos(a)*s*.6,-s*1.4+Math.sin(a)*s*.5-4,Math.cos(a)*s,-s*1.4+Math.sin(a)*s*.6+5);c.stroke();}
      }else if(o.kind==='dry'){c.strokeStyle='#837d52';c.lineWidth=2;c.beginPath();c.moveTo(0,3);c.lineTo(0,-s);c.moveTo(0,-s*.5);c.lineTo(-s*.3,-s*.7);c.lineTo(-s*.3,-s);c.moveTo(0,-s*.4);c.lineTo(s*.3,-s*.5);c.lineTo(s*.3,-s*.8);c.stroke();}else if (o.kind === 'pine') {
        const greens = n > .55 ? ['#2a6e4a', '#4a8e55', '#72aa66'] : ['#235840', '#3a7248', '#5a8e5e'];
        // Overlapping irregular branch cushions form a broken spruce silhouette;
        // there are no repeated triangle symbols in the canopy.
        for (let i = 5; i >= 0; i--) {
          const y = -s * 1.5 + i * s * .24, wide = s * (.1 + i * .115);
          const sway = (hash(i, Math.round(o.x), this.seed) - .5) * s * .17;
          c.fillStyle = greens[0];
          c.beginPath(); c.moveTo(sway - wide, y + s * .23);
          c.quadraticCurveTo(sway - wide * 1.18, y + s * .1, sway - wide * .66, y + s * .04);
          c.quadraticCurveTo(sway - wide * .48, y - s * .14, sway + wide * .05, y - s * .12);
          c.quadraticCurveTo(sway + wide * .5, y - s * .13, sway + wide * .65, y + s * .02);
          c.quadraticCurveTo(sway + wide * 1.22, y + s * .05, sway + wide, y + s * .22);
          c.quadraticCurveTo(sway + wide * .53, y + s * .35, sway, y + s * .25);
          c.quadraticCurveTo(sway - wide * .5, y + s * .36, sway - wide, y + s * .23); c.fill();
          c.fillStyle = greens[1]; c.beginPath(); c.ellipse(sway - wide * .22, y + s * .06, Math.max(1, wide * .67), s * .15, -.25, 0, TAU); c.fill();
          c.fillStyle = greens[2] + 'a8'; c.beginPath(); c.ellipse(sway - wide * .36, y + s * .015, Math.max(.8, wide * .35), s * .075, -.3, 0, TAU); c.fill();
          // Top-right highlight pixel cluster (simulated sunlight from upper-right)
          c.fillStyle = '#c8e89088'; c.fillRect(sway + wide * .3, y - s * .08, Math.max(1, wide * .22), s * .07);
          c.fillStyle = '#e4f4b066'; c.fillRect(sway + wide * .18, y - s * .12, Math.max(1, wide * .12), s * .04);
          for (let j = 0; j < 3; j++) {
            const v = hash(i * 5 + j, Math.round(o.y), this.seed + 727);
            c.fillStyle = j % 2 ? '#8a98613d' : '#183f3266';
            c.fillRect(sway + (v - .55) * wide * 1.6, y + s * .12 + j * .7, 1.4, 1.1);
          }
        }
      } else {
        const greens = n > .65 ? ['#3f8a48', '#6aa251', '#8cb862'] : n > .25 ? ['#357040', '#4f8a4a', '#6fa258'] : ['#2a6440', '#3f7c48', '#5a9455'];
        c.fillStyle = greens[0]; c.beginPath(); c.ellipse(0, -s * .62, s * .79, s * .67, -.3, 0, TAU); c.fill();
        for (let i = 0; i < 7; i++) {
          const a = i * 2.399, radius = s * (.2 + (i % 3) * .12), x = Math.cos(a) * radius - s * .12, y = Math.sin(a) * radius * .7 - s * .75;
          c.fillStyle = greens[i < 3 ? 1 : 2] + (i < 3 ? 'ee' : 'c9'); c.beginPath(); c.ellipse(x, y, s * .38, s * .29, a * .2, 0, TAU); c.fill();
        }
        for (let i = 0; i < 8; i++) {
          const a = i * 2.399 + n, radius = s * (.1 + hash(i, Math.round(o.x), this.seed) * .55);
          c.fillStyle = i % 3 ? '#a1ac6b42' : '#1f422f55';
          c.fillRect(Math.cos(a) * radius - s * .2, Math.sin(a) * radius * .7 - s * .76, 1.6, 1.2);
        }
        // Top-right sun highlight on leaf canopy
        c.fillStyle = '#d4f09060'; c.beginPath(); c.ellipse(s * .28, -s * .95, s * .22, s * .16, .5, 0, TAU); c.fill();
        c.fillStyle = '#ecf8b040'; c.fillRect(s * .15, -s * 1.08, s * .12, s * .08);
      }
      c.restore();
    }

    drawRock(c, o) {
      c.save(); c.translate(o.x, o.y); const s = o.size;
      c.fillStyle = '#17271c4f'; c.beginPath(); c.ellipse(s * .3, s * .3, s * 1.1, s * .55, 0, 0, TAU); c.fill();
      c.fillStyle = o.shade > .5 ? '#8b9180' : '#747e6f'; c.beginPath(); c.moveTo(-s, s * .3); c.lineTo(-s * .75, -s * .45); c.lineTo(-s * .2, -s * .8); c.quadraticCurveTo(s * .8, -s, s, s * .1); c.lineTo(s * .6, s * .7); c.closePath(); c.fill();
      c.strokeStyle = '#b6b9a36a'; c.lineWidth = .9; c.beginPath(); c.moveTo(-s * .72, -s * .32); c.lineTo(-s * .2, -s * .68); c.lineTo(s * .55, -s * .54); c.stroke(); c.restore();
    }

    drawReed(c, o) {
      c.save(); c.strokeStyle = '#c8d47a99'; c.lineWidth = .9;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(o.x + i * 1.7, o.y); c.quadraticCurveTo(o.x + i * 1.9, o.y - o.size * .7, o.x + i * 1.6 - 1.5, o.y - o.size); c.stroke(); }
      c.restore();
    }

    drawRegionalBuilding(c,b,land,era){
      if(!['hut','townhouse','apartment','council','granary','school','warehouse','clinic','well'].includes(b.type)||!['arid','tropical','cold'].includes(land.region))return false;
      const big=!['hut','well'].includes(b.type),w=b.type==='apartment'?38:big?28:19,h=big?25:17;
      if(land.region==='arid'){
        c.fillStyle='#433b2855';c.beginPath();c.ellipse(4,8,w*.8,9,0,0,TAU);c.fill();
        c.fillStyle='#bba078';c.fillRect(-w/2,-h/2,w,h);c.fillStyle='#947a54';c.fillRect(w/2-5,-h/2,5,h);
        c.fillStyle='#d0b68a';c.fillRect(-w/2-2,-h/2-4,w+4,5);c.fillStyle='#8b754e';c.fillRect(-w/2+3,-h/2+2,w-6,3);
        c.fillStyle='#574d37';c.fillRect(-3,h/2-9,6,9);for(let i=0;i<(big?3:1);i++)c.fillRect(-w/2+4+i*8,-3,3,4);
        c.fillStyle='#ad7958';c.beginPath();c.ellipse(w/2+6,8,4,6,0,0,TAU);c.fill();
      }else if(land.region==='tropical'){
        c.strokeStyle='#8c7954';c.lineWidth=2;for(const x of [-w/2+3,w/2-3]){c.beginPath();c.moveTo(x,14);c.lineTo(x,-h/2);c.stroke();}
        c.fillStyle='#a39567';c.fillRect(-w/2,-h/2+5,w,h*.65);c.fillStyle='#6c5f40';c.fillRect(-3,1,5,8);
        c.fillStyle='#6c7951';c.beginPath();c.moveTo(-w/2-6,0);c.lineTo(0,-h-7);c.lineTo(w/2+6,0);c.closePath();c.fill();
        c.strokeStyle='#a1a071';c.lineWidth=.8;for(let i=-3;i<4;i++){c.beginPath();c.moveTo(i*3,-h+Math.abs(i)*3);c.lineTo(i*5,-1);c.stroke();}
        c.fillStyle='#887b53';c.fillRect(-w/2-3,9,w+6,2);c.strokeStyle='#99a077';c.beginPath();c.moveTo(w/2+5,9);c.lineTo(w/2+10,17);c.stroke();
      }else{
        this.drawRoofBlock(c,0,0,w,h,'#8a8b7c','#5b6f6c');c.fillStyle='#d2d7c7';c.beginPath();c.moveTo(-w/2-2,-h/2);c.lineTo(0,-h+3);c.lineTo(w/2+2,-h/2);c.lineTo(0,-h/2-3);c.fill();
      }
      if(b.type==='well'){c.fillStyle='#2e4c4c';c.beginPath();c.ellipse(0,2,6,4,0,0,TAU);c.fill();}
      if(['council','school','clinic'].includes(b.type)){c.fillStyle=b.type==='clinic'?'#b0bf9b':'#ae6c4b';c.fillRect(-w/2-4,-h-5,2,16);c.fillRect(-w/2-2,-h-5,7,5);}
      if(b.type==='warehouse'){for(let i=0;i<3;i++){c.fillStyle='#9c8358';c.fillRect(-14+i*9,10,8,7);c.strokeStyle='#655b3f';c.strokeRect(-14+i*9,10,8,7);}}
      if(b.type==='granary'){c.fillStyle='#b9a56c';for(const x of [-12,0,12]){c.beginPath();c.ellipse(x,13,5,7,0,0,TAU);c.fill();}c.fillStyle='#736e45';c.fillRect(-17,8,34,2);}
      if(b.type==='school'){c.fillStyle='#c8c6a1';c.fillRect(-7,7,14,6);c.strokeStyle='#6d7358';c.beginPath();c.moveTo(0,7);c.lineTo(0,13);c.stroke();}
      if(b.type==='clinic'){c.fillStyle='#d1d4bc';c.fillRect(-5,-4,10,3);c.fillRect(-1,-8,3,11);}
      if(b.type==='townhouse'){c.fillStyle='#9b7359';c.fillRect(-13,5,26,3);c.fillStyle='#d2bf8b';for(const x of [-9,5])c.fillRect(x,-5,4,4);}
      if(b.type==='apartment'){c.fillStyle='#c6c9aa';for(let i=0;i<4;i++)for(let j=0;j<2;j++)c.fillRect(-15+i*8,-7+j*8,3,4);}
      if(era==='industrial'&&b.type!=='well'){c.fillStyle='#786d59';c.fillRect(w/2-6,-h-8,4,12);c.fillStyle='#bbc0a4';c.fillRect(w/2-7,-h-9,6,2);}
      return true;
    }

    drawBuilding(c, b, time) {
      if(b.segment){this.drawLinearBuilding(c,b);return;}
      if (b.status === 'failed') {c.save();c.translate(b.x,b.y);c.scale(Math.sqrt(b.size||1),Math.sqrt(b.size||1));for(let i=0;i<12;i++){c.fillStyle=i%2?'#817961':'#555c4a';c.fillRect(-17+i%4*9,-9+Math.floor(i/4)*8,7,5);}c.restore();return;}
      const size = Number(b.size) || 1, scale = Math.sqrt(size);
      c.save(); c.translate(b.x, b.y); c.scale(scale, scale);
      const opacity = c.globalAlpha;
      const demolishing=b.status==='demolishing';
      const incomplete = !demolishing&&b.status !== 'complete' && Number(b.progress) < 100;
      if(demolishing)c.globalAlpha=opacity*.42;
      if (incomplete) c.globalAlpha = opacity * .65;
      const era = this.currentEra || this.visualEra(),land=this.sample(b.x,b.y);
      land.groundRegion=land.region;
      land.region=window.CivilEngine.settlementArchitecture(this.state,b);
      if(land.landform==='hill'){c.fillStyle='#878371';for(let i=0;i<3;i++)c.fillRect(-19+i*2,8+i*3,38-i*4,2);}
      const atlas = window.CivilBuildingAtlas;
      const animated = window.CivilAnimatedBuildings;
      const autoOrient = (b.flipX === undefined || b.waterAngle === undefined) && this.state && window.CivilEngine?.watersideSpec?.(b.type)
        ? window.CivilEngine.watersideOrientation(this.state, b)
        : null;
      const flipX = b.flipX !== undefined ? Boolean(b.flipX) : Boolean(autoOrient?.flipX);
      const waterAngle = b.waterAngle !== undefined ? Number(b.waterAngle) || 0 : Number(autoOrient?.waterAngle) || 0;
      if (waterAngle) { c.save(); c.rotate(waterAngle); }
      if (flipX) { c.save(); c.scale(-1, 1); }
      const victoryGlow=b.type==='expo'&&b.status==='complete';
      if(victoryGlow){
        c.save();
        const halo=c.createRadialGradient(0,-12,12,0,-12,78+6*Math.sin(time*.002));
        halo.addColorStop(0,'#fff7b5');
        halo.addColorStop(.63,'#ffd04588');
        halo.addColorStop(1,'#ffd04500');
        c.fillStyle=halo;
        c.fillRect(-86,-98,172,172);
        c.shadowColor='#ffdf61';
        c.shadowBlur=15;
      }
      const artType = atlas?.artType(b.type) ?? b.type;
      const art = artType === b.type ? b : {...b,type:artType};
      if (!animated?.draw(c, art, time, !incomplete && !demolishing,
        (x, y, t, offset) => this.drawSmoke(c, x, y, t, offset)) && !atlas?.draw(c,art,land,era)) {
        this.drawBuildingArt(c,art,land,era,time,incomplete);
      }
      if(victoryGlow){
        c.translate(0,-60+2*Math.sin(time*.002));
        c.fillStyle='#fff6ad';
        c.strokeStyle='#c58721';
        c.beginPath();
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5,r=j%2?4:10;
          c.lineTo(Math.sin(a)*r,-Math.cos(a)*r);
        }
        c.closePath();c.fill();c.stroke();
        c.restore();
      }
      // Small foreground props shared by the atlas and procedural art.
      if (b.type === 'lumber') {
        c.fillStyle='#40351f80'; c.fillRect(7,12,15,2);
        for (const [x,y] of [[9,11],[13,11],[11,7.5]]) {
          c.fillStyle='#60432e';c.fillRect(x,y-2,8,4);
          c.fillStyle='#ad7950';c.fillRect(x,y-1.5,8,1);
          c.fillStyle='#80583a';c.fillRect(x,y,8,1);
          for(const [radius,color] of [[2.2,'#553422'],[1.6,'#e9b976'],[.65,'#ae7545']]){
            c.fillStyle=color;c.beginPath();c.arc(x,y,radius,0,TAU);c.fill();
          }
        }
      } else if (b.type === 'adobe') {
        c.fillStyle='#40351f80';c.fillRect(-12,12,7,1.5);
        c.fillStyle='#683c29';c.fillRect(-11,6,4,7);c.fillRect(-12,8,6,4);
        c.fillStyle='#ac5939';c.fillRect(-11,8,4,4);c.fillRect(-10,7,2,1);
        c.fillStyle='#da905b';c.fillRect(-11,8,3,2);c.fillRect(-11,6,4,.7);
        c.fillStyle='#ffce89';c.fillRect(-11,8,1,1.5);
      }
      if (flipX) c.restore();
      if (waterAngle) c.restore();
      if(b.civicHall){c.restore();return;}
      if(demolishing){c.globalAlpha=opacity;c.fillStyle='#ccaa76';for(let i=0;i<4;i++)c.fillRect(-18+i*12,15,7,3);c.fillStyle='#263429';c.fillRect(-18,21,36,3);c.fillStyle='#cfaa77';c.fillRect(-18,21,36*(b.demolition?.progress||0)/100,3);}
      if (incomplete) {
        c.globalAlpha = opacity * .88; c.strokeStyle = '#b5a67e'; c.lineWidth = 1;
        for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 12, -16); c.lineTo(i * 12 + 1, 16); c.stroke(); }
        c.beginPath(); c.moveTo(-16, -11); c.lineTo(16, -10); c.moveTo(-16, 8); c.lineTo(16, 9); c.stroke();
        c.fillStyle = '#171e17a0'; c.fillRect(-15, 21, 30, 2); c.fillStyle = '#ccb684'; c.fillRect(-15, 21, 30 * clamp(Number(b.progress || 0) / 100, 0, 1), 2);
      }
      c.restore();
    }

    drawLinearBuilding(c,b) {
      const points=window.CivilEngine.segmentPoints(b.segment);
      const wall=b.type==='wall'||b.type==='palisade';
      c.save();
      if(b.status!=='complete')c.globalAlpha*=b.status==='building'?.66:.42;
      if(wall){
        const isStone=b.type==='wall';
        const H=isStone?14:13, T=isStone?4.5:3;
        c.lineCap='round';c.lineJoin='round';
        c.strokeStyle='rgba(18,25,20,.24)';c.lineWidth=T*2+4;
        c.beginPath();c.moveTo(points[0].x,points[0].y+2);
        for(const pt of points.slice(1))c.lineTo(pt.x,pt.y+2);
        c.stroke();
        if(isStone){
          for(let i=0;i<points.length-1;i++){
            const a=points[i],e=points[i+1],dx=e.x-a.x,dy=e.y-a.y,len=Math.hypot(dx,dy);
            if(len<.5)continue;
            const nx=-dy/len*T,ny=dx/len*T;
            const base=[{x:a.x+nx,y:a.y+ny},{x:e.x+nx,y:e.y+ny},{x:e.x-nx,y:e.y-ny},{x:a.x-nx,y:a.y-ny}];
            const midX=(a.x+e.x)/2,midY=(a.y+e.y)/2;
            for(let k=0;k<4;k++){
              const u=base[k],v=base[(k+1)%4];
              const emx=(u.x+v.x)/2-midX,emy=(u.y+v.y)/2-midY;
              if(emy<=-.01)continue;
              const front=Math.abs(v.x-u.x)>=Math.abs(v.y-u.y);
              c.fillStyle=front?'#9a967e':'#817e68';
              c.beginPath();
              c.moveTo(u.x,u.y);c.lineTo(v.x,v.y);c.lineTo(v.x,v.y-H);c.lineTo(u.x,u.y-H);
              c.closePath();c.fill();
              c.strokeStyle='#5d5a49';c.lineWidth=.8;c.stroke();
              const elen=Math.hypot(v.x-u.x,v.y-u.y);
              c.strokeStyle='rgba(82,79,63,.55)';c.lineWidth=.7;
              for(const row of [4.5,9.5]){
                c.beginPath();c.moveTo(u.x,u.y-row);c.lineTo(v.x,v.y-row);c.stroke();
              }
              const joints=Math.max(1,Math.floor(elen/6.5));
              for(let j=1;j<joints;j++){
                const t=j/joints,jx=u.x+(v.x-u.x)*t,jy=u.y+(v.y-u.y)*t;
                c.beginPath();c.moveTo(jx,jy);c.lineTo(jx,jy-H);c.stroke();
              }
            }
            c.fillStyle='#c4c0a2';
            c.beginPath();
            c.moveTo(base[0].x,base[0].y-H);c.lineTo(base[1].x,base[1].y-H);
            c.lineTo(base[2].x,base[2].y-H);c.lineTo(base[3].x,base[3].y-H);
            c.closePath();c.fill();
            c.strokeStyle='#7a7760';c.lineWidth=.8;c.stroke();
            const merlons=Math.max(1,Math.floor(len/7));
            c.fillStyle='#d3ceb2';
            for(let m=0;m<merlons;m++){
              const t=(m+.5)/merlons,mx=a.x+dx*t,my=a.y+dy*t-H;
              c.fillRect(mx-1.8,my-2.6,3.6,2.6);
            }
          }
          for(const pt of [points[0],points[points.length-1]]){
            c.fillStyle='#8c8871';c.fillRect(pt.x-4.5,pt.y-H-1.5,9,H+2.5);
            c.fillStyle='#cbc7aa';c.fillRect(pt.x-4.5,pt.y-H-2.5,9,4);
            c.strokeStyle='#5d5a49';c.lineWidth=.8;c.strokeRect(pt.x-4.5,pt.y-H-2.5,9,H+3.5);
          }
        }else{
          const stakes=[];
          for(let i=0;i<points.length-1;i++){
            const a=points[i],e=points[i+1],dx=e.x-a.x,dy=e.y-a.y,len=Math.hypot(dx,dy);
            const steps=Math.max(1,Math.round(len/4));
            for(let s=0;s<=steps;s++){
              const t=s/steps;
              stakes.push({x:a.x+dx*t,y:a.y+dy*t,shade:(i+s)%2});
            }
          }
          stakes.sort((u,v)=>u.y-v.y);
          for(const st of stakes){
            c.fillStyle=st.shade?'#96764d':'#82643f';
            c.fillRect(st.x-1.6,st.y-H+2,3.2,H-1);
            c.fillStyle='#b09064';
            c.beginPath();c.moveTo(st.x-1.6,st.y-H+2);c.lineTo(st.x,st.y-H-1.5);c.lineTo(st.x+1.6,st.y-H+2);c.closePath();c.fill();
            c.strokeStyle='#533e25';c.lineWidth=.6;c.strokeRect(st.x-1.6,st.y-H+2,3.2,H-1);
          }
          c.strokeStyle='#6b5132';c.lineWidth=1.6;
          c.beginPath();c.moveTo(points[0].x,points[0].y-6.5);
          for(const pt of points.slice(1))c.lineTo(pt.x,pt.y-6.5);
          c.stroke();
        }
        c.restore();
        return;
      }
      c.lineJoin='round';
      c.strokeStyle='#797861';c.lineWidth=9;
      c.beginPath();
      c.moveTo(points[0].x,points[0].y);
      for(const point of points.slice(1))c.lineTo(point.x,point.y);
      c.stroke();
      for(const [index,start] of points.slice(0,-1).entries()){
        const end=points[index+1];
        const from=start.x<end.x||start.x===end.x&&start.y<end.y?start:end;
        const to=from===start?end:start;
        const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy);
        c.save();
        c.translate(from.x,from.y);
        c.rotate(Math.atan2(dy,dx));
        if(!window.CivilBuildingAtlas?.drawLinearSegment(c,b.type,length)){
          c.fillStyle=b.type==='aqueduct'?'#86acaf':'#aa9c76';
          c.fillRect(0,-2,length,4);
        }
        c.restore();
      }
      if(b.intake){
        c.fillStyle='#c5b995';c.fillRect(b.x-5,b.y-5,10,10);
        c.fillStyle='#678b90';c.fillRect(b.x-3,b.y-3,6,6);
      }
      c.restore();
    }

    drawExistingFootprints(c, view, candidates = []) {
      const E = window.CivilEngine;
      if (!E || !this.state) return;
      const list = E.occupiedBuildings(this.state);
      c.save();
      c.lineWidth = 1.2 / this._view.zoom;
      for (const b of list) {
        const bounds = E.buildingBounds(b);
        if (view && (bounds.right < view.left || bounds.left > view.right || bounds.bottom < view.top || bounds.top > view.bottom)) continue;
        const overlapping = candidates.some(cand => E.buildingsOverlap(cand, b));
        if (b.segment) {
          const pts = E.segmentPoints(b.segment);
          c.save();
          c.lineCap = 'round'; c.lineJoin = 'round';
          c.strokeStyle = overlapping ? 'rgba(224,108,88,.45)' : 'rgba(226,192,126,.28)';
          c.lineWidth = 10;
          c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
          for (const pt of pts.slice(1)) c.lineTo(pt.x, pt.y);
          c.stroke();
          c.strokeStyle = overlapping ? '#e68872' : 'rgba(232,204,146,.72)';
          c.lineWidth = 1.1 / this._view.zoom;
          c.stroke();
          c.restore();
        } else {
          c.fillStyle = overlapping ? 'rgba(224,108,88,.34)' : 'rgba(226,192,126,.16)';
          c.strokeStyle = overlapping ? '#e68872' : 'rgba(232,204,146,.72)';
          c.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
          c.strokeRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
        }
      }
      c.restore();
    }

    drawPlanPreview(c, view) {
      const preview=this.planPreview;
      this.drawExistingFootprints(c, view, preview?.buildings || []);
      if(!preview)return;
      c.save();
      c.lineWidth=1.5/this._view.zoom;
      preview.buildings.forEach((b,i)=>{
        const bounds=window.CivilEngine.buildingBounds(b);
        c.globalAlpha=i<preview.count?.65:.48;
        this.drawBuilding(c,{...b,status:'complete'},0);
        c.globalAlpha=1;
        const ok=preview.valid;
        c.fillStyle=ok?'rgba(190,219,157,.22)':'rgba(214,115,91,.3)';
        c.strokeStyle=ok?'#d1dcaf':'#e38c70';
        if(b.segment){
          const [first,...points]=window.CivilEngine.segmentPoints(b.segment);
          c.save();c.lineCap='round';c.lineJoin='round';c.lineWidth=10;
          c.strokeStyle=ok?'rgba(190,219,157,.28)':'rgba(214,115,91,.36)';
          c.beginPath();c.moveTo(first.x,first.y);
          for(const point of points)c.lineTo(point.x,point.y);
          c.stroke();c.restore();
          c.beginPath();c.moveTo(first.x,first.y);
          for(const point of points)c.lineTo(point.x,point.y);
          c.stroke();
        }else{
          c.fillRect(bounds.left,bounds.top,bounds.right-bounds.left,bounds.bottom-bounds.top);
          c.strokeRect(bounds.left,bounds.top,bounds.right-bounds.left,bounds.bottom-bounds.top);
        }
      });
      if(preview.anchor){
        c.fillStyle='#e3d5a5';c.beginPath();c.arc(preview.anchor.x,preview.anchor.y,4/this._view.zoom,0,TAU);c.fill();
      }
      c.restore();
    }

    drawBuildingArt(c,b,land,era,time,incomplete=false) {
      c.save();
      if(['stonehouse','gothicchurch','belfry'].includes(b.type))this.drawMedieval(c,b.type);
      else this.paintBuildingArt(c,b,land,era,time,incomplete);
      c.restore();
    }

    drawMedieval(c,type) {
      const church=type==='gothicchurch',house=type==='stonehouse';
      const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
      const face=(points,color)=>{
        c.beginPath();
        for(const [x,y] of points)c.lineTo(x,y);
        c.closePath();c.fillStyle=color;c.fill();
      };
      const wall=(x,y,w,bottom)=>{
        rect(x,y,w,bottom-y,'#b7aa90');
        rect(x+w-4,y,4,bottom-y,'#796e62');
        for(let j=y+1;j<bottom-2;j+=4){
          for(let i=x+1+((j-y)%8>4?3:0);i<x+w-6;i+=7)
            rect(i,j,5,2,(i+j)%3?'#cabb9e':'#d9cfb5');
        }
        rect(x,bottom-2,w,2,'#685e54');
      };
      const roof=(x,y,r,h)=>{
        face([[x-r,y],[x,y-h],[x+r,y]],house?'#ab5036':'#44536a');
        face([[x-r,y],[x,y-h],[x+2,y]],house?'#d2794c':'#70829a');
        for(let j=4;j<h;j+=4)rect(x-r*j/h,y-h+j,2*r*j/h,1,'#332c3738');
        rect(x-r,y,2*r,2,'#443b3b');
      };
      const arch=(x,y,r,h,color)=>{
        face([[x-r,y],[x-r,y-h+r],[x,y-h],[x+r,y-h+r],[x+r,y]],color);
        rect(x-.5,y-h+2,1,h-2,'#c29e65');
      };
      c.fillStyle='#473d3266';c.beginPath();c.ellipse(0,8,church?32:house?25:17,7,0,0,Math.PI*2);c.fill();
      if(house){
        wall(-21,-14,42,12);
        rect(10,-31,6,14,'#817465');rect(9,-32,8,2,'#51443c');
        roof(-7,-13,18,19);roof(11,-13,13,13);
        for(const x of [-14,-5,5,14]){
          arch(x,-3,2.5,8,'#534036');
          rect(x-3,-3,6,1,'#f4dfb3');
          if(x!==-5)arch(x,8,2.5,7,'#645349');
        }
        rect(-21,0,42,2,'#785239');arch(-5,12,4,12,'#48342d');
        rect(-11,12,12,2,'#ada28b');
      }else if(church){
        wall(-23,-24,46,12);roof(0,-24,23,20);
        for(const x of [-22,22]){
          wall(x-7,-34,14,10);roof(x,-34,10,26);
          rect(x-1,-64,2,7,'#bd9555');rect(x-3,-62,6,1,'#edcf80');
          arch(x,-17,4,14,'#384258');rect(x-8,-15,16,2,'#e7d8b7');
          arch(x,3,3,13,'#546f8e');
          rect(x-7,4,14,2,'#948571');
        }
        for(const [r,color] of [[10,'#e1d3b7'],[8,'#464159'],[3,'#eeb366']]){
          c.beginPath();c.arc(0,-17,r,0,Math.PI*2);c.fillStyle=color;c.fill();
        }
        for(let i=0;i<8;i++){
          c.save();c.translate(0,-17);c.rotate(i*Math.PI/4);
          rect(-1.2,3,2.4,4,i%2?'#8dc9d4':'#cf7385');c.restore();
        }
        arch(0,12,10,19,'#887563');arch(0,12,7,16,'#493539');
        rect(-12,12,24,2,'#ac9b83');rect(-14,14,28,2,'#d0bfa1');
      }else{
        wall(-10,-28,20,40);wall(-13,-35,26,-15);
        arch(0,-19,8,15,'#38343b');
        face([[-6,-20],[-4,-22],[-3,-28],[0,-30],[3,-28],[4,-22],[6,-20]],'#cb9241');
        rect(-5,-22,8,1,'#ffdb7e');rect(-1,-20,2,2,'#edc369');
        roof(0,-35,16,20);rect(-1,-59,2,6,'#614534');rect(1,-58,9,4,'#aa4539');
        rect(-12,-14,24,2,'#644739');arch(0,12,5,14,'#45363b');
        for(const x of [-6,5])rect(x,-10,2,5,'#544943');
      }
    }

    drawCrystalPalace(c) {
      const frame = '#dce3cf';
      const glass = '#88b8b8';
      const darkGlass = '#527e80';
      const project = (x, y, z) => [x - y * .55, x * .20 + y * .38 - z];
      const line = (from, to, color = frame, width = .65) => {
        c.beginPath();
        c.moveTo(...from);
        c.lineTo(...to);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
      };
      const panel = (points, color) => {
        c.beginPath();
        c.moveTo(...points[0]);
        for (const point of points.slice(1)) c.lineTo(...point);
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = frame;
        c.lineWidth = .75;
        c.stroke();
      };
      const frontWall = (left, right, y, base, top) => {
        panel([project(left,y,base), project(right,y,base), project(right,y,top), project(left,y,top)], darkGlass);
        for (let x = left; x <= right; x += 4) {
          line(project(x,y,base), project(x,y,top));
        }
        for (let z = base + 4; z < top; z += 4) {
          line(project(left,y,z), project(right,y,z), '#bad7cc', .45);
        }
      };

      // Raised stone platform and the long stepped nave.
      panel([project(-42,-13,-1), project(42,-13,-1), project(42,20,-1), project(-42,20,-1)], '#a8ad97');
      for (const [left, right, front, back, base, top] of [
        [-40,40,17,-11,1,14], [-35,35,11,-9,14,22], [-29,29,5,-7,22,29]
      ]) {
        panel([project(right,back,base), project(right,front,base), project(right,front,top), project(right,back,top)], '#639295');
        for (let y = back; y <= front; y += 4) {
          line(project(right,y,base), project(right,y,top));
        }
        panel([project(left,back,top), project(right,back,top), project(right,front,top), project(left,front,top)], glass);
        for (let x = left; x <= right; x += 4) {
          line(project(x,back,top), project(x,front,top));
        }
        line(project(left,(front+back)/2,top), project(right,(front+back)/2,top), '#c4ddd3', .45);
        frontWall(left, right, front, base, top);
        line(project(left,front,top), project(right,front,top), '#f0edda', 1);
      }

      // A glazed barrel vault crosses the nave and ends in a tall arched entrance.
      const archHeight = x => 25 + 14 * Math.sqrt(Math.max(0, 1 - (x / 12) ** 2));
      for (let x = -12; x < 12; x += 2) {
        panel([
          project(x,-13,archHeight(x)), project(x+2,-13,archHeight(x+2)),
          project(x+2,22,archHeight(x+2)), project(x,22,archHeight(x))
        ], x < 0 ? '#aad2cc' : '#729fa5');
      }
      for (let y = -13; y <= 22; y += 5) {
        for (let x = -12; x < 12; x += 2) {
          line(project(x,y,archHeight(x)), project(x+2,y,archHeight(x+2)), frame, .6);
        }
      }
      for (let x = -12; x < 12; x += 2) {
        panel([
          project(x,22,1), project(x+2,22,1),
          project(x+2,22,archHeight(x+2)), project(x,22,archHeight(x))
        ], x % 4 === 0 ? '#709c9b' : '#82b3b0');
      }
      for (const z of [7,13,19,25]) line(project(-12,22,z), project(12,22,z));
      frontWall(-4,4,22,1,12);
      panel([project(-3,22,1), project(3,22,1), project(3,22,10), project(-3,22,10)], '#314f4d');
      line(project(0,22,1), project(0,22,10));
      for (let step = 0; step < 3; step++) {
        const width = 7 + step * 2, y = 23 + step;
        line(project(-width,y,1-step*.5), project(width,y,1-step*.5), '#d3cbb1', 1.2);
      }
    }

    drawSpecialty(c,type,roof) {
      const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
      const disk=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();};
      const ink='#343f38', brass='#efc273', wall='#d4bc91';
      const flag=(x,y,color)=>{box(x,y,1,14,ink);box(x+1,y,7,5,color);box(x+1,y,7,1,brass);};
      const hall=['patent','hostel'].includes(type);
      const w=hall?16:12, left=-3-w;
      box(left-1,8,2*w+6,7,'#29372755');
      box(left,-5,w*2,18,'#584637');
      box(left+1,0,w*2-2,12,wall);
      box(-3,0,w,12,'#ad9168');
      for(let i=left+1;i<w-3;i+=6)box(i,0,1,13,'#74543b');
      box(-6,4,6,10,ink);box(-5,5,2,8,'#815334');
      for(let i=0;i<=w+2;i++) {
        const top=Math.floor(i*.5)-(hall?20:17);
        for(const side of [-1,1]) {
          const x=-3+side*i;
          box(x,top,1,14,ink);box(x,top+1,1,11,roof);
          if(side>0)box(x,top+1,1,11,'#271d2545');
          box(x,top+1,1,1,'#ffdb9380');
          if(i%3===0)box(x,top+2,1,10,'#f9cc9030');
        }
      }
      for(const x of [-12,4]) {box(x,5,4,4,ink);box(x+1,6,2,2,brass);}
      if(type==='seedbank') {
        for(let i=0;i<3;i++) {
          box(8+i*5,-6,4,21,'#835940');
          for(let j=0;j<4;j++) box(8+i*5,-6+j*5,3,3,j%2?'#d8bd58':'#9db45b');
        }
      } else if(type==='forestry') {
        for(const [x,y] of [[17,5],[10,12]]) {
          box(x-1,y-8,3,10,'#71462d');
          for(let j=0;j<3;j++) box(x-3-j*2,y-22+j*5,6+j*4,8,['#7fa459','#437950','#285542'][j]);
        }
      } else if(type==='relief') {
        for(let i=0;i<7;i++) box(-17+4*i,0,4,5,i%2?'#b34e38':'#ead6a0');
        disk(12,7,7,ink);box(4,2,16,3,'#9e8c72');box(6,2,12,2,brass);
        for(let i=0;i<3;i++) box(8+i*4,-5-i,2,5,'#f3e9cc');
      } else if(type==='brickkiln') {
        box(6,-23,8,30,'#8f4934');box(5,-24,10,3,'#533935');
        disk(11,5,10,'#ad5940');disk(11,7,6,ink);disk(11,9,4,'#e75a29');box(10,6,3,6,brass);
      } else if(type==='sawmill') {
        disk(10,0,9,'#48524d');disk(10,0,7,'#b5c5bb');disk(10,0,2,ink);
        for(let i=0;i<3;i++){box(2,6+i*3,19,3,'#966341');box(2,6+i*3,19,1,brass);}
      } else if(type==='survey'||type==='observatory') {
        if(type==='observatory'){disk(-3,-12,11,'#263e57');disk(-4,-13,9,'#578689');box(-15,-8,24,2,brass);}
        else flag(-14,-23,'#d25836');
        for(let i=0;i<12;i++){box(11-i/2,i,2,2,ink);box(11+i/2,i,2,2,ink);}
        c.translate(11,0);c.rotate(type==='survey'?-.15:-.88);
        box(-7,-2,21,5,ink);box(-6,-2,18,3,brass);box(11,-4,4,8,roof);
      } else if(type==='scriptorium') {
        box(3,0,18,13,'#74432b');box(4,-2,7,12,'#f9e2ae');box(12,-2,8,12,'#ead098');
        for(let j=0;j<3;j++)for(const x of [5,13])box(x,j*3,5,1,'#936741');
      } else if(type==='apprentice') {
        box(3,5,18,9,'#77462e');box(2,4,20,2,brass);
        for(let i=0;i<4;i++){box(5+4*i,-6+i,2,10,wall);box(4+4*i,-8+i,4,4,ink);}
      } else if(type==='hostel') {
        box(11,-13,2,26,ink);box(11,-12,11,2,ink);box(15,-9,6,10,'#bc4d33');box(16,-7,4,6,brass);
      } else {
        for(let i=-15;i<=9;i+=6)box(i,1,3,14,'#f0dcaa');
        disk(-3,-7,8,ink);disk(-3,-7,6,brass);box(-4,-12,2,6,ink);box(-3,-8,4,2,ink);
      }
    }

    paintBuildingArt(c,b,land,era,time,incomplete) {
      if(b.type==='expo')return this.drawCrystalPalace(c);
      if(specialtyRoofs[b.type])return this.drawSpecialty(c,b.type,specialtyRoofs[b.type]);
      if(b.civicHall){this.drawRoofBlock(c,0,0,38,32,'#c4b694','#806a55');c.fillStyle='#cfb274';c.fillRect(-20,-40,3,27);c.fillStyle='#dfbf72';c.fillRect(-17,-40,17,9);c.fillStyle='#f4dfaa';c.font='bold 10px sans-serif';c.textAlign='center';c.fillText('市政',0,6);return;}
      if(this.drawRegionalBuilding(c,b,land,era)){}
      else if(b.type==='bronzesmith'){this.drawLogistics(c,'toolworks');c.fillStyle='#85ad8b';c.fillRect(5,7,10,3);}
      else if (['coppermine','goldmine'].includes(b.type)){this.drawLogistics(c,'ironmine');c.fillStyle=b.type==='goldmine'?'#e2bd67':'#78b698';for(let i=0;i<5;i++)c.fillRect(8+i*3,-3+i%2*4,3,2);}
      else if (['claypit','ironmine','coalmine','toolworks','weaving','apothecary','storehouse'].includes(b.type)) this.drawLogistics(c,b.type);
      else if (b.type === 'fire') this.drawFire(c, time);
      else if (['bank','mint','exchange','postoffice'].includes(b.type)) this.drawCommerce(c,b.type);
      else if (b.type === 'brickhouse') this.drawBrickHouse(c);
      else if (['shrine','temple','plaza','theater','printing','museum'].includes(b.type)) this.drawCulture(c,b.type,time);
      else if (['manor','castle','guildhall','inn','taxoffice','barracks'].includes(b.type)) this.drawMedievalCivic(c,b.type,era);
      else if (['harbor','fair','aqueduct','sewer','tram'].includes(b.type)) this.drawInfrastructure(c,b.type,time,era);
      else if(b.type==='adobe')this.drawRoofBlock(c,0,0,25,21,'#c4ac83','#a98d67');
      else if (b.type === 'hut' && era !== 'village') { if(era === 'industrial') this.drawBrickHouse(c); else this.drawRoofBlock(c,0,0,24,23,'#a59c7f','#906d51'); }
      else if (era !== 'village' && ['council','granary','workshop','school','forge','library','lumber'].includes(b.type)) this.drawEraCivic(c,b.type,time,era);
      else if (b.type === 'farm') this.drawFarm(c, {region:land.groundRegion || land.region});
      else if (b.type === 'horsefarm') this.drawHorseFarm(c,land.groundRegion);
      else if (b.type === 'estate') this.drawEstate(c);
      else if (b.type === 'quarry') this.drawQuarry(c);
      else if (b.type === 'market') this.drawMarket(c);
      else if (['palisade','watchtower','wall'].includes(b.type)) this.drawDefense(c,b.type);
      else if (b.type === 'windmill' || b.type === 'watermill') this.drawMill(c,b.type,incomplete?0:time);
      else if (b.type === 'townhouse' || b.type === 'apartment') this.drawDenseHousing(c,b.type);
      else if (['warehouse','clinic','academy','publicschool'].includes(b.type)) this.drawCivic(c,b.type);
      else if (['machineworks','railstation','steamplant'].includes(b.type)) this.drawIndustrial(c,b.type,incomplete?0:time);
      else if (['factory', 'hospital', 'power', 'research'].includes(b.type)) this.drawModern(c, b.type, time);
      else if (b.type === 'path' || b.type === 'bridge') this.drawBridge(c, b.type);
      else if (b.type === 'well') this.drawWell(c);
      else {
        const big = ['council', 'granary', 'workshop', 'school', 'forge', 'library', 'laboratory'].includes(b.type);
        const w = big ? 25 : 17, h = big ? 24 : 19;
        const angle = (hash(Math.round(b.x), Math.round(b.y), this.seed) - .5) * .35;
        c.rotate(angle);
        c.fillStyle = '#1620175e'; c.beginPath(); c.ellipse(4, 6, w * .8, h * .55, -.25, 0, TAU); c.fill();
        c.fillStyle = '#856d4d'; c.fillRect(-w / 2 + 1, -h / 2 + 4, w - 2, h - 1);
        c.fillStyle = '#5f4d36'; c.fillRect(w / 2 - 2, -h / 2 + 4, 4, h - 1);
        c.fillStyle = b.type === 'workshop' || b.type === 'factory' ? '#777c6f' : '#b19b6c';
        c.beginPath(); c.moveTo(-w / 2 - 3, -h / 2); c.lineTo(-w / 2 + 1, -h / 2 - 5); c.lineTo(w / 2 + 3, -h / 2 - 3); c.lineTo(w / 2 + 3, h / 2 - 1); c.lineTo(-w / 2 - 3, h / 2 - 3); c.closePath(); c.fill();
        c.fillStyle = b.type === 'workshop' || b.type === 'factory' ? '#555e55' : '#8a754c';
        c.beginPath(); c.moveTo(1, -h / 2 - 4); c.lineTo(w / 2 + 3, -h / 2 - 3); c.lineTo(w / 2 + 3, h / 2 - 1); c.lineTo(1, h / 2 - 2); c.closePath(); c.fill();
        c.strokeStyle = '#d2bc8859'; c.lineWidth = .65;
        for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(-w / 2 - 1 + i * w / 8, -h / 2 - 2); c.lineTo(-w / 2 - 1 + i * w / 8, h / 2 - 4); c.stroke(); }
        c.strokeStyle = '#d5bf8c'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(1, -h / 2 - 4); c.lineTo(1, h / 2 - 2); c.stroke();
        c.fillStyle = '#322c22'; c.fillRect(-3, h / 2 + .5, 4.5, 4);
        c.fillStyle = '#da9a4c'; c.fillRect(-w / 2 + 3, h / 2 + .6, 2, 1.7);
        if (b.type === 'lumber') {
          c.fillStyle = '#a2885c'; c.strokeStyle = '#53472f'; c.lineWidth = .6;
          for (let i = 0; i < 4; i++) { c.fillRect(w / 2 + 5, i * 2.8 - 2, 11, 2); c.beginPath(); c.arc(w / 2 + 5, i * 2.8 - 1, 1.5, 0, TAU); c.stroke(); }
        }
        if (b.type === 'granary') { c.fillStyle = '#c8b07c'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(w / 2 + 6 + i * 3, 8, 2, 3.5, -.2, 0, TAU); c.fill(); } }
        if (b.type === 'forge') {
          c.fillStyle = '#605f4e'; c.fillRect(w / 2 - 1, -h / 2 - 8, 5, 14); c.fillStyle = '#d18b4b'; c.fillRect(w / 2, -h / 2 - 8, 3, 2); this.drawSmoke(c, w / 2 + 1, -h / 2 - 8, time, b.x);
        }
        if (b.type === 'council') { c.strokeStyle = '#74613e'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-w / 2 - 5, 6); c.lineTo(-w / 2 - 5, -21); c.stroke(); c.fillStyle = '#ac7250'; c.beginPath(); c.moveTo(-w / 2 - 5, -21); c.quadraticCurveTo(-w / 2 - 11, -20, -w / 2 - 7, -15); c.lineTo(-w / 2 - 5, -16); c.fill(); }
        const smoke = fade(this._view.zoom, .76, .88);
        if (!incomplete && smoke > 0 && (b.type === 'hut' || b.type === 'workshop')) {
          c.save(); c.globalAlpha *= smoke;
          this.drawSmoke(c, w / 2 - 2, -h / 2 - 1, time, b.x);
          c.restore();
        }
      }
    }

    drawLogistics(c,type){
      c.save();c.rotate(-.07);
      // Deeper contact shadow for all logistics buildings
      c.fillStyle='#16221660';c.beginPath();c.ellipse(5,16,36,22,0,0,TAU);c.fill();
      c.fillStyle='#26342775';c.beginPath();c.ellipse(3,10,34,21,0,0,TAU);c.fill();
      if(type==='claypit'){
        c.fillStyle='#a18b66';c.beginPath();c.ellipse(-2,3,28,19,0,0,TAU);c.fill();
        c.fillStyle='#70573f';c.beginPath();c.ellipse(-3,4,18,11,0,0,TAU);c.fill();
        c.fillStyle='#bc956b';for(let i=0;i<7;i++)c.fillRect(-22+i*7,15+(i%2)*3,5,4);
        c.strokeStyle='#bdac83';c.lineWidth=2;c.beginPath();c.moveTo(17,-16);c.lineTo(25,11);c.moveTo(10,-10);c.lineTo(25,-14);c.stroke();
      }else if(type==='ironmine'||type==='coalmine'){
        c.fillStyle=type==='ironmine'?'#8b8770':'#606c5d';c.beginPath();c.moveTo(-34,16);c.quadraticCurveTo(-26,-37,4,-29);c.quadraticCurveTo(24,-24,35,17);c.closePath();c.fill();
        c.fillStyle='#26372c';c.fillRect(-12,-7,25,25);c.strokeStyle='#b09a6a';c.lineWidth=4;c.strokeRect(-14,-11,29,29);
        c.strokeStyle='#8c9983';c.lineWidth=1.6;for(const x of [-7,8]){c.beginPath();c.moveTo(x,8);c.lineTo(x+6,29);c.stroke();}
        c.fillStyle='#8c7752';c.fillRect(9,15,17,10);c.fillStyle=type==='ironmine'?'#a27853':'#34443b';c.fillRect(11,12,13,7);c.fillStyle='#344139';c.fillRect(10,25,4,3);c.fillRect(21,25,4,3);
      }else{
        this.drawRoofBlock(c,0,-2,type==='storehouse'?43:33,29,'#a0997d',type==='apothecary'?'#71826a':'#827753');
        if(type==='storehouse'){
          c.fillStyle='#8c7951';for(let i=0;i<5;i++){c.fillRect(-27+i*11,15,9,9);c.strokeStyle='#b49d6e';c.lineWidth=.8;c.strokeRect(-27+i*11,15,9,9);}
        }else if(type==='toolworks'){
          c.fillStyle='#69776a';c.fillRect(-6,10,14,5);c.fillRect(-2,14,6,6);c.fillRect(-9,8,20,3);c.strokeStyle='#c3aa79';c.lineWidth=2;c.beginPath();c.moveTo(19,2);c.lineTo(14,18);c.stroke();c.fillStyle='#829283';c.fillRect(14,-1,11,5);
        }else if(type==='weaving'){
          c.strokeStyle='#b5a073';c.lineWidth=2;c.strokeRect(-18,6,24,20);c.fillStyle='#c4bb95';c.fillRect(-15,9,18,13);c.strokeStyle='#8f866b';c.lineWidth=.7;for(let i=0;i<8;i++){c.beginPath();c.moveTo(-14+i*2,9);c.lineTo(-14+i*2,23);c.stroke();}
          c.fillStyle='#8eaa96';c.fillRect(13,11,11,10);c.fillStyle='#b28a7b';c.fillRect(14,18,12,5);
        }else{
          c.fillStyle='#bfc6a0';c.fillRect(9,-6,4,13);c.fillRect(5,-2,12,4);
          c.fillStyle='#665e42';c.fillRect(-25,14,49,10);for(let i=0;i<9;i++){c.fillStyle=i%3?'#839562':'#b9a279';c.fillRect(-23+i*5,10-i%2*3,3,9);}
        }
      }
      c.restore();
    }

    drawBrickHouse(c) {
      c.save();c.rotate(-.07);
      this.drawRoofBlock(c,0,-2,31,28,'#a18369','#65776c');
      c.fillStyle='#806953';c.fillRect(-15,9,30,8);
      c.strokeStyle='#c0a18377';c.lineWidth=.65;
      for(let y=-10;y<17;y+=5)for(let x=-14+(y%2)*3;x<14;x+=8){c.beginPath();c.moveTo(x,y);c.lineTo(x+6,y);c.stroke();}
      for(const x of [-10,7]){c.fillStyle='#3e5c53';c.fillRect(x,5,5,6);c.fillStyle='#c5b18b';c.fillRect(x-1,11,7,1);}
      c.fillStyle='#645e50';c.fillRect(6,-29,5,13);c.fillStyle='#9e9680';c.fillRect(5,-30,7,3);
      c.fillStyle='#b5aa8a';c.fillRect(-17,16,34,2);c.restore();
    }

    drawEraCivic(c,type,time,era) {
      c.save();c.rotate(-.06);
      const industrial=era==='industrial';
      const w=type==='granary'?33:type==='council'?40:32;
      this.drawRoofBlock(c,0,0,w,26,industrial?'#a08e74':'#aaa384',industrial?'#6b7b70':'#8d6f52');
      c.fillStyle='#4a5848';for(const x of [-w/2+5,w/2-10])c.fillRect(x,8,5,5);
      if(type==='council'){
        c.fillStyle='#a59c7c';c.fillRect(-6,-28,12,14);c.fillStyle='#5a6b59';c.beginPath();c.moveTo(-9,-27);c.lineTo(0,-35);c.lineTo(9,-27);c.fill();
        c.strokeStyle='#b8a377';c.lineWidth=1.4;c.beginPath();c.moveTo(-w/2-6,10);c.lineTo(-w/2-6,-19);c.stroke();c.fillStyle='#ae805d';c.beginPath();c.moveTo(-w/2-6,-19);c.quadraticCurveTo(-w/2+10,-23,-w/2+7,-11);c.lineTo(-w/2-6,-10);c.fill();
      }else if(type==='granary'){
        c.fillStyle='#b9ae85';for(let i=0;i<3;i++){c.beginPath();c.ellipse(19+i*5,9,4,7,-.15,0,TAU);c.fill();}
        c.strokeStyle='#8a7958';c.lineWidth=1;for(let i=0;i<3;i++){c.beginPath();c.moveTo(16+i*5,9);c.lineTo(22+i*5,9);c.stroke();}
      }else if(type==='workshop'||type==='forge'){
        c.fillStyle='#59665a';c.fillRect(8,-29,6,15);c.fillStyle='#918e76';c.fillRect(7,-31,8,3);this.drawSmoke(c,11,-32,time,32);
        c.fillStyle='#514738';c.fillRect(-11,8,12,9);c.fillStyle=type==='forge'?'#d29558':'#b2a06e';c.fillRect(-9,10,8,4);
        c.strokeStyle='#c2b38c';c.lineWidth=1;c.beginPath();c.moveTo(18,5);c.lineTo(25,14);c.moveTo(25,5);c.lineTo(18,14);c.stroke();
      }else if(type==='library'||type==='school'){
        c.fillStyle='#c8be98';c.fillRect(-7,6,14,8);c.strokeStyle='#7b8466';c.lineWidth=1;c.beginPath();c.moveTo(0,6);c.lineTo(0,14);c.moveTo(-5,8);c.lineTo(-2,9);c.moveTo(2,9);c.lineTo(5,8);c.stroke();
      }else if(type==='lumber'){
        c.fillStyle='#9d825b';for(let i=0;i<4;i++){c.fillRect(19,-3+i*4,15,3);c.fillStyle='#c0a376';c.beginPath();c.arc(19,-1.5+i*4,2,0,TAU);c.fill();c.fillStyle='#9d825b';}
      }
      c.restore();
    }

    drawCulture(c,type,time) {
      c.save();c.rotate(-.08);
      if(type==='shrine'){
        c.fillStyle='#9d967257';c.beginPath();c.ellipse(0,4,19,13,-.1,0,TAU);c.fill();
        for(let i=0;i<7;i++){const a=i*TAU/7,x=Math.cos(a)*12,y=Math.sin(a)*8;c.fillStyle=i%2?'#a5a282':'#828e76';c.beginPath();c.ellipse(x,y-2,3,6,a*.05,0,TAU);c.fill();}
        c.fillStyle='#b1ab87';c.beginPath();c.moveTo(-5,4);c.lineTo(-4,-15);c.quadraticCurveTo(0,-20,4,-15);c.lineTo(5,4);c.fill();
        c.strokeStyle='#d2bb87';c.lineWidth=1;c.beginPath();c.arc(0,-7,2,0,TAU);c.stroke();
        c.fillStyle='#ca9d5e';c.fillRect(-9,7,4,2);c.restore();return;
      }
      if(type==='plaza'){
        c.fillStyle='#aea485';c.beginPath();c.ellipse(0,3,29,20,-.08,0,TAU);c.fill();
        c.strokeStyle='#747e6959';c.lineWidth=.8;for(let i=-20;i<=20;i+=7){c.beginPath();c.moveTo(i,-11);c.quadraticCurveTo(i-4,3,i+2,18);c.stroke();}
        c.fillStyle='#b7b59a';c.beginPath();c.ellipse(0,0,12,8,0,0,TAU);c.fill();c.fillStyle='#557a72';c.beginPath();c.ellipse(0,-1,9,5,0,0,TAU);c.fill();
        c.fillStyle='#c6c5a4';c.fillRect(-2,-11,4,11);c.beginPath();c.ellipse(0,-11,5,3,0,0,TAU);c.fill();
        c.strokeStyle='#a0bbab';c.lineWidth=1;c.beginPath();c.moveTo(-2,-11);c.quadraticCurveTo(-8,-6,-6,-2);c.moveTo(2,-11);c.quadraticCurveTo(8,-6,6,-2);c.stroke();
        for(const x of [-21,17]){c.fillStyle='#9b8056';c.fillRect(x,9,10,3);c.fillStyle='#655e43';c.fillRect(x+1,12,2,3);c.fillRect(x+7,12,2,3);}c.restore();return;
      }
      if(type==='theater'){
        c.fillStyle='#ad9c7899';c.beginPath();c.ellipse(0,2,33,25,0,0,TAU);c.fill();
        for(let i=0;i<4;i++){c.strokeStyle=i%2?'#b6aa86':'#807e61';c.lineWidth=3;c.beginPath();c.ellipse(0,2,30-i*5,22-i*4,0,.05*Math.PI,.95*Math.PI);c.stroke();}
        this.drawRoofBlock(c,0,-17,47,16,'#a79777','#78664f');c.fillStyle='#654e41';c.fillRect(-16,-10,32,10);c.fillStyle='#a36f56';c.fillRect(-15,-10,7,9);c.fillRect(8,-10,7,9);c.restore();return;
      }
      if(type==='temple'){
        this.drawRoofBlock(c,-18,1,13,32,'#ada786','#687d70');this.drawRoofBlock(c,18,1,13,32,'#ada786','#687d70');this.drawRoofBlock(c,0,-5,34,33,'#b3a789','#84765e');
        c.fillStyle='#bcb291';c.beginPath();c.ellipse(0,-23,14,11,0,Math.PI,TAU);c.lineTo(14,-19);c.lineTo(-14,-19);c.fill();c.fillStyle='#7b8c76';c.beginPath();c.ellipse(0,-23,11,8,0,Math.PI,TAU);c.lineTo(11,-22);c.lineTo(-11,-22);c.fill();
        c.fillStyle='#bcb291';c.fillRect(-1,-37,2,6);c.beginPath();c.arc(0,-38,2,0,TAU);c.fill();
        c.fillStyle='#3b5145';c.beginPath();c.moveTo(-5,15);c.lineTo(-5,6);c.quadraticCurveTo(0,-1,5,6);c.lineTo(5,15);c.fill();
        c.fillStyle='#b4ab8c';for(let i=0;i<3;i++)c.fillRect(-13-i*2,16+i*2,26+i*4,2);c.restore();return;
      }
      if(type==='printing'){
        this.drawRoofBlock(c,0,0,36,28,'#a3977c','#6b7e70');
        c.fillStyle='#c4b58d';c.fillRect(-22,9,17,8);c.fillStyle='#4d5947';c.fillRect(-20,5,13,3);c.fillRect(-19,3,2,12);c.fillRect(-10,3,2,12);
        c.strokeStyle='#d1c6a2';c.lineWidth=1;c.beginPath();c.moveTo(-18,10);c.lineTo(-10,10);c.moveTo(-18,13);c.lineTo(-12,13);c.stroke();
        c.fillStyle='#c3b898';c.fillRect(19,4,10,12);c.fillStyle='#8c957b';for(let i=0;i<3;i++)c.fillRect(21,6+i*3,6,1);c.restore();return;
      }
      this.drawRoofBlock(c,0,-6,58,33,'#b2ae91','#687e73');
      c.fillStyle='#c0b895';c.beginPath();c.moveTo(-32,2);c.lineTo(0,-12);c.lineTo(32,2);c.fill();c.fillStyle='#747f66';c.beginPath();c.moveTo(-27,2);c.lineTo(0,-8);c.lineTo(27,2);c.fill();
      for(let x=-23;x<=23;x+=11){c.fillStyle='#c2bda0';c.fillRect(x-2,3,4,16);c.fillStyle='#d0c7a3';c.fillRect(x-3,3,6,2);c.fillRect(x-3,17,6,2);}
      c.fillStyle='#a7a386';for(let i=0;i<3;i++)c.fillRect(-30-i*2,20+i*2,60+i*4,2);c.restore();
    }

    drawCommerce(c,type) {
      c.save();c.rotate(-.08);
      c.fillStyle='#13221855';c.beginPath();c.ellipse(3,10,35,21,0,0,TAU);c.fill();
      if(type==='bank'){
        this.drawRoofBlock(c,0,-3,48,33,'#a8a68c','#63776a');
        c.fillStyle='#bdb497';c.fillRect(-27,15,54,4);c.fillRect(-24,11,48,3);
        for(const x of [-19,-8,7,18]){c.fillStyle='#c3bb9d';c.fillRect(x,-1,3,15);c.fillRect(x-1,-3,5,3);}
        c.fillStyle='#3c5144';c.fillRect(-3,2,6,11);c.fillStyle='#baa66e';c.beginPath();c.arc(0,-14,3,0,TAU);c.fill();
      }else if(type==='mint'){
        this.drawRoofBlock(c,-3,-3,35,29,'#979a80','#7c6d55');
        c.fillStyle='#555e51';c.fillRect(8,-30,6,21);c.fillStyle='#d39852';c.fillRect(9,-10,4,4);
        c.fillStyle='#c5ae72';for(let i=0;i<4;i++){c.beginPath();c.ellipse(24,11-i*2,6,2,0,0,TAU);c.fill();}
        c.fillStyle='#9f936d';c.fillRect(-14,11,15,5);c.strokeStyle='#524c38';c.lineWidth=2;c.beginPath();c.moveTo(-6,8);c.lineTo(-6,17);c.stroke();
      }else if(type==='exchange'){
        this.drawRoofBlock(c,-17,-4,20,32,'#ac9e7e','#866d52');this.drawRoofBlock(c,17,-4,20,32,'#ac9e7e','#866d52');
        c.fillStyle='#b9af8b';c.fillRect(-10,-12,20,13);c.fillStyle='#536856';c.fillRect(-7,-10,14,9);c.strokeStyle='#c5b582';c.lineWidth=1;c.beginPath();c.moveTo(-5,-7);c.lineTo(5,-7);c.moveTo(-5,-4);c.lineTo(2,-4);c.stroke();
        c.fillStyle='#a08559';for(const x of [-8,3])c.fillRect(x,7,8,7);
      }else{
        this.drawRoofBlock(c,0,-3,34,27,'#b0a184','#7c775d');
        c.fillStyle='#475e4d';c.fillRect(-5,5,9,10);c.fillStyle='#beaf85';c.fillRect(-19,-5,13,8);
        c.strokeStyle='#736749';c.lineWidth=1;c.beginPath();c.moveTo(-18,-4);c.lineTo(-12,0);c.lineTo(-7,-4);c.stroke();
        c.strokeStyle='#a7976e';c.lineWidth=2;c.beginPath();c.moveTo(23,14);c.lineTo(23,-24);c.stroke();c.fillStyle='#a66e51';c.beginPath();c.moveTo(24,-24);c.quadraticCurveTo(39,-27,35,-16);c.lineTo(24,-16);c.fill();
      }
      c.restore();
    }

    drawMedievalCivic(c,type,era) {
      c.save();c.rotate(-.08);
      if(type==='castle'){
        c.fillStyle='#18271b58';c.beginPath();c.ellipse(5,8,46,29,-.1,0,TAU);c.fill();
        c.fillStyle='#7e8974';c.fillRect(-33,-13,66,30);c.fillStyle='#a3a48b';c.fillRect(-33,-15,66,5);
        for(const x of [-29,29]){c.fillStyle='#8b947c';c.fillRect(x-8,-28,16,45);c.fillStyle='#b5b197';c.fillRect(x-9,-31,18,5);for(let k=-8;k<=5;k+=6)c.fillRect(x+k,-35,4,6);c.fillStyle='#4e604f';c.fillRect(x-2,-23,4,7);}
        this.drawRoofBlock(c,0,-15,31,36,'#a6a58b','#6a7d71');c.fillStyle='#a9a98c';c.fillRect(-7,-44,14,19);c.fillStyle='#62796b';c.beginPath();c.moveTo(-11,-43);c.lineTo(0,-57);c.lineTo(11,-43);c.fill();
        c.fillStyle='#3e4f40';c.beginPath();c.moveTo(-6,18);c.lineTo(-6,7);c.quadraticCurveTo(0,-2,6,7);c.lineTo(6,18);c.fill();
        c.strokeStyle='#a58f65';c.lineWidth=1;for(let x=-5;x<6;x+=3){c.beginPath();c.moveTo(x,7);c.lineTo(x,17);c.stroke();}
        c.strokeStyle='#b5a77d';c.beginPath();c.moveTo(1,-53);c.lineTo(1,-67);c.stroke();c.fillStyle='#a97857';c.beginPath();c.moveTo(2,-67);c.quadraticCurveTo(16,-70,14,-60);c.lineTo(2,-59);c.fill();c.restore();return;
      }
      if(type==='manor'){
        c.fillStyle='#b1a1722b';c.beginPath();c.ellipse(0,8,42,28,0,0,TAU);c.fill();
        this.drawRoofBlock(c,-22,3,19,29,'#a59e7e','#806b4e');this.drawRoofBlock(c,22,3,19,29,'#a59e7e','#806b4e');this.drawRoofBlock(c,0,-10,42,26,'#b2a586','#916e50');
        c.fillStyle='#6c7b56';c.beginPath();c.ellipse(0,14,14,9,0,0,TAU);c.fill();c.fillStyle='#a49b72';c.beginPath();c.ellipse(0,14,5,3,0,0,TAU);c.fill();
        c.strokeStyle='#7d7752';c.lineWidth=2;c.beginPath();c.moveTo(-36,20);c.quadraticCurveTo(0,34,36,20);c.stroke();c.restore();return;
      }
      if(type==='barracks'){
        this.drawRoofBlock(c,-15,0,20,37,'#969c81',era==='industrial'?'#687b6d':'#846d4f');this.drawRoofBlock(c,15,0,20,37,'#969c81',era==='industrial'?'#687b6d':'#846d4f');
        c.fillStyle='#c0ad7f';c.fillRect(-10,-2,20,22);c.strokeStyle='#8c7956';c.lineWidth=1;c.beginPath();c.moveTo(-5,13);c.lineTo(5,3);c.moveTo(-5,3);c.lineTo(5,13);c.stroke();
        c.strokeStyle='#b1a070';c.lineWidth=1.5;c.beginPath();c.moveTo(1,-16);c.lineTo(1,-37);c.stroke();c.fillStyle='#a46c51';c.beginPath();c.moveTo(2,-37);c.quadraticCurveTo(17,-40,14,-28);c.lineTo(2,-27);c.fill();c.restore();return;
      }
      const inn=type==='inn',tax=type==='taxoffice';
      this.drawRoofBlock(c,0,-2,inn?32:42,inn?29:32,tax?'#aaa58a':'#a89b7c',tax?'#6f8271':'#8a6b50');
      c.fillStyle='#4b5d4c';for(const x of [-14,-5,5,14])c.fillRect(x,7,4,5);
      if(inn){c.strokeStyle='#a28b5c';c.lineWidth=1.5;c.beginPath();c.moveTo(-20,-12);c.lineTo(-20,4);c.lineTo(-28,4);c.stroke();c.fillStyle='#b9a06e';c.fillRect(-30,5,11,9);c.fillStyle='#746149';c.fillRect(-27,7,5,4);}
      else if(tax){c.fillStyle='#c2b58f';c.fillRect(-7,5,14,10);c.strokeStyle='#756c4d';c.lineWidth=1;c.beginPath();c.moveTo(-4,8);c.lineTo(4,8);c.moveTo(-4,11);c.lineTo(4,11);c.stroke();c.fillStyle='#b7a478';for(let i=0;i<3;i++){c.beginPath();c.ellipse(23,9-i*2,5,2,0,0,TAU);c.fill();}}
      else {c.fillStyle='#b5a581';c.fillRect(-9,-29,18,9);c.strokeStyle='#796e4c';c.lineWidth=1.4;c.beginPath();c.moveTo(-4,-26);c.lineTo(4,-22);c.moveTo(4,-26);c.lineTo(-4,-22);c.stroke();c.fillStyle='#a08b59';c.fillRect(24,7,8,8);c.fillStyle='#605a40';c.fillRect(27,5,2,10);}
      c.restore();
    }

    drawInfrastructure(c,type,time,era) {
      c.save();c.rotate(-.12);
      if(type==='tram'){
        c.lineCap='round';c.strokeStyle='#6d766055';c.lineWidth=19;c.beginPath();c.moveTo(-38,7);c.bezierCurveTo(-10,3,8,-5,38,-7);c.stroke();
        c.strokeStyle=era==='industrial'?'#8a9482':'#b0a789';c.lineWidth=13;c.stroke();
        c.strokeStyle='#666e5c88';c.lineWidth=.7;for(let x=-32;x<34;x+=7){const y=-x*.2;c.beginPath();c.moveTo(x,y-6);c.lineTo(x+2,y+6);c.stroke();}
        if(type==='tram'){
          c.strokeStyle='#bec1a7';c.lineWidth=1.3;for(const d of [-3,3]){c.beginPath();c.moveTo(-37,7+d);c.bezierCurveTo(-10,3+d,8,-5+d,38,-7+d);c.stroke();}
          const x=Math.sin(time*.0002)*17,y=-x*.2;c.fillStyle='#597a69';c.fillRect(x-12,y-13,24,14);c.fillStyle='#a6ad8e';c.fillRect(x-13,y-15,26,4);c.fillStyle='#b9c1a4';for(let k=-9;k<10;k+=6)c.fillRect(x+k,y-9,4,5);c.fillStyle='#3f5145';for(const k of [-7,7]){c.beginPath();c.arc(x+k,y+2,2,0,TAU);c.fill();}
          c.strokeStyle='#87947b';c.lineWidth=1;c.beginPath();c.moveTo(-32,3);c.lineTo(-32,-36);c.moveTo(31,-7);c.lineTo(31,-45);c.moveTo(-36,-35);c.quadraticCurveTo(0,-33,36,-43);c.stroke();
        }c.restore();return;
      }
      if(type==='aqueduct'){
        c.fillStyle='#758675';c.fillRect(-44,-17,88,10);c.fillStyle='#acae90';c.fillRect(-46,-19,92,4);c.fillStyle='#4e756c';c.fillRect(-42,-19,84,2);
        for(let x=-42;x<43;x+=21){c.fillStyle='#9d9f82';c.fillRect(x,-9,6,31);c.fillStyle='#b4b091';c.fillRect(x-1,19,8,3);c.strokeStyle='#9d9f82';c.lineWidth=5;c.beginPath();c.moveTo(x+3,0);c.quadraticCurveTo(x+12,-15,x+24,0);c.stroke();}
        c.strokeStyle='#636f5c';c.lineWidth=.6;for(let x=-42;x<43;x+=21){c.beginPath();c.moveTo(x,-1);c.lineTo(x+6,-1);c.moveTo(x,8);c.lineTo(x+6,8);c.stroke();}c.restore();return;
      }
      if(type==='sewer'){
        c.fillStyle='#aaa88c';c.beginPath();c.ellipse(0,2,26,16,0,0,TAU);c.fill();c.fillStyle='#4c685c';c.beginPath();c.ellipse(0,1,20,11,0,0,TAU);c.fill();
        c.strokeStyle='#90967b';c.lineWidth=2;for(let x=-14;x<=14;x+=6){const h=Math.sqrt(1-x*x/400)*9;c.beginPath();c.moveTo(x,1-h);c.lineTo(x,1+h);c.stroke();}
        c.strokeStyle='#969d81';c.lineWidth=10;c.beginPath();c.moveTo(17,1);c.quadraticCurveTo(32,3,37,13);c.stroke();c.strokeStyle='#5d796c';c.lineWidth=5;c.stroke();c.restore();return;
      }
      if(type==='harbor'){
        c.fillStyle='#4a746d77';c.beginPath();c.ellipse(15,10,39,25,-.1,0,TAU);c.fill();
        c.fillStyle='#a48c5f';c.fillRect(-31,-12,47,12);c.fillRect(-5,-5,11,40);c.fillRect(-5,22,43,10);c.strokeStyle='#6e5b3d';c.lineWidth=1;for(let x=-30;x<16;x+=5){c.beginPath();c.moveTo(x,-12);c.lineTo(x,0);c.stroke();}for(let y=-4;y<34;y+=5){c.beginPath();c.moveTo(-5,y);c.lineTo(6,y);c.stroke();}
        this.drawRoofBlock(c,-24,-15,24,19,'#9c997a','#6a7c6e');
        c.fillStyle='#70583a';c.beginPath();c.moveTo(12,8);c.quadraticCurveTo(25,18,35,7);c.lineTo(30,20);c.quadraticCurveTo(23,26,16,20);c.fill();c.strokeStyle='#bea775';c.lineWidth=1.5;c.beginPath();c.moveTo(24,18);c.lineTo(24,-14);c.stroke();c.fillStyle='#cbc19a';c.beginPath();c.moveTo(25,-12);c.quadraticCurveTo(38,-1,25,5);c.fill();c.restore();return;
      }
      c.fillStyle='#b09b672a';c.beginPath();c.ellipse(0,3,39,28,0,0,TAU);c.fill();
      for(let i=0;i<5;i++){
        const a=i*TAU/5,x=Math.cos(a)*27,y=Math.sin(a)*17;c.save();c.translate(x,y);c.rotate(Math.sin(a)*.14);
        c.fillStyle='#725e3d';c.fillRect(-9,-3,18,9);c.fillStyle=['#a97855','#9d9d71','#698775','#b2a477','#8a7a68'][i];c.beginPath();c.moveTo(-12,-7);c.quadraticCurveTo(0,-14,12,-7);c.lineTo(10,0);c.lineTo(-11,1);c.fill();
        c.fillStyle='#d1b47d';for(let k=0;k<3;k++)c.fillRect(-6+k*4,3,3,2);c.restore();
      }c.restore();
    }

    drawDefense(c,type) {
      c.save();
      if(type==='watchtower'){
        c.fillStyle='#14221b60';c.beginPath();c.ellipse(5,6,15,9,-.2,0,TAU);c.fill();
        c.strokeStyle='#776545';c.lineWidth=3;
        for(const x of [-7,7]){c.beginPath();c.moveTo(x*1.3,11);c.lineTo(x,-26);c.stroke();}
        c.lineWidth=1.5;c.beginPath();c.moveTo(-8,8);c.lineTo(7,-17);c.moveTo(8,8);c.lineTo(-7,-17);c.stroke();
        c.fillStyle='#9e8960';c.fillRect(-11,-26,22,10);c.fillStyle='#66543b';c.fillRect(-9,-24,18,5);
        c.strokeStyle='#c0ad7b';c.lineWidth=1.5;c.strokeRect(-11,-26,22,11);
        c.fillStyle='#a18f67';c.beginPath();c.moveTo(-15,-28);c.quadraticCurveTo(-4,-33,0,-38);c.quadraticCurveTo(7,-33,15,-28);c.lineTo(11,-25);c.lineTo(-12,-25);c.closePath();c.fill();
        c.strokeStyle='#b7a272';c.lineWidth=1;c.beginPath();c.moveTo(-4,11);c.lineTo(-3,-16);c.moveTo(1,11);c.lineTo(2,-16);c.stroke();
        for(let y=-12;y<11;y+=4){c.beginPath();c.moveTo(-4,y);c.lineTo(2,y);c.stroke();}
      }else{
        const stone=type==='wall',rx=stone?49:36,ry=stone?31:25;
        c.fillStyle='#19251b3d';c.beginPath();c.ellipse(3,6,rx+5,ry+5,-.08,0,TAU);c.fill();
        const segments=stone?34:29;
        for(let i=0;i<segments;i++){
          const a=.23*TAU+(i/(segments-1))*.91*TAU,x=Math.cos(a)*rx,y=Math.sin(a)*ry;
          if(Math.abs(x)<9&&y>0)continue;
          if(stone){
            c.fillStyle=i%3?'#7d826c':'#90917a';c.fillRect(x-5,y-13,10,16);
            c.fillStyle='#a7aa8b';c.fillRect(x-5,y-15,10,3);c.fillRect(x-5,y-18,4,4);
            c.strokeStyle='#555f50';c.lineWidth=.65;c.beginPath();c.moveTo(x-5,y-7);c.lineTo(x+5,y-7);c.moveTo(x,y-13);c.lineTo(x,y-7);c.moveTo(x-3,y-7);c.lineTo(x-3,y);c.stroke();
          }else{
            c.fillStyle=i%2?'#807050':'#96815a';c.fillRect(x-5,y-17,10,21);
            c.fillStyle='#baa174';c.fillRect(x-5,y-19,10,3);
            c.fillStyle='#594b34';c.fillRect(x-4,y-16,1,19);c.fillRect(x-5,y-6,10,2);
          }
        }
        if(stone)for(const a of [Math.PI*.05,Math.PI*.95,Math.PI*1.5]){
          const x=Math.cos(a)*rx,y=Math.sin(a)*ry;c.fillStyle='#78816d';c.fillRect(x-7,y-20,14,23);c.fillStyle='#acac8e';c.fillRect(x-8,y-22,16,5);c.fillStyle='#485748';c.fillRect(x-2,y-14,3,7);
          for(let k=-7;k<=5;k+=6){c.fillStyle='#acac8e';c.fillRect(x+k,y-26,4,5);}
        }
        c.fillStyle=stone?'#a2a48a':'#a58e5c';c.fillRect(-12,ry-17,5,22);c.fillRect(7,ry-17,5,22);c.fillRect(-12,ry-20,24,5);
        c.fillStyle='#423f2c';c.fillRect(-6,ry-11,12,16);c.strokeStyle='#8d7750';c.lineWidth=1.5;
        for(let x=-5;x<=5;x+=3){c.beginPath();c.moveTo(x,ry-11);c.lineTo(x,ry+4);c.stroke();}
      }
      c.restore();
    }

    drawMill(c,type,time) {
      c.save();c.fillStyle='#14241b50';c.beginPath();c.ellipse(5,10,24,14,-.2,0,TAU);c.fill();
      if(type==='windmill'){
        c.fillStyle='#a19b78';c.beginPath();c.moveTo(-13,14);c.lineTo(-8,-23);c.quadraticCurveTo(0,-27,8,-23);c.lineTo(13,14);c.closePath();c.fill();
        c.fillStyle='#797c60';c.beginPath();c.moveTo(0,-23);c.lineTo(8,-23);c.lineTo(13,14);c.lineTo(2,14);c.fill();
        c.fillStyle='#89754d';c.beginPath();c.moveTo(-12,-23);c.quadraticCurveTo(-4,-29,0,-33);c.quadraticCurveTo(8,-28,12,-23);c.closePath();c.fill();
        c.fillStyle='#354434';c.fillRect(-3,6,6,9);c.fillRect(-2,-12,4,5);
        c.save();c.translate(0,-18);c.rotate(time*.00035+.35);
        for(let i=0;i<4;i++){
          c.save();c.rotate(i*TAU/4);c.strokeStyle='#665238';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(0,-29);c.stroke();
          c.fillStyle='#c2b887';c.fillRect(1,-28,7,19);c.strokeStyle='#81734e';c.lineWidth=.75;
          for(let y=-26;y<-8;y+=4){c.beginPath();c.moveTo(1,y);c.lineTo(8,y);c.stroke();}c.restore();
        }
        c.fillStyle='#6c5c3c';c.beginPath();c.arc(0,0,3,0,TAU);c.fill();c.restore();
      }else{
        c.strokeStyle='#9c956d';c.lineWidth=11;c.beginPath();c.moveTo(24,-25);c.quadraticCurveTo(18,-3,26,27);c.stroke();c.strokeStyle='#47766b';c.lineWidth=6;c.stroke();
        this.drawRoofBlock(c,-7,-1,30,26,'#989575','#8d7953');
        c.save();c.translate(20,5);c.scale(.72,1);c.rotate(time*.0006);c.strokeStyle='#6e5337';c.lineWidth=4;c.beginPath();c.arc(0,0,14,0,TAU);c.stroke();c.strokeStyle='#b39a65';c.lineWidth=2;
        for(let i=0;i<10;i++){const a=i*TAU/10;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*13,Math.sin(a)*13);c.stroke();c.save();c.rotate(a);c.fillStyle='#92794e';c.fillRect(11,-3,6,6);c.restore();}
        c.fillStyle='#594b35';c.beginPath();c.arc(0,0,3,0,TAU);c.fill();c.restore();
      }
      c.restore();
    }

    drawRoofBlock(c,x,y,w,h,wall='#a09a7b',roof='#918360') {
      c.fillStyle='#14231c40';c.beginPath();c.ellipse(x+4,y+h*.4,w*.7,h*.45,-.2,0,TAU);c.fill();
      c.fillStyle=wall;c.fillRect(x-w/2,y-h/2+5,w,h);
      c.fillStyle='#5e6653';c.fillRect(x+w/2-3,y-h/2+5,4,h);
      c.fillStyle=roof;c.beginPath();c.moveTo(x-w/2-3,y-h/2+1);c.quadraticCurveTo(x,y-h/2-10,x+w/2+3,y-h/2+1);c.lineTo(x+w/2+3,y+h/2-3);c.quadraticCurveTo(x,y+h/2-10,x-w/2-3,y+h/2-3);c.closePath();c.fill();
      c.strokeStyle='#c1b18570';c.lineWidth=1;c.beginPath();c.moveTo(x-w/2-2,y-h/2);c.quadraticCurveTo(x,y-h/2-9,x+w/2+2,y-h/2);c.stroke();
      c.fillStyle='#374736';c.fillRect(x-3,y+h/2,6,7);
    }

    drawDenseHousing(c,type) {
      c.save();c.rotate(-.07);
      const floors=type==='apartment'?5:3,w=type==='apartment'?37:25;
      const block=(x,y,levels,width)=>{
        const h=levels*7;c.fillStyle='#16251d55';c.beginPath();c.ellipse(x+5,y+7,width*.7,13,-.2,0,TAU);c.fill();
        c.fillStyle=type==='apartment'?'#a0a48c':'#aa9e7c';c.fillRect(x-width/2,y-h,width,h+8);c.fillStyle='#707b65';c.fillRect(x+width/2-5,y-h+1,6,h+7);
        for(let row=0;row<levels;row++)for(let col=0;col<Math.floor(width/7);col++){
          c.fillStyle=(row+col)%4===0?'#bcb58a':'#4b6354';c.fillRect(x-width/2+4+col*7,y-h+4+row*7,3,4);
          c.fillStyle='#c2bc92';c.fillRect(x-width/2+3+col*7,y-h+8+row*7,5,1);
        }
        c.fillStyle='#566450';c.fillRect(x-3,y+2,6,7);
        c.fillStyle=type==='apartment'?'#7a8974':'#927353';c.beginPath();c.moveTo(x-width/2-3,y-h);c.quadraticCurveTo(x,y-h-8,x+width/2+3,y-h);c.lineTo(x+width/2+1,y-h+5);c.lineTo(x-width/2-2,y-h+4);c.closePath();c.fill();
        c.strokeStyle='#c1b58c88';c.lineWidth=1;c.beginPath();c.moveTo(x-width/2-2,y-h);c.quadraticCurveTo(x,y-h-7,x+width/2+2,y-h);c.stroke();
      };
      if(type==='townhouse')block(-10,-6,3,18);
      block(type==='townhouse'?8:0,type==='townhouse'?6:0,floors,w);
      c.restore();
    }

    drawCivic(c,type) {
      c.save();c.rotate(-.1);
      if(type==='warehouse'){
        this.drawRoofBlock(c,0,0,43,26,'#9b9676','#78806a');
        c.fillStyle='#403f2c';c.fillRect(-10,9,20,9);c.strokeStyle='#ab9464';c.lineWidth=1.2;
        for(let x=-9;x<=9;x+=5){c.beginPath();c.moveTo(x,10);c.lineTo(x,18);c.stroke();}
        for(let i=0;i<4;i++){const x=20+i%2*6,y=8+Math.floor(i/2)*6;c.fillStyle='#a18a59';c.fillRect(x,y,5,5);c.strokeStyle='#665739';c.strokeRect(x,y,5,5);}
      }else if(type==='clinic'){
        this.drawRoofBlock(c,0,0,31,25,'#b3ac8c','#78846a');
        c.fillStyle='#d2c6a0';c.fillRect(-11,3,22,8);c.fillStyle='#687f5f';c.fillRect(-1,3,3,8);c.fillRect(-4,6,9,2);
        c.fillStyle='#b3a073';for(let i=0;i<3;i++){c.beginPath();c.ellipse(17+i*3,11,2.3,4,-.25,0,TAU);c.fill();}
        c.strokeStyle='#718c5f';c.lineWidth=1.5;c.beginPath();c.moveTo(-19,12);c.lineTo(-19,2);c.moveTo(-19,7);c.lineTo(-23,3);c.moveTo(-19,6);c.lineTo(-15,1);c.stroke();
      }else{
        const school=type==='publicschool';
        c.fillStyle='#b4a7773a';c.beginPath();c.ellipse(0,8,27,19,-.1,0,TAU);c.fill();
        this.drawRoofBlock(c,-19,1,14,29,'#aaa78a',school?'#728771':'#897a5b');
        this.drawRoofBlock(c,19,1,14,29,'#aaa78a',school?'#728771':'#897a5b');
        this.drawRoofBlock(c,0,-14,40,17,'#aca586',school?'#819278':'#927957');
        c.fillStyle='#7e8f68';c.beginPath();c.ellipse(0,9,8,5,0,0,TAU);c.fill();
        c.fillStyle='#b6b797';c.fillRect(-5,2,10,4);c.strokeStyle='#ded0a7';c.lineWidth=1;c.beginPath();c.moveTo(0,2);c.lineTo(0,6);c.stroke();
        if(school){c.strokeStyle='#6b7558';c.lineWidth=2;c.beginPath();c.moveTo(-2,-24);c.lineTo(-2,-36);c.stroke();c.fillStyle='#c5b277';c.beginPath();c.arc(-2,-31,3,Math.PI,TAU);c.lineTo(2,-27);c.lineTo(-6,-27);c.closePath();c.fill();}
        else{c.fillStyle='#baaa7e';for(let i=0;i<3;i++)c.fillRect(-8+i*6,-18,3,4);}
      }
      c.restore();
    }

    drawIndustrial(c,type,time) {
      c.save();c.rotate(-.08);
      if(type==='railstation'){
        c.fillStyle='#817c5c';c.fillRect(-44,4,88,20);
        c.strokeStyle='#615d45';c.lineWidth=2;for(let x=-43;x<=43;x+=6){c.beginPath();c.moveTo(x,7);c.lineTo(x,25);c.stroke();}
        c.strokeStyle='#a1aaa0';c.lineWidth=1.5;for(const y of [11,19]){c.beginPath();c.moveTo(-46,y);c.lineTo(46,y);c.stroke();}
        this.drawRoofBlock(c,0,-9,52,24,'#a0a58a','#6a7c6d');
        c.fillStyle='#677861';c.fillRect(14,8,21,10);c.fillStyle='#9ca383';c.fillRect(14,7,21,3);c.fillStyle='#35483c';for(const x of [18,30]){c.beginPath();c.arc(x,20,2.3,0,TAU);c.fill();}
        c.fillStyle='#baa578';c.fillRect(-31,2,5,5);c.fillRect(-24,1,5,6);
      }else{
        this.drawRoofBlock(c,0,1,type==='steamplant'?43:48,28,'#8f967c','#6b7b6e');
        c.fillStyle='#5c6d5d';c.fillRect(12,-38,8,30);c.fillStyle='#86917b';c.fillRect(10,-40,12,4);this.drawSmoke(c,15,-40,time,73);
        if(type==='steamplant'){
          for(let i=0;i<2;i++){const x=-14+i*16;c.fillStyle='#718172';c.fillRect(x-6,-7,12,25);c.fillStyle='#a2aa8e';c.beginPath();c.ellipse(x,-7,6,4,0,0,TAU);c.fill();c.strokeStyle='#c3bea0';c.lineWidth=1;c.beginPath();c.ellipse(x,4,6,3,0,0,TAU);c.stroke();}
          c.strokeStyle='#b4b299';c.lineWidth=3;c.beginPath();c.moveTo(-14,14);c.lineTo(-14,22);c.lineTo(20,22);c.lineTo(20,8);c.stroke();
        }else{
          c.fillStyle='#899782';for(let i=0;i<4;i++){const x=-25+i*13;c.beginPath();c.moveTo(x,-13);c.lineTo(x+10,-22);c.lineTo(x+11,-9);c.closePath();c.fill();c.fillStyle='#3c5b50';c.fillRect(x+6,-16,3,5);c.fillStyle='#899782';}
          c.fillStyle='#b5ac80';c.fillRect(-20,11,11,4);c.fillRect(-4,11,10,4);
        }
        c.save();c.translate(26,11);c.rotate(time*.0005);c.strokeStyle='#9caa92';c.lineWidth=2.5;c.beginPath();c.arc(0,0,8,0,TAU);c.stroke();c.lineWidth=1.5;for(let i=0;i<6;i++){const a=i*TAU/6;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*8,Math.sin(a)*8);c.stroke();}c.restore();
      }
      c.restore();
    }

    drawFire(c, time) {
      c.fillStyle = '#4d48334d'; c.beginPath(); c.ellipse(0, 3, 14, 10, 0, 0, TAU); c.fill();
      c.fillStyle = '#94917a'; for (let i = 0; i < 9; i++) { const a = i * TAU / 9; c.beginPath(); c.ellipse(Math.cos(a) * 8, Math.sin(a) * 5, 2, 1.6, a, 0, TAU); c.fill(); }
      c.fillStyle = '#614b31'; c.save(); c.rotate(.6); c.fillRect(-7, -1, 14, 2.5); c.restore();
      const flicker = Math.sin(time * .009) * .7;
      c.fillStyle = '#d78d47'; c.beginPath(); c.moveTo(-4, 3); c.quadraticCurveTo(-4, -1, -1 + flicker, -8); c.quadraticCurveTo(5, -2, 4, 3); c.closePath(); c.fill();
      c.fillStyle = '#f2c875'; c.beginPath(); c.moveTo(-2, 3); c.quadraticCurveTo(-2, -1, flicker, -5); c.quadraticCurveTo(3, -1, 2, 3); c.closePath(); c.fill();
      const glow = c.createRadialGradient(0, 1, 1, 0, 1, 25); glow.addColorStop(0, '#e8a84a22'); glow.addColorStop(1, '#e8a84a00'); c.fillStyle = glow; c.fillRect(-25, -24, 50, 50);
      this.drawSmoke(c, 0, -7, time, 42);
    }

    drawSmoke(c, x, y, time, offset) {
      for (let i = 0; i < 3; i++) {
        const phase = ((time * .000055 + offset * .05 + i * .31) % 1);
        c.fillStyle = `rgba(194,197,178,${(1 - phase) * .1})`;
        c.beginPath(); c.ellipse(x + Math.sin(phase * 4 + offset) * 5 + phase * 10, y - phase * 35, 1.5 + phase * 4, 2 + phase * 5, -.4, 0, TAU); c.fill();
      }
    }

    drawHorseFarm(c, region) {
      const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
      const wood='#65402b', sun='#edc18a', grass=region==='arid'?'#aa9658':'#879750';
      // Nested rounded strips form the trodden oval and its grass infield.
      function oval(rx,ry,color) {
        for(let y=-ry;y<ry;y++) {
          const w=rx-ry+Math.round(Math.sqrt(ry*ry-(y+.5)**2));
          box(-w,y+5,w*2,1,color);
        }
      }
      box(-28,-13,57,34,grass);
      oval(27,15,'#97673e');
      oval(26,14,'#d4a466');
      oval(23,11,'#b7864e');
      oval(22,10,grass);
      for(let i=0;i<55;i++)box((i*17)%51-25,(i*i*7+i)%28-10,2,1,i%2?'#fff19655':'#55372238');
      function fence(y,start,end) {
        for(const dy of [1,5]){
          box(start,y+dy,end-start,2,wood);
          box(start,y+dy,end-start,1,sun);
        }
        for(let x=start;x<=end;x+=9){
          box(x-1,y,3,9,wood);
          box(x-1,y,1,8,'#bc8751');
          box(x-1,y,3,1,sun);
        }
      }
      fence(-17,-27,27);
      for(const x of [-28,27]){
        box(x,-10,2,29,wood);
        box(x,-10,1,29,sun);
        for(const y of [-5,5]){box(x-1,y,3,8,wood);box(x-1,y,3,1,sun);}
      }
      // Twin stalls, timber framing and tiled roof.
      box(-25,-16,27,17,wood);
      box(-24,-14,25,14,'#c38952');
      for(const x of [-22,-10]){
        box(x,-12,9,13,'#402c26');
        box(x,-5,9,5,'#955632');
        box(x,-5,9,1,sun);
        for(let i=0;i<4;i++)box(x+2*i,-1-i,2,1,sun);
        box(x-2,-12,1,12,sun);
      }
      for(let i=0;i<13;i++){
        const w=9+Math.floor(i/2);
        box(-11-w,-28+i,w*2,1,'#542f28');
        box(-10-w,-28+i,w*2-2,1,['#ec985a','#bd5c37','#a44832','#873c2c'][i%4]);
      }
      box(-27,-15,32,2,wood);
      box(-20,-28,18,1,sun);
      function horse(x,y,dir,coat,light) {
        const mane='#37262a';
        const mark=(dx,dy,w,h,color)=>box(x+(dir>0?dx:-dx-w),y+dy,w,h,color);
        mark(-7,4,15,2,'#45312455');
        for(const dx of [-5,-2,2,5])mark(dx,0,1,dx%2?5:4,mane);
        mark(-6,-4,12,6,mane);
        mark(-5,-4,10,5,coat);
        mark(-4,-4,8,1,light);
        mark(-7,-4,2,3,mane);
        mark(-8,-2,2,5,mane);
        mark(2,-8,5,7,mane);
        mark(4,-8,3,7,coat);
        mark(5,-10,1,3,mane);
        mark(5,-8,4,4,light);
        mark(7,-7,1,1,"#140f12");
        mark(8,-6,2,2,coat);
      }
      horse(13,-1,-1,'#ede1c4','#fff7dd');
      horse(-5,10,1,'#a44c29','#eea459');
      fence(13,-27,-9);
      fence(13,9,27);
    }

    drawFarm(c, {region, variant = 0} = {}) {
      const dry = region === 'arid';
      const grain = ['#80723f', '#9f8c48', '#b19a50', '#a5924f'];
      const leaves = ['#495c32', '#667b3d', '#829347', '#728746'];
      const soil = dry ? '#946f49' : '#806342';
      c.save();
      c.scale(.5, .5);
      // Irregular soil margins fade into the ground on all four sides.
      c.fillStyle = dry ? '#a97f51a0' : '#8e764ba0';
      c.fillRect(-53, -38, 106, 76);
      for (let y = -36; y < 36; y += 2) {
        const inset = Math.floor(hash(y, variant, 63) * 3);
        c.fillStyle = soil;
        c.fillRect(-52 + inset, y, 103 - inset * 2, 2);
      }
      const greenRows = [5, 3, 7, 4][variant];
      for (let row = 0; row < 10; row++) {
        const x = -47 + row * 10 + (row >= 5 ? 2 : 0);
        const palette = (variant % 2 ? 9 - row : row) < greenRows ? leaves : grain;
        c.fillStyle = dry ? '#775633' : '#664e34';
        c.fillRect(x - 3, -34, 7, 68);
        for (let i = 0; i < 16; i++) {
          const noise = hash(row, i, variant + 76);
          const y = -32 + i * 4 + Math.floor(noise * 2);
          const stem = x + Math.floor(noise * 3) - 1;
          c.fillStyle = palette[0];
          c.fillRect(stem - 2, y, 5, 4);
          c.fillStyle = palette[1];
          c.fillRect(stem - 3, y - 1, 6, 3);
          c.fillStyle = noise < .5 ? palette[2] : palette[3];
          if (palette === grain) {
            c.fillRect(stem - 1, y - 2, 3, 4);
            c.fillRect(stem + 1, y - 3, 2, 2);
          } else {
            c.fillRect(stem - 4, y - 2, 3, 2);
            c.fillRect(stem + 1, y - 1, 3, 2);
          }
        }
      }
      c.restore();
    }

    drawEstate(c) {
      c.save();
      c.fillStyle = '#95764766';
      c.fillRect(-60, -38, 120, 78);
      for (const [index, [x, y]] of [[-31,-19],[31,-19],[-31,21],[31,21]].entries()) {
        c.save();
        c.translate(x, y);
        c.scale(1.04, .9);
        this.drawFarm(c, {variant: index});
        c.restore();
      }
      c.fillStyle = '#ae915e';
      c.fillRect(-62, -1, 124, 4);
      c.fillRect(-2, -40, 4, 83);
      this.drawRoofBlock(c,-2,-14,28,21,'#aaa27a','#937a51');
      c.fillStyle='#58513a';c.fillRect(-10,-4,16,7);c.strokeStyle='#b59c66';c.lineWidth=1;for(let x=-8;x<6;x+=4){c.beginPath();c.moveTo(x,-3);c.lineTo(x,3);c.stroke();}
      c.fillStyle='#bba36a';for(let i=0;i<3;i++){c.beginPath();c.ellipse(10+i*5,-3,3.5,5,-.2,0,TAU);c.fill();}
      c.strokeStyle='#806e46';c.lineWidth=1.2;c.beginPath();c.moveTo(-59,40);c.quadraticCurveTo(0,47,57,39);c.stroke();
      for(let i=0;i<14;i++){const x=-59+i*9,y=40+Math.sin(i/13*Math.PI)*5;c.beginPath();c.moveTo(x,y-5);c.lineTo(x,y+2);c.stroke();}
      c.restore();
    }

    drawQuarry(c) {
      c.save(); c.rotate(-.18);
      // Ground contact shadow
      c.fillStyle='#1a241a60';c.beginPath();c.ellipse(4,14,36,16,0,0,TAU);c.fill();
      // Pit walls: south-facing inner edge is darker, north-facing is lighter
      for (let i = 0; i < 4; i++) {
        const rx = 30 - i * 6, ry = 23 - i * 4;
        c.fillStyle = ['#827c60', '#9c967a', '#777d6a', '#545f53'][i];
        c.beginPath();
        for (let j = 0; j < 24; j++) {
          const angle = j * TAU / 24, r = .86 + hash(j, i, this.seed + 481) * .24;
          const x = Math.cos(angle) * rx * r, y = Math.sin(angle) * ry * r;
          if (!j) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.closePath(); c.fill();
        // South rim highlight per layer gives terraced depth
        if(i<3){c.fillStyle=['#b8b490','#c4be9a','#a6a282'][i];c.beginPath();for(let j=10;j<14;j++){const a=j*TAU/24,r=.86+hash(j,i,this.seed+481)*.24;c.lineTo(Math.cos(a)*rx*r+1,Math.sin(a)*ry*r+2);}c.lineTo(Math.cos(14*TAU/24)*(rx-6)*.86+1,Math.sin(14*TAU/24)*(ry-4)*.86+2);for(let j=13;j>=10;j--){const a=j*TAU/24,r=.86+hash(j,i+1,this.seed+481)*.24;c.lineTo(Math.cos(a)*(rx-6)*r,Math.sin(a)*(ry-4)*r);}c.closePath();c.fill();}
      }
      for (let i = 0; i < 6; i++) this.drawRock(c, { x: 19 + (i % 3) * 4, y: 12 + Math.floor(i / 3) * 4, size: 3 + i % 2, shade: i % 2 });
      c.strokeStyle = '#a58d5c'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-24, 9); c.lineTo(-14, 17); c.moveTo(-21, 7); c.lineTo(-25, 11); c.stroke(); c.restore();
    }

    drawMarket(c) {
      c.fillStyle = '#a7935d35'; c.beginPath(); c.ellipse(0, 0, 37, 25, -.1, 0, TAU); c.fill();
      for (let i = 0; i < 3; i++) {
        c.save(); c.translate((i - 1) * 22, i === 1 ? -13 : 7); c.rotate((i - 1) * -.12);
        c.fillStyle = '#594b32'; c.fillRect(-8, -5, 16, 13); c.fillStyle = '#967d4e'; c.fillRect(-9, 2, 18, 3);
        c.strokeStyle = '#a28c5c'; c.lineWidth = 1; c.beginPath(); c.moveTo(-9, -10); c.lineTo(-9, 8); c.moveTo(9, -10); c.lineTo(9, 8); c.stroke();
        c.fillStyle = ['#a59160', '#a46f50', '#738063'][i]; c.beginPath(); c.moveTo(-11, -11); c.quadraticCurveTo(0, -16, 11, -10); c.lineTo(12, -2); c.quadraticCurveTo(0, 2, -12, -3); c.closePath(); c.fill();
        c.strokeStyle = '#d0bb876d'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-3, -13); c.lineTo(-3, 0); c.moveTo(4, -13); c.lineTo(4, 0); c.stroke();
        c.fillStyle = '#bca16e'; c.fillRect(-6, 4, 3, 2); c.fillRect(2, 4, 4, 2); c.restore();
      }
    }

    drawModern(c, type, time) {
      c.save(); c.rotate(-.08);
      c.fillStyle = '#13251e50'; c.beginPath(); c.ellipse(6, 7, 34, 22, -.2, 0, TAU); c.fill();
      if (type === 'power') {
        for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
          const x = col * 17 - 24, y = row * 16 - 15;
          c.fillStyle = '#8c967c'; c.fillRect(x, y + 8, 12, 3); c.fillStyle = '#35535b'; c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + 13, y - 1); c.lineTo(x + 11, y + 9); c.lineTo(x - 2, y + 11); c.closePath(); c.fill();
          c.strokeStyle = '#8ba9a15f'; c.lineWidth = .6; c.beginPath(); c.moveTo(x + 5, y); c.lineTo(x + 3, y + 10); c.moveTo(x, y + 5); c.lineTo(x + 12, y + 3); c.stroke();
        }
      } else {
        const w = type === 'factory' ? 54 : 43, h = type === 'factory' ? 31 : 29;
        c.fillStyle = '#777f6b'; c.fillRect(-w / 2, -h / 2 + 4, w, h); c.fillStyle = '#a1a48b'; c.fillRect(-w / 2 - 1, -h / 2, w + 2, h - 2); c.fillStyle = '#88957d'; c.fillRect(3, -h / 2, w / 2 - 2, h - 2);
        c.strokeStyle = '#5b776e'; c.lineWidth = 2.2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-w / 2 + 5 + i * 8, h / 2 + 3); c.lineTo(-w / 2 + 5 + i * 8, h / 2 + 7); c.stroke(); }
        c.fillStyle = '#3c5c58'; c.fillRect(-4, h / 2 + 1, 7, 7);
        if (type === 'factory') {
          c.fillStyle = '#5a6759'; c.fillRect(w / 2 - 7, -h / 2 - 18, 7, 21); c.fillStyle = '#3f5247'; c.fillRect(w / 2 - 8, -h / 2 - 20, 9, 3); this.drawSmoke(c, w / 2 - 3, -h / 2 - 20, time, 7);
          c.strokeStyle = '#c2bb8c'; c.lineWidth = 1; for (let i = -20; i < 20; i += 7) { c.beginPath(); c.moveTo(i, -12); c.lineTo(i, 10); c.stroke(); }
        } else if (type === 'hospital') { c.fillStyle = '#c8c9a9'; c.fillRect(-7, -7, 14, 4); c.fillRect(-2, -12, 4, 14); }
        else {
          c.fillStyle = '#c4c5aa'; c.beginPath(); c.ellipse(0, -5, 12, 10, -.2, 0, TAU); c.fill(); c.strokeStyle = '#5e7e74'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, -5, 10, 4, -.8, 0, TAU); c.stroke(); c.fillStyle = '#749c8e'; c.fillRect(-2, -7, 4, 4);
        }
      }
      c.restore();
    }

    drawBridge(c, type) {
      if (type === 'path') { c.strokeStyle = '#bcad779c'; c.lineCap = 'round'; c.lineWidth = 6; c.beginPath(); c.moveTo(-23, 6); c.quadraticCurveTo(0, -5, 25, -6); c.stroke(); return; }
      c.save(); c.rotate(-.1); c.fillStyle = '#8b7950'; c.fillRect(-25, -10, 50, 20); c.strokeStyle = '#4f4b35'; c.lineWidth = 1; for (let x = -23; x < 24; x += 4) { c.beginPath(); c.moveTo(x, -10); c.lineTo(x, 10); c.stroke(); } c.strokeStyle = '#c1ad79'; c.lineWidth = 2; c.strokeRect(-25, -10, 50, 20); c.restore();
    }

    drawWell(c) {
      c.fillStyle = '#25382c4f'; c.beginPath(); c.ellipse(4, 5, 10, 6, -.3, 0, TAU); c.fill(); c.fillStyle = '#b1ac8d'; c.beginPath(); c.ellipse(0, 0, 7, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#344c47'; c.beginPath(); c.ellipse(0, -1, 4.5, 3.7, 0, 0, TAU); c.fill(); c.strokeStyle = '#78643e'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-8, 2); c.lineTo(-8, -11); c.lineTo(8, -11); c.lineTo(8, 2); c.stroke();
    }

    drawPeople(c, time) {
      const homes = this.state.settlements || [];
      if (!homes.length) return;
      const count = Math.min(18, Math.ceil(Math.max(0,this.state.population) / 6));
      for (let i = 0; i < count; i++) {
        const home = homes[i % homes.length];
        const base = hash(i, 5, this.seed), angle = base * TAU + Math.sin(time * .00004 + i) * .1, radius = 19 + hash(i, 18, this.seed) * 66;
        const x = home.x + Math.cos(angle) * radius, y = home.y + Math.sin(angle) * radius * .7;
        c.fillStyle = '#17201652'; c.beginPath(); c.ellipse(x + 1, y + 1, 2.3, 1.3, 0, 0, TAU); c.fill();
        c.fillStyle = ['#af8c64', '#8c7b5f', '#b4a17c', '#778573'][i % 4]; c.fillRect(x - 1.2, y - 3.2, 2.4, 3);
        c.fillStyle = '#c1a27c'; c.beginPath(); c.arc(x, y - 4, 1.1, 0, TAU); c.fill();
        c.fillStyle = '#4e4935'; c.fillRect(x - 1, y, .7, 1.5); c.fillRect(x + .3, y, .7, 1.5);
      }
    }

    drawCitySymbols(c) {
      for (const s of this.state.settlements || []) this.drawCitySymbol(c,s);
    }

    drawCitySymbol(c,s,color='#b6a078') {
      c.save();c.translate(s.x,s.y);c.scale(1/this._view.zoom,1/this._view.zoom);
      const big=s.population>150,industrial=this.currentEra==='industrial';
      const light=c.createRadialGradient(0,0,3,0,0,24);light.addColorStop(0,color+'30');light.addColorStop(1,color+'00');c.fillStyle=light;c.fillRect(-24,-24,48,48);
      c.fillStyle='#23362bdd';c.beginPath();c.ellipse(0,3,big?13:8,big?8:5,0,0,TAU);c.fill();
      for(let i=0;i<(big?5:2);i++){
        const x=[-8,2,-3,8,0][i],y=[0,3,6,0,-3][i];
        c.fillStyle=color;c.fillRect(x-2,y-4,5,6);c.fillStyle=industrial?'#749385':'#99785d';
        c.beginPath();c.moveTo(x-3,y-4);c.lineTo(x,y-7);c.lineTo(x+4,y-4);c.fill();
      }
      if(big){c.fillStyle='#aab096';c.fillRect(-1,-13,4,10);c.fillStyle=industrial?'#6a7e70':'#718475';c.beginPath();c.moveTo(-2,-13);c.lineTo(1,-17);c.lineTo(4,-13);c.fill();}
      if(industrial){c.fillStyle='#7b8c78';c.fillRect(9,-12,3,12);c.fillStyle='#b0b19b';c.fillRect(8,-13,5,2);}
      c.restore();
    }

    drawMinerals(c){
      const z=this._view.zoom;c.save();
      for(const d of window.CivilMinerals?.visible(this.state)||[]){
        c.fillStyle=d.color+'20';c.beginPath();c.ellipse(d.x,d.y,d.radius,d.radius*.7,0,0,TAU);c.fill();
        c.save();c.translate(d.x,d.y);c.scale(1/z,1/z);c.fillStyle='#15251fee';c.beginPath();c.arc(0,0,12,0,TAU);c.fill();c.strokeStyle=d.color;c.lineWidth=2;c.beginPath();c.moveTo(-6,3);c.lineTo(-3,-5);c.lineTo(3,-7);c.lineTo(7,2);c.closePath();c.stroke();c.fillStyle=d.color;c.font='10px sans-serif';c.textAlign='center';c.fillText(d.name+(d.remaining<=0?' · 枯竭':''),0,26);c.restore();
      }c.restore();
    }

    drawDataLayer(c) {
      if(this.layer==='minerals'){this.drawMinerals(c);return;}
      c.save();
      for (const s of this.state.settlements || []) {
        const r = this.layer === 'food' ? 110 : 155, g = c.createRadialGradient(s.x, s.y, 4, s.x, s.y, r);
        g.addColorStop(0, this.layer === 'food' ? '#dfbd6759' : '#afc8cb55'); g.addColorStop(1, '#afc88a00');
        c.fillStyle = g; c.fillRect(s.x - r, s.y - r, r * 2, r * 2);
      }
      c.restore();
    }

    drawSelection(c) {
      if (!this.selected) return;
      const s = this.selected;
      c.save(); c.strokeStyle = '#e4d5a7bb'; c.lineWidth = 1 / this._view.zoom; c.setLineDash([3 / this._view.zoom, 4 / this._view.zoom]); c.beginPath(); c.ellipse(s.x, s.y + 4, s.kind === 'building' ? 19 : 28, s.kind === 'building' ? 12 : 20, -.15, 0, TAU); c.stroke(); c.restore();
    }

    drawPreview(c, view) {
      const p = this.pointer, candidate={x:p.x,y:p.y,type:this.buildType||'hut',size:this.buildSize};
      const E=window.CivilEngine;
      const key=[this.state.seed,this.state.geographyVersion,p.x,p.y,candidate.type,candidate.size].join(':');
      if(this.previewTerrain?.key!==key){
        let site=E.buildingTerrain(this.state,candidate), sx=p.x, sy=p.y;
        if(!site.ok&&E.watersideSpec?.(candidate.type)){
          const snapped=E.snapWatersideSite?.(this.state,candidate.type,p.x,p.y,candidate.size);
          if(snapped){sx=snapped.x;sy=snapped.y;site=snapped;}
        }
        const orient=site.waterDir?site:(E.watersideSpec?.(candidate.type)?E.watersideOrientation(this.state,{...candidate,x:sx,y:sy}):null);
        this.previewTerrain={key,ok:site.ok,x:sx,y:sy,flipX:Boolean(orient?.flipX),waterAngle:Number(orient?.waterAngle)||0};
      }
      const px=this.previewTerrain.x??p.x, py=this.previewTerrain.y??p.y;
      const drawCandidate={...candidate,x:px,y:py,flipX:this.previewTerrain.flipX};
      this.drawExistingFootprints(c, view, [drawCandidate]);
      const drawBounds=E.buildingBounds(drawCandidate);
      const valid=this.previewTerrain.ok&&this.isExplored(px,py)&&!E.occupiedBuildings(this.state).some(b=>E.buildingsOverlap(drawCandidate,b));
      const cell=48,step=cell/Math.sqrt(this.buildSize),left=Math.floor(drawBounds.left/step)*step,top=Math.floor(drawBounds.top/step)*step,right=Math.ceil(drawBounds.right/step)*step,bottom=Math.ceil(drawBounds.bottom/step)*step;
      c.save();c.strokeStyle='rgba(229,237,214,.24)';c.lineWidth=.8/this._view.zoom;c.setLineDash([2/this._view.zoom,4/this._view.zoom]);
      for(let x=left;x<=right;x+=step){c.beginPath();c.moveTo(x,top);c.lineTo(x,bottom);c.stroke();}
      for(let y=top;y<=bottom;y+=step){c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke();}
      c.globalAlpha=.72;this.drawBuilding(c,{x:px,y:py,type:this.buildType||'hut',status:'complete',size:this.buildSize,flipX:this.previewTerrain.flipX,waterAngle:this.previewTerrain.waterAngle},0);c.globalAlpha=1;
      c.fillStyle=valid?'rgba(190,219,157,.24)':'rgba(214,115,91,.34)';c.fillRect(drawBounds.left,drawBounds.top,drawBounds.right-drawBounds.left,drawBounds.bottom-drawBounds.top);
      c.strokeStyle=valid?'#d1dcaf':'#e68872';c.lineWidth=1.5/this._view.zoom;c.setLineDash([4/this._view.zoom,4/this._view.zoom]);c.strokeRect(drawBounds.left,drawBounds.top,drawBounds.right-drawBounds.left,drawBounds.bottom-drawBounds.top);c.restore();
    }

    drawFog(c, key, rasterX, rasterY) {
      const f = this.fogCanvas.getContext('2d'), w = this.fogCanvas.width, h = this.fogCanvas.height;
      if (!key || this.mapCache.fogKey !== key) {
        f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, w, h);
        f.fillStyle = '#0c1b1d'; f.fillRect(0, 0, w, h);
        f.globalCompositeOperation = 'destination-out';
        for (const p of this.state.explored || []) {
          const scale = this._view.zoom * this.pixelRatio, r = p.radius * scale;
          const x = p.x * scale + rasterX, y = p.y * scale + rasterY;
          const g = f.createRadialGradient(x, y, r * .62, x, y, r);
          g.addColorStop(0, '#000'); g.addColorStop(.68, '#000000f7'); g.addColorStop(.88, '#0000009c'); g.addColorStop(1, '#00000000'); f.fillStyle = g;
          f.fillRect(x - r, y - r, r * 2, r * 2);
        }
        f.globalCompositeOperation = 'source-over';
        this.mapCache.fogKey = key; this.cacheStats.fogBuilds++;
      } else this.cacheStats.hits++;
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.fogCanvas, 0, 0); c.restore();
      c.save(); c.fillStyle = '#738b7f88'; c.font = 'italic 12px Georgia, serif'; c.textAlign = 'center';
      c.globalAlpha = 1 - fade(this._view.zoom, .46, .56);
      if (c.globalAlpha > 0) { const s = this.worldToScreen(this._view.x, this._view.y + this.height / this._view.zoom * .25); c.fillText('尚未抵达的世界', s.x, s.y); }
      c.restore();
    }

    drawSettlementLabels(c) {
      c.save(); c.textAlign = 'center';
      const z = this._view.zoom, village = fade(z, .82, 1.08);
      for (const s of this.state.settlements || []) {
        const p = this.worldToScreen(s.x, s.y);
        const off = mix(20, 112 * z, village);
        c.fillStyle = '#101a16b0'; c.font = '500 13px "Noto Sans SC", sans-serif';
        const label = s.name || '河畔营地', width = c.measureText(label).width;
        c.fillStyle = '#14241b70'; c.beginPath(); c.ellipse(p.x, p.y + off - 4, width * .7 + 14, 18, 0, 0, TAU); c.fill();
        c.shadowColor = '#07110d'; c.shadowBlur = 5; c.fillStyle = '#e6dfc5'; c.fillText(label, p.x, p.y + off);
        c.shadowBlur = 0;
        if (village < 1) { c.globalAlpha = 1 - village; c.font = '10px sans-serif'; c.fillStyle = '#a8b19b'; c.fillText(`${Math.floor(s.population ?? this.state.population)} 人`, p.x, p.y + off + 16); c.globalAlpha = 1; }
      }
      c.restore();
      c.save();c.textAlign='center';c.font='11px sans-serif';c.fillStyle='#dcaa91';for(const h of this.state.hostiles||[]){const p=this.worldToScreen(h.x,h.y);c.fillText(h.name,p.x,p.y+29);}c.restore();
      c.save();c.textAlign='center';
      for(const n of this.nationCities()){
        if(!this.isExplored(n.x,n.y))continue;
        const p=this.worldToScreen(n.x,n.y),off=mix(25, mix(112, 125, village) * z, objectOpacity(z));
        c.font='500 12px "Noto Sans SC", sans-serif';c.shadowColor='#06130f';c.shadowBlur=5;c.fillStyle=this.nationColor(n);c.fillText(n.capital?n.name:`${n.name} · ${n.nationName}`,p.x,p.y+off);
        const war=(this.state.warfare?.wars||[]).some(w=>w.nationId===n.nationId);
        c.shadowBlur=0;c.fillStyle=war?'#d2a28a':'#b0b6a0';c.font='10px sans-serif';c.fillText(`${Math.round(n.population)} 人${war?' · 交战':n.tradeOpen&&!n.embargo?(n.tension>=65||n.relation<15?' · 受阻':' · 通商'):''}`,p.x,p.y+off+16);
      }
      c.restore();
    }

    setupPointer() {
      const on = (name, handler, opts) => { this.canvas.addEventListener(name, handler, opts); this.handlers.push([name, handler, opts]); };
      let dragging = false, moved = false, down = null, pinch = null, planDrag = null;
      const pointers = new Map();
      this.canvas.style.touchAction = 'none';
      on('pointerdown', event => {
        if (event.button !== 0 && event.button !== 1) return;
        if (this.mode==='planning'&&event.button===0) {
          if(planDrag)return;
          planDrag={id:event.pointerId,start:this.screenToWorld(event.clientX,event.clientY)};
          this.canvas.setPointerCapture(event.pointerId);
          return;
        }
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pointers.size > 1) {
          const points = [...pointers.values()], a = points[0], b = points[1];
          pinch = { distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), zoom: this._view.zoom, anchor: this.screenToWorld((a.x + b.x) / 2, (a.y + b.y) / 2) };
          moved = true; this.canvas.setPointerCapture(event.pointerId); return;
        }
        dragging = true; moved = false; down = { x: event.clientX, y: event.clientY, viewX: this.target.x, viewY: this.target.y };
        this.canvas.setPointerCapture(event.pointerId); this.canvas.style.cursor = 'grabbing';
      });
      on('pointermove', event => {
        this.pointer = this.screenToWorld(event.clientX, event.clientY);
        if(planDrag?.id===event.pointerId){
          if(this.mode==='planning')this.callbacks.onPlan?.(planDrag.start,this.pointer,false);
          return;
        }
        if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pinch && pointers.size > 1) {
          const points = [...pointers.values()], a = points[0], b = points[1], rect = this.canvas.getBoundingClientRect();
          const zoom = clamp(pinch.zoom * Math.hypot(b.x - a.x, b.y - a.y) / pinch.distance, .15, 3.5);
          this.target.zoom = zoom;
          this.target.x = pinch.anchor.x - ((a.x + b.x) / 2 - rect.left - this.width / 2) / zoom;
          this.target.y = pinch.anchor.y - ((a.y + b.y) / 2 - rect.top - this.height / 2) / zoom;
          this.dirty = true; return;
        }
        if (dragging && down) {
          const dx = event.clientX - down.x, dy = event.clientY - down.y;
          if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
          if (moved) { this.target.x = clamp(down.viewX - dx / this._view.zoom, -250, SIZE + 250); this.target.y = clamp(down.viewY - dy / this._view.zoom, -250, SIZE + 250); }
        }
        this.dirty = true;
      });
      on('pointerup', event => {
        if(planDrag?.id===event.pointerId){
          const start=planDrag.start;
          planDrag=null;
          if(this.mode==='planning')this.callbacks.onPlan?.(start,this.screenToWorld(event.clientX,event.clientY),true);
          return;
        }
        pointers.delete(event.pointerId);
        if (pinch) {
          if (pointers.size < 2) pinch = null;
          const remaining = [...pointers.values()][0];
          dragging = !!remaining; moved = true;
          down = remaining ? { x: remaining.x, y: remaining.y, viewX: this.target.x, viewY: this.target.y } : null;
          this.canvas.style.cursor = this.mode === 'build' ? 'crosshair' : 'grab'; return;
        }
        if (!dragging) return;
        dragging = false; this.canvas.style.cursor = this.mode === 'build' ? 'crosshair' : 'grab';
        if (moved || !this.state || this.mode?.startsWith('planning')) return;
        const p = this.screenToWorld(event.clientX, event.clientY), info = this.sample(p.x, p.y);
        if (this.mode === 'build') { if (this.callbacks.onBuild) this.callbacks.onBuild(p); return; }
        if (this.mode === 'explore') { if (this.callbacks.onExplore) this.callbacks.onExplore(p); return; }
        let selected = null;
        const expedition=(this.state.expeditions||[]).find(e=>{const party=this.expeditionPoint(e);return Math.hypot(party.x-p.x,party.y-p.y)<18/this._view.zoom;});
        if(expedition){const party=this.expeditionPoint(expedition);this.selected={kind:'expedition',expeditionId:expedition.id,x:party.x,y:party.y};this.dirty=true;this.callbacks.onSelect?.(this.selected);return;}
        const nation=this.nationCities().find(n=>this.isExplored(n.x,n.y)&&Math.hypot(n.x-p.x,n.y-p.y)<Math.max(40,28/this._view.zoom));
        if(nation){this.selected={kind:'nation',nationId:nation.nationId,cityId:nation.id,x:nation.x,y:nation.y};this.dirty=true;this.callbacks.onSelect?.(this.selected);return;}
        const hostile=(this.state.hostiles||[]).find(h=>Math.hypot(h.x-p.x,h.y-p.y)<24/Math.min(1,this._view.zoom));
        if(hostile){this.callbacks.onSelect?.({kind:'hostile',hostileId:hostile.id,x:hostile.x,y:hostile.y});return;}
        for (const b of [...(this.state.buildings || [])].sort((a,b)=>b.y-a.y)) { if(window.CivilEngine.buildingContains(b,p.x,p.y)) { selected = { kind: 'building', buildingId: b.id, x: b.x, y: b.y, type: b.type }; break; } }
        if (!selected) selected = { kind: 'region', ...p, ...info, explored: this.isExplored(p.x, p.y) };
        this.selected = selected; this.dirty = true;
        if (this.callbacks.onSelect) this.callbacks.onSelect(selected);
      });
      on('pointercancel', event => { if(planDrag?.id===event.pointerId){planDrag=null;this.callbacks.onPlanCancel?.();} pointers.delete(event.pointerId); pinch = null; dragging = false; moved = true; down = null; this.canvas.style.cursor = this.mode === 'build' ? 'crosshair' : 'grab'; });
      on('pointerleave', () => { if (!dragging) this.pointer = null; });
      on('wheel', event => { event.preventDefault(); const point = this.screenToWorld(event.clientX, event.clientY); this.setZoom(this.target.zoom * Math.exp(-event.deltaY * .0014), point); }, { passive: false });
      on('dblclick', event => { if (this.mode) return; const p = this.screenToWorld(event.clientX, event.clientY); this.target.x = p.x; this.target.y = p.y; this.setZoom(this.target.zoom < .7 ? 1.62 : Math.min(3.1, this.target.zoom * 1.5)); });
      on('contextmenu', event => event.preventDefault());
    }

    destroy() { this.clearMapCache(); this.fogCanvas.width = this.fogCanvas.height = 1; this.handlers.forEach(([name, handler, options]) => this.canvas.removeEventListener(name, handler, options)); if (this.observer) this.observer.disconnect(); }
  }

  window.CivilWorld = CivilWorld;
})();
