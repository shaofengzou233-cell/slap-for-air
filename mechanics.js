export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const ROUTE_LENGTH=120,RUN_SPEED=3.6,START_Z=6,END_Z=START_Z-ROUTE_LENGTH,LANE_LIMIT=2.65;
export const ACTIVE_LIMIT=8,PEOPLE_LIMIT=32;
export function seededRandom(seed){let t=seed>>>0;return()=>{t+=0x6D2B79F5;let r=Math.imul(t^t>>>15,1|t);r^=r+Math.imul(r^r>>>7,61|r);return((r^r>>>14)>>>0)/4294967296;};}
export function powerFromGesture(seconds){return clamp(.65+seconds/.55*.35,.65,1);}
export function attackTiming(power){return power>.85?{impact:.2,duration:.64,hold:.045}:{impact:.125,duration:.39,hold:.022};}
export function movementStep(player,dt,{steerX=player.x,left=false,right=false}={}){
 const goal=clamp(steerX+((right?1:0)-(left?1:0))*4.8*dt,-LANE_LIMIT,LANE_LIMIT);
 return{x:player.x+clamp(goal-player.x,-12*dt,12*dt),z:Math.max(END_Z,player.z-RUN_SPEED*dt)};
}
export function canReach(player,target,power=.55){const depth=player.z-target.z;return target.active&&depth>.15&&depth<(power>.85?5:4.15)&&Math.abs(player.x-target.x)<(power>.85?1.25:1.08);}
export function createRoute(seed){
 const random=seededRandom(seed),rows=[];
 for(let i=0;i<22;i++){
  const lane=i===0?0:[-2,0,2][Math.floor(random()*3)],pair=i>0&&i%6===4;
  const slots=pair?[-2,2]:[lane];
  for(const [j,x] of slots.entries())rows.push({id:`${i}-${j}`,x,z:-i*5,type:i>1&&(i%4===2||pair&&j===1)?'heavy':'normal',wards:pair?(j===0?2:3):2+(i%3===2?1:0)});
 }
 return rows;
}
export function attackOutcome(hp,power){return hp>1&&power<=.85?{hp:hp-1,launched:false}:{hp:0,launched:true};}
export class Round{
 constructor(){this.reset();}
 reset(){this.state='playing';this.hits=0;this.saved=0;this.missed=0;this.heavyHits=0;this.distance=0;this.elapsed=0;this.rescuedIds=new Set();}
 tick(dt,z){if(this.state!=='playing')return;this.elapsed+=dt;this.distance=clamp(START_Z-z,0,ROUTE_LENGTH);if(this.distance>=ROUTE_LENGTH)this.state='finished';}
 rescue(ids){if(this.state!=='playing')return 0;let count=0;for(const id of ids)if(!this.rescuedIds.has(id)){this.rescuedIds.add(id);count++;}this.saved+=count;return count;}
 hit(power){if(this.state!=='playing')return;this.hits++;if(power>.85)this.heavyHits++;}
}
