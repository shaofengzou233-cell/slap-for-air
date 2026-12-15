import {gateLocal,gatePose,gateRail,gateWorld} from './warning-gate.js?v=20.5.1';

// The footprint is the bin lid bevel and the deepest lip of the two slots.
export const BIN = Object.freeze({ halfX: .379, halfZ: .329, corner: .031, scale: 1.65 });
export const RUNNER_RADIUS = .34;
const EPS = 1e-7;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function binObstacle(id, x, d, startZ) {
 const {halfX,halfZ,corner,scale}=BIN;
 return {id,kind:'bin',x,d,z:startZ-d,halfX:halfX*scale,halfZ:halfZ*scale,corner:corner*scale,scale};
}

export function seatIsland(id,d,startZ,halfZ) {
 return {id,kind:'seat',x:0,d,z:startZ-d,halfX:1.04,halfZ,corner:.16};
}

function rectangleEntry(x,z,dx,dz,hx,hz) {
 let first=0,last=1;
 for(const [p,v,h] of [[x,dx,hx],[z,dz,hz]]){
  if(Math.abs(v)<EPS){if(Math.abs(p)>h)return Infinity;continue;}
  const a=(-h-p)/v,b=(h-p)/v;
  first=Math.max(first,Math.min(a,b));
  last=Math.min(last,Math.max(a,b));
  if(first>last)return Infinity;
 }
 return first;
}

function circleEntry(x,z,dx,dz,radius) {
 const c=x*x+z*z-radius*radius;
 if(c<=0)return 0;
 const a=dx*dx+dz*dz,b=x*dx+z*dz;
 const discriminant=b*b-a*c;
 if(a<EPS**2||b>=0||discriminant<0)return Infinity;
 const first=c/(-b+Math.sqrt(discriminant));
 return first<=1?first:Infinity;
}

function entry(from,to,bin,padding) {
 const x=from.x-bin.x,z=from.z-bin.z,dx=to.x-from.x,dz=to.z-from.z;
 const hx=bin.halfX,hz=bin.halfZ;
 if(Math.min(x,x+dx)>hx+padding||Math.max(x,x+dx)<-hx-padding||
    Math.min(z,z+dz)>hz+padding||Math.max(z,z+dz)<-hz-padding)return Infinity;
 const coreX=hx-bin.corner,coreZ=hz-bin.corner,r=bin.corner+padding;
 let first=Math.min(rectangleEntry(x,z,dx,dz,hx+padding,coreZ),
  rectangleEntry(x,z,dx,dz,coreX,hz+padding));
 for(const sx of [-1,1])for(const sz of [-1,1]){
  first=Math.min(first,circleEntry(x-sx*coreX,z-sz*coreZ,dx,dz,r));
 }
 return first;
}

export function binClearance(point,bin) {
 const x=Math.abs(point.x-bin.x)-bin.halfX+bin.corner;
 const z=Math.abs(point.z-bin.z)-bin.halfZ+bin.corner;
 return Math.hypot(Math.max(x,0),Math.max(z,0))+Math.min(Math.max(x,z),0)-bin.corner;
}

export function blocksPalm(from,to,bins,time=0) {
 return bins.some(bin=>{
  if(entry(from,to,bin,0)<Infinity)return true;
  if(bin.kind!=='gate')return false;
  const pose=gatePose(bin,time);
  return entry(gateLocal(bin,pose,from),gateLocal(bin,pose,to),gateRail,0)<Infinity;
 });
}

export function reachesLiftDoor(from,to,lift,height) {
 const rear=lift.z+lift.halfZ+RUNNER_RADIUS;
 // At the rounded jamb a runner can already be a little past the rear
 // contact plane before sliding laterally into the open doorway.
 return height<.20&&from.z>=rear-lift.corner-.055&&to.z<=rear+.01&&
  Math.abs(to.x-lift.x)<lift.opening*.5-.16;
}

export function slidePastBins(from,to,bins,radius=RUNNER_RADIUS,limitBackward=true) {
 let position=from,goal=to,touched=null;
 // Keep the remaining movement along the contact tangent, then sweep it too.
 for(let pass=0;pass<2;pass++){
  let first=Infinity,obstacle=null;
  for(const bin of bins){
   const fraction=entry(position,goal,bin,radius);
   if(fraction<first){first=fraction;obstacle=bin;}
  }
  if(!obstacle)return {position:goal,touched};
  touched??=obstacle;
  const dx=goal.x-position.x,dz=goal.z-position.z;
  const x=position.x+dx*first,z=position.z+dz*first;
  const ox=x-obstacle.x,oz=z-obstacle.z;
  const nx=ox-clamp(ox,-obstacle.halfX+obstacle.corner,obstacle.halfX-obstacle.corner);
  const nz=oz-clamp(oz,-obstacle.halfZ+obstacle.corner,obstacle.halfZ-obstacle.corner);
  const length=Math.hypot(nx,nz),normalX=nx/length,normalZ=nz/length;
  const inward=Math.min(0,dx*normalX+dz*normalZ)*(1-first);
  position={x:x+normalX*1e-5,z:z+normalZ*1e-5};
  const alongZ=dz*(1-first)-normalZ*inward;
  // A push into the front corner must not send the runner back up the track.
  // Hold the contact position until the player moves around that corner.
  if(limitBackward&&alongZ>EPS)return {position,touched};
  goal={x:position.x+dx*(1-first)-normalX*inward,z:position.z+alongZ};
 }
 return {position,touched};
}

function sweepGate(from,to,gate,before,after){
 const current=gatePose(gate,before),next=gatePose(gate,after);
 const start=gateLocal(gate,current,from),end=gateLocal(gate,next,to);
 if(binClearance(start,gateRail)<RUNNER_RADIUS-3e-5){
  // The moving rail can start a step pressed against a follower. Resolve
  // to the nearest face in rail space while preserving outward input.
  const {x,z,halfX,halfZ}=gateRail;
  const ends=[{axis:'z',value:z+halfZ+RUNNER_RADIUS+.002},
   {axis:'z',value:z-halfZ-RUNNER_RADIUS-.002},
   {axis:'x',value:x+halfX+RUNNER_RADIUS+.002},
   {axis:'x',value:x-halfX-RUNNER_RADIUS-.002}];
  const nearest=ends.reduce((a,b)=>Math.abs(start[a.axis]-a.value)<Math.abs(start[b.axis]-b.value)?a:b);
  const {axis,value}=nearest;
  const outward=Math.sign(value-start[axis]);
  end[axis]=outward>0?Math.max(end[axis],value):Math.min(end[axis],value);
  return gateWorld(gate,next,end);
 }
 const contact=slidePastBins(start,end,[gateRail],RUNNER_RADIUS,false);
 return contact.touched?gateWorld(gate,next,contact.position):null;
}

// Sweep each moving obstacle in its own reference frame.
export function slidePastCourse(from,to,obstacles,at,before,after,foot=0){
 let position=to,touched=null;
 for(const item of obstacles){
  if(item.kind==='gate'){
   if(foot>=item.height||Math.max(from.z,position.z)<item.z-gateRail.halfX*2-.65||
    Math.min(from.z,position.z)>item.z+.70)continue;
   const {position:pastPost,touched:post}=slidePastBins(from,position,[item]);
   const pastRail=sweepGate(from,pastPost,item,before,after);
   if(post||pastRail){
    position=pastRail??pastPost;
    touched??=item;
   }
   continue;
  }
  if(foot>=item.height||Math.max(from.z,position.z)<item.z-item.halfZ-RUNNER_RADIUS||
     Math.min(from.z,position.z)>item.z+item.halfZ+RUNNER_RADIUS)continue;
  const start=at(item,before),end=at(item,after),shift=end.x-start.x;
  if(item.kind==='cart'){
   const direction=Math.sign(item.travel.to-item.travel.from);
   const parts=[
    {...start,halfX:1.07,halfZ:.555,corner:.09},
    {...start,x:start.x-direction*.96,z:start.z+.23,halfX:.29,halfZ:.30,corner:.23},
   ];
   const radius=.235;
   const next={x:position.x-shift,z:position.z};
   const prior=parts.find(p=>binClearance(from,p)<radius-3e-5);
   if(prior){
    // A fast cart may move sideways into a planted runner. Clear the closest
    // side of the passing cart without cancelling another forward frame.
    const outward=Math.sign(next.x-prior.x)||-direction;
    const x=prior.x+outward*(prior.halfX+radius+.002);
    position={x:x+shift,z:position.z};
    touched??=item;
    continue;
   }
   const relative=slidePastBins(from,next,parts,radius);
   if(relative.touched){
    position={x:relative.position.x+shift,z:relative.position.z};
    touched??=item;
   }
   continue;
  }
  if(binClearance(from,start)<RUNNER_RADIUS-3e-5){
   // Landing early can place the runner within the expanded footprint. Preserve
   // their sideways input so they can step off the box without moving through it.
   position={x:position.x+shift,z:from.z};
   touched??=item;
   continue;
  }
  const relative=slidePastBins(from,{x:position.x-shift,z:position.z},[start]);
  if(!relative.touched)continue;
  const resolved={x:relative.position.x+shift,z:relative.position.z};
  position=Number.isFinite(resolved.x)&&Number.isFinite(resolved.z)?resolved:from;
  touched??=item;
 }
 return {position,touched};
}
