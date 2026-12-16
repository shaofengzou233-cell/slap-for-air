export const FIRST_STAGE_TARGETS=60;
export const FIRST_STAGE_RATIOS=Object.freeze([0,.60,.80]);
export const TRANSFER_FIRST_STAGE=21;
export const LAST_STAGE=40;

export function firstStageGates(targets=FIRST_STAGE_TARGETS){
 return FIRST_STAGE_RATIOS.map(ratio=>Math.ceil(targets*ratio)*100);
}
