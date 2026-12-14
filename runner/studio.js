import {T} from '../world.js?v=18.0.0';
import {Actor} from '../actors.js?v=17.1.0';
import {dressRunner} from './model.js?v=19.1.0';
const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,60);
const hero=new Actor('hero'),sync=dressRunner(hero);
scene.add(hero.root);
scene.add(new T.HemisphereLight(0xfffcf3,0xffe4cc,1.74));
function light(color,x,y,z,intensity){
 const sun=new T.DirectionalLight(color,intensity);sun.position.set(x,y,z);scene.add(sun);
}
light(0xfff9ea,-4,6,3,2.02);light(0xe8fffa,1,4,-3,2.1);
light(0xfff3e0,4,1,1,.46);
const texture=document.createElement('canvas');texture.width=texture.height=128;
const ctx=texture.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
grad.addColorStop(0,'#54321147');grad.addColorStop(1,'#63341100');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
const shadow=new T.Mesh(new T.PlaneGeometry(1.5,.85),new T.MeshBasicMaterial({map:new T.CanvasTexture(texture),transparent:true,depthWrite:false}));
shadow.rotation.x=-Math.PI/2;scene.add(shadow);
const buttons=[...document.querySelectorAll('nav div:first-child button')],freeze=document.getElementById('freeze');
let yaw=0,action=0,t=0,playing=false,last=0,frameId;
function draw(){
 hero.root.rotation.y=Math.PI;
 const swung=action===2||action===3,side=action===2?-1:1;
 const age=playing?t%.48:.053;
 const swings=[null,null];
 if(swung&&age<.22)swings[side>0?1:0]={side,age,impact:.053,prepare:.015,duration:.22,targetPoint:new T.Vector3(side*1.44,1.38,-.26)};
 const jump=action===4?(playing?t%1:.49):0;
 const phase=playing?t*8:action===2?.37:3.51;
 hero.rig.position.z=0;hero.root.position.y=.38*4*jump*(1-jump);
 hero.pose(t,{run:action?1:0,groundedStride:!!action,stridePhase:phase,swings,jumpProgress:action===4?jump:-1,jumpOffset:hero.root.position.y});
 if(action===1){
  hero.body.rotation.x=.225;
  for(const a of hero.arms){a.shoulder.rotation.x=-a.side*Math.sin(phase)*1.18;a.elbow.rotation.x=-.83;a.wrist.rotation.x=.37;}
 }
 if(!action){
  hero.body.rotation.x=0;
  for(const a of hero.arms){a.shoulder.rotation.set(0,0,a.side*.32);a.elbow.rotation.set(0,0,0);a.wrist.rotation.set(0,Math.PI,0)}
  for(const l of hero.legs)l.hip.rotation.z=l.side*.085;
 }
 sync(0,swings,hero.root.position.y,action?phase:null);
 const height=action===4?2.72:2.23;
 const ratio=innerWidth/innerHeight;
 const margin=innerHeight>510?1-211/innerHeight:1;
 const h=Math.max(height/margin,(swung?3.7:action===4?3.62:2.34)/ratio);
 camera.top=h/2;camera.bottom=-h/2;camera.left=-h*ratio/2;camera.right=-camera.left;
 const cy=(action===4?1.14:.94)-(innerHeight>510?44*h/innerHeight:0);
 const tilt=swung?.48:action===4?.49:.09;
 const centerX=swung?side*.47:0;
 camera.position.set(centerX+Math.sin(yaw)*7,cy+7*tilt,Math.cos(yaw)*7);camera.lookAt(centerX,cy,0);camera.updateProjectionMatrix();
 renderer.render(scene,camera);
}
function resize(){renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight,false);draw()}
function choose(i){action=i;t=0;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));draw()}
buttons.forEach((b,i)=>b.onclick=()=>choose(i));
let anchor;
canvas.onpointerdown=e=>{anchor=[yaw,e.clientX];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(anchor){yaw=anchor[0]-(e.clientX-anchor[1])*5/innerWidth;draw()}};
canvas.onlostpointercapture=()=>anchor=null;
document.querySelector('#spin').onclick=canvas.ondblclick=()=>{yaw+=Math.PI;draw()};
function frame(now){if(!playing)return;t+=Math.min(.05,(now-last)/1000);last=now;draw();frameId=requestAnimationFrame(frame)}
freeze.onclick=()=>{cancelAnimationFrame(frameId);playing=!playing;freeze.textContent=playing?'定格':'播放动作';if(playing){last=performance.now();if(!action)choose(1);frameId=requestAnimationFrame(frame)}};
window.addEventListener('resize',resize);resize();choose(0);

