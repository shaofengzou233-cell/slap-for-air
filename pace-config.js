// First-level tuning: one course, one speed, two development-only attack variants.
// All distances are metres; all animation times are seconds.
const freeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o);};
export const TUNING=freeze({
 version:'4.0-level-one',speed:5.4,startZ:4,laneLimit:3.15,lateralSpeed:7.8,keyboardSpeed:6.6,touchTravel:9.8,
 introSeconds:2.6,endingSeconds:5.4,previewDistance:27,retainBehind:15,
 quick:{prepare:.025,impact:.085,duration:.25,hold:.024},
 heavy:{prepare:.105,impact:.165,duration:.35,hold:.052},
 combat:{reach:1.75,width:1.12,minDepth:-.4,recoil:.09,takeoff:.105,restoreDelay:.12},
 leverage:{distance:1.65,approachGain:1.35,window:.85,forward:.65,maxDepth:8.1,minDepth:2.4,align:.8,validSeconds:1.35,cooldownDistance:2.2},
 camera:{height:8.3,back:11.5,lookAhead:7.2,lookHeight:.5,portraitFov:70,landscapeFov:52,lateralFollow:.35},
 limits:{sources:7,people:38,smoke:48},
});
const spec=[
 [0,3.1,'normal','bench',2],[0,7.6,'normal','queue',2],[0,12.1,'normal','chat',2],[.65,16.9,'normal','queue',1],
 [-2.4,23.3,'heavy','bench',2],[-2.4,28.2,'normal','bench',1],[0,34,'normal','chat',2],[2.4,40,'heavy','queue',2],
 [2.4,45,'normal','queue',1],[.2,50.5,'normal','chat',2],[-2.4,56.5,'normal','bench',2],[-2.4,61.2,'normal','bench',1],
 [0,67.4,'heavy','chat',2],[-2.45,76.8,'normal','bench',3,'choice'],[2.45,76.8,'normal','queue',3,'choice'],
 [0,84.7,'normal','chat',2],[0,89.3,'normal','chat',1],[2.4,95.2,'normal','queue',2],[2.4,100,'normal','queue',1],
 [0,105.8,'heavy','chat',2],[-2.4,112,'normal','bench',2],[-2.4,116.8,'normal','bench',1],[0,122.5,'normal','chat',2],
 [2.4,128.4,'heavy','queue',2],[2.4,133.3,'normal','queue',1],[0,139,'normal','chat',2],[-2.4,144.8,'normal','bench',2],
 [0,151,'normal','chat',2],[2.4,157.2,'heavy','queue',3,'final']
];
export const LEVEL=freeze({id:'qingfeng-platform-one',length:164,shortLength:57,choiceAt:76.8,targets:spec.map(([x,d,type,activity,wards,tag],i)=>({id:'s'+String(i+1).padStart(2,'0'),x,z:TUNING.startZ-d,d,type,activity,wards,tag:tag||'',response:i%3===0?'extinguish':'stumble',side:activity==='bench'?-1:activity==='queue'?1:(i%2?-1:1)}))});
export function course(short=false){const length=short?LEVEL.shortLength:LEVEL.length;return{id:LEVEL.id+(short?'-slice':''),length,targets:LEVEL.targets.filter(t=>t.d<length-2).map(t=>({...t}))};}
