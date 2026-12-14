import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

/* 主游戏战争流程 → 全屏战场配置 → 战场模拟 → 战果写回 */
const context=vm.createContext({window:{}});
for(const f of ['terrain','society','warfare','logistics','minerals','economy','politics','territory','nations','statecraft','engine','battle'])
  vm.runInContext(await readFile(new URL(`../${f}.js`,import.meta.url),'utf8'),context);
const E=context.window.CivilEngine,W=context.window.CivilWarfare,B=context.window.CivilBattle;
const clone=s=>JSON.parse(JSON.stringify(s));
const baseline=E.create(48271,'边城','city');
let passed=0;
function check(name,fn){fn();passed++;console.log(`✓ ${name}`);}

check('继承开局守军读档后保留且不重复生成',()=>{
  const s=E.initialize(clone(baseline));
  W.tick(s,.01);
  assert.equal(s.warfare.units.length,63);
  assert.equal(s.warfare.units.filter(u=>u.type==='knight').length,3);
  assert.equal(new Set(s.warfare.units.map(u=>u.id)).size,63);
});

check('自动编组可切换人数并整批撤回',()=>{
  const roster=Array.from({length:603},(_,i)=>({type:i<300?'shield':'archer',count:1,single:true}));
  const dep=B.createDeployment({roster,enemy:[{type:'shield',count:10}]});
  const enemy=JSON.stringify(dep.tokens.at(-1));
  for(const size of [10,5,1]){
    B.autoDeploy(dep,'player','line',size);
    const own=dep.tokens.filter(t=>!t.side);
    assert.equal(own.length,Math.ceil(603/size));
    assert.ok(own.every(t=>t.placed&&t.count<=size));
    assert.equal(own.reduce((n,t)=>n+t.count,0),603);
  }
  B.withdrawAll(dep);
  assert.equal(dep.tokens.filter(t=>t.single&&!t.placed).length,603);
  assert.equal(JSON.stringify(dep.tokens.find(t=>t.side)),enemy);
});

function pendingBattle({knights=0,spearmen=0}={}){
  const s=E.initialize(clone(baseline));s.events=[];
  // 以下场景分别指定骑士和枪兵数量。
  s.warfare.units=[];
  assert.ok(E.mobilize(s,'levy').ok);
  const n=s.neighbors[0];
  assert.ok(E.declareWar(s,n.id).ok);
  const war=s.warfare.wars[0];
  s.warfare.soldiers=Math.max(s.warfare.soldiers,40+knights+spearmen);
  s.population=Math.max(s.population,s.warfare.soldiers*4);
  let i=0;
  for(let k=0;k<knights;k++)s.warfare.units.push({id:'k'+i++,type:'knight',material:'iron',attack:18,defense:70,maxDefense:70,speed:.2});
  for(let k=0;k<spearmen;k++)s.warfare.units.push({id:'s'+i++,type:'spearman',material:'standard',attack:15,defense:38,maxDefense:38,speed:.05});
  war.enemySoldiers=60;war.nextBattle=s.elapsed;
  W.tick(s,.01);
  assert.ok(W.battleStatus(s).active,'交战应进入待结算状态');
  assert.ok(s.warfare.battle.paused,'交战期间外部战争计时暂停');
  return {s,n,war};
}
function fight(setup){
  const dep=B.createDeployment({seed:setup.seed,roster:setup.roster,enemy:setup.enemy});
  B.autoDeploy(dep,'player','line');
  const battle=B.createBattle({seed:setup.seed,player:B.groups(dep,0),enemy:B.groups(dep,1),field:dep.field});
  B.advance(battle,400);
  assert.equal(battle.status,'over');
  return battle.result;
}

check('骑士数决定小队数，每队由一名骑士带领',()=>{
  const {s,n}=pendingBattle({knights:2,spearmen:30});
  const setup=W.fieldBattle(s,n.id);
  const squads=setup.roster.filter(r=>r.knight);
  assert.equal(squads.length,2);
  assert.ok(squads.every(r=>r.knightStats&&r.count>0));
  /* 无骑士带领的兵员初始进入待命池 */
  for(const r of setup.roster.filter(r=>!r.knight))assert.ok(r.single&&r.count===1);
  const men=setup.roster.reduce((a,r)=>a+r.count+(r.knight&&r.type!=='knight'?1:0),0);
  assert.equal(men*setup.menPerUnit>=setup.engaged-2,true);
});

check('没有骑士时可将同兵种兵员编为 1、5、10 人组并撤回',()=>{
  const {s,n}=pendingBattle({knights:0,spearmen:10});
  const setup=W.fieldBattle(s,n.id);
  assert.ok(setup.roster.length>0);
  const dep=B.createDeployment(setup);
  const spears=()=>dep.tokens.filter(t=>t.side===0&&t.type==='spearman'&&!t.placed);
  assert.equal(spears().length,10);
  for(const size of [1,5,10]){
    const group=B.groupUnled(dep,spears()[0].id,size);
    assert.equal(group.count,size);
    assert.equal(group.knight,false);
    assert.ok(B.place(dep,group.id,dep.field.w*.5,dep.field.h*.75).ok);
    assert.equal(B.groups(dep,0)[0].count,size);
    assert.equal(spears().length,10-size);
    if(size>1)assert.equal(B.groupUnled(dep,spears()[0]?.id,10),null);
    assert.ok(B.unplace(dep,group.id));
    assert.equal(spears().length,10);
  }
  assert.ok(setup.enemy.reduce((a,e)=>a+e.count,0)>0);
  assert.ok(['plain','urban','forest','hill'].includes(setup.terrain));
});

check('骑士带队会在战场上生成队长',()=>{
  const battle=B.createBattle({seed:3,player:[{id:'a',type:'spearman',count:10,x:400,y:800,knight:true,knightStats:{attack:18,defense:70,speed:.2}}],enemy:[]});
  const leaders=battle.units.filter(u=>u.leader);
  assert.equal(leaders.length,1);
  assert.equal(leaders[0].type,'knight');
  assert.equal(battle.units.length,11);
});

check('全屏战场的结果写回伤亡、名册与战局',()=>{
  const {s,n,war}=pendingBattle({knights:2,spearmen:30});
  const setup=W.fieldBattle(s,n.id);
  const result=fight(setup);
  const soldiers=s.warfare.soldiers,units=s.warfare.units.length,enemy=war.enemySoldiers,score=war.score;
  const res=W.resolveObservedBattle(s,n.id,result);
  assert.ok(res.ok);
  assert.equal(W.battleStatus(s).active,false);
  assert.equal(s.warfare.battle.paused,false);
  const lost=Math.round(result.losses[0]*setup.menPerUnit);
  assert.ok(Math.abs((soldiers-s.warfare.soldiers)-lost)<=1,`阵亡 ${soldiers-s.warfare.soldiers} 应约等于 ${lost}`);
  const deadSpear=Math.round((result.fallen[0].spearman||0)*setup.menPerUnit),deadKnights=result.fallen[0].knight||0;
  assert.ok(units-s.warfare.units.length>=Math.min(units,deadSpear+deadKnights)-1);
  assert.equal(war.enemySoldiers,Math.max(0,enemy-Math.round(result.losses[1]*setup.menPerUnit)));
  assert.equal(war.score,Math.max(-100,Math.min(100,score+(result.winner==='player'?12:-12))));
  assert.equal(war.lastBattle.running,false);
  assert.equal(W.resolveObservedBattle(s,n.id,result).ok,false,'同一场战斗不能重复结算');
});

check('大军团按比例缩放成战场个体',()=>{
  const {s,n,war}=pendingBattle({knights:1,spearmen:10});
  war.lastBattle.engaged=2600;war.enemySoldiers=2400;
  const setup=W.fieldBattle(s,n.id);
  assert.ok(setup.menPerUnit>=4);
  const sprites=setup.roster.reduce((a,r)=>a+r.count,0)+setup.enemy.reduce((a,e)=>a+e.count,0);
  assert.ok(sprites<=1500,`战场个体 ${sprites}`);
});

check('首胜提升信任、降低厌战，谈判赔偿只转移一次',()=>{
  const {s,n,war}=pendingBattle();
  s.stability=70;s.warfare.weariness=6;n.foodStock=1000;
  W.fieldBattle(s,n.id);
  assert.equal(E.negotiate(s,n.id,'concession').ok,false);
  assert.ok(W.resolveObservedBattle(s,n.id,{winner:'player',losses:[0,1]}).ok);
  assert.equal(s.stability,73);
  assert.equal(s.warfare.weariness,4);
  assert.equal(war.score,12);
  const offer=E.warSummary(s).wars[0].offers.find(o=>o.id==='concession');
  assert.ok(offer.accepted);
  assert.equal(offer.amount,120);
  const food=s.resources.food;
  assert.ok(E.negotiate(s,n.id,'concession').ok);
  assert.equal(s.resources.food,food+120);
  assert.equal(n.foodStock,880);
  assert.equal(s.warfare.history[0].settlement.amount,120);
  assert.equal(E.negotiate(s,n.id,'concession').ok,false);
});

console.log(`battle integration checks passed (${passed})`);
