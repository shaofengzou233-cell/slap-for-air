const middle = (a, b, value) => Math.max(a, Math.min(b, value));

export const COVER = Object.freeze({
  population: 26,
  period: 2.15,
  holdLimit: 6,
  dropSeconds: .155,
  settleSeconds: .41,
  minRadius: 1.22,
  maxRadius: 3.12,
  minGap: .65,
  start: Object.freeze({ x: 0, z: -3.05 }),
  aimBounds: Object.freeze({ left: -3.1, right: 3.1, near: 1.6, far: -7.6 }),
});

function randomFrom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function makeCrowd(seed) {
  const random = randomFrom(seed);
  const signed = () => random() * 2 - 1;
  const phase = random();
  const counts = [4, 4, 4, 4, 4];
  for (let i = 20; i < COVER.population; i++) {
    const available = counts.map((count, index) => count < 7 ? index : -1).filter(index => index >= 0);
    counts[available[Math.floor(random() * available.length)]]++;
  }

  const anchors = [[-2.12, -6.55], [2.12, -6.38], [-2.24, -2.66], [2.13, -2.30], [.1, .78]];
  const groups = anchors.map(([x, z], index) => ({
    x: x + signed() * .26, z: z + signed() * .44, count: counts[index],
    phase: random() * Math.PI * 2, period: 3.8 + random() * 3.4,
    angle: random() * Math.PI * 2, density: .94 + random() * .26,
    meeting: index % 2 === 0 ? 1 : -1,
    drift: .15 + random() * .24, stays: random() < .22,
  }));
  const people = [];
  for (const group of groups) {
    const ring = Math.min(group.count, 6);
    for (let i = 0; i < group.count; i++) {
      people.push({
        group, id: people.length,
        angle: group.angle + i / ring * Math.PI * 2 + signed() * .12,
        distance: i < ring ? .92 + random() * .35 : 0,
        phase: random() * Math.PI * 2, drift: random() * .14,
        variant: Math.floor(random() * 3),
      });
    }
  }
  return {phase, people};
}

// Desired positions vary continuously. Two small separation passes keep neighbours legible.
export function crowdPositions(plan, time, positions) {
  for (const person of plan.people) {
    const group = person.group;
    const cycle = time / group.period * Math.PI * 2 + group.phase;
    const crossing = group.stays ? .04 : .37 + group.drift;
    const x = group.x + group.meeting * (Math.sin(cycle) * crossing);
    const z = group.z + Math.cos(cycle * .87) * (group.stays ? .19 : .56);
    const radius = person.distance * (group.density + .15 * Math.sin(cycle - .8));
    const angle = person.angle + .11 * Math.sin(cycle + person.phase);
    const point = positions[person.id];
    point.x = x + radius * Math.cos(angle) + person.drift * Math.sin(time * 1.3 + person.phase);
    point.z = z + radius * Math.sin(angle);
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < positions.length; i++) {
      const a = positions[i];
      for (let j = i + 1; j < positions.length; j++) {
        const b = positions[j];
        const dx = b.x - a.x, dz = b.z - a.z;
        const squared = dx * dx + dz * dz;
        if (squared >= COVER.minGap ** 2 || squared === 0) continue;
        const gap = Math.sqrt(squared);
        const push = (COVER.minGap - gap) / (2 * gap);
        a.x -= dx * push; a.z -= dz * push;
        b.x += dx * push; b.z += dz * push;
      }
    }
  }
  return positions;
}

export function sizeAt(time, phase) {
  const wave = (1 - Math.cos(2 * Math.PI * (time / COVER.period + phase))) * .5;
  return COVER.minRadius + (COVER.maxRadius - COVER.minRadius) * wave;
}

export function aimFrom(dragX, dragY, width) {
  const scale = middle(310, 600, width);
  const {start, aimBounds} = COVER;
  return {
    x: middle(aimBounds.left, aimBounds.right, start.x + dragX * 13.5 / scale),
    z: middle(aimBounds.far, aimBounds.near, start.z + dragY * 32 / Math.min(scale,430)),
  };
}

export function coveredAtLanding(positions, {x, z, radius}) {
  return positions.flatMap((point, id) => (point.x - x) ** 2 + (point.z - z) ** 2 <= radius ** 2 ? [id] : []);
}
