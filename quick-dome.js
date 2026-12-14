import {LAST_STAGE} from './stage-config.js?v=20.4.0';
import {wardrobeArt} from './wardrobe-art.js?v=17.3.0';
import {GLOVE_NAMES,STAR_DOME_REWARD,REWARD_NODES} from './glove-rewards.js?v=17.0.0';
import {World, T} from './world.js?v=18.0.0';
import {COVER, makeCrowd, crowdPositions, sizeAt, aimFrom, coveredAtLanding} from './quick-dome-config.js?v=1.1';

import {readChapter, hasBonus, claimRewards, rewardProgress, equipGlove} from './chapter-progress.js?v=20.4.0';

const byId = id => document.getElementById(id);
const pad = byId('dome-pad');
const timer = byId('timer');
const hint = byId('hint');
const controls = byId('controls');
const result = byId('result');
const soundButton = byId('mute');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);
const test=query.get('test')==='1';
const bonus=query.get('bonus');
const requestedNode=bonus==='1'?STAR_DOME_REWARD:bonus;
const node=requestedNode&&Object.hasOwn(REWARD_NODES,requestedNode)?REWARD_NODES[requestedNode]:null;
const rewardId=node?requestedNode:STAR_DOME_REWARD;
const ticket=query.has('ticket')?Number(query.get('ticket')):null;
const initialChapter=node||ticket!==null?readChapter(test):null;
const previousReward=ticket!==null?initialChapter?.ticketClaims[ticket]:node?initialChapter?.skinClaims[rewardId]:null;
const official=ticket!==null?rewardProgress(initialChapter).pending.includes(ticket):Boolean(node&&hasBonus(initialChapter,rewardId));
let rewardGranted=false;
const debug=query.has('seed')||query.has('inspect');
const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
let seed=query.has('seed')?Number(query.get('seed'))>>>0:freshSeed();
if(initialChapter){
 const requested=Number(query.get('return'));
 const level=Number.isInteger(requested)&&requested>=1&&requested<=LAST_STAGE?requested:node?.level??initialChapter.recent;
 const backUrl=new URL('./',location.href);
 const challenge=query.get('challenge')==='1';
 if(challenge)backUrl.searchParams.set('challenge','1');
 else backUrl.searchParams.set('level',level);
 if(test)backUrl.searchParams.set('test','1');
 byId('return-link').textContent=challenge?'‹ 返回极限挑战':'‹ 返回第'+level+'关';
 const next=Number(query.get('next'));
 const finishUrl=new URL(backUrl);
 const canContinue=!challenge&&next===level+1&&next<=LAST_STAGE&&(test||next<=initialChapter.unlocked);
 if(canContinue)finishUrl.searchParams.set('level',next);
 byId('finish-chapter').textContent=canContinue?'继续第 '+next+' 关':challenge?'返回极限挑战':'返回地图';
 byId('return-link').href=backUrl.href;
 byId('finish-chapter').href=finishUrl.href;
 if(official||previousReward)byId('mode-label').textContent=(test?'测试奖励 · ':'清风东站 · ')+(ticket!==null?'五局扣罩奖励':node.label+'奖励');
}
const world = new World(byId('station'));
const camera = new T.OrthographicCamera();
camera.near = .1;
camera.far = 57;
world.camera = camera;
world.cutaway(-3.5);
world.finishSign.visible = false;
world.hero.root.position.set(-2.95, 0, 4.9);
world.hero.pose(0);
world.noSmoking(-4.76, -5.65).rotation.y = .2;

const passengers = [
  ['phone', -4.8, 4.42, .16],
  ['queue', 3.85, -11.25, -.8],
  ['chat', 4.32, -12.12, -1.15],
].map(([kind, x, z, turn]) => {
  const actor = world.addActor(kind, x, z);
  actor.root.scale.setScalar(.80);
  actor.root.rotation.y = turn;
  actor.pose(0, {activity:kind});
  return actor;
});

const floorY = .052;
const projection = new T.Group();
const projectionFill = new T.Mesh(new T.CircleGeometry(1, 72), new T.MeshBasicMaterial({
  color: '#52e3dd', transparent: true, opacity: .29, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
}));
const projectionEdge = new T.Mesh(new T.RingGeometry(.986, 1, 72), new T.MeshBasicMaterial({
  color: '#b7fff5', transparent: true, opacity: .95, depthWrite: false,
}));
projection.add(projectionFill, projectionEdge);
projection.rotation.x = -Math.PI / 2;
world.scene.add(projection);

const dome = new T.Group();
dome.name = 'quick-dome-glass';
const glass = new T.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: `
    varying vec3 worldNormal;
    varying vec3 viewer;
    void main() {
      vec4 viewPosition = modelViewMatrix * vec4(position, 1.);
      viewer = isOrthographic ? vec3(0., 0., 1.) : -viewPosition.xyz;
      worldNormal = normalMatrix * normal;
      gl_Position = projectionMatrix * viewPosition;
    }`,
  fragmentShader: `
    varying vec3 worldNormal;
    varying vec3 viewer;
    void main() {
      float facing = max(0., dot(normalize(worldNormal), normalize(viewer)));
      float edge = pow(1. - facing, 3.);
      gl_FragColor = vec4(mix(vec3(.29, .65, .72), vec3(.80, .98, 1.), edge), .10 + .52 * edge);
      #include <colorspace_fragment>
    }`,
});
const profile = [[1, 0], [1, .39], [.99, .52], [.94, .65], [.85, .77], [.70, .88], [.48, .963], [.23, .995], [0, 1]];
const shell = new T.Mesh(new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 72), glass);
shell.renderOrder = 6;
const glassTrim = new T.MeshPhongMaterial({color: '#a5e2e4', shininess: 110});
const rim = new T.Mesh(new T.TorusGeometry(.984, .015, 10, 72), glassTrim);
rim.rotation.x = Math.PI / 2;
rim.position.y = .012;
const knob = new T.Mesh(new T.SphereGeometry(.08, 16, 10), glassTrim);
knob.position.y = 1.045;
const reflection = new T.MeshBasicMaterial({color: '#f6fffa', transparent: true, opacity: .63, depthWrite: false});
const glintPath = new T.CatmullRomCurve3([[-.61,.46,.78],[-.58,.67,.71],[-.50,.80,.66],[-.40,.89,.56]]
  .map(point => new T.Vector3(...point)));
const glint = new T.Mesh(new T.TubeGeometry(glintPath, 16, .012, 5, false), reflection);
glint.renderOrder = 7;
dome.add(shell, rim, knob, glint);
world.scene.add(dome);

const mist = new T.InstancedMesh(new T.PlaneGeometry(1, 1), world.smokeBatch.material.clone(), 36);
mist.material.opacity = 0;
mist.frustumCulled = false;
mist.renderOrder = 5;
world.scene.add(mist);
const mistDummy = new T.Object3D();

const positions = Array.from({length:COVER.population}, () => ({x:0,z:0}));
const actors = positions.map((_, id) => ({
  id: 'dome-smoke-' + id, active: true,
  actor: world.addActor('normal', 0, 0, id % 3),
}));
let plan, state, touch, aim, visibleAim, locked, elapsed, dropAge, landedAt, caught, timerSecond;
let audio = null, landingSound = null;
let muted = false;
try { muted = (localStorage.getItem('air-dome-muted') ?? localStorage.getItem('air-muted')) === '1'; } catch {}

function updateSoundButton() {
  soundButton.textContent = muted ? '音效关' : '音效开';
  soundButton.setAttribute('aria-pressed', String(muted));
}

function unlockSound() {
  if (muted) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(() => {});
  } catch {}
}

function stopSound() {
  if (!landingSound) return;
  try { landingSound.stop(); } catch {}
  landingSound = null;
}

function playLanding() {
  if (muted || audio?.state !== 'running') return;
  const time = audio.currentTime;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.frequency.setValueAtTime(118, time);
  tone.frequency.exponentialRampToValueAtTime(60, time + .09);
  gain.gain.setValueAtTime(.001, time);
  gain.gain.exponentialRampToValueAtTime(.16, time + .012);
  gain.gain.exponentialRampToValueAtTime(.001, time + .145);
  tone.connect(gain).connect(audio.destination);
  tone.start(time);
  tone.stop(time + .15);
  landingSound = tone;
  tone.onended = () => { if (landingSound === tone) landingSound = null; };
}

soundButton.addEventListener('click', () => {
  muted = !muted;
  try { localStorage.setItem('air-dome-muted', muted ? '1' : '0'); } catch {}
  if (muted) stopSound(); else unlockSound();
  updateSoundButton();
});

function aimView() {
  const aspect = innerWidth / innerHeight;
  const frameWidth = Math.max(14.9, 15.2 * aspect);
  camera.left = -frameWidth / 2;
  camera.right = frameWidth / 2;
  camera.top = frameWidth / aspect / 2;
  camera.bottom = -camera.top;
  const cameraX = -.31;
  camera.position.set(cameraX - 2.45, 13.7, 11);
  camera.lookAt(cameraX, .05, aspect > 1 ? -2.4 : -1.45);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  world.renderer.setPixelRatio(Math.min(devicePixelRatio, aspect < 1 ? 1.1 : 1.25));
  world.renderer.setSize(innerWidth, innerHeight);
  redraw = true;
}

function updatePeople(dt, move) {
  if (move) crowdPositions(plan, elapsed, positions);
  for (const [index, source] of actors.entries()) {
    const point = positions[index];
    const {actor} = source;
    if (move && dt > 0) {
      const dx = point.x - actor.root.position.x;
      const dz = point.z - actor.root.position.z;
      const speed = Math.hypot(dx, dz) / dt;
      if (speed > .045) {
        const heading = Math.atan2(dx, dz);
        const offset = heading - actor.root.rotation.y;
        actor.root.rotation.y += Math.atan2(Math.sin(offset), Math.cos(offset)) * Math.min(1, dt * 3.2);
      }
      actor.pose(elapsed + index * .72, {run:Math.min(.31, speed * .43)});
    } else if (!move && dt > 0) actor.pose(elapsed + index * .72);
    actor.root.position.set(point.x, 0, point.z);
    if (source.active && (index + Math.floor(elapsed * 8)) % 2 === 0) world.emitSmoke(source, null, dt * 2);
  }
}

function reset() {
  stopSound();
  state = 'ready';
  elapsed = 0;
  dropAge = 0;
  landedAt = null;
  caught = [];
  touch = null;
  plan = makeCrowd(seed);
  aim = {...COVER.start};
  visibleAim = {...aim, radius:sizeAt(0, plan.phase)};
  locked = null;
  timerSecond = null;
  result.hidden = true;
  controls.hidden = false;
  timer.hidden = true;
  pad.disabled = false;
  pad.textContent = '按住拖动 · 松手扣下';
  delete pad.dataset.held;
  hint.textContent = official ? '完成扣罩，保底一款手套外观。' : '圆圈会变大变小，看准再松手。';
  for (const cloud of world.smokePool) cloud.life = 0;
  crowdPositions(plan, 0, positions);
  for (const [index, source] of actors.entries()) {
    const {actor} = source;
    source.active = true;
    source.smokeAt = index * .009;
    source.puffAt = .2 + index * .027;
    actor.root.scale.setScalar(.70 + index % 3 * .05);
    actor.root.rotation.y = plan.people[index].angle;
    actor.root.position.set(positions[index].x, 0, positions[index].z);
    actor.pose(index * .72);
    world.emitSmoke(source, null, .16);
  }
  redraw = true;
}

function begin(event) {
  if (event.button !== 0 || state !== 'ready') return;
  event.preventDefault();
  unlockSound();
  pad.setPointerCapture(event.pointerId);
  touch = {id:event.pointerId, x:event.clientX, y:event.clientY, width:innerWidth};
  state = 'aiming';
  pad.dataset.held = '';
  hint.textContent = '拖动圆圈，松手就扣。';
  timer.textContent = COVER.holdLimit + ' 秒';
  timer.hidden = false;
}

function drag(event) {
  if (touch?.id !== event.pointerId || state !== 'aiming') return;
  event.preventDefault();
  aim = aimFrom(event.clientX - touch.x, event.clientY - touch.y, touch.width);
}

function clearCapture() {
  const previous = touch;
  touch = null;
  if (previous && pad.hasPointerCapture(previous.id)) pad.releasePointerCapture(previous.id);
}

function release() {
  if (state !== 'aiming') return;
  locked = {...visibleAim};
  state = 'dropping';
  clearCapture();
  timer.hidden = true;
  pad.disabled = true;
  pad.textContent = '扣下！';
  hint.textContent = '';
  delete pad.dataset.held;
}

function cancel() {
  if (state === 'aiming') {
    clearCapture();
    reset();
  }
  stopSound();
}

pad.addEventListener('pointerdown', begin);
pad.addEventListener('pointermove', drag);
pad.addEventListener('pointerup', event => { if (touch?.id === event.pointerId) release(); });
for (const type of ['pointercancel', 'lostpointercapture']) {
  pad.addEventListener(type, event => { if (touch?.id === event.pointerId) cancel(); });
}
addEventListener('blur', cancel);
document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
byId('retry').addEventListener('click', reset);
byId('shuffle').addEventListener('click', () => {
  const previous = seed;
  while (seed === previous) seed = freshSeed();
  if (query.has('seed')) {
    const url = new URL(location.href);
    url.searchParams.set('seed', seed);
    history.replaceState(null, '', url);
  }
  reset();
});

function land() {
  landedAt = elapsed;
  caught = coveredAtLanding(positions, locked);
  for (const index of caught) {
    world.clearSmoke(actors[index].id);
    actors[index].active = false;
  }
  state = 'settling';
  playLanding();
}

function revealGlove(skin,animate){
 const panel=byId('glove-reveal');
 const artwork=panel.querySelector('img');
 artwork.src=wardrobeArt(skin,'item');
 artwork.alt=GLOVE_NAMES[skin];
 panel.hidden=false;
 result.classList.add('reveal-panel');
 if(!animate||reduced.matches)return;
 void artwork.decode().then(()=>panel.classList.add('opening')).catch(()=>{});
 if(!muted&&audio?.state==='running'){
  for(const [i,note] of [440,554,659].entries()){
   const oscillator=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.056;
   oscillator.frequency.value=note;
   gain.gain.setValueAtTime(.0001,t);
   gain.gain.exponentialRampToValueAtTime(.045,t+.015);
   gain.gain.exponentialRampToValueAtTime(.0001,t+.19);
   oscillator.connect(gain).connect(audio.destination);
   oscillator.start(t);oscillator.stop(t+.20);
  }
 }

}
function displayReward(record,animate=false){
  byId('reward-wardrobe').textContent='我的手套';
  byId('reward-wardrobe').href='./gloves.html?collection=1&v=17.3.0';
  byId('reward-wardrobe').hidden=test;
  byId('caught').textContent=record.hits;
  const skin=record.skin??record.fixed?.skin;
  byId('reward').querySelector('b').textContent=skin?GLOVE_NAMES[skin]:'手套已集齐';
  byId('reward-note').textContent=(record.skin?'已收藏':'奖励已发放')+
    (record.boost?' · 大手套增益 +1':'')+(record.fixed?' · 关卡奖励 '+(GLOVE_NAMES[record.fixed.skin]??'大手套增益'):'')+(test?' · 仅保存到测试收藏':'');
  const equip=byId('equip-reward');
  equip.hidden=!skin;
  equip.textContent=readChapter(test).equippedSkin===skin?'已佩戴':'立即戴上';
  equip.disabled=readChapter(test).equippedSkin===skin;
  async function putOn(){
   if(equip.disabled||equip.hidden)return;
   equip.disabled=true;
   const saved=await equipGlove(skin,test);
   equip.textContent=saved?'已佩戴':'保存失败，重试';
   if(saved)byId('finish-chapter').textContent='继续';
   else equip.disabled=false;
  }
  let press;
  equip.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||equip.disabled)return;
   press={id:e.pointerId,x:e.clientX,y:e.clientY};
   equip.setPointerCapture(e.pointerId);
  };
  equip.onpointercancel=()=>{press=null;};
  equip.onlostpointercapture=()=>{press=null;};
  equip.onpointerup=e=>{
   if(press?.id!==e.pointerId)return;
   const moved=Math.hypot(e.clientX-press.x,e.clientY-press.y);
   press=null;
   if(moved<=24){e.preventDefault();void putOn();}
  };
  equip.onclick=e=>{if(e.detail===0)void putOn();};
  if(skin){
  revealGlove(skin,animate);
  byId('reward-wardrobe').hidden=true;
  byId('finish-chapter').classList.replace('primary','secondary');
  byId('finish-chapter').textContent=equip.disabled?'继续':'稍后';
  equip.classList.replace('secondary','primary');
 }
 world.hero.pose(0,{ready:1});

  redraw=true;
}

function showResult() {
  byId('caught').textContent = caught.length;
  controls.hidden = true;
  result.hidden = false;
  byId('reward').hidden=false;
  if (!official) {
    byId('reward').hidden=true;
    return;
  }
  byId('reward').querySelector('b').textContent='手套奖励';
  byId('reward-note').textContent = '正在保存';
  byId('retry').hidden = true;
  byId('shuffle').hidden = true;
  void claimRewards(caught.length,{id:node?rewardId:null,ticket,test}).then(record => {
    rewardGranted=Boolean(record);
    if(record)displayReward(record,true);
    else byId('reward-note').textContent='本次保存失败，返回选关后可重试';
    byId('finish-chapter').hidden = false;
  });
}

function advance(dt) {
  if (state === 'ready' || state === 'result') return;
  if (state === 'aiming') {
    elapsed = Math.min(elapsed + dt, COVER.holdLimit);
    updatePeople(dt, true);
    visibleAim = {...aim, radius:sizeAt(elapsed, plan.phase)};
    const secondsLeft = Math.ceil(COVER.holdLimit - elapsed);
    if (timerSecond !== secondsLeft) {
      timerSecond = secondsLeft;
      timer.textContent = secondsLeft + ' 秒';
    }
    if (secondsLeft === 0) release();
    return;
  }
  if (state === 'dropping') {
    const step = Math.min(dt, COVER.dropSeconds - dropAge);
    elapsed += step;
    dropAge += step;
    updatePeople(step, true);
    if (dropAge >= COVER.dropSeconds) land();
    return;
  }
  elapsed = Math.min(elapsed + dt, landedAt + COVER.settleSeconds);
  updatePeople(dt, false);
  if (elapsed >= landedAt + COVER.settleSeconds) {
    state = 'result';
    showResult();
  }
}

function display() {
  const target = locked ?? visibleAim;
  projection.visible = state === 'ready' || state === 'aiming' || state === 'dropping';
  projection.position.set(target.x, floorY, target.z);
  projection.scale.setScalar(target.radius);
  dome.visible = locked !== null;
  mist.visible = dome.visible && landedAt !== null && caught.length > 0;
  if (!dome.visible) return;

  const age = landedAt === null ? 0 : elapsed - landedAt;
  const fall = dropAge / COVER.dropSeconds;
  const bounce = !reduced.matches && age < .18 ? .11 * Math.sin(age / .18 * Math.PI) : 0;
  const height = Math.max(2.95, target.radius * .97);
  dome.position.set(target.x, floorY + 3.65 * (1 - fall ** 1.56) + bounce, target.z);
  dome.scale.set(target.radius, height, target.radius);
  if (!mist.visible) return;
  const fill = Math.min(1, age * 5);
  mist.material.opacity = fill * Math.min(.65, .27 + caught.length * .034);
  for (let i = 0; i < mist.count; i++) {
    const radius = (i % 6 + 1) / 9.2 * target.radius;
    const angle = i * 2.4 + age * .7;
    mistDummy.position.set(
      target.x + Math.cos(angle) * radius,
      .51 + (i % 8) * .24 + .22 * fill,
      target.z + Math.sin(angle) * radius,
    );
    mistDummy.quaternion.copy(camera.quaternion);
    mistDummy.scale.setScalar((.48 + (i % 4) * .145) * (1 + .40 * fill));
    mistDummy.updateMatrix();
    mist.setMatrixAt(i, mistDummy.matrix);
  }
  mist.instanceMatrix.needsUpdate = true;
}

let redraw = true;
let last = performance.now();
const frames = [];
function frame(now) {
  requestAnimationFrame(frame);
  const gap = Math.max(0, now - last);
  last = now;
  if (document.hidden || (!redraw && (state === 'ready' || state === 'result'))) return;
  if (debug && state === 'aiming') frames.push(gap);
  const dt = Math.min(.066, gap / 1000);
  advance(dt);
  display();
  world.updateEffects(dt);
  world.render();
  redraw = false;
}

if (debug) {
  function framing() {
    const bounds = COVER.aimBounds;
    let extremeX = 0, top = 0, bottom = 0;
    for (const x of [bounds.left,bounds.right]) {
      for (const z of [bounds.far,bounds.near]) {
        for (let i=0;i<32;i++) {
          const angle = i * Math.PI / 16;
          const projected = new T.Vector3(x+COVER.maxRadius*Math.cos(angle),floorY,
            z+COVER.maxRadius*Math.sin(angle)).project(camera);
          extremeX = Math.max(extremeX,Math.abs(projected.x));
          top = Math.max(top,projected.y);
          bottom = Math.min(bottom,projected.y);
        }
      }
    }
    return {extremeX,top,bottom};
  }
  window.airQuickDome = {framing,snapshot: () => ({
    seed, state, elapsed, landedAt,
    visibleAim:{...visibleAim}, locked:locked && {...locked},
    projection:projection.visible ? {x:projection.position.x, z:projection.position.z, radius:projection.scale.x} : null,
    dome:dome.visible ? {x:dome.position.x, y:dome.position.y, z:dome.position.z, radius:dome.scale.x} : null,
    shells:world.scene.children.filter(child => child.name === dome.name && child.visible).length,
    caught:[...caught], people:positions.map(({x,z}) => ({x,z})),
    citizens:passengers.map(({root}) => ({x:root.position.x,z:root.position.z})),
    smoke:mist.visible, muted, official, rewardGranted, frames:frames.slice(-360), drawCalls:world.renderer.info.render.calls,
  })};
}
addEventListener('resize', aimView);
updateSoundButton();
aimView();
reset();
if(previousReward){
 state='result';
 controls.hidden=true;result.hidden=false;
 byId('caught').textContent=previousReward.hits;
 byId('retry').hidden=true;byId('shuffle').hidden=true;
 byId('finish-chapter').hidden=false;
 displayReward(previousReward);
}
requestAnimationFrame(frame);
