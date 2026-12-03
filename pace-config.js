// V5: all gameplay distances/timing live here. The manual experiment is frozen separately.
const freeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o);};
export const TUNING=freeze({
 version:'5.0-clear-run',speed:5.2,finaleSpeed:5.65,startZ:4,laneLimit:3.15,lateralSpeed:7.6,keyboardSpeed:6.4,touchTravel:9.2,
 endingSeconds:1.0,previewDistance:24,retainBehind:10,
 quick:{prepare:.022,impact:.078,duration:.235,hold:.023},
 heavy:{prepare:.085,impact:.145,duration:.32,hold:.041},
 finale:{prepare:.018,impact:.066,duration:.205,hold:.020},
 combat:{reach:1.66,width:1.2,minDepth:-.35,maxPlanar:1.99,palmTolerance:.33,takeoff:.085},
 leverage:{distance:1.65,approachGain:1.35,window:.85,forward:.65,maxDepth:8.1,minDepth:2.4,align:.8,validSeconds:1.35,cooldownDistance:2.2},
 camera:{height:7.6,back:10.4,lookAhead:6.8,lookHeight:.45,portraitFov:68,landscapeFov:53,lateralFollow:.32},
 smoke:{cycle:3.5,tipInterval:.16,tipLife:.74,puffInterval:.15,puffLife:.80},
 limits:{sources:13,people:24,smoke:72},
});
const ordinary=[
 [0,3],[.45,7],[-.35,11],[.75,15],[1.50,19.4],[2.15,24],[1.65,28.4],[.75,32.6],[-.35,37],[-1.45,41.5],[-2.35,46],[-1.80,50.2],[-.70,54.4],[.65,58.6],[1.95,63.5],[.8,68.6],[-.65,73.7],[-2.05,78.8],[-.8,83.9],[.85,89],[2.15,94],[1.2,99],[.15,104],[-1.3,109],[-.35,114],[.55,118],[0,122]
];
const finale=Array.from({length:12},(_,i)=>[i%2?.78:-.78,126+i*2.25]);finale.push([0,153]);
export const LEVEL=freeze({id:'qingfeng-clear-one',length:155.8,shortLength:56,finaleStart:125,targets:[...ordinary,...finale].map(([x,d],i)=>({id:'s'+String(i+1).padStart(2,'0'),x,d,z:TUNING.startZ-d,type:'normal',phase:i*.731,pose:i%3,fall:i%3,finale:i>=ordinary.length})),background:[{x:-4.0,d:17,type:'queue'},{x:3.95,d:43,type:'chat'},{x:-4.0,d:76,type:'queue'},{x:3.9,d:101,type:'chat'}]});
export function course(short=false){const length=short?LEVEL.shortLength:LEVEL.length;return{id:LEVEL.id+(short?'-slice':''),length,targets:LEVEL.targets.filter(t=>t.d<length-1).map(t=>({...t}))};}
export function runSpeed(distance,short=false){return !short&&distance>=LEVEL.finaleStart?TUNING.finaleSpeed:TUNING.speed;}
