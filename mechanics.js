import {COURSE,CONTROLS,COMBAT,LIMITS,getPace} from './pace-config.js?v=3.1.0';
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const ROUTE_LENGTH=COURSE.length,START_Z=COURSE.startZ,END_Z=START_Z-ROUTE_LENGTH,LANE_LIMIT=CONTROLS.laneLimit;
export const ACTIVE_LIMIT=LIMITS.active,PEOPLE_LIMIT=LIMITS.people;
export function powerFromGesture(seconds,pace=getPace()){return clamp(COMBAT.chargeStartPower+seconds/pace.chargeFullSeconds*(1-COMBAT.chargeStartPower),COMBAT.chargeStartPower,1);}
export function attackTiming(power,pace=getPace()){return {...(power>COMBAT.heavyThreshold?pace.heavy:pace.quick)};}
export function movementStep(player,dt,{steerX=player.x,left=false,right=false}={},pace=getPace()){
 const goal=clamp(steerX+((right?1:0)-(left?1:0))*pace.keyboardSpeed*dt,-LANE_LIMIT,LANE_LIMIT);
 return{x:player.x+clamp(goal-player.x,-CONTROLS.lateralSpeed*dt,CONTROLS.lateralSpeed*dt),z:Math.max(END_Z,player.z-pace.runSpeed*dt)};
}
export function canReach(player,target,power=COMBAT.quickPower){const depth=player.z-target.z,heavy=power>COMBAT.heavyThreshold;return target.active&&depth>COMBAT.minDepth&&depth<(heavy?COMBAT.heavyReach:COMBAT.quickReach)&&Math.abs(player.x-target.x)<(heavy?COMBAT.heavyWidth:COMBAT.quickWidth);}
export function createRoute(){return COURSE.targets.map(t=>({...t}));}
export function attackOutcome(hp,power){return hp>1&&power<=COMBAT.heavyThreshold?{hp:hp-1,launched:false}:{hp:0,launched:true};}
export class Round{
 constructor(){this.reset();}
 reset(){this.state='playing';this.hits=0;this.saved=0;this.missed=0;this.heavyHits=0;this.distance=0;this.elapsed=0;this.rescuedIds=new Set();}
 tick(dt,z){if(this.state!=='playing')return;this.elapsed+=dt;this.distance=clamp(START_Z-z,0,ROUTE_LENGTH);if(this.distance>=ROUTE_LENGTH)this.state='finished';}
 rescue(ids){if(this.state!=='playing')return 0;let count=0;for(const id of ids)if(!this.rescuedIds.has(id)){this.rescuedIds.add(id);count++;}this.saved+=count;return count;}
 hit(power){if(this.state!=='playing')return;this.hits++;if(power>COMBAT.heavyThreshold)this.heavyHits++;}
}
