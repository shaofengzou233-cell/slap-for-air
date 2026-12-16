import {TUNING,rng} from './pace-config.js?v=17.0.0';
import {BOUNCE,springBox} from './bounce.js?v=20.5.0';

export const TRIAL_STAGES=Object.freeze({
 25:{name:'第 25 关',title:'提前下步道',hint:'离带踩橙箱，或留在步道追短队',description:'提前换边弹过低箱，落向斜队。',ratios:[.37,.59,.76]},
 30:{name:'第 30 关',title:'二次起跳',hint:'在第一次弹起时瞄准下一只橙箱',description:'踩中第二只箱子，空中接力。',ratios:[.37,.59,.75]},
 32:{name:'第 32 关',title:'借水甩人',hint:'临近积水再跳，或从干边让开',description:'让身后的追兵滑进水里，再去接远侧队伍。',ratios:[.36,.56,.72]},
 36:{name:'第 36 关',title:'车门开了',hint:'先看亮灯，再找站台上冒烟的人',description:'留心四次开门和走到站台才点烟的乘客。',ratios:[.37,.58,.76]},
});
export const TRIAL_LEVELS=Object.keys(TRIAL_STAGES).map(Number);
export const TRAIN={front:7.85,inside:8.72,step:7.26};
const zAt=d=>TUNING.startZ-d;
const between=(rand,span)=>(rand()-.5)*2*span;
const point=(id,d,x)=>({id,d,x,z:zAt(d)});
const bound=(x,min,max)=>Math.min(max,Math.max(min,x));

export function trialCourse(level,seed){
 const random=rng(seed^Math.imul(level,0x32bd6e1)),side=random()<.5?-1:1;
 const base=level===32?14.2:level===36?15.3:15.5;
 const layout={id:'trial-'+level,number:(seed%3)+1,seed,mirror:side,pace:{base,belt:22.5},jump:true,
  obstacles:[],courseObstacles:[],targets:[],tunnels:[],belts:[],jets:[],dashes:[],lifts:[],palms:[],doors:[],
  halls:[],fragments:[],length:level===25?363:level===30?352:level===32?346:374};
 const token=id=>'trial-'+level+'-'+id;
 const extra=(value,scale)=>value+between(random,scale);
 const add=(d,x,encounter,options={})=>{
  layout.targets.push({...point(token('target-'+layout.targets.length),d,x),type:'normal',encounter,
   pose:Math.floor(random()*3),phase:random()*6.28,fall:Math.floor(random()*3),...options});
 };
 function trainRows(key,at,x,lanes,spacing=4.2){
  let d=at;
  for(const [i,value] of lanes.entries()){
   const lane=side*bound(x+value+between(random,.17),-5.16,5.16);
   add(d,lane,key);
   if(i%4===2)add(d+.43,lane-side*(value<0?-.76:.76),key);
   d+=extra(spacing,.48);
  }
 }
 function belt(key,from,to,x){
  layout.belts.push({id:token(key),from,to,x:x*side,half:1.18,speed:22.5-base});
 }
 function tunnel(key,from,to){layout.tunnels.push({id:token(key),from,to,exit:'换乘大厅'});}
 function spring(key,d,x,more={}){
  const box=springBox(token(key),d,x*side,TUNING.startZ);
  layout.courseObstacles.push({...box,...more});
  return box;
 }
 function cases(key,d,x,count=1,width=count>1?count*1.02:1.02){
  layout.courseObstacles.push({...point(token(key),d,x*side),kind:'case',
   joinedCases:count,halfX:width,halfZ:.48,corner:.12,height:.40});
 }
 function landGroup(key,at,x){
  for(const [i,[distance,lane]] of [[0,-.48],[.45,.49],[1.37,-1.05],[1.73,.98],[3.65,-.13],[4.15,.71]].entries()){
   add(at+distance+between(random,.09),side*(x+lane+between(random,.13)),key);
  }
 }
 const sprint=level===25?-1.75:1.05;
 trainRows('opening',5,0,[0,.53,-.15,.73,1.02,.96,1.25,1.62],4.15);
 if(level===25){
  tunnel('tunnel-1',12,87);tunnel('fork-tunnel',91,171);tunnel('last-tunnel',234,289);
  belt('intro-belt',18,55,1.35);
  trainRows('intro-exit',39,1.42,[.04,.08,0,-.8,-2.68,-3.28,-3.1,-2.83,-2.67],4.2);
  const fork=extra(137.0,1.15);
  belt('fork-belt',96,fork+9.3,sprint);
  trainRows('belt-lane',87,sprint,[.1,-.17,.13,-.12,0,-.16,.15],4.7);
  trainRows('short-queue',fork-14.8,sprint,[.12,-.24,.15,-.15,.03,.28,.08],4.15);
  spring('fork-orange',fork,2.46);
  cases('over-box',fork+7.1,2.04,2);
  for(const [offset,x] of [[-8,1.68],[-3,2.54],[6.1,2.65],[11.1,2.99]])
   add(fork+offset,side*x,'spring-approach');
  landGroup('spring-landing',fork+15.6,2.42);
  trainRows('hall-cross',166,2.25,[0,-.14,.26,.33,-1.40,-3.15,-4.50,-4.83,-4.55,-4.55,-4.1],4.2);
  trainRows('hall-edge',217,-1.25,[-.15,.03,.22,.38,1.65,2.4,2.5],4.1);
  belt('exit-belt',242,273,1.55);
  trainRows('last-belt',248,1.54,[.14,0,-.15,.03,.15,.18,-.21,-.3,-.4],4.05);
  trainRows('station-finish',293,2.5,[.11,.08,-.30,-1.15,-2.45,-3.35,-4.61,-4.67,-4.48,-3.74,-2.75,-1.6,-1.32,-.7],4.2);
 }else if(level===30){
  tunnel('tunnel-entry',10,85);tunnel('tunnel-exit',226,300);
  const intro=extra(54.0,1.0);
  spring('warmup',intro,1.82);
  trainRows('warmup-lane',40,1.68,[-.15,.04,.23],4.0);
  cases('warmup-box',intro+7.1,1.78,2);
  landGroup('warmup-landing',intro+15.6,1.7);
  trainRows('warmup-runout',78,1.25,[.17,.02,-.55,-2.25,-3.4,-3.65,-3.55,-3.3,-2.8,-2.0,-.85],4.2);
  const first=extra(151,1.8),from=-2.42,to=2.60;
  const firstBox=spring('relay-one',first,from);
  const second=first-firstBox.halfZ+base*BOUNCE.speed*BOUNCE.seconds+.05;
  spring('relay-two',second,to,{chainFrom:firstBox.id});
  cases('airline-box',first+7.9,-.78,2);
  cases('relay-box',second+8.0,1.56,2);
  trainRows('relay-entry',132,from,[.08,.1,-.05,.15],3.95);
  for(const [off,x] of [[4.5,-1.9],[7.3,-1.28],[11.3,.25],[13.5,1.02]])
   add(first+off,side*x,'relay-transfer');
  for(const [off,x] of [[3.2,2.1],[6.95,2.6],[9.5,1.9],[12.5,.92]])
   add(second+off,side*x,'relay-air');
  landGroup('relay-end',second+15.5,1.22);
  trainRows('ground-recovery',second+1.6,-3.26,[.1,-.12,-.22,-.1,.2,.25],3.6);
  trainRows('hall-finish',199,1.16,[.12,.24,.9,1.6,2.7,3.62,3.69,3.12,2.25,-.06,-1.5],4.25);
  belt('recovery-belt',241,270,-1.25);
  trainRows('recovery-side',246,-1.55,[.05,.03,.37,.24,-.06,-.33,-.73,-1.75,-2.15,-2.43,-1.41,-.3],4.2);
  trainRows('last-run',303,.20,[.07,.81,1.43,2.28,2.62,2.65,2.77,1.19,.38,-.11,-.25],3.8);
 }else if(level===32){
  const water=extra(129,2.20),lane=-1.64;
  layout.rain=true;
  layout.water={d:water,x:lane*side,z:zAt(water),drySide:side};
  layout.pursuit={waterDistance:water,waterX:layout.water.x,waterWidth:3.12,waterDepth:1.19,
   hideWaterSign:true,stopDistance:water+26,chasePace:14.83,visibleCatch:true,
   waves:[{key:'water-tail',from:83,to:109,max:3,cap:3}],attackWindows:[],
   startDistance:81,allowExtraUntil:water-15};
  trainRows('wet-entry',40,1.12,[.16,-.35,-1.1,-2.55,-3.28,-3.76,-3.5,-3.3,-3.17,-3.04],4.0);
  trainRows('lure',83,lane,[.35,.13,.02,-.07,.06,.15,.18,.19,.11],4.02);
  for(const [offset,x] of [[-9,-1.41],[-4.75,-1.65],[-2.6,-.77],[1.9,2.42],[5.4,2.84],[7.9,3.68],[12.2,3.85]])
   add(water+offset,side*x,'water-choice');
  trainRows('dry-payoff',water+17,3.48,[.15,.13,.34,.65,.56,.24,.12,-.65,-1.6,-2.55],4.05);
  trainRows('under-roof',190,-.90,[0,-.5,-1.25,-1.3,-2.4,-3.72,-3.1,-2.55,-1.25,.04,.93,1.54],4.75);
  trainRows('along-edge',249,2.17,[.37,1.1,1.74,2.48,2.58,1.92,.72,0,-.55,-1.77],4.1);
  trainRows('rain-finish',294,.21,[-.15,-.8,-1.76,-2.41,-2.7,-2.86,-2.86,-2.5,-2.01,-1.16,-.6,-.12],3.75);
 }else{
  layout.pursuit={waterDistance:-80,waterX:100,hideWaterSign:true,stopDistance:340,chasePace:14.72,
   visibleCatch:true,waves:[{key:'platform-follow',from:184,to:218,max:2,cap:2}],attackWindows:[],
   startDistance:178,allowExtraUntil:258};
  trainRows('along-car',40,.79,[.11,.45,.75],4.2);
  for(const [index,offset] of [60,129,205,280].entries()){
   const d=extra(offset,2.1),id=token('door-'+index);
   const door={id,d,z:zAt(d),release:d-40,passengers:[]};
   layout.doors.push(door);
   for(let i=0;i<9;i++){
    const lane=i%2;
    door.passengers.push({id:id+'-passenger-'+i,
     door:id,delay:.73+Math.floor(i/2)*.24+between(random,.055),
     entryZ:zAt(d)+(lane?.38:-.38),endX:i%3===0?7.04:6.47-(i%4)*.21,
     endZ:zAt(d+(i%2?1:-1)*(3.15+i*.91)),walkFor:1.18+i*.063,kind:i%3===0?'phone':i%2?'chat':'queue'});
   }
   const count=index===2?6:5;
   for(let n=0;n<count;n++){
    const end=d+19.2+n*2.57+between(random,.34);
    const width=index%2?.70:.48;
    const x=bound((index%2?2.25:4.54)+(index%2?width:-width)*n+between(random,.33),.18,5.02);
    add(end,x,'door-wave-'+index,{doorWalk:{
     door:id,delay:.86+Math.floor(n/2)*.21+(n%2)*.10+between(random,.06),entryZ:zAt(d)+(n%2?.53:-.53),
     endX:x,endZ:zAt(end),walkFor:1.18+n*.095,lightFor:.38+random()*.13,
    }});
   }
   const lane=side*(index%2?-1:1)*1.85;
   trainRows('platform-lead-'+index,d+36.5,lane,[.1,.46,.54,.02,-.45,-1.25,-.94,-.43],4.25);
  }
  trainRows('platform-finish',338,.72,[.13,.46,1.15,1.8,2.21,1.76,.57,-.24],3.9);
 }
 for(const target of layout.targets){
  const obstacle=layout.courseObstacles.find(box=>box.kind==='case'&&Math.abs(target.d-box.d)<box.halfZ+.15&&
   Math.abs(target.x-box.x)<box.halfX+.22);
  if(obstacle){
   target.d+=target.d<obstacle.d?-.76:.76;
   target.z=zAt(target.d);
  }
 }
 layout.targets.sort((a,b)=>a.d-b.d);
 layout.finish=layout.length-3;
 return layout;
}

export function railPassengerPose(member,age){
 const u=age-member.delay;
 const stepping=bound(u/.49,0,1),walking=bound((u-.49)/Math.max(.01,member.walkFor-.49),0,1);
 const away=u<.49?TRAIN.inside+(TRAIN.step-TRAIN.inside)*stepping:TRAIN.step+(member.endX-TRAIN.step)*walking;
 const z=member.entryZ+(member.endZ-member.entryZ)*walking;
 return {x:away,z,walking:u>0&&u<member.walkFor,heading:u<.49?-Math.PI/2:Math.atan2(member.endX-TRAIN.step,member.endZ-member.entryZ),
  standing:u>=member.walkFor,lighting:u>=member.walkFor&&u<member.walkFor+(member.lightFor??0),
  smoke:u>=member.walkFor+(member.lightFor??0)};
}
