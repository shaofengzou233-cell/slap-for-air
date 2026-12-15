export const BOUNCE={seconds:.85,height:2.30,speed:1.25,sweepSeconds:.19,reach:2.85};

export function springBox(id,d,x,startZ){
 return {id,d,x,z:startZ-d,kind:'spring',halfX:1.04,halfZ:.59,corner:.14,height:.53};
}

export function bounceHeight(age){
 const t=age/BOUNCE.seconds;
 return t>0&&t<1?4*BOUNCE.height*t*(1-t):0;
}

export function crossesSpring(from,to,item){
 if(Math.max(from.y??0,to.y??0)>.12||to.z>=from.z)return false;
 const front=item.z+item.halfZ,back=item.z-item.halfZ;
 if(from.z<back||to.z>front)return false;
 const z=Math.min(front,from.z);
 const x=from.x+(to.x-from.x)*(from.z-z)/(from.z-to.z);
 return Math.abs(x-item.x)<=item.halfX-.10;
}

export function landingReach(age){
 const phase=Math.max(0,Math.min(1,age/BOUNCE.sweepSeconds));
 return .42+(BOUNCE.reach-.42)*(1-(1-phase)**2);
}

export function inLandingSweep(landing,target,radius){
 const dx=target.x-landing.x,forward=landing.z-target.z;
 return forward>=0&&Math.hypot(dx,forward)<=radius;
}
