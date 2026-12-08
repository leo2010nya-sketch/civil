(function(root){
'use strict';let host,floor,canvas,c,get;const W=640,H=400;
const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};
const poly=(p,col)=>{c.fillStyle=col;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();};
const items=[['archive',80,119,100,106,'shelf'],['map',467,111,104,68,'map'],['policy',220,243,116,55,'desk'],['reports',472,326,91,48,'scroll'],['budget',105,313,57,38,'ledger'],['tax',563,222,51,44,'chest'],['mail',359,164,63,30,'mail'],['economy',351,334,53,38,'globe']];
function block(x,y,w,h,d,col='#8f7650'){poly([[x,y],[x+w,y],[x+w+9,y-8],[x+9,y-8]],'#b29b6d');rect(x,y,w,h,col);poly([[x+w,y],[x+w+9,y-8],[x+w+9,y+h-8],[x+w,y+h]],'#514b36');rect(x+3,y+3,w-6,2,'#b3a070');rect(x+3,y+h-3,w-6,3,'#524631');etch(x,y,w,h);ornament(x+2,y+4,w-4,h-7);}
function books(x,y,w){for(let i=0;i<w;i+=6){const h=12+(i*7%9);rect(x+i,y-h,4,h,['#6c8a78','#92715a','#a99b6a','#667b81'][i/6%4]);rect(x+i,y-h+3,4,1,'#c1ae78');rect(x+i+.5,y-h+5,.5,h-7,'#d7c59155');rect(x+i,y-3,4,.5,'#d3bc83');rect(x+i+1,y-h+8,2,2,'#c4b17b');}}
function ornament(x,y,w,h){
 c.strokeStyle='#c2ae78';c.lineWidth=.65;c.strokeRect(x+2,y+2,w-4,h-4);c.strokeStyle='#554c37';c.strokeRect(x+4,y+4,w-8,h-8);
 for(const dx of[8,w-8])for(const dy of[8,h-8]){c.strokeStyle='#b9a171';c.beginPath();c.ellipse(x+dx,y+dy,4,2,.6,0,6.3);c.stroke();rect(x+dx-1,y+dy-1,1,1,'#dbca98');}
}
function etch(x,y,w,h){for(let i=0;i<w*1.4;i++){const xx=x+(i*17.31%w),yy=y+(i*7.13%h);rect(xx,yy,.5+(i%3),.5,i%2?'#d1c39822':'#2e3a2b25');}}
function furniture(item){const[id,x,y,w,h,type]=item;poly([[x-3,y+h],[x+w+10,y+h-3],[x+w+26,y+h+10],[x+12,y+h+15]],'#18282155');
if(type==='shelf'){block(x,y,w,h,9,'#65563c');for(let j=0;j<3;j++){rect(x+7,y+7+j*30,w-14,24,'#343c2d');books(x+10,y+30+j*30,w-23);rect(x+5,y+30+j*30,w-10,4,'#a08b58');rect(x+7,y+31+j*30,w-14,.5,'#d4bd85');}rect(x-3,y-7,w+14,7,'#b09b69');for(let k=0;k<10;k++)rect(x+2+k*10,y-5,4,2,'#dcc590');ornament(x+3,y+1,w-6,h-5);return;}
if(type==='map'){block(x,y,w,h,6,'#b7ae7f');rect(x+5,y+5,w-10,h-10,'#c1ba8b');poly([[x+12,y+19],[x+44,y+11],[x+58,y+24],[x+42,y+35],[x+71,y+47],[x+38,y+54],[x+21,y+41]],'#7e936c');for(let i=0;i<6;i++)rect(x+9+i*15,y+7,1,h-16,'#7a8c662e');rect(x+83,y+43,1,15,'#796e49');rect(x+77,y+50,13,1,'#796e49');c.strokeStyle='#677c68';c.lineWidth=.7;c.beginPath();c.moveTo(x+19,y+12);c.bezierCurveTo(x+58,y+20,x+32,y+41,x+71,y+52);c.stroke();for(let k=0;k<12;k++){const xx=x+15+(k*19%68),yy=y+12+(k*13%43);rect(xx,yy,1,1,'#6b6748');rect(xx+2,yy+2,4,.5,'#857e58');}return;}
if(type==='chest'){block(x,y,w,h,8,'#675c40');for(const dx of[7,w-11])rect(x+dx,y,4,h,'#a6955e');rect(x+22,y+13,9,12,'#c0a665');rect(x+25,y+16,3,5,'#39452f');for(let j=0;j<3;j++)for(const dx of[8,w-10])rect(x+dx,y+5+j*12,1,1,'#dfc788');return;}
if(type==='globe'){rect(x+17,y+23,26,7,'#806b42');rect(x+27,y+9,5,15,'#c3ac6c');c.fillStyle='#8ba7a0';c.beginPath();c.arc(x+28,y+2,19,0,Math.PI*2);c.fill();poly([[x+15,y-12],[x+30,y-8],[x+25,y+1],[x+39,y+7],[x+28,y+16],[x+17,y+5]],'#a6ad7e');rect(x+7,y+32,44,4,'#514d34');return;}
// Separate tabletop, fascia and legs create actual overlaps with the player sprite.
rect(x+7,y+h-7,8,28,'#4e4931');rect(x+w-15,y+h-7,8,28,'#4e4931');block(x,y,w,h-12,8,'#806d48');rect(x+7,y+18,w-14,h-35,'#65583b');ornament(x+8,y+18,w-16,Math.max(9,h-34));for(const dx of[10,w-17]){rect(x+dx,y+h-6,1,25,'#b39a65');rect(x+dx-2,y+h+17,7,3,'#a38b57');}
if(type==='scroll'){rect(x+16,y-4,39,h+23,'#d8c799');rect(x+13,y-7,45,5,'#9b895c');for(let i=0;i<7;i++)rect(x+21,y+4+i*6,27-(i%3)*4,1,'#a29873');rect(x+14,y+h+18,44,5,'#b4a16e');}else if(type==='ledger'){rect(x+7,y-6,35,24,'#5d7764');rect(x+11,y-5,2,21,'#c5ad70');rect(x+17,y+1,16,1,'#bdac80');}else if(type==='mail'){for(let i=0;i<4;i++){rect(x+8+i*4,y-3-i*3,27,16,'#d0c49c');rect(x+20+i*4,y+3-i*3,4,4,'#9f6850');}}else{rect(x+12,y-3,40,24,'#d7c99e');for(let i=0;i<4;i++)rect(x+17,y+3+i*4,29,1,'#9f9b76');rect(x+76,y+4,9,8,'#314e48');poly([[x+80,y+6],[x+87,y-17],[x+93,y-21],[x+88,y-3]],'#ddd4b4');} }
function plant(x,y){block(x-8,y,17,18,3,'#9b8661');for(let j=0;j<5;j++){const xx=x+(j-2)*7;poly([[x,y+2],[xx-6,y-15-j%2*9],[xx,y-20-j%2*9],[xx+4,y-12]],j%2?'#789065':'#92a778');}}
function candle(x,y){rect(x-8,y+14,17,4,'#a58b50');rect(x-1,y-3,3,18,'#bca76b');for(const d of[-8,0,8]){rect(x+d,y-10,3,10,'#d4c396');rect(x+d,y-15,3,5,'#efd39a');}rect(x-8,y-2,19,3,'#ad945b');}
function person(r){const x=Math.round(r.x/100*W),y=Math.round(r.y/100*H),v=window.designVariant||0;
const palettes=[['#6b8079','#a5b2a0','#c4a382','#514c43'],['#8b8371','#c0b59a','#b99575','#4b443b'],['#666f7d','#a5aeb5','#d0b190','#5a5145'],['#7a8065','#b4bb96','#ba9474','#51473d'],['#896f66','#bea99b','#c8a885','#5f5144'],['#647f80','#a9c0b6','#b89779','#544a40'],['#737065','#b4ad96','#d2b292','#6b5947'],['#7b7681','#b7adbd','#c3a180','#50463e'],['#8a805e','#c7b993','#c5a586','#665749'],['#627265','#a5b099','#bc9b7b','#4e463f']];
const[coat,light,skin,hair]=palettes[v],slim=v%3===0?1:0,h=42+(v%3)*2;
// Restrained civilian silhouettes; no insignia, weapons, crowns or gendered costume.
for(let yy=-2;yy<=2;yy++)for(let xx=-10;xx<=11;xx++)if(xx*xx/120+yy*yy/7<1)rect(x+xx+3,y+yy,1,1,'#20362955');
rect(x-5,y-12,4,11,'#454b42');rect(x+2,y-12,4,11,'#454b42');rect(x-6,y-2,6,2,'#303b33');rect(x+2,y-2,6,2,'#303b33');
const shoulder=8-slim;poly([[x-shoulder+2,y-h+15],[x+shoulder-2,y-h+15],[x+shoulder,y-13],[x-shoulder,y-13]],coat);
rect(x-shoulder+2,y-h+18,2,h-33,light);rect(x+shoulder-2,y-h+19,1,h-33,'#354a4255');rect(x,y-h+18,1,h-30,light);rect(x-shoulder+1,y-14,shoulder*2-2,1,'#3b494155');
rect(x-shoulder-2,y-h+19,3,15,coat);rect(x+shoulder,y-h+19,3,15,coat);rect(x-shoulder-2,y-h+32,3,4,skin);rect(x+shoulder,y-h+32,3,4,skin);
rect(x-5,y-h+2,10,11,skin);rect(x-6,y-h+4,1,6,skin);rect(x+5,y-h+4,1,6,skin);rect(x-4,y-h+12,8,2,skin);
rect(x-5,y-h,10,4,hair);rect(x-6,y-h+2,2,4,hair);rect(x+4,y-h+2,2,4,hair);rect(x-3,y-h-1,6,1,hair);rect(x-4,y-h+2,3,1,'#c5b79a33');
if(v%2)rect(x-4,y-h+3,6,1,hair);else rect(x+2,y-h+3,2,2,hair);
rect(x-3,y-h+7,1,1,'#4b4a3e');rect(x+2,y-h+7,1,1,'#4b4a3e');rect(x,y-h+9,1,1,'#a58669');rect(x-1,y-h+11,3,1,'#a3856d');
rect(x-2,y-h+14,4,3,light);for(let i=0;i<3;i++)rect(x+2,y-h+21+i*5,1,1,'#bcb292');
}
function richness(){
 // Framed tapestries, sculpted panels, candle shelves and architectural relief.
 for(const [x,w]of[[47,125],[440,145]]){rect(x,19,w,66,'#394a3b');rect(x-3,16,w+6,3,'#c4ae77');rect(x-3,85,w+6,3,'#ac9862');rect(x,19,3,66,'#bca36d');rect(x+w-3,19,3,66,'#8a7d52');
 rect(x+5,24,w-10,56,'#776550');for(let i=0;i<32;i++){const xx=x+8+i*3.3;rect(xx,27,1,48,i%2?'#c0a16a26':'#314a3922');}poly([[x+w*.5,28],[x+w*.68,48],[x+w*.5,73],[x+w*.32,48]],'#a39061');poly([[x+w*.5,34],[x+w*.61,48],[x+w*.5,64],[x+w*.39,48]],'#566b51');ornament(x+5,22,w-10,61);
 }
 for(let x=8;x<640;x+=14){rect(x,7,4,3,'#d3c18c');rect(x+2,11,1,5,'#a89c6b');}
 for(const x of[25,190,423,606]){for(let y=20;y<90;y+=5){rect(x+4,y,1,3,'#c0b98d66');rect(x+9,y,1,3,'#424c3555');}for(let k=-3;k<14;k+=3)rect(x+k,14,2,3,'#d7c493');}
 for(const x of[12,204,430,595]){rect(x,58,22,5,'#a28d5c');candle(x+10,57);}
 // Parquet grain and small inlays remain much finer than structural edges.
 for(let i=0;i<1800;i++){const x=(i*29.783)%640,y=116+(i*13.491)%276;rect(x,y,.5+(i%4)*.5,.5,i%3?'#d4cca326':'#344a3624');}
 for(let y=182;y<332;y+=8)for(let x=152;x<456;x+=12){c.strokeStyle='#c8ac794f';c.lineWidth=.5;c.beginPath();c.moveTo(x,y-2);c.lineTo(x+3,y);c.lineTo(x,y+2);c.lineTo(x-3,y);c.closePath();c.stroke();}
 c.strokeStyle='#c5ad75';c.lineWidth=.7;for(let i=0;i<3;i++){c.beginPath();c.ellipse(293,251,28+i*11,35+i*13,.12,0,6.3);c.stroke();}
 for(let i=0;i<24;i++){const a=i/24*6.28,x=293+Math.cos(a)*44,y=251+Math.sin(a)*61;c.strokeStyle='#bca16c';c.beginPath();c.ellipse(x,y,3,1.5,a,0,6.3);c.stroke();}
 // Smaller cupboards and ceramics furnish the perimeter while leaving circulation routes.
 block(8,119,48,25,5,'#726d4c');books(15,117,27);block(589,126,39,37,5,'#736e4e');candle(608,123);
 for(const[x,y]of[[61,147],[584,189],[214,132]]){rect(x-5,y,11,12,'#9da68c');rect(x-3,y-5,7,6,'#c1bea0');rect(x-4,y+2,9,1,'#607c72');rect(x-3,y+9,7,1,'#5b7364');}
}

const obstacles=()=>items.map(([id,x,y,w,h,t])=>({id,left:x-5,right:x+w+10,top:y+(t==='shelf'?h-24:Math.min(20,h*.4)),bottom:y+h+22})).concat([{left:12,right:65,top:174,bottom:241},{left:572,right:629,top:285,bottom:355},{left:41,right:117,top:345,bottom:384},{left:521,right:618,top:362,bottom:395}]);
function canStand(x,y){const px=x/100*W,py=y/100*H;return px>=32&&px<=608&&py>=122&&py<=389&&!obstacles().some(b=>px>b.left-5&&px<b.right+5&&py>b.top-3&&py<b.bottom+3);}
function nearby(x,y){const px=x/100*W,py=y/100*H;let best=null,distance=27;for(const b of obstacles().filter(b=>b.id)){const d=Math.hypot(Math.max(b.left-px,0,px-b.right),Math.max(b.top-py,0,py-b.bottom));if(d<distance){best=b.id;distance=d;}}return best;}
function approach(id){const b=obstacles().find(b=>b.id===id);return b?{x:(b.left+b.right)/2/W*100,y:(b.bottom+9)/H*100}:null;}
function route(x,y,id){const goal=approach(id);if(!goal)return[];const step=2,key=(a,b)=>a+':'+b,start=[Math.round(x/step),Math.round(y/step)],end=[Math.round(goal.x/step),Math.round(goal.y/step)],queue=[start],parents=new Map([[key(...start),null]]);let found=null;for(let i=0;i<queue.length&&i<5000;i++){const p=queue[i];if(Math.hypot(p[0]-end[0],p[1]-end[1])<1.5){found=p;break;}for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=[p[0]+dx,p[1]+dy],k=key(...n);if(parents.has(k)||!canStand(n[0]*step,n[1]*step))continue;parents.set(k,p);queue.push(n);}}if(!found)return[];const path=[];for(let n=found;n;n=parents.get(key(...n)))path.unshift({x:n[0]*step,y:n[1]*step});return path.slice(1);}
function draw(){if(!c||host.classList.contains('hidden'))return;const r=get();if(!r)return;c.clearRect(0,0,W,H);rect(0,0,W,H,'#38483b');poly([[32,90],[608,90],[640,400],[0,400]],'#8b916b');for(let y=97;y<H;y+=23)for(let x=0;x<W;x+=38){rect(x+(Math.floor(y/23)%2)*19,y,36,21,['#85906c','#8d9671','#939a75'][((x+y)/1|0)%3]);rect(x,y,36,1,'#acb08a33');}
rect(0,0,W,108,'#66755e');for(let y=0;y<100;y+=18)for(let x=0;x<W;x+=40){rect(x+(y%36?20:0),y,38,16,['#697761','#738069','#62745f'][Math.floor(x/40)%3]);}rect(0,100,W,6,'#b8ab7b');rect(0,106,W,7,'#49533c');rect(0,0,W,5,'#bca777');rect(0,5,W,5,'#8a8359');
for(const x of[25,190,423,606]){rect(x,9,12,91,'#899170');rect(x-3,10,18,5,'#b2ab7f');rect(x-3,94,18,6,'#a09a6b');rect(x+2,18,2,73,'#b6b18b55');}
// Tall windows, deep frame and curtain folds.
rect(270,13,104,83,'#3e5149');rect(277,19,90,70,'#96b2a1');poly([[277,65],[301,43],[320,60],[345,40],[367,54],[367,89],[277,89]],'#758c70');rect(319,15,4,77,'#baad79');rect(274,48,95,3,'#baad79');for(const x of[255,372])for(let i=0;i<4;i++)rect(x+i*5,12,5,81,['#79604f','#98765b','#685346','#a0815d'][i]);rect(250,8,148,5,'#c1aa71');
poly([[271,110],[368,110],[450,350],[257,350]],'#eee0a318');
// Thick patterned carpet, with a visibly raised lower edge.
poly([[158,166],[445,166],[503,362],[111,362]],'#4c514033');poly([[155,160],[439,160],[493,351],[115,351]],'#a79567');poly([[160,165],[435,165],[485,344],[122,344]],'#665c4a');poly([[164,169],[431,169],[477,337],[130,337]],'#8b6f53');for(let y=180;y<330;y+=12)for(let x=151;x<455;x+=18){rect(x+(y%24?5:0),y,2,2,'#b9a57488');}poly([[292,196],[343,245],[294,310],[246,251]],'#b5a16c');poly([[292,204],[334,245],[293,301],[255,251]],'#70664d');rect(121,349,372,4,'#4e513b');
// Side dressers, pictures, vases, loose stacks and foreground furnishings fill the room.
block(22,181,42,53,7,'#697057');plant(43,174);block(574,292,43,55,6,'#716c4c');plant(596,287);block(222,109,37,31,5,'#7c7350');candle(242,105);candle(406,90);block(47,352,62,22,5,'#746647');books(53,349,46);block(527,369,81,19,5,'#6d6248');rect(529,365,74,7,'#9c8b60');
richness();
const sprites=items.map(item=>({depth:item[2]+item[4]+(item[5]==='shelf'?8:20),draw:()=>furniture(item)}));sprites.push({depth:r.y/100*H,draw:()=>person(r)});sprites.sort((a,b)=>a.depth-b.depth).forEach(s=>s.draw());
// Foreground balustrade corners occlude the floor, giving the camera a physical position.
block(-3,365,30,35,5,'#7c805d');block(613,365,30,35,5,'#7c805d');rect(0,394,W,6,'#b0a273');
const raster=c.getImageData(0,0,canvas.width,canvas.height);for(let i=0;i<raster.data.length;i+=4){for(let k=0;k<3;k++)raster.data[i+k]=Math.round(raster.data[i+k]/8)*8;raster.data[i+3]=255;}const palettes=[[1,1,1],[1.06,1.02,.94],[.96,1,1.04],[.98,1.04,.96],[1.06,.98,.95],[.94,1.04,1.03],[1.03,1.02,.99],[1.01,.98,1.04],[1.07,1.03,.91],[.96,1.02,.97]],tone=palettes[window.designVariant||0];
for(let i=0;i<raster.data.length;i+=4){for(let k=0;k<3;k++)raster.data[i+k]=Math.round(raster.data[i+k]*tone[k]/12)*12;}c.putImageData(raster,0,0);
}
function mount(h,read){host=h;get=read;floor=h.querySelector('#officeFloor');canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;canvas.className='office-pixel-canvas';canvas.setAttribute('aria-label','像素风市政大厅');floor.prepend(canvas);c=canvas.getContext('2d');c.imageSmoothingEnabled=false;for(const[id,x,y,w,hh]of items){let b=floor.querySelector(`[data-station="${id}"]`);if(!b){b=document.createElement('button');b.className='office-station';b.dataset.station=id;floor.append(b);}b.style.cssText=`left:${(x+w/2)/W*100}%;top:${y/H*100}%;width:${w/W*100}%;height:${hh/H*100}%;`;const names={archive:'书架：重要记录与日记',map:'壁挂地图：查看地形',policy:'书桌：拟写政策',reports:'卷轴：编写报告',budget:'账簿：财政预算',tax:'钱柜：税务',mail:'信件托盘：执政来信',economy:'地球仪：经济运行'};b.setAttribute('aria-label',names[id]);b.removeAttribute('title');}new ResizeObserver(draw).observe(floor);let last=0;function render(t){if(!h.classList.contains('hidden')&&t-last>80){draw();last=t;}requestAnimationFrame(render);}requestAnimationFrame(render);}
root.CivilOfficePixels={mount,draw,canStand,nearby,approach,route};
})(window);
