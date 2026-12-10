import {LEVEL,TUNING,rng} from './pace-config.js?v=16.2.0';
import {segmentedFinale} from './finale-patterns.js?v=16.2.0';
import {rhythmPhrases,phraseActors} from './course-rhythm.js?v=16.2.0';
import {thirdLayoutIssues} from './third-course.js?v=16.2.0';


export const SECOND_CHAPTER=Object.freeze({
 6:{name:'第六关',title:'行李通道',description:'看行李车的走向，切进空出来的一侧。',hint:'看准车尾 · 两边都有路',gates:[6500,13200,17800],boost:269},
 7:{name:'第七关',title:'跳还是绕',description:'上划越过低箱或水洼，也可走旁边。',hint:'左右拖动 · 上划短跳',gates:[6600,13400,17400],boost:272,jump:true},
 8:{name:'第八关',title:'落地接掌',description:'起跳前看清横穿方向，落地接下一组。',hint:'看准落点 · 落地接掌',gates:[7000,14900,19300],boost:304,jump:true},
 9:{name:'第九关',title:'躲踢冲刺',description:'追赶者收腿时准备闪开，也可以借箭头拉开距离。',hint:'留意收腿 · 起跳后换边',gates:[7200,15300,19800],boost:314,jump:true},
 10:{name:'第十关',title:'清风接力',description:'穿过行李通道，跳接下一掌，再冲刺脱身。',hint:'看空隙 · 选落点 · 冲向终点',gates:[7500,15800,20400],boost:328,jump:true},
});
const SPANS={
 6:{carts:[35,91,147,216],bags:[],water:174},
 7:{carts:[],bags:[34,87,139,204,237],water:111},
 8:{carts:[],bags:[34,68,104,205,248],water:91,bridge:{start:126,up:15,deck:18,down:15,height:3.55}},
 9:{carts:[],bags:[],water:121,dash:156,lastDash:254,kicks:[69,145,238]},
 10:{carts:[34,64,82],bags:[107,139,195],water:172,dash:236,lastDash:288,kicks:[222,274,294]},
};
export const JUMP=Object.freeze({seconds:.60,height:1.15,vertical:35,axisRatio:1.45,airSteer:.73});
export function jumpHeight(age){
 const t=age/JUMP.seconds;
 return t>0&&t<1?JUMP.height*4*t*(1-t):0;
}
export function isJumpGesture(dx,dy){
 return -dy>=JUMP.vertical&&-dy>Math.abs(dx)*JUMP.axisRatio;
}
export function obstacleAt(obstacle,time){
 if(!obstacle.travel)return obstacle;
 const {from,to,start,end}=obstacle.travel;
 const u=Math.min(1,Math.max(0,(time-start)/(end-start)));
 return {...obstacle,x:from+(to-from)*u};
}

export function secondChapterCourse(level,seed,rules=SECOND_CHAPTER[level],spec=SPANS[level]){
 const random=rng(seed ^ Math.imul(level,0x9e3779b1));
 const between=(a,b)=>a+random()*(b-a),sign=()=>random()<.5?-1:1;
 const pick=list=>list[Math.floor(random()*list.length)];
 const zAt=d=>TUNING.startZ-d;
 const carts=spec.carts.map((d,i)=>{
  const side=sign(),halfTime=between(1.28,1.55),center=d/TUNING.speed+between(-.33,.34);
  return {id:'cart-'+i,kind:'cart',d,z:zAt(d),x:side*7.5,halfX:1.39,halfZ:.66,corner:.13,height:1.58,
   travel:{from:side*7.5,to:-side*7.5,start:center-halfTime,end:center+halfTime}};
 });
 const bags=spec.bags.map((d,i)=>({id:'case-'+i,kind:'case',d,z:zAt(d),x:i===0?0:sign()*between(.65,1.35),
  halfX:1.128,halfZ:.48,corner:.12,height:.40}));
 const waterX=level===7||level===8?sign()*.77:sign()*3.25;
 const previewPadCount=d=>(spec.escapePads??[]).filter(([from])=>d>from+12).length+
  (spec.dash&&d>spec.dash+12?1:0)+(spec.lastDash&&d>spec.lastDash+12?1:0);
 const lifts=(spec.lifts??[]).map((d,i)=>({id:'lift-'+i,kind:'lift',d,z:zAt(d),x:pick([-2.45,0,2.45]),
  halfX:1.49,halfZ:1.54,corner:.08,height:2.65,opening:1.74}));
 const seats=(spec.seats??[]).map((d,i)=>({id:'bench-'+i,kind:'seat',d,z:zAt(d),x:sign()*.60,halfX:.82,halfZ:2.30,corner:.14,height:1.26}));
 const palms=(spec.palms??[]).map((d,i)=>{
  const lift=lifts.find(item=>d-item.d>0&&d-item.d<16);
  return {id:'palm-'+i,d,z:zAt(d),x:lift?lift.x*.76:sign()*1.80};
 });
 const blockers=[...carts,...bags,...lifts,...seats];
 const targets=[];
 const add=(section,d,x,opts)=>targets.push({section,d,x,...opts});
 [0,.68,-.43,1.21].forEach((x,i)=>add('opening',5.2+i*3.55,x));
 // Protect the crosswalk after each lift from randomly generated groups.
 for(const [i,near] of (spec.exitCross??[]).entries()){
  const d=near+7.7,direction=sign(),span=3.55,duration=2*span/between(2.1,2.85);
  const start=d/TUNING.speed+.56*(i+1)-duration*.51;
  add('exit-cross-'+i,d,-direction*span,{walk:{kind:'linear',dx:direction*span*2,dz:0,start,end:start+duration}});
 }
 const bridge=spec.bridge??null;
 const bridgeBeats=[];
 if(bridge){
  const crest=bridge.start+bridge.up,lower=crest+bridge.deck+bridge.down;
  for(const [i,d] of [crest+3.9,crest+9.7,crest+14.2].entries()){
   const side=i%2===0?1:-1,span=1.77,duration=1.55+i*.17,arrival=d/TUNING.speed;
   add('bridge-cut',d,-side*span,{walk:{kind:'linear',dx:side*span*2,dz:0,start:arrival-duration*.63,end:arrival+duration*.37}});
   bridgeBeats.push(d);
  }
  for(const [i,d] of [lower+3.1,lower+6.0].entries()){
   const center=i===0?-2.16:2.39;
   for(const row of [-1,1])add('bridge-release',d+(row>0?.19:0),center+row*.73,{row,corridorX:center,rank:'bridge-release-'+i});
   bridgeBeats.push(d);
  }
 }
 for(const phrase of rhythmPhrases(level,seed,21,rules.boost-8)){
  const sector=targets.length;
  const {from,span}=phrase;
  const maxX=bridge&&from<bridge.start+bridge.up+bridge.deck+bridge.down+10&&from+span>bridge.start-10?2.12:4.75;
  const arrival=d=>d/TUNING.speed-previewPadCount(d)*.54;
  for(let attempt=0;attempt<24;attempt++){
   targets.length=sector;
   const group=phraseActors(phrase,random,maxX,arrival);
   for(const target of group){
    if(bridgeBeats.some(d=>Math.abs(d-target.d)<1.55))continue;
    if(palms.some(pad=>target.walk?Math.abs(pad.d-target.d)<3.0:
      Math.abs(pad.d-target.d)<2.1&&Math.abs(pad.x-target.x)<1.45))continue;
    if(blockers.some(o=>target.walk?Math.abs(o.d-target.d)<2.6:
      Math.abs(o.d-target.d)<o.halfZ+.80&&Math.abs(o.x-target.x)<o.halfX+.47))continue;
    const targetInside=target.walk&&(Math.abs(target.x+target.walk.dx)>maxX||target.d-target.walk.dz>=rules.boost-3);
    if(!targetInside)targets.push(target);
   }
   if(thirdLayoutIssues(targets).length===0)break;
   if(attempt===23)targets.length=sector;
  }
 }
 for(const pad of palms){
  for(let i=0;i<7;i++){
   const side=(i%2===0?1:-1)*Math.sign(pad.x||1);
   const d=pad.d+3.5+i*5.8,x=Math.max(-5.25,Math.min(5.25,pad.x+side*(2.45+random()*.42)));
   if(blockers.some(o=>Math.abs(o.d-d)<o.halfZ+.8&&Math.abs(o.x-x)<o.halfX+.65))continue;
   targets.push({d,x,section:'palm-window-'+pad.id});
   if(thirdLayoutIssues(targets).length)targets.pop();
  }
 }
 // The edge and exit of a box each give a different opportunity during the leap.
 for(const [index,bag] of bags.entries()){
  const side=sign();
  for(const [d,x,section] of [[bag.d-.06,bag.x+side*(bag.halfX+.52),'air-edge'],[bag.d+1.91,bag.x+side*.52,'air-exit']]){
   const target={d,x,section:section+'-'+index};
   targets.push(target);
   if(thirdLayoutIssues(targets).length)targets.pop();
  }
 }
 // Supply an opposite-direction crossing when a seed otherwise draws only one.
 for(const direction of [-1,1]){
  if(targets.some(t=>Math.sign(t.walk?.dx)===direction))continue;
  const candidates=targets.filter(t=>!t.walk&&!t.rank&&t.d>22&&
   (!bridge||t.d<110)&&blockers.every(o=>Math.abs(o.d-t.d)>2.30));
  for(const target of candidates){
   const previous=target.x,span=between(2.7,3.3),duration=2*span/between(2.15,2.76);
   const begin=target.d/TUNING.speed-duration*.56;
   target.x=-direction*span;
   target.walk={kind:'linear',dx:direction*span*2,dz:0,start:begin,end:begin+duration};
   if(thirdLayoutIssues(targets).length===0)break;
   target.x=previous;delete target.walk;
  }
 }
 const finale=segmentedFinale(seed,level,TUNING.startZ,true).map(target=>{
  const d=target.d+rules.boost-LEVEL.finaleStart;
  return {...target,d,z:zAt(d)};
 });
 const ordinary=targets.sort((a,b)=>a.d-b.d).map((target,i)=>({...target,id:'l'+level+'-'+i,z:zAt(target.d),
  type:'normal',motion:0,pose:Math.floor(random()*3),fall:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle}));
 const waves=[{key:'follow',from:level===6?101:48,to:level===6?145:64,max:2,cap:2},
  {key:'late-follow',from:123,to:172,max:1,cap:3},
  {key:'return-follow',from:186,to:rules.boost-22,max:1,cap:4}];
 if(spec.kicks){
  waves.length=1;
  for(const [i,d] of spec.kicks.entries())waves.unshift({key:'kick-'+i,from:d-13,to:d-2,max:1,cap:4,lunge:[d,d+17],attack:'kick'});
 }
 return {id:'second-chapter-'+level,number:1,seed,length:finale.at(-1).d+4,ramp:bridge,targets:[...ordinary,...finale],
  obstacles:[],courseObstacles:blockers,...(level>=11?{lifts,palms}:{}),jump:rules.jump??false,
  dashes:spec.escapePads?spec.escapePads.map(([from,length,x])=>({from,to:from+length,x,width:1.62})):
   [spec.dash,spec.lastDash].filter(Boolean).map(from=>({from,to:from+35,x:sign()*2.0,width:1.62})),
  pursuit:{waterX,waterDistance:spec.water,stopDistance:rules.boost-8,waves,bridge,airborne:true,...(spec.attackWindows?{attackWindows:spec.attackWindows}:{})}};
}
