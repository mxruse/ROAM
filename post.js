// Linear-light finishing pass. Camera depth is used for short-range occlusion
// and to keep the sun haze behind trees and buildings.
function makeLens(renderer){
 if(!renderer.capabilities.isWebGL2||!renderer.extensions.has('EXT_color_buffer_float'))return null;
 const buffer=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,samples:4,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true});
 buffer.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType);
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),dims=new T.Vector2();
 const uniforms={...glazingUniforms,rgb:uni(buffer.texture),depthTex:uni(buffer.depthTexture),size:uni(dims),clip:uni(new T.Vector2()),lightUV:uni(new T.Vector2()),power:uni(1),velocity:uni(0),night:uni(0)};
 const mat=new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 tex;
    uniform sampler2D rgb,depthTex;
    uniform vec2 size,clip,lightUV;
    uniform float power,velocity,night;
    ${glazingShader}
    float zAt(vec2 coord){
      float d=texture2D(depthTex,coord).r;
      return clip.x/(1.-d*(1.-clip.x/clip.y));
    }
    void main(){
      vec2 uv=tex,pixel=1./size;
      float z=zAt(uv);
      vec3 c=texture2D(rgb,uv).rgb;
      if(z<98.){
        float radius=clamp(size.y*.18/z,2.1,29.);
        float occlusion=0.;
        vec2 grad=vec2(dFdx(z),dFdy(z));
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));
        vec2 dir=vec2(cos(noise*6.2832),sin(noise*6.2832));
        for(int i=0;i<10;i++){
          float t=(float(i)+.65)*.1;
          vec2 offset=dir*(t*t*radius+1.);
          float diff=z+clamp(dot(grad,offset),-.4,.4)-zAt(uv+offset*pixel);
          float d=length(offset)*z*pixel.y;
          float fade=1.-smoothstep(.13,.69,diff);
          occlusion+=fade*smoothstep(.004+.15*d,.038+.8*d,diff);
          dir=mat2(-.737,.675,-.675,-.737)*dir;
        }
        c*=1.-.032*occlusion*(1.-smoothstep(30.,98.,z));
      }
      float reach=length((uv-.5)*vec2(1.,.72));
      if(velocity>.01&&reach>.235&&z>2.3){
        vec2 shift=(uv-vec2(.5,.56))*velocity*smoothstep(.235,.62,reach)*.038;
        vec3 smear=vec3(0.);
        for(int k=1;k<=5;k++)smear+=texture2D(rgb,uv-shift*(float(k)*.2)).rgb;
        c=mix(c,smear*.2,.66*smoothstep(.235,.53,reach));
      }
      vec3 mid=textureLod(rgb,uv,3.25).rgb;
      vec3 bloom=textureLod(rgb,uv,5.25).rgb;
      c+=max(mid-.93,0.)*.074+max(bloom-.84,0.)*.071;
      c+=night*max(mid-.17,0.)*.2;
      if(power>0.){
        vec2 dist=lightUV-uv;
        float angle=length(dist*vec2(size.x/size.y,1.));
        float visible=0.;
        for(int i=0;i<10;i++)visible+=smoothstep(310.,1800.,zAt(uv+dist*(float(i)*.082)))*.1;
        c+=vec3(1.,.74,.46)*power*visible*min(.23,.009/(angle*angle+.045));
      }
      if(seated>.5){
        c=windshield(c,uv,z);
        if(z<1.35)c+=vec3(.0075,.008,.009)*(.27+night*.73)*smoothstep(.024,.31,z);
      }
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(l),c,1.003);
      c*=vec3(1.008,1.006,.994);
      c+=.038*(c-mid);
      gl_FragColor=vec4(max(vec3(0.),c),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 });
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
 return (scene,cam,fx,velocity)=>{
   feedGlass(cam,fx);
   renderer.getDrawingBufferSize(dims);buffer.setSize(dims.x,dims.y);
   const sun=fx.sunDir.value.clone();
   const dot=cam.getWorldDirection(vec()).dot(sun);
   sun.multiplyScalar(2300).add(cam.position).project(cam);
   uniforms.lightUV.value.set(sun.x*.5+.5,sun.y*.5+.5);
   uniforms.power.value=smooth(.49,.91,dot)*fx.light.value*(1.-fx.cloud.value);
   uniforms.clip.value.set(cam.near,cam.far);
   uniforms.night.value=1.-fx.light.value;
   uniforms.velocity.value=smooth(19,68,velocity);
   renderer.setRenderTarget(buffer);
   renderer.render(scene,cam);
   renderer.setRenderTarget(null);renderer.render(screen,ortho);
 };
}
