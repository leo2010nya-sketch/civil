(function () {
  'use strict';
  const E = window.CivilEngine;
  const S = window.CivilSociety;
  const $ = (id) => document.getElementById(id);
  const icon = (name, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name==='coin'&&!hasCurrency()?'compass':name}"/></svg>`;
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const number = (n, digits = 0) => Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: digits });
  const signed = n => `${n >= 0 ? '+' : ''}${number(n, 1)}`;
  const date = year => `纪元 ${number(Math.max(0,Math.floor(year)))} 年`;
  const resourceNames = { food: '粮食', wood: '木材', stone: '石材', treasury: '公共储备' };
  const resourceIcons = { food: 'food', wood: 'wood', stone: 'stone', treasury: 'coin' };
  for(const r of E.resources){resourceNames[r.id]=r.name;resourceIcons[r.id]=r.icon;}
  const definitionIcons = { house: 'home', sprout: 'food', tree: 'wood', water: 'water', grain: 'food', road: 'compass', hammer: 'build', council: 'policy', stone: 'stone', clay: 'clay', bridge: 'water', market: 'coin', book: 'report', forge: 'build', factory: 'industry', health: 'health', power: 'sun', research: 'reform', people: 'people', palisade:'shield',watchtower:'tower',wall:'shield',windmill:'mill',watermill:'mill',warehouse:'warehouse',townhouse:'home',apartment:'apartments',clinic:'health',academy:'report',machineworks:'industry',publicschool:'report',railstation:'rail',steamplant:'industry',estate:'food',defense:'shield',housing:'home',education:'report',storage:'warehouse',transport:'rail',shrine:'culture',temple:'culture',plaza:'people',theater:'culture',printing:'report',museum:'culture',manor:'crown',castle:'tower',guildhall:'build',inn:'home',harbor:'water',fair:'coin',aqueduct:'water',sewer:'water',tram:'rail',taxoffice:'coin',brickhouse:'home',barracks:'war',culture:'culture',crown:'crown',war:'war',bank:'bank',mint:'coin',exchange:'market',postoffice:'post' };
  const hasCurrency = () => E.hasCurrency ? E.hasCurrency(state) : !!state.currency?.adopted;
  const modeName = s => s.startMode==='governance'?'执政模式':s.startMode === 'city' ? '继承模式' : '开拓模式';
  const civicIcon = d => d.icon === 'market' && !hasCurrency() ? 'compass' : definitionIcons[d.icon] || 'build';
  const civicName = d => d.id==='hut'&&world?.visualEra()!=='village'?'基础民居':d.id==='path'&&world?.visualEra()!=='village'?'基础道路':d.name;
  const civicDescription = d => !hasCurrency()&&d.id==='council'?'建立公共议程，组织公共劳动与制度改革。':!hasCurrency() && ['market', 'trade'].includes(d.id) ? '联结地区，以物资交换满足不同需求。' : d.desc;
  function readableEvent(item) {
    const data=item.data||{},proposal=state.proposals.find(p=>p.id===data.proposalId);
    const clauses=[...(data.clauses||[]),...(proposal?.clauses||[]),...(data.policy?[data.policy]:[])];
    return !clauses.some(id=>{const d=E.policies.find(p=>p.id===id);return d&&!E.available(state,d).ok;})&&!(data.reform==='labor'&&data.choice==='wage'&&!hasCurrency());
  }
  const STORAGE = 'civil.saves.v2',Save=window.CivilStorage;
  let saveLabel = '';
  const slotTitle = slot => slot.label || slot.state.name;
  let saveStatus={slots:[],issues:[],blocked:false};
  let state = E.create(48271, '溪岸'), inGame = false, playing = false, speed = 1;
  let panel = null, selected = null, selectedProject = null, projectSize = 1, placement = null;
  let buildSearch='';
  let settlementTab='overview', policyWorkspaceTab='design';
  let buildAnchor = null, draft = null, reformSelections = {}, charterDomain = null, charterFocus = null;
  const governanceSpeed = () => CivilResidence.isSeated() ? 10 : 1;
  let majorEventVisible=false, eventPreviousFocus=null;
  let activePopup = null, lastUI = 0, lastFrame = 0, lastSave = 0, lastPanelRefresh = 0, dirty = false;
  let guideDismissed = false, lastReadHistory = null, toastTimer, previousFocus, unlockSignature = '';
  let saves = readSaves();
  const syncHUDLayout=()=>document.documentElement.style.setProperty('--hud-bottom',`${Math.ceil($('hud').getBoundingClientRect().bottom)+12}px`);
  if(window.ResizeObserver)new ResizeObserver(syncHUDLayout).observe($('hud'));
  window.addEventListener('resize',syncHUDLayout);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let soundOn = true, lastCue = -Infinity;
  try { soundOn = localStorage.getItem('civil.sound') !== 'off'; } catch {}
  CivilResidence.setSound(soundOn);

  const tracks = {};
  function unlockSound() {
    if (!soundOn || tracks.wind || !window.Audio) return;
    for (const name of ['build','seal','stage','wind','river']) {
      const track = tracks[name] = new Audio(`assets/audio/${name}.wav`);
      track.loop = name === 'wind' || name === 'river';
      track.preload = 'auto';
      track.volume = 0;
    }
  }
  document.addEventListener('click', unlockSound, true);
  document.addEventListener('keydown', unlockSound, true);
  function cue(kind) {
    const now = performance.now(), track = tracks[kind];
    if (!soundOn || document.hidden || !track || now - lastCue < 250) return;
    lastCue = now;
    track.currentTime = 0;
    track.volume = {build:.42, seal:.38, stage:.27}[kind];
    track.play().catch(() => {});
  }
  function constructionCue(result) {
    cue('build');
    const site = state.buildings.find(b => b.id === result.buildingId);
    if (site && !reducedMotion.matches) world.showGroundwork(site);
  }


  function timeRunning() {
    return !enteringWorld && inGame && playing && !battlefield && !majorEventVisible && $('dialogBackdrop').classList.contains('hidden') && !document.hidden;
  }
  const layers = ['wind','river'];
  let ambienceProfile = '', nextAmbienceCheck = 0, lastMix = null;
  let mixTime = 0, nextGust = 0, gust = 1;
  function pauseAmbience() {
    for (const name of layers) tracks[name]?.pause();
    lastMix = null;
    nextAmbienceCheck = 0;
  }
  function sceneProfile() {
    const view = world.view;
    let profile;
    if (state.startMode === 'governance') {
      profile = 'office';
    } else if (view.level === 'world') {
      profile = 'distant';
    } else {
      const terrain = CivilTerrain.sample(view.x, view.y, state.seed, state.geographyVersion || 1);
      let waterside = terrain.water || terrain.shore;
      if (!waterside) {
        for (const [dx, dy] of [[-22,0],[22,0],[0,-22],[0,22],[-16,-16],[16,16]]) {
          const nearby = CivilTerrain.sample(view.x + dx, view.y + dy, state.seed, state.geographyVersion || 1);
          if (nearby.water || nearby.shore) { waterside = true; break; }
        }
      }
      profile = `${view.level}-${waterside ? 'water' : 'land'}`;
    }
    return profile;
  }
  function updateAmbience(now) {
    if (!tracks.wind || !soundOn || !timeRunning()) {
      if (lastMix !== null) pauseAmbience();
      return;
    }
    // Advance the mix in real seconds only while the simulation is running.
    const dt = lastMix === null ? 0 : Math.min(.25, (now-lastMix)/1000);
    lastMix = now;
    mixTime += dt;
    const check = now >= nextAmbienceCheck;
    if (check) {
      nextAmbienceCheck = now + 500;
      ambienceProfile = sceneProfile();
    }
    if (mixTime >= nextGust) {
      gust = .75 + Math.random() * .35;
      nextGust = mixTime + 7 + Math.random() * 9;
    }
    const office = ambienceProfile === 'office';
    const near = ambienceProfile.startsWith('village');
    const level = .65 * (office ? .015 : near ? .065 : ambienceProfile === 'distant' ? .008 : .03);
    const water = ambienceProfile.endsWith('water');
    // Leave space for the river where the two continuous recordings overlap.
    const targets = [
      level * gust * (water ? .6 : 1),
      water ? level * (.66 + .08 * Math.sin(mixTime * .4)) : 0
    ];
    for (const [i,name] of layers.entries()) {
      const track = tracks[name], target = targets[i];
      track.volume += (target-track.volume)*(1-Math.exp(-dt/(target ? 1.35 : .35)));
      if (!target && track.volume < .001) {
        if (!track.paused) track.pause();
      } else if (check && target && track.paused) track.play().catch(() => {});
    }
  }

  const world = new window.CivilWorld($('worldMap'), {
    onSelect(selection) {
      if (!inGame) return;
      if(selection.kind==='building'&&state.startMode==='governance'&&state.buildings.find(b=>b.id===selection.buildingId)?.civicHall){CivilResidence.show(true);closePanel();return;}
      if(selection.kind==='region')buildAnchor={x:selection.x,y:selection.y};
      if(['hostile','nation'].includes(selection.kind)){selected=selection;panel='hostile';renderPanel();return;}
      if(selection.kind==='expedition'){selected=selection;panel='exploration';renderPanel();return;}
      if(selection.kind==='region'){selectedProject=null;if(state.startMode!=='governance'&&selection.explored&&!selection.water){selected=selection;panel='build';renderPanel();return;}}
      selected = selection; panel = 'selection'; renderPanel();
    },
    onBuild(point) {
      if (!inGame || !placement) return;
      let result;
      if (placement.type === 'settlement') { settlementDialog(point.x,point.y); return; }
      else result = E.build(state, placement.type, point.x, point.y, placement.size);
      if (!result.ok) { feedback('建设尚未开始', result.message); return; }
      constructionCue(result);
      cancelPlacement(); changed();
      updateGuide();
    },
    onPlan(start,end,commit) {
      updatePlanningDraft(start,end,commit);
    },
    onPlanCancel() { if(placement){placement.pending=null;placement.dragging=false;}refreshPlanning(); },
    onExplore(point) {
      if (!inGame) return;
      const result = E.explore(state, point.x, point.y);
      if (!result.ok) feedback('探索队尚未出发', result.message);
      else { cancelPlacement(); changed(); panel='exploration';renderPanel();toast(`探索队已出发 · ${number(result.duration,1)} 年`); }
    },
    onViewChange(view) {
      const labels = { world: '世界远景', region: '地区视野', village: '聚落近景' };
      $('mapLevelLabel').textContent = labels[view.level];
      $('scaleLabel').textContent = `${Math.round(65 / view.zoom)} m`;
      document.querySelectorAll('[data-level]').forEach(b => b.classList.toggle('active', b.dataset.level === view.level));
      $('settlementFocus').classList.toggle('active', view.level === 'village');
    }
  });
  world.setState(state);

  function readSaves() {
    saveStatus=Save.read();return saveStatus.slots;
  }
  function currentSlot() {
    return { id: state.id, label: saveLabel, savedAt: Date.now(), state: E.snapshot(state), camera: world.view, speed, guideDismissed };
  }
  function downloadSaves(getText) {
    try {
      const url = URL.createObjectURL(new Blob([getText()], {type:'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = '世脉存档_' + new Date().toISOString().slice(0,10) + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { toast('导出失败：' + error.message); }
  }
  function persist(silent = false) {
    if (!inGame || state.ended) return true;
    lastSave = performance.now();
    try {
      saveStatus = Save.writeSlot(currentSlot());
      saves = saveStatus.slots;
      dirty = false;
      if (!silent) toast('游戏已保存');
      return true;
    } catch (_) {
      dirty = true;
      if (!silent) saveFailure();
      return false;
    }
  }
  function saveFailure() {
    showDialog(`<div class="dialog-header"><h2 id="dialogTitle">保存失败</h2>${closeButton('dialog')}</div>
      <p class="preview-warning">最新进度仍在此页面中。请检查浏览器存储空间和权限，关闭或刷新前请先保存或导出。</p>
      <div class="menu-actions"><button id="retrySave">重试保存</button><button id="exportCurrent">导出当前进度</button><button id="backToGame">返回游戏</button></div>`);
    $('retrySave').onclick = () => { if (persist()) closeDialog(); };
    $('exportCurrent').onclick = () => downloadSaves(() => JSON.stringify([currentSlot()]));
    $('backToGame').onclick = closeDialog;
  }
  function renderStart() {
    saves = readSaves();
    const latest = saves[0];
    $('continueButton').classList.toggle('hidden', !latest);
    if (latest) {
      $('continueName').textContent = slotTitle(latest);
      $('continueMeta').textContent = `${modeName(latest.state)} · ${date(latest.state.year)} · ${number(latest.state.population)} 人`;
    }
    $('saveCount').textContent = String(saves.length);
    let notice=$('saveRecoveryNotice');if(!notice){notice=document.createElement('p');notice.id='saveRecoveryNotice';notice.className='preview-warning';$('startScreen').querySelector('.start-actions').append(notice);}
    notice.textContent=saveStatus.issues.join(' ');notice.classList.toggle('hidden',!notice.textContent);
  }
  function startGame(next, camera, settings = {}, isNew = true) {
    saveLabel = settings.label || '';
    state = E.initialize(next); inGame = true; playing = isNew; speed = state.startMode === 'governance' ? 1 : [1,5,12].includes(+settings.speed)?+settings.speed:+settings.speed>12?12:1;
    buildSearch='';buildAnchor=null;draft=null;reformSelections={};
    panel = null; selected = null; activePopup = null; lastReadHistory = state.history[0]?.id;
    guideDismissed = settings.guideDismissed || state.elapsed > 10 || state.startMode==='governance';
    CivilResidence.ensureHall(state);document.body.classList.toggle('governance-mode',state.startMode==='governance');
    resetDevelopmentFeedback();
    world.setState(state);
    world.centerOn(camera?.x ?? state.settlements[0].x, camera?.y ?? state.settlements[0].y);
    world.setZoom(camera?.zoom ?? (['city','governance'].includes(state.startMode)?.9:1.62));
    cancelPlacement(); closeDialog(); closePanel();
    $('startScreen').classList.add('hidden');
    ['hud', 'mapContext', 'mapControls', 'timeControls'].forEach(id => $(id).classList.remove('hidden'));
    updateGuide();
    $('onboarding').classList.toggle('hidden', guideDismissed);
    const homeTerrain=CivilTerrain.sample(state.settlements[0].x,state.settlements[0].y,state.seed,state.geographyVersion||1);
    $('mapSubtitle').textContent = `${state.name} · ${homeTerrain.biome}`;
    CivilResidence.show(state.startMode==='governance');updateHUD(); showNextEvent();
    if (!persist(true)) feedback('自动保存暂不可用', '浏览器未允许保存这段旅程。当前仍可继续游玩，请保留页面，并在浏览器设置中允许本站存储。');
  }
  let enteringWorld = false;
  async function enterWorld(name, caption, load) {
    if (enteringWorld) return;
    if (inGame) return load();
    const curtain = $('worldEntry');
    const animate = !reducedMotion.matches && curtain.animate;
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
    $('entryName').textContent = String(name ?? '').trim() || '世脉';
    $('entryCaption').textContent = caption;
    enteringWorld = true;
    curtain.classList.remove('hidden');
    try {
      // Paint the opaque cover before synchronous terrain generation starts.
      if (animate) await curtain.animate([{opacity: 0}, {opacity: 1}], 300).finished;
      await nextFrame();
      await nextFrame();
      load();
      await nextFrame();
      await nextFrame();
      if (animate) await curtain.animate([{opacity: 1}, {opacity: 0}], {
        duration: 540, easing: 'ease-in-out'
      }).finished;
    } finally {
      curtain.classList.add('hidden');
      enteringWorld = false;
      lastFrame = 0;
    }
  }
  window.addEventListener('keydown', event => {
    if (!enteringWorld || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  async function continueSlot(id) {
    const slot = saves.find(s => s.id === id);
    if (!slot) return;
    try{
      if(![2,3].includes(slot.state.version))throw Error('当前版本无法识别这份存档的版本');
      await enterWorld(slot.state.name, '续写旧章', () => startGame(E.snapshot(slot.state), slot.camera, slot, false));
    }catch(error){
      playing=false;
      showDialog(`<div class="dialog-header"><h2>这份存档暂未加载</h2>${closeButton('dialog')}</div><p class="preview-warning">${escape(error.message)}</p><p>原始存档已保留，其他旅程仍可读取。</p><button id="backToSaveRecovery" class="primary-button wide">返回存档与恢复</button>`);
      $('backToSaveRecovery').onclick=saveDialog;
    }
  }
  function newGameDialog() {
    let mode='village';
    showDialog(`<div class="dialog-header"><div><span class="eyebrow">创建世界</span><h2 id="dialogTitle">选择开局模式</h2></div>${closeButton('dialog')}</div><form id="newGameForm"><div class="start-mode-options" aria-label="开局模式"><button type="button" data-start-mode="village" class="active" aria-pressed="true">${icon('home')}<strong>开拓</strong><span>经营村落 · 新手推荐</span></button><button type="button" data-start-mode="city" aria-pressed="false">${icon('policy')}<strong>继承</strong><span>管理多座城市和领地</span></button><button type="button" data-start-mode="governance" aria-pressed="false">${icon('policy')}<strong>执政</strong><span>在办公室处理政务</span></button></div><label for="worldName">国家 / 聚落名称</label><input id="worldName" type="text" value="溪岸" maxlength="18" autocomplete="off" required><label for="worldSeed">世界种子 <span style="opacity:.5">（选填）</span></label><input id="worldSeed" type="number" placeholder="留空随机生成地图" min="0" max="2147483646"><div class="start-facts" id="startFacts"></div><button class="primary-button wide" type="submit">开始游戏${icon('arrow')}</button></form>`);
    const facts=()=>{$('startFacts').innerHTML=mode==='governance'?`<span>${icon('people')}11.5–16 万人</span><span>${icon('industry')}现代城市</span><span>${icon('policy')}间接治理</span><span>${icon('report')}势力来信</span>`:mode==='city'?`<span>${icon('people')}数千人／城</span><span>${icon('home')}2–5 座城市</span><span>${icon('crown')}贵族领地</span><span>${icon('compass')}2–5 个邻国</span>`:`<span>${icon('people')}36 位村民</span><span>${icon('home')}7 座屋舍</span><span>${icon('compass')}一处河湾</span>`;};facts();
    $('dialog').querySelectorAll('[data-start-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.startMode;$('dialog').querySelectorAll('[data-start-mode]').forEach(o=>{const active=o===b;o.classList.toggle('active',active);o.setAttribute('aria-pressed',active);});facts();});
    $('newGameForm').addEventListener('submit', async event => {
      event.preventDefault();
      const seed = $('worldSeed').value.trim();
      const name = $('worldName').value;
      const caption = {village: '炊烟初起', city: '接掌诸城', governance: '履新赴任'}[mode];
      try {
        await enterWorld(name, caption, () => startGame(E.create(seed === '' ? Math.floor(Math.random() * 2147483646) : Number(seed), name, mode)));
      } catch (error) {
        toast('创建世界失败：' + error.message);
      }
    });
    $('worldName').value=E.generatedName({seed:Math.floor(Math.random()*2147483646)},'town');
    setTimeout(() => $('worldName')?.select(), 40);
  }
  function renameDialog(id) {
    const slot = saves.find(s => s.id === id);
    if (!slot) return;
    showDialog(`<div class="dialog-header"><h2 id="dialogTitle">重命名存档</h2>${closeButton('dialog')}</div>
      <form id="renameForm"><label for="saveLabel">存档名称</label>
      <input type="text" id="saveLabel" maxlength="24" required autocomplete="off" value="${escape(slotTitle(slot))}">
      <p id="renameError" role="alert" class="preview-warning"></p>
      <div class="menu-actions"><button type="submit">保存名称</button><button type="button" id="cancelRename">取消</button></div></form>`);
    $('cancelRename').onclick = saveDialog;
    setTimeout(() => $('saveLabel')?.select(), 0);
    $('renameForm').onsubmit = event => {
      event.preventDefault();
      const label = $('saveLabel').value.trim();
      if (!label) { $('renameError').textContent = '请输入存档名称'; return; }
      try {
        const latest = Save.read().slots.find(s => s.id === id);
        if (!latest) { $('renameError').textContent = '找不到这份存档'; return; }
        Save.writeSlot({...latest, label});
      } catch {
        $('renameError').textContent = '改名失败，请检查浏览器存储空间和权限。';
        return;
      }
      if (inGame && id === state.id) saveLabel = label;
      renderStart();
      saveDialog();
    };
  }
  function saveDialog() {
    saves=readSaves();
    showDialog(`<div class="dialog-header"><div><span class="eyebrow">本地存档</span><h2 id="dialogTitle">管理存档</h2></div>${closeButton('dialog')}</div>${saves.length ? saves.map(s => `<div class="save-slot"><button data-load="${escape(s.id)}"><strong>${escape(slotTitle(s))}</strong><small>${s.label ? escape(s.state.name)+" · " : ""}${date(s.state.year)} · ${number(s.state.population)} 人 · ${escape(s.state.stage)}</small><small>${new Date(s.savedAt).toLocaleString('zh-CN')}</small></button><button data-rename="${escape(s.id)}" aria-label="重命名 ${escape(slotTitle(s))}">改名</button>${inGame && s.id === state.id ? '<span title="返回启动页后可删除">游玩中</span>' : `<button class="icon-button danger" data-delete="${escape(s.id)}" title="删除存档" aria-label="删除 ${escape(slotTitle(s))} 的存档">${icon('close')}</button>`}</div>`).join('') : '<p class="empty-note">还没有旅程。创建一个世界后，会自动保存在当前浏览器。</p>'}`);
    $('dialog').querySelectorAll('[data-rename]').forEach(b => b.onclick = () => renameDialog(b.dataset.rename));
    $('dialog').querySelectorAll('[data-load]').forEach(b => b.onclick = () => continueSlot(b.dataset.load));
    $('dialog').querySelectorAll('[data-delete]').forEach(b => b.onclick = () => {
      const id = b.dataset.delete;
      showDialog(`<div class="dialog-header"><h2 id="dialogTitle">删除此存档？</h2>${closeButton('dialog')}</div><p class="dialog-subtitle">将从当前浏览器删除「${escape(slotTitle(saves.find(slot=>slot.id===id)))}」的存档。</p><div class="menu-actions"><button id="confirmDelete" class="danger">删除存档</button><button id="cancelDelete">取消删除</button></div>`);
      $('cancelDelete').onclick = saveDialog;
      $('confirmDelete').onclick = () => { try { saveStatus=Save.remove(id);saves=saveStatus.slots;saveDialog(); renderStart(); } catch (_) { toast('浏览器未允许修改存储'); } };
    });
    $('dialog').insertAdjacentHTML('beforeend',`<div class="menu-actions"><button id="exportSaves">导出全部存档</button><button id="importSaves">导入存档</button><button id="restoreLocalBackup">恢复上次备份</button></div><input id="saveImportFile" type="file" accept="application/json,.json" hidden>${saveStatus.issues.length?`<p class="preview-warning">${escape(saveStatus.issues.join(' '))}</p>`:''}`);
    $('exportSaves').onclick = () => downloadSaves(() => Save.exportText());
    $('importSaves').onclick=()=>$('saveImportFile').click();
    const imported=()=>{saves=readSaves();renderStart();saveDialog();toast('存档已恢复，原有其他旅程已保留');};
    $('saveImportFile').onchange=async event=>{const file=event.target.files?.[0];if(!file)return;try{Save.importText(await file.text());imported();}catch(e){toast(e.message);}};
    $('restoreLocalBackup').onclick=()=>{try{Save.restore();imported();}catch(e){toast(e.message);}};
  }
  function menuDialog() {
    playing = false; updateHUD();
    showDialog(`<div class="dialog-header"><div><span class="eyebrow">${escape(state.stage)}</span><h2 id="dialogTitle">${escape(state.name)}</h2></div>${closeButton('dialog')}</div><p class="dialog-subtitle">${date(state.year)} · ${number(state.population)} 人<br>时间已暂停 · 有进度变化时每 30 秒自动保存</p><div class="menu-actions"><button id="resumeGame">${icon('play')}返回游戏</button><button id="saveGame">${icon('save')}保存游戏</button><button id="showSaves">${icon('report')}管理存档</button><button id="soundToggle" aria-pressed="${soundOn}">音效 · ${soundOn?"开":"关"}</button><button id="returnStart">${icon('home')}保存并返回启动页</button></div><p class="seed-note">世界种子 ${state.seed} · 基准时间：1 小时 = 1 世纪</p>`);
    $('soundToggle').onclick = ({currentTarget: button}) => {
      soundOn = !soundOn;
      CivilResidence.setSound(soundOn);
      button.setAttribute('aria-pressed', String(soundOn));
      button.textContent = soundOn ? '音效 · 开' : '音效 · 关';
      try { localStorage.setItem('civil.sound', soundOn ? 'on' : 'off'); } catch {}
      if (soundOn) { unlockSound(); cue('seal'); }
      else { pauseAmbience(); for (const track of Object.values(tracks)) track.pause(); }
    };
    $('resumeGame').onclick = closeDialog;
    $('saveGame').onclick = () => { if (persist()) closeDialog(); };
    $('showSaves').onclick = () => { if (persist(true)) saveDialog(); else saveFailure(); };
    $('returnStart').onclick = () => {
      if (!persist()) return;
      closeDialog(); inGame = false; playing = false; majorEventVisible=false; closePanel(); cancelPlacement();
      pauseAmbience();
      ['hud', 'mapContext', 'mapControls', 'timeControls', 'onboarding', 'eventPopup', 'importantEventBackdrop'].forEach(id => $(id).classList.add('hidden'));
      renderStart(); CivilResidence.show(false);$('officeButton').classList.add('hidden');document.body.classList.remove('governance-mode');$('startScreen').classList.remove('hidden');
    };
  }
  function showDialog(html) { $('importantEventBackdrop').classList.add('hidden');$('eventPopup').classList.add('hidden');activePopup=null;majorEventVisible=false; previousFocus = document.activeElement; $('dialog').innerHTML = html; $('dialogBackdrop').classList.remove('hidden'); $('dialog').querySelectorAll('[data-close=dialog]').forEach(b => b.onclick = backDialog); setTimeout(() => $('dialog').querySelector('input,button')?.focus(), 0); }
  function backDialog() {
    if ($('renameForm') || $('confirmDelete')) return saveDialog();
    if (inGame && $('exportSaves')) return menuDialog();
    closeDialog();
  }
  function closeDialog() { $('dialogBackdrop').classList.add('hidden'); previousFocus?.focus?.();showNextEvent(); }
  function closeButton(type = 'panel') { return `<button class="icon-button" data-close="${type}" title="关闭" aria-label="关闭">${icon('close')}</button>`; }
  function panelHeader(title) { return `<div class="panel-header"><h2>${title}</h2>${closeButton()}</div>`; }
  function visibleCharters() {
    const C = CivilCharters;
    return C.definitions.filter(d => state.charters?.active[d.id] || C.access(state, d).ok);
  }
  function pageAvailable(key) {
    switch (key) {
      case 'policy': return visibleCharters().length > 0;
      case 'automation': return state.startMode !== 'governance' && E.automationLevel(state) > 0;
      case 'cabinet': return state.startMode === 'governance';
      case 'hostile': return !!(state.neighbors.length || state.hostiles.length || state.statecraft?.history?.length);
      case 'economy': return CivilEconomy.enabled(state);
      case 'nobles': return !!S?.nobleOptions(state).length;
      default: return true;
    }
  }
  function governmentNav(active) {
    const links=[['policy','国策'],['reform','制度'],['budget',hasCurrency()?'财政':'安排'],['culture','文化'],['unrest','社会']];
    links.push(['nobles','贵族']);
    return `<nav class="choice-row government-nav" aria-label="政府事务">${links.filter(([id])=>pageAvailable(id)).map(([id,name])=>`<button ${active==='reform'&&id==='budget'?'id="openPublicPlan"':''} data-government="${id}" class="${active===id?'active':''}">${name}</button>`).join('')}</nav>`;
  }
  function bindGovernment(el) { el.querySelectorAll('[data-government]').forEach(b=>b.onclick=()=>{panel=b.dataset.government;renderPanel();}); }
  function actionFeedback(result) { toast(result?.message||(result?.ok?'安排已执行':'暂不能执行'));changed();renderPanel(); }
  function costsHTML(cost) {
    const entries = Object.entries(cost || {}).filter(([key])=>key!=='treasury'||hasCurrency());
    return entries.length ? `<span class="costs">${entries.map(([key, amount]) => `<span class="${state.resources[key] < amount ? 'insufficient' : ''}" title="${resourceNames[key]}">${icon(resourceIcons[key])}${number(amount)}</span>`).join('')}</span>` : '<span class="costs">无需额外储备</span>';
  }
  function updateGuide() {
    const built = state.buildings.some(b => b.started != null && b.id.startsWith('building-'));
    document.querySelector('.guide-mark').textContent = built ? '02' : '01';
    $('guideTitle').textContent = state.startMode==='city'?'了解各城近况':built ? '查看建设进度' : '第一片农田';
    $('guideText').textContent = state.startMode==='city'?'报告 · 人口与住房':built ? '点击工地查看进度' : '建设 → 开垦农田';
  }
  function closePanel() { panel = null; $('detailPanel').classList.add('hidden'); document.querySelectorAll('[data-panel]').forEach(b => b.classList.remove('active')); $('onboarding').classList.toggle('hidden', !inGame || guideDismissed || !!placement || !!activePopup); }
  function openPanel(key) { if (!inGame || !pageAvailable(key)) return; if (panel === key) return closePanel(); if(key==='build')buildAnchor=null; cancelPlacement(); panel = key; selectedProject = null; renderPanel(); }
  function renderPanel() {
    if (!panel || !inGame) return;
    if (!pageAvailable(panel)) return closePanel();
    if(state.startMode==='governance'&&['build','war','trade'].includes(panel))panel='cabinet';
    const el = $('detailPanel');
    el.dataset.officePanel=panel;
    unlockSignature = [...E.buildings, ...E.policies].map(d => E.available(state, d).ok ? '1' : '0').join('');
    el.classList.remove('hidden');
    el.classList.toggle('policy-workbench',panel==='proposals');
    el.classList.toggle('charter-panel',panel==='policy');
    const officeAtlas = state.startMode === 'governance';
    el.classList.toggle('office-atlas', officeAtlas);
    el.classList.toggle('building-detail', officeAtlas && panel === 'selection' && selected?.kind === 'building');
    const atlasPages = ['hostile','exploration','reform','budget','economy','culture','unrest','nobles','war','nationEconomy','trade'];
    const mapPanel = state.startMode !== 'governance' && panel !== 'policy';
    el.classList.toggle('atlas-panel', mapPanel || atlasPages.includes(panel));
    el.classList.toggle('atlas-workspace', mapPanel && !atlasPages.includes(panel));
    el.classList.toggle('settlement-panel',state.startMode==='governance'&&panel==='selection'&&selected?.kind==='region'&&world.isExplored(selected.x,selected.y));
    $('onboarding').classList.add('hidden');
    document.querySelectorAll('[data-panel]').forEach(b => b.classList.toggle('active', b.dataset.panel === panel || b.dataset.panel==='build'&&panel==='cityPlanning' || b.dataset.panel==='policy'&&['reform','proposals','budget','culture','nobles','unrest'].includes(panel) || b.dataset.panel==='hostile'&&['war','nationEconomy'].includes(panel)));
    if(panel==='journal')renderJournal(el);
    else if(panel==='officeReport')renderOfficeReport(el);
    else if(panel==='cabinet')renderCabinet(el);
    else if (panel === 'build') renderBuild(el);
    else if (panel === 'cityPlanning') renderCityPlanning(el);
    else if (panel === 'policy') renderCharters(el);
    else if (panel === 'proposals') renderPolicies(el);
    else if (panel === 'reform') renderReforms(el);
    else if (panel === 'report') renderReport(el);
    else if (panel === 'budget') renderBudget(el);
    else if(panel==='economy')renderEconomy(el);
    else if(panel==='development')renderDevelopment(el);
    else if(panel==='minerals')renderMinerals(el);
    else if(panel==='unrest')renderUnrest(el);
    else if (panel === 'warehouse') renderWarehouse(el);
    else if (panel === 'trade') renderTrade(el);
    else if (panel === 'culture') renderCulture(el);
    else if (panel === 'nobles') renderNobles(el);
    else if (panel === 'war') renderWar(el);
    else if (panel === 'automation') renderAutomation(el);
    else if (panel === 'hostile') renderHostiles(el);
    else if (panel === 'nationEconomy') renderNationEconomy(el);
    else if (panel === 'exploration') renderExploration(el);
    else if (panel === 'selection') {renderSelection(el);if(state.startMode==='governance'&&selected?.kind==='region'&&world.isExplored(selected.x,selected.y))renderSettlementWorkspace(el);}
    else renderResource(el, panel);
    if(state.startMode==='governance'){el.querySelectorAll('#regionBuild,#regionSettle,#regionExplore,#demolishBuilding,#buildingDemolish,[data-foreign],[data-annex],[data-edit-trade],[data-assimilate],[data-declare-war],[data-war-view],[data-hostile-action],[data-political-action=exchange]').forEach(b=>b.remove());}
    el.querySelectorAll('[data-close=panel]').forEach(b => b.onclick = closePanel);
  }
  function renderJournal(el){
    const r=CivilResidence.initialize(state);el.innerHTML=panelHeader('书架 · 记录与日记')+CivilResidence.archiveHTML(state);
    $('saveResidentName').onclick=()=>{r.name=$('residentNameInput').value.trim().slice(0,24)||'执政者';dirty=true;CivilResidence.show(true);toast('姓名已保存');};
    if($('saveDiary'))$('saveDiary').onclick=()=>{const result=CivilResidence.writeDiary(state,$('diaryText').value);toast(result.message);if(result.ok){dirty=true;renderPanel();persist(true);}};
  }
  function renderOfficeReport(el){
    const r=CivilResidence.initialize(state),q=E.stats(state);el.innerHTML=panelHeader('文书台 · 编写报告')+`<div class="metrics">${metric('人口',number(q.population))}${metric('粮食收支',signed(q.foodRate),'/年')}${metric('信任',number(q.stability),'%')}</div><label class="form-label">报告标题<input id="officeReportTitle" maxlength="100" value="纪元 ${Math.floor(state.year)} 年社会报告"></label><textarea id="officeReportText" maxlength="10000" rows="9" placeholder="记录问题、原因与下一步安排"></textarea><button id="saveOfficeReport" class="primary-button">归档报告</button>${r.reports.map(report=>`<article class="archive-entry"><h3>${escape(report.title)}</h3><p>${escape(report.text)}</p></article>`).join('')}`;
    $('saveOfficeReport').onclick=()=>{const text=$('officeReportText').value.trim(),title=$('officeReportTitle').value.trim();if(!text||!title)return toast('请填写标题与内容');r.reports.unshift({title,text,year:state.year});r.reports.length=Math.min(100,r.reports.length);dirty=true;persist(true);renderPanel();};
  }
  function renderCabinet(el){
    const G=CivilGovernance,g=G.initialize(state),labels={housing:'住房与公共服务',industry:'产业投资',diplomacy:'对外合作',security:'国防与安全'};
    const crisis=CivilGovernanceEmergency.view(state);
    if(crisis){
      const [indicator,value,unit]=crisis.indicator;
      el.innerHTML=panelHeader('紧急政务')+`<article class="government-letter">
        <h3>${escape(crisis.title)}</h3><p>${escape(crisis.body)}</p>
        <div class="metrics">${metric(indicator,number(unit==='percent'?value*100:value),unit==='percent'?'%':'')}</div>
        <h4>${escape(crisis.task)} · ${crisis.stage}/${crisis.total}</h4>
        ${crisis.order?`<p role="status">执行中 · ${escape(crisis.order)}</p>`:crisis.choices.map((choice,i)=>`<section>
          <p>${escape(choice.detail)}${choice.cost?' · 支出 '+number(choice.cost):''}</p>
          <button class="primary-button" data-emergency-choice="${i}" ${state.resources.treasury<choice.cost?'disabled':''}>${escape(choice.label)}</button>
        </section>`).join('')}
      </article>`;
      el.querySelectorAll('[data-emergency-choice]').forEach(button=>button.onclick=()=>{
        const result=CivilGovernanceEmergency.choose(state,Number(button.dataset.emergencyChoice));
        toast(result.message);
        if(result.ok){changed();persist(true);}
        renderPanel();
      });
      return;
    }
    el.innerHTML=panelHeader('执政事务')+`<div class="metrics">${G.groups.map(group=>metric(escape(group.name),number(g.groups[group.id]),'%')).join('')}</div><p class="section-label">政策取向</p>${Object.entries(labels).map(([key,name])=>`<label class="direction-control">${name}<b>${number(g.stance[key])}</b><input data-direction="${key}" type="range" min="0" max="100" value="${g.stance[key]}" aria-label="${name}"></label>`).join('')}<div class="choice-row"><button class="primary-button" id="cabinetBudget">预算与税制</button><button class="primary-button" id="cabinetEconomy">宏观经济</button></div><p class="section-label">来信</p>${g.letters.map(l=>`<article class="government-letter"><header>${escape(G.groups.find(q=>q.id===l.group)?.name||'公共机构')}<time>${date(l.time)}</time></header><h3>${escape(l.title)}</h3><p>${escape(l.body)}</p>${l.request&&!l.resolved?`<p>专项拨款 ${number(l.request.cost)} · ${escape(labels[l.request.key]||'政策取向')} +${l.request.change}</p><div class="choice-row"><button class="primary-button" data-letter="${l.id}" data-accept="1">支持诉求</button><button data-letter="${l.id}" data-accept="0">保留现状</button></div>`:l.resolved?`<span class="tag">${l.expired?'逾期未回应':'已回信'}</span>`:''}</article>`).join('')}`;
    el.querySelectorAll('[data-direction]').forEach(input=>input.onchange=()=>{const r=G.setDirection(state,input.dataset.direction,+input.value);toast(r.message);changed();renderPanel();});
    el.querySelectorAll('[data-letter]').forEach(button=>button.onclick=()=>{const r=G.respond(state,button.dataset.letter,button.dataset.accept==='1');toast(r.message);changed();renderPanel();});
    $('cabinetBudget').onclick=()=>openPanel('budget');$('cabinetEconomy').onclick=()=>openPanel('economy');
  }
  function renderBuild(el) {
    const words=buildSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const available = E.buildings.filter(d => E.available(state, d).ok&&words.every(w=>[civicName(d),d.id,d.desc,...Object.keys(d.output||{}).map(k=>resourceNames[k]),d.housing?'住房 住宅 居住':'',d.knowledgeRate?'教育 科研 知识':'',d.category,...(d.id.endsWith('mine')?['矿产 采矿']:[])].join(' ').toLowerCase().includes(w)));
    const land=buildAnchor&&world.sample(buildAnchor.x,buildAnchor.y);
    const category=d=>['housing','production','civic','defense'].includes(d.category)?d.category:'other';
    const groups=[['housing','居住'],['production','生产'],['civic','公共'],['defense','防御'],['other','其他']].map(([id,name])=>({id,name,items:available.filter(d=>category(d)===id)})).filter(g=>g.items.length);
    const catalog=groups.length>1?groups.map(g=>`<section class="building-group"><h3>${g.name}</h3><div class="project-list">${g.items.map(projectCard).join('')}</div></section>`).join(''):`<div class="project-list">${available.map(projectCard).join('')}</div>`;
    el.innerHTML=panelHeader('建设')+`<div class="building-search"><label for="buildingSearch">${icon('compass')}</label><input id="buildingSearch" type="search" placeholder="搜索建筑、用途或资源" aria-label="搜索建筑" value="${escape(buildSearch)}"><button id="clearBuildingSearch" type="button" title="清空搜索" aria-label="清空建筑搜索">${icon('close')}</button></div><p id="buildingSearchStatus" class="search-status" aria-live="polite">${words.length?'找到 '+available.length+' 项':''}</p><div class="build-location">${icon('compass')}<span>${buildAnchor?`${land.biome} · ${Math.round(buildAnchor.x)}, ${Math.round(buildAnchor.y)}`:'选择建筑后在地图上选址'}</span></div>${buildAnchor?'<div class="choice-row"><button id="landDetails">土地详情</button><button id="landProposal">拟定议案</button></div>':''}<div class="size-options">${[1,2,3].map((s,i)=>`<button data-size="${s}" class="${projectSize===s?'active':''}">${['小型','中型','大型'][i]}</button>`).join('')}</div>${available.length?catalog:'<p class="empty-note">已解锁的建筑中没有匹配项。</p>'}`;
    const planner=document.createElement('button');
    planner.className='secondary-button wide';
    planner.id='openCityPlanning';
    planner.textContent='设置自动建造目标';
    planner.onclick=()=>{panel='cityPlanning';renderPanel();};
    el.querySelector('.build-location').after(planner);
    $('buildingSearch').oninput=e=>{if(e.isComposing)return;buildSearch=e.target.value;const pos=e.target.selectionStart;renderBuild(el);$('buildingSearch').focus();$('buildingSearch').setSelectionRange?.(pos,pos);};
    $('buildingSearch').addEventListener('compositionend',e=>$('buildingSearch').oninput({target:e.target,isComposing:false}));
    el.querySelectorAll('[data-close=panel]').forEach(b=>b.onclick=closePanel);
    $('clearBuildingSearch').onclick=()=>{buildSearch='';renderBuild(el);$('buildingSearch').focus();};
    if(buildAnchor){const b=document.createElement('button');b.id='buildSettlement';b.className='primary-button wide';b.innerHTML=`${icon('home')}建立新聚落`;el.querySelector('.build-location').after(b);b.onclick=()=>settlementDialog(buildAnchor.x,buildAnchor.y);}
    if($('landDetails'))$('landDetails').onclick=()=>{selected={kind:'region',...buildAnchor,...land};panel='selection';renderPanel();};
    if($('landProposal'))$('landProposal').onclick=()=>{draft={name:'',clauses:[],regions:[nearestRegion(buildAnchor.x,buildAnchor.y).id],target:'all',executor:'community',condition:'always',duration:0};panel='proposals';renderPanel();};
    el.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{projectSize=+b.dataset.size;renderPanel();});
    el.querySelectorAll('[data-project]').forEach(b=>b.onclick=()=>{
      openCityPlanning(b.dataset.project);
    });
  }
  let planningCityId=null;
  function renderCityPlanning(el) {
    const cities=state.settlements||[];
    if(!cities.some(c=>c.id===planningCityId))planningCityId=(buildAnchor?nearestRegion(buildAnchor.x,buildAnchor.y)?.id:null)||cities[0]?.id||null;
    const city=cities.find(c=>c.id===planningCityId)||cities[0];
    const level=E.automationLevel(state),a=state.automation||{};
    const targets=(a.targets||[]).filter(t=>city&&t.settlementId===city.id&&t.target>0);
    const localCount=type=>state.buildings.filter(b=>b.status!=='failed'&&b.type===type&&(b.settlementId===city?.id||(!b.settlementId&&nearestRegion(b.x,b.y)?.id===city?.id))).length;
    const targetOf=type=>targets.find(t=>t.type===type)?.target||0;
    const pendingTotal=targets.reduce((sum,t)=>sum+Math.max(0,t.target-localCount(t.type)),0);
    const available=E.buildings.filter(d=>E.available(state,d).ok&&!E.linearTypes.has(d.id));
    const category=d=>['housing','production','civic','defense'].includes(d.category)?d.category:'other';
    const groups=[['housing','居住'],['production','生产'],['civic','公共'],['defense','防御'],['other','其他']].map(([id,name])=>({id,name,items:available.filter(d=>category(d)===id)})).filter(g=>g.items.length);
    const rowHTML=d=>{
      const cur=localCount(d.id),goal=targetOf(d.id);
      return `<div class="project-card" style="cursor:default"><span class="project-icon">${icon(civicIcon(d))}</span><span class="project-main"><span class="project-name">${escape(civicName(d))}<small>现有 ${cur} · 目标 ${goal}</small></span><span class="choice-row" style="margin-top:6px"><button type="button" data-plan-step="${d.id}" data-delta="-1" ${goal<=0?'disabled':''}>−1</button><button type="button" data-plan-step="${d.id}" data-delta="1">＋1</button>${goal>0?`<button type="button" data-plan-clear="${d.id}">清除</button>`:''}</span></span></div>`;
    };
    el.innerHTML=panelHeader('自动建造目标')+`<button class="secondary-button wide" id="backToBuild">返回建设</button>${cities.length>1?`<div class="choice-row">${cities.map(c=>`<button type="button" class="${c.id===city?.id?'active':''}" data-plan-city="${escape(c.id)}">${escape(c.name)}</button>`).join('')}</div>`:''}<div class="metrics">${metric('规划种类',targets.length)}${metric('待建数量',pendingTotal)}${metric('自动建设',level?(a.enabled?'已开启':'未开启'):'未解锁')}</div>${level?`<button class="project-card" id="toggleAutoFromPlan"><span class="project-main project-name">自动建设按目标施工<i class="switch ${a.enabled?'on':''}"></i></span></button>`:'<p class="empty-note">议事屋建成后开启自动建设；现在可提前设定目标，解锁后将优先建造。</p>'}${targets.length?`<p class="section-label">当前目标 · ${escape(city?.name||'')}</p><div class="project-list">${targets.map(t=>{const d=E.buildings.find(b=>b.id===t.type);return d?rowHTML(d):'';}).join('')}</div>`:''}${groups.map(g=>`<section class="building-group"><h3>${g.name}</h3><div class="project-list">${g.items.map(rowHTML).join('')}</div></section>`).join('')}`;
    $('backToBuild').onclick=()=>{panel='build';renderPanel();};
    el.querySelectorAll('[data-plan-city]').forEach(b=>b.onclick=()=>{planningCityId=b.dataset.planCity;renderPanel();});
    if($('toggleAutoFromPlan'))$('toggleAutoFromPlan').onclick=()=>{const r=E.setAutomation(state,'enabled',!state.automation.enabled);if(!r.ok)toast(r.message);changed();renderPanel();};
    el.querySelectorAll('[data-plan-step]').forEach(b=>b.onclick=()=>{
      if(!city)return;
      const type=b.dataset.planStep,delta=+b.dataset.delta;
      const cur=localCount(type),prev=targetOf(type);
      const next=delta>0?Math.max(cur+1,prev+1):Math.max(0,prev-1);
      const r=E.setAutomationTarget(state,city.id,type,next);
      if(!r.ok){toast(r.message);return;}
      changed();renderPanel();
    });
    el.querySelectorAll('[data-plan-clear]').forEach(b=>b.onclick=()=>{
      if(!city)return;
      E.setAutomationTarget(state,city.id,b.dataset.planClear,0);
      changed();renderPanel();
    });
  }
  function buildingYield(d,size,site) {
    if(E.linearTypes.has(d.id))return escape(civicDescription(d));
    const parts=[], rates=[];
    if(d.housing)parts.push('住房 +'+number(d.housing*size)+' 人');
    const capacity={granary:2000,warehouse:1500,storehouse:350}[d.id];
    if(capacity)parts.push((d.id==='granary'?'粮食仓容':'各类仓容')+' +'+number(capacity*size));
    let factor=1;
    if(site){
      if(['farm','estate'].includes(d.id))factor=E.farmFactor(state,world.sample(site.x,site.y).foodFactor||1);
      if(d.id==='lumber')factor=Math.min(1,Math.max(0,E.forestRemaining(state,site.x,site.y)/24));
      if(CivilMinerals.mapping[d.id])factor=CivilMinerals.factor(state,{...site,type:d.id});
    }
    const out={...d.output};
    if(d.id==='goldmine'&&hasCurrency()){out.treasury=out.gold*CivilLogistics.goldValue;delete out.gold;}
    for(const k of ['food','wood','stone','treasury'])if(d[k+'Rate'])out[k]=d[k+'Rate'];
    for(const [k,v] of Object.entries(d.input||{}))rates.push(resourceNames[k]+' −'+number(v*size*factor,2));
    for(const [k,v] of Object.entries(out))rates.push(resourceNames[k]+' +'+number(v*size*factor,2));
    if(rates.length)parts.push((site?'当地基础年产':'基础年产')+' · '+rates.join(' / '));
    if(d.productivity)parts.push('生产力 +'+number(d.productivity*size,1));
    if(d.admin)parts.push('行政能力 +'+number(d.admin*size,1));
    return escape(parts.join(' · ')||civicDescription(d));
  }
  function projectCard(d) {
    const access = E.available(state, d);
    const cost=E.constructionCosts(state,d,projectSize,buildAnchor?.x,buildAnchor?.y);
    return `<button class="project-card" data-project="${d.id}" title="${escape(civicDescription(d))}" ${access.ok?'':'disabled'}><span class="project-icon">${icon(civicIcon(d))}</span><span class="project-main"><span class="project-name">${escape(civicName(d))}<small>${E.linearTypes.has(d.id)?'线路':number(2*E.constructionYears(state,d,projectSize,buildAnchor?.x,buildAnchor?.y)*E.constructionTimeFactor(state.knowledge),1)+' 年'}</small></span><span class="yield-line">${buildingYield(d,projectSize,buildAnchor)}</span>${E.linearTypes.has(d.id)?'':costsHTML(cost)}${E.craftProducts[d.id]?`<span class="craft-products">${E.craftProducts[d.id].map(escape).join(' · ')}</span>`:''}</span></button>`;
  }
  function openCityPlanning(type) {
    if(state.startMode==='governance')return;
    const choices=E.buildings.filter(d=>E.available(state,d).ok);
    $('planningType').innerHTML=choices.map(d=>`<option value="${d.id}">${escape(civicName(d))}</option>`).join('');
    $('planningType').value=type||choices[0]?.id||'';
    $('planningSize').value=projectSize;
    $('planningPan').setAttribute('aria-pressed','false');
    const single=!!type&&!E.linearTypes.has(type);
    placement={type:'planning',strokes:[],anchor:null,single};
    if(single)placement.strokes.push([{type,...(buildAnchor||{x:world.view.x,y:world.view.y}),size:projectSize}]);
    closePanel();
    $('onboarding').classList.add('hidden');
    $('planningBar').classList.remove('hidden');
    if(buildAnchor)world.centerOn(buildAnchor.x,buildAnchor.y);
    if(world.view.zoom<1.1)world.setZoom(1.45);
    world.setMode('planning');
    refreshPlanning();
  }

  function refreshPlanning(candidate=[]) {
    if(placement?.type!=='planning')return;
    const type=$('planningType').value;
    const linear=E.linearTypes.has(type);
    const entries=placement.strokes.flat(), all=placement.single&&candidate.length?candidate:[...entries,...candidate];
    const planned=E.roundPlanningPaths(all);
    const quote=planned.length?E.constructionPlanPreview(state,planned):null;
    if(placement.single){
      const site=quote?.ok?quote.buildings[0]:planned[0];
      world.setPlanPreview([site],0,!!quote?.ok&&quote.affordable);
      const status=quote?.ok?(quote.affordable?'可建造':'材料不足'):quote?.message;
      const html=escape(status)+(quote?.ok?' · '+number(quote.years,1)+' 年'+costsHTML(quote.cost):'')+
        '<div class="yield-line">'+buildingYield(E.buildings.find(d=>d.id===type),site.size,site)+'</div>';
      if(placement.status!==html){$('planningStatus').innerHTML=html;placement.status=html;}
      $('planningConfirm').disabled=!!candidate.length||!quote?.ok||!quote.affordable;
      if(candidate.length)return;
    }
    const tail=entries.findLast(entry=>entry.type===type)?.segment?.to;
    $('planningSizeLabel').classList.toggle('hidden',linear);
    const panning=$('planningPan').getAttribute('aria-pressed')==='true';
    $('planningPan').textContent=panning?'继续选址':'移动地图';
    $('planningCancel').textContent=entries.length||placement.anchor?'放弃规划':'退出选址';
    $('planningBar').querySelector('strong').textContent=placement.single?'单体建设':'批量建设';
    $('planningUndo').textContent=placement.single?'批量建设':'撤销上一步';
    $('planningUndo').disabled=false;
    $('planningCancel').textContent=placement.single?'返回建设':$('planningCancel').textContent;
    $('planningInstructions').textContent=panning?'正在移动地图，已选位置保留。':placement.single?'点击或拖动选址':linear
      ? (tail?'从末端继续拖拽或点击延伸，转角自动铺成弧线。':`${E.watersideSpec(type)?'从河岸起笔。':''}拖拽铺设线路，也可依次点击起点和终点。`)
      : '可连续选址，确认开工后扣除材料。';
    if(placement.single)return;
    const preview=planned.length===1?planned[0]:null;
    const definition=E.buildings.find(d=>d.id===(preview?.type||type));
    const benefit=buildingYield(definition,preview?.size||+$('planningSize').value,preview);
    $('planningStatus').innerHTML=quote?.ok
      ? `<div>${planned.length} 项 · ${number(quote.years,1)} 年${planned.length>1?" · 同批完工":""}</div>${costsHTML(quote.cost)}${quote.affordable?'':'<small>材料不足</small>'}`
      : escape(quote?.message||(placement.anchor?'已选起点，等待终点。':''));
    $('planningStatus').insertAdjacentHTML('beforeend','<div class="yield-line">'+(preview?'':'当前建筑 · ')+benefit+'</div>');
    $('planningUndo').disabled=!entries.length&&!placement.anchor;
    $('planningConfirm').disabled=!!candidate.length||!quote?.ok||!quote.affordable;
    world.setPlanPreview(quote?.ok?quote.buildings:planned,E.roundPlanningPaths(entries).length,quote?.ok&&quote.affordable,placement.anchor||tail);
  }

  function updatePlanningDraft(start,end,commit) {
    if(placement?.type!=='planning')return;
    const type=$('planningType').value;
    const linear=E.linearTypes.has(type);
    const tail=placement.strokes.flat().findLast(entry=>entry.type===type)?.segment?.to;
    const origin=tail||placement.anchor||start;
    const candidate=linear?E.planningPath(type,origin,end):[{type,x:end.x,y:end.y,size:+$('planningSize').value}];
    if(placement.single){
      placement.dragging=!commit;
      placement.pending=commit?null:candidate;
      if(commit){placement.strokes=[candidate];refreshPlanning();}
      return;
    }
    if(!commit){refreshPlanning(candidate);return;}
    if(!candidate.length) {
      if(linear&&!tail)placement.anchor=origin;
      refreshPlanning();
      return;
    }
    const quote=E.constructionPlanPreview(state,E.roundPlanningPaths([...placement.strokes.flat(),...candidate]));
    if(!quote.ok){refreshPlanning();toast(quote.message);return;}
    placement.strokes.push(candidate);
    placement.anchor=null;
    refreshPlanning();
  }

  function updatePlanningChoice(){
    placement.anchor=null;
    const type=$('planningType').value;
    if(placement.single){
      if(E.linearTypes.has(type)){placement.single=false;placement.strokes=[];}
      else Object.assign(placement.strokes[0][0],{type,size:+$('planningSize').value});
    }
    refreshPlanning();
  }
  $('planningType').onchange=updatePlanningChoice;
  $('planningSize').onchange=updatePlanningChoice;
  $('planningUndo').onclick=()=>{
    if(placement.single){
      placement.single=false;
      placement.pending=null;
      placement.strokes=[];
      refreshPlanning();
      return;
    }
    if(placement.anchor)placement.anchor=null;
    else placement.strokes.pop();
    refreshPlanning();
  };
  $('planningPan').onclick=event=>{
    const panning=event.currentTarget.getAttribute('aria-pressed')!=='true';
    event.currentTarget.setAttribute('aria-pressed',String(panning));
    world.setMode(panning?'planning-pan':'planning');
    refreshPlanning();
  };
  function leavePlacement(){
    const kind=placement?.type;
    cancelPlacement();
    if(kind==='planning'||kind==='explore'){
      panel=kind==='planning'?'build':'exploration';
      renderPanel();
    }else if(!panel)closePanel();
  }
  $('planningCancel').onclick=leavePlacement;
  $('planningConfirm').onclick=()=>{
    const result=E.buildPlan(state,E.roundPlanningPaths(placement.strokes.flat()));
    if(!result.ok){refreshPlanning();toast(result.message);return;}
    constructionCue(result);
    cancelPlacement();changed();updateGuide();closePanel();toast(result.message);
  };

  function beginPlacement(type, size = 1) {
    if(state.startMode==='governance')return openPanel('cabinet');
    const definition = E.buildings.find(d => d.id === type);
    placement = { type, size }; closePanel(); $('onboarding').classList.add('hidden');
    world.setMode('build', type, size); $('placementBar').classList.remove('hidden');
    $('placementText').textContent = `${type === 'settlement' ? '新聚落' : definition.name} · ${size > 1 ? ['','小型','中型','大型'][size] + ' · ' : ''}点击空地放置`;
  }
  function settlementDialog(x,y) {
    if(state.startMode==='governance')return openPanel('cabinet');
    const preview=E.settlementPreview(state,x,y);
    if(!preview.ok){toast(preview.message);return;}
    showDialog(`<div class="dialog-header"><h2 id="dialogTitle">建立新聚落</h2>${closeButton('dialog')}</div><form id="settlementForm"><label for="settlementNameInput">聚落名称</label><input id="settlementNameInput" type="text" maxlength="18" value="${escape(preview.name)}" autocomplete="off" required><div class="settlement-cost">${costsHTML(preview.cost)}</div><div class="form-actions"><button type="button" class="secondary-button" id="cancelSettlement">取消</button><button type="submit" class="primary-button" id="confirmSettlement">${icon('home')}建立</button></div><p id="settlementError" class="preview-warning" role="status"></p></form>`);
    $('cancelSettlement').onclick=closeDialog;
    $('settlementForm').onsubmit=e=>{e.preventDefault();const r=E.settle(state,x,y,$('settlementNameInput').value);if(!r.ok){$('settlementError').textContent=r.message;return;}closeDialog();cancelPlacement();changed();closePanel();toast(r.message);};
    setTimeout(()=>$('settlementNameInput')?.select(),40);
  }
  function cancelPlacement() { placement = null; world.setMode(null); world.setPlanPreview([]); $('placementBar').classList.add('hidden'); $('planningBar').classList.add('hidden'); }
  function renderPolicies(el) {
    const options=E.proposalOptions(state),proposals=state.proposals.filter(p=>p.clauses.every(id=>options.clauses.some(c=>c.id===id)));
    if(!draft&&proposals.length)draft=JSON.parse(JSON.stringify(proposals[0]));
    renderPolicyEditor(el);
    const nodes=[...el.childNodes],heading=panelHeader('地方条例')+governmentNav('proposals'),layout=document.createElement('div');layout.className='policy-layout';
    const sidebar=document.createElement('nav');sidebar.className='policy-sidebar';sidebar.setAttribute('aria-label','议案列表');
    const synergies=E.policySynergies?E.policySynergies(state):[];
    const activeSynergies=synergies.filter(s=>s.active);
    sidebar.innerHTML=`<button class="new-policy" id="workspaceNew">＋ 新议案</button><span class="list-caption">现有议案 · ${proposals.length}</span>${proposals.map(p=>`<button class="policy-select ${draft?.id===p.id?'active':''}" data-workspace-policy="${escape(p.id)}"><span>${escape(p.name)}</span><small>${p.active?'执行中':'已暂停'} · ${number(p.coverage)}%</small></button>`).join('')||'<p class="empty-note">尚无议案</p>'}<span class="list-caption">政策政纲 · ${activeSynergies.length}/${synergies.length}</span>${synergies.map(s=>`<div class="policy-select" style="cursor:default;opacity:${s.active?1:.62}"><span>${escape(s.name)} ${s.active?(s.strength>=1?'(满额)':'(生效)'):`(${s.matched.length}/3)`}</span><small>${escape(s.clauseNames.join(' + '))}</small><small>${escape(s.desc)}</small></div>`).join('')}`;
    const editor=document.createElement('div');editor.className='policy-editor';nodes.forEach(n=>editor.append(n));editor.querySelector('.panel-header')?.remove();
    if(draft){
      const tabs=document.createElement('nav');tabs.className='editor-tabs';tabs.innerHTML=`<button data-workspace-tab="design" class="${policyWorkspaceTab==='design'?'active':''}">政策内容</button><button data-workspace-tab="effects" class="${policyWorkspaceTab==='effects'?'active':''}" ${!draft.id?'disabled':''}>实施效果</button>`;editor.prepend(tabs);
      if(draft.id){const saved=state.proposals.find(p=>p.id===draft.id),status=document.createElement('div');status.className='workspace-status';status.innerHTML=`<span>${saved.active?'执行中':'已暂停'} · 覆盖 ${number(saved.coverage)}%</span><button id="workspacePause">${saved.active?'暂停':'恢复'}</button>`;editor.prepend(status);status.querySelector('button').onclick=()=>{const r=E.setProposalActive(state,saved.id,!saved.active);if(!r.ok)toast(r.message);draft.active=saved.active;changed();renderPanel();};
        if(policyWorkspaceTab==='effects'){editor.querySelector('form')?.classList.add('hidden');const effects=document.createElement('section');effects.className='workspace-effects';effects.innerHTML=`<h3>${escape(saved.name)}</h3><div class="coverage"><i style="width:${saved.coverage}%"></i></div>${policyResults(saved)}`;effects.querySelector('details')?.setAttribute('open','');editor.append(effects);}
      }
    }
    el.innerHTML=heading;layout.append(sidebar,editor);el.append(layout);
    $('workspaceNew').onclick=()=>{policyWorkspaceTab='design';draft={name:'',clauses:[],regions:['all'],target:'all',executor:'community',condition:'always',duration:0};renderPanel();$('proposalName')?.focus();};
    el.querySelectorAll('[data-workspace-policy]').forEach(b=>b.onclick=()=>{draft=JSON.parse(JSON.stringify(state.proposals.find(p=>p.id===b.dataset.workspacePolicy)));renderPanel();});
    el.querySelectorAll('[data-workspace-tab]').forEach(b=>b.onclick=()=>{policyWorkspaceTab=b.dataset.workspaceTab;renderPanel();});
    if($('cancelDraft'))$('cancelDraft').onclick=()=>{draft=null;policyWorkspaceTab='design';renderPanel();};
  }
  function renderSettlementWorkspace(el){
    const city=nearestRegion(selected.x,selected.y),local=state.buildings.filter(b=>b.settlementId===city.id),housing=E.regionalHousing(state)[city.id]||0,land=world.sample(selected.x,selected.y),stats=E.stats(state);
    const old=document.createElement('div');old.className='settlement-land-content';[...el.childNodes].forEach(n=>old.append(n));old.querySelector('.panel-header')?.remove();
    el.innerHTML=panelHeader(escape(city.name))+`<div class="settlement-summary"><span>${escape(land.biome)}</span><span>${date(state.year)}</span></div><nav class="panel-tabs">${[['overview','概况'],['land','土地'],['buildings','设施']].map(([id,name])=>`<button data-settlement-tab="${id}" class="${settlementTab===id?'active':''}">${name}</button>`).join('')}</nav><div id="settlementBody"></div>`;
    const body=$('settlementBody');
    if(settlementTab==='land')body.append(old);
    else if(settlementTab==='buildings'){
      const types=[...new Set(local.map(b=>b.type))];body.innerHTML=`<div class="facility-list">${types.map(type=>{const buildings=local.filter(b=>b.type===type),d=E.buildings.find(d=>d.id===type);return `<button data-facility="${escape(buildings[0].id)}"><span>${escape(d?.name||type)}<small>${buildings.filter(b=>b.status==='complete').length} 已使用 · ${buildings.filter(b=>b.status==='building').length} 在建</small></span><b>${buildings.length} ›</b></button>`;}).join('')}</div>`;
      body.querySelectorAll('[data-facility]').forEach(b=>b.onclick=()=>{const building=state.buildings.find(q=>q.id===b.dataset.facility);selected={kind:'building',buildingId:building.id,x:building.x,y:building.y};world.centerOn(building.x,building.y);renderPanel();});
    }else{
      const utilization=city.population/Math.max(1,housing),unrest=state.unrest?.regions?.[city.id];body.innerHTML=`<div class="population-lead"><span>常住人口<b>${number(city.population)}<small>人</small></b></span></div><div class="occupancy"><div><span>居住承载</span><b>${number(city.population)} / ${number(housing)}</b></div><div class="coverage"><i style="width:${Math.min(100,utilization*100)}%"></i></div><small>可用空间 ${number(Math.max(0,housing-city.population))} 人</small></div><div class="settlement-metrics">${metric('全国粮食净收支',signed(stats.foodRate),'/年')}${metric('全国公众信任',number(state.stability),'%')}</div>${utilization>.8?`<section class="local-issue"><strong>${utilization>1?'住房承载不足':'住房逐渐住满'}</strong><span>使用率 ${number(utilization*100)}%</span></section>`:''}${unrest?`<div class="row"><span>地区不满</span><b>${number(unrest.discontent)}%</b></div>`:''}<div class="row"><span>设施总数</span><b>${local.length}</b></div><div class="row"><span>施工项目</span><b>${local.filter(b=>b.status==='building').length}</b></div>`;
    }
    const footer=document.createElement('footer');footer.className='panel-footer';footer.innerHTML=`<button id="settlementPolicy" class="secondary-button">地区政策</button>${state.startMode!=='governance'&&!land.water?'<button id="settlementBuild" class="primary-button">建设 ＋</button>':''}`;el.append(footer);
    $('settlementPolicy').onclick=()=>{draft={name:'',clauses:[],regions:[city.id],target:'all',executor:'community',condition:'always',duration:0};policyWorkspaceTab='design';panel='proposals';renderPanel();};
    if($('settlementBuild'))$('settlementBuild').onclick=()=>{buildAnchor={x:selected.x,y:selected.y};panel='build';renderPanel();};
    el.querySelectorAll('[data-settlement-tab]').forEach(b=>b.onclick=()=>{settlementTab=b.dataset.settlementTab;renderPanel();});
  }
  function renderPolicyEditor(el) {
    const options=E.proposalOptions(state);
    const visibleProposals=state.proposals.filter(p=>p.clauses.every(id=>options.clauses.some(d=>d.id===id)));
    if(!draft){
      el.innerHTML=panelHeader('议案')+`<button id="newProposal" class="primary-button wide">${icon('plus')}拟定议案</button><div class="proposal-list">${visibleProposals.map(p=>`<article class="proposal-card"><button class="proposal-open" data-edit="${p.id}"><strong>${escape(p.name)}</strong><span>${E.policyFeedbackSummary(state,p).active?'执行中':p.active?'等待条件':'已暂停'} · ${number(p.coverage)}%</span></button><div class="coverage"><i style="width:${p.coverage}%"></i></div>${policyResults(p)}<button class="subtle-button" data-toggle-proposal="${p.id}">${p.active?'暂停':'恢复'}</button></article>`).join('')}</div>`;
      $('newProposal').onclick=()=>{draft={name:'',clauses:[],regions:[selected?.kind==='region'?nearestRegion(selected.x,selected.y).id:'all'],target:'all',executor:'community',condition:'always',duration:0};renderPanel();};
      el.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{draft=JSON.parse(JSON.stringify(state.proposals.find(p=>p.id===b.dataset.edit)));renderPanel();});
      el.querySelectorAll('[data-toggle-proposal]').forEach(b=>b.onclick=()=>{const p=state.proposals.find(p=>p.id===b.dataset.toggleProposal);E.setProposalActive(state,p.id,!p.active);changed();renderPanel();});
      return;
    }
    const clauses=options.clauses.map(d=>({...d,desc:civicDescription(d)}));
    el.innerHTML=panelHeader(draft.id?'修改议案':'拟定议案')+`<form id="proposalForm" class="proposal-form"><input id="proposalName" aria-label="议案名称" placeholder="为议案命名" maxlength="30" value="${escape(draft.name)}"><div class="form-label">地区</div><div class="clause-chips"><button type="button" data-region="all" class="${draft.regions.includes('all')?'active':''}">全国</button>${state.settlements.map(s=>`<button type="button" data-region="${s.id}" class="${draft.regions.includes(s.id)?'active':''}">${escape(s.name)}</button>`).join('')}</div><div class="form-label">对象</div><div class="clause-chips">${options.targets.map(t=>`<button type="button" data-target="${t.id}" class="${draft.target===t.id?'active':''}">${t.name}</button>`).join('')}</div><div class="form-label">条款 <span>${draft.clauses.length}/${E.MAX_POLICY_CLAUSES}</span></div><div class="project-list">${clauses.map(d=>`<button type="button" data-clause="${d.id}" class="project-card ${draft.clauses.includes(d.id)?'selected':''}"><span class="project-icon">${icon(definitionIcons[d.icon]||'policy')}</span><span class="project-main"><span class="project-name">${escape(d.name)}${draft.clauses.includes(d.id)?icon('check'):icon('plus')}</span><p>${escape(d.desc)}</p><p class="policy-drawback">${escape(d.drawback)}</p>${costsHTML(d.cost)}</span></button>`).join('')}</div><div class="form-label">执行</div><div class="clause-chips">${options.executors.map(t=>`<button type="button" data-executor="${t.id}" class="${draft.executor===t.id?'active':''}">${t.name}</button>`).join('')}</div><div class="form-label">生效条件</div><div class="clause-chips">${options.conditions.map(t=>`<button type="button" data-condition="${t.id}" class="${draft.condition===t.id?'active':''}">${t.name}</button>`).join('')}</div><div class="form-label">期限</div><div class="clause-chips">${[0,5,15,30].map(n=>`<button type="button" data-duration="${n}" class="${+draft.duration===n?'active':''}">${n?`${n} 年`:'长期'}</button>`).join('')}</div><div id="proposalEstimate"></div><div class="form-actions"><button type="button" id="cancelDraft" class="subtle-button">返回</button><button type="submit" class="primary-button">${icon('check')}提交议案</button></div></form>`;
    const remember=()=>{draft.name=$('proposalName').value;};
    $('proposalName').oninput=remember;
    el.querySelectorAll('[data-region]').forEach(b=>b.onclick=()=>{remember();const id=b.dataset.region;if(id==='all')draft.regions=['all'];else{draft.regions=draft.regions.filter(r=>r!=='all');draft.regions=draft.regions.includes(id)?draft.regions.filter(r=>r!==id):[...draft.regions,id];}renderPanel();});
    for(const key of ['target','executor','condition','duration'])el.querySelectorAll(`[data-${key}]`).forEach(b=>b.onclick=()=>{remember();draft[key]=key==='duration'?+b.dataset[key]:b.dataset[key];renderPanel();});
    el.querySelectorAll('[data-clause]').forEach(b=>b.onclick=()=>{remember();const id=b.dataset.clause;if(draft.clauses.includes(id))draft.clauses=draft.clauses.filter(c=>c!==id);else if(draft.clauses.length<E.MAX_POLICY_CLAUSES)draft.clauses.push(id);else toast(`最多 ${E.MAX_POLICY_CLAUSES} 项条款`);const scroll=el.scrollTop;renderPanel();el.scrollTop=scroll;});
    refreshProposalEstimate();
    $('cancelDraft').onclick=()=>{draft=null;renderPanel();};
    $('proposalForm').onsubmit=e=>{e.preventDefault();remember();const result=E.draftPolicy(state,draft);if(!result.ok){toast(result.message);return;}cue('seal');draft=JSON.parse(JSON.stringify(state.proposals.find(p=>p.id===result.proposalId)));changed();renderPanel();};
  }
  function refreshProposalEstimate(){
    if(!draft||!$('proposalEstimate'))return;
    const estimate=E.draftPolicy(state,{...draft,preview:true}),button=$('proposalForm')?.querySelector('[type="submit"]');
    if(button)button.disabled=!estimate.ok;
    $('proposalEstimate').innerHTML=Number.isFinite(estimate.resistance)?`<div class="estimate"><span class="section-label">${estimate.costKind==='unchanged'?'无需支出':estimate.costKind==='revision'?'调整支出':'发起支出'}</span>${costsHTML(estimate.cost)}${Object.keys(estimate.organizationCost||{}).length?`<details class="policy-results policy-cost-breakdown"><summary>费用明细${icon('arrow')}</summary><div class="effect-values"><span>组织${costsHTML(estimate.organizationCost)}</span>${Object.keys(estimate.clauseCost||{}).length?`<span>条款${costsHTML(estimate.clauseCost)}</span>`:''}${Object.keys(estimate.executorCost||{}).length?`<span>执行${costsHTML(estimate.executorCost)}</span>`:''}</div></details>`:''}<div class="reform-preview-values"><span>政治阻力 <b>${number(estimate.resistance,1)}%</b></span>${Number.isFinite(estimate.implementationYears)?`<span>推行约 <b>${number(estimate.implementationYears,1)} 年</b></span>`:''}</div>${!estimate.ok&&estimate.message?`<p class="preview-warning">${escape(estimate.message)}</p>`:''}</div>`:estimate.message?`<p class="preview-warning">${escape(estimate.message)}</p>`:'';
  }
  function nearestRegion(x,y) { return state.settlements.reduce((a,b)=>Math.hypot(a.x-x,a.y-y)<Math.hypot(b.x-x,b.y-y)?a:b); }
  function urbanPlanningHTML() {
    const q=E.planningPreview(state),u=E.urbanState(state);
    if(!q.unlocked&&!u.enacted)return '';
    const job=u.jobs[0],old=job&&E.buildings.find(d=>d.id===job.oldType),next=job&&E.buildings.find(d=>d.id===job.type),building=job&&state.buildings.find(b=>b.id===(job.phase==='demolition'?job.oldId:job.buildingId));
    return `<section class="feedback-card urban-planning"><h3>城市规划制度</h3>${u.enacted?`<div class="metrics">${metric('落实',number(u.coverage*100,1),'%')}${metric('近期完成',u.history.filter(j=>j.phase==='complete').length)}${metric('周边村庄',state.settlements.filter(c=>c.satellite).length)}</div><div class="coverage"><i style="width:${u.coverage*100}%"></i></div><button class="primary-button wide" data-urban-planning>${u.enabled?'暂停城市更新':'恢复城市更新'}</button>${job?`<article class="automation-plan"><strong>${escape(job.city)} · ${escape(old?.name)} → ${escape(next?.name)}</strong><span>${job.phase==='demolition'?'拆除与材料回收':'重建'} ${number(job.phase==='demolition'?building?.demolition?.progress||0:building?.progress||0,1)}%</span>${Object.keys(job.recycled||{}).length?costsHTML(job.recycled):''}</article>`:'<p class="empty-note">等待升级条件与安全余量</p>'}<p class="section-label">西侧居住 · 中心市政 · 东侧生产 · 外围农田</p>`:`<p class="policy-drawback">旧建筑停用期间会损失产出，拆迁消耗粮食与时间；推行时信任下降 3。</p>${costsHTML(q.cost)}<button class="primary-button wide" data-urban-planning ${q.ok?'':'disabled'}>推行城市规划</button>`}</section>`;
  }
  function bindUrbanPlanning(el){el.querySelectorAll('[data-urban-planning]').forEach(b=>b.onclick=()=>{const r=E.enactPlanning(state);toast(r.message);changed();renderPanel();});}
  function renderAutomation(el) {
    const level=E.automationLevel(state),a=state.automation,plans=E.automationPlan(state).slice(0,5);
    el.innerHTML=panelHeader('委托建设')+urbanPlanningHTML()+(level?`<div class="automation-level">${['','基础委托','地区规划','智能建设'][level]}</div><button class="project-card" data-auto="enabled"><span class="project-main project-name">自动建设<i class="switch ${a.enabled?'on':''}"></i></span></button><div class="project-list">${[['housing','补充住房'],['food','保障粮食'],['storage','仓储配套'],...(level>=2?[['wood','补充木材'],['stone','补充石材'],['roads','连接道路'],['civic','市政与教育'],['production','产业与生产链'],['commerce','商业与税务'],['defense','外围防御']]:[])].map(([id,name])=>`<button class="project-card" data-auto="${id}"><span class="project-main project-name">${name}<i class="switch ${a.tasks[id]?'on':''}"></i></span></button>`).join('')}</div><div class="metrics">${metric('已委托工程',a.projects)}${metric('并行上限',level)}</div><p class="section-label">下一步规划</p>${plans.length?plans.map(p=>`<article class="automation-plan"><strong>${escape(E.buildings.find(d=>d.id===p.type)?.name||p.type)}</strong><span>${escape(p.city)} · ${escape(p.reason)}</span></article>`).join(''):'<p class="empty-note">地区配套充足</p>'}${a.recent.length?'<p class="section-label">近期委托</p>'+a.recent.slice(0,4).map(p=>`<article class="automation-plan"><strong>${escape(E.buildings.find(d=>d.id===p.type)?.name||p.type)}</strong><span>${escape(p.city)} · ${escape(p.reason)}</span></article>`).join(''):''}`:'<p class="empty-note">建成议事屋后开放委托。</p>');
    bindUrbanPlanning(el);
    el.querySelectorAll('[data-auto]').forEach(b=>b.onclick=()=>{const k=b.dataset.auto;const r=E.setAutomation(state,k,!(k==='enabled'?a.enabled:a.tasks[k]));if(!r.ok)toast(r.message);changed();renderPanel();});
  }
  const bearingName=(dx,dy)=>['北','东北','东','东南','南','西南','西','西北'][Math.round(((Math.atan2(dx,-dy)*180/Math.PI)+360)%360/45)%8];
  const km=m=>`${number(m/1000,1)} 公里`;
  function compassChart(points,{label,radius=null,rings=3,areas=[]}={}){
    const home=state.settlements[0]||{x:2048,y:2048},far=radius||Math.max(400,...points.map(p=>Math.hypot(p.x-home.x,p.y-home.y)*1.15)),k=118/far;
    const at=p=>[150+(p.x-home.x)*k,150+(p.y-home.y)*k];
    const ticks=Array.from({length:32},(_,i)=>{const t=i*Math.PI/16,r1=i%8===0?126:i%2===0?131:134;return `<line x1="${150+Math.sin(t)*r1}" y1="${150-Math.cos(t)*r1}" x2="${150+Math.sin(t)*138}" y2="${150-Math.cos(t)*138}"/>`;}).join('');
    const ringMarks=Array.from({length:rings},(_,i)=>{const r=118*(i+1)/rings;return `<circle cx="150" cy="150" r="${r}" class="chart-ring"/><text x="${150+r*.71+3}" y="${150-r*.71-3}" class="chart-scale">${number(far*(i+1)/rings/1000,1)}</text>`;}).join('');
    const area=areas.map(a=>{const [x,y]=at(a);return `<circle cx="${x}" cy="${y}" r="${Math.max(2,a.radius*k)}" class="chart-area"/>`;}).join('');
    const marks=points.map(p=>{const [x,y]=at(p),r=p.size||5;return `${p.route?`<line x1="150" y1="150" x2="${x}" y2="${y}" class="chart-route ${p.route}"/>`:''}<g class="chart-mark ${p.kind||''}" style="--mark:${escape(p.color||'#d4ba81')}"><circle cx="${x}" cy="${y}" r="${r+4}" class="halo"/>${p.kind==='hostile'?`<path d="M${x-r} ${y-r}L${x+r} ${y+r}M${x+r} ${y-r}L${x-r} ${y+r}"/>`:p.kind==='expedition'?`<path d="M${x} ${y-r-1}L${x+r} ${y+r}L${x-r} ${y+r}Z"/>`:`<circle cx="${x}" cy="${y}" r="${r}"/>`}${p.progress!=null?`<circle cx="${x}" cy="${y}" r="${r+7}" class="chart-progress" pathLength="100" stroke-dasharray="${Math.max(0,Math.min(100,p.progress))} 100"/>`:''}${p.name?`<text x="${x}" y="${y+r+14}" class="chart-label">${escape(p.name)}</text>`:''}</g>`;}).join('');
    return `<figure class="atlas-chart"><svg viewBox="0 0 300 300" role="img" aria-label="${escape(label)}"><defs><radialGradient id="chartSea" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#28432f"/><stop offset="1" stop-color="#101f17"/></radialGradient></defs><circle cx="150" cy="150" r="140" fill="url(#chartSea)" class="chart-disc"/><g class="chart-contours">${[22,47,71,96].map((r,i)=>`<ellipse cx="${150+i*3}" cy="${148-i*2}" rx="${r+9}" ry="${r}" />`).join('')}</g>${area}<g class="chart-grid">${ringMarks}<line x1="150" y1="18" x2="150" y2="282"/><line x1="18" y1="150" x2="282" y2="150"/></g><g class="chart-ticks">${ticks}</g><g class="chart-rose"><path d="M150 132L154 150L150 168L146 150Z"/><path d="M132 150L150 146L168 150L150 154Z" class="minor"/></g>${['北','东','南','西'].map((t,i)=>`<text class="chart-cardinal" x="${150+[0,1,0,-1][i]*126}" y="${150-[1,0,-1,0][i]*126+4}">${t}</text>`).join('')}${marks}<g class="chart-mark home"><rect x="145" y="145" width="10" height="10" transform="rotate(45 150 150)"/></g></svg><figcaption><span>${escape(label)}</span><span>环距 · 公里</span></figcaption></figure>`;
  }
  function gauge(label,value,kind){const v=Math.max(0,Math.min(100,value||0));return `<div class="gauge ${kind}"><div class="gauge-head"><small>${label}</small><b>${number(v)}</b></div><div class="gauge-track"><i style="width:${v}%"></i>${[25,50,75].map(t=>`<span style="left:${t}%"></span>`).join('')}</div></div>`;}
  function renderHostiles(el) {
    const nations=state.neighbors||[],trade=E.foreignSummary?.(state)||{},home=state.settlements[0]||{x:2048,y:2048};
    const warring=n=>Object.values(state.statecraft?.relations||{}).some(r=>r.war&&(r.a===n.id||r.b===n.id));
    const points=[...nations.map(n=>({x:n.x,y:n.y,name:n.name,color:n.color||'#b7c995',size:4+Math.min(5,Math.log10(Math.max(10,n.population))-1),route:n.embargo?'embargo':n.tradeOpen?'trade':n.tension>=60?'tense':''})),...state.hostiles.map(h=>({x:h.x,y:h.y,name:h.name,kind:'hostile',color:'#c8775f',size:4}))];
    const nationCards=nations.map(n=>{
      const flow=n.tradeLast||{},plan=n.tradePlan||{imports:{},exports:{}},dx=n.x-home.x,dy=n.y-home.y,status=n.embargo?['贸易禁运','embargo']:n.tradeOpen?(n.tension>=65||n.relation<15?['商路受阻','blocked']:['通商中','open']):['未通商','closed'];
      const ribbons=[warring(n)?'<span class="ribbon war">与他国交战</span>':'',n.envoyUntil>state.elapsed?`<span class="ribbon">使节交涉 · ${number(n.envoyUntil-state.elapsed,1)} 年</span>`:'',n.pactUntil>state.elapsed?`<span class="ribbon pact">互不侵犯 · ${number(n.pactUntil-state.elapsed,1)} 年</span>`:'',n.commercialAlliance?.until>state.elapsed?'<span class="ribbon pact">商业联盟</span>':'',n.militaryAlliance?.until>state.elapsed?'<span class="ribbon pact">军事联盟</span>':''].join('');
      const side=key=>Object.entries(plan[key]).map(([k,rate])=>`<span>${icon(resourceIcons[k])}${escape(resourceNames[k])}<b>${number(rate,1)}</b></span>`).join('')||'<span class="ledger-empty">未拟定</span>';
      return `<article class="nation-card dossier ${selected?.nationId===n.id?'selected':''}" style="--nation-color:${escape(n.color||'#b7c995')}">
        <header class="dossier-head"><span class="dossier-flag" aria-hidden="true"></span><div><button class="nation-name" data-nation-center="${n.id}">${escape(n.name)}${icon('compass')}</button><span class="dossier-bearing">${bearingName(dx,dy)}方 · ${km(Math.hypot(dx,dy))}</span></div><span class="trade-state ${status[1]}">${status[0]}</span></header>
        ${n.tradeResponse?`<p class="policy-note">${escape(n.tradeResponse.cause)}。当前对方关税 ${number(E.tradeTariffs(state,n).foreign*100,1)}% · 公共支出目标 ${number((n.policyTransitions?.spending?.to??n.strategy.spending)*100,1)}%</p>`:''}
        ${ribbons?`<div class="nation-status">${ribbons}</div>`:''}
        <div class="dossier-gauges">${gauge('关系',n.relation,'relation')}${gauge('边境紧张',n.tension,'tension')}</div>${n.diplomaticEvent?`<p class="territory-note">最近外交消息 · ${number(state.elapsed-n.diplomaticEvent.time,1)} 年前：${escape(n.diplomaticEvent.text)}</p>`:''}
        <dl class="dossier-figures"><div><dt>人口</dt><dd>${number(n.population)}</dd></div><div><dt>城镇</dt><dd>${n.cities?.length||1}</dd></div><div><dt>经济规模</dt><dd>${number(n.economy)}</dd></div><div><dt>人口年增</dt><dd>${number((n.development?.last.populationGrowth||0)*100,1)}%</dd></div></dl>
        <section class="dossier-ledger"><header><span>贸易账簿</span><small>每年</small></header><div class="ledger-columns"><div><strong>进口</strong>${side('imports')}</div><div><strong>出口</strong>${side('exports')}</div></div><p class="trade-actual">实际进口 ${number(flow.imported,1)} · 出口 ${number(flow.exported,1)}${CivilLogistics.monetaryTrade(state,n)?` · 货款 ${signed(flow.treasuryRate||0)} · 本国关税 ${number(flow.tariff,1)} · 对方关税 ${number(flow.foreignTariff,1)}`:''}</p><button class="primary-button wide" data-edit-trade="${n.id}">${icon('market')}拟定进出口</button></section>
        ${n.expansion?.last?`<p class="territory-note">最近扩张：${escape(n.expansion.last.name)}</p>`:''}${n.commercialTreaty?.until>state.elapsed?`<p class="territory-note">商业条约 · ${n.commercialTreaty.beneficiary==='player'?'本国出口':'对方进口'}关税最高 2% · 剩余 ${number(n.commercialTreaty.until-state.elapsed,1)} 年</p>`:''}
        <div class="dossier-actions">
          <div class="nation-action-group"><h4>商贸</h4><button data-foreign="trade" data-nation="${n.id}" ${n.embargo?'disabled':''}>${n.tradeOpen?'暂停通商':'开通商路'}</button><button data-foreign="commercialAlliance" data-nation="${n.id}" ${n.commercialAlliance?.until>state.elapsed?'disabled':''}>商业联盟${n.commercialAlliance?.until>state.elapsed?' · 剩余 '+number(n.commercialAlliance.until-state.elapsed,1)+' 年':costsHTML({food:40,wood:20})}</button><button data-foreign="embargo" data-nation="${n.id}">${n.embargo?'解除禁运':'实施禁运'}</button><button data-nation-economy="${n.id}">人口与生产</button></div>
          <div class="nation-action-group"><h4>外交</h4><button data-foreign="envoy" data-nation="${n.id}">派遣使节${costsHTML({food:12})}</button><button data-foreign="gift" data-nation="${n.id}" ${n.lastSharpDiplomacy>state.elapsed-5?'disabled':''}>赠礼争取好感${costsHTML({food:30,wood:12})}</button><button data-foreign="pressure" data-nation="${n.id}" ${n.lastSharpDiplomacy>state.elapsed-5||state.warfare.soldiers<n.population*.015?'disabled':''}>边境施压${costsHTML({food:12,wood:10})}</button><button data-foreign="pact" data-nation="${n.id}" ${n.relation<45||n.pactUntil>state.elapsed?'disabled':''}>互不侵犯${costsHTML({food:20})}</button><button data-assimilate="${n.id}">文化交流 · 同化 ${number((n.assimilation?.progress||0)*100,1)}%</button><button data-annex="${n.id}">${n.annexation?'兼并谈判进行中':'谈判兼并'}</button></div>
          <div class="nation-action-group nation-actions"><h4>边防</h4><button data-foreign="patrol" data-nation="${n.id}">边境巡防${costsHTML({food:12,wood:10})}</button><button data-foreign="militaryAlliance" data-nation="${n.id}" ${n.militaryAlliance?.until>state.elapsed?'disabled':''}>军事联盟${n.militaryAlliance?.until>state.elapsed?' · 剩余 '+number(n.militaryAlliance.until-state.elapsed,1)+' 年':costsHTML({food:40,wood:20})}</button></div>
        </div></article>`;
    }).join('');
    const tribes=state.hostiles.map(h=>`<article class="hostile-card dossier tribe"><header class="dossier-head"><span class="dossier-flag" aria-hidden="true"></span><div><button class="hostile-name" data-hostile-center="${h.id}">${escape(h.name)}${icon('compass')}</button><span class="dossier-bearing">${bearingName(h.x-home.x,h.y-home.y)}方 · ${km(Math.hypot(h.x-home.x,h.y-home.y))}</span></div>${h.pressure>=55?'<span class="trade-state embargo">劫掠</span>':''}</header><div class="dossier-gauges">${gauge('敌意',h.pressure,'tension')}<div class="gauge"><div class="gauge-head"><small>巡守剩余</small><b>${number(Math.max(0,h.guardUntil-state.elapsed),1)} 年</b></div></div></div><div class="coverage hostile-pressure"><i style="width:${h.pressure}%"></i></div><div class="hostile-actions"><button data-hostile-action="patrol" data-hostile="${h.id}">巡守${costsHTML({food:12,wood:10})}</button><button data-hostile-action="tribute" data-hostile="${h.id}">赠粮${costsHTML({food:25})}</button>${state.knowledge>=3?`<button data-hostile-action="negotiate" data-hostile="${h.id}">交涉${costsHTML({food:8})}</button>`:''}${h.diplomaticChanges?.length?'<span class="tag">交涉逐步落实</span>':''}</div></article>`).join('');
    const known=nations.length+state.hostiles.length;
    el.innerHTML=`<div class="panel-header"><div><span class="eyebrow">外交舆图 · 已知 ${known} 方</span><h2>周边势力</h2></div>${closeButton()}</div>`+(known?compassChart(points,{label:'以首府为中心的邦国方位'})+`<div class="atlas-legend"><span class="trade">通商</span><span class="tense">紧张</span><span class="embargo">禁运</span><span class="hostile">部族</span></div><div class="atlas-summary">${metric('开放商路',trade.routes||0,'条')}${metric('食物贸易',signed(trade.foodRate||0),'/年')}</div><div class="choice-row"><button id="diplomaticMap">${icon('compass')}在地图上查看</button></div>`:'')+(nations.length?`<p class="section-label">邦国档案</p>${nationCards}`:'')+(tribes?`<p class="section-label">边地部族</p>${tribes}`:'')+(known?'':'<p class="empty-note">尚未发现周边势力。派出探索队，邻近的部族与邦国会出现在这张舆图上。</p>');
    if(CivilStatecraft.initialize(state).history.length)el.insertAdjacentHTML('beforeend',`<section class="chronicle"><p class="section-label">国际动态</p><ol>${state.statecraft.history.slice(0,6).map(h=>`<li><time>${number(h.time,1)} 年</time><span>${escape(h.text)}</span></li>`).join('')}</ol></section>`);
    if($('diplomaticMap'))$('diplomaticMap').onclick=()=>{world.centerOn();world.setZoom(.4);closePanel();};
    el.querySelectorAll('[data-nation-center]').forEach(b=>b.onclick=()=>{const n=nations.find(n=>n.id===b.dataset.nationCenter);world.centerOn(n.x,n.y);world.setZoom(.85);});
    el.querySelectorAll('[data-edit-trade]').forEach(b=>b.onclick=()=>{selected={kind:'nation',nationId:b.dataset.editTrade};panel='trade';renderPanel();});
    el.querySelectorAll('[data-annex]').forEach(b=>b.onclick=()=>annexDialog(b.dataset.annex));
    el.querySelectorAll('[data-nation-economy]').forEach(b=>b.onclick=()=>{selected={kind:'nation',nationId:b.dataset.nationEconomy};openPanel('nationEconomy');});
    el.querySelectorAll('[data-foreign]').forEach(b=>b.onclick=()=>{const r=E.foreignAction(state,b.dataset.nation,b.dataset.foreign);toast(r.message||(r.ok?'安排已执行':'暂不能执行'));changed();renderPanel();});
    el.querySelectorAll('[data-hostile-center]').forEach(b=>b.onclick=()=>{const h=state.hostiles.find(h=>h.id===b.dataset.hostileCenter);world.centerOn(h.x,h.y);world.setZoom(1.5);});
    el.querySelectorAll('[data-hostile-action]').forEach(b=>b.onclick=()=>{const r=E.respondHostile(state,b.dataset.hostile,b.dataset.hostileAction);toast(r.ok?'安排已执行':r.message);changed();renderPanel();});
    if(E.warSummary){
      el.querySelectorAll('[data-assimilate]').forEach(b=>b.onclick=()=>actionFeedback(CivilStatecraft.politicalAction(state,'exchange',b.dataset.assimilate)));
      const military=E.warSummary(state);
      el.querySelector('.panel-header').insertAdjacentHTML('afterend',`<button id="openMilitary" class="project-card military-shortcut"><span class="project-icon">${icon('war')}</span><span class="project-main"><span class="project-name">${military.wars.length?'战事与谈判':'国防与动员'}${icon('arrow')}</span><span class="military-shortcut-meta">${number(military.soldiers)} 士兵${military.wars.length?` · ${military.wars.length} 场战争`:''}</span></span></button>`);
      $('openMilitary').onclick=()=>{panel='war';renderPanel();};
      el.querySelectorAll('[data-nation-center]').forEach(b=>{
        const n=nations.find(n=>n.id===b.dataset.nationCenter),war=military.wars.find(w=>w.nationId===n.id);
        b.closest('.nation-card').querySelector('.nation-actions').insertAdjacentHTML('beforeend',war?`<button data-war-view="${n.id}" class="war-action">战事 · 谈判</button>`:`<button data-declare-war="${n.id}" class="war-action" ${military.soldiers<1||n.pactUntil>state.elapsed||n.truceUntil>state.elapsed?'disabled':''}>宣战</button>`);
      });
      el.querySelectorAll('[data-war-view]').forEach(b=>b.onclick=()=>{panel='war';renderPanel();});
      el.querySelectorAll('[data-declare-war]').forEach(b=>b.onclick=()=>warGoalDialog(b.dataset.declareWar));
    }
  }
  function renderNationEconomy(el){
    const n=state.neighbors.find(n=>n.id===selected?.nationId);if(!n){panel='hostile';renderHostiles(el);return;}
    const last=n.development?.last||{},timing=E.foreignTiming(state);
    el.innerHTML=panelHeader(n.name)+`<button id="nationEconomyBack" class="primary-button wide">返回外交</button><div class="metrics">${metric('人口',number(n.population))}${metric('居住承载',number(n.cities.reduce((v,c)=>v+CivilNations.housing(c),0)))}${metric('粮食收支',signed(last.foodNet||0),'/年')}${metric('人口年增长',signed((last.populationGrowth||0)*100,1),'%')}</div><p class="section-label">地区</p>`+n.cities.map(c=>`<article class="automation-plan"><strong>${escape(c.name)}</strong><span>${number(c.population)} / ${number(CivilNations.housing(c))} 人</span>${(c.assets||[]).filter(b=>b.status==='building').map(b=>`<span>${escape(E.buildings.find(d=>d.id===b.type)?.name||b.type)} · ${number(b.progress)}%</span>`).join('')}</article>`).join('')+`<p class="section-label">物资</p><div class="stock-list">`+CivilLogistics.resources.filter(r=>n.resources[r.id]>0||last.gross?.[r.id]>0||last.used?.[r.id]>0).map(r=>`<article class="stock-card" data-foreign-resource="${r.id}"><header>${icon(resourceIcons[r.id])}<strong>${escape(r.name)}</strong><span>${number(n.resources[r.id],1)} / ${number(CivilNations.capacity(n,r.id))}</span></header><div class="stock-flows"><span>产出 +${number(last.gross?.[r.id]||0,1)}/年</span><span>消耗 −${number(last.used?.[r.id]||0,1)}/年</span></div></article>`).join('')+`</div><p class="territory-note">结算间隔 ${number(timing.intervalMs/1000,1)} 秒</p>`;
    if(n.strategy&&CivilStatecraft.currencyShare(n)>=.6)el.insertAdjacentHTML('beforeend',`<section class="feedback-card"><h3>经济政策</h3><div class="metrics">${metric('公共支出',number(n.strategy.spending*100,1),'%')}${metric('利率',number(n.strategy.interest*100,1),'%')}${metric('信贷',number(n.strategy.credit*100,1),'%')}</div></section>`);
    $('nationEconomyBack').onclick=()=>openPanel('hostile');
  }
  function recruitmentDialog(){
    const q=CivilWarfare.itemSummary(state);
    const counts=q.units.reduce((totals,u)=>(totals[u.type]=(totals[u.type]||0)+1,totals),{});
    const inventory=[...q.equipment,q.horses];
    showDialog(`<div class="dialog-header"><h2>兵种招募</h2>${closeButton('dialog')}</div>
      <div class="metrics">${metric('可用兵员',number(q.available),'人')}${metric('骑士名额',`${q.knights} / ${q.knightLimit}`)}</div>
      <div class="stock-list recruitment-stock">${inventory.map(item=>`<article class="stock-card"><header><strong>${escape(item.name)}</strong><span>${number(item.stock)}</span></header><div class="stock-flows"><span>产出 +${number(item.rate,3)}/年</span></div></article>`).join('')}</div>
      <form id="recruitmentForm" class="feedback-card">
        <div class="choice-row"><label for="recruitType">兵种</label><select id="recruitType">${q.recruits.map(d=>`<option value="${d.id}">${escape(d.name)} · ${counts[d.id]||0} 人</option>`).join('')}</select></div>
        <p id="recruitStats"></p>
        <div class="choice-row"><label for="recruitMaterial">装备</label><select id="recruitMaterial"></select></div>
        <div class="choice-row"><label for="recruitCount">人数</label><input id="recruitCount" type="number" min="1" step="1" value="1" required></div>
        <p id="recruitStatus" aria-live="polite"></p><button id="recruitSubmit" class="primary-button wide">招募</button>
      </form>`);
    const type=$('recruitType'),material=$('recruitMaterial'),count=$('recruitCount'),submit=$('recruitSubmit'),status=$('recruitStatus');
    const definition=()=>q.recruits.find(d=>d.id===type.value);
    const refreshLimit=()=>{
      const option=definition().options.find(e=>e.material===material.value);
      count.max=Math.max(1,option.max);
      count.disabled=!option.max;
      submit.disabled=!option.max;
      status.textContent=option.reason||`可招募 ${option.max} 人`;
    };
    const refreshType=()=>{
      const d=definition();
      $('recruitStats').textContent=`攻击 ${d.attack} · 防御 ${d.defense} · 闪避 ${number(d.speed*100)}% · ${d.range?'远程':'近战'} · 消耗 ${d.weaponName} × ${d.cost||1}${d.horse?'、马匹 × 1':''}`;
      material.innerHTML=d.options.map(e=>`<option value="${e.material}">${escape(e.name)} · ${number(e.stock)}</option>`).join('');
      material.value=(d.options.find(e=>e.max)||d.options[0]).material;
      count.value=1;
      refreshLimit();
    };
    type.onchange=refreshType;
    material.onchange=refreshLimit;
    $('recruitmentForm').onsubmit=e=>{
      e.preventDefault();
      const result=CivilWarfare.recruitUnit(state,type.value,count.valueAsNumber,material.value);
      if(!result.ok){status.textContent=result.message;return;}
      closeDialog();actionFeedback(result);
    };
    refreshType();
  }
  /* 全屏战场：交战触发后脱离主地图，布阵并观战，结果写回战争系统 */
  let battlefield=null;
  function openBattlefield(id){
    if(battlefield||!window.CivilBattleScreen)return false;
    const setup=CivilWarfare.fieldBattle(state,id);
    if(!setup)return false;
    closeDialog();closePanel();cancelPlacement();
    const host=document.createElement('div');host.id='battlefield';document.body.append(host);
    const api=CivilBattleScreen.mount({container:host,seed:setup.seed,title:setup.title,terrain:setup.terrain,defendingSide:setup.defendingSide,
      roster:setup.roster,enemy:setup.enemy,menPerUnit:setup.menPerUnit,
      onResult(outcome){
        const result=CivilWarfare.resolveObservedBattle(state,id,outcome);
        api.destroy();host.remove();battlefield=null;lastFrame=0;
        persist(true);actionFeedback(result);
      }});
    battlefield={id,api};
    return true;
  }
  function battleDialog(id){
    const war=state.warfare.wars.find(w=>w.nationId===id),frames=war?.lastBattle?.frames||[];
    showDialog(`<div class="dialog-header"><div><span class="eyebrow">战场观测</span><h2>可观测交战模拟</h2></div>${closeButton('dialog')}</div><div id="battleBoard" style="position:relative;height:300px;background:#183226;border-radius:14px;overflow:hidden"></div><p id="battleEvent" class="panel-copy">战斗回放</p><button id="resolveBattle" class="primary-button wide">确认战斗结果</button>`);
    const board=$('battleBoard');let frame=0;
    const draw=()=>{board.innerHTML='';for(const u of frames[frame]||[]){const e=document.createElement('i');e.style.cssText=`position:absolute;width:14px;height:14px;border-radius:50%;background:${u.side==='player'?'#c7d99a':'#c98268'};left:${u.x/8*94+3}%;top:${u.y/9*88+5}%;opacity:${u.men>0?.95:.15}`;e.title=`${u.name||(u.side==='player'?'本国分队':'敌军分队')} · ${Math.ceil(u.men)}人`;board.append(e);}};draw();const timer=setInterval(()=>{if(!document.body.contains(board)){clearInterval(timer);return;}frame=(frame+1)%Math.max(1,frames.length);draw();},120);
    $('resolveBattle').onclick=()=>{const result=CivilWarfare.resolveObservedBattle(state,id);closeDialog();actionFeedback(result);};
  }
  function renderWar(el) {
    const military=E.warSummary?.(state);
    if(!military){el.innerHTML=panelHeader('国防');return;}
    const wars=military.wars||[],cost={food:military.foodCost,wood:military.woodCost,iron:military.ironCost,...(hasCurrency()?{treasury:military.treasuryCost}:{})};
    const costText=Object.entries(cost).filter(([,n])=>n>0).map(([key,n])=>`<span>${icon(resourceIcons[key])}${number(n,1)}<small>/年</small></span>`).join('');
    el.innerHTML=panelHeader('国防与战争')+`<div class="choice-row"><button id="backDiplomacy">${icon('compass')}外交</button></div><div class="metrics">${metric('动员士兵',number(military.soldiers),'人')}${metric('战争支持',number(military.support),'%')}${metric('补给',number(military.supply*100),'%')}${metric('厌战',number(military.weariness),'%')}</div><div class="mobilization-options">${military.levels.map(l=>`<button data-mobilize="${l.id}" aria-pressed="${military.level===l.id}" class="${military.level===l.id?'active':''}" ${!military.available||l.id==='none'&&wars.length?'disabled':''}><strong>${escape(l.name)}</strong><span>${number(l.fraction*100,1)}% 人口</span></button>`).join('')}</div>${costText?`<div class="military-costs">${costText}</div><p class="policy-drawback">劳力减少 ${number(military.laborPenalty*100,1)}%${wars.length?' · 交战期间商路中断':''}</p>`:''}${wars.map(w=>`<article class="war-card"><div class="war-heading"><h3>${escape(w.name)}</h3><span>交战 ${number(state.elapsed-w.started,1)} 年</span></div><button class="primary-button wide war-start" data-start-engagement="${w.nationId}">开战</button><div class="metrics">${metric('战局',signed(w.score))}${metric('交战胜率',number(w.probability*100),'%')}${metric('对方兵力',number(w.enemySoldiers+(w.alliedForce||0)),'人')}${metric('下次交战',number(Math.max(0,w.nextBattle-state.elapsed),1),'年后')}</div><div class="war-objectives"><p>${w.battleMode&&w.battleMode!=='solo'?`参战形式：${w.battleMode==='alliance'?'联盟会战':'多方混战'} · 支援盟友 ${[...(w.participants?.player||[]),...(w.participants?.enemy||[])].map(id=>escape(state.neighbors.find(n=>n.id===id)?.name||'')).filter(Boolean).join('、')||'无'}`:'参战形式：单挑'}</p><p>战争背景：${escape(w.reason||'边境冲突')}</p><p>本国：${escape(w.goalLabel)}</p><p>对方：${escape(w.enemyGoalLabel)}</p>${w.lastBattle?.terrain?`<p>上次战场：${({urban:'城镇巷战 · 建筑提供掩护',hill:'丘陵 · 行军受阻，守方占优',forest:'林地 · 移动减缓，守方易守难攻',plain:'平原 · 便于快速交锋'})[w.lastBattle.terrain]}</p>`:''}${w.lastBattle?.frames?.length?`<button class="primary-button wide" data-battle-view="${w.nationId}">观看上次交战</button>`:``}${!w.aggressor&&!w.goalChosen&&!w.lastBattle?`<button class="primary-button wide" data-defense-goal="${w.nationId}">确定应战目标</button>`:''}</div><div class="war-running-cost">平民损失 ${number(w.civilianLosses||0)} · 对方平民 ${number(w.enemyCivilianLosses||0)}<br>累计阵亡 ${number(w.losses)} · 耗粮 ${number(w.costs?.food,1)}${hasCurrency()?' · 军费 '+number(w.costs?.treasury,1):''}</div>${w.lastBattle?`<div class="battle-result ${w.lastBattle.won?'battle-won':'battle-lost'}"><strong>${w.lastBattle.won?'上次获胜':'上次失利'}</strong><span>阵亡 ${number(w.lastBattle.losses)} · 对方 ${number(w.lastBattle.enemyLosses)}${w.lastBattle.garrison?' · 驻军参战 '+number(w.lastBattle.garrison)+' 人':''}</span>${w.lastBattle.reward?`<small>${escape(w.lastBattle.reward)}</small>`:''}${w.lastBattle.damage?`<small>${escape(w.lastBattle.damage)}</small>`:''}</div>`:''}<p class="section-label">谈判</p><div class="peace-offers">${w.offers.map(o=>`<article><button data-peace="${o.id}" data-war-nation="${w.nationId}" ${!o.accepted||Object.entries(o.cost||{}).some(([key,value])=>state.resources[key]<value)?'disabled':''} title="${!o.accepted?'对方暂不接受':Object.entries(o.cost||{}).some(([key,value])=>state.resources[key]<value)?'储备不足':''}"><span>${escape(o.name)}</span>${costsHTML(o.cost)}${icon('arrow')}</button>${o.drawback?`<p class="policy-drawback">${escape(o.drawback)}</p>`:''}</article>`).join('')}</div></article>`).join('')}${!wars.length?'<div class="peace-state">没有正在进行的战争</div>':''}<section class="feedback-card"><h3>累计军务</h3><div class="metrics">${metric('耗粮',number(military.totals.food,1))}${metric('木材',number(military.totals.wood,1))}${hasCurrency()?metric('军费',number(military.totals.treasury,1)):''}${metric('阵亡',number(military.totals.losses),'人')}</div></section>${military.history.slice(0,3).map(h=>`<article class="feedback-card"><strong>${escape(h.name)} · ${escape(h.terms)}</strong><p>阵亡 ${number(h.losses)} · 对方 ${number(h.enemyLosses)} · 耗粮 ${number(h.costs?.food,1)}</p></article>`).join('')}`;
    $('backDiplomacy').onclick=()=>{panel='hostile';renderPanel();};
    el.querySelector('.mobilization-options').insertAdjacentHTML('afterend',`<section class="feedback-card"><label for="mobilizationRatio">动员目标 ${number(military.mobilizationRatio*100,1)}%</label><input id="mobilizationRatio" type="range" min="0" max="10" step="1" value="${military.mobilizationRatio*100}"><div class="choice-row"><button data-army-law="professional" class="${military.productionLaw==='professional'?'active':''}">脱产军役</button><button data-army-law="militia" class="${military.productionLaw==='militia'?'active':''}">军民合役</button></div><p class="policy-drawback">过度动员减少产出并加剧外交敌意；军民合役保留部分生产，胜率降低。</p></section>`);
    el.querySelector('#mobilizationRatio').onchange=e=>actionFeedback(CivilWarfare.setMobilization(state,+e.target.value/100));
    el.querySelectorAll('[data-army-law]').forEach(b=>b.onclick=()=>actionFeedback(CivilWarfare.setProductionLaw(state,b.dataset.armyLaw)));
    el.querySelectorAll('[data-mobilize]').forEach(b=>b.onclick=()=>actionFeedback(E.mobilize(state,b.dataset.mobilize)));
    el.querySelector('.mobilization-options').insertAdjacentHTML('afterend','<button id="openRecruitment" class="primary-button wide">兵种招募</button>');
    $('openRecruitment').onclick=recruitmentDialog;
    el.querySelectorAll('[data-start-engagement]').forEach(button=>button.onclick=()=>{
      const id=button.dataset.startEngagement;
      const result=CivilWarfare.startEngagement(state,id);
      if(!result.ok){toast(result.message);return;}
      changed();
      if(!openBattlefield(id))battleDialog(id);
    });
    el.querySelectorAll('[data-defense-goal]').forEach(b=>b.onclick=()=>warGoalDialog(b.dataset.defenseGoal,true));
    el.querySelectorAll('[data-battle-view]').forEach(b=>b.onclick=()=>battleDialog(b.dataset.battleView));
    if(CivilWarfare.battleStatus(state).active){
      const active=CivilWarfare.battleStatus(state).warId;
      if(!openBattlefield(active))battleDialog(active);
    }
    el.querySelectorAll('[data-peace]').forEach(b=>b.onclick=()=>actionFeedback(E.negotiate(state,b.dataset.warNation,b.dataset.peace)));
  }
  function beginExploration() {
    closePanel();placement={type:'explore'};world.setMode('explore');
    $('placementBar').classList.remove('hidden');$('onboarding').classList.add('hidden');
    $('placementText').textContent='选择已探索区域的边缘 · 探索需数年';
    if(world.view.zoom>.95)world.setZoom(.75);
  }
  function renderExploration(el) {
    const expeditions=state.expeditions||[],limit=E.expeditionLimit?.(state)||1,home=state.settlements[0]||{x:2048,y:2048},areas=state.explored||[];
    const reach=Math.max(600,...areas.map(a=>Math.hypot(a.x-home.x,a.y-home.y)+a.radius),...expeditions.map(e=>Math.hypot(e.x-home.x,e.y-home.y)*1.15));
    const known=Math.min(100,areas.reduce((n,a)=>n+Math.PI*a.radius*a.radius,0)/(E.WORLD_SIZE*E.WORLD_SIZE)*100);
    const points=[...(state.neighbors||[]).map(n=>({x:n.x,y:n.y,color:n.color||'#b7c995',size:3})),...expeditions.map((e,i)=>({x:e.x,y:e.y,kind:'expedition',name:`第 ${i+1} 队`,route:'expedition',size:5,progress:e.progress||0,color:'#e2c86a'}))];
    const log=expeditions.map((e,i)=>{const dx=e.x-home.x,dy=e.y-home.y,left=Math.max(0,e.duration-(state.elapsed-e.started));return `<article class="expedition-card logbook"><header><span class="log-index">${String(i+1).padStart(2,'0')}</span><button data-expedition-center="${e.id}" class="proposal-open"><strong>${bearingName(dx,dy)}方探索队${icon('compass')}</strong><span>坐标 ${number(e.x)} · ${number(e.y)} · 距首府 ${km(Math.hypot(dx,dy))}</span></button></header><div class="log-progress"><div class="coverage"><i style="width:${Math.max(0,Math.min(100,e.progress||0))}%"></i></div><b>${number(e.progress||0)}%</b></div><footer><span>剩余 ${number(left,1)} 年 · 全程 ${number(e.duration,1)} 年</span><button class="subtle-button" data-cancel-expedition="${e.id}">召回</button></footer></article>`;}).join('');
    el.innerHTML=`<div class="panel-header"><div><span class="eyebrow">勘测舆图 · 在途 ${expeditions.length} / ${limit}</span><h2>探索</h2></div>${closeButton()}</div>${compassChart(points,{label:'已勘测地域与探索航线',radius:reach,areas})}<div class="atlas-summary">${metric('已勘测地块',areas.length,'处')}${metric('已知世界',number(known,1),'%')}${metric('勘测半径',number(reach/1000,1),'公里')}${metric('可派队伍',Math.max(0,limit-expeditions.length),'支')}</div><section class="expedition-brief"><div><small>每队补给</small>${costsHTML({food:16,wood:6})}</div><button id="dispatchExploration" class="primary-button" ${expeditions.length>=limit?'disabled':''}>${icon('compass')}选定目的地并出发</button></section><p class="section-label">探索日志</p>${log||'<p class="empty-note">没有在途的探索队。在已知地域的边缘选一处目的地，队伍会按距离耗时数年。</p>'}`;
    $('dispatchExploration').onclick=beginExploration;
    el.querySelectorAll('[data-expedition-center]').forEach(b=>b.onclick=()=>{const e=expeditions.find(e=>e.id===b.dataset.expeditionCenter);world.centerOn(e.x,e.y);world.setZoom(.75);});
    el.querySelectorAll('[data-cancel-expedition]').forEach(b=>b.onclick=()=>{const r=E.cancelExpedition(state,b.dataset.cancelExpedition);toast(r.message||(r.ok?'探索队已召回':'无法召回'));changed();renderPanel();});
  }
  function charterEffectsHTML(fx){
    const C=CivilCharters,rate=['treasury','knowledge','migration'];
    return Object.entries(fx||{}).filter(([,v])=>Math.abs(v)>.004).map(([k,v])=>{const pct=C.percentKeys.has(k),val=pct?v*100:v;return `<span class="${val>=0?'gain':'loss'}">${escape(k==='stability'?'信任目标':C.labels[k]||k)}<b>${signed(val)}${pct?'%':rate.includes(k)?'/年':''}</b></span>`;}).join('')||'<span class="charter-none">效力尚未显现</span>';
  }
  const roundCost=cost=>Object.fromEntries(Object.entries(cost||{}).filter(([,v])=>v>.05).map(([k,v])=>[k,Math.round(v*10)/10]));
  function upkeepHTML(cost){const c=roundCost(cost);return Object.keys(c).length?`<span class="charter-upkeep">${Object.entries(c).map(([k,v])=>`<span title="${resourceNames[k]}">${icon(resourceIcons[k])}${number(v,1)}<small>/年</small></span>`).join('')}</span>`:'<span class="charter-upkeep none">无常年经费</span>';}
  function charterStatus(v,active){
    if(v.active)return ['施行中','enacted'];
    if(!v.unlocked)return ['未具备','locked'];
    if((v.conflicts||[]).some(id=>active.includes(id)))return ['相抵触','conflict'];
    return v.preview.ok?['可颁行','ready']:['待筹备','pending'];
  }
  function renderCharters(el){
    const C=CivilCharters,c=C.initialize(state),active=Object.keys(c.active),cap=C.capacity(state);
    const views=visibleCharters().map(d=>C.view(state,d.id));
    const domains=C.domains.filter(d=>views.some(v=>v.domain===d.id));
    if(!domains.some(d=>d.id===charterDomain))charterDomain=(views.find(v=>v.active)||views.find(v=>v.unlocked)||views[0]).domain;
    const list=views.filter(v=>v.domain===charterDomain);
    if(!list.some(v=>v.id===charterFocus))charterFocus=(list.find(v=>v.active)||list.find(v=>v.unlocked)||list[0]).id;
    const v=views.find(x=>x.id===charterFocus),domain=C.domains.find(d=>d.id===charterDomain),[statusText,statusClass]=charterStatus(v,active);
    const p=v.preview,instruments=`<ul class="charter-instruments">${v.instruments.map(i=>`<li><b>${escape(i.name)}</b><span>${i.type==='range'?`${escape(C.display(i,C.bounds(state,i)[0]))} – ${escape(C.display(i,C.bounds(state,i)[1]))}`:i.options.map(o=>escape(o.name)).join(' · ')}</span><small>${escape(i.desc)}</small></li>`).join('')}</ul>`;
    const body=v.active?`<div class="charter-ledger"><div><small>落实进度</small><b>${number(v.active.progress*100)}%</b></div><div><small>经费到位</small><b>${number((v.active.funding??1)*100)}%</b></div><div><small>颁行于</small><b>${date(v.active.started+(state.year-state.elapsed))}</b></div></div><div class="coverage"><i style="width:${v.active.progress*100}%"></i></div><p class="section-label">当前效果</p><div class="charter-effects">${charterEffectsHTML(v.active.effects)}</div><p class="policy-note">目标效果 · ${escape(C.effectText(v.effect(v.active.values,state)))}<br>剩余 ${number((1-v.active.progress)*v.active.years,2)} 年</p><p class="section-label">年度经费</p>${upkeepHTML(v.active.upkeep)}<div class="charter-actions"><button class="primary-button" data-charter-desk="${v.id}">${icon('reform')}在制度中调整参数</button><button class="subtle-button charter-repeal" data-charter-repeal="${v.id}">废止国策</button></div>`
      :`<p class="section-label">充分落实后的预期</p><div class="charter-effects">${charterEffectsHTML(v.potential)}</div><div class="charter-ledger"><div><small>颁行开支</small>${costsHTML(p.cost)}</div><div><small>政治阻力</small><b>${number(p.resistance||0,1)}%</b></div><div><small>落实周期</small><b>${number((p.years||v.years)/(state.startMode==='governance'?5:1),2)} 年</b></div></div><p class="policy-note">颁行时公众信任 ${number(state.stability,1)} → ${number(Math.max(0,state.stability-p.resistance*.15),1)}</p><p class="section-label">常年经费</p>${upkeepHTML(v.upkeepPreview)}${v.conflictsWith.length?`<p class="charter-conflict">与「${v.conflictsWith.map(escape).join('」「')}」互斥</p>`:''}${!v.unlocked?`<p class="preview-warning">${escape(v.lock)}</p>`:!p.ok&&p.message?`<p class="preview-warning">${escape(p.message)}</p>`:''}<div class="charter-actions"><button class="primary-button" data-charter-enact="${v.id}" ${p.ok?'':'disabled'}>${icon('policy')}颁行国策</button></div>`;
    el.innerHTML=`<div class="panel-header"><div><span class="eyebrow">施政纲领 · 容量 ${active.length} / ${cap}</span><h2>国策</h2><p>选定方针，在“制度”中调整具体数值。行政能力每提高 22 点，可多施行一项国策。</p></div>${closeButton()}</div>${governmentNav('policy')}
      <nav class="charter-domains" aria-label="国策领域">${domains.map(d=>{const n=views.filter(x=>x.domain===d.id&&x.active).length;return `<button data-charter-domain="${d.id}" class="${d.id===charterDomain?'active':''}" title="${escape(d.note)}">${escape(d.name)}${n?`<i>${n}</i>`:''}</button>`;}).join('')}</nav>
      <div class="charter-layout"><div class="charter-index" role="list" aria-label="${escape(domain.name)}国策"><p class="charter-domain-note">${escape(domain.note)}</p>${list.map(x=>{const [t,k]=charterStatus(x,active);return `<button role="listitem" data-charter="${x.id}" class="charter-entry ${k} ${x.id===charterFocus?'active':''}"><span>${escape(x.name)}</span><small>${t}</small></button>`;}).join('')}</div>
      <article class="charter-edict ${statusClass}"><header><span class="charter-era">${escape(v.era)}</span><h3>${escape(v.name)}</h3><span class="charter-seal" aria-label="${statusText}">${statusText}</span></header><blockquote>${escape(v.source)}</blockquote><p class="charter-thesis">${escape(v.thesis)}</p><p class="section-label">施政工具</p>${instruments}${body}</article></div>
      ${state.proposals?.length?`<button id="openProposals" class="charter-legacy">${icon('report')}地方条例 · ${state.proposals.length} 项<span>旧有议案仍按原条款执行</span></button>`:`<button id="openProposals" class="charter-legacy">${icon('report')}拟定地方条例<span>为单个地区制定具体安排</span></button>`}`;
    bindGovernment(el);
    el.querySelectorAll('[data-charter-domain]').forEach(b=>b.onclick=()=>{charterDomain=b.dataset.charterDomain;charterFocus=null;renderPanel();});
    el.querySelectorAll('[data-charter]').forEach(b=>b.onclick=()=>{charterFocus=b.dataset.charter;renderPanel();});
    el.querySelectorAll('[data-charter-enact]').forEach(b=>b.onclick=()=>{const r=C.enact(state,b.dataset.charterEnact);toast(r.message);if(r.ok){cue('seal');changed();persist(true);}renderPanel();});
    el.querySelectorAll('[data-charter-repeal]').forEach(b=>b.onclick=()=>{const d=C.definitions.find(d=>d.id===b.dataset.charterRepeal);showDialog(`<div class="dialog-header"><h2 id="dialogTitle">废止${escape(d.name)}</h2>${closeButton('dialog')}</div><p class="panel-copy">相关机构撤销，已经投入的开支不会返还，国策加成停止，公众信任下降 2。</p><div class="form-actions"><button class="secondary-button" data-close="dialog">保留</button><button id="confirmRepeal" class="primary-button">确认废止</button></div>`);$('confirmRepeal').onclick=()=>{const r=C.repeal(state,d.id);closeDialog();toast(r.message);changed();renderPanel();};});
    el.querySelectorAll('[data-charter-desk]').forEach(b=>b.onclick=()=>{panel='reform';renderPanel();$(`desk-${b.dataset.charterDesk}`)?.scrollIntoView({block:'start'});});
    $('openProposals').onclick=()=>{draft=null;panel='proposals';renderPanel();};
  }
  function instrumentHTML(id,i,a){
    const C=CivilCharters,bound=i.bind?`<em class="instrument-bind">${i.bind==='customs'?'写入税制 · 关税':i.bind==='interest'?'写入宏观 · 利率':'写入宏观 · 信贷'}</em>`:'';
    if(i.type==='choice')return `<div class="instrument"><div class="instrument-head"><span>${escape(i.name)}</span>${bound}</div><div class="instrument-options">${i.options.map(o=>`<button data-instrument="${id}" data-key="${i.key}" data-value="${o.id}" class="${a.values[i.key]===o.id?'active':''}" aria-pressed="${a.values[i.key]===o.id}">${escape(o.name)}</button>`).join('')}</div><small>${escape(i.options.find(o=>o.id===a.values[i.key])?.desc||i.desc)}</small></div>`;
    const [min,max]=C.bounds(state,i),target=a.values[i.key],cur=a.current[i.key],moving=Math.abs(cur-target)>i.step/2;
    return `<div class="instrument"><div class="instrument-head"><label for="ins-${id}-${i.key}">${escape(i.name)}</label>${bound}<b id="ins-value-${id}-${i.key}">${escape(C.display(i,target))}</b></div><input id="ins-${id}-${i.key}" type="range" min="${min}" max="${max}" step="${i.step}" value="${target}" data-instrument-range="${id}" data-key="${i.key}" style="--fill:${(target-min)/Math.max(.001,max-min)*100}%"><div class="instrument-scale"><span>${escape(C.display(i,min))}</span>${moving?`<span class="instrument-current">现行 ${escape(C.display(i,Math.round(cur/i.step)*i.step))}</span>`:''}<span>${escape(C.display(i,max))}</span></div><small>${escape(i.desc)}</small></div>`;
  }
  function charterDeskHTML(){
    const C=window.CivilCharters;if(!C)return '';
    const ids=Object.keys(C.initialize(state).active);
    if(!ids.length && !pageAvailable('policy'))return '';
    if(!ids.length)return `<section class="charter-desk empty"><p class="section-label">施政参数</p><p class="empty-note">尚未颁行国策。先在“国策”中确定方针，例如进口关税安排或公共粮食储备，再回到这里设定税率、储备与期限。</p><button class="primary-button wide" data-government="policy">${icon('policy')}前往国策</button></section>`;
    return `<section class="charter-desk"><p class="section-label">施政参数 · ${ids.length} 项国策</p>${ids.map(id=>{const v=C.view(state,id),a=v.active;return `<article class="charter-dial" id="desk-${id}"><header><div><span class="charter-era">${escape(C.domains.find(d=>d.id===v.domain).name)} · ${escape(v.era)}</span><h3>${escape(v.name)}</h3></div><span class="tag">${a.progress<1?'落实 '+number(a.progress*100)+'%':'已落实'}${(a.funding??1)<.98?' · 经费 '+number(a.funding*100)+'%':''}</span></header><div class="coverage"><i style="width:${a.progress*100}%"></i></div>${v.instruments.map(i=>instrumentHTML(id,i,a)).join('')}<footer><div class="charter-effects">${charterEffectsHTML(a.effects)}</div>${upkeepHTML(a.upkeep)}</footer></article>`;}).join('')}</section>`;
  }
  function customsOutlook(target){
    const changes=CivilStatecraft.tradePreview(state,target);
    if(!changes.length)return '按当前商路与条约，预计对方有效关税不变。';
    return '按当前外交条件，目标生效后对方关税可能调整。'+changes.map(r=>r.name+' '+number(r.before*100,1)+'% → '+number(r.after*100,1)+'%').join('，')+'。';
  }
  function showEstimate(input,text){
    const host=input.closest('.instrument,.tax-card');
    let note=host.querySelector('.policy-note');
    if(!note){
      note=document.createElement('p');
      note.className='policy-note';
      host.append(note);
    }
    note.textContent=text;
  }
  function bindCharterDesk(el){
    const C=window.CivilCharters;if(!C)return;
    el.querySelectorAll('[data-instrument-range]').forEach(input=>{const id=input.dataset.instrumentRange,key=input.dataset.key,inst=C.definitions.find(d=>d.id===id).instruments.find(i=>i.key===key);
      input.oninput=()=>{$(`ins-value-${id}-${key}`).textContent=C.display(inst,+input.value);const d=C.definitions.find(d=>d.id===id),a=state.charters.active[id];
        const target={...a.values,[key]:+input.value};
        const loss=Math.abs(target[key]-a.values[key])/(inst.max-inst.min)*3;
        showEstimate(input,'目标效果 · '+C.effectText(d.effect(target,state))+'。调整即刻消耗信任 '+number(Math.min(state.stability,loss),2)+' 点。'+(inst.bind==='customs'?customsOutlook(target[key]/100):''));
        input.style.setProperty('--fill',`${(input.value-input.min)/Math.max(.001,input.max-input.min)*100}%`);};
      input.onchange=()=>{const scroll=$('detailPanel').scrollTop;actionFeedback(C.setInstrument(state,id,key,+input.value));$('detailPanel').scrollTop=scroll;};});
    el.querySelectorAll('[data-instrument]').forEach(b=>b.onclick=()=>{const scroll=$('detailPanel').scrollTop;actionFeedback(C.setInstrument(state,b.dataset.instrument,b.dataset.key,b.dataset.value));$('detailPanel').scrollTop=scroll;});
  }
  function renderReforms(el) {
    const innovation=E.canIntroduceCurrency?.(state),process=state.reformProcess;
    const activeDefinition=process&&E.reforms.find(d=>d.id===process.id),activeChoice=activeDefinition?.choices.find(c=>c.id===process.choice);
    const remaining=process?Math.max(0,process.years-(state.elapsed-process.started)):Math.max(0,state.reformCooldown-state.elapsed);
    const progress=process?CivilStatecraft.curve(Math.max(0,state.elapsed-process.started)*30/process.years)*100:0;
    const processHTML=process?`<article class="reform-progress-card" id="activeReform"><span class="tag">改革落实 ${number(progress,1)}%</span><h3>${escape(activeDefinition?.name||'制度改革')} · ${escape(activeChoice?.name||'')}</h3><div class="reform-preview-values"><span>剩余 <b>${number(remaining,1)} 年</b></span><span>政治阻力 <b>${number(process.resistance,1)}%</b></span></div><div class="coverage"><i style="width:${progress}%"></i></div></article>`:remaining>0?`<p class="reform-cooldown">组织调整 · ${number(remaining,1)} 年</p>`:'';
    el.innerHTML = panelHeader('制度 · 施政参数') + governmentNav('reform') + charterDeskHTML() + `<p class="section-label">政体与经济制度</p><div class="charter-tags">${E.historicalTags(state).map(t => `<span class="tag">${escape(t)}</span>`).join('')}</div>${processHTML}`+(!hasCurrency()&&innovation?.ok?`<section class="currency-innovation"><h3>${icon('coin')}推行货币</h3><p>以统一计量结算交换，建立税收与公共财政。</p><p class="policy-drawback">${escape(innovation.drawback||'统一计价改变分配方式，传统交换者会抵触。')}</p>${costsHTML(innovation.cost)}${Number.isFinite(innovation.resistance)?`<div class="reform-preview-values"><span>政治阻力 <b>${number(innovation.resistance,1)}%</b></span>${Number.isFinite(innovation.years)?`<span>落实 <b>${number(innovation.years,1)} 年</b></span>`:''}</div>`:''}<button id="introduceCurrency" class="primary-button wide">推行革新${icon('arrow')}</button></section>`:state.currency?.adopted?`<section class="feedback-card"><h3 id="currencyCoverageLabel">货币普及 ${number(E.currencyShare(state)*100,1)}%</h3><div class="coverage"><i id="currencyCoverageBar" style="width:${E.currencyShare(state)*100}%"></i></div><p>货币建筑需普及 90%；军费按普及比例转为货币。</p></section>`:'')+ E.reforms.filter(d=>E.available(state,d).ok).map(d => {
      const current = d.choices.find(c => c.id === state.institutions[d.id]);
      const choices=d.choices.filter(c=>E.available(state,c).ok);
      if(!choices.some(c=>c.id===reformSelections[d.id]))reformSelections[d.id]=current?.id||choices[0]?.id;
      return `<section class="institution"><h3>${escape(d.name)} · ${escape(current?.name)}</h3><select id="reform-${d.id}" data-reform-select="${d.id}" aria-label="${escape(d.name)}">${choices.map(c=>`<option value="${c.id}" ${c.id===reformSelections[d.id]?'selected':''}>${escape(c.name)}</option>`).join('')}</select><div data-reform-preview="${d.id}"></div><button class="subtle-button" data-reform="${d.id}">推行改革 ${icon('arrow')}</button></section>`;
    }).join('');
    if(state.buildings.some(b=>b.type==='council'&&b.status==='complete'))el.insertAdjacentHTML('beforeend',`<section class="feedback-card"><h3>政治行动</h3><div class="social-actions">${CivilStatecraft.actions.filter(a=>a.id!=='exchange').map(a=>`<button data-political="${a.id}" title="${escape(a.drawback)}" ${CivilStatecraft.initialize(state).cooldowns[a.id]>state.elapsed?'disabled':''}>${a.name}${costsHTML(a.cost)}</button>`).join('')}</div></section>`);el.querySelectorAll('[data-political]').forEach(b=>b.onclick=()=>actionFeedback(CivilStatecraft.politicalAction(state,b.dataset.political)));
    el.insertAdjacentHTML('beforeend',urbanPlanningHTML());bindUrbanPlanning(el);
    bindGovernment(el);bindCharterDesk(el);
    if($('introduceCurrency'))$('introduceCurrency').onclick=()=>{const r=E.introduceCurrency(state);if(!r.ok)toast(r.message);changed();renderPanel();};
    const previewReform=id=>{
      const choice=$(`reform-${id}`).value,preview=E.reformPreview?.(state,id,choice),container=el.querySelector(`[data-reform-preview="${id}"]`),button=el.querySelector(`[data-reform="${id}"]`);
      const same=state.institutions[id]===choice;
      container.innerHTML=same?'':preview?`<div class="reform-estimate">${costsHTML(preview.cost)}${Number.isFinite(preview.resistance)?`<div class="reform-preview-values"><span>政治阻力 <b>${number(preview.resistance,1)}%</b></span><span>落实 <b>${number(preview.years,1)} 年</b></span></div>`:''}${preview.drawback?`<p class="policy-drawback">${escape(preview.drawback)}</p>`:''}${!preview.ok&&!process&&preview.message?`<p class="preview-warning">${escape(preview.message)}</p>`:''}</div>`:'';
      button.disabled=same||!!process||remaining>0||!preview?.ok;
    };
    el.querySelectorAll('[data-reform-select]').forEach(input=>{const id=input.dataset.reformSelect;input.onchange=()=>{reformSelections[id]=input.value;previewReform(id);};previewReform(id);});
    el.querySelectorAll('[data-reform]').forEach(b => b.onclick = () => { const id = b.dataset.reform; const result = E.reform(state, id, $(`reform-${id}`).value); if (!result.ok) feedback('改革暂未推进', result.message); changed(); renderPanel(); });
  }
  function metric(label, value, unit = '', change) { return `<div class="metric"><small>${label}</small><b>${value}</b><em>${unit}${change == null ? '' : signed(change) + '/年'}</em></div>`; }
  function chart(key,history=state.statsHistory||[],current) {
    const label=key==='population'?'人口':key==='gdp'?'实际产出 GDP':resourceNames[key]+'库存';
    const data=history.filter(p=>Number.isFinite(p.year)&&Number.isFinite(p[key])).slice(-60);
    if(Number.isFinite(current)){
      if(data.at(-1)?.year===state.year)data.pop();
      data.push({year:state.year,[key]:current});
    }
    const first=data[0],last=data.at(-1);
    if(data.length<2||last.year-first.year<.01)return '<p class="empty-note">'+label+' · 暂无历史变化</p>';
    const values=data.map(p=>p[key]),low=Math.min(...values),high=Math.max(...values);
    const step=key==='population'?Math.max(1,Math.ceil((high-low)/2)):Math.max(.1,Math.ceil((high-low)*5)/10);
    const min=Math.max(0,low===high?low-step:low),max=min+step*2;
    const x=p=>64+244*(p.year-first.year)/(last.year-first.year);
    const y=p=>94-80*(p[key]-min)/(max-min);
    const points=data.map(p=>x(p)+','+y(p)).join(' ');
    const fmt=v=>number(v,key==='population'?0:1);
    const year=v=>number(v, last.year-first.year<2?2:1)+' 年';
    const diff=last[key]-first[key];
    const summary=fmt(first[key])+' → '+fmt(last[key])+' · '+(Math.abs(diff)<.05?'持平':signed(diff,key==='population'?0:1));
    return `<div class="history-plot"><div><strong>${label}</strong><span>${summary}</span></div>
      <svg class="${key==='gdp'?'economy-chart':'report-chart'}" viewBox="0 0 320 122" role="img" aria-label="${label}，${year(first.year)}至${year(last.year)}，${summary}">
      ${[0,1,2].map(i=>`<path d="M64 ${94-i*40}H308" stroke="currentColor" opacity=".25" stroke-dasharray="3 3"/><text x="58" y="${98-i*40}" text-anchor="end">${number(min+i*step,1)}</text>`).join('')}
      <polygon points="64,94 ${points} 308,94" fill="currentColor" opacity=".09"/>
      <polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
      ${data.map((p,i)=>`<circle cx="${x(p)}" cy="${y(p)}" r="${i===0||i===data.length-1?3.5:2}" fill="currentColor"><title>${year(p.year)} · ${fmt(p[key])}</title></circle>`).join('')}
      <text x="64" y="117">${year(first.year)}</text><text x="308" y="117" text-anchor="end">${year(last.year)}</text></svg></div>`;
  }
  function netFlow(s,key) {
    const last=state.storage?.last;
    return (s[key+'Rate']??0)+(last?.gross?.[key]||0)-(last?.used?.[key]||0);
  }
  function policyDigest(el,history){
    const recent=history.filter(h=>h.data?.review||h.data?.turningPoint||h.data?.charter||h.data?.proposalId||h.data?.reform);
    if(!recent.length)return;
    const section=document.createElement('section');
    section.className='policy-digest';
    section.innerHTML='<h3>施政简报</h3>'+recent.slice(0,3).map((h,i)=>
      `<article><time>${number(h.time,1)} 年</time><h4>${escape(h.title)}</h4><p>${escape(h.body)}</p><button data-review="${i}">${icon('arrow')}查看${h.data.group==='hostile'?'势力':h.data.group==='policy'||h.data.charter?'国策':h.data.proposalId?'议案':h.data.reform?'制度':h.data.group==='budget'?'财政':'经济'}</button></article>`).join('');
    el.querySelector('.panel-header').after(section);
    section.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>{
      const d=recent[+b.dataset.review].data;
      if(d.charter){
        const charter=visibleCharters().find(c=>c.id===d.charter);
        if(!charter)return toast('当前无法施行此国策');
        charterFocus=charter.id;
        charterDomain=charter.domain;
        panel='policy';
      }else if(d.proposalId){draft=null;panel='proposals';}
      else panel=d.reform?'reform':['hostile','policy','budget'].includes(d.group)?d.group:'economy';
      if(!pageAvailable(panel)){panel='report';return toast('该事务当前不可用');}
      if(d.nationId)selected={kind:'nation',nationId:d.nationId};
      renderPanel();
      el.scrollTop=0;
      if(d.nationId)el.querySelector('.nation-card.selected')?.scrollIntoView({block:'start'});
      if(d.key)$( (panel==='budget'?'tax-':'economic-')+d.key)?.scrollIntoView({block:'center'});
      if(d.proposalId)Array.from(el.querySelectorAll('[data-edit]')).find(x=>x.dataset.edit===d.proposalId)?.scrollIntoView({block:'center'});
    });
  }
  function renderReport(el) {
    lastReadHistory = state.history[0]?.id;
    const s = E.stats(state);
    const history=state.history.filter(readableEvent);
    el.innerHTML = panelHeader('账册') + `<div class="metrics">${metric('人口 / 住所', `${s.population}<small style="display:inline;font-size:12px"> / ${s.housing}</small>`, '人')}${metric('粮食净收支', signed(netFlow(s,'food')), '/年')}${metric('共同知识', number(s.knowledge, 1), '点')}${metric('公众信任', number(s.stability), '%')}</div>${chart('population',undefined,s.population)}<div class="choice-row"><button data-layer="natural" class="${world.layer === 'natural' ? 'active' : ''}">地貌</button><button data-layer="food" class="${world.layer === 'food' ? 'active' : ''}">肥力</button><button data-layer="people" class="${world.layer === 'people' ? 'active' : ''}">聚落</button></div>${pageAvailable('economy')?'<button id="reportEconomy" class="primary-button wide">经济运行</button>':''}<button id="reportUnrest" class="primary-button wide">社会与地方</button><button id="reportMinerals" class="primary-button wide">矿产与勘探</button><button id="reportProposal" class="primary-button wide">${icon('policy')}拟定议案</button><p class="section-label">沿途记录 · ${history.length}</p>${history.slice(0, 25).map(h => `<article class="history-entry"><time>${date(h.time)}</time><h3>${escape(h.title)}</h3><p>${escape(h.body)}</p></article>`).join('')}`;
    policyDigest(el,history);
    if($('reportEconomy'))$('reportEconomy').onclick=()=>openPanel('economy');$('reportUnrest').onclick=()=>openPanel('unrest');$('reportMinerals').onclick=()=>openPanel('minerals');
    $('reportProposal').onclick=()=>{draft={name:'',clauses:[],regions:['all'],target:'all',executor:'community',condition:'always',duration:0};panel='proposals';renderPanel();};
    el.querySelector('.metrics').insertAdjacentHTML('beforeend',metric('最大聚落',number(E.largestCityPopulation?.(state)??Math.max(...state.settlements.map(s=>s.population))),'人')+metric('聚落数量',state.settlements.length,'处')+metric('知识积累',number(s.knowledgeRate,2),'/年')+metric('知识缩短工期',number((1-E.constructionTimeFactor(s.knowledge))*100,1),'%'));
    el.querySelectorAll('[data-layer]').forEach(b => b.onclick = () => { world.setLayer(b.dataset.layer); renderPanel(); });
  }
  function policyResults(p){
    const f=E.policyFeedbackSummary(state,p);
    const rows=[['粮食产出',f.foodPercent,'%'],['木材产出',f.woodPercent,'%'],['石材产出',f.stonePercent,'%'],['知识能力',f.knowledge,'/年'],['工程效率',f.construction,'%'],['行政能力',f.admin,''],['防御',f.defense,''],['迁入吸引',f.migration,'/年'],['信任目标',f.stability,''],...(hasCurrency()?[['财政能力',f.treasury,'/年']]:[]),['粮食支出',-f.foodUpkeep,'/年']].filter(r=>Math.abs(r[1])>.01);
    return `<details class="policy-results"><summary>实施反馈${icon('arrow')}</summary><div class="effect-values">${rows.map(([name,v,unit])=>`<span>${name}<b>${signed(v)}${unit}</b></span>`).join('')||'<span>效力尚未传开</span>'}</div>${p.spending?`<div class="policy-spending"><p class="section-label">累计投入</p>${costsHTML(p.spending.total)}</div>`:''}<div class="region-coverage">${f.regions.map(r=>`<span>${escape(r.name)} <b>${number(r.coverage)}%</b></span>`).join('')}</div></details>`;
  }
  function renderWarehouse(el){
    const storage=E.storageSummary(state),stats=E.stats(state),war=E.warSummary(state),culture=S.cultureSummary(state);
    const clothPenalty=CivilLogistics.clothTrustPenalty(state);
    el.innerHTML=panelHeader('仓库')+`<div class="metrics">${metric('物资仓库',storage.warehouses,'座')}${metric('简易堆栈',storage.depots,'座')}</div><div class="warehouse-grid">${storage.lines.map(r=>{
      const baseProduction=r.id==='food'?stats.foodProduction:r.id==='wood'?stats.woodProduction:r.id==='stone'?stats.stoneProduction:0;
      const baseUse=r.id==='food'?stats.foodConsumption+stats.policyFoodUpkeep:0;
      const extraUse=r.id==='food'?war.foodCost+(culture.foodUpkeep||0):r.id==='wood'?war.woodCost:0;
      return `<article class="stock-card" data-resource="${r.id}"><header>${icon(r.icon)}<strong>${r.name}</strong><span>${number(r.stock,r.id==='tools'?0:1)} / ${number(r.capacity)}</span></header><div class="coverage"><i style="width:${Math.min(100,r.stock/r.capacity*100)}%"></i></div><div class="stock-flows"><strong>净变化 ${signed(stats[r.id+"Rate"]!=null?netFlow(stats,r.id):r.production-r.consumption+r.trade,2)}/年</strong><span>产出 ${signed(baseProduction+r.production)}/年</span><span>消耗 ${number(baseUse+r.consumption+extraUse,1)}/年</span><span>贸易 ${signed(r.trade)}/年</span>${r.id==='cloth'&&clothPenalty>0?`<span class="warning-text">布匹短缺 · 信任目标 −${number(clothPenalty,1)} 点</span>`:''}${r.lost>0?`<span class="warning-text">累计溢出 ${number(r.lost,1)}</span>`:''}</div></article>`;
    }).join('')}</div><button id="warehouseMinerals" class="primary-button wide">${icon('stone')}矿产与勘探</button><button id="warehouseBuild" class="primary-button wide">${icon('plus')}扩建储备设施</button>`;
    $('warehouseMinerals').onclick=()=>openPanel('minerals');
    $('warehouseBuild').onclick=()=>{panel='build';renderPanel();};
  }
  function renderTrade(el){
    const n=state.neighbors.find(n=>n.id===selected?.nationId);if(!n){panel='hostile';renderHostiles(el);return;}
    const lines=E.storageSummary(state).lines.map(r=>({...r,price:CivilEconomy.price(state,r.id,r.price)})),plan=n.tradePlan;
    el.innerHTML=panelHeader(escape(n.name))+`<form id="tradeForm"><div class="choice-row"><button type="button" id="tradeBack">返回外交</button></div><h3>${CivilLogistics.monetaryTrade(state,n)?'进出口计划':'实物交换计划'}</h3><div class="trade-table"><div class="trade-row trade-heading"><span>货物</span><span>进口 / 年</span><span>出口 / 年</span></div>${lines.map(r=>`<div class="trade-row"><label for="trade-import-${r.id}">${icon(r.icon)}${r.name}${CivilLogistics.monetaryTrade(state,n)?`<small>${number(r.price,1)} / 单位</small>`:''}</label><input id="trade-import-${r.id}" data-trade-import="${r.id}" type="number" min="0" max="10000" step="0.5" value="${plan.imports[r.id]||0}" aria-label="${r.name}进口数量"><input data-trade-export="${r.id}" type="number" min="0" max="10000" step="0.5" value="${plan.exports[r.id]||0}" aria-label="${r.name}出口数量"></div>`).join('')}</div><div id="tradeEstimate" class="feedback-card"></div><button class="primary-button wide" type="submit">${icon('check')}执行计划</button></form>`;
    const read=()=>({imports:Object.fromEntries([...el.querySelectorAll('[data-trade-import]')].map(e=>[e.dataset.tradeImport,+e.value])),exports:Object.fromEntries([...el.querySelectorAll('[data-trade-export]')].map(e=>[e.dataset.tradeExport,+e.value]))});
    const estimate=()=>{const tariffs=E.tradeTariffs(state,n),p=read(),buy=lines.reduce((v,r)=>v+r.price*(p.imports[r.id]||0),0),sell=lines.reduce((v,r)=>v+r.price*(p.exports[r.id]||0),0);
      $('tradeEstimate').innerHTML=CivilLogistics.monetaryTrade(state,n)?`<div class="effect-values"><span>进口货款<b>${number(buy,1)}/年</b></span><span>出口货款<b>${number(sell,1)}/年</b></span><span>对方关税 ${number(tariffs.foreign*100,1)}%<b>−${number(sell*tariffs.foreign,1)}/年</b></span><span>本国进口关税<b>${number(buy*tariffs.domestic,1)}/年</b></span><span>对外净额<b>${signed(sell*(1-tariffs.foreign)-buy)}/年</b></span></div><p>实际数量受储备、仓容、对方支付能力与边境状况限制。</p>`:`<p>按等值实物比例交换；输入与输出都需指定。缺货时同比缩减。</p>`;
    };
    el.querySelectorAll('input').forEach(e=>e.oninput=estimate);estimate();
    $('tradeBack').onclick=()=>{panel='hostile';renderPanel();};
    $('tradeForm').onsubmit=e=>{e.preventDefault();const r=E.configureTrade(state,n.id,read());if(!r.ok){toast(r.message);return;}panel='hostile';actionFeedback(r);};
  }

  function renderResource(el, key) {
    if(key==='treasury'&&!hasCurrency()){renderBudget(el);return;}
    const s = E.stats(state);
    if (key === 'population') {
      el.innerHTML = panelHeader('在此生活的人们', '', '人口与居住') + `<div class="metrics">${metric('村民', number(s.population), '人')}${metric('住房承载', number(s.housing), '人')}${metric('公众信任', number(s.stability), '%')}${metric('聚落', s.settlements, '处')}</div>${chart('population',undefined,s.population)}<button id="populationUnrest" class="primary-button wide">社会与地方</button><p class="section-label">各处炊烟</p>${state.settlements.map(t => `<button class="project-card" data-center="${t.id}"><span class="project-icon">${icon('home')}</span><span class="project-main"><span class="project-name">${escape(t.name)}<small>${number(Math.floor(t.population))} 人</small></span><p>居住承载 ${number(E.regionalHousing(state)[t.id])} · 增长上限 ${number(Math.floor(E.regionalHousing(state)[t.id]*1.05))} 人</p></span></button>`).join('')}`;
      el.querySelector('.metrics').insertAdjacentHTML('beforeend',metric('最大聚落',number(E.largestCityPopulation?.(state)??Math.max(...state.settlements.map(s=>s.population))),'人'));
      $('populationUnrest').onclick=()=>openPanel('unrest');
      const guide=E.migrationGuidance(state);
      el.querySelector('.metrics').insertAdjacentHTML('afterend', `<section class="feedback-card">
        <h3>人口迁徙</h3>
        <label>优先迁入 <select id="migrationTarget">
          <option value="">自然分配</option>
          ${state.settlements.map((city,i)=>`<option value="${i}" ${guide.target===city?'selected':''}>${escape(city.name)}</option>`).join('')}
        </select></label>
        <p>可引导 ${Math.round(guide.rate*100)}% 的新移民，其余按人口比例分配。${guide.rate<.3?'建成移民客舍后可引导 30%。':''}</p>
        ${state.settlements.length<2?'<p>建立第二个聚落后可分流移民。</p>':guide.target&&!guide.room?'<p>目标聚落已住满，暂停引导。</p>':''}
      </section>`);
      el.querySelector('#migrationTarget').onchange=event=>{
        const value=event.target.value;
        state.migrationTarget=value===''?null:state.settlements[Number(value)].id;
        renderPanel();
      };
      el.querySelectorAll('[data-center]').forEach(b => b.onclick = () => { const t = state.settlements.find(s => s.id === b.dataset.center); world.centerOn(t.x, t.y); world.setZoom(1.62); });
      return;
    }
    const rate=netFlow(s,key);
    el.innerHTML = panelHeader(`${resourceNames[key]}账册`, '', '公共储备') + `<div class="metrics">${metric('当前储备', number(s[key]), '单位')}${metric('每年净变化', signed(rate,2), '/年')}</div>${key === 'food' ? `<div class="metrics">${metric('每年生产', number(s.foodProduction, 1))}${metric('每年消耗', number(s.foodConsumption, 1))}</div>` : ''}${chart(key,undefined,s[key])}<button class="primary-button wide" id="resourceWarehouse">${icon('warehouse')}仓库</button><button class="primary-button wide" id="resourceBuild">${icon('build')}建设</button>`;
    $('resourceWarehouse').onclick=()=>{panel='warehouse';renderPanel();};
    $('resourceBuild').onclick = () => { panel = 'build'; selectedProject = key === 'food' ? 'farm' : key === 'wood' ? 'lumber' : 'quarry'; if (!E.available(state, E.buildings.find(d => d.id === selectedProject)).ok) selectedProject = null; renderPanel(); };
  }
  function renderUnrest(el){
    const q=E.unrestSummary(state);
    el.innerHTML=panelHeader('社会与地方')+governmentNav('unrest')+`<div class="metrics">${metric('民众不满',number(q.discontent),'%')}${metric('公共执行',number(q.compliance*100),'%')}${metric('罢工地区',q.regions.filter(r=>r.strike).length)}${metric('内乱地区',q.regions.filter(r=>r.revolt).length)}</div>${q.nobleRefusal?'<div class="social-alert"><strong>贵族拒令</strong><p>征税、征召与政令落实受阻。</p><button id="unrestNobles" class="primary-button wide">贵族事务</button></div>':''}${q.regions.map(r=>`<article class="unrest-card ${r.revolt?'revolt':r.strike?'strike':''}" data-unrest-region="${r.id}"><header><button data-social-center="${r.id}">${escape(r.name)}${icon('compass')}</button><strong>${number(r.discontent)}%</strong></header><span class="tag">${r.revolt?'内乱':r.strike?'罢工与停工':r.discontent>=45?'不满上升':'秩序平稳'}${r.capital?' · 首都':''}</span><div class="coverage"><i style="width:${r.discontent}%"></i></div>${r.reasons?.length?`<p>${r.reasons.map(a=>escape(a.name)).join(' · ')}</p>`:''}<div class="effect-values"><span>生产<b>${number(r.laborFactor*100)}%</b></span><span>执行<b>${number(r.compliance*100)}%</b></span></div>${!r.capital&&r.secessionPressure>0?`<p class="policy-drawback">分离压力 ${number(r.secessionPressure,1)} / 9 年</p>`:''}<div class="social-actions">${r.actions.map(a=>`<button data-unrest-action="${a.id}" data-region="${r.id}" ${r[a.until]>state.elapsed?'disabled':''} title="${escape(a.drawback)}"><span>${escape(a.name)}${r[a.until]>state.elapsed?' · 执行中':''}</span>${costsHTML(a.cost)}</button>`).join('')}</div></article>`).join('')}<details class="economic-theory"><summary>地方安排的代价</summary><p>救济耗用公共储粮；协商需要组织支出；自治十八年内降低地方征税与政令效力 10%。改善食物、住房、就业和税负才能持续缓解不满。</p><p>严重内乱持续九年且不满仍高时，非首都城市可能独立。独立后人口、设施和相应公共储备归新势力。</p></details>`;
    bindGovernment(el);if($('unrestNobles'))$('unrestNobles').onclick=()=>openPanel('nobles');
    el.querySelectorAll('[data-social-center]').forEach(b=>b.onclick=()=>{const r=q.regions.find(r=>r.id===b.dataset.socialCenter);world.centerOn(r.x,r.y);world.setZoom(1.2);});
    el.querySelectorAll('[data-unrest-action]').forEach(b=>b.onclick=()=>actionFeedback(E.unrestAction(state,b.dataset.region,b.dataset.unrestAction)));
  }
  function annexDialog(id){
    const n=state.neighbors.find(n=>n.id===id),q=E.annexOffer(state,id);if(!n||!q.ok)return;
    showDialog(`<div class="dialog-header"><div><p class="eyebrow">外交谈判</p><h2>与${escape(n.name)}合并</h2></div>${closeButton('dialog')}</div><div class="metrics">${metric('经济优势',number(q.economyRatio,2),'倍')}${metric('兵力优势',number(q.militaryRatio,2),'倍')}</div><p>${number(n.population)} 位居民 · ${n.cities.length} 座城市</p>${q.direct?'<p class="treaty-positive">部族可直接归附，接收后仍需地区整合。</p>':''}${q.negotiation?`<p>谈判进行中 · 剩余 ${number(Math.max(0,q.years-(state.elapsed-q.negotiation.started)),1)} 年</p>`:`${q.reasons.length?`<ul class="diplomatic-reasons">${q.reasons.map(t=>`<li>${escape(t)}</li>`).join('')}</ul>`:'<p class="treaty-positive">对方愿意进入兼并谈判</p>'}<p class="section-label">谈判与整合支出</p>${costsHTML(q.cost)}<p class="policy-drawback">${q.direct?'经济优势达到五倍可直接接收，仍需支付整合物资。':'每次整合一座城市，谈判需要八年；需战后认可或长期同化，失败不退还前期支出。'}接收地区需要逐步整合。</p><button id="beginAnnex" class="primary-button wide" ${!q.eligible||Object.entries(q.cost).some(([k,v])=>state.resources[k]<v)?'disabled':''}>${q.direct?'直接吞并部族':'开始兼并谈判'}</button>`}`);
    if($('beginAnnex'))$('beginAnnex').onclick=()=>{const r=E.annex(state,id);if(r.ok)closeDialog();actionFeedback(r);};
  }
  function warGoalDialog(id,defending=false){
    const n=state.neighbors.find(n=>n.id===id);if(!n)return;const w=E.warSummary(state),war=w.wars.find(w=>w.nationId===id);let goal='security',city=n.cities.some(c=>c.id===selected?.cityId)?selected.cityId:n.cities[0].id;
    showDialog(`<div class="dialog-header"><div><p class="eyebrow">${defending?'确定应战目的':'决定战争目的'}</p><h2>${escape(n.name)}</h2></div>${closeButton('dialog')}</div>${defending?`<p>对方目标：${escape(war?.enemyGoalLabel||'边境安全')}</p>`:''}<div class="war-goals">${w.goals.map(g=>`<button data-choose-goal="${g.id}" class="${g.id===goal?'active':''}" aria-pressed="${g.id===goal}"><strong>${g.name}</strong><span>${g.description}</span></button>`).join('')}</div><label id="warCityLabel" class="war-city-label hidden">目标城市<select id="warTargetCity">${n.cities.map(c=>`<option value="${escape(c.id)}" ${c.id===city?'selected':''}>${escape(c.name)} · ${number(c.population)} 人</option>`).join('')}</select></label>${!defending?`<label class="war-city-label">参战规模<select id="warBattleMode"><option value="solo">单挑 · 仅与${escape(n.name)}交战</option><option value="alliance">联盟会战 · 已签盟约的势力加入</option><option value="free">多方混战 · 已知势力依关系择边</option></select></label><p class="territory-note">盟友按人口折算为支援兵力，并按参战比例分担伤亡。</p>`:''}<p class="policy-drawback">战争中断商路并持续消耗粮食、军费与劳力。战场失利也可能迫使本国接受对方目的。</p><button id="confirmWarGoal" class="primary-button wide">${defending?'确定应战目标':'确认宣战'}</button>`);
    $('dialog').querySelectorAll('[data-choose-goal]').forEach(b=>b.onclick=()=>{goal=b.dataset.chooseGoal;$('dialog').querySelectorAll('[data-choose-goal]').forEach(b=>{b.classList.toggle('active',b.dataset.chooseGoal===goal);b.setAttribute('aria-pressed',String(b.dataset.chooseGoal===goal));});$('warCityLabel').classList.toggle('hidden',goal!=='territory');});
    $('confirmWarGoal').onclick=()=>{const input={type:goal,...(goal==='territory'?{cityId:$('warTargetCity').value}:{}),...(!defending?{mode:$('warBattleMode').value}:{})},r=defending?E.setWarGoal(state,id,input):E.declareWar(state,id,input);if(r.ok){closeDialog();panel='war';}actionFeedback(r);};
  }
  function renderMinerals(el){
    const deposits=E.mineralSummary(state),surveys=state.minerals.surveys,anchor=buildAnchor||selected?.x!=null&&selected||state.settlements[0];
    el.innerHTML=panelHeader('矿产与勘探')+`<div class="choice-row"><button id="mineralMap" class="primary-button">${icon('compass')}${world.layer==='minerals'?'关闭矿产图':'矿产地图'}</button><button id="surveyMinerals" class="primary-button">${icon('stone')}勘探</button></div>${surveys.map(q=>`<article class="automation-plan"><strong>勘探进行中</strong><span>${number(Math.max(0,q.duration-(state.elapsed-q.started)),1)} 年后返回</span></article>`).join('')}<div class="mineral-list">${deposits.length?deposits.map(d=>`<article class="mineral-card" style="--mineral:${d.color}"><header><strong>${escape(d.name)}</strong><span>${number(d.remaining)} / ${number(d.reserves)}</span></header><div class="coverage"><i style="width:${d.remaining/d.reserves*100}%"></i></div><p>品位 ${number(d.quality,2)}× · ${escape(world.sample(d.x,d.y).biome)}</p><button data-mineral-center="${escape(d.id)}">${icon('compass')}查看矿区</button></article>`).join(''):'<p class="empty-note">尚未查明矿藏。选择地区后派出勘探队。</p>'}</div>`;
    $('mineralMap').onclick=()=>{const opening=world.layer!=='minerals';world.setLayer(opening?'minerals':'natural');if(opening)world.setZoom(.5);renderPanel();};
    $('surveyMinerals').onclick=()=>{const r=E.surveyMinerals(state,anchor.x,anchor.y);toast(r.message);changed();renderPanel();};
    el.querySelectorAll('[data-mineral-center]').forEach(b=>b.onclick=()=>{const d=deposits.find(d=>d.id===b.dataset.mineralCenter);world.centerOn(d.x,d.y);world.setZoom(1.2);world.setLayer('minerals');closePanel();toast('点击矿区内陆地，搜索对应矿场');});
  }
  function economyChart(q){
    return chart('gdp',q.history,q.realGDP);
  }
  function renderDevelopment(el) {
    CivilDevelopment.render(el, state, {
      icon, escape, number, signed, closeButton, civicName, civicDescription,
      resourceNames, buildingYield, openPanel, renderPanel, world,
      plan(type) {
        buildAnchor = null;
        projectSize = 1;
        openCityPlanning(type);
      }
    });
  }
  function renderEconomy(el){
    const q=E.economySummary(state);if(!q.enabled){el.innerHTML=panelHeader('经济运行')+'<p class="empty-note">城市采用货币后开放国民账户与经济调控。</p>';return;}
    const potential=E.economicCapacity(state),primary=E.isIndustrialized(state)?'gdp':potential.gold.maximum>0?'gold':'food',capacityCard=`<section id="economicCapacity" class="feedback-card"><h3>当前条件下的产能</h3><div class="metrics">${metric('综合技术',number(potential.technology,2),'×')}</div>${[primary,...['food','gold','gdp'].filter(k=>k!==primary&&k!=='gold')].map(k=>{const r=potential[k];return `<div class="capacity-comparison"><strong>${k==='gdp'?'GDP':k==='gold'?'贵金属':'粮食'}</strong><div class="metrics">${metric('当前实现',number(r.current,1),r.unit)}${metric('估算上限',number(r.maximum,1),r.unit)}</div><div class="coverage"><i style="width:${Math.min(100,r.current/Math.max(.01,r.maximum)*100)}%"></i></div></div>`;}).join('')}<p>${escape(potential.basis)}</p></section>`;
    const bank=state.buildings.some(b=>b.type==='bank'&&b.status==='complete'),labels={consumption:'消费 C',investment:'投资 I',government:'公共需求 G',netExports:'净出口 NX'};
    el.innerHTML=panelHeader('经济运行')+`<div class="economy-phase ${q.crisis?'crisis':''}"><strong>${q.crisis?escape(q.crisis.title):q.gap<-.1?'需求偏弱':q.inflation>.06?'通胀压力':'经济平稳'}</strong><span>${q.crisis?'已持续 '+number(state.elapsed-q.crisis.started,1)+' 年':'总需求与供给'}</span></div><div class="metrics">${metric('实际产出 GDP',number(q.realGDP))}${metric('产出缺口',signed(q.outputGap*100),'%')}${metric('失业率',number(q.unemployment*100,1),'%')}${metric('通胀率',signed(q.inflation*100),'%')}${metric('物价指数',number(q.priceIndex*100))}${metric('信心',number(q.confidence),'%')}</div>${capacityCard}<div class="metrics">${metric('衰退压力',number(CivilEconomy.distress(state)*100,1),'%')}${metric('额外货币压力',number((state.monetaryPressure||0)*100,1),'%')}</div>${economyChart(q)}<section class="feedback-card"><h3>总需求 AD = C + I + G + NX</h3><div class="demand-bars">${Object.entries(labels).map(([k,label])=>`<div><span>${label}</span><i style="width:${Math.max(2,Math.abs(q[k])/Math.max(1,q.potentialGDP)*100)}%"></i><b>${number(q[k])}</b></div>`).join('')}</div><p>潜在产出 ${number(q.potentialGDP)} · 需求乘数 ${number(q.multiplier,1)}×</p></section><p class="section-label">经济政策</p>${[['spending','公共支出',0,state.startMode==='governance'?50:30,1,'扩大需求与就业，增加国库支出；供给紧张时会推高物价。'],...(bank?[['interest','利率',state.startMode==='governance'?0:.5,state.startMode==='governance'?30:18,.5,'加息抑制投资与过度信贷，同时增加债务利息。'],['credit','信贷宽松度',0,100,5,'宽松促进投资；长期高杠杆与低利率可能触发信贷危机。']]:[])].map(([id,label,min,max,step,desc])=>`<section class="tax-card"><div class="budget-row"><label for="economic-${id}">${label}<span>${number(q.policy[id]*100,1)}%</span></label><input id="economic-${id}" data-economic-policy="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${q.policy[id]*100}" ${window.CivilCharters?.managed(state,id)?'disabled':''}></div>${window.CivilCharters?.managed(state,id)?`<button class="charter-managed" data-open-desk>由国策「${escape(CivilCharters.managed(state,id).name)}」设定 · 在制度中调整</button>`:''}<p class="policy-drawback">${desc}</p></section>`).join('')}<div class="metrics">${metric('公共支出',number(q.last.spending||0,1),'/年')}${metric('利息实付',number(q.last.interest||0,1),'/年')}${metric('公共债务',number(q.debt))}${metric('债务 / GDP',number(q.debtRatio*100,1),'%')}${metric('信贷 / GDP',number(q.creditRatio*100,1),'%')}${metric('未落实预算',number(q.last.unfunded||0,1),'/年')}</div><div class="choice-row"><button data-debt="borrow">发行公债</button><button data-debt="repay" ${q.debt<=0?'disabled':''}>偿还债务</button></div><button id="economyBudget" class="primary-button wide">财政与税收</button><button id="economyTrade" class="primary-button wide">贸易与供给</button><details class="economic-theory"><summary>经济机制</summary><p>凯恩斯总需求与乘数：消费、投资、公共支出及净出口共同决定需求，税负会削弱消费传导；进口通过净出口减少本国需求。</p><p>产出缺口与就业：需求不足导致闲置产能和失业；扩大需求需要持续财政资源。</p><p>通胀与供给冲击：需求过热推升物价，粮食短缺或战争也会形成低产出、高物价的压力。</p><p>信贷周期与债务：低息和宽松信贷积累杠杆，危机后投资收缩；借债提供资金，也产生持续利息。</p><p>产出与需求采用简化指数；公共需求按比例折算为实际预算支出，不等同于完整货币国民账户。</p></details>`;
    if(q.crisis){
      const criteria=CivilEconomy.recoveryCriteria(state,q,q.crisis.type);
      const progress=q.crisis.recovery||0;
      el.querySelector('.economy-phase').insertAdjacentHTML('afterend',`<section class="feedback-card" id="recoveryTrack">
        <h3>复苏进度 · ${number(progress,2)} / 3 年</h3>
        <div class="coverage"><i style="width:${progress/3*100}%"></i></div>
        ${criteria.map(row=>`<p class="policy-note">${CivilEconomy.meetsCriterion(row)?'已达标':'未达标'} · ${row[0]} ${number(row[1]*100,2)}%　目标 ${escape(row[2])} ${number(row[3]*100,1)}%</p>`).join('')}
        <p>全部达标时积累复苏时间，未达标时逐步回退。</p>
        ${q.crisis.trigger?`<p>危机初期 · ${escape(q.crisis.trigger)}</p>`:''}</section>`);
    }
    const transitions=Object.entries(state.policyTransitions||{});if(transitions.length)el.insertAdjacentHTML('beforeend',`<section class="feedback-card"><h3>政策落实</h3>${transitions.map(([key,p])=>`<p>${({spending:'公共支出',interest:'利率',credit:'信贷'})[key]} · ${number(CivilStatecraft.curve(p.age)*100,1)}% · 目标 ${number(p.to*100,1)}%</p>`).join('')}</section>`);
    el.querySelectorAll('[data-open-desk]').forEach(b=>b.onclick=()=>{panel='reform';renderPanel();});
    el.querySelectorAll('[data-economic-policy]').forEach(input=>{
      const key=input.dataset.economicPolicy,transition=state.policyTransitions?.[key];
      input.value=(transition?.to??q.policy[key])*100;
      const estimate=()=>{
        const target=+input.value/100;
        input.closest('.budget-row').querySelector('label span').textContent=number(target*100,1)+'%';
        const next=CivilEconomy.quote({...state,economy:{...state.economy,policy:{...q.policy,[key]:target}}});
        const cost=key==='spending'?'年度预算 '+signed(next.spendingRate-q.spendingRate,2):
          '投资需求 '+signed(next.investment-q.investment,1)+(key==='interest'?' · 年利息 '+signed(next.interestRate-q.interestRate,2):'');
        showEstimate(input,'现行 '+number(q.policy[key]*100,2)+'% → 目标 '+number(target*100,1)+'%。按当前规模估算，'+cost+'，总需求 '+signed(next.demand-q.demand,1)+'。');
      };
      if(transition)estimate();
      input.oninput=estimate;
      input.onchange=()=>actionFeedback(E.setEconomicPolicy(state,key,+input.value/100));
    });
    if(state.buildings.some(b=>b.type==='mint'&&b.status==='complete')){el.querySelector('#economyBudget').insertAdjacentHTML('beforebegin',`<section class="feedback-card"><h3>金属铸币</h3><div class="choice-row"><select id="mintMetal" aria-label="铸币金属"><option value="copper">铜</option><option value="gold">黄金</option><option value="iron">铁</option></select><input id="mintAmount" type="number" min="1" value="10" aria-label="金属数量"><button id="mintCurrency" class="primary-button">铸造货币</button></div><p class="policy-drawback">扩大货币供应会推高物价；过量发行损害信心。</p></section>`);el.querySelector('#mintCurrency').onclick=()=>{toast(CivilEconomy.mint(state,el.querySelector('#mintMetal').value,+el.querySelector('#mintAmount').value).message);changed();renderPanel();};}
    el.querySelectorAll('[data-debt]').forEach(b=>b.onclick=()=>{toast(E.debtAction(state,b.dataset.debt).message);changed();renderPanel();});
    const taxChanges=Object.entries(state.taxation?.transitions||{});if(taxChanges.length)el.insertAdjacentHTML('beforeend',`<section class="feedback-card"><h3>税制落实</h3>${taxChanges.map(([id,p])=>`<p>${escape(CivilSociety.taxDefinitions?.find?.(t=>t.id===id)?.name||({poll:'人头税',land:'土地税',customs:'关税',domestic:'国内贸易税',vat:'增值税'})[id]||id)} · ${number(CivilStatecraft.curve(p.age)*100,1)}% · 现行 ${number(CivilStatecraft.taxRate(state,id)*100,1)}%</p>`).join('')}</section>`);
    $('economyBudget').onclick=()=>openPanel('budget');$('economyTrade').onclick=()=>openPanel('hostile');
  }
  function renderBudget(el) {
    const unlocked = state.buildings.some(b => b.type === 'council' && b.status === 'complete');
    const s = E.stats(state),currency=hasCurrency();
    const quote=currency?S?.taxQuote(state):null, taxes=currency?(S?.taxOptions(state)||[]):[];
    const factions=S?.cultureSummary(state)||{};
    el.innerHTML = panelHeader(currency?'公共财政':'公共安排')+governmentNav('budget') + (currency?`<div class="metrics">${metric('国库', number(s.treasury))}${metric('每年净收支', signed(s.treasuryRate), '/年')}${metric('税收',number(quote?.total||0,1),'/年')}${metric('税负',number((quote?.burden||0)*100,1),'%')}</div>`:`<div class="metrics">${metric('粮食储备',number(s.food))}${metric('可用劳力',number(state.population*.54),'人')}</div>`)
      +(taxes.length?`<p class="section-label">税制</p>${taxes.map(d=>{const line=quote?.lines.find(l=>l.id===d.id),rate=state.taxation?.rates[d.id]||0,owner=d.id==='customs'&&window.CivilCharters?.managed(state,'customs');return `<section class="tax-card"><div class="budget-row"><label for="tax-${d.id}">${escape(d.name)}<span id="tax-value-${d.id}">${number(rate*100,1)}%</span></label><input id="tax-${d.id}" type="range" min="0" max="${Math.round(d.max*100)}" step="1" value="${rate*100}" data-tax="${d.id}" aria-label="${escape(d.name)}税率" ${owner?'disabled':''}></div>${owner?`<button class="charter-managed" data-government="reform">由国策「${escape(owner.name)}」设定 · 在制度中调整</button>`:''}<div class="tax-base"><span>${escape(d.baseLabel)} ${number(line?.base||0,1)}</span><b>${signed(line?.revenue||0)}/年</b></div><p class="policy-drawback">${escape(d.drawback)}</p></section>`;}).join('')}${factions.nobleInfluence>0||factions.clergyInfluence>0?`<div class="exemption-controls">${factions.nobleInfluence>0?`<button data-exemption="nobles" aria-pressed="${!!state.taxation?.exemptNobles}"><span class="switch ${state.taxation?.exemptNobles?'on':''}"></span>贵族免税</button>`:''}${factions.clergyInfluence>0?`<button data-exemption="clergy" aria-pressed="${!!state.taxation?.exemptClergy}"><span class="switch ${state.taxation?.exemptClergy?'on':''}"></span>教团免税</button>`:''}</div>`:''}`:'')
      +(unlocked?`<p class="section-label">公共分配</p>${[['construction','公共建设'],['welfare','公共生活'],['knowledge','知识传承']].map(([id, label]) => `<div class="budget-row"><label for="budget-${id}">${label}<span>${number(state.budget[id])}%</span></label><input id="budget-${id}" type="range" min="0" max="100" value="${state.budget[id]}" data-budget="${id}"></div>`).join('')}`:'<p class="empty-note">建成议事屋后可安排公共劳动。</p>');
    if(currency&&quote)el.insertAdjacentHTML('beforeend',`<section class="feedback-card tax-feedback"><h3>财政反馈</h3><div class="metrics">${metric('累计实收',number(state.taxation.totalCollected,1))}${metric('粮食生产抑制',number(quote.foodPenalty*100,1),'%')}${metric('贸易抑制',number(quote.tradePenalty*100,1),'%')}${metric('信任目标影响',signed(-quote.stabilityPenalty))}</div>${state.taxation.lastChange?`<p>最近调税：预计税收 ${signed(state.taxation.lastChange.revenueDelta)}/年</p>`:''}</section>`);
    if(pageAvailable('economy')){el.insertAdjacentHTML('afterbegin','<button id="openEconomy" class="primary-button wide">经济运行与调控</button>');$('openEconomy').onclick=()=>openPanel('economy');}
    bindGovernment(el);
    el.querySelectorAll('[data-budget]').forEach(input => input.onchange = () => { E.setBudget(state,input.dataset.budget,+input.value);changed();renderPanel(); });
    el.querySelectorAll('[data-tax]').forEach(input=>{
      const id=input.dataset.tax;
      const estimate=()=>{
        const target=+input.value/100;
        $('tax-value-'+id).textContent=number(target*100,1)+'%';
        const transitions={...state.taxation.transitions};
        delete transitions[id];
        const next=S.taxQuote({...state,taxation:{...state.taxation,transitions,rates:{...state.taxation.rates,[id]:target}}});
        showEstimate(input,'现行 '+number(CivilStatecraft.taxRate(state,id)*100,2)+'% → 目标 '+number(target*100,1)+'%。按当前税基估算，年税收 '+signed(next.total-quote.total,2)+'，信任目标 '+signed(quote.stabilityPenalty-next.stabilityPenalty,2)+' 点。'+(id==='customs'?customsOutlook(target):''));
      };
      if(state.taxation.transitions?.[id])estimate();
      input.oninput=estimate;
      input.onchange=()=>actionFeedback(S.setTax(state,id,+input.value/100));
    });
    el.querySelectorAll('[data-exemption]').forEach(b=>b.onclick=()=>actionFeedback(S.setExemption(state,b.dataset.exemption,!state.taxation[b.dataset.exemption==='nobles'?'exemptNobles':'exemptClergy'])));
  }
  function societyActionCard(action,attribute) {
    return `<article class="society-action"><button class="project-card ${action.active?'selected':''}" ${attribute}="${escape(action.id)}" ${action.disabled||action.active?'disabled':''}><span class="project-main"><span class="project-name">${escape(action.name)}${icon(action.active?'check':'arrow')}</span>${costsHTML(action.cost)}${action.years?`<span class="action-years">${number(action.years,1)} 年</span>`:''}</span></button>${action.drawback?`<p class="policy-drawback">${escape(action.drawback)}</p>`:''}${action.cooldownUntil>state.elapsed?`<span class="action-years">${number(action.cooldownUntil-state.elapsed,1)} 年后可再次安排</span>`:''}</article>`;
  }
  function renderCulture(el) {
    const summary=S?.cultureSummary(state)||{},options=S?.cultureOptions(state)||{actions:[],policies:{}};
    const names={tolerant:'信仰宽容',restrictive:'限制异端',none:'自主传承',religious:'教团资助',civic:'公共文化',plural:'多元信仰',state:'国教',secular:'政教分离'};
    const region=el.querySelector('#cultureRegion')?.value||'all';
    const scope=region==='all'?state.settlements:state.settlements.filter(r=>r.id===region),share=scope.reduce((sum,r)=>sum+r.population,0)/Math.max(1,state.population);
    const transition=state.culture?.transition;
    const transitionHTML=transition?`<article class="reform-progress-card"><span class="tag">文化转型</span><h3>${escape(names[transition.to]||'制度调整')}</h3><div class="reform-preview-values"><span>剩余 <b>${number(Math.max(0,transition.years-(state.elapsed-transition.started)),1)} 年</b></span></div><div class="coverage"><i style="width:${Math.max(0,Math.min(100,transition.progress||0))}%"></i></div></article>`:'';
    const actions=options.actions.map(a=>{const cooldownUntil=a.regionSelectable?Math.max(0,...scope.map(r=>state.culture?.cooldowns?.[`${a.id}:${r.id}`]||0)):0;return {...a,cost:a.regionSelectable?Object.fromEntries(Object.entries(a.cost).map(([key,value])=>[key,Math.ceil(value*share)])):a.cost,cooldownUntil,disabled:a.disabled||cooldownUntil>state.elapsed};});
    const regionCards=state.settlements.map(r=>{const c=state.culture?.regions?.[r.id];if(!c)return '';const f=c.faith||{};return `<button class="culture-region" data-culture-center="${r.id}"><strong>${escape(r.name)}</strong><span>凝聚 ${number(c.cohesion)} · 传统 ${number(c.tradition)}</span><div class="faith-bar" role="img" aria-label="本土信仰 ${number(f.local)}%，教团信仰 ${number(f.organized)}%，世俗文化 ${number(f.secular)}%"><i class="faith-local" style="width:${Math.max(0,f.local||0)}%"></i><i class="faith-organized" style="width:${Math.max(0,f.organized||0)}%"></i><i class="faith-secular" style="width:${Math.max(0,f.secular||0)}%"></i></div><small>${number(f.local)} / ${number(f.organized)} / ${number(f.secular)}%</small></button>`;}).join('');
    el.innerHTML=panelHeader('宗教与文化')+governmentNav('culture')+`<div class="metrics">${metric('社会凝聚',number(summary.cohesion),'%')}${metric('文化传承',number(summary.tradition),'%')}${metric('教团影响',number(summary.clergyInfluence),'%')}${metric('教团支持',number(summary.clergySupport),'%')}</div><div class="culture-policy-tags">${Object.values(options.policies||{}).map(v=>`<span class="tag">${escape(names[v]||v)}</span>`).join('')}</div>${transitionHTML}${Object.values(options.upkeep||{}).some(v=>v>0)?`<div class="cultural-upkeep">每年资助 ${costsHTML(options.upkeep)}${summary.patronagePaused?'<span class="tag">储备不足 · 已暂停</span>':''}</div>`:''}<p class="section-label">地区文化</p><div class="faith-legend"><span class="faith-local">本土</span><span class="faith-organized">教团</span><span class="faith-secular">世俗</span></div>${regionCards}${options.actions.some(a=>a.regionSelectable)?`<label class="form-label" for="cultureRegion">实施地区</label><select class="government-select" id="cultureRegion"><option value="all">全国</option>${state.settlements.map(r=>`<option value="${r.id}" ${r.id===region?'selected':''}>${escape(r.name)}</option>`).join('')}</select>`:''}<p class="section-label">文化事务</p>${actions.map(a=>societyActionCard(a,'data-culture-action')).join('')}`;
    bindGovernment(el);
    el.querySelectorAll('[data-culture-action]').forEach(b=>b.onclick=()=>{const action=options.actions.find(a=>a.id===b.dataset.cultureAction);actionFeedback(S.cultureAction(state,action.id,action.regionSelectable?($('cultureRegion')?.value||'all'):'all'));});
    el.querySelectorAll('[data-culture-center]').forEach(b=>b.onclick=()=>{const r=state.settlements.find(r=>r.id===b.dataset.cultureCenter);world.centerOn(r.x,r.y);world.setZoom(1.2);});
    if($('cultureRegion'))$('cultureRegion').onchange=renderPanel;
  }
  function renderNobles(el) {
    const summary=S?.cultureSummary(state)||{},actions=S?.nobleOptions(state)||[],nobles=state.nobles||{};
    el.innerHTML=panelHeader('贵族领地')+governmentNav('nobles')+(state.unrest?.noble.refusing?'<div class="social-alert"><strong>拒绝执行政府命令</strong><p>贵族拒绝征召，部分税收和地方执行受阻。</p></div>':'')+(actions.length?`<div class="metrics">${metric('政治影响',number(summary.nobleInfluence),'%')}${metric('贵族支持',number(summary.nobleSupport),'%')}${metric('土地份额',number((nobles.landShare||0)*100),'%')}${metric('地位',nobles.privilege==='limited'?'受限':'领地特权')}</div>${nobles.reform?`<article class="reform-progress-card"><span class="tag">领地改革</span><div class="reform-preview-values"><span>剩余 <b>${number(Math.max(0,nobles.reform.years-(state.elapsed-nobles.reform.started)),1)} 年</b></span></div><div class="coverage"><i style="width:${Math.max(0,Math.min(100,nobles.reform.progress||0))}%"></i></div></article>`:''}${actions.map(a=>societyActionCard(a,'data-noble-action')).join('')}`:'<p class="empty-note">尚未形成贵族阶层。</p>');
    bindGovernment(el);
    el.querySelectorAll('[data-noble-action]').forEach(b=>b.onclick=()=>actionFeedback(S.nobleAction(state,b.dataset.nobleAction)));
  }
  function renderSelection(el) {
    if (selected?.kind === 'building') {
      const b = state.buildings.find(b => b.id === selected.buildingId);
      if (!b) return closePanel();
      const d = E.buildings.find(d => d.id === b.type);
      const status = { complete: '已投入使用', building: '正在建设', failed: '工程已中止', demolishing:'正在拆除' }[b.status];
      el.dataset.buildingStatus = b.status;
      const mineral=CivilMinerals.depositFor(state,b);
      const effectsHTML=d?buildingEffects({...d,housing:b.housingOverride!=null?b.housingOverride/(b.size||1):d.housing,foodRate:(d.foodRate||0)*(b.outputMultiplier||1)},b.size||1):'';
      el.innerHTML = panelHeader(escape(d?.name || '村落火塘')) + `<span class="tag">${status}</span>${b.status === 'building' ? `<div class="metrics">${metric('施工进度', number(b.progress), '%')}${metric('规模', b.size)}</div><div class="coverage"><i style="width:${b.progress}%"></i></div>` : `<div class="metrics">${effectsHTML||metric('规模',b.size||1)}${metric('所属聚落', escape(state.settlements.find(s => s.id === b.settlementId)?.name || state.name))}</div>`}${b.type==='lumber'?`<div class="metrics">${metric('周边剩余林木',number(E.forestRemaining(state,b.x,b.y)))}${metric('已采伐树木',state.forest.cut)}</div>`:''}${b.cost ? `<p class="section-label">已投入资源</p>${costsHTML(b.cost)}` : ''}<button id="buildingProposal" class="primary-button wide">${icon('policy')}拟定议案</button>`;
      if(b.status==='complete'&&E.wallProtection[b.type])el.insertAdjacentHTML('beforeend',
        `<div class="metrics">${metric('剩余保护',b.protectionLeft??E.wallProtection[b.type],'次')}</div>`);
      const garrison=state.startMode!=='governance'&&CivilWarfare.garrisonStatus(state,b);
      if(garrison){
        el.insertAdjacentHTML('beforeend',`<section class="feedback-card"><h3>建筑驻军</h3>
          <p>驻军 ${garrison.count} / ${garrison.capacity} 人 · 可调配 ${garrison.free} 人</p>
          <p>驻军参与本地防御，并从出征兵力中扣除。</p>
          <form id="garrisonForm"><label class="form-label" for="garrisonCount">驻军人数</label>
          <input class="government-select" id="garrisonCount" type="number" min="0" max="${garrison.maximum}" step="1" required value="${garrison.count}">
          <button class="primary-button wide" type="submit">更新驻军</button></form></section>`);
        $('garrisonForm').onsubmit=event=>{
          event.preventDefault();
          actionFeedback(CivilWarfare.setGarrison(state,b.id,$('garrisonCount').valueAsNumber));
          $('garrisonCount')?.focus();
        };
      }
      if(E.craftProducts[b.type])el.insertAdjacentHTML('beforeend',`<p class="craft-products">工艺产物 · ${E.craftProducts[b.type].map(escape).join(' · ')}</p>`);
      if(b.status==='demolishing')el.insertAdjacentHTML('beforeend',`<div class="metrics">${metric('拆除进度',number(b.demolition.progress),'%')}${metric('剩余工期',number(b.demolition.years*(1-b.demolition.progress/100),1),'年')}</div><div class="coverage"><i style="width:${b.demolition.progress}%"></i></div>`);
      else if(b.type!=='fire'){
        const q=E.demolitionPreview(state,b.id);
        el.insertAdjacentHTML('beforeend',`<button id="demolishBuilding" class="primary-button wide danger">拆除建筑</button>`);
        $('demolishBuilding').onclick=()=>{showDialog(`<div class="dialog-header"><h2>拆除${escape(d.name)}</h2>${closeButton('dialog')}</div><div class="metrics">${metric('耗粮',q.food)}${metric('工期',number(q.years,1),'年')}</div><p class="section-label">预计回收</p>${Object.keys(q.refund).length?costsHTML(q.refund):'<p>无可回收材料</p>'}<p class="preview-warning">立即停用，清理完成后释放土地。住房减少可能造成拥挤；回收受仓储空位限制。</p><button id="confirmDemolition" class="primary-button wide danger" ${q.affordable?'':'disabled'}>确认拆除</button>`);$('confirmDemolition').onclick=()=>{const result=E.demolish(state,b.id);if(!result.ok)return feedback('无法拆除',result.message);closeDialog();changed();renderPanel();};};
      }
      if(mineral)el.insertAdjacentHTML('beforeend',`<section class="feedback-card mine-status"><h3>${escape(CivilMinerals.types.find(t=>t.id===mineral.type)?.name)}</h3><p>剩余 ${number(CivilMinerals.remaining(state,mineral))} · 品位 ${number(mineral.quality,2)}×</p></section>`);
      $('buildingProposal').onclick=()=>{draft={name:'',clauses:[],regions:[b.settlementId||'home'],target:'all',executor:'community',condition:'always',duration:0};panel='proposals';renderPanel();};
      return;
    }
    if (!selected) return closePanel();
    const p = world.sample(selected.x, selected.y), explored = world.isExplored(selected.x, selected.y);
    const description = p.water ? (p.biome === '海域' ? '陆地在此伸向海面，远方的海岸仍在雾中。' : p.biome === '湖泊' ? '湖水汇集在低地，湖岸与周围地形共同塑造这片地区。' : '河水穿过这片土地，连接着更远的河岸。') : p.forest ? '树木与林间空地交错，适合为聚落提供木材。' : p.mountain ? '裸露岩层与山脊构成了这处地区。' : '河谷中的开阔土地，等待人们选择它的用途。';
    el.innerHTML = panelHeader(explored ? escape(p.biome) : '雾中的土地', '', explored ? '地区 · 土地' : '尚未探索') + (explored ? `<p class="panel-copy">${description}</p><div class="metrics">${metric('土地肥力', number(p.fertility), '/100')}${metric('林木潜力', number(p.wood), '/100')}${metric('石材潜力', number(p.stone), '/100')}</div>${!p.water ? `<button class="primary-button wide" id="regionBuild">${icon('build')}在这片土地建设</button><button class="primary-button wide" id="regionSettle">${icon('home')}建立新聚落</button>` : ''}` : `<p class="panel-copy">派出探索队，才能逐渐了解这里的山河。探索需要 16 粮食、6 木材，并与已知地区相连。</p><button class="primary-button wide" id="regionExplore">${icon('compass')}向这里探索</button>`);
    if(explored&&!p.water){el.insertAdjacentHTML('beforeend',`<div class="feedback-card"><h3>${escape(p.continent||'地区')} · ${escape(p.biome)}</h3><p>农业产能 ×${number(p.foodFactor||1,2)} · 建设成本 ×${number(p.buildCost||1,2)}</p><button id="landMinerals" class="primary-button wide">矿产与勘探</button></div>`);$('landMinerals').onclick=()=>openPanel('minerals');}
    if ($('regionBuild')) $('regionBuild').onclick = () => { panel = 'build'; selectedProject = null; renderPanel(); };
    if ($('regionSettle')) $('regionSettle').onclick = () => settlementDialog(selected.x,selected.y);
    if(explored&&!p.water){const b=document.createElement('button');b.className='primary-button wide';b.id='regionProposal';b.textContent='拟定议案';b.onclick=()=>{draft={name:'',clauses:[],regions:[nearestRegion(selected.x,selected.y).id],target:'all',executor:'community',condition:'always',duration:0};panel='proposals';renderPanel();};el.appendChild(b);}
    if ($('regionExplore')) $('regionExplore').onclick = () => { const result = E.explore(state, selected.x, selected.y); if (!result.ok) feedback('探索队尚未出发', result.message); else { changed();panel='exploration';renderPanel();toast(`探索队已出发 · ${number(result.duration,1)} 年`); } };
  }
  function buildingEffects(definition,size) {
    return [['housing','居住承载','人'],['foodRate','粮食产能','/年'],['woodRate','木材产能','/年'],['stoneRate','石材产能','/年'],['knowledgeRate','知识产能','/年'],['defense','防御能力',''],['productivity','生产效率',''],['admin','行政能力',''],['stability','公众信任',''],['treasuryRate','公共收入产能','/年'],['foodEfficiency','粮食加工效率','%'],['constructionBonus','建设效率','%']].filter(([key])=>definition[key]&&(key!=='treasuryRate'||hasCurrency())).map(([key,label,unit])=>metric(label,signed(definition[key]*size*(['foodEfficiency','constructionBonus'].includes(key)?100:key==='knowledgeRate'?E.knowledgeGainFactor:1)),unit)).join('');
  }
  function feedback(title, body, kind = 'report') {
    if(state.events.some(e=>e.title===title&&e.body===body))return;
    state.events.push({ id: `ui-${Date.now()}-${Math.random()}`, kind, title, body, time: state.year, data: {} });
    showNextEvent();
  }
  function showNextEvent() {
    if (!inGame || !$('dialogBackdrop').classList.contains('hidden')) return;
    const quiet=e=>e.data?.completion || E.eventPriority(e)!=='major'&&(e.data?.review||e.data?.charter||e.data?.proposalId);
    const briefs=state.events.filter(e=>quiet(e)&&e.data.review);
    if(briefs.length&&!state.events.some(e=>E.eventPriority(e)==='major')){
      const brief=briefs[0];
      toast(briefs.length>1?briefs.length+' 份施政简报已收入报告':brief.title+' · '+brief.body.split('。')[0],5200);
    }
    state.events=state.events.filter(e=>!quiet(e));
    const seated = state.startMode === 'governance' && CivilResidence.isSeated();
    state.events=state.events.filter(e=>readableEvent(e)&&(!seated||E.eventPriority(e)==='major'||e.data?.governanceEmergency));
    const pending=state.governance?.emergency?.active?state.events.filter(e=>e.data?.governanceEmergency):state.events;
    const current=pending.find(e=>E.eventPriority(e)==='major')||pending[0];
    if (!current) { majorEventVisible=false;$('importantEventBackdrop').classList.add('hidden');if(eventPreviousFocus?.isConnected)eventPreviousFocus.focus();eventPreviousFocus=null;activePopup = null; $('eventPopup').classList.add('hidden'); $('onboarding').classList.toggle('hidden', guideDismissed || !!placement || !!panel); return; }
    if (current.id === activePopup) return;
    activePopup = current.id;
    const wasMajor=majorEventVisible;majorEventVisible=E.eventPriority(current)==='major';
    $('importantEventBackdrop').classList.toggle('hidden',!majorEventVisible);
    if(majorEventVisible&&!wasMajor)eventPreviousFocus=document.activeElement;
    if(!majorEventVisible&&wasMajor){if(eventPreviousFocus?.isConnected)eventPreviousFocus.focus();eventPreviousFocus=null;}
    const urgent=state.startMode==='governance'&&(E.eventPriority(current)==='major'||current.kind==='failure'||current.kind==='news');
    if(urgent){const residence=CivilResidence.initialize(state);if(!residence.urgent.some(l=>l.id===current.id))residence.urgent.unshift({id:current.id,title:current.title,body:current.body,time:current.time});residence.urgent.length=Math.min(120,residence.urgent.length);}
    const kinds = { report: '一份简报', news: '河谷消息', success: '建设完成', failure: '不利消息', milestone: '新的足迹' };
    const data = current.data || {};
    const building = data.buildingId && state.buildings.find(b => b.id === data.buildingId);
    const eventView = current.kind !== 'report' ? '' : data.population != null ? `<div class="event-data"><span>${icon('people')}<b>${number(data.population)}</b><small>人口</small></span><span>${icon('food')}<b>${number(Math.floor(data.food))}</b><small>粮食</small></span><span>${icon('report')}<b>${number(data.knowledge, 1)}</b><small>知识</small></span></div>` : data.progress != null ? `<div class="coverage" title="记录时施工进度 ${number(data.progress)}%"><i style="width:${Math.min(100, Math.max(0, data.progress))}%"></i></div>` : '';
    const e = $('eventPopup'); e.className = `event-popup glass ${majorEventVisible?'important':''} ${current.kind === 'failure' ? 'failure' : ''} ${urgent?'urgent-letter':''}`;
    e.setAttribute('role',majorEventVisible?'alertdialog':'status');e.setAttribute('aria-modal',String(majorEventVisible));e.setAttribute('aria-labelledby','eventTitle');
    e.innerHTML = `<div class="event-meta"><span>${urgent?'紧急信件 · 市政秘书处':majorEventVisible?'重要公告':kinds[current.kind] || '新消息'}</span><span>${date(current.time)}</span></div><h3 id="eventTitle">${escape(current.title)}</h3>${data.turningPoint?`<p><strong>起因</strong>　${escape(data.cause)}</p><p><strong>影响</strong>　${escape(data.impact)}</p>`:`<p>${escape(current.body)}</p>`}${eventView}<footer><span>${state.events.length > 1 ? `另有 ${state.events.length - 1} 条消息` : String(current.id).startsWith('ui-') ? '操作反馈' : '已收录到沿途记录'}</span>${data.warDeclaration&&state.startMode!=='governance'?`<button id="eventWar">${state.warfare.wars.find(w=>w.nationId===data.nationId)?.goalChosen?'战事目标':'应战目的'}</button>`:''}${data.turningPoint&&pageAvailable(data.group)?`<button id="eventReview">查看${({policy:'国策',economy:'经济',hostile:'势力'})[data.group]}</button>`:''}${data.unrest?`<button id="eventUnrest">社会事务</button>`:''}${data.economicCrisis?`<button id="eventEconomy">经济调控</button>`:''}${data.resourceAlert?`<button id="eventResources">${icon('warehouse')}账册</button>`:''}${building || Number.isFinite(data.x) ? `<button id="locateEvent" title="在地图中查看发生地" aria-label="在地图中查看发生地">${icon('compass')}</button>` : ''}${data.letterId?'<button id="eventLetter">查看来信</button>':''}${data.governanceEmergency&&CivilGovernanceEmergency.view(state)?'<button id="eventEmergency">处理危机</button>':''}<button id="ackEvent">知道了 ${icon('check')}</button></footer>`;
    if (current.kind === 'milestone' && data.stage) {
      cue('stage');
      if (!reducedMotion.matches) $('eventTitle').animate?.([
        { opacity: .65, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 480, easing: 'ease-out' });
    }
    if($('eventReview'))$('eventReview').onclick=()=>{$('ackEvent').click();closePanel();openPanel(data.group);};
    if($('eventEmergency'))$('eventEmergency').onclick=()=>{$('ackEvent').click();if(panel==='cabinet')renderPanel();else openPanel('cabinet');};
    if($('eventLetter'))$('eventLetter').onclick=()=>{$('ackEvent').click();openPanel('cabinet');};
    $('ackEvent').onclick = () => { state.events=state.events.filter(e=>e.id!==current.id);activePopup=null;showNextEvent();dirty=true; };
    if(majorEventVisible)$('ackEvent').focus();
    if($('eventWar')&&state.startMode==='governance')$('eventWar').remove();
    if($('eventWar'))$('eventWar').onclick=()=>{const war=state.warfare.wars.find(w=>w.nationId===data.nationId);$('ackEvent').click();closePanel();openPanel('war');if(war&&!war.aggressor&&!war.goalChosen)warGoalDialog(data.nationId,true);};
    if($('eventUnrest'))$('eventUnrest').onclick=()=>{$('ackEvent').click();closePanel();openPanel('unrest');};
    if($('eventEconomy'))$('eventEconomy').onclick=()=>{$('ackEvent').click();closePanel();openPanel('economy');};
    if($('eventResources'))$('eventResources').onclick=()=>{const fiscal=data.resources?.some(r=>r.resource==='treasury');$('ackEvent').click();closePanel();openPanel(fiscal?'budget':'warehouse');};
    if ($('locateEvent')) $('locateEvent').onclick = () => {
      world.centerOn(building?.x ?? data.x, building?.y ?? data.y); world.setZoom(building ? 2.2 : .85);
      if (building) { selected = { kind: 'building', buildingId: building.id }; panel = 'selection'; renderPanel(); }
    };
    $('onboarding').classList.add('hidden');
  }
  function toast(message,duration=2600) { clearTimeout(toastTimer); $('toastRegion').textContent = message; $('toastRegion').classList.remove('hidden'); toastTimer = setTimeout(() => $('toastRegion').classList.add('hidden'), duration); }
  function changed() { dirty = true; world.setState(state); updateHUD(); showNextEvent(); }
  const completedTypes = new Map();
  const knownTypes = new Set();
  const onComplete = b => completedTypes.set(b.type,(completedTypes.get(b.type)||0)+1);
  function resetDevelopmentFeedback() {
    completedTypes.clear();
    knownTypes.clear();
    $('completionText').getAnimations().forEach(a=>a.cancel());
    $('completionText').textContent='';
    updateDevelopmentFeedback(true);
  }
  function updateDevelopmentFeedback(initial=false) {
    const unlocked=[];
    for(const d of E.buildings) {
      if(knownTypes.has(d.id) || !(state.inspiration.progress[d.id]>=100) || !E.available(state,d).ok) continue;
      knownTypes.add(d.id);
      if(!initial) unlocked.push(civicName(d));
    }
    if(unlocked.length) toast('已解锁 · '+unlocked.join('、'),3800);
    if(!completedTypes.size) return;
    const names=Array.from(completedTypes,([id,n])=>
      civicName(E.buildings.find(d=>d.id===id))+(n>1?' ×'+n:''));
    const text=$('completionText');
    text.textContent=(names.length>2?names[0]+'等'+names.length+'类建筑':names.join('、'))+'竣工';
    completedTypes.clear();
    text.getAnimations().forEach(a=>a.cancel());
    text.animate([{opacity:0},{opacity:.88,offset:.15},{opacity:.88,offset:.65},{opacity:0}],2400);
  }
  function updateHUD() {
    if (!inGame) return;
    updateDevelopmentFeedback();
    const s = E.stats(state);
    $('hud').querySelectorAll('[data-panel]').forEach(button => {
      const key = button.dataset.panel;
      button.classList.toggle('hidden', !pageAvailable(key) || (key === 'build' && state.startMode === 'governance'));
    });
    if (panel && !pageAvailable(panel)) closePanel();
    updateSettlementFocus();
    $('hud').classList.toggle('currency-era',hasCurrency());
    $('settlementName').textContent = state.name; $('stageLabel').textContent = s.stage;
    for(const key of ['population','food','wood','stone','treasury']){
      const value=$(key+'Value'),people=key==='population';
      value.textContent=number(Math.floor(s[key]));
      let flow=$(key+'Trend');
      if(!flow){
        flow=document.createElement('span');
        flow.id=key+'Trend';
        flow.className='hud-trend';
        value.parentElement.append(flow);
      }
      const rate=netFlow(s,key);
      const compact=v=>Math.abs(v)>=10000?number(v/10000,1)+'万':number(v,1);
      flow.textContent=people?'可住 '+compact(s.housing):(Math.abs(rate)<.005?'0':(rate>0?'+':'−')+(Math.abs(rate)<.1?number(Math.abs(rate),2):compact(Math.abs(rate))))+'/年';
      flow.dataset.direction=people||Math.abs(rate)<.005?'flat':rate>0?'up':'down';
      flow.title=people?'住房承载 '+number(s.housing)+' 人':'净收支 '+signed(rate,2)+'/年';
    }
    document.querySelector('[data-stat="treasury"]').classList.toggle('hidden',!hasCurrency());
    $('yearLabel').textContent = date(state.year);
    const governed = state.startMode === 'governance';
    document.querySelector('.speed-options').classList.toggle('hidden', governed);
    $('seasonLabel').textContent = playing ? `${governed ? 1 : speed}×` : '暂停';
    $('playUse').setAttribute('href', playing ? '#i-pause' : '#i-play');
    const action=playing?'暂停时间':'推进时间';
    $('playButton').setAttribute('aria-label',action);
    $('playButton').title=action+'（空格）';
    document.querySelectorAll('[data-speed]').forEach(b => {
      const active=+b.dataset.speed===speed;
      b.classList.toggle('active',active);
      b.setAttribute('aria-pressed',String(active));
      b.title=b.dataset.speed+' 倍速'+(playing?'':'（当前暂停）');
    });
    $('reportBadge').classList.toggle('hidden', !state.history[0] || state.history[0].id === lastReadHistory);
    if(panel==='reform'){const share=E.currencyShare(state)*100,label=$('currencyCoverageLabel'),bar=$('currencyCoverageBar');if(label)label.textContent='货币普及 '+number(share,1)+'%';if(bar)bar.style.width=share+'%';const reformBar=$('activeReform')?.querySelector('.coverage i');if(reformBar&&state.reformProcess){const p=state.reformProcess,progress=CivilStatecraft.curve(Math.max(0,state.elapsed-p.started)*30/p.years)*100;reformBar.style.width=progress+'%';$('activeReform').querySelector('.tag').textContent='改革落实 '+number(progress,1)+'%';const remaining=$('activeReform').querySelector('.reform-preview-values b');if(remaining)remaining.textContent=number(Math.max(0,p.years-state.elapsed+p.started),1)+' 年';}else if(reformBar){reformBar.style.width='100%';$('activeReform').querySelector('.tag').textContent='改革完成';}}
    if (panel === 'proposals') document.querySelectorAll('[data-policy]').forEach(b => { const p = state.policies[b.dataset.policy]; if (p?.active) { const progress = b.querySelector('.coverage i'); if (progress) progress.style.width = `${p.coverage}%`; const line = b.querySelector('.costs'); if (line) line.textContent = `覆盖 ${number(p.coverage)}% · 正在渐进实施`; } });
    if(panel==='proposals'&&draft)refreshProposalEstimate();
    if (panel === 'selection' && selected?.kind === 'building') {
      const b = state.buildings.find(b => b.id === selected.buildingId);
      if (!b) { closePanel(); }
      else if (b && $('detailPanel').dataset.buildingStatus !== b.status) renderPanel();
      else if(b?.status==='demolishing'){if(performance.now()-lastPanelRefresh>700){lastPanelRefresh=performance.now();renderPanel();}}
      else if (b?.status === 'building') {
        const bar = $('detailPanel').querySelector('.coverage i'), label = $('detailPanel').querySelector('.metric b');
        if (bar) bar.style.width = `${b.progress}%`;
        if (label) label.textContent = number(b.progress);
      }
    }
    if (panel === 'build' && selectedProject && $('placeProject')) {
      const d = E.buildings.find(b => b.id === selectedProject), costs = E.constructionCosts(state,d,projectSize,buildAnchor?.x,buildAnchor?.y);
      const affordable = Object.entries(costs).every(([r, n]) => state.resources[r] >= n);
      $('placeProject').disabled = !affordable;
      $('placeProject').innerHTML = affordable ? `${icon('build')}在地图上选址` : `${icon('build')}资源尚未备齐`;
    }
    if (((panel === 'proposals'&&!draft) || (panel === 'build' && !selectedProject)) && unlockSignature !== [...E.buildings, ...E.policies].map(d => E.available(state, d).ok ? '1' : '0').join('')) {
      const scroll = $('detailPanel').scrollTop; renderPanel(); $('detailPanel').scrollTop = scroll;
    }
  }

  $('newGameButton').onclick = newGameDialog;
  $('continueButton').onclick = () => saves[0] && continueSlot(saves[0].id);
  $('loadGameButton').onclick = saveDialog;
  $('menuButton').onclick = menuDialog;
  document.querySelectorAll('[data-panel]').forEach(b => b.onclick = () => openPanel(b.dataset.panel));
  document.querySelectorAll('[data-stat]').forEach(b => b.onclick = () => openPanel(b.dataset.stat === 'treasury' ? 'budget' : b.dataset.stat));
  function updateSettlementFocus() {
    const chooser = $('settlementFocus'), cities = state.settlements;
    chooser.classList.toggle('hidden', cities.length < 2);
    document.querySelector('[data-level="village"]').classList.toggle('hidden', cities.length > 1);
    const options = cities.map(city => `<option value="${escape(city.id)}">${escape(city.name)}</option>`).join('');
    if (chooser.dataset.options !== options) {
      chooser.innerHTML = '<option value="">聚落</option>' + options;
      chooser.dataset.options = options;
    }
  }
  function focusSettlement(city = state.settlements[0]) {
    world.centerOn(city.x, city.y);
    world.setZoom(1.85);
    const biome = CivilTerrain.sample(city.x, city.y, state.seed, state.geographyVersion || 1).biome;
    $('mapSubtitle').textContent = `${city.name} · ${biome}`;
    closePanel();
  }
  document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => {
    if (b.dataset.level === 'village') focusSettlement();
    else world.setZoom({ world: .27, region: .65 }[b.dataset.level]);
  });
  $('settlementFocus').onchange = event => {
    const city = state.settlements.find(city => city.id === event.target.value);
    event.target.value = '';
    if (city) focusSettlement(city);
  };
  $('zoomOut').onclick = () => world.zoomBy(1 / 1.4);
  $('zoomIn').onclick = () => world.zoomBy(1.4);
  $('homeView').onclick = () => focusSettlement();
  $('playButton').onclick = () => { playing = !playing; updateHUD(); };
  document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { if (state.startMode === 'governance') return; speed = +b.dataset.speed; updateHUD(); if(!playing)toast(`已选 ${speed}× · 时间仍暂停`); });
  $('exploreButton').onclick = () => openPanel('exploration');
  $('cancelPlacement').onclick = leavePlacement;
  $('dismissGuide').onclick = () => { guideDismissed = true; $('onboarding').classList.add('hidden'); };
  $('dialogBackdrop').addEventListener('click', e => { if (e.target === $('dialogBackdrop')) backDialog(); });
  document.addEventListener('keydown', e => {
    if(battlefield)return;
    if(majorEventVisible&&$('dialogBackdrop').classList.contains('hidden')){
      if(e.key==='Escape'){e.preventDefault();$('ackEvent')?.click();return;}
      if(e.key==='Tab'){const f=[...$('eventPopup').querySelectorAll('button')],first=f[0],last=f.at(-1);if(e.shiftKey&&(document.activeElement===first||!$('eventPopup').contains(document.activeElement))){e.preventDefault();last?.focus();}else if(!e.shiftKey&&(document.activeElement===last||!$('eventPopup').contains(document.activeElement))){e.preventDefault();first?.focus();}return;}
      if(!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    }
    if (e.key === 'Escape') {
      if(e.isComposing)return;
      e.preventDefault();
      if(e.repeat)return;
      if(!$('dialogBackdrop').classList.contains('hidden'))backDialog();
      else if(placement?.type==='planning'&&$('planningPan').getAttribute('aria-pressed')==='true')$('planningPan').click();
      else if(placement?.type==='planning'&&placement.anchor)$('planningUndo').click();
      else if(placement)leavePlacement();
      else if(panel&&$('backToBuild')&&!$('detailPanel').classList.contains('hidden'))$('backToBuild').click();
      else if(panel)closePanel();
      return;
    }
    if (!$('dialogBackdrop').classList.contains('hidden') && e.key === 'Tab') {
      const focusable = [...$('dialog').querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')];
      const first = focusable[0], last = focusable.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      return;
    }
    if (!inGame || !$('dialogBackdrop').classList.contains('hidden') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); playing = !playing; updateHUD(); }
    else if (e.key.toLowerCase() === 'b') openPanel('build');
    else if (e.key.toLowerCase() === 'p') openPanel('policy');
    else if (e.key.toLowerCase() === 'r') openPanel('report');
    else if (e.key.toLowerCase() === 'e' && $('residence').classList.contains('hidden')) $('exploreButton').click();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(true); lastFrame = 0; pauseAmbience(); } });
  window.addEventListener('beforeunload', () => persist(true));
  const exitMineralLayer=document.createElement('button');exitMineralLayer.id='exitMineralLayer';exitMineralLayer.className='primary-button hidden';exitMineralLayer.textContent='关闭矿产图';$('mapControls').prepend(exitMineralLayer);exitMineralLayer.onclick=()=>{world.setLayer('natural');exitMineralLayer.classList.add('hidden');if(panel==='minerals')renderPanel();};
  function showEndOfNation(){
    inGame=false;playing=false;dirty=false;majorEventVisible=false;
    pauseAmbience();cancelPlacement();closePanel();CivilResidence.show(false);
    document.body.classList.remove('governance-mode');
    for(const id of ['hud','mapContext','mapControls','timeControls','onboarding','officeButton'])$(id).classList.add('hidden');
    renderStart();$('startScreen').classList.remove('hidden');
    const outcome=state.ended.successor?'领土与剩余居民已并入'+escape(state.ended.successor)+'。':'没有其他国家可以接收领土。';
    showDialog(`<div class="dialog-header"><h2>${escape(state.name)}灭亡</h2></div><p>居民不足建国人口的 5%。${outcome}</p><p>本局已结束，之前的存档仍可读取。</p><button class="primary-button" data-close="dialog">返回首页</button>`);
  }
  function frame(now) {
    if (enteringWorld) {
      if (lastMix !== null) pauseAmbience();
      if (inGame) world.render(now);
      requestAnimationFrame(frame);
      return;
    }
    if(inGame&&!battlefield&&state.warfare&&CivilWarfare.battleStatus(state).active)openBattlefield(CivilWarfare.battleStatus(state).warId);
    exitMineralLayer.classList.toggle('hidden',!inGame||world.layer!=='minerals');
    updateAmbience(now);
    const workStart=performance.now(),frameMs=lastFrame?now-lastFrame:16.7;
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .25) : 0; lastFrame = now;
    if(inGame&&playing&&!battlefield&&lastFrame&&frameMs>0&&frameMs<5000&&!majorEventVisible&&!document.hidden&&$('dialogBackdrop').classList.contains('hidden')&&state.startMode==='governance'){
      dirty=true;
      if(CivilGovernanceEmergency.advance(state,frameMs/1000)){
        if(panel==='cabinet')renderPanel();
        showNextEvent();
        persist(true);
      }
    }
    if (timeRunning()) { E.tick(state, dt * 100 / 3600 * (state.startMode === 'governance' ? governanceSpeed() : speed),{deferForeign:true,onComplete}); dirty = true; }
    if(inGame&&state.ended){showEndOfNation();requestAnimationFrame(frame);return;}
    if(placement?.single&&placement.pending){
      refreshPlanning(placement.pending);
      placement.pending=null;
    }else if(placement?.single&&!placement.dragging&&state.elapsed!==placement.checkedAt&&now-(placement.checkedTime||0)>250){
      placement.checkedTime=now;
      placement.checkedAt=state.elapsed;
      refreshPlanning();
    }
    if(!state?.ended)world.render(now);
    if(inGame&&!document.hidden&&E.updateForeign(state,{now,frameMs,workMs:performance.now()-workStart}))dirty=true;
    if (inGame && now - lastUI > 300) { lastUI = now; updateHUD(); showNextEvent(); }
    if (inGame && playing && panel && (['cabinet','development','report', 'food', 'wood', 'stone', 'population','hostile','automation','exploration','reform','culture','nobles','war','budget','warehouse','economy','minerals','unrest','nationEconomy'].includes(panel)||(panel==='proposals'&&!draft)||panel==='policy') && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName||'') && now - lastPanelRefresh > 1500) {
      lastPanelRefresh = now; const scroll = $('detailPanel').scrollTop; renderPanel(); $('detailPanel').scrollTop = scroll;
    }
    if (inGame && dirty && now - lastSave > 30000) persist(true);
    requestAnimationFrame(frame);
  }
  CivilResidence.mount(()=>state,key=>{panel=key;renderPanel();},()=>{dirty=true;});
  $('officeButton').onclick=()=>{closePanel();CivilResidence.show(true);};
  renderStart(); requestAnimationFrame(frame);
  window.CivilApp = { get state() { return state; }, get world() { return world; }, get playing() { return playing; }, get speed() { return state.startMode === 'governance' ? governanceSpeed() : speed; }, get inGame() { return inGame; }, save: persist, tick(years) { E.tick(state, years,{onComplete}); if(state.ended)return showEndOfNation(); changed(); if (panel) renderPanel(); }, openPanel, closePanel, startNew(seed = 48271, name = '溪岸',mode='village') { startGame(E.create(seed, name,mode)); }, get saves() { return saves.map(s => ({ id: s.id, name: slotTitle(s),mode:s.state.startMode||'village' })); } };
})();
