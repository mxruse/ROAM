// Seat cameras, mirror feeds and visibility for the two driver environments.
const cockpits=[];
let cabin=null,seatFov=69,seatHeight=0,lookAhead=0,headNod=0,headLean=0,previousLook=0;
const mirrorFeeds=[];
function inSeat(){return !state.menu&&state.cam===4}
function releaseSeat(){
 if(!cabin)return;
 scene.remove(cabin.group);cabin.group.visible=false;cabin=null;
}
function seatVisibility(active){
 if(cabin)cabin.group.visible=active&&inSeat();
}
function driverCamera(dt){
 const wantsSeat=inSeat();
 if(!wantsSeat){
   seatVisibility(false);
   if(document.body.classList.contains('incabin'))document.body.classList.remove('incabin');
   return false;
 }
 if(!cabin){
   cabin=cockpits[state.car]||(cockpits[state.car]=makeCockpit(state.car));
   scene.add(cabin.group);
   lookAhead=headLean=headNod=0;
   for(const feed of mirrorFeeds)if(feed)feed.last=-1;
   skipNext=true;
 }
 document.body.classList.add('incabin');
 vehicle.group.visible=false;
 const root=cabin.group;
 root.visible=true;
 root.position.copy(vehicle.group.position);
 root.quaternion.copy(vehicle.group.quaternion);
 state.world=world;state.clock=fx.clock.value;state.rain=weatherState.rain||0;
 cabin.update(phys,dt,state);
 // The driver's eyes follow the chassis, with a small inertial movement
 // governed by the lateral acceleration and the sprung body's pitch.
 let t=1-Math.exp(-dt*7.8),pace=clamp(abs(phys.speed)/17);
 headLean=mix(headLean,clamp(phys.yawRate*phys.speed*.00175,-.021,.021),t);
 headNod=mix(headNod,clamp(-phys.pitch*.37,-.023,.031),t);
 lookAhead=mix(lookAhead,clamp(phys.yawRate*.122,-.083,.083)*pace,t);
 const glance=clamp(orbit,-1.24,1.24);
 cam.fov=clamp(seatFov+(cam.aspect<1.2?6:0),52,83);
 cam.position.copy(cabin.eye).add(vec(headLean,seatHeight-.007*pace,headNod*.52)).applyQuaternion(root.quaternion).add(root.position);
 cam.quaternion.copy(root.quaternion);cam.rotateY(lookAhead-glance);
 cam.rotateX(-.17+clamp(-orbitPitch,-.48,.22)+headNod);
 cam.rotateZ(-phys.roll*.57-headLean*.16);
 cam.updateProjectionMatrix();
 return true;
}
function rearFeeds(){
 if(!inSeat()||!cabin||!cabin.mirrors)return;
 const group=cabin.group;
 cam.updateMatrixWorld();
 group.updateMatrixWorld(true);
 const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 const was=renderer.shadowMap.autoUpdate;
 const before=renderer.shadowMap.needsUpdate;
 const oldSky=climate.sky.position.clone();
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
 group.visible=false;
 fx.mirror.value=0;
 for(let i=0;i<cabin.mirrors.length;i++){
    const mirror=cabin.mirrors[i];
    const center=i===0, side=i===1?-1:1;
    if(!frustum.intersectsObject(mirror))continue;
    let feed=mirrorFeeds[i];
    if(!feed){
       const w=center?600:288,h=center?168:162;
       const rt=new T.WebGLRenderTarget(w,h,{type:renderer.capabilities.isWebGL2?T.HalfFloatType:T.UnsignedByteType});
       rt.texture.repeat.x=-1;rt.texture.offset.x=1;
       feed=mirrorFeeds[i]={last:-1,target:rt,camera:new T.PerspectiveCamera(center?22:34,w/h,.065,4000)};
    }
    if(mirror.material.map!==feed.target.texture){
       mirror.material.map=feed.target.texture;mirror.material.needsUpdate=true;
       mirror.material.color.set(0xe1edf3);
       feed.last=-1;
    }
    if(fx.clock.value-feed.last<(center?[.11,.066,.036]:[.14,.099,.062])[state.quality])continue;
    feed.last=fx.clock.value-(i===1?.008:0);
    const back=feed.camera;
    if(center){
       back.position.set(0,state.car?1.25:1.10,.35);
       vehicle.group.visible=false;
    }else{
       back.position.set(side*1.037,state.car?1.135:1.015,-.31);
       vehicle.group.visible=true;
    }
    back.position.applyQuaternion(group.quaternion).add(group.position);
    back.quaternion.copy(group.quaternion);back.rotateY(Math.PI+(center?0:side*.372));back.rotateX(center?-.061:-.126);
    climate.sky.position.copy(back.position);
    renderer.setRenderTarget(feed.target);
    renderer.render(scene,back);
    renderer.setRenderTarget(null);
 }
 vehicle.group.visible=false;group.visible=true;
 climate.sky.position.copy(oldSky);
 renderer.shadowMap.autoUpdate=was;renderer.shadowMap.needsUpdate=before;
}
function selectView(mode,announce=true){
 state.cam=mode;orbit=orbitPitch=0;drag=null;
 $('viewText').textContent=mode===4?'驾驶舱':labels.camera[mode].replace('视角','');
 $('seat').classList.toggle('onseat',mode===4);
 $('seat').setAttribute('aria-pressed',mode===4);
 if(announce&&!state.menu)toast(labels.camera[mode],1150);
}
function setupSeatControls(){
 $('seat').onclick=()=>selectView(state.cam===4?0:4);
 selectView(state.cam,false);
 renderer.domElement.addEventListener('wheel',e=>{
    if(!inSeat()||$('guide').open||$('atlas').open)return;
    e.preventDefault();
    seatFov=clamp(seatFov+Math.sign(e.deltaY)*2,54,79);toast('驾驶舱视野　'+seatFov+'°',775);
 },{passive:false});
}

