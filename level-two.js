import {rephrase} from './course-rhythm.js?v=16.2.0';
import {thirdLayoutIssues} from './third-course.js?v=16.2.0';
import {segmentedFinale} from './finale-patterns.js?v=16.2.0';
import {TUNING,LEVEL,rng} from './pace-config.js?v=16.2.0';
import {binObstacle,seatIsland} from './obstacles.js?v=16.2.0';

export const LEVEL_TWO_SEEDS = Object.freeze([17,209,8676]);
export const LEVEL_TWO_RECORD = 'air-level-two-short-bench-v4';
export const LEVEL_TWO_BOOST = Object.freeze({maxSpeed:22.4,rampDistance:2.85,runEffort:.37,cadence:23,cueTime:.26});
export const LEVEL_TWO_BURST = Object.freeze({prepare:.008,impact:.033,duration:.080});
export const POINTS_PER_HIT = 100;
// Set from live touch routes with pursuit and room to use the environmental escapes.
export const STAR_THRESHOLDS = Object.freeze([6200,9300,10600]);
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
 const earned=Number.isInteger(saved.stars)&&saved.stars>=0&&saved.stars<=3?saved.stars:stars;
 return {score,stars:earned,hits};
}

export function levelTwoCourse(seed=17,slice=false,{classicFinale=false}={}) {
 const variant=LEVEL_TWO_SEEDS.indexOf(seed);
 if(variant<0)return levelTwoCourse(LEVEL_TWO_SEEDS[0],slice,{classicFinale});
 const random=rng(seed^0x7780a2b3),mirror=variant===1?-1:1,choice=variant===2?-1:1;
 const targets=[],obstacles=[];
 const group=(section,pattern,side,points)=>{
  for(const [d,x,hard=false] of points){
   const shift=section==='opening'?0:(random()-.5)*.16;
   targets.push({d:d+shift,x:side*x,section,pattern,hard});
  }
 };
 const bin=(d,x)=>obstacles.push(binObstacle('bin-'+obstacles.length,x,d,TUNING.startZ));
 const rest=(section,side,points)=>group(section,'straight',side,points);
 const sweep=(section,side,points)=>group(section,'sweep',side,points);
 const bypass=(section,side,points)=>group(section,'bypass',side,points);
 // A recipe changes the number of ranks, the short beats and the break together.
 const rhythms=[
  [[0,0],[1.88,.23],[5.61,0]],[[0,.18],[2.53,0],[4.49,.29],[7.82,0]],
  [[0,0],[3.24,.24],[5.27,0]],[[0,.21],[1.82,0],[4.98,.30],[7.18,.17]],
  [[0,0],[2.36,.24]],[[0,.19],[3.06,0]],
 ];
 const rank=(section,pattern,d,x,slope=0,rhythm=-1)=>{
  const rows=rhythms[rhythm<0?Math.floor(random()*rhythms.length):rhythm];
  const drift=(random()-.5)*.28,lagSide=random()<.5?-1:1;
  for(const [i,[offset,lag]] of rows.entries()){
   for(const row of [-1,1]){
    const depth=d+offset+(row===lagSide?lag:0);
    const center=x+drift+slope*(depth-d);
    targets.push({d:depth,x:center+row*.76,corridorX:center,slope,row,
     rank:section+'-'+i,section,pattern,hard:false});
   }
  }
 };
 function fork(id,d,halfLength,crowdedSide){
  obstacles.push(seatIsland(id,d,TUNING.startZ,halfLength));
  const cluster=(variant+(id==='seat-b'?1:0))%2===0
   ?[[-.75,2.52],[.42,2.93],[2.18,3.45]]
   :[[-.79,2.63],[.86,2.97],[2.43,3.39]];
  const sides=[[crowdedSide,cluster],[-crowdedSide,[[-.12,2.41]]]];
  for(const [side,points] of sides){
   const start=targets.length;
   group(id,'fork',side,points.map(([offset,x])=>[d+offset,x]));
   for(const target of targets.slice(start))target.branch=side;
  }
 }

 bin(14,0);
 bypass('opening',mirror,[[8.2,1.95],[13.4,2.15],[16.7,2.10],[20.8,-2.12]]);
 rank('warm-up','short-pair',24.4,-mirror*2.05,0,variant===1?1:0);
 rank('warm-up-follow','short-pair',35.15,mirror*(variant===2?2.51:1.35),0,variant===2?5:4);
 rest('wide-approach',mirror,[[47.8,5.10,true],[51.1,2.91]]);

 const firstRich=mirror*choice;
 fork('seat-a',59,3.62,firstRich);
 rank('join-a','staggered-pair',65.06,-firstRich*2.56,0,variant===1?4:2);
 sweep('pocket-a',mirror,[[77.1,-2.75],[79.0,-1.40],[82.3,.26],[85.8,2.32]]);
 rest('wide-choice',mirror,[[89.65,5.22,true]]);
 rank('shallow-arc','diagonal-pair',96.55,-mirror*choice*1.60,mirror*choice*.38,variant===0?3:1);
 rest('meet-seat',-mirror*choice,[[109.25,2.14],[113.4,2.86]]);

 const secondRich=-firstRich;
 fork('seat-b',123,3.84,secondRich);
 rank('join-b','staggered-pair',129.24,-secondRich*2.61,0,variant===2?3:0);
 rest('platform-edge',mirror,[[143.1,5.21,true],[147.4,3.14]]);

 bin(160,-mirror*.72);
 bypass('offset-bin',-mirror,[[153.0,2.71],[155.75,2.69],[161.78,2.46],[165.31,-1.73]]);
 rank('offset-bin-follow','short-pair',168.94,mirror*2.08,0,variant===0?4:5);
 rest('long-platform',mirror,[[181.15,4.92,true]]);
 rank('return-sweep','diagonal-pair',187.0,mirror*2.82,-mirror*.37);
 rank('return-link','staggered-pair',199.3,-mirror*1.53,0,variant===1?4:5);

 bin(214.7,mirror*.36);
 bypass('late-bin',-mirror,[[208.4,2.1],[212.25,2.48],[216.65,2.58],[219.91,-1.89]]);
 rank('late-link','short-pair',223.0,mirror*1.81,0,variant===2?2:3);
 sweep('late-wide',-mirror*choice,[[236.6,4.84,true],[239.1,3.10],[242.3,2.51]]);
 rank('to-boost','staggered-pair',248.4,mirror*choice*.98,0,variant===2?5:4);
 rest('boost-approach',mirror*choice,[[259.2,3.48],[264.1,2.23]]);

 const ordinary=targets.sort((a,b)=>a.d-b.d).map((target,i)=>({
  ...target,id:'l2-'+(i+1),z:TUNING.startZ-target.d,type:'normal',motion:0,finale:false,
  pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
 }));
 const finale=classicFinale?levelTwoFinale(seed):segmentedFinale(seed,2,TUNING.startZ);
 const length=slice?SLICE_LENGTH:LEVEL.length;
 const full={id:'qingfeng-two-'+(variant+1),number:variant+1,seed,length:LEVEL.length,
  obstacles,targets:[...ordinary,...finale]};
 const result=classicFinale?full:rephrase(full,2,seed,[[73,90],[181,207],[234,260]],targets=>thirdLayoutIssues(targets).length===0);
 return slice?{...result,id:result.id+'-slice',length,obstacles:result.obstacles.filter(bin=>bin.d<length),
  targets:result.targets.filter(target=>target.d<length)}:result;
}

function levelTwoFinale(seed){
 const variant=LEVEL_TWO_SEEDS.indexOf(seed);
 const dir=variant===1?-1:1,shift=variant===2?.32:0;
 const random=rng(seed^0x1cef4de5);
 const laneStart=dir*(-2.78+shift);
 const laneEnd=dir*(-.06+shift);
 const rhythms=[
  [[0,2.42,5.27,8.16],[0,2.32,5.14,7.56,10.39],[0,2.24,4.77,7.05,9.61]],
  [[0,2.29,5.24,7.9],[0,2.53,4.92,7.76,10.42],[0,2.42,4.68,7.36,9.64]],
  [[0,2.68,5.01,8.09],[0,2.35,4.91,7.48,10.66],[0,2.30,4.84,7.11,9.50]],
 ][variant];
 const diagonalOffsets=rhythms[1];
 const sections=[
  {d:276.05,x:dir*(-3.10+shift),offsets:rhythms[0],slope:0,label:'double-straight'},
  {d:287.65,x:laneStart,offsets:diagonalOffsets,slope:(laneEnd-laneStart)/diagonalOffsets.at(-1),label:'double-diagonal'},
  {d:301.48,x:laneEnd+dir*.48,offsets:rhythms[2],slope:0,label:'double-dense'},
 ];
 const targets=[];
 for(const [group,{d:start,x,offsets,slope,label}] of sections.entries()){
  for(const [i,offset] of offsets.entries()){
   for(const row of [-1,1]){
    const lag=(i%3===1&&row===(variant===1?-1:1))?.35:0;
    const d=start+offset+lag,corridorX=x+(offset+lag)*slope;
    targets.push({
     id:'l2-f'+(targets.length+1),d,z:TUNING.startZ-d,x:corridorX+row*.76,
     corridorX,slope,row,rank:label+'-'+i,group,section:label,finale:true,hard:false,motion:0,type:'normal',
     pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
    });
   }
  }
 }
 return targets.sort((a,b)=>a.d-b.d);
}
