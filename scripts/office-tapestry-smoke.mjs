import{connectPage}from './browser-check.mjs';import assert from'node:assert/strict';
const p=await connectPage({port:9337,url:'file:///Users/shiruixing/Desktop/csp/civil/',timeout:60000});
try{
 await p.send('Network.enable');await p.send('Network.setCacheDisabled',{cacheDisabled:true});
 await p.send('Page.navigate',{url:'file:///Users/shiruixing/Desktop/csp/civil/index.html?hall=521'});
 await new Promise(r=>setTimeout(r,1400));p.errors.length=0;await p.viewport(1440,1000);await p.send('Page.bringToFront');
 await p.evaluate(`CivilApp.startNew(48271,'插画大厅','governance');for(let i=0;i<12&&CivilApp.state.events.length;i++)document.getElementById('ackEvent')?.click();Object.assign(CivilApp.state.governance.residence,{x:50,y:88});CivilResidence.show(true);CivilOfficePixels.draw()`);
 const hall=await p.evaluate(`(()=>{const s=document.querySelector('.office-stage'),r=s.getBoundingClientRect();return {bg:getComputedStyle(s).backgroundImage,canvas:[document.querySelector('.office-pixel-canvas').width,document.querySelector('.office-pixel-canvas').height],stations:[...document.querySelectorAll('.office-stage>.office-station')].map(b=>[b.dataset.station,Math.round(b.getBoundingClientRect().width)])}})()`);
 assert.ok(hall.bg.includes('assets/ui/office-hall.png'));
 assert.deepEqual(hall.canvas,[912,512]);
 assert.deepEqual(hall.stations.map(s=>s[0]).sort(),['archive','budget','economy','mail','map','policy','reports','tax']);
 assert.ok(hall.stations.every(([,w])=>w>20));
 assert.equal(await p.evaluate(`CivilOfficePixels.canStand(CivilApp.state.governance.residence.x,CivilApp.state.governance.residence.y)`),true);
 assert.equal(await p.evaluate(`CivilOfficePixels.nearby(47,81)`),'policy');
 await p.screenshot('artifacts/office-tapestry-live-map.png');
 await p.evaluate(`document.querySelector('[data-station="map"]').click()`);
 await new Promise(r=>setTimeout(r,3600));
 assert.equal(await p.evaluate(`document.querySelector('#officeInteraction button')?.textContent.includes('查看地形')`),true);
 await p.evaluate(`document.getElementById('officeUse').click()`);
 assert.equal(await p.evaluate(`document.getElementById('residence').classList.contains('hidden')`),true);
 await p.evaluate('CivilResidence.show(true)');await p.viewport(390,844);
 assert.equal(await p.evaluate('document.documentElement.scrollWidth<=innerWidth'),true);assert.equal(await p.evaluate(`document.querySelector('.office-stage').getBoundingClientRect().width<=innerWidth`),true);
 await p.screenshot('artifacts/office-tapestry-mobile.png');
 assert.equal(p.errors.length,0,JSON.stringify(p.errors));
 console.log('Illustrated hall: background art, animated overlay canvas, eight furniture hotspots, map station and mobile passed');
}finally{p.close();}
