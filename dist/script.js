const time = document.querySelector('time');
const clock = new Intl.DateTimeFormat('en-GB', {
  hour:'2-digit', minute:'2-digit', second:'2-digit'
});
function tick() {
  time.textContent = clock.format(new Date());
}
tick();
setInterval(tick,1000);

const moon = document.querySelector('#moon');
const toggle = document.querySelector('button');
function showMoon(open) {
  moon.hidden = !open;
  toggle.setAttribute('aria-expanded',String(open));
}
showMoon(location.hash === '#moon');
toggle.onclick = () => showMoon(moon.hidden);
window.addEventListener('keydown', event => {
  if (event.key === 'Escape') showMoon(false);
});

import { OrbitControls } from './assets/OrbitControls.js';
import * as T from './assets/three.module.js';

const canvas = document.querySelector('canvas');
const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true});
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(32,1,.1,60);
const positions = [];
const colors = [];
const up = new T.Vector3(0,1,0);
const vec = a => new T.Vector3(...a);
function point(x,y,z,light) {
  positions.push(x,y,z);
  const red = light*(.25+Math.random()*.75);
  colors.push(red,red*.004,red*.001);
}
function oval(center,radii,count,light=1,tilt=0) {
  const [x,y,z]=center;
  const [rx,ry,rz]=radii;
  for(let i=0;i<count;i++){
    const v=Math.random()*2-1;
    const angle=Math.random()*Math.PI*2;
    const r=Math.sqrt(1-v*v);
    const a=rx*r*Math.cos(angle), b=ry*v;
    point(x+a*Math.cos(tilt)-b*Math.sin(tilt),y+a*Math.sin(tilt)+b*Math.cos(tilt),z+rz*r*Math.sin(angle),light);
  }
}
function rod(start,end,radius,count,light=1,tip=radius) {
  const axis=vec(end).sub(vec(start));
  const length=axis.length();
  const rotation=new T.Quaternion().setFromUnitVectors(up,axis.normalize());
  const p=new T.Vector3();
  for(let i=0;i<count;i++){
    const t=Math.random(), a=Math.random()*Math.PI*2;
    const r=radius+(tip-radius)*t;
    p.set(r*Math.cos(a),length*t,r*Math.sin(a)).applyQuaternion(rotation);
    point(start[0]+p.x,start[1]+p.y,start[2]+p.z,light);
  }
}
function box(center,size,count,light=1) {
  const [w,h,d]=size;
  const total=w*h+h*d+w*d;
  for(let i=0;i<count;i++){
    const face=Math.random()*total;
    const axis=face<h*d?0:face<h*d+w*d?1:2;
    const p=center.map((c,j)=>c+size[j]*(j===axis?(Math.random()<.5?-.5:.5):Math.random()-.5));
    point(...p,light);
  }
}
function layer(opacity,size) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const material=new T.PointsMaterial({vertexColors:true,size,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});
  const points = new T.Points(geometry,material);
  scene.add(points);
  positions.length=0;
  colors.length=0;
  return points;
}
// Office chair, five caster legs and a mesh back.
oval([-1.18,.99,0],[.57,.105,.54],4500,.55);
rod([-1.18,.1,0],[-1.18,.99,0],.067,1300);
for(let i=0;i<5;i++){
  const a=i*2*Math.PI/5;
  const foot=[-1.18+.57*Math.cos(a),.09,.57*Math.sin(a)];
  rod([-1.18,.23,0],foot,.035,480,.7);
  oval(foot,[.075,.08,.075],300,.55);
}
rod([-1.51,.94,0],[-1.78,1.9,0],.045,900);
oval([-1.74,1.73,0],[.097,.62,.52],8000,.48,.13);
// Posed CC0 MakeHuman mesh, sampled at 5,000 coordinate units per scene unit.
const response = await fetch('./assets/seated.bin');
const body = new Int16Array(await response.arrayBuffer());
for (let i=0; i<body.length; i+=3) {
  point(body[i]/5000, body[i+1]/5000, body[i+2]/5000, .72);
}
layer(.23,.007);
// Desk and open laptop.
box([.68,1.545,0],[1.97,.075,3.55],24000,.46);
for(const z of [-1.63,1.63]){
  for(const x of [-.18,1.54]) box([x,.75,z],[.07,1.5,.07],1800,.62);
}
layer(.41,.009);
box([.105,1.603,0],[.86,.04,1.22],5300,.8);
box([-.198,1.626,0],[.19,.006,.36],460,.6);
for(let row=0;row<6;row++) {
  for(let key=0;key<14;key++) {
    box([-.028+row*.079,1.635,(key-6.5)*.078],[.067,.019,.066],45);
  }
}
rod([.52,1.635,-.56],[.52,1.635,.56],.022,740);
const lidStart=positions.length;
// Thin bezel and rows of text on the tilted display.
for(const z of [-.6,.6]) box([0,.405,z],[.032,.81,.024],1100);
for(const y of [.02,.80]) box([0,y,0],[.032,.034,1.21],1600);
box([0,.405,0],[.006,.76,1.17],2700,.24);
function tiltLid(start) {
  for (let i=start;i<positions.length;i+=3) {
    const x=positions[i], y=positions[i+1];
    positions[i]=.52+x*Math.cos(.29)+y*Math.sin(.29);
    positions[i+1]=1.635+y*Math.cos(.29)-x*Math.sin(.29);
  }
}
tiltLid(lidStart);
layer(.91,.012);

for(let row=0;row<15;row++){
  const left=-.51+(row%4)*.042;
  const width=.19+.47*(.5+.5*Math.sin(row*8));
  box([-.012,.729-row*.044,left+width/2],[.002,.01,width],150,.92);
}
tiltLid(0);
const screenCode = layer(.91,.012);
const screenHinge = new T.Vector3(.52,1.635,0);
const screenNormal = new T.Vector3(-Math.cos(.29),Math.sin(.29),0);

// Room corner, floorboards and skirting.
box([0,0,0],[8,.01,7],34000,.33);
box([3,2.35,0],[.01,4.7,7],54000,.28);
box([0,2.35,-3.5],[6,4.7,.01],52000,.28);
for(let x=-3;x<=3;x+=.45) rod([x,0,-3.5],[x,0,3.5],.005,900,.45);
box([2.96,.09,0],[.06,.18,7],3800);
box([0,.09,-3.46],[6,.18,.06],3600);
rod([3,0,-3.5],[3,4.7,-3.5],.012,1700);
// Recessed window, sill and slatted blind.
for(const x of [-.98,.28,1.54]) box([x,2.65,-3.43],[.065,2.5,.1],2400);
for(const y of [1.4,2.57,3.9]) box([.28,y,-3.43],[2.58,.06,.1],2100);
box([.28,1.36,-3.34],[2.78,.09,.32],4000);
for(let i=0;i<9;i++) box([.28,3.88-i*.095,-3.29],[2.6,.021,.09],1050,.72);
// Bookcase against the far wall.
for(const z of [-2.9,-1.16]) box([2.68,1.84,z],[.54,3.68,.07],4100);
for(let level=0;level<=5;level++){
  const y=.12+level*.7;
  box([2.68,y,-2.03],[.54,.055,1.78],2700);
  if(level===5) break;
  for(let j=0;j<10;j++){
    const h=.32+.26*Math.random();
    box([2.64,y+.03+h/2,-2.76+j*.136],[.38,h,.115],620,.68);
  }
}
// Articulated reading lamp.
oval([1.18,1.62,1.19],[.23,.04,.23],1500);
rod([1.18,1.63,1.19],[1.43,2.28,1.19],.025,950);
rod([1.43,2.28,1.19],[.95,2.64,1.19],.025,950);
rod([.95,2.64,1.19],[.79,2.39,1.12],.072,3300,1,.22);
oval([.81,2.42,1.12],[.082,.082,.082],700);
layer(.64,.014);
const controls = new OrbitControls(camera,canvas);
controls.target.set(.24,1.89,0);
controls.minDistance=1.5;
controls.maxDistance=24;
controls.enableDamping=!matchMedia('(prefers-reduced-motion: reduce)').matches;

const label=document.querySelector('#position');
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  label.textContent=w+' × '+h;
}
resize();
const distance=Math.max(5.15,3.95/camera.aspect);
camera.position.copy(controls.target).add(new T.Vector3().setFromSphericalCoords(distance,Math.PI/2-.34,-1.02));
controls.update();
window.addEventListener('resize',resize);

const screenToCamera = new T.Vector3();
const data = document.querySelector('.data');
const projected = new T.Vector3();
renderer.setAnimationLoop(()=>{
  controls.update();
  screenCode.visible=screenToCamera.subVectors(camera.position,screenHinge).dot(screenNormal)>0;
  camera.updateMatrixWorld();
  projected.set(-.85,2.64,0).project(camera);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const headX = (projected.x+1)*width/2;
  const headY = (1-projected.y)*height/2;
  const gap = Math.max(22,width*.035);
  const left = headX > data.offsetWidth+gap+12;
  const x = left ? headX-gap-data.offsetWidth : headX+gap;
  const y = headY-data.offsetHeight*.75;
  data.style.visibility = Math.abs(projected.x)<1 && Math.abs(projected.y)<1 && projected.z<1 ? 'visible' : 'hidden';
  data.style.textAlign = left ? 'right' : 'left';
  data.style.transform = 'translate('+T.MathUtils.clamp(x,12,width-data.offsetWidth-12)+'px,'+T.MathUtils.clamp(y,12,height-data.offsetHeight-64)+'px) rotate('+(left?-9:9)+'deg)';
  renderer.render(scene,camera);
});
