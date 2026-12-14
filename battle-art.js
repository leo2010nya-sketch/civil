(function(root){
'use strict';
/* 战场和沙盘共用四色兵种图集。 */
const B=root.CivilBattle;
const TILT=.62,RES=1,SPRITE=.5,MARGIN=520;
/* 精灵在屏幕上的高度（像素），用于选择视觉层级。 */
const spriteHeight=scale=>34*SPRITE*scale;

const OUT='#171310';
const C={
  outline:OUT,skin:'#dcae85',skin2:'#b8835f',steel:'#cbd4d6',steel2:'#8b979c',steel3:'#eef3f2',
  leather:'#6d4a2d',wood:'#8a6236',wood2:'#5d4326',gold:'#d9b45e',hair:'#3a2a1e',bone:'#e8e2cf'
};
const SIDES=[
  {cloth:'#3f729c',cloth2:'#2a4d6c',trim:'#e9dbab',accent:'#a9cde9',horse:'#6d5038',horse2:'#4d3826',paper:'#2f4f63',paper2:'#4a7892',ink:'#c9dce8'},
  {cloth:'#9c4340',cloth2:'#6d2c2a',trim:'#e9c674',accent:'#e3a49d',horse:'#5b4632',horse2:'#3d2f22',paper:'#5c312e',paper2:'#8a4a44',ink:'#e3b7ae'}
];

/* ------------------------------------------------------------ 像素工具 --- */
function R(g,x,y,w,h,col){g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function line(g,x0,y0,x1,y1,color,w=1){
  x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
  const dx=Math.abs(x1-x0),dy=Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;
  let err=dx-dy,x=x0,y=y0;
  g.fillStyle=color;
  for(let i=0;i<400;i++){
    g.fillRect(x,y,w,w);
    if(x===x1&&y===y1)break;
    const e2=err*2;
    if(e2>-dy){err-=dy;x+=sx;}
    if(e2<dx){err+=dx;y+=sy;}
  }
}

const spriteCache=new Map();
const atlas=typeof Image==='undefined'?null:new Image();
if(atlas)atlas.src='assets/battle-units.png';
const slots=['infantry','spearman','archer','shield','axeman','heavy','knight','levy','armored','longbowman','spearshield','cavalry'];
function atlasFrame(index,side,action,frame){
  const key='atlas:'+index+':'+side+':'+action+':'+frame;
  if(spriteCache.has(key))return spriteCache.get(key);
  const tile=document.createElement('canvas');
  const mounted=index===6||index===11;
  tile.width=mounted?156:128;
  tile.height=mounted?156:136;
  const g=tile.getContext('2d');
  const x=index%4*240+side%2*120,y=Math.floor(index/4)*256+Math.floor(side/2)*128;
  g.imageSmoothingEnabled=false;
  g.translate(tile.width/2,tile.height);
  if(action==='dead'){
    g.translate(-48,-2);
    g.rotate(Math.PI/2);
    g.scale(.38,.9);
    g.translate(-32,0);
  }
  const walk=action==='walk',phase=frame*Math.PI/4;
  const swing=walk?Math.sin(phase):0;
  const lift=walk?Math.round(Math.abs(swing)*(mounted?6:3)):
    action==='idle'?Math.round(1.5-1.5*Math.cos(phase)):0;
  const ranged=index===2||index===9;
  const weight=action==='attack'?[.6,1,.92,.68,.42,.18,.06,0][frame]:0;
  const lean=Math.round(weight*(ranged?-5:mounted?7:10)+swing*2);
  // 以腰部为支点，保持上身与下肢相连。
  g.save();
  g.translate(0,-18);
  g.transform(1,0,-lean/90,1+lift/106,0,0);
  g.drawImage(atlas,x,y,120,106,-60,-106,120,106);
  g.restore();
  for(let leg=0;leg<2;leg++){
    const sign=leg?1:-1;
    const rise=walk?Math.max(0,Math.round(sign*Math.cos(phase)*(mounted?7:5))):0;
    const reach=Math.round(sign*swing*(mounted?8:5));
    g.save();
    g.translate(0,-18);
    g.transform(1,0,reach/22,1-rise/22,0,0);
    g.drawImage(atlas,x+leg*60,y+106,60,22,leg*60-60,0,60,22);
    g.restore();
  }
  spriteCache.set(key,tile);
  return tile;
}
function spriteFor(type,side,action,frame){
  const index=slots.indexOf(type);
  if(atlas?.naturalWidth&&index>=0)return atlasFrame(index,side,action,frame);
  type=B.artOf?B.artOf(type):type;
  const key=type+':'+side+':'+action+':'+frame;
  let sprite=spriteCache.get(key);
  if(sprite)return sprite;
  const horse=type==='knight';
  sprite=document.createElement('canvas');
  sprite.width=horse?44:32;
  sprite.height=horse?44:34;
  const g=sprite.getContext('2d');
  g.imageSmoothingEnabled=false;
  const P=Object.assign({},C,SIDES[side]);
  if(action==='dead')drawDead(g,P,type,horse);
  else if(horse)drawKnight(g,P,action,frame);
  else drawFoot(g,P,type,action,frame);
  spriteCache.set(key,sprite);
  return sprite;
}

function drawHead(g,P,type,y){
  R(g,10,y+3,12,12,OUT);
  R(g,11,y+4,10,10,type==='axeman'?C.hair:C.skin);
  if(type==='axeman'){R(g,11,y+9,10,5,C.hair);R(g,12,y+11,8,3,'#4a3626');}
  R(g,13,y+7,1,1,'#231a13');R(g,17,y+7,1,1,'#231a13');
  if(type==='archer'){
    R(g,9,y+1,14,8,OUT);R(g,10,y+2,12,7,P.cloth2);R(g,10,y+2,12,2,P.cloth);
    R(g,20,y-1,2,2,P.trim);R(g,22,y-3,2,2,P.trim);
  }else if(type==='spearman'){
    R(g,9,y,14,7,OUT);R(g,10,y+1,12,5,C.steel);R(g,10,y+1,12,1,C.steel3);
    R(g,15,y+2,2,7,C.steel2);R(g,10,y-3,4,4,P.trim);R(g,9,y-5,2,3,P.cloth);
  }else if(type==='shield'||type==='heavy'){
    R(g,9,y,14,8,OUT);R(g,10,y+1,12,6,C.steel2);R(g,10,y+1,12,1,C.steel);
    R(g,14,y+2,2,5,'#2a2f31');R(g,12,y+3,8,1,'#2a2f31');
  }else if(type==='axeman'){
    R(g,10,y+4,12,3,OUT);R(g,10,y+5,12,1,P.cloth);R(g,21,y+5,2,4,P.cloth2);
  }else{
    R(g,10,y+1,12,5,OUT);R(g,10,y+1,12,4,P.cloth2);R(g,10,y+1,12,1,P.cloth);R(g,15,y-1,2,2,P.trim);
  }
}

function drawFoot(g,P,type,action,frame){
  const bob=action==='idle'?frame:0;
  const y=2+bob;
  const walk=action==='walk'?(frame?2:-2):0;
  const sway=action==='attack'?(frame?0:-1):0;

  if(type==='spearman'){
    if(action==='attack'&&frame===1){
      line(g,18,y+22,30,y+15,C.wood);
      R(g,28,y+12,4,4,OUT);R(g,29,y+12,3,3,C.steel3);line(g,30,y+14,33,y+13,C.steel);
    }else{
      line(g,25+sway,y-2,25+sway,y+30,C.wood);
      R(g,24+sway,y-5,4,5,OUT);R(g,25+sway,y-5,3,4,C.steel);R(g,26+sway,y-4,1,3,C.steel3);
    }
  }
  if(type==='archer'){
    R(g,25,y+6,2,2,C.wood2);R(g,26,y+8,2,2,C.wood2);R(g,26,y+12,2,2,C.wood2);R(g,25,y+20,2,2,C.wood2);
    line(g,27,y+7,27,y+22,'#3a2a1e');
    if(action==='attack'&&frame===1)line(g,27,y+14,33,y+14,C.bone);
  }
  if(type==='axeman'||type==='infantry'||type==='heavy'){
    if(action==='attack'&&frame===1){
      line(g,21,y+20,30,y+11,C.steel3);R(g,29,y+8,3,3,C.steel);
    }else{
      line(g,25,y+10,25,y+26,C.wood2);
      R(g,22,y+9,4,4,C.steel2);R(g,21,y+10,3,2,C.steel3);
    }
    if(type==='axeman'){R(g,20,y+7,5,6,C.steel2);R(g,20,y+7,5,2,C.steel3);R(g,18,y+9,3,4,C.steel2);}
  }

  R(g,11+walk,y+22,4,10,OUT);R(g,12+walk,y+23,3,8,C.leather);R(g,12+walk,y+29,3,2,C.wood2);
  R(g,17-walk,y+22,4,10,OUT);R(g,17-walk,y+23,3,8,C.leather);R(g,17-walk,y+29,3,2,C.wood2);

  R(g,9,y+10,14,13,OUT);
  R(g,10,y+11,12,10,type==='heavy'?C.steel2:P.cloth);
  if(type==='heavy'){R(g,10,y+11,12,2,C.steel);R(g,10,y+17,12,1,C.steel);}
  else R(g,10,y+11,12,3,P.cloth2);
  R(g,10,y+19,12,2,C.leather);R(g,14,y+19,1,2,C.gold);
  if(type==='spearman')R(g,14,y+11,4,2,P.trim);
  R(g,15,y+13,2,6,P.cloth2);

  R(g,7,y+12,4,9,OUT);R(g,8,y+13,3,7,P.cloth2);
  R(g,21,y+12,4,9,OUT);R(g,21,y+13,3,7,P.cloth2);
  R(g,8,y+19,3,2,C.skin2);R(g,21,y+19,3,2,C.skin2);

  drawHead(g,P,type,y+1);

  if(type==='shield'||type==='heavy'){
    R(g,3,y+12,8,13,OUT);R(g,4,y+13,6,11,P.cloth2);R(g,4,y+13,6,1,P.trim);
    R(g,5,y+15,4,7,P.cloth);R(g,6,y+17,2,3,P.trim);
  }
  if(type==='spearman'){R(g,9,y+13,3,6,OUT);R(g,10,y+14,2,4,P.trim);}
}

function drawKnight(g,P,action,frame){
  const step=action==='walk'?(frame?2:-2):0;
  const thrust=action==='attack'?(frame?3:0):0;

  if(action==='attack'&&frame===1){
    line(g,26,20,43,15,C.wood);R(g,40,12,4,4,C.steel3);line(g,42,14,43,13,C.steel);
  }else{
    line(g,24,18,42,4,C.wood);R(g,40,1,4,4,C.steel);R(g,41,2,2,2,C.steel3);
  }

  R(g,9,30+step,3,11,OUT);R(g,9,31+step,2,9,P.horse2);
  R(g,14,30-step,3,11,OUT);R(g,14,31-step,2,9,P.horse2);
  R(g,28,30-step,3,11,OUT);R(g,28,31-step,2,9,P.horse2);
  R(g,33,30+step,3,11,OUT);R(g,33,31+step,2,9,P.horse2);

  R(g,6,19,31,13,OUT);R(g,7,20,29,11,P.horse);R(g,7,20,29,2,P.horse2);
  R(g,8,29,4,4,P.horse2);R(g,34,29,4,4,P.horse2);

  R(g,31,10,9,12,OUT);R(g,32,11,7,10,P.horse);R(g,32,11,7,2,P.horse2);
  R(g,35,6,9,9,OUT);R(g,36,7,7,7,P.horse);R(g,39,9,4,3,P.horse2);
  R(g,38,7,2,2,'#2a2118');R(g,36,6,3,2,P.horse2);
  R(g,33,9,3,8,P.trim);

  R(g,11,17,22,3,P.cloth2);R(g,13,17,17,3,P.trim);R(g,14,17,15,1,P.cloth);

  R(g,17,20,4,9,OUT);R(g,18,21,2,7,C.leather);
  R(g,15,8,12,13,OUT);R(g,16,9,10,11,P.cloth);R(g,16,9,10,2,P.cloth2);
  R(g,16,18,10,2,C.leather);R(g,20,18,1,2,C.gold);
  R(g,13,10,3,8,OUT);R(g,14,11,2,6,P.cloth2);
  R(g,26,10,3,8,OUT);R(g,26,11,2,6,P.cloth2);

  R(g,17,2,11,10,OUT);R(g,18,3,9,8,C.skin);
  R(g,20,6,1,1,'#231a13');R(g,24,6,1,1,'#231a13');
  R(g,16,0,13,6,OUT);R(g,17,1,11,4,C.steel);R(g,17,1,11,1,C.steel3);
  R(g,21,3,2,6,C.steel2);R(g,18,-2,3,3,P.trim);R(g,17,-4,2,3,P.cloth);
  R(g,15,14,7,10,OUT);R(g,16,15,5,8,P.cloth2);R(g,17,16,3,6,P.trim);
}

function drawDead(g,P,type,horse){
  const y=horse?26:24;
  R(g,4,y,24,8,OUT);
  R(g,5,y+1,22,6,P.cloth2);
  R(g,8,y+1,14,2,P.cloth);
  R(g,0,y-2,7,7,OUT);R(g,1,y-1,5,5,C.skin);
  R(g,-1,y-3,9,3,C.steel2);
  R(g,24,y+2,7,4,OUT);R(g,25,y+3,5,2,C.leather);
  if(type==='spearman')line(g,2,y-6,26,y+9,C.wood);
  if(type==='archer')line(g,2,y-6,26,y+9,C.wood2);
  if(type==='shield'){R(g,6,y-6,8,9,OUT);R(g,7,y-5,6,7,P.cloth2);}
  if(horse){R(g,4,y+7,26,4,OUT);R(g,6,y+7,22,2,P.horse2);}
}

/* -------------------------------------------------------------- 地形 --- */
function buildTerrain(kind,field,seed){
  const canvas=document.createElement('canvas');
  const M=MARGIN;
  canvas.width=Math.round((field.w+2*M)*RES);
  canvas.height=Math.round((field.h+2*M)*RES);
  const g=canvas.getContext('2d');
  g.setTransform(RES,0,0,RES,RES*M,RES*M);
  const rng=B.mulberry32(B.seedOf(seed));
  const props=[];
  const W=field.w,H=field.h;
  const dot=(x,y,w,h,col)=>R(g,x,y,w,h,col);
  const X=()=>-M+rng()*(W+2*M),Y=()=>-M+rng()*(H+2*M);

  const town=kind==='urban',snow=kind==='hill',woods=kind==='forest';
  const pick=colors=>colors[Math.floor(rng()*colors.length)];
  const palette=woods?['#244f45','#315e48','#416f4a','#517d50','#749151']:
    snow?['#576785','#7586a0','#98acba','#bccfd4','#e0e9df']:
    ['#64783d','#798f48','#8da150','#a1ac58','#bac56b'];
  const trail=woods?['#46593d','#716942','#87764c']:snow?
    ['#8696a3','#9faaa9','#b7c0ba']:['#9e874e','#c29e5f','#d7b876'];
  const middle=W/2,center=H/2;
  // 逐行描出不规则边缘，保持原来的世界坐标和像素尺度。
  function patch(x,y,w,h,color){
    for(let j=-h;j<h;j+=4){
      const span=w*Math.sqrt(1-j*j/(h*h));
      dot(x-span+rng()*6,y+j,2*span+rng()*6,4,color);
    }
  }
  function add(style,x,y,size=1){
    const tree=style==='oak'||style==='fir';
    const w=tree?30:style==='mill'?66:style==='stall'?58:style==='ruin'?30:82;
    const p={kind:tree?'tree':'house',style,x,y,s:size,w:w*size,h:w*.85*size,seed:rng()};
    props.push(p);
    patch(x+6,y,w*size*.59,13*size,'rgba(21,26,35,.22)');
  }
  if(town){
    dot(-M,-M,W+2*M,H+2*M,'#75665b');
    const stones=['#968372','#918071','#9d8975','#a08d7c'];
    for(let y=-M;y<H+M;y+=16){
      for(let x=-M+(y%32?14:0);x<W+M;x+=32){
        dot(x,y,31,15,pick(stones));
        dot(x+1,y,29,2,'#b09a81');
        dot(x+4,y+5,rng()*13,2,'#94816f');
      }
    }
    // 市集两侧的拱廊与轴线铺装。
    for(const side of [-1,1]){
      for(const offset of [146,408]){
        const x=middle+side*offset;
        dot(x-9,-M,18,H+2*M,'#605955');
        dot(x-4,-M,8,H+2*M,'#b69765');
        for(let y=-M;y<H+M;y+=32)dot(x-4,y,8,10,'#dcc290');
      }
      for(let y=-260;y<H+400;y+=205){
        const x=middle+side*(500+rng()*46);
        for(let i=0;i<5;i++)add('home',x+side*i*106,y+rng()*22,1+rng()*.22);
        add('stall',x-side*137,y+55);
      }
      for(const y of [130,H-96])for(let i=0;i<3;i++)add('stall',middle+side*(185+i*80),y);
    }
    // 青铜镶边的八角日轮，中心保持平坦可通行。
    for(const [r,c] of [[256,'#564f4c'],[248,'#c9a36d'],[240,'#655d57'],[217,'#b69a71'],[210,'#877568'],[112,'#655952'],[102,'#b59665'],[93,'#72645a']]){
      for(let j=-r;j<r;j+=3){
        const w=Math.min(r,r*1.41-Math.abs(j));
        dot(middle-w,center+j,2*w,3,c);
      }
    }
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,r=i%2?134:191;
      for(let d=24;d<r;d+=2){
        const w=20*(1-d/r);
        dot(middle+d*Math.cos(a)-w,center+d*Math.sin(a)-w,2*w+2,2*w+2,i%2?'#a88b61':'#c6a676');
      }
      dot(middle+229*Math.cos(a)-5,center+229*Math.sin(a)-5,10,10,'#d8b97c');
    }
    patch(middle,center,35,35,'#695c51');
    patch(middle,center,24,24,'#c9a569');
  }else{
    dot(-M,-M,W+2*M,H+2*M,palette[2]);
    for(let i=0;i<530;i++)patch(X(),Y(),24+rng()*130,12+rng()*58,pick(palette.slice(1,4)));
    if(snow){
      // 层叠断崖沿山口延伸，崖顶位于战场外侧。
      for(let x=-M;x<W+M;x+=6){
        const edge=100+72*Math.sin(x/145)+32*Math.sin(x/42)+rng()*12;
        const y=edge-135,depth=65+Math.sin(x/22)*19+rng()*16;
        dot(x,-M,6,M+y+depth,pick(palette.slice(0,2)));
        dot(x,-M,6,M+y+depth*.52,'#5d7089');
        dot(x,-M,6,M+y+9,'#c3d6dd');
        dot(x,-M,6,M+y,'#e2eced');
        dot(x,H-edge+80,6,M+100,'#75869e');
        dot(x,H-edge+93,6,M+100,'#dce8ea');
      }
      for(let i=0;i<135;i++)patch(X(),Y(),24+rng()*77,14+rng()*30,palette[4]);
    }else if(!woods){
      for(let row=-1;row<5;row++){
        const y=row*315+20;
        for(const side of [-1,1]){
          const x=side<0?middle-1090:middle+310+rng()*86;
          for(let i=0;i<3;i++){
            const start=x+i*246,h=225+rng()*55;
            dot(start,y,230,h,'#a07839');
            for(let j=0;j<h;j+=12){
              dot(start,y+j,230,10,pick(['#ce9d43','#dfb853','#d3ac4a']));
              for(let z=0;z<40;z++)dot(start+rng()*226,y+j+rng()*6,3,6,pick(['#f1ce68','#b48c39']));
            }
          }
        }
      }
      add('mill',middle-372,center-116,1.35);
      add('mill',middle+430,center+296,1.05);
    }
    function road(horizontal,curve,width){
      const length=horizontal?W:H;
      for(let j=-M;j<length+M;j+=4){
        const p=curve(j),r=width*(1+.12*Math.sin(j*.023));
        for(let k=0;k<3;k++){
          const w=r*(1-k*.19)+rng()*6;
          if(horizontal)dot(j,p-w,4,w*2,trail[k]);
          else dot(p-w,j,w*2,4,trail[k]);
        }
      }
    }
    if(woods){
      for(const side of [-1,1])road(false,y=>middle+side*179*Math.cos((y-center)/218),30);
      for(const side of [-1,1]){
        for(let i=0;i<6;i++){
          const a=(i-2.5)*.46;
          if(i!==2)add('ruin',middle+side*240*Math.cos(a),center+248*Math.sin(a),.78+rng()*.65);
        }
      }
    }else if(snow){
      road(false,y=>middle+137*Math.sin((y-center)/158),60);
    }else{
      road(true,x=>center+96*Math.sin((x-middle)/235),44);
      road(false,y=>middle+130*Math.sin(y/203),24);
    }
    for(let i=0;i<10500;i++){
      const x=X(),y=Y();
      dot(x,y,3+rng()*10,2,pick(['#171c261a','#ffffdd26']));
    }
    for(let i=0;i<(woods?72:snow?48:14);i++){
      const side=i%2?1:-1;
      const x=middle+side*(330+rng()*670),y=Y();
      for(let n=0;n<5;n++){
        const xx=x+rng()*105,yy=y+rng()*115;
        if(!woods&&!snow&&yy%315>14)continue;
        if(props.some(p=>Math.hypot(p.x-xx,p.y-yy)<38))continue;
        add(snow?'fir':'oak',xx,yy,.8+rng()*.68);
      }
    }
    for(let i=0;i<680;i++){
      const x=X(),y=Y();
      for(let j=0;j<6;j++){
        const xx=x+rng()*41,yy=y+rng()*19;
        dot(xx,yy,6,3,palette[1]);
        dot(xx+1,yy-3,3,5,palette[4]);
        if(!snow&&rng()<.18)dot(xx,yy-5,3,3,woods?'#e4b160':'#fff2b6');
      }
    }
  }
  // 不消耗布局随机数。按左上光源绘制分层投影与地表细纹。
  const detail=B.mulberry32(B.seedOf(seed)^0x51ce);
  for(const p of props){
    const tree=p.kind==='tree',r=tree?20*p.s:p.w*.39;
    const length=(p.style==='mill'?74:tree?43:25)*p.s;
    for(let j=0;j<length;j+=3){
      const span=r*(1-j/length*.58);
      dot(p.x+j*.91-span,p.y+j,span*2,3,snow?'#263d6540':'#19231e36');
    }
    dot(p.x-r,p.y-2,r*2,5,'#17172535');
  }
  for(let i=0;i<W*H/260;i++){
    const x=detail()*W,y=detail()*H,w=1+detail()*5;
    dot(x,y,w,1,'#3326381c');
    dot(x,y+1,w,1,snow?'#ffffff54':'#ffedba22');
  }
  /* 与模拟共享的地物：房屋按占地、树按树干 */
  const obstacles=props.filter(p=>p.x>-40&&p.x<W+40&&p.y>-40&&p.y<H+40).flatMap(p=>
    p.kind==='house'?[{x:p.x,y:p.y-p.h*.22,r:p.w*.44}]:p.kind==='tree'?[{x:p.x,y:p.y,r:4+5*p.s}]:[]);
  return {kind,field:{w:W,h:H},margin:M,ground:canvas,props,obstacles};
}

/* -------------------------------------------------------------- 绘制 --- */
function project(cam,view,x,y){
  return {x:(x-cam.x)*cam.scale+view.w/2,y:(y-cam.y)*cam.scale*TILT+view.h/2};
}

// 地标使用低分辨率缓存，和士兵共享纵深排序。
function landmark(p){
  const tile=document.createElement('canvas');
  tile.width=66;tile.height=84;
  const g=tile.getContext('2d');
  g.translate(33,82);
  const box=(x,y,w,h,c)=>R(g,x,y,w,h,c);
  const wood='#50372a',light='#d69c5e',linen='#eed9a1';
  if(p.style==='oak'||p.style==='fir'){
    box(-2,-17,5,17,wood);box(-1,-12,1,11,'#916442');
    if(p.style==='oak'){
      const green=p.seed>.48?['#183f36','#245843','#39754a','#60964f','#94b853']:['#173b38','#215446','#306b4c','#518750','#82a849'];
      for(const [x,y,r] of [[0,-16,12],[-9,-21,7],[8,-22,7],[0,-27,10],[-4,-32,6]]){
        box(x-r,y-3,r*2,8,green[0]);box(x-r+2,y-6,r*2-3,13,green[1]);
        box(x-r,y-3,r*2-2,6,green[2]);box(x-r+2,y-6,r+2,7,green[3]);
        box(x-r+3,y-6,5,2,green[4]);box(x+2,y-3,3,2,green[3]);
      }
    }else{
      for(let i=0;i<4;i++){
        const y=-7-i*9,r=14-i*2;
        for(let j=0;j<r;j+=2){
          box(-r+j,y-j*1.5,(r-j)*2,3,'#244054');
          box(-r+j,y-j*1.5-3,(r-j)*2,3,j<3?'#608693':'#b4d0dc');
          if(j>2)box(-r+j+1,y-j*1.5+1,r-j,2,'#466781');
          box(-r+j,y-j*1.5-4,r-j,3,'#ebf4ee');
        }
      }
    }
  }else if(p.style==='ruin'){
    const h=15+Math.floor(p.seed*22);
    box(-8,-5,16,5,'#364638');box(-7,-6,14,3,'#8e9166');
    box(-5,-h,10,h-5,'#485749');box(-4,-h,6,h-6,'#a5a37a');
    for(let i=9;i<h;i+=6)box(-4,-i,8,1,'#666f54');
    box(-7,-h-3,14,5,'#737c5a');box(-7,-h-4,12,2,'#c2ba8b');
    box(-3,-h+3,1,h-11,'#c2ba8b');box(2,-h+2,1,h-9,'#364638');
    box(-6,-h-5,8,2,'#769337');box(-5,-h-4,2,9,'#51742c');
  }else if(p.style==='mill'){
    for(let i=0;i<42;i++){
      const w=15-Math.floor(i/8);
      box(-w,-i-1,w*2,1,'#966b4c');box(-w+1,-i-1,w*1.4,1,linen);
    }
    for(let j=0;j<5;j++)box(-12+j*4,-13-j*4,4,1,'#bd9662');
    box(-3,-32,6,8,wood);box(-2,-31,4,5,'#60818a');
    box(-2,-30,2,2,'#c6ecdc');box(-4,-25,8,2,light);
    box(-4,-11,8,11,wood);box(-3,-10,5,10,'#95603a');
    for(let i=0;i<15;i++){
      box(-15+i,-42-i,31-i*2,1,'#863d2a');
      box(-14+i,-42-i,15-i,1,'#c86134');
    }
    for(let i=0;i<4;i++){
      g.save();g.translate(0,-42);g.rotate(.48+i*Math.PI/2);
      box(0,-1,31,2,wood);box(7,-8,23,7,wood);box(8,-7,21,6,'#fff1be');
      for(let j=9;j<30;j+=5)box(j,-7,1,6,light);
      g.restore();
    }
    box(-3,-3-42,6,6,wood);box(-1,-43,2,2,light);
  }else if(p.style==='stall'){
    box(-13,-19,2,19,wood);box(11,-19,2,19,wood);
    box(-14,-7,28,7,'#74442e');box(-14,-7,28,2,light);
    for(let i=-15;i<15;i+=5){
      box(i,-23,5,11,i%2?linen:p.seed>.5?'#a34232':'#366f70');
      box(i,-23,5,2,'#ffeabb77');box(i,-16,5,2,'#451d223d');
      box(i,-12,5,2,wood);box(i+2,-9,3,2,i%2?'#d95528':'#e8b632');
    }
  }else{
    box(-20,-28,40,28,wood);box(-18,-26,36,25,'#d3af80');
    for(const x of [-16,9]){
      box(x,-19,7,10,wood);box(x+1,-18,5,7,'#f6ce79');box(x+3,-18,1,8,wood);
    }
    box(-5,-16,10,16,wood);box(-3,-14,6,14,'#835438');
    box(9,-49,5,18,'#825e4f');
    for(let i=0;i<18;i++){
      const w=24-Math.floor(i*.52);
      box(-w,-26-i,2*w,1,p.seed>.45?(i%4?'#a44c34':'#73392a'):(i%4?'#4c636c':'#384754'));
    }
    box(-16,-45,32,2,'#e09a61');box(-24,-26,48,2,wood);
  }
  return tile;
}
function drawProp(ctx,p,cam,view){
  const {x,y}=project(cam,view,p.x,p.y);
  const k=cam.scale*p.s*2;
  if(x<-33*k||x>view.w+33*k||y<-2*k||y>view.h+82*k)return;
  if(!p.tile)p.tile=landmark(p);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(p.tile,Math.round(x-33*k),Math.round(y-82*k),66*k,84*k);
  ctx.restore();
}

function drawUnit(ctx,u,cam,view,time,lod){
  const s=cam.scale;
  const {x:sx,y:sy}=project(cam,view,u.x,u.y);
  if(sx<-70||sx>view.w+70||sy<-90||sy>view.h+60)return;
  if(!u.alive){
    const age=time-u.deadAt;
    if(age>6)return;
    const alpha=Math.max(0,1-age/6);
    ctx.globalAlpha=alpha;
    if(lod==='far'){
      ctx.fillStyle=u.side===0?'#7d9db5':'#b08580';
      ctx.fillRect(sx-2,sy-2,4,2);
    }else{
      const sprite=spriteFor(u.type,u.side,'dead',0);
      const scale=s*SPRITE/(sprite.width>=128?3.4:1);
      const w=sprite.width*scale,h=sprite.height*scale;
      ctx.drawImage(sprite,sx-w/2,sy-h,w,h);
    }
    ctx.globalAlpha=1;
    return;
  }
  const r=u.radius*s;
  ctx.fillStyle='rgba(14,16,10,.3)';
  ctx.beginPath();ctx.ellipse(sx,sy,Math.max(1.5,r*1.05),Math.max(1,r*.5),0,0,7);ctx.fill();
  if(lod==='far'){
    const h=Math.max(2,3*s),w=Math.max(2,2*s);
    ctx.fillStyle=u.side===0?'#a6c7e2':'#e0a49c';
    ctx.fillRect(sx-w/2,sy-h,w,h);
    if(u.actionT>0&&u.action==='attack'){
      ctx.fillStyle='#f2e2a8';ctx.fillRect(sx+w,sy-h-1,1,1);
    }
    return;
  }
  let action='idle',frame=0;
  if(u.action==='attack'&&u.actionT>0){action='attack';frame=Math.min(7,Math.floor((.34-u.actionT)*8/.34));}
  else if(u.vx*u.vx+u.vy*u.vy>16){action='walk';frame=Math.floor((u.gait??u.seed)*8);}
  else frame=Math.floor(time*(3.2+u.seed)+8*u.seed)%8;
  if(!atlas?.naturalWidth)frame=frame>>2;
  const sprite=spriteFor(u.type,u.side,action,frame);
  const scale=s*SPRITE/(sprite.width>=128?3.4:1);
  const w=sprite.width*scale,h=sprite.height*scale;
  const dir=u.look||(u.side?-1:1);
  const recoil=Math.sin(Math.PI*u.hurt/.22);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.translate(Math.round(sx-dir*recoil*s*1.5),Math.round(sy));
  ctx.scale(dir,1-.08*recoil);
  ctx.drawImage(sprite,-w/2,-h,w,h);
  ctx.restore();
}

function drawBattle(ctx,battle,terrain,cam,view,time,lod){
  const dpr=view.dpr||1;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#141a10';ctx.fillRect(0,0,view.w,view.h);
  ctx.save();
  ctx.translate(view.w/2,view.h/2);
  ctx.scale(cam.scale,cam.scale*TILT);
  ctx.translate(-cam.x,-cam.y);
  ctx.imageSmoothingEnabled=false;
  const m=terrain.margin||0;
  ctx.drawImage(terrain.ground,-m,-m,battle.field.w+2*m,battle.field.h+2*m);
  /* 战场以外略微压暗，交代边界但不画硬框 */
  const fw=battle.field.w,fh=battle.field.h;
  ctx.fillStyle='rgba(10,12,8,.32)';
  ctx.fillRect(-m,-m,fw+2*m,m);ctx.fillRect(-m,fh,fw+2*m,m);
  ctx.fillRect(-m,0,m,fh);ctx.fillRect(fw,0,m,fh);
  ctx.restore();

  const items=[];
  for(const p of terrain.props)items.push({y:p.y,prop:p});
  for(const u of battle.units){
    if(!u.alive&&time-u.deadAt>6)continue;
    items.push({y:u.y,unit:u});
  }
  items.sort((a,b)=>a.y-b.y);
  for(const item of items){
    if(item.prop)drawProp(ctx,item.prop,cam,view);
    else drawUnit(ctx,item.unit,cam,view,time,lod);
  }

  /* 边缘暗角，把视线压到交战点 */
  const grad=ctx.createRadialGradient(view.w/2,view.h*.55,Math.min(view.w,view.h)*.35,view.w/2,view.h*.55,Math.max(view.w,view.h)*.78);
  grad.addColorStop(0,'rgba(0,0,0,0)');
  grad.addColorStop(1,'rgba(8,10,6,.55)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,view.w,view.h);
}

/* ------------------------------------------------------------ 沙盘绘制 --- */
/* 沙盘让出右侧兵员栏与底部工具条的位置。 */
function boardFit(dep,view){
  const left=36,right=view.w>760?276:226,top=78,bottom=92;
  const aw=Math.max(80,view.w-left-right),ah=Math.max(80,view.h-top-bottom);
  const s=Math.min(aw/dep.field.w,ah/dep.field.h);
  return {s,ox:left+(aw-dep.field.w*s)/2,oy:top+(ah-dep.field.h*s)/2};
}

function drawTypeIcon(ctx,type,x,y,size,side){
  if(atlas&&!atlas.complete&&ctx.canvas.width===60){
    atlas.addEventListener('load',()=>{
      ctx.clearRect(0,0,60,60);
      drawTypeIcon(ctx,type,x,y,size,side);
    },{once:true});
    return;
  }
  if(atlas?.naturalWidth&&slots.includes(type)){
    const sprite=spriteFor(type,side,'idle',0);
    const h=size*1.65,w=h*sprite.width/sprite.height;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(sprite,x-w/2,y-h*.62,w,h);
    ctx.restore();
    return;
  }
  type=B.artOf?B.artOf(type):type;
  const P=SIDES[side];
  ctx.save();ctx.translate(x,y);
  ctx.strokeStyle=P.trim;ctx.fillStyle=P.trim;ctx.lineWidth=Math.max(1,size*.16);
  const h=size;
  if(type==='spearman'){
    ctx.beginPath();ctx.moveTo(0,h*.5);ctx.lineTo(0,-h*.5);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-h*.22,-h*.3);ctx.lineTo(0,-h*.58);ctx.lineTo(h*.22,-h*.3);ctx.closePath();ctx.fill();
  }else if(type==='archer'){
    ctx.beginPath();ctx.arc(-h*.12,0,h*.46,-1.15,1.15);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-h*.1,-h*.42);ctx.lineTo(-h*.1,h*.42);ctx.stroke();
  }else if(type==='shield'){
    ctx.beginPath();ctx.moveTo(-h*.32,-h*.42);ctx.lineTo(h*.32,-h*.42);ctx.lineTo(h*.32,h*.12);
    ctx.quadraticCurveTo(0,h*.62,-h*.32,h*.12);ctx.closePath();ctx.stroke();
  }else if(type==='axeman'){
    ctx.beginPath();ctx.moveTo(-h*.1,h*.5);ctx.lineTo(-h*.1,-h*.5);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-h*.1,-h*.44);ctx.lineTo(h*.44,-h*.3);ctx.lineTo(h*.44,h*.1);ctx.lineTo(-h*.1,h*.06);ctx.closePath();ctx.fill();
  }else if(type==='knight'){
    ctx.beginPath();ctx.moveTo(-h*.3,h*.3);ctx.lineTo(-h*.3,-h*.1);ctx.lineTo(0,-h*.5);ctx.lineTo(h*.34,-h*.06);ctx.lineTo(h*.2,h*.3);ctx.closePath();ctx.fill();
  }else if(type==='heavy'){
    ctx.beginPath();ctx.moveTo(-h*.34,-h*.46);ctx.lineTo(h*.34,-h*.46);ctx.lineTo(h*.34,h*.3);ctx.lineTo(0,h*.52);ctx.lineTo(-h*.34,h*.3);ctx.closePath();ctx.stroke();
  }else{
    ctx.beginPath();ctx.moveTo(-h*.34,h*.5);ctx.lineTo(h*.3,-h*.5);ctx.stroke();
  }
  ctx.restore();
}

function drawToken(ctx,t,sx,sy,s,opts){
  opts=opts||{};
  const r=Math.max(13,t.r*s);
  const P=SIDES[t.side];
  ctx.save();ctx.globalAlpha=opts.alpha==null?1:opts.alpha;
  ctx.translate(sx,sy);
  ctx.fillStyle='rgba(10,8,4,.3)';
  ctx.beginPath();ctx.ellipse(0,r*.34,r*.92,r*.42,0,0,7);ctx.fill();
  ctx.beginPath();ctx.arc(0,0,r,0,7);
  ctx.fillStyle=P.paper;ctx.fill();
  ctx.lineWidth=Math.max(1.5,r*.09);ctx.strokeStyle=P.ink;ctx.stroke();
  ctx.beginPath();ctx.arc(0,-r*.05,r*.82,0,7);
  ctx.fillStyle=P.paper2;ctx.fill();
  if(opts.ring){
    ctx.beginPath();ctx.arc(0,0,r+5,0,7);
    ctx.setLineDash([4,4]);ctx.lineWidth=1.5;ctx.strokeStyle=P.trim;ctx.stroke();ctx.setLineDash([]);
  }
  drawTypeIcon(ctx,t.type,0,-r*.26,r*.66,t.side);
  ctx.fillStyle='#f6ecd2';
  ctx.font='bold '+Math.max(9,Math.round(r*.5))+'px ui-monospace,SFMono-Regular,Menlo,monospace';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(String(t.count),0,r*.48);
  if(t.knight){
    ctx.fillStyle=C.gold;
    ctx.beginPath();
    for(let i=0;i<5;i++){
      const a=-Math.PI/2+i*Math.PI*2/5;
      const b=a+Math.PI/5;
      ctx.lineTo(Math.cos(a)*r*.3+r*.62,Math.sin(a)*r*.3-r*.72);
      ctx.lineTo(Math.cos(b)*r*.14+r*.62,Math.sin(b)*r*.14-r*.72);
    }
    ctx.closePath();ctx.fill();
  }
  ctx.restore();
}

function drawBoard(ctx,dep,view,time,ui){
  ui=ui||{};
  const {s,ox,oy}=boardFit(dep,view);
  const f=dep.field;
  const dpr=view.dpr||1;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#171208';ctx.fillRect(0,0,view.w,view.h);

  /* 木板边与纸面 */
  ctx.fillStyle='#2a2015';ctx.fillRect(ox-22,oy-22,f.w*s+44,f.h*s+44);
  ctx.strokeStyle='#4a3822';ctx.lineWidth=4;ctx.strokeRect(ox-10,oy-10,f.w*s+20,f.h*s+20);
  const paper=ctx.createLinearGradient(ox,oy,ox+f.w*s,oy+f.h*s);
  paper.addColorStop(0,'#dbc9a2');paper.addColorStop(.5,'#d3bf96');paper.addColorStop(1,'#c9b388');
  ctx.fillStyle=paper;ctx.fillRect(ox,oy,f.w*s,f.h*s);

  const rng=B.mulberry32(dep.seed||3);
  ctx.save();ctx.beginPath();ctx.rect(ox,oy,f.w*s,f.h*s);ctx.clip();
  for(let i=0;i<520;i++){
    ctx.fillStyle=rng()>.5?'rgba(120,95,55,.10)':'rgba(255,245,215,.10)';
    ctx.fillRect(ox+rng()*f.w*s,oy+rng()*f.h*s,1+rng()*2,1+rng()*2);
  }

  if(ui.terrain){
    const m=ui.terrain.margin;
    ctx.save();
    ctx.globalAlpha=.36;
    ctx.drawImage(ui.terrain.ground,m,m,f.w,f.h,ox,oy,f.w*s,f.h*s);
    ctx.restore();
  }
  /* 与战场共用同一份地物：沙盘上看到的房屋和树，就是开战后的障碍 */
  for(const p of (ui.terrain&&ui.terrain.props)||[]){
    if(p.x<0||p.x>f.w||p.y<0||p.y>f.h)continue;
    const px=ox+p.x*s,py=oy+p.y*s;
    if(p.kind==='house'){
      ctx.fillStyle='rgba(110,82,52,.42)';
      ctx.fillRect(px-p.w*s/2,py-p.h*s*.44,p.w*s,p.h*s*.44);
      ctx.strokeStyle='rgba(80,58,34,.6)';ctx.lineWidth=1;
      ctx.strokeRect(px-p.w*s/2,py-p.h*s*.44,p.w*s,p.h*s*.44);
    }else if(p.kind==='tree'){
      ctx.fillStyle='rgba(88,110,62,.45)';
      ctx.beginPath();ctx.arc(px,py,Math.max(2,(9+9*p.s)*s),0,7);ctx.fill();
    }else if(p.kind==='rock'){
      ctx.fillStyle='rgba(110,100,80,.4)';
      ctx.fillRect(px-2,py-1.5,4,3);
    }
  }


  /* 部署区 */
  const pz=B.ZONE.player,ez=B.ZONE.enemy;
  ctx.fillStyle='rgba(47,94,128,.10)';
  ctx.fillRect(ox+f.w*s*pz.x0,oy+f.h*s*pz.y0,f.w*s*(pz.x1-pz.x0),f.h*s*(pz.y1-pz.y0));
  ctx.fillStyle='rgba(142,58,52,.10)';
  ctx.fillRect(ox+f.w*s*ez.x0,oy+f.h*s*ez.y0,f.w*s*(ez.x1-ez.x0),f.h*s*(ez.y1-ez.y0));
  ctx.setLineDash([10,8]);
  ctx.strokeStyle='rgba(47,94,128,.6)';ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(ox,oy+f.h*s*pz.y0);ctx.lineTo(ox+f.w*s,oy+f.h*s*pz.y0);ctx.stroke();
  ctx.setLineDash([]);
  ctx.setLineDash([6,8]);
  ctx.strokeStyle='rgba(142,58,52,.45)';
  ctx.beginPath();
  ctx.moveTo(ox,oy+f.h*s*ez.y1);ctx.lineTo(ox+f.w*s,oy+f.h*s*ez.y1);ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle='rgba(70,56,34,.72)';
  ctx.font='600 12px system-ui,-apple-system,"PingFang SC",sans-serif';
  ctx.textAlign='left';ctx.textBaseline='alphabetic';
  ctx.fillText('我方部署区',ox+18,oy+f.h*s*pz.y0+22);
  ctx.fillStyle='rgba(110,52,46,.6)';
  ctx.fillText('敌方阵地',ox+18,oy+f.h*s*ez.y1-14);

  ctx.restore();

  /* 单位 */
  const drawList=dep.tokens.filter(t=>t.placed&&t.id!==ui.drag?.token.id).sort((a,b)=>a.y-b.y);
  for(const t of drawList){
    const sx=ox+t.x*s,sy=oy+t.y*s;
    drawToken(ctx,t,sx,sy,s,{ring:ui.hover===t.id});
  }
  if(ui.drag&&ui.drag.token){
    const t=ui.drag.token;
    drawToken(ctx,t,ox+ui.drag.x*s,oy+ui.drag.y*s,s,{alpha:.82,ring:true});
  }
}

const CivilBattleArt={TILT,RES,MARGIN,spriteHeight,project,buildTerrain,drawBattle,drawBoard,drawUnit,drawProp,spriteFor,boardFit,drawToken,drawTypeIcon};
root.CivilBattleArt=CivilBattleArt;
if(typeof module!=='undefined'&&module.exports)module.exports=CivilBattleArt;
})(typeof window!=='undefined'?window:globalThis);
