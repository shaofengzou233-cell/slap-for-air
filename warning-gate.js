export const SERVICE_GATE={
 lead:.96,fastLead:.76,warning:.18,turn:.25,reopen:.45,fall:.74,grace:.64,danger:6,clean:3.25,length:7.32,thickness:.25,
};

const unit=value=>Math.max(0,Math.min(1,value));
export const gateLead=pace=>SERVICE_GATE.lead-(SERVICE_GATE.lead-SERVICE_GATE.fastLead)*unit((pace-12.5)/11.5);
const smooth=value=>value*value*(3-2*value);

export function serviceGate(id,d,side,startZ){
 return {id,d,kind:'gate',side,x:side*6.76,z:startZ-d,halfX:.23,halfZ:.29,corner:.06,height:1.61,
  closesAt:null,opensAt:null};
}

export function gatePose(gate,time){
 const {turn}=SERVICE_GATE;
 const closing=gate.closesAt===null?0:unit((time-gate.closesAt)/turn);
 const opening=gate.opensAt===null?0:unit((time-gate.opensAt)/SERVICE_GATE.reopen);
 const angle=Math.PI/2*(1-smooth(closing)*(1-smooth(opening)));
 const ux=-gate.side*Math.cos(angle),uz=-Math.sin(angle);
 return {angle:Math.atan2(-uz,ux),ux,uz,warning:gate.closesAt!==null&&time<gate.closesAt,closed:closing===1&&opening===0,
  moving:(closing>0&&closing<1)||(opening>0&&opening<1)};
}

export function gateLocal(gate,pose,point){
 const x=point.x-gate.x,z=point.z-gate.z;
 return {x:x*pose.ux+z*pose.uz,z:z*pose.ux-x*pose.uz};
}

export function gateWorld(gate,pose,point){
 const {ux,uz}=pose;
 return {x:gate.x+point.x*ux-point.z*uz,z:gate.z+point.x*uz+point.z*ux};
}

export const gateRail={x:SERVICE_GATE.length/2,z:0,halfX:SERVICE_GATE.length/2,halfZ:SERVICE_GATE.thickness,corner:.055};

export function createGateDanger(time){
 return {since:time,until:time+SERVICE_GATE.danger,lastMistake:time};
}

export function gateRecovery(danger,time,safe,escape){
 if(!danger)return null;
 if(escape)return escape;
 if(time>=danger.until)return 'timeout';
 return safe&&time-danger.lastMistake>=SERVICE_GATE.clean?'clean-run':null;
}
