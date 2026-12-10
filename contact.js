import {Vector3} from './vendor/three.r170.min.js';

const epsilon=.000001;
const numericalMargin=.004;
const dot=(a,b)=>a.dot(b);
const clamp01=t=>Math.max(0,Math.min(1,t));

// Closest points of two finite segments, including fully collapsed segments.
export function closestSegments(a,b,c,d){
 const u=b.clone().sub(a),v=d.clone().sub(c),w=a.clone().sub(c);
 const uu=dot(u,u),vv=dot(v,v),vw=dot(v,w),uw=dot(u,w);
 let s=0,t=0;
 if(uu<=epsilon){t=vv>epsilon?clamp01(vw/vv):0;}
 else if(vv<=epsilon)s=clamp01(-uw/uu);
 else{
  const uv=dot(u,v),denominator=uu*vv-uv*uv;
  if(denominator>epsilon)s=clamp01((uv*vw-uw*vv)/denominator);
  t=(uv*s+vw)/vv;
  if(t<0){t=0;s=clamp01(-uw/uu);}
  else if(t>1){t=1;s=clamp01((uv-uw)/uu);}
 }
 const first=a.clone().addScaledVector(u,s),second=c.clone().addScaledVector(v,t);
 return {distance:first.distanceTo(second),first,second};
}

function endsOverlap(a0,a1,b0,b1,radius){
 for(const axis of ['x','y','z']){
  const a=[a0.a[axis],a0.b[axis],a1.a[axis],a1.b[axis]];
  const b=[b0.a[axis],b0.b[axis],b1.a[axis],b1.b[axis]];
  if(Math.min(...a)>Math.max(...b)+radius||Math.min(...b)>Math.max(...a)+radius)return false;
 }
 return true;
}

// Across one physics step, endpoints track the visible hand and torso. The
// relative endpoint travel bounds distance change and lets us safely reject
// sections between samples, including very short contacts on a lateral swipe.
export function sweptCapsules(a0,a1,b0,b1){
 const radius=Math.max(a0.r,a1.r)+Math.max(b0.r,b1.r);
 if(!endsOverlap(a0,a1,b0,b1,radius+numericalMargin))return null;
 const aTravel=[a1.a.clone().sub(a0.a),a1.b.clone().sub(a0.b)];
 const bTravel=[b1.a.clone().sub(b0.a),b1.b.clone().sub(b0.b)];
 const speed=Math.max(...aTravel.flatMap(a=>bTravel.map(b=>a.distanceTo(b))));
 const sample=t=>closestSegments(
  new Vector3().lerpVectors(a0.a,a1.a,t),new Vector3().lerpVectors(a0.b,a1.b,t),
  new Vector3().lerpVectors(b0.a,b1.a,t),new Vector3().lerpVectors(b0.b,b1.b,t),
 );
 function search(lo,hi,start,end){
  if(start.distance<=radius+numericalMargin)return {fraction:lo,point:start.first};
  const uncertainty=speed*(hi-lo)*.5;
  if(Math.min(start.distance,end.distance)>radius+numericalMargin+uncertainty)return null;
  if(uncertainty<=numericalMargin){
   return end.distance<=radius+numericalMargin?{fraction:hi,point:end.first}:null;
  }
  const mid=(lo+hi)*.5,middle=sample(mid);
  return search(lo,mid,start,middle)??search(mid,hi,middle,end);
 }
 return search(0,1,sample(0),sample(1));
}

export function sweptHand(previous,current,oldTorso,torso){
 let first=null;
 for(const [i,part] of current.entries()){
  for(const [j,body] of torso.entries()){
   const hit=sweptCapsules(previous[i],part,oldTorso[j]??body,body);
   if(hit&&(!first||hit.fraction<first.fraction))first={...hit,part:part.name,body:body.name};
   if(first?.fraction===0)return first;
  }
 }
 return first;
}
