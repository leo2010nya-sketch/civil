(function(root){
'use strict';let host,floor,canvas,c,get,getState;const W=640,H=400;
const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x*2)/2,Math.round(y*2)/2,w,h);};
const poly=(p,col)=>{c.fillStyle=col;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();};
const items=[['archive',80,119,100,106,'shelf'],['map',439,199,46,22,'mapstand'],['policy',220,243,116,55,'desk'],['reports',472,326,91,48,'scroll'],['budget',105,313,57,38,'ledger'],['tax',563,222,51,44,'chest'],['mail',359,164,63,30,'mail'],['economy',351,334,53,38,'globe']];
function block(x,y,w,h,d,col='#8f7650'){poly([[x,y],[x+w,y],[x+w+9,y-8],[x+9,y-8]],'#b29b6d');rect(x,y,w,h,col);poly([[x+w,y],[x+w+9,y-8],[x+w+9,y+h-8],[x+w,y+h]],'#514b36');rect(x+3,y+3,w-6,2,'#b3a070');rect(x+3,y+h-3,w-6,3,'#524631');etch(x,y,w,h);ornament(x+2,y+4,w-4,h-7);
// Visible cast shadow under furniture
poly([[x+4,y+h],[x+w+12,y+h-2],[x+w+28,y+h+11],[x+10,y+h+16]],'#10201870');}
function books(x,y,w){for(let i=0;i<w;i+=6){const h=12+(i*7%9);rect(x+i,y-h,4,h,['#6c8a78','#92715a','#a99b6a','#667b81'][i/6%4]);rect(x+i,y-h+3,4,1,'#c1ae78');rect(x+i+.5,y-h+5,.5,h-7,'#d7c59155');rect(x+i,y-3,4,.5,'#d3bc83');rect(x+i+1,y-h+8,2,2,'#c4b17b');}}
function ornament(x,y,w,h){
 c.strokeStyle='#c2ae78';c.lineWidth=.65;c.strokeRect(x+2,y+2,w-4,h-4);c.strokeStyle='#554c37';c.strokeRect(x+4,y+4,w-8,h-8);
 for(const dx of[8,w-8])for(const dy of[8,h-8]){c.strokeStyle='#b9a171';c.beginPath();c.ellipse(x+dx,y+dy,4,2,.6,0,6.3);c.stroke();rect(x+dx-1,y+dy-1,1,1,'#dbca98');}
}
function etch(x,y,w,h){for(let i=0;i<w*1.4;i++){const xx=x+(i*17.31%w),yy=y+(i*7.13%h);rect(xx,yy,.5+(i%3),.5,i%2?'#d1c39822':'#2e3a2b25');}}
function furniture(item){const[id,x,y,w,h,type]=item;poly([[x-3,y+h],[x+w+10,y+h-3],[x+w+26,y+h+10],[x+12,y+h+15]],'#18282155');
if(type==='shelf'){block(x,y,w,h,9,'#65563c');for(let j=0;j<3;j++){rect(x+7,y+7+j*30,w-14,24,'#343c2d');books(x+10,y+30+j*30,w-23);rect(x+5,y+30+j*30,w-10,4,'#a08b58');rect(x+7,y+31+j*30,w-14,.5,'#d4bd85');}rect(x-3,y-7,w+14,7,'#b09b69');for(let k=0;k<10;k++)rect(x+2+k*10,y-5,4,2,'#dcc590');ornament(x+3,y+1,w-6,h-5);return;}
if(type==='mapstand'){block(x,y,w,h,5,'#6d6550');rect(x+6,y-3,w-12,9,'#caba93');rect(x+3,y-5,5,13,'#9b865a');rect(x+w-8,y-5,5,13,'#9b865a');return;}
if(type==='chest'){block(x,y,w,h,8,'#675c40');for(const dx of[7,w-11])rect(x+dx,y,4,h,'#a6955e');rect(x+22,y+13,9,12,'#c0a665');rect(x+25,y+16,3,5,'#39452f');for(let j=0;j<3;j++)for(const dx of[8,w-10])rect(x+dx,y+5+j*12,1,1,'#dfc788');return;}
if(type==='globe'){rect(x+17,y+23,26,7,'#806b42');rect(x+27,y+9,5,15,'#c3ac6c');c.fillStyle='#8ba7a0';c.beginPath();c.arc(x+28,y+2,19,0,Math.PI*2);c.fill();poly([[x+15,y-12],[x+30,y-8],[x+25,y+1],[x+39,y+7],[x+28,y+16],[x+17,y+5]],'#a6ad7e');rect(x+7,y+32,44,4,'#514d34');return;}
// Separate tabletop, fascia and legs create actual overlaps with the player sprite.
rect(x+7,y+h-7,8,28,'#4e4931');rect(x+w-15,y+h-7,8,28,'#4e4931');block(x,y,w,h-12,8,'#806d48');rect(x+7,y+18,w-14,h-35,'#65583b');ornament(x+8,y+18,w-16,Math.max(9,h-34));for(const dx of[10,w-17]){rect(x+dx,y+h-6,1,25,'#b39a65');rect(x+dx-2,y+h+17,7,3,'#a38b57');}
if(type==='scroll'){rect(x+16,y-4,39,h+23,'#d8c799');rect(x+13,y-7,45,5,'#9b895c');for(let i=0;i<7;i++)rect(x+21,y+4+i*6,27-(i%3)*4,1,'#a29873');rect(x+14,y+h+18,44,5,'#b4a16e');}else if(type==='ledger'){rect(x+7,y-6,35,24,'#5d7764');rect(x+11,y-5,2,21,'#c5ad70');rect(x+17,y+1,16,1,'#bdac80');}else if(type==='mail'){for(let i=0;i<4;i++){rect(x+8+i*4,y-3-i*3,27,16,'#d0c49c');rect(x+20+i*4,y+3-i*3,4,4,'#9f6850');}}else{rect(x+12,y-3,40,24,'#d7c99e');for(let i=0;i<4;i++)rect(x+17,y+3+i*4,29,1,'#9f9b76');rect(x+76,y+4,9,8,'#314e48');poly([[x+80,y+6],[x+87,y-17],[x+93,y-21],[x+88,y-3]],'#ddd4b4');} }
function plant(x,y){block(x-8,y,17,18,3,'#9b8661');for(let j=0;j<5;j++){const xx=x+(j-2)*7;poly([[x,y+2],[xx-6,y-15-j%2*9],[xx,y-20-j%2*9],[xx+4,y-12]],j%2?'#789065':'#92a778');}}
function candle(x,y){
// Warm radial glow halo — multiple of 12 friendly colors
const glow=c.createRadialGradient(x,y-6,2,x,y-6,28);glow.addColorStop(0,'#f0cc6048');glow.addColorStop(.5,'#e8a82424');glow.addColorStop(1,'#e8a82400');c.fillStyle=glow;c.fillRect(x-28,y-34,56,52);
rect(x-8,y+14,17,4,'#a58b50');rect(x-1,y-3,3,18,'#bca76b');for(const d of[-8,0,8]){rect(x+d,y-10,3,10,'#d4c396');rect(x+d,y-15,3,5,'#f0d9a8');}rect(x-8,y-2,19,3,'#ad945b');
// Flame pixel — bright warm center
rect(x-1,y-18,3,5,'#fcf0a8');rect(x,y-20,1,3,'#ffffff');}
function person(r){const x=Math.round(r.x/100*W),y=Math.round(r.y/100*H),outline='#1a2018',moving=host.classList.contains('walking'),step=moving?Math.round(Math.sin(performance.now()/110)*1.5):0;
rect(x-9,y+1,20,2,'#1a281866');
rect(x-5,y-10+step,4,10,outline);rect(x+2,y-10-step,4,10,outline);
rect(x-4,y-9+step,2,7,'#2a2016');rect(x+3,y-9-step,2,7,'#301e14');
rect(x-4,y-7+step,1,1,'#241c10');rect(x+4,y-7-step,1,1,'#381f10');
rect(x-5,y-2+step,5,2,outline);rect(x+1,y-2-step,6,2,outline);
rect(x-4,y-2+step,2,1,'#50402c');rect(x+2,y-2-step,2,1,'#5c4830');
poly([[x-6,y-27],[x+5,y-27],[x+8,y-10],[x-9,y-10]],outline);
rect(x-5,y-26,5,15,'#3a2850');
rect(x,y-26,4,15,'#402e5c');
rect(x-5,y-26,1,14,'#2e2040');
rect(x+3,y-26,1,14,'#4a346a');
for(let i=0;i<3;i++){rect(x-4+i*3,y-25,1,1,'#4a3460');rect(x-4+i*3,y-20,1,1,'#362648');rect(x-4+i*3,y-15,1,1,'#3e2c54');}
rect(x-5,y-26,10,1,'#c89830');rect(x-6,y-27,1,1,'#b08020');rect(x+4,y-27,1,1,'#d4a840');
rect(x-5,y-18,10,1,'#b88828');rect(x-4,y-18,2,1,'#d4a840');rect(x+2,y-18,2,1,'#c09030');
rect(x-5,y-10,10,1,'#c89830');rect(x-6,y-11,1,1,'#a07020');
rect(x-2,y-25,5,14,'#dcc8a0');rect(x-1,y-23,3,1,'#d4be94');rect(x-1,y-20,3,1,'#e0ccaa');rect(x-1,y-17,3,1,'#d8c49c');rect(x-2,y-25,1,13,'#c8b48c');
for(let i=0;i<4;i++){const by=y-24+i*4;rect(x-1,by,2,2,i%2?'#d4a840':'#c89830');rect(x,by,1,1,i%2?'#f0cc60':'#e0b848');}
rect(x-8,y-14,2,4,'#302040');rect(x+7,y-14,1,4,'#3a2a50');
rect(x-11,y-25+step,4,13,outline);rect(x+8,y-25-step,4,13,outline);
rect(x-10,y-24+step,2,10,'#2e2040');rect(x+9,y-24-step,2,10,'#3c2a58');
rect(x-9,y-24+step,1,9,'#3a2a52');rect(x+9,y-24-step,1,9,'#44306a');
rect(x-11,y-25+step,4,2,'#c89030');rect(x-10,y-25+step,2,1,'#e0aa40');
rect(x+8,y-25-step,4,2,'#c89030');rect(x+9,y-25-step,2,1,'#e0aa40');
rect(x-11,y-15+step,4,3,'#e8e0cc');rect(x-10,y-15+step,2,1,'#f4edd8');rect(x-10,y-14+step,2,1,'#ddd4b8');
rect(x+8,y-15-step,4,3,'#e0d8c4');rect(x+9,y-15-step,2,1,'#ece4d0');
rect(x-10,y-12+step,3,3,'#cc9870');rect(x+8,y-12-step,3,3,'#d4a07c');
poly([[x-6,y-44],[x+5,y-44],[x+8,y-41],[x+8,y-30],[x+4,y-26],[x-5,y-26],[x-8,y-30],[x-8,y-40]],outline);
rect(x-6,y-40,5,11,'#cc9e72');rect(x-1,y-40,5,11,'#d4a87c');rect(x+4,y-40,2,11,'#c0906a');
rect(x-5,y-29,9,2,'#b88060');rect(x-4,y-30,2,1,'#deb890');
rect(x-7,y-43,13,6,'#d4d0c8');
rect(x-6,y-44,11,2,'#e0dcd4');
rect(x-9,y-41,3,8,'#c8c4bc');rect(x+6,y-41,3,8,'#c0bcb4');
rect(x-8,y-42,1,1,'#b4b0a8');rect(x+7,y-42,1,1,'#aca8a0');
rect(x-7,y-44,1,1,'#ece8e0');rect(x+4,y-44,1,1,'#e4e0d8');
rect(x-4,y-43,2,1,'#989488');rect(x+1,y-43,2,1,'#908c84');
rect(x-3,y-36,2,2,outline);rect(x+2,y-36,2,2,outline);rect(x-2,y-36,1,1,'#2c3028');rect(x+3,y-36,1,1,'#2c3028');rect(x,y-33,1,1,'#b08858');rect(x-1,y-29,3,1,'#9c7050');
poly([[x-4,y-26],[x,y-21],[x+4,y-26]],'#f0ecd8');
poly([[x-3,y-26],[x,y-23],[x+3,y-26]],'#e8e4d0');
rect(x-1,y-24,2,3,'#f8f4ec');
rect(x,y-22,1,1,'#c89830');
rect(x-4,y-27,1,2,outline);rect(x+4,y-27,1,2,outline);
rect(x-4,y-42,2,1,'#ecd8b4');rect(x-5,y-41,1,2,'#e4c8a0');
}
function richness(){
 // Baroque pilasters: gilded column capitals on each arch flank
 for(const x of[48,154,250,356,452]){
   // Capital top block
   rect(x-3,28,16,5,'#c9b46a');rect(x-4,25,18,4,'#ddc882');rect(x-5,23,20,3,'#b89848');
   // Acanthus leaf detail
   poly([[x+5,36],[x,43],[x+3,46],[x+8,43],[x+10,36]],'#4a6a50');poly([[x+6,36],[x+4,43],[x+8,46],[x+11,43],[x+12,36]],'#5a7a60');
   // Fluted shaft highlight stripe
   rect(x+1,46,2,88,'#c8b47040');rect(x+6,46,1,88,'#1e2a2040');
   // Capital base moulding
   rect(x-4,131,18,4,'#c9b46a');rect(x-3,134,16,2,'#8a7840');
 }
 // Framed tapestries with heavier baroque gilded frames
 for(const [x,w]of[[47,125],[440,145]]){
   // Outer shadow frame
   rect(x-6,13,w+12,76,'#1e281e88');
   // Double gilded frame
   rect(x-5,14,w+10,74,'#8a7030');rect(x-3,16,w+6,70,'#ddc870');rect(x-2,17,w+4,68,'#f0dc90');rect(x+1,20,w-2,62,'#c8a850');rect(x+2,21,w-4,60,'#b89040');
   // Panel fill
   rect(x+3,22,w-6,58,'#776550');for(let i=0;i<32;i++){const xx=x+8+i*3.3;rect(xx,27,1,48,i%2?'#c0a16a26':'#314a3922');}
   poly([[x+w*.5,28],[x+w*.68,48],[x+w*.5,73],[x+w*.32,48]],'#a39061');poly([[x+w*.5,34],[x+w*.61,48],[x+w*.5,64],[x+w*.39,48]],'#566b51');ornament(x+5,22,w-10,55);
   // Corner ornament finials
   for(const [cx,cy]of[[x-5,14],[x+w+4,14],[x-5,83],[x+w+4,83]]){rect(cx-2,cy-2,6,6,'#ddc870');rect(cx-1,cy-1,4,4,'#f0dc90');rect(cx,cy,2,2,'#8a7030');}
 }
 // Elaborate top cornice with dentil moulding
 for(let x=8;x<640;x+=14){rect(x,7,4,3,'#d3c18c');rect(x+2,11,1,5,'#a89c6b');}
 // Heavy cornice crown
 rect(8,3,624,6,'#c8a848');rect(10,2,620,2,'#e8cc70');for(let x=14;x<630;x+=8){rect(x,5,4,3,'#f0dc90');rect(x+4,5,3,3,'#8a7030');}
 // Wainscoting: raised panels on lower walls
 for(const [x,w]of[[33,170],[430,180]]){
   rect(x,340,w,30,'#5a4e38');rect(x+4,344,w-8,22,'#6e6048');rect(x+6,346,w-12,18,'#7a6c54');
   // Panel raised border
   rect(x+5,345,w-10,1,'#b0a070');rect(x+5,363,w-10,1,'#302820');rect(x+5,345,1,19,'#b0a070');rect(x+w-6,345,1,19,'#302820');
   // Centre cartouche
   poly([[x+w/2-6,352],[x+w/2,347],[x+w/2+6,352],[x+w/2,357]],'#c9b060');
 }
 // Baroque candelabra (3-arm) instead of simple candles
 for(const cx of[18,620]){
   // Central stem
   rect(cx-2,100,5,52,'#a08848');rect(cx-1,98,3,4,'#c8a858');
   // Arms branch out
   for(const[ax,ay,dir]of[[cx-14,124,-1],[cx+5,124,1]]){
     c.strokeStyle='#b09848';c.lineWidth=2;c.beginPath();c.moveTo(cx,130);c.quadraticCurveTo(cx+dir*4,120,ax,ay);c.stroke();
     rect(ax-1,ay-16,4,16,'#bca66c');rect(ax-2,ay-18,6,3,'#dcc870');rect(ax-1,ay-24,3,8,'#dcc898');rect(ax,ay-27,1,4,'#ffffff');
     // Glow
     const g=c.createRadialGradient(ax+1,ay-20,2,ax+1,ay-20,16);g.addColorStop(0,'#f0cc5040');g.addColorStop(1,'#f0cc5000');c.fillStyle=g;c.fillRect(ax-15,ay-36,32,32);
   }
   candle(cx,98);
 }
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
function tapestryMotif(x,y,color='#c3aa72'){rect(x,y-2,1,5,color);rect(x-2,y,5,1,color);rect(x-1,y-1,3,3,color);rect(x,y,1,1,'#75614b');}
function scenery(x,y,w,h){
// Bright sky with cyan glow — matches reference pixel night/day window atmosphere
const skyGrad=c.createLinearGradient(x,y,x,y+h*.55);skyGrad.addColorStop(0,'#a8d8e8');skyGrad.addColorStop(1,'#c8ead0');c.fillStyle=skyGrad;c.fillRect(x,y,w,h*.55+2);
// Window glow halo on surrounding wall
const winGlow=c.createRadialGradient(x+w/2,y+h/2,4,x+w/2,y+h/2,w*.9);winGlow.addColorStop(0,'#c8e8d030');winGlow.addColorStop(1,'#c8e8d000');c.fillStyle=winGlow;c.fillRect(x-20,y-10,w+40,h+20);
for(let i=0;i<5;i++){rect(x+9+i*17,y+6+i%2*4,10,2,'#d8e8c8');rect(x+12+i*17,y+5+i%2*4,4,1,'#e4f0d8');}
poly([[x,y+h*.6],[x+w*.17,y+h*.29],[x+w*.38,y+h*.57],[x+w*.62,y+h*.22],[x+w*.84,y+h*.52],[x+w,y+h*.38],[x+w,y+h],[x,y+h]],'#5c8068');
poly([[x,y+h*.72],[x+w*.27,y+h*.55],[x+w*.5,y+h*.74],[x+w*.77,y+h*.49],[x+w,y+h*.68],[x+w,y+h],[x,y+h]],'#789060');
poly([[x+w*.55,y+h*.63],[x+w*.49,y+h*.75],[x+w*.65,y+h],[x+w*.8,y+h],[x+w*.59,y+h*.78]],'#90aaa0');
for(let i=0;i<17;i++){const xx=x+(i*19%w),yy=y+h*.68+(i*7%(h*.22));poly([[xx-3,yy],[xx,yy-7],[xx+3,yy]],'#406c50');rect(xx,yy,1,3,'#5a7248');}
for(let i=0;i<4;i++){const xx=x+7+i*10,yy=y+h-7-(i%2)*3;rect(xx,yy,7,6,'#c5bd91');poly([[xx-1,yy],[xx+3,yy-4],[xx+8,yy]],'#8e7660');rect(xx+2,yy+2,2,3,'#566d58');}
}
function paintingIndex(s,slot,time=performance.now()){const epoch=Math.floor(time/45000);const offset=Math.floor(root.CivilTerrain.hash(slot,17,s?.seed||1)*6),step=root.CivilTerrain.hash(slot,31,s?.seed||1)>.5?1:5;return (offset+epoch*step)%6;}
function painting(x,y,w,h,slot){const s=getState?.(),kind=paintingIndex(s,slot);
// Baroque gilded frame — double moulding with corner finials
rect(x-5,y-5,w+10,h+10,'#2c3828');rect(x-4,y-4,w+8,h+8,'#7a6228');rect(x-2,y-2,w+4,h+4,'#d4b050');rect(x-1,y-1,w+2,h+2,'#f0d070');rect(x+1,y+1,w-2,h-2,'#b08838');
// Corner ornaments
for(const[cx,cy]of[[x-4,y-4],[x+w+3,y-4],[x-4,y+h+3],[x+w+3,y+h+3]]){rect(cx-1,cy-1,4,4,'#f0d878');rect(cx,cy,2,2,'#c89830');}
c.save();c.beginPath();c.rect(x+2,y+2,w-4,h-4);c.clip();
// Kind 0: Lush forest bridge — 3-layer trees with hard pixel edges, pale water reflection
if(kind===0){
  rect(x,y,w,h,'#c8d4b0');// sky
  // Water strip with reflection shimmer
  rect(x,y+h*.65,w,h*.35,'#8aaa90');for(let i=0;i<5;i++)rect(x+i*(w/5),y+h*.7+i%2*2,w/5-1,1,'#b4cbb8');
  // Stone arch bridge
  rect(x+w*.38,y+h*.38,w*.24,h*.32,'#787060');poly([[x+w*.35,y+h*.38],[x+w*.65,y+h*.38],[x+w*.7,y+h*.58],[x+w*.3,y+h*.58]],'#686058');
  // Bridge arch hole — sky reflection
  c.beginPath();c.ellipse(x+w*.5,y+h*.59,w*.11,h*.12,0,0,Math.PI,true);c.fillStyle='#b8d4c0';c.fill();
  // Dark tree trunks left
  for(const[tx,td]of[[x+w*.05,8],[x+w*.14,6],[x+w*.22,7]]){rect(tx,y+h*.28,td/2,h*.5,'#2c3820');// Deep shadow canopy
    poly([[tx-td,y+h*.1],[tx+td*2,y+h*.08],[tx+td*2.5,y+h*.38],[tx-td*.5,y+h*.4]],'#1e3018');poly([[tx-td*.5,y+h*.08],[tx+td*2,y+h*.06],[tx+td*2,y+h*.3],[tx-td*.5,y+h*.32]],'#2e4828');// Mid canopy
    poly([[tx,y+h*.04],[tx+td*2,y+h*.02],[tx+td*1.5,y+h*.25],[tx-td*.2,y+h*.22]],'#3a5c38');// Highlight pixels
    for(let i=0;i<4;i++)rect(tx+td*.3+i*2,y+h*.04+i%2*3,2,2,'#7a9c68');}
  // Right tree clump
  for(const[tx,td]of[[x+w*.78,7],[x+w*.88,5]]){rect(tx,y+h*.25,td/2,h*.5,'#2c3820');poly([[tx-td,y+h*.08],[tx+td*2,y+h*.06],[tx+td*2,y+h*.38],[tx-td*.5,y+h*.4]],'#1e3018');poly([[tx,y+h*.02],[tx+td*2,y],[tx+td*1.5,y+h*.28],[tx-td*.3,y+h*.25]],'#3a5c38');for(let i=0;i<3;i++)rect(tx+td*.4+i*2,y+h*.04+i%2*3,2,2,'#7a9c68');}
  // Bridge rail
  rect(x+w*.35,y+h*.37,w*.3,2,'#5a5448');for(let i=0;i<6;i++)rect(x+w*.37+i*w*.05,y+h*.3,2,h*.08,'#5a5448');
}
// Kind 1: Sailing ship on open sea — clear silhouette with horizon line
else if(kind===1){
  // Sky gradient — dusk orange to blue
  for(let i=0;i<h*.45;i++){const t=i/(h*.45);const r=Math.round((168-t*60)/12)*12,g=Math.round((188-t*40)/12)*12,bl=Math.round((148+t*60)/12)*12;c.fillStyle=`rgb(${r},${g},${bl})`;c.fillRect(x,y+i,w,1);}
  // Sun on horizon
  c.fillStyle='#f0cc60';c.beginPath();c.arc(x+w*.72,y+h*.44,h*.07,Math.PI,0);c.fill();
  // Sea
  rect(x,y+h*.44,w,h*.56,'#4878a0');for(let i=0;i<5;i++)rect(x+i*(w/5),y+h*.5+i%2*3,w/5-2,2,'#6898b8');
  // Ship hull
  poly([[x+w*.3,y+h*.54],[x+w*.7,y+h*.54],[x+w*.75,y+h*.64],[x+w*.25,y+h*.64]],'#2c2018');// Masts
  rect(x+w*.42,y+h*.2,3,h*.35,'#3c3028');rect(x+w*.58,y+h*.28,2,h*.28,'#3c3028');// Sails
  poly([[x+w*.42,y+h*.2],[x+w*.42,y+h*.54],[x+w*.62,y+h*.5],[x+w*.62,y+h*.24]],'#e8dcc0');poly([[x+w*.6,y+h*.28],[x+w*.6,y+h*.54],[x+w*.72,y+h*.51],[x+w*.74,y+h*.32]],'#d8ccb0');// Sail shadow
  poly([[x+w*.52,y+h*.22],[x+w*.42,y+h*.54],[x+w*.62,y+h*.5]],'#c8b898');// Wake
  for(let i=0;i<4;i++)rect(x+w*.22+i*w*.04,y+h*.65+i%2,w*.04,1,'#78a8c8');
}
// Kind 2: Moonlit garden with stone lantern
else if(kind===2){
  // Night sky — deep indigo
  rect(x,y,w,h,'#1c2440');for(let i=0;i<22;i++){const sx=(i*37+13)%w,sy=(i*23+7)%(h*.45);rect(x+sx,y+sy,i%3?1:2,1,'#e8e4d8');}
  // Moon — bright clear disk
  c.fillStyle='#f4f0d8';c.beginPath();c.arc(x+w*.75,y+h*.2,h*.14,0,Math.PI*2);c.fill();c.fillStyle='#dcd8c0';c.beginPath();c.arc(x+w*.73,y+h*.18,h*.05,0,Math.PI*2);c.fill();// Moon shadow crescent
  // Ground / garden
  rect(x,y+h*.58,w,h*.42,'#283420');// Stone lantern
  rect(x+w*.42,y+h*.38,w*.16,h*.24,'#888070');c.fillStyle='#888070';c.fillRect(x+w*.4,y+h*.36,w*.2,h*.05);c.fillStyle='#f8dc70';c.fillRect(x+w*.46,y+h*.42,w*.08,h*.12);// Light glow
  const lanternGlow=c.createRadialGradient(x+w*.5,y+h*.48,2,x+w*.5,y+h*.48,w*.2);lanternGlow.addColorStop(0,'#f8d84844');lanternGlow.addColorStop(1,'#f8d84800');c.fillStyle=lanternGlow;c.fillRect(x+w*.3,y+h*.3,w*.4,h*.4);// Tree silhouettes
  for(const[tx,th]of[[x+w*.1,h*.5],[x+w*.85,h*.45]]){c.fillStyle='#101c0c';c.beginPath();c.moveTo(tx,y+h);c.lineTo(tx,y+th);c.lineTo(tx-w*.07,y+h*.58);c.lineTo(tx,y+th+h*.04);c.lineTo(tx+w*.07,y+h*.58);c.closePath();c.fill();}
  // Ground reflection
  rect(x,y+h*.58,w,2,'#404c38');for(let i=0;i<6;i++)rect(x+i*(w/6),y+h*.6,w/7,1,'#6898b830');
}
// Kind 3: Mountain landscape with river valley
else if(kind===3){
  // Sky — pale morning blue
  rect(x,y,w,h*.4,'#b8ccd8');for(let i=0;i<3;i++)rect(x+i*(w/3)+w*.05,y+h*.08+i*4,w*.2,4,'#d8e8f0');// Clouds
  // Snow-capped peaks
  poly([[x,y+h*.45],[x+w*.22,y+h*.12],[x+w*.45,y+h*.42],[x,y+h*.42]],'#90908a');poly([[x+w*.18,y+h*.14],[x+w*.22,y+h*.08],[x+w*.28,y+h*.14]],'#f4f0ec');// Snow cap
  poly([[x+w*.38,y+h*.4],[x+w*.6,y+h*.1],[x+w*.82,y+h*.38],[x+w*.38,y+h*.38]],'#808078');poly([[x+w*.57,y+h*.12],[x+w*.6,y+h*.06],[x+w*.65,y+h*.12]],'#f0ece8');
  c.fillStyle='#989890';c.beginPath();c.moveTo(x+w*.68,y+h*.38);c.lineTo(x+w,y+h*.16);c.lineTo(x+w,y+h*.38);c.closePath();c.fill();
  // Valley green floor
  poly([[x,y+h*.42],[x+w,y+h*.42],[x+w,y+h],[x,y+h]],'#5a7840');poly([[x+w*.15,y+h*.42],[x+w*.45,y+h*.42],[x+w*.35,y+h],[x+w*.05,y+h]],'#487038');// Forest
  // River serpentine
  poly([[x+w*.38,y+h*.42],[x+w*.45,y+h*.42],[x+w*.55,y+h],[x+w*.42,y+h]],'#5888a0');// River glint
  for(let i=0;i<4;i++)rect(x+w*.4+i*3,y+h*.55+i*7,8,1,'#88aec0');
}
// Kind 4: Walled city at sunset — clear silhouette
else if(kind===4){
  // Warm sunset sky
  for(let i=0;i<h*.55;i++){const t=i/(h*.55);const r=Math.round((220+t*10)/12)*12,g=Math.round((168-t*60)/12)*12,bl=Math.round((96-t*48)/12)*12;c.fillStyle=`rgb(${r},${g},${bl})`;c.fillRect(x,y+i,w,1);}
  // Sun disc
  c.fillStyle='#f8cc48';c.beginPath();c.arc(x+w*.5,y+h*.5,h*.08,0,Math.PI*2);c.fill();c.fillStyle='#f0b830';c.beginPath();c.arc(x+w*.5,y+h*.5,h*.12,0,Math.PI*2);c.fill();c.fillStyle='#e8a02050';c.beginPath();c.arc(x+w*.5,y+h*.5,h*.2,0,Math.PI*2);c.fill();
  // City wall and towers — dark silhouette
  c.fillStyle='#1c1810';rect(x,y+h*.54,w,h*.46,'#1c1810');// Ground
  for(const[tx,th,tw]of[[x+w*.05,h*.38,w*.08],[x+w*.2,h*.28,w*.06],[x+w*.38,h*.22,w*.1],[x+w*.56,h*.3,w*.07],[x+w*.74,h*.24,w*.09],[x+w*.88,h*.38,w*.07]]){c.fillStyle='#1c1810';c.fillRect(tx,y+th,tw,h*.54-th+h*.01);// Tower
    // Crenellations
    for(let i=0;i<Math.round(tw/4);i++)c.fillRect(tx+i*4,y+th,3,4);}
  // Lit windows
  for(let i=0;i<9;i++){const wx=x+w*.07+i*w*.1,wy=y+h*.46+i%3*5;c.fillStyle='#f0cc5088';c.fillRect(wx,wy,3,4);}
  // Water reflection
  rect(x,y+h*.54,w,2,'#302820');for(let i=0;i<w;i+=6)rect(x+i,y+h*.58,4,1,'#f0a83020');
}
// Kind 5: Night sky over rooftops — stars and moon
else{
  rect(x,y,w,h,'#1a1e38');// Deep night
  // Stars — varied brightness
  for(let i=0;i<30;i++){const sx=(i*41+5)%w,sy=(i*19+3)%(h*.55);const bright=i%5===0?'#f8f4e8':i%3===0?'#d8d4c8':'#9898a8';rect(x+sx,y+sy,i%7===0?2:1,1,bright);}
  // Large moon
  c.fillStyle='#f0ecd4';c.beginPath();c.arc(x+w*.3,y+h*.28,h*.18,0,Math.PI*2);c.fill();// Moon detail craters
  c.fillStyle='#dcd8bc';c.beginPath();c.arc(x+w*.25,y+h*.24,h*.04,0,Math.PI*2);c.fill();c.fillStyle='#e8e4cc';c.beginPath();c.arc(x+w*.35,y+h*.32,h*.03,0,Math.PI*2);c.fill();
  // Moonlight reflection strip in sky
  c.globalAlpha=.2;rect(x+w*.2,y+h*.28-1,w*.2,2,'#f0ecd4');c.globalAlpha=1;
  // Rooftop silhouettes
  c.fillStyle='#0c1008';poly([[x,y+h*.55],[x+w*.12,y+h*.42],[x+w*.25,y+h*.55],[x+w*.32,y+h*.38],[x+w*.46,y+h*.55],[x+w*.58,y+h*.44],[x+w*.7,y+h*.55],[x+w*.8,y+h*.40],[x+w,y+h*.52],[x+w,y+h],[x,y+h]],'#0c1008');
  // Chimney pots
  for(const[cx,cy]of[[x+w*.14,y+h*.4],[x+w*.6,y+h*.42],[x+w*.82,y+h*.38]]){rect(cx-2,cy-8,5,8,'#0c1008');rect(cx-3,cy-9,7,2,'#1e2018');}
  // Lit windows in buildings
  for(let i=0;i<7;i++){const wx=x+w*.05+i*w*.14,wy=y+h*.62+i%2*8;c.fillStyle='#f8cc5068';c.fillRect(wx,wy,4,5);}
}
c.restore();ornament(x,y,w,h);}
const floorMap={key:null,terrain:null,texture:null,updated:-Infinity,builds:0};
function terrainColor(p,known){if(!known)return '#5c6557';if(p.water)return p.sea?'#627f83':'#799796';if(p.mountain)return '#a6a58b';if(p.region==='arid')return '#c1ac76';if(p.region==='cold')return '#afbcb0';if(p.forest)return '#647f59';return p.landform==='hill'?'#90976c':'#a0ad75';}
function mapKey(s){return `${s.seed}:${s.geographyVersion}:${(s.explored||[]).map(p=>[p.x,p.y,p.radius].join(',')).join('|')}`;}
function updateFloorMap(){const s=getState?.();if(!s)return null;const key=mapKey(s),now=performance.now();if(key!==floorMap.key){floorMap.key=key;floorMap.terrain=document.createElement('canvas');floorMap.terrain.width=floorMap.terrain.height=128;const tc=floorMap.terrain.getContext('2d');for(let y=0;y<128;y++)for(let x=0;x<128;x++){const wx=(x+.5)*32,wy=(y+.5)*32,known=root.CivilEngine.isExplored(s,wx,wy);tc.fillStyle=terrainColor(root.CivilTerrain.sample(wx,wy,s.seed,s.geographyVersion||1),known);tc.fillRect(x,y,1,1);}floorMap.updated=-Infinity;floorMap.builds++;}
if(now-floorMap.updated>=750){floorMap.updated=now;floorMap.texture ||= document.createElement('canvas');floorMap.texture.width=floorMap.texture.height=128;const t=floorMap.texture.getContext('2d');t.imageSmoothingEnabled=false;t.drawImage(floorMap.terrain,0,0);const dot=(x,y,color,size=2)=>{t.fillStyle=color;t.fillRect(Math.floor(x/32)-size/2,Math.floor(y/32)-size/2,size,size);};for(const n of s.neighbors||[])for(const city of n.cities||[]){if(!root.CivilEngine.isExplored(s,city.x,city.y))continue;t.strokeStyle=n.color||'#c7b184';t.lineWidth=.7;t.beginPath();t.arc(city.x/32,city.y/32,(city.radius||180)/32,0,Math.PI*2);t.stroke();dot(city.x,city.y,n.color||'#c9ab85');}for(const b of s.buildings||[])if(root.CivilEngine.isExplored(s,b.x,b.y))dot(b.x,b.y,b.status==='complete'?'#b7a47b':'#d7c496',1);for(const city of s.settlements||[]){t.strokeStyle='#e0d1a2';t.lineWidth=.7;t.beginPath();t.arc(city.x/32,city.y/32,(city.territoryRadius||350)/32,0,Math.PI*2);t.stroke();dot(city.x,city.y,'#f0dfaf',3);}}
return floorMap.texture;}
function drawFloorMap(){const image=updateFloorMap();if(!image)return;for(let y=0;y<128;y++){const p=y/127,left=171-38*p,width=259+72*p;c.drawImage(image,0,y,128,1,Math.round(left),Math.round(170+y*1.27),Math.round(width),2);}for(let y=177;y<332;y+=9)for(let x=145;x<458;x+=16){if(x>171-(y-170)*.23&&x<430+(y-170)*.23)rect(x,y,1,1,'#dec59422');}}
function draw(){if(!c||host.classList.contains('hidden'))return;const r=get();if(!r)return;c.clearRect(0,0,W,H);
// Warm-left / cool-right background gradient for side-lit room feel
const wallGrad=c.createLinearGradient(0,0,W,0);wallGrad.addColorStop(0,'#3c4c3c');wallGrad.addColorStop(.42,'#344b4d');wallGrad.addColorStop(1,'#2a3c48');c.fillStyle=wallGrad;c.fillRect(0,0,W,H);
// Floor ambient light pool near window (centre top → floor centre)
const floorGlow=c.createRadialGradient(300,120,10,300,280,210);floorGlow.addColorStop(0,'#c8d8c024');floorGlow.addColorStop(1,'#c8d8c000');c.fillStyle=floorGlow;c.fillRect(0,100,W,H);
// Diagonal light ray from window to rug
c.save();c.globalAlpha=.07;const ray=c.createLinearGradient(265,62,180,340);ray.addColorStop(0,'#d8f0c8');ray.addColorStop(1,'#d8f0c800');c.fillStyle=ray;c.beginPath();c.moveTo(265,62);c.lineTo(342,62);c.lineTo(230,340);c.lineTo(140,340);c.closePath();c.fill();c.globalAlpha=1;c.restore();
// Design 07: decorative planar arches and a woven border around the entire room.
rect(9,10,622,382,'#526c70');for(let y=14;y<390;y+=6)rect(12,y,616,1,'#b8b09213');for(let x=18;x<625;x+=15){tapestryMotif(x,18);tapestryMotif(x,382);}for(let y=32;y<379;y+=16){tapestryMotif(18,y);tapestryMotif(622,y);}
rect(33,31,574,109,'#8a5750');for(let x=38;x<605;x+=7)rect(x,35,1,101,'#c9ac762b');
for(const x of[48,250,452]){poly([[x,134],[x,64],[x+14,47],[x+53,29],[x+92,47],[x+106,64],[x+106,134]],'#c1a672');poly([[x+5,130],[x+5,66],[x+19,51],[x+53,35],[x+87,51],[x+101,66],[x+101,130]],'#355652');}
scenery(265,62,76,63);rect(300,62,3,63,'#bcaa78');rect(265,87,76,2,'#bcaa78');for(const x of[257,342])for(let j=0;j<3;j++)rect(x+j*3,55,2,74,['#92725a','#a58d66','#6e5c4d'][j]);
painting(61,65,80,59,0);painting(465,65,80,59,1);
rect(33,145,574,223,'#8e8d68');for(let y=150;y<368;y+=12)for(let x=38;x<604;x+=17)tapestryMotif(x,y,'#b3a67744');rect(32,139,576,4,'#cfb57c');
poly([[156,157],[444,157],[497,350],[110,350]],'#d1b783');poly([[160,162],[440,162],[490,344],[117,344]],'#8e554e');for(let y=168;y<340;y+=9)for(let x=135;x<476;x+=15)tapestryMotif(x,y,'#c5a46d44');drawFloorMap();
block(22,181,42,53,7,'#697057');plant(43,174);block(574,292,43,55,6,'#716c4c');plant(596,287);block(222,109,37,31,5,'#7c7350');candle(242,105);candle(406,90);block(47,352,62,22,5,'#746647');books(53,349,46);block(527,369,81,19,5,'#6d6248');rect(529,365,74,7,'#9c8b60');
// Wall canvases rotate independently; the floor-map lectern retains the map interaction.
painting(465,142,104,39,2);
const sprites=items.map(item=>({depth:item[2]+item[4]+(item[5]==='shelf'?8:20),draw:()=>furniture(item)}));sprites.push({depth:r.y/100*H,draw:()=>person(r)});sprites.sort((a,b)=>a.depth-b.depth).forEach(s=>s.draw());block(-3,365,30,35,5,'#7c805d');block(613,365,30,35,5,'#7c805d');rect(0,394,W,6,'#b0a273');
const raster=c.getImageData(0,0,canvas.width,canvas.height);for(let i=0;i<raster.data.length;i+=4){for(let k=0;k<3;k++)raster.data[i+k]=Math.round(raster.data[i+k]/12)*12;raster.data[i+3]=255;}c.putImageData(raster,0,0);
}
function mount(h,read,readState){host=h;get=read;getState=readState;floor=h.querySelector('#officeFloor');canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;canvas.className='office-pixel-canvas';canvas.setAttribute('aria-label','像素风市政大厅');floor.prepend(canvas);c=canvas.getContext('2d');c.imageSmoothingEnabled=false;for(const[id,x,y,w,hh]of items){let b=floor.querySelector(`[data-station="${id}"]`);if(!b){b=document.createElement('button');b.className='office-station';b.dataset.station=id;floor.append(b);}b.style.cssText=`left:${(x+w/2)/W*100}%;top:${y/H*100}%;width:${w/W*100}%;height:${hh/H*100}%;`;const names={archive:'书架：重要记录与日记',map:'地图卷架：查看地形',policy:'书桌：拟写政策',reports:'卷轴：编写报告',budget:'账簿：财政预算',tax:'钱柜：税务',mail:'信件托盘：执政来信',economy:'地球仪：经济运行'};b.setAttribute('aria-label',names[id]);b.removeAttribute('title');}new ResizeObserver(draw).observe(floor);let last=0;function render(t){if(!h.classList.contains('hidden')&&t-last>80){draw();last=t;}requestAnimationFrame(render);}requestAnimationFrame(render);}
root.CivilOfficePixels={mount,draw,canStand,nearby,approach,route,paintingIndex,mapInfo:()=>({key:floorMap.key,builds:floorMap.builds,updated:floorMap.updated}),mapSnapshot:()=>floorMap.texture?.toDataURL()};
})(window);
