(function(root){
'use strict';
/* 战场与布阵核心：不依赖 DOM，可在 node 中直接验证。
   坐标空间与主游戏一致，使用世界单位（战场默认 1600 × 1100）。 */

const FIELD={w:1600,h:1100};
const CELL=48;
const SIDE_PLAYER=0,SIDE_ENEMY=1;

const TYPES={
  infantry:  {name:'普通士兵',attack:7, defense:26,speed:.05,range:13,cooldown:1.45,radius:5,  pace:34},
  spearman:  {name:'枪兵',    attack:15,defense:38,speed:.05,range:18,cooldown:1.55,radius:5,  pace:32},
  archer:    {name:'弓兵',    attack:7, defense:18,speed:.05,range:120,minRange:46,cooldown:2.2,radius:4.4,pace:33},
  shield:    {name:'盾兵',    attack:7, defense:65,speed:.05,range:13,cooldown:1.85,radius:5.4,pace:28},
  axeman:    {name:'斧兵',    attack:22,defense:26,speed:.05,range:14,cooldown:1.75,radius:5.2,pace:32},
  heavy:     {name:'重甲兵',  attack:15,defense:50,speed:.10,range:14,cooldown:1.7, radius:5.4,pace:29},
  knight:    {name:'骑士',    attack:15,defense:65,speed:.20,range:20,cooldown:1.3, radius:8.5,pace:58,horse:true},
  /* 主游戏中的其余兵种：数值沿用 warfare.js，外观借用最接近的像素形象（art） */
  levy:      {name:'动员兵',  attack:6, defense:14,speed:.03,range:13,cooldown:1.6, radius:5,  pace:33,art:'infantry'},
  armored:   {name:'带甲士兵',attack:10,defense:38,speed:.10,range:13,cooldown:1.5, radius:5.2,pace:31,art:'heavy'},
  longbowman:{name:'长弓兵',  attack:15,defense:38,speed:.05,range:160,minRange:50,cooldown:2.4,radius:4.6,pace:32,art:'archer'},
  spearshield:{name:'枪盾兵', attack:10,defense:50,speed:.10,range:18,cooldown:1.6, radius:5.4,pace:29,art:'spearman'},
  cavalry:   {name:'骑兵',    attack:10,defense:26,speed:.40,range:18,cooldown:1.25,radius:8.2,pace:62,horse:true,art:'knight'}
};
const ORDER=['infantry','spearman','archer','shield','axeman','heavy','knight','levy','armored','longbowman','spearshield','cavalry'];
/* 像素形象所用的兵种键 */
function artOf(type){return (TYPES[type]&&TYPES[type].art)||type;}

function clamp(v,a,b){return v<a?a:v>b?b:v;}
function spacing(type){return (TYPES[type]||TYPES.infantry).radius*2+2.6;}
/* 编组在战场上的实际占地半径，沙盘棋子与它一致。 */
function footprint(type,count){return spacing(type)*.53*Math.sqrt(Math.max(1,count))+(TYPES[type]||TYPES.infantry).radius;}
function mulberry32(a){
  a=(a>>>0)||1;
  return function(){
    a=(a+0x6D2B79F5)|0;
    let t=Math.imul(a^(a>>>15),1|a);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
function seedOf(v){
  if(Number.isFinite(v))return v>>>0||1;
  let h=2166136261;const s=String(v??'civil');
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
  return (h>>>0)||1;
}
function key(x,y,cell){return Math.floor(x/cell)*4096+Math.floor(y/cell);}

/* ---------------------------------------------------------------- 战斗 --- */

function createBattle(options={}){
  const field={...(options.field||FIELD)};
  const terrainKind=options.terrainKind||'plain',defendingSide=options.defendingSide==='enemy'?SIDE_ENEMY:SIDE_PLAYER;
  const terrainPace={hill:[.58,.84],forest:[.76,.9],urban:[.78,.92],plain:[1,1]}[terrainKind]||[1,1];
  const terrainCover={hill:1.16,forest:1.1,urban:1.22,plain:1}[terrainKind]||1;
  const rng=mulberry32(seedOf(options.seed));
  const units=[];let id=0;
  const addGroup=(group,side)=>{
    const def=TYPES[group.type];
    if(!def)return;
    const paceFactor=terrainPace[side===defendingSide?1:0];
    const count=Math.max(0,Math.floor(group.count||0));
    if(!count)return;
    const gap=spacing(group.type);
    /* 骑士带队：队长站在阵心，队员按向日葵螺旋围绕 */
    if(group.knight&&group.type!=='knight'&&TYPES.knight){
      const k=TYPES.knight,s=group.knightStats||{};
      const maxHp=Math.max(1,Math.round((s.defense||k.defense)*(.9+rng()*.2)));
      units.push({
        id:id++,side,type:'knight',def:k,squad:group.id??null,leader:true,
        x:clamp(group.x,k.radius,field.w-k.radius),y:clamp(group.y+gap*.53*Math.sqrt(count)*.25,k.radius,field.h-k.radius),
        vx:0,vy:0,dx:0,dy:0,pace:k.pace*paceFactor,hp:maxHp,maxHp,
        attack:Math.round((s.attack||k.attack)*(.9+rng()*.2)*10)/10,
        speed:Math.min(.5,(s.speed||k.speed)*(.95+rng()*.1)),
        range:k.range,minRange:0,radius:k.radius,cooldown:k.cooldown,cd:rng()*k.cooldown,
        target:null,faceX:0,faceY:side===SIDE_PLAYER?-1:1,
        alive:true,deadAt:null,action:'idle',actionT:0,hurt:0,seed:rng()
      });
    }
    /* 已招募兵员带有装备加成，编组可覆盖兵种基础数值（取均值） */
    const baseAttack=group.attack||def.attack,baseDefense=group.defense||def.defense;
    for(let i=0;i<count;i++){
      /* 向日葵螺旋：密度均匀、没有网格感，外沿恰好落在沙盘棋子的半径内。 */
      const rr=gap*.53*Math.sqrt(i+.5),ang=i*2.39996;
      const ox=Math.cos(ang)*rr,oy=Math.sin(ang)*rr;
      const vary=()=>.9+rng()*.2;
      const maxHp=Math.max(1,Math.round(baseDefense*vary()));
      units.push({
        id:id++,side,type:group.type,def,squad:group.id??null,
        x:clamp(group.x+ox+(rng()-.5)*4,def.radius,field.w-def.radius),
        y:clamp(group.y+oy+(rng()-.5)*4,def.radius,field.h-def.radius),
        vx:0,vy:0,dx:0,dy:0,pace:def.pace*paceFactor,
        hp:maxHp,maxHp,
        attack:Math.round(baseAttack*vary()*10)/10,
        speed:Math.min(.5,def.speed*(.95+rng()*.1)),
        range:def.range,minRange:def.minRange||0,radius:def.radius,
        cooldown:def.cooldown,cd:rng()*def.cooldown,
        target:null,faceX:side===SIDE_PLAYER?0:0,faceY:side===SIDE_PLAYER?-1:1,
        alive:true,deadAt:null,action:'idle',actionT:0,hurt:0,
        seed:rng()
      });
    }
  };
  for(const group of options.player||[])addGroup(group,SIDE_PLAYER);
  for(const group of options.enemy||[])addGroup(group,SIDE_ENEMY);
  /* 房屋、树干等不可穿越的地物，以圆近似 */
  const obstacles=(options.obstacles||[]).filter(o=>o&&Number.isFinite(o.x)&&Number.isFinite(o.y)&&o.r>0)
    .map(o=>({x:o.x,y:o.y,r:o.r}));
  for(const u of units)escape(u,obstacles,field);
  const initial=[0,0];
  for(const u of units)initial[u.side]++;
  return {field,units,obstacles,initial,time:0,tick:0,status:'running',result:null,events:[],terrainKind,defendingSide,terrainCover,
    rng,buildHash:()=>buildHash(units)};
}

function escape(u,obstacles,field){
  for(const o of obstacles){
    const dx=u.x-o.x,dy=u.y-o.y,min=o.r+u.radius;
    const d2=dx*dx+dy*dy;
    if(d2>=min*min)continue;
    const d=Math.sqrt(d2)||1;
    const nx=d2?dx/d:Math.cos(u.seed*6.283),ny=d2?dy/d:Math.sin(u.seed*6.283);
    u.x=clamp(o.x+nx*min,u.radius,field.w-u.radius);
    u.y=clamp(o.y+ny*min,u.radius,field.h-u.radius);
  }
}

function buildHash(units){
  const map=new Map();
  for(const u of units){
    if(!u.alive)continue;
    const k=key(u.x,u.y,CELL);
    const arr=map.get(k);
    if(arr)arr.push(u);else map.set(k,[u]);
  }
  return map;
}

function nearestEnemy(u,hash,radius){
  let best=null,bestD=radius*radius;
  const r=Math.ceil(radius/CELL);
  const cx=Math.floor(u.x/CELL),cy=Math.floor(u.y/CELL);
  for(let gy=cy-r;gy<=cy+r;gy++){
    for(let gx=cx-r;gx<=cx+r;gx++){
      const arr=hash.get(gx*4096+gy);
      if(!arr)continue;
      for(let i=0;i<arr.length;i++){
        const o=arr[i];
        if(o.side===u.side||!o.alive)continue;
        const dx=o.x-u.x,dy=o.y-u.y,d=dx*dx+dy*dy;
        if(d<bestD){bestD=d;best=o;}
      }
    }
  }
  return best;
}

function centroid(units,side){
  let x=0,y=0,n=0;
  for(const u of units)if(u.alive&&u.side===side){x+=u.x;y+=u.y;n++;}
  return n?{x:x/n,y:y/n,n}:{x:0,y:0,n:0};
}

function attack(u,target,battle){
  battle.events.push({type:'attack',x:u.x,y:u.y,tx:target.x,ty:target.y,side:u.side,unit:u.type});
  u.action='attack';u.actionT=.34;
  u.cd=u.cooldown*(.85+battle.rng()*.3);
  battle.attacks.push({a:u,t:target,dmg:u.attack});
}

/* 出手与移动分开：同一 tick 内判定，双方同时结算，因此会一起阵亡。 */
function engage(battle,hash){
  for(const u of battle.units){
    if(!u.alive||u.cd>0)continue;
    let t=u.target;
    if(!t||!t.alive)t=u.target=nearestEnemy(u,hash,190);
    if(!t)continue;
    const dx=t.x-u.x,dy=t.y-u.y;
    const d2=dx*dx+dy*dy;
    const reach=u.range+t.radius;
    if(d2<=reach*reach&&(u.minRange?d2>=u.minRange*u.minRange:true))attack(u,t,battle);
  }
}

function think(battle,u,hash,centers){
  let t=u.target;
  if(!t||!t.alive){
    t=nearestEnemy(u,hash,190)||null;
    u.target=t;
  }
  let dx=0,dy=0,pace=u.pace;
  if(t){
    dx=t.x-u.x;dy=t.y-u.y;
    const d=Math.hypot(dx,dy)||1;
    u.faceX=dx/d;u.faceY=dy/d;
    const reach=u.range+t.radius;
    if(u.range>40){
      if(d<u.minRange){dx=-dx/d;dy=-dy/d;}
      else if(d>u.range*.9){dx/=d;dy/=d;}
      else{dx=0;dy=0;}
    }else{
      if(d>reach*.84){dx/=d;dy/=d;}
      else{dx=0;dy=0;}
    }
  }else{
    const c=centers[1-u.side];
    if(c.n){
      const gx=c.x-u.x,gy=c.y-u.y,d=Math.hypot(gx,gy)||1;
      dx=gx/d;dy=gy/d;
      u.faceX=dx;u.faceY=dy;
    }
  }
  u.dx=dx;u.dy=dy;u.pace=pace;
}

function integrate(battle,dt,hash){
  const {field}=battle;
  for(const u of battle.units){
    if(!u.alive)continue;
    let sx=0,sy=0;
    const cx=Math.floor(u.x/CELL),cy=Math.floor(u.y/CELL);
    for(let gy=cy-1;gy<=cy+1;gy++){
      for(let gx=cx-1;gx<=cx+1;gx++){
        const arr=hash.get(gx*4096+gy);
        if(!arr)continue;
        for(let i=0;i<arr.length;i++){
          const o=arr[i];
          if(o===u||!o.alive)continue;
          const ddx=u.x-o.x,ddy=u.y-o.y;
          const min=u.radius+o.radius+1.2;
          const d2=ddx*ddx+ddy*ddy;
          if(d2>0&&d2<min*min){
            const d=Math.sqrt(d2);
            const push=(min-d)/min;
            sx+=ddx/d*push;sy+=ddy/d*push;
          }
        }
      }
    }
    /* 迎面撞上地物时沿切线绕行 */
    let dx=u.dx,dy=u.dy;
    for(const o of battle.obstacles){
      const ox=u.x-o.x,oy=u.y-o.y,reach=o.r+u.radius+10;
      const d2=ox*ox+oy*oy;
      if(d2>reach*reach)continue;
      const d=Math.sqrt(d2)||1,nx=ox/d,ny=oy/d;
      const into=-(dx*nx+dy*ny);
      if(into>0){
        const side=(nx*dy-ny*dx)>=0?1:-1;
        dx+=nx*into;dy+=ny*into;
        dx+=-ny*side*into*.9;dy+=nx*side*into*.9;
      }
    }
    const vx=dx*u.pace+sx*30,vy=dy*u.pace+sy*30;
    const oldX=u.x,oldY=u.y;
    u.vx+=(vx-u.vx)*Math.min(1,dt*10);
    u.vy+=(vy-u.vy)*Math.min(1,dt*10);
    u.x=clamp(u.x+u.vx*dt,u.radius,field.w-u.radius);
    u.y=clamp(u.y+u.vy*dt,u.radius,field.h-u.radius);
    if(battle.obstacles.length)escape(u,battle.obstacles,field);
    u.cd-=dt;
    const cycle=TYPES[u.type]?.horse?22:14;
    u.gait=((u.gait??u.seed)+Math.hypot(u.x-oldX,u.y-oldY)/cycle)%1;
    if(Math.abs(u.faceX)>.22)u.look=Math.sign(u.faceX);
    u.hurt=Math.max(0,u.hurt-dt);
    if(u.actionT>0){u.actionT-=dt;if(u.actionT<=0)u.action='idle';}
  }
}

function resolve(battle){
  const hits=new Map();
  for(const {a,t,dmg} of battle.attacks){
    if(!a.alive||!t.alive)continue;
    const dodge=Math.min(.5,Math.max(0,t.speed));
    if(battle.rng()<dodge){
      battle.events.push({type:'dodge',x:t.x,y:t.y,side:t.side});
      continue;
    }
    const cover=t.side===battle.defendingSide?battle.terrainCover:1;
    hits.set(t,(hits.get(t)||0)+dmg/cover);
  }
  battle.attacks.length=0;
  for(const [t,dmg] of hits){
    if(!t.alive)continue;
    t.hp-=dmg;t.hurt=.22;
    battle.events.push({type:'hit',x:t.x,y:t.y,side:t.side,dmg});
    if(t.hp<=0){
      t.alive=false;t.deadAt=battle.time;t.hp=0;t.action='dead';
      battle.events.push({type:'death',x:t.x,y:t.y,side:t.side,type2:t.type});
    }
  }
}

function aliveCount(battle,side){
  let n=0;
  for(const u of battle.units)if(u.alive&&u.side===side)n++;
  return n;
}

function finish(battle){
  const [a,b]=[aliveCount(battle,SIDE_PLAYER),aliveCount(battle,SIDE_ENEMY)];
  const ratioA=battle.initial[0]?a/battle.initial[0]:0;
  const ratioB=battle.initial[1]?b/battle.initial[1]:0;
  const winner=ratioA===ratioB?'draw':ratioA>ratioB?'player':'enemy';
  battle.status='over';
  /* 按兵种统计阵亡，供主游戏从名册中移除对应兵员 */
  const fallen=[{},{}];
  for(const u of battle.units)if(!u.alive)fallen[u.side][u.type]=(fallen[u.side][u.type]||0)+1;
  battle.result={winner,alive:[a,b],losses:[battle.initial[0]-a,battle.initial[1]-b],fallen,time:battle.time};
  battle.events.push({type:'end',x:battle.field.w/2,y:battle.field.h/2,winner});
  return battle.result;
}

function step(battle,dt=.05){
  if(battle.status!=='running')return battle.result;
  dt=Math.min(.1,Math.max(.001,dt));
  battle.time+=dt;battle.tick++;
  battle.attacks=battle.attacks||[];
  const hash=buildHash(battle.units);
  const centers=[centroid(battle.units,SIDE_PLAYER),centroid(battle.units,SIDE_ENEMY)];
  for(const u of battle.units){
    if(!u.alive)continue;
    if((battle.tick+u.id)%3===0)think(battle,u,hash,centers);
  }
  integrate(battle,dt,hash);
  engage(battle,hash);
  resolve(battle);
  if(battle.tick%10===0){
    const a=aliveCount(battle,SIDE_PLAYER),b=aliveCount(battle,SIDE_ENEMY);
    const low=battle.initial[0]*.1,lowE=battle.initial[1]*.1;
    if(!a||!b||a<=low||b<=low||battle.time>=300)return finish(battle);
  }
  if(battle.events.length>400)battle.events.splice(0,battle.events.length-400);
  return null;
}

function advance(battle,seconds,dt=.05){
  const end=battle.time+seconds;
  while(battle.status==='running'&&battle.time<end)step(battle,dt);
  return battle.result;
}

/* ------------------------------------------------------------ 布阵沙盘 --- */

const ZONE={
  player:{x0:.05,x1:.95,y0:.56,y1:.93},
  enemy:{x0:.05,x1:.95,y0:.07,y1:.44}
};

function createDeployment(options={}){
  const field={...(options.field||FIELD)};
  const rng=mulberry32(seedOf(options.seed));
  const tokens=[];let id=0;
  const add=(entry,side)=>{
    const count=Math.max(0,Math.floor(entry.count||0));
    if(!count)return;
    const def=TYPES[entry.type]||TYPES.infantry;
    tokens.push({
      id:'t'+(id++),side,type:entry.type||'infantry',count,
      single:side===SIDE_PLAYER&&count===1&&!!entry.single&&!entry.knight,
      knight:!!entry.knight,knightName:entry.knightName||null,
      attack:entry.attack||null,defense:entry.defense||null,knightStats:entry.knightStats||null,
      r:footprint(entry.type||'infantry',count+(entry.knight&&entry.type!=='knight'?2:0)),
      x:0,y:0,placed:false,seed:rng()
    });
  };
  for(const entry of options.roster||[])add(entry,SIDE_PLAYER);
  for(const entry of options.enemy||[])add(entry,SIDE_ENEMY);
  /* 大军团放不进默认战场时，按占地等比放大战场（部署区至少留三分之二空地供调整）。 */
  if(!options.field){
    const zoneArea=(ZONE.player.x1-ZONE.player.x0)*(ZONE.player.y1-ZONE.player.y0)*field.w*field.h;
    let need=0;
    for(const side of [SIDE_PLAYER,SIDE_ENEMY]){
      const area=tokens.filter(t=>t.side===side).reduce((a,t)=>a+Math.PI*(t.r+2)**2,0);
      need=Math.max(need,area*3);
    }
    const k=Math.max(1,Math.sqrt(need/zoneArea));
    field.w=Math.round(field.w*k);field.h=Math.round(field.h*k);
  }
  const dep={field,tokens,rng};
  for(const t of tokens)if(t.side===SIDE_ENEMY)t.placed=true;
  if(!options.manualEnemy)autoDeploy(dep,'enemy','line');
  return dep;
}

function zoneOf(dep,side){
  const z=side===SIDE_PLAYER?ZONE.player:ZONE.enemy,f=dep.field;
  return {x0:f.w*z.x0,x1:f.w*z.x1,y0:f.h*z.y0,y1:f.h*z.y1};
}

function clampToken(dep,t){
  const z=zoneOf(dep,t.side);
  t.x=clamp(t.x,z.x0+t.r,z.x1-t.r);
  t.y=clamp(t.y,z.y0+t.r,z.y1-t.r);
}

function tokenAt(dep,x,y,ignore){
  let best=null,bestD=Infinity;
  for(const t of dep.tokens){
    if(!t.placed||t===ignore)continue;
    const d=Math.hypot(t.x-x,t.y-y);
    if(d<=t.r+6&&d<bestD){bestD=d;best=t;}
  }
  return best;
}

function place(dep,id,x,y){
  const t=dep.tokens.find(t=>t.id===id);
  if(!t)return {ok:false,message:'没有这个编队。'};
  if(t.side===SIDE_ENEMY)return {ok:false,message:'不能移动敌方部署。'};
  t.placed=true;t.x=x;t.y=y;clampToken(dep,t);
  relax(dep);
  return {ok:true,token:t};
}

const unledGroupSizes=[1,5,10];

function groupUnled(dep,id,count){
  const token=dep.tokens.find(t=>t.id===id);
  if(!token?.single||token.placed||!unledGroupSizes.includes(count))return null;
  const members=[token,...dep.tokens.filter(t=>t!==token&&t.single&&!t.placed&&t.type===token.type)].slice(0,count);
  if(members.length!==count)return null;
  if(count===1)return token;
  const selected=new Set(members);
  const group={...token,id:token.id+'-group',single:false,count,r:footprint(token.type,count),members};
  dep.tokens=dep.tokens.filter(t=>!selected.has(t));
  dep.tokens.push(group);
  return group;
}

function unplace(dep,id){
  const t=dep.tokens.find(t=>t.id===id);
  if(!t||t.side===SIDE_ENEMY)return false;
  if(t.members){
    dep.tokens.splice(dep.tokens.indexOf(t),1,...t.members);
    return true;
  }
  t.placed=false;relax(dep);return true;
}

function move(dep,id,x,y){
  const t=dep.tokens.find(t=>t.id===id);
  if(!t||!t.placed)return false;
  enhanceTarget(dep,t,x,y);
  relax(dep);
  return true;
}

function enhanceTarget(dep,t,x,y){
  if(t.side===SIDE_PLAYER){
    const z=zoneOf(dep,SIDE_PLAYER);
    t.x=clamp(x,z.x0+t.r,z.x1-t.r);
    t.y=clamp(y,z.y0+t.r,z.y1-t.r);
  }else{
    t.x=x;t.y=y;
  }
}

function relax(dep,passes=160){
  const tokens=dep.tokens.filter(t=>t.placed);
  const maxR=tokens.reduce((m,t)=>Math.max(m,t.r),10);
  const cell=maxR*2+12;
  for(let pass=0;pass<passes;pass++){
    const buckets=new Map();
    for(const t of tokens){
      const k=key(t.x,t.y,cell);
      const arr=buckets.get(k);
      if(arr)arr.push(t);else buckets.set(k,[t]);
    }
    let moved=0;
    for(const a of tokens){
      const cx=Math.floor(a.x/cell),cy=Math.floor(a.y/cell);
      for(let gy=cy-1;gy<=cy+1;gy++){
        for(let gx=cx-1;gx<=cx+1;gx++){
          const arr=buckets.get(gx*4096+gy);
          if(!arr)continue;
          for(const b of arr){
            if(b===a)continue;
            const dx=b.x-a.x,dy=b.y-a.y;
            let d=Math.hypot(dx,dy);
            const min=a.r+b.r+3;
            if(d<min){
              let nx=dx,ny=dy,nd=d;
              if(d<.001){
                const angle=(a.seed*6.283+b.seed*3.141)%6.283;
                nx=Math.cos(angle);ny=Math.sin(angle);nd=1;
              }
              const push=(min-(d<.001?0:d))*.5;
              /* 加一点侧滑，避免贴墙的棋子沿同一直线互相顶住 */
              const slip=(a.seed-b.seed)*.6;
              const ux=nx/nd,uy=ny/nd,px=-uy*slip,py=ux*slip;
              a.x-=(ux+px)*push;a.y-=(uy+py)*push;
              b.x+=(ux+px)*push;b.y+=(uy+py)*push;
              moved++;
            }
          }
        }
      }
    }
    for(const t of tokens)clampToken(dep,t);
    if(!moved)break;
  }
  return dep;
}

function overlaps(dep,epsilon=1){
  const tokens=dep.tokens.filter(t=>t.placed);
  let bad=0;
  for(let i=0;i<tokens.length;i++)for(let j=i+1;j<tokens.length;j++){
    const a=tokens[i],b=tokens[j];
    if(Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r+3-epsilon)bad++;
  }
  return bad;
}

function formation(kind,tokens,center){
  const list=[...tokens].sort((a,b)=>b.r-a.r);
  const n=list.length;
  const maxR=list.reduce((m,t)=>Math.max(m,t.r),12);
  const gap=maxR*2+10;
  const out=[];
  if(kind==='wedge'){
    let row=0,index=0,placedN=0;
    while(placedN<n){
      const count=row+1;
      for(let i=0;i<count&&placedN<n;i++){
        out.push({x:center.x+(i-(count-1)/2)*gap,y:center.y-row*gap*.85});
        placedN++;
      }
      row++;
    }
  }else if(kind==='square'){
    const cols=Math.max(1,Math.ceil(Math.sqrt(n)));
    const rows=Math.ceil(n/cols);
    for(let i=0;i<n;i++){
      const col=i%cols,row=Math.floor(i/cols);
      out.push({x:center.x+(col-(cols-1)/2)*gap,y:center.y+(row-(rows-1)/2)*gap*.8});
    }
  }else if(kind==='skirmish'){
    const cols=Math.max(1,Math.ceil(Math.sqrt(n*1.6)));
    const rows=Math.ceil(n/cols);
    for(let i=0;i<n;i++){
      const col=i%cols,row=Math.floor(i/cols);
      const jitter=((i*37)%11)/11-.5;
      out.push({x:center.x+(col-(cols-1)/2)*gap*1.5+jitter*gap*.6,
        y:center.y+(row-(rows-1)/2)*gap*1.1+jitter*gap*.4});
    }
  }else{
    const perRow=Math.min(n,Math.max(3,Math.ceil(Math.sqrt(n*2.2))));
    for(let i=0;i<n;i++){
      const row=Math.floor(i/perRow),col=i%perRow;
      const inRow=Math.min(perRow,n-row*perRow);
      out.push({x:center.x+(col-(inRow-1)/2)*gap,y:center.y+row*gap*.8});
    }
  }
  return out;
}

function withdrawAll(dep){
  const tokens=[];
  for(const t of dep.tokens){
    if(t.side===SIDE_ENEMY){tokens.push(t);continue;}
    for(const member of t.members||[t]){
      member.placed=false;
      tokens.push(member);
    }
  }
  dep.tokens=tokens;
}

function regroup(dep,size){
  withdrawAll(dep);
  if(size===1)return;
  const pools=new Map(),tokens=[];
  for(const t of dep.tokens){
    if(!t.single){tokens.push(t);continue;}
    if(!pools.has(t.type))pools.set(t.type,[]);
    pools.get(t.type).push(t);
  }
  for(const pool of pools.values()){
    for(let i=0;i<pool.length;i+=size){
      const members=pool.slice(i,i+size),t=members[0],count=members.length;
      tokens.push(count===1?t:{...t,id:t.id+'-group',single:false,count,r:footprint(t.type,count),members});
    }
  }
  dep.tokens=tokens;
}

function autoDeploy(dep,side,kind='line',size){
  side=side==='enemy'||side===SIDE_ENEMY?SIDE_ENEMY:SIDE_PLAYER;
  if(side===SIDE_PLAYER&&unledGroupSizes.includes(size))regroup(dep,size);
  const tokens=dep.tokens.filter(t=>t.side===side);
  if(!tokens.length)return dep;
  const z=zoneOf(dep,side);
  const center={x:(z.x0+z.x1)/2,y:side===SIDE_PLAYER?z.y1-(z.y1-z.y0)*.42:z.y0+(z.y1-z.y0)*.42};
  if(side===SIDE_ENEMY)center.y=z.y0+(z.y1-z.y0)*.5;
  let points=formation(kind,tokens,center);
  /* 玩家阵型按部署区宽高分别收紧，保留可用的横向间距 */
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const maxR=tokens.reduce((m,t)=>Math.max(m,t.r),0);
  const spanX=Math.max(...xs)-Math.min(...xs),spanY=Math.max(...ys)-Math.min(...ys);
  const fitX=(z.x1-z.x0-maxR*2)/Math.max(1,spanX),fitY=(z.y1-z.y0-maxR*2)/Math.max(1,spanY);
  const mx=(Math.max(...xs)+Math.min(...xs))/2,my=(Math.max(...ys)+Math.min(...ys))/2;
  if(side===SIDE_PLAYER){
    const kx=Math.min(1,fitX),ky=Math.min(1,fitY);
    points=points.map(p=>({x:center.x+(p.x-mx)*kx,y:(z.y0+z.y1)/2+(p.y-my)*ky}));
  }else{
    const k=Math.min(1,fitX,fitY);
    if(k<1)points=points.map(p=>({x:center.x+(p.x-mx)*k,y:center.y+(p.y-my)*k}));
  }
  if(side===SIDE_PLAYER){
    const rank={shield:0,heavy:0,spearshield:0,spearman:1,archer:3,longbowman:3};
    tokens.sort((a,b)=>(rank[a.type]??2)-(rank[b.type]??2)||b.count-a.count);
    points.sort((a,b)=>a.y-b.y||Math.abs(a.x-center.x)-Math.abs(b.x-center.x));
  }
  tokens.forEach((t,i)=>{
    t.placed=true;
    t.x=points[i].x;t.y=points[i].y;
    clampToken(dep,t);
  });
  relax(dep);
  return dep;
}

function deployStats(dep){
  let men=0,tokens=0,knights=0;
  for(const t of dep.tokens){
    if(t.side!==SIDE_PLAYER)continue;
    if(t.placed){tokens++;men+=t.count;if(t.knight)knights++;}
  }
  return {men,tokens,knights};
}

function groups(dep,side){
  return dep.tokens.filter(t=>t.side===side&&t.placed).map(t=>({
    id:t.id,type:t.type,count:t.count,x:t.x,y:t.y,knight:t.knight,
    attack:t.attack,defense:t.defense,knightStats:t.knightStats
  }));
}

/* -------------------------------------------------------------- 渲染尺 --- */

/* 视觉层级只由屏幕上的精灵高度决定，模拟始终按个体推进。 */
function lodFor(height,prev){
  const close=prev==='close'?22:26;
  const mid=prev==='mid'?9:11;
  if(height>=close)return 'close';
  if(height>=mid)return 'mid';
  return 'far';
}

const CivilBattle={
  FIELD,TYPES,ORDER,SIDE_PLAYER,SIDE_ENEMY,ZONE,
  createBattle,step,advance,aliveCount,
  createDeployment,place,unplace,withdrawAll,move,tokenAt,relax,overlaps,formation,autoDeploy,deployStats,groups,footprint,groupUnled,unledGroupSizes,
  lodFor,seedOf,mulberry32,artOf
};
root.CivilBattle=CivilBattle;
if(typeof module!=='undefined'&&module.exports)module.exports=CivilBattle;
})(typeof window!=='undefined'?window:globalThis);
