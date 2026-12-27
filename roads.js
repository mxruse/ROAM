/* Wayfinding for the circular and valley routes. One small sign atlas and
   static, merged buffers keep the markers independent of the physics tick. */
function buildRoadside(scene,world){
  const T=THREE, swiss=world.country===1, lane=swiss?1:-1;
  const {sin,cos,atan2,abs,PI,floor,hypot}=Math;
  const [ring,valley]=world.paths;
  const group=new T.Group();group.name='Wayside';scene.add(group);
  const colliders=[],occupied=[],chunks=new Map(),meshes=[];
  const paper='#f1f2ed',ink='#12181e',red='#dc2427',back='#969b99',blue='#1556a0';
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d'),uv={};
  function path(c,pts,w=0){
    ctx.beginPath();ctx.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);
    if(w){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()}
    else{ctx.fillStyle=c;ctx.fill()}
  }
  function rect(c,x=0,y=0,w=256,h=256){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function tile(name,draw){
    const id=Object.keys(uv).length,x=id%4*256,y=floor(id/4)*256;
    uv[name]=[(x+5)/1024,1-(y+251)/1024,(x+251)/1024,1-(y+5)/1024];
    ctx.save();ctx.translate(x+5,y+5);ctx.scale(246/256,246/256);
    ctx.lineJoin='round';ctx.lineCap='round';draw();ctx.restore();
  }
  function text(str,x,y,size,c=ink,maxW=233){
    ctx.fillStyle=c;ctx.font='bold '+size+'px Arial, sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(str,x,y,maxW);
  }
  function disk(c,r){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(128,128,r,0,2*PI);ctx.fill();
  }
  function triangle(rear=false){
    path(rear?back:red,[128,4,255,238,1,238]);
    if(!rear)path(paper,[128,50,219,216,37,216]);
  }
  tile('base',()=>rect('#ffffff',-5,-5,266,266));
  tile('discBack',()=>disk(back,124));
  tile('triBack',()=>triangle(true));
  for(const sense of [-1,1]){
    tile('bend'+sense,()=>{
      triangle();if(sense<0){ctx.translate(256,0);ctx.scale(-1,1)}
      path(ink,[112,195,112,154,144,117],21);
      path(ink,[116,105,154,101,155,140]);
    });
    tile('chevron'+sense,()=>{
      const fg=swiss?red:paper;
      rect(swiss?paper:ink,-5,-5,266,266);
      if(sense<0){ctx.translate(256,0);ctx.scale(-1,1)}
      if(swiss)path(fg,[25,0,124,0,230,128,124,256,25,256,132,128]);
      else for(let i of [0,124])path(fg,[i+7,8,i+68,8,i+122,128,i+68,248,i+7,248,i+60,128]);
    });
    tile('direction'+sense,()=>{
      const c=swiss?paper:ink;rect(swiss?blue:paper);rect(c,3,7,250,242);rect(swiss?blue:paper,6,16,244,224);
      text(swiss?'Talweg':'Wold Vale',128-sense*26,134,126,c,163);
      ctx.translate(128+sense*87,128);ctx.scale(sense,1);
      path(c,[-23,20,1,20,1,67,26,0,1,-67,1,-20,-23,-20]);
    });
  }
  for(const n of [swiss?50:30,swiss?80:60])tile('speed'+n,()=>{
    disk(paper,124);
    if(n===60){disk(ink,117);disk(paper,113);path(ink,[34,195,195,34,222,62,62,222]);}
    else{disk(red,120);disk(paper,94);text(String(n),128,137,131,ink,168)}
  });
  tile('village',()=>{
    const c=swiss?paper:ink;
    rect(swiss?blue:paper,-5,-5,266,266);rect(c,4,10,248,236);rect(swiss?blue:paper,7,21,242,214);
    text(swiss?'Seebach':'HILLWICK',128,134,136,c,223);
  });
  tile('yield',()=>{
    path(red,[0,10,256,10,128,251]);path(paper,[42,37,214,37,128,198]);
    if(!swiss){text('GIVE',128,83,37);text('WAY',128,121,38)}
  });
  tile('yieldBack',()=>path(back,[0,10,256,10,128,251]));
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const material=new T.MeshLambertMaterial({map:tex,alphaTest:.48,vertexColors:true});
  let buf,pt;
  function place(p,yaw){
    const key=floor(p.x/400)+','+floor(p.z/400);
    if(!chunks.has(key))chunks.set(key,{pos:[],uv:[],col:[],index:[]});
    buf=chunks.get(key);
    const dx=cos(yaw),dz=sin(yaw);
    pt=(x,y,z)=>[p.x+x*dx+z*dz,p.y+y,p.z-x*dz+z*dx];
  }
  const colors=new Map();
  function face(a,b,c,d,color='#ffffff',tile='base'){
    const i=buf.pos.length/3,[l,B,r,t]=uv[tile];
    if(!colors.has(color))colors.set(color,new T.Color(color).toArray());
    const C=colors.get(color);
    buf.pos.push(...a,...b,...c,...d);buf.index.push(i,i+1,i+2,i,i+2,i+3);
    buf.uv.push(l,B,r,B,r,t,l,t);buf.col.push(...C,...C,...C,...C);
  }
  function post(x,y,w,h,d,color){
    const a=pt(x-w/2,y,d/2),b=pt(x+w/2,y,d/2),c=pt(x+w/2,y,-d/2),f=pt(x-w/2,y,-d/2);
    const A=pt(x-w/2,y+h,d/2),B=pt(x+w/2,y+h,d/2),C=pt(x+w/2,y+h,-d/2),F=pt(x-w/2,y+h,-d/2);
    face(a,b,B,A,color);face(b,c,C,B,color);face(c,f,F,C,color);face(f,a,A,F,color);face(A,B,C,F,color);
  }
  function panel(key,w,h,y,reverse=null){
    const x=w*.5,Y=y+h;
    face(pt(-x,y,.058),pt(x,y,.058),pt(x,Y,.058),pt(-x,Y,.058),'#ffffff',key);
    face(pt(x,y,.039),pt(-x,y,.039),pt(-x,Y,.039),pt(x,Y,.039),reverse?'#ffffff':back,reverse||'base');
  }
  function valid(p,clearance,gap){
    if(hypot(p.x,p.z)<20||world.isWater(p.x,p.z))return false;
    const q=world.closest(p.x,p.z);
    if(q.dist-q.width<clearance)return false;
    return !occupied.some(o=>(o.x-p.x)**2+(o.z-p.z)**2<gap*gap);
  }
  function sign(path,s,dir,key,w,h,y,reverse=null,side=dir*lane,turn=0){
    if(!path.loop&&(s<8||s>path.length-8))return;
    const p=path.at(s,side*(path.width+w/2+.62));
    if(!valid(p,w/2+.39,6.8))return;
    place(p,p.yaw+(dir<0?PI:0)+turn);
    for(const x of w>1.45?[-w*.324,w*.324]:[0]){
      post(x,-.15,.069,y+h*.62+.15,.067,'#989e9e');
      const pole=pt(x,0,0);
      colliders.push({x:pole[0],z:pole[2],r:.074});
    }
    panel(key,w,h,y,reverse);
    occupied.push(p);
  }
  function marker(path,s,side){
    const p=path.at(s,side*(path.width+.74));
    if(!valid(p,.63,3.15))return;
    place(p,p.yaw);
    const w=swiss?.135:.16,base=swiss?.69:.53;
    post(0,-.12,w,base+.12,.093,'#e4e4de');post(0,base,w,.254,.093,ink);
    post(0,base+.254,w,.095,.093,paper);
    for(let dir of [-1,1]){
      const own=dir*side===lane,x=w*.324*dir,z=.048*dir;
      const y=base+.071;
      const color=swiss?own?'#f1d9a0':paper:own?'#e42f2a':paper;
      if(swiss&&!own){
        for(let h of [y-.012,y+.097])face(pt(-x*.68,h,z),pt(x*.68,h,z),pt(x*.68,h+.065,z),pt(-x*.68,h+.065,z),color);
      }else face(pt(-x,y,z),pt(x,y,z),pt(x,y+.12,z),pt(-x,y+.12,z),color);
    }
  }
  // The sign before each fork points towards the actual interior valley road.
  for(const end of [0,valley.length]){
    const e=valley.at(end),j=ring.nearest(e.x,e.z);
    const q=valley.at(end===0?24:end-24);
    const branch=Math.sign(ring.nearest(q.x,q.z).d)||1;
    for(const dir of [-1,1])sign(ring,j.s-48*dir,dir,'direction'+(branch*dir),2.02,.59,1.53);
    sign(valley,end===0?16:end-16,end===0?-1:1,'yield',.94,.94,1.42,'yieldBack');
  }
  sign(ring,32,1,'village',1.9,.57,1.4);
  sign(ring,216,-1,'village',1.9,.57,1.4);
  for(const [s,dir,n] of [[58,1,swiss?50:30],[191,-1,swiss?50:30],[225,1,swiss?80:60],[36,-1,swiss?80:60]]){
    sign(ring,s,dir,'speed'+n,.79,.79,1.4,'discBack');
  }
  const curvature=(path,s)=>{
    const a=path.at(s+20).yaw-path.at(s-20).yaw;
    return atan2(sin(a),cos(a));
  };
  for(const path of [ring,valley]){
    let last=-200;
    for(let s=35;s<path.length-30;s+=6){
      const a=curvature(path,s),v=abs(a);
      if(v<.61||s-last<87||v<abs(curvature(path,s-6))||v<abs(curvature(path,s+6)))continue;
      const side=Math.sign(a);last=s;
      for(const dir of [1,-1]){
        if(v>.73)sign(path,s-58*dir,dir,'bend'+(-side*dir),1.02,1.02,1.3,'triBack');
        const cant=-side*dir*Math.min(.43,v*.33);
        sign(path,s+dir*8,dir,'chevron'+(-side*dir),swiss?.83:1.4,.75,1.02,'chevron'+(side*dir),side,cant);
      }
    }
    for(let s=44;s<path.length-23;s+=swiss?42:54){
      const turning=abs(curvature(path,s))>.35;
      if(!swiss&&!turning&&s>100)continue;
      for(const side of [-1,1]){
        marker(path,s,side);
        if(turning)marker(path,s+18,side);
      }
    }
  }
  for(const b of chunks.values()){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(b.col,3));
    g.setIndex(b.index);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,material);m.receiveShadow=true;m.castShadow=true;
    group.add(m);meshes.push(m);
  }
  chunks.clear();
  function update(p){
    for(const m of meshes){
      const s=m.geometry.boundingSphere;
      m.visible=(p.x-s.center.x)**2+(p.z-s.center.z)**2<(s.radius+410)**2;
    }
  }
  return {colliders,update};
}
