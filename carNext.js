/* Original parametric car bodies. Coordinates are metres, forward is -Z. */
function makeCar(index) {
  const T=THREE, b=index===1, PI=Math.PI, TAU=2*PI, group=new T.Group(), wheels=[];
  const v3=p=>new T.Vector3(...p), mix=(a,b,t)=>a+(b-a)*t, sat=t=>Math.max(0,Math.min(1,t)),
    smooth=t=>sat(t)**2*(3-2*sat(t)), sample=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
  const mat=(color,roughness=.35,metalness=.24,rest={})=>new T.MeshStandardMaterial({
    color,metalness,roughness,side:T.DoubleSide,...rest
  });
  const paint=new T.MeshPhysicalMaterial({color:b?0x094ca3:0xebeae4,metalness:b?.53:.28,roughness:b?.22:.225,clearcoat:.96,clearcoatRoughness:.09,envMapIntensity:1.27,side:T.DoubleSide}),
    glass=mat(0x101c29,.075,.35,{envMapIntensity:1.28}), edge=mat(0x15191e,.21,.38),
    carbon=mat(0x292c31,.285,.42), dark=mat(0x080a0e,.55,.07), rubber=mat(0x202126,.73,.04), 
    chrome=mat(0xbcc4cc,.21,.86), alloy=mat(b?0x51565c:0x5c6068,.26,.78),
    steel=mat(0x666b70,.43,.65), red=mat(0xb00b1d,.23,.39),
    brakes=mat(0xce0514,.22,.27,{emissive:0xff0110,emissiveIntensity:1.0}),
    lamps=mat(0xf5faff,.19,.23,{emissive:0xd6edff,emissiveIntensity:1.5}),
    lens=mat(0x69061b,.13,.42), blue=mat(0x0085ee,.3,.25);
  // Bake rigid components into a single draw per material.
  let parent=group,drsPivot=null;
  const drsOffset=new T.Vector3(0,1.298,2.069);
  const batches=new Map();
  const cabinGlass=mat(0x102238,.06,.41,{transparent:true,opacity:.81,depthWrite:false,envMapIntensity:1.52});
  cabinGlass.forceSinglePass=false;
  // The pitch of the carbon twill is measured in object space, so its
  // orientation remains fixed to the panels while the vehicle moves.
  carbon.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 carbonLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n carbonLocal=position;');
    shader.fragmentShader='varying vec3 carbonLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 weaveUV=vec2(carbonLocal.x-carbonLocal.z*.8+carbonLocal.y*.65,carbonLocal.y+carbonLocal.z*.62+carbonLocal.x*.83)*119.;
      vec2 size=fwidth(weaveUV);
      float mask=1.-smoothstep(.47,1.95,max(size.x,size.y));
      vec2 ribbon=fract(weaveUV)*2.-1.;
      float axis=step(2.,mod(floor(weaveUV.x)+floor(weaveUV.y),4.));
      float shading=mix(ribbon.x*ribbon.x,ribbon.y*ribbon.y,axis);
      diffuseColor.rgb*=mix(1.,.89+.37*axis-.32*shading,mask);
    `);
  };
  const seat=mat(0x14161d,.71,.02), brushed=mat(0x92989c,.26,.82),
    satin=mat(0x474b51,.31,.55);
  paint.vertexColors=true;
  function ao(x,y,z) {
    x=Math.abs(x);
    let value=1-.32*(1-smooth((y-.144)/.34));
    const rearZone=smooth((z-(b?1.926:1.893))/.24);
    if(!b)value-=.11*Math.exp(-(((y-.862)/.07)**2))*smooth((z-1.44)/.36);
    if(rearZone>0){
      const dim=(b?.18:.23)*Math.exp(-(((y-(b?.557:.424))/.112)**2))*(1-smooth((x-.201)/.165));
      value-=rearZone*(dim+.086*Math.exp(-(((y-(b?.819:.67))/.086)**2)));
    }
    value-=.08*Math.exp(-(((x-.804)/.092)**2))*(1-smooth((Math.abs(z-.255)-.6)/.738))*Math.exp(-(((y-(b?.898:.779))/.051)**2));
    return Math.max(.33,value)
  }
  function add(geo,m) {
    if(!batches.has(parent))batches.set(parent,new Map());
    const set=batches.get(parent);
    if(!set.has(m))set.set(m,{p:[],n:[],u:[],i:[],c:[]});
    const a=set.get(m), off=a.p.length/3;
    if(!geo.attributes.normal)geo.computeVertexNormals();
    const {position,normal,uv}=geo.attributes;
    for(let j=0;j<position.count;j++){
      a.p.push(position.getX(j),position.getY(j),position.getZ(j));
      if(m===paint){const t=ao(position.getX(j),position.getY(j),position.getZ(j));a.c.push(t,t,t);}
      a.n.push(normal.getX(j),normal.getY(j),normal.getZ(j));
      if(m.map)a.u.push(uv.getX(j),uv.getY(j));
    }
    if(geo.index)for(const i of geo.index.array)a.i.push(i+off);
    else for(let i=0;i<position.count;i++)a.i.push(off+i);
    geo.dispose();
  }
  function finish(){
    for(const [root,set] of batches)for(const [m,a] of set){
      const geo=new T.BufferGeometry();
      for(const [key,d,size] of [['position',a.p,3],['normal',a.n,3],['uv',a.u,2],['color',a.c,3]])
        if(d.length)geo.setAttribute(key,new T.Float32BufferAttribute(d,size));
      geo.setIndex(a.i);
      if(root===drsPivot)geo.translate(-drsOffset.x,-drsOffset.y,-drsOffset.z);
      const mesh=new T.Mesh(geo,m);
      mesh.castShadow=!m.transparent; mesh.receiveShadow=true;
      if(m===cabinGlass)mesh.renderOrder=2;root.add(mesh);
    }
    batches.clear();
  }
  function grid(m,w,h,fn) {
    const geo=new T.BufferGeometry(),p=[],indices=[],uv=[];
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      p.push(...fn(i/w,j/h,i,j)); if(m.map)uv.push(i/w,j/h);
      if(i&&j){ const d=j*(w+1)+i; indices.push(d-w-2,d-w-1,d,d,d-1,d-w-2); }
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    if(uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);add(geo,m);
  }
  const lerp3=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)];
  function strip(m,a,c){grid(m,a.length-1,1,(u,v,i)=>v?c[i]:a[i]);}
  function box(m,x,y,z,w,h,l,ry=0,rx=0,rz=0){
    add(new T.BoxGeometry(w,h,l).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z),m);
  }
  function ell(m,x,y,z,w,h,l,rx=0,ry=0,rz=0) {
    add(new T.SphereGeometry(1,w>.06?16:10,w>.06?10:6).scale(w,h,l).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),m);
  }
  function cyl(m,x,y,z,r,len,axis='x',r2=r,n=32){
    const geo=new T.CylinderGeometry(r2,r,len,n);
    if(axis==='x')geo.rotateZ(-PI/2);
    if(axis==='z')geo.rotateX(PI/2);
    add(geo.translate(x,y,z),m);
  }
  function line(m,r,p,loop=false,n=6){
    if(p.length===2) {
      const a=v3(p[0]),c=v3(p[1]),mid=a.clone().lerp(c,.5),dir=c.clone().sub(a);
      const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());
      add(new T.CylinderGeometry(r,r,dir.length(),n).applyQuaternion(rot).translate(mid.x,mid.y,mid.z),m);
      return;
    }
    const curve=new T.CatmullRomCurve3(p.map(v3),loop);
    add(new T.TubeGeometry(curve,Math.max(8,Math.round(p.length*1.48)),r,n,loop),m);
  }
  // Faces can be wrapped to follow a curved bumper, bonnet or door.
  function poly(m,points,map,depth=0){
    const p=points.map(a=>map(a[0],a[1],0)), tri=T.ShapeUtils.triangulateShape(points.map(a=>new T.Vector2(...a)),[]);
    for(let j=0;j<(depth?2:1);j++){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute((j?points.map(a=>map(a[0],a[1],depth)):p).flat(),3));
      geo.setIndex(tri.flat()); add(geo,m);
    }
    if(depth)strip(m,[...p,p[0]],[...points,points[0]].map(a=>map(a[0],a[1],depth)));
  }
  function texture(w,h,draw) {
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    draw(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;return map;
  }
  function label(w,h,draw) {
    return mat(0xffffff,.34,.22,{map:texture(w,h,draw),transparent:true,alphaTest:.12,depthWrite:false});
  }
  function print(ctx,str,x,y,size,color,weight='bold',font='Arial') {
    ctx.font=weight+' '+size+'px '+font;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=color;ctx.fillText(str,x,y);
  }
  // Cubic Hermite stations keep the highlight continuous across adjacent panels.
  function loft(A) {
    const slope=(a,c,k)=>(c[k]-a[k])/(c[0]-a[0]);
    const tangents=A.map((p,i)=>p.map((_,j)=>{
      const l=A[i-1],r=A[i+1];
      if(!l)return slope(p,r,j); if(!r)return slope(l,p,j);
      const a=slope(l,p,j),c=slope(p,r,j);return a*c>0?2*a*c/(a+c):0;
    }));
    return (q,k)=>{
      let i=0;while(i<A.length-2&&q>A[i+1][0])i++;
      const l=A[i],r=A[i+1],len=r[0]-l[0],t=sat((q-l[0])/len);
      return mix(l[k],r[k],smooth(t))+t*(1-t)*len*((1-t)*tangents[i][k]-t*tangents[i+1][k]);
    };
  }

  const front=b?-2.397:-2.226,rear=b?2.387:2.233,axles=b?[[-1.47,.35,.797,.278],[1.39,.35,.798,.287]]:[[-1.205,.35,.811,.278],[1.255,.36,.792,.328]];
  const shell=loft(b?[
    [front,.891,.709,.772,.751],[-2.31,.902,.766,.825,.798],[-2.059,.924,.803,.895,.842],[-1.49,.949,.84,.941,.895],
    [-1.12,.929,.857,.948,.9],[-.83,.908,.853,.932,.89],[.1,.897,.868,.919,.899],[.81,.912,.887,.932,.928],
    [1.39,.958,.902,.954,.954],[1.88,.938,.917,.956,.955],[2.233,.908,.88,.93,.924],[rear,.898,.841,.895,.884]
  ]:[
    [front,.841,.474,.529,.554],[-2.117,.864,.563,.584,.649],[-1.922,.918,.684,.645,.756],[-1.689,.949,.735,.704,.815],
    [-1.205,.957,.772,.775,.849],[-.79,.901,.758,.799,.782],[-.32,.864,.738,.786,.761],[.244,.858,.751,.795,.776],
    [.725,.916,.782,.844,.823],[1.255,.972,.837,.908,.921],[1.657,.965,.819,.893,.887],[2.01,.925,.772,.844,.841],[rear,.907,.717,.78,.763]
  ]);
  const width=z=>shell(z,1),belt=z=>shell(z,2);
  const endWeight=z=>smooth((Math.abs(z)-Math.abs(z<0?front:rear)+.638)/.638);
  const turn=z=>(z<0?-1:1)*(z<0?b?.234:.283:b?.219:.258)*endWeight(z);
  const warp=q=>q+(1-q)*q**4;
  const recede=q=>.462*q*q+.538*q**5;
  const crest=(z,u)=>{
    u=Math.abs(u);
    const a=shell(z,3),c=shell(z,4);
    const k=b?.755:.776;
    if(u<k) {
      const p=sat(u/k);
      return mix(a,c,smooth(p**(b?1.45:2.1)))-.009*Math.sin(PI*p)**2;
    }
    return mix(c,belt(z),1-Math.sqrt(Math.max(0,1-((u-k)/(1-k))**2)));
  };
  const deck=(z,u,offset=0)=>{
    const q=Math.abs(u),bend=endWeight(z);
    return [Math.sign(u)*width(z)*mix(q,warp(q),bend),crest(z,q)+offset,z-turn(z)*recede(q)];
  };
  const sill=b?.164:.149;
  const opening=z=>{
    for(const [zz,r] of axles){
      const d=Math.abs(z-zz),R=r+.033;
      if(d<R)return r+Math.sqrt(R*R-d*d);
      if(d<R+.026)return mix(r,sill,(d-R)/.026);
    }
    return sill;
  };
  // Pressed front and rear cross-sections from valance to shoulder.
  const frontShape=loft(b?[
    [.15,-.008,-.018],[.198,.006,-.012],[.28,-.003,-.018],[.468,.022,-.008],[.527,.026,.006],[.56,.018,.002],[.66,-.008,-.004],[.707,0,0]
  ]:[
    [.14,-.008,-.031],[.188,.023,-.01],[.264,.018,-.008],[.323,.002,-.006],[.431,.025,.008],[.469,0,0]
  ]);
  const rearShape=loft(b?[
    [.15,-.021,-.052],[.246,.006,-.014],[.323,.03,.015],[.377,.05,.025],[.413,.05,.024],[.444,.03,.009],[.476,.032,.008],
    [.608,-.005,.001],[.682,.015,.013],[.739,-.004,.001],[.818,-.008,-.004],[.841,0,0]
  ]:[
    [.14,-.018,-.052],[.21,.011,-.009],[.295,.029,.007],[.344,.039,.014],[.419,.046,.022],[.47,.044,.017],[.518,.029,.009],
    [.561,.015,.005],[.602,-.003,-.006],[.637,-.016,-.012],[.676,-.01,-.004],[.718,0,0]
  ]);
  const flank=(s,z,y,off=0)=>{
    const t=sat((belt(z)-y)/(belt(z)-sill));
    const flare=Math.max(...axles.map(([zz])=>smooth(1-(Math.abs(z-zz)-.225)/.547)));
    const relief=endWeight(z);
    const press=(.016*Math.sin(PI*t*1.83)-(.077-.046*flare)*smooth((t-.164)/.829)
      -.019*(1-flare)*Math.exp(-(((t-.697)*7)**2)))*smooth(t*14);
    const edge=(z<0?frontShape:rearShape)(y,2);
    const ridge=(b?.012:.006)*Math.exp(-(((t-.166)/.067)**2))*(1-flare);
    const x=width(z)+off+mix(press+ridge,edge,relief);
    return [s*x,y,z-turn(z)];
  };
  // Seamless return around quarter panels. Virtual fascia coordinate continues down the sides.
  const endPoint=(d,x,y,ext=0)=>{
    const z=d>0?rear:front,ref=d>0?.84:.789,q=Math.abs(x)/ref,s=Math.sign(x),sh=d>0?rearShape:frontShape;
    if(q>1){
      const t=(q-1)*.76;
      return flank(s,z-t*d,y,ext);
    }
    const X=flank(1,z,y)[0], bend=recede(q), corner=smooth((q-.662)/.338);
    const a=X*warp(q);
    let dz=sh(y,1)*(1-bend);
    if(d>0){
      const recess=smooth((y-(b?.434:.293))/.064)*(1-smooth((y-(b?.61:.474))/.059));
      dz-=(b?.05:.052)*recess*(1-smooth((a-.23)/.146));
      dz+=.012*smooth((a-.264)/.171)*(1-smooth((a-.583)/.169))*Math.exp(-(((y-.447)/.142)**2));
    }
    return [s*(a+ext*corner),y,z-turn(z)*bend+d*(dz+ext*(1-corner*.956))];
  };
  const stations=sample(92,t=>mix(front,rear,t));
  for(const [z,r] of axles)for(const s of [-1,1]){
    for(let i=0;i<=15;i++)stations.push(z+s*(r+.033)*Math.sin(PI/2*i/15));
    stations.push(z+s*(r+.059));
  }
  const Z=Array.from(new Set(stations)).sort((a,c)=>a-c);
  const U=[0,.062,.125,.183,.241,.299,.354,.41,.465,.529,.586,.637,.68,.719,.755,.791,.827,.865,.902,.933,.959,.978,.992,.998,1];
  const H=[0,.034,.089,.145,.211,.276,.367,.488,.61,.705,.782,.866,.944,1];
  for(const s of [-1,1]) {
    grid(paint,U.length-1,93,(u,v,i)=>deck(mix(front,rear,v),s*U[i]));
    grid(paint,H.length-1,Z.length-1,(u,v,i,j)=>flank(s,Z[j],mix(belt(Z[j]),opening(Z[j]),H[i])));
    for(const [zz,r] of axles){
      const arch=(t,v)=>{
        const a=PI*t,R=r+.033+v*.036;
        return flank(s,zz+R*Math.cos(a),r+R*Math.sin(a),.004+.009*Math.sin(PI*sat(.26+v*.74)));
      };
      const edgePts=sample(40,t=>arch(t,0));
      edgePts.unshift(flank(s,zz+r+.059,sill,.002));edgePts.push(flank(s,zz-r-.059,sill,.002));
      strip(dark,edgePts,edgePts.map(p=>[s*.573,p[1],p[2]]));
      strip(dark,edgePts.map(p=>[s*.573,p[1],p[2]]),edgePts.map(p=>[s*.573,.16,p[2]]));
      grid(paint,40,4,(u,v)=>arch(u,v));
      line(edge,.005,edgePts,false,4);
    }
  }
  for(const d of [-1,1]){
    const z=d>0?rear:front;
    const section=[...U.slice(1).reverse().map(a=>-a),...U];
    const rings=[...new Set([...H.map(t=>mix(belt(z),sill,t)),...sample(26,t=>mix(sill,belt(z),t))])].sort((a,b)=>a-b);
    grid(paint,section.length-1,rings.length+2,(u,v,i,j)=>{
      const k=section[i];
      const y=j<rings.length?rings[j]:mix(belt(z),crest(z,k),(j-rings.length+1)/3);
      return endPoint(d,k*(d>0?.84:.789),y);
    });
  }
  box(dark,0,.168,0,1.22,.097,rear-front-.55);

  // Recessed glasshouse, rollover rails, window and pillar details.
  // z, roofline, half-width of roof, half-width of belt, belt height
  const canopy=b?[
    [-1.031,.942,.763,.80,.894],[-.848,1.046,.749,.815,.907],[-.50,1.282,.701,.836,.912],[-.24,1.412,.66,.84,.917],
    [.09,1.443,.656,.834,.924],[.8,1.446,.669,.827,.936],[1.599,1.426,.671,.822,.956],
    [1.912,1.389,.651,.794,.958],[2.032,1.344,.655,.803,.941],[2.188,1.018,.712,.761,.927],[2.235,.89,.702,.721,.883]
  ]:[
    [-.906,.789,.738,.782,.755],[-.753,.897,.725,.795,.766],[-.394,1.149,.646,.788,.774],[-.154,1.256,.584,.774,.775],
    [.145,1.302,.565,.768,.78],[.429,1.31,.565,.754,.798],[.798,1.257,.588,.741,.818],
    [1.178,1.105,.631,.76,.859],[1.517,.982,.691,.777,.863],[1.82,.844,.751,.793,.807]
  ];
  const cab=loft(canopy), start=canopy[0][0],end=canopy[canopy.length-1][0];
  const roof=(z,u,dy=0)=>[cab(z,2)*u,cab(z,1)-.038*u*u+dy,z];
  const pillar=(s,z,t,dx=0)=>{
    const p=lerp3([s*cab(z,3),cab(z,4),z],roof(z,s),t);
    p[0]+=s*(.029*Math.sin(PI*t)+dx);return p;
  };
  const windBase=b?-.946:-.83,windEnd=b?-.236:-.134,backBase=b?2.191:1.67,backEnd=b?2.028:.671;

  // Cut the glazing out of the roof and side stampings. The overlay lets the
  // seat backs, binnacle and steering rim read behind the tinted glass.
  const gap=(base,front,t)=>base+(front?1:-1)*(.067-.031*t);
  const neck=(base,front,t,u)=>mix(base,gap(base,front,t),u*u);
  function sheet(a,z,wa,wz){
    grid(paint,28,12,(u,v)=>{
      const k=2*u-1;return roof(mix(a+wa*k*k,z+wz*k*k,v),k);
    });
  }
  sheet(start,windBase,0,.067);
  sheet(windEnd,backEnd,.036,-.036);
  sheet(backBase,end,-.067,0);
  function screen(zz,ze,frontScreen){
    const ratio=frontScreen?.93:b?.94:.926;
    const p=(u,v,dy=0)=>{
      const a=(2*u-1)*ratio;
      const z=neck(mix(zz,ze,v),frontScreen,v,a);
      return roof(z,a,dy+.001);
    };
    grid(cabinGlass,27,16,(u,v)=>p(frontScreen?1-u:u,v));
    for(const i of [0,1]){
      line(edge,.012,sample(16,t=>p(t,i,.002)));
      line(edge,.012,sample(14,t=>p(i,t,.002)));
      grid(paint,4,18,(u,v)=>{
        const a=(2*i-1)*mix(ratio,1,u);
        return roof(neck(mix(zz,ze,v),frontScreen,v,a),a);
      });
      grid(edge,2,16,(u,v)=>p(i?1-u*.012:u*.012,v,.003));
    }
    if(!frontScreen){
      for(let i=1;i<=12;i++)line(satin,.0009,sample(8,t=>p(.019+t*.962,i/13,.0018)),false,3);
      if(b){
        line(edge,.015,[p(.483,.057,.024),p(.615,.127,.021),p(.844,.164,.023)]);
        line(carbon,.008,[p(.551,.141,.029),p(.754,.164,.025),p(.937,.174,.022)]);
      }
    }else for(const j of [0,1]){
      line(edge,.009,[p(.3+.406*j,.014,.015),p(.288+.406*j,.065,.015),p(.086+.417*j,.08,.015)]);
    }
  }
  screen(windBase,windEnd,true);screen(backBase,backEnd,false);
  const sideglass=loft(b?[
    [-.805,.026,.056],[-.643,.029,.704],[-.29,.025,.921],[.157,.031,.949],[1.398,.035,.93],[1.871,.073,.899],
    [1.972,.117,.831],[2.062,.327,.429],[2.071,.36,.368]
  ]:[
    [-.727,.026,.046],[-.591,.021,.669],[-.211,.024,.896],[.167,.027,.929],[.665,.055,.884],[.89,.108,.772],
    [1.073,.201,.514],[1.168,.31,.374],[1.176,.341,.351]
  ]);
  const sa=b?-.805:-.727,sz=b?2.071:1.176;
  for(const s of [-1,1]){
    const side=(z,t,dx=.003)=>pillar(s,z,mix(sideglass(z,1),sideglass(z,2),t),dx);
    grid(cabinGlass,65,8,(u,v)=>side(mix(sa,sz,s>0?1-u:u),v));
    for(const j of [0,1]){
      grid(paint,65,3,(u,v)=>{
        const z=mix(sa,sz,u);
        return pillar(s,z,mix(j,sideglass(z,j+1),v));
      });
      grid(paint,17,7,(u,v)=>pillar(s,j?mix(sz,end,u):mix(start,sa,u),v));
      line(edge,.014,sample(34,t=>side(mix(sa,sz,t),j,.007)),false,5);
      line(edge,.008,[side(j?sz:sa,0),side(j?sz:sa,1)]);
      grid(edge,42,1,(u,v)=>side(mix(sa,sz,u),j===0?v*.02:1-v*.02,.006));
    }
    grid(paint,1,50,(u,v)=>{
      const p=pillar(s,mix(start,end,v),0);
      return [p[0]+s*u*.012,p[1]-.078*u,p[2]];
    });
    // Black inner gaskets prevent the outer pillar paint from showing through
    // the opposite windows under hard frontal sunlight.
    for(const edgeIndex of [0,1]){
      const z1=edgeIndex?sz:sa,z2=edgeIndex?end:start;
      grid(dark,15,3,(u,v)=>pillar(s,mix(z1,z2,u),v,-.006));
    }
    for(const z0 of b?[.34,1.354]:[.512]){
      grid(edge,3,6,(u,v)=>side(z0+(u-.5)*(b?.104:.075)+v*(b?-.057:.084),v,.009));
    }
    if(b){
      line(carbon,.021,sample(22,t=>roof(mix(-.181,1.974,t),s*.916,.025)));
      for(const zz of [-.13,.65,1.82])box(edge,s*.607,cab(zz,1)-.017,zz,.055,.057,.105);
    }
  }
  // Seat shells and dark upholstery, only visible through the windows.
  box(dark,0,b?.931:.8,.277,1.33,.057,b?2.31:1.49);
  ell(edge,0,b?.957:.82,-.538,.663,.086,.242);
  for(const s of [-1,1]){
    const ys=b?1.029:.92,zs=b?.166:.232;
    ell(seat,s*.347,ys,zs,.211,.203,.081,-.193);
    ell(dark,s*.347,ys+.167,zs+.035,.109,.097,.069,-.16);
    for(const k of [-1,1])ell(carbon,s*.347+k*.135,ys,zs-.025,.061,.123,.074,-.16);
    if(b)ell(seat,s*.372,1.097,.982,.141,.087,.069,-.17);
    else line(red,.014,[[s*.582,.816,.724],[s*.485,1.082,.453],[s*.321,1.187,.399],[0,1.186,.4]],false,5);
  }
  line(edge,.016,sample(20,(_,i)=>[-.365+.168*Math.cos(TAU*i/21),(b?.965:.839)+.158*Math.sin(TAU*i/21),-.314-.047*Math.sin(TAU*i/21)]),true,6);
  line(edge,.012,[[0,b?1.368:1.218,-.225],[0,b?1.293:1.132,-.242]]);
  ell(carbon,0,b?1.293:1.132,-.242,.123,.038,.024);

  if(!b){
    grid(carbon,16,16,(u,v)=>roof(mix(windEnd+.016,backEnd-.009,v),1.7*u-.85,.003));
    for(const s of [-1,1])grid(carbon,6,15,(u,v)=>roof(-.068+v*.612,s*(.467-.14*v+.04*(u*2-1)),
      .004+.026*Math.sin(PI*v)*Math.sin(PI*u)));
  }
  else grid(glass,16,16,(u,v)=>roof(mix(-.118,1.365,v),1.53*u-.765,.003));


  // Lathed alloy barrels and carved split spokes. Sidewall markings are
  // painted on an annulus so they turn with the wheel.
  const sideMap=texture(1024,96,(ctx,w,h)=>{
    ctx.fillStyle='#222328';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#323338';
    for(let i=0;i<1024;i+=3)ctx.fillRect(i,0,1,20);
    for(let i=0;i<2;i++){
      const x=256+i*512;
      print(ctx,i?'SPORT    •    CUP  2':'PILOT   SPORT',x,53,39,'#3d3f44','italic 900');
      print(ctx,i?'R  20':'ZR',x-204,56,18,'#424346');
    }
  });
  const sidewall=mat(0xffffff,.72,.04,{map:sideMap}), wheelFinish=mat(b?0x484e57:0xcd1224,.228,b?.69:.51),
    wheelEdge=mat(b?0x9ba3ab:0xe34546,.171,.64),wheelInner=mat(b?0x222429:0x770b1c,.332,.48);
  for(const [az,R,wx,tireW] of axles)for(const s of [-1,1]){
    const w=new T.Group(); w.position.set(s*wx,R,az);group.add(w);wheels.push(w);parent=w;
    const rimR=b?(az>0?.257:.246):(az>0?.269:.257),half=tireW/2;
    const ring=(m,profile,n=45)=>grid(m,n,profile.length-1,(u,v,i,j)=>{
      const [x,y]=profile[j]; return [s*x,y*Math.sin(TAU*u),y*Math.cos(TAU*u)];
    });
    ring(rubber,[[half+.004,R-.028],[half-.005,R-.014],[half-.018,R-.004],[half-.045,R],[-half+.041,R],[-half+.013,R-.011],[-half,R-.034],[-half,rimR],[half-.008,rimR-.004]]);
    ring(sidewall,[[half-.007,rimR-.002],[half+.003,rimR+.006],[half+.009,rimR+.028],[half+.004,R-.028]]);
    for(const k of [-.061,0,.061])ring(dark,[[k-.005,R+.0005],[k+.005,R+.0005]]);
    ring(dark,[[half+.005,rimR+.009],[half+.006,rimR+.014]]);
    ring(wheelFinish,[[half-.004,rimR+.004],[half+.005,rimR-.001],[half+.003,rimR-.009],[half-.013,rimR-.016]]);
    ring(wheelInner,[[half-.012,rimR-.015],[-half,rimR-.015],[-half,rimR]]);
    ring(wheelEdge,[[half+.005,rimR+.001],[half+.005,rimR-.003]]);
    ring(steel,[[half-.089,.203],[half-.065,.202],[half-.065,.107]]);
    ring(satin,[[half-.062,.185],[half-.062,.182]]);
    ring(dark,[[half-.065,.119],[half-.053,.109],[half-.053,.043]]);
    ring(wheelFinish,[[half-.036,.086],[half-.027,.066],[half-.023,.045],[half-.021,.035]],26);
    cyl(brushed,s*(half-.015),0,0,.04,.02,'x',.04,16);
    cyl(edge,s*(half-.002),0,0,.034,.018,'x',.03,12);
    cyl(b?blue:chrome,s*(half+.008),0,0,.016,.005,'x',.016,12);
    const count=b?5:10;
    for(let j=0;j<count;j++){
      const a=TAU*j/count,sa=Math.sin(a),ca=Math.cos(a);
      const spoke=(r,x,d)=>[s*(half+d),r*sa+x*ca,r*ca-x*sa];
      for(const k of [-1,1]){
        const shape=b?[[.055,.014,.019,-.023],[.082,.036,.015,-.015],[.154,.042,.009,-.002],[.196,.071,.009,.001],[rimR-.028,.093,.014,-.009]]:
          [[.054,.006,.016,-.028],[.108,.008,.012,-.008],[.171,.011,.009,.001],[.225,.029,.009,.003],[rimR-.011,.047,.012,-.006]];
        const inner=shape.map(([r,t,e,d])=>spoke(r,k*(t-e),d)),
          face=shape.map(([r,t,e,d])=>spoke(r,k*(t+e-.004),d+.003)),
          outer=shape.map(([r,t,e,d])=>spoke(r,k*(t+e),d));
        strip(wheelFinish,inner,face);strip(wheelEdge,face,outer);
        for(const l of [inner,outer])strip(wheelInner,l,l.map(p=>[p[0]-s*.022,p[1],p[2]]));
      }
      if(b)cyl(steel,s*(half-.019),.054*sa,.054*ca,.008,.011,'x',.008,6);
      for(const r of [.089,.177]){const p=spoke(r,0,-.052);cyl(dark,...p,.004,.005,'x',.004,5);}
    }
    for(let i=0;i<59;i++) {
      const a=TAU*i/59,r=.139+(i%3)*.022;
      grid(dark,1,1,(u,v)=>[s*(half-.063),r*Math.sin(a)+(u-.5)*.008,r*Math.cos(a)+(v-.5)*.008]);
    }
    parent=group;
    const zc=az+(az<0?.166:-.166),xs=s*(wx+half-.051);
    ell(b?red:edge,xs,R,zc,.024,.136,.047);
    box(b?red:edge,xs,R,zc,.048,.175,.071);
    for(let i=0;i<5;i++)box(brushed,xs+s*.025,R+.019*(i-2),zc,.003,.007,.016);
  }

  // Contact occlusion under the floor and each tire
  const shade=texture(128,224,(c,W,H)=>{
    const im=c.createImageData(W,H);
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const x=(i/W-.5)*3.36,z=(j/H-.5)*6.22;
      let alpha=.53*Math.exp(-((x/1.07)**6+(z/2.29)**8))+.32*Math.exp(-((x/.85)**8+(z/2.09)**8));
      for(const [zz,r,xx] of axles)alpha+=.63*Math.exp(-(((Math.abs(x)-xx)/.188)**2+((z-zz)/.34)**2));
      im.data[(j*W+i)*4+3]=Math.min(246,alpha*255);
    }
    c.putImageData(im,0,0);
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(3.36,6.22).rotateX(-PI/2),
    new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  shadow.position.y=.026;shadow.renderOrder=-1;group.add(shadow);
  // Body details

  const badge=label(512,128,(c,w,h)=>{
    if(b){
      ['#5bbce8','#1d48a2','#eb0d2a'].forEach((color,i)=>{
        c.fillStyle=color; c.beginPath();const x=15+i*52;
        c.moveTo(x,118);c.lineTo(x+48,118);c.lineTo(x+99,10);c.lineTo(x+51,10);c.fill();
      });
      c.translate(339,72);c.transform(1,0,-.35,1,0,0);c.scale(1.52,1.24);print(c,'M3',0,0,116,'#eee','900');
    }else{
      c.translate(w/2,h/2+9);c.transform(1,0,-.29,1,0,0);c.scale(1.36,1);
      print(c,'GT3 RS',0,0,102,'#16191b','900');
    }
  });
  const plate=label(512,120,(c,w,h)=>{
    c.fillStyle='#14161a';c.fillRect(0,0,w,h);
    c.fillStyle='#f5bd33';c.fillRect(7,7,w-14,h-14);
    c.fillStyle='#2a508d';c.fillRect(7,7,50,h-14);
    print(c,'UK',32,85,27,'#fff');c.fillStyle='#dbe0ee';for(let i=0;i<12;i++){const t=i*TAU/12,r=13;c.fillRect(30+Math.cos(t)*r,33+Math.sin(t)*r,3.5,3.5);}
    c.translate(283,66);c.scale(.833,.97);print(c,b?'M3  TRG':'GT03  RSR',0,0,90,'#101216','900');
  });
  const britPlate=plate.map;
  const cantonPlate=texture(768,176,(c,w,h)=>{
    c.fillStyle='#15171b';c.fillRect(0,0,w,h);c.fillStyle='#f2f4f4';c.fillRect(5,5,w-10,h-10);
    for(const side of [0,1]){
      c.save();c.translate(side?706:62,31);
      c.beginPath();c.moveTo(-39,0);c.lineTo(39,0);c.lineTo(39,62);c.quadraticCurveTo(39,100,0,111);
      c.quadraticCurveTo(-39,100,-39,62);c.closePath();
      c.fillStyle='#df182a';c.fill();c.lineWidth=2;c.strokeStyle='#292327';c.stroke();c.clip();
      if(!side){
        c.fillStyle='#fff';c.fillRect(-8,17,16,62);c.fillRect(-31,40,62,16);
      }else{
        c.rotate(.82);c.fillStyle='#ffd128';c.fillRect(-39,-15,180,52);
        c.fillStyle='#0c1117';c.beginPath();c.ellipse(39,9,29,14,.07,0,TAU);c.fill();
        c.fillRect(3,4,25,13);c.fillRect(11,0,6,8);
        for(let j of [20,29,48,58])c.fillRect(j,19,6,12);
      }
      c.restore();
    }
    c.save();c.translate(385,94);c.scale(.746,1);
    print(c,b?'BE  300 081':'BE  992 036',0,0,114,'#13151b','900');
    c.restore();
  });
  function setCountry(country){
    plate.map=country===1?cantonPlate:britPlate;
  }
  const meshMap=texture(512,256,(c,w,h)=>{
    c.fillStyle='#07090a';c.fillRect(0,0,w,h);
    for(let j=-1;j<=16;j++)for(let i=-1;i<=26;i++){
      const x=i*20+10*(j%2),y=j*16;
      c.beginPath();
      for(let k=0;k<=6;k++)c.lineTo(x+11.5*Math.sin(PI*k/3),y+10.65*Math.cos(PI*k/3));
      c.strokeStyle='#343a41';c.lineWidth=2.2;c.stroke();
      c.beginPath();c.moveTo(x-9,y+4.8);c.lineTo(x,y+9.9);c.lineTo(x+9,y+4.8);
      c.strokeStyle='#616973';c.lineWidth=1.6;c.stroke();
    }
  });
  const grille=mat(0xffffff,.51,.26,{map:meshMap,emissive:0x15171c,emissiveIntensity:.46});
  function decal(m,x,y,z,w,h){
    grid(m,1,1,(u,v)=>[x+w*(u-.5),y+h*(v-.5),z]);
  }

  function panel(m,d,s,keys,ext,tuck=0) {
    const spline=loft(keys),x0=keys[0][0],x1=keys[keys.length-1][0],wide=x1-x0;
    const N=Math.max(keys.length*2,Math.ceil(wide/.033));
    const count=Math.max(1,Math.ceil(Math.max(...keys.map(k=>k[2]-k[1]))/.047));
    const fn=(u,v,k=0)=>{
      const x=mix(x0,x1,u);
      const y=mix(spline(x,1),spline(x,2),v);
      return endPoint(d,s*x,y,ext+k+tuck*(Math.sin(PI*u)*Math.sin(PI*v)));
    };
    grid(m,N,count,(u,v)=>fn(u,v));
    return fn;
  }
  // Recessed and rolled lips with a graded bevel, louvres follow the fascia.
  function contour(d,s,keys,fill,border,depth=.016,bevel=.006){
    const fn=panel(fill,d,s,keys,depth*.57,-.002);
    const outline=(n,v)=>sample(n,t=>fn(t,v,depth*.43));
    const wall=(v,delta)=>{
      const edgePts=outline(21,v);
      strip(border,edgePts,edgePts.map(([x,y,z])=>[x,y+.016*delta,z-d*.031]));
      line(border,bevel,edgePts,false,5);
    };
    wall(0,-1);wall(1,1);return fn;
  }
  function exhaust(x,y,z,r) {
    const rim=(m,curve)=>grid(m,30,curve.length-1,(u,v,i,j)=>{
      const [ext,rad]=curve[j],a=TAU*u,rho=r*rad;
      return [x+rho*Math.sin(a),y+rho*Math.cos(a),z+ext+.01*Math.cos(a)];
    });
    rim(b?alloy:satin,[[-.115,.95],[-.048,1],[-.008,1.008],[.004,.96]]);
    rim(b?chrome:brushed,[[-.006,1.01],[.003,1],[.008,.943],[.007,.893]]);
    rim(dark,[[.007,.9],[-.004,.83],[-.032,.77],[-.041,0]]);
    rim(steel,[[.003,.867],[.001,.838]]);
  }
  function numberPlate(width,y,z){
    const h=width*.225;
    const face=(u,v,d)=>[(u-.5)*(width+.02),y+(v-.5)*(h+.022),z+.013*(v-.5)-.012*(u*2-1)**2+d];
    grid(edge,12,1,(u,v)=>face(u,v,0));
    for(const i of [0,1]){
      grid(carbon,12,1,(u,v)=>face(u,i,-v*.059));
      grid(edge,1,1,(u,v)=>face(i,v,-u*.059));
    }
    grid(plate,14,1,(u,v)=>face(.014+.972*u,.073+.854*v,.0025));
    for(const x of [-1,1])cyl(steel,x*width*.41,y,z-.002,.004,.006,'z',.004,6);
  }
  // Continuous edge of the splitters, including the short return at each wheel.
  for(const d of [-1,1]){
    const z=d>0?rear:front,ref=d>0?.84:.789,stop=axles[d<0?0:1][0]+d*.439;
    const edgePts=sample(65,t=>endPoint(d,ref*(t*2-1),sill,0));
    const out=sample(65,t=>endPoint(d,ref*(t*2-1),sill,d>0?.016:.061));
    for(const s of [-1,1]){
      for(let i=1;i<=16;i++){
        const zz=mix(z,stop,i/16);
        const a=flank(s,zz,sill),p=flank(s,zz,sill,mix(d>0?.016:.061,.018,i/16));
        if(s<0){edgePts.unshift(a);out.unshift(p);}else{edgePts.push(a);out.push(p);}
      }
    }
    const bottom=out.map(([x,y,z])=>[x,y-(d>0?.019:b?.027:.039),z]);
    const top=out.map(([x,y,z],i)=>lerp3([x,y+.011,z],edgePts[i],.174));
    const inner=edgePts.map(([x,y,z])=>[x*.944,.185,z*.981]);
    strip(carbon,top,bottom);strip(dark,bottom,inner);strip(edge,top,inner);
    line(satin,.0033,top,false,4);
  }

  const sillMark=!b&&label(1024,128,(c,w,h)=>{
    c.fillStyle='#a2081f';c.fillRect(0,0,w,11);c.fillRect(0,h-11,w,11);
    c.fillRect(0,31,200,66);c.fillRect(824,31,200,66);
    c.translate(w/2,h/2+6);c.transform(1,0,-.3,1,0,0);c.scale(1.66,1);print(c,'GT3 RS',0,0,94,'#a2081f','900');
  });
  for(const s of [-1,1]){
    const zf=axles[0][0]+.414,zr=axles[1][0]-.43;
    const lip=sample(21,t=>[s*(.922-.042*Math.sin(PI*t)),.124,mix(zf,zr,t)]);
    const upper=lip.map(([x,y,z])=>[x,.176,z]);
    strip(carbon,lip,upper);strip(carbon,upper,upper.map(([x,y,z])=>[x*.823,.177,z]));
    strip(dark,lip,lip.map(([x,y,z])=>[x*.8,y,z]));
    if(!b){
      grid(sillMark,28,6,(u,v)=>flank(s,(.5-u)*s*1.218-.031,.212+v*.125,.006));
      line(red,.006,lip);
    }
    // Door gaps and handles
    const seams=b?[[[-.893,.855],[-.938,.712],[-.937,.389],[-.88,.245],[-.72,.207],[.186,.212],[.285,.287],[.327,.715],[.334,.887]],
    [[.186,.212],[.66,.216],[.835,.306],[.964,.579],[1.151,.733],[1.254,.794],[1.298,.89]]]:
    [[[-.692,.766],[-.697,.655],[-.648,.416],[-.566,.233],[-.338,.209],[.352,.211],[.488,.274],[.581,.634],[.584,.763]]];
    for(const seam of seams){
      const path=new T.CatmullRomCurve3(seam.map(([z,y])=>new T.Vector3(0,y,z)));
      line(edge,.0038,sample(26,t=>{const {y,z}=path.getPointAt(t);return flank(s,z,y,.005);}),false,4);
    }
    for(const z of b?[.103,1.117]:[.401]){
      const y=b?.789:.673;
      const [x]=flank(s,z,y,.007);
      ell(edge,x,y,z,.012,.022,.096);
      ell(paint,x+.009*s,y+.006,z,.018,.013,.085);
    }
    // Mirrors
    const mz=b?-.648:-.482,my=b?1.00:.876;
    line(edge,.032,[[s*.802,my-.082,mz+.078],[s*.911,my-.022,mz+.05],[s*.974,my,mz]]);
    ell(carbon,s*.982,my,mz,.129,.067,.078,0,-s*.23);
    ell(b?edge:paint,s*.984,my+.023,mz-.008,.126,.057,.076,0,-s*.23);
    ell(glass,s*.987,my+.004,mz+.052,.103,.046,.019,0,-s*.23);
    line(brushed,.0035,sample(12,t=>[s*(.968+.117*t),my-.007+.006*t,mz-.071+.058*t*t]),false,4);
    if(b)line(edge,.013,[[s*.813,my+.043,mz+.056],[s*.869,my+.036,mz+.022],[s*.929,my+.035,mz-.011]],false,6);
    if(s===1){
      const zc=b?1.798:-1.684,yc=b?.75:.603;
      line(edge,.0028,sample(26,(_,i)=>{
        const angle=2*PI*i/27;
        const rounded=t=>Math.sign(t)*Math.abs(t)**(b?.438:1);
        return flank(s,zc+.087*rounded(Math.cos(angle)),yc+.074*rounded(Math.sin(angle)),.004);
      }),true,4);
    }

    // Airflow vanes beneath the undertray
    for(const x of b?[.092,.226,.301,.731]:[.176,.249,.427,.665,.784]){
      const z=endPoint(1,s*x*.896,.2,.036)[2];
      poly(carbon,[[z-.24,.12],[z-.033,.099],[z+.012,.105],[z+.027,.139],[z,.228],[z-.14,.221]],
        (z,y,d)=>[s*(x+d),y,z],.011);
      line(satin,.0025,[[s*(x+.005),.109,z+.011],[s*(x+.005),.135,z+.027],[s*(x+.005),.213,z+.004]]);
    }
  }

  if(!b) {
    const lettering=label(1024,88,(c,w,h)=>{
      c.translate(w*.5,h*.56); c.scale(1.76,.93);
      print(c,'P O R S C H E',0,0,76,'#e5e7e9','900');
    });

    // Intercooler louvers and recessed deck aperture
    grid(dark,24,10,(u,v)=>deck(mix(1.73,2.029,v),.804*(u-.5),.005));
    for(let i=-7;i<=7;i++){
      const u=i*.052;
      grid(carbon,5,9,(q,t)=>deck(mix(1.752,2.011,t),u+.03*(q-.5),.008+.017*Math.sin(PI*q)*Math.sin(PI*t)));
      line(satin,.0034,sample(6,t=>deck(mix(1.758,2.007,t),u,.011+.015*Math.sin(PI*t))),false,4);
    }
    for(const s of [-1,1])grid(brakes,6,1,(u,v)=>deck(1.726+.024*v,s*(.012+.137*u),.018));
    // A smooth ducktail below the high wing
    grid(paint,36,9,(u,v)=>{
      const k=(2*u-1)*.926,raise=.058*smooth(v)*(1-.31*k*k);
      return deck(2.005+.222*v,k,.002+raise);
    });
    grid(paint,36,3,(u,v)=>{
      const k=(2*u-1)*.926;
      const p=deck(2.227,k,.058*v*(1-.31*k*k));
      p[2]+=.006*Math.sin(PI*v);return p;
    });
    // Light bar follows the complete rounded rear, narrowing to a whisker at each end.
    for(const s of [-1,1]){
      panel(edge,1,s,[[0,.585,.708],[.316,.589,.712],[.536,.606,.716],[.697,.621,.713],[.794,.63,.709],[.916,.664,.704],[.97,.694,.7]],.009);
      panel(lens,1,s,[[0,.651,.707],[.442,.647,.712],[.716,.643,.712],[.838,.65,.708],[.941,.69,.699]],.015);
      panel(red,1,s,[[0,.657,.676],[.368,.656,.679],[.663,.649,.681],[.794,.659,.682],[.925,.693,.695]],.02);
      panel(brakes,1,s,[[0,.678,.691],[.369,.676,.69],[.542,.669,.691],[.689,.666,.694],[.768,.67,.696],[.839,.682,.698],[.927,.695,.699]],.023);
      panel(satin,1,s,[[0,.593,.598],[.378,.601,.605],[.657,.627,.632],[.737,.639,.641]],.016);
      for(let i=0;i<16;i++){
        const x=.527+i*.016;
        panel(lens,1,s,[[x,.653,.667],[x+.004,.65,.667]],.024);
      }
    }
    grid(lettering,36,4,(u,v)=>endPoint(1,(u-.5)*.671,.595+v*.053,.016));
    grid(badge,17,4,(u,v)=>endPoint(1,(u-.5)*.239,.519+.057*v,.008));
    numberPlate(.457,.414,rear+.019);
    // Scalloped diffuser and polished twin exhausts
    for(const s of [-1,1]){
      panel(carbon,1,s,[[0,.132,.321],[.125,.132,.319],[.159,.127,.295],[.24,.127,.261],[.408,.131,.264],[.591,.137,.281],[.703,.139,.284],[.827,.145,.266],[.965,.151,.232],[1.032,.15,.178]],.012);
      panel(dark,1,s,[[0,.134,.306],[.086,.134,.303],[.137,.133,.275],[.157,.153,.223],[.162,.184,.2]],.019);
      panel(edge,1,s,[[.17,.149,.186],[.288,.146,.217],[.469,.155,.244],[.637,.167,.242],[.724,.194,.228]],.021);
      panel(satin,1,s,[[.155,.243,.251],[.248,.244,.254],[.437,.248,.257],[.601,.265,.272],[.697,.27,.274]],.019);
      exhaust(s*.074,.219,rear+.084,.063);
      const l=contour(1,s,[[.319,.348,.351],[.347,.318,.38],[.436,.301,.416],[.617,.294,.475],[.702,.303,.483],[.759,.337,.472],[.812,.415,.444],[.817,.428,.431]],grille,carbon,.018,.008);
      for(let j=0;j<3;j++)grid(carbon,24,2,(u,v)=>l(.071+.868*u,.177+j*.266+v*.068,.007+.004*v));
      panel(lens,1,s,[[.535,.492,.496],[.587,.486,.509],[.701,.5,.528],[.809,.531,.547],[.828,.54,.542]],.012);
      panel(red,1,s,[[.56,.494,.498],[.63,.497,.512],[.747,.515,.533],[.814,.537,.539]],.015);
      for(let j=0;j<7;j++){
        const x=.555+j*.026;
        panel(steel,1,s,[[x,.486+.003*j,.488+.003*j],[x+.003,.486+.003*j,.488+.003*j]],.016);
      }
      // Rear brake cooling outlet and vertical flick on the wheel's trailing edge.
      panel(dark,1,s,[[.851,.273,.286],[.881,.224,.413],[.93,.216,.519],[.991,.226,.568],[1.02,.248,.557]],.012);
      for(let j=0;j<3;j++)grid(carbon,10,1,(u,v)=>endPoint(1,s*(.88+.125*u),.25+.074*j+.051*u+.016*v,.023));
      line(carbon,.013,sample(12,t=>endPoint(1,s*(.914+.093*t),.203+.361*t,.03)),false,5);
    }
    // Double aerofoil with a cambered underside and separately hinged upper flap.
    const wing=(z,y,span,chord,climb)=>{
      const cross=[[0,0],[.019,.007],[.07,.011],[.225,.009],[.52,.003],[.812,.004],[1,.009],[1,-.002],[.84,-.011],[.51,-.021],[.29,-.026],[.126,-.024],[.036,-.016],[0,0]];
      grid(carbon,34,cross.length-1,(u,v,i,j)=>{
        const [q,r]=cross[j],a=2*u-1;
        return [a*span,y+r+q*climb+.027*a*a,z+q*chord+.054*a*a];
      });
      line(satin,.0039,sample(24,u=>{const a=2*u-1;return [a*span,y+climb+.005+.027*a*a,z+chord+.054*a*a]}),false,4);
    };
    wing(1.828,1.242,.925,.273,.027);
    drsPivot=new T.Group(); drsPivot.name='GT3 RS • hydraulic DRS blade';
    drsPivot.position.copy(drsOffset);group.add(drsPivot);parent=drsPivot;
    wing(2.054,1.292,.926,.174,.062);
    const logo=label(1024,88,(c,w,h)=>{
      c.translate(w/2,48);c.scale(1.79,.91);
      print(c,'P O R S C H E',0,0,77,'#e0e1df','900');
    });
    grid(logo,25,4,(u,v)=>{
      const a=(u-.5)*1.352,q=.136+.697*v;
      return [a*.926,1.292+.014+q*.062+.027*a*a,2.054+q*.174+.054*a*a];
    });
    parent=group;
    for(const s of [-1,1]){
      cyl(steel,s*.897,1.319,2.117,.017,.054,'x',.017,12);
      cyl(chrome,s*.938,1.319,2.117,.008,.012,'x',.008,10);
    }
    const wingText=label(512,140,(c,w,h)=>{
      c.translate(w/2,84);c.transform(1,0,-.24,1,0,0);c.scale(1.53,1);
      print(c,'RS',0,0,134,'#f1f2f2','900');
    });
    for(const s of [-1,1]){
      const support=[[1.819,.862],[1.789,.94],[1.731,1.136],[1.732,1.196],[1.764,1.249],[1.839,1.293],[1.923,1.301],[2.047,1.285],[2.062,1.251],[1.922,1.248],[1.855,1.228],[1.829,1.195],[1.824,1.16],[1.88,1.024],[2.069,.842],[2.025,.829]];
      poly(carbon,support,(z,y,d)=>[s*(.38+.023*(y-.84)+d),y,z],.038);
      line(satin,.0055,support.slice(0,8).map(([z,y])=>[s*(.417+.023*(y-.84)),y,z]),false,4);
      poly(steel,[[1.817,1.277],[1.886,1.299],[1.969,1.285],[1.962,1.253],[1.874,1.251]],(z,y,d)=>[s*(.438+d),y,z],.005);
      for(const zz of [1.876,1.935])cyl(dark,s*.446,1.272,zz,.009,.012,'x',.009,8);
      line(satin,.011,[[s*.406,1.279,1.992],[s*.419,1.325,2.134]]);
      const sidePlate=[[1.891,1.234],[1.89,1.29],[1.912,1.313],[1.991,1.337],[2.166,1.386],[2.252,1.399],[2.302,1.396],[2.31,1.369],[2.284,1.214],[2.258,1.174],[2.225,1.158],[2.043,1.17],[1.949,1.187],[1.914,1.206]];
      poly(carbon,sidePlate,(z,y,d)=>[s*(.914+d+.073*(y-1.19)),y,z],.017);
      line(satin,.0045,sidePlate.map(([z,y])=>[s*(.931+.073*(y-1.19)),y,z]),true,4);
      grid(wingText,3,2,(u,v)=>{
        const y=1.206+.097*v;
        return [s*(.935+.073*(y-1.19)),y,2.101+s*(.5-u)*.319];
      });
      line(red,.006,[[s*.934,1.222,1.927],[s*.933,1.192,2.109],[s*.932,1.181,2.22]]);

      // Front air extraction, fender vanes and side intakes
      for(const aft of [0,1]){
        const slit=loft(aft?[[.224,.706,.714],[.277,.654,.726],[.421,.571,.755],[.557,.642,.78],[.632,.747,.793],[.647,.793,.797]]:
          [[.356,-.722,-.697],[.389,-.759,-.601],[.438,-.752,-.578],[.544,-.724,-.597],[.633,-.699,-.63],[.664,-.681,-.67]]);
        const plane=(u,v,h)=>{
          const y=aft?.224+.423*v:.356+.308*v;
          return flank(s,mix(slit(y,1),slit(y,2),u),y,h);
        };
        grid(dark,7,22,(u,v)=>plane(u,v,.009));
        for(const edgeU of [0,1]){
          const panelEdge=sample(22,t=>plane(edgeU,t,.01));
          strip(edge,panelEdge,panelEdge.map(([x,y,z])=>[x-s*.016,y,z]));
          line(steel,.0025,panelEdge,false,4);
        }
        grid(carbon,6,22,(u,v)=>plane(aft?.63+.37*u:.29*u,v,.012+.025*Math.sin(PI*u)*Math.sin(PI*v)));
        for(let j=0;j<3;j++)grid(alloy,6,1,(u,v)=>plane(.14+u*.724,(aft?.33:.151)+.141*j+.033*u+.023*v,.017));
      }
      // Flared front fender louvres and asymmetric slats for the bonnet radiator exit.
      const port=(u,v,off=0)=>deck(mix(-1.622,-1.002,v)+.039*Math.cos(PI*u),s*(.73+u*.149+.014*Math.sin(PI*v)),.006+off);
      grid(dark,12,18,(u,v)=>port(u,v));
      for(let j=0;j<7;j++){
        grid(carbon,9,4,(u,v)=>port(u,.046+j*.13+.083*v,.002+.024*v*Math.sin(PI*(.097+u*.806))));
      }
      const exit=(u,v,off=0)=>{
        const z=mix(-1.831,-1.075,v)+.078*u+.041*u*u;
        return deck(z,s*(.053+.014*v+u*(.296+.048*v)+.03*Math.sin(PI*v)),.004+off);
      };
      grid(carbon,14,12,(u,v)=>exit(u,v));
      grid(dark,14,8,(u,v)=>exit(.07+.856*u,.18+.758*v,.004));
      for(let j=0;j<3;j++){
        grid(carbon,6,10,(u,v)=>exit(.174+j*.24+.069*u,.163+v*.767,.007+.028*Math.sin(PI*v)*Math.sin(PI*u)));
        line(satin,.0028,sample(11,t=>exit(.208+j*.24,.163+t*.767,.011+.028*Math.sin(PI*t))),false,4);
      }
      grid(carbon,9,3,(u,v)=>exit(u,.07+.127*v,.003+.025*v*Math.sin(PI*u)));
      line(edge,.0029,sample(28,t=>deck(-2.027+1.192*t,s*(.463+.13*t-.018*Math.sin(PI*t)),.004)),false,4);
      line(edge,.0027,sample(10,t=>deck(-2.087+.06*t*t,s*(.463*t),.003)),false,4);
      // Radiator mouth, brake ducts, DRL airbridge and splitter endplates.
      panel(carbon,-1,s,[[0,.138,.423],[.21,.145,.418],[.335,.149,.383],[.423,.144,.29]],.019);
      contour(-1,s,[[0,.174,.409],[.16,.171,.405],[.256,.177,.391],[.334,.194,.345],[.398,.228,.265],[.399,.239,.256]],grille,edge,.034,.008);
      contour(-1,s,[[.394,.362,.394],[.433,.221,.416],[.475,.198,.429],[.624,.182,.447],[.713,.218,.432],[.747,.292,.417]],grille,carbon,.032,.007);
      for(let i=0;i<4;i++){
        panel(carbon,-1,s,[[.464-.004*i,.22+i*.048,.23+i*.048],[.69,.219+i*.049,.233+i*.049]],.042);
        panel(satin,-1,s,[[.463-.004*i,.23+i*.048,.233+i*.048],[.69,.233+i*.049,.237+i*.049]],.043);
        panel(carbon,-1,s,[[.002,.189+i*.057,.201+i*.057],[.354-i*.036,.226+i*.041,.235+i*.041]],.041);
      }
      panel(edge,-1,s,[[.416,.425,.429],[.455,.424,.455],[.638,.446,.482],[.717,.463,.477]],.024);
      panel(lamps,-1,s,[[.448,.435,.445],[.634,.457,.47],[.695,.465,.474]],.03);
      panel(edge,-1,s,[[.373,.151,.246],[.398,.154,.274],[.427,.177,.279],[.457,.205,.232]],.033);
      const canard=[[-2.14,.121],[-2.137,.199],[-2.114,.236],[-2.062,.27],[-1.968,.338],[-1.909,.36],[-1.855,.372],[-1.836,.353],[-1.882,.168],[-1.903,.124]];
      const canardAt=(z,y,d)=>[s*(.785+d+.406*(z+2.128)+.021*Math.sin((z+2.127)*6.72)),y,z];
      poly(carbon,canard,canardAt,.022);
      line(satin,.0037,canard.map(([z,y])=>canardAt(z,y,.022)),true,4);
      poly(carbon,[[.645,-2.195],[.798,-2.132],[.937,-1.838],[.645,-1.778]],(x,z,d)=>[s*x,.119+d,z],.038);
      line(edge,.006,[[s*.801,.123,-2.131],[s*.888,.123,-2.015],[s*.932,.124,-1.858],[s*.951,.13,-1.694]]);
      // Nested elliptical bezels, spherical projector lenses and four-point running lights.
      const hp=(u,v,d=0)=>[s*(.631+.141*u+.023*v+.25*d),.657+.114*v+.59*d,-2.012+.115*v+.031*u-.77*d];
      const disk=(m,r,d)=>grid(m,46,6,(u,v)=>hp(r*v*Math.cos(u*TAU),r*v*Math.sin(u*TAU),d+.026*(1-v*v)));
      grid(paint,46,6,(u,v)=>hp((1.012+.179*v)*Math.cos(u*TAU),(1.012+.179*v)*Math.sin(u*TAU),.024-.077*v**1.6));
      disk(edge,1.014,.025);disk(glass,.933,.036);
      const ringLamp=(m,r,d,radius)=>line(m,radius,sample(34,(_,i)=>hp(r*Math.cos(TAU*i/35),r*Math.sin(TAU*i/35),d)),true,5);
      ringLamp(steel,.945,.038,.006);
      ringLamp(brushed,.844,.045,.005);
      ringLamp(lamps,.786,.049,.005);ringLamp(chrome,.717,.053,.002);
      for(const i of [-1,1])for(const j of [-1,1]){
        const socket=(u,v,d)=>hp(.307*i+u,.303*j+v,d);
        const rim=(m,radius,depth,inset)=>grid(m,15,3,(u,v)=>socket(radius*v*Math.cos(u*TAU),radius*v*Math.sin(u*TAU),depth+inset*(1-v*v)));
        rim(satin,.241,.060,.005);rim(steel,.221,.064,.006);rim(dark,.197,.068,.006);rim(glass,.165,.071,.009);
        line(brushed,.0033,sample(15,(_,k)=>socket(.162*Math.cos(TAU*k/16),.162*Math.sin(TAU*k/16),.078)),true,4);
        for(const k of [0,1])line(lamps,.0042,[socket(-.128,.017+k*.059,.08),socket(.135,.017+k*.059,.08)],false,4);
        line(blue,.0026,[socket(-.087,-.067,.079),socket(.087,-.067,.079)],false,4);
      }
      line(carbon,.0034,[hp(-.658,0,.059),hp(0,0,.066),hp(.658,0,.059)]);
    }
    const crestMark=label(96,120,(c,w,h)=>{
      c.beginPath();c.moveTo(6,10);c.lineTo(90,10);c.lineTo(83,84);c.lineTo(48,116);c.lineTo(13,84);c.fillStyle='#e2b244';c.fill();
      c.fillStyle='#131416';c.fillRect(13,22,70,9);c.fillRect(34,35,28,42);
      for(let i=0;i<3;i++){c.fillStyle='#a30919';c.fillRect(15,37+15*i,15,8);c.fillRect(66,37+15*i,15,8);}
    });
    grid(crestMark,4,4,(u,v)=>deck(-2.065+.079*v,(.5-u)*.079,.009));
  }
  if(b) {
    const roundel=label(192,192,(c,w,h)=>{
      const disc=(r,color,a=0,k=TAU)=>{c.fillStyle=color;c.beginPath();c.moveTo(96,96);c.arc(96,96,r,a,k);c.fill();};
      disc(95,'#b9c5d1');disc(88,'#0d1118');disc(59,'#fff');
      disc(58,'#2578c4',0,PI/2);disc(58,'#2578c4',PI,PI*1.5);
      print(c,'B M W',96,24,21,'white');
    });
    grid(roundel,8,8,(u,v)=>deck(-2.358+v*.102,(.5-u)*.097,.008));
    decal(roundel,0,.846,rear+.012,.099,.099);
    grid(badge,8,2,(u,v)=>endPoint(1,.405+.146*u,.581+.052*v,.014));
    // Integrated, radiused roof extension and rear washer blade.
    const aero=(u,v,off)=>{
      const k=u*2-1,k2=k*k;
      return [k*(.708+.014*Math.sin(v*PI)-.021*v),1.405-.034*k2+.015*Math.sin(PI*v)+.008*v+off*(.86+.14*smooth(1-v)),1.84+v*.422-.09*k2*v];
    };
    for(const d of [0,-.065])grid(d?edge:paint,28,8,(u,v)=>aero(u,v,d));
    grid(carbon,28,4,(u,v)=>aero(u,1+.012*Math.sin(v*PI),-v*.065));
    grid(lens,18,1,(u,v)=>aero(.287+.426*u,1.015,-.042+v*.024));
    grid(brakes,18,1,(u,v)=>aero(.291+.418*u,1.019,-.037+v*.014));
    for(const s of [0,1])grid(paint,8,4,(u,v)=>{
      const p=aero(s,u,-v*.065);
      p[0]+=(s*2-1)*.007*Math.sin(v*PI);return p;
    });
    // Compact base and tapering antenna blade.
    ell(paint,0,1.437,1.63,.055,.02,.107);
    grid(paint,14,9,(u,v)=>[.053*(1-.965*v)*Math.cos(TAU*u),1.437+.081*v,1.627+.093*v+.119*(1-.891*v)*Math.sin(TAU*u)]);
    // Curvature of the tailgate, license plinth and lateral reveal.
    for(const s of [-1,1]){
      line(edge,.0029,sample(29,t=>{
        const q=t*.68,y=.433+.025*smooth((q-.369)/.277);
        return endPoint(1,s*q,y,.006);
      }));
      line(edge,.0034,sample(23,t=>endPoint(1,s*(.68+.021*Math.sin(PI*t)),.457+.383*t,.005)));
      line(edge,.003,sample(10,t=>deck(2.217+.166*t,s*(.811-.021*t),.004)));
      panel(carbon,1,s,[[0,.133,.308],[.232,.11,.324],[.343,.108,.349],[.457,.126,.363],[.628,.141,.351],[.732,.137,.345],[.821,.165,.38],[.941,.204,.324]],.019);
      panel(steel,1,s,[[0,.268,.277],[.21,.28,.29],[.293,.288,.307],[.331,.31,.319]],.026);
      panel(edge,1,s,[[0,.147,.255],[.194,.134,.271],[.248,.136,.272],[.301,.151,.258],[.338,.177,.23]],.032);
      panel(dark,1,s,[[.295,.165,.263],[.338,.149,.309],[.441,.143,.316],[.566,.154,.301],[.601,.151,.275],[.617,.215,.258]],.038);
      panel(satin,1,s,[[.277,.233,.24],[.336,.304,.316],[.392,.314,.324],[.458,.316,.326],[.562,.299,.309],[.626,.236,.249]],.043);
      panel(carbon,1,s,[[.669,.298,.319],[.694,.282,.454],[.742,.278,.523],[.826,.272,.545],[.93,.268,.446],[.941,.285,.31]],.016);
      panel(dark,1,s,[[.705,.335,.467],[.738,.319,.489],[.784,.315,.505],[.832,.316,.497]],.024);
      panel(lens,1,s,[[.719,.341,.447],[.728,.325,.482],[.748,.325,.485],[.782,.329,.492],[.793,.355,.47]],.028);
      panel(red,1,s,[[.739,.347,.468],[.762,.342,.473]],.031);
      for(let j=0;j<5;j++)panel(satin,1,s,[[.789,.351+j*.022,.354+j*.022],[.874,.369+j*.017,.372+j*.017]],.029);
      // Four staggered metal outlets terminate beyond the far edge of the diffuser.
      exhaust(s*.458,.22,rear+.074,.061);exhaust(s*.595,.222,rear+.031,.061);
      // Jewel lamps: smoked perimeter, contrast-line running light and a clear lower reflector.
      panel(edge,1,s,[[.263,.741,.825],[.271,.73,.841],[.405,.705,.843],[.579,.669,.852],[.677,.661,.856],[.775,.675,.86],[.838,.706,.859],[.919,.782,.855],[.991,.843,.85]],.011);
      panel(lens,1,s,[[.269,.743,.822],[.284,.737,.835],[.456,.697,.84],[.643,.668,.848],[.729,.677,.851],[.814,.705,.85],[.932,.79,.848],[.976,.842,.848]],.018);
      panel(dark,1,s,[[.297,.781,.79],[.439,.741,.802],[.568,.717,.812],[.645,.706,.827],[.69,.73,.826],[.758,.785,.812]],.024);
      panel(red,1,s,[[.332,.805,.813],[.638,.805,.828],[.782,.819,.835],[.941,.838,.842]],.028);
      panel(brakes,1,s,[[.284,.775,.784],[.363,.758,.778],[.555,.722,.755],[.653,.706,.741],[.703,.721,.798],[.738,.773,.811],[.845,.789,.82],[.957,.837,.843]],.031);
      panel(chrome,1,s,[[.738,.711,.722],[.817,.736,.755],[.89,.776,.779]],.027);
      panel(red,1,s,[[.286,.749,.752],[.411,.72,.733],[.613,.677,.691],[.71,.687,.692]],.024);
      // Hatch joint follows the lens as it wraps into the quarter.
      grid(edge,2,8,(u,v)=>endPoint(1,s*(.541+.008*u+.006*v),.665+.195*v,.033));
      for(const pos of [.249,.635]){
        const p=endPoint(1,pos*s,.392,.005);
        cyl(edge,...p,.015,.006,'z',.015,12);cyl(paint,p[0],p[1],p[2]+.004,.012,.005,'z',.012,12);
      }
    }
    panel(edge,1,1,[[-.312,.625,.633],[-.267,.622,.641],[.267,.622,.641],[.312,.625,.633]],.018);
    numberPlate(.486,.557,rear+.02);
    for(const s of [-1,1]){
      // Paired kidneys, textured mesh and sculpted horizontal blades.
      const frame=[[.007,.447,.653],[.016,.266,.699],[.047,.194,.732],[.119,.172,.737],[.235,.16,.727],[.317,.173,.69],[.347,.22,.658],[.352,.319,.62],[.354,.489,.597]];
      contour(-1,s,frame,alloy,edge,.041,.012);
      panel(dark,-1,s,[[.024,.331,.664],[.043,.242,.692],[.088,.197,.712],[.192,.185,.71],[.283,.182,.69],[.325,.23,.655],[.339,.43,.61]],.043);
      panel(grille,-1,s,[[.031,.337,.658],[.045,.246,.688],[.089,.199,.711],[.192,.187,.709],[.283,.184,.688],[.324,.23,.653],[.337,.43,.605]],.046);
      for(let i=0;i<8;i++){
        const h=.221+i*.0637;
        const l=.031+(i===0?.017:0),r=.329-.003*Math.abs(i-4)-(i===7?.027:0);
        panel(carbon,-1,s,[[l,h,h+.026],[r,h-.014,h+.009]],.058);
        panel(alloy,-1,s,[[l,h+.015,h+.021],[r,h+.002,h+.007]],.062);
        panel(steel,-1,s,[[l,h+.021,h+.023],[r,h+.004,h+.006]],.063);
      }
      panel(alloy,-1,s,[[.009,.28,.668],[.021,.26,.678]],.052);
      contour(-1,s,[[.361,.176,.202],[.404,.186,.344],[.478,.179,.439],[.575,.179,.461],[.66,.175,.476],[.749,.19,.475],[.778,.306,.419]],grille,carbon,.019,.009);
      panel(edge,-1,s,[[.417,.168,.222],[.535,.16,.231],[.581,.183,.265],[.633,.168,.45],[.673,.168,.473],[.701,.2,.415]],.039);
      panel(dark,-1,s,[[.657,.193,.42],[.719,.194,.458],[.762,.28,.379]],.042);
      for(let i=0;i<3;i++)panel(carbon,-1,s,[[.459,.26+.063*i,.273+.063*i],[.619,.266+.063*i,.28+.063*i]],.038);
      // Squared LED optical elements, smoked surrounds and the kink in the DRL.
      panel(edge,-1,s,[[.34,.616,.678],[.374,.581,.694],[.461,.534,.709],[.543,.536,.726],[.656,.564,.747],[.755,.612,.747],[.858,.707,.758],[.943,.76,.766]],.016);
      panel(glass,-1,s,[[.358,.615,.673],[.394,.577,.691],[.469,.542,.701],[.516,.543,.713],[.651,.571,.73],[.777,.652,.743],[.911,.744,.753]],.026);
      panel(satin,-1,s,[[.369,.662,.668],[.495,.687,.7],[.728,.715,.727],[.855,.74,.749]],.032);
      panel(blue,-1,s,[[.427,.67,.673],[.487,.675,.683],[.567,.683,.688]],.032);
      for(const x0 of [.382,.553]){
        const lift=x0>.5?.027:0;
        const P=(x,y,z=.044)=>endPoint(-1,s*(x0+x),y+lift+.11*x,z);
        const lensLoop=(r,d)=>sample(25,t=>P(.073+r*.053*Math.cos(t*TAU),.626+r*.038*Math.sin(t*TAU),d));
        grid(alloy,24,4,(u,v)=>P(.073+.055*v*Math.cos(u*TAU),.626+.039*v*Math.sin(u*TAU),.037+.007*v));
        grid(glass,24,4,(u,v)=>P(.073+.046*v*Math.cos(u*TAU),.626+.031*v*Math.sin(u*TAU),.046+.006*(1-v*v)));
        line(brushed,.0036,lensLoop(.88,.047),false,4);
        line(blue,.0035,[P(.047,.647,.053),P(.083,.653,.054),P(.109,.638,.053)]);
        const L=loft([[0,.012,.659],[.14,.024,.623],[.29,.046,.588],[.4,.056,.581],[.7,.105,.584],[.83,.129,.604],[1,.145,.646]]);
        grid(lamps,13,2,(u,v)=>P(L(u,1),L(u,2)+.016*v,.054));
        line(lamps,.006,sample(11,t=>P(L(t,1),L(t,2)+.009,.055)),false,4);
        line(brushed,.0036,[P(.047,.615,.054),P(.082,.618,.055)]);
      }
      // Bonnet and side strakes
      line(edge,.003,sample(28,t=>deck(-2.273+1.296*t,s*(.669+.169*t),.004)),false,4);
      grid(paint,8,28,(u,v)=>deck(-2.327+1.404*v,s*(.312+.087*v+.172*u),.026*Math.sin(PI*v)*Math.sin(PI*u)));
      grid(carbon,6,14,(u,v)=>flank(s,-1.039+.113*u+.038*(1-v),.238+.413*v,.013));
      grid(edge,14,2,(u,v)=>flank(s,-1.035+.211*u,.624+.048*v,.02));
      for(let j=0;j<3;j++)grid([blue,alloy,red][j],2,2,(u,v)=>flank(s,-.995+j*.021+.015*u+.008*v,.633+.031*v,.024));
      grid(paint,64,5,(u,v)=>{
        const z=mix(-1.969,2.071,u);
        return flank(s,z,belt(z)-.028-.018*v,.002+.005*Math.sin(PI*v));
      });
      panel(edge,-1,s,[[.345,.343,.39],[.356,.19,.626],[.367,.236,.57]],.042);
      panel(dark,-1,s,[[.65,.24,.377],[.712,.21,.448],[.775,.224,.42]],.026);
    }
    for(let i=0;i<3;i++)panel([blue,chrome,red][i],-1,-1,[[.162+i*.014,.485,.509],[.174+i*.014,.485,.509]],.067);
  }
  finish();
  function updateAero(isOpen,dt){
    if(!drsPivot)return;
    const open=isOpen?.312:0;
    drsPivot.rotation.x+=(open-drsPivot.rotation.x)*(1-Math.exp(-Math.max(dt||0,0)*16));
  }
  return {group,wheels,brakes,lamps,paint,updateAero,setCountry};
}
