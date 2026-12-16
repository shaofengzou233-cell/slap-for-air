import {TUNING,rng} from './pace-config.js?v=17.0.0';
import {BOUNCE,springBox} from './bounce.js?v=20.5.0';
import {SERVICE_GATE,serviceGate} from './warning-gate.js?v=20.5.2';

export const ENDLESS={span:187.5,windowSeconds:30,qualifyingHits:3,chainSeconds:1.2,
 boostHits:4,boostSeconds:1.28,boostCooldown:6.1,boostSpeed:3.2,beltSpeed:5,groundLimit:28,
 flightSeconds:3,flightSpeed:1.5,flightHeight:2.55,showcaseSeed:764057};

// The distance curve applies to movement and encounter generation only.
// A slower runner still advances on the old clock. Never rewind after a boost.
const ramp=[[30,0],[100,27],[185,51],[280,80],[375,114],[490,166],
 [600,202],[950,246],[1600,300]];
export function difficultyAge(seconds,distance=0){
 const clock=seconds+Math.min(60,Math.max(0,seconds-10)/3);
 if(distance<=ramp[0][0])return clock;
 for(let i=1;i<ramp.length;i++){
  const [end,age]=ramp[i],[start,prev]=ramp[i-1];
  if(distance<=end)return Math.max(clock,prev+(age-prev)*(distance-start)/(end-start));
 }
 return Math.max(clock,300);
}
export function challengePace(seconds,distance=0){
 const time=difficultyAge(seconds,distance);
 const steps=[[0,12.5],[30,14.6],[60,16.6],[90,18.25],[135,20.0],[180,21.5],[240,23],[300,24]];
 for(let i=1;i<steps.length;i++){
  const [end,speed]=steps[i],[start,base]=steps[i-1];
  if(time<end)return base+(speed-base)*Math.max(0,time-start)/(end-start);
 }
 return 24;
}
export function challengeSpeed(time,{flight=false,pad=0,belt=false,combo=false,distance=0}={}){
 const pace=challengePace(time,distance);
 if(flight)return Math.min(28.5,pace*ENDLESS.flightSpeed);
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
 let family=[4,5,filler,4,6,tail];
 for(let attempt=0;index>=2&&attempt<50;attempt++){
  const list=[...pool];
  for(let i=list.length-1;i>0;i--){
   const j=Math.floor(choice()*(i+1));
   [list[i],list[j]]=[list[j],list[i]];
  }
  list.push(tail);
  const firstNew=list.slice(0,3).filter(v=>v===5||v===6);
  // The first two stretches already include a belt and a jet. Keep the third
  // on the ground, and move the next power-up later in the same shuffle.
  if(cycle===0&&(list[0]===5||list[0]===6))continue;
  if(firstNew.length!==1||list[0]===before||list.some((v,i)=>v===list[i-1]))continue;
  family=list;break;
 }
 const phase=index===0?(demo?7:intro):index===1?(demo?4:11-intro):family[slot];
 const slalom=index===2;
 const tunnel=phase===5||phase===7,flight=phase===6||phase===7;
 const side=random()<.5?1:-1;
 const extra=()=>((random()-.5)*5.6);
 const id=key=>'endless-'+index+'-'+key;
 const point=(key,offset,x)=>({id:id(key),d:base+offset,z:TUNING.startZ-base-offset,x});
 const targets=[],courseObstacles=[],lifts=[],palms=[],dashes=[],attackWindows=[],belts=[],tunnels=[],jets=[];
 const scheduled=offset=>{
  const gap=base+offset-distance;
  const midpoint=time+previewAge+gap/(2*challengePace(time+previewAge,distance));
  return time+gap/challengePace(midpoint,distance+gap/2);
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
 if(!flight&&(index===0||index%3===1&&phase!==4)){
  const luggageRow=90.1+random()*3.3;
  courseObstacles.push({...point('luggage-row',luggageRow,side*.12),kind:'case',joinedCases:3,
   halfX:3.14,halfZ:.51,corner:.11,height:.40});
  add(luggageRow+2.8,side*3.80,{encounter:'case-exit'});
  add(luggageRow+5.5,-side*3.65,{encounter:'case-exit'});
 }
 if(flight){
  const offset=97+random()*4-8*Math.max(0,Math.min(1,(difficultyAge(scheduled(97)+previewAge,base+97)-65)/40)),x=side*(demo?2.54+random()*.44:3.82+random()*.72);
  const expectedFlight=challengeSpeed(scheduled(offset)+previewAge+1.5,{flight:true,distance:base+offset+37});
  const exit=Math.min(179.3,Math.max(164,offset+expectedFlight*ENDLESS.flightSeconds+1.6+landingJitter*.4));
  jets.push(point('jet',offset,x));
  courseObstacles.push({...point('jet-case',offset+21,x-side*.68),kind:'case',halfX:.91,halfZ:.50,corner:.12,height:.40});
  // Sweep through unequal bursts. Budget the route in flight seconds, so a
  // late-game takeoff still gets its last crowd before the descent.
  const air=rng(seed^Math.imul(index+11,0x41ab932d));
  const count=4+Math.floor(air()*3),total=22+Math.floor(air()*9);
  const sizes=Array(count).fill(2);
  for(let left=total-2*count;left>0;left--){
   const room=sizes.flatMap((n,i)=>n<8?[i]:[]);
   sizes[room[Math.floor(air()*room.length)]]++;
  }
  // Mix a short pickup with a close-packed finish, or reverse the accent.
  const accent=air()<.55?count-1:1;
  const small=(accent+1+Math.floor(air()*(count-1)))%count;
  while(sizes[accent]<7&&sizes[small]>2){sizes[accent]++;sizes[small]--;}
  const turn=1+Math.floor(air()*(count-2));
  const widths=sizes.map(n=>Math.ceil(n/2)+air()*.84);
  const gaps=sizes.slice(1).map(()=>.85+air()*1.5);
  const unit=2.40/[...widths,...gaps].reduce((a,b)=>a+b,0);
  let clock=.23,center=x*.80;
  for(const [i,n] of sizes.entries()){
   const style=Math.floor(air()*3),duration=widths[i]*unit;
   const aim=i===turn?-side*(1.7+air()*1.65):i===count-1?side*(.6+air()*2.25):(air()-.45)*5.8;
   const next=center+Math.max(-3.65,Math.min(3.65,aim-center));
   const rows=style===0?n:Math.ceil(n/2),wing=.56+air()*.48;
   for(let j=0;j<n;j++){
    const row=style===0?j:Math.floor(j/2),u=row/Math.max(1,rows-1);
    const lane=center+(next-center)*u;
    const spread=style===0?0:(j%2?1:-1)*wing*(style===1?1:.55+u*.74);
    const at=clock+duration*u+(style!==0&&j%2?.017:0);
    add(offset+at*expectedFlight,lane+spread+(air()-.5)*.23,
      {jetTarget:true,encounter:'jet-'+i});
   }
   center=next;clock+=duration+(gaps[i]??0)*unit;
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
 attackWindows.push({from:base+54,to:base+99,attack:index>=1&&side>0?'kick':'pounce'});
 attackWindows.push({from:base+(flight?167:phase===4?115:137),to:base+(flight?184:phase===4?135:178),
  attack:index>3&&phase===3?'kick':'pounce'});
 if(phase===4){
  const x=-side*(1.60+random()*.45),at=140+random()*4;
  const lift={...point('lift',at,x),kind:'lift',halfX:1.49,halfZ:1.54,corner:.08,height:2.65,opening:1.74};
  lifts.push(lift);courseObstacles.push(lift);
  stagger(at-20,x*.72,[[.28,2,3.5],[.43,1,3.2],[.10,2,3.45]],'lift-approach');
  // Runners on either side can join a chase even if the player misses the pack.
  for(const target of targets)if(target.encounter==='lift-approach')target.patrol=true;
  add(at-8.1,x-side*2.07,{patrol:true,encounter:'lift-approach'});
  // Keep the first row free for the pursuers who actually ran around the lift.
  add(at+5.15,x,{encounter:'lift-exit'});
  add(at+6.1,x-.88,{encounter:'lift-exit'});
  add(at+6.85,x+.93,{encounter:'lift-exit'});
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
 // Leave each lift, takeoff, recovery and belt exit usable.
 const arrivalAge=scheduled(52)+previewAge,age=difficultyAge(arrivalAge,base+52);
 const roll=rng(seed^Math.imul(index+9,0x7cbe6f13));
 const zig=roll()<.5?1:-1;
 function cases(key,at,sign,count){
  const x=sign*(count===3?1.43:2.1);
  courseObstacles.push({...point(key,at,x),kind:'case',joinedCases:count,
    halfX:count===3?3.06:2.06,halfZ:.48,corner:.11,height:.40});
 }
 if(age>=42||index===2){
  const firstCase=courseObstacles[0];
  firstCase.joinedCases=slalom||age>=110&&roll()<.69?3:2;
  firstCase.x=(tunnel?Math.sign(belts[0].x):zig)*(firstCase.joinedCases===3?1.05:1.74);
  firstCase.halfX=firstCase.joinedCases*1.02;
  if(!flight&&phase!==4){
   const nextCase=courseObstacles.find(o=>o.id===id('case'));
   nextCase.joinedCases=2;nextCase.halfX=2.04;nextCase.x=-zig*1.9;
  }
 }
 if(age>=76||index===1||slalom){
  const gap=age<140?26:age<200?23:21;
  if(!tunnel||age>=144||index===1){
   const dir=-Math.sign(courseObstacles[0].x);
   const at=earlyCase+(slalom?20+roll()*3:gap+roll()*2);
   cases('switch',at,dir,slalom||age>184&&roll()<.65?3:2);
  }
  if(!flight&&phase!==4&&age>=105){
   const next=phase===2?116:109;
   const hitAt=next+(age>190?23:28)+roll()*2;
   const from=zig*7.2;
   courseObstacles.push({...point('cross',hitAt,from),kind:'cart',halfX:1.39,halfZ:.66,corner:.13,height:1.58,
    pendingCrossing:true,travel:{from,to:-from,start:1e6,end:1e6+2}});
   if(age>=171&&phase!==1)cases('after',hitAt+25+roll()*4,-zig,2);
  }
  if(age>=135&&phase===4&&!slalom)cases('before',85+roll()*3,zig,2);
  if(age>=180&&flight&&!courseObstacles.some(o=>o.joinedCases===3&&o.d-base>85))cases('launch',15+roll()*2,-zig,2);
  if(!slalom)attackWindows.push({from:base+7,to:base+37,attack:age>170&&roll()<.62?'kick':'pounce'});
 }
 const middleGate=slalom&&roll()<.5;
 const water=slalom?point('water',middleGate?12+roll()*3:84+extra(),-zig*2.9):phase===2||phase===4?point('water',96+extra(),side*2.7):
  point('water',73+extra(),-(Math.sign(belts.at(-1)?.x??side))*2.68);
 const gates=rng(seed^Math.imul(index+19,0x696e6c));
 if(slalom){
  // No two jumps required in succession. At each cluster the clear side of
  // the previous obstacle leads to a decision, then the next capture group.
  const entry=middleGate?84+roll()*3:16+roll()*2;
  courseObstacles.push(serviceGate(id('service-gate'),base+entry,-zig,TUNING.startZ));
  const follow=courseObstacles.find(o=>o.id===id('switch'));
  for(const [i,o] of [courseObstacles[0],follow].entries()){
   const lane=-Math.sign(o.x)*3.48;
   const d=o.d-base;
   stagger(d+2,lane,[[0,2,2.6],[.32,1,3]],'cut-'+i);
  }
  // Clear the centre toward the next low row. The gate never needs a jump.
  const next=courseObstacles.find(o=>o.id===id('case'));
  Object.assign(next,{x:zig*1.2,joinedCases:3,halfX:3.06});
  attackWindows.push({from:base+20,to:base+39,attack:'pounce'});
 }else if(!flight&&phase!==4&&gates()<(age>=72?.65:.48)){
  const buffer=challengePace(arrivalAge,base+52)*.66;
  const fits=(d,replace)=>Math.abs(d-water.d)>buffer+3&&
   tunnels.every(t=>d>t.to+7||d+SERVICE_GATE.length<t.from-7)&&
   belts.every(b=>d>b.to+8||d+SERVICE_GATE.length<b.from-8)&&
   courseObstacles.every(o=>o===replace||Math.abs(d-o.d)>buffer+(o.kind==='cart'?6:1));
  const candidates=[60,79,92,102,119,129,146,158].map(at=>base+at).filter(d=>fits(d));
  let d=candidates[Math.floor(gates()*candidates.length)];
  if(d===undefined&&age>=115){
   const replace=courseObstacles.find(o=>o.id===id('case'));
   if(replace&&fits(replace.d,replace)){
    d=replace.d;
    courseObstacles.splice(courseObstacles.indexOf(replace),1);
   }
  }
  if(d!==undefined)courseObstacles.push(serviceGate(id('service-gate'),d,gates()<.5?-1:1,TUNING.startZ));
 }
 // Spring boxes use their own seeded choice so other encounters keep their order.
 const springRandom=rng(seed^Math.imul(index+17,0x2b1371));
 if(!slalom&&springRandom()<.54){
  const picks=flight?[48,55,61]:tunnel?[116,125,146]:[48,57,67,111,122];
  const start=Math.floor(springRandom()*picks.length);
  for(let i=0;i<picks.length;i++){
   const at=picks[(start+i)%picks.length]+springRandom()*2;
   const hopPace=challengePace(scheduled(at)+previewAge,base+at)*BOUNCE.speed;
   const landing=at-.57+hopPace*BOUNCE.seconds;
   if(landing>178||tunnels.some(t=>base+at-2<t.to&&base+landing+2>t.from)||
    jets.some(j=>j.d<base+landing+8)||lifts.some(l=>Math.abs(l.d-base-landing)<10)||
    courseObstacles.some(o=>{
     const d=o.d-base;
     return Math.abs(d-at)<2.2||Math.abs(d-landing)<5||
      o.height>=1.5&&d>at&&d<landing;
    }))continue;
   const x=(springRandom()<.5?-1:1)*(springRandom()<.32?.10:1.5+springRandom()*.95);
   const key=id('spring');
   courseObstacles.push(springBox(key,base+at,x,TUNING.startZ));
   const aim=springRandom()<.48?-x*.7:x*.45;
   add(at+hopPace*.40,(x+aim)*.5,{encounter:'spring-air'});
   add(at+hopPace*.63,aim,{encounter:'spring-air'});
   for(const [k,dx] of [-1.20,.93,-.52,1.48].entries())
    add(landing+.42+k*.47,aim+dx,{encounter:'spring-land'});
   break;
  }
 }
 // These are ordinary visible runners before they decide to follow.
 // The third stretch begins at 375 m. Let visible runners close in before
 // the opposite-side luggage; the belt or a jump remains an escape.
 if(index===2){
  add(27+roll()*3,-side*2.45,{patrol:true});
  add(56+roll()*2,side*3.65,{patrol:true});
  add(91+roll()*3,-zig*3.75,{patrol:true});
  attackWindows.push({from:base+43,to:base+58,attack:'pounce'});
 }
 const scout=flight?173:82;
 add(scout+random()*3,side*(3.05+random()*.85),{patrol:true});
 if(age>=105){
  add(18+roll()*3,-side*(1.94+roll()*.72),{patrol:true});
  add(151+roll()*5,side*(2.48+roll()*.79),{patrol:true});
 }
 if(lifts.length){
  const lift=lifts[0];
  add(lift.d-base-25.5,lift.x+side*2.15,{patrol:true,encounter:'lift-approach'});
 }
 const gate=courseObstacles.find(item=>item.kind==='gate');
 for(const target of targets){
  if(gate&&Math.abs(target.d-gate.d)<1.1){
   if(target.walk){
    const shift=target.d>gate.d?1.18:-1.18;
    target.d+=shift;target.z-=shift;
   }else if(target.x*gate.side> -1.05){
    target.x=-gate.side*(1.15+Math.abs(target.x)*.56);
   }
  }
  if(target.walk)continue;
  for(const obstacle of courseObstacles){
   if(obstacle.kind==="cart"||obstacle.kind==="gate")continue;
   if(Math.abs(target.d-obstacle.d)>obstacle.halfZ+.32||Math.abs(target.x-obstacle.x)>obstacle.halfX+.39)continue;
   const away=Math.sign(target.x-obstacle.x)||side;
   target.x=obstacle.x+away*(obstacle.halfX+.48);
  }
 }
 targets.sort((a,b)=>a.d-b.d);
 return {targets,courseObstacles,lifts,palms,dashes,attackWindows,tunnels,belts,jets,
  water};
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
