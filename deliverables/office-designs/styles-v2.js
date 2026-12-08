(function(){
'use strict';
const variants=[
{name:'精细地图像素',note:'细颗粒、自然材质、五头身人物；贴近外部地图建筑。',res:960,projection:'front',theme:'natural',head:5,outline:false,density:2},
{name:'经典 16 位',note:'大颗粒、深色轮廓、三头身人物；家具厚重、轮廓鲜明。',res:384,projection:'front',theme:'classic',head:3,outline:true,density:1},
{name:'等距立体像素',note:'斜向双墙、菱形地板、五头身人物；强调家具厚度与遮挡。',res:768,projection:'iso',theme:'isometric',head:5,outline:false,density:2},
{name:'俯视角色扮演',note:'高角度俯视、桌面可见、四头身人物；房间更接近可探索地图。',res:640,projection:'top',theme:'rpg',head:4,outline:true,density:2},
{name:'写实明暗像素',note:'小颗粒、六头身人物、侧光与深阴影；厚重石墙与旧木。',res:960,projection:'front',theme:'chiaroscuro',head:6,outline:false,density:3},
{name:'铜版蚀刻像素',note:'交叉排线、少色阶、五头身人物；家具与人物都采用雕版笔触。',res:800,projection:'front',theme:'engraving',head:5,outline:true,density:2},
{name:'织毯装饰像素',note:'平面与侧面叠置、对称花饰、四头身人物；空间像一幅织毯。',res:640,projection:'tapestry',theme:'tapestry',head:4,outline:true,density:3},
{name:'手绘童话像素',note:'不规则屋内轮廓、圆润器物、三点五头身人物；温暖而柔和。',res:640,projection:'storybook',theme:'storybook',head:3.5,outline:false,density:2},
{name:'精工宫室像素',note:'六头身人物、高挑壁柱、精密镶嵌；装饰最繁复，像素最细。',res:1280,projection:'palatial',theme:'palatial',head:6,outline:false,density:4},
{name:'硬边图形像素',note:'大色块与阶梯斜角、五头身人物；夸张几何体积与强烈剪影。',res:480,projection:'graphic',theme:'graphic',head:5,outline:true,density:1}
];
window.OfficeDesigns=variants;
const palettes={
natural:{bg:'#243a30',wall:'#657663',light:'#a6b18d',stone:'#7f8c72',floor:'#8c926c',seam:'#657455',wood:'#746246',woodLight:'#b09a6a',woodDark:'#434a34',gold:'#baac76',paper:'#d6c9a1',rug:'#84634d',rugLight:'#b49c69',ink:'#344c3b',cloth:'#667e76',skin:'#c2a180',hair:'#554c3e',window:'#aec3a9'},
classic:{bg:'#171e30',wall:'#46516b',light:'#99a7b6',stone:'#68768b',floor:'#8b735d',seam:'#4b4152',wood:'#865a46',woodLight:'#d49a64',woodDark:'#392d40',gold:'#e9c382',paper:'#eddba8',rug:'#803d5b',rugLight:'#d78772',ink:'#242435',cloth:'#4f8fa0',skin:'#ddb68b',hair:'#47313c',window:'#b0d4ce'},
isometric:{bg:'#253c38',wall:'#6a887d',light:'#aec1a0',stone:'#8aa18c',floor:'#abac85',seam:'#778d72',wood:'#6b7554',woodLight:'#b4b48a',woodDark:'#3b5848',gold:'#c2b781',paper:'#e2d6ab',rug:'#796653',rugLight:'#c4aa7b',ink:'#35594c',cloth:'#7c8993',skin:'#c7a88d',hair:'#564d43',window:'#b6d3c3'},
rpg:{bg:'#21292b',wall:'#5d6968',light:'#9ba58e',stone:'#859381',floor:'#9a895f',seam:'#625e45',wood:'#77573c',woodLight:'#c29e5b',woodDark:'#3b3d31',gold:'#ccb76d',paper:'#ead8a0',rug:'#82504d',rugLight:'#c1a171',ink:'#364333',cloth:'#7c8471',skin:'#cfac83',hair:'#544b40',window:'#b8c8a4'},
chiaroscuro:{bg:'#161e1b',wall:'#3f5049',light:'#859079',stone:'#59685a',floor:'#6d7159',seam:'#353e30',wood:'#63533d',woodLight:'#a8905b',woodDark:'#292f24',gold:'#bda36a',paper:'#cebb8c',rug:'#5f3f37',rugLight:'#9b8054',ink:'#222f26',cloth:'#747d6b',skin:'#bea17f',hair:'#50483d',window:'#dfcc95'},
engraving:{bg:'#34372f',wall:'#a3a18a',light:'#e3d9b8',stone:'#c0bba0',floor:'#b9ae8a',seam:'#6c705d',wood:'#8b846a',woodLight:'#cbc09d',woodDark:'#555c4b',gold:'#cfc39e',paper:'#ece2c4',rug:'#8c8a70',rugLight:'#d2c7a0',ink:'#3e4b3d',cloth:'#7c8772',skin:'#c4b391',hair:'#60644f',window:'#e8dfbe'},
tapestry:{bg:'#2b3540',wall:'#536c76',light:'#9bad9e',stone:'#70858a',floor:'#82795e',seam:'#514f40',wood:'#785c46',woodLight:'#b39365',woodDark:'#403b34',gold:'#c9ad6d',paper:'#d4c28e',rug:'#92544e',rugLight:'#d0ad6e',ink:'#334a4a',cloth:'#82948c',skin:'#c8ac87',hair:'#5f5143',window:'#b4c7aa'},
storybook:{bg:'#404b3a',wall:'#899c78',light:'#d2d6a7',stone:'#a4b38b',floor:'#b3a578',seam:'#8c9068',wood:'#967451',woodLight:'#d1ae75',woodDark:'#6c6544',gold:'#d4bd80',paper:'#f1e2b3',rug:'#b58263',rugLight:'#e2c58d',ink:'#536c4a',cloth:'#819c8b',skin:'#d4b793',hair:'#76634c',window:'#d7dfbd'},
palatial:{bg:'#313d38',wall:'#7b8779',light:'#d2cfac',stone:'#a7ac96',floor:'#b3b49c',seam:'#838e77',wood:'#7d6b54',woodLight:'#c8b48c',woodDark:'#4e5647',gold:'#cdbb85',paper:'#e9dfbd',rug:'#7d6260',rugLight:'#cbb58c',ink:'#455d4e',cloth:'#7c8a89',skin:'#c5aa8b',hair:'#5c5144',window:'#d8e0c7'},
graphic:{bg:'#172f32',wall:'#385c5b',light:'#87a28a',stone:'#5b7e6d',floor:'#a59c72',seam:'#6f7959',wood:'#825d43',woodLight:'#d0a46d',woodDark:'#263f37',gold:'#d9ba78',paper:'#eaddaa',rug:'#a36251',rugLight:'#dfb17d',ink:'#173a36',cloth:'#729386',skin:'#ceae8a',hair:'#424e40',window:'#c6d8ad'}
};
let ctx,P,V,seed=1;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function r(x,y,w,h,col){ctx.fillStyle=col;ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
function path(points,col,stroke){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=col;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.3;ctx.stroke();}}
function line(points,col,width=1){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();}
function ellipse(x,y,a,b,col){ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,Math.PI*2);ctx.fill();}
function box(x,y,w,h,depth=14){const o=V.outline?P.ink:null;if(V.theme==='graphic'){path([[x,y],[x+w,y],[x+w+depth,y-depth],[x+depth,y-depth]],P.woodLight,o);r(x,y,w,h,P.wood);path([[x+w,y],[x+w+depth,y-depth],[x+w+depth,y+h-depth],[x+w,y+h]],P.woodDark,o);}else{path([[x,y],[x+w,y],[x+w+depth,y-depth*.6],[x+depth,y-depth*.6]],P.woodLight,o);r(x,y,w,h,P.wood);path([[x+w,y],[x+w+depth,y-depth*.6],[x+w+depth,y+h-depth*.6],[x+w,y+h]],P.woodDark,o);if(V.outline){line([[x,y+h],[x,y],[x+w,y],[x+w,y+h]],P.ink,2);}}
r(x+3,y+3,w-6,2,P.gold);r(x+3,y+h-5,w-6,3,P.woodDark);
if(V.density>1){for(let i=0;i<w/9;i++)r(x+6+i*9,y+8,1,Math.max(2,h-15),P.woodDark+'35');}
if(V.theme==='engraving'){for(let i=0;i<w;i+=5)line([[x+i,y+h-6],[x+Math.min(w-5,i+15),y+5]],P.ink+'88',.6);}
}
function motif(x,y,s,col){if(V.theme==='graphic'){path([[x,y-s],[x+s,y],[x,y+s],[x-s,y]],col);return;}for(let i=0;i<4;i++){const a=i*Math.PI/2;ellipse(x+Math.cos(a)*s*.55,y+Math.sin(a)*s*.55,s*.42,s*.22,col);}r(x-1,y-1,2,2,P.gold);}
function trim(x,y,w,h){line([[x,y+h],[x,y],[x+w,y],[x+w,y+h],[x,y+h]],P.gold,1);for(const xx of[x+7,x+w-7])for(const yy of[y+6,y+h-6])motif(xx,yy,3,P.woodLight);}
function shelf(x,y,w,h){box(x,y,w,h,12);const count=V.theme==='classic'?3:V.theme==='palatial'?5:4;for(let j=0;j<count;j++){const sy=y+10+(h-15)/count*j;r(x+8,sy,w-16,(h-20)/count-5,P.woodDark);let xx=x+12;while(xx<x+w-15){const ww=3+Math.floor(rand()*6),hh=10+rand()*(h/count-12);r(xx,sy+(h-20)/count-hh-5,ww,hh,[P.cloth,P.rug,P.gold,P.light][Math.floor(rand()*4)]);r(xx,sy+(h-20)/count-hh,ww,1,P.paper);xx+=ww+2;}r(x+5,sy+(h-20)/count-3,w-10,3,P.woodLight);}r(x-4,y-7,w+9,7,P.gold);if(V.density>1)trim(x+3,y+3,w-6,h-6);}
function table(x,y,w,h,type='desk'){const curved=V.theme==='storybook';if(curved)ellipse(x+w/2,y,w/2+7,16,P.woodLight);box(x,y,w,h,13);for(const xx of[x+8,x+w-16]){if(curved)path([[xx,y+h-2],[xx+8,y+h],[xx+3,y+h+30],[xx-5,y+h+30]],P.woodDark);else r(xx,y+h-3,7,30,P.woodDark);}if(V.density>1)trim(x+6,y+11,w-12,Math.max(12,h-20));
if(type==='scroll'){r(x+16,y-4,43,h+25,P.paper);for(let j=0;j<8;j++)r(x+21,y+4+j*7,27-j%3*5,1,P.woodDark+'88');r(x+12,y+h+20,51,5,P.gold);}else{r(x+12,y-9,42,28,P.paper);for(let j=0;j<4;j++)r(x+17,y-3+j*5,30-j%2*8,1,P.woodDark+'99');r(x+w-24,y-2,10,9,P.ink);path([[x+w-20,y],[x+w-12,y-25],[x+w-8,y-29],[x+w-11,y-14]],P.paper);}}
function candle(x,y){for(const dx of[-10,0,10]){r(x+dx,y-8,3,13,P.paper);r(x+dx,y-14,3,6,P.gold);r(x+dx+1,y-13,1,3,'#fff0bc');}r(x-11,y+4,25,3,P.gold);r(x,y+4,3,16,P.gold);r(x-7,y+19,17,3,P.woodLight);}
function plant(x,y){box(x-10,y,20,20,5);for(let j=0;j<7;j++){const dx=(j-3)*7,dy=12+rand()*18;path([[x,y+3],[x+dx-5,y-dy],[x+dx,y-dy-6],[x+dx+4,y-dy+3]],j%2?P.ink:P.cloth);}}
function frame(x,y,w,h){box(x,y,w,h,6);r(x+5,y+5,w-10,h-10,P.paper);if(V.theme==='tapestry'){r(x+8,y+8,w-16,h-16,P.rug);for(let j=0;j<4;j++)motif(x+w/2,y+16+j*15,7,P.gold);}else{path([[x+10,y+h*.35],[x+w*.35,y+10],[x+w*.59,y+h*.36],[x+w*.4,y+h*.6],[x+w*.8,y+h*.76],[x+w*.3,y+h-10]],P.cloth);line([[x+w*.2,y+h*.25],[x+w*.6,y+h*.7]],P.ink,1);for(let j=0;j<6;j++)r(x+9,y+12+j*9,w-18,1,P.woodDark+'22');}trim(x+2,y+2,w-4,h-4);}
function person(x,y,scale=1){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);const hh=V.head===3?60:V.head===3.5?69:V.head===4?78:V.head===5?94:106;const head=hh/V.head,body=hh-head-23,shoulder=V.head<=3.5?14:11;
ellipse(2,1,18,5,P.ink+'66');const o=V.outline?P.ink:null;
path([[-8,-23],[-1,-23],[-1,-3],[-9,-3]],P.woodDark,o);path([[3,-23],[10,-23],[10,-3],[3,-3]],P.woodDark,o);r(-10,-4,10,4,P.ink);r(3,-4,10,4,P.ink);
const neck=-hh+head+4;path([[-shoulder+4,neck], [shoulder-4,neck],[shoulder+1,-26],[shoulder+3,-20],[-shoulder-3,-20]],P.cloth,o);
r(-shoulder+3,neck+7,3,body-14,P.light+'88');r(2,neck+7,1,body-7,P.gold);for(let j=0;j<4;j++)r(4,neck+12+j*8,1,1,P.paper);
path([[-shoulder,neck+4],[-shoulder-5,neck+8],[-shoulder-4,-32],[-shoulder,-32]],P.cloth,o);path([[shoulder,neck+4],[shoulder+5,neck+8],[shoulder+4,-32],[shoulder,-32]],P.cloth,o);r(-shoulder-4,-33,4,5,P.skin);r(shoulder,-33,4,5,P.skin);
const hw=head*.66;path([[-hw/2,-hh+3],[-hw/2+3,-hh],[hw/2-2,-hh],[hw/2+1,-hh+4],[hw/2,-hh+head-3],[hw/2-3,-hh+head],[-hw/2+3,-hh+head],[-hw/2,-hh+head-4]],P.skin,o);
r(-hw/2,-hh+1,hw,5,P.hair);r(-hw/2,-hh+4,2,head*.4,P.hair);r(hw/2-2,-hh+4,2,head*.3,P.hair);r(-hw/2+2,-hh,hw-4,2,P.hair);
const eyeY=-hh+head*.52;r(-hw*.24,eyeY,1.5,1.5,P.ink);r(hw*.18,eyeY,1.5,1.5,P.ink);r(0,eyeY+3,1,2,P.woodLight);r(-1,-hh+head-4,3,1,P.rug+'99');path([[-4,neck],[0,neck+7],[4,neck]],P.paper);
if(V.theme==='engraving'){for(let j=0;j<body-5;j+=4)line([[-shoulder+3,neck+j],[shoulder-2,neck+j+8]],P.ink+'aa',.5);}
ctx.restore();return hh*scale;}
function rug(x,y,w,h,straight=false){const points=straight?[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]:[[x+30,y],[x+w-30,y],[x+w,y+h],[x,y+h]];path(points,P.gold);ctx.save();ctx.beginPath();points.forEach(([xx,yy],i)=>i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy));ctx.closePath();ctx.clip();r(x+6,y+5,w-12,h-10,P.rug);if(V.theme==='classic'||V.theme==='graphic'){for(let j=0;j<3;j++)path([[x+w/2,y+18+j*12],[x+w-25-j*20,y+h/2],[x+w/2,y+h-18-j*12],[x+25+j*20,y+h/2]],j%2?P.rug:P.rugLight);}else{for(let yy=y+14;yy<y+h-8;yy+=V.density>=3?9:16)for(let xx=x+12;xx<x+w-10;xx+=15)motif(xx,yy,2,P.rugLight+'88');for(let j=0;j<3;j++){ctx.strokeStyle=P.rugLight;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(x+w/2,y+h/2,28+j*12,37+j*15,0,0,7);ctx.stroke();}}ctx.restore();}
function roomFront(){const wallH=V.theme==='palatial'?190:V.theme==='classic'?140:160;
r(0,0,960,600,P.bg);r(0,wallH,960,600-wallH,P.floor);for(let yy=wallH;yy<600;yy+=V.theme==='classic'?34:24)for(let xx=0;xx<960;xx+=60){r(xx+(Math.floor(yy/24)%2)*30,yy,58,22,P.floor);line([[xx,yy],[xx+59,yy]],P.seam,1);if(V.density>1)r(xx+7,yy+5,35,.6,P.light+'33');}
r(0,0,960,wallH,P.wall);for(let y=10;y<wallH;y+=23)for(let x=0;x<960;x+=54){r(x+(y%46?27:0),y,51,21,P.stone+'77');if(V.density>2){r(x+3,y+2,40,.5,P.light+'66');r(x+5,y+19,42,.5,P.ink+'66');}}
r(0,wallH-10,960,7,P.gold);r(0,wallH-3,960,9,P.woodDark);r(0,0,960,8,P.gold);r(0,8,960,5,P.woodDark);
const columns=V.theme==='palatial'?[22,175,300,650,785,925]:[25,266,685,925];for(const x of columns){r(x,14,15,wallH-29,P.light);r(x+3,20,4,wallH-45,P.stone);r(x-7,14,30,7,P.gold);r(x-5,wallH-22,25,10,P.gold);if(V.density>2)for(let yy=27;yy<wallH-23;yy+=7)r(x+11,yy,1,3,P.woodDark);}
if(V.theme==='chiaroscuro'){frame(390,30,135,93);windowFrame(65,20,130,126);windowFrame(735,21,130,126);}else{windowFrame(365,23,231,wallH-40);frame(65,31,155,wallH-62);frame(734,31,143,wallH-62);}
if(V.theme==='tapestry'){for(let x=0;x<960;x+=16){motif(x+8,wallH-26,4,P.gold);} }
rug(190,wallH+73,560,300,V.theme==='graphic');
const objects=[{y:335,draw:()=>shelf(55,wallH+20,156,145)},{y:275,draw:()=>frame(748,wallH+33,130,100)},{y:354,draw:()=>table(320,wallH+137,185,65)},{y:486,draw:()=>table(720,wallH+270,130,51,'scroll')},{y:480,draw:()=>table(115,wallH+258,87,43,'desk')},{y:310,draw:()=>{box(591,wallH+50,98,43);candle(640,wallH+43);}},{y:480,draw:()=>{ellipse(600,wallH+310,29,29,P.window);path([[585,wallH+290],[604,wallH+289],[598,wallH+309],[617,wallH+318],[593,wallH+333]],P.cloth);r(598,wallH+338,4,17,P.gold);r(578,wallH+355,44,5,P.woodDark);}},{y:wallH+310,draw:()=>person(557,wallH+310,.95)}];
if(V.theme==='palatial'){for(const x of[235,690])objects.push({y:wallH+100,draw:()=>{box(x,wallH+10,31,70);candle(x+15,wallH-8);}});}
if(V.theme==='storybook'){objects.push({y:wallH+200,draw:()=>plant(245,wallH+162)});objects.push({y:wallH+300,draw:()=>{box(860,wallH+235,54,53);plant(885,wallH+223);}});}
objects.sort((a,b)=>a.y-b.y).forEach(o=>o.draw());for(const x of[20,900]){box(x,510,40,62);plant(x+19,503);}if(V.theme==='graphic'){path([[0,600],[0,410],[34,424],[55,600]],P.ink);path([[960,600],[960,410],[928,424],[906,600]],P.ink);}
}
function windowFrame(x,y,w,h){if(V.theme==='storybook'){ellipse(x+w/2,y+20,w/2+9,28,P.woodDark);}r(x-7,y-7,w+14,h+14,P.woodDark);r(x-3,y-3,w+6,h+6,P.gold);r(x,y,w,h,P.window);path([[x,y+h*.75],[x+w*.25,y+h*.42],[x+w*.52,y+h*.7],[x+w*.78,y+h*.37],[x+w,y+h*.66],[x+w,y+h],[x,y+h]],P.stone);for(let i=1;i<4;i++)r(x+w*i/4,y,3,h,P.gold);r(x,y+h*.5,w,3,P.gold);for(const xx of[x-27,x+w+7]){r(xx,y-5,20,h+11,P.rug);for(let j=0;j<4;j++)r(xx+j*5,y-5,2,h+7,P.rugLight+'55');}r(x-31,y-10,w+62,6,P.gold);}
function topRoom(){r(0,0,960,600,P.bg);r(55,38,850,520,P.wall);r(78,91,804,444,P.floor);for(let y=95;y<530;y+=24)for(let x=80;x<879;x+=28){r(x,y,26,22,((x+y)/4|0)%2?P.floor:P.light+'77');}r(59,40,840,17,P.gold);r(59,57,840,27,P.stone);for(const x of[58,881])r(x,56,22,480,P.stone);rug(253,190,450,294,true);
for(const x of[103,230,637,764])shelf(x,92,89,57);frame(400,53,150,47);table(336,270,220,24);r(348,232,194,39,P.woodLight);r(365,238,57,28,P.paper);r(510,238,20,20,P.cloth);for(const[x,y]of[[130,315],[735,312],[740,450]]){table(x,y,90,23,'scroll');}plant(140,205);plant(810,205);person(593,411,.82);for(let i=0;i<6;i++){box(320+i*48,480,32,12,5);}r(60,534,839,18,P.gold);}
const iso=(x,y,z=0)=>[480+(x-y)*.85,192+(x+y)*.42-z];
function isoCube(x,y,w,d,h,top=P.woodLight,left=P.wood,right=P.woodDark){const a=iso(x,y,h),b=iso(x+w,y,h),cc=iso(x+w,y+d,h),dd=iso(x,y+d,h),ab=iso(x,y),bb=iso(x+w,y),cb=iso(x+w,y+d),db=iso(x,y+d);path([a,b,cc,dd],top);path([dd,cc,cb,db],left);path([b,cc,cb,bb],right);}
function isoRoom(){r(0,0,960,600,P.bg);path([iso(0,0),iso(430,0),iso(430,430),iso(0,430)],P.floor);for(let x=0;x<430;x+=33)for(let y=0;y<430;y+=33){path([iso(x,y),iso(x+31,y),iso(x+31,y+31),iso(x,y+31)],(Math.floor(x/33)+Math.floor(y/33))%2?P.floor:P.light+'99');}
path([iso(0,0),iso(0,0,145),iso(430,0,145),iso(430,0)],P.wall);path([iso(0,0),iso(0,0,145),iso(0,430,145),iso(0,430)],P.stone);line([iso(0,430,145),iso(0,0,145),iso(430,0,145)],P.gold,8);
for(let x=20;x<400;x+=50){line([iso(x,0,130),iso(x,0,12)],P.light,2);line([iso(0,x,130),iso(0,x,12)],P.light,2);}path([iso(90,0,37),iso(90,0,119),iso(200,0,119),iso(200,0,37)],P.window);for(let x=110;x<200;x+=22)line([iso(x,0,37),iso(x,0,119)],P.gold,2);
path([iso(100,100,1),iso(330,100,1),iso(330,330,1),iso(100,330,1)],P.rug);for(let x=110;x<325;x+=20)for(let y=110;y<325;y+=20){const [xx,yy]=iso(x,y,1);motif(xx,yy,2,P.gold);}
const objects=[{d:160,f:()=>{isoCube(20,70,28,105,100);for(let y=80;y<170;y+=11)for(let z=20;z<95;z+=22){const [xx,yy]=iso(45,y,z);r(xx,yy,4,12,[P.gold,P.cloth,P.rug][Math.floor(y)%3]);}}},{d:280,f:()=>isoCube(260,15,90,27,55)},{d:360,f:()=>{isoCube(145,170,125,56,42);const a=iso(170,180,44),b=iso(215,180,44),cc=iso(215,209,44),d=iso(170,209,44);path([a,b,cc,d],P.paper);}},{d:600,f:()=>{const p=iso(315,280);person(p[0],p[1],.9);}},{d:500,f:()=>isoCube(35,315,65,35,40)},{d:700,f:()=>isoCube(310,340,83,40,44)}];objects.sort((a,b)=>a.d-b.d).forEach(o=>o.f());line([iso(0,430),iso(430,430),iso(430,0)],P.gold,6);}
function tapestryRoom(){roomFront();for(let x=7;x<956;x+=10){r(x,15,2,560,P.paper+'06');}for(let y=7;y<600;y+=10)r(0,y,960,1,P.ink+'25');for(let x=18;x<950;x+=25){motif(x,580,5,P.gold);motif(x,20,4,P.gold);}}
function storyRoom(){ctx.save();ctx.translate(0,9);roomFront();ctx.restore();for(let i=0;i<35;i++){const x=rand()*950,y=170+rand()*400;motif(x,y,1,P.paper+'66');}}
function classicRoom(){
 r(0,0,960,600,P.bg);r(45,28,870,545,P.ink);r(61,46,838,500,P.floor);
 for(let y=48;y<550;y+=32)for(let x=64;x<900;x+=48){r(x,y,45,29,(Math.floor(x/48)+Math.floor(y/32))%2?P.floor:P.woodLight);}
 r(45,28,870,100,P.wall);for(let x=48;x<915;x+=32)r(x,30,29,92,P.stone+'77');r(45,119,870,11,P.gold);
 windowFrame(95,48,120,60);windowFrame(740,48,120,60);shelf(276,56,160,111);shelf(470,56,160,111);
 rug(140,216,680,275,true);table(391,273,180,66);box(467,202,35,47);person(324,410,1.05);
 for(const [x,y]of[[99,215],[783,216],[98,430],[783,429]]){table(x,y,76,36,'scroll');}
 plant(207,207);plant(727,207);r(46,549,869,24,P.woodDark);for(let x=47;x<915;x+=26)r(x,551,22,8,P.gold);
}
function wovenRoom(){
 r(0,0,960,600,P.bg);r(18,20,924,560,P.wall);trim(24,26,912,548);
 for(let x=38;x<935;x+=23){motif(x,39,5,P.gold);motif(x,560,5,P.gold);}
 for(let y=61;y<546;y+=22){motif(40,y,4,P.gold);motif(922,y,4,P.gold);}
 r(68,66,824,245,P.rug);for(let x=72;x<889;x+=12)r(x,70,1,233,P.rugLight+'55');
 // A sequence of decorative arches, with no naturalistic vanishing point.
 for(const x of[90,338,586]){path([[x,294],[x,153],[x+22,113],[x+76,85],[x+130,113],[x+153,153],[x+153,294]],P.gold);path([[x+8,286],[x+8,156],[x+28,121],[x+76,96],[x+123,121],[x+145,156],[x+145,286]],P.ink);}
 r(117,149,98,132,P.wall);for(let y=160;y<276;y+=17)motif(166,y,6,P.gold);
 windowFrame(366,141,100,129);frame(613,150,100,130);
 r(68,320,824,223,P.floor);for(let x=75;x<885;x+=26)for(let y=326;y<540;y+=22){motif(x,y,5,(x+y)%3?P.gold:P.light);}
 rug(242,341,476,183,true);shelf(91,323,113,157);table(322,385,150,53);table(737,382,83,48,'scroll');person(567,488,1.13);
 for(const x of[249,683]){r(x,293,4,86,P.gold);candle(x+1,288);}for(let y=0;y<600;y+=6)r(18,y,924,1,P.ink+'13');
}
function cottageRoom(){
 r(0,0,960,600,P.bg);path([[60,103],[138,37],[811,49],[918,128],[916,556],[43,553]],P.wall);
 path([[63,206],[902,225],[916,555],[43,553]],P.floor);for(let y=228;y<550;y+=29){line([[52,y],[908,y+(y%3)*4]],P.seam,1);for(let x=80;x<900;x+=130)line([[x+(y%7)*4,y],[x+(y%7)*4,y+26]],P.seam,1);}
 path([[68,111],[138,49],[810,61],[909,135],[904,148],[806,76],[143,65],[76,124]],P.woodDark);
 for(const x of[79,306,626,884])path([[x,111],[x+13,113],[x+22,236],[x+7,235]],P.wood);
 ellipse(476,145,86,77,P.woodDark);ellipse(476,145,76,66,P.window);path([[410,161],[441,139],[481,171],[513,137],[546,167],[533,194],[425,193]],P.stone);r(473,80,4,131,P.woodLight);r(404,143,144,4,P.woodLight);
 // Wavy oval carpet and rounded furniture avoid the rectilinear hall silhouette.
 ellipse(490,401,293,124,P.gold);ellipse(490,401,283,116,P.rug);for(let i=0;i<32;i++){const a=i/32*6.28;motif(490+Math.cos(a)*265,401+Math.sin(a)*97,4,P.rugLight);}
 shelf(108,228,129,160);plant(279,291);table(385,333,176,66);table(717,402,108,44,'scroll');person(605,457,.95);
 ellipse(322,451,39,16,P.woodDark);ellipse(322,445,39,16,P.woodLight);r(296,453,6,35,P.woodDark);r(345,453,6,35,P.woodDark);
 for(let i=0;i<7;i++){r(719+i*13,269-i%2*4,8,19,[P.cloth,P.rug,P.gold][i%3]);r(719+i*13,274-i%2*4,8,1,P.paper);}box(713,291,110,55);plant(118,491);plant(863,287);candle(573,323);
}
function palaceRoom(){
 r(0,0,960,600,P.bg);r(18,0,924,198,P.wall);r(18,198,924,400,P.floor);
 // Long marble perspective with a central runner.
 for(let row=0;row<11;row++){const y=198+row*36;for(let col=0;col<16;col++){const x=20+col*60+(row%2)*30;path([[x,y],[x+58,y],[x+65,y+34],[x+2,y+34]],(row+col)%2?P.light:P.stone);line([[x+10,y+12],[x+29,y+5],[x+45,y+20]],P.seam+'55',.6);}}
 for(const[x,w]of[[240,80],[352,110],[494,110],[636,80]]){windowFrame(x,36,w,127);}
 for(const x of[36,177,321,465,609,753,895]){r(x,14,17,194,P.light);r(x+3,22,3,174,P.gold);r(x+11,22,2,174,P.stone);for(let y=34;y<185;y+=7)r(x+7,y,1,3,P.seam);r(x-10,8,37,9,P.gold);r(x-5,17,27,7,P.woodLight);r(x-10,198,38,13,P.gold);motif(x+8,28,10,P.light);}
 for(let x=30;x<940;x+=12){r(x,2,5,4,P.gold);r(x+2,7,2,4,P.woodLight);}
 rug(316,229,330,352);shelf(62,221,128,150);shelf(772,221,128,150);
 table(371,315,211,73);person(495,470,.98);for(const[x,y]of[[235,276],[688,276],[234,465],[686,465]]){box(x,y,28,60);candle(x+14,y-12);}
 table(110,455,113,45,'scroll');table(744,455,113,45);for(const x of[65,865])plant(x,486);
 // Gilt ceiling chandelier rendered as a foreground object.
 line([[480,0],[480,62]],P.gold,2);ellipse(480,64,54,10,P.gold);ellipse(480,61,50,8,P.wall);for(let i=0;i<9;i++){const a=i/9*6.28,xx=480+Math.cos(a)*50,yy=63+Math.sin(a)*8;r(xx,yy-12,3,12,P.paper);r(xx,yy-16,2,4,P.gold);line([[xx,yy+2],[480,90]],P.gold,1);}motif(480,93,7,P.gold);
}
function graphicRoom(){
 r(0,0,960,600,P.bg);path([[0,0],[960,0],[960,200],[0,258]],P.wall);path([[0,258],[960,200],[960,600],[0,600]],P.floor);
 // Stepped architecture and a bold single diagonal composition.
 for(let x=20;x<960;x+=105){path([[x,25],[x+17,25],[x+17,196],[x-8,198]],P.woodDark);r(x+2,34,3,152,P.gold);}
 path([[303,24],[641,24],[641,49],[681,49],[681,168],[270,190],[270,49],[303,49]],P.gold);path([[319,39],[625,39],[625,64],[663,64],[663,156],[288,177],[288,64],[319,64]],P.window);
 for(let i=0;i<7;i++)line([[319+i*48,42],[319+i*48,167]],P.ink,5);
 path([[121,335],[692,254],[860,453],[237,572]],P.ink);path([[139,337],[685,273],[831,444],[244,549]],P.rug);for(let i=0;i<4;i++)line([[180+i*18,352+i*18],[661,301+i*19],[785-i*19,438]],P.gold,3);
 shelf(25,253,125,174);frame(782,211,127,104);table(310,363,287,55);table(684,484,125,39,'scroll');person(654,430,.98);box(207,245,71,48);candle(243,239);
 path([[0,600],[0,470],[55,433],[93,600]],P.ink);path([[960,600],[960,386],[914,405],[861,600]],P.ink);
}
function postprocess(canvas){const im=ctx.getImageData(0,0,canvas.width,canvas.height),d=im.data,step=V.theme==='classic'?32:V.theme==='graphic'?32:V.theme==='engraving'?42:V.theme==='chiaroscuro'?12:16;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const i=(y*canvas.width+x)*4;let shade=1;if(V.theme==='chiaroscuro'){const light=Math.max(0,1-Math.hypot(x/canvas.width-.14,y/canvas.height-.22));shade=.48+light*.75;}if(V.theme==='engraving'){const gray=d[i]*.3+d[i+1]*.59+d[i+2]*.11;d[i]=gray;d[i+1]=gray*.98;d[i+2]=gray*.85;if((x+y)%5===0)shade=.82;}for(let k=0;k<3;k++)d[i+k]=Math.max(0,Math.min(255,Math.round(d[i+k]*shade/step)*step));d[i+3]=255;}ctx.putImageData(im,0,0);}
window.renderOfficeDesign=function(index,canvas,portrait){V=variants[index];P=palettes[V.theme];seed=2026;canvas.width=V.res;canvas.height=Math.round(V.res*.625);ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.setTransform(V.res/960,0,0,V.res/960,0,0);if(V.theme==='classic')classicRoom();else if(V.projection==='iso')isoRoom();else if(V.projection==='top')topRoom();else if(V.projection==='tapestry')wovenRoom();else if(V.projection==='storybook')cottageRoom();else if(V.theme==='palatial')palaceRoom();else if(V.theme==='graphic')graphicRoom();else roomFront();postprocess(canvas);
if(portrait){portrait.width=96;portrait.height=144;ctx=portrait.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.setTransform(1,0,0,1,0,0);r(0,0,96,144,P.bg);r(5,5,86,134,P.wall);seed=2026;person(48,129,V.head>=5?1.04:1.45);postprocess(portrait);}}
})();
