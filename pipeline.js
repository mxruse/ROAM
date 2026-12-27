'use strict';
// Offline photographic materials (CC0, Poly Haven). Panoramas are sampled in
// spherical coordinates. The same radiance field is used in vehicle reflections.
const photos={};
async function prepareMaterials(){
 const loader=new THREE.TextureLoader();
 await Promise.all(Object.keys(MEDIA).map(async name=>{
    let tex=await loader.loadAsync(MEDIA[name]);
    const panoramic=!/(_diff|nor_gl)$/.test(name);
    tex.wrapS=THREE.RepeatWrapping;
    tex.wrapT=panoramic?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;
    tex.anisotropy=panoramic?4:8;
    tex.colorSpace=panoramic?THREE.SRGBColorSpace:THREE.NoColorSpace;
    photos[name]=tex;
 }));
}
// The near cascade resolves small shapes on the car and cabin. The second
// shadow map covers the approaching road and trees. Cross-fade at the edge.
function prepareShadows(){
 const shaders=THREE.ShaderChunk;
 const old='directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
 const code=`
 #if NUM_DIR_LIGHT_SHADOWS == 2
   #if UNROLLED_LOOP_INDEX == 0
    if(directLight.visible && receiveShadow) {
      vec2 localShadowUV=abs(vDirectionalShadowCoord[0].xy-.5)*2.;
      float farWeight=smoothstep(.78,.98,max(localShadowUV.x,localShadowUV.y));
      float roadShade=1.;
      if(farWeight<.999)roadShade=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
      if(farWeight>.001){
        float distant=getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]);
        vec2 distantUV=abs(vDirectionalShadowCoord[1].xy-.5)*2.;
        distant=mix(distant,1.,smoothstep(.79,.99,max(distantUV.x,distantUV.y)));
        roadShade=mix(roadShade,distant,farWeight);
      }
      directLight.color*=roadShade;
    }
   #endif
 #else
 ${old}
 #endif`;
 shaders.lights_fragment_begin=shaders.lights_fragment_begin.replace(old,code);
}
function anchorSun(lamp,place,dir,extent,range){
 const camera=lamp.shadow.camera,unit=2*extent/lamp.shadow.mapSize.x;
 const x=vec(0,1,0).cross(dir).normalize(),y=dir.clone().cross(x);
 const a=place.dot(x),b=place.dot(y);
 lamp.target.position.copy(place).addScaledVector(x,Math.round(a/unit)*unit-a).addScaledVector(y,Math.round(b/unit)*unit-b);
 lamp.position.copy(lamp.target.position).addScaledVector(dir,range);
}

