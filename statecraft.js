(function(root){
'use strict';
const E=()=>root.CivilEngine,clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
function curve(years){const t=Math.max(0,years),knots=[[0,1],[10,.4],[20,.04],[30,.005]];let a=knots[0],b=knots[1];for(let i=1;i<knots.length;i++){b=knots[i];if(t<=b[0])break;a=b;}if(t>30)return 1-.005*Math.exp(-(t-30)*.2);return 1-a[1]*Math.exp(Math.log(b[1]/a[1])*(t-a[0])/(b[0]-a[0]));}
function currencyShare(o){if(typeof o.currency==='boolean')return o.currency?(o.currencyTransition?clamp(o.currencyTransition.coverage||0,0,1):1):0;const c=o.currency;if(!c?.adopted)return 0;return c.transition?clamp(c.coverage||0,0,1):1;}
function currencyTick(s,dt){const c=typeof s.currency==='boolean'?s.currencyTransition:s.currency;if(c?.transition){c.effectiveYears=(c.effectiveYears||0)+dt*(s.settlements?(root.CivilPolitics?.average(s,root.CivilPolitics.compliance)??1):1);c.coverage=curve(c.effectiveYears);}}
function initialize(s){s.statecraft ||= {cooldowns:{},lastDecision:s.elapsed,history:[],relations:{}};s.statecraft.cooldowns||={};s.statecraft.history||=[];s.statecraft.relations||={};return s.statecraft;}
const actions=[{id:'assembly',name:'召开政治协商',cost:{food:24,wood:12},years:8,drawback:'组织协商占用物资；八年内改革阻力降低。'},{id:'audit',name:'整顿行政',cost:{food:35,wood:25},years:10,drawback:'审查消耗行政资源，并短期损失公众信任；十年内政令扩散加快。'},{id:'exchange',name:'文化交流与同化',cost:{food:60,wood:40},years:12,drawback:'需持续二十年以上友好交流；紧张和战争会中断同化。一次仅推动一座城市整合。'}];
function politicalAction(s,id,nationId){if(s.startMode==='governance'&&id==='exchange'&&!s.governance?.delegating)return {ok:false,message:'对外事务由机构根据政策自主执行'};const d=actions.find(a=>a.id===id),p=initialize(s),n=s.neighbors.find(n=>n.id===nationId);if(!d)return {ok:false,message:'无效政治行动'};if(!s.buildings.some(b=>b.type==='council'&&b.status==='complete'))return {ok:false,message:'需要议事机构'};const key=id+(id==='exchange'?':'+nationId:'');if(p.cooldowns[key]>s.elapsed)return {ok:false,message:'该政治行动仍在执行'};if(id==='exchange'&&(!n||n.relation<60||n.tension>35||root.CivilWarfare.isAtWar(s,n.id)))return {ok:false,message:'需要和平、关系至少 60、紧张不高于 35'};if(Object.entries(d.cost).some(([k,v])=>(s.resources[k]||0)<v))return {ok:false,message:'政治行动所需物资不足'};for(const[k,v]of Object.entries(d.cost))s.resources[k]-=v;p.cooldowns[key]=s.elapsed+d.years;if(id==='audit')s.stability=Math.max(0,s.stability-3);if(id==='exchange'){n.assimilation||={progress:0};n.assimilation.until=s.elapsed+12;n.assimilation.cityId||=n.cities.at(-1)?.id;}return {ok:true,message:d.name+'已启动'};}
function taxRate(s,id){const p=s.taxation?.transitions?.[id];return p?p.from+(p.to-p.from)*curve(p.age):s.taxation?.rates?.[id]||0;}
function economicPolicyTick(s,dt){for(const p of Object.values(s.taxation?.transitions||{}))p.age+=dt*(s.startMode==='governance'?6:1);for(const o of [s]){const policy=o.buildings?o.economy?.policy:o.strategy,changes=o.policyTransitions||{};if(!policy)continue;for(const [key,p]of Object.entries(changes)){p.age+=dt*(s.startMode==='governance'?6:1);policy[key]=p.from+(p.to-p.from)*curve(p.age);if(p.age>=40){policy[key]=p.to;delete changes[key];}}}}
function assimilationTick(s,dt){for(const n of s.neighbors){const a=n.assimilation;if(!a)continue;if(!n.cities.some(c=>c.id===a.cityId)){a.cityId=n.cities.at(-1)?.id;a.progress=0;}const peaceful=!root.CivilWarfare.isAtWar(s,n.id)&&n.relation>=60&&n.tension<=35;if(peaceful&&a.until>s.elapsed)a.progress=clamp(a.progress+dt/25,0,1);else a.progress=Math.max(0,a.progress-dt/60);}}
function record(s,text){const p=initialize(s);p.history.unshift({text,time:s.elapsed});p.history.length=Math.min(20,p.history.length);E().notify(s,'news','国际动态',text,{dedupe:'foreign-politics:'+Math.floor(s.elapsed/4),priority:'minor'});}
function transfer(s,a,b,city){if(!city||!b.cities.includes(city))return false;const fraction=city.population/Math.max(1,b.population);for(const[k,v]of Object.entries(b.resources)){const amount=v*fraction;b.resources[k]-=amount;a.resources[k]=(a.resources[k]||0)+amount;}const value=b.economy*fraction;b.economy-=value;a.economy+=value;b.cities=b.cities.filter(c=>c!==city);city.name=city.name.replace(/(王国|共和国|公国|联盟|邦国|部族|城|地区)$/,'')+(city.population>=1000?'城':'地区');city.integrationUntil=s.elapsed+25;a.cities.push(city);E().transferUrbanJobs(s,b,a,city.id);root.CivilTerritory.normalize(a);root.CivilTerritory.normalize(b);if(!b.cities.length)s.neighbors=s.neighbors.filter(n=>n!==b);return true;}
function allianceTrade(s,a,b,dt){let value=0;for(const [seller,buyer]of [[a,b],[b,a]])for(const key of ['food','wood','stone','iron']){const def=root.CivilLogistics.resources.find(r=>r.id===key),reserve=seller.population*(key==='food'?1:.02),need=Math.max(0,buyer.population*(key==='food'?.5:.01)-(buyer.resources[key]||0)),room=Math.max(0,root.CivilNations.capacity(buyer,key)-(buyer.resources[key]||0));let amount=Math.min(Math.max(0,(seller.resources[key]||0)-reserve),need,room,buyer.population*.005*dt);if(currencyShare(seller)<.6||currencyShare(buyer)<.6)continue;amount=Math.min(amount,(buyer.resources.treasury||0)/Math.max(.01,def.price));if(amount<=0)continue;const cash=amount*def.price;seller.resources[key]-=amount;buyer.resources[key]=(buyer.resources[key]||0)+amount;buyer.resources.treasury-=cash;seller.resources.treasury=(seller.resources.treasury||0)+cash;value+=cash;}return value;}
function soldierLoss(n,ratio){const before=n.population,loss=Math.min(n.population,n.military.soldiers*ratio);n.military.soldiers-=loss;n.population-=loss;for(const c of n.cities)c.population*=n.population/Math.max(1,before);return loss;}
// Take two consecutive observations before announcing a turning point.
function turningPoints(s,p){
  const checks=p.checks||={};
  const cash=currencyShare(s)>=.6, e=s.economy;
  const funded=Object.values(s.charters?.active||{}).filter(a=>a.funding>=.95&&s.elapsed-a.started>=a.years).length;
  const scenarios=[
    ['arrears',cash&&e?.last?.unfunded>0&&e.fundingRatio<.75,'公共工程欠款潮',
      '连续两次财政评估中，预算兑现都不足四分之三。承包商收紧赊账，居民开始质疑政府承诺。',
      '核对公共支出与债务利息，优先填补预算缺口。',-5,-8,'economy'],
    ['service',funded>=2&&s.stability>=70,'地方推行政务新规',
      '连续两次评估中，至少两项国策已落实且经费充足，公众信任达到 70。各地开始共享办事经验。',
      '可在国策页查看施政容量。',3,0,'policy'],
    ['market',cash&&!e?.crisis&&s.neighbors.filter(n=>n.tradeOpen&&!n.embargo&&n.relation>=55&&n.tradeLast?.exportValue>0).length>=2,'跨境商会成立',
      '连续两次评估中，至少两个友好邻国都在购买本国商品。商人联合建立了常设交易会。',
      '在势力页查看商路和邻国关税。',2,6,'hostile']
  ];
  for(const [id,condition,title,cause,hint,trust,confidence,group] of scenarios){
    const c=checks[id]||={hits:0};
    c.hits=condition?c.hits+1:0;
    if(!condition)c.fired=false;
    if(c.hits<2||c.fired||s.elapsed<(c.next||0)||s.elapsed<(p.nextHeadline||0)||s.governance?.emergency?.active)continue;
    if(id==='service'&&c.awarded)continue;
    c.fired=true;c.next=s.elapsed+30;p.nextHeadline=s.elapsed+6;
    if(id==='service')c.awarded=true;
    const change=(o,key,delta,label,lo,hi)=>{
      const old=o[key];
      o[key]=clamp(old+delta,lo,hi);
      return label+' '+(+old.toFixed(1))+' → '+(+o[key].toFixed(1));
    };
    const effects=[change(s,'stability',trust,'公众信任',0,100)];
    if(id==='service')effects.push(change(s,'admin',2,'行政能力',0,100));
    if(confidence&&e)effects.push(change(e,'confidence',confidence,'市场信心',20,90));
    const impact=effects.join('，')+'。'+hint;
    E().notify(s,'milestone',title,cause+' '+impact,{priority:'major',turningPoint:id,cause,impact,group,dedupe:'turn:'+id+':'+s.elapsed});
  }
}
function tradeDecision(s,n){
  const temperament=n.strategy?.temperament??root.CivilTerrain.hash(n.x,n.y,s.seed+871);
  const rate=root.CivilTerritory.tariffs(s,n).domestic;
  const monetary=root.CivilLogistics.monetaryTrade(s,n);
  const open=n.tradeOpen&&!root.CivilWarfare?.isAtWar(s,n.id)&&!n.embargo&&n.tension<65&&n.relation>=15;
  const threshold=.18-.06*temperament+(n.envoyUntil>=s.elapsed ? .04 : 0);
  const pct=v=>+(v*100).toFixed(1)+'%';
  let mode='neutral',offset=0,spending=0,cause='通商条件改变，恢复常规安排';
  if(n.embargo&&currencyShare(n)>=.6){
    mode='substitute';spending=.04;cause='我国实施禁运，对方转向国内采购';
  }else if(open&&monetary&&rate>=threshold){
    mode='counter';offset=.04+.04*temperament;spending=.02;
    cause='我国对其征收 '+pct(rate)+' 关税，对方提高进口税并扶持本地产业';
  }else if(open&&monetary&&rate<=.05&&n.relation>=55&&(n.envoyUntil>=s.elapsed||s.charters?.active?.freetrade||n.pactUntil>s.elapsed)){
    mode='prefer';offset=-.03;cause='我国低关税与外交合作促成对方减税';
  }
  return {mode,offset,spending,cause};
}
function tradePreview(s,target){
  const hypothetical={...s,taxation:{...s.taxation,rates:{...s.taxation.rates,customs:target},transitions:{...s.taxation.transitions}}};
  delete hypothetical.taxation.transitions.customs;
  const rows=[];
  for(const n of s.neighbors){
    if(!n.tradeOpen||n.embargo||!root.CivilLogistics.monetaryTrade(s,n))continue;
    const response=tradeDecision(hypothetical,n);
    const before=root.CivilTerritory.tariffs(s,n).foreign;
    const after=root.CivilTerritory.tariffs(hypothetical,{...n,tradeResponse:response}).foreign;
    if(Math.abs(before-after)>.00001)rows.push({name:n.name,before,after});
  }
  return rows;
}
function respondToTrade(s,n){
  const {mode,offset,spending,cause}=tradeDecision(s,n);
  if(mode===(n.tradeResponse?.mode||'neutral'))return;
  const monetary=root.CivilLogistics.monetaryTrade(s,n);
  const pct=v=>+(v*100).toFixed(1)+'%';
  const before=root.CivilTerritory.tariffs(s,n).foreign;
  n.tradeResponse={mode,offset,spending,cause,time:s.year};
  const after=root.CivilTerritory.tariffs(s,n).foreign;
  const result=monetary?'对方有效关税 '+pct(before)+' → '+pct(after)+(spending?'，公共支出目标提高 '+Math.round(spending*100)+' 个百分点。':'，公共支出按常规安排。'):'双方以实物交易，当前不征货币关税。';
  const text=n.name+' · '+cause+'。'+result;
  const history=initialize(s).history;
  history.unshift({text,time:s.elapsed});history.length=Math.min(20,history.length);
  E().notify(s,'report',n.name+'调整贸易政策',cause+'。'+result,{review:true,group:'hostile',nationId:n.id,dedupe:'response:'+n.id+':'+s.elapsed});
}
function decisions(s){const p=initialize(s),dt=s.elapsed-p.lastDecision;if(dt<3)return;p.lastDecision=s.elapsed;turningPoints(s,p);for(const [key,r]of Object.entries(p.relations))if(!s.neighbors.some(n=>n.id===r.a)||!s.neighbors.some(n=>n.id===r.b))delete p.relations[key];
 for(const n of s.neighbors){n.strategy||={spending:.1,credit:.35,interest:.04,temperament:root.CivilTerrain.hash(n.x,n.y,s.seed+871)};const q=n.strategy;q.temperament??=root.CivilTerrain.hash(n.x,n.y,s.seed+871);q.spending??=.1;q.credit??=.35;q.interest??=.04;n.economicHealth??=1;n.policyTransitions||={};
 respondToTrade(s,n);
 for(const [key,to]of Object.entries(currencyShare(n)>=.6?{spending:(n.economicHealth<.8?.16+q.temperament*.06:.06+q.temperament*.04)+(n.tradeResponse?.spending||0),interest:(n.monetaryPressure||0)>.5?.1:.025+(1-q.temperament)*.02,credit:n.economicHealth<.8?.45+q.temperament*.15:.25+q.temperament*.1}:{}))if(!n.policyTransitions[key]||n.policyTransitions[key].to!==to)n.policyTransitions[key]={from:q[key],to,age:0};
 const budget=currencyShare(n)>=.6?Math.min(n.resources.treasury||0,n.population*q.spending*.005*dt):0;n.resources.treasury=Math.max(0,(n.resources.treasury||0)-budget);n.economicHealth=clamp(n.economicHealth+budget/Math.max(1,n.economy)*.15, .35,1.1);n.military||={soldiers:n.population*.01,productionLaw:'professional'};n.military.ratio=Object.values(p.relations).some(r=>r.war&&(r.a===n.id||r.b===n.id))?.06:n.stability<45?.025:.01;
 }
 const ns=[...s.neighbors];for(let i=0;i<ns.length;i++)for(let j=i+1;j<ns.length;j++){const a=ns[i],b=ns[j];if(!s.neighbors.includes(a)||!s.neighbors.includes(b)||Math.hypot(a.x-b.x,a.y-b.y)>1800)continue;const key=[a.id,b.id].sort().join('|'),r=p.relations[key]||=( {a:a.id,b:b.id,relation:40+root.CivilTerrain.hash(a.x,b.y,s.seed)*35,tension:20,allianceUntil:0,war:null,assimilation:0});
 if(r.war){const war=r.war,ratio=((a.military.soldiers+1)/(b.military.soldiers+1))*((a.technology+40)/(b.technology+40))*((a.stability+20)/(b.stability+20))*((a.military.supply??1)+.1)/((b.military.supply??1)+.1)*Math.sqrt((a.economy+1)/(b.economy+1)),won=E().random(s)<ratio/(1+ratio),winner=won?a:b,loser=won?b:a;for(const n of[a,b]){const food=Math.min(n.resources.food,n.population*.025*dt);n.resources.food-=food;n.stability=Math.max(0,n.stability-.5*dt);}root.CivilWarfare.civilianLoss(loser,loser.population*.002*dt);const damage=root.CivilWarfare.buildingDamage(s,loser,winner,Math.min(.4,.08*dt));if(damage)record(s,damage);soldierLoss(winner,.02);soldierLoss(loser,.06);war.score=clamp(war.score+(won?15:-15),-100,100);if(Math.abs(war.score)>=45||s.elapsed-war.started>=12){const victor=war.score>=0?a:b,defeated=war.score>=0?b:a;if(Math.abs(war.score)>=45)transfer(s,victor,defeated,defeated.cities.at(-1));r.war=null;r.truceUntil=s.elapsed+15;r.tension=30;r.relation=35;record(s,a.name+'与'+b.name+'停战，按战局处理一座边境城市。');}continue;}
 if(r.allianceUntil>s.elapsed){r.tradeValue=(r.tradeValue||0)+allianceTrade(s,a,b,dt);r.relation=Math.min(100,r.relation+1);r.tension=Math.max(0,r.tension-1);r.assimilation+=a.economy> b.economy*4||b.economy>a.economy*4?dt:0;if(r.assimilation>=30){const stronger=a.economy>b.economy?a:b,weaker=stronger===a?b:a;transfer(s,stronger,weaker,weaker.cities.at(-1));r.assimilation=0;record(s,weaker.name+'的一座城市经长期联盟整合加入'+stronger.name);}continue;}
 const competition=Math.max(0,1-Math.hypot(a.x-b.x,a.y-b.y)/1200);r.tension=clamp(r.tension+competition*dt*2,0,100);r.relation=clamp(r.relation+(competition>.4?-dt*.3:dt*.25),0,100);
 if(r.relation>=65&&r.tension<40){r.allianceUntil=s.elapsed+20;record(s,a.name+'与'+b.name+'签订商业与防御联盟');}
 else if(r.tension>=65&&(r.truceUntil||0)<=s.elapsed&&E().random(s)<.22){r.war={started:s.elapsed,score:0};a.military.ratio=b.military.ratio=.06;record(s,a.name+'与'+b.name+'爆发边境冲突');}
 }
}
root.CivilStatecraft={tradePreview,curve,currencyShare,currencyTick,taxRate,economicPolicyTick,initialize,actions,politicalAction,assimilationTick,decisions,transfer,allianceTrade};
})(typeof window!=='undefined'?window:globalThis);
