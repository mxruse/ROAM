// Project the driver's line of sight onto the actual sloping glass, so the
// clearing arcs stay fixed on the windshield even as the player looks around.
const glazingUniforms={
  seated:uni(0),rainFilm:uni(0),ticks:uni(0),lensEye:uni(vec()),lensView:uni(new T.Matrix3()),
  lensScale:uni(new T.Vector2()),bladeAngle:uni(.048)
};
function feedGlass(cam,fx){
  const u=glazingUniforms;
  u.seated.value=inSeat()&&cabin?1:0;
  if(!u.seated.value)return;
  const inv=cabin.group.quaternion.clone().invert();
  u.lensEye.value.copy(cam.position).sub(cabin.group.position).applyQuaternion(inv).sub(cabin.eye);
  u.lensView.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(inv.multiply(cam.quaternion)));
  const h=2*Math.tan(cam.fov*Math.PI/360);
  u.lensScale.value.set(h*cam.aspect,h);
  u.rainFilm.value=state.rain||0;u.ticks.value=fx.clock.value;
  u.bladeAngle.value=cabin.wiperAngle;
}
const glazingShader=`
uniform float seated,rainFilm,ticks,bladeAngle;
uniform vec3 lensEye;
uniform mat3 lensView;
uniform vec2 lensScale;
vec3 jitterDrop(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.xxy+q.yzz)*q.zyx);
}
float ageOfSweep(vec2 p){
   float a=atan(p.y,p.x);
   if(length(p)>.766||length(p)<.125||a<.048||a>1.948)return 2.12;
   float outbound=acos(clamp(1.-(a-.048)/.95,-1.,1.));
   float now=mod(ticks*5.3,6.2831853);
   float seconds=min(mod(now-outbound+6.2831853,6.2831853),mod(now+outbound,6.2831853))/5.3;
   return seconds*smoothstep(.003,.035,abs(a-bladeAngle));
}
vec3 drop(vec2 p,float scale,float seed,float age){
   vec2 q=p*scale+vec2(seed,-seed*.29);
   vec3 id=jitterDrop(floor(q));
   float wait=.11+pow(id.x,1.3)*2.41;
   float amount=smoothstep(wait,wait+.11,age*rainFilm);
   vec2 offset=fract(q)-(.235+.53*id.yz);
   float radius=.064+.139*pow(id.z,3.);
   offset.y+=.043*sin(ticks*1.9+id.y*19.);
   offset.y*=.82;
   offset/=radius;
   float r=length(offset);
   float alpha=amount*(1.-smoothstep(.71,1.06,r));
   return vec3(offset*alpha,alpha);
}
vec3 windshield(vec3 original,vec2 uv,float z){
   if(seated<.5)return original;
   vec3 ray=lensView*vec3((uv-.5)*lensScale,-1.);
   vec3 n=vec3(0.,-.786425,.617686);
   vec3 foot=vec3(0.,-.226,-1.061);
   float t=dot(n,foot-lensEye)/dot(n,ray);
   if(t<=0.||t>=z-.003)return original;
   vec3 hit=lensEye+ray*t-foot;
   vec2 p=vec2(hit.x,hit.y/.617686);
   float left=-.42+.075*p.y;
   if(p.x<left||p.x>1.19||p.y<-.002||p.y>.768)return original;
   vec3 screen=original*vec3(.981,1.,.998);
   float edge=1.-smoothstep(.02,.195,p.y);
   screen+=vec3(.009,.011,.013)*edge*(1.-night*.85);
   if(rainFilm<.012)return screen;
   float age=min(ageOfSweep(p-vec2(-.21,0.)),ageOfSweep(p-vec2(.45,0.)));
   vec3 d=drop(p,29.,11.53,age)+drop(p,59.,4.31,age);
   float a=min(1.,d.z);
   if(a>.003){
     vec2 refrUV=uv+d.xy*.0125;
     vec3 ref=textureLod(rgb,clamp(refrUV,.0,1.),1.3).rgb*.74;
     float spec=pow(max(0.,1.-length(d.xy-vec2(.17,-.39))),5.);
     ref+=vec3(.67,.77,.83)*(spec+.18*abs(d.y))*(1.-night*.66);
     screen=mix(screen,ref,a*.86);
   }
   return screen;
}
`;

