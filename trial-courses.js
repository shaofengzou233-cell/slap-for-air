import {EXTRA_ROUTES,EXTRA_STAGES,buildExpress} from './express-stages.js?v=21.1.0';
import {TUNING,rng} from './pace-config.js?v=17.0.0';
import {BOUNCE,springBox} from './bounce.js?v=20.5.0';

export const TRIAL_STAGES=Object.freeze({
 ...EXTRA_STAGES,
 25:{name:'第 25 关',title:'极速换乘',hint:'借步道甩开追兵，提前切出抢落点',description:'步道冲刺，弹跳切入。',ratios:[.60,.75,.875]},
 30:{name:'第 30 关',title:'空中接力',hint:'起跳后横移，对准第二只橙箱',description:'空中接力，落地连掌。',ratios:[.64,.78,.89]},
 32:{name:'第 32 关',title:'暴雨追逐',hint:'临近积水再跳，让追兵滑倒',description:'引追兵入水，换边连击。',ratios:[.61,.75,.85]},
 36:{name:'第 36 关',title:'列车到站',hint:'追上冒烟的散队，借直梯绕回身后',description:'截击移动目标，直梯反打。',ratios:[.60,.75,.86]},
});
export const TRIAL_LEVELS=Object.keys(TRIAL_STAGES).map(Number);
export const TRAIN={front:7.85,inside:8.72,step:7.26};
const zAt=d=>TUNING.startZ-d;
const point=(id,d,x)=>({id,d,x,z:zAt(d)});
const bound=(x,min,max)=>Math.min(max,Math.max(min,x));
const stages={
 ...EXTRA_ROUTES,
 25:{base:15.5,length:451,attacks:[32,103,197,256,309],pressure:1.34},
 30:{base:16.4,length:420,attacks:[29,80,117,150,232,282,317],pressure:1.48},
 32:{base:15.8,length:412,attacks:[39,85,163,212,289,330],pressure:1.34},
 36:{base:16,length:429,attacks:[44,111,173,260,308],pressure:1.26},
};

export function trialCourse(level,seed){
 const random=rng(seed^Math.imul(level,0x32bd6e1)),sign=()=>random()<.5?-1:1;
 const side=sign(),extra=(value,scale)=>value+(random()*2-1)*scale;
 const {base,length,attacks,pressure}=stages[level],finale=length-69;
 const layout={id:'trial-'+level,number:(seed%3)+1,seed,mirror:side,pace:{base,tunnel:22,belt:29},jump:true,
  obstacles:[],courseObstacles:[],targets:[],tunnels:[],belts:[],jets:[],dashes:[],lifts:[],palms:[],doors:[],
  halls:[],fragments:[],length,finish:length-3,finale,comboBoost:true,
  pursuit:{hideWaterSign:true,waterX:100,waterDistance:-90,stopDistance:finale,
   chasePace:base,pressure,visibleCatch:true,startDistance:9,allowExtraUntil:finale-18,
   waves:attacks.map((d,i)=>({key:'pack-'+i,from:d-30,to:d-7,max:4,cap:4})),
   attackWindows:attacks.map((d,i)=>({from:d,to:Math.min(d+27,finale-21),attack:i%2?'kick':'pounce'}))}};
 const token=id=>'trial-'+level+'-'+id;
 function add(d,x,encounter,options={}){
  // Keep feet clear of the spring or luggage underneath a flight path.
  for(const item of layout.courseObstacles){
   if(item.kind==='cart'||item.kind==='queue'||Math.abs(x-item.x)>item.halfX+.3)continue;
   const dz=d-item.d,room=item.halfZ+.33;
   if(Math.abs(dz)<room)d=item.d+(dz<0?-room:room);
  }
  layout.targets.push({...point(token('target-'+layout.targets.length),d,bound(x,-5.55,5.55)),type:'normal',encounter,
   ...(d>=finale?{finale:true,group:encounter}:{}),
   pose:Math.floor(random()*3),phase:random()*6.28,fall:Math.floor(random()*3),...options});
 }
 // Anchor the ends of each phrase to its obstacle; vary the cadence and shape inside it.
 function group(key,start,end,a,b,count,shape='mix'){
  const kind=shape==='mix'?['arc','split','cross'][Math.floor(random()*3)]:shape;
  const bend=sign()*extra(.86,.45),phase=Math.floor(random()*3);
  for(let i=0;i<count;i++){
   const u=i/(count-1),v=i&&i<count-1?u+extra(0,.22)/(count-1):u;
   const d=start+(end-start)*v;
   const x=side*(a+(b-a)*u+extra(0,.19)+(kind==='arc'?bend*Math.sin(u*Math.PI):0));
   const move=kind==='cross'&&i%2===phase%2;
   add(d,x,key,move?{walk:{x:Math.min(1.68,5.9-Math.abs(x)),z:.62,rate:extra(1.65,.42),phase:random()*6.28}}:{});
   if(kind==='pair'||kind==='split'&&(i+phase)%3===0)
    add(d+extra(.5,.21),x-Math.sign(x||1)*extra(1.08,.13),key);
  }
 }
 const tunnel=(from,to)=>layout.tunnels.push({id:token('passage-'+from),from,to,exit:'换乘大厅'});
 const belt=(from,to,x)=>layout.belts.push({id:token('belt-'+from),from,to,x:side*x,half:1.28,speed:7});
 const pad=(from,x,span=25)=>layout.dashes.push({from,to:from+span,x:x*side,width:1.32});
 const palm=(d,x)=>layout.palms.push(point(token('palm-'+d),d,x*side));
 function spring(key,d,x,more={}){
  const box={...springBox(token(key),d,x*side,TUNING.startZ),...more};
  layout.courseObstacles.push(box);
  return box;
 }
 function cases(d,x,count=2){
  layout.courseObstacles.push({...point(token('bags-'+d),d,x*side),kind:'case',
   joinedCases:count,halfX:count*1.02,halfZ:.48,corner:.12,height:.40});
 }
 function cart(d){
  const x=sign()*7.5;
  layout.courseObstacles.push({...point(token('cart-'+d),d,x),kind:'cart',halfX:1.39,halfZ:.66,corner:.13,height:1.58,
   pendingCrossing:true,travel:{from:x,to:-x,start:1e5,end:1e5+3}});
 }
 function landing(d,x){
  group('landing',d,d+6,x,x-.65,4,'pair');
 }
 function doors(offsets){
  for(const [i,offset] of offsets.entries()){
   const d=extra(offset,1.8),id=token('door-'+i);
   // The second door follows a sprint pad. Allow the last walker to light up
   // with at least half a second to react even when the pad was taken.
   const door={id,d,z:zAt(d),release:d-(i===1?47:35),passengers:[]};
   layout.doors.push(door);
   for(let n=0;n<8;n++)door.passengers.push({door:id,delay:.64+Math.floor(n/2)*.19+extra(0,.05),
    entryZ:zAt(d+(n%2?.38:-.38)),endX:6.18+(n%3)*.5,endZ:zAt(d+(n%2?1:-1)*(2.45+n*1.24)),
    walkFor:1.18+n*.063,kind:n%3===0?'phone':n%2?'chat':'queue'});
   const reverse=random()<.5;
   for(let n=0;n<7;n++){
    const end=d+16+n*2.88+extra(0,.32),cross=(n<4)!==reverse;
    const x=cross?extra(3.5,.25):extra(4.95,.39);
    add(end,x,'door-wave-'+i,{doorWalk:{
     door:id,delay:.65+Math.floor(n/2)*.15,entryZ:zAt(d+(n%2?.48:-.48)),
     endX:x,endZ:zAt(end),walkFor:1.13+n*.085,lightFor:.28+random()*.08,
     drift:cross?extra(-8.15,.6):extra(-.85,.4),duration:extra(1.64,.22),
    }});
   }
  }
 }
 const flank=sign(),edge=extra(4.65,.4);
 group('opening',5,24,0,flank*3.1,6,'split');
 if(EXTRA_ROUTES[level]){
  buildExpress(level,layout,{group,side,flank,edge,extra,add,token,point,pad,belt,tunnel,spring,cases,cart,palm,landing,doors});
 }else if(level===25){
  tunnel(56,196);tunnel(280,371);
  group('threshold',30,54,-flank*3.8,1.75,7);
  belt(69,98,2.65);
  group('rapid',62,92,2.7,2.5,8,'split');
  group('cross-track',102,121,1.75,-2.85,5,'cross');
  const fork=extra(153,2);
  belt(126,fork+24,-2.8);
  group('belt-entry',125,fork-15,-2.9,-2.6,4,'arc');
  group('safety',fork-8,fork+20,-2.8,-3,4,'line');
  spring('fork-orange',fork,2.8);
  cases(fork+10,.54,1);
  group('cut-in',fork-7,fork+14,2.4,3.4,8,'pair');
  landing(fork+22.9,3.65);
  group('merge',190,210,1.1,-edge,6);
  pad(218,-3.45);group('accelerate',216,241,-3.6,-1.3,7,'split');
  cart(252);group('rejoin',258,280,flank*4.6,1.6,6,'cross');
  cases(292,0,3);
  group('far-edge',300,320,-flank*edge,-flank*2.7,6);
  belt(329,365,flank*2.8);
  group('express',330,362,flank*2.6,flank*3.2,9,'split');
  group('turn',370,380,-.4,-3.6,4,'line');
 }else if(level===30){
  group('approach',31,53,-flank*edge,2.65,7);
  spring('warmup',58,2.65);cases(66,2.6);
  landing(58+base*BOUNCE.speed*BOUNCE.seconds-.59,2.6);
  group('switch',89,107,-edge,-2.7,6,'cross');
  cases(114,-2.4);group('exit',120,136,-1.75,edge,5);
  pad(132,3.8,19);
  const first=extra(179,2),a=-flank*2.9,b=flank*2.8;
  const range=base*BOUNCE.speed*BOUNCE.seconds;
  group('relay-entry',148,first-4,flank*3.5,a,8,'split');
  const lead=spring('relay-one',first,a),second=first-lead.halfZ+range+.05;
  spring('relay-two',second,b,{chainFrom:lead.id});
  cases(first+8,0);cases(second+8,b);
  group('air-cross',first+2.4,second-2.4,a*.76,b*.88,4,'line');
  group('air-chain',second+2.2,second+13.6,b,b+.55*flank,6,'pair');
  landing(second+range,b);
  group('fallback',second+1,second+16,a,a-.45*flank,3,'line');
  cart(230);group('escape',239,258,-flank*edge,-flank*2,6,'cross');
  pad(257,-flank*2);
  group('burst',262,280,-flank*2,flank*4,6,'split');
  group('reset',288,304,flank*edge,flank*2.4,5);
  cases(314,flank*1.6,3);
  group('cross-back',322,344,-flank*edge,-flank*2.3,7,'split');
 }else if(level===32){
  layout.rain=true;
  const water=extra(139,3),lane=-1.6;
  layout.water={d:water,x:lane*side,z:zAt(water),drySide:side};
  Object.assign(layout.pursuit,{waterDistance:water,waterX:layout.water.x,waterWidth:3.12,waterDepth:1.19,
   pools:[[57,flank*2.65,1.4,.87],[233,2.3,2.35,1.12],[271,-2.1,2.62,1.16]]
    .map(([d,x,width,depth])=>({d,x:x*side,width,depth}))});
  group('first-bank',30,51,-flank*edge,flank*2.6,7,'split');
  group('dry-cut',64,81,-flank*edge,-flank*2,6);
  pad(82,-flank*2,18);
  group('wet-entry',87,102,-flank*2,3.8,5,'cross');
  group('lure',108,water-3,2.8,lane,9,'split');
  group('far-bank',water+1.6,water+11.8,lane-.55,-3.25,6,'pair');
  group('outer-bank',water+15,water+19,-4.85,-4.2,3,'line');
  group('detour',water+4,water+16,4.35,3.35,3,'line');
  group('under-roof',168,187,2.5,edge,6);
  palm(164,2.45);
  cases(196,1.1);group('second-lure',203,229,-4.4,2.35,8,'split');
  group('splash-cut',238,247,2.05,.8,4,'pair');
  group('third-lure',253,268,-3,-1.8,5,'line');
  group('bank',277,292,-2,-edge,5,'split');
  pad(298,-3.4,21);
  group('rain-dash',300,315,-3.5,2.8,5,'split');
  group('last-cut',323,339,edge,2.6,5,'cross');
 }else{
  group('approach',32,58,-flank*edge,2.85,7,'split');
  doors([53,130,222,309]);
  group('after-door',95,114,-edge,-2,6,'cross');
  pad(114,-2,21);group('rush',120,137,-2,2.45,6,'split');
  group('chase',170,190,side*3.75,side*-2.5,7,'split');
  const lift={...point(token('lift'),202,-2.25),kind:'lift',halfX:1.49,halfZ:1.54,corner:.08,height:2.65,opening:1.74};
  layout.lifts.push(lift);layout.courseObstacles.push(lift);
  group('bypass',197,207,side*3.65,side*4.2,3,'line');
  group('return',214,229,side*-3.1,side*2.7,5,'cross');
  group('intercept',261,278,-4.5,-2.4,6);
  palm(282,-2.55);
  group('wide',287,314,-4.9,3.3,8,'split');
  pad(347,2.5,18);
  group('door-exit',348,356,2.6,.4,3,'line');
 }
 // The final sprint always has three visible bursts with room to change sides.
 const lane=sign();
 group('final-a',finale+4,finale+16,3.9*lane,2.7*lane,5,'pair');
 group('final-b',finale+26,finale+39,-2.7*lane,-edge*lane,6,'pair');
 group('final-c',finale+49,finale+64,1.7*lane,3.5*lane,7,'pair');
 for(const item of layout.courseObstacles.filter(o=>o.kind==='queue')){
  for(const t of layout.targets){
   if(Math.abs(t.d-item.d)>item.halfZ+.4)continue;
   const offset=t.x-item.x;
   if(Math.abs(offset)<.81)t.x=item.x+(Math.sign(offset)||1)*.81;
  }
 }
 if(layout.ramp?.split){
  for(const t of layout.targets){
   if(t.encounter==='upper')t.x=bound(t.x,-5.05,-1.15);
   if(t.encounter==='lower')t.x=bound(t.x,1.10,5.25);
  }
 }
 layout.targets.sort((a,b)=>a.d-b.d);
 return layout;
}
export function railPassengerPose(member,age){
 const u=age-member.delay;
 const stepping=bound(u/.49,0,1),walking=bound((u-.49)/Math.max(.01,member.walkFor-.49),0,1);
 const away=u<.49?TRAIN.inside+(TRAIN.step-TRAIN.inside)*stepping:TRAIN.step+(member.endX-TRAIN.step)*walking;
 const z=member.entryZ+(member.endZ-member.entryZ)*walking;
 const moving=member.drift!==undefined;
 const travel=moving?bound((u-member.walkFor-member.lightFor-.14)/member.duration,0,1):0;
 const drifting=travel>0&&travel<1;
 return {x:away+(member.drift??0)*travel,z,walking:u>0&&u<member.walkFor||drifting,travel,heading:drifting?-Math.PI/2:u<.49?-Math.PI/2:Math.atan2(member.endX-TRAIN.step,member.endZ-member.entryZ),
  standing:u>=member.walkFor,lighting:u>=member.walkFor&&u<member.walkFor+(member.lightFor??0),
  smoke:moving&&u>=member.walkFor+member.lightFor};
}
