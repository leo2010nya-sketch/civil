import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const ctx=vm.createContext({window:{}});
for(const f of ['terrain','society','warfare','logistics','minerals','economy','politics','territory','nations','statecraft','charters','engine'])
  vm.runInContext(await readFile(new URL('../'+f+'.js',import.meta.url),'utf8'),ctx);
const {CivilEngine:E,CivilLogistics:L,CivilStatecraft:C}=ctx.window;
const base=E.create(48271,'商路','city');
const make=()=>{
  const s=E.initialize(E.snapshot(base));
  C.initialize(s);
  s.events=[];
  return s;
};
function step(s){
  s.elapsed+=3;
  s.year+=3;
  C.decisions(s);
}
const events=s=>s.history.filter(h=>h.data.turningPoint);
{
  const s=make(),n=s.neighbors[0];
  n.currency=true;n.tradeOpen=true;n.tariffRate=.1;
  s.taxation.rates.customs=.25;
  const before=JSON.stringify(s);
  const estimate=C.tradePreview(s,.25).find(row=>row.name===n.name);
  assert.equal(JSON.stringify(s),before);
  n.tradePlan={imports:{},exports:{wood:8}};
  n.resources.wood=0;n.resources.treasury=1000;
  step(s);
  assert.equal(n.tradeResponse.mode,'counter');
  assert.equal(estimate.after,E.tradeTariffs(s,n).foreign);
  L.foreignTick(s,1,{development:false});
  assert.ok(n.tradeLast.foreignTariff>0);
  assert.ok(Math.abs(n.tradeLast.foreignTariff/n.tradeLast.exportValue-E.tradeTariffs(s,n).foreign)<1e-8);
  n.commercialAlliance={until:30};
  assert.ok(E.tradeTariffs(s,n).foreign<=.02);
  n.commercialAlliance=null;
  n.embargo=true;step(s);
  assert.equal(n.tradeResponse.mode,'substitute');
  assert.ok(n.policyTransitions.spending.to>=.1);
  n.embargo=false;s.taxation.rates.customs=.03;n.relation=65;n.pactUntil=40;step(s);
  assert.equal(n.tradeResponse.mode,'prefer');
  assert.ok(E.tradeTariffs(s,n).foreign<.1);
  const count=s.history.filter(h=>h.data.group==='hostile').length;
  step(s);
  assert.equal(s.history.filter(h=>h.data.group==='hostile').length,count);
  n.tradeOpen=false;step(s);
  assert.equal(E.tradeTariffs(s,n).foreign,.1);
}
{
  const s=make();
  s.economy.last.unfunded=10;s.economy.fundingRatio=.4;
  const trust=s.stability;
  step(s);assert.equal(events(s).length,0);
  step(s);assert.equal(events(s)[0].data.turningPoint,'arrears');
  assert.equal(s.stability,trust-5);
  assert.equal(events(s)[0].priority,'major');
}
{
  const s=make();
  s.stability=80;
  for(const id of ['registry','evernormal'])s.charters.active[id]={started:0,years:1,funding:1};
  const admin=s.admin;
  step(s);step(s);
  assert.equal(s.admin,admin+2);
  const loaded=E.initialize(E.snapshot(s));
  for(let i=0;i<12;i++)step(loaded);
  assert.equal(loaded.admin,s.admin);
  assert.equal(events(loaded).length,1);
}
{
  const s=make();
  for(const n of s.neighbors.slice(0,2)){
    n.tradeOpen=true;n.relation=65;n.tradeLast.exportValue=5;
  }
  step(s);step(s);
  assert.equal(events(s)[0].data.turningPoint,'market');
}
{
  const s=make(),A=ctx.window.CivilEconomy;
  const q={supplyShock:.08,gap:-.07,debtRatio:.8};
  s.economy.creditRatio=.7;s.economy.policy.interest=.035;s.economy.fundingRatio=.8;
  const recovered=type=>A.recoveryCriteria(s,q,type).every(A.meetsCriterion);
  const types=['supply','demand','debt','credit'];
  for(const type of types)assert.equal(recovered(type),false,type);
  q.supplyShock=.07;q.gap=-.06;q.debtRatio=.79;
  s.economy.fundingRatio=.81;s.economy.creditRatio=.69;
  for(const type of types)assert.equal(recovered(type),true,type);
}
console.log('Trade settlement, treaty caps, responses, milestones and save continuity passed.');
