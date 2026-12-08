import {TUNING} from './pace-config.js?v=13.12.1';
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function movementStep(p,dt,goal,speed=TUNING.speed){return{x:p.x+clamp(goal-p.x,-TUNING.lateralSpeed*dt,TUNING.lateralSpeed*dt),z:p.z-speed*dt};}
export function canReach(p,t){const d=p.z-t.z;return t.active&&d<TUNING.combat.reach&&d>TUNING.combat.minDepth&&Math.abs(p.x-t.x)<TUNING.combat.width&&Math.hypot(p.x-t.x,d)<TUNING.combat.maxPlanar;}
// Uses the character's travelled path and convergence on a specific target, never pointer velocity.
export class Leverage{
 constructor(){this.reset();}
 reset(){this.samples=[];this.token=null;this.used=new Set();this.lastUseZ=Infinity;this.awards=0;}
 update(p,targets,time,enabled=true){
  if(!enabled){this.samples=[];this.token=null;return;}
  if(this.token&&(time>this.token.until||!targets.some(t=>t.id===this.token.id&&t.active)))this.token=null;
  this.samples.push({x:p.x,z:p.z,time});const c=TUNING.leverage;
  while(this.samples.length&&this.samples[0].time<time-c.window)this.samples.shift();
  if(this.token||this.lastUseZ-p.z<c.cooldownDistance)return;
  const next=targets.filter(t=>t.active&&p.z-t.z>.3).sort((a,b)=>b.z-a.z||Math.abs(p.x-a.x)-Math.abs(p.x-b.x))[0];
  for(const t of next?[next]:[]){const depth=p.z-t.z;if(!t.active||depth<c.minDepth||depth>c.maxDepth||Math.abs(p.x-t.x)>c.align||this.used.has(t.id))continue;
   for(let i=0;i<this.samples.length-1;i++){const a=this.samples[i],net=p.x-a.x;if(Math.abs(net)<c.distance||a.z-p.z<c.forward||Math.abs(a.x-t.x)-Math.abs(p.x-t.x)<c.approachGain)continue;
    let path=0;for(let j=i+1;j<this.samples.length;j++)path+=Math.abs(this.samples[j].x-this.samples[j-1].x);
    if(Math.abs(net)/Math.max(path,.001)<.9)continue;
    this.token={id:t.id,side:Math.sign(net),until:time+c.validSeconds};this.used.add(t.id);this.awards++;this.samples=[];return;
   }
  }
 }
 consume(id,z){if(this.token?.id!==id)return false;this.token=null;this.samples=[];this.lastUseZ=z;return true;}
}
export class Round{
 constructor(){this.reset();}
 reset(){this.state='playing';this.elapsed=0;this.distance=0;this.hits=0;this.heavyHits=0;this.missed=0;this.cleared=new Set();}
 hit(id,heavy=false){if(this.state!=='playing'||this.cleared.has(id))return false;this.cleared.add(id);this.hits=this.cleared.size;if(heavy)this.heavyHits++;return true;}
}
