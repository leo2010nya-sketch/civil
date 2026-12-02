import{connectPage}from './browser-check.mjs';import assert from 'node:assert/strict';
const p=await connectPage({port:9337,url:'file:///Users/shiruixing/Desktop/csp/civil/',timeout:60000});
try{
 await p.send('Network.enable');await p.send('Network.setCacheDisabled',{cacheDisabled:true});await p.send('Page.navigate',{url:'file:///Users/shiruixing/Desktop/csp/civil/index.html?office=517'});await new Promise(r=>setTimeout(r,1100));p.errors.length=0;await p.viewport(1440,1000);
 await p.evaluate(`CivilApp.startNew(48271,'织毯大厅','governance');for(let i=0;i<12&&CivilApp.state.events.length;i++)document.getElementById('ackEvent')?.click();Object.assign(CivilApp.state.governance.residence,{x:57,y:79});CivilResidence.show(true);CivilOfficePixels.draw()`);
 const info=await p.evaluate(`({map:CivilOfficePixels.mapInfo(),snapshot:CivilOfficePixels.mapSnapshot(),hall:!document.getElementById('residence').classList.contains('hidden'),pixels:document.querySelector('.office-pixel-canvas').width})`);assert.ok(info.hall&&info.map.builds>0&&info.snapshot);assert.equal(info.pixels,640);
 assert.equal(await p.evaluate(`(()=>{const before=CivilOfficePixels.mapInfo().builds;CivilOfficePixels.draw();return CivilOfficePixels.mapInfo().builds===before})()`),true);
 await p.evaluate(`CivilApp.state.explored.push({x:350,y:350,radius:320});CivilOfficePixels.draw()`);
 assert.ok(await p.evaluate(`CivilOfficePixels.mapInfo().builds>${info.map.builds}`));assert.notEqual(await p.evaluate('CivilOfficePixels.mapSnapshot()'),info.snapshot);
 const before=await p.evaluate('CivilOfficePixels.mapSnapshot()');await p.evaluate(`CivilApp.state.settlements[0].x+=128;`);await new Promise(r=>setTimeout(r,850));assert.notEqual(await p.evaluate('CivilOfficePixels.mapSnapshot()'),before);
 assert.equal(await p.evaluate(`(()=>{const s=CivilApp.state;for(let slot=0;slot<3;slot++){const v=Array.from({length:6},(_,i)=>CivilOfficePixels.paintingIndex(s,slot,i*45000));if(new Set(v).size!==6)return false;}return true;})()`),true);
 await p.screenshot('artifacts/office-tapestry-live-map.png');
 await p.evaluate(`document.querySelector('[data-station="map"]').click()`);await new Promise(r=>setTimeout(r,4200));assert.equal(await p.evaluate(`document.querySelector('#officeInteraction button')?.textContent.includes('查看地形')`),true);
 await p.evaluate(`document.getElementById('officeUse').click()`);assert.equal(await p.evaluate(`document.getElementById('residence').classList.contains('hidden')`),true);
 await p.evaluate('CivilResidence.show(true)');await p.viewport(390,844);assert.equal(await p.evaluate('document.documentElement.scrollWidth<=innerWidth'),true);await p.screenshot('artifacts/office-tapestry-mobile.png');
 assert.equal(p.errors.length,0,JSON.stringify(p.errors));console.log('Tapestry hall: live map cache and exploration, city refresh, six painting rotations, floor-map interaction and mobile passed.');
}finally{p.close();}
