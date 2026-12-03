// All timing, seeded encounter families and fairness limits live here.
const freeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o);};
export const TUNING=freeze({
 version:'7.0-fast-wide',speed:12.5,finaleSpeed:15,startZ:4,laneLimit:6.1,lateralSpeed:38,keyboardSpeed:30,touchTravel:28,heroScale:.92,routeScale:2.2,widthScale:2.1,
 simulationStep:1/120,endingSeconds:1,previewDistance:54,retainBehind:13,
 quick:{prepare:.010,impact:.045,duration:.155,hold:.012},
 heavy:{prepare:.035,impact:.085,duration:.215,hold:.018},
 finale:{prepare:.008,impact:.036,duration:.125,hold:.010},
 combat:{reach:1.66,width:1.1,minDepth:-.55,maxPlanar:1.99,palmTolerance:.33,takeoff:.075},
 leverage:{distance:1.65,approachGain:1.35,window:.85,forward:.65,maxDepth:8.1,minDepth:2.4,align:.8,validSeconds:1.35,cooldownDistance:2.2},
 camera:{height:11,back:6.5,lookAhead:3,lookHeight:.45,portraitFov:72,landscapeFov:53,lateralFollow:.30},
 smoke:{cycle:3.5,tipSize:.26,puffSize:.52,tipInterval:.17,tipLife:.95,puffInterval:.16,puffLife:.90},
 generation:{motion:.16,motionRate:.85,maxTargetX:6.0,attackReserve:.18,minGapSeconds:.29},
 limits:{sources:16,people:26,smoke:120},
});
export const LEVEL=freeze({id:'qingfeng-seeded-one',length:342.76,shortLength:123.2,finaleStart:272.8,background:[{x:-6.9,d:37.4,type:'queue'},{x:6.9,d:94.6,type:'chat'},{x:-6.9,d:167.2,type:'queue'},{x:6.9,d:222.2,type:'chat'}]});
export const ENCOUNTERS=freeze([
 {name:'courtyard',points:[[0,0],[.45,2.5],[-.3,5.2],[-.1,8.8],[1.3,12.5],[1.8,16.2],[1.3,18.8],[.6,22.4]]},
 {name:'two-groups',points:[[-.6,0],[-.15,2.7],[-.8,5.4],[.6,9.7],[1.2,13.3],[.85,15.8],[.3,18.8],[-.4,22.3]]},
 {name:'edge-return',points:[[.7,0],[.2,2.8],[.8,5.7],[.4,9.4],[-1,13.1],[-.6,16.5],[-.15,19.1],[.4,22.2]]},
 {name:'loose-pocket',points:[[-.4,0],[.3,3.2],[.6,5.8],[.25,8.6],[-1.1,12.8],[-.65,16.7],[-1.05,19.3],[-.25,22.4]]},
]);
export function normalizeSeed(seed){const n=Number(seed);return Number.isFinite(n)?(n>>>0):1;}
export function rng(seed){let a=normalizeSeed(seed);return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export function runSpeed(distance,short=false){return !short&&distance>=LEVEL.finaleStart?TUNING.finaleSpeed:TUNING.speed;}
// Conservative centre-to-centre schedule: reserve contact/return time, plus the
// full movement amplitude on both neighbours. This excludes impossible traps.
export function layoutIssues(targets){const out=[],g=TUNING.generation;for(let i=0;i<targets.length;i++){const t=targets[i],a=targets[i-1],amp=t.motion||0;if(Math.abs(t.x)+amp>g.maxTargetX+.001)out.push(t.id+':boundary');if(i){const sec=(t.d-a.d)/Math.max(runSpeed(t.d),runSpeed(a.d)),shift=t.finale&&a.finale&&Math.abs(t.x)<1&&Math.abs(a.x)<1?0:(Math.abs(t.x-a.x)+amp+(a.motion||0))/TUNING.lateralSpeed;if(sec<g.minGapSeconds||sec<shift+g.attackReserve)out.push(t.id+':window');}if(TUNING.previewDistance/runSpeed(t.d)<3.5)out.push(t.id+':preview');}return out;}
export function course(short=false,seed=1){
 seed=normalizeSeed(seed);const rand=rng(seed),pick=n=>Math.floor(rand()*n),jitter=a=>(rand()-.5)*a;
 const raw=[[0,3],[.3,5.8],[-.18,8.6],[.18,11.5]].map(([x,d])=>({x:x+jitter(.14),d,section:'entry',motion:0}));raw[0].x=0;
 const families=[];let prevFamily=-1;
 for(let section=0;section<4;section++){
  let fi=pick(ENCOUNTERS.length);if(fi===prevFamily)fi=(fi+1)%ENCOUNTERS.length;prevFamily=fi;
  const pattern=ENCOUNTERS[fi],mirror=rand()<.5?-1:1,center=jitter(1.25),start=15+section*27;families.push(pattern.name);
  const points=pattern.points.map(([x,d],i)=>({x:Math.max(-2.55,Math.min(2.55,center+x*mirror+jitter(.28))),d:start+d+jitter(.24),section:pattern.name,motion:0,hard:false}));
  // One edge challenge per piece, telegraphed by a longer approach gap. The
  // neighbours lean towards the same side, so it is difficult, not a forced miss.
  const side=Math.sign(points[4].x)||mirror;points[4].x=side*(2.48+rand()*.18);points[4].hard=true;
  points[3].x=side*(1.0+rand()*.25);points[5].x=side*(1.1+rand()*.20);
  if(section%2===1)points[4].motion=TUNING.generation.motion;
  // Reject locally unfair variation; constrain only the local horizontal variation if needed.
  const candidate=[...raw,...points].map(t=>({...t,x:t.x*TUNING.widthScale,d:t.d*TUNING.routeScale,motion:t.motion*TUNING.widthScale}));if(layoutIssues(candidate).length){for(let i=0;i<points.length;i++){const p=points[i],a=i?points[i-1]:raw.at(-1),budget=(((p.d-a.d)*TUNING.routeScale/TUNING.speed-TUNING.generation.attackReserve)*TUNING.lateralSpeed-(p.motion||0)*TUNING.widthScale-(a.motion||0)*TUNING.widthScale-.08)/TUNING.widthScale;p.x=Math.max(a.x-budget,Math.min(a.x+budget,p.x));}}
  raw.push(...points);
 }
 // Finale uses irregular left/right pockets, not a single alternating S route.
 const finaleShapes=[[-.7,.6,.35,-.55,-.8,.7,.9,-.4,.35,-.75,.6,.25,-.5,0],[.65,.8,-.55,-.3,.7,-.6,-.85,.4,.8,-.6,.45,-.7,-.25,0]];
 const f=finaleShapes[pick(finaleShapes.length)],mirror=rand()<.5?-1:1;
 for(let i=0;i<14;i++)raw.push({x:f[i]*mirror+jitter(.16),d:125.4+i*2.1+(i===0||i===13?0:jitter(.12)),motion:0,section:'finale',finale:true});
 const targets=raw.map((t,i)=>({...t,x:t.finale?t.x:t.x*TUNING.widthScale,d:t.d*TUNING.routeScale,motion:t.motion*TUNING.widthScale,id:'s'+String(i+1).padStart(2,'0'),z:TUNING.startZ-t.d*TUNING.routeScale,type:'normal',phase:rand()*3.5,pose:pick(3),fall:pick(3),finale:!!t.finale}));
 const issues=layoutIssues(targets);if(issues.length)throw new Error('Unsafe generated course '+seed+': '+issues.join(','));
 const length=short?LEVEL.shortLength:LEVEL.length;return{id:LEVEL.id+(short?'-slice':''),seed,length,families,targets:targets.filter(t=>t.d<length-1)};
}
