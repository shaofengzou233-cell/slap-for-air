import {secondChapterCourse} from './second-chapter.js?v=16.2.0';

export const LAST_STAGE=20;
export const LIFT=Object.freeze({halfX:1.49,halfZ:1.54,height:2.65,opening:1.74,minHold:.24,maxHold:1.62,openSeconds:.16,exitSearchSeconds:1.06,readyShare:.80,followDepth:17.3,routePace:1.34,crowdSpacing:.40,crowdStagger:.23,recruitLead:62,recruitTail:4,recruitExtra:4,recruitLimit:8,recruitInterval:.40,exitHopSeconds:.46,exitHopHeight:.52});
export const FREE_PALM=Object.freeze({seconds:4,scale:1.72,bloom:.18,release:.14});
const rows=[
 ['进梯反击','进梯藏身 · 出门自己换边',330,[107],[],[],[36,144],169,null,null],
 ['出口截击','出梯时看清横穿方向',338,[98,219],[],[61,178],[35],173,null,[97,218]],
 ['两拨追兵','回身的在前 · 还有人在追',343,[130,242],[],[202],[36,157],205,null,null],
 ['先拆队再反击','先借水洼甩开一部分',350,[139,258],[],[196],[37],112,null,null],
 ['站厅突围','绕过座椅 · 进梯后接下一批',362,[111,234],[],[155,285],[45,200],152,null,[110,233]],
 ['大手掌窗口','拾取大掌 · 把握四秒',348,[],[86,218],[63,244],[35,172],151,null,null],
 ['强化接反击','出梯后切向大掌或横穿目标',354,[115,235],[125,250],[70,194],[40],164,null,[114,234]],
 ['窄处积压宽处释放','穿过高架 · 在宽站厅反击',355,[185,264],[204],[77,229],[36],241,{start:104,up:18,deck:22,down:17,height:4.10},null],
 ['这一梯进不进','两部梯都可用 · 保留绕行机会',362,[101,216],[227],[146,286],[42],171,null,null],
 ['清风站大挑战','绕障 · 出梯反击 · 四秒连打',374,[120,254],[151,275],[87,204,317],[38,66],101,null,[119,253]],
];
const numerals=['十一','十二','十三','十四','十五','十六','十七','十八','十九','二十'];
const gates=[
 [8100,15900,19900],[8300,16200,20200],[8500,16300,20300],[8600,16500,20700],[9000,17300,21500],
 [9000,17300,21500],[9100,17500,21700],[9200,17700,21800],[9300,17800,22000],[9600,18000,22400],
];
export const THIRD_CHAPTER=Object.freeze(Object.fromEntries(rows.map(([title,hint,boost],i)=>[
 i+11,{name:'第'+numerals[i]+'关',title,hint,description:hint.replaceAll(' · ','，')+'。',boost,gates:gates[i],jump:true},
])));

// Distance windows allow an actual follower to attack once the lane is clear.
const attacks=[
 [[61,89],[154,205]],[[59,81],[142,194]],[[76,112],[172,220]],
 [[61,96],[177,229]],[[52,70],[169,186],[254,309]],[[56,72],[149,193],[274,318]],
 [[70,97],[145,181],[267,307]],[[67,91],[161,174],[281,326]],
 [[56,83],[145,167],[248,311]],[[73,95],[163,196],[282,323]],
];
const escapePads=[
 [[120,21,2.1]],[[112,26,-2.3],[237,29,2.7]],[[165,23,-2.7]],
 [[118,16,2.5],[225,24,-2.7]],[[125,20,2.45],[249,24,-2.55]],
 [[181,25,2.75]],[[133,22,-2.55],[272,27,2.75]],[[275,26,2.45]],
 [[113,22,2.45],[299,26,-2.65]],[[132,14,-2.55],[327,27,2.45]],
];
export function thirdChapterCourse(level,seed){
 const [, , ,lifts,palms,bags,carts,water,bridge,exitCross]=rows[level-11];
 const seats=level===15?[76,193]:level===20?[225]:level===18?[171]:[];
 return secondChapterCourse(level,seed,THIRD_CHAPTER[level],{lifts,palms,bags,carts,water,bridge,seats,exitCross,escapePads:escapePads[level-11],
  attackWindows:attacks[level-11].map(([from,to],i)=>({from,to,attack:level>=15&&i===1||level===20&&i===2?'kick':'pounce'}))});
}
