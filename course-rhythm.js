import {TUNING,rng} from './pace-config.js?v=16.2.0';

// Each course alternates several authored phrases. Weighted lists vary the structure
// inside each phrase without losing the sequence of decisions and recoveries.
const profiles={
 2:['release','cross','relay','release','feint','relay'],
 3:['cross','release','drift','relay','cross','feint','release','cross'],
 4:['drift','relay','feint','release'],
 5:['relay','release','feint','cross','release','relay'],
 6:['relay','release','drift','relay','feint','release'],
 7:['feint','release','relay','drift','release','feint'],
 8:['cross','release','relay','feint','drift','release'],
 9:['drift','release','feint','relay','cross','release'],
 10:['relay','release','feint','cross','relay','drift','release','feint'],
 11:['drift','release','relay','cross','release','feint'],
 12:['cross','release','feint','relay','cross','release','relay'],
 13:['relay','release','cross','feint','release','drift'],
 14:['feint','cross','release','relay','drift','release'],
 15:['relay','release','feint','drift','cross','relay','feint','release'],
 16:['drift','relay','release','cross','feint','release'],
 17:['cross','release','relay','feint','cross','drift','release'],
 18:['drift','relay','feint','release','cross','release'],
 19:['feint','relay','release','cross','drift','feint','release'],
 20:['relay','feint','release','cross','drift','relay','feint','release','cross'],
};
const options={
 drift:['scattered','walkers'],cross:['cross-cut','walkers','split'],
 release:['double','staggered','sweep'],relay:['split','hook','single-file'],
 feint:['feint','split','cross-cut'],
};
const lengths={drift:[12,18],cross:[12,17],release:[11,15],relay:[13,17],feint:[13,18]};
const pick=(list,random)=>list[Math.floor(random()*list.length)];
const trim=(value,low,high)=>Math.max(low,Math.min(high,value));

export function rhythmPhrases(level,seed,start,finish){
 const random=rng(seed ^ Math.imul(level,0x3c6ef35f));
 const profile=profiles[level];
 const phrases=[];
 let from=start;
 for(let index=0;from<finish-4;index++){
  const beat=profile[index%profile.length];
  const [lo,hi]=lengths[beat];
  const span=Math.min(finish-from,lo+(hi-lo)*random());
  phrases.push({from,span,beat,shape:pick(options[beat],random),side:random()<.5?-1:1,
   density:level>=15?1:level>=10?.76:.56,section:'phrase-'+index});
  from+=span;
 }
 return phrases;
}

export function phraseActors(phrase,random,width=4.7,arrival=d=>d/TUNING.speed){
 const {from,span,shape,side,density,section}=phrase;
 const area=Math.max(2,span-2.05);
 const actors=[];
 const between=(a,b)=>a+(b-a)*random();
 const lane=side*Math.min(width-.83,between(1.31,2.32)+density*.35);
 const add=(fraction,x,meta={})=>{
  const d=from+.45+fraction*area;
  actors.push({section,phrase:shape,d,x:trim(x,-width,width),...meta});
 };
 const double=(fraction,x,rank,lag=0)=>{
  const center=trim(x,-width+.76,width-.76);
  for(const row of [-1,1]){
   add(fraction+(row===1?lag/area:0),center+row*.73,{rank:section+'-'+rank,row,corridorX:center});
  }
 };
 const travelers=[.09,.37,.69,.92];
 const stationary=(n,wide=false)=>travelers.slice(0,n).forEach((fraction,i)=>
  add(fraction,side*(wide&&i%2?-.77:1)*Math.min(width-.15,between(1.8,3.8))));
 const crossing=(fraction,sign,forward=false)=>{
  const d=from+.45+fraction*area;
  const range=Math.min(width-.10,between(2.3,3.8));
  const dx=forward?0:sign*range*2,dz=forward?-between(1.5,3.3):0;
  const duration=Math.hypot(dx,dz)/(forward?between(1.0,1.65):between(2.0,3.25));
  const start=Math.max(0,arrival(d)-duration*between(.40,.70));
  add(fraction,forward?lane*.72:-sign*range,{walk:{kind:'linear',dx,dz,start,end:start+duration}});
 };
 if(shape==='double'||shape==='staggered'||shape==='sweep'){
  const ranks=span>12.0?pick([4,4,5],random):3;
  for(let i=0;i<ranks;i++){
   const progress=i/(ranks-1);
   double(.04+progress*.78,lane+(shape==='sweep'?(progress-.50)*side*2.65:0),i,shape==='staggered'?between(.22,.54):between(0,.12));
  }
  if(span>11.5)add(.94,-lane*.72);
 }else if(shape==='split'||shape==='feint'){
  double(.055,shape==='feint'?lane*.28:lane,0);
  if(span>10.5)double(.24,shape==='feint'?lane*.30:lane+side*.41,1,.20);
  double(.60,-lane,2,.13);
  if(span>12.3)double(.81,-lane-side*.42,3);
  if(shape==='feint'&&span>14.5)add(.94,lane*.85);
 }else if(shape==='hook'){
  // A wide lead-in feeds a close pair before the lane opens on the other side.
  add(.06,side*Math.min(width-.1,3.3));
  add(.24,lane*.88);
  double(.45,lane*.39,0,.17);
  double(.65,-lane*.54,1,.21);
  add(.89,-side*Math.min(width-.1,3.6));
 }else if(shape==='cross-cut'){
  crossing(.12,side);
  crossing(.37,-side);
  if(span>11.7)double(.63,-lane,0,.18);
  if(span>14||density>.8)crossing(.90,side);
 }else if(shape==='walkers'){
  crossing(.11,side,true);
  crossing(.39,-side);
  crossing(.77,side,true);
  if(span>13.0)add(.96,-lane);
 }else if(shape==='single-file'){
  for(let i=0;i<5;i++)add(.04+i*.202,lane+side*(i-1.5)*between(.09,.44));
  if(span>12.5)double(.91,-lane*.57,0,.07);
 }else stationary(span>13?4:3,true);
 return actors;
}

// Preserve tutorial landmarks and authored hazards around the selected windows.
export function rephrase(course,level,seed,windows,valid,arrival,width=4.75){
 const random=rng(seed ^ Math.imul(level,0x7f4a7c15));
 let targets=course.targets;
 for(const [i,[start,end]] of windows.entries()){
  const kept=targets.filter(t=>t.finale||t.d<start||t.d>=end);
  const plan=rhythmPhrases(level,seed+i*657,start,end-.7);
  for(let attempt=0;attempt<16;attempt++){
   const group=plan.flatMap(phrase=>phraseActors({...phrase,section:'rhythm-'+i+'-'+phrase.section},random,width,arrival));
   const added=group.map(target=>{
    if(level!==4)return target;
    const {walk,...staticTarget}=target;
    const phase=walk?trim((target.d/TUNING.speed-walk.start)/(walk.end-walk.start),0,1):0;
    return {...staticTarget,section:'merge',x:target.x+(walk?.dx??0)*phase};
   }).filter(t=>(course.obstacles??[]).every(o=>Math.abs(o.d-t.d)>o.halfZ+.75))
    .map((t,index)=>({
     ...t,pattern:'rhythm-'+t.phrase,id:'rhythm-'+level+'-'+i+'-'+index,z:TUNING.startZ-t.d,type:'normal',motion:0,
     pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
    }));
   if(added.length<2||!valid([...kept,...added]))continue;
   targets=[...kept,...added].sort((a,b)=>a.d-b.d);
   break;
  }
 }
 return {...course,targets};
}
