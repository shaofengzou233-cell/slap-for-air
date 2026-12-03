// Rhythm comparison: edit this file to tune speed, timing and the shared course.
// Animation and hit detection consume the SAME timing objects; no duplicate clocks.
const freeze=value=>{for(const child of Object.values(value))if(child&&typeof child==='object')freeze(child);return Object.freeze(value);};
export const PACES=freeze({
 current:{id:'current',label:'当前',runSpeed:3.6,keyboardSpeed:4.8,chargeFullSeconds:.55,quick:{impact:.125,duration:.39,hold:.022},heavy:{impact:.2,duration:.64,hold:.045}},
 fast:{id:'fast',label:'加快',runSpeed:5.2,keyboardSpeed:6.4,chargeFullSeconds:.38,quick:{impact:.085,duration:.26,hold:.022},heavy:{impact:.16,duration:.5,hold:.045}},
 snappy:{id:'snappy',label:'爽快',runSpeed:6.4,keyboardSpeed:7.2,chargeFullSeconds:.28,quick:{impact:.065,duration:.21,hold:.022},heavy:{impact:.14,duration:.44,hold:.045}}
});
export const PACE_IDS=Object.freeze(Object.keys(PACES));
export const DEFAULT_PACE='current';
export const getPace=id=>PACES[id]||PACES[DEFAULT_PACE];
export const COURSE=freeze({
 id:'platform-tempo-01',length:64,startZ:6,previewDistance:24,
 // Identical coordinates, order, types and rescue rewards in all three modes.
 // Short same-lane pairs establish a beat; longer gaps precede heavy targets.
 targets:[
  {id:'t01',x:0,z:0,type:'normal',wards:2},
  {id:'t02',x:0,z:-4.2,type:'normal',wards:2},
  {id:'t03',x:-1.8,z:-8.4,type:'normal',wards:2},
  {id:'t04',x:-1.8,z:-13.8,type:'heavy',wards:3},
  {id:'t05',x:0,z:-18.6,type:'normal',wards:2},
  {id:'t06',x:1.8,z:-22.8,type:'normal',wards:2},
  {id:'t07',x:1.8,z:-27,type:'normal',wards:2},
  {id:'t08',x:0,z:-32.6,type:'heavy',wards:3},
  {id:'t09',x:-1.8,z:-37.4,type:'normal',wards:2},
  {id:'t10',x:0,z:-41.6,type:'normal',wards:2},
  {id:'t11',x:1.8,z:-45.8,type:'normal',wards:2},
  {id:'t12',x:1.8,z:-51.4,type:'heavy',wards:3},
  {id:'t13',x:0,z:-56.2,type:'normal',wards:2}
 ]
});
export const CONTROLS=freeze({laneLimit:2.65,touchTravel:8.5,lateralSpeed:12});
export const COMBAT=freeze({quickPower:.55,chargeStartPower:.65,heavyThreshold:.85,quickReach:4.15,heavyReach:5,minDepth:.15,quickWidth:1.08,heavyWidth:1.25,recoilSeconds:.16,takeoffDelay:.075,flightShrinkAt:1.35,flightEnd:1.65});
export const LIMITS=freeze({active:8,people:32});
export const readyChargeSeconds=pace=>pace.chargeFullSeconds*(COMBAT.heavyThreshold-COMBAT.chargeStartPower)/(1-COMBAT.chargeStartPower);
