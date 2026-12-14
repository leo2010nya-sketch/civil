(function(root){
'use strict';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function initialize(s){if(s.startMode!=='governance')return null;const g=root.CivilGovernance.initialize(s);g.residence ||= {name:'执政者',x:50,y:72,diary:[],reports:[],urgent:[]};const r=g.residence;r.diary||=[];r.reports||=[];r.urgent||=[];return r;}
function writeDiary(s,text){const r=initialize(s);if(!r)return{ok:false,message:'此模式没有人物日记'};const period=Math.floor(s.elapsed/50);if(period<1)return{ok:false,message:'纪元 50 年后可记录第一篇日记'};if(r.diary.some(d=>d.period===period))return{ok:false,message:'本期日记已经记录'};text=String(text||'').trim().slice(0,6000);if(!text)return{ok:false,message:'请先写下日记'};r.diary.unshift({period,year:s.year,text});return{ok:true,message:'日记已保存'};}
function ensureHall(s){if(s.startMode!=='governance')return;initialize(s);let b=s.buildings.find(b=>b.civicHall);if(!b)b=s.buildings.find(b=>b.type==='council');if(b){b.civicHall=true;s.governance.residence.buildingId=b.id;}return b;}
let host,callback,getState,onChange,target=null,last=0,frameId=0;const keys=new Set();let path=[],prompt,nearStation=null;
function mount(get,open,changed){getState=get;callback=open;onChange=changed;host=document.createElement('section');host.id='residence';host.className='hidden';host.setAttribute('aria-label','执政者办公房间');host.innerHTML=`<header><div><small>市政大厅 · 办公室</small><h1 id="residentName">执政者</h1></div><button id="residenceMap">返回大地图 ↗</button></header><div class="office-room" id="officeFloor"><div class="back-wall"></div><div class="side-wall"></div><div class="wall-cornice"></div><div class="office-lamp lamp-left"><i></i></div><div class="office-lamp lamp-right"><i></i></div><div class="office-curtain curtain-left"></div><div class="office-curtain curtain-right"></div><div class="office-window"><i></i><i></i><i></i></div><div class="office-rug"><i>❦</i></div><div class="floor-light"></div><button class="office-station desk" data-station="policy"><span class="furniture"><span class="desk-paper"></span><span class="inkwell"></span><span class="quill"></span></span><b>书桌</b><small>拟写政策</small></button><button class="office-station atlas" data-station="map"><span class="furniture"><span class="map-land"></span><span class="map-compass">✥</span></span><b>地图台</b><small>查看地形</small></button><button class="office-station scrolls" data-station="reports"><span class="furniture"><span class="hanging-scroll"></span><span class="inkwell"></span></span><b>文书台</b><small>编写报告</small></button><button class="office-station library" data-station="archive"><span class="furniture"><span class="book-row"></span><span class="book-row"></span><span class="book-row"></span></span><b>书架</b><small>记录与日记</small></button><div id="officePerson" aria-label="玩家人物"><i class="person-head"></i><i class="person-body"></i><i class="person-feet"></i><i class="person-arm arm-left"></i><i class="person-arm arm-right"></i><i class="person-collar"></i><span id="personLabel">执政者</span></div></div><footer><span>WASD 移动 · E 使用附近家具 · 点击家具前往</span><button id="residentRename">人物姓名</button></footer>`;document.getElementById('game').append(host);prompt=document.createElement('section');prompt.id='officeInteraction';prompt.className='hidden';prompt.setAttribute('role','dialog');prompt.setAttribute('aria-label','物件交互');document.body.append(prompt);root.CivilOfficePixels?.mount(host,()=>initialize(getState()),()=>getState());host.querySelector('#residenceMap').onclick=()=>show(false);host.querySelector('#residentRename').onclick=()=>callback('journal');host.querySelectorAll('[data-station]').forEach(b=>b.onclick=()=>{if(!canWalk())return;if(b.dataset.station==='chair'&&nearStation==='chair'){useStation('chair');return;}host.classList.remove('seated');const r=initialize(getState());path=root.CivilOfficePixels.route(r.x,r.y,b.dataset.station);target=path.shift()||null;animate();});document.addEventListener('keydown',e=>{if(host.classList.contains('hidden')||e.target.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;const key=e.key.toLowerCase();if(key==='e'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&canWalk())useNearby();return;}if(!canWalk())return;if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(key)){e.preventDefault();e.stopImmediatePropagation();host.classList.remove('seated');keys.add(key);target=null;path=[];animate();}},true);document.addEventListener('keyup',e=>{keys.delete(e.key.toLowerCase());});window.addEventListener('blur',()=>{keys.clear();target=null;});}
function canWalk(){return host&&!host.classList.contains('hidden')&&document.getElementById('detailPanel').classList.contains('hidden')&&document.getElementById('dialogBackdrop').classList.contains('hidden')&&!document.getElementById('eventPopup').classList.contains('important');}
function useStation(station){
if(!canWalk())return;
keys.clear();target=null;path=[];
if(station==='chair'){
 const r=initialize(getState());
 Object.assign(r,root.CivilOfficePixels.approach('chair'));
 host.classList.toggle('seated');
 host.classList.remove('walking');
 paint();onChange();return;
}
if(station==='map')show(false);else callback({policy:'policy',reports:'officeReport',archive:'journal',budget:'budget',tax:'budget',mail:'cabinet',economy:'economy'}[station]);}
function updateInteraction(){
 if(!prompt)return;
 const r=initialize(getState()), seated=host.classList.contains('seated');
 const id=r&&!host.classList.contains('hidden')?(seated?'chair':root.CivilOfficePixels.nearby(r.x,r.y)):null;
 const action=id==='chair'?(seated?'起身':'坐下'):null;
 if(id!==nearStation||(action||'')!==prompt.dataset.chairAction){
  nearStation=id;
  prompt.dataset.chairAction=action||'';
  const names={chair:['扶椅',action],policy:['书桌','拟写政策'],reports:['卷轴','编写报告'],archive:['书架','查看档案与日记'],map:['地图卷架','查看地形'],budget:['账簿','调整公共预算'],tax:['钱柜','查看税务'],mail:['信件','查看来信'],economy:['地球仪','查看经济']};
  if(id){
   prompt.innerHTML='<strong>'+names[id][0]+'</strong><button id="officeUse">'+names[id][1]+' <kbd>E</kbd></button>';
   prompt.querySelector('button').onclick=()=>useStation(id);
  }
 }
 prompt.classList.toggle('hidden',!id);
}
function useNearby(){updateInteraction();if(nearStation)useStation(nearStation);}
function move(r,x,y){const world=root.CivilOfficePixels;let moved=false;if(world.canStand(x,r.y)){moved ||= Math.abs(x-r.x)>.001;r.x=x;}if(world.canStand(r.x,y)){moved ||= Math.abs(y-r.y)>.001;r.y=y;}return moved;}

function animate(){if(frameId)return;last=performance.now();frameId=requestAnimationFrame(step);}
// The two axes use different scales to match the room perspective.
const walkX=12, walkY=22;
const footstepSpacing = 48; // Two footfalls per eight-frame walk cycle.
let footstepSamples, nextFootstep = 0;
let soundEnabled = true;
function setSound(enabled){
 soundEnabled = enabled;
 if(!enabled) footstepSamples?.forEach(sample=>sample.pause());
}
function playFootstep(){
 if(!soundEnabled)return;
 footstepSamples ??= [1,2,3,4].map(number=>{
  const sample=new Audio('assets/audio/office-step-'+number+'.ogg');
  sample.volume=.28;
  return sample;
 });
 const sample=footstepSamples[nextFootstep];
 nextFootstep=(nextFootstep+1)%footstepSamples.length;
 sample.currentTime=0;
 sample.play().catch(()=>{}); // Playback can be blocked by browser audio settings.
}

function step(now){
 frameId=0;
 const r=initialize(getState());
 if(!r||!canWalk()){
  target=null;path=[];keys.clear();host?.classList.remove('walking');return;
 }
 const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;
 const dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
 const dy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
 const startX=r.x,startY=r.y;
 if(dx||dy){
  const length=Math.hypot(dx,dy);
  move(r,r.x+dx/length*dt*walkX,r.y+dy/length*dt*walkY);
 }else{
  let remaining=dt;
  while(target&&remaining>0){
   const offsetX=target.x-r.x,offsetY=target.y-r.y;
   const duration=Math.hypot(offsetX/walkX,offsetY/walkY);
   const fraction=duration>remaining?remaining/duration:1;
   const nextX=r.x+offsetX*fraction,nextY=r.y+offsetY*fraction;
   move(r,nextX,nextY);
   if(Math.abs(r.x-nextX)>.00001||Math.abs(r.y-nextY)>.00001){
    target=null;path=[];break;
   }
   remaining-=Math.min(duration,remaining);
   if(fraction===1)target=path.shift()||null;
  }
 }
 const movedX=(r.x-startX)/walkX,movedY=(r.y-startY)/walkY;
 const distance=Math.hypot(movedX,movedY);
 if(distance>0){
  host.dataset.facing=Math.abs(movedX)>=Math.abs(movedY)?(movedX<0?'left':'right'):(movedY<0?'back':'front');
  const previousDistance=Number(host.dataset.walkDistance||0);
  const walkDistance=previousDistance+distance*144;
  host.dataset.walkDistance=String(walkDistance);
  if(Math.floor(walkDistance/footstepSpacing)>Math.floor(previousDistance/footstepSpacing))playFootstep();
 }
 host.classList.toggle('walking',distance>0&&Boolean(dx||dy||target));
 paint();
 if(distance>0)onChange();
 if(dx||dy||target)frameId=requestAnimationFrame(step);
}
function paint(){updateInteraction();root.CivilOfficePixels?.draw();const r=initialize(getState());if(!r)return;const p=host.querySelector('#officePerson');p.style.left=r.x+'%';p.style.top=r.y+'%';p.style.zIndex=String(Math.round(r.y)+10);p.style.setProperty('--person-scale',String(.8+r.y/220));host.querySelector('#residentName').textContent=r.name;host.querySelector('#personLabel').textContent=r.name;}
function show(visible){if(!host)return;const s=getState();visible=visible&&s.startMode==='governance';host.classList.toggle('hidden',!visible);keys.clear();if(visible){ensureHall(s);const r=initialize(s);if(!root.CivilOfficePixels.canStand(r.x,r.y)){r.x=50;r.y=88;}paint();}else{target=null;path=[];host.classList.remove('seated');updateInteraction();}document.getElementById('officeButton')?.classList.toggle('hidden',s.startMode!=='governance');}
function archiveHTML(s){const r=initialize(s),period=Math.floor(s.elapsed/50),available=period>=1&&!r.diary.some(d=>d.period===period);return `<label class="form-label">人物姓名<input id="residentNameInput" maxlength="24" value="${escape(r.name)}"></label><button id="saveResidentName" class="primary-button">保存姓名</button><h3>玩家日记</h3>${available?'<textarea id="diaryText" maxlength="6000" rows="7" placeholder="写下这五十年的选择与感受"></textarea><button id="saveDiary" class="primary-button">保存本期日记</button>':`<p>下一次记录：纪元 ${(period+1)*50} 年</p>`}${r.diary.map(d=>`<article class="archive-entry"><small>纪元 ${Math.floor(d.year)} 年</small><p>${escape(d.text)}</p></article>`).join('')}<h3>重要记录</h3>${s.history.filter(h=>h.kind==='milestone'||h.priority==='major'||h.data?.priority==='major').slice(0,80).map(h=>`<article class="archive-entry"><small>纪元 ${Math.floor(h.time)} 年</small><h4>${escape(h.title)}</h4><p>${escape(h.body)}</p></article>`).join('')}<h3>已归档报告</h3>${r.reports.map(report=>`<article class="archive-entry"><h4>${escape(report.title)}</h4><p>${escape(report.text)}</p></article>`).join('')}<h3>紧急信件存档</h3>${r.urgent.slice(0,60).map(h=>`<article class="archive-entry"><h4>${escape(h.title)}</h4><p>${escape(h.body)}</p></article>`).join('')}`;}
function isSeated(){return !!host&&!host.classList.contains('hidden')&&host.classList.contains('seated');}
root.CivilResidence={setSound,isSeated,initialize,writeDiary,ensureHall,mount,show,archiveHTML};
})(window);
