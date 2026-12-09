import {SECOND_CHAPTER,secondChapterCourse} from './second-chapter.js?v=15.1.0';
import {segmentedFinale} from './finale-patterns.js?v=15.1.0';
import {TUNING, LEVEL, rng} from './pace-config.js?v=15.1.0';
import {thirdCourse,thirdLayoutIssues,walkingPosition} from './third-course.js?v=15.1.0';
import {LEVEL_TWO_SEEDS, LEVEL_TWO_BOOST, STAR_THRESHOLDS, levelTwoResult} from './level-two.js?v=15.1.0';

export const CHAPTER = Object.freeze({
  2:{name:'第二关', title:'站台追逐', description:'打完有人追，可以绕过水渍把人甩开。', hint:'一路连掌，绕开障碍', gates:STAR_THRESHOLDS},
  3:{name:'第三关', title:'迎面交汇', description:'赶上前面步行的队伍，再切到横穿人群前方。', hint:'朝队伍将要到的位置切入', gates:[5100,9700,12300], boost:LEVEL.finaleStart},
  4:{name:'第四关', title:'高架廊桥', description:'从上行通道登桥，穿过桥面，从另一端下到站台。', hint:'对准入口 · 上桥后走到另一端', gates:[4500,9300,10000], boost:191},
  ...SECOND_CHAPTER,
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

export function chapterResult(level, hits) {
  if (level === 2) return levelTwoResult(hits);
  const score = hits * 100;
  const gates = CHAPTER[level].gates;
  const stars = gates.filter(gate => score >= gate).length;
  return {score, stars, hits, next: stars === 3 ? 0 : gates[stars] - score};
}

export function chapterBoost(level) {
  return level === 1 ? TUNING.boost : level === 2 ? LEVEL_TWO_BOOST : {...LEVEL_TWO_BOOST, start:CHAPTER[level].boost};
}

export function chapterCourse(level, seed) {
  if(level>=6)return secondChapterCourse(level,seed);
  const variant = Math.max(0, LEVEL_TWO_SEEDS.indexOf(seed));
  if(level===3){
    const finale=segmentedFinale(seed,3,TUNING.startZ);
    return thirdCourse(seed,variant,finale);
  }
  const random=rng(seed ^ Math.imul(level,1061));
  const jitter=span=>(random()-.5)*span;
  const pick=list=>list[Math.floor(random()*list.length)];
  const side=()=>pick([-1,1]);
  const bridge=level===4?RAMP:null;
  const targets=[];
  const add=(section,d,x,extra={})=>targets.push({section,d,x,...extra});
  const openingSide=side();
  for(const [i,x] of [0,.52,1.22,-.56].entries())add('opening',5.45+i*3.9,x*openingSide);
  const windows=bridge
   ?[['station',22,4.2],['funnel',34,1.65],['climb',46,1.24],['bridge-entry',58,1.7],
     ['bridge-main',70,3.38],['bridge-exit',82,2.3],['descend',94,1.30],['lower-exit',106,1.4],
     ['platform',118,3.5],['near-water',130,2.1],['return',143,3.8],['release',157,3.75],['approach',174,3.7]]
   :[['first-dash',19,3.1],['dash-chain',35,2.6],['dash-exit',49,3],['follow',62,3.4],
     ['first-lunge',76,3.45],['escape-lane',90,3.45],['puddle',104,2.25],['clear-puddle',118,3.7],
     ['second-dash-lead',132,2.2],['second-dash',146,3.35],['dash-lunge',160,3.35],
     ['release',174,3.5],['return',188,3.75]];
  const waterX=side()*3.15,waterDistance=bridge?135:109;
  for(const [index,[section,start,width]] of windows.entries()){
   const boundary=targets.length;
   let valid=false;
   for(let attempt=0;attempt<38&&!valid;attempt++){
    targets.length=boundary;
    const mood=pick(['cross','scatter','staggered','forward']);
    const avoidPuddle=section==='near-water'||section==='puddle';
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
      const edge=bridgeLimit(bridge,depth)-.32;
      add(section,depth+(row===1?(loose?.64+random()*.49:random()*.24):0),Math.max(-edge,Math.min(edge,x)),{
       corridorX:loose?undefined:lane,rank:loose?undefined:section+'-'+rank,row,
      });
     }
    }
    const depth=d+6.35+jitter(.52);
    const direction=side();
    const arrival=at=>at/TUNING.speed-(bridge?0:at>146?.92:at>23?.51:0);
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
    if(index<12||!bridge){
     const late=d+9.64+jitter(.48);
     if(mood==='cross'&&!avoidPuddle&&random()<.42)traveler(late,-direction,true);
     else add(section,late,avoidPuddle?-Math.sign(waterX)*1.1:side()*(width*.55+random()*.56));
    }
    valid=thirdLayoutIssues(targets).length===0;
   }
   if(!valid)throw new Error('Invalid '+section+' for seed '+seed);
  }
  add('before-finale',bridge?185:202,.2);
  const boost=CHAPTER[level].boost;
  const finale=segmentedFinale(seed,level,TUNING.startZ).map(target=>{
   const d=target.d+boost-LEVEL.finaleStart;
   return {...target,d,z:TUNING.startZ-d};
  });
  const ordinary=targets.sort((a,b)=>a.d-b.d).map((target,index)=>({
   ...target,id:'l'+level+'-'+(index+1),z:TUNING.startZ-target.d,type:'normal',motion:0,
   pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
  }));
  const waves=bridge
   ?[{key:'bridge',from:62,to:85,max:1,cap:1},{key:'lower',from:117,to:133,max:2,cap:2}]
   :[{key:'first-follow',from:60,to:75,max:1,cap:1},
     {key:'first-lunge',from:76,to:86,max:1,cap:2,lunge:[86,103]},
     {key:'second-lunge',from:128,to:145,max:1,cap:3,lunge:[148,179]}];
  const dashes=bridge?[]:[{from:19.5,to:54.5,x:0,width:2.15},{from:140.5,to:176.5,x:side()*2.72,width:1.48}];
  return {id:bridge?'qingfeng-skybridge':'qingfeng-dash',seed,number:variant+1,
   length:finale.at(-1).d+4,targets:[...ordinary,...finale],obstacles:[],ramp:bridge,dashes,
   pursuit:{waterX,waterDistance,stopDistance:boost-8,waves,bridge},
  };
}

export function stageHint(level, distance) {
  if (level === 3 && distance > 23 && distance < 40) return '队伍在横穿 · 看准前进方向';
  if (level === 3 && distance > 71 && distance < 111) return '留意不同走向 · 给下一簇留出换边时间';
  if(level===4&&distance>19&&distance<34)return '前方上行通道 · 对准入口';
  if(level===4&&distance>=57&&distance<86)return '廊桥 · 从另一端下到站台';
  if(level===5&&((distance>11&&distance<21)||(distance>126&&distance<141)))return '踩亮色箭头 · 短距离冲刺';
  return '';
}
