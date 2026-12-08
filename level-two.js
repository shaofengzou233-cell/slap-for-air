import {TUNING,LEVEL,rng} from './pace-config.js?v=13.2.0';
import {binObstacle,seatIsland} from './obstacles.js?v=13.2.0';

export const LEVEL_TWO_SEEDS = Object.freeze([17,209,8676]);
export const LEVEL_TWO_RECORD = 'air-level-two-seat-forks-v2';
export const POINTS_PER_HIT = 100;
// Real touch runs scored 4200 on one side, 6400 on a late chase, and 7600–7900 with either planned route.
export const STAR_THRESHOLDS = Object.freeze([4500,5900,7000]);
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

export function levelTwoCourse(seed=17,slice=false) {
 const variant=LEVEL_TWO_SEEDS.indexOf(seed);
 if(variant<0)return levelTwoCourse(LEVEL_TWO_SEEDS[0],slice);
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
 function fork(id,d,halfLength,crowdedSide,crowded,easy){
  obstacles.push(seatIsland(id,d,TUNING.startZ,halfLength));
  for(const [side,points] of [[crowdedSide,crowded],[-crowdedSide,easy]]){
   const start=targets.length;
   group(id,'fork',side,points);
   for(const target of targets.slice(start))target.branch=side;
  }
 }

 bin(14,0);
 bypass('opening',mirror,[[8.2,1.95],[13.4,2.15],[16.7,2.10],[20.8,-2.12]]);
 rest('settle-in',-mirror,[[26.0,1.91],[30.4,2.07]]);
 sweep('first-sweep',mirror,[[37.2,-3.45],[40.0,-2.37],[42.9,-1.17],[45.45,.28]]);

 const firstRich=mirror*choice;
 fork('seat-a',59,11,firstRich,
  [[51.3,2.73],[54.1,3.45],[57.0,4.70],[60.0,5.12,true],[63.25,3.77],[66.55,3.35]],
  [[51.6,2.43],[55.9,2.57],[61.0,2.29],[65.55,2.55]]);
 rest('join-a',-firstRich,[[71.9,3.12],[75.15,2.83],[79.0,2.62]]);
 rest('platform-rest',-mirror,[[86.1,1.91],[91.6,1.77]]);
 sweep('shallow-arc',mirror*choice,[[98.25,.66],[101.15,1.81],[104.2,3.04],[108.2,3.34]]);

 const secondRich=-firstRich;
 fork('seat-b',123,11.4,secondRich,
  [[115.2,2.71],[118.1,3.90],[120.9,5.22,true],[123.78,4.23],[126.68,3.03],[130.75,2.75]],
  [[115.7,2.48],[120.05,2.37],[124.45,2.51],[130.14,2.60]]);
 rest('join-b',-secondRich,[[136.22,3.18],[139.13,2.75],[145.93,1.81]]);

 bin(160,-mirror*.72);
 bypass('offset-bin',-mirror,[[152.9,2.94],[156.1,2.80],[162.62,2.61],[166.05,-1.59]]);
 rest('long-platform',mirror,[[173.6,1.80],[179.8,4.95,true]]);
 sweep('return-sweep',mirror,[[188.2,3.8],[191.7,2.61],[195.3,1.23],[199.4,.18],[202.3,-.96]]);

 bin(214.7,mirror*.36);
 bypass('late-bin',-mirror,[[207.4,2.1],[211.3,2.48],[216.9,2.58],[220.28,-1.89]]);
 rest('late-link',mirror,[[225.2,1.88],[228.8,1.42],[233.85,.88]]);
 rest('to-boost',mirror*choice,[[240.24,1.02],[245.0,2.61],[251.4,5.15,true],[257.1,3.09],[263.6,2.27]]);

 const ordinary=targets.sort((a,b)=>a.d-b.d).map((target,i)=>({
  ...target,id:'l2-'+(i+1),z:TUNING.startZ-target.d,type:'normal',motion:0,finale:false,
  pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
 }));
 const finale=levelTwoFinale(seed);
 const length=slice?SLICE_LENGTH:LEVEL.length;
 return {id:'qingfeng-two-'+(variant+1)+(slice?'-slice':''),number:variant+1,seed,length,
  obstacles:obstacles.filter(bin=>bin.d<length),targets:slice?ordinary.filter(target=>target.d<length):[...ordinary,...finale]};
}

function levelTwoFinale(seed){
 const variant=LEVEL_TWO_SEEDS.indexOf(seed);
 const dir=variant===1?-1:1,shift=variant===2?.32:0;
 const random=rng(seed^0x1cef4de5);
 const laneStart=dir*(-2.78+shift);
 const laneEnd=dir*(.55+shift);
 const diagonalOffsets=[0,4.31,8.58,12.81];
 const sections=[
  {d:276.6,x:dir*(-3.62+shift),offsets:[0,3.78,7.7],slope:0,label:'double-straight'},
  {d:290.78,x:laneStart,offsets:diagonalOffsets,slope:(laneEnd-laneStart)/diagonalOffsets.at(-1),label:'double-diagonal'},
  {d:309.3,x:laneEnd+dir*.75,offsets:[0,2.49,4.95,7.36,9.83],slope:0,label:'double-dense'},
 ];
 const targets=[];
 for(const [group,{d:start,x,offsets,slope,label}] of sections.entries()){
  for(const offset of offsets){
   const d=start+offset,corridorX=x+offset*slope;
   for(const row of [-1,1]){
    targets.push({
     id:'l2-f'+(targets.length+1),d,z:TUNING.startZ-d,x:corridorX+row*.76,
     corridorX,slope,row,group,section:label,finale:true,hard:false,motion:0,type:'normal',
     pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
    });
   }
  }
 }
 return targets;
}
