export const GLOVE_NAMES=Object.freeze({
 cleaning:'保洁手套',medical:'医用手套',oven:'烤箱手套',garden:'园艺手套',foam:'泡沫手套',knit:'绒线手套',
 nails:'美甲手套',boxing:'拳击手套',baseball:'棒球手套',goalie:'守门员手套',racing:'赛车手套',ski:'滑雪手套',
 tiger:'老虎手套',cat:'猫爪手套',bear:'熊掌手套',frog:'青蛙手套',dragon:'龙爪手套',crab:'螃蟹手套',
 robot:'机械手套',space:'宇航手套',jelly:'果冻手套',pixel:'像素手套',galaxy:'星空手套',champion:'冠军手套',
});
export const STAR_DOME_REWARD='station-five';
const tiers=Object.freeze([
 {at:0,label:'基础',pool:Object.freeze(['cleaning','oven','boxing','baseball','medical','garden','foam','knit'])},
 {at:7,label:'进阶',pool:Object.freeze(['nails','cat','goalie','racing','ski','bear','frog','crab'])},
 {at:11,label:'高分',pool:Object.freeze(['tiger','jelly','dragon','robot','space','pixel','galaxy','champion'])},
]);
export const REWARD_NODES=Object.freeze({
 [STAR_DOME_REWARD]:Object.freeze({level:5,chapter:1,label:'第五关',tiers}),
 'station-ten':Object.freeze({level:10,chapter:2,label:'第十关',tiers}),
 'station-fifteen':Object.freeze({level:15,chapter:3,label:'第十五关',tiers}),
 'station-twenty':Object.freeze({level:20,chapter:3,label:'第二十关',tiers}),
});

export function rewardTier(id,hits){
 return REWARD_NODES[id]?.tiers.findLast(tier=>hits>=tier.at);
}

export function availableGloves(id,hits,owned){
 const node=REWARD_NODES[id],tier=rewardTier(id,hits);
 if(!tier)return [];
 const primary=tier.pool.filter(skin=>!owned.includes(skin));
 if(primary.length)return primary;
 return node.tiers.flatMap(other=>other.pool.filter(skin=>!owned.includes(skin)));
}
