(function(root){
  'use strict';
  // National policies (国策): a policy is chosen here; its parameters are tuned in 制度.
  // Names, eras and sources are fictional: 东陆 = eastern-continent traditions, 西洲 = western-isles traditions.
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number.isFinite(n)?n:a));
  const E=()=>root.CivilEngine;
  const pop=s=>Math.max(0,s.population||0);
  const built=(s,id)=>(s.buildings||[]).some(b=>b.type===id&&b.status==='complete');
  const domains=[
    {id:'admin',name:'行政',note:'官僚、户籍与地方治理'},
    {id:'land',name:'土地',note:'地权、授田与农业组织'},
    {id:'fiscal',name:'赋税与仓储',note:'赋役、仓储与国家收入'},
    {id:'trade',name:'贸易',note:'关税、商约与口岸'},
    {id:'finance',name:'货币金融',note:'信用、利率与币制'},
    {id:'industry',name:'产业',note:'工场、补贴与出口'},
    {id:'social',name:'社会',note:'救济、劳动与教育'}
  ];
  const labels={food:'粮食产出',wood:'木材产出',stone:'石材产出',treasury:'国库',knowledge:'知识',stability:'公众信任',construction:'工程效率',migration:'迁入',admin:'行政能力',defense:'防御'};
  const percentKeys=new Set(['food','wood','stone','construction']);
  const range=(key,name,min,max,step,unit,value,desc,extra={})=>({key,name,type:'range',min,max,step,unit,default:value,desc,...extra});
  const choice=(key,name,options,value,desc)=>({key,name,type:'choice',options,default:value,desc});
  const definitions=[
    {id:'registry',domain:'admin',name:'人口登记',era:'东陆古制 · 户籍',source:'旧邦颁编户之令：逐户登记丁口与田产，邻里相保，据册征发赋役。',thesis:'把人口登记为国家可以计算、征发与保护的编户。户籍是一切财政与动员的前提。',requires:{requiredBuildings:['council'],requiredPopulation:45},cost:{food:30,wood:20},years:4,resistance:10,
      instruments:[range('audit','户籍核查强度',20,100,5,'%',60,'核查越严，隐户越少，民间抵触越强。')],
      effect:v=>({admin:v.audit*.09,stability:-v.audit*.045,migration:-v.audit*.004,treasury:v.audit*.025})},
    {id:'standards',domain:'admin',name:'通用计量标准',era:'东陆古制 · 度量',source:'王廷颁行标准斗斛与尺度，收缴各地私制量器，市易与租赋同用一器。',thesis:'以国家颁行的标准器统一交易、征税与工程计量，降低各地交换的成本。',requires:{requiredBuildings:['market']},cost:{wood:25,stone:20},years:5,resistance:9,
      instruments:[range('enforce','标准器校验',20,100,10,'%',50,'定期校验旧量具。执行越严，商户越需更换器具。')],
      effect:v=>({wood:v.enforce*.0009,stone:v.enforce*.0009,admin:v.enforce*.03,stability:-v.enforce*.02})},
    {id:'commandery',domain:'admin',name:'地方官员任免',era:'东陆古制 · 郡县',source:'废除世袭封邑，把疆土分为若干郡县，守令由朝廷任免、定期迁调。',thesis:'以流官取代世袭领主，政令直达地方，地方豪族的自主权随之削弱。',requires:{requiredBuildings:['council'],requiredKnowledge:30},minSettlements:2,conflicts:['fiefdom'],cost:{food:40,wood:30},years:7,resistance:16,
      instruments:[range('appointed','中央任命比例',30,100,5,'%',70,'越多官员由中央派遣，政令越统一，地方越抵触。'),range('rotation','官员任期',2,9,1,'年',3,'短任期防止地方坐大，但官员难以熟悉地方。')],
      effect:v=>({admin:v.appointed*.13-Math.max(0,4-v.rotation)*.8,stability:-(v.appointed-40)*.06,defense:v.rotation*.25})},
    {id:'fiefdom',domain:'admin',name:'地方领地管理',era:'东陆上古 · 封建',source:'王把边远土地授予宗亲功臣，受封者世守其地，以兵赋屏卫王畿。',thesis:'把边远土地交给领主经营，以世袭特权换取忠诚与军役。',requires:{requiredBuildings:['council'],requiredPopulation:70},minSettlements:2,conflicts:['commandery'],cost:{food:30,wood:25},years:5,resistance:8,
      instruments:[range('autonomy','领主自治程度',20,90,5,'%',55,'自治越高，边防越稳，中央政令越难推行。'),range('levy','封臣军役',0,30,2,'%',12,'领主须按封地提供兵员与粮秣。')],
      effect:v=>({defense:v.autonomy*.1+v.levy*.35,admin:-v.autonomy*.06,stability:v.autonomy*.03,food:-v.levy*.002})},
    {id:'examination',domain:'admin',name:'官员选拔',era:'东陆中古 · 选官',source:'朝廷定期开科，不问门第，凭试卷优劣授官，渐成常制。',thesis:'以考试打破门阀，向全国读书人开放仕途，官僚的来源决定国家的能力。',requires:{requiredBuildings:['school'],requiredKnowledge:45},cost:{food:40,wood:20},years:8,resistance:14,
      instruments:[range('quota','每科取士名额',10,200,10,'人',60,'名额越多，官僚越充实，财政负担越重。'),choice('subject','考试内容',[{id:'classics',name:'经义',desc:'重经典义理，社会认同高。'},{id:'policy',name:'策论',desc:'重时务对策，行政能力更强。'},{id:'practical',name:'实学',desc:'兼考算学与律令，知识积累更快。'}],'policy','考试内容塑造官僚的知识结构。')],
      effect:v=>({admin:v.quota*.05*(v.subject==='policy'?1.35:1),knowledge:v.quota*.008*(v.subject==='practical'?1.8:1),stability:v.subject==='classics'?3:1}),
      upkeep:v=>({food:v.quota*.06})},
    {id:'equalfield',domain:'land',name:'耕地分配',era:'东陆中古 · 田制',source:'按丁口授给耕地，身死还官，另授桑园为世业，以此为租调之本。',thesis:'国家按人口分配耕地，限制豪强兼并，以稳定的小农户保证赋役来源。',requires:{requiredBuildings:['farm','council'],requiredPopulation:80},conflicts:['enclosure'],cost:{food:45,wood:25},years:6,resistance:15,
      instruments:[range('allotment','每丁授田',20,100,5,'亩',40,'授田越多，小农越稳，可分配土地越快耗尽。'),range('cycle','还授周期',1,12,1,'年',3,'周期越短，登记与丈量的行政负担越重。')],
      effect:v=>({food:v.allotment*.0022,stability:v.allotment*.05,admin:-12/Math.max(1,v.cycle),migration:v.allotment*.004})},
    {id:'enclosure',domain:'land',name:'公地整合',era:'西洲近世 · 圈地',source:'地方议会通过法令，把敞田与村社公地合并、围篱，划为私有农场与牧场。',thesis:'把公地集中为私有大农场，提高单位产出，并把失地劳力推向城镇与工场。',requires:{requiredKnowledge:40,requiresCurrency:true,requiredBuildings:['farm']},conflicts:['equalfield'],cost:{treasury:60},years:8,resistance:18,
      instruments:[range('pace','圈占速度',10,100,5,'%',40,'圈占越快，产出与流民同时上升。')],
      effect:v=>({food:v.pace*.0026,wood:v.pace*.001,treasury:v.pace*.05,stability:-v.pace*.085,migration:v.pace*.012})},
    {id:'evernormal',domain:'fiscal',name:'公共粮食储备',era:'东陆古制 · 仓储',source:'官府设仓，丰年加价收粮以护农，荒年减价出粜以济民。',thesis:'国家在丰年收购、荒年抛售，平抑粮价，以储备换取社会的安定。',requires:{requiredBuildings:['granary'],requiredPopulation:55},cost:{food:40,wood:20},years:4,resistance:6,
      instruments:[range('reserve','储备目标',10,60,5,'% 年需',25,'储备越高，抵御饥荒越强，占用的粮食越多。'),range('release','平粜折价',0,40,5,'%',15,'荒年以低于市价出售的幅度。')],
      effect:v=>({stability:v.reserve*.07+v.release*.05}),
      upkeep:(v,s)=>({food:pop(s)*.3*v.reserve/100*.08+pop(s)*.3*v.release/100*.02})},
    {id:'singlewhip',domain:'fiscal',name:'赋役货币化',era:'东陆近世 · 赋役',source:'把一州一县的田赋、徭役与杂派合为一项，按田亩丁口统一折银征收。',thesis:'把田赋、徭役与杂税合并，折成银两按亩征收，简化征管并扩大货币税基。',requires:{requiresCurrency:true,requiredBuildings:['market','council'],requiredKnowledge:55},cost:{treasury:45},years:6,resistance:15,
      instruments:[range('silver','折银比例',30,100,5,'%',70,'折银越多，征管越简，农户越需在收获季低价卖粮。')],
      effect:(v,s)=>({admin:v.silver*.06,treasury:pop(s)*.0022*v.silver/100,food:-v.silver*.0007,stability:2-v.silver*.015})},
    {id:'tariff',domain:'trade',name:'进口关税安排',era:'西洲近世 · 关税',source:'新兴之国以高关税庇护本国尚弱的工场，论者称之为幼稚产业保护。',thesis:'以进口关税为本国尚弱的产业争取成长时间，代价是更高的物价与邻国的不满。',requires:{requiresCurrency:true,requiresContact:true},conflicts:['freetrade','closedports'],cost:{treasury:30},years:2,resistance:10,
      instruments:[range('rate','关税税率',0,30,1,'%',18,'对进口货物按价征收，同步写入税制中的关税。',{bind:'customs'}),choice('sector','保护对象',[{id:'grain',name:'谷物',desc:'保护地主与农业，粮价上升。'},{id:'crafts',name:'手工业品',desc:'保护作坊与行会，木石加工受益。'},{id:'industry',name:'工业制成品',desc:'保护机器工业，需已有工业基础才能见效。'}],'crafts','关税保护哪一类国内生产者。')],
      effect:(v,s)=>{const r=v.rate;if(v.sector==='grain')return {food:r*.004,stability:-r*.06};const factor=v.sector==='industry'?(E()?.isIndustrialized?.(s)?1.5:.3):1;return {wood:r*.003*factor,stone:r*.003*factor,stability:r*.02};}},
    {id:'freetrade',domain:'trade',name:'低关税商贸',era:'西洲近世 · 商约',source:'废除谷物进口税，与诸邻订立互惠商约，以低税率换取更广的市场。',thesis:'压低关税、扩大互惠商约，以比较优势换取更低的物价与更紧密的邦交。',requires:{requiresCurrency:true,requiresContact:true,requiredBuildings:['market']},conflicts:['tariff','closedports'],cost:{treasury:30},years:3,resistance:12,
      instruments:[range('ceiling','关税上限',0,10,1,'%',4,'商约约定的最高进口税率，同步写入税制中的关税。',{bind:'customs'}),range('openness','商约开放度',10,100,10,'%',50,'向更多邻国开放最惠待遇，邦交改善更快。')],
      effect:(v,s)=>({treasury:(s.neighbors||[]).filter(n=>n.tradeOpen).length*v.openness*.03,wood:-v.openness*.0004,stone:-v.openness*.0004,migration:v.openness*.006})},
    {id:'closedports',domain:'trade',name:'口岸管理',era:'东陆近世 · 海防',source:'禁止私人出海贸易，对外往来只限贡使与指定口岸。',thesis:'以封闭口岸换取边境安全与对外交往的垄断，牺牲民间商贸与知识交流。',requires:{requiresContact:true,requiredBuildings:['council']},conflicts:['tariff','freetrade'],cost:{food:30,wood:30},years:3,resistance:8,
      instruments:[range('strict','管制强度',30,100,5,'%',70,'越严，边境越安全，商贸与外来知识越少。')],
      effect:v=>({defense:v.strict*.14,stability:v.strict*.02,knowledge:-v.strict*.004,treasury:-v.strict*.02})},
    {id:'saltiron',domain:'finance',name:'必需品公共经营',era:'东陆古制 · 专营',source:'设官专管煮盐冶铁，民间不得私营；朝中曾为此专门辩论其利弊。',thesis:'把必需品收归官营，以垄断利润支撑战争与边防，代价是价高质劣与民怨。',requires:{requiresCurrency:true,requiredBuildings:['forge']},cost:{treasury:50},years:4,resistance:17,
      instruments:[choice('scope','专营范围',[{id:'salt',name:'盐',desc:'只专营食盐。'},{id:'saltiron',name:'盐铁',desc:'兼营冶铁与铁器。'},{id:'all',name:'盐铁酒榷',desc:'连酒类一并专卖。'}],'saltiron','专营范围越大，收入越高，民间工商越受压。'),range('markup','官价加成',10,80,5,'%',30,'官营价格高于成本的幅度。')],
      effect:(v,s)=>{const m={salt:1,saltiron:1.6,all:2.1}[v.scope]||1;return {treasury:pop(s)*.0012*m*v.markup/30,stability:-v.markup*.05*m,stone:v.scope==='salt'?0:-v.markup*.0012};}},
    {id:'qingmiao',domain:'finance',name:'季节性农业信贷',era:'东陆中古 · 农贷',source:'青黄不接时以官仓钱谷借给农户，收成后连本带息归还。',thesis:'由国家提供农业信贷，替代高利贷，同时为财政增加利息收入。',requires:{requiresCurrency:true,requiredBuildings:['granary'],requiredKnowledge:40},cost:{treasury:60},years:4,resistance:14,
      instruments:[range('rate','贷款年息',5,40,1,'%',20,'利率越高，农户违约与民怨越多。'),range('scale','放贷规模',10,100,5,'%',40,'可贷农户的比例。')],
      effect:(v,s)=>({food:v.scale*.0016,treasury:pop(s)*.0004*v.scale/40*v.rate/20,stability:v.scale*.03-Math.max(0,v.rate-12)*v.scale*.007})},
    {id:'centralbank',domain:'finance',name:'公共金融机构',era:'西洲近世 · 银行',source:'一家银行以向国家放贷换得发钞特权，逐步承担最后贷款人职责。',thesis:'由中央银行统一设定基准利率与信贷尺度，宏观调控由此成为国家职能。',requires:{requiresCurrency:true,requiredBuildings:['bank']},cost:{treasury:90},years:3,resistance:9,
      instruments:[range('interest','基准利率',0,30,.5,'%',4,'加息抑制投资与过度信贷，同时增加公债利息。',{bind:'interest'}),range('credit','信贷尺度',0,100,5,'%',35,'宽松促进投资；长期高杠杆与低利率可能触发信贷危机。',{bind:'credit'})],
      effect:()=>({admin:2})},
    {id:'goldstandard',domain:'finance',name:'储备挂钩币制',era:'西洲近代 · 币制',source:'以法定含金量兑换纸币，发行量受黄金储备约束。',thesis:'把货币与黄金储备挂钩，换取稳定的物价与信用，牺牲货币政策的弹性。',requires:{requiresCurrency:true,requiredBuildings:['bank','mint']},cost:{treasury:120},years:4,resistance:11,
      instruments:[range('reserve','发行准备率',20,100,5,'%',40,'准备率越高，通胀越受抑制，工程与投资越紧。')],
      effect:v=>({stability:v.reserve*.03,construction:-v.reserve*.0008})},
    {id:'mercantile',domain:'industry',name:'产业与出口扶持',era:'西洲近世 · 重商',source:'王廷设立特许工场，给予专营与补贴，奖励成品出口，限制原料外流。',thesis:'以国家补贴扶植出口工场，把贸易顺差视为国力，邻国视之为经济敌对。',requires:{requiresCurrency:true,requiredBuildings:['workshop','market']},cost:{treasury:70},years:5,resistance:12,
      instruments:[range('subsidy','工场补贴',0,60,5,'/年',20,'每年从国库拨给特许工场的补贴。'),range('bounty','出口奖励',0,30,2,'%',10,'按出口额返还的奖励，邻国关系会随之紧张。')],
      effect:v=>({wood:v.subsidy*.0032+v.bounty*.001,stone:v.subsidy*.0032+v.bounty*.001,knowledge:v.subsidy*.01}),
      upkeep:v=>({treasury:v.subsidy+v.bounty*.5})},
    {id:'poorlaw',domain:'social',name:'公共生活救助',era:'西洲近世 · 济贫',source:'各教区按户征收济贫捐救助贫民；后改为以收容劳作的济贫院为主。',thesis:'由公共财政承担最低生活保障，以社会秩序换取持续的财政支出。',requires:{requiresCurrency:true,requiredBuildings:['council'],requiredPopulation:120},cost:{treasury:40},years:4,resistance:8,
      instruments:[range('relief','救济标准',0,100,5,'%',40,'救济占最低生活所需的比例。'),choice('mode','救济方式',[{id:'outdoor',name:'院外救济',desc:'直接发放钱粮，安抚效果最好，吸引迁入。'},{id:'workhouse',name:'济贫院',desc:'以劳动换救济，支出较低，民众怨言较多。'}],'outdoor','院外救济安抚更好，济贫院支出更低。')],
      effect:v=>({stability:v.relief*(v.mode==='workhouse'?.035:.08),migration:v.mode==='outdoor'?v.relief*.006:0,construction:v.mode==='workhouse'?v.relief*.0008:0}),
      upkeep:(v,s)=>({treasury:pop(s)*.0009*v.relief/40*(v.mode==='workhouse'?.6:1)})},
    {id:'factoryact',domain:'social',name:'劳动条件规范',era:'西洲近代 · 劳工',source:'立法限制纺织工场的童工与工时，并设视察员巡查执行。',thesis:'以法律限制工时与童工，换取工人的健康与教育，短期产出随之下降。',requires:{requiredBuildings:['factory']},cost:{treasury:60},years:4,resistance:14,
      instruments:[range('hours','每日工时上限',8,14,1,'小时',12,'上限越低，工人越健康，工场产出越低。'),range('childAge','童工最低年龄',9,16,1,'岁',12,'年龄越高，童工越少，入学越多。')],
      effect:v=>({stability:(14-v.hours)*1.3+(v.childAge-9)*.5,wood:-(14-v.hours)*.012,stone:-(14-v.hours)*.012,knowledge:(v.childAge-9)*.06})},
    {id:'insurance',domain:'social',name:'社会风险保障',era:'西洲近代 · 保障',source:'分次立法建立疾病、工伤、养老与残疾保险，由雇主、工人和国家共同缴费。',thesis:'由雇主、工人和国家共同缴费，把劳动风险转为公共保障，以此争取工人对国家的忠诚。',requires:{requiredIndustry:true,requiredBuildings:['hospital']},cost:{treasury:120},years:6,resistance:15,
      instruments:[range('contribution','缴费率',2,15,1,'%',6,'按工资计征，越高保障越足，用工成本越高。'),choice('coverage','覆盖范围',[{id:'workers',name:'产业工人',desc:'只覆盖工厂与矿山劳动者。'},{id:'all',name:'全体雇员',desc:'覆盖一切受雇劳动者，支出更大。'}],'workers','覆盖面决定保障人数与财政压力。')],
      effect:v=>({stability:v.contribution*.9*(v.coverage==='all'?1.4:1),migration:v.contribution*.03,wood:-v.contribution*.002,stone:-v.contribution*.002}),
      upkeep:(v,s)=>({treasury:pop(s)*.0001*v.contribution*(v.coverage==='all'?1.4:1)})},
    {id:'schooling',domain:'social',name:'学龄教育普及',era:'西洲近世 · 学制',source:'规定学龄儿童必须入学，由国家颁定课程并督察学校。',thesis:'以国家强制入学积累人力资本，见效缓慢，财政支出长期存在。',requires:{requiresCurrency:true,requiredBuildings:['school'],requiredKnowledge:60},cost:{treasury:70},years:8,resistance:10,
      instruments:[range('years','强制学制',2,9,1,'年',4,'学制越长，知识积累越快，劳动年龄推迟。')],
      effect:v=>({knowledge:v.years*.45,stability:v.years*.3,food:-v.years*.002}),
      upkeep:(v,s)=>({treasury:pop(s)*.00025*v.years})},
    {id:'tithe',domain:'fiscal',name:'宗教团体筹资',era:'西洲中古 · 教产',source:'教会向辖区农户征收收成的一成，供养教士、抄经院与贫民救济。',thesis:'承认宗教团体征收什一捐，由其分担教化与救济，国家省下开支，却要容忍一个分享权威的机构。',requires:{requiredBuildings:['council','farm'],requiredPopulation:60},cost:{food:30,wood:20},years:3,resistance:7,
      instruments:[range('share','什一比例',2,12,1,'%',10,'比例越高，教会的教化与救济越充足，农户负担越重。'),choice('use','捐款用途',[{id:'clergy',name:'供养教士',desc:'教会势力稳固，社会认同更高。'},{id:'scriptoria',name:'抄经院',desc:'资助抄写与讲学，知识积累更快。'},{id:'alms',name:'施赈',desc:'用于济贫，民心更安。'}],'clergy','什一捐主要用于何处。')],
      effect:v=>({food:-v.share*.004,stability:v.share*(v.use==='alms'?.55:v.use==='clergy'?.45:.2),knowledge:v.share*(v.use==='scriptoria'?.09:.02),admin:-v.share*.15})},
    {id:'taxfarm',domain:'fiscal',name:'税收委托征管',era:'西洲近世 · 包税',source:'王室把一省的税收承包给出价最高的金融商，承包人预付包金，自行征收并保留盈余。',thesis:'以拍卖征税权换取预付的稳定收入，省下官僚，却把征收的苛酷留给了民间。',requires:{requiresCurrency:true,requiredBuildings:['market','council']},conflicts:['singlewhip'],cost:{treasury:20},years:2,resistance:9,
      instruments:[range('premium','包金溢价',0,50,5,'%',20,'预付溢价越高，国库越充实，承包人越会加倍压榨。'),range('term','承包年限',1,9,1,'年',3,'年限越长，承包人越敢投入征收机构，地方越难监督。')],
      effect:(v,s)=>({treasury:pop(s)*.0012*(1+v.premium/50),admin:4+v.term*.4,stability:-(v.premium*.08+v.term*.35)})},
    {id:'navigation',domain:'trade',name:'航运准入规则',era:'西洲近世 · 航运',source:'规定进出本国口岸的货物须由本国船只或原产地船只运载，以扶植本国船队与水手。',thesis:'把运输利润留给本国船主，并为海军储备水手与船只，代价是运费上涨与邻国报复。',requires:{requiresCurrency:true,requiresContact:true,requiredBuildings:['market']},conflicts:['freetrade'],cost:{treasury:40,wood:30},years:4,resistance:10,
      instruments:[range('share','本国船运份额',20,100,5,'%',60,'须由本国船只承运的货物比例，越高邻国越不满。')],
      effect:v=>({defense:v.share*.09,treasury:v.share*.04,wood:-v.share*.0006,stability:v.share*.01})},
    {id:'company',domain:'trade',name:'远洋贸易经营',era:'西洲近世 · 商社',source:'王廷授予一家合股商社远洋贸易的独占权，许其自设商馆、自募护卫。',thesis:'把远方贸易的风险与利润交给特许商社，国家坐收分红，也培养出一个难以节制的商业势力。',requires:{requiresCurrency:true,requiresContact:true,requiredBuildings:['market'],requiredKnowledge:50},conflicts:['closedports'],cost:{treasury:80,wood:40},years:5,resistance:12,
      instruments:[range('stake','国家持股',0,50,5,'%',20,'持股越多，分红越多，商社越受政府牵制。'),range('monopoly','独占年限',5,40,5,'年',20,'独占越久，商社越敢投入，本国其他商人越不满。')],
      effect:(v,s)=>({treasury:pop(s)*.0004*(1+v.stake/25)+v.monopoly*.1,knowledge:v.monopoly*.04,migration:v.monopoly*.01,stability:-v.monopoly*.06})},
    {id:'emancipation',domain:'land',name:'农业劳役调整',era:'西洲近代 · 农奴',source:'诏令废除农户对领主的人身依附与劳役，农户以分年缴纳的赎金取得份地。',thesis:'让农户获得迁徙与订约的自由，劳力流向城镇与工场；赎金高低决定领主与农户谁来承担代价。',requires:{requiredBuildings:['farm','council'],requiredPopulation:100,requiredKnowledge:40},conflicts:['fiefdom'],cost:{food:40,treasury:40},years:6,resistance:18,
      instruments:[range('redemption','赎金比例',0,80,5,'%',40,'农户须向原领主缴纳的份地赎金。越高领主越安，农户越苦。'),range('allot','保留份地',20,100,5,'%',60,'农户获得原耕份地的比例，越高农户越安，领主越抵触。')],
      effect:v=>({migration:(100-v.redemption)*.015,food:v.allot*.0008-v.redemption*.0004,stability:(v.allot-50)*.05-Math.abs(v.redemption-40)*.04,construction:(100-v.redemption)*.0006,treasury:v.redemption*.03})},
    {id:'civilcode',domain:'admin',name:'民事规则统一',era:'西洲近代 · 法典',source:'编纂一部通行全国的民法典，取代各地习惯法与领主法庭，财产与契约同依一法。',thesis:'以统一法典确立财产、契约与身份平等，商业与行政随之可预期，旧有特权者失去自己的法庭。',requires:{requiredBuildings:['council','school'],requiredKnowledge:70},cost:{treasury:60,wood:20},years:6,resistance:13,
      instruments:[range('courts','巡回法庭',10,100,10,'%',50,'法庭覆盖越广，法典落实越快，司法支出越高。'),choice('property','继承原则',[{id:'equal',name:'诸子均分',desc:'遗产均分，削弱大地产，社会更平。'},{id:'primogeniture',name:'长子继承',desc:'保全家产，贵族更满意，流动更少。'}],'equal','继承方式影响地产集中与社会流动。')],
      effect:v=>({admin:v.courts*.08,treasury:v.courts*.03,stability:v.property==='equal'?v.courts*.03:v.courts*.015+2,migration:v.property==='equal'?v.courts*.006:0}),
      upkeep:v=>({treasury:v.courts*.05})},
    {id:'conscription',domain:'admin',name:'兵役征集制度',era:'西洲近代 · 兵役',source:'宣布全体成年男子负有服役义务，按年龄分批征召，取代领主私兵与雇佣军。',thesis:'以普遍兵役建立庞大的国民军队，国防不再依赖领主，代价是劳力离田与家家有怨。',requires:{requiredBuildings:['council'],requiredPopulation:150},conflicts:['fiefdom'],cost:{food:60,wood:30},years:3,resistance:16,
      instruments:[range('rate','征召比例',1,10,1,'%',4,'适龄者被征召的比例，越高兵源越足，田间劳力越少。'),range('service','服役年限',1,6,1,'年',3,'年限越长，训练越精，民间越不满。')],
      effect:v=>({defense:v.rate*2.2+v.service*1.2,food:-v.rate*.006,construction:-v.rate*.004,stability:-(v.rate*.5+v.service*.6)}),
      upkeep:(v,s)=>({food:pop(s)*v.rate/100*.6})},
    {id:'toleration',domain:'social',name:'信仰活动保障',era:'西洲近世 · 宽容',source:'诏令准许少数教派公开礼拜、置产与经商，不因信仰剥夺其身份。',thesis:'停止宗教迫害，吸引受排挤的工匠与商人迁入，代价是正统教会的不满。',requires:{requiredBuildings:['council'],requiredPopulation:80},cost:{treasury:20,food:20},years:3,resistance:12,
      instruments:[range('scope','宽容范围',10,100,10,'%',50,'准许的权利越多，迁入越多，正统派越抵触。')],
      effect:v=>({migration:v.scope*.02,knowledge:v.scope*.012,treasury:v.scope*.02,stability:3-v.scope*.04})},
    {id:'sanitation',domain:'social',name:'城镇公共卫生',era:'西洲近代 · 卫生',source:'设立城镇卫生委员会，修建排水与供水管道，规定垃圾清运与住宅通风。',thesis:'以公共工程和卫生检查压低疫病死亡，城镇得以容纳更多人口，财政须长期负担。',requires:{requiresCurrency:true,requiredBuildings:['council'],requiredPopulation:200},cost:{treasury:80,stone:40},years:6,resistance:8,
      instruments:[range('works','排水供水投入',10,100,10,'%',40,'投入越多，疫病越少，工程资源越被占用。'),range('inspect','卫生检查',0,100,10,'%',40,'检查越严，居住条件越好，房主越抱怨。')],
      effect:v=>({stability:v.works*.05+v.inspect*.02,migration:v.works*.012,construction:-v.works*.0006,admin:-v.inspect*.02}),
      upkeep:(v,s)=>({treasury:pop(s)*.00012*v.works})},
    {id:'jointstock',domain:'finance',name:'合股经营规则',era:'西洲近代 · 公司',source:'准许商人登记即可设立合股公司，股东以出资为限承担债务。',thesis:'把投资风险限定在出资之内，聚集分散的储蓄兴办工场与工程，也让投机与倒闭更为频繁。',requires:{requiresCurrency:true,requiredBuildings:['bank']},cost:{treasury:60},years:4,resistance:9,
      instruments:[range('capital','最低资本门槛',0,100,10,'%',40,'门槛越低，设立公司越多，投机泡沫越常见。'),range('disclosure','账目公示',0,100,10,'%',50,'公示越严，倒闭越少，行政负担越重。')],
      effect:v=>({construction:(100-v.capital)*.0008,wood:(100-v.capital)*.0005,stone:(100-v.capital)*.0005,treasury:(100-v.capital)*.04,stability:-(100-v.capital)*(100-v.disclosure)*.0008,admin:-v.disclosure*.02})}
  ];
  const find=id=>definitions.find(d=>d.id===id);
  function initialize(s){
    s.charters ||= {active:{},history:[]};
    s.charters.active ||= {};s.charters.history ||= [];
    for(const [id,c] of Object.entries(s.charters.active)){const d=find(id);if(!d){delete s.charters.active[id];continue;}c.values ||= defaults(d);c.current ||= {...c.values};for(const i of d.instruments){if(c.values[i.key]==null)c.values[i.key]=i.default;if(c.current[i.key]==null)c.current[i.key]=c.values[i.key];}c.funding??=1;}
    return s.charters;
  }
  function defaults(d){return Object.fromEntries(d.instruments.map(i=>[i.key,i.default]));}
  function capacity(s){return Math.min(8,2+Math.floor(Math.max(0,s.admin||0)/22));}
  function access(s,d){
    if(!d)return {ok:false,message:'没有这项国策。'};
    const base=E()?.available(s,d.requires||{})||{ok:true};
    if(!base.ok)return base;
    if(d.minSettlements&&(s.settlements||[]).length<d.minSettlements)return {ok:false,message:`需要至少 ${d.minSettlements} 处聚落。`};
    if(d.requires?.requiresCurrency&&!E()?.hasCurrency?.(s))return {ok:false,message:'需要先推行货币。'};
    return {ok:true,message:''};
  }
  // Conflicts are symmetric: a policy clashes with those it lists and with those listing it.
  function rivals(d){return [...new Set([...(d.conflicts||[]),...definitions.filter(o=>(o.conflicts||[]).includes(d.id)).map(o=>o.id)])].map(find).filter(Boolean);}
  function conflict(s,d){const c=initialize(s);return rivals(d).find(o=>c.active[o.id]);}
  function preview(s,id){
    const d=find(id),c=initialize(s),gate=access(s,d);
    if(!gate.ok)return {...gate,cost:{},resistance:0,years:0};
    const scale=1+Math.min(3,pop(s)/2500)+(d.cost.treasury?Math.max(0,(s.economy?.priceIndex||1)-1):0);
    const cost=Object.fromEntries(Object.entries(d.cost).map(([k,v])=>[k,Math.ceil(v*scale)]));
    const society=root.CivilSociety?.cultureSummary?.(s),faction=society?society.nobleInfluence*(100-society.nobleSupport)/900:0;
    const assembly=root.CivilStatecraft?.initialize?.(s).cooldowns?.assembly>s.elapsed?.8:1;
    const resistance=clamp(assembly*(d.resistance+(100-(s.stability??70))*.1+faction)/(1+Math.min(.5,(s.admin||0)/160)),0,85);
    const years=Math.ceil(d.years*(1+resistance/80)*4)/4;
    const out={ok:true,cost,resistance,years};
    if(c.active[id])return {...out,ok:false,message:'这项国策已在施行。'};
    const rival=conflict(s,d);if(rival)return {...out,ok:false,message:`与施行中的「${rival.name}」相抵触，需先废止。`};
    if(Object.keys(c.active).length>=capacity(s))return {...out,ok:false,message:`施政容量已满（${capacity(s)} 项），提高行政能力或废止旧策。`};
    if(Object.entries(cost).some(([k,v])=>(s.resources[k]||0)<v))return {...out,ok:false,message:'颁行所需的公共资源不足。'};
    return out;
  }
  function applyBinding(s,d,inst,value){
    if(!inst.bind)return {ok:true};
    if(inst.bind==='customs'){const r=root.CivilSociety?.setTax(s,'customs',clamp(value/100,0,.3));return r?.ok===false?r:{ok:true};}
    if(['interest','credit'].includes(inst.bind)){const r=root.CivilEconomy?.setPolicy(s,inst.bind,value/100);return r?.ok===false?r:{ok:true};}
    return {ok:true};
  }
  function enact(s,id){
    const d=find(id),p=preview(s,id);if(!p.ok)return p;
    const c=initialize(s);
    for(const [k,v] of Object.entries(p.cost))s.resources[k]=Math.max(0,(s.resources[k]||0)-v);
    const speed=s.startMode==='governance'?5:1,values=defaults(d);
    if(d.id==='centralbank'&&s.economy?.policy){values.interest=Math.round(s.economy.policy.interest*200)/2;values.credit=Math.round(s.economy.policy.credit*20)*5;}
    c.active[id]={started:s.elapsed,years:p.years/speed,values,current:{...values},resistance:p.resistance,funding:1,spent:{...p.cost}};
    s.stability=clamp((s.stability??70)-p.resistance*.15,0,100);
    d.instruments.forEach(i=>applyBinding(s,d,i,values[i.key]));
    c.history.unshift({time:s.elapsed,id,kind:'enact'});c.history.length=Math.min(c.history.length,30);
    E()?.notify?.(s,'milestone',`颁行${d.name}`,`${d.era}。预计 ${+(p.years/speed).toFixed(2)} 年落实，参数可在“制度”中调整。`,{charter:id,dedupe:'charter:'+id+':'+Math.floor(s.elapsed)});
    return {ok:true,message:`${d.name}已颁行，正在落实`,...p};
  }
  function repeal(s,id){
    const c=initialize(s),d=find(id);if(!c.active[id])return {ok:false,message:'这项国策没有施行。'};
    delete c.active[id];s.stability=clamp((s.stability??70)-2,0,100);
    c.history.unshift({time:s.elapsed,id,kind:'repeal'});c.history.length=Math.min(c.history.length,30);
    E()?.notify?.(s,'news',`废止${d.name}`,'相关机构撤销，既有效果停止。',{charter:id,dedupe:'charter-repeal:'+id+':'+Math.floor(s.elapsed)});
    return {ok:true,message:`${d.name}已废止`};
  }
  function setInstrument(s,id,key,value){
    const c=initialize(s),d=find(id),a=c.active[id];if(!d||!a)return {ok:false,message:'这项国策没有施行。'};
    const inst=d.instruments.find(i=>i.key===key);if(!inst)return {ok:false,message:'无效参数。'};
    let next;
    if(inst.type==='choice'){if(!inst.options.some(o=>o.id===value))return {ok:false,message:'无效选项。'};next=value;}
    else{const n=Number(value),[min,max]=bounds(s,inst);if(!Number.isFinite(n)||n<min||n>max)return {ok:false,message:'参数超出范围。'};next=Math.round(n/inst.step)*inst.step;}
    const old=a.values[key];if(old===next)return {ok:true,message:'参数未变。'};
    const bound=applyBinding(s,d,inst,next);if(!bound.ok)return bound;
    a.values[key]=next;if(inst.type==='choice')a.current[key]=next;
    const swing=inst.type==='choice'?.5:Math.abs(next-old)/(inst.max-inst.min);
    s.stability=clamp((s.stability??70)-swing*3,0,100);
    return {ok:true,message:`${d.name} · ${inst.name}调整为 ${display(inst,next)}`};
  }
  function bounds(s,inst){if(inst.bind==='interest'&&s.startMode!=='governance')return [.5,18];return [inst.min,inst.max];}
  function display(inst,v){if(inst.type==='choice')return inst.options.find(o=>o.id===v)?.name||v;return `${Number.isInteger(v)?v:Number(v).toFixed(1)}${inst.unit.startsWith('%')||inst.unit.startsWith('/')?'':' '}${inst.unit}`;}
  function progress(s,a){return clamp((s.elapsed-a.started)/Math.max(.01,a.years),0,1);}
  function weight(s,a){const t=progress(s,a);return t*t*(3-2*t);}
  function upkeepOf(s,d,a){const u=d.upkeep?d.upkeep(a.current,s):{};return Object.fromEntries(Object.entries(u).filter(([,v])=>v>0));}
  function upkeep(s){const c=initialize(s),total={};for(const [id,a] of Object.entries(c.active)){const d=find(id);for(const [k,v] of Object.entries(upkeepOf(s,d,a)))total[k]=(total[k]||0)+v;}return total;}
  function effectOf(s,d,a,full=false){const raw=d.effect(a.current,s)||{},w=full?1:weight(s,a)*(a.funding??1);return Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,v*w]));}
  function effects(s){
    const out={food:0,wood:0,stone:0,treasury:0,knowledge:0,stability:0,construction:0,migration:0,admin:0,defense:0};
    if(!s.charters)return out;
    for(const [id,a] of Object.entries(s.charters.active||{})){const d=find(id);if(!d||!access(s,d).ok)continue;for(const [k,v] of Object.entries(effectOf(s,d,a)))if(k in out)out[k]+=v;}
    return out;
  }
  function effectText(effects){
    return Object.entries(effects).map(([key,v])=>{
      const pct=percentKeys.has(key),n=+(v*(pct?100:1)).toFixed(2);
      const unit=pct?'%':['knowledge','migration','treasury'].includes(key)?'/年':'';
      return n?(key==='stability'?'信任目标':labels[key]||key)+' '+(n>0?'+':'')+n+unit:'';
    }).filter(Boolean).join('，')||'当前尚无可量化加成';
  }
  function tick(s,dt){
    if(!(dt>0))return;const c=initialize(s);
    for(const [id,a] of Object.entries(c.active)){
      const d=find(id);
      for(const i of d.instruments)if(i.type==='range')a.current[i.key]+=(a.values[i.key]-a.current[i.key])*(1-Math.exp(-dt*(s.startMode==='governance'?3:.7)));
      const need=upkeepOf(s,d,a);let paid=1;
      for(const [k,v] of Object.entries(need)){const want=v*dt,have=Math.max(0,s.resources[k]||0),pay=Math.min(have,want);s.resources[k]=have-pay;paid=Math.min(paid,want?pay/want:1);}
      a.funding=clamp((a.funding??1)+(paid-(a.funding??1))*Math.min(1,dt*2),0,1);
      a.lastUpkeep=need;
      const stage=progress(s,a)>=1?100:progress(s,a)>=.5?50:0;
      if(stage>(a.reviewed||0)){
        a.reviewed=stage;
        const body=effectText(effectOf(s,d,a));
        const costs=Object.entries(need).map(([key,v])=>(E().resources.find(r=>r.id===key)?.name||({treasury:'国库',food:'粮食',wood:'木材',stone:'石材'})[key]||key)+' '+(+v.toFixed(2))+'/年');
        E().notify(s,'report',d.name+(stage===100?' · 落实完成':' · 落实过半'),
          body+'。经费到位 '+Math.round(a.funding*100)+'%'+(costs.length?'，年度需求为'+costs.join('、'):'')+'。',
          {charter:id,review:true,dedupe:'charter-review:'+id+':'+a.started+':'+stage});
      }
      const w=weight(s,a);
      for(const n of s.neighbors||[]){
        let drift=0;
        if(id==='tariff')drift-=a.current.rate*.025;
        if(id==='freetrade')drift+=a.current.openness*.012;
        if(id==='mercantile')drift-=a.current.bounty*.03;
        if(id==='navigation')drift-=a.current.share*.015;
        if(id==='closedports'){drift-=a.current.strict*.01;n.tension=clamp((n.tension||0)-a.current.strict*.01*w*dt,0,100);}
        if(drift)n.relation=clamp((n.relation||0)+drift*w*dt,0,100);
      }
      if(id==='goldstandard'&&s.economy){s.economy.inflation-=(s.economy.inflation-.01)*a.current.reserve/100*.3*w*Math.min(1,dt);s.monetaryPressure=Math.max(0,(s.monetaryPressure||0)*(1-a.current.reserve/100*.2*w*Math.min(1,dt)));}
    }
  }
  function view(s,id){
    const d=find(id),a=initialize(s).active[id],gate=access(s,d),p=preview(s,id),sample={...defaults(d)};
    const potential=d.effect(sample,s)||{};
    return {...d,unlocked:gate.ok,lock:gate.message,active:a?{...a,progress:progress(s,a),effects:effectOf(s,d,a),full:effectOf(s,d,a,true),upkeep:upkeepOf(s,d,a)}:null,preview:p,potential,
      conflictsWith:rivals(d).map(o=>o.name),upkeepPreview:d.upkeep?d.upkeep(sample,s):{}};
  }
  function managed(s,bind){const c=initialize(s);for(const [id,a] of Object.entries(c.active)){const d=find(id),i=d.instruments.find(i=>i.bind===bind);if(i)return {id,name:d.name,instrument:i.name,value:a.values[i.key]};}return null;}
  root.CivilCharters={effectText,domains,definitions,labels,percentKeys,initialize,capacity,access,preview,enact,repeal,setInstrument,display,bounds,effects,upkeep,tick,view,managed,progress};
})(typeof window!=='undefined'?window:globalThis);
