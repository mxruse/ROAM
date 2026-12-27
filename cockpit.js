/* ROAM. Driver's view models. The driver, steering column and mirror all have
   their own pivots. Distances below are measured from the driver's eye. */
function makeCockpit(index){
 'use strict';
 const T=THREE,B=index===1,{cos,sin,abs,atan2,hypot,PI,exp,min,max}=Math,TAU=PI*2;
 const eye=B?new T.Vector3(-.357,1.245,.315):new T.Vector3(-.355,1.108,.245);
 const group=new T.Group(),cabin=new T.Group();cabin.position.copy(eye);group.add(cabin);
 const mirrors=[],wipers=[],movable=[];
 const point=(x,y,z)=>new T.Vector3(x,y,z),asV=a=>point(...a),L=(a,b,t)=>a+(b-a)*t,sat=n=>max(0,min(n,1));
 const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
 let seed=2718281;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function node(parent,x=0,y=0,z=0,rx=0,ry=0,rz=0){
   const n=new T.Group();n.position.set(x,y,z);n.rotation.set(rx,ry,rz);parent.add(n);return n;
 }
 function ink(w,h,paint=null){
   let c=document.createElement('canvas');c.width=w;c.height=h;let g=c.getContext('2d',{alpha:true});
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   if(paint)paint(g,w,h);
   return {map,g,w,h};
 }
 function fill(g,col,x,y,w,h,r=0){g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
 function text(g,s,x,y,sz,col='#efeff3',weight=600,face='Arial',align='center'){
   g.font=weight+' '+sz+'px '+face;g.textBaseline='middle';g.textAlign=align;g.fillStyle=col;g.fillText(s,x,y);
 }
 function path(g,col,width,list,close=false){
   g.beginPath();for(const p of list)g.lineTo(p[0],p[1]);if(close)g.closePath();
   if(width){g.strokeStyle=col;g.lineWidth=width;g.stroke()}else{g.fillStyle=col;g.fill()}
 }
 function arc(g,col,x,y,r,width=0,a=0,b=TAU){
   g.beginPath();g.arc(x,y,r,a,b);
   if(width){g.strokeStyle=col;g.lineWidth=width;g.stroke()}else{g.fillStyle=col;g.fill()}
 }
 function gradient(g,x,y,X,Y,colors){
   const a=g.createLinearGradient(x,y,X,Y);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
 }
 function surface(k){
   const {map}=ink(512,512,(g,w,h)=>{
     let A=g.createImageData(w,h),p=A.data;
     for(let y=0;y<h;y++)for(let x=0;x<w;x++){
       let val=122;
       if(k===0){
         const a=(((x>>3)+(y>>3))%4)<2;
         const u=(a?x:y)%8,v=(a?y:x)%16;
         val=72+(a?36:0)+sin(u*PI/8)*34+cos(v*PI/16)*8+rand()*16+sin(u*21)*10;
       }else if(k===1)val=140+(rand()+rand()-1)*72+5*cos((x+y)*.28)+9*cos((x*.19+y*.033));
       else if(k===2)val=(hypot(x%16-8,y%16-8)<2.6?44:131)+rand()*26;
       else val=138+rand()*52+16*cos(y*1.5);
       let i=4*(y*w+x);p[i]=val*.96;p[i+1]=val;p[i+2]=val*1.05;p[i+3]=255;
     }
     g.putImageData(A,0,0);
   });
   map.wrapS=map.wrapT=T.RepeatWrapping;return map;
 }
 const twill=surface(0),grain=surface(1),perforation=surface(2),brush=surface(3);
 function physical(color,roughness=.52,metalness=.12,extra={}){
   return new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,envMapIntensity:.72,...extra});
 }
 const carbon=physical(0x858c93,.27,.44,{map:twill,bumpMap:twill,bumpScale:.0011}),
       satin=physical(0x58606a,.37,.71),silver=physical(0xcdd2d9,.23,.83,{map:brush}),
       blade=physical(0xd7dfe7,.2,.69),black=physical(0x050608,.84,.0),
       weave=physical(0x58606b,.92,0,{map:grain,bumpMap:grain,bumpScale:.0015}),
       leather=physical(B?0x515256:0x494b51,.64,.03,{map:grain,bumpMap:grain,bumpScale:.0011}),
       suede=physical(B?0x505059:0x55565b,B?.56:.91,.035,{map:B?perforation:grain,bumpMap:B?perforation:grain,bumpScale:.0015}),
       gloss=physical(0x101217,.19,.31),plastic=physical(0x202226,.54,.075),soft=physical(0x31343a,.49,.12),
       rubber=physical(0x0a0c0f,.66,.01),red=physical(0xce0b1e,.29,.22),cloth=physical(B?0xbb1d15:0xad1120,.66,.02),
       blue=physical(0x3176b0,.55,.06),thread=physical(B?0x8f9398:0xb92a36,.72,.015),
       lime=physical(0xe8c93c,.78,.02),
       paint=new T.MeshPhysicalMaterial({color:B?0x094ca3:0xebeae4,metalness:B?.53:.28,roughness:B?.22:.225,clearcoat:.96,clearcoatRoughness:.09,envMapIntensity:1.27,side:T.DoubleSide}),
       speaker=physical(0x676e78,.44,.48,{map:perforation,bumpMap:perforation,bumpScale:.0013}),
       plate=physical(0x080a0e,.2,.12),
       led=new T.MeshBasicMaterial({color:B?0x85d5ff:0xff5c36,side:T.DoubleSide,toneMapped:false});
 const unlit=(map,alpha=false)=>new T.MeshBasicMaterial({map,color:0xffffff,side:T.DoubleSide,alphaTest:alpha?.42:0,toneMapped:false});
 let target=cabin;
 const batches=new Map();
 function part(geo,m){
   if(!batches.has(target))batches.set(target,new Map());
   const set=batches.get(target);if(!set.has(m))set.set(m,{p:[],n:[],t:[],i:[]});
   const a=set.get(m),k=a.p.length/3;
   if(!geo.attributes.normal)geo.computeVertexNormals();
   const {position:p,normal:n,uv:t}=geo.attributes;
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
     a.p.push(x,y,z);a.n.push(n.getX(i),n.getY(i),n.getZ(i));
     if(m.map){
       if(m.map.wrapS===T.RepeatWrapping){
         const s=m===carbon?8.5:m===speaker?11:7;
         a.t.push(s*(x+z*.37),s*(y+z*.83));
       }else a.t.push(t.getX(i),t.getY(i));
     }
   }
   if(geo.index)for(const i of geo.index.array)a.i.push(k+i);
   else for(let i=0;i<p.count;i++)a.i.push(k+i);
   geo.dispose();
 }
 function seal(){
   for(const [root,set] of batches)for(const [m,a] of set){
     const geo=new T.BufferGeometry();
     for(const [name,arr,n] of [['position',a.p,3],['normal',a.n,3],['uv',a.t,2]])if(arr.length)geo.setAttribute(name,new T.Float32BufferAttribute(arr,n));
     geo.setIndex(a.i);const o=new T.Mesh(geo,m);o.receiveShadow=true;root.add(o);
   }
   batches.clear();
 }
 function grid(m,nu,nv,fn){
   const p=[],t=[],i=[];
   for(let j=0;j<=nv;j++)for(let k=0;k<=nu;k++){
     const u=k/nu,v=j/nv,q=fn(u,v,k,j);
     p.push(q[0],q[1],q[2]);t.push(q[3]??u,q[4]??v);
     if(j&&k){const a=j*(nu+1)+k;i.push(a-nu-2,a-nu-1,a,a-nu-2,a,a-1)}
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(t,2));geo.setIndex(i);part(geo,m);
 }
 function block(m,x,y,z,w,h,d,rad=.002,rx=0,ry=0,rz=0){
   const g=new T.BoxGeometry(w,h,d,rad?5:1,rad?5:1,rad?5:1),p=g.attributes.position;
   const r=min(rad,min(w,h,d)*.48);
   if(r>0){
     const a=point(),b=point(),half=point(w/2-r,h/2-r,d/2-r),rev=half.clone().negate();
     for(let i=0;i<p.count;i++){
       a.fromBufferAttribute(p,i);b.copy(a).clamp(rev,half);a.sub(b).normalize();
       g.attributes.normal.setXYZ(i,a.x,a.y,a.z);a.multiplyScalar(r).add(b);
       p.setXYZ(i,a.x,a.y,a.z);
     }
   }
   part(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),m);
 }
 function panel(m,x,y,z,w,h,rx=0,ry=0,rz=0){part(new T.PlaneGeometry(w,h).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),m)}
 function circle(m,x,y,z,r,d,angle=0,r2=r,N=42){part(new T.CylinderGeometry(r,r2,d,N).rotateX(PI/2+angle).translate(x,y,z),m)}
 function ring(m,x,y,z,r,tube,rx=0){part(new T.TorusGeometry(r,tube,8,60).rotateX(rx).translate(x,y,z),m)}
 function oval(m,x,y,z,w,h,d,ry=0,rz=0){part(new T.SphereGeometry(1,28,16).scale(w,h,d).rotateY(ry).rotateZ(rz).translate(x,y,z),m)}
 function pipe(m,r,pts,corners=7){
   const curve=new T.CatmullRomCurve3(pts.map(asV));
   part(new T.TubeGeometry(curve,pts.length===2?1:pts.length*2,r,corners),m);
 }
 function extrude(m,points,z,d,fillet=.001){
   const shape=new T.Shape(points.map(p=>new T.Vector2(...p)));
   const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:fillet>0,bevelThickness:fillet,bevelSize:fillet,bevelSegments:3,steps:1});
   part(geo.translate(0,0,z),m);
 }
 function curve(m,r,n,fn){pipe(m,r,sample(n,fn))}
 function seam(m,fn,n,width=.00055){
   for(let i=0;i<n;i++)pipe(m,width,[fn(i/n),fn((i+.62)/n)],4);
 }
 // A single type atlas keeps the small switch legends, logotypes and gauges crisp.
 const glyph=ink(1024,1024),letters=unlit(glyph.map,true);
 function tile(index,paint,w=1,h=1){
   const x=(index%8)*128,y=(index>>3)*128,g=glyph.g;
   g.save();g.translate(x,y);g.scale(w,h);paint(g,128,128);g.restore();
 }
 function print(index,s,sz,color='#f0f2f4',weight='bold'){
   tile(index,g=>text(g,s,64,64,sz,color,weight));
 }
 function mark(i,x,y,z,w,h=w,rz=0,rx=0,ry=0,n=1,t=1){
   const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
   for(let k=0;k<uv.count;k++)uv.setXY(k,((i%8)+uv.getX(k)*n)/8,1-((i>>3)+(1-uv.getY(k))*t)/8);
   part(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),letters);
 }
 function mLogo(g,x,y,k,model=false){
   g.save();g.translate(x,y);g.scale(k,k);
   for(let i=0;i<3;i++)path(g,['#63d8ff','#0764dc','#f72f55'][i],0,[[i*13-46,-15],[i*13-34,-15],[i*13-48,15],[i*13-60,15]]);
   text(g,model?'M3':'M',model?17:5,1,42,'#f2f4f8','italic 900','Arial');g.restore();
 }
 tile(0,g=>{
   if(B){
     arc(g,'#8b929e',64,64,63);arc(g,'#14161a',64,64,60);arc(g,'#f3f4f3',64,64,38);
     for(let i=0;i<2;i++){
       g.beginPath();g.moveTo(64,64);g.arc(64,64,37,PI*i,PI*i+PI*.5);g.fillStyle='#1685db';g.fill();
     }
     for(let i=0;i<3;i++){
       g.save();g.translate(64,64);g.rotate((i-1)*.75);text(g,'BMW'[i],0,-49,19,'#f6f9fc','bold');g.restore();
     }
   }else{
     const gold=gradient(g,0,0,120,110,['#f4d072','#af7d32','#fff0a4','#a87526']);
     const shield=[[10,8],[64,1],[118,8],[112,79],[103,96],[83,115],[64,126],[45,115],[25,96],[16,79]];
     path(g,gold,0,shield);path(g,'#4c3717',2,shield,true);
     text(g,'PORSCHE',64,16,18,'#1e130d','900');
     g.save();g.clip();
     for(let i=0;i<4;i++){
       fill(g,i%2?'#8c1514':'#1d1007',64,25+i*10,55,9);
       fill(g,i%2?'#8c1514':'#1d1007',10,65+i*10,54,9);
     }
     for(let i=0;i<3;i++)for(const [x,y] of [[23,35],[72,73]]){
       path(g,'#24180c',3,[[x,y+i*10],[x+13,y+i*10-1],[x+28,y+i*10-8]]);
       path(g,'#24180c',3,[[x+10,y+i*10-1],[x+7,y+i*10-6]]);
     }
     g.restore();const emblem=[[42,42],[86,42],[84,76],[64,96],[44,76]];
     path(g,gold,0,emblem);path(g,'#372810',1.4,emblem,true);
     path(g,'#1a1107',0,[[49,59],[54,52],[60,54],[68,68],[76,65],[79,54],[81,67],[76,74],[70,74],[62,87],[65,74],[58,68],[50,69],[50,64],[56,65],[57,58]]);
   }
 });
 tile(1,g=>mLogo(g,78,64,1.08));
 tile(32,g=>text(g,B?'harman':'BOSE',64,64,B?23:31,'#d1d4d8','italic bold','Arial'));
 tile(33,g=>text(g,'M3',64,64,57,'#f2f6fe','italic bold','Arial'));
 tile(34,g=>text(g,'GT3 RS',64,64,35,'#dedede','italic bold','Arial'));
 tile(35,g=>text(g,'SPORT',64,64,30,'#dfdfe1','bold','Arial'));
 for(const [i,s,size,col] of [[2,'M1',75],[3,'M2',75],[4,'−',99],[5,'+',96],[6,'DRS',48],[7,'AIRBAG',28,'#606267'],[8,'PASМ',42],[9,'PTV+',44],[10,'ESC',47],[11,'MODE',40],[12,'SET',45],[13,'RES',45],[14,'◀',45],[15,'▶',45],[16,'LIM',44],[17,'OK',43],[18,'◇',62],[19,'↩',64],[20,'☎',52],[21,'AUTO',40],[22,'GT3 RS',36],[23,'M MODE',30],[24,'1  2  3  4  5  6  7  8',11],[25,'△',76,'#ed172c'],[26,'START',35],[27,'STOP',35],[28,'SPORT',32],[29,'OFF',43],[30,'12 V',38],[31,'P',48]])print(i,s,size,col);


 // Rim cross-section follows the thumb notches. Split seams run independently
 // of the moulded, slightly elliptical hoop.
 const mount=node(cabin,0,B?-.299:-.295,B?-.486:-.474,-.295);
 const wheel=node(mount),wheelSize=B?.175:.169;
 const plane=(a,v,bias=0)=>{
   const s=sin(a),c=cos(a);
   const thumb=exp(-(((abs(s)-.33)/.14)**2))*max(0,s)*2.84;
   const r=.0196+thumb*.0075+bias;
   const radial=wheelSize+cos(v)*r-.002*thumb;
   const y=s*radial;
   return [c*radial,B?max(y,-.153+cos(v)*.019):y,sin(v)*r*1.16+.006*thumb];
 };
 target=mount;
 circle(rubber,0,-.008,-.13,.060,.174,0,.065);ring(black,0,0,-.061,.062,.003);
 for(const s of [-1,1]){
   pipe(black,.011,[[s*.03,.004,-.139],[s*.127,.034,-.12],[s*.176,.047,-.111]]);
   block(plastic,s*.183,.046,-.107,.076,.028,.029,.008,-.02,0,s*.145);
   for(let k=0;k<3;k++)block(soft,s*(.188+.0032*k),.047,-.091,.0014,.021,.0014,.0005,0,0,s*.145);
   mark(s===1?21:29,s*.163,.043,-.089,.029,.021,s*.144);
 }
 target=wheel;
 grid(suede,146,22,(u,v)=>plane(u*TAU,v*TAU));
 for(let i=0;i<2;i++)seam(i===0?(B?blue:thread):cloth,t=>plane(TAU*t,2.405+.175*i,.00044),198,.00058);
 for(const a of [.95,PI-.95,-.86,PI+.86])curve(black,.00089,12,t=>plane(a,t*TAU,.00026));
 grid(B?red:lime,7,24,(u,v)=>plane(PI*.5+(u-.5)*.065,v*TAU,.00072));
 for(const s of [-1,1]){
    const flip=pts=>pts.map(([x,y])=>[x*s,y]);
    const bladepts=flip([[.075,-.058],[.098,-.065],[.117,-.043],[.128,-.002],[.126,.047],[.113,.086],[.094,.088],[.089,.084],[.098,.034],[.094,.004],[.080,-.039]]);
    extrude(B?carbon:satin,bladepts,-.068,.009,.002);
    pipe(black,.012,[[s*.036,0,-.047],[s*.1,.006,-.054]]);
    mark(s<0?4:5,s*.105,.073,-.055,.017,.017);
    if(B){
      const top=flip([[.060,.021],[.060,.052],[.067,.057],[.091,.055],[.095,.047],[.091,.022]]);
      extrude(red,top,-.028,.021,.003);
      mark(s<0?2:3,s*.077,.042,-.002,.021,.019);
    }
    extrude(plastic,flip([[.024,.051],[.069,.029],[.14,.029],[.151,.04],[.168,.041],[.154,-.039],[.14,-.028],[.084,-.031],[.043,-.052]]),-.03,.027,.004);
    extrude(B?blade:satin,flip([[.050,.037],[.095,.021],[.150,.021],[.146,-.022],[.071,-.026],[.041,-.043]]),-.006,.010,.002);
    extrude(B?carbon:gloss,flip([[.043,.043],[.092,.019],[.147,.016],[.137,-.014],[.073,-.019],[.046,-.034]]),.005,.003,.0013);
    const xx=s*.106;
    extrude(plastic,flip([[.077,.015],[.135,.012],[.13,-.01],[.077,-.014]]),.007,.004,.0012);
    for(const j of [-1,1]){
      block(gloss,xx+j*.0176,-.001,.013,.0146,.021,.004,.001);
      mark((s<0?12:14)+(j===1?1:0),xx+j*.0176,-.001,.016,.016,.014);
    }
    block(soft,xx,0,.013,.012,.023,.005,.0016);
    for(let k=-3;k<=3;k++)block(k===0?blade:satin,xx,k*.0028,.016,.011,.001,.002,.0003);
    if(B){
      block(plastic,s*.060,-.007,.018,.021,.044,.012,.003,0,0,s*.11);
      for(const j of [-1,1])mark(s===1?j===1?20:19:j===1?16:17,s*.060,j*.010-.007,.025,.022,.020);
    }else{
      circle(plastic,s*.127,.042,-.011,.017,.018);ring(satin,s*.127,.042,.0015,.014,.0013);
      circle(s===-1?red:gloss,s*.127,.042,.003,.012,.004);
      mark(s===-1?6:18,s*.127,.042,.0055,.022,.022);
    }
 }
 // Forked lower spoke and the multi-function controllers.
 for(const s of [-1,1]){
   extrude(B?carbon:satin,[[.011,-.161],[.032,-.16],[.034,-.13],[.073,-.052],[.062,-.008],[.027,-.045],[.028,-.088],[.015,-.119]].map(([x,y])=>[x*s,y]),-.028,.026,.003);
   pipe(B?blade:gloss,.0026,[[s*.03,-.151,.002],[s*.037,-.115,.003],[s*.058,-.067,.004]]);
   if(!B){
     extrude(gloss,[[.054,-.023],[.113,-.027],[.121,-.051],[.066,-.098],[.046,-.077]].map(([x,y])=>[x*s,y]),-.026,.017,.004);
     for(let j=0;j<2;j++){
       const x=s*(.104-j*.039),y=-.049-j*.018;
       circle(black,x,y,-.005,.021,.016);circle(j===0&&s===1?red:satin,x,y,.005,.018,.01);
       ring(blade,x,y,.012,.016,.0011);circle(plastic,x,y,.012,.0144,.004);
       for(let k=0;k<21;k++){
          const a=k*TAU/21;
          block(satin,x+cos(a)*.018,y+sin(a)*.018,.006,.00165,.0009,.009,.00022,0,0,a);
       }
       block(thread,x,y+.014,.014,.0023,.004,.0015);
       mark(s===1?(j?10:11):(j?9:8),x,y,.0147,.027,.027);
     }
   }
 }
 if(B){
   extrude(carbon,[[-.028,-.134],[.028,-.134],[.037,-.067],[0,-.034],[-.036,-.067]],-.018,.023,.002);
   mark(1,0,-.105,.009,.029,.030);
   extrude(blade,[[-.026,-.134],[.026,-.134],[.034,-.128],[.012,-.13],[-.03,-.127]],-.008,.014,.001);
 }
 circle(gloss,0,0,-.007,B?.070:.068,.044,0,.063);
 ring(B?satin:blade,0,0,.019,B?.065:.063,.0021);
 circle(black,0,0,.017,.063,.007);
 circle(leather,0,0,.027,.061,.021,0,.064);
 oval(leather,0,0,.035,.061,.061,.009);
 seam(B?soft:cloth,t=>[cos(t*TAU)*.055,sin(t*TAU)*.055,.0391],96,.0007);
 if(B)ring(satin,0,.003,.043,.025,.0016);
 mark(0,0,.004,.045,B?.048:.046,B?.048:.057);
 mark(7,0,-.036,.044,.033,.031);
 target=cabin;

 // Surrounding cabin. The dashboard rolls at the windscreen seal and drops
 // away beneath a narrow line of carbon veneer.
 const zDash=x=>-.749+.075*((x-.28)/.94)**2+.023*(B?1:0);
 const crossY=B?-.268:-.245;
 const shape=[[-.965,-.266],[-1.02,-.236],[-.999,-.219],[-.95,-.218],[-.842,-.222],[-.744,-.236],[-.699,-.249],[-.68,-.277],[-.681,-.31],[-.701,-.346],[-.722,-.402],[-.699,-.459],[-.707,-.55],[-.785,-.766]];
 const line3=new T.CatmullRomCurve3(shape.map(p=>point(0,p[1],p[0])));
 grid(leather,64,50,(u,v)=>{
   let x=L(-.491,1.206,u),q=line3.getPoint(v);return [x,q.y+(B?-.021:0),q.z+zDash(x)+.749];
 });
 for(let k=0;k<2;k++){
   seam(thread,t=>{let x=L(-.476,1.18,t);return [x,crossY+.009+k*.001,zDash(x)+.018-k*.005]},191,.00081);
 }
 grid(carbon,72,3,(u,v)=>{let x=L(-.481,1.18,u);return [x,L(-.426,-.361,v),zDash(x)+.074]});
 for(let j of [0,1]){
   curve(j===1&&B?led:satin,.0023,42,t=>{let x=L(-.481,1.18,t);return [x,L(-.425,-.361,j),zDash(x)+.076]});
 }
 block(black,.356,-.693,-.773,1.66,.60,.16,.031);
 block(leather,.857,-.544,-.607,.604,.232,.058,.026);
 block(plastic,.773,-.465,-.573,.16,.023,.015,.006);
 // Vents with angled louvers, anodised bezels and satin thumb tabs.
 function vent(x,y,z,w,h,ry=0,count=5){
   const previous=target;target=node(cabin,x,y,z,0,ry);
   block(satin,0,0,0,w+.014,h+.014,.024,.009);
   block(black,0,0,.008,w+.005,h+.006,.018,.007);
   for(let i=0;i<count;i++){
     const Y=(i/(count-1)-.5)*(h-.009);
     block(soft,0,Y,.019,w-.008,.0035,.011,.001,.2);
   }
   for(let j=1;j<6;j++)block(black,(j/6-.5)*w,0,.019,.002,h-.005,.012,0);
   block(satin,0,0,.027,w*.39,.008,.009,.002);block(blade,0,0,.032,w*.35,.002,.002,.0004);
   target=previous;
 }
 vent(-.341,B?-.302:-.32,-.654,.146,.075,.21,6);
 vent(1.003,-.31,-.657,.197,.058,-.22);
 for(const s of [-1,1])vent(.354+.104*s,B?-.423:-.459,B?-.611:-.633,.15,.057,-.103);
 block(plate,.351,B?-.424:-.458,-.579,.048,.061,.014,.004);mark(25,.351,B?-.418:-.453,-.569,.039);
 for(const s of [-1,1]){
   const X=.355+s*.844;
   block(leather,X,-.475,.019,.139,.503,1.511,.047,0,s*.047);
   block(black,X,-.223,.043,.129,.045,1.522,.016,0,s*.044);
   block(leather,X-s*.039,-.228,.035,.088,.064,1.487,.011,0,s*.016);
   
   block(plastic,X-s*.103,-.466,-.064,.092,.12,.674,.033);
   block(black,X-s*.102,-.377,-.305,.027,.067,.254,.013,0,0,s*.14);
   pipe(blade,.009,[[X-s*.111,-.384,-.387],[X-s*.133,-.356,-.324],[X-s*.123,-.354,-.24]]);
   if(!B)pipe(cloth,.012,[[X-s*.13,-.375,-.32],[X-s*.152,-.405,-.24],[X-s*.149,-.402,-.209],[X-s*.137,-.38,-.255]]);
   // A-pillar moulding and weather strips.
   function post(t,u,delta=0){
      return [.355+s*(L(.808,.684,t)+u*.037+delta+.013*sin(t*PI)),L(-.242,.217,t)+u*.021,L(-.991,-.346,t)+u*.048];
   }
   grid(weave,18,6,(u,v)=>post(u,v*2-1,-.011*sin(v*PI)));
   for(let j of [-1,1])curve(rubber,.009,14,t=>post(t,j));
   curve(plastic,.021,12,t=>post(t,.54,.011));
   curve(weave,.043,8,t=>[.355+s*(.706+.049*t),.205,.98*t-.347]);
   block(weave,.355+s*.737,-.157,.482,.124,.836,.15,.03);
   block(rubber,.355+s*.721,.063,.402,.049,.329,.047,.016);
   block(weave,.355+s*.437,.181,-.086,.519,.061,.323,.02);
   const trim=target;target=node(cabin,X-s*.104,-.203,-.492,-.022,-s*1.02,.013);
   // Canted tweeter fixed to the sail panel just inboard of the mirror.
   const surround=[[-.082,-.05],[.083,-.043],[.084,-.008],[.067,.023],[.043,.044],[.021,.051],[-.024,.051],[-.048,.042],[-.067,.021],[-.08,-.011]];
   const sail=surround.map(([x,y])=>[x*s,y]);
   extrude(black,sail,-.041,.034,.008);
   extrude(soft,sail.map(([x,y])=>[x*.95,y*.86]),-.003,.008,.003);
   circle(satin,0,.003,.011,.039,.009);
   circle(speaker,0,.003,.016,.036,.005);
   ring(blade,0,.003,.018,.036,.00084);
   mark(32,0,-.018,.019,.042,.022);
   target=trim;
   // Leather beltline, door pull and a weatherseal following the glass.
   curve(black,.009,14,t=>[X-s*.045,-.183+.013*sin(t*PI),L(-.823,.813,t)]);
   grid(weave,17,7,(u,v)=>[X-s*(.072+.008*sin(v*PI)),L(-.435,-.238,v),L(-.704,.735,u)]);
   grid(carbon,20,4,(u,v)=>[X-s*(.091+.004*sin(u*PI)),L(-.316,-.255,v)+.017*cos(u*4),L(-.682,.737,u)]);
   curve(B?led:blade,.0018,24,u=>[X-s*(.092+.004*sin(u*PI)),-.308+.017*cos(u*4),L(-.682,.737,u)]);
   seam(thread,t=>[X-s*.069,-.249+.002*sin(t*PI),L(-.643,.41,t)],115,.00077);
   pipe(black,.014,[[X-s*.005,-.208,-.72],[X-s*.003,-.165,-.628],[X-s*.006,-.14,-.601]]);
   // Close the front footwell and join the front edge to the windscreen.
   block(black,X-s*.026,-.413,-.777,.116,.44,.249,.024);
   block(leather,X-s*.025,-.248,-.818,.125,.089,.25,.026);
   block(rubber,X-s*.015,-.222,-.874,.087,.076,.208,.022,.26,0);
   block(black,X,-.188,-.604,.101,.078,.277,.024,.094);
   block(leather,X-s*.017,-.193,-.475,.096,.068,.444,.022,-.039);
   curve(black,.011,10,t=>[X-s*.048,-.202+.016*t,L(-.75,-.087,t)]);
   curve(satin,.00157,10,t=>[X-s*.061,-.201+.016*t,L(-.75,-.087,t)]);
   curve(weave,.021,9,t=>[X-s*.02,-.226+.041*t,-.817-.15*t]);
   block(weave,X-s*.014,-.733,.037,.158,.365,1.472,.024);
 }
 // Floor pan, deep-pile foot mats, passenger carbon shell and sport bolsters.
 block(black,.355,-.934,.033,1.71,.187,1.833,.048);
 block(weave,.355,-.805,-.445,1.542,.089,.849,.031);
 block(black,.355,-.738,-.733,1.57,.371,.142,.047);
 block(rubber,.355,-.747,-.616,1.62,.183,.215,.036,-.38);
 for(let side of [-1,1]){
   const x=.355+side*.358;
   block(leather,x,-.714,.234,.514,.173,.548,.061,-.108);
   block(suede,x,-.621,.209,.326,.062,.444,.024,-.122);
   for(let flank of [-1,1]){
     oval(leather,x+.19*flank,-.611,.217,.074,.082,.27);
     oval(leather,x+.173*flank,-.328,.417,.069,.318,.093,.13*flank,.061*flank);
     oval(leather,x+.19*flank,-.166,.481,.079,.144,.084);
     pipe(B?blue:thread,.002,[[x+.149*flank,-.612,.282],[x+.145*flank,-.348,.324],[x+.134*flank,-.124,.39],[x+.121*flank,-.017,.444]]);
   }
   block(carbon,x,-.292,.521,.43,.701,.084,.039,-.179);
   block(suede,x,-.294,.45,.291,.585,.084,.041,-.168);
   block(leather,x,.002,.499,.29,.273,.12,.04,-.16);
   mark(B?1:34,x,.038,.437,.131,.101,0,.164,PI);
   for(let j=-1;j<=1;j++)pipe(soft,.0026,[[x+.123,-.393+j*.069,.395],[x,-.417+j*.069,.386],[x-.123,-.393+j*.069,.395]]);
 }
 block(weave,.355,.234,-.014,1.545,.068,1.03,.022);
 block(black,.355,.225,-.413,1.435,.043,.068,.017,.35);
 block(weave,.355,.206,-.409,1.419,.039,.046,.013,.34);
 // Body-coloured bonnet and outer wings, viewed through the glass.
 function bonnet(x,t){
   const y=(B?-.301:-.292)-(B?.116:.16)*t*t-.023*sin(t*3.4);
   const crest=(B?.062:.087)*exp(-(((abs(x)-.736)/.145)**2))*(1-.37*t);
   const bulge=B?.019*exp(-((x/.306)**4))*(1-t)*sin(t*PI):-.013*exp(-((x/.333)**4));
   return [.355+x,y+crest+.012*cos(x*6)+bulge,L(-.928,B?-2.653:-2.443,t)];
 }
 grid(paint,76,28,(u,t)=>bonnet((u-.5)*1.82,t));
 for(let s of [-1,1]){
    curve(rubber,.0023,17,t=>bonnet(s*(.61-.165*t),t));
    if(!B){
      grid(black,12,8,(u,v)=>{let p=bonnet(s*(.075+u*(.423-.138*v)),.28+.345*v);p[1]+=.005;return p});
      for(let j=0;j<7;j++)curve(carbon,.0045,9,t=>{let p=bonnet(s*(.083+t*(.404-.122*j/7)),.29+j*.048);p[1]+=.011;return p});
      for(let j=0;j<4;j++)curve(rubber,.0056,9,t=>{let p=bonnet(s*(.699+.125*t),.28+j*.048);p[1]+=.008;return p});
    }else{
      grid(paint,12,36,(u,t)=>{
        let p=bonnet(s*(.282+u*.115-.092*t),t*.89);
        p[1]+=.019*sin(u*PI)**2*sin(t*PI);return p
      });
    }
 }


 // Rounded mirrors. Independent UV surfaces accept the live rear-camera feeds.
 function mirror(x,y,z,w,h,rx,ry,wing){
   const saved=target;
   const n=node(cabin,x,y,z,rx,ry);target=n;
   if(wing){
     oval(paint,0,0,-.084,w*.564,h*.651,.085);
     const s=x<0?-1:1;
     pipe(gloss,.021,[[-s*w*.30,-.025,-.074],[-s*w*.48,-.073,-.035],[-s*w*.76,-.098,.018],[-s*w*.86,-.108,.04]]);
     if(B)pipe(gloss,.011,[[-s*w*.19,.054,-.055],[-s*w*.44,.058,-.05],[-s*w*.647,.076,-.032]]);
   }
   const seg=10,r=wing?.035:.013;
   const surround=sample(43,(t,k)=>{
      const j=Math.floor(k/11),u=(j+(k%11)/10)*PI/2;
      return [(j===0||j===3?1:-1)*(w/2-r)+(r+.005)*cos(u),(j<=1?1:-1)*(h/2-r)+(r+.005)*sin(u)];
   });
   extrude(rubber,surround,-.027,.028,.004);
   extrude(satin,surround,.003,.003,.0004);
   extrude(soft,surround,.006,.002,.0005);
   let verts=[0,0,.012],uv=[.5,.5],idx=[];
   for(let j=0;j<4;j++)for(let i=0;i<=seg;i++){
      const t=(j+i/seg)*PI/2,u=(j===0||j===3?1:-1)*(w/2-r)+r*cos(t),v=(j<=1?1:-1)*(h/2-r)+r*sin(t);
      verts.push(u,v,.012);uv.push(.5+u/w,.5+v/h);const k=1+j*(seg+1)+i;
      idx.push(0,k,k%(4*(seg+1))+1);
   }
   const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(idx);
   const surf=new T.Mesh(geom,new T.MeshBasicMaterial({color:0xd5e0e6,side:T.DoubleSide}));n.add(surf);mirrors.push(surf);
   target=saved;
 }
 block(gloss,.341,.142,-.639,.072,.045,.14,.017,-.41);
 block(rubber,.341,.193,-.601,.124,.047,.148,.021,-.65);
 mirror(.341,.108,-.534,.25,.069,.097,-.33,false);
 for(let s of [-1,1])mirror(.355+s*.979,B?-.075:-.089,-.662,.191,.108,-.048,-s*(s===-1?.46:.67),true);
 // Ceramic frit at the windscreen header. The printed dots fall away
 // toward the centre, masking the mirror wiring and glass bonding strip.
 const frit=ink(1024,256,(g,w,h)=>{
   const shade=gradient(g,0,0,0,h,['#07090cf4','#1023343c','#16314b0c','#21466200']);
   fill(g,shade,0,0,w,h);
   for(let i=0;i<13;i++)for(let j=0;j<163;j++){
     const u=(j+.4*(i%2))*6.34;
     const v=4+i*6+71*exp(-(((u-510)/121)**2));
     arc(g,'#0b0d10',u,v,2.42*(1-i/14));
   }
   g.beginPath();g.moveTo(0,0);g.lineTo(1024,0);
   for(let n=1024;n>=0;n-=8)g.lineTo(n,6+72*exp(-(((n-510)/121)**2)));
   g.closePath();g.fillStyle='#0b0d10';g.fill();
 });
 const sunband=new T.MeshBasicMaterial({map:frit.map,transparent:true,opacity:.59,depthWrite:false,side:T.DoubleSide});
 grid(sunband,48,2,(u,v)=>{
   const x=(u-.5)*1.426;
   return [.355+x,.205-(1-v)*.104-.028*x*x,-.481-(1-v)*.164+.07*x*x]
 });
 // The arms mount to a continuous moulded scuttle behind the hood lip.
 grid(black,48,4,(u,v)=>{
   let x=(u-.5)*1.61;
   return [.355+x,-.232-.021*v+.019*x*x,-1.075-.053*v+.021*x*x];
 });
 curve(rubber,.006,32,t=>[.355+(t-.5)*1.57,-.232+.014*(t-.5)**2,-1.079]);
 // Hinged wipers. Front and rear edges run on the same plane as the rain pass.
 for(let x of [-.21,.45]){
    oval(rubber,x,-.232,-1.064,.024,.012,.029);
    circle(soft,x,-.227,-1.059,.011,.012,.905);
    const pivot=node(cabin,x,-.226,-1.061,.905),arm=node(pivot);wipers.push(arm);
    target=arm;
    pipe(plastic,.004,[[0,0,0],[.15,-.016,0],[.37,-.018,.002],[.443,0,0]]);
    block(rubber,.449,0,0,.633,.009,.012,.003);
    block(soft,.451,-.006,0,.075,.013,.013,.002);
    target=cabin;
 }
 // Centre stack and tunnel.
 block(leather,.34,-.602,-.595,.385,.286,.135,.021,-.16);
 block(carbon,.348,-.53,-.509,.34,.056,.043,.007,-.21);
 for(let i=-4;i<=4;i++){
   const x=.348+.034*i;
   block(gloss,x,-.521,-.48,.032,.029,.016,.003,-.13);
   mark(i===0?21:24,x,-.517,-.469,.031,.025,0,-.13);
 }
 block(leather,.347,-.812,-.128,.333,.313,1.29,.043);
 block(carbon,.347,-.635,-.16,.298,.054,1.125,.016);
 block(plate,.35,-.603,-.219,.252,.026,.788,.008);
 for(let s of [-1,1])pipe(blade,.003,[[.351+.143*s,-.61,-.526],[.351+.143*s,-.608,-.191],[.351+.143*s,-.61,.229]]);
 if(B){
   block(gloss,.29,-.574,-.266,.054,.094,.12,.016,.25);
   block(leather,.29,-.535,-.258,.062,.052,.108,.021,.25);
   circle(blade,.405,-.574,-.209,.047,.045,-PI/2);
   circle(gloss,.405,-.551,-.209,.043,.005,-PI/2);
   ring(satin,.405,-.547,-.209,.041,.0018,-PI/2);
   circle(red,.29,-.575,-.411,.019,.024,-PI/2);
   mark(26,.29,-.562,-.411,.031,.03,0,-PI/2);
 }else{
   oval(leather,.338,-.558,-.315,.075,.072,.084);
   pipe(satin,.022,[[.34,-.57,-.315],[.34,-.447,-.27]]);
   oval(suede,.34,-.447,-.277,.042,.039,.056);
   block(gloss,.34,-.407,-.277,.052,.007,.062,.003);
   mark(22,.34,-.403,-.277,.052,.035,0,-PI/2);
 }
 // Live backlit instrument faces.
 const cluster=ink(B?1040:1184,B?444:420),info=ink(896,392);
 const numbers=unlit(cluster.map),consoleFace=unlit(info.map);
 cluster.map.generateMipmaps=false;cluster.map.minFilter=T.LinearFilter;
 const clock=ink(256,256,(g,w,h)=>{
   arc(g,'#0b0e12',128,128,128);arc(g,'#82848a',128,128,120,3);
   for(let i=0;i<60;i++){
     const a=i*PI/30,r=i%5?106:96;
     path(g,'#f0f2f2',i%5?1.7:4,[[128+r*cos(a),128+r*sin(a)],[128+113*cos(a),128+113*sin(a)]]);
   }
   for(let i=1;i<=12;i++){let a=i*PI/6;text(g,String(i*5),128+78*sin(a),128-78*cos(a),18)}
   text(g,'SPORT CHRONO',128,89,10,'#ddd');
   arc(g,'#fa2725',128,128,8);
 });
 const timerPivot=node(cabin,.34,-.172,-.8,-.13,-.31);
 if(!B){
   const panelZ=(x,y)=>-.627+.36*x*x-.238*(y+.227);
   grid(black,40,8,(u,v)=>{
     let x=(u-.5)*.432,y=-.242+(v-.5)*.166-.024*(2*u-1)**4*v;return [x,y,panelZ(x,y)-.005];
   });
   grid(numbers,38,6,(u,v)=>{
     let x=(u-.5)*.418,y=-.231+(v-.5)*.138;return [x,y,panelZ(x,y)+.002];
   });
   const top=(x,t)=>[x,-.164+.025*exp(-((x/.188)**4))-.074*t*t,-.592+.42*x*x-.315*t];
   grid(leather,64,9,(u,v)=>top((u-.5)*.449,v));
   curve(plastic,.008,38,t=>top((t-.5)*.45,0));
   seam(thread,t=>{let p=top((t-.5)*.46,.034);p[1]+=.009;return p},76,.00072);
   for(const s of [-1,1])block(black,s*.213,-.245,-.661,.031,.155,.11,.015,0,s*.077,s*.217);
   ring(satin,0,-.231,-.620,.064,.0026,-.233);ring(blade,0,-.231,-.619,.062,.00084,-.233);
   block(black,.368,-.320,-.602,.285,.153,.028,.011,-.12,-.201);
   panel(consoleFace,.364,-.317,-.583,.264,.119,-.12,-.201);
   target=timerPivot;
   oval(leather,0,-.009,-.049,.057,.06,.057);
   circle(plastic,0,0,-.008,.047,.047);ring(satin,0,0,.017,.042,.003);
   panel(unlit(clock.map,true),0,0,.021,.081,.081);
   target=cabin;
   const hand=node(timerPivot,0,0,.023);target=hand;block(red,0,.014,0,.00135,.045,.00135,.0003);target=cabin;
   movable.push(hand);
 }else{
   const screen=(x,y,d)=>[x,y,-.612+.311*x*x-.219*(y+.258)+d];
   grid(plate,49,7,(u,v)=>screen(L(-.204,.596,u),L(-.331,-.149,v),0));
   for(let j=0;j<=1;j++)curve(satin,.003,30,t=>screen(L(-.204,.596,t),L(-.331,-.149,j),-.001));
   for(let x of [-.204,.596])pipe(gloss,.006,[screen(x,-.331,0),screen(x,-.149,0)]);
   grid(numbers,35,6,(u,v)=>screen(L(-.175,.171,u),L(-.315,-.163,v),.002));
   grid(consoleFace,35,6,(u,v)=>screen(L(.192,.566,u),L(-.315,-.163,v),.002));
   block(gloss,.013,-.348,-.68,.256,.062,.11,.009);
 }
 seal();

 const fmt=v=>String(v).padStart(2,'0');
 function drawCluster(p,state,time){
   const {g,w,h,map}=cluster,speed=Math.round(abs(p.speed)*3.6),rpm=p.rpm||0,gear=p.gear<0?'R':String(p.gear),lit=rpm>(B?6580:8260);
   fill(g,gradient(g,0,0,0,h,['#151a21','#05070a','#050607']),0,0,w,h);
   if(B){
     const left=['#1e64cd','#48c9ff'],right=['#f0532f','#ff2a0c'];
     for(const s of [-1,1]){
       let X=s===1?902:138,C=s===1?right:left;
       let point=t=>[X-s*(t<.44?68+95*(1-t/.44):68-.42*(t-.44)*260),349-t*288];
       path(g,'#202a3b',38,sample(48,point));path(g,C[0],4,sample(48,t=>{const [x,y]=point(t);return [x+s*23,y]}));
       const ratio=s===1?rpm/8000:speed/340;
       path(g,gradient(g,0,320,0,70,C),29,sample(32,t=>point(t*ratio)));
       for(let i=0;i<=8;i++){
         const [x,y]=point(i/8);
         path(g,'#c3d5e5',2.6,[[x-s*15,y],[x+s*7,y]]);
         text(g,String(s===1?i:i*40),x-s*47,y,23,'#ccdae8');
       }
     }
     mLogo(g,531,91,1.4,true);
     text(g,String(speed),489,201,132,'#f5f6f7','italic 700','Bahnschrift, Arial');
     text(g,'km/h',493,270,29,'#a2b4c6');text(g,gear,662,222,75,lit?'#ff5533':'#ffffff','italic 700');
     if(p.gear>=0)text(g,'D',619,240,27,'#a1b2cc');
     path(g,'#355273',3,[[276,309],[400,309],[418,328],[611,328],[626,309],[790,309]]);
     text(g,time,112,390,27);text(g,'M xDrive',506,384,25,'#a6bad3');text(g,Math.round(rpm)+' rpm',888,389,26,'#ededea');
     text(g,'SPORT',255,81,24,'#7ccdfd');text(g,'1/min × 1000',783,82,18,'#d7c9c9');
   }else{
     function dial(cx,cy,r,last,num,value,tint,main=false){
       let grad=g.createRadialGradient(cx,cy,5,cx,cy,r);
       grad.addColorStop(0,'#26292c');grad.addColorStop(.67,'#15181b');grad.addColorStop(.91,'#0c0e10');grad.addColorStop(1,'#242529');
       arc(g,grad,cx,cy,r);arc(g,main?'#d3d6d8':'#727a84',cx,cy,r,main?5:3);
       const th=t=>(.72+t*1.56)*PI;
       if(main)arc(g,'#f32624',cx,cy,r*.863,r*.108,th(.87),th(1));
       for(let i=0;i<=num*5;i++){
         const a=th(i/(num*5)),q=r*(i%5?.86:.792);
         path(g,'#e9ecef',i%5?1.7:3.6,[[cx+q*cos(a),cy+q*sin(a)],[cx+r*.91*cos(a),cy+r*.91*sin(a)]]);
         if(i%5===0)text(g,Math.round(i*last/(num*5)),cx+r*.676*cos(a),cy+r*.676*sin(a),r*(main?.145:.134),'#e6e8ec');
       }
       const a=th(sat(value/last));
       path(g,tint,main?6:3,[[cx-.125*r*cos(a),cy-.125*r*sin(a)],[cx+r*.839*cos(a),cy+r*.839*sin(a)]]);
       arc(g,'#08090b',cx,cy,.083*r);arc(g,'#656974',cx,cy,.083*r,2);
     }
     dial(278,210,134,350,7,speed,'#f0eff4');
     dial(907,212,137,120,6,83+rpm*.001,'#f1371d');
     dial(592,210,180,10,10,rpm/1000,'#fd2824',true);
     text(g,'GT3 RS',592,156,27,'#f2f2f2','italic bold');
     text(g,speed,592,277,65,'#fff','bold','Bahnschrift, Arial');text(g,'km/h',592,315,19,'#c6ced2');text(g,gear,670,236,44,lit?'#ffc340':'#fff');
     text(g,'km/h',276,248,21,'#bdc2c8');
     text(g,'OIL °C',909,249,20,'#ced5df');text(g,time,909,281,25);
     text(g,state.assist?'SPORT':'ESC OFF',71,221,18,state.assist?'#f0ce85':'#ffb500');
     text(g,p.drs?'DRS':'PDK',1100,214,23,p.drs?'#81f14c':'#ddd');
     for(let i=0;i<11;i++)fill(g,rpm>5700+i*295?(i<6?'#d9fc65':i<9?'#ffbc2e':'#ff2922'):'#272b31',465+i*24,10,19,9,2);
   }
   if(p.absActive||p.tcActive||p.escActive)text(g,p.absActive?'ABS':'TC',w*.69,h*.94,23,'#ffb022');
   map.needsUpdate=true;
 }


 // The navigation layer follows the same roads and vehicle position as the
 // full world map. Only its moving crop is redrawn while driving.
 let oldWorld=null,atlas=null;
 function roadMap(world){
   const canvas=document.createElement('canvas');canvas.width=1760;canvas.height=1650;
   const g=canvas.getContext('2d');
   const base=B?'#111e30':'#1d242b';
   fill(g,base,0,0,1760,1650);
   g.translate(375,824);
   for(let i=0;i<237;i++){
     const x=rand()*1614-293,z=rand()*1496-758,angle=rand()*TAU;
     const hue=rand()>.52?(B?'#1a293d':'#283138'):(B?'#162d35':'#202e2b');
     g.save();g.translate(x,z);g.rotate(angle);fill(g,hue,-85,-39,117+rand()*124,82+rand()*79,14);g.restore();
   }
   if(world?.country===1){
     g.beginPath();g.ellipse(218,-14,192,211,0,0,TAU);g.fillStyle=B?'#115181':'#1f4f78';g.fill();
   }
   g.lineCap='round';g.lineJoin='round';
   for(const trail of world?.paths||[]){
     const route=trail.samples.filter((s,i)=>!(i%3)).map(s=>[s.x,s.z]);
     path(g,'#0e1720',14,route,trail.loop);
     path(g,trail.loop?(B?'#16c6ef':'#80c5f2'):'#b2c3cc',trail.loop?7:4,route,trail.loop);
   }
   atlas=canvas;oldWorld=world;
 }
 function drawInfo(p,state,time){
   const {map,g,w,h}=info;
   if(!atlas||oldWorld!==state.world)roadMap(state.world);
   const base=B?'#111e30':'#1d242b',x0=B?470:375,y0=219;
   fill(g,base,0,0,w,h);
   g.save();g.translate(x0,y0);g.rotate(p.yaw||0);
   g.drawImage(atlas,-375-p.x,-824-p.z);
   g.restore();
   const arrow=[[x0,y0-27],[x0+20,y0+20],[x0,y0+12],[x0-20,y0+20]];
   path(g,'#08101a',7,arrow,true);path(g,B?'#fff':'#36c0ff',0,arrow);
   fill(g,'#070b10de',0,0,w,43);
   fill(g,'#08090dda',0,h-55,w,55);
   fill(g,'#0a0e16d9',0,41,70,h-96);
   const tabs=['⌂','⌕','☎','♫','✧'];
   for(let i=0;i<tabs.length;i++)text(g,tabs[i],35,77+55*i,32,i===0?'#47ceff':'#c9d0d6');
   fill(g,B?'#42b6ff':'#f6f8fb',0,48,4,47);
   text(g,B?'NAVIGATION':'Navigation',24,22,22,'#f0f5fd',600,'Arial','left');
   text(g,state.country===1?'BERNESE OBERLAND':'COTSWOLDS',445,22,18,'#b1b8c3',500);
   text(g,time,850,22,23,'#fff');
   path(g,'#ebf2f7',2,[[92,303],[92,309],[170,309],[170,303]]);
   text(g,'80 m',131,287,18);
   if(B){
     fill(g,'#0f1426d8',654,54,226,255,12);
     text(g,'M SETUP',767,88,22);
     for(const [q,k] of [['ENGINE','SPORT'],['CHASSIS','SPORT'],['STEERING','SPORT'],['M xDRIVE','4WD']].entries()){
       text(g,k[0],669,139+q*42,16,'#c1cede',600,'Arial','left');
       text(g,k[1],865,139+q*42,16,'#5ed5fe',600,'Arial','right');
     }
     for(let x of [15,730]){
       text(g,'−',x+8,365,31,'#4eb7ff');text(g,'21.0°',x+76,365,27);text(g,'+',x+139,365,31,'#ff4f3d');
     }
     text(g,'CLIMATE MENU',448,365,21,'#c0cfde');
   }else{
     for(let [i,t] of ['MY CAR','MAP','MEDIA','PHONE','SETTINGS'].entries())text(g,t,103+i*171,365,21,i===1?'#fff':'#aeb6bb');
     fill(g,'#f4f5f7',219,336,113,4);
     arc(g,'#0e151e',824,102,35);
     text(g,'N',824,103,20);path(g,'#de5138',0,[[814,87],[824,70],[834,87]]);
   }
   map.needsUpdate=true;
 }
 let lastInfo='',lastCluster='',sinceInfo=2,sinceCluster=2,tracking=0,sweep=.048;
 const api={group,eye,mirrors,update,wiperAngle:sweep};
 info.map.generateMipmaps=false;info.map.minFilter=T.LinearFilter;
 function update(p,dt,state){
   tracking+=(Number.isFinite(dt)?dt:0);
   const t=state.clock??tracking;
   const mins=Math.round((state.hour??12)*60);
   const time=fmt(Math.floor(mins/60)%24)+':'+fmt(mins%60);
   const speed=Math.round(abs(p.speed)*3.6),rpm=Math.round(p.rpm/12);
   wheel.rotation.z=(p.steer||0)*(B?13.4:12.2);
   if(movable.length)movable[0].rotation.z=-TAU*(t/60%1);
   const wet=(state.rain||0)>.04;
   const target=wet?.048+(1-cos(t*5.3))*.95:.048;
   sweep=wet?target:L(sweep,.048,1-exp(-dt*12));
   api.wiperAngle=sweep;
   for(const w of wipers)w.rotation.z=sweep;
   sinceCluster+=dt;sinceInfo+=dt;
   const gaugeKey=[speed,rpm,p.gear,p.absActive,p.tcActive,p.escActive,p.drs,time,state.assist].join('/');
   if(gaugeKey!==lastCluster&&(sinceCluster>.04||p.absActive||p.tcActive)){
      drawCluster(p,state,time);lastCluster=gaugeKey;sinceCluster=0;
   }
   const infoKey=[time,state.country,Math.round(p.x),Math.round(p.z),Math.round((p.yaw||0)*100)].join('/');
   if(lastInfo!==infoKey&&sinceInfo>.11||oldWorld!==state.world){
      drawInfo(p,state,time);lastInfo=infoKey;sinceInfo=0;
   }
 }
 return api;
}
