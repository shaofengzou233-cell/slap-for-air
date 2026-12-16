import {TRIAL_STAGES,trialCourse} from './trial-courses.js?v=21.0.0';
import {rephrase} from './course-rhythm.js?v=17.0.0';
import {THIRD_CHAPTER,thirdChapterCourse} from './third-chapter.js?v=17.0.0';
import {SECOND_CHAPTER,secondChapterCourse} from './second-chapter.js?v=17.0.0';
import {segmentedFinale} from './finale-patterns.js?v=17.0.0';
import {TUNING, LEVEL, rng} from './pace-config.js?v=17.0.0';
import {thirdCourse,thirdLayoutIssues,walkingPosition} from './third-course.js?v=17.0.0';
import {LEVEL_TWO_SEEDS, LEVEL_TWO_BOOST, STAR_THRESHOLDS} from './level-two.js?v=17.0.0';
import {TRANSFER_CHAPTER,transferCourse} from './transfer-chapter.js?v=21.0.0';
import {TRANSFER_FIRST_STAGE,firstStageGates} from './stage-config.js?v=21.0.0';

export const CHAPTER = Object.freeze({
  2:{name:'第二关', title:'站台追逐', description:'打完有人追，可以绕过水渍把人甩开。', hint:'一路连掌，绕开障碍', gates:STAR_THRESHOLDS},
  3:{name:'第三关', title:'迎面交汇', description:'赶上前面步行的队伍，再切到横穿人群前方。', hint:'朝队伍将要到的位置切入', gates:[5100,9700,12300], boost:LEVEL.finaleStart},
  4:{name:'第四关', title:'坡道接力', description:'上桥连掌，从坡顶选一侧下坡，两路在站台汇合。', hint:'坡顶看两侧 · 选一条跑到底', gates:[4100,7500,8500], boost:191},
  ...SECOND_CHAPTER,
  ...THIRD_CHAPTER,
  ...TRANSFER_CHAPTER,
  ...TRIAL_STAGES,
  5:{name:'第五关', title:'冲刺脱身', description:'踩上箭头加速，留意身后准备前扑的追赶者。', hint:'踩箭头加速 · 看准预备动作换边', gates:[4900,8800,9700], boost:208},
});

export const RAMP = Object.freeze({start:34,up:23,deck:32,down:23,height:5.45});
const smooth = t => t * t * (3 - 2 * t);
const clamp01 = t => Math.max(0, Math.min(1, t));

export function rampHeight(ramp, distance) {
  if (!ramp) return 0;
  const at = distance - ramp.start;
  return ramp.height * Math.min(smooth(clamp01(at / ramp.up)),
    smooth(clamp01((ramp.up + ramp.deck + ramp.down - at) / ramp.down)));
}

export function rampGrade(ramp, distance) {
  if (!ramp) return 0;
  return (rampHeight(ramp, distance + .02) - rampHeight(ramp, distance - .02)) / .04;
}

export function bridgeLimit(ramp,distance){
 if(!ramp)return TUNING.laneLimit;
 const span=(start,end)=>smooth(clamp01((distance-start)/(end-start)));
 const narrow=3.12, wide=4.67, full=TUNING.laneLimit;
 const deck=ramp.start+ramp.up,down=deck+ramp.deck,end=down+ramp.down;
 if(distance<ramp.start-10||distance>end+9)return full;
 if(distance<ramp.start)return full+(narrow-full)*span(ramp.start-10,ramp.start);
 if(distance<deck-4)return narrow;
 if(distance<deck+6)return narrow+(wide-narrow)*span(deck-4,deck+6);
 if(distance<down-6)return wide;
 if(distance<down+4)return wide+(narrow-wide)*span(down-6,down+4);
 if(distance<end)return narrow;
 return narrow+(full-narrow)*span(end,end+9);
}

export function dashSpeed(dashes,distance){
 const pad=dashes?.find(({from,to})=>distance>=from&&distance<to);
 if(!pad)return 0;
 const progress=Math.min(clamp01((distance-pad.from)/3.3),clamp01((pad.to-distance)/5.7));
 return (LEVEL_TWO_BOOST.maxSpeed-TUNING.speed)*smooth(progress);
}

export function crossing(target, elapsed) {
  if(target.walk.kind==='linear')return walkingPosition(target,elapsed);
  const {baseX = target.x, baseZ = target.z, walk} = target;
  const phase = elapsed * walk.rate + walk.phase;
  return {
    x:baseX + walk.x * Math.sin(phase),
    z:baseZ + walk.z * Math.cos(phase),
    heading:Math.atan2(walk.x * Math.cos(phase), -walk.z * Math.sin(phase) + .12),
  };
}

// Rates are based on the seeded full course; chapter.gates also supports old score callers.
const STAR_RATIOS=[
 [.48,.68,.79],[.53,.69,.80],[.52,.70,.80],[.55,.71,.81],[.56,.72,.81],
 [.57,.73,.82],[.58,.74,.82],[.59,.74,.83],[.60,.75,.83],[.61,.76,.83],
 [.62,.77,.84],[.63,.77,.84],[.64,.78,.85],[.65,.79,.84],[.65,.79,.85],
 [.66,.79,.85],[.66,.80,.86],[.67,.80,.86],[.68,.775,.815],
];
export function chapterStarGates(level,layout){
 if(level===1)return firstStageGates(layout.targets.length);
 if(level>=TRANSFER_FIRST_STAGE)return CHAPTER[level].ratios.map(ratio=>Math.ceil(layout.targets.length*ratio)*100);
 return STAR_RATIOS[level-2]?.map(part=>Math.round(layout.targets.length*part)*100)??CHAPTER[2].gates;
}

export function chapterResult(level,hits,gates=level===1?firstStageGates():CHAPTER[level].gates){
 const score=hits*100;
 const stars=gates.filter(gate=>score>=gate).length;
 return {score,stars,hits,next:stars===3?0:gates[stars]-score};
}

export function chapterBoost(level) {
  if(level>=TRANSFER_FIRST_STAGE)return {...LEVEL_TWO_BOOST,maxSpeed:TUNING.speed,start:Infinity};
  return level === 1 ? TUNING.boost : level === 2 ? LEVEL_TWO_BOOST : {...LEVEL_TWO_BOOST, start:CHAPTER[level].boost};
}

// Each row is a distance along the platform and the center of a short double.
const SKYBRIDGE_ROWS = {
 opening:[[5.45,0,1],[9,.35],[13,.72],[17.4,2.15],[21,2.45],[25,2.6],[29,2.4],[33,2.12]],
 climb:[[35.8,2.16,1],[39.4,2.09],[44.4,-2.14],[48.3,-1.98,1],[52.1,2.2],[55.4,2.12]],
 crest:[[57,2.18],[60,2.36],[63,2.64],[66,2.77],[69,2.71],[73,2.53],[77,2.33],[80,2.13]],
 lower:[[114,1.13],[118,.65],[122,-.3],[126,-1.2],[130,-2.34],[134,-2.75],
  [139,-3.02,1],[143,-2.7],[147,-2.08],[151,-1.1],[155,.65],[159,2.27],
  [163,2.8],[168,3.1,1],[173,2.55],[177,2.4],[181,2.18],[185,2.02]],
};
const DESCENT_PATTERNS = [
 {easy:[84,88,93,98,103,108], dense:[89,92,95,98,101,104,108,111]},
 {easy:[85,89,94,99,104,108], dense:[88,92,95,98,102,105,109,111.6]},
 {easy:[84.5,89,93,98,103,107], dense:[90,93,96,99,102,105,108.5,111.5]},
];

function skybridgeCourse(seed,variant) {
 const random=rng(seed ^ 0xd4b63ac1);
 const sign=random()<.5?-1:1;
 const denseSide=random()<.5?-1:1;
 const pattern=DESCENT_PATTERNS[Math.floor(random()*DESCENT_PATTERNS.length)];
 const targets=[];
 const climbMirror=random()<.5?-1:1;
 const climbShift=(random()-.5)*.7;
 function row(section,d,lane,count=2,branch){
  const depth=d+(random()-.5)*(section==='climb'?1.1:.24)+(section==='climb'?climbShift:0);
  const center=lane+(random()-.5)*(section==='climb'?.33:.12);
  for(const side of count===1?[0]:[-1,1]){
   const at=depth+(side===1?random()*(section==='climb'?.34:.14):0);
   targets.push({
    section,branch,d:at,z:TUNING.startZ-at,x:center+side*.74,corridorX:center,
    ...(count===2?{rank:section+'-'+d,row:side}:{}),
    type:'normal',motion:0,pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
   });
  }
 }
 for(const section of ['opening','climb','crest']){
  for(const [d,x,count] of SKYBRIDGE_ROWS[section])row(section,d,x*sign*(section==='climb'?climbMirror:1),count);
 }
 for(const [branch,side] of [['easy',-denseSide],['dense',denseSide]]){
  pattern[branch].forEach((d,index)=>{
   const lane=branch==='easy'?2.11:2.13+.13*Math.sin(index*1.8);
   row('descent-'+branch,d,lane*side,branch==='dense'&&(index===0||index===pattern.dense.length-1)?1:2,branch);
  });
 }
 for(const [d,x,count] of SKYBRIDGE_ROWS.lower)row('merge',d,x*sign,count);
 const boost=CHAPTER[4].boost;
 const finale=segmentedFinale(seed,4,TUNING.startZ).map(target=>{
  const d=target.d+boost-LEVEL.finaleStart;
  return {...target,d,z:TUNING.startZ-d};
 });
 const ordinary=targets.sort((a,b)=>a.d-b.d).map((target,index)=>({...target,id:'l4-'+(index+1)}));
 return {id:'qingfeng-slope-relay',seed,number:variant+1,length:finale.at(-1).d+4,
  targets:[...ordinary,...finale],obstacles:[],ramp:RAMP,dashes:[],
 };
}

const validLayout=targets=>thirdLayoutIssues(targets).length===0;

export function chapterCourse(level, seed, fragment=null) {
  if(TRIAL_STAGES[level])return trialCourse(level,seed);
  if(level>=TRANSFER_FIRST_STAGE)return transferCourse(level,seed,fragment);
  if(level>=11)return thirdChapterCourse(level,seed);
  if(level>=6)return secondChapterCourse(level,seed);
  const variant = Math.max(0, LEVEL_TWO_SEEDS.indexOf(seed));
  if(level===3){
    const finale=segmentedFinale(seed,3,TUNING.startZ);
    return rephrase(thirdCourse(seed,variant,finale),3,seed,[[56,83],[111,134],[168,215],[232,256]],validLayout);
  }
  if(level===4)return rephrase(skybridgeCourse(seed,variant),4,seed,[[130,184]],validLayout);
  const random=rng(seed ^ Math.imul(level,1061));
  const jitter=span=>(random()-.5)*span;
  const pick=list=>list[Math.floor(random()*list.length)];
  const side=()=>pick([-1,1]);
  const targets=[];
  const add=(section,d,x,extra={})=>targets.push({section,d,x,...extra});
  const openingSide=side();
  for(const [i,x] of [0,.52,1.22,-.56].entries())add('opening',5.45+i*3.9,x*openingSide);
  const windows=[['first-dash',19,3.1],['dash-chain',35,2.6],['dash-exit',49,3],['follow',62,3.4],
     ['first-lunge',76,3.45],['escape-lane',90,3.45],['puddle',104,2.25],['clear-puddle',118,3.7],
     ['second-dash-lead',132,2.2],['second-dash',146,3.35],['dash-lunge',160,3.35],
     ['release',174,3.5],['return',188,3.75]];
  const waterX=side()*3.15,waterDistance=109;
  for(const [section,start,width] of windows){
   const boundary=targets.length;
   let valid=false;
   for(let attempt=0;attempt<38&&!valid;attempt++){
    targets.length=boundary;
    const mood=pick(['cross','scatter','staggered','forward']);
    const avoidPuddle=section==='puddle';
    const center=avoidPuddle?-Math.sign(waterX)*1.72:side()*(.78+random()*(width-.62));
    const rankSpacing=2.65+random()*1.05;
    const d=start+jitter(.68);
    const order=pick(['parallel','diagonal','loose']);
    for(const [rank,offset] of [0,rankSpacing].entries()){
     const depth=d+offset;
     const lane=center*.76+(rank&&order==='diagonal'?side()*(.42+random()*.60):jitter(.28));
     for(const row of [-1,1]){
      const loose=order==='loose'&&row===1;
      const x=lane+row*(loose?1.08+random()*.42:.70+random()*.10);
      const edge=TUNING.laneLimit-.32;
      add(section,depth+(row===1?(loose?.64+random()*.49:random()*.24):0),Math.max(-edge,Math.min(edge,x)),{
       corridorX:loose?undefined:lane,rank:loose?undefined:section+'-'+rank,row,
      });
     }
    }
    const depth=d+6.35+jitter(.52);
    const direction=side();
    const arrival=at=>at/TUNING.speed-(at>146?.92:at>23?.51:0);
    const traveler=(at,sign,compact=false)=>{
     const span=Math.min(width+(compact?-.28:.55),compact?2.64:3.60);
     const velocity=2.10+random()*.78;
     const duration=2*span/velocity;
     const startAt=arrival(at)-duration*(.43+random()*.23);
     add(section,at,-sign*span,{walk:{kind:'linear',dx:sign*2*span,dz:0,start:startAt,end:startAt+duration}});
    };
    if(mood==='cross'&&!avoidPuddle)traveler(depth,direction);
    else if(mood==='forward'&&!avoidPuddle){
     const duration=2.65+random()*.73;
     const startAt=Math.max(0,arrival(depth)-1.7);
     add(section,depth,center*.61,{walk:{kind:'linear',dx:0,dz:-2.9,start:startAt,end:startAt+duration}});
    }else add(section,depth,center*.68+jitter(.86));
    const late=d+9.64+jitter(.48);
    if(mood==='cross'&&!avoidPuddle&&random()<.42)traveler(late,-direction,true);
    else add(section,late,avoidPuddle?-Math.sign(waterX)*1.1:side()*(width*.55+random()*.56));
    valid=thirdLayoutIssues(targets).length===0;
   }
   if(!valid)throw new Error('Invalid '+section+' for seed '+seed);
  }
  add('before-finale',202,.2);
  const boost=CHAPTER[level].boost;
  const finale=segmentedFinale(seed,level,TUNING.startZ).map(target=>{
   const d=target.d+boost-LEVEL.finaleStart;
   return {...target,d,z:TUNING.startZ-d};
  });
  const ordinary=targets.sort((a,b)=>a.d-b.d).map((target,index)=>({
   ...target,id:'l'+level+'-'+(index+1),z:TUNING.startZ-target.d,type:'normal',motion:0,
   pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
  }));
  const waves=[{key:'first-follow',from:60,to:75,max:1,cap:1},
     {key:'first-lunge',from:76,to:86,max:1,cap:2,lunge:[86,103]},
     {key:'second-lunge',from:128,to:145,max:1,cap:3,lunge:[148,179]}];
  const dashes=[{from:19.5,to:54.5,x:0,width:2.15},{from:140.5,to:176.5,x:side()*2.72,width:1.48}];
  const result={id:'qingfeng-dash',seed,number:variant+1,
   length:finale.at(-1).d+4,targets:[...ordinary,...finale],obstacles:[],ramp:null,dashes,
   pursuit:{waterX,waterDistance,stopDistance:boost-8,waves,bridge:null},
  };
  return rephrase(result,5,seed,[[62,74],[89,104],[156,188]],validLayout,d=>d/TUNING.speed-(d>146?.92:d>23?.51:0));
}

export function stageHint(level, distance) {
  if (level === 3 && distance > 23 && distance < 40) return '队伍在横穿 · 看准前进方向';
  if (level === 3 && distance > 71 && distance < 111) return '留意不同走向 · 给下一簇留出换边时间';
  if(level===4&&distance>19&&distance<35)return '前方上坡 · 顺着双排走';
  if(level===4&&distance>=69&&distance<86)return '下坡有两路 · 选一侧';
  if(level===5&&((distance>11&&distance<21)||(distance>126&&distance<141)))return '踩亮色箭头 · 短距离冲刺';
  return '';
}
