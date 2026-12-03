import {World,T} from './manual-runtime/world.js?v=4.0.1';
import {MANUAL,gesture} from './manual-config.js?v=4.0.1';
const $=s=>document.querySelector(s),show=(s,on=true)=>$(s).classList.toggle('hidden',!on);
let world;try{world=new World($('#world'));}catch(e){show('#load-error');throw e;}
let state='home',oldState='ready',time=0,last=performance.now(),drag=null,stroke=null,source=null,residents=[],reaction=-1,readyAge=0,helped=0,restored=new Set(),events=[],outcome=null,muted=false,audio=null,noiseBuffer=null;
try{muted=localStorage.getItem('air-muted')==='1'}catch{}
const hero=world.hero;hero.head.visible=true;hero.body.children[0].visible=true;hero.legs.forEach(l=>l.hip.visible=true);hero.arms[0].group.visible=false;hero.root.position.set(1.03,0,1.06);hero.root.rotation.y=Math.PI;
world.noSmoking(-2.35,-2.0);world.finishSign.visible=false;
const surface=world.renderer.domElement;
function soundUI(){$('#sound').textContent=muted?'♫̸':'♪';$('#sound').setAttribute('aria-label',muted?'开启音效':'关闭音效');}soundUI();
function unlock(){if(muted)return;try{if(!audio){audio=new(window.AudioContext||window.webkitAudioContext)();noiseBuffer=audio.createBuffer(1,audio.sampleRate*.18,audio.sampleRate);const a=noiseBuffer.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.exp(-i/a.length*9);}audio.resume().catch(()=>{});}catch{}}
function sound(heavy){if(muted||!audio)return;const n=audio.createBufferSource(),g=audio.createGain(),filter=audio.createBiquadFilter();n.buffer=noiseBuffer;filter.type='lowpass';filter.frequency.value=heavy?4300:6500;g.gain.value=heavy?.48:.3;n.connect(filter);filter.connect(g);g.connect(audio.destination);n.start();const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime;o.type='triangle';o.frequency.setValueAtTime(heavy?115:190,t);o.frequency.exponentialRampToValueAtTime(45,t+.14);v.gain.setValueAtTime(heavy?.17:.09,t);v.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(v);v.connect(audio.destination);o.start();o.stop(t+.2);if(navigator.vibrate)navigator.vibrate(heavy?24:10);}
function point(){return new T.Vector3(source.actor.root.position.x,1.87,source.actor.root.position.z+.08);}
function reset(approach=false){
 world.clearActors();source={id:'manual-source',actor:world.addActor('heavy',-.15,-.15),smokeAt:0};source.actor.root.rotation.y=.15;
 const bench=world.bench(-1,-1.4,2);bench.position.x=1.3;residents=[0,1].map(i=>{const a=world.addActor('bench',-2.1,-1.1-i*.65);a.root.rotation.y=Math.PI/2;return{id:'manual-passenger-'+i,actor:a,age:0}});drag=null;stroke=null;reaction=-1;helped=0;restored.clear();events=[];outcome=null;readyAge=0;state=approach?'approach':'ready';hero.root.position.set(1.03,0,1.06);hero.root.rotation.set(0,Math.PI,0);source.actor.cigarette.visible=true;show('#manual-start',false);show('#manual-control');show('#pause');show('#pause-screen',false);show('#retry',false);$('#manual-hint').textContent=approach?'走近一点，就在这里。':'按下，拖开，松手出掌。';last=performance.now();
}
function pause(){if(!['ready','approach','striking','recovering'].includes(state))return;oldState=state;if(drag){drag=null;oldState='ready';}state='paused';show('#pause-screen');}
function resume(){if(state!=='paused')return;state=oldState;last=performance.now();show('#pause-screen',false);}
$('#start').onclick=()=>{unlock();reset(true);};$('#retry').onclick=()=>reset();$('#reset').onclick=()=>reset();$('#pause-reset').onclick=()=>reset();$('#pause').onclick=pause;$('#resume').onclick=resume;$('#sound').onclick=()=>{muted=!muted;try{localStorage.setItem('air-muted',muted?'1':'0')}catch{}soundUI();if(!muted)unlock();};
surface.addEventListener('pointerdown',e=>{if(state!=='ready'||drag||e.button>0)return;e.preventDefault();unlock();surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};$('#manual-hint').textContent='方向随你，松手就出掌。';});
surface.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;drag.dx=e.clientX-drag.x;drag.dy=e.clientY-drag.y;});
surface.addEventListener('pointerup',e=>{if(drag?.id!==e.pointerId)return;const g=gesture(drag.dx,drag.dy,innerWidth,innerHeight);stroke={...g,...MANUAL[g.heavy?'heavy':'quick'],age:0,hit:false,holdLeft:0,armSide:1};drag=null;state='striking';$('#manual-hint').textContent='';events.push({kind:'release',...g,at:time});});
function cancel(e){if(drag?.id===e.pointerId){drag=null;$('#manual-hint').textContent='按下，拖开，松手出掌。';events.push({kind:'cancel',at:time});}}
surface.addEventListener('pointercancel',cancel);surface.addEventListener('lostpointercapture',cancel);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});addEventListener('blur',pause);addEventListener('keydown',e=>{if(e.code==='Escape')state==='paused'?resume():pause();});
function hit(){reaction=0;outcome={...stroke};source.actor.cigarette.visible=false;world.clearSmoke(source.id);world.impact(point(),stroke.heavy);sound(stroke.heavy);const gap=hero.palmPosition(1).distanceTo(point());events.push({kind:'contact',side:stroke.side,heavy:stroke.heavy,power:stroke.power,palmGap:gap,at:time});state='recovering';show('#retry');$('#manual-hint').textContent='烟停了，给他们一点好空气。';}
function poseArm(){
 hero.pose(time,{attack:stroke,target:stroke?point():null});
 if(drag){const g=gesture(drag.dx,drag.dy,innerWidth,innerHeight),arm=hero.arms[1];hero.body.rotation.y=-g.side*g.power*.48;arm.shoulder.rotation.set(.3+g.power*.3,0,-.48-g.power*.5);arm.elbow.rotation.x=-.9;arm.wrist.rotation.y=-g.side*.25;}
}
function update(dt){
 if(state==='approach'){readyAge+=dt;if(readyAge>=MANUAL.approachSeconds){state='ready';$('#manual-hint').textContent='按下，拖开，松手出掌。';}}
 if(stroke){if(stroke.holdLeft>0)stroke.holdLeft=Math.max(0,stroke.holdLeft-dt);else{const next=stroke.age+dt;if(!stroke.hit&&next>=stroke.impact){stroke.age=stroke.impact;stroke.hit=true;poseArm();hit();stroke.holdLeft=stroke.hold;}else stroke.age=next;if(stroke.age>=stroke.duration)stroke=null;}}
 poseArm();
 if(reaction<0){source.actor.pose(time);world.emitSmoke(source,new T.Vector3(-2.1,1.5,-1.2),dt);}
 else{
  reaction+=dt;const h=outcome.heavy,flight=Math.max(0,reaction-.105),u=Math.min(1,flight/(h?.72:.38));
  source.actor.root.position.x=-.15+outcome.side*(h?1.15:.38)*u;source.actor.root.position.z=-.15-(h?.65:.25)*u;
  source.actor.root.position.y=flight<(h?.72:.38)?Math.sin(u*Math.PI)*(h?1.0+outcome.lift*.3:.10):0;
  source.actor.root.rotation.z=flight<(h?.72:.38)?-outcome.side*Math.sin(u*Math.PI)*(h?.85:.1):0;
  source.actor.root.rotation.y=.15+outcome.side*Math.sin(u*Math.PI)*(h?.6:.12);
  source.actor.pose(time,{hitAge:reaction<1.1?reaction:-1,hitSide:outcome.side,heavy:h});
 }
 for(const c of residents){if(reaction<.12)c.actor.pose(time,{affected:true});else{c.age+=dt;const k=T.MathUtils.smoothstep(c.age,0,.65);c.actor.root.position.x=T.MathUtils.lerp(-2.1,-2.8,k);c.actor.pose(time,{recover:k,sit:k});if(c.age>=.65&&!restored.has(c.id)){restored.add(c.id);helped=restored.size;events.push({kind:'passenger-restored',id:c.id,at:time});$('#manual-hint').textContent=`这一掌，让 ${helped} 位乘客不用再躲。`;}}}
}
function camera(){const approach=state==='home'?1:state==='approach'?1-Math.min(1,readyAge/MANUAL.approachSeconds):0;world.camera.fov=innerWidth<700?76:54;world.camera.position.set(.65,3.15,5.1+approach*.8);world.camera.lookAt(-.40,1.05,-.45);world.camera.updateProjectionMatrix();world.cutaway(2);world.finishSign.visible=false;}
function frame(now){requestAnimationFrame(frame);const elapsed=Math.max(0,(now-last)/1000);last=Math.max(last,now);if(document.hidden)return;const dt=state==='paused'?0:Math.min(elapsed,.05);time+=dt;if(dt)update(dt);camera();world.updateEffects(dt);world.render();}
addEventListener('resize',()=>{world.resize();camera();});
window.airManual={snapshot:()=>({state,power:drag?gesture(drag.dx,drag.dy,innerWidth,innerHeight).power:outcome?.power||0,dragging:!!drag,stroke:stroke?{side:stroke.side,heavy:stroke.heavy,age:stroke.age}:null,outcome:outcome?{side:outcome.side,heavy:outcome.heavy,power:outcome.power}:null,helped,ids:[...restored],reaction,target:{x:source.actor.root.position.x,y:source.actor.root.position.y,z:source.actor.root.position.z,cigarette:source.actor.cigarette.visible},events:[...events],drawCalls:world.renderer.info.render.calls,geometryCount:world.renderer.info.memory.geometries,triangles:world.renderer.info.render.triangles})};
reset();state='home';show('#manual-control',false);show('#manual-start');show('#pause',false);$('#start').disabled=false;$('#start').textContent='自己挥这一掌';show('#loading-note',false);requestAnimationFrame(frame);
