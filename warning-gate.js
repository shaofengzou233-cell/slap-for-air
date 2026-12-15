export const GATE_WARNING_SECONDS=2.5;

export function warningGateContact(previous,id,time){
 if(previous&&time<previous.until){
  return {warning:previous,failed:previous.id!==id};
 }
 return {warning:{id,until:time+GATE_WARNING_SECONDS},failed:false};
}
