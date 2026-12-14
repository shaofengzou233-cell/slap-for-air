import {TUNING,rng} from './pace-config.js?v=17.0.0';

export const ENDLESS={span:187.5,windowSeconds:30,qualifyingHits:3,chainSeconds:1.2,
 boostHits:4,boostSeconds:1.28,boostCooldown:6.1,boostSpeed:3.2,beltSpeed:5,groundLimit:24,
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
 const demo=seed===ENDLESS.showcaseSeed;
 const intro=rng(seed^0x23b5d3f1)()<.5?5:6;
 const cycle=Math.floor((index-2)/6),slot=(index-2)%6;
 const choice=rng(seed^Math.imul(cycle+1,0x34b1e83));
 const tail=cycle%2?2:3;
 const before=cycle===0?(demo?4:11-intro):cycle%2?3:2;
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
 const phase=index===0?(demo?7:intro):index===1?(demo?4:11-intro):family[slot];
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
  targets.push({...point('target-'+targets.length,offset,Math.max(-5.4,Math.min(5.4,x))),
   pose:Math.floor(random()*3),phase:random()*6.28,...options});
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
 function stagger(offset,x,rows,label){
  const mirror=random()<.5?-1:1;
  let d=offset;
  for(const [center,count,gap] of rows){
   const lane=x+center*mirror+(random()-.5)*.23;
   if(count===2){
    add(d,lane-.60,{encounter:label});
    add(d+.40+random()*.35,lane+.57,{encounter:label});
   }else add(d,lane,{encounter:label});
   d+=gap+(random()-.5)*.44;
  }
 }
 group(5.2,[0,.6,-.4,.9,-.65],index===0);
 stagger(22.5+extra()*.5,side*(.8+random()*1.22),[[0,2,2.75],[.28,1,3.0],[-.15,2,3.5]],'opening');
 const first=34+extra(),middle=56+extra(),late=79+extra();
 group(first,[1.9,2.25,1.8]);
 group(middle,[-2.2,-2.7,-1.65,-1.1]);
 group(late,flight?[.0,1.05]:[.0,1.05,.55]);
 stagger(66+extra()*.75,side*(1.25+random()*1.5),[[0,2,3.1],[.21,1,2.5],[-.35,2,4.38]],'escape');
 if(!flight&&phase!==4)group(124+extra(),[2.15,1.9,.65,-.35]);
 const landingLane=flight?(random()-.5)*2.3:0;
 const landingJitter=flight?random()*2.4:0;
 if(!flight&&phase!==4){
  group(157+extra(),[-2.8,-2.25,-1.55,0]);
  stagger(176+extra()*.62,side*(.9+random()*2.1),[[0,2,3.0],[.84,2,3.0],[1.13,1,2.9]],'finish');
 }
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
   if(i===0||random()<.72){
    const exit=-lane*(.72+random()*.32);
    add(stop-1,exit,{encounter:'belt-exit'});
    add(stop+2,exit+Math.sign(exit)*.47,{encounter:'belt-exit'});
   }
   at=stop+minGap+random()*(maxGap-minGap);
   if(random()<.57)lane*=-1;
   lane=Math.sign(lane)*(2.0+random()*(i===0?.94:1.65));
  }
 }
 const earlyCase=40+extra()*.84;
 const earlyLane=side*(.20+random()*.66);
 courseObstacles.push({...point('early-case',earlyCase,earlyLane),kind:'case',
  halfX:1.03,halfZ:.46,corner:.12,height:.40});
 add(earlyCase+1.92,earlyLane+side*1.87,{encounter:'case-exit'});
 add(earlyCase+4.22,earlyLane+side*2.02,{encounter:'case-exit'});
 const watchAt=49.5+extra();
 add(watchAt,-side*(1.82+random()*.72),{patrol:true});
 add(watchAt+3.6,side*(1.85+random()*.91),{patrol:true});
 if(index===0||index%3===1&&phase!==4&&!flight){
  const luggageRow=90.1+random()*3.3;
  courseObstacles.push({...point('luggage-row',luggageRow,side*.12),kind:'case',joinedCases:3,
   halfX:3.14,halfZ:.51,corner:.11,height:.40});
  add(luggageRow+2.8,side*3.80,{encounter:'case-exit'});
  add(luggageRow+5.5,-side*3.65,{encounter:'case-exit'});
 }
 if(flight){
  const offset=97+random()*4,x=side*(demo?2.54+random()*.44:3.82+random()*.72);
  const expectedFlight=challengeSpeed(scheduled(offset)+previewAge+1.5,{flight:true});
  const reach=expectedFlight/(TUNING.speed*ENDLESS.flightSpeed);
  const exit=Math.min(174.5,Math.max(166,offset+expectedFlight*ENDLESS.flightSeconds+4+landingJitter));
  jets.push(point('jet',offset,x));
  courseObstacles.push({...point('jet-case',offset+21,x-side*.68),kind:'case',halfX:.91,halfZ:.50,corner:.12,height:.40});
  const turn=demo||random()<.78;
  const lanes=[x*.84,turn?-side*(1.65+random()*.56):x*.52,
   turn?-side*(.42+random()*.42):x*.82,side*(1.69+random()*.66)];
  for(const [i,start] of [6.7,18.8,31.3,43.3].entries()){
   const lane=lanes[i],d=offset+start*reach+extra()*.24;
   const wing=Math.sign(lane)||side;
   add(d,lane-wing*.32,{jetTarget:true,encounter:'jet-'+i});
   add(d+.72+random()*.37,lane+wing*.40,{jetTarget:true,encounter:'jet-'+i});
   if(i===0||i===3||random()<.58)
    add(d+2.98+random()*.76,lane-wing*.24,{jetTarget:true,encounter:'jet-'+i});
  }
  stagger(offset-7.5,x*.52,[[0,2,3.2],[.1,1,2.8]],'jet-approach');
  stagger(exit,landingLane+side*.46,[[0,2,3.0],[.47,2,3.1],[.10,2,3.1]],'landing');
 }else if(phase!==4){
  stagger(103+extra(),-side*(.65+random()*1.7),[[0,2,3.2],[.40,1,2.6],[.92,2,2.9]],'middle');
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
 if(!flight){
  const offset=phase===2?116:109;
  courseObstacles.push({...point('case',offset,-side*1.8),kind:'case',halfX:1.128,halfZ:.48,corner:.12,height:.40});
 }
 attackWindows.push({from:base+61,to:base+88,attack:'pounce'});
 attackWindows.push({from:base+(flight?167:phase===4?115:137),to:base+(flight?184:phase===4?135:178),
  attack:index>3&&phase===3?'kick':'pounce'});
 if(phase===4){
  const x=-side*(1.60+random()*.45),at=140+random()*4;
  const lift={...point('lift',at,x),kind:'lift',halfX:1.49,halfZ:1.54,corner:.08,height:2.65,opening:1.74};
  lifts.push(lift);courseObstacles.push(lift);
  stagger(at-20,x*.72,[[.28,2,3.5],[.43,1,3.2],[.10,2,3.45]],'lift-approach');
  add(at-8.1,x-side*2.07,{patrol:true,encounter:'lift-approach'});
  add(at+3.8,x,{encounter:'lift-exit'});
  add(at+4.65,x-.88,{encounter:'lift-exit'});
  add(at+5.45,x+.93,{encounter:'lift-exit'});
  stagger(at+8.4,x*.70,[[0,2,2.90],[.3,2,3.6]],'lift-exit');
  const palmAt=at+14.6;
  palms.push(point('palm',palmAt,x));
  for(const [i,offset] of [3.5,7,10.6,14.5,18.8,23.2].entries()){
   const center=x*(.85-i*.20);
   const wing=1.88+random()*.75;
   add(palmAt+offset,center-wing,{encounter:'wide-palm'});
   add(palmAt+offset+.65,center+wing,{encounter:'wide-palm'});
   if(i%2===0)add(palmAt+offset+1.35,center+side*.36,{encounter:'wide-palm'});
  }
 }
 if(phase===1)dashes.push({from:base+35,to:base+63,x:-side*2.6,width:1.8},
  {from:base+118,to:base+143,x:side*2.6,width:1.8});
 if(phase>=2&&!tunnel&&!flight)dashes.push({from:base+165,to:base+182,x:-side*2.4,width:1.62});
 if(index>=2&&phase<=1){
  const burstSide=(random()<.5?-1:1)*side;
  const lane=burstSide*(.45+random()*1.6);
  group(63+extra(),[lane,lane*.86,lane*.62,lane*.15,-lane*.25].map(x=>x/side));
 }
 // These are ordinary visible runners before they decide to follow.
 const scout=flight?173:82;
 add(scout+random()*3,side*(3.05+random()*.85),{patrol:true});
 for(const target of targets){
  if(target.walk)continue;
  for(const obstacle of courseObstacles){
   if(Math.abs(target.d-obstacle.d)>obstacle.halfZ+.32||Math.abs(target.x-obstacle.x)>obstacle.halfX+.39)continue;
   const away=Math.sign(target.x-obstacle.x)||side;
   target.x=obstacle.x+away*(obstacle.halfX+.48);
  }
 }
 targets.sort((a,b)=>a.d-b.d);
 return {targets,courseObstacles,lifts,palms,dashes,attackWindows,tunnels,belts,jets,
  water:phase===2||phase===4?point('water',96+extra(),side*2.7):
   point('water',73+extra(),-(Math.sign(belts.at(-1)?.x??side))*2.68)};
}

export class EndlessRun{
 constructor(){
  this.score=0;this.chain=0;this.rapidHits=0;this.lastHit=-Infinity;this.boostUntil=0;this.nextBoost=0;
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
  this.rapidHits=time-this.lastHit<=.57?this.rapidHits+1:1;
  this.chain=time-this.lastHit<=ENDLESS.chainSeconds?this.chain+1:1;
  this.lastHit=time;
  this.score+=((first?100:0)+(counter?50:0))*(this.chain>=3?2:1);
  if(first)this.windowHits++;
  if(this.rapidHits>=ENDLESS.boostHits&&time>=this.nextBoost){
   this.boostUntil=time+ENDLESS.boostSeconds;
   this.nextBoost=time+ENDLESS.boostCooldown;
  }
 }
 breakChain(){this.chain=0;this.rapidHits=0;this.lastHit=-Infinity;}
}
