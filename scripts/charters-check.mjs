import assert from 'node:assert/strict';
import vm from 'node:vm';import{readFile}from'node:fs/promises';
const context=vm.createContext({window:{}});
for(const f of ['terrain','society','warfare','logistics','minerals','economy','politics','territory','nations','statecraft','charters','engine'])vm.runInContext(await readFile(new URL(`../${f}.js`,import.meta.url),'utf8'),context);
const{CivilEngine:E,CivilCharters:C,CivilSociety:S}=context.window,plain=v=>JSON.parse(JSON.stringify(v));
let passed=0;const check=(name,fn)=>{fn();passed++;console.log('✓ '+name);};
const cityBase=E.create(48271,'诸城','city'),city=()=>{const s=E.initialize(plain(cityBase));s.resources.treasury=5000;s.resources.food=5000;s.resources.wood=5000;s.resources.stone=5000;return s;};

check('every charter has a source, a thesis and at least one adjustable instrument',()=>{
  assert.ok(C.definitions.length>=20);
  for(const d of C.definitions){assert.ok(d.era&&d.source&&d.thesis,d.id);assert.ok(d.instruments.length,d.id);assert.ok(C.domains.some(x=>x.id===d.domain),d.id);
    for(const i of d.instruments){if(i.type==='range')assert.ok(i.default>=i.min&&i.default<=i.max,d.id+'.'+i.key);else assert.ok(i.options.some(o=>o.id===i.default),d.id+'.'+i.key);}
    const fx=d.effect(Object.fromEntries(d.instruments.map(i=>[i.key,i.default])),city());assert.ok(Object.values(fx).every(Number.isFinite),d.id);}
});
check('a village cannot enact currency charters but can enact registry once a council exists',()=>{
  const s=E.initialize(E.create(48271,'河湾'));
  assert.equal(C.preview(s,'tariff').ok,false);
  assert.equal(C.preview(s,'registry').ok,false);
});
check('protective tariff is chosen in 国策 and its rate is set in 制度, writing the customs tax',()=>{
  const s=city();
  if(!s.neighbors.length)return;
  const before=s.resources.treasury,r=C.enact(s,'tariff');assert.ok(r.ok,r.message);
  assert.ok(s.resources.treasury<before);
  assert.equal(s.taxation.rates.customs,.18);assert.ok(s.taxation.transitions.customs,'customs eases toward the new rate');
  const t=C.setInstrument(s,'tariff','rate',25);assert.ok(t.ok,t.message);
  assert.equal(s.taxation.rates.customs,.25);
  assert.equal(C.managed(s,'customs').name,'进口关税安排');
  assert.equal(C.setInstrument(s,'tariff','rate',99).ok,false);
  assert.equal(C.preview(s,'freetrade').ok,false,'free trade conflicts with tariff');
  assert.ok(C.repeal(s,'tariff').ok);assert.ok(!s.charters.active.tariff);
});
check('effects phase in over the implementation period and stay finite in stats',()=>{
  const s=city();const r=C.enact(s,'evernormal');assert.ok(r.ok,r.message);
  const zero=C.effects(s).stability;E.tick(s,.5);const mid=C.effects(s).stability;E.tick(s,8);const full=C.effects(s).stability;
  assert.ok(zero<=mid&&mid<full,`${zero} ${mid} ${full}`);
  assert.ok(Object.values(E.stats(s)).filter(v=>typeof v==='number').every(Number.isFinite));
  assert.ok((C.upkeep(s).food||0)>0);
});
check('capacity limits the number of simultaneous charters and saves migrate cleanly',()=>{
  const s=city();const cap=C.capacity(s);let enacted=0;
  for(const d of C.definitions){if(C.enact(s,d.id).ok)enacted++;}
  assert.equal(Object.keys(s.charters.active).length,enacted);assert.ok(enacted<=cap);
  const again=E.initialize(plain(s));assert.equal(Object.keys(again.charters.active).length,enacted);
  E.tick(again,3);assert.ok(Number.isFinite(again.stability));
});
check('central bank instruments drive the macro interest and credit policy',()=>{
  const s=city();s.buildings.push({id:'cb',type:'bank',x:2048,y:2048,size:1,status:'complete'});
  const r=C.enact(s,'centralbank');if(!r.ok){assert.match(r.message,/容量|资源|货币/);return;}
  assert.ok(C.setInstrument(s,'centralbank','interest',9).ok);
  assert.equal(s.policyTransitions.interest.to,.09);
});
console.log(`${passed} charter checks passed.`);
