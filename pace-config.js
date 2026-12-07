// All timing, seeded encounter families and fairness limits live here.
const freeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o);};
export const TUNING=freeze({
 version:'12.4-finale-boost',speed:12.5,finaleSpeed:18.5,startZ:4,laneLimit:6.1,lateralSpeed:38,keyboardSpeed:30,touchTravel:28,heroScale:.92,
 simulationStep:1/120,previewDistance:54,retainBehind:13,
 quick:{prepare:.013,impact:.048,duration:.113},
 heavy:{prepare:.027,impact:.066,duration:.124},
 finale:{prepare:.010,impact:.038,duration:.095},
 boost:{rampDistance:3.35,runEffort:.29,cadence:19.3,cueTime:.29},
 combat:{reach:1.51,width:1.18,minDepth:-.50,maxPlanar:1.91,palmTolerance:.25,readyDepth:5.6,corridorDrift:.22,takeoff:.075},
 leverage:{distance:1.65,approachGain:1.35,window:.85,forward:.65,maxDepth:8.1,minDepth:2.4,align:.8,validSeconds:1.35,cooldownDistance:2.2},
 camera:{height:11,back:6.5,lookAhead:3,lookHeight:.45,portraitFov:72,landscapeFov:53,lateralFollow:.30},
 smoke:{cycle:3.5,tipSize:.26,puffSize:.52,tipInterval:.17,tipLife:.95,puffInterval:.16,puffLife:.90},
 generation:{motion:.16,motionRate:.85,maxTargetX:6.0,attackReserve:.119,minGapSeconds:.120},
 limits:{sources:23,people:34,smoke:120},
});
const waitingGroups=[
 {side:-1,d:25,types:['bench','bench','phone']},
 {side:1,d:55,types:['queue','phone','queue']},
 {side:-1,d:91,types:['chat','chat','phone']},
 {side:1,d:122,types:['bench','bench','queue']},
 {side:-1,d:159,types:['phone','queue']},
 {side:1,d:194,types:['chat','chat','queue']},
 {side:-1,d:236,types:['bench','bench','phone']},
 {side:1,d:270,types:['queue','phone','queue']},
 {side:-1,d:314,types:['chat','chat','phone']},
 {side:1,d:336,types:['bench','bench','queue']},
];
const background=waitingGroups.flatMap(({side,d,types},group)=>types.map((type,i)=>({
 x:side*(type==='bench'?7.16:7.04+(i%2)*.17),d:d+i*1.12,type,bench:type==='bench'&&i===0,group,
})));
export const LEVEL=freeze({id:'qingfeng-seeded-one',length:342.76,shortLength:123.2,finaleStart:272.8,background});
// Pair each lateral route with two authored rhythms. Each rhythm changes the
// size and location of the tight groups as well as the gaps for crossing lanes.
export const ENCOUNTERS=freeze([
 {name:'wide-scatter',edge:5,x:[-3.68,.02,.37,.78,1.17,5.69,2.55,-4.48],
  rhythms:[[0,10.7,12.48,14.92,16.71,28.2,38.6,50.9],[0,8.9,11.22,13.03,23.7,34.6,45.2,50.4]]},
 {name:'diagonal-ranks',edge:1,x:[-2.85,5.69,3.82,-3.17,-3.54,-3.96,-1.05,3.23],
  rhythms:[[0,6.0,16.8,22.4,24.2,26.7,36.2,48.1],[0,9.2,22.0,27.6,29.59,33.03,38.8,50.1]]},
 {name:'staggered-pockets',edge:2,x:[-3.02,-3.7,-5.69,.37,3.1,3.2,3.06,-2.62],
  rhythms:[[0,2.14,13.8,24,33.6,36.12,37.85,50.8],[0,9.1,11.8,21,33.5,35.3,38,49.2]]},
 {name:'central-pack',edge:6,x:[2.94,.44,.20,-.2,-2.68,-3.57,-5.69,-2.43],
  rhythms:[[0,2.62,4.41,15.1,26.4,38.0,47.8,51.85],[0,9.7,11.5,14.0,16.55,28.4,39.8,51.3]]},
]);
export function normalizeSeed(seed){const n=Number(seed);return Number.isFinite(n)?(n>>>0):1;}
export function rng(seed){let a=normalizeSeed(seed);return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export function boostProgress(distance,short=false){
 if(short)return 0;
 const t=Math.max(0,Math.min(1,(distance-LEVEL.finaleStart)/TUNING.boost.rampDistance));
 return t*t*(3-2*t);
}
export function runSpeed(distance,short=false){
 return TUNING.speed+(TUNING.finaleSpeed-TUNING.speed)*boostProgress(distance,short);
}

export function layoutIssues(targets){
 const issues=[], g=TUNING.generation;
 for(let i=0;i<targets.length;i++){
  const target=targets[i], previous=targets[i-1];
  const approachX=target.corridorX??target.x;
  if(Math.abs(target.x)+target.motion>g.maxTargetX||Math.abs(approachX)>TUNING.laneLimit)issues.push(target.id+':boundary');
  if(target.finale&&Math.abs(target.x-approachX)+TUNING.combat.corridorDrift>=TUNING.combat.width)issues.push(target.id+':lane reach');
  if(TUNING.previewDistance/runSpeed(target.d)<(target.finale?2.8:3.5))issues.push(target.id+':preview');
  if(!previous)continue;
  // Opposite palms can connect in the same simulation step inside one corridor.
  const oppositePair=target.finale&&previous.finale&&target.group===previous.group&&target.row!==previous.row;
  const previousSameHand=target.finale?targets.slice(0,i).reverse().find(t=>t.group===target.group&&t.row===target.row):null;
  if(oppositePair&&!previousSameHand)continue;
  const seconds=(target.d-(previousSameHand??previous).d)/Math.max(runSpeed(target.d),runSpeed(previous.d));
  const lateralDistance=Math.abs(approachX-(previous.corridorX??previous.x))+target.motion+previous.motion;
  const steeringReserve=!target.finale&&lateralDistance>3.8?.06:0;
  const recoveryReserve=target.finale?TUNING.finale.duration+.015:g.attackReserve;
  if(seconds<g.minGapSeconds||seconds<lateralDistance/TUNING.lateralSpeed+recoveryReserve+steeringReserve)issues.push(target.id+':window');
 }
 return issues;
}

export function course(short=false,seed=1){
 seed=normalizeSeed(seed);
 const rhythmRand=rng(seed^0xec17a159);
 const rand=rng(seed), pick=n=>Math.floor(rand()*n), jitter=span=>(rand()-.5)*span;
 const raw=[[0,5.2],[2.12,12.5],[-2.02,18.3],[3.06,24.8]].map(([x,d])=>({x,d,section:'entry',motion:0}));
 const choices=[...ENCOUNTERS], families=[];
 const smokeGroups=[];
 for(let index=0;index<4;index++){
  const [pattern]=choices.splice(pick(choices.length),1);
  const mirror=rand()<.5?-1:1, start=32+index*59.4+jitter(1.5);
  families.push(pattern.name);
  const rhythm=pattern.rhythms[Math.floor(rhythmRand()*pattern.rhythms.length)];
  const besideBin=['staggered-pockets','diagonal-ranks'].includes(pattern.name);
  const groupStart=pattern.name==='diagonal-ranks'?3:4;
  if(besideBin){
   // Left canopy posts repeat every twelve metres. Avoid hiding the bin behind one
   // from the approach camera; shifting the prop leaves the hit windows intact.
   const side=pattern.name==='diagonal-ranks'?-mirror:mirror;
   let d=start+(rhythm[groupStart]+rhythm[groupStart+2])*.5-.24;
   const afterPost=(d-6)%12;
   if(side<0&&afterPost>.55&&afterPost<3.95)d+=afterPost<2.49?-.62-afterPost:4.22-afterPost;
   if(side>0)d+=3.77;
   smokeGroups.push({id:pattern.name+'-bin',x:side*6.76,d});
  }
  for(const [i,d] of rhythm.entries()){
   const hard=i===pattern.edge;
   const tight=(i>0&&d-rhythm[i-1]<3)||(i<rhythm.length-1&&rhythm[i+1]-d<3);
   const variation=hard?jitter(.25):jitter(tight?.16:.62);
   const group=besideBin&&i>=groupStart&&i<groupStart+3?{smokeGroup:pattern.name+'-bin',gaze:mirror*[.35,.08,-.30][i-groupStart]}:{};
   const nearBin=group.smokeGroup&&pattern.name==='staggered-pockets'?[.88,.52,.86][i-groupStart]:0;
   raw.push({x:mirror*(pattern.x[i]+variation+nearBin),d:start+d+jitter(tight?.09:.38),
    section:pattern.name,...group,hard,motion:hard&&index%2===1?TUNING.generation.motion:0});
  }

 }

 // True paired rows and staggered rows interleave. Keep groups far enough apart to steer.
 const centres=[-3.1,.42,3.1];
 const entries=[276.6,295.9,317.1];
 const schedules=[[0,0,2.8,4.55,6.10,7.8,10.4,13.45],[0,.48,2.62,4.36,6.1,8.15,10.91,13.6],[0,0,2.55,4.18,5.85,7.56,10.22,13.25]];
 for(let group=0;group<3;group++){
  const [centre]=centres.splice(pick(centres.length),1);
  const corridorX=centre+jitter(.18), startSide=rand()<.5?-1:1;
  const width=.79+jitter(.05), start=entries[group]+jitter(.7);
  for(const [i,gap] of schedules[group].entries()){
   const row=i%2===0?startSide:-startSide;
   raw.push({x:corridorX+row*width,d:start+gap,motion:0,section:'finale',finale:true,group,corridorX,row});
  }
 }
 const targets=raw.map((target,i)=>({...target,id:'s'+String(i+1).padStart(2,'0'),z:TUNING.startZ-target.d,
  type:'normal',phase:rand()*TUNING.smoke.cycle,pose:pick(3),fall:pick(3),finale:!!target.finale}));
 const issues=layoutIssues(targets);
 if(issues.length)throw new Error('Unsafe generated course '+seed+': '+issues.join(','));
 const length=short?LEVEL.shortLength:LEVEL.length;
 return {id:LEVEL.id+(short?'-slice':''),seed,length,families,smokeGroups:smokeGroups.filter(g=>g.d<length-1),targets:targets.filter(t=>t.d<length-1)};
}
