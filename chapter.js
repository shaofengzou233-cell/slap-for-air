import {TUNING, LEVEL, rng} from './pace-config.js?v=13.10.0';
import {seatIsland} from './obstacles.js?v=13.10.0';
import {LEVEL_TWO_SEEDS, LEVEL_TWO_BOOST, STAR_THRESHOLDS, levelTwoCourse, levelTwoResult} from './level-two.js?v=13.10.0';

export const CHAPTER = Object.freeze({
  2:{name:'第二关', title:'站台追逐', description:'打完有人追，可以绕过水渍把人甩开。', hint:'一路连掌，绕开障碍', gates:STAR_THRESHOLDS},
  3:{name:'第三关', title:'迎面交汇', description:'留意慢慢横穿的人，向他们将到的位置切入。', hint:'看准移动路线，提前走位', gates:[3500,5700,7200], boost:190},
  4:{name:'第四关', title:'坡道接力', description:'顺着缓坡上行，出坡前选好下一掌的位置。', hint:'坡道可直接跑过，提前选出坡方向', gates:[4100,6700,8200], boost:191},
  5:{name:'第五关', title:'连续机会', description:'绕椅、接移动小群，再接一轮双排。', hint:'边缘目标可以放过，留出下一次走位', gates:[4300,6500,7900], boost:208},
});

export const RAMP = Object.freeze({ start:29, up:10.8, deck:16.2, down:10.8, height:1.02 });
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

export function crossing(target, elapsed) {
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

const rhythms = [
  [.72,1.28,.94,1.18,.88],
  [1.26,.76,1.06,.80,1.12],
  [.87,1.24,.78,1.15,.96],
];

function beatOffsets(count, spacing, rhythm) {
  const steps = Array.from({length:count-1}, (_,i) => rhythm[i % rhythm.length]);
  const weight = steps.reduce((sum,step) => sum+step,0);
  const unit = weight ? (count-1)*spacing/weight : 0;
  const offsets = [0];
  for (const step of steps) offsets.push(offsets.at(-1)+step*unit);
  return offsets;
}

export function chapterCourse(level, seed) {
  const variant = Math.max(0, LEVEL_TWO_SEEDS.indexOf(seed));
  const side = variant === 1 ? -1 : 1;
  const random = rng(seed ^ (level * 1061));
  const offset = span => (random() - .5) * span;
  const targets = [];
  const obstacles = [];
  const add = (d, x, options) => targets.push({d:d + offset(.14), x:x * side, ...options});
  // Changing gaps should not move a section's start or consume its approach to the next one.
  const beats = (count, spacing, start) => beatOffsets(count,spacing,rhythms[(variant+level+Math.round(start))%rhythms.length]);
  const line = (section, d, xs, spacing = 3.25) => {
    for (const [i, at] of beats(xs.length,spacing,d).entries()) add(d+at,xs[i],{section});
  };
  const pair = (section, d, x, slope, count, timing = 2.6) => {
    const angle = slope / timing;
    for (const [i, at] of beats(count,timing,d).entries()) {
      for (const row of [-1,1]) {
        const depth = at + (i % 2 && row === 1 ? .30 : 0);
        const center = x + depth * angle;
        add(d+depth,center + row * .76,{
          section,row:row * side,corridorX:center * side,rank:section + '-' + i,slope:angle * side,
        });
      }
    }
  };
  const moving = (section, d, xs, spacing, width) => {
    for (const [i, at] of beats(xs.length,spacing,d).entries()) add(d+at,xs[i],{
      section,walk:{
        x:side * (i % 3 === 1 ? -.83 : 1) * width,z:.34 + random() * .16,
        phase:i * .74 + variant * .67 + offset(.32),rate:.78 + random() * .22,
      },
    });
  };
  const fork = (section, d, rich, reverse) => {
    const id = 'seat-' + section;
    obstacles.push(seatIsland(id, d, TUNING.startZ, 3.25));
    for (const [i, x] of [2.40,2.72,3.00].entries()) {
      add(d - .7 + i * 1.66, rich * x, {section:id, branch:rich * side});
    }
    add(d + .28, -rich * 2.45, {section:id, branch:-rich * side});
    pair('join-' + section, d + 7.0, reverse ? -rich * 2.12 : rich * 2.12, .12 * rich, 3);
  };

  line('opening', 5.5, [0,.6,1.2,-.45], 4.3);
  if (level === 3) {
    moving('first-crossing', 27, [-2.35,-1.5,.15,1.85,2.30], 4.7, .95);
    pair('crossing-reset', 53, 1.05, -.24, 3);
    moving('opposing-crossings', 69, [2.52,1.6,-.65,-2.1,-1.65,.4,2.35,1.45], 3.8, 1.14);
    pair('moving-join', 103, -1.8, .37, 4);
    moving('convergence', 119, [-3.2,-2.4,-1.2,.4,1.2,2.46,2.2,.65,-1.25], 4.05, 1.24);
    pair('last-crossing', 159, -2.15, .55, 4);
    line('before-finale', 177, [.85,-.75,-1.72], 3.5);
  } else if (level === 4) {
    line('ramp-entry', 23.2, [.3,-.35,0,-.7], 3.6);
    pair('ramp-deck', 37.0, .28, .24, 5, 3.15);
    line('ramp-exit', 52.4, [.56,.92,1.80,2.74], 3.22);
    add(65.0, -2.7, {section:'exit-choice'});
    line('exit-choice', 65.28, [2.40,2.92,3.0], 2.78);
    pair('exit-merge', 76.6, -1.85, .39, 4);
    line('return-platform', 91.0, [-2.6,-1.4,0,2.18,2.96,-.89,-2.5], 3.52);
    pair('railside', 120, -1.82, .31, 4);
    line('before-final-turn', 140, [2.4,1.85,.6,-1.3,-2.4,-.9], 3.65);
    pair('final-turn', 165, -1.6, .28, 4);
    line('before-finale', 182, [0,-1.53], 4.1);
  } else {
    fork('a', 28.7, 1, false);
    moving('after-seats', 50, [2.55,1.62,-.41,-1.86,-2.2,-.12,1.85], 3.8, 1.05);
    pair('diagonal-route', 82, -.95, .49, 4);
    add(96.1, 4.81, {section:'wide-choice', hard:true});
    line('easy-breath', 100, [2.2,.35,-1.1], 4.7);
    fork('b', 124.3, -1, true);
    moving('crossed-bypass', 146, [1.9,2.9,1.1,-.48,-1.4,-2.75,-1.45], 3.55, 1.2);
    pair('continuous-turn', 177, -2.46, .55, 5, 2.59);
    line('before-finale', 196.0, [1.4,.25,-1.45], 3.4);
  }

  const boost = CHAPTER[level].boost;
  const finale = levelTwoCourse(seed).targets.filter(target => target.finale).map(target => {
    const d = target.d + boost - LEVEL.finaleStart;
    return {...target, id:'l'+level+'-'+target.id, d, z:TUNING.startZ-d};
  });
  const ordinary = targets.sort((a,b) => a.d-b.d).map((target, index) => ({
    ...target, id:'l'+level+'-'+(index+1), z:TUNING.startZ-target.d, motion:0,
    type:'normal', pose:Math.floor(random()*3), phase:random()*TUNING.smoke.cycle, fall:Math.floor(random()*3),
  }));
  return {
    id:'qingfeng-'+level+'-'+(variant+1), seed, number:variant+1,
    length:finale.at(-1).d+4, targets:[...ordinary, ...finale], obstacles,
    ramp:level === 4 ? RAMP : null,
  };
}

export function stageHint(level, distance) {
  if (level === 3 && distance > 17 && distance < 47) return '前方慢慢横穿 · 看他们下一步往哪走';
  if (level === 4 && distance > 17 && distance < 47) return '前方缓坡 · 继续左右走位';
  if (level === 4 && distance >= 47 && distance < 65) return '出坡前选一侧 · 两边都有目标';
  if (level === 5 && distance > 88 && distance < 116) return '边缘一掌，还是保住下一段？';
  return '';
}
