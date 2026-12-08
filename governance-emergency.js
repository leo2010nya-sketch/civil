(function(root){
  'use strict';
  const E=root.CivilEngine;
  const minute=60;
  const cases={
    inflation:{
      title:'恶性通货膨胀', body:'物价跳涨，商户缩短报价有效期，工资赶不上生活成本。',
      shock:s=>{s.economy.inflation=Math.max(.9,s.economy.inflation);s.economy.priceIndex*=1.35;},
      stages:[
        ['稳定货币预期',[
          ['加息并收紧信贷','压低信用扩张，企业融资成本上升。',0,s=>Object.assign(s.economy.policy,{interest:.17,credit:.19})],
          ['削减可延后政府支出','收缩需求，公共项目失去部分拨款。',0,s=>{s.economy.policy.spending=.04;s.budget.construction*=.7;}]
        ]],
        ['保护实际收入',[
          ['补助低收入家庭','以财政支出补偿基本生活成本。',.035,s=>{s.stability=Math.min(99,s.stability+4);}],
          ['建立生活必需品周转储备','增加实物供应，动用国内粮食库存。',0,s=>{s.resources.food*=.88;}]
        ]]
      ],
      finish:s=>{s.economy.inflation=Math.min(.04,s.economy.inflation);}
    },
    famine:{
      title:'区域性饥荒',body:'歉收造成粮价上涨，受灾地区的公共粮仓开始见底。',
      shock:s=>{s.resources.food=Math.min(s.resources.food,s.population*.65);},
      stages:[
        ['恢复粮食供应',[
          ['集中采购外部粮源','财政承担紧急采购价格，补充公共库存。',.08,s=>{s.resources.food+=s.population*.65;}],
          ['统一调配地区存粮','将地方储备转入公共供应，征购会损害信任。',0,s=>{s.resources.food+=s.population*.35;s.stability=Math.max(15,s.stability-5);}]
        ]],
        ['稳定下一季供给',[
          ['资助农户复产','补贴播种和运输，提高农田产出。',.045,s=>{for(const b of s.buildings)if(['farm','estate'].includes(b.type)&&b.status==='complete')b.outputMultiplier=(b.outputMultiplier||1)*1.06;}],
          ['继续实施配给','保留现金储备，工业投资暂时让位于农业。',0,s=>{s.governance.stance.industry=Math.max(0,s.governance.stance.industry-15);}]
        ]]
      ],
      finish:s=>{s.resources.food=Math.min(root.CivilLogistics.capacity(s,'food'),s.resources.food+s.population*.2);}
    },
    market:{
      title:'股市崩盘',body:'资产价格暴跌，企业融资中断，银行开始缩减授信。',
      shock:s=>{s.economy.confidence=Math.min(35,s.economy.confidence);s.economy.activity*=.8;},
      stages:[
        ['防止流动性枯竭',[
          ['设立应急贷款窗口','降低借贷成本，财政承担担保风险。',.055,s=>{s.economy.policy.interest=.025;s.economy.policy.credit=.55;}],
          ['组织债务重组','财政现金支出较低，公共债务接手一部分损失。',0,s=>{s.economy.debt+=s.population*.09;s.economy.policy.credit=.29;}]
        ]],
        ['恢复就业与投资',[
          ['实施就业补贴','以公共支出托住就业和消费。',.045,s=>{s.economy.policy.spending=Math.max(.18,s.economy.policy.spending);}],
          ['优先降低企业融资负担','通过宽松信贷恢复投资，承担杠杆回升的风险。',0,s=>{s.economy.policy.credit=.57;}]
        ]]
      ],
      finish:s=>{s.economy.confidence=Math.max(65,s.economy.confidence);s.economy.activity=Math.max(.85,s.economy.activity);}
    },
    attack:{
      title:'重大公共安全事件',body:'恐怖袭击造成公共服务中断，政府需要安置受影响居民并恢复公众信任。',
      shock:s=>{s.stability=Math.max(15,s.stability-11);},
      stages:[
        ['救助受影响居民',[
          ['拨付紧急救助经费','财政为家庭与受影响商户提供救济。',.05,s=>{s.stability=Math.min(99,s.stability+3);}],
          ['调拨地方公共服务','调整既有支出，其他公共项目延后。',0,s=>{s.budget.construction*=.75;}]
        ]],
        ['恢复公共服务与监督',[
          ['设立独立调查与赔偿机制','持续公开调查进度，加快恢复社会信任。',.025,s=>{s.stability=Math.min(99,s.stability+4);}],
          ['授权地方议会监督重建','减少中央支出，扩大地方公共服务职责。',0,s=>{s.governance.stance.housing=Math.min(100,s.governance.stance.housing+15);}]
        ]]
      ],
      finish:s=>{s.stability=Math.min(99,s.stability+4);}
    },
    war:{
      title:'外国发动大规模战争',body:'邻国发动战争，边境贸易中断，政府须安排财政并制定停战授权。',
      shock:(s,c)=>root.CivilWarfare.openEmergencyWar(s,c.nationId),
      stages:[
        ['安排战时公共预算',[
          ['增设民生与补给专项','增加财政支出，保障战时粮食供应。',.06,s=>{s.resources.food+=s.population*.28;}],
          ['暂缓非必要工程','释放公共预算，工程投入下降。',0,s=>{s.budget.construction*=.65;}]
        ]],
        ['拟定停战授权',[
          ['授权第三方斡旋','为监督与安置提供公共资金，争取签订停战。',.04,s=>{s.governance.stance.diplomacy=Math.max(75,s.governance.stance.diplomacy);}],
          ['接受边境贸易暂缓条款','以限制战后贸易换取停战，影响出口恢复。',0,(s,c)=>{const n=s.neighbors.find(n=>n.id===c.nationId);if(n)n.embargo=true;}]
        ]]
      ],
      finish:(s,c)=>root.CivilWarfare.closeEmergencyWar(s,c.nationId)
    }
  };

  function interval(s){
    const u=Math.max(Number.EPSILON,E.random(s)),v=E.random(s);
    return Math.max(1,(30+2*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v))*minute);
  }

  function advance(s,seconds){
    if(s.startMode!=='governance'||!Number.isFinite(seconds)||seconds<=0)return false;
    const g=root.CivilGovernance.initialize(s);
    const clock=g.emergency||={remaining:interval(s),serial:0,active:null};
    const c=clock.active;
    if(c){
      if(!c.order)return false;
      c.order.remaining-=seconds;
      if(c.order.remaining>0)return false;
      c.stage++;
      c.order=null;
      const spec=cases[c.type];
      if(c.stage===spec.stages.length){
        spec.finish(s,c);
        clock.active=null;
        g.nextLetter=s.elapsed+8;
        E.notify(s,'milestone',spec.title+'解除','紧急措施已经完成，恢复处理日常事务。',{priority:'major',governanceEmergency:true,dedupe:'emergency-end:'+c.id});
      }
      return true;
    }
    clock.remaining-=seconds;
    if(clock.remaining>0)return false;
    const neighbor=s.neighbors.find(n=>(!(n.pactUntil>s.elapsed)&&!(n.truceUntil>s.elapsed))||root.CivilWarfare.isAtWar(s,n.id));
    const options=Object.keys(cases).filter(key=>(key!=='war'||neighbor)&&key!==clock.previous);
    const type=options[Math.floor(E.random(s)*options.length)];
    clock.remaining=interval(s);
    clock.previous=type;
    const active=clock.active={id:++clock.serial,type,nationId:type==='war'?neighbor.id:null,stage:0,order:null};
    const spec=cases[type];
    s.events=s.events.filter(e=>e.data?.governanceEmergency);
    spec.shock(s,active);
    const body=type==='war'?neighbor.name+'已发动战争。'+spec.body:spec.body;
    E.notify(s,'failure',spec.title,body,{priority:'major',governanceEmergency:true,dedupe:'emergency-start:'+active.id});
    return true;
  }

  function view(s){
    const c=s.governance?.emergency?.active;
    if(!c)return null;
    const spec=cases[c.type], [task,choices]=spec.stages[c.stage];
    const indicators={
      inflation:['通胀率',s.economy.inflation,'percent'],
      famine:['公共粮食储备',s.resources.food,'number'],
      market:['市场信心',s.economy.confidence,'number'],
      attack:['公众信任',s.stability,'number'],
      war:['军事补给',s.warfare.supply,'percent']
    };
    return {title:spec.title,body:spec.body,indicator:indicators[c.type],task,stage:c.stage+1,total:spec.stages.length,order:c.order?.label,
      choices:choices.map(([label,detail,share])=>({label,detail,cost:Math.ceil(s.population*share)}))};
  }

  function choose(s,index){
    const c=s.governance?.emergency?.active;
    const choice=c&&!c.order&&cases[c.type].stages[c.stage][1][index];
    if(!choice)return {ok:false,message:'当前没有待签署的措施。'};
    const [label,,share,apply]=choice,cost=Math.ceil(s.population*share);
    if(s.resources.treasury<cost)return {ok:false,message:'公共预算不足，可选择其他方案。'};
    s.resources.treasury-=cost;
    apply(s,c);
    c.order={label,remaining:(5+E.random(s)*2.5)*minute};
    return {ok:true,message:'措施已签署，执行机构正在落实。'};
  }

  root.CivilGovernanceEmergency={advance,view,choose};
})(typeof window!=='undefined'?window:globalThis);
