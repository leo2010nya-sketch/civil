import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const context=vm.createContext({window:{}});
vm.runInContext(await readFile(new URL('../battle.js',import.meta.url),'utf8'),context);
const B=context.window.CivilBattle;

/* 兵种数值与规则 */
assert.equal(B.TYPES.knight.name,'骑士');
assert.ok(B.TYPES.archer.range>B.TYPES.spearman.range);
assert.equal(Array.from(B.ORDER).slice(0,2).join(','),'infantry,spearman');

/* 编组展开为个体，属性偏差在 10% 以内 */
{
  const battle=B.createBattle({
    seed:7,
    player:[{type:'spearman',count:40,x:400,y:700}],
    enemy:[{type:'archer',count:30,x:1100,y:400}]
  });
  assert.equal(battle.units.length,70);
  const spears=battle.units.filter(u=>u.side===0);
  assert.equal(spears.length,40);
  for(const u of spears){
    assert.ok(u.maxHp>=34&&u.maxHp<=42,u.maxHp);
    assert.ok(u.attack>=13.5&&u.attack<=16.5,u.attack);
    assert.ok(Math.abs(u.x-400)<60&&Math.abs(u.y-700)<60);
  }
}

/* 同种子同结果 */
{
  const run=seed=>{
    const b=B.createBattle({seed,player:[{type:'spearman',count:60,x:700,y:800}],enemy:[{type:'infantry',count:55,x:900,y:350}]});
    B.advance(b,25);
    return JSON.stringify(b.result);
  };
  assert.equal(run(99),run(99));
  assert.notEqual(run(99),'null');
}

/* 同时结算：双方同 tick 出手则一起阵亡 */
{
  const b=B.createBattle({seed:1,player:[{type:'infantry',count:1,x:800,y:600}],enemy:[{type:'infantry',count:1,x:806,y:600}]});
  const [p,e]=b.units;
  p.hp=e.hp=1;p.attack=e.attack=999;p.speed=e.speed=0;p.cd=e.cd=0;
  for(let i=0;i<40&&b.status==='running';i++)B.step(b);
  assert.equal(p.alive,false);
  assert.equal(e.alive,false);
  assert.equal(b.result.winner,'draw');
  assert.equal(Array.from(b.result.losses).join(','),'1,1');
}

/* 速度提供闪避，上限 50% */
{
  const b=B.createBattle({seed:3,player:[{type:'infantry',count:6,x:780,y:600}],enemy:[{type:'infantry',count:6,x:840,y:600}]});
  for(const u of b.units){u.speed=.9;u.hp=u.maxHp=1e9;u.attack=1;u.cooldown=.12;}
  b.events.length=0;
  for(let i=0;i<600;i++)B.step(b);
  const dodge=b.events.filter(e=>e.type==='dodge').length;
  const hit=b.events.filter(e=>e.type==='hit').length;
  const rate=dodge/(dodge+hit);
  assert.ok(rate>.42&&rate<.58,`dodge rate ${rate}`);
}

/* 沙盘：落点任意，但不存在重叠，且被限制在己方区域 */
{
  const dep=B.createDeployment({seed:5,roster:[
    {type:'spearman',count:120},{type:'archer',count:80},{type:'knight',count:6,knight:true},
    {type:'shield',count:60},{type:'axeman',count:40}
  ]});
  const first=dep.tokens[0];
  const target=dep.tokens[1];
  const p=B.place(dep,first.id,1000,900);
  assert.ok(p.ok);
  B.place(dep,target.id,1000,900);
  assert.equal(B.overlaps(dep),0);
  const z=B.ZONE.player,f=dep.field;
  for(const t of dep.tokens.filter(t=>t.placed&&t.side===0)){
    assert.ok(t.x>=f.w*z.x0+t.r-1e-6&&t.x<=f.w*z.x1-t.r+1e-6);
    assert.ok(t.y>=f.h*z.y0+t.r-1e-6&&t.y<=f.h*z.y1-t.r+1e-6);
  }
  /* 坐标是连续的，不是网格 */
  const moved=B.move(dep,first.id,733.37,847.19);
  assert.ok(moved);
  assert.equal(B.overlaps(dep),0);
}

/* 阵型预设不重叠，且所有编组都落下 */
{
  for(const kind of ['line','wedge','square','skirmish']){
    const dep=B.createDeployment({seed:11,roster:[
      {type:'spearman',count:100},{type:'archer',count:70},{type:'shield',count:50},
      {type:'axeman',count:45},{type:'knight',count:5,knight:true},{type:'infantry',count:90}
    ]});
    B.autoDeploy(dep,'player',kind);
    assert.equal(dep.tokens.filter(t=>t.side===0&&t.placed).length,6,kind);
    assert.equal(B.overlaps(dep),0,kind);
  }
}

/* 大规模布阵仍能收敛 */
{
  const roster=Array.from({length:36},(_,i)=>({type:B.ORDER[i%B.ORDER.length],count:60+i}));
  const dep=B.createDeployment({seed:21,roster});
  B.autoDeploy(dep,'player','square');
  assert.ok(dep.field.w>B.FIELD.w,'大军团应扩大战场');
  assert.ok(Math.abs(dep.field.w/dep.field.h-B.FIELD.w/B.FIELD.h)<.01);
  assert.equal(B.overlaps(dep),0);
  assert.equal(B.deployStats(dep).men,roster.reduce((s,r)=>s+r.count,0));
}

/* 部署与战场坐标一一对应 */
{
  const dep=B.createDeployment({seed:31,roster:[{type:'spearman',count:30}]});
  B.place(dep,'t0',800,900);
  const [group]=B.groups(dep,0);
  assert.equal(group.x,dep.tokens[0].x);
  assert.equal(group.y,dep.tokens[0].y);
}

/* 视觉层级带迟滞，且与模拟解耦 */
{
  assert.equal(B.lodFor(30,'mid'),'close');
  assert.equal(B.lodFor(23,'close'),'close');
  assert.equal(B.lodFor(21,'close'),'mid');
  assert.equal(B.lodFor(12,'far'),'mid');
  assert.equal(B.lodFor(10,'far'),'far');
  assert.equal(B.lodFor(12,'mid'),'mid');
}

/* 千人级推进的开销 */
{
  const player=[],enemy=[];
  for(let i=0;i<12;i++){
    player.push({type:B.ORDER[i%B.ORDER.length],count:50,x:500+i*15,y:850});
    enemy.push({type:B.ORDER[(i+3)%B.ORDER.length],count:50,x:700+i*15,y:300});
  }
  const b=B.createBattle({seed:77,player,enemy});
  assert.equal(b.units.length,1200);
  const start=Date.now();
  for(let i=0;i<100;i++)B.step(b);
  const ms=Date.now()-start;
  assert.ok(ms<4000,`100 步用时 ${ms}ms`);
  assert.equal(b.status,'running');
}

/* 结束条件与战损一致 */
{
  const b=B.createBattle({seed:101,player:[{type:'axeman',count:40,x:700,y:800}],enemy:[{type:'archer',count:20,x:760,y:600}]});
  for(let i=0;i<20000&&b.status==='running';i++)B.step(b);
  assert.equal(b.status,'over');
  const [lossP,lossE]=b.result.losses;
  assert.equal(b.result.alive[0],b.initial[0]-lossP);
  assert.equal(b.result.alive[1],b.initial[1]-lossE);
  assert.ok(['player','enemy','draw'].includes(b.result.winner));
}

/* 地物不可穿越：士兵不会停在房屋占地内 */
{
  const house={x:800,y:560,r:60};
  const b=B.createBattle({seed:5,obstacles:[house],
    player:[{type:'infantry',count:60,x:800,y:820}],enemy:[{type:'infantry',count:60,x:800,y:300}]});
  for(let i=0;i<300;i++){
    B.step(b);
    for(const u of b.units)if(u.alive)assert.ok(Math.hypot(u.x-house.x,u.y-house.y)>=house.r+u.radius-.01,'unit inside obstacle');
  }
  assert.ok(B.aliveCount(b,0)<60||B.aliveCount(b,1)<60,'绕过房屋后仍能接战');
}

console.log('battle checks passed');
