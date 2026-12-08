(function(root){
'use strict';
/* The hall illustration is the room itself. The canvas on top only animates the
   occupant, candle flames and the depth-sorted furniture fronts in front of them. */
const W=1824,H=1024,PW=912,PH=512,SRC='assets/ui/office-hall.png?v=2';
let host,floor,stage,canvas,c,get,getState,image=null,ready=false,lastFit='';
const governor = new Image();
governor.src = 'assets/ui/office-governor.png?v=2';
const governorRows = { front: 0, right: 1, left: 1, back: 2 };

const chair = new Image();
chair.src = 'assets/ui/office-chair.png';
const chairBox = [1028, 470, 102, 180];
const chairBase = [1034, 614, 92, 36];
const chairDock = [1072, 676];

const stations=[
 {id:'chair',box:chairBox,dock:chairDock,name:'扶椅：坐下或起身'},
 {id:'archive',box:[268,252,300,292],dock:[425,585],name:'书架：重要记录与日记'},
 {id:'map',box:[1330,296,292,128],dock:[1470,590],name:'地图卷架：查看地形'},
 {id:'policy',box:[695,560,335,220],dock:[865,820],name:'书桌：拟写政策'},
 {id:'reports',box:[1328,798,235,198],dock:[1292,952],name:'卷轴：编写报告'},
 {id:'budget',box:[330,798,200,136],dock:[432,962],name:'账簿：财政预算'},
 {id:'tax',box:[1288,440,152,118],dock:[1362,602],name:'钱柜：税务'},
 {id:'mail',box:[1072,336,182,180],dock:[1160,548],name:'信件托盘：执政来信'},
 {id:'economy',box:[985,768,132,120],dock:[1052,914],name:'地球仪：经济运行'}
];
// Collision follows the furniture bases. Click targets cover the visible art.
const furniture = [
 { base:chairBase },
 { base:[268,320,306,226] }, // Bookshelf against the back wall
 { base:[106,416,124,140] }, // Left planter
 { base:[670,298,118,49] }, // Candle stand
 { base:[1074,406,177,79], front:[[1074,365],[1098,339],[1250,332],[1250,432],[1232,485],[1074,485]] },
 { base:[1280,460,151,84], front:[[1280,443],[1431,441],[1420,544],[1280,544]] },
 { base:[1602,528,146,104], front:[[1602,487],[1750,487],[1748,632],[1602,632]] },
 { base:[705,668,289,105], front:[[733,563],[991,563],[997,604],[990,719],[711,719],[705,673]] },
 { base:[1017,855,69,45] }, // Globe
 { base:[1618,722,124,132] }, // Right planter
 { base:[150,850,173,81] }, // Low book cabinet
 { base:[332,821,179,107], front:[[331,780],[350,755],[522,755],[511,857],[332,857]] },
 { base:[1330,861,221,130] }, // Writing table
 { base:[1548,897,124,68] }, // Chest beside the writing table
 { base:[0,928,96,96] },{ base:[1720,928,104,96] }
];
/* Candle flame anchors in illustration pixels. */
const flames=[[702,196],[718,184],[734,196],[1158,168],[1171,158],[1184,168],[1196,158],[1208,168]];

const px=(v,total)=>v/100*total;
function inBox(x,y,[bx,by,bw,bh],pad=0){return x>bx-pad&&x<bx+bw+pad&&y>by-pad&&y<by+bh+pad;}
function canStand(x,y){
 const ax=px(x,W),ay=px(y,H);
 if(ax<68||ax>1756||ay<335||ay>1002)return false;
 return !furniture.some(({base})=>inBox(ax,ay,base,10));
}
function nearby(x,y){const ax=px(x,W),ay=px(y,H);let best=null,distance=58;for(const s of stations){const d=Math.hypot(s.dock[0]-ax,s.dock[1]-ay);if(d<distance){best=s.id;distance=d;}}return best;}
function approach(id){const s=stations.find(s=>s.id===id);return s?{x:s.dock[0]/W*100,y:s.dock[1]/H*100}:null;}
function route(x,y,id){const goal=approach(id);if(!goal)return[];const step=1,key=(a,b)=>a+':'+b,start=[Math.round(x/step),Math.round(y/step)],end=[Math.round(goal.x/step),Math.round(goal.y/step)],queue=[start],parents=new Map([[key(...start),null]]);let found=null;for(let i=0;i<queue.length&&i<6000;i++){const p=queue[i];if(Math.hypot(p[0]-end[0],p[1]-end[1])<1.2){found=p;break;}for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=[p[0]+dx,p[1]+dy],k=key(...n);if(parents.has(k)||!canStand(n[0]*step,n[1]*step))continue;parents.set(k,p);queue.push(n);}}if(!found)return[];const path=[];for(let n=found;n;n=parents.get(key(...n)))path.unshift({x:n[0]*step,y:n[1]*step});return path.slice(1);}

/* Stable painting rotation kept for compatibility with the journal screens. */
function paintingIndex(s,slot,time=performance.now()){const epoch=Math.floor(time/45000);const offset=Math.floor(root.CivilTerrain.hash(slot,17,s?.seed||1)*6),step=root.CivilTerrain.hash(slot,31,s?.seed||1)>.5?1:5;return(offset+epoch*step)%6;}

/* ---- occupant ------------------------------------------------------------ */
function drawPerson(r) {
 const ax=px(r.x,W), ay=px(r.y,H), facing=host.dataset.facing||'front';
 const walking=host.classList.contains('walking');
 const frame=walking?1+Math.floor(Number(host.dataset.walkDistance||0)/12)%8:0;
 c.save();c.translate(ax,ay);
 c.globalAlpha=.28;c.fillStyle='#120806';c.beginPath();c.ellipse(0,-2,26,7,0,0,Math.PI*2);c.fill();c.globalAlpha=1;
 if(governor.complete&&governor.naturalWidth){
  if(facing==='left')c.scale(-1,1);
  c.imageSmoothingEnabled=false;
  c.drawImage(governor,frame*48,governorRows[facing]*72,48,72,-48,-136,96,144);
 }
 c.restore();
}

function drawChair(){
 if(!chair.complete||!chair.naturalWidth)return;
 c.save();
 c.fillStyle='#12080655';
 c.beginPath();c.ellipse(1078,644,48,12,0,0,Math.PI*2);c.fill();
 c.drawImage(chair,...chairBox);
 c.restore();
}

function drawSeatedPerson(){
 if(!governor.complete||!governor.naturalWidth)return;
 c.save();
 c.translate(1081,574);
 c.imageSmoothingEnabled=false;
 // Stagger the knees toward the player along the diagonal of the seat.
 for(const [kneeX,kneeY,width] of [[-25,13,16],[-8,20,20]]){
  c.save();
  c.translate(kneeX,kneeY);
  c.scale(-1,1);
  c.drawImage(governor,16,125,16,15,-width/2,0,width,35);
  c.transform(1,.27,0,1,0,0);
  c.drawImage(governor,17,120,13,7,-12,-13,24,16);
  c.restore();
 }
 // Foreshorten the coat and offset the head toward the turn. Draw the whole
 // head at a uniform scale to keep the eyes and jaw in proportion.
 c.drawImage(governor,0,24,24,25,-40,-46,28,50);
 c.drawImage(governor,24,24,24,25,-12,-46,40,50);
 c.drawImage(governor,0,0,48,24,-55,-94,88,48);
 c.restore();
}

/* ---- candlelight --------------------------------------------------------- */
function drawFlame(x,y,time,seed){
 const flick=.82+.18*Math.sin(time/90+seed)+.06*Math.sin(time/37+seed*3.1);
 const h=(13+((seed*7)%5))*flick,w=5.2;
 const glow=c.createRadialGradient(x,y-h*.4,1,x,y-h*.4,30*flick);
 glow.addColorStop(0,'rgba(255,226,140,.5)');glow.addColorStop(.45,'rgba(250,188,84,.2)');glow.addColorStop(1,'rgba(250,180,70,0)');
 c.fillStyle=glow;c.beginPath();c.arc(x,y-h*.4,30*flick,0,Math.PI*2);c.fill();
 c.fillStyle='rgba(255,168,58,.82)';c.beginPath();
 c.moveTo(x,y+2);c.quadraticCurveTo(x+w,y-h*.55,x+Math.sin(time/160+seed)*1.6,y-h);
 c.quadraticCurveTo(x-w,y-h*.55,x,y+2);c.fill();
 c.fillStyle='rgba(255,244,200,.95)';c.beginPath();
 c.moveTo(x,y+1);c.quadraticCurveTo(x+w*.45,y-h*.5,x,y-h*.68);
 c.quadraticCurveTo(x-w*.45,y-h*.5,x,y+1);c.fill();
}
function drawFlames(time){flames.forEach(([x,y],i)=>drawFlame(x,y,time,i*1.7));}

function drawOccluders(r){
 if(!ready)return;
 const ax=px(r.x,W),ay=px(r.y,H);
 for(const {base:[x,y,w],front} of furniture){
  if(!front||ay>=y||ax+48<=x||ax-48>=x+w||front.every(([, fy])=>fy>=ay+8))continue;
  c.save();
  c.beginPath();
  front.forEach(([fx,fy],i)=>i?c.lineTo(fx,fy):c.moveTo(fx,fy));
  c.closePath();c.clip();
  c.drawImage(image,0,0);
  c.restore();
 }
}

/* ---- rendering ----------------------------------------------------------- */
function draw(){
 if(!c)return;
 fit();
 const r=get?.();if(!r)return;
 const time=performance.now();
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,PW,PH);
 c.setTransform(PW/W,0,0,PH/H,0,0);c.imageSmoothingEnabled=false;
 drawFlames(time);
 const seated=host.classList.contains('seated');
 const chairInFront=!seated&&px(r.y,H)<chairBase[1];
 if(!chairInFront)drawChair();
 if(seated)drawSeatedPerson();else drawPerson(r);
 if(chairInFront)drawChair();
 drawOccluders(r);
}
function fit(){
 if(!stage||!floor)return;
 const style=getComputedStyle(floor);
 const width=floor.clientWidth-parseFloat(style.paddingLeft||0)-parseFloat(style.paddingRight||0);
 const height=floor.clientHeight-parseFloat(style.paddingTop||0)-parseFloat(style.paddingBottom||0);
 const k=Math.max(.05,Math.min(width/W,height/H));
 const key=Math.round(W*k)+'x'+Math.round(H*k);
 if(key===lastFit)return;lastFit=key;
 stage.style.width=Math.round(W*k)+'px';stage.style.height=Math.round(H*k)+'px';
}

function mount(h,read,readState){
 host=h;get=read;getState=readState;floor=h.querySelector('#officeFloor');
 stage=document.createElement('div');stage.className='office-stage';
 canvas=document.createElement('canvas');canvas.width=PW;canvas.height=PH;canvas.className='office-pixel-canvas';canvas.setAttribute('aria-label','执政大厅人物与烛火');
 stage.append(canvas);floor.append(stage);c=canvas.getContext('2d');
 image=new Image();image.onload=()=>{ready=true;draw();};image.src=SRC;
 for(const s of stations){
  let b=floor.querySelector(`[data-station="${s.id}"]`);
  if(!b){b=document.createElement('button');b.className='office-station';b.dataset.station=s.id;}
  const[x,y,w,hh]=s.box;
  b.style.left=(x/W*100)+'%';b.style.top=(y/H*100)+'%';
  b.style.width=Math.max(2.4,w/W*100)+'%';b.style.height=(hh/H*100)+'%';
  b.setAttribute('aria-label',s.name);b.removeAttribute('title');
  stage.append(b);
 }
 fit();
 const observer=new ResizeObserver(fit);observer.observe(floor);window.addEventListener('resize',fit);
 let last=0;
 function loop(t){if(!h.classList.contains('hidden')&&t-last>60){draw();last=t;}requestAnimationFrame(loop);}
 requestAnimationFrame(loop);
}

root.CivilOfficePixels={mount,draw,canStand,nearby,approach,route,paintingIndex,mapInfo:()=>({key:SRC,builds:ready?1:0,updated:ready?1:0}),mapSnapshot:()=>ready&&image?image.src:''};
})(window);
