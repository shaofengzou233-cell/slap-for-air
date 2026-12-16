import {serviceGate} from './warning-gate.js?v=20.5.2';
import {TUNING} from './pace-config.js?v=17.0.0';

export const EXPRESS={
 26:['车尾抢位','看准推车方向，抢到车尾的斜队。',432,[38,94,157,232,304],1.38,[.60,.74,.85]],
 27:['红灯转弯','闸灯闪烁时向开口切入。',428,[40,136,192,270,322],1.42,[.64,.79,.915]],
 28:['大厅起飞','穿过背包，空中沿斜队横扫。',454,[42,98,221,282,338],1.37,[.60,.74,.85]],
 29:['留给谁追','带追兵进梯，或沿外侧抢短队。',438,[43,96,184,225,310],1.52,[.59,.71,.80]],
 31:['屋檐下','在雨棚边截住两面靠近的人。',424,[42,104,166,232,301],1.45,[.61,.75,.85]],
 33:['雨停那一刻','雨停后跟住散开的队伍。',425,[38,91,153,226,300],1.43,[.61,.74,.85]],
 34:['跨过积水','弹跳越水，或抢干路的限时大掌。',433,[38,100,181,239,291,335],1.53,[.60,.73,.84]],
 35:['雨棚尽头','用积水脱身，再从检修闸旁抢过。',451,[36,98,145,204,278,341],1.68,[.73,.805,.90]],
 37:['队尾插空','绕过排队栏，切入下一队。',436,[39,104,159,217,272,324],1.55,[.56,.68,.79]],
 38:['桥上桥下','左侧上桥，右侧进梯，出口再汇合。',448,[41,125,218,278,331],1.54,[.56,.66,.735]],
 39:['借一双大手','选好拿手套的时机，接住散开的双排。',435,[36,91,154,208,278,322],1.53,[.56,.66,.72]],
 40:['春运最后一班','截击出站人群，甩开追兵，飞过最后一排。',474,[35,90,150,222,281,330,371],1.78,[.69,.745,.804]],
};
export const EXTRA_STAGES=Object.fromEntries(Object.entries(EXPRESS).map(([n,[title,hint,,,,ratios]])=>
 [n,{name:'第 '+n+' 关',title,hint,description:hint,ratios}]));
export const EXTRA_ROUTES=Object.fromEntries(Object.entries(EXPRESS).map(([n,[,,length,attacks,pressure]])=>
 [n,{base:+n>=35?16.65:16.1,length,attacks,pressure}]));
const fork=Object.freeze({start:104,up:21,deck:55,down:21,height:5.45,split:true});
export function buildExpress(level,layout,tools){
 const {group:g,side,flank:f,edge:e,extra,add,token,point,pad,belt,tunnel,spring,cases,cart,palm,landing,doors}=tools;
 const at=(key,d,x)=>point(token(key+d),d,x*side);
 function lift(d,x){
  const item={...at('lift',d,x),kind:'lift',halfX:1.49,halfZ:1.54,corner:.08,height:2.65,opening:1.74};
  layout.lifts.push(item);layout.courseObstacles.push(item);
 }
 function gate(d,x){
  layout.courseObstacles.push(serviceGate(token('gate'+d),d,side*x,TUNING.startZ));
 }
 function fence(from,to,x=0){
  layout.courseObstacles.push({...at('queue',(from+to)/2,x),kind:'queue',halfX:.22,halfZ:(to-from)/2,height:1.38,corner:.07});
 }
 function rain(pools,stop){
  layout.rain=true;layout.rainStop=stop;
  const [d,x,w,h]=pools[0];
  layout.water=at('water',d,x);
  Object.assign(layout.pursuit,{waterX:x*side,waterDistance:d,waterWidth:w,waterDepth:h,
   pools:pools.slice(1).map(([d,x,width,depth])=>({d,x:x*side,width,depth}))});
 }
 // Release by remaining distance, so arriving early still gives a readable interception.
 function flow(key,d,x,to,n,spacing=3.6,lead=22){
  for(let i=0;i<n;i++){
   const z=d+i*spacing+extra(0,.41);
   add(z,side*(x+extra(0,.30)),key,{walk:{kind:'linear',release:z-lead-extra(0,2),
    dx:side*(to-x),dz:extra(-.85,.6),seconds:extra(1.52,.34),start:Infinity,end:Infinity}});
  }
 }
 function sprint(d,x,to){pad(d,x,25);g('sprint',d+2,d+24,x,to,7,'split');}
 function bank(d,x){g('bank',d+3,d+17,x,x*.67,5,'pair');}
 function duo(key,d,to,x,spread,n){
  for(let i=0;i<n;i++){
   const center=x+Math.sin(i*.58)*.75;
   for(const dir of [-1,1])add(d+(to-d)*i/(n-1)+extra(0,.32),side*(center+dir*spread),key);
  }
 }
 switch(level){
 case 26:
  tunnel(32,114);belt(44,78,-2.8*f);
  g('portal',31,52,4*f,-2.7*f,6);g('belt',57,81,-2.8*f,-2.5*f,7,'split');
  cart(99);cart(205);cart(307);
  layout.courseObstacles.forEach((item,i)=>{item.x=item.travel.from=(i%2?1:-1)*7.5*f*side;item.travel.to=-item.x;item.span=[1.6,1.24,1.43][i]});
  g('bait',85,92,-3*f,-4*f,3,'pair');
  flow('tail',105,-4.6*f,1.8*f,8);sprint(140,2.5*f,4*f);
  g('double',171,199,4*f,-2*f,8,'split');
  flow('return',211,4.5*f,-2*f,8);cases(249,0,3);
  g('gap',257,278,-e*f,-2*f,7,'split');g('feint',281,301,3*f,4.4*f,6);
  flow('close',314,-4.3*f,1.7*f,6);sprint(335,1.4*f,-4*f);
  break;
 case 27:
  layout.pursuit.startDistance=87;layout.pursuit.waves=layout.pursuit.waves.slice(1);
  gate(70,f);gate(243,-f);
  g('red',30,59,1.3*f,e*f,8,'split');g('exit',71.5,90,-3*f,-4.5*f,8,'pair');
  tunnel(90,170);belt(99,141,-2.8*f);
  g('recovery',99,138,-2.85*f,-2.65*f,10,'split');g('cut',146,168,-2*f,4.5*f,7);
  cases(180,1.1*f);g('switch',187,211,-4*f,3.6*f,7,'cross');
  g('second-red',214,235,-1*f,-e*f,6,'split');g('exit2',244.5,259,3.7*f,2.8*f,7,'pair');
  sprint(267,2.2*f,-3*f);flow('scatter',296,4*f,-3.8*f,8);
  g('edge',329,351,-4*f,2*f,7,'split');
  break;
 case 28:
  tunnel(34,101);belt(49,86,2.35*f);
  g('entry',30,52,-3*f,2.2*f,7);g('belts',56,87,2.7*f,2.2*f,8,'split');
  g('hall',94,117,2*f,-2.9*f,7,'cross');
  layout.halls.push({id:token('hall'),from:103,to:217});
  layout.jets.push(at('jet',121,-2.9*f));
  cases(143,0,3);cases(173,-.4,2);
  g('air-in',127,141,-3*f,-.8*f,5,'pair');g('air-slant',147,167,-.8*f,4.6*f,8,'pair');
  g('air-back',177,193,4*f,-3*f,7,'pair');
  flow('landing',201,-4.8*f,2.1*f,7);sprint(231,1.6*f,-4*f);
  cart(269);g('tail',276,300,e*f,2.5*f,7);g('far',306,328,-4.4*f,-2.2*f,7,'split');
  cases(337,0);g('exit',344,377,-3*f,e*f,10,'cross');
  break;
 case 29:
  g('pair',32,59,-4*f,2.7*f,8,'split');flow('hurry',64,-4*f,3.6*f,8);
  lift(124,2.5*f);g('lure',96,115,-3*f,2.45*f,6,'pair');
  g('fast',120,136,-2.9*f,-4.7*f,6,'split');bank(130,2.6*f);
  g('merge',154,178,1*f,-e*f,8);cases(188,0,3);
  sprint(197,-3*f,3.6*f);g('invert',229,250,4*f,-2.7*f,7);
  lift(265,-2.35*f);g('take',257,276,2.8*f,4.6*f,6,'split');
  bank(270,-2.8*f);flow('intercept',297,-e*f,2.2*f,9);
  g('outer',335,360,e*f,-3*f,8,'cross');
  break;
 case 31:
  rain([[63,2.5*f,1.7,.85],[183,-2*f,2.5,1.1],[298,f,2.4,1.1]]);
  flow('shelter',33,e*f,-1*f,7);bank(64,2.6*f);
  palm(85,-2.7*f);
  flow('merge',91,-e*f,.5*f,9);flow('merge',93,e*f,-.4*f,8);
  sprint(128,f,-3.5*f);g('gutter',159,179,3*f,-2*f,7,'split');bank(184,-2.9*f);
  cart(216);flow('cross',223,e*f,-1*f,8);g('stragglers',228,245,-4*f,-3*f,4,'line');
  g('lure',261,294,-e*f,f,10,'cross');bank(298,2.4*f);
  sprint(322,2*f,-4*f);
  break;
 case 33:
  rain([[74,1.8*f,2.3,1],[211,-1.6*f,2.7,1.1]],148);
  g('crowd',31,65,4.7*f,3.6*f,10,'split');bank(75,2.4*f);
  g('roof',98,124,-4.5*f,-2.9*f,8,'pair');cases(133,0,2);
  g('roof-end',140,154,-3.5*f,.5*f,5,'split');
  palm(153,.3*f);
  flow('scatter',161,.3*f,e*f,7,3.55,16);flow('scatter',165,-.2*f,-e*f,5,4.42,16);
  g('slow',191,207,.1,-2*f,5,'line');bank(212,-3*f);sprint(239,-2*f,4*f);
  cart(278);flow('fans',285,-f,-e*f,6);flow('fans',303,f,e*f,6);
  g('merge',331,350,3*f,-3*f,6,'split');
  break;
 case 34:
  rain([[67,-2*f,2,.9],[164,2*f,2.62,1.24],[278,-2*f,2.5,1]]);
  g('wet',31,63,4*f,-2*f,9,'split');bank(68,-2*f);flow('cross',92,e*f,-4*f,8);
  g('fork',123,143,-2.8*f,1*f,6);spring('pool',154,2.9*f);
  palm(154,-3.1*f);g('air',157,168,2.9*f,4*f,5,'pair');landing(171,3.5*f);
  g('dry',158,177,-3*f,-2.3*f,6,'line');
  duo('spread',186,213,0,1.92,8);sprint(222,2*f,-4*f);
  g('lure',250,274,4*f,-1.9*f,7,'cross');bank(279,-3*f);
  cases(307,0,3);g('close',314,354,-e*f,4*f,12,'split');
  break;
 case 35:
  rain([[62,2*f,2,.93],[135,-1.6*f,3,1.24],[200,2*f,2.37,1.16]],219);
  g('rain',31,59,-e*f,2*f,8,'split');bank(63,2.6*f);
  g('angle',87,108,-3*f,4*f,7,'cross');g('lure',111,131,4*f,-2*f,7);bank(135,-2.75*f);
  palm(153,-3.3*f);
  flow('rush',160,-4.4*f,3*f,10);bank(200,3*f);
  gate(255,f);g('warning',224,246,-2*f,e*f,7,'split');pad(262,-1.85*f,24);
  g('outside',256.5,281,-4*f,-3.6*f,10,'pair');g('inside',265,279,-1.5*f,-1.8*f,4,'line');
  cart(299);g('escape',307,327,e*f,-2.4*f,7);cases(337,0,3);
  g('last',344,375,4*f,-e*f,10,'split');
  break;
 case 37:
  doors([48]);g('door-entry',31,53,-e*f,2*f,7);
  for(const [i,d] of [99,186,273].entries()){
   const a=i%2?-f:f;
   fence(d,d+26);fence(d+35,d+48,-3.3*a);
   g('long',d-3,d+22,3.9*a,1.7*a,8,'split');
   g('short',d-2,d+18,-3.5*a,-1.3*a,5,'line');
   flow('tail',d+31,4.7*a,.8*a,6,3.9);
   g('switch',d+58,d+75,-4.6*a,2.1*a,6,'cross');
  }
  pad(161,-2*f,18);pad(333,-3.7*f,22);
  g('exit',353,361,2*f,4*f,3,'pair');
  break;
 case 38:
  layout.ramp=fork;layout.pursuit.bridge=true;
  g('entrance',32,59,-4*f,3*f,8,'split');flow('choice',65,-4*f,3*f,8);
  lift(146,3.15*side);
  for(const [i,x] of [-4.2,-1.9,-4.6,-2.15].entries())
   g('upper',106+i*24,124+i*24,side*x,side*(x<-3?x+1:x-1),6,'split');
  g('lower',108,135,4.7*side,2.2*side,9,'cross');
  g('lower',155,174,2.2*side,5*side,7,'pair');g('lower',181,197,4.4*side,1.6*side,5,'line');
  g('rejoin',208,227,-e*f,3*f,6);sprint(235,3*f,-3*f);
  cases(270,0,3);flow('across',278,4*f,-4*f,8);
  g('switch',310,334,-e*f,2*f,8);cart(344);g('close',351,372,4*f,-4*f,7,'split');
  break;
 case 39:
  g('approach',33,62,-4*f,e*f,9,'split');cart(76);
  flow('choose',82,e*f,-1.5*f,7);
  fence(115,190);palm(121,-3*f);palm(183,3*f);
  duo('early',128,170,-3*f,1.85,11);duo('late',124,168,3*f,.63,11);
  g('exit-left',176,187,-3*f,-2*f,4,'line');g('exit-right',181,189,3*f,2*f,3,'line');
  duo('fan',199,227,0,1.98,9);cases(239,0,3);sprint(247,3*f,-4*f);
  flow('pair',280,-4.2*f,3*f,8);g('far',312,328,4*f,2*f,6,'split');
  g('edge',335,359,-e*f,2*f,8,'cross');
  break;
 case 40:
  doors([47,114]);g('arrival',32,57,-4*f,2.9*f,8,'split');
  g('join',90,112,-4*f,3*f,7,'cross');g('lure',155,181,4*f,-2.55*f,8,'split');
  lift(193,-2.55*f);belt(186,223,2.85*f);
  g('express',187,219,2.7*f,3*f,10,'line');bank(199,-3.6*f);
  g('merge',229,253,-4*f,4*f,8,'cross');gate(275,f);
  g('risk',256,267,3*f,e*f,4,'pair');bank(278,-3.6*f);
  sprint(300,-2.7*f,4*f);flow('outside',331,4*f,-3*f,7);
  spring('last',362,2.75*f);cases(371,1.7*f,2);
  g('takeoff',356,375,2.9*f,3.8*f,7,'split');landing(379,3*f);
  g('missed',367,383,-3*f,-3.8*f,4,'line');g('rejoin',390,401,-3*f,.7,4,'pair');
  break;
 }
}
