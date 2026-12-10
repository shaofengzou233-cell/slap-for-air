import {LEVEL,TUNING,rng} from './pace-config.js?v=16.0.0';
import {segmentedFinale} from './finale-patterns.js?v=16.0.0';
import {thirdLayoutIssues} from './third-course.js?v=16.0.0';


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
  halfX:.94,halfZ:.48,corner:.12,height:.40}));
 const waterX=level===7||level===8?sign()*.77:sign()*3.25;
 const previewPadCount=d=>(spec.dash&&d>spec.dash+12?1:0)+(spec.lastDash&&d>spec.lastDash+12?1:0);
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
 for(let start=21;start<rules.boost-11;start+=11.05){
  const sector=targets.length;
  let valid=false;
  for(let attempt=0;attempt<55&&!valid;attempt++){
   targets.length=sector;
   let mood=pick(['double','scatter','cross','forward','slant']);
   const pos=start+between(-.22,.23);
   const maxX=bridge&&(level===8?start>113&&start<183:start>bridge.start-12&&start<bridge.start+bridge.up+bridge.deck+bridge.down+10)?2.12:4.55;
   const center=sign()*between(1.6,maxX-.45);
   const section='encounter-'+Math.round(start);
   const dashes=previewPadCount(pos);
   const nearCase=bags.find(bag=>Math.abs(bag.d-pos)<9);
   const landing=bags.find(bag=>bag.d>=pos-1&&bag.d<=pos+9);
   const stationary=(at,x,opts)=>{
    if(level>=11&&blockers.some(o=>Math.abs(o.d-at)<o.halfZ+.56&&Math.abs(x-o.x)<o.halfX+.40))return;
    if(blockers.some(o=>Math.abs(o.d-at)<1.30+(o.kind==='cart'?.58:0)))at+=2.00;
    if(blockers.some(o=>Math.abs(o.d-at)<1.13))at+=1.82;
    add(section,at,x,opts);
   };
   const follow=side=>Math.max(-maxX,Math.min(maxX,side));
   for(let i=0;i<3;i++){
    const at=pos+i*between(2.72,3.17),lane=follow(center+(mood==='slant'?i*sign()*.47:between(-.38,.38)));
    if(mood==='scatter'&&i===1){
     stationary(at,lane+between(-.30,.30));
     stationary(at+1.02,follow(-lane*.81));
    }else{
     for(const row of [-1,1])stationary(at+(row>0?between(.02,.17):0),follow(lane+row*.73),{
      row,corridorX:lane,rank:section+'-'+i,
     });
    }
   }
   if(mood==='cross'||mood==='forward'||landing){
    const at=landing?landing.d+4.9+between(0,.55):pos+8.55+between(-.32,.42);
    if(blockers.every(o=>Math.abs(o.d-at)>2.26)){
     const direction=sign(),span=Math.min(maxX,between(2.75,3.65));
     const dx=mood==='forward'&&!nearCase?0:direction*2*span,dz=dx?0:-2.1;
     const duration=Math.hypot(dx,dz)/(dx?between(2.10,2.89):between(.92,1.34));
     const arrival=at/TUNING.speed-dashes*.54;
     const begin=Math.max(0,arrival-duration*between(.40,.64));
     add(section,at,dx?-direction*span:center*.78,{walk:{kind:'linear',dx,dz,start:begin,end:begin+duration}});
    }
   }else if(!blockers.some(o=>Math.abs(o.d-(pos+8.73))<2.12))stationary(pos+8.73,follow(-center*.73));
   valid=thirdLayoutIssues(targets).length===0;
  }
  if(!valid)targets.length=sector;
 }
 for(const pad of palms){
  for(let i=0;i<7;i++){
   const d=pad.d+3.4+i*5.8,x=(i%2===0?1:-1)*(3.3+random()*1.15);
   if(blockers.some(o=>Math.abs(o.d-d)<o.halfZ+.8&&Math.abs(o.x-x)<o.halfX+.65))continue;
   targets.push({d,x,section:'palm-window-'+pad.id});
   if(thirdLayoutIssues(targets).length)targets.pop();
  }
 }
 // The edge and exit of a box each give a different opportunity during the leap.
 for(const [index,bag] of bags.entries()){
  const side=sign();
  for(const [d,x,section] of [[bag.d-.06,bag.x+side*1.53,'air-edge'],[bag.d+1.91,bag.x+side*.52,'air-exit']]){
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
  dashes:[spec.dash,spec.lastDash].filter(Boolean).map(from=>({from,to:from+35,x:sign()*2.0,width:1.62})),
  pursuit:{waterX,waterDistance:spec.water,stopDistance:rules.boost-8,waves,bridge,airborne:true}};
}
