import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const context=vm.createContext({window:{}});
for(const file of ['terrain','society','warfare','logistics','minerals','economy','politics','territory','nations','statecraft','engine']){
  vm.runInContext(await readFile(new URL(`../${file}.js`,import.meta.url),'utf8'),context);
}
const {CivilEngine:E,CivilWarfare:W}=context.window;
let state=E.create(48271);
state.resources.wood=state.resources.food=10000;
const cell=(x,y)=>({x,y});
const path=(type,x,y)=>E.planningPath(type,cell(x,y),cell(x+64,y));
let walls;
for(let y=1856;y<2250&&!walls;y+=32){
  for(let x=1856;x<2250;x+=32){
    const candidate=path('palisade',x,y);
    if(E.constructionPlanPreview(state,candidate).ok){walls=candidate;break;}
  }
}
assert.ok(walls);
const before=JSON.stringify(state.resources);
assert.equal(E.build(state,'palisade',walls[0].x,walls[0].y).ok,false);
const unrelated=E.planningPath('palisade',cell(64,64),cell(96,64));
assert.match(E.buildPlan(state,[walls[0],...unrelated]).message,/首尾相连/);
assert.equal(JSON.stringify(state.resources),before);

let hut;
for(let y=1856;y<2250&&!hut;y+=20){
  for(let x=1856;x<2250;x+=20){
    const candidate={type:'hut',x,y,size:1};
    if(E.constructionPlanPreview(state,[...walls,candidate]).ok){hut=candidate;break;}
  }
}
assert.ok(hut);
const draft=[...walls,hut];
const quote=E.constructionPlanPreview(state,draft);
const short=E.constructionPlanPreview(state,[walls[0]]);
assert.ok(quote.cost.wood>short.cost.wood);
assert.equal(quote.years,quote.buildings.reduce((total,b)=>total+b.years,0)/(draft.length/2));
assert.ok(E.buildPlan(state,draft).ok);
for(const [key,amount] of Object.entries(quote.cost)){
  assert.equal(state.resources[key],JSON.parse(before)[key]-amount);
}
state=E.initialize(E.snapshot(state));
const batch=state.buildings.filter(b=>b.planId);
assert.equal(batch.length,3);
for(let i=0;i<40&&batch[0].status==='building';i++){
  E.tick(state,.25);
  assert.ok(batch.every(b=>b.progress===batch[0].progress&&b.status===batch[0].status));
}
assert.ok(batch.every(b=>b.status==='complete'));

const inherited=E.create(48271,'围城','city');
for(const city of inherited.settlements){
  const local=inherited.buildings.filter(b=>b.settlementId===city.id);
  const walls=local.filter(b=>b.type==='wall');
  assert.ok(walls.length>1);
  assert.ok(walls.every(b=>b.segment&&E.buildingTerrain(inherited,b).ok));
  assert.ok(walls.every((b,i)=>i===0||b.segment.from.x===walls[i-1].segment.to.x&&b.segment.from.y===walls[i-1].segment.to.y));
  assert.ok(walls.every(w=>local.every(b=>b.segment||!E.buildingsOverlap(w,b))));
}
assert.ok(inherited.neighbors.some(n=>n.cities.some(c=>c.assets.some(b=>b.type==='wall'&&b.segment))));

const water=E.create(48271);
water.buildings.length=0;
water.population=water.settlements[0].population=4000;
water.knowledge=150;
water.resources.wood=water.resources.food=water.resources.stone=10000;
water.buildings.push(...['well','quarry'].map(type=>({type,x:2200,y:2200,size:1,status:'complete'})));
let waterLine;
for(let y=1856;y<2250&&!waterLine;y+=32){
  for(let x=1856;x<2250&&!waterLine;x+=32){
    for(const [dx,dy] of [[64,0],[-64,0],[0,64],[0,-64]]){
      const bend=cell(x+dx,y+dy);
      const straight=E.planningPath('aqueduct',cell(x,y),bend);
      const candidate=E.roundPlanningPaths([...straight,...E.planningPath('aqueduct',bend,cell(bend.x+(dy?32:0),bend.y+(dx?32:0)))]);
      if(E.constructionPlanPreview(water,candidate).ok){waterLine=candidate;break;}
    }
  }
}
assert.ok(waterLine,'find a valid river intake and a connected extension');
assert.equal(E.build(water,'aqueduct',waterLine[0].x,waterLine[0].y).ok,false);
assert.ok(E.buildPlan(water,waterLine).ok);
const waterBatch=water.buildings.filter(b=>b.planId);
assert.equal(waterBatch[0].intake,true);
assert.equal(waterBatch[1].intake,undefined);
const turn=waterBatch.find(b=>b.segment.control);
assert.ok(turn,'a rounded turn is stored as part of the aqueduct');
const points=E.segmentPoints(turn.segment);
assert.ok(points.some(p=>p.x!==points[0].x&&p.y!==points[0].y));
const restoredTurn=E.initialize(E.snapshot(water)).buildings.find(b=>b.id===turn.id);
assert.deepEqual(restoredTurn.segment,turn.segment);

W.configure({random:()=>0});
for(const [type,hits] of [['palisade',2],['wall',5]]){
  const origin={x:0,y:16};
  const near={id:'near',name:'边城',x:64,y:16};
  const remote={id:'remote',name:'内城',x:600,y:50};
  const target={type:'hut',x:64,y:16,settlementId:near.id,status:'complete'};
  const reserve={...target,x:600,settlementId:remote.id};
  const wall={...E.planningPath(type,cell(32,0),cell(32,32))[0],settlementId:near.id,status:'complete'};
  const defender={settlements:[near,remote],buildings:[target,reserve,wall]};
  assert.equal(W.buildingDamage(state,defender,origin,0),'');
  for(let i=0;i<hits;i++){
    assert.match(W.buildingDamage(state,defender,origin,1),/护住/);
    assert.ok(defender.buildings.includes(target));
  }
  assert.ok(!defender.buildings.includes(wall));
  assert.match(W.buildingDamage(state,defender,origin,1),/被摧毁/);
  assert.deepEqual(defender.buildings,[reserve]);
}
console.log('Planning validation, atomic costs, save/reload, synchronized completion, river intake, inherited walls and wall protection passed.');
