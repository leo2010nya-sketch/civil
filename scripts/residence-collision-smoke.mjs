import{connectPage}from './browser-check.mjs';import assert from'node:assert/strict';
const p=await connectPage({port:9337,url:'file:///Users/shiruixing/Desktop/csp/civil/index.html',timeout:60000});
try{
 await p.reload();await new Promise(r=>setTimeout(r,800));p.errors.length=0;await p.viewport(1440,1000);await p.send('Page.bringToFront');
 await p.evaluate(`CivilApp.startNew(48271,'碰撞','governance');for(let i=0;i<10&&CivilApp.state.events.length;i++)document.getElementById('ackEvent')?.click();Object.assign(CivilApp.state.governance.residence,{x:50,y:92});CivilResidence.show(true)`);
 await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87,nativeVirtualKeyCode:87});
 await new Promise(r=>setTimeout(r,900));
 await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87,nativeVirtualKeyCode:87});
 const r=await p.evaluate(`({x:CivilApp.state.governance.residence.x,y:CivilApp.state.governance.residence.y,prompt:!document.getElementById('officeInteraction').classList.contains('hidden'),top:getComputedStyle(document.getElementById('officeInteraction')).zIndex})`);
 assert.ok(r.y>74,'walking up stops at the desk, not through it');
 assert.ok(r.prompt);assert.equal(r.top,'1000');
 assert.ok(await p.evaluate(`CivilOfficePixels.canStand(CivilApp.state.governance.residence.x,CivilApp.state.governance.residence.y)`));
 await p.screenshot('artifacts/office-interaction.png');
 await p.evaluate(`document.getElementById('officeUse').click()`);
 assert.ok(await p.evaluate(`!document.getElementById('detailPanel').classList.contains('hidden')&&!document.getElementById('officeInteraction').classList.contains('hidden')`));
 await p.evaluate('CivilApp.closePanel()');
 await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',windowsVirtualKeyCode:65,nativeVirtualKeyCode:65});
 await new Promise(r=>setTimeout(r,1800));
 await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',windowsVirtualKeyCode:65,nativeVirtualKeyCode:65});
 assert.equal(await p.evaluate(`document.getElementById('officeInteraction').classList.contains('hidden')`),true);
 assert.equal(p.errors.length,0,JSON.stringify(p.errors));
 console.log('Furniture collision, persistent top interaction, real action and leave-to-dismiss passed');
}finally{p.close();}
