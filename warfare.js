(function(root){
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
  const goals=[{id:'security',name:'边境安全',description:'稳定边境并结束冲突。'},{id:'commerce',name:'商业通行',description:'争取二十年贸易安排，对方对本国出口关税最高 2%。'},{id:'territory',name:'取得领土',description:'战分达到 40 可议和取得目标城。达到 60 或获胜并耗尽对方兵力，可吞并全境。'}];
  const levels=[{id:'none',name:'解散',fraction:0},{id:'levy',name:'地方征召',fraction:.025},{id:'army',name:'常备动员',fraction:.065},{id:'mass',name:'全面动员',fraction:.1}];
  let hooks={};
  const currency=s=>root.CivilStatecraft.currencyShare(s)>0;
  const faction=s=>root.CivilSociety?.cultureSummary(s)?.warSupport??s.stability;
  function initialize(s){
    s.warfare ||= {level:'none',soldiers:0,weariness:0,supply:1,wars:[],history:[]};
    const w=s.warfare;if(w.level==='total'||w.level==='mass'){w.level='mass';w.soldiers=Math.min(w.soldiers,s.population*.1);}if(w.level==='custom'&&w.ratio>.1)w.ratio=.1;w.totals ||= {food:0,wood:0,treasury:0,losses:0,enemyLosses:0,battles:0};w.wars ||= [];w.history ||= [];w.supply??=1;w.productionLaw??='professional';w.items??={weapons:{},goods:0};w.battle??={paused:false};w.items.weapons??={};w.units??=[];w.totals.iron??=0;w.totals.copper??=0;w.weariness??=0;
    const weapons=w.items.weapons;
    if(weapons.bow||weapons.spear){
      s.resources.tools=(s.resources.tools||0)+(weapons.bow||0);
      weapons.medium||={};
      weapons.medium.standard=(weapons.medium.standard||0)+(weapons.spear||0);
    }
    delete weapons.bow;
    delete weapons.spear;
    weapons.medium??={};
    weapons.high??={};
    for(const grade of ['medium','high'])for(const [material,v] of Object.entries(weapons[grade])){
      if(!Number.isInteger(v))weapons[grade][material]=root.CivilLogistics.whole(s,grade+material,v);
    }
    for(const key of ['horses','goods']){
      w.items[key]??=0;
      if(!Number.isInteger(w.items[key]))w.items[key]=root.CivilLogistics.whole(s,key,w.items[key]);
    }
    if(w.level!=='custom'&&!levels.some(l=>l.id===w.level))w.level='none';
    w.soldiers=clamp(w.soldiers||0,0,s.population);
    for(const n of s.neighbors||[]){n.truceUntil??=0;n.foodStock??=n.population*3;n.warExhaustion??=0;}
    for(const war of w.wars){war.goal ||= {type:'security'};war.enemyGoal ||= {type:'security'};war.goalChosen ??= true;war.formal ??= true;war.reason ||= reasonFor(war.aggressor?war.goal:war.enemyGoal,war.aggressor?'宣战':'对方宣战');}
    return w;
  }
  function reasonFor(goal,initiator='对方宣战'){
    if(goal?.type==='territory')return initiator+'：争夺目标城市';
    if(goal?.type==='commerce')return initiator+'：争取商业通行';
    return initiator+'：要求边境安全';
  }
  function support(s){return clamp(s.stability*.65+faction(s)*.35-initialize(s).weariness*.45,5,100);}
  const unitDefinitions={
    archer:     {name:'弓兵',weapon:'low',attack:7,defense:18,speed:.05,range:3},
    spearman:   {name:'枪兵',weapon:'medium',attack:15,defense:38,speed:.05},
    infantry:   {name:'普通士兵',weapon:'low',attack:7,defense:26,speed:.05},
    shield:     {name:'盾兵',weapon:'medium',attack:7,defense:65,speed:.05},
    armored:    {name:'带甲士兵',weapon:'medium',attack:10,defense:38,speed:.10},
    axeman:     {name:'斧兵',weapon:'medium',attack:22,defense:26,speed:.05},
    longbowman: {name:'长弓兵',weapon:'medium',attack:15,defense:38,speed:.05,range:4},
    spearshield:{name:'枪盾兵',weapon:'medium',cost:2,attack:10,defense:50,speed:.10},
    cavalry:    {name:'骑兵',weapon:'high',attack:10,defense:26,speed:.40,horse:true},
    heavy:      {name:'重甲兵',weapon:'high',attack:15,defense:50,speed:.10},
    knight:     {name:'骑士',weapon:'high',cost:5,attack:15,defense:65,speed:.20,horse:true}
  };
  const weaponNames={low:'低等武器（工具）',medium:'中等武器',high:'高等武器'};
  const materials={
    standard:{name:'普通',attack:1,defense:1},
    copper:{name:'铜制',attack:1.10,defense:1.05},
    iron:{name:'铁制',attack:1.20,defense:1.10}
  };
  const horseRate=1, goodsRate=2;
  const stock=(s,w,grade,material)=>grade==='low'?s.resources.tools||0:w.items.weapons[grade]?.[material]||0;
  function recruitmentLimit(s,w,type,d,material,available,knights){
    if(type==='knight'){
      if(!s.nobles?.established)return {max:0,reason:'需要贵族体系'};
      if(s.unrest?.noble?.refusing)return {max:0,reason:'贵族拒绝征召'};
      const slots=Math.floor(s.population/1000)-knights;
      if(slots<=0)return {max:0,reason:'每 1000 人口可招募一名骑士'};
      available=Math.min(available,slots);
    }
    const weapons=Math.floor((stock(s,w,d.weapon,material)+1e-9)/(d.cost||1));
    if(available<=0)return {max:0,reason:'没有可用兵员'};
    if(!weapons)return {max:0,reason:'武器库存不足'};
    const horses=d.horse?Math.floor(w.items.horses+1e-9):available;
    if(!horses)return {max:0,reason:'马匹库存不足'};
    return {max:Math.min(available,weapons,horses),reason:''};
  }
  function itemSummary(s){
    const w=initialize(s),counts={};
    for(const b of s.buildings)if(b.status==='complete')counts[b.type]=(counts[b.type]||0)+(b.size||1);
    const available=Math.max(0,Math.floor(w.soldiers)-w.units.length);
    const knights=w.units.filter(u=>u.type==='knight').length;
    const equipment=Object.entries(weaponNames).flatMap(([grade,name])=>{
      const metals=grade==='low'?['standard']:['copper','iron'];
      if(grade==='medium'&&stock(s,w,grade,'standard')>0)metals.unshift('standard');
      return metals.map(material=>({grade,material,name:grade==='low'?name:materials[material].name+name,
        stock:stock(s,w,grade,material),rate:grade==='low'?(s.storage?.last?.gross?.tools||0):
          (s.storage?.last?.toolProduction?.[material]||0)/(grade==='medium'?10:100)}));
    });
    const recruits=Object.entries(unitDefinitions).map(([id,d])=>({id,...d,weaponName:weaponNames[d.weapon],
      options:equipment.filter(e=>e.grade===d.weapon).map(e=>({...e,...recruitmentLimit(s,w,id,d,e.material,available,knights)}))}));
    const horses={id:'horse',name:'马匹',workshop:'horsefarm',stock:w.items.horses,rate:(counts.horsefarm||0)*horseRate};
    return {trees:[{id:'buildings',name:'建筑树',items:(root.CivilEngine.buildings||[]).filter(b=>b.id!=='fire').map(b=>({id:b.id,name:b.name,unlocked:b.requiredKnowledge<=s.knowledge}))},
      {id:'items',name:'物品树',items:[...equipment,horses,
        {id:'household',name:'生活用品',workshop:'workshop',rate:(counts.workshop||0)*goodsRate,bonus:'满意度'}]}],
      equipment,horses,recruits,knights,knightLimit:Math.floor(s.population/1000),
      units:w.units.map(u=>({...u,name:unitDefinitions[u.type]?.name||u.type})),available};
  }
  function produceWeapons(s,material,tools){
    const weapons=initialize(s).items.weapons;
    weapons.medium[material]=(weapons.medium[material]||0)+root.CivilLogistics.whole(s,'medium'+material,tools/10);
    weapons.high[material]=(weapons.high[material]||0)+root.CivilLogistics.whole(s,'high'+material,tools/100);
  }
  function produceItems(s,dt){
    const w=initialize(s);
    for(const b of s.buildings){
      if(b.status!=='complete')continue;
      if(b.type==='horsefarm')w.items.horses+=root.CivilLogistics.whole(s,'horses',(b.size||1)*horseRate*dt);
      if(b.type==='workshop')w.items.goods+=root.CivilLogistics.whole(s,'goods',(b.size||1)*goodsRate*dt);
    }
  }
  function recruitUnit(s,type,count=1,material){
    if(!Object.hasOwn(unitDefinitions,type)||!Number.isSafeInteger(count)||count<1)
      return {ok:false,message:'兵种或招募数量无效。'};
    const w=initialize(s),d=unitDefinitions[type],available=Math.floor(w.soldiers)-w.units.length;
    const knights=type==='knight'?w.units.filter(u=>u.type==='knight').length:0;
    material??=d.weapon==='low'?'standard':Object.keys(materials).find(m=>stock(s,w,d.weapon,m)+1e-9>=count*(d.cost||1))||'iron';
    if(!Object.hasOwn(materials,material)||(d.weapon==='low'&&material!=='standard'))
      return {ok:false,message:'装备材质无效。'};
    const limit=recruitmentLimit(s,w,type,d,material,available,knights);
    if(count>limit.max)return {ok:false,message:limit.reason||`当前最多可招募 ${limit.max} 人。`};
    const cost=count*(d.cost||1);
    if(d.weapon==='low')s.resources.tools=Math.max(0,s.resources.tools-cost);
    else w.items.weapons[d.weapon][material]=Math.max(0,w.items.weapons[d.weapon][material]-cost);
    if(d.horse)w.items.horses=Math.max(0,w.items.horses-count);
    addTrainedUnits(s,w,type,count,material);
    return {ok:true,message:`已招募 ${count} 名${d.name}`};
  }
  function addTrainedUnits(s,w,type,count,material){
    const d=unitDefinitions[type];
    for(let i=0;i<count;i++){
      const id='unit-'+hooks.random(s).toString(36).slice(2);
      const attack=d.attack*materials[material].attack*(.9+hooks.random(s)*.2);
      const defense=d.defense*materials[material].defense*(.9+hooks.random(s)*.2);
      w.units.push({id,type,material,attack,defense,maxDefense:defense,speed:d.speed});
    }
  }
  function inheritedGuard(s){
    const w=initialize(s);
    addTrainedUnits(s,w,'knight',3,'iron');
    for(const type of ['spearman','shield','armored','axeman','longbowman','spearshield']){
      addTrainedUnits(s,w,type,10,'iron');
    }
    w.soldiers=w.units.length;
    w.level='custom';
    w.ratio=(w.soldiers+1)/s.population;
  }
  function target(s){const fraction=initialize(s).level==='custom'?s.warfare.ratio:levels.find(l=>l.id===s.warfare.level)?.fraction||0;return fraction?Math.max(s.population>=1?1:0,Math.floor(s.population*fraction*(s.unrest?.noble.refusing?1-(s.nobles?.influence||0)*.005:1))):0;}
  function costs(s){
    const w=initialize(s),active=w.wars.length>0;
    const fronts=1+Math.max(0,w.wars.length-1)*.35;
    const recruiting=Math.max(0,target(s)-w.soldiers)*.3;
    return {ironCost:w.soldiers*(active?.035:.012),foodCost:w.soldiers*(active?.55*fronts:.17)+recruiting*.12,woodCost:w.soldiers*(active?.12*fronts:.025)+recruiting*.03,treasuryCost:currency(s)?(w.soldiers*(active?.35*fronts:.1)+recruiting*.05)*root.CivilStatecraft.currencyShare(s):0};
  }
  function alliedSupport(s,war){
    if(war.aggressor)return 0;
    return Math.min(.3,(s.neighbors||[]).filter(n=>n.id!==war.nationId&&n.militaryAlliance?.until>s.elapsed&&!isEnemy(s,n)&&n.resources?.food>n.population*.5).reduce((v,n)=>v+Math.min(.15,n.population/Math.max(1,s.population)*.06),0));
  }
  function isEnemy(s,n){return s.warfare?.wars.some(w=>w.nationId===n.id);}
  const garrisonCapacity = {barracks:40,watchtower:12,castle:80};
  function garrisonEntries(s){
    const assignments=s.warfare.garrisons;
    if(!assignments)return [];
    let available=Math.floor(s.warfare.soldiers);
    const entries=[];
    for(const id of Object.keys(assignments)){
      const building=s.buildings.find(b=>b.id===id&&b.status==='complete');
      const capacity=building?garrisonCapacity[building.type]:0;
      const count=Math.min(available,capacity||0,Math.max(0,Math.floor(assignments[id])||0));
      if(count){entries.push({building,count});assignments[id]=count;available-=count;}
      else delete assignments[id];
    }
    return entries;
  }
  function garrisonStatus(s,building){
    const capacity=building.status==='complete'&&garrisonCapacity[building.type];
    if(!capacity)return null;
    const w=initialize(s),entries=garrisonEntries(s);
    const count=entries.find(entry=>entry.building===building)?.count||0;
    const free=Math.floor(w.soldiers)-entries.reduce((sum,entry)=>sum+entry.count,0);
    return {capacity,count,free,maximum:Math.min(capacity,count+free)};
  }
  function setGarrison(s,id,count){
    const building=s.buildings.find(b=>b.id===id);
    const status=building&&garrisonStatus(s,building);
    if(!status||!Number.isInteger(count)||count<0||count>status.maximum)
      return {ok:false,message:'驻军人数超出建筑容量或可调配兵力。'};
    const assignments=s.warfare.garrisons||=(Object.create(null));
    if(count)assignments[id]=count;
    else delete assignments[id];
    return {ok:true,message:count?'驻军已调整':'驻军已撤回'};
  }
  function battleForces(s,war){
    const n=s.neighbors.find(n=>n.id===war.nationId);
    const home=s.settlements.find(c=>c.id===war.enemyGoal?.cityId)||
      (n&&s.settlements.reduce((nearest,c)=>Math.hypot(c.x-n.x,c.y-n.y)<Math.hypot(nearest.x-n.x,nearest.y-n.y)?c:nearest,s.settlements[0]));
    let stationed=0;
    const defenders=[];
    for(const {building,count} of garrisonEntries(s)){
      stationed+=count;
      if(!war.aggressor&&home&&building.settlementId===home.id)defenders.push({building,count});
    }
    const allied=(war.participants?.player||[]).reduce((sum,id)=>sum+Math.floor((s.neighbors.find(x=>x.id===id)?.population||0)*.045),0);
    return {home,defenders,local:defenders.reduce((sum,entry)=>sum+entry.count,0),allied,
      field:(s.warfare.soldiers-stationed)/Math.max(1,s.warfare.wars.length)};
  }
  function battleTerrain(s,war,forces){
    const n=s.neighbors.find(n=>n.id===war.nationId),home=forces.home;
    if(!war.aggressor||war.goal?.type==='territory')return 'urban';
    const p=home&&n&&root.CivilTerrain?.sample((home.x+n.x)/2,(home.y+n.y)/2,s.seed,s.geographyVersion||1);
    return p?.mountain||p?.landform==='hill'||p?.landform==='mountain'?'hill':p?.forest?'forest':'plain';
  }
  function probability(s,war,forces=battleForces(s,war)){
    const w=initialize(s),n=s.neighbors.find(n=>n.id===war.nationId);
    if(!n)return .5;
    if(forces.field+forces.local+(forces.allied||0)<1)return 0;
    if(war.enemySoldiers+(war.alliedForce||0)<1)return 1;
    const force=Math.sqrt((forces.field+forces.local*1.5+(forces.allied||0)*1.2+15)/(war.enemySoldiers+(war.alliedForce||0)+15));
    const readiness=combatReadiness(s,war,forces);
    return clamp(.5+Math.log(force)*.24+readiness,.07,.93);
  }
  function combatReadiness(s,war,forces){
    const w=s.warfare,n=s.neighbors.find(n=>n.id===war.nationId);
    const tech=1+Math.log1p(Math.max(0,s.knowledge))/5+(s.industrialized?.55:0);
    const enemyTech=1+Math.log1p(Math.max(0,n.technology??110))/5;
    const home=forces.home;
    const foreignCity=(n.cities||[]).find(c=>c.id===war.goal?.cityId)||(n.cities||[])[0];
    const enemyDefense=(foreignCity?.assets||[]).filter(b=>b.status==='complete').reduce((v,b)=>v+(root.CivilEngine.buildings.find(d=>d.id===b.type)?.defense||0)*(b.segment?(b.type==='wall'?.25:1/3):b.size||1),0);
    const defense=war.aggressor?-Math.min(70,enemyDefense)/300:(hooks.defenseAt?.(s,home?.x??n.x,home?.y??n.y)||0)/240;
    const terrain=battleTerrain(s,war,forces),terrainEdge=terrain==='urban'?.105:terrain==='hill'?.075:terrain==='forest'?.045:0;
    return Math.log(tech*(root.CivilEngine?.technologySummary(s).combat||1)/(enemyTech*(root.CivilEngine?.technologySummary(n).combat||1)))*.24+(support(s)-55)/260+(w.supply-.8)*.25-((war.enemySupply??.8)-.8)*.25+defense+(war.aggressor?-terrainEdge:terrainEdge)+(w.productionLaw==='militia'?-.06:0)+(n.military?.productionLaw==='militia'?.06:0)+alliedSupport(s,war);
  }
  const defaultPositions=Array.from({length:8},(_,i)=>({x:1+i%4*2,y:5+Math.floor(i/4)*2}));
  function simulateBattle(s,war,forces){
    const w=initialize(s);
    const terrain=battleTerrain(s,war,forces),defending=war.aggressor?'enemy':'player';
    const alliedEnemy=war.alliedForce||0;
    const ownEngaged=forces.field+forces.local;
    const engaged=ownEngaged+(forces.allied||0);
    function units(positions,count,side){
      const size=Math.min(positions.length,Math.floor(count));
      const occupied=side==='player'?[...positions.filter(p=>p.unitId),...positions.filter(p=>!p.unitId)]:positions;
      return occupied.slice(0,size).map((point,index)=>{
        const trained=side==='player'&&point.unitId?w.units.find(u=>u.id===point.unitId):null;
        const base=trained||{id:side+index,attack:8,defense:10,maxDefense:10,speed:.01};
        const definition=trained&&unitDefinitions[trained.type];
        return {...point,id:base.id,side,name:definition?.name,men:count/size,initial:count/size,attack:base.attack,defense:base.defense,maxDefense:base.maxDefense,speed:definition?.speed??base.speed,range:definition?.range??1.15};
      });
    }
    const friendly=units(defaultPositions,engaged,'player');
    const enemy=units(Array.from({length:20},(_,i)=>({x:4+i%5,y:5+Math.floor(i/5)})),war.enemySoldiers+alliedEnemy,'enemy');
    const groups=[friendly,enemy],frames=[];
    const readiness=clamp(combatReadiness(s,war,forces),-.45,.45);
    const strength=[Math.exp(readiness*2)*(1+.5*forces.local/Math.max(1,engaged)),Math.exp(-readiness*2)];
    const terrainBonus={plain:1,forest:1.12,hill:1.18,urban:1.24}[terrain];
    const snapshot=()=>frames.push(groups.flat().map(({id,side,name,x,y,men,initial,attack,defense,maxDefense})=>({id,side,name,x,y,men,initial,attack,defense,maxDefense})));
    const remaining=group=>group.reduce((sum,unit)=>sum+unit.men,0);
    snapshot();
    for(let round=0;round<60&&remaining(friendly)>.01&&remaining(enemy)>.01;round++){
      const damage=new Map();
      for(const [side,group] of groups.entries()){
        for(const unit of group){
          if(unit.men<=0)continue;
          let nearest,distance=Infinity;
          for(const opponent of groups[1-side]){
            if(opponent.men<=0)continue;
            const gap=Math.hypot(opponent.x-unit.x,opponent.y-unit.y);
            if(gap<distance){nearest=opponent;distance=gap;}
          }
          if(!nearest)continue;
          if(distance<=unit.range){
            if(hooks.random(s)>=nearest.speed){
              const hit=unit.attack*strength[side]/(side===(defending==='player'?0:1)?terrainBonus:1);
              damage.set(nearest,(damage.get(nearest)||0)+hit);
            }
          }else{
            const attacking=side!==(defending==='player'?0:1);
            const pace=terrain==='hill'?(attacking?.12:.22):terrain==='forest'?(attacking?.15:.22):terrain==='urban'?(attacking?.16:.23):.24;
            unit.nextX=unit.x+(nearest.x-unit.x)*pace/distance;
            unit.nextY=unit.y+(nearest.y-unit.y)*pace/distance;
          }
        }
      }
      for(const unit of groups.flat()){
        unit.x=unit.nextX??unit.x;
        unit.y=unit.nextY??unit.y;
        delete unit.nextX;
        delete unit.nextY;
        const hit=damage.get(unit)||0;
        unit.defense-=hit;
        if(unit.defense<=0)unit.men=0;
      }
      snapshot();
      if(remaining(friendly)<=engaged*.6||remaining(enemy)<=war.enemySoldiers*.6)break;
    }
    const playerRemaining=friendly.reduce((sum,u)=>sum+(u.men>0?u.initial:0),0),enemyRemaining=enemy.reduce((sum,u)=>sum+(u.men>0?u.initial:0),0);
    const won=friendly.length>0&&(!enemy.length||
      playerRemaining/engaged>enemyRemaining/war.enemySoldiers);
    const totalPlayerLoss=Math.max(0,engaged-playerRemaining),totalEnemyLoss=Math.max(0,war.enemySoldiers+alliedEnemy-enemyRemaining);
    return {won,frames,losses:totalPlayerLoss*ownEngaged/Math.max(1,engaged),alliedLosses:totalPlayerLoss*(forces.allied||0)/Math.max(1,engaged),enemyLosses:totalEnemyLoss*war.enemySoldiers/Math.max(1,war.enemySoldiers+alliedEnemy),enemyAlliedLosses:totalEnemyLoss*alliedEnemy/Math.max(1,war.enemySoldiers+alliedEnemy),terrain};
  }
  function goalLabel(s,goal,n){const d=goals.find(g=>g.id===goal?.type);const c=(n?.cities||s.settlements||[]).find(c=>c.id===goal?.cityId);return (d?.name||'边境安全')+(c?' · '+c.name:'');}
  function validateGoal(s,n,input){const goal=typeof input==='string'?{type:input}:input||{type:'security'};if(!goals.some(g=>g.id===goal.type))return null;if(goal.type==='territory'&&!n.cities?.some(c=>c.id===goal.cityId))return null;return {type:goal.type,...(goal.type==='territory'?{cityId:goal.cityId}:{})};}
  function setWarGoal(s,id,input){const war=initialize(s).wars.find(w=>w.nationId===id),n=s.neighbors.find(n=>n.id===id);if(!war||!n||war.aggressor||war.goalChosen||war.lastBattle)return {ok:false,message:'本场战争目标已确定。'};const goal=validateGoal(s,n,input);if(!goal)return {ok:false,message:'请选择有效战争目标与城市。'};war.goal=goal;war.goalChosen=true;return {ok:true,message:'应战目标已确定'};}
  function objective(s,n,goal,winner){
    if(goal.type==='territory'){
      if(winner==='player')return root.CivilTerritory.acquireCities(s,n,[goal.cityId],'战争领土条约');
      return root.CivilTerritory.releaseCity(s,goal.cityId,n,'war');
    }
    if(goal.type==='commerce'){n.commercialTreaty={beneficiary:winner,until:s.elapsed+20};n.tradeOpen=true;n.embargo=false;n.relation=Math.max(55,n.relation);n.tension=Math.min(25,n.tension);return {ok:true,message:'二十年商业条约已生效'};}
    n.tension=Math.min(20,n.tension);return {ok:true,message:'边境安全约定已生效'};
  }
  function decisiveVictory(war){
    return war.score>=60 || (war.enemySoldiers<1 && war.lastBattle?.won && !war.lastBattle.running);
  }
  function offers(s,war){
    const n=s.neighbors.find(n=>n.id===war.nationId),years=s.elapsed-war.started;
    const payment={food:Math.ceil(Math.max(20,s.population)),...(currency(s)?{treasury:Math.ceil(s.population*.025)}:{})};
    const goal=war.goal||{type:'security'},valid=goal.type!=='territory'||n?.cities.some(c=>c.id===goal.cityId);
    const annex=goal.type==='territory'&&decisiveVictory(war);
    const required=goal.type==='territory'?40:goal.type==='commerce'?20:15;
    const stock=Math.max(0,n?.foodStock??n?.resources?.food??0);
    const percent=war.score>=36?18:war.score>=24?15:12;
    const amount=Math.min(stock,Math.ceil(stock*percent/100));
    const ready=war.score>=12||war.enemySoldiers<1;
    return [{id:'objective',name:annex?'吞并全境':'落实目标：'+goalLabel(s,goal,n),accepted:annex||(valid&&war.score>=required),cost:{},drawback:annex?'接收全部城市、居民、设施与储备。':goal.type==='territory'?'转移目标城市与当地人口和设施，随后需要整合。':goal.type==='commerce'?'开放商路并降低对方对本国出口的关税，上限 2%，持续二十年。':'以条约稳定边境，保留双方现有领土。'}, {id:'ceasefire',name:'互相停战',accepted:war.score>=8||years>=6||war.enemySoldiers<20,cost:{},drawback:'双方停止交战，十二年内不再开战。'},
      {id:'reparations',name:'赔偿议和',accepted:true,cost:payment,drawback:'支付赔偿换取停战，已承受的伤亡和厌战不会消失。'},
      {id:'concession',name:'要求对方赔偿',accepted:ready&&amount>0,cost:{},amount,
        drawback:!amount?'对方没有可赔付的粮食。':!ready?
          `战分达到 12 即可索赔，还差 ${12-war.score} 分。每胜一场增加 12 分。`:
          `停战可获得粮食 ${+amount.toFixed(2)}，按对方储粮的 ${percent}% 计算。双方停战十二年。`}];
  }
  function summary(s){
    const w=initialize(s),c=costs(s);
    return {goals,totals:{...w.totals},history:w.history,level:w.level,levels:levels.filter(l=>l.id!=='army'||s.buildings.some(b=>b.type==='barracks'&&b.status==='complete')),soldiers:Math.floor(w.soldiers),available:s.population>=1&&s.settlements.length>0,maxSoldiers:target(s),support:support(s),weariness:w.weariness,supply:w.supply,...c,productionLaw:w.productionLaw,mobilizationRatio:target(s)/Math.max(1,s.population),laborPenalty:clamp(w.soldiers/Math.max(1,s.population*.54)*(w.productionLaw==='militia'?.35:1),0,1),
      wars:w.wars.map(war=>({...war,goalLabel:goalLabel(s,war.goal,s.neighbors.find(n=>n.id===war.nationId)),enemyGoalLabel:goalLabel(s,war.enemyGoal),targets:s.neighbors.find(n=>n.id===war.nationId)?.cities||[],name:s.neighbors.find(n=>n.id===war.nationId)?.name||'邻国',probability:probability(s,war),offers:offers(s,war)}))};
  }
  function mobilize(s,level,ratio){
    const w=initialize(s),q=summary(s);
    const option=level==='custom'&&Number.isFinite(ratio)&&ratio>0&&ratio<=.1?{fraction:ratio}:q.levels.find(l=>l.id===level);
    if(!q.available||!option)return {ok:false,message:'当前不能执行这项动员。'};
    if(level==='none'&&w.wars.length)return {ok:false,message:'需要先结束战争。'};
    const previous=target(s),oldLevel=w.level,oldRatio=w.ratio;
    w.level=level;
    if(level==='custom')w.ratio=ratio;
    const goal=target(s),raising=goal>previous || (goal>0&&w.soldiers<1);
    const food=raising?Math.ceil(s.population*option.fraction*.1):0;
    if(s.resources.food<food){
      w.level=oldLevel;w.ratio=oldRatio;
      return {ok:false,message:`需要 ${food} 粮食来组织征召。`};
    }
    s.resources.food-=food;w.totals.food+=food;
    const first=raising?Math.max(1,Math.ceil(goal*.35)):0;
    w.soldiers=Math.min(goal,Math.max(w.soldiers,first));
    if(!goal || raising){w.recruitProgress=0;w.attritionProgress=0;}
    w.units.length=Math.min(w.units.length,Math.floor(w.soldiers));
    garrisonEntries(s);
    return {ok:true,message:level==='none'?'部队已解散':'已征召首批士兵，其余人员逐步集结'};
  }
  function begin(s,n,aggressor,goal={type:'security'},mode='solo',participants={player:[],enemy:[]}){
    const w=initialize(s);
    if(!aggressor&&w.level==='none'){w.level='levy';w.soldiers=Math.min(target(s)*.3,s.population*.01);}
    const frontier=s.settlements.slice(1).sort((a,b)=>Math.hypot(a.x-n.x,a.y-n.y)-Math.hypot(b.x-n.x,b.y-n.y))[0];
    const territorial=!aggressor&&frontier&&root.CivilTerrain.hash(n.x,n.y,s.seed+9901)>.4;
    const enemyGoal=territorial?{type:'territory',cityId:frontier.id}:!aggressor?{type:'commerce'}:{type:'security'};
    const defenseRatio=n.frontierDefense||.045;
    const initialForce=Math.min(Math.floor(n.population*.1),Math.max(1,Math.floor(n.population*defenseRatio)));
    const alliedForce=(participants.enemy||[]).reduce((sum,id)=>sum+Math.floor((s.neighbors.find(x=>x.id===id)?.population||0)*.045),0);
    w.wars.push({goal,goalChosen:aggressor,enemyGoal,nationId:n.id,started:s.elapsed,score:0,enemySoldiers:initialForce,aggressor,formal:true,reason:reasonFor(aggressor?goal:enemyGoal,aggressor?'宣战':'对方宣战'),nextBattle:s.elapsed+2,lastBattle:null,losses:0,enemyLosses:0,costs:{food:0,wood:0,treasury:0},battleMode:mode,participants:{player:[...(participants.player||[])],enemy:[...(participants.enemy||[])]},alliedForce});
    n.commercialAlliance=null;n.militaryAlliance=null;n.tradeOpen=false;n.tradeLast={imported:0,exported:0,tariff:0};n.relation=0;n.tension=100;
    hooks.event?.(s,'failure',aggressor?`向${n.name}宣战`:`${n.name}发动战争`,'本国目标：'+goalLabel(s,goal,n)+'；对方目标：'+goalLabel(s,enemyGoal)+'。边境贸易已中断，军队持续消耗补给，战斗自动结算。',{nationId:n.id,warDeclaration:true,dedupe:`war:${n.id}:${s.elapsed}`});
  }
  function openEmergencyWar(s,id){
    const nation=s.neighbors.find(n=>n.id===id);
    if(!nation||s.warfare.wars.some(w=>w.nationId===id))return;
    begin(s,nation,false);
  }
  function closeEmergencyWar(s,id){
    const war=s.warfare.wars.find(w=>w.nationId===id);
    if(war&&s.neighbors.some(n=>n.id===id))end(s,war,'经政府授权，双方签订停战');
  }
  function declareWar(s,id,input){
    const w=initialize(s),n=s.neighbors.find(n=>n.id===id);
    if(!n||!summary(s).available)return {ok:false,message:'尚不能向这个国家宣战。'};
    if(w.wars.some(w=>w.nationId===id))return {ok:false,message:'已经处于战争中。'};
    if(n.pactUntil>s.elapsed||n.truceUntil>s.elapsed)return {ok:false,message:'双方仍有有效的和平约定。'};
    if(w.soldiers<1)return {ok:false,message:'请先组织动员。'};
    const goal=validateGoal(s,n,input);if(!goal)return {ok:false,message:'请选择有效的战争目标与城市。'};
    const mode=['solo','alliance','free'].includes(input?.mode)?input.mode:'solo';
    const participants={player:[],enemy:[]};
    if(mode!=='solo'){
      const relations=s.statecraft?.relations||{};
      const linked=(a,b)=>Object.values(relations).some(r=>r.allianceUntil>s.elapsed&&((r.a===a&&r.b===b)||(r.a===b&&r.b===a)));
      for(const ally of s.neighbors){if(ally.id===id||ally.truceUntil>s.elapsed||w.wars.some(war=>war.nationId===ally.id))continue;
        const playerAlly=ally.militaryAlliance?.until>s.elapsed;
        const enemyAlly=linked(id,ally.id);
        if(playerAlly&&!enemyAlly)participants.player.push(ally.id);
        else if(enemyAlly&&!playerAlly)participants.enemy.push(ally.id);
        else if(mode==='free'&&!playerAlly&&!enemyAlly){
          const playerRelation=ally.relation||0,enemyRelation=Object.values(relations).find(r=>(r.a===id&&r.b===ally.id)||(r.b===id&&r.a===ally.id))?.relation??45;
          if(playerRelation>enemyRelation)participants.player.push(ally.id);
          else if(enemyRelation>playerRelation)participants.enemy.push(ally.id);
          else (hooks.random(s)<.5?participants.player:participants.enemy).push(ally.id);
        }
      }
      if(mode==='alliance'&&!participants.player.length&&!participants.enemy.length)return {ok:false,message:'当前没有可加入战斗的盟友。'};
    }
    begin(s,n,true,goal,mode,participants);return {ok:true,message:mode==='solo'?'战争已经开始':`多方会战已经开始 · ${participants.player.length+1} 对 ${participants.enemy.length+1} 方`};
  }
  function end(s,war,terms,compensation){
    const w=initialize(s),n=s.neighbors.find(n=>n.id===war.nationId);
    const winner=compensation!=null||war.score>=0?s:n,loser=winner===s?n:s;
    const loserStock=loser===s?s.resources.food:(n.foodStock??n.resources?.food??0);
    const rate=war.score===0?.03:.06;
    const transferred=compensation??Math.min(loserStock,Math.ceil(loserStock*rate));
    if(loser===s)s.resources.food-=transferred;
    else {n.foodStock=Math.max(0,loserStock-transferred);if(n.resources)n.resources.food=n.foodStock;}
    if(winner===s)s.resources.food+=transferred;
    else {n.foodStock=(n.foodStock||0)+transferred;if(n.resources)n.resources.food=n.foodStock;}
    n.truceUntil=s.elapsed+12;n.pactUntil=0;n.tension=35;n.relation=30;n.warExhaustion=clamp(n.warExhaustion+20,0,100);
    w.history.unshift({nationId:n.id,name:n.name,started:war.started,ended:s.elapsed,score:war.score,goal:{...war.goal},enemyGoal:{...war.enemyGoal},terms,lastBattle:war.lastBattle,settlement:{resource:'food',amount:transferred,from:loser===s?'player':'neighbor',to:winner===s?'player':'neighbor'},losses:war.losses||0,enemyLosses:war.enemyLosses||0,civilianLosses:war.civilianLosses||0,enemyCivilianLosses:war.enemyCivilianLosses||0,costs:{...war.costs}});w.history.length=Math.min(12,w.history.length);
    w.wars=w.wars.filter(x=>x!==war);
    hooks.event?.(s,'milestone',`与${n.name}停战`,`${terms}。双方签订十二年停战约定；部队需要另行解散。`,{nationId:n.id,dedupe:`peace:${n.id}:${s.elapsed}`});
  }
  function negotiate(s,id,offer='ceasefire'){
    const war=initialize(s).wars.find(w=>w.nationId===id);
    if(!war)return {ok:false,message:'双方当前没有战争。'};
    if(war.lastBattle?.running)return {ok:false,message:'请先结算当前战斗。'};
    const option=offers(s,war).find(o=>o.id===offer);
    if(!option?.accepted)return {ok:false,message:offer==='concession'?option.drawback:'对方尚不接受这一条件。'};
    if(Object.entries(option.cost).some(([k,v])=>s.resources[k]<v))return {ok:false,message:'没有足够的赔偿物资。'};
    for(const [k,v] of Object.entries(option.cost))s.resources[k]-=v;
    if(war.score>=25){const target=s.neighbors.find(n=>n.id===id);if(target)target.defeatedUntil=s.elapsed+35;}
    const n=s.neighbors.find(n=>n.id===id);end(s,war,option.name,option.amount);
    if(offer==='objective'){
      if(war.goal.type==='territory'&&decisiveVictory(war)){
        const result=root.CivilTerritory.acquireCities(s,n,n.cities.map(c=>c.id),'领土战争胜利，接收全境');
        if(!result.ok)return result;
        return {ok:true,message:'已吞并'+n.name+'，接收 '+result.cities.length+' 座城市'};
      }
      return objective(s,n,war.goal,'player');
    }
    return {ok:true,message:option.amount?`收到粮食赔偿 ${+option.amount.toFixed(2)}，双方停战十二年`:'停战约定已生效'};
  }
  function buildingDamage(state, defender, attacker, chance, cityId) {
    const engine=root.CivilEngine;
    const cities=defender.settlements||defender.cities||[];
    const origins=attacker.settlements||attacker.cities||[attacker];
    const fronts=cities.flatMap(city=>origins.map(origin=>({city,origin,distance:Math.hypot(city.x-origin.x,city.y-origin.y)})));
    const front=fronts.sort((a,b)=>a.distance-b.distance).find(item=>item.city.id===cityId)||fronts[0];
    if(!front||!(hooks.random(state)<chance))return '';
    const {city,origin}=front;
    const list=defender.buildings||city.assets||[];
    const local=list.filter(b=>(!defender.buildings||b.settlementId===city.id)&&b.status==='complete');
    const targets=local.filter(b=>!engine.wallProtection[b.type]&&b.type!=='fire'&&!b.civicHall);
    if(!targets.length)return '';
    const target=targets[Math.floor(hooks.random(state)*targets.length)];
    const dx=target.x-origin.x,dy=target.y-origin.y;
    const crossing=wall=>{
      if(!wall.segment) {
        // Older saves used a single structure for a whole wall.
        const t=((wall.x-origin.x)*dx+(wall.y-origin.y)*dy)/(dx*dx+dy*dy);
        return t>0&&t<1&&Math.hypot(origin.x+t*dx-wall.x,origin.y+t*dy-wall.y)<45?t:Infinity;
      }
      return Math.min(Infinity,...engine.segmentEdges(wall.segment).map(([from,to])=>{
        const sx=to.x-from.x, sy=to.y-from.y;
        const det=dx*sy-dy*sx;
        if(!det)return Infinity;
        const px=from.x-origin.x, py=from.y-origin.y;
        const t=(px*sy-py*sx)/det, u=(px*dy-py*dx)/det;
        return t>0&&t<1&&u>=0&&u<=1?t:Infinity;
      }));
    };
    const barrier=local.filter(b=>engine.wallProtection[b.type])
      .map(wall=>({wall,t:crossing(wall)})).filter(hit=>Number.isFinite(hit.t)).sort((a,b)=>a.t-b.t)[0]?.wall;
    const name=engine.buildings.find(b=>b.id===target.type)?.name||'建筑';
    if(barrier&&(barrier.protectionLeft??engine.wallProtection[barrier.type])>0) {
      barrier.protectionLeft=(barrier.protectionLeft??engine.wallProtection[barrier.type])-1;
      if(!barrier.protectionLeft)list.splice(list.indexOf(barrier),1);
      city.assetVersion=(city.assetVersion||0)+1;
      return `围墙护住了${city.name}的${name}（剩余 ${barrier.protectionLeft} 次）。`;
    }
    list.splice(list.indexOf(target),1);
    city.assetVersion=(city.assetVersion||0)+1;
    return `${city.name}的${name}被摧毁。`;
  }
  function civilianLoss(owner,loss,warDamage=false){
    const assets=owner.buildings||(owner.cities||[]).flatMap(c=>c.assets||[]),defense=assets.filter(b=>b.status==='complete'&&['wall','palisade'].includes(b.type)).reduce((v,b)=>v+(b.type==='wall'?25:8)*(b.segment?(b.type==='wall'?.25:1/3):b.size||1),0);if(warDamage)loss*=1-Math.min(.45,defense/160);
    const population=owner.population,cities=owner.settlements||owner.cities||[],soldiers=owner.warfare?.soldiers||owner.military?.soldiers||0,actual=Math.min(Math.max(0,population-soldiers),Math.max(0,loss));
    owner.population=Math.max(0,population-actual);for(const c of cities)c.population*=owner.population/Math.max(1,population);return actual;
  }
  function setProductionLaw(s,law){if(!['militia','professional'].includes(law))return {ok:false,message:'无效军役法律'};initialize(s).productionLaw=law;return {ok:true,message:law==='militia'?'军民合役：士兵参与部分生产，战斗效率降低':'脱产军役：士兵专职服役'};}
  function setMobilization(s,ratio){
    if(!Number.isFinite(ratio)||ratio<0||ratio>.1)return {ok:false,message:'比例需在 0–10% 之间'};
    return mobilize(s,ratio?'custom':'none',ratio);
  }
  /* 全屏战场的参战配置：按实际兵员生成编组。
     骑士带领的部队预先编成小队。其余兵员在沙盘中自由编组。
     兵力过多时，一个战场个体代表若干人（menPerUnit），骑士始终一人一骑。 */
  const FIELD_CAP=1400;
  function fieldBattle(s,id){
    const w=initialize(s),war=w.wars.find(x=>x.nationId===id),battle=war?.lastBattle;
    if(!war||!battle?.running)return null;
    const n=s.neighbors.find(x=>x.id===id);
    const engaged=Math.max(0,Math.floor(battle.engaged||0)),enemyCount=Math.max(0,Math.floor((war.enemySoldiers||0)+(war.alliedForce||0)));
    const trained=w.units.slice(0,engaged),levy=Math.max(0,engaged-trained.length);
    const m=Math.max(1,Math.ceil((engaged+enemyCount)/FIELD_CAP));
    const knights=trained.filter(u=>u.type==='knight');
    const kinds=new Map();
    for(const u of trained){if(u.type==='knight')continue;if(!kinds.has(u.type))kinds.set(u.type,[]);kinds.get(u.type).push(u);}
    const types=[...kinds.entries()].map(([type,list])=>({type,sprites:Math.max(1,Math.round(list.length/m)),
      attack:list.reduce((a,u)=>a+u.attack,0)/list.length,defense:list.reduce((a,u)=>a+u.maxDefense,0)/list.length}));
    if(levy)types.push({type:'levy',sprites:Math.max(1,Math.round(levy/m))});
    /* 按兵力比例把骑士分给各兵种（最大余数法），每队至少一名队员 */
    const total=types.reduce((a,t)=>a+t.sprites,0);let left=Math.min(knights.length,total);
    for(const t of types){t.squads=Math.min(t.sprites,Math.floor(left*t.sprites/Math.max(1,total)));}
    left-=types.reduce((a,t)=>a+t.squads,0);
    for(const t of [...types].sort((a,b)=>(b.sprites*knights.length/total%1)-(a.sprites*knights.length/total%1)))
      if(left>0&&t.squads<t.sprites){t.squads++;left--;}
    const roster=[];let k=0;
    const knightEntry=u=>({attack:u.attack,defense:u.maxDefense,speed:u.speed});
    for(const t of types){
      for(let i=0;i<t.squads;i++){
        const size=Math.floor(t.sprites/t.squads)+(i<t.sprites%t.squads?1:0),leader=knights[k++];
        roster.push({type:t.type,count:size,knight:true,knightName:'骑士'+(k),knightStats:knightEntry(leader),attack:t.attack,defense:t.defense});
      }
      const singles=t.squads?0:t.sprites;
      for(let i=0;i<singles;i++)roster.push({type:t.type,count:1,single:true,attack:t.attack,defense:t.defense});
    }
    for(;k<knights.length;k++)roster.push({type:'knight',count:1,knight:true,attack:knights[k].attack,defense:knights[k].maxDefense});
    /* 敌军构成随对方技术水平变化 */
    const tech=n?.technology??110,adv=clamp((tech-80)/220,0,1),es=Math.max(0,Math.round(enemyCount/m));
    const mix=[['levy',.42-.3*adv],['infantry',.22],['spearman',.14+.08*adv],['archer',.14],['shield',.04+.08*adv],['axeman',.04*adv+.02],['heavy',.06*adv]];
    const mixTotal=mix.reduce((a,[,v])=>a+v,0),enemy=[];
    let assignedShare=0,assignedMen=0;
    for(const [type,share] of mix){
      assignedShare+=share;
      const next=Math.round(es*assignedShare/mixTotal);
      let count=next-assignedMen;
      assignedMen=next;
      while(count>0){const size=Math.min(count,60);enemy.push({type,count:size});count-=size;}
    }
    const enemyKnights=Math.min(enemy.length,Math.floor((n?.population||0)/2000));
    for(let i=0;i<enemyKnights;i++){
      if(enemy[i].count>1){enemy[i].count--;enemy[i].knight=true;}
    }
    /* 地形：守城或攻城打巷战，其余取交战地点的世界地形 */
    const home=s.settlements.find(c=>c.id===battle.targetCity)||s.settlements[0];
    const terrain=battleTerrain(s,war,battleForces(s,war));
    battle.field={menPerUnit:m,unitIds:trained.map(u=>u.id)};
    return {seed:((s.seed||1)*31+Math.floor((battle.time||0)*997))>>>0,title:(n?.name||'边境')+' · '+(war.aggressor?'进攻':'迎击'),
      terrain,defendingSide:war.aggressor?'enemy':'player',roster,enemy,menPerUnit:m,engaged,enemySoldiers:enemyCount};
  }
  function resolveObservedBattle(s,id,outcome){
    const w=initialize(s),war=w.wars.find(w=>w.nationId===id),battle=war?.lastBattle;
    if(!war||!battle?.running)return {ok:false,message:'当前没有待结算战斗。'};
    let fallen;
    if(outcome&&battle.field){
      /* 全屏战场的结果：按兵种从参战名册中移除阵亡者 */
    const m=battle.field.menPerUnit||1,ids=new Set(battle.field.unitIds||[]),dead=outcome.fallen?.[0]||{};
      fallen=new Set();
      for(const [type,count] of Object.entries(dead)){
        const toRemove=type==='knight'?count:Math.round(count*m);
        w.units.filter(u=>ids.has(u.id)&&u.type===type).slice(0,toRemove).forEach(u=>fallen.add(u.id));
      }
      battle.won=outcome.winner==='player';
      const totalPlayerLoss=Math.min(battle.engaged,Math.round((outcome.losses?.[0]||0)*m));
      const playerRatio=(battle.ownEngaged??battle.engaged)/Math.max(1,battle.engaged);
      battle.losses=Math.min(battle.ownEngaged||battle.engaged,Math.max(fallen.size,Math.round(totalPlayerLoss*playerRatio)));
      battle.alliedLosses=Math.round(totalPlayerLoss*(1-playerRatio));
      const enemyTotal=war.enemySoldiers+(war.alliedForce||0),totalEnemyLoss=Math.min(enemyTotal,Math.round((outcome.losses?.[1]||0)*m));
      battle.enemyLosses=Math.round(totalEnemyLoss*war.enemySoldiers/Math.max(1,enemyTotal));
      battle.enemyAlliedLosses=totalEnemyLoss-battle.enemyLosses;
      battle.frames=[];
    }
    const losses=casualties(s,battle.losses),enemyLosses=battle.enemyLosses,n=s.neighbors.find(n=>n.id===id),won=battle.won;
    const civilian=won?civilianLoss(n,Math.min(n.population-war.enemySoldiers,n.population*.003),true):civilianLoss(s,s.population*.003,true);
    war.civilianLosses=(war.civilianLosses||0)+(won?0:civilian);
    war.enemyCivilianLosses=(war.enemyCivilianLosses||0)+(won?civilian:0);
    for(const [ids,key] of [[war.participants?.player,'alliedLosses'],[war.participants?.enemy,'enemyAlliedLosses']]){
      const group=(ids||[]).map(id=>s.neighbors.find(q=>q.id===id)).filter(Boolean),total=group.reduce((v,q)=>v+q.population,0),amount=battle[key]||0;
      for(const ally of group){const lost=Math.min(ally.population,amount*ally.population/Math.max(1,total));ally.population-=lost;for(const city of ally.cities||[])city.population=ally.population*city.share;ally.military&&(ally.military.soldiers=Math.max(0,(ally.military.soldiers||0)-lost));}
    }
    fallen||=new Set((battle.frames.at(-1)||[]).filter(u=>u.side==='player'&&u.men<=0).map(u=>u.id));
    w.units=w.units.filter(u=>!fallen.has(u.id)).slice(0,Math.floor(w.soldiers));
    let assigned=0,total=0;
    for(const entry of battle.defenders||[]){
      total+=entry.count;
      const next=Math.floor(losses*total/Math.max(1,battle.ownEngaged||battle.engaged));
      const remaining=(w.garrisons?.[entry.buildingId]||0)-(next-assigned);
      if(remaining>0)w.garrisons[entry.buildingId]=remaining;
      else if(w.garrisons)delete w.garrisons[entry.buildingId];
      assigned=next;
    }
    war.enemySoldiers=Math.max(0,war.enemySoldiers-enemyLosses);n.population=Math.max(0,n.population-enemyLosses);
    for(const city of n.cities||[])city.population=n.population*city.share;
    war.score=clamp(war.score+(won?12:-12),-100,100);war.nextBattle=s.elapsed+2.5+hooks.random(s)*1.5;
    war.losses=(war.losses||0)+losses;war.enemyLosses=(war.enemyLosses||0)+enemyLosses;w.totals.losses+=losses;w.totals.enemyLosses+=enemyLosses;w.totals.battles++;
    const damage=buildingDamage(s,won?n:s,won?s:n,.4,battle.targetCity);
    war.lastBattle={won,terrain:battle.terrain,frames:battle.frames,losses,enemyLosses,damage,garrison:battle.engagedGarrison,time:s.elapsed,running:false};
    let message=won?'战斗获胜':'战斗失利';
    if(won){
      const trust=s.stability,fatigue=w.weariness;
      s.stability=Math.min(100,trust+3);
      w.weariness=Math.max(0,fatigue-2);
      const gain=+(s.stability-trust).toFixed(1),relief=+(fatigue-w.weariness).toFixed(1);
      war.lastBattle.reward=[gain&&`公众信任 +${gain}`,relief&&`厌战 −${relief}`].filter(Boolean).join(' · ');
      if(war.lastBattle.reward)message+=' · '+war.lastBattle.reward;
    }
    w.battle.paused=false;garrisonEntries(s);
    if(decisiveVictory(war)||war.enemySoldiers<1){
      const options=offers(s,war);
      const choice=['objective','concession','ceasefire'].find(id=>options.some(o=>o.id===id&&o.accepted));
      const peace=negotiate(s,n.id,choice);
      message+=' · '+peace.message;
    }
    else if(war.score<=-60||s.population<20){end(s,war,'战场失利后接受对方目标');objective(s,n,war.enemyGoal,'neighbor');}
    else if(won&&offers(s,war).some(o=>o.id==='concession'&&o.accepted))message+=' · 可谈判索赔';
    return {ok:true,message};
  }
  function setBattlePaused(s,paused){initialize(s).battle.paused=!!paused;return {ok:true};}
  function battleStatus(s){const w=initialize(s),war=w.wars.find(w=>w.lastBattle?.running);return {active:!!war,warId:war?.nationId,paused:!!w.battle?.paused};}
  function prepareEngagement(s,war,forces){
    war.alliedForce=(war.participants?.enemy||[]).reduce((sum,id)=>sum+Math.floor((s.neighbors.find(n=>n.id===id)?.population||0)*.045),0);
    const simulation=simulateBattle(s,war,forces);
    const won=hooks.random(s)<probability(s,war,forces);
    war.lastBattle={running:true,frames:simulation.frames,losses:simulation.losses,alliedLosses:simulation.alliedLosses,enemyLosses:simulation.enemyLosses,enemyAlliedLosses:simulation.enemyAlliedLosses,won,engaged:forces.field+forces.local+(forces.allied||0),ownEngaged:forces.field+forces.local,engagedGarrison:forces.local,defenders:forces.defenders.map(({building,count})=>({buildingId:building.id,count})),targetCity:war.aggressor?war.goal?.cityId:forces.home?.id,time:s.elapsed,terrain:simulation.terrain};
    war.lastBattle.garrison=forces.local;
    s.warfare.battle={paused:true};
  }
  function startEngagement(s,id){
    const w=initialize(s),war=w.wars.find(w=>w.nationId===id);
    if(!war||!s.neighbors.some(n=>n.id===id))return {ok:false,message:'当前没有这场战争。'};
    if(w.wars.some(w=>w.lastBattle?.running))return {ok:false,message:'请先结算当前交战。'};
    const forces=battleForces(s,war);
    if(forces.field+forces.local<1)return {ok:false,message:'本场交战没有可用兵员，请先动员。'};
    prepareEngagement(s,war,forces);
    return {ok:true};
  }
  function casualties(s,loss){
    const w=initialize(s),actual=Math.min(w.soldiers,s.population,Math.max(0,loss));
    const old=s.population;s.population-=actual;w.soldiers-=actual;
    s.settlements.forEach(r=>r.population*=s.population/Math.max(1,old));return actual;
  }
  function attackMotive(s,n){const ratio=s.warfare?.soldiers/Math.max(1,s.population),weak=s.stability<40||root.CivilEconomy.distress(s)>.6||s.resources.food<s.population*.15,threat=ratio>=.08||s.warfare?.wars.some(w=>w.aggressor)||n.embargo;return weak||threat;}
  function tick(s,dt){
    const w=initialize(s);produceItems(s,dt);
    if(w.battle?.paused)return;
    const active=w.wars.length>0,c=costs(s);
    let supplied=1;
    for(const [resource,rate] of [['food',c.foodCost],['wood',c.woodCost],['iron',c.ironCost],['treasury',c.treasuryCost]]){
      if(rate<=0)continue;const need=rate*dt;let paid=Math.min(s.resources[resource]||0,need),substitute=0;if(resource==='iron'){const copper=Math.min(s.resources.copper||0,need-paid);s.resources.copper-=copper;paid+=copper;substitute=copper;w.totals.copper+=copper;} s.resources[resource]=Math.max(0,(s.resources[resource]||0)-(paid-substitute));w.totals[resource]=(w.totals[resource]||0)+(paid-substitute);for(const war of w.wars){war.costs||={food:0,wood:0,treasury:0};war.costs[resource]=(war.costs[resource]||0)+paid/w.wars.length;}supplied=Math.min(supplied,resource==='treasury'?1-root.CivilStatecraft.currencyShare(s)+root.CivilStatecraft.currencyShare(s)*paid/need:paid/need);
    }
    w.supply=clamp(supplied,0,1);
    const goal=target(s),recruits=Math.max(0,goal-w.soldiers)*.3*dt*w.supply;
    // Keep partial recruitment and shortages out of the active headcount.
    const progress=(w.recruitProgress||0)+recruits;
    w.soldiers=Math.min(goal,Math.floor(s.population),w.soldiers+Math.floor(progress));
    w.recruitProgress=w.soldiers>=goal?0:progress%1;
    if(supplied<.5){
      const loss=(w.attritionProgress||0)+w.soldiers*.1*dt;
      w.soldiers=Math.max(0,w.soldiers-Math.floor(loss));
      w.attritionProgress=w.soldiers?loss%1:0;
    }
    w.units.length=Math.min(w.units.length,Math.floor(w.soldiers));
    garrisonEntries(s);
    w.weariness=clamp(w.weariness+(active?.7+(1-supplied)*2:-1.2)*dt,0,100);
    for(const war of [...w.wars]){
      const n=s.neighbors.find(n=>n.id===war.nationId);if(!n){w.wars=w.wars.filter(x=>x!==war);continue;}
      n.warExhaustion=clamp(n.warExhaustion+.9*dt,0,100);
      if(s.elapsed<war.nextBattle)continue;
      prepareEngagement(s,war,battleForces(s,war));
      return;
      /* deferred until observation completes */
      /*
      const won=hooks.random(s) < probability(s,war,forces);
      const {frames,losses:simulatedLosses,enemyLosses}=simulation;
      const engaged=forces.field+forces.local;const civilian=won?civilianLoss(n,Math.min(n.population-war.enemySoldiers,n.population*.003),true):civilianLoss(s,s.population*.003,true);war.civilianLosses=(war.civilianLosses||0)+(won?0:civilian);war.enemyCivilianLosses=(war.enemyCivilianLosses||0)+(won?civilian:0);
      if(!war.aggressor)for(const ally of s.neighbors.filter(a=>a.id!==n.id&&a.militaryAlliance?.until>s.elapsed&&!isEnemy(s,a)&&a.resources?.food>a.population*.5)){const aid=Math.min(ally.resources.food*.01,ally.population*.01);ally.resources.food-=aid;war.alliedFood=(war.alliedFood||0)+aid;}
      const losses=casualties(s,simulatedLosses);
      let assignedLosses=0,defendersCounted=0;
      for(const {building,count} of forces.defenders){
        defendersCounted+=count;
        const total=Math.floor(losses*defendersCounted/engaged);
        w.garrisons[building.id]-=total-assignedLosses;
        assignedLosses=total;
      }
      war.enemySoldiers-=enemyLosses;n.population=Math.max(0,n.population-enemyLosses);for(const city of n.cities||[])city.population=n.population*city.share;
      war.score=clamp(war.score+(won?12:-12),-100,100);war.nextBattle=s.elapsed+2.5+hooks.random(s)*1.5;
      war.losses=(war.losses||0)+losses;war.enemyLosses=(war.enemyLosses||0)+enemyLosses;w.totals.losses+=losses;w.totals.enemyLosses+=enemyLosses;w.totals.battles++;
      const targetCity=won?war.goal?.cityId:forces.home?.id;
      const damage=(!won||engaged>=1)?buildingDamage(s,won?n:s,won?s:n,.4,targetCity):'';
      war.lastBattle={won,frames,losses,enemyLosses,damage,garrison:forces.local,time:s.elapsed};
      garrisonEntries(s);
      w.weariness=clamp(w.weariness+1+losses/Math.max(1,s.population)*200,0,100);
      hooks.event?.(s,won?'success':'failure',`${n.name}边境战报`,`${won?'取得优势':'遭遇失利'} · 阵亡 ${Math.ceil(losses)} 人 · 对方损失 ${Math.ceil(enemyLosses)} 人 · 累计阵亡 ${Math.ceil(war.losses)} 人 · 补给 ${Math.round(w.supply*100)}%${damage?' · '+damage:''}`,{nationId:n.id,war:true,dedupe:`battle:${n.id}:${Math.floor(s.elapsed/5)}`});
      if(war.score>=60||war.enemySoldiers<1){const can=offers(s,war).find(o=>o.id==='objective')?.accepted;negotiate(s,n.id,can?'objective':'concession');}
      else if(war.score<=-60||s.population<20){end(s,war,'战场失利后接受对方目标');objective(s,n,war.enemyGoal,'neighbor');}
      */
    }
    for(const n of s.neighbors||[]){
      if(w.wars.some(w=>w.nationId===n.id)||n.truceUntil>s.elapsed||n.pactUntil>s.elapsed)continue;
      if(n.tension>=78&&n.relation<38&&attackMotive(s,n)&&hooks.random(s)<.025*dt)begin(s,n,false);
    }
  }
  root.CivilWarfare={configure(h){hooks=h;},initialize,inheritedGuard,tick,summary,attackMotive,civilianLoss,buildingDamage,openEmergencyWar,closeEmergencyWar,setMobilization,setProductionLaw,garrisonStatus,setGarrison,alliedSupport,mobilize,declareWar,negotiate,setWarGoal,goals,isAtWar:(s,id)=>!!s.warfare?.wars.some(w=>w.nationId===id),itemSummary,recruitUnit,battleStatus,setBattlePaused,resolveObservedBattle,fieldBattle};
  root.CivilWarfare.produceWeapons=produceWeapons;
  root.CivilWarfare.startEngagement=startEngagement;
})(typeof window!=='undefined'?window:globalThis);
