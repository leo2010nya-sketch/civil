import assert from'node:assert/strict';import vm from'node:vm';import{readFile}from'node:fs/promises';
const ctx=vm.createContext({window:{}});for(const f of ['terrain','society','warfare','logistics','minerals','economy','politics','territory','nations','statecraft','engine'])vm.runInContext(await readFile(new URL(`../${f}.js`,import.meta.url),'utf8'),ctx);
const {CivilEngine:E,CivilLogistics:L,CivilWarfare:W}=ctx.window;let passed=0;function check(name,fn){fn();passed++;console.log('✓ '+name);}
function contact(){const s=E.create(48271,'迷雾交涉');s.hostileAt=1e9;let point;for(let i=0;i<200;i++){const a=i*2.399963,r=390+(i%3)*25,x=2048+Math.cos(a)*r,y=2048+Math.sin(a)*r;if(!ctx.window.CivilTerrain.sample(x,y,s.seed,s.geographyVersion).water&&ctx.window.CivilTerrain.hash(Math.floor(x/180),Math.floor(y/180),s.seed+7717)<.22){point={x,y};break;}}assert.ok(point);const r=E.explore(s,point.x,point.y);assert.ok(r.ok);assert.equal(s.neighbors.length,0);E.tick(s,r.duration+.1);assert.equal(s.neighbors.length,1);return s;}
check('village begins without known neighbors and contacts appear only after timed exploration',()=>{for(const seed of [0,1,19,48271]){const s=E.create(seed,'初识');assert.equal(s.population,36);assert.equal(s.neighbors.length,0);assert.ok(!s.currency.adopted);}const s=contact(),n=s.neighbors[0];assert.ok(n.population<150&&!n.currency&&n.resources.treasury===0);assert.ok(n.cities[0].assets.some(b=>b.type==='hut'));});
check('initial barter moves both nations real stocks without touching treasury',()=>{const s=contact(),n=s.neighbors[0];assert.ok(E.configureTrade(s,n.id,{imports:{food:2},exports:{wood:2}}).ok);assert.ok(E.foreignAction(s,n.id,'trade').ok);const old={food:s.resources.food,wood:s.resources.wood,nfood:n.resources.food,nwood:n.resources.wood};L.foreignTick(s,1,{development:false});assert.ok(s.resources.food>old.food&&s.resources.wood<old.wood);assert.ok(n.resources.food<old.nfood&&n.resources.wood>old.nwood);assert.equal(s.resources.treasury,0);assert.equal(n.resources.treasury,0);});
check('barter requires both goods legs and monetary trade requires both currency systems',()=>{const s=contact(),n=s.neighbors[0];assert.ok(!E.configureTrade(s,n.id,{imports:{food:2},exports:{}}).ok);s.currency.adopted=true;assert.ok(!L.monetaryTrade(s,n));n.currency=true;assert.ok(L.monetaryTrade(s,n));assert.ok(E.configureTrade(s,n.id,{imports:{},exports:{wood:2}}).ok);n.resources.treasury=100;s.resources.treasury=0;E.foreignAction(s,n.id,'trade');L.foreignTick(s,1,{development:false});assert.ok(s.resources.treasury>0&&n.resources.treasury<100);});
check('a 36-person village can actually levy and declare war before any council',()=>{const s=contact(),n=s.neighbors[0],food=s.resources.food;assert.ok(E.warSummary(s).available);assert.ok(E.mobilize(s,'levy').ok);assert.ok(s.warfare.soldiers>=1&&s.resources.food<food);assert.ok(!E.mobilize(s,'army').ok);assert.ok(E.declareWar(s,n.id).ok);assert.equal(W.summary(s).wars.length,1);assert.equal(W.summary(s).treasuryCost,0);assert.ok(W.summary(s).foodCost>0);});
check('neighbors have no eight-year war gate while peace treaties still prevent attacks',()=>{const s=contact(),n=s.neighbors[0];n.tension=100;n.relation=0;s.stability=20;s.rngState=1;W.tick(s,100);assert.ok(W.summary(s).wars.length===1);const t=contact(),q=t.neighbors[0];q.tension=100;q.relation=0;q.pactUntil=t.elapsed+10;t.rngState=1;W.tick(t,1);assert.equal(W.summary(t).wars.length,0);});
check('loading old no-contact villages does not spawn or reveal settlements',()=>{const s=E.create(48271),p=s.population,known=s.explored.length;E.initialize(s);E.initialize(s);assert.equal(s.neighbors.length,0);assert.equal(s.explored.length,known);assert.equal(s.population,p);});
check('a developed country discovers neighbors sized by their actual housing',()=>{
 const s=E.create(48271,'迷雾交涉');
 s.hostileAt=1e9;s.cityFounded=true;
 s.population=s.settlements[0].population=18000;
 for(let i=0;i<200;i++){
  const a=i*2.399963,r=390+(i%3)*25,x=2048+Math.cos(a)*r,y=2048+Math.sin(a)*r;
  if(ctx.window.CivilTerrain.sample(x,y,s.seed,s.geographyVersion).water||
    ctx.window.CivilTerrain.hash(Math.floor(x/180),Math.floor(y/180),s.seed+7717)>=.22)continue;
  const trip=E.explore(s,x,y);
  if(trip.ok){
   s.expeditions.find(e=>e.id===trip.expeditionId).started=s.elapsed-trip.duration;
   E.tick(s,.05,{deferForeign:true});
   if(s.neighbors.length)break;
  }
 }
 const n=s.neighbors[0],N=ctx.window.CivilNations;
 assert.ok(n?.population>0);
 assert.equal(n.population,n.cities[0].population);
 assert.ok(n.population<=N.housing(n.cities[0]));
 assert.ok(n.cities[0].assets.every(b=>b.housingOverride==null));
 assert.equal(n.resources.food,n.population*3);
});
console.log(`${passed} early diplomacy warfare and barter checks passed.`);
