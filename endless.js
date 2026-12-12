import {TUNING,rng} from './pace-config.js?v=17.0.0';

export const ENDLESS={span:187.5,windowSeconds:30,qualifyingHits:3,chainSeconds:1.2,
 boostHits:4,boostSeconds:1.45,boostCooldown:4.5,boostSpeed:3.2};

export function endlessSection(seed,index,time,distance){
 const random=rng(seed^Math.imul(index+1,0x51ed270b)),base=index*ENDLESS.span;
 const phase=index<5?index:(index%3===1?4:random()<.45?2:3);
 const side=random()<.5?1:-1;
 const id=key=>'endless-'+index+'-'+key;
 const point=(key,offset,x)=>({id:id(key),d:base+offset,z:TUNING.startZ-base-offset,x});
 const targets=[],courseObstacles=[],lifts=[],palms=[],dashes=[],attackWindows=[];
 const scheduled=offset=>time+(base+offset-distance)/TUNING.speed;
 const add=(offset,x,options={})=>{
  targets.push({...point('target-'+targets.length,offset,x),pose:Math.floor(random()*3),phase:random()*6.28,...options});
 };
 const rhythm=[
  {gaps:[2.7,4.2,3.3,4.9],width:.88},
  {gaps:[4.7,2.8,4.2,3.3],width:1.18},
  {gaps:[3.25,3.8,2.65,4.5],width:1.02},
 ];
 function group(start,lanes,opening=false){
  const style=rhythm[Math.floor(random()*rhythm.length)];
  const direction=!opening&&random()<.42?-side:side;
  const drift=opening?0:(random()-.5)*1.4;
  let offset=start+(opening?0:(random()-.5)*4.4);
  for(const [i,lane] of lanes.entries()){
   add(offset,lane*direction*(opening?1:style.width)+drift);
   offset+=style.gaps[i%style.gaps.length];
  }
 }
 group(5.2,[0,.6,-.4,.9,-.65],index===0);
 group(34,[1.9,2.25,1.8]);
 group(57,[-2.2,-2.7,-1.65,-1.1]);
 group(84,[.0,1.05,.55]);
 group(124,[2.15,1.9,.65,-.35]);
 group(157,[-2.8,-2.25,-1.55,0]);
 if(index>0&&index%2===0){
  const offset=133+random()*3;
  add(offset,side*.77);add(offset+1.2,-side*.89);
 }
 if(phase>=1){
  add(29,side*4.4,{patrol:true});
  add(76,-side*4.3,{patrol:true});
  const crossings=phase===4?[[53,side],[114,-side],[151,side]]:[[51,side],[110,-side],[148,side]];
  for(const [offset,direction] of crossings){
   const span=3.1+random()*1.15,duration=1.45+random()*.85;
   const arrival=scheduled(offset)+(random()-.5)*.65;
   add(offset,-direction*span,{walk:{kind:'linear',dx:direction*span*2,dz:0,start:arrival-duration/2,end:arrival+duration/2}});
  }
 }
 if(phase===2||phase===4){
  const offset=phase===2?116:109;
  courseObstacles.push({...point('case',offset,-side*1.8),kind:'case',halfX:1.128,halfZ:.48,corner:.12,height:.40});
 }
 if(phase===3||phase===4)attackWindows.push({from:base+38,to:base+105,attack:'pounce'});
 if(phase===4){
  const lift={...point('lift',142,-side*1.7),kind:'lift',halfX:1.49,halfZ:1.54,corner:.08,height:2.65,opening:1.74};
  lifts.push(lift);courseObstacles.push(lift);
  palms.push(point('palm',122,-side*1.7));
 }
 if(phase===1)dashes.push({from:base+35,to:base+63,x:-side*2.6,width:1.8},
  {from:base+118,to:base+143,x:side*2.6,width:1.8});
 if(phase>=2)dashes.push({from:base+165,to:base+182,x:-side*2.4,width:1.62});
 targets.sort((a,b)=>a.d-b.d);
 return {targets,courseObstacles,lifts,palms,dashes,attackWindows,
  water:phase===2||phase===4?point('water',98,side*2.7):null};
}

export class EndlessRun{
 constructor(){
  this.score=0;this.chain=0;this.lastHit=-Infinity;this.boostUntil=0;this.nextBoost=0;
  this.window=1;this.windowHits=0;this.windowSteer=0;this.credits=0;
 }
 advance(time){
  if(time<this.window*ENDLESS.windowSeconds)return false;
  this.window++;
  const earned=this.windowHits>=ENDLESS.qualifyingHits&&this.windowSteer>=2.5;
  this.windowHits=0;this.windowSteer=0;
  if(earned)this.credits++;
  return earned;
 }
 hit(time,counter,first=!counter){
  this.chain=time-this.lastHit<=ENDLESS.chainSeconds?this.chain+1:1;
  this.lastHit=time;
  this.score+=((first?100:0)+(counter?50:0))*(this.chain>=3?2:1);
  if(first)this.windowHits++;
  if(this.chain>=ENDLESS.boostHits&&time>=this.nextBoost){
   this.boostUntil=time+ENDLESS.boostSeconds;
   this.nextBoost=time+ENDLESS.boostCooldown;
  }
 }
 breakChain(){this.chain=0;this.lastHit=-Infinity;}
}
