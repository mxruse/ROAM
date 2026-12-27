'use strict';
const $=id=>document.getElementById(id);
const symbols={
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',long:'M2 12h19m-6-6 6 6-6 6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6M18.4 18.4 20 20M4 20l1.6-1.6M18.4 5.6 20 4',
 cloud:'M7 18a5 5 0 0 1-.5-10 6.5 6.5 0 0 1 12.2 2A4 4 0 0 1 18 18Z',rain:'M6 15a4.2 4.2 0 0 1 0-8.2A6 6 0 0 1 17.6 8a3.5 3.5 0 0 1 .6 7M10 14l-2 4m6-4-3 7m6-4-2 4',
 mist:'M3 6h12m3 0h3M5 10h16M2 14h6m3 0h8M5 18h15',
 snow:'M12 1v22M3 6.5l18 11M3 17.5l18-11M9 3l3 3 3-3M9 21l3-3 3 3M3 10l4-1-1-4M18 19l-1-4 4-1M6 19l1-4-4-1M18 5l-1 4 4 1',
 volume:'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 5q6 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
 fullscreen:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3v.2',
 orbit:'M8 5a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0ZM12 4v2M5 11q-7 3 1 6c4 1 8 1 12 0q8-3 1-6M9 15l3 3-3 3',
 camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1.2 7',pause:'M8 5v14M16 5v14',
 close:'M5 5l14 14M19 5 5 19'
};
function icon(key){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(key==='pause'?3:1.75)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[key]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon)));
const labels={season:['春','夏','秋','冬'],weather:['晴朗','多云','降雨','浓雾','飘雪'],camera:['追尾视角','远景跟随','引擎盖视角','前杠视角','驾驶舱视角'],country:['英国 · 科茨沃尔德','瑞士 · 伯尔尼高地']};
const state={country:1,car:0,season:1,weather:0,hour:15.8,auto:true,assist:true,sound:true,quality:2,cam:4,menu:true,started:false};
const keys=new Set(),up=vec(0,1,0);
const audio=new DriveAudio(),fx=createFX(),models=[];
let finishLens,renderer,cam,scene,world,climate,setLand,scenery,roadside,vehicle,phys,surface,cube,cubeCam,headlight,beams,brakeSpill;
let yawCam=0,orbit=0,orbitPitch=0,drag=null,distance=0,lap=0,lapTime=0,gate=0,lapOK=true,runTime=0,hint=0,timer,accum=0,prev=0;
let autoTimer=0,autoStep=0,captureHour=0,reflectTime=0,reflectAt=vec(),needsReflection=true,freeze=false,weatherState={},shadowBudget=0,lastBump=-5,readyForInput=false;
let collGrid=new Map(),particles,skipNext=false;
function toast(s,time=2000){$('toast').textContent=s;$('toast').style.opacity=1;clearTimeout(timer);timer=setTimeout(()=>$('toast').style.opacity=0,time)}
function clockText(){let mins=Math.round(state.hour*60);return String(floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')}
function lapString(t){return floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')}
function refreshUI(){
 const b=state.car;
 $('make').textContent=b?'BMW  /  宝马':'PORSCHE  /  保时捷';
 $('model').textContent=b?'M3 Touring':'911 GT3 RS';
 $('count').textContent=b?'02 / 02':'01 / 02';
 $('specs').innerHTML=b?'<span><em>3.0 L</em> 直列六缸双涡轮</span><span><em>8</em> 速 AT</span><span>四轮驱动</span>':'<span><em>4.0 L</em> 水平对置六缸</span><span><em>7</em> 速 PDK</span><span>后轮驱动</span>';
 for(const key of ['country','season','weather']){
   for(const el of $(key).children){
     el.classList.toggle('chosen',+el.dataset.val===state[key]);
     el.setAttribute('aria-pressed',+el.dataset.val===state[key]);
   }
 }
 $('hour').value=state.hour;
 $('clockReadout').innerHTML=icon('clock')+clockText();
 $('sound').innerHTML=icon(state.sound?'volume':'mute');
 $('assist').setAttribute('aria-pressed',state.assist);$('auto').setAttribute('aria-pressed',state.auto);
 $('quality').textContent='画质 · '+['流畅','均衡','高'][state.quality];
 $('region').textContent=state.country?'伯尔尼高地':'科茨沃尔德';
 $('area').textContent=labels.country[state.country];
 $('mileage').textContent='路网 '+(world.total/1000).toFixed(2)+' km　/　'+(state.country?'靠右行驶':'靠左行驶');
 $('routeLine').textContent=state.country?'BERNESE OBERLAND':'COTSWOLDS';
 $('goText').textContent=state.started?'继续漫游':'开始漫游';
 $('engine').textContent=b?'M3 TOURING':'911 GT3 RS';
 drawMap(true);
}
function fit(){
 if(!renderer)return;
 let w=innerWidth,h=innerHeight,r=Math.min(devicePixelRatio,[1,1.25,1.6][state.quality],sqrt([950000,1750000,3260000][state.quality]/(w*h)));
 renderer.setPixelRatio(r);renderer.setSize(w,h);cam.aspect=w/h;cam.clearViewOffset();
 if(state.menu){
    const vertical=h>w*1.07;
    cam.setViewOffset(w,h,vertical?0:-w*(w/h>1.6?.158:.185),vertical?h*.28:0,w,h);
 }
 cam.updateProjectionMatrix();
}
function newScene(){
 if(scene){
   releaseSeat();
   scene.remove(vehicle.group);
   scenery.dispose();
   scene.environment=null;
   const disposed=new Set();
   function release(o){if(o&&o.dispose&&!disposed.has(o)){disposed.add(o);o.dispose()}}
   scene.traverse(o=>{if(o.isInstancedMesh)release(o);release(o.geometry);if(o.material){release(o.material.map);release(o.material)}if(o.shadow)release(o.shadow)});
   if(setLand.dispose)setLand.dispose();
   cube.dispose();
 }
 scene=new T.Scene();
 world=makeRoute(state.country);
 setLand=buildLand(scene,world,fx);setLand(state.season);
 climate=makeWeather(scene,world,fx,renderer);
 scenery=buildScenery(scene,world);scenery.setSeason(state.season);
 roadside=buildRoadside(scene,world);
 collGrid.clear();
 for(const c of [...scenery.colliders,...roadside.colliders]){
    const r=c.r+3;
    for(let i=floor((c.x-r)/15);i<=floor((c.x+r)/15);i++)for(let j=floor((c.z-r)/15);j<=floor((c.z+r)/15);j++){
      const code=i*1024+j;
      if(!collGrid.has(code))collGrid.set(code,[]);
      collGrid.get(code).push(c);
    }
 }
 beams=[-1,1].map(side=>{
    const spot=new T.SpotLight(0xfff6ec,0,69,.436,.74,1.52);
    scene.add(spot,spot.target);return spot;
 });
 headlight=beams[0];
 brakeSpill=new T.PointLight(0xf91b09,0,3.4,1.84);scene.add(brakeSpill);
 cube=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 cubeCam=new T.CubeCamera(.4,4100,cube);
 particles=makeEffects(scene);
 prevS=0;lapMoving=false;distance=lap=lapTime=runTime=autoTimer=autoStep=0;gate=1;lapOK=true;state.started=false;
 spawn(true);
 weatherState=climate.apply(state,-1,vehicle.group.position,cam);pose();
 needsReflection=true;skipNext=true;
}
function ground(){
 const {x,z,yaw}=phys,q=world.closest(x,z),rx=cos(yaw),rz=-sin(yaw),h=world.height;
 const grade=(h(x+rz*1.28,z-rx*1.28)-h(x-rz*1.28,z+rx*1.28))/2.56;
 const bank=(h(x+rx*.85,z+rz*.85)-h(x-rx*.85,z-rz*.85))/1.7;
 const offroad=smooth(q.width-.17,q.width+1.23,q.dist);
 return {q,rx,rz,grade,bank,offroad,grip:weatherState.grip||1,y:h(x,z)+.041-offroad*.073};
}
function pose(){
 const {x,z,yaw,heave,pitch,roll}=phys;
 const {y,grade,bank}=surface;
 const g=vehicle.group;
 g.position.set(x,y+max(-.036,heave),z);
 g.rotation.set(Math.atan(grade)+pitch,yaw,Math.atan(bank)+roll,'YXZ');
 vehicle.wheels.forEach((w,i)=>{
    let wheel=phys.wheels[i];w.rotation.set(wheel.spin%TAU,wheel.steer,0,'YXZ');
    if(!w.userData.home)w.userData.home=w.position.y;
    w.position.y=w.userData.home-phys.heave+pitch*w.position.z-roll*w.position.x;
 });
 vehicle.brakes.emissiveIntensity=phys.braking>.08?4:.95;
 vehicle.lamps.emissiveIntensity=weatherState.light<.62?4.0:1.6;
 const {rz,rx}=surface;
 const dim=clamp(1.22-(weatherState.light||0)*1.6+fx.mist.value*.53+fx.cloud.value*.34);
 for(let i=0;i<2;i++){
    const lamp=beams[i],d=i===0?-1:1;
    const len=state.car?2.43:2.15;
    lamp.position.set(x+rz*len+rx*d*.662,y+.654+grade*len+bank*d*.662,z-rx*len+rz*d*.662);
    const aim=d*2.48-phys.steer*6.8;
    lamp.target.position.set(x+rz*23+rx*aim,y+grade*23-.41+phys.pitch*10,z-rx*23+rz*aim);
    lamp.intensity=307*dim;
 }
 const tailLen=state.car?2.68:2.52;
 brakeSpill.position.set(x-rz*tailLen,y+.46-grade*tailLen,z+rx*tailLen);
 brakeSpill.intensity=(.15+dim*.77+phys.braking*2.2)*(.62+.75*fx.wet.value);
}
function spawn(start=false,here=false){
 releaseSeat();
 let old=phys;
 if(vehicle)scene.remove(vehicle.group);
 if(!models[state.car])models[state.car]=makeCar(state.car);
 vehicle=models[state.car];vehicle.setCountry?.(state.country);scene.add(vehicle.group);
 phys=new DrivePhysics(state.car);
 const lane=state.country?1.81:-1.81;
 if(start){
    let p=world.at(0,lane);
    phys.reset(p.x,p.z,p.yaw);
 }else if(here){
    phys.reset(old.x,old.z,old.yaw);
 }else{
    let q=world.closest(old.x,old.z),flip=cos(old.yaw-q.yaw)<0?-1:1;
    let p=world.paths[q.road].at(q.s,flip*lane*.89);
    phys.reset(p.x,p.z,p.yaw+(flip<0?Math.PI:0));
 }
 yawCam=phys.yaw;surface=ground();pose();
 orbit=orbitPitch=0;needsReflection=true;
 if(!start){gate=0;lapOK=false;lapTime=0;prevS=0}
}
function setCar(b){
 state.car=b;spawn(!state.started,true);refreshUI();
 if(!state.menu)toast(b?'BMW M3 Touring · 四轮驱动':'Porsche 911 GT3 RS · 后轮驱动');
}
function setClimate(key,value,notify=true){
 state[key]=value;
 if(key==='season'){setLand(value);scenery.setSeason(value);skipNext=true}
 if(state.menu)weatherState=climate.apply(state,-1,vehicle.group.position,cam);
 reflectTime=fx.clock.value+(state.menu?.07:1.4);
 refreshUI();if(notify&&!state.menu)toast(labels[key][value]+(key==='season'?'季':''));
}
function toggleMenu(menu){
 if(menu===state.menu)return;
 state.menu=menu;keys.clear();drag=null;
 if(menu)audio.update(.016,state.car,phys,{active:false});
 if(!menu){if(state.sound)audio.unlock();hint=state.started?0:7;state.started=true}
 document.body.classList.toggle('inmenu',menu);
 if(menu)document.body.classList.remove('hiddenHUD');
 orbit=orbitPitch=0;accum=0;yawCam=phys.yaw;skipNext=true;
 fit();refreshUI();
}
function setCam(){selectView((state.cam+1)%5)}
function resetCar(){spawn(false);toast('已回到最近的道路')}
let mirrorTarget,reflector;
fx.reflMap=uni(null);fx.reflProj=uni(new T.Matrix4());fx.mirror=uni(0);
function reflections(){
 fx.mirror.value=0;
 const wet=fx.wet.value>.08&&fx.frost.value<.91;
 const lake=state.country===1&&hypot(phys.x-218,phys.z+14)<510;
 if(!state.quality||(!wet&&!lake))return;
 if(!reflector){
    reflector=new T.PerspectiveCamera();
    mirrorTarget=new T.WebGLRenderTarget(640,360,{type:T.HalfFloatType,depthBuffer:true});
    fx.reflMap.value=mirrorTarget.texture;
 }
 let width=state.quality===2?1024:512;
 mirrorTarget.setSize(width,Math.round(width/cam.aspect));
 const {grade,bank,rx,rz}=surface;
 const normal=wet?vec(-rx*bank-rz*grade,1,-rz*bank+rx*grade).normalize():vec(0,1,0);
 const origin=wet?vehicle.group.position.clone().setY(surface.y):vec();
 const d=cam.position.clone().sub(origin).dot(normal);
 if(d<.08)return;
 const refl=reflector;
 refl.position.copy(cam.position).addScaledVector(normal,-2*d);
 refl.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal);
 const dir=cam.getWorldDirection(vec()).reflect(normal);
 refl.lookAt(refl.position.clone().add(dir));
 refl.projectionMatrix.copy(cam.projectionMatrix);refl.projectionMatrix.elements[8]*=-1;
 refl.projectionMatrixInverse.copy(refl.projectionMatrix).invert();refl.updateMatrixWorld();
 fx.reflProj.value.multiplyMatrices(refl.projectionMatrix,refl.matrixWorldInverse);
 const flag=renderer.shadowMap.autoUpdate;
 renderer.shadowMap.autoUpdate=false;
 climate.sky.position.copy(refl.position);
 fx.landGroup.visible=false;
 renderer.setRenderTarget(mirrorTarget);renderer.render(scene,refl);renderer.setRenderTarget(null);
 climate.sky.position.copy(cam.position);
 renderer.shadowMap.autoUpdate=flag;fx.landGroup.visible=true;
 fx.mirror.value=wet?1:-1;
}
function capture(){
 fx.mirror.value=0;
 const active=vehicle.group.visible;
 vehicle.group.visible=false;
 const flag=renderer.shadowMap.autoUpdate;
 renderer.shadowMap.autoUpdate=false;
 const oldSky=climate.sky.position.clone();climate.sky.position.copy(vehicle.group.position);
 cubeCam.position.copy(vehicle.group.position);cubeCam.position.y+=1.34;
 scene.environment=null;cubeCam.update(renderer,scene);scene.environment=cube.texture;
 climate.sky.position.copy(oldSky);vehicle.group.visible=active;renderer.shadowMap.autoUpdate=flag;
 reflectAt.copy(vehicle.group.position);
 needsReflection=false;reflectTime=0;captureHour=state.hour;
}
function aimCamera(dt){
 const speed=abs(phys.speed),p=vehicle.group.position,mode=state.cam,menu=state.menu;
 let delta=phys.yaw-yawCam;
 const turn=atan2(sin(delta),cos(delta));
 yawCam+=turn*(1-exp(-dt*9.4));
 if(!drag&&!menu){orbit*=exp(-dt*6);orbitPitch*=exp(-dt*6)}
 const heading=menu?phys.yaw:(mode>1?phys.yaw:yawCam);
 const look=heading+orbit;
 if(driverCamera(dt))return;
 vehicle.group.visible=menu||mode!==3;
 const pitch=Math.atan(surface.grade);
 let target=p.clone(),v=vec();
 if(menu){
   const portrait=innerHeight>innerWidth*1.07;
   let f=clamp(1.57/cam.aspect,1,1.36);
   const dist=(state.car?7.63:7.1)*(portrait?max(1,1.05/cam.aspect):f);
   const angle=look-.74+.065*sin(fx.clock.value*.19);
   cam.fov=42;
   const elev=.209+orbitPitch;
   v.set(sin(angle)*dist*cos(elev),dist*sin(elev),cos(angle)*dist*cos(elev));
   target.y+=.865+(state.car?.06:0);
 }else if(mode<2){
   const far=mode===1;
   const z=(far?8.75:6.16)+.42*clamp(speed/48),h=(far?3.77:2.18)+.23*clamp(speed/46)+orbitPitch*5;
   v.set(sin(look)*z,h-z*sin(pitch)*cos(orbit),cos(look)*z);
   target.x-=sin(look)*4.2;target.z-=cos(look)*4.2;
   target.y+=1.06+sin(pitch)*4.2*cos(orbit);
   cam.fov=(far?59:55)+9*smooth(6,61,speed);
 }else{
   const high=mode===2,z=high?(state.car?-1.06:-.99):-2.45;
   v.set(sin(heading)*z,(high?(state.car?1.285:1.135):.63)-z*sin(pitch),cos(heading)*z);
   target.copy(p).add(v);
   target.x-=sin(look)*25;target.z-=cos(look)*25;
   target.y+=25*(sin(pitch+phys.pitch*.38)-.073+orbitPitch*.45);
   cam.fov=(high?69:75)+6*smooth(5,60,speed);
 }
 cam.position.copy(p).add(v);
 cam.position.y=max(cam.position.y,world.height(cam.position.x,cam.position.z)+.38);
 cam.lookAt(target);cam.rotateZ(menu?0:(surface.bank*.4+phys.roll*.42));cam.updateProjectionMatrix();
}
function makeEffects(scene){
 const n=240,m=720;
 const a=new Float32Array(n*3),v=new Float32Array(n*3),age=new Float32Array(n);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage));a.fill(-4000);
 const mistStamp=document.createElement('canvas');mistStamp.width=mistStamp.height=32;
 const paint=mistStamp.getContext('2d'),gradient=paint.createRadialGradient(16,16,0,16,16,16);
 gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.25,'#ffffffbc');gradient.addColorStop(1,'#ffffff00');paint.fillStyle=gradient;paint.fillRect(0,0,32,32);
 const pts=new T.Points(g,new T.PointsMaterial({map:new T.CanvasTexture(mistStamp),size:.217,color:0xdbd5ce,transparent:true,opacity:.43,depthWrite:false}));
 pts.frustumCulled=false;scene.add(pts);
 const marks=new Float32Array(m*18);marks.fill(-2000);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(marks,3).setUsage(T.DynamicDrawUsage));
 const tracks=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x11100e,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
 tracks.frustumCulled=false;scene.add(tracks);
 let count=0,start=0,recent=null;
 return dt=>{
   const {rx,rz,offroad}=surface,{x,z,speed,slip}=phys;
   let strength=max(offroad,slip-.23,fx.wet.value*.66,fx.frost.value*.55)*clamp(abs(speed)/10);
   if(strength>.06){
     pts.material.color.set(offroad>.3?0xa99167:0xdce1eb);
     for(let i=0;i<min(24,ceil(dt*strength*285));i++){
       const k=(count++%n),j=k*3,d=(Math.random()<.5?-1:1)*(.74+Math.random()*.24);
       a[j]=x+rx*d-rz*1.46;a[j+2]=z+rz*d+rx*1.46;a[j+1]=world.height(a[j],a[j+2])+.1;
       v[j]=Math.random()*2-1+phys.vx*.36;v[j+2]=Math.random()*2-1+phys.vz*.36;v[j+1]=Math.random()*2.7+.76;
       age[k]=.41+Math.random()*.45;
     }
   }
   for(let i=0;i<n;i++)if(age[i]>0){
      let j=i*3;age[i]-=dt;v[j+1]-=dt*6;
      a[j]+=v[j]*dt;a[j+1]+=v[j+1]*dt;a[j+2]+=v[j+2]*dt;
      if(age[i]<=0)a[j+1]=-2000;
   }
   g.attributes.position.needsUpdate=true;
   if(slip>.36&&abs(speed)>3&&offroad<.2){
     let now=[-.81,.81].map(d=>[d-.12,d+.12].map(u=>{
       let X=x+rx*u-rz*1.29,Z=z+rz*u+rx*1.29;return [X,world.height(X,Z)+.058,Z];
     }));
     if(recent&&abs(recent[0][0][0]-now[0][0][0])<8&&abs(recent[0][0][2]-now[0][0][2])<8){
       for(let i=0;i<2;i++){
         let [a,b]=recent[i],[c,d]=now[i];marks.set([...a,...b,...c,...b,...d,...c],start++%m*18);
       }
       geo.attributes.position.needsUpdate=true;
     }
     recent=now;
   }else recent=null;
 }
}
function overlap(){
 const list=collGrid.get(floor(phys.x/15)*1024+floor(phys.z/15));
 if(!list)return;
 const rx=cos(phys.yaw),rz=-sin(phys.yaw);
 for(const c of list){
   const rr=.893+c.r;
   if((phys.x-c.x)**2+(phys.z-c.z)**2>(rr+1.61)**2)continue;
   const shift=clamp((c.x-phys.x)*rz-(c.z-phys.z)*rx,state.car?-1.46:-1.29,state.car?1.44:1.32);
   let nx=phys.x+rz*shift-c.x,nz=phys.z-rx*shift-c.z;
   let len=hypot(nx,nz);
   if(len>=rr||len<1e-6)continue;
   nx/=len;nz/=len;
   phys.x+=nx*(rr-len+.002);phys.z+=nz*(rr-len+.002);
   let speed=phys.vx*nx+phys.vz*nz;
   if(speed<0){
     phys.vx-=nx*speed*1.16;phys.vz-=nz*speed*1.16;
     const drag=1-min(-speed*.009,.38);
     phys.vx*=drag;phys.vz*=drag;phys.yawRate*=.64;
     if(speed< -1.4&&runTime-lastBump>.27){if(state.sound)audio.hit(-speed);lastBump=runTime}
   }
 }
}
let prevS=0, lapMoving=false;
function stopwatch(dt){
 // Side-lane overlap at a junction still counts as part of the main road.
 const q=surface.q.road?world.nearest(phys.x,phys.z):surface.q,L=world.length;
 distance+=hypot(phys.vx,phys.vz)*dt;
 if(abs(phys.speed)>1)lapMoving=true;
 if(lapMoving)lapTime+=dt;
 if(q.dist>10){lapOK=false;gate=0;return}
 if(q.s<10&&prevS>L-16&&cos(phys.yaw-q.yaw)>.1){
   if(lapOK&&gate===12&&lapTime>22){
      lap++;
      let best=Infinity;
      try{
        let k='roamTime'+state.car+'_'+state.country;
        best=+(localStorage.getItem(k)||Infinity);
        if(lapTime<best)localStorage.setItem(k,String(lapTime));
      }catch{}
      toast('第 '+lap+' 圈   '+lapString(lapTime)+(lapTime<best?'　新纪录':'　最佳 '+lapString(best)),5500);
   }
   lapTime=0;gate=1;lapOK=true;
 }
 if(lapOK&&gate>0&&gate<12&&abs(q.s-L*gate/12)<7)gate++;
 prevS=q.s;
}
function simulate(dt,input){
 const step=1/120;
 accum+=dt;
 while(accum>=step){
   surface=ground();phys.step(step,input,surface);overlap();
   stopwatch(step);
   accum-=step;
 }
 runTime+=dt;
 surface=ground();
 if(world.isWater(phys.x,phys.z)||surface.q.dist>132){
    spawn(false);toast('已返回公路');
 }
 pose();particles(dt);
 if(state.auto){
   autoTimer+=dt;state.hour+=dt/54;
   if(state.hour>=20)state.hour=5.5;
   if(autoTimer>=90){
      autoTimer-=90;autoStep++;
      if(autoStep%4===0)setClimate('season',(state.season+1)%4);
      const patterns=[[0,1,2,0],[0,0,1,2],[0,3,1,2],[1,4,4,0]];
      let weather=patterns[state.season][autoStep%4];
      if(weather===state.weather)weather=weather===0?1:0;
      setClimate('weather',weather);
   }
 }
}
function drawMap(full){
 const c=full?$('outline'):$('map'),ctx=c.getContext('2d'),W=c.width,H=c.height;
 ctx.clearRect(0,0,W,H);ctx.save();ctx.translate(W/2,H/2);
 const scale=full?.162:.89;
 if(!full){
   ctx.beginPath();ctx.arc(0,0,210,0,TAU);ctx.fillStyle='#06131eb8';ctx.fill();
   ctx.strokeStyle='#ffffff61';ctx.lineWidth=2;ctx.stroke();ctx.clip();
   ctx.rotate(phys.yaw);
 }
 const X=full?508:phys.x,Z=full?0:phys.z;
 if(!full&&state.country){
    ctx.fillStyle='#366d87';ctx.beginPath();ctx.ellipse((218-X)*scale,(-14-Z)*scale,167,191,0,0,TAU);ctx.fill();
 }
 ctx.lineCap=ctx.lineJoin='round';
 for(const route of world.paths){
   ctx.beginPath();
   const pts=route.samples;
   for(let i=0;i<pts.length;i+=3){
     const p=pts[i],x=(p.x-X)*scale,z=(p.z-Z)*scale;
     if(i===0||(!full&&(abs(x)>230||abs(z)>230)))ctx.moveTo(x,z);else ctx.lineTo(x,z);
   }
   if(full&&route.loop)ctx.closePath();
   ctx.strokeStyle=full?(route.loop?'#fff':'#fff9'):(route.loop?'#efefeb':'#a1aeb4');
   ctx.lineWidth=full?(route.loop?4.6:3):(route.loop?11:7);ctx.stroke();
 }
 const start=world.at(0);const x=(start.x-X)*scale,z=(start.z-Z)*scale;
 if(!full){
   for(let i=0;i<4;i++)for(let j=0;j<2;j++){
      ctx.fillStyle=(i+j)%2?'#111':'#fff';ctx.fillRect(x+i*5-10,z+j*5,5,5);
   }
 }
 ctx.restore();ctx.save();ctx.translate(W/2,H/2);
 if(full){
    ctx.translate((phys.x-X)*scale,(phys.z-Z)*scale);
    ctx.beginPath();ctx.arc(0,0,9,0,TAU);ctx.fillStyle='#d9ff56';ctx.strokeStyle='#1a2225';ctx.lineWidth=3;ctx.fill();ctx.stroke();
 }else{
    ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(17,19);ctx.lineTo(0,11);ctx.lineTo(-17,19);ctx.closePath();ctx.fillStyle='#ddff58';ctx.strokeStyle='#122123';ctx.lineWidth=4;ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';ctx.font='600 26px Arial';ctx.textAlign='center';
    ctx.fillText('N',185*sin(phys.yaw),-185*cos(phys.yaw)+8);
 }
 ctx.restore();
}
function hud(dt){
 const speed=Math.round(abs(phys.speed)*3.6);
 $('speed').textContent=speed;
 $('gear').textContent=phys.gear<0?'R':phys.gear;
 $('rpms').style.width=clamp(phys.rpm/phys.redline)*100+'%';
 $('rpms').style.background=phys.rpm>phys.redline*.92?'#ff6752':'var(--accent)';
 $('rpmText').textContent=Math.round(phys.rpm/10)*10+' RPM';
 $('abs').classList.toggle('engaged',phys.absActive);
 $('tcs').classList.toggle('engaged',phys.tcActive);$('esc').classList.toggle('engaged',phys.escActive);
 $('tcs').style.display=$('esc').style.display=state.assist?'':'none';
 $('roadStatus').textContent=surface.offroad>.6?'非铺装':weatherState.grip<.76?'低抓地力':fx.wet.value>.6?'湿滑':'';
 $('trip').textContent=(distance/1000).toFixed(2)+' KM';
 $('meteo').textContent=clockText()+'　'+labels.season[state.season]+'季 · '+labels.weather[state.weather];
 hint-=dt;$('hints').style.opacity=hint>0?1:0;
 $('lap').textContent=lapOK&&gate>1?'LAP '+String(lap+1).padStart(2,'0')+'　'+lapString(lapTime):'';
 drawMap(false);
}
const padState=new Map();
function controls(){
 const key=(...codes)=>codes.some(k=>keys.has(k))?1:0;
 const p=($('guide').open||$('atlas').open)?null:navigator.getGamepads?.()[0];
 let stick=0;
 if(p){
    const pressed=i=>p.buttons[i]?.pressed;
    stick=-p.axes[0];stick=Math.sign(stick)*clamp((abs(stick)-.1)/.9);
    for(const i of [0,2,3,9,14,15]){
       if(pressed(i)&&!padState.get(i)){
          if(i===9||i===0&&state.menu)toggleMenu(!state.menu);
          else if(state.menu&&(i===14||i===15))setCar(1-state.car);
          else if(i===2&&!state.menu)resetCar();else if(i===3&&!state.menu)setCam();
       }
       padState.set(i,pressed(i));
    }
 }
 return {gas:max(key('KeyW','ArrowUp'),p?.buttons[7]?.value||0),brake:max(key('KeyS','ArrowDown'),p?.buttons[6]?.value||0),
  steer:clamp(stick+key('KeyA','ArrowLeft')-key('KeyD','ArrowRight'),-1,1),handbrake:max(key('Space'),p?.buttons[0]?.value||0),assist:state.assist};
}
function draw(time){
 const dt=skipNext||!prev?0:clamp((time-prev)*.001,0,.093);
 prev=time;skipNext=false;
 if(freeze){requestAnimationFrame(draw);return}
 const input=controls();
 fx.clock.value+=dt;
 if(!state.menu){simulate(dt,input);vehicle.updateAero?.(!!phys.drs,dt)}
 aimCamera(dt);
 weatherState=climate.apply(state,dt,vehicle.group.position,cam);
 if(state.menu)pose();
 scenery.update(cam.position);roadside.update(cam.position);
 seatVisibility(false);
 const meters=[155,89,56][state.quality];
 if(needsReflection||abs(captureHour-state.hour)>.36&&!state.menu||reflectTime>0&&fx.clock.value>reflectTime||reflectAt.distanceToSquared(vehicle.group.position)>meters*meters){
   capture();
 }
 if(state.quality===0){
   shadowBudget+=dt;
   renderer.shadowMap.autoUpdate=false;
   if(shadowBudget>.06||!window.ready){renderer.shadowMap.needsUpdate=true;shadowBudget=0}
 }else renderer.shadowMap.autoUpdate=true;
 rearFeeds();
 seatVisibility(false);
 reflections();
 seatVisibility(true);
 if(finishLens&&state.quality===2)finishLens(scene,cam,fx,state.menu?0:abs(phys.speed));
 else renderer.render(scene,cam);
 if(!state.menu)hud(dt);
 audio.update(dt,state.car,phys,{active:state.sound&&!state.menu,...weatherState,offroad:surface.offroad});
 if(!window.ready){
    $('loading').classList.add('off');window.ready=readyForInput=true;skipNext=true;
 }
 requestAnimationFrame(draw);
}
function bindEvents(){
 const toggleSound=()=>{state.sound=!state.sound;if(state.sound)audio.unlock();$('sound').innerHTML=icon(state.sound?'volume':'mute');toast(state.sound?'游戏声音已开启':'已静音')};
 const fullscreen=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('请按 F11 进入全屏')}};
 $('go').onclick=()=>toggleMenu(false);$('pauseButton').onclick=()=>toggleMenu(true);
 $('camButton').onclick=setCam;$('returnButton').onclick=resetCar;
 $('prev').onclick=$('next').onclick=()=>setCar(1-state.car);
 $('hour').oninput=e=>{state.hour=+e.target.value;$('clockReadout').innerHTML=icon('clock')+clockText();reflectTime=fx.clock.value+.12};
 $('assist').onclick=()=>{state.assist=!state.assist;refreshUI()};
 $('auto').onclick=()=>{state.auto=!state.auto;autoTimer=autoStep=0;refreshUI();if(state.auto)toast('行驶时自动变换日照、天气与季节',2400)};
 $('help').onclick=()=>$('guide').showModal();$('close').onclick=()=>$('guide').close();
 $('sound').onclick=toggleSound;$('full').onclick=fullscreen;
 $('quality').onclick=()=>{state.quality=(state.quality+1)%3;fit();refreshUI();needsReflection=true};
 $('guide').addEventListener('click',e=>{if(e.target===$('guide'))$('guide').close()});
 for(let key of ['country','season','weather']){
   $(key).onclick=e=>{
      const item=e.target.closest('button');if(!item)return;
      let val=+item.dataset.val;
      if(val===state[key])return;
      if(key==='country'){
        state.country=val;freeze=true;readyForInput=false;
        $('loading').classList.remove('off');$('status').textContent='正在前往'+labels.country[val];
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
           newScene();refreshUI();freeze=false;window.ready=false;
        }));
      }else setClimate(key,val);
   };
 }
 document.addEventListener('keydown',e=>{
   if(!readyForInput||$('guide').open||$('atlas').open||e.ctrlKey||e.altKey||e.metaKey)return;
   const c=e.code;
   if(c==='Tab')return;
   if(e.target.tagName==='INPUT'&&c.startsWith('Arrow')&&state.menu)return;
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Enter'].includes(c))e.preventDefault();
   if(e.repeat)return;keys.add(c);
   if(c==='KeyK')selectView(state.cam===4?0:4);
   else if(inSeat()&&['PageUp','PageDown','Home'].includes(c)){
      e.preventDefault();
      if(c==='Home'){seatFov=69;seatHeight=0;toast('驾驶坐姿已复位')}
      else{seatHeight=clamp(seatHeight+(c==='PageUp'?.01:-.01),-.045,.06);toast('座高　'+Math.round(seatHeight*100)+' cm',850)}
   }
   else if(c==='KeyM')toggleSound();else if(c==='KeyF')fullscreen();
   else if(c==='KeyV')setCar(1-state.car);
   else if(c==='KeyT')setClimate('weather',(state.weather+1)%5);
   else if(c==='KeyY')setClimate('season',(state.season+1)%4);
   else if(c==='Escape'&&(!state.menu||state.started))toggleMenu(!state.menu);
   else if(state.menu){
      if(c==='Enter'||c==='NumpadEnter')toggleMenu(false);
      if(c==='ArrowLeft'||c==='ArrowRight')setCar(1-state.car);
   }else{
      if(c==='KeyC')setCam();
      if(c==='KeyR')resetCar();
      if(c==='KeyH')document.body.classList.toggle('hiddenHUD');
   }
 });
 document.addEventListener('keyup',e=>keys.delete(e.code));
 window.addEventListener('blur',()=>{keys.clear();drag=null;if(!state.menu)toggleMenu(true)});
 window.addEventListener('resize',fit);
 const dom=renderer.domElement;
 dom.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,angle:orbit,elev:orbitPitch};dom.setPointerCapture(e.pointerId)});
 dom.addEventListener('pointermove',e=>{if(!drag)return;orbit=drag.angle+(e.clientX-drag.x)*.009;orbitPitch=clamp(drag.elev+(e.clientY-drag.y)*.005,inSeat()?-.24:-.1,.56)});
 dom.addEventListener('lostpointercapture',()=>drag=null);
 for(const b of document.querySelectorAll('[data-code]')){
   b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.code)};
   b.onlostpointercapture=()=>keys.delete(b.dataset.code);
 }
}
async function init(){
 try{
  renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.025;
  cam=new T.PerspectiveCamera(52,innerWidth/innerHeight,.045,4100);
  prepareShadows();await prepareMaterials();finishLens=makeLens(renderer);
  $('stage').append(renderer.domElement);fit();
  newScene();refreshUI();bindEvents();installAtlas();setupSeatControls();requestAnimationFrame(draw);
 }catch(e){console.error(e);$('status').textContent='无法启动 3D 场景。请在支持 WebGL 的 Chrome 或 Edge 中开启硬件加速后重试。 '+e.message}
}
setTimeout(init,30);
