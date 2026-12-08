import {TUNING,LEVEL,course,rng} from './pace-config.js?v=13.0.0';
import {binObstacle} from './obstacles.js?v=13.0.0';

export const LEVEL_TWO_SEEDS = Object.freeze([17,209,8676]);
export const LEVEL_TWO_RECORD = 'air-level-two-best-v1';
export const POINTS_PER_HIT = 100;
// The gates leave room below the practiced routes and above an untouched opening plus a full finale.
export const STAR_THRESHOLDS = Object.freeze([4000,4800,5500]);
export const SLICE_LENGTH = 140;

export function levelTwoResult(hits) {
 const score=hits*POINTS_PER_HIT;
 const stars=STAR_THRESHOLDS.filter(threshold=>score>=threshold).length;
 return {score,stars,hits,next:stars===3?0:STAR_THRESHOLDS[stars]-score};
}

export function readLevelTwoRecord(raw) {
 let saved;
 try{saved=JSON.parse(raw);}catch{return null;}
 if(!Number.isSafeInteger(saved?.hits)||saved.hits<0)return null;
 const {score,stars,hits}=levelTwoResult(saved.hits);
 return {score,stars,hits};
}

export function levelTwoCourse(seed=17,slice=false) {
 const variant=LEVEL_TWO_SEEDS.indexOf(seed);
 if(variant<0)return levelTwoCourse(LEVEL_TWO_SEEDS[0],slice);
 const random=rng(seed^0x7780a2b3),mirror=variant===1?-1:1,choice=variant===2?-1:1;
 const targets=[],obstacles=[];
 const group=(section,side,points)=>{
  for(const [d,x,hard=false] of points){
   const shift=section==='opening'?0:(random()-.5)*.22;
   targets.push({d:d+shift,x:side*x,section,hard});
  }
 };
 const bin=(d,x)=>obstacles.push(binObstacle('bin-'+(obstacles.length+1),x,d,TUNING.startZ));

 bin(14,0);
 group('opening',mirror,[[8.2,1.95],[13.4,2.15],[17.2,2.15],[21.3,1.95]]);
 group('opening',-mirror,[[29.5,2.85],[34.1,3.04]]);
 bin(46,mirror*.85);
 group('edge',mirror,[[42,2.65],[45.2,2.96],[48.9,3.02],[56,5.18,true],[60.6,4.72]]);
 bin(75,mirror*2.3);
 group('gather',-mirror,[[69.2,.66],[73.1,1.08],[77.6,1.18],[82,1.7],[87.8,1.53]]);
 bin(104,mirror*.26);
 group('fork-a',choice*mirror,[[97.1,3.17],[100.8,3.52],[104.4,3.68],[107.9,3.57]]);
 group('fork-a',-choice*mirror,[[98.1,3.81],[103.8,3.92],[109.1,4.03]]);
 group('exit-a',-mirror,[[118.2,5.2,true],[125,2.95],[129.3,2.84],[135.6,1.9]]);
 bin(153,-mirror*1.07);
 group('fork-b',-choice*mirror,[[145.4,3.22],[149.1,3.4],[153.8,3.77],[158.7,3.47]]);
 group('fork-b',choice*mirror,[[147.6,4.08],[152.9,4.02],[158.5,3.98]]);
 group('straight',mirror,[[170.2,2.32],[173.6,2.73],[177.9,2.96],[190.6,5.01,true]]);
 group('straight',-mirror,[[201.5,2.62],[205.6,2.76],[209.6,2.77]]);
 bin(227,mirror*1.54);
 group('last-bin',-mirror,[[219.5,1.17],[224.5,1.36],[230.7,1.48],[235.5,1.57]]);
 group('approach',mirror,[[246.3,2.35],[249.7,2.58],[254.1,2.75],[263.5,4.81,true]]);

 const ordinary=targets.sort((a,b)=>a.d-b.d).map((target,i)=>({
  ...target,id:'l2-'+(i+1),z:TUNING.startZ-target.d,type:'normal',motion:0,finale:false,
  pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
 }));
 const finale=course(false,seed).targets.filter(target=>target.finale);
 const length=slice?SLICE_LENGTH:LEVEL.length;
 return {id:'qingfeng-two-'+(variant+1)+(slice?'-slice':''),number:variant+1,seed,length,
  obstacles:obstacles.filter(bin=>bin.d<length),targets:slice?ordinary.filter(target=>target.d<length):[...ordinary,...finale]};
}
