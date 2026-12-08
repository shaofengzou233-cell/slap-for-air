import {TUNING, rng} from './pace-config.js?v=13.11.0';

const interval=(time,start,end)=>Math.min(1,Math.max(0,(time-start)/(end-start)));

export function walkingPosition(target,time){
 const {walk}=target;
 const u=interval(time,walk.start,walk.end);
 const heading=Math.atan2(walk.dx,walk.dz);
 const velocity=Math.hypot(walk.dx,walk.dz)/(walk.end-walk.start);
 return {
  x:(target.baseX??target.x)+walk.dx*u,
  z:(target.baseZ??target.z)+walk.dz*u,
  heading, speed:time>=walk.start&&time<walk.end?velocity:0,
  travelled:Math.hypot(walk.dx,walk.dz)*u,
 };
}

export function thirdCourse(seed,variant,finale){
 const random=rng(seed^0xc3ab812),mirror=variant===1?-1:1;
 const targets=[];
 const jitter=span=>(random()-.5)*span;
 const add=(section,d,x,extra={})=>targets.push({section,d,x:x*mirror,...extra});
 const singles=(section,start,entries)=>entries.forEach(([d,x])=>add(section,start+d,x));
 const pairs=(section,start,beats,startX,turn=.0)=>{
  for(const [i,beat] of beats.entries()){
   const center=startX+turn*i;
   for(const row of [-1,1])add(section,start+beat+(i%3===1&&row===1?.26:0),center+row*.76,{
    corridorX:center*mirror,rank:section+'-'+i,row:row*mirror,
   });
  }
 };
 const crossing=(section,depths,sign,fraction)=>{
  const width=7.96+variant*.08;
  const duration=3.03+variant*.06;
  for(const [i,nominal] of depths.entries()){
   const d=nominal+jitter(.42);
   const from=-sign*(width/2)+jitter(.12);
   const travel=sign*width;
   const start=d/TUNING.speed-duration*(fraction+(i%3-1)*.022)+jitter(.09);
   add(section,d,from,{walk:{
    kind:'linear',dx:travel*mirror,dz:0,start,end:start+duration,
   }});
  }
 };
 for(const [index,d] of [6.4,9.7,13.1,16.6,20.5].entries()){
  add('same-direction',d,1.36+(index%2)*.31,{walk:{
   kind:'linear',dx:.12*mirror,dz:-(3.65+jitter(.12)),start:0,end:3.25,
  }});
 }
 crossing('first-crossing',[27.6,31.4,35.3,39.1],1,.75);
 singles('merge',44,[[0,2.15],[3.75,1.0],[7.8,-.95]]);
 pairs('short-doubles',55,[0,2.33,5.54,8.35,11.28,14.05,16.64,19.51],-1.46,.31);

 // The last eastbound runner and the first westbound runner approach in quick succession.
 crossing('cross-a',[82.2,87.3,91.4,95.55],1,.78);
 crossing('cross-b',[98.8,102.8,106.25,110.85],-1,.80);
 pairs('cross-merge',116.5,[0,2.46,6.08,8.8,11.1,14.65,17.19],-2.05,.34);
 singles('approach',140,[[0,.65],[3.6,-1.47],[7.5,-2.3],[11.5,-.8]]);
 crossing('reverse-crossing',[156.1,159.8,164.0,168.3],-1,.74);
 pairs('follow-entry',174.8,[0,3.27,5.69,8.45,11.56,14.40],-1.53,.23);
 crossing('moving-with-followers',[194.25,198.75,203.0,207.75,211.55],1,.735);
 singles('puddle-approach',216.6,[[0,.1],[3.4,2.13],[6.9,3.1],[10.9,1.55]]);
 pairs('after-puddle',232.2,[0,2.47,5.54,8.0,11.26,14.1,16.48,19.81],.8,-.27);
 singles('boost-approach',257.4,[[0,-1.45],[4.0,-2.2],[7.9,-2.8],[11.2,-2.37]]);

 const ordinary=targets.sort((a,b)=>a.d-b.d).map((target,index)=>({
  ...target,id:'l3-'+(index+1),z:TUNING.startZ-target.d,type:'normal',motion:0,finale:false,
  pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
 }));
 return {
  id:'qingfeng-three-walking-'+(variant+1),seed,number:variant+1,length:finale.at(-1).d+4,
  targets:[...ordinary,...finale],obstacles:[],ramp:null,
  pursuit:{waterX:mirror*2.55,waterDistance:221.1,stopDistance:266,
   waves:[{key:'late-intro',from:174,to:186,max:1,cap:1},{key:'late-follow',from:190,to:215,max:1,cap:2}]},
 };
}
