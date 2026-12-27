'use strict';
const T=THREE, TAU=2*Math.PI, {sin,cos,atan2,abs,sqrt,min,max,hypot,floor,ceil,pow,exp}=Math;
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,mod=(x,k)=>((x%k)+k)%k,smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), col=c=>new T.Color(c),uni=value=>({value});
function randomSource(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
function makeRoute(country){
 const alpine=country===1;
 const controls=alpine?[
 [0,0],[0,-78],[3,-143],[39,-235],[184,-292],[279,-338],[360,-473],[505,-500],[689,-443],[772,-538],[925,-539],[1002,-407],[897,-324],[790,-311],[717,-198],[781,-166],[917,-231],[1098,-197],[1140,-50],[1010,90],[946,193],[1012,313],[956,448],[823,456],[672,344],[547,369],[423,492],[249,487],[209,378],[97,330],[-46,260],[-63,170],[-1,84]
 ]:[
 [0,0],[0,-81],[-3,-150],[-67,-277],[-31,-428],[133,-491],[308,-395],[451,-455],[535,-380],[666,-397],[809,-526],[972,-459],[966,-275],[1092,-128],[990,26],[1007,179],[864,292],[878,426],[804,534],[615,465],[497,501],[382,390],[222,347],[129,428],[10,399],[-102,283],[-98,156],[-1,78]
 ];
 const waterLevel=alpine?0:-40;
 const lake=(x,z)=>sqrt(((x-218)/192)**2+((z+14)/211)**2)+.016*sin(z*.054)+.018*cos(.087*x+.012*z);
 function hills(x,z){
   if(!alpine)return 11+6.9*sin(x*.011+z*.003)+7.4*cos(z*.0103-x*.003)+3.5*sin(.018*z-.006*x)+1.9*cos(.021*x+.012*z)+.42*sin(.035*x-.034*z)+.59*sin(.043*z);
   const b=lake(x,z);
   const pass=smooth(345,1070,x);
   return -2+smooth(.87,1.48,b)*(11+4.2*sin(z*.012+x*.007)+1.25*sin(.037*x-.017*z))
    +pass*(73+10*sin(.012*x-.004*z)-14*sin(z*.008)+5*sin(.017*x+.014*z))
    +21*smooth(225,585,abs(z))+14*smooth(30,245,-x);
 }
 function path(pts,loop,width){
   const path=new T.CatmullRomCurve3(pts.map(([x,z])=>vec(x,0,z)),loop,'centripetal');
   path.arcLengthDivisions=pts.length*80;
   const length=path.getLength(),n=ceil(length/2.6), step=length/n;
   const samples=path.getSpacedPoints(n).map((v,i)=>({x:v.x,z:v.z,s:i*step}));
   for(let i=0;i<=n;i++){
     const a=samples[max(0,i-1)]||samples[n-1],b=samples[min(n,i+1)],p=samples[i];
     const v=(loop&&i===0)?samples[n-1]:a,w=(loop&&i===n)?samples[1]:b;
     p.yaw=atan2(v.x-w.x,v.z-w.z);p.rx=cos(p.yaw);p.rz=-sin(p.yaw);
   }
   function at(s,d=0){
     const u=loop?mod(s,length):clamp(s,0,length),i=min(n-1,floor(u/step)),a=samples[i],b=samples[i+1],t=u/step-i;
     const rx=mix(a.rx,b.rx,t),rz=mix(a.rz,b.rz,t),x=mix(a.x,b.x,t)+rx*d,z=mix(a.z,b.z,t)+rz*d;
     return {x,z,y:height(x,z),yaw:atan2(-rz,rx),s:u,d};
   }
   const blocks=[];
   for(let i=0;i<n;i+=18){
     let end=min(i+18,n),a=samples[i],b=samples[end];
     blocks.push({x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,i,end});
   }
   function nearest(x,z){
     let dist=Infinity,idx=0;
     for(let j=0;j<blocks.length;j++){
       let b=blocks[j],l=(x-b.x)**2+(z-b.z)**2;
       if(l<dist){idx=j;dist=l}
     }
     const limit=(sqrt(dist)+54)**2;
     let best=Infinity,k=0,t=0,dx=0,dz=0;
     for(let j=-1;j<blocks.length;j++){
       const b=blocks[j===-1?idx:j];
       if(j!==-1&&(j===idx||(x-b.x)**2+(z-b.z)**2>limit))continue;
       for(let i=b.i;i<b.end;i++){
         let a=samples[i],b=samples[i+1],vx=b.x-a.x,vz=b.z-a.z;
         let s=clamp(((x-a.x)*vx+(z-a.z)*vz)/(vx*vx+vz*vz)),u=x-a.x-s*vx,v=z-a.z-s*vz,l=u*u+v*v;
         if(l<best){best=l;k=i;t=s;dx=u;dz=v}
       }
     }
     const a=samples[k],d=sqrt(best);
     return {s:(k+t)*step,d:(dx*a.rx+dz*a.rz<0?-d:d),dist:d,yaw:a.yaw,width,road:loop?0:1};
   }
   return {at,nearest,length,samples,width,loop};
 }
 const main=path(controls,true,3.85);
 const ends=alpine?[6,25]:[8,21];
 const side=path([controls[ends[0]],...(alpine?[[411,-377],[540,-298],[571,-169],[487,-60],[512,38],[633,132],[623,209],[555,268]]:[[479,-268],[510,-171],[397,-48],[285,-78],[212,18],[336,139],[443,193],[396,293]]),controls[ends[1]]],false,3.03);
 const paths=[main,side];
 function closest(x,z){let a=main.nearest(x,z),b=side.nearest(x,z);return a.dist-a.width<b.dist-b.width?a:b}
 // Grade the road bed across its width, blending the bank into the verge.
 const adjustment=new Float32Array(900*800);
 const elevation=(x,z)=>hills(x,z)*(alpine?.72:.72);
 function height(x,z){
   let i=floor(x*.5),j=floor(z*.5),f=x*.5-i,g=z*.5-j;
   if(i< -200||i>=699||j< -400||j>=399)return elevation(x,z);
   let n=(j+400)*900+i+200;
   return elevation(x,z)+mix(mix(adjustment[n],adjustment[n+1],f),mix(adjustment[n+900],adjustment[n+901],f),g);
 }
 for(const path of paths){
   let visited=new Uint8Array(adjustment.length);
   for(let k=0;k<path.samples.length;k+=5){
     let pt=path.samples[k],i0=floor(pt.x*.5),j0=floor(pt.z*.5);
     for(let i=i0-12;i<=i0+12;i++)for(let j=j0-12;j<=j0+12;j++){
       let n=(j+400)*900+i+200;
       if(visited[n])continue;
       visited[n]=1;
       let x=i*2,z=j*2,q=path.nearest(x,z);
       if(q.dist>16)continue;
       let a=path.at(q.s);
       let soften=path.loop?1:smooth(0,16,min(q.s,path.length-q.s));
       let delta=(elevation(a.x,a.z)-elevation(x,z))*.89*smooth(16,5.9,q.dist)*soften;
       adjustment[n]+=delta;
     }
   }
 }
 return {country,paths,length:main.length,total:main.length+side.length,at:main.at,nearest:main.nearest,closest,height,
   spurDistance:(x,z)=>side.nearest(x,z).dist,isWater:(x,z)=>alpine&&height(x,z)<.3,waterLevel};
}
function makeNoise(seed=9077){
 const size=512,n=size*size,bytes=new Uint8Array(n*4),rand=randomSource(seed);
 for(let i=0;i<n;i++){
  for(let j=0;j<3;j++)bytes[i*4+j]=rand()*256;
  bytes[i*4+3]=255;
 }
 const tex=new T.DataTexture(bytes,size,size);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}
function makeAsphalt(){
 const c=document.createElement('canvas');c.height=c.width=1024;let ctx=c.getContext('2d'),data=ctx.createImageData(1024,1024),p=data.data,rand=randomSource(1421);
 for(let i=0;i<p.length;i+=4){
   let r=rand(),v=112+(rand()+rand()+rand()-1.5)*42+(r>.94?53:r<.14?-31:0);
   p[i]=v;p[i+1]=v;p[i+2]=v;p[i+3]=255;
 }
 ctx.putImageData(data,0,0);
 for(let i=0;i<42;i++){
   let x=rand()*1024,y=rand()*1024,dx=rand()*8-4,dy=rand()*8-4;
   ctx.beginPath();ctx.moveTo(x,y);
   for(let j=0;j<28;j++){x+=dx+rand()*10-5;y+=dy+rand()*9-4;ctx.lineTo(x,y);dx+=rand()*2-1;dy+=rand()*2-1}
   ctx.lineWidth=rand()*2+.6;ctx.strokeStyle='rgba(22,24,26,.28)';ctx.stroke();
 }
 const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;return tex;
}
function buildLand(scene,w,fx){
 const alpine=w.country===1;
 const {height}=w;
 const landGroup=new T.Group(); scene.add(landGroup);fx.landGroup=landGroup;
 const grass=new T.MeshStandardMaterial({roughness:1,envMapIntensity:.12});
 const field=uni(col(0x869750)),straw=uni(col(0xa9ad5f));
 grass.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{field,straw,noiseMap:fx.noise,frost:fx.frost,pasture:uni(photos.grass_ground_diff),meadow:uni(photos.leafy_grass_diff),gravel:uni(photos.aerial_grass_rock_diff),wet:fx.wet});
   s.vertexShader='varying vec3 wPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwPos=position;');
   s.fragmentShader='uniform sampler2D pasture,meadow,gravel;uniform float wet;varying vec3 wPos;uniform vec3 field,straw;uniform sampler2D noiseMap;uniform float frost;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=wPos.xz;
      vec2 q=p*.000065+texture2D(noiseMap,p*.000035).rg*.0012;
      vec3 n=texture2D(noiseMap,q).rgb;
      vec3 grain=texture2D(noiseMap,p*.013).rgb;
      vec3 b=texture2D(noiseMap,p*.0014).rgb;
      vec2 uv=mat2(.85,.527,-.527,.85)*p;
      float parc=texture2D(noiseMap,(floor(uv/vec2(143.,89.)+.5)+.5)/512.).g;
      float line=sin(uv.x*.9)*.5+.5;
      float t=clamp(.7*n.r+.58*parc-.14,.0,1.);
      vec3 base=mix(field,straw,t);
      vec2 local=p+texture2D(noiseMap,p*.00061).rg*.073;
      vec3 green=texture2D(pasture,local/4.37).rgb;
      vec3 leafy=texture2D(meadow,(uv+green.rg*.041)/2.58).rgb;
      vec3 patchwork=texture2D(gravel,p/19.).rgb;
      float growth=smoothstep(.17,.75,patchwork.r*.58+(n.g*.29+b.b*.11)+parc*.22);
      float fibre=mix(dot(green,vec3(.5,1.87,.2)),dot(leafy,vec3(.48,1.26,.20)),growth);
      base*=.54+.39*n.g+.12*b.r+.12*grain.g+.105*line*parc+.12*texture2D(noiseMap,p*.098).b;
      base*=pow(clamp(fibre,.25,1.68),2.23)*(.59+.82*patchwork.r);
      base=mix(base,vec3(.13,.115,.079)*(.61+green.r),.36*smoothstep(.43,.74,patchwork.b));
      base*=1.-.29*wet;
      
      diffuseColor.rgb=mix(base,vec3(.68,.74,.82)*(.67+.21*b.g+.1*grain.r+.18*green.g+.1*leafy.g),smoothstep(.12,.77,frost+n.b*.2-.09));
   `);
 };
 for(let x=-496;x<1552;x+=128)for(let z=-896;z<896;z+=128){
   // Keep a dense surface where the tyres can go, and a coarse mesh in the distance.
   let near=w.closest(x+64,z+64).dist<121;
   const N=near?64:16,geo=new T.PlaneGeometry(128,128,N,N);geo.rotateX(-Math.PI/2);geo.translate(x+64,0,z+64);
   const pos=geo.attributes.position;
   for(let i=0;i<pos.count;i++){
     let u=pos.getX(i),v=pos.getZ(i);
     let h=height(u,v);
     if(near&&((u+496)%128===0||v%128===0)&&w.closest(u,v).dist>19){
       const du=u%128===0?0:mod(u,8),dv=v%128===0?0:mod(v,8);
       if(du||dv)h=mix(height(u-du,v-dv),height(u-du+(du?8:0),v-dv+(dv?8:0)),(du+dv)/8);
     }
     pos.setY(i,h-.048);
   }
   geo.computeVertexNormals();
   const m=new T.Mesh(geo,grass);m.receiveShadow=true;landGroup.add(m);
 }
 const asphalt=new T.MeshStandardMaterial({roughness:.85,metalness:0,envMapIntensity:.9});
 const tar=uni(photos.asphalt_01_diff);
 asphalt.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{ringLength:uni(w.length),tar,aggregate:uni(photos.asphalt_01_nor_gl),patinaTile:uni(photos.aerial_asphalt_01_diff),rockTile:uni(photos.aerial_grass_rock_diff),noiseMap:fx.noise,wet:fx.wet,frost:fx.frost,reflMap:fx.reflMap,reflProj:fx.reflProj,mirror:fx.mirror});
   s.vertexShader='varying vec4 projected;uniform mat4 reflProj;varying vec4 roadUV;attribute vec4 pave;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nroadUV=pave; projected=reflProj*vec4(position,1.0);');
   s.fragmentShader='varying vec4 projected;uniform float mirror;uniform sampler2D reflMap;varying vec4 roadUV;uniform sampler2D tar,noiseMap,aggregate,patinaTile,rockTile;uniform float wet,frost,ringLength;\nvec2 roadScale(vec2 xy,float scale){return vec2(xy.x/scale,(xy.y/ringLength)*floor(ringLength/scale+.5));}\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 pt=roadUV.xy;
      float w=abs(roadUV.z),u=abs(pt.x),v=pt.y;
      vec3 stone=texture2D(tar,roadScale(pt,3.14)).rgb;
      vec3 age=texture2D(patinaTile,roadScale(pt,16.7)+vec2(.22,.625)).rgb;
      vec3 rubble=texture2D(rockTile,roadScale(pt,6.13)).rgb;
      vec3 grit=texture2D(aggregate,roadScale(pt,3.14)).rgb*2.-1.;
      float n=clamp(.43+1.48*(stone.r-.348)+.32*(age.g-.383),0.,1.);
      vec3 a=texture2D(noiseMap,roadScale(pt,2000.)*vec2(2.4,1.)+vec2(.14,.333)).rgb;
      float fine=texture2D(noiseMap,roadScale(pt,27.)).r;
      float odd=texture2D(noiseMap,roadScale(pt,200.)).r;
      float worn=smoothstep(.18,.55, abs(abs(u-.5*w)-.79));
      float edge=smoothstep(w-.075,w+.122,u+.46*(n-.42)+.13*(odd-.5)+(rubble.r-.4)*.15);
      float patina=(.41+1.28*n+.18*(a.g-.5)+.11*(odd-.5)+.12*(fine-.5))*clamp(.19+age.g*2.03,.41,1.64);
      vec3 road=vec3(.082,.082,.079)*patina*(.79+.22*worn)*(.89+stone*.32);
      float line=1.-smoothstep(.051,.065,abs(u-w+.22));
      float stripe=1.-smoothstep(.064,.075,u);
      float mark=max(line,stripe*(1.-step(.32,fract(v/ringLength*floor(ringLength*.105+.5))))*step(3.5,w))*step(.0,roadUV.w);
      mark*=smoothstep(.20,.40,n+.087*fine-.042*odd)*(.6+.35*age.g+.1*rubble.g);
      road=mix(road,vec3(.71,.706,.67)*patina,mark);
      road=mix(road,vec3(.195,.153,.107)*(.17+odd*.49+rubble.g*.9+n*.58)*(.52+stone.r*1.53),edge);
      float snow=smoothstep(.22,.79,frost*(worn*.51+.49+edge*.57)+.11*(odd-.5)+.5*(n-.4)+.13*(a.g-.6));
      float puddle=wet*smoothstep(.14,.81,a.b*.7+odd*.2+.13*worn);
      road*=1.-wet*.4;
      diffuseColor.rgb=mix(road,vec3(.68,.74,.8)*patina,snow);
   `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(clamp(.873+n*.09-wet*.34-puddle*.47,.095,1.),.93,snow);
   `).replace('#include <normal_fragment_maps>',`
      vec3 roadN=normal;
      vec3 Tdir=normalize(dFdx(vViewPosition)*dFdy(pt.y)-dFdy(vViewPosition)*dFdx(pt.y));
      vec3 Bdir=normalize(cross(roadN,Tdir));
      normal=normalize(roadN+(grit.x*Tdir+grit.y*Bdir)*(.49-.39*wet-.055*snow));
   `).replace('#include <opaque_fragment>',`
      if(mirror>0.5&&wet>.08){
         vec2 ruv=projected.xy/projected.w*.5+.5;
         float edgeFade=smoothstep(.0,.04,min(min(ruv.x,ruv.y),min(1.-ruv.x,1.-ruv.y)));
         ruv.y+=(n-.43)*.021+(odd-.5)*.006+grit.y*.007;
         ruv.x+=(fine-.5)*.006;
         float strength=wet*(.084+puddle*.393)*edgeFade*(1.-snow)*(1.-edge)*(1.-smoothstep(13.,62.,length(vViewPosition)));
         vec3 reflection=texture2D(reflMap,ruv).rgb;
         outgoingLight=mix(outgoingLight,reflection*.83+diffuseColor.rgb*.28,strength);
      }
      #include <opaque_fragment>
   `);
 };
 for(const path of w.paths){
   const pts=path.samples,h=path.width,ds=[-h-.72,-h-.33,-h,-1.9,0,1.9,h,h+.33,h+.72];
   let groups=[];
   for(const p of pts){
     const other=path.loop?w.paths[1]:w.paths[0],t=other.nearest(p.x,p.z);
     let noMark=t.dist<other.width+3.4;
     groups.push({noMark});
   }
   for(let start=0;start<pts.length-1;start+=52){
     let pos=[],uv=[],idx=[];
     const end=min(start+52,pts.length-1);
     for(let i=start;i<=end;i++){
       const p=pts[i],flag=groups[i].noMark;
       for(let k=0;k<ds.length;k++){
         const d=ds[k],x=p.x+p.rx*d,z=p.z+p.rz*d;
         const drop=abs(d)>h+.4?.21:abs(d)>h+.2?.014:0;
         pos.push(x,height(x,z)+.033-drop+(path.loop?0:.013),z);
         uv.push(d,p.s,h,(flag?-1:1));
         if(i<end&&k<ds.length-1){
           const j=(i-start)*ds.length+k,r=j+ds.length;
           idx.push(j,j+1,r,r,j+1,r+1);
         }
       }
     }
     const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('pave',new T.Float32BufferAttribute(uv,4));geo.setIndex(idx);geo.computeVertexNormals();
     const mesh=new T.Mesh(geo,asphalt);mesh.receiveShadow=true;landGroup.add(mesh);
   }
 }
 if(alpine){
   const water=new T.MeshStandardMaterial({color:0x135667,metalness:.25,roughness:.18,envMapIntensity:1.08});
   water.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{clock:fx.clock,noiseMap:fx.noise,reflMap:fx.reflMap,reflProj:fx.reflProj,mirror:fx.mirror});
      s.vertexShader='varying vec4 projected;uniform mat4 reflProj;varying vec3 waterPosition;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwaterPosition=(modelMatrix*vec4(position,1.)).xyz;projected=reflProj*vec4(waterPosition,1.0);');
      s.fragmentShader='varying vec4 projected;uniform sampler2D reflMap;uniform float mirror;varying vec3 waterPosition;uniform sampler2D noiseMap; uniform float clock;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
       vec3 wave=texture2D(noiseMap,waterPosition.xz*vec2(.001,.012)+clock*.0008).rgb;
       normal=normalize(normal+.1*(wave-.5));`).replace('#include <opaque_fragment>',`
       if(mirror<-.5){
         vec2 q=projected.xy/projected.w*.5+.5;
         float edgeFade=smoothstep(.0,.04,min(min(q.x,q.y),min(1.-q.x,1.-q.y)));
         q+=(wave.xy-.5)*vec2(.009,.024);
         outgoingLight=mix(outgoingLight*.67,texture2D(reflMap,q).rgb*vec3(.69,.89,.92),.64*edgeFade);
       }
       #include <opaque_fragment>
      `);
   };
   const surface=new T.Mesh(new T.PlaneGeometry(490,510),water);
   surface.position.set(218,0,-14);surface.rotation.x=-Math.PI/2;landGroup.add(surface);
 }
 const set=season=>{
   field.value.set([0x4c7330,0x4d682e,0x78633a,0x7d8067][season]);
   straw.value.set([0x8eaa53,0x8b8a43,0xaa7d3d,0xbebdaa][season]);
 };
 return set;
}
