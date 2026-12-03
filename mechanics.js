export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function powerFromGesture(seconds, distance) {
  return clamp(0.48 + Math.max(seconds / 0.65, distance / 140) * 0.52, 0.48, 1);
}
export function launchDirection(dx, dy, forward = { x: 0, z: -1 }, mode = 'fps') {
  if (Math.hypot(dx, dy) < 18) return { ...forward };
  if (mode === 'arcade') { const n = Math.hypot(dx, dy); return { x: dx / n, z: dy / n }; }
  const side = clamp(dx / 170, -1, 1) * 1.35;
  const x = forward.x - forward.z * side, z = forward.z + forward.x * side;
  const n = Math.hypot(x, z);
  return { x: x / n, z: z / n };
}
export function segmentDistance(ax, az, bx, bz, px, pz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
export function hitScore(power, chain) { return Math.round((100 + power * 100) * (1 + Math.min(chain - 1, 7) * 0.3)); }
export const ACTIVE_LIMIT = 24;
export const PEOPLE_LIMIT = 54;
export function movementStep(player, dt, {left=false,right=false,forward=false,back=false,walking=true,charging=false}={}) {
  const speed = back ? -1.5 : forward ? 4 : walking ? 1.65 : 0;
  return {x:clamp(player.x+((right?1:0)-(left?1:0))*3.2*dt,-3.6,3.6),z:clamp(player.z-speed*(charging?.35:1)*dt,-210,6)};
}
export function nextSpawnSlot(people, playerZ, random) {
  // Refill holes ahead; continuous play never waits for the last off-screen target.
  const slots=[];
  for(let row=0;row<8;row++)for(let lane=0;lane<3;lane++){
    const x=(lane-1)*2.15,z=playerZ-3.5-row*2.45;
    if(!people.some(p=>p.active&&Math.hypot(p.x-x,p.z-z)<1.75))slots.push({x,z});
  }
  if(!slots.length)return null;
  // Prefer a visible near slot, with slight variety in the front two rows.
  const slot=slots[Math.floor(random()*Math.min(slots.length,6))];
  return {x:slot.x+(random()-.5)*.35,z:slot.z+(random()-.5)*.2};
}
export function attackTiming(power) { return {impact:power>.85?.095:.065,duration:power>.85?.31:.23}; }
export function seededRandom(seed) { let t = seed >>> 0; return () => {t += 0x6D2B79F5; let r = Math.imul(t ^ t >>> 15, 1 | t); r ^= r + Math.imul(r ^ r >>> 7, 61 | r); return ((r ^ r >>> 14) >>> 0) / 4294967296;}; }
export class Round {
  constructor() { this.reset(); }
  reset(mode = 'fps') { this.mode = mode; this.time = 60; this.score = 0; this.saved = 0; this.hits = 0; this.maxChain = 0; this.air = 88; this.energy = 0; this.state = 'playing'; }
  tick(dt, sources) { if (this.state !== 'playing') return; this.time = Math.max(0, this.time - dt); this.air = clamp(this.air + (sources === 0 ? 4 : -sources * 0.12) * dt, 15, 100); if (!this.time) this.state = 'finished'; }
  hit(power, chain) { if(this.state !== 'playing') return 0; const points = hitScore(power,chain); this.score += points; this.hits++; this.energy++; this.maxChain = Math.max(this.maxChain,chain); this.air = clamp(this.air+2,15,100); return points; }
  rescue(count) { if(this.state !== 'playing') return; this.saved += count; this.score += count * 50; }
}
