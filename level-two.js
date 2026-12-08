import {TUNING,LEVEL,rng} from './pace-config.js?v=13.1.0';
import {binObstacle} from './obstacles.js?v=13.1.0';

export const LEVEL_TWO_SEEDS = Object.freeze([17,209,8676]);
export const LEVEL_TWO_RECORD = 'air-level-two-best-v1';
export const POINTS_PER_HIT = 100;
// One-side and late-chase touch runs scored 3600 and 6300. Planned routes scored 7800.
export const STAR_THRESHOLDS = Object.freeze([4000,4800,6500]);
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
 const bin=(d,x)=>obstacles.push(binObstacle('bin-'+(obstacles.length+1),x,d,TUNING.startZ));
 const rest=(section,side,points)=>group(section,'straight',side,points);
 const sweep=(section,side,points)=>group(section,'sweep',side,points);
 const link=(section,side,points)=>group(section,'link',side,points);
 const bypass=(section,side,points)=>group(section,'bypass',side,points);

 // Three on one side of the barrel, then a cross immediately behind it.
 bin(14,0);
 bypass('opening',mirror,[[8.2,1.95],[13.4,2.15],[16.7,2.10],[21.3,-2.12]]);
 rest('settle-in',-mirror,[[26.0,1.91],[30.4,2.07]]);
 sweep('first-sweep',mirror,[[38.6,-3.6],[41.3,-2.49],[44.1,-1.38],[47.15,-.16],[50.0,1.17]]);
 rest('outer-plank',mirror,[[55.7,5.21,true],[60.1,4.43]]);

 // Enter the first pocket on its inner edge to leave room to line up the second.
 link('first-link',mirror,[[66,3.35],[68.30,2.69],[70.60,1.89],
  [74.8,-.80],[77.17,-1.64],[80.39,-1.98]]);
 rest('platform-rest',-mirror,[[87.6,1.92],[93.8,1.76]]);
 sweep('shallow-arc',mirror*choice,[[101.1,.48],[103.7,1.78],[106.4,2.95],[110.0,3.41],[113.7,3.12]]);
 link('side-pockets',mirror*choice,[[123.4,4.85,true],[126.2,4.37],[128.88,3.52],
  [133.9,.81],[136.1,.21],[139.2,-.56]]);

 // A second bypass has the barrel offset and the follow-up angled toward the aisle.
 bin(160,-mirror*.72);
 bypass('offset-bin',-mirror,[[152.9,2.94],[156.1,2.80],[162.62,2.61],[167.5,-1.59]]);
 rest('long-platform',mirror,[[174.6,1.80],[180.8,4.95,true]]);
 sweep('return-sweep',mirror,[[189.1,3.8],[192.4,2.61],[196.5,1.23],[200.2,.18],[203.2,-.96]]);
 link('late-link',-mirror*choice,[[211.5,2.1],[214.5,3.16],[217.82,3.58],
  [222.85,1.89],[225.3,1.40],[228.6,.82]]);
 rest('to-boost',mirror*choice,[[238.24,1.02],[243.0,2.61],[250.6,5.15,true],[256.4,3.09],[263.6,2.27]]);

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
