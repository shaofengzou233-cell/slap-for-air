// All timing, seeded encounter families and fairness limits live here.
const freeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o);};
export const TUNING=freeze({
 version:'8.0-formation-sweep',speed:12.5,finaleSpeed:15,startZ:4,laneLimit:6.1,lateralSpeed:38,keyboardSpeed:30,touchTravel:28,heroScale:.92,
 simulationStep:1/120,previewDistance:54,retainBehind:13,
 quick:{prepare:.010,impact:.045,duration:.155,hold:.012},
 heavy:{prepare:.035,impact:.085,duration:.215,hold:.018},
 finale:{prepare:.008,impact:.036,duration:.125,hold:.010},
 combat:{reach:1.48,width:1.1,minDepth:-.55,maxPlanar:1.99,palmTolerance:.33,takeoff:.075},
 leverage:{distance:1.65,approachGain:1.35,window:.85,forward:.65,maxDepth:8.1,minDepth:2.4,align:.8,validSeconds:1.35,cooldownDistance:2.2},
 camera:{height:11,back:6.5,lookAhead:3,lookHeight:.45,portraitFov:72,landscapeFov:53,lateralFollow:.30},
 smoke:{cycle:3.5,tipSize:.26,puffSize:.52,tipInterval:.17,tipLife:.95,puffInterval:.16,puffLife:.90},
 generation:{motion:.16,motionRate:.85,maxTargetX:6.0,attackReserve:.23,minGapSeconds:.23},
 limits:{sources:16,people:26,smoke:120},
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
// Entries are [lateral position, distance within the encounter] in world units.
export const ENCOUNTERS=freeze([
 {name:'wide-scatter', edge:3, points:[[-3.4,0],[.1,5.2],[2.7,11.3],[5.55,17.6],[3.1,24.7],[-1.8,31.5],[-4.3,39.4],[.55,48.1]]},
 {name:'diagonal-ranks', edge:3, points:[[-4.5,0],[-2.7,4.8],[-.9,10.3],[5.55,17.1],[3.8,23.7],[2.2,29.1],[.6,36.6],[-2.9,47.6]]},
 {name:'staggered-pockets', edge:2, points:[[-3.2,0],[-3.9,4.4],[-5.55,10.1],[-3.35,16.6],[2.9,24.7],[4.15,30.2],[3.15,37.3],[1.6,48.3]]},
 {name:'central-pack', edge:5, points:[[.5,0],[-.6,4.1],[1.1,9.4],[.35,14.2],[-2.6,22.8],[-5.55,30.6],[-3.7,36.7],[-.7,47.7]]},
]);
export function normalizeSeed(seed){const n=Number(seed);return Number.isFinite(n)?(n>>>0):1;}
export function rng(seed){let a=normalizeSeed(seed);return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export function runSpeed(distance,short=false){return !short&&distance>=LEVEL.finaleStart?TUNING.finaleSpeed:TUNING.speed;}

export function layoutIssues(targets){
 const issues=[], g=TUNING.generation;
 for(let i=0;i<targets.length;i++){
  const target=targets[i], previous=targets[i-1];
  const approachX=target.corridorX??target.x;
  if(Math.abs(target.x)+target.motion>g.maxTargetX||Math.abs(approachX)>TUNING.laneLimit)issues.push(target.id+':boundary');
  if(target.finale&&Math.abs(target.x-approachX)>=TUNING.combat.width)issues.push(target.id+':lane reach');
  if(TUNING.previewDistance/runSpeed(target.d)<3.5)issues.push(target.id+':preview');
  if(!previous)continue;
  const seconds=(target.d-previous.d)/Math.max(runSpeed(target.d),runSpeed(previous.d));
  const lateralDistance=Math.abs(approachX-(previous.corridorX??previous.x))+target.motion+previous.motion;
  if(seconds<g.minGapSeconds||seconds<lateralDistance/TUNING.lateralSpeed+g.attackReserve)issues.push(target.id+':window');
 }
 return issues;
}

export function course(short=false,seed=1){
 seed=normalizeSeed(seed);
 const rand=rng(seed), pick=n=>Math.floor(rand()*n), jitter=span=>(rand()-.5)*span;
 const raw=[[0,5.2],[1.8,12.5],[-1.5,18.3],[2.6,24.8]].map(([x,d])=>({x,d,section:'entry',motion:0}));
 const choices=[...ENCOUNTERS], families=[];
 for(let index=0;index<4;index++){
  const [pattern]=choices.splice(pick(choices.length),1);
  const mirror=rand()<.5?-1:1, start=33+index*59.4+jitter(2.4);
  families.push(pattern.name);
  for(const [i,[x,d]] of pattern.points.entries()){
   const hard=i===pattern.edge;
   const variation=hard?jitter(.25):jitter(.7);
   raw.push({x:mirror*(x+variation),d:start+d+jitter(.66),section:pattern.name,hard,
    motion:hard&&index%2===1?TUNING.generation.motion:0});
  }
 }

 // Alternating rows inside a group, but the three group centres appear in shuffled order.
 // Each entrance is separated from the previous group to allow active steering.
 const centres=[-3.1,.42,3.1];
 
 const longGroup=pick(3);
 let nextStart=276.2;
 for(let group=0;group<3;group++){
  const [centre]=centres.splice(pick(centres.length),1);
  const corridorX=centre+jitter(.16), count=group===longGroup?6:4;
  const startSide=rand()<.5?-1:1, halfWidth=.89+jitter(.065);
  for(let i=0;i<count;i++){
   const row=i%2===0?startSide:-startSide;
   raw.push({x:corridorX+row*halfWidth,d:nextStart+i*3.55+jitter(.08),
    motion:0,section:'finale',finale:true,group,corridorX,row});
  }
  nextStart+=count*3.55+3.25+jitter(.8);
 }
 const targets=raw.map((target,i)=>({...target,id:'s'+String(i+1).padStart(2,'0'),z:TUNING.startZ-target.d,
  type:'normal',phase:rand()*TUNING.smoke.cycle,pose:pick(3),fall:pick(3),finale:!!target.finale}));
 const issues=layoutIssues(targets);
 if(issues.length)throw new Error('Unsafe generated course '+seed+': '+issues.join(','));
 const length=short?LEVEL.shortLength:LEVEL.length;
 return {id:LEVEL.id+(short?'-slice':''),seed,length,families,targets:targets.filter(t=>t.d<length-1)};
}
