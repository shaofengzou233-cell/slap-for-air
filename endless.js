import {TUNING,rng} from './pace-config.js?v=17.0.0';

export const ENDLESS={span:187.5,windowSeconds:30,qualifyingHits:3,chainSeconds:1.2,
 boostHits:4,boostSeconds:1.45,boostCooldown:4.5,boostSpeed:3.2,beltSpeed:5,groundLimit:24,
 flightSeconds:3,flightSpeed:1.5,flightHeight:2.55,showcaseSeed:764057};

export function challengePace(time){
 const left=Math.max(0,1-Math.max(0,time)/90);
 return TUNING.speed+4.75*(1-left**1.3);
}

export function challengeSpeed(time,{flight=false,pad=0,belt=false,combo=false}={}){
 const pace=challengePace(time);
 if(flight)return pace*ENDLESS.flightSpeed;
 return Math.min(ENDLESS.groundLimit,pace+Math.max(pad,belt?ENDLESS.beltSpeed:0,combo?ENDLESS.boostSpeed:0));
}

export function endlessSection(seed,index,time,distance,previewAge=0){
 const random=rng(seed^Math.imul(index+1,0x51ed270b)),base=index*ENDLESS.span;
 const intro=rng(seed^0x23b5d3f1)()<.5?5:6;
 const cycle=Math.floor((index-2)/6),slot=(index-2)%6;
 const choice=rng(seed^Math.imul(cycle+1,0x34b1e83));
 const tail=cycle%2?2:3;
 const before=cycle===0?11-intro:cycle%2?3:2;
 const filler=choice()<.5?0:1;
 const pool=[5,6,4,4,filler];
 let family=[before===5?6:5,4,filler,4,before===5?5:6,tail];
 for(let attempt=0;index>=2&&attempt<50;attempt++){
  const list=[...pool];
  for(let i=list.length-1;i>0;i--){
   const j=Math.floor(choice()*(i+1));
   [list[i],list[j]]=[list[j],list[i]];
  }
  list.push(tail);
  const firstNew=list.slice(0,3).filter(v=>v===5||v===6);
  if(firstNew.length!==1||list[0]===before||list.some((v,i)=>v===list[i-1]))continue;
  family=list;break;
 }
 const phase=index===0?(seed===ENDLESS.showcaseSeed?7:intro):index===1?11-intro:family[slot];
 const tunnel=phase===5||phase===7,flight=phase===6||phase===7;
 const side=random()<.5?1:-1;
 const extra=()=>((random()-.5)*5.6);
 const id=key=>'endless-'+index+'-'+key;
 const point=(key,offset,x)=>({id:id(key),d:base+offset,z:TUNING.startZ-base-offset,x});
 const targets=[],courseObstacles=[],lifts=[],palms=[],dashes=[],attackWindows=[],belts=[],tunnels=[],jets=[];
 const scheduled=offset=>{
  const gap=base+offset-distance;
  const midpoint=time+previewAge+gap/(2*challengePace(time+previewAge));
  return time+gap/challengePace(midpoint);
 };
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
   const sway=opening||phase===7?0:(random()-.5)*.72;
   add(offset,lane*direction*(opening?1:style.width)+drift+sway);
   offset+=style.gaps[i%style.gaps.length];
  }
 }
 group(5.2,[0,.6,-.4,.9,-.65],index===0);
 const first=34+extra(),middle=56+extra(),late=79+extra();
 group(first,[1.9,2.25,1.8]);
 group(middle,[-2.2,-2.7,-1.65,-1.1]);
 group(late,flight?[.0,1.05]:[.0,1.05,.55]);
 if(!flight)group(124+extra(),[2.15,1.9,.65,-.35]);
 const landingLane=flight?(random()-.5)*2.3:0;
 const landingJitter=flight?random()*2.4:0;
 if(!flight)group(157+extra(),[-2.8,-2.25,-1.55,0]);
 if(tunnel){
  const start=24+random()*3,end=85+random()*4;
  tunnels.push({id:id('tunnel'),from:base+start,to:base+end});
  let lane=side*(2.1+random()*.83),at=start+6+random()*3;
  const count=random()<.42?2:3;
  for(let i=0;i<count;i++){
   const span=count===2?19+random()*6:13+random()*5;
   const minGap=count===2?7:3.5,maxGap=count===2?11:5.5;
   const reserves=(count-i-1)*(11.5+maxGap);
   const stop=Math.min(at+span,end-3-reserves);
   belts.push({id:id('belt-'+i),from:base+at,to:base+stop,x:lane,half:.93+random()*.16});
   add(at+3,-lane*.82);
   if(random()<.72&&(phase===7||i===0||count===2))add(stop-1,-lane*(.7+random()*.32));
   at=stop+minGap+random()*(maxGap-minGap);
   if(random()<.57)lane*=-1;
   lane=Math.sign(lane)*(2.0+random()*.91);
  }
 }
 if(flight){
  const offset=97+random()*4,x=side*(.8+random()*1.8);
  const expectedFlight=challengeSpeed(scheduled(offset)+previewAge+1.5,{flight:true});
  const reach=expectedFlight/(TUNING.speed*ENDLESS.flightSpeed);
  const exit=Math.min(174.5,Math.max(166,offset+expectedFlight*ENDLESS.flightSeconds+4+landingJitter));
  jets.push(point('jet',offset,x));
  courseObstacles.push({...point('jet-case',offset+21,x),kind:'case',halfX:.91,halfZ:.50,corner:.12,height:.40});
  // Keep the case bypass clear and distribute the targets in short groups.
  const count=random()<.57?3:2;
  const offsets=count===3?[9.5,25,41.8]:[11,31];
  const flightTurn=seed===ENDLESS.showcaseSeed&&index===0||random()<.62;
  const startSide=Math.sign(x);
  let lane=flightTurn?startSide*(1.5+random()*.55):x*.52;
  for(const [i,start] of offsets.entries()){
   if(i)lane=flightTurn?(i===1?-startSide:startSide)*(1.75+random()*.65):
    lane*(random()<.54?-1:1)+(random()-.5)*2.6;
   lane=Math.max(-3.55,Math.min(3.55,lane));
   const d=offset+start*reach+extra()*.55;
   add(d,lane,{jetTarget:true});
   if(random()<.77)add(d+2.65+random()*1.12,lane+(random()-.5)*1.25,{jetTarget:true});
  }
  group(exit,[.4,-.35,.33,-.18].map(x=>x+landingLane),true);
 }
 if(index>0&&!flight&&!tunnel&&random()<.4){
  const offset=133+random()*3;
  add(offset,side*.77);add(offset+1.2,-side*.89);
 }
 if(phase>=1&&!flight){
  if(index>=2||!tunnel)add(29,side*4.4,{patrol:true});
  if(index>=4||!tunnel)add(76,-side*4.3,{patrol:true});
  const crossings=tunnel?[[116,-side]]:phase===4?[[53,side],[114,-side],[151,side]]:[[51,side],[110,-side],[148,side]];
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
 if(phase===3||phase===4||phase===7)attackWindows.push({from:base+(flight?164:38),to:base+(flight?180:105),attack:'pounce'});
 if(phase===4){
  const lift={...point('lift',142,-side*1.7),kind:'lift',halfX:1.49,halfZ:1.54,corner:.08,height:2.65,opening:1.74};
  lifts.push(lift);courseObstacles.push(lift);
  palms.push(point('palm',122,-side*1.7));
 }
 if(phase===1)dashes.push({from:base+35,to:base+63,x:-side*2.6,width:1.8},
  {from:base+118,to:base+143,x:side*2.6,width:1.8});
 if(phase>=2&&!tunnel&&!flight)dashes.push({from:base+165,to:base+182,x:-side*2.4,width:1.62});
 if(index>=2&&phase<=2){
  const burstSide=(random()<.5?-1:1)*side;
  const lane=burstSide*(.45+random()*1.6);
  group(63+extra(),[lane,lane*.86,lane*.62,lane*.15,-lane*.25].map(x=>x/side));
 }
 // These are ordinary visible runners before they decide to follow.
 const scout=flight?173:82;
 add(scout+random()*3,side*(3.05+random()*.85),{patrol:true});
 targets.sort((a,b)=>a.d-b.d);
 return {targets,courseObstacles,lifts,palms,dashes,attackWindows,tunnels,belts,jets,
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
