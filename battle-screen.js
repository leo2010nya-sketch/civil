(function(root){
'use strict';
/* 全屏战斗界面：沙盘布阵 → 3/4 战场观测。只依赖 CivilBattle 与 CivilBattleArt。 */
const B=root.CivilBattle,A=root.CivilBattleArt;

function h(tag,cls,html){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(html!=null)el.innerHTML=html;
  return el;
}
function iconCanvas(type,side,size){
  const c=document.createElement('canvas');
  c.width=c.height=size*2;
  c.style.width=c.style.height=size+'px';
  const g=c.getContext('2d');
  g.scale(2,2);
  A.drawTypeIcon(g,type,size/2,size/2,size*.72,side);
  return c;
}

function mount(options){
  const container=options.container;
  container.classList.add('battle-root');
  const seed=B.seedOf(options.seed??7);

  container.innerHTML='';
  const canvas=h('canvas','battle-canvas');
  const top=h('header','battle-top');
  top.innerHTML=
    '<div class="bt-title"><span class="bt-kicker">战场观测</span><strong id="btName">'+(options.title||'边境会战')+'</strong></div>'+
    '<div class="bt-terrain" id="btTerrain"></div>'+
    '<div class="bt-right"><span class="bt-chip" id="btMode">布阵</span><button class="bt-exit" data-act="exit" title="退出">退出</button></div>';
  const roster=h('aside','battle-roster');
  roster.innerHTML='<div class="roster-head"><span>待命编组</span><b id="rosterMen">0 人</b></div><div class="roster-list" id="rosterList"></div><p class="roster-hint">从右侧拖入沙盘；双击棋子可撤回</p>';
  const grouping=h('label','roster-grouping','无骑士小组 <select aria-label="无骑士小组人数"></select>');
  const groupSize=grouping.querySelector('select');
  for(const size of B.unledGroupSizes)groupSize.add(new Option(size+' 人',size));
  roster.querySelector('.roster-head').after(grouping);
  const tools=h('div','battle-tools');
  tools.innerHTML=
    '<div class="tool-group"><span class="tool-label">阵型</span>'+
    '<button data-formation="line">线列</button><button data-formation="wedge">楔形</button>'+
    '<button data-formation="square">方阵</button><button data-formation="skirmish">散兵</button></div>'+
    '<div class="tool-group"><button data-act="clear">撤回全部</button><button class="primary" data-act="start">开始战斗</button></div>';
  const hud=h('div','battle-hud hidden');
  hud.innerHTML=
    '<div class="hud-side player"><div class="hud-label"><b>我方</b><span id="hudP">0</span></div><i class="hud-track"><em id="barP"></em></i></div>'+
    '<div class="hud-center"><button data-act="pause">暂停</button><button data-act="speed">1×</button></div>'+
    '<div class="hud-side enemy"><div class="hud-label"><b>敌方</b><span id="hudE">0</span></div><i class="hud-track"><em id="barE"></em></i></div>';
  const result=h('div','bf-result hidden');
  result.innerHTML=
    '<div class="br-card"><span class="br-kicker">战斗结束</span><h2 id="brTitle"></h2><p id="brText"></p>'+
    '<div class="br-stats" id="brStats"></div>'+
    '<div class="br-actions"><button data-act="readjust">调整阵型</button><button class="primary" data-act="again">再战</button></div></div>';
  const toastEl=h('div','battle-toast');
  container.append(canvas,top,roster,tools,hud,result,toastEl);

  const ctx=canvas.getContext('2d');
  const view={w:1,h:1,dpr:1};
  const $=id=>container.querySelector('#'+id);

  const state={
    mode:'deploy',time:0,last:0,acc:0,lod:'mid',
    dep:null,battle:null,terrain:null,kind:options.terrain||'plain',
    cam:{x:800,y:550,scale:.6},camTween:null,
    drag:null,hover:null,paused:false,speed:1,
    particles:[],arrows:[],slashes:[],resultShown:false,pan:null
  };

  /* 沙盘数据 */
  const rosterSpec=options.roster||[
    {type:'spearman',count:120},{type:'archer',count:80},{type:'shield',count:60},
    {type:'axeman',count:50},{type:'knight',count:6,knight:true},{type:'infantry',count:90}
  ];
  const enemySpec=options.enemy||[
    {type:'infantry',count:110},{type:'spearman',count:90},{type:'archer',count:70},
    {type:'shield',count:50},{type:'knight',count:4,knight:true}
  ];
  state.dep=B.createDeployment({seed:seed+1,roster:rosterSpec,enemy:enemySpec});
  state.terrain=A.buildTerrain(state.kind,state.dep.field,seed+2);
  /* 主游戏战役：地形由交战地点决定，结果交回主游戏结算 */
  const campaign=!!options.onResult;
  const men=options.menPerUnit||1;
  if(campaign){
    container.classList.add('campaign');
    container.querySelector('[data-act="exit"]').textContent='自动交战';
    container.querySelector('[data-act="exit"]').title='按当前布阵（未布阵则自动线列）直接打完本场';
    result.querySelector('.br-actions').innerHTML='<button class="primary" data-act="confirm">确认战果，返回国家</button>';
  }

  /* 地形切换 */
  const terrains=[['plain','平原'],['urban','城镇'],['forest','丛林'],['hill','山地']];
  const terrainBar=$('btTerrain');
  for(const [id,name] of terrains){
    const b=h('button',id===state.kind?'active':'',name);
    b.dataset.terrain=id;
    terrainBar.append(b);
  }
  terrainBar.addEventListener('click',e=>{
    const b=e.target.closest('button[data-terrain]');
    if(!b||state.mode!=='deploy'||campaign)return;
    state.kind=b.dataset.terrain;
    state.terrain=A.buildTerrain(state.kind,state.dep.field,seed+2);
    for(const x of terrainBar.children)x.classList.toggle('active',x===b);
  });

  /* 编组栏 */
  function renderRoster(){
    const list=$('rosterList');
    list.innerHTML='';
    const idle=state.dep.tokens.filter(t=>t.side===0&&!t.placed);
    grouping.hidden=!state.dep.tokens.some(t=>t.single||t.members);
    const size=Number(groupSize.value);
    const cards=[];
    for(const t of idle){
      if(t.single){
        const c=cards.find(c=>c.single&&c.type===t.type);
        if(c){c.tokens.push(t);continue;}
        cards.push({single:true,type:t.type,tokens:[t]});
      }else cards.push({single:false,type:t.type,tokens:[t]});
    }
    for(const c of cards){
      const t=c.tokens[0];
      const card=h('div','roster-card'+(c.single?' single':''));
      card.dataset.id=t.id;
      card.append(iconCanvas(t.type,0,30));
      const insufficient=c.single&&c.tokens.length<size;
      const sub=c.single?c.tokens.length+' 人'+(insufficient?' · 人数不足':'')
        :t.count+' 人'+(t.knight&&t.type!=='knight'?' · '+(t.knightName||'骑士')+'带队':'');
      const text=h('span','rc-text','<b>'+B.TYPES[t.type].name+(c.single?'':' 小队')+'</b><small>'+sub+'</small>');
      card.append(text);
      card.classList.toggle('unavailable',insufficient);
      card.addEventListener('pointerdown',e=>{
        if(insufficient)return;
        const preview=c.single?{...t,count:size,r:B.footprint(t.type,size)}:t;
        beginDrag(e,preview,true,c.single);
      });
      list.append(card);
    }
    if(!idle.length)list.append(h('p','roster-empty','全部编组已进入沙盘'));
    const men=state.dep.tokens.filter(t=>t.side===0&&!t.placed).reduce((s,t)=>s+t.count,0);
    $('rosterMen').textContent=men+' 人';
  }
  groupSize.onchange=renderRoster;
  renderRoster();

  /* 坐标换算 */
  function boardPoint(e){
    const rect=canvas.getBoundingClientRect();
    const mx=(e.clientX-rect.left)*view.w/rect.width,my=(e.clientY-rect.top)*view.h/rect.height;
    const fit=A.boardFit(state.dep,view);
    return {x:(mx-fit.ox)/fit.s,y:(my-fit.oy)/fit.s};
  }
  function battleScreen(e){
    const rect=canvas.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  }
  function screenToWorld(x,y){
    const c=state.cam;
    return {x:(x-view.w/2)/c.scale+c.x,y:(y-view.h/2)/(c.scale*A.TILT)+c.y};
  }

  /* 指针交互 */
  function beginDrag(e,token,fromRoster,unled=false){
    if(state.mode!=='deploy'||state.drag||e.button!==0)return;
    e.preventDefault();
    state.drag={token,fromRoster,unled,pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY};
    canvas.setPointerCapture?.(e.pointerId);
    container.classList.add('dragging');
  }
  function cancelDrag(e){
    if(!state.drag||e&&e.pointerId!==state.drag.pointerId)return;
    state.drag=null;
    container.classList.remove('dragging');
  }
  canvas.addEventListener('pointerdown',e=>{
    if(state.mode==='deploy'){
      const p=boardPoint(e);
      const t=B.tokenAt(state.dep,p.x,p.y);
      if(t&&t.side===0)beginDrag(e,t,false);
    }else{
      state.pan={x:e.clientX,y:e.clientY,camX:state.cam.x,camY:state.cam.y};
      canvas.setPointerCapture?.(e.pointerId);
    }
  });
  const onMove=e=>{
    if(state.mode==='deploy'){
      if(state.drag){
        if(e.pointerId!==state.drag.pointerId)return;
        state.drag.clientX=e.clientX;
        state.drag.clientY=e.clientY;
      }else{
        const p=boardPoint(e);
        const t=B.tokenAt(state.dep,p.x,p.y);
        state.hover=t&&t.side===0?t.id:null;
      }
    }else if(state.pan&&state.mode==='battle'){
      const c=state.cam;
      c.x=state.pan.camX-(e.clientX-state.pan.x)/c.scale;
      c.y=state.pan.camY-(e.clientY-state.pan.y)/(c.scale*A.TILT);
      clampCam();
    }
  };
  window.addEventListener('pointermove',onMove);
  const onUp=e=>{
    const drag=state.drag;
    if(state.mode==='deploy'&&drag&&e.pointerId===drag.pointerId){
      const p=boardPoint(e);
      const f=state.dep.field,z=B.ZONE.player;
      if(document.elementFromPoint(e.clientX,e.clientY)===canvas&&
        p.x>=f.w*z.x0&&p.x<=f.w*z.x1&&p.y>=f.h*z.y0&&p.y<=f.h*z.y1){
        if(drag.fromRoster){
          const t=drag.unled?B.groupUnled(state.dep,drag.token.id,drag.token.count):drag.token;
          if(t)B.place(state.dep,t.id,p.x,p.y);
        }else B.move(state.dep,drag.token.id,p.x,p.y);
        renderRoster();
      }
      cancelDrag(e);
    }
    state.pan=null;
  };
  window.addEventListener('pointerup',onUp);
  canvas.addEventListener('pointercancel',cancelDrag);
  canvas.addEventListener('lostpointercapture',cancelDrag);
  canvas.addEventListener('dblclick',e=>{
    if(state.mode!=='deploy')return;
    const p=boardPoint(e);
    const t=B.tokenAt(state.dep,p.x,p.y);
    if(t&&t.side===0){
      B.unplace(state.dep,t.id);
      renderRoster();
    }
  });
  canvas.addEventListener('wheel',e=>{
    if(state.mode!=='battle')return;
    e.preventDefault();
    const {x,y}=battleScreen(e);
    const before=screenToWorld(x,y);
    const factor=Math.exp(-e.deltaY*.0012);
    state.cam.scale=Math.max(minScale(),Math.min(3.6,state.cam.scale*factor));
    const after=screenToWorld(x,y);
    state.cam.x+=before.x-after.x;
    state.cam.y+=before.y-after.y;
    clampCam();
  },{passive:false});

  /* 镜头最远只能拉到地形外延刚好铺满屏幕，永远看不到黑边。 */
  function minScale(){
    const f=state.dep.field,m=A.MARGIN;
    return Math.max(view.w/(f.w+2*m),view.h/((f.h+2*m)*A.TILT));
  }
  function clampCam(){
    const c=state.cam,f=state.dep.field,m=A.MARGIN;
    c.scale=Math.max(minScale(),c.scale);
    const hw=view.w/2/c.scale,hh=view.h/2/(c.scale*A.TILT);
    c.x=Math.max(-m+hw,Math.min(f.w+m-hw,c.x));
    c.y=Math.max(-m+hh,Math.min(f.h+m-hh,c.y));
  }

  /* 顶部与按钮 */
  container.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.dataset.formation){
      B.autoDeploy(state.dep,'player',btn.dataset.formation,Number(groupSize.value));
      renderRoster();
      return;
    }
    const act=btn.dataset.act;
    if(act==='start')startBattle();
    else if(act==='clear'){
      B.withdrawAll(state.dep);
      renderRoster();
    }else if(act==='pause'){togglePause();}
    else if(act==='speed'){cycleSpeed();}
    else if(act==='readjust'){backToDeploy();}
    else if(act==='again'){restart();}
    else if(act==='exit'){if(campaign)autoBattle();else options.onExit?options.onExit():backToDeploy();}
    else if(act==='confirm'){confirmResult();}
  });
  const onKey=e=>{
    if(e.key==='Escape'&&!campaign){if(state.mode==='battle')backToDeploy();else options.onExit?.();}
    if(e.key===' '&&state.mode==='battle'){e.preventDefault();togglePause();}
  };
  window.addEventListener('keydown',onKey);

  function togglePause(){
    state.paused=!state.paused;
    container.querySelector('[data-act="pause"]').textContent=state.paused?'继续':'暂停';
  }
  function cycleSpeed(){
    state.speed=state.speed===1?2:state.speed===2?4:1;
    container.querySelector('[data-act="speed"]').textContent=state.speed+'×';
  }

  function startBattle(){
    const player=B.groups(state.dep,0),enemy=B.groups(state.dep,1);
    if(!player.length){
      toast('先把编组拖入沙盘，或点击阵型一键布阵');
      return;
    }
    state.battle=B.createBattle({seed:seed+3,player,enemy,field:state.dep.field,obstacles:state.terrain.obstacles,terrainKind:state.kind,defendingSide:options.defendingSide});
    state.mode='battle';
    state.paused=false;state.speed=1;state.acc=0;state.resultShown=false;
    state.particles.length=0;state.arrows.length=0;state.slashes.length=0;
    resetCamera();
    container.classList.add('in-battle');
    roster.classList.add('hidden');
    tools.classList.add('hidden');
    hud.classList.remove('hidden');
    result.classList.add('hidden');
    $('btMode').textContent='交战中';
    $('btMode').classList.add('live');
    toast('滚轮缩放，拖拽平移；放大到近处可见完整动作');
  }
  /* 战役模式：一键打完本场（未布阵时先自动线列） */
  function autoBattle(){
    if(state.mode==='deploy'){
      if(!state.dep.tokens.some(t=>t.side===0&&t.placed))B.autoDeploy(state.dep,'player','line',Number(groupSize.value));
      startBattle();
    }
    if(state.battle&&state.battle.status==='running'){B.advance(state.battle,400);drainEvents();}
  }
  let confirmed=false;
  function confirmResult(){
    if(confirmed||!state.battle||!state.battle.result)return;
    confirmed=true;
    options.onResult(state.battle.result);
  }
  function centerBattleCamera(initial){
    const b=state.battle;
    if(!b)return;
    let px=0,py=0,ex=0,ey=0,np=0,ne=0;
    for(const u of b.units){
      if(!u.alive)continue;
      if(u.side===0){px+=u.x;py+=u.y;np++;}
      else{ex+=u.x;ey+=u.y;ne++;}
    }
    if(!np||!ne)return;
    px/=np;py/=np;ex/=ne;ey/=ne;
    const mid={x:(px+ex)/2,y:(py+ey)/2};
    const span=Math.hypot(px-ex,py-ey);
    /* 开场镜头框住两军正面，再由玩家自行推近 */
    const scale=Math.max(minScale(),Math.min(1.1,Math.min(view.w*.7,view.h*.7/A.TILT)/Math.max(300,span)));
    if(initial)state.camTween.to={x:mid.x,y:mid.y,scale};
    else state.cam={x:mid.x,y:mid.y,scale};
  }
  function backToDeploy(){
    state.mode='deploy';
    state.battle=null;state.camTween=null;state.resultShown=false;
    state.particles.length=0;state.arrows.length=0;state.slashes.length=0;
    container.classList.remove('in-battle');
    roster.classList.remove('hidden');
    tools.classList.remove('hidden');
    hud.classList.add('hidden');
    result.classList.add('hidden');
    $('btMode').textContent='布阵';
    $('btMode').classList.remove('live');
    renderRoster();
  }
  function restart(){
    const player=B.groups(state.dep,0),enemy=B.groups(state.dep,1);
    state.battle=B.createBattle({seed:seed+3,player,enemy,field:state.dep.field,obstacles:state.terrain.obstacles,terrainKind:state.kind,defendingSide:options.defendingSide});
    state.resultShown=false;state.paused=false;state.speed=1;state.acc=0;
    state.particles.length=0;state.arrows.length=0;state.slashes.length=0;
    result.classList.add('hidden');
    resetCamera();
  }
  function resetCamera(){
    const f=state.dep.field;
    state.cam={x:f.w*.5,y:f.h*.5,scale:minScale()};
    state.camTween={from:{...state.cam},to:null,t:0};
    centerBattleCamera(true);
  }

  let toastTimer=0;
  function toast(msg){
    toastEl.textContent=msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>toastEl.classList.remove('show'),2800);
  }

  /* 事件 → 粒子 */
  function drainEvents(){
    const b=state.battle;
    if(!b)return;
    for(const ev of b.events){
      if(ev.type==='attack'){
        if(ev.unit==='archer'||ev.unit==='longbowman'){
          state.arrows.push({x0:ev.x,y0:ev.y,x1:ev.tx,y1:ev.ty,t:0,dur:.32});
        }else{
          state.slashes.push({x:ev.tx,y:ev.ty,t:0,dur:.16,side:ev.side});
        }
      }else if(ev.type==='hit'){
        for(let i=0;i<3;i++)state.particles.push({x:ev.x+(Math.random()-.5)*8,y:ev.y+(Math.random()-.5)*6,
          vx:(Math.random()-.5)*45,vy:-25-Math.random()*40,life:.45,max:.45,
          color:ev.side===0?'#e7b3a6':'#f0dca2',size:1.5+Math.random()*1.5});
      }else if(ev.type==='dodge'){
        for(let i=0;i<2;i++)state.particles.push({x:ev.x,y:ev.y,vx:(Math.random()-.5)*30,vy:-20,life:.3,max:.3,color:'#dfe8ea',size:1.2});
      }else if(ev.type==='death'){
        for(let i=0;i<5;i++)state.particles.push({x:ev.x+(Math.random()-.5)*10,y:ev.y,vx:(Math.random()-.5)*60,vy:-15-Math.random()*30,life:.7,max:.7,color:'#8d8270',size:1.5+Math.random()*2});
      }
    }
    b.events.length=0;
  }

  /* 每帧 */
  function resize(){
    const rect=container.getBoundingClientRect();
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const w=Math.max(1,Math.round(rect.width)),hh=Math.max(1,Math.round(rect.height));
    if(view.w!==w||view.h!==hh||view.dpr!==dpr){
      view.w=w;view.h=hh;view.dpr=dpr;
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(hh*dpr);
      canvas.style.width=w+'px';canvas.style.height=hh+'px';
    }
  }

  let raf=0,destroyed=false;
  function frame(ts){
    if(destroyed)return;
    const dt=state.last?Math.min(.05,(ts-state.last)/1000):0;
    state.last=ts;
    state.time+=dt;
    resize();

    if(state.mode==='deploy'){
      A.drawBoard(ctx,state.dep,view,state.time,{
        kind:state.kind,terrain:state.terrain,
        drag:state.drag?{token:state.drag.token,...boardPoint(state.drag)}:null,
        hover:state.hover
      });
    }else if(state.battle){
      if(state.camTween&&state.camTween.to){
        const tw=state.camTween;
        tw.t=Math.min(1,tw.t+dt/1.15);
        const e=1-Math.pow(1-tw.t,3);
        state.cam.x=tw.from.x+(tw.to.x-tw.from.x)*e;
        state.cam.y=tw.from.y+(tw.to.y-tw.from.y)*e;
        state.cam.scale=tw.from.scale+(tw.to.scale-tw.from.scale)*e;
        clampCam();
        if(tw.t>=1)state.camTween=null;
      }
      if(!state.paused&&state.battle.status==='running'){
        state.acc+=dt*state.speed;
        let guard=0;
        while(state.acc>=.05&&guard++<10){B.step(state.battle,.05);state.acc-=.05;}
      }
      drainEvents();
      const lod=B.lodFor(A.spriteHeight(state.cam.scale),state.lod);
      state.lod=lod;
      A.drawBattle(ctx,state.battle,state.terrain,state.cam,view,state.battle.time,lod);
      drawEffects(dt);
      updateHud();
      if(state.battle.status==='over'&&!state.resultShown)showResult();
    }
    raf=requestAnimationFrame(frame);
  }

  function drawEffects(dt){
    const ctxS=ctx;
    ctxS.setTransform(view.dpr,0,0,view.dpr,0,0);
    const c=state.cam;
    const P=(x,y)=>A.project(c,view,x,y);

    for(const a of state.arrows){
      a.t+=dt;
      const k=Math.min(1,a.t/a.dur);
      const sx0=P(a.x0,a.y0),sx1=P(a.x1,a.y1);
      const x=sx0.x+(sx1.x-sx0.x)*k,y=sx0.y+(sx1.y-sx0.y)*k-Math.sin(k*Math.PI)*46*c.scale;
      ctxS.strokeStyle='#e8d9a8';ctxS.lineWidth=Math.max(1,1.2*c.scale);
      ctxS.beginPath();ctxS.moveTo(x,y);ctxS.lineTo(x-(sx1.x-sx0.x)*.045,y-(sx1.y-sx0.y)*.045);ctxS.stroke();
    }
    state.arrows=state.arrows.filter(a=>a.t<a.dur);

    for(const s of state.slashes){
      s.t+=dt;
      const p=P(s.x,s.y),k=s.t/s.dur;
      ctxS.globalAlpha=1-k;
      ctxS.strokeStyle=s.side===0?'#d8ecff':'#ffd8c8';
      ctxS.lineWidth=Math.max(1,1.4*c.scale);
      ctxS.beginPath();
      ctxS.arc(p.x,p.y,Math.max(4,7*c.scale),-1.1+k*.7,.9+k*.5);
      ctxS.stroke();
      ctxS.globalAlpha=1;
    }
    state.slashes=state.slashes.filter(s=>s.t<s.dur);

    for(const p of state.particles){
      p.t=(p.t||0)+dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=90*dt;
      const sp=P(p.x,p.y);
      ctxS.globalAlpha=Math.max(0,1-p.t/p.max);
      ctxS.fillStyle=p.color;
      const sz=Math.max(1,p.size*c.scale);
      ctxS.fillRect(sp.x,sp.y,sz,sz);
    }
    ctxS.globalAlpha=1;
    state.particles=state.particles.filter(p=>p.t<p.max);
  }

  function updateHud(){
    const b=state.battle;
    const pa=B.aliveCount(b,0),ea=B.aliveCount(b,1);
    $('hudP').textContent=Math.round(pa*men);
    $('hudE').textContent=Math.round(ea*men);
    $('barP').style.width=(100*pa/Math.max(1,b.initial[0]))+'%';
    $('barE').style.width=(100*ea/Math.max(1,b.initial[1]))+'%';
  }

  function showResult(){
    state.resultShown=true;
    const r=state.battle.result;
    const title=r.winner==='player'?'战场告捷':r.winner==='enemy'?'战线崩溃':'两败俱伤';
    $('brTitle').textContent=title;
    $('brText').textContent=r.winner==='player'
      ?'敌军失去战斗力，残余部队正在撤离。'
      :r.winner==='enemy'?'我方阵线被击穿，幸存者退回后方。':'双方都无力再战，战场上只剩收尸的人。';
    const names=['我方','敌方'];
    $('brStats').innerHTML=names.map((n,i)=>
      '<div class="br-stat"><span>'+n+'</span><b>−'+Math.round(r.losses[i]*men)+'</b><small>存活 '+Math.round(r.alive[i]*men)+' / '+Math.round(state.battle.initial[i]*men)+'</small></div>'
    ).join('');
    result.classList.remove('hidden');
    if(campaign)container.querySelector('[data-act="exit"]').classList.add('hidden');
  }

  const api={
    state,container,
    get deployment(){return state.dep;},
    startBattle,backToDeploy,
    /* 预览与测试用：直接推进战场时间 */
    fastForward(seconds){if(state.battle){B.advance(state.battle,seconds);drainEvents();}},
    focus(scale){if(!state.battle)return;state.camTween=null;centerBattleCamera(false);state.cam.scale=scale;clampCam();},
    destroy(){destroyed=true;cancelAnimationFrame(raf);window.removeEventListener('keydown',onKey);window.removeEventListener('pointermove',onMove);window.removeEventListener('pointerup',onUp);}
  };
  raf=requestAnimationFrame(frame);
  return api;
}

root.CivilBattleScreen={mount};
})(typeof window!=='undefined'?window:globalThis);
