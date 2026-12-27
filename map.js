function installAtlas(){
 const dialog=$('atlas'),c=$('atlasMap'),ctx=c.getContext('2d');
 const backing=document.createElement('canvas');backing.width=500;backing.height=420;
 const b=backing.getContext('2d');
 let backgroundCountry=-1,selected,wasPlaying=false,reverse=false,spots=[];
 const X=x=>500+(x-513)*.685,Y=z=>420+z*.685;
 function contours(){
   if(backgroundCountry===state.country)return;
   backgroundCountry=state.country;
   const pixels=b.createImageData(500,420),data=pixels.data;
   for(let i=0;i<500;i++)for(let j=0;j<420;j++){
     const x=(2*i-500)/.685+513,z=(2*j-420)/.685,h=world.height(x,z),delta=world.height(x+3,z+3)-h;
     let k=(j*500+i)*4,water=state.country&&h<=0;
     let contour=mod(h,state.country?5:2.5)<(.11+abs(delta)*.4);
     let tone=clamp(delta*12,-9,9)+(contour?13:0)+h*.145+((i%47===0||j%47===0)?7:0);
     data[k]=water?27:22+tone;data[k+1]=water?76:40+tone;data[k+2]=water?95:46+tone;data[k+3]=255;
   }
   b.putImageData(pixels,0,0);
 }
 function refresh(){
   ctx.drawImage(backing,0,0,1000,840);
   ctx.lineJoin='round';ctx.lineCap='round';
   for(let road of world.paths){
      ctx.beginPath();road.samples.forEach((p,i)=>i?ctx.lineTo(X(p.x),Y(p.z)):ctx.moveTo(X(p.x),Y(p.z)));
      ctx.strokeStyle='#06101992';ctx.lineWidth=22;ctx.stroke();
      ctx.strokeStyle=road.loop?'#e7eced':'#9fb6ba';ctx.lineWidth=road.loop?11:8;ctx.stroke();
   }
   ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle='#bce4ee';ctx.font='bold 23px Arial';ctx.fillText('N',59,51);
   ctx.beginPath();ctx.moveTo(59,74);ctx.lineTo(74,116);ctx.lineTo(59,109);ctx.lineTo(44,116);ctx.closePath();ctx.fill();
   let spotIndex=-1;
   for(let i=0;i<spots.length;i++){
      const a=spots[i];
      if(hypot(a.x-selected.x,a.z-selected.z)<10){spotIndex=i;continue}
      ctx.fillStyle='#18272d';ctx.strokeStyle='#dafa55';ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(X(a.x),Y(a.z),23,0,TAU);ctx.fill();ctx.stroke();
      ctx.font='600 24px Arial';ctx.fillStyle='#dafa55';ctx.fillText(i+1,X(a.x),Y(a.z)+1);
   }
   ctx.fillStyle='#76bdff';ctx.strokeStyle='#081e2c';ctx.lineWidth=4;ctx.beginPath();ctx.arc(X(phys.x),Y(phys.z),11,0,TAU);ctx.fill();ctx.stroke();
   ctx.save();ctx.translate(X(selected.x),Y(selected.z));ctx.rotate(-selected.yaw+(reverse?Math.PI:0));
   ctx.fillStyle='#dcff5c';ctx.strokeStyle='#0d1517';ctx.lineWidth=5;
   ctx.beginPath();ctx.moveTo(0,-35);ctx.lineTo(23,24);ctx.lineTo(0,15);ctx.lineTo(-23,24);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
   ctx.textAlign='left';ctx.fillStyle='#e0e8eb';ctx.font='500 23px Microsoft YaHei';ctx.fillText('主路 '+(world.length/1000).toFixed(2)+' km  /  支路 '+(world.paths[1].length/1000).toFixed(2)+' km',33,803);
   $('chosenSpot').textContent=(selected.road?'支路':'主路')+' · 距路段起点 '+(selected.s/1000).toFixed(2)+' km';
   Array.from($('spots').children).forEach((el,i)=>el.classList.toggle('here',i===spotIndex));
   $('flipDir').setAttribute('aria-pressed',reverse);
 }
 function choose(road,s){selected={...world.paths[road].at(s),road};refresh()}
 function show(){
    wasPlaying=!state.menu;reverse=false;
    if(wasPlaying)toggleMenu(true);
    $('mapTitle').textContent=labels.country[state.country];
    let list=state.country?[['湖畔村庄',0,0],['山口发卡弯',0,1803],['高地牧场',0,3270],['河谷支路',1,375]]:[['石墙村道',0,0],['丘陵田野',0,1130],['乡间弯道',0,2620],['林间支路',1,334]];
    spots=list.map(([name,road,s])=>({name,road,...world.paths[road].at(s)}));
    $('spots').innerHTML=spots.map((s,i)=>'<button><b>0'+(i+1)+'</b>'+s.name+'</button>').join('');
    Array.from($('spots').children).forEach((el,i)=>el.onclick=()=>choose(spots[i].road,spots[i].s));
    contours();let q=world.closest(phys.x,phys.z);
    reverse=cos(q.yaw-phys.yaw)<0;choose(q.road,q.s);
    dialog.showModal();
 }
 c.onclick=e=>{
    const box=c.getBoundingClientRect(),x=((e.clientX-box.left)/box.width*1000-500)/.685+513,z=((e.clientY-box.top)/box.height*840-420)/.685;
    const near=spots.find(a=>hypot(x-a.x,z-a.z)<39),q=near||world.closest(x,z);
    choose(q.road,q.s);
 };
 $('flipDir').onclick=()=>{reverse=!reverse;refresh()};
 $('jump').onclick=()=>{
    const p=world.paths[selected.road].at(selected.s,(state.country?1.7:-1.7)*(reverse?-1:1));
    phys.reset(p.x,p.z,p.yaw+(reverse?Math.PI:0));yawCam=phys.yaw;
    lapTime=0;lapMoving=false;lapOK=selected.road===0&&min(selected.s,world.length-selected.s)<4&&!reverse;
    gate=lapOK?1:0;prevS=selected.s;orbit=orbitPitch=0;
    surface=ground();pose();needsReflection=skipNext=true;wasPlaying=true;
    dialog.close();
 };
 $('openAtlas').onclick=$('map').onclick=show;
 $('closeMap').onclick=()=>dialog.close();
 dialog.onclose=()=>{if(wasPlaying)toggleMenu(false)};
 window.addEventListener('keydown',e=>{
   if(e.code!=='KeyB'||e.repeat||$('guide').open||!readyForInput||e.ctrlKey||e.altKey||e.metaKey)return;
   if(dialog.open)dialog.close();else show();
 });
}
