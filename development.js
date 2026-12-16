(() => {
  'use strict';
  const E = window.CivilEngine;
  const buildings = new Map(E.buildings.map(d => [d.id, d]));
  // Three slots per column. The same columns become rows on narrow screens.
  const branches = [
    ['工艺','workshop',['quarry','workshop',null, 'forge','bronzesmith','bridge', 'toolworks','watermill','machineworks', null,'warehouse','factory']],
    ['农林','granary',['farm','granary','workshop', 'horsefarm','windmill','bridge', 'lumber','estate','watermill', 'storehouse','manor','weaving']],
    ['矿业','quarry',['claypit','quarry','workshop', 'adobe','ironmine','forge', 'coppermine','coalmine','toolworks', 'bronzesmith','goldmine','machineworks']],
    ['城建','council',['claypit','granary','path', 'adobe','council','hut', 'market','manor','estate',
      'stonehouse','belfry','warehouse', 'townhouse','gothicchurch','postoffice', 'castle','brickhouse','apartment']],
    ['商贸','market',['forge','council','market', 'mint','guildhall','warehouse', 'taxoffice','bank','fair', 'inn','exchange','harbor']],
    ['文教','school',['workshop','council','shrine', 'school','temple','guildhall', 'publicschool','library','printing', 'museum','academy','research']],
    ['民生','well',['well','school','council', 'aqueduct','clinic','plaza', 'sewer','apothecary','theater', 'publicschool','hospital','weaving']],
    ['交通','bridge',['workshop','warehouse','path', 'bridge','machineworks','factory', 'harbor','railstation','steamplant', 'tram','power','research']],
    ['经略','seedbank',['farm','lumber','claypit', 'well','workshop','brickkiln', 'seedbank','forestry','granary', 'relief','sawmill','survey']],
    ['博学','scriptorium',['workshop','school','market', 'apprentice','library','scriptorium', 'patent','hostel','observatory', null,'expo',null]],
    ['城防','wall',['granary','quarry','workshop', 'palisade','council','forge', 'manor','wall','barracks', 'horsefarm','castle','watchtower']]
  ];
  const crafts = [
    ['手工工具', ['workshop', 'bronzesmith', 'forge']],
    ['机械制造', ['toolworks', 'machineworks', 'factory']],
    ['日常生活', ['weaving', 'windmill', 'watermill']],
    ['知识传播', ['printing', 'research']]
  ];

  // Drawing directly keeps portraits available when index.html is opened via file://.
  function drawPortrait(canvas, world) {
    const b = {type:CivilBuildingAtlas.artType(canvas.dataset.art), x:0, y:0, size:1, status:'complete'};
    const {left,top,right,bottom} = E.buildingBounds(b);
    canvas.width = 2*(right-left);
    canvas.height = 2*(bottom-top);
    const ctx = canvas.getContext('2d');
    ctx.scale(2,2);
    ctx.translate(-left,-top);
    const land = {region:'temperate',groundRegion:'temperate'};
    if (!CivilAnimatedBuildings.draw(ctx,b,0,false) && !CivilBuildingAtlas.draw(ctx,b,land,'village'))
      world.drawBuildingArt(ctx,b,land,'village',0);
  }

  // The view is local to the open game. A simulation refresh keeps the current branch.
  let currentState, view;
  function render(el, state, ui) {
    const {icon, escape, number, signed, civicName, resourceNames} = ui;
    const {technology, lanes} = E.developmentFrontier(state);
    if (currentState !== state) {
      currentState = state;
      view = {items:false, byStatus:false, branch:0, craft:0, id:lanes[0].target || 'workshop'};
    }
    const {items, branch, craft, id} = view;
    function selectBuilding(target) {
      view.items = false;
      if (!branches[branch][2].includes(target))
        view.branch = branches.findIndex(([, , keys]) => keys.includes(target));
      view.id = target;
    }
    const counts = new Map(), sizes = new Map(), pending = new Set();
    for (const b of state.buildings) {
      if (b.status === 'building') pending.add(b.type);
      if (b.status !== 'complete') continue;
      counts.set(b.type, (counts.get(b.type) || 0) + 1);
      sizes.set(b.type, (sizes.get(b.type) || 0) + (b.size || 1));
    }
    const name = key => escape(civicName(buildings.get(key)));
    const status = key => counts.has(key) ? '已建成' : pending.has(key) ? '建设中'
      : E.available(state, buildings.get(key)).ok ? '可建造' : '未解锁';
    const art = key => `<canvas aria-hidden="true" data-art="${key}"></canvas>`;
    const chip = key => `<button data-jump="${key}">${name(key)} ›</button>`;
    const list = (values, scale=1) => Object.entries(values || {}).map(([k,v]) =>
      `${k === 'treasury' ? '国库' : escape(resourceNames[k] || k)} ${number(v*scale,2)}`).join(' · ');
    const d = buildings.get(id);
    const options = items ? crafts : branches;
    const nav = options.map(([title], i) =>
      `<button data-group="${i}" aria-pressed="${i === (items ? craft : branch)}">${title}</button>`).join('');

    function graph() {
      const keys = branches[branch][2];
      const steps = Math.ceil(keys.length/3);
      const groups = [[],[],[]], nodes = [], links = [], highlighted = [];
      for (const [index,key] of keys.entries()) {
        if (!key) continue;
        const def = buildings.get(key);
        const {active,progress} = E.inspiration(state,def);
        const label = status(key);
        const group = label !== '未解锁' ? 0 : active ? 1 : 2;
        const x = Math.floor(index/3), y = index%3;
        const node = `<button class="tech-node" data-key="${key}" data-state="${active ? '灵感' : label}"
          style="--col:${x+1};--row:${y+1}" aria-pressed="${key===id}">
          ${art(key)}<strong>${name(key)}</strong><span>${active ? '灵感 '+progress+'%' : label}</span>
          ${active ? `<i style="--progress:${progress}%"></i>` : ''}</button>`;
        groups[group].push(node);
        nodes.push(node);
        if (view.byStatus) continue;
        for (const prev of def.requiredBuildings || []) {
          const source = keys.indexOf(prev);
          if (source < 0) continue;
          const sx = Math.floor(source/3), sy = source%3;
          const traced = key === id || prev === id;
          // Show short paths by default. Longer paths use the gutters on selection.
          if (!traced && (x-sx > 1 || Math.abs(y-sy)>1)) continue;
          if (prev === id && def.requiredBuildings.some(other =>
            keys.includes(other) && buildings.get(other).requiredBuildings?.includes(prev))) continue;
          const start = `M${sx+.5} ${sy+.5}`;
          let path, tip;
          if (sx === x && Math.abs(y-sy) === 1) {
            const direction = Math.sign(y-sy);
            path = `${start} V${y+.5}`;
            tip = `translate(${x+.5} ${y+.5-direction*.42}) rotate(${direction*90})`;
          } else {
            const gutter = sy === 2 ? 2 : sy+1;
            path = x-sx === 1 ? `${start} H${x} V${y+.5} H${x+.5}`
              : `${start} V${gutter} H${x} V${y+.5} H${x+.5}`;
            tip = `translate(${x+.1} ${y+.5})`;
          }
          (traced ? highlighted : links).push(`<g class="${traced ? 'traced' : counts.has(prev) ? 'built' : ''}">
            <path d="${path}" vector-effect="non-scaling-stroke"/>
            <path transform="${tip}" d="M0 0l-.052 -.032v.064Z" fill="currentColor" stroke="none"/></g>`);
        }
      }
      const columns = groups.map(nodes => nodes.length > 5 ? '2fr' : '1fr').join(' ');
      const toggle = `<div class="tech-view"><span>${view.byStatus ? '按当前进度分组' : '红色箭头标出所选建筑的前置和后续'}</span>
        <button data-view="route" aria-pressed="${!view.byStatus}">看路线</button>
        <button data-view="status" aria-pressed="${view.byStatus}">看进度</button></div>`;
      if (!view.byStatus) return toggle + `<div class="tech-graph tech-route" style="--steps:${steps}">
        <svg aria-hidden="true" viewBox="0 0 ${steps} 3" preserveAspectRatio="none">${links.join('')}${highlighted.join('')}</svg>
        ${nodes.join('')}</div>`;
      return toggle + `<div class="tech-graph tech-progress" style="--columns:${columns}">${groups.map((nodes,i) =>
        `<section><h4>${['已解锁','积累灵感','未解锁'][i]} <b>${nodes.length}</b></h4>
        <div class="tech-stack">${nodes.join('') || '<div class="tech-empty">暂无</div>'}</div></section>`).join('')}</div>`;
    }

    function inspirationBar() {
      const {progress,next,active,chance,gain} = E.inspiration(state,d);
      const missing = (d.requiredBuildings || []).filter(key => !counts.has(key));
      const message = progress === 100 ? '灵感已满' : active ? `每年有 ${chance}% 的机会增加 ${gain} 点。灵感满格且条件达标后解锁。` :
        !next ? '先建成'+missing.map(name).join('、')+'，知识达标后开始积累。' :
        '知识达到 '+number(d.requiredKnowledge)+' 点后自动积累。';
      return `<div class="tech-inspiration"><strong>灵感</strong><b>${progress}%</b>
        <i role="progressbar" aria-label="灵感" aria-valuenow="${progress}" style="--progress:${progress}%"></i>
        <small>${message}</small></div>`;
    }

    function goods() {
      return `<div class="tech-goods">
        <div><span>生产设施</span><span>工艺物品</span><span>单位基础效果</span></div>
        ${crafts[craft][1].map(key => {
          const def = buildings.get(key);
          const output = def.output ? list(def.output)+' / 年' : (def.foodEfficiency ? '粮食效率 +' + number(def.foodEfficiency*100) + '%' :
            '知识 +' + number(def.knowledgeRate,1)+' / 年');
          return `<button data-key="${key}" aria-pressed="${key === id}">
            <span>${art(key)}<strong>${name(key)}</strong><small>${counts.get(key)||0} 座</small></span>
            <span>${E.craftProducts[key].map(p => `<b>${escape(p)}</b>`).join('')}</span>
            <span>${output}</span></button>`;
        }).join('')}</div>`;
    }

    function requirements() {
      const rows = [];
      function test(label, value, target) {
        if (!target) return;
        const met = value >= target;
        rows.push(`<div class="tech-test" data-met="${met}"><span>${label}</span>
          <b>${met ? '✓ ' : ''}${number(Math.floor(value*10)/10,1)} / ${number(target)}</b>
          <i style="--progress:${Math.min(100,value/target*100)}%"></i></div>`);
      }
      test('全国人口',state.population,d.requiredPopulation);
      test('最大城市人口',E.largestCityPopulation(state),d.requiredCityPopulation);
      test('知识',state.knowledge,d.requiredKnowledge);
      if (d.requiresCurrency || d.cost?.treasury) test('货币普及率 (%)',E.currencyShare(state)*100,90);
      if (d.requiredIndustry) rows.push(`<div>工业化　${E.isIndustrialized(state) ? '✓ 已达成' : chip('factory')}</div>`);
      for (const key of d.requiredBuildings || []) {
        rows.push(`<div class="tech-prereq">${chip(key)}<b>${counts.has(key) ? '✓ 已建成' : status(key)}</b></div>`);
      }
      return rows.join('') || '无前置条件';
    }

    function details() {
      const products = E.craftProducts[id];
      const next = E.buildings.filter(b => b.requiredBuildings?.includes(id));
      const size = sizes.get(id) || 0;
      const locked = !E.available(state,d).ok;
      const expo=id==='expo'?E.expoStatus(state):null;
      const office = state.startMode === 'governance';
      const yieldText = ui.buildingYield(d,1) || escape(ui.civicDescription(d));
      const prerequisite = (d.requiredBuildings || []).find(key => !counts.has(key) && !pending.has(key));
      const action = office ? '调整政策取向' : locked ? '查看可建项目' : '规划建设';
      return `<aside class="tech-detail" aria-label="节点详情">
        <button class="tech-back" data-return="graph">↑ 返回发展路径</button>
        <div class="tech-title">${art(id)}<div><h3>${name(id)}</h3>
          <span>${status(id)}${counts.has(id) ? ' · '+counts.get(id)+' 座' : ''}</span></div></div>
        <div class="tech-notes">
        ${expo?`<h4>${expo.message||'可建造'} · 文明之星${expo.star}</h4>
          <p>${expo.gap?'未探索区域附近（'+expo.gap.x+'，'+expo.gap.y+'）':'全图已探索'} · 实力 ${expo.score}，最强对手 ${expo.rival}</p>
          <p>每人 1 分，每点知识 10 分，每级建成设施 20 分。须独占第一。</p>
          <p>解锁其他全部建筑获得唯一一颗星，开工消耗，落成通关。</p>`:''}
        ${items ? `
          <h4>工艺物品</h4><strong>${products.map(escape).join(' · ')}</strong>
          <h4>现有产能</h4>已建 ${counts.get(id)||0} 座 · 总规模 ${size}
          ${d.output ? `<div>基础年产　${list(d.output,size)}</div>
            <div>每年所需　${list(d.input,size)}</div>
            <p>按总规模估算，实际产量受原料、劳动力和仓容等影响。</p>` :
            `<p>${escape(ui.civicDescription(d))}</p>`}
          <h4>工艺与库存</h4>${d.output ? '产出统一计入'+Object.keys(d.output).map(k=>resourceNames[k]).join('、')+'库存。' : '工艺物品不单独入库。'}
          ${id === 'weaving' ? '布匹供应不足会降低公众信任。' : d.output?.tools ? '工具供应能提高生产效率。' : ''}
        ` : `
          <p>${d.specialty ? `当前 ${E.facilityLevel(state,id)} / 2 级 · ` : ""}${yieldText}${d.knowledgeRate ? ' · 知识 +'+number(d.knowledgeRate,1)+' / 年' : ''}</p>
          ${inspirationBar()}
          <h4>解锁条件</h4>${requirements()}
          ${!E.linearTypes.has(id) ? `<h4>小型建造成本</h4>${list(E.constructionCosts(state,d,1))}` : ''}
          ${products ? `<h4>工艺物品</h4><button data-products="${id}">${products.map(escape).join(' · ')} ›</button>` : ''}
          ${next.length ? `<h4>后续建筑</h4><div class="tech-next">${next.map(n=>chip(n.id)).join('')}</div>` : ''}
        `}</div>
        ${items ? `<button class="tech-action" data-jump="${id}">查看建筑条件 ›</button>` :
          locked && prerequisite && !office ? `<button class="tech-action" data-jump="${prerequisite}">查看前置 · ${name(prerequisite)} ›</button>` :
          `<button class="tech-action" data-action="${office ? 'cabinet' : locked ? 'build' : 'plan'}">${action}</button>`}
      </aside>`;
    }

    const labels = {production:'生产',knowledge:'知识',society:'社会'};
    const targets = lanes.map(l => `<button class="tech-target" data-development-lane="${l.id}"
      ${l.complete ? 'disabled' : `data-jump="${l.target}"`}>
      <span>${labels[l.id]}</span>${l.complete ? '已完成' : escape(l.name)+' ›'}</button>`).join('');
    const html = `<section class="tech-page">
      <header><h2>发展路径</h2><span>${escape(state.stage)}</span>
        <div class="tech-stats">${[['综合技术',number(technology.coefficient,2)+'×'],['生产效率',signed((technology.production-1)*100)+'%'],
          ['战斗效能',signed((technology.combat-1)*100)+'%'],['经济潜能',signed((technology.gdp-1)*100)+'%']]
          .map(([k,v])=>`<span>${k} <b>${v}</b></span>`).join('')}</div>${ui.closeButton()}</header>
      <nav aria-label="发展类型"><button data-mode="tree" aria-pressed="${!items}">${icon('home')}建筑路线</button>
        <button data-mode="items" aria-pressed="${items}">${icon('build')}物品工艺</button>
        <span>${items ? '已掌握 '+technology.crafts.length+' / '+Object.keys(E.craftProducts).length+' 种工艺' :
          '已建成 '+E.buildings.filter(b=>counts.has(b.id)).length+' / '+E.buildings.length+' 类建筑'}</span></nav>
      <div class="tech-layout"><div class="tech-main">
        <div class="tech-groups" role="group" aria-label="发展分支">${nav}</div>
        ${items ? goods() : graph()}
        <footer><strong>近期目标</strong>${targets}</footer>
      </div>${details()}</div>
    </section>`;
    const old = el.querySelector('.tech-page');
    if (old && old.source === html) return;
    const focus = el.contains(document.activeElement) ? document.activeElement : null;
    const scroll = el.scrollTop;
    const graphScroll = old?.querySelector('.tech-graph')?.scrollTop || 0;
    const detailScroll = old?.querySelector('.tech-notes').scrollTop || 0;
    el.innerHTML = html;
    const page = el.querySelector('.tech-page');
    page.dataset.selected = id;
    page.source = html;
    page.querySelectorAll('[data-art]').forEach(canvas => drawPortrait(canvas, ui.world));
    if (old) {
      el.scrollTop = scroll;
      if (!items) page.querySelector('.tech-graph').scrollTop = graphScroll;
      if (old.dataset.selected === id) page.querySelector('.tech-notes').scrollTop = detailScroll;
      if (focus) {
        const attr = focus.getAttributeNames().find(k => k.startsWith('data-'));
        if (attr) page.querySelector(`[${attr}="${focus.getAttribute(attr)}"]`)?.focus({preventScroll:true});
      }
    } else el.scrollTop = 0;
    page.onclick = event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const {mode, group, key, jump, products, action} = button.dataset;
      if (button.dataset.return) {
        el.scrollTop = 0;
        page.querySelector('[data-key][aria-pressed=true]').focus({preventScroll:true});
        return;
      }
      if (action === 'plan') return ui.plan(id);
      if (action || jump === 'currency') return ui.openPanel(action || 'reform');
      if (button.dataset.view) view.byStatus = button.dataset.view === 'status';
      else if (mode || products) {
        const target = products || id;
        view.items = mode === 'items' || !!products;
        if (view.items) {
          const match = crafts.findIndex(([,keys]) => keys.includes(target));
          if (match >= 0) view.craft = match;
          view.id = match >= 0 ? target : crafts[view.craft][1][0];
        } else selectBuilding(target);
      } else if (group != null) {
        if (items) { view.craft = +group; view.id = crafts[group][1][0]; }
        else { view.branch = +group; view.id = branches[group][1]; }
      } else if (key) view.id = key;
      else if (jump) selectBuilding(jump);
      else return;
      ui.renderPanel();
      if (!view.items && view.byStatus && (jump || group != null || mode || button.dataset.view)) {
        const selected = el.querySelector('.tech-node[aria-pressed=true]');
        const graph = el.querySelector('.tech-graph');
        graph.scrollTop += selected.getBoundingClientRect().top - graph.getBoundingClientRect().top - 50;
      }
      if (key && matchMedia('(max-width: 960px)').matches) {
        el.querySelector('.tech-back').focus({preventScroll:true});
        el.querySelector('.tech-detail').scrollIntoView({block:'start'});
      } else if (jump || products || mode || group != null) el.scrollTop = 0;
      if (jump || products) el.querySelector('[data-key][aria-pressed=true]')?.focus({preventScroll:true});
    };
  }
  window.CivilDevelopment = {render};
})();
