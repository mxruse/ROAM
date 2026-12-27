function makeSky(scene,w,fx){
 const skyGeo=new T.SphereGeometry(3300,40,26);
 const materials={
   alps:uni(photos.alps_field),storm:uni(photos.fouriesburg_mountain_cloudy),
   rural:uni(photos.kloofendal_48d_partly_cloudy||photos.alps_field),
   ukStretch:uni(photos.kloofendal_48d_partly_cloudy?1:3.1)
 };
 const skyMat=new T.ShaderMaterial({
   uniforms:{...fx,...materials},side:T.BackSide,depthWrite:false,
   vertexShader:`varying vec3 dir;
   void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform sampler2D alps,storm,rural,noise;
   uniform vec3 sunDir,horizon,zenith,sunTint;
   uniform float clock,cloud,light,ukStretch,mist,frost;
   varying vec3 dir;
   vec3 decode(vec3 compressed){return compressed/max(vec3(.14),1.-compressed);}
   void main(){
     vec3 d=normalize(dir);
     float vertical=asin(clamp(d.y,-1.,1.))*.318309886;
     float bearing=atan(d.x,-d.z)*.159154943;
     float h=max(.0,d.y);
     float sunFacing=max(0.,dot(d,sunDir));
     vec2 st=vec2(bearing+.404,.5+vertical);
     // 8192 by 1420 strip taken from the 8192 by 4096 Alpine panorama.
     vec3 landColor=texture2D(alps,vec2(st.x,(82.+(vertical*1.58+.015)*4096.)/1420.)).rgb;
     vec3 inland=texture2D(rural,vec2(bearing+.346+clock*.000053,.5+min(.495,vertical*1.14))).rgb;
     vec3 lower=${w.country?'landColor':'inland'};
     float skyPart=max(smoothstep(.116,.151,vertical),smoothstep(.214,.376,lower.b+max(0.,vertical-.08)*.42));
     vec3 land=decode(lower)*vec3(.61,.795,.945);
     float detail=texture2D(noise,st*vec2(11.,21.)).r;
     float snow=${w.country?'smoothstep(.047,.11,vertical+frost*.058-abs(lower.g-.25)*.076+detail*.012)':'frost*.53'};
     land=mix(land,vec3(.45,.51,.55)+land*.39,snow*smoothstep(.075,.26,lower.r+detail*.052));
     vec2 cloudUV=vec2(.47+bearing+clock*.00011,.51+vertical);
     vec3 overcast=decode(texture2D(storm,vec2(cloudUV.x,.559+vertical*.84)).rgb);
     vec3 bright=decode(inland);
     vec3 zen=mix(horizon,zenith,pow(min(1.,h*1.25),.55));
     vec3 atmosphere=mix(zen,bright*vec3(.55,.68,.82),.71*light*smoothstep(.015,.18,h));
     atmosphere=mix(atmosphere,atmosphere*vec3(1.57,.98,.68),smoothstep(.28,.95,1.-light));
     vec3 daylight=mix(land*(.085+.78*light)+horizon*.084,atmosphere,skyPart);
     vec3 covered=mix(land*vec3(.43,.47,.53)*light+horizon*.21,overcast*(.13+light*.63),skyPart);
     vec3 result=mix(daylight,covered,cloud);
     float groundHaze=(1.-smoothstep(-.021,.213,h))*.54;
     result=mix(result,horizon,clamp(groundHaze+mist*1.9+cloud*.042,0.,1.));
     float glare=pow(sunFacing,10.)*.23+pow(sunFacing,125.)*.64+.00054/max(.000004,1.-sunFacing);
     float aureole=pow(sunFacing,4.)*(1.-smoothstep(.0,.65,h))*.08;
     result+=light*(1.-cloud)*(glare*skyPart+aureole)*sunTint;
     gl_FragColor=vec4(result,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 });
 const sky=new T.Mesh(skyGeo,skyMat);sky.frustumCulled=false;sky.renderOrder=-150;scene.add(sky);
 return sky;
}
function createFX(){
   return {noise:uni(makeNoise()),clock:uni(0),zenith:uni(col(0x357bcc)),horizon:uni(col(0xc2dcf2)),sunTint:uni(col(0xffecb4)),sunDir:uni(vec(0,1,0)),cloud:uni(0),wet:uni(0),frost:uni(0),light:uni(1),mist:uni(0),alps:uni(1)};
}
function makeWeather(scene,world,fx,renderer){
  scene.fog=new T.FogExp2(0xc0d1df,.0022);
  const sun=new T.DirectionalLight(0xffecc4,2.6);
  const hemi=new T.HemisphereLight(0xcbe0ff,0xada085,1.45);
  const valleyLight=new T.DirectionalLight(0xffffff,0);
  scene.add(hemi,sun,sun.target,valleyLight,valleyLight.target);
  valleyLight.castShadow=true;
  Object.assign(valleyLight.shadow.camera,{left:-146,right:146,bottom:-146,top:146,near:1,far:510});
  valleyLight.shadow.camera.updateProjectionMatrix();
  valleyLight.shadow.mapSize.set(2048,2048);valleyLight.shadow.bias=-.000145;valleyLight.shadow.normalBias=.088;
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-17,right:17,bottom:-17,top:17,near:1,far:158});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.000075;sun.shadow.normalBias=.008;
  const sky=makeSky(scene,world,fx);fx.alps.value=world.country;
  let rain=0,snow=0,mist=0,wet=0,frost=0,cloud=0;
  const drops=3250,coords=new Float32Array(drops*6),random=randomSource(131),xyz=[];
  for(let i=0;i<drops;i++)xyz.push([random()*36-18,random()*21,random()*36-18]);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage));
  const water=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xc1d6ec,transparent:true,opacity:.41,depthWrite:false}));
  water.frustumCulled=false;scene.add(water);
  const flake=new T.Points(geometry,new T.PointsMaterial({color:0xf8faff,size:.069,transparent:true,opacity:.86,depthWrite:false}));flake.frustumCulled=false;scene.add(flake);
  function apply(state,dt,place,cam){
     const {weather,season,hour}=state;
     const k=dt===-1?1:1-exp(-dt*1.31);
     const tgt=weather===2?1:0,ice=weather===4?1:0;
     rain=mix(rain,tgt,k);snow=mix(snow,ice,k);
     cloud=mix(cloud,[.035,.67,.97,.72,.93][weather],k);
     mist=mix(mist,[0,.03,.21,1,.41][weather],k);
     wet=mix(wet,clamp(tgt+ice*.23+(weather===3?.31:0)),k);
     frost=mix(frost,clamp((season===3?.64:0)+ice*.68-tgt*.16),k*.82+(dt===-1?.18:0));
     const a=(hour-6)/13*Math.PI,s=sin(a);
     const day=smooth(-.18,.55,s);
     const light=mix(.084,1,day);
     const az=hour*.23-4.22;
     const dir=fx.sunDir.value.set(cos(az)*.87,max(.062,s*.83),sin(az)*.72).normalize();
     fx.horizon.value.set(0x33455f).lerp(col(0xffbd86),smooth(-.27,.045,s)).lerp(col(0xb8d1e9),smooth(-.04,.42,s)).lerp(col(0xb2bec7),cloud).multiplyScalar(.36+.46*light);
     fx.zenith.value.set(0x061125).lerp(col(0x246fa3),day).lerp(col(0x697987),cloud).multiplyScalar(.53+.67*light);
     fx.sunTint.value.set(0xff9a54).lerp(col(0xffedd1),smooth(.05,.78,s)).lerp(col(0xe9f0ff),cloud);
     fx.cloud.value=cloud;fx.light.value=light;fx.frost.value=frost;fx.mist.value=mist;fx.wet.value=wet;
     sun.color.copy(fx.sunTint.value);
     sun.intensity=3.86*(1-.956*cloud)*light;
     hemi.color.set(0xfff6e5).lerp(col(0xd9e1ed),cloud);
     hemi.groundColor.set(0xad916a).lerp(col(0xc6d3e8),frost);
     hemi.intensity=(1.01+1.09*cloud)*(.11+.89*light);
     anchorSun(sun,place,dir,17,82);
     const ahead=cam.getWorldDirection(vec()).setY(0).normalize().multiplyScalar(53);
     anchorSun(valleyLight,place.clone().add(ahead),dir,146,255);
     valleyLight.shadow.autoUpdate=state.quality>0;
     if(!valleyLight.shadow.map||fx.clock.value-(valleyLight.userData.last||-10)>.12){
        valleyLight.shadow.needsUpdate=true;valleyLight.userData.last=fx.clock.value
     }
     sky.position.copy(cam.position);
     scene.fog.color.copy(fx.horizon.value);
     scene.fog.density=.00129+mist*.011+cloud*.00075;
     const h=cam.position;
     water.visible=rain>.012;flake.visible=snow>.012;
     const isSnow=snow>rain;
     if(water.visible||flake.visible){
       const ct=min(drops,ceil((rain+snow)*drops));
       let t=fx.clock.value;
       for(let i=0;i<ct;i++){
          let b=xyz[i],j=i*6,u=b[0],v=b[1],q=b[2];
          if(dt>0){u+=dt*(isSnow?.84:2.4);v-=dt*(isSnow?1.84:25.1);b[0]=mod(u+18,36)-18;b[1]=mod(v,21)}
          let x=h.x+u+(isSnow?.51*sin(i+t):0),y=h.y+v-7,z=h.z+q;
          if(u*u+q*q+(v-7)**2<7){coords.fill(-4000,j,j+6);continue}
          coords[j]=x;coords[j+1]=y;coords[j+2]=z;
          coords[j+3]=x+(isSnow?.017:-.022);coords[j+4]=y+(isSnow?.01:.30);coords[j+5]=z;
       }
       geometry.attributes.position.needsUpdate=true;geometry.setDrawRange(0,ct*2);
       water.material.opacity=.28*rain;flake.material.opacity=.91*snow;
     }
     return {grip:clamp(1-.22*wet-.51*frost-.02*mist,.36,1),rain,snow,wind:.17+rain*.7+snow*.37,light};
  }
  return {apply,sky,sun,hemi};
}
