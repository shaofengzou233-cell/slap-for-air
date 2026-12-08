import * as T from './vendor/three.r170.min.js';
import {TUNING} from './pace-config.js?v=13.11.0';
import {rampHeight, rampGrade} from './chapter.js?v=13.11.0';
import {floorTop} from './cover-fit.js?v=13.11.0';

const steel = new T.MeshLambertMaterial({color:'#8b9fa7'});
const tile = new T.MeshLambertMaterial({vertexColors:true});
const deckEdge = 6.44, platformEdge = 7.85;
const deckCoverage = x => T.MathUtils.clamp((platformEdge - Math.abs(x)) / (platformEdge - deckEdge), 0, 1);

export function setChapterTerrain(world, ramp) {
  const previous = world.chapterDeck;
  if (previous) previous.visible = Boolean(ramp);
  world.groundHeight = ramp ? (z,x=0) => rampHeight(ramp, TUNING.startZ - z) * deckCoverage(x) : null;
  world.groundGrade = ramp ? (z,x=0) => rampGrade(ramp, TUNING.startZ - z) * deckCoverage(x) : null;
  if (!ramp || previous) return;
  const deck = new T.Group();
  const steps = Math.ceil((ramp.up + ramp.deck + ramp.down) / .54);
  const end = ramp.start + ramp.up + ramp.deck + ramp.down;
  const positions = [], colors = [], indices = [];
  const across = [-platformEdge, -deckEdge, -6.20, -6.14, -3.15, 0, 3.15, 6.14, 6.20, deckEdge, platformEdge];
  const shade = ['#879ca0','#9caeb4','#e7b64c','#a0b6ba','#a9bec3','#9cafb5','#a0b6ba','#e7b64c','#9caeb4','#879ca0']
    .map(color => new T.Color(color));
  for (let row = 0; row < steps; row++) {
    const distance = T.MathUtils.lerp(ramp.start, end, row / steps);
    const next = T.MathUtils.lerp(ramp.start, end, (row + 1) / steps);
    const y = floorTop + .006 + rampHeight(ramp,distance);
    const yNext = floorTop + .006 + rampHeight(ramp,next);
    const z = TUNING.startZ - distance, nextZ = TUNING.startZ - next;
    for (let i = 0; i < across.length - 1; i++) {
      const x = across[i], right = across[i+1], vertex = positions.length / 3;
      positions.push(x,i===0?floorTop:y,z, right,i===across.length-2?floorTop:y,z,
        x,i===0?floorTop:yNext,nextZ, right,i===across.length-2?floorTop:yNext,nextZ);
      const color = shade[i];
      const tint = row % 4 === 0 && i !== 2 && i !== 7 ? .91 : 1;
      for (let j=0;j<4;j++) colors.push(color.r*tint,color.g*tint,color.b*tint);
      indices.push(vertex,vertex+1,vertex+2, vertex+2,vertex+1,vertex+3);
    }
  }
  const surface = new T.BufferGeometry();
  surface.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  surface.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  surface.setIndex(indices);
  surface.computeVertexNormals();
  deck.add(new T.Mesh(surface,tile));
  const posts = new T.InstancedMesh(new T.BoxGeometry(.055,.58,.055),steel,22);
  const pole = new T.Object3D();
  let index = 0;
  for (const side of [-1,1]) {
    for (let i=0;i<11;i++) {
      const distance = T.MathUtils.lerp(ramp.start+1.2,end-1.2,i/10);
      pole.position.set(side*6.47,.30+rampHeight(ramp,distance),TUNING.startZ-distance);
      pole.updateMatrix();
      posts.setMatrixAt(index++,pole.matrix);
    }
    const curve = new T.CatmullRomCurve3(Array.from({length:45},(_,i)=>{
      const distance = T.MathUtils.lerp(ramp.start+.72,end-.72,i/44);
      return new T.Vector3(side*6.47,.60+rampHeight(ramp,distance),TUNING.startZ-distance);
    }));
    deck.add(new T.Mesh(new T.TubeGeometry(curve,64,.027,5,false),steel));
  }
  deck.add(posts);
  world.chapterDeck = deck;
  world.scene.add(deck);
}
