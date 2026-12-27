/* Original procedural trees, field margins and architecture for the two drives.
   All textures are painted locally, including the snow masks and tree silhouettes. */
function buildScenery(scene, world) {
  'use strict';
  const T=THREE, {sin,cos,sqrt,abs,max,min,floor,PI}=Math, TAU=PI*2;
  const swiss=world.country===1, length=world.length;
  const group=new T.Group(); group.name='Countryside'; scene.add(group);
  const colliders=[], boxes=[], chunks=new Map(), meshes=[];
  let seed=281619, season=-1;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296}
  const pick=a=>a[floor(rand()*a.length)], between=(a,b)=>a+(b-a)*rand();
  const hexCache=new Map();
  function rgb(hex){
    if(typeof hex!=='string') return hex;
    let c=hexCache.get(hex);
    if(!c){c=new T.Color(hex).toArray(); hexCache.set(hex,c)}
    return c;
  }
  function tint(c,f=1){c=rgb(c);return [c[0]*f,c[1]*f,c[2]*f]}
  const white=[1,1,1];
  function sheet(w,h){
    const can=document.createElement('canvas');can.width=w;can.height=h;
    const tex=new T.CanvasTexture(can); tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    // Hundreds of tiny dabs are faster in one CPU-backed atlas than as GPU draws.
    return {ctx:can.getContext('2d',{willReadFrequently:true}), tex, w,h, tiles:{}};
  }
  const foliage=sheet(2048,1536), building=sheet(2048,2048);
  function tile(atlas,name,x,y,w,h,paint){
    const g=atlas.ctx,pad=5;
    const tw=w-pad*2, th=h-pad*2;
    atlas.tiles[name]=[(x+pad)/atlas.w,1-(y+h-pad)/atlas.h,(x+w-pad)/atlas.w,1-(y+pad)/atlas.h];
    g.save(); g.beginPath(); g.rect(x,y,w,h);g.clip();
    g.clearRect(x,y,w,h); g.translate(x+pad,y+pad); g.lineCap='round';g.lineJoin='round';
    paint(g,tw,th);g.restore();
  }
  function stroke(g,c,size,x,y,X,Y){
    g.strokeStyle=c; g.lineWidth=size;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
  }
  function fill(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function poly(g,c,pts){
    g.fillStyle=c;g.beginPath();g.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]); g.fill();
  }
  // Sparse points on the outside, dense highlights toward the sunlit upper face.
  function tuft(g,x,y,R,Y,pal,n=22){
    const a=rand()*TAU;
    g.fillStyle=pal[0];g.beginPath();
    for(let i=0;i<13;i++){
      const t=TAU*i/13+a,r=between(.4,.83);
      g.lineTo(x+cos(t)*R*r,y+sin(t)*Y*r);
    }
    g.fill();
    for(let j=0;j<n;j++){
      const angle=rand()*TAU, r=sqrt(rand()),dx=cos(angle)*r,dy=sin(angle)*r;
      const sz=R*between(.05,.21);
      g.fillStyle=pal[min(pal.length-1,max(0,floor((.45-.37*dy+.42*(rand()-.5))*pal.length)))];
      const cx=x+R*dx,cy=y+Y*dy;
      const u=sz*cos(angle)*.88,v=sz*sin(angle)*.88,L=between(.25,.58);
      g.beginPath();g.moveTo(cx-u,cy-v);g.lineTo(cx+v*L,cy-u*L);
      g.lineTo(cx+u,cy+v);g.lineTo(cx-v*L,cy+u*L);g.fill();
    }
  }
  function paintFoliage(s){
    seed=82641;
    const winter=s===3, fall=s===2;
    const leaves=[
      ['#364b24','#506b36','#76914a','#9cbc60','#b5d280'],
      ['#25391d','#41562a','#5e7838','#799448','#a8bf70'],
      ['#522e1a','#834421','#aa5e2c','#d28835','#e6b34f'],
      ['#504842','#887f72','#a9987e','#d4d9d5','#ffffff']
    ][s];
    const other=[
      ['#55672c','#7e953d','#9ab950','#afd17b','#dcd577'],
      ['#3c4d23','#5a702e','#718b3f','#94ac4f','#bcda64'],
      ['#71431b','#b7701d','#d99c20','#eebf30','#ffe587'],
      leaves
    ][s];
    const fir=winter?['#213126','#485446','#809290','#dbe9ef','#ffffff'] :
      ['#182c21','#293e2e','#3b5539','#60784b','#88a363'];
    function crown(g,W,H,slim){
      const pal=slim?other:leaves, top=H*.035;
      const cx=W*.5,cut=slim?.86:.77;
      const cloud=[];
      for(let i=0;i<25;i++){
        const t=i/25, a=i*2.4;
        const x=cx+(rand()-.5)*W*.032,y=H*(.81-.75*t);
        const x2=W*(.5+sin(a)*(.22+.21*rand())*sqrt(1-t*t));
        const y2=max(top,y-H*between(.085,.18))+.125*H*(t**3);
        const xm=x+(x2-x)*between(.28,.76),ym=y2+(y-y2)*between(.25,.83);
        const bark=pick(['#3a3026','#50402e','#554b40','#423c30']);
        stroke(g,bark,(1-t)*W*.027+2,x,y,xm,ym);
        stroke(g,bark,(1-t)*W*.013+1,xm,ym,x2,y2);
        for(let j=0;j<6;j++){
          const a=rand(),x0=xm+(x2-xm)*a, y0=ym+(y2-ym)*a;
          const xx=min(W*.955,max(W*.045,x0+(rand()-.5)*W*.23)), yy=max(.03*H,y0-H*rand()*.105);
          stroke(g,bark,between(1.1,2.8),x0,y0,xx,yy);
          const targetX=xx+between(-.037,.037)*W,targetY=max(0,yy-.03*H*rand());
          stroke(g,winter?'#887f75':bark,1.3,xx,yy,targetX,targetY);
          if(!winter)cloud.push([xx,yy,between(.065,.145)*W,between(.046,.114)*H]);
        }
      }
      poly(g,'#423827',[cx-W*.035,H,cx-W*.012,cut*H,cx-W*.022,H*.64,cx,H*.04,cx+W*.019,.68*H,cx+W*.034,H]);
      stroke(g,'#7c705c',W*.008,cx-W*.023,H,cx,H*.5);
      cloud.sort((a,b)=>b[1]-a[1]);
      for(const [x,y,w,h] of cloud) {
        const R=min(w,x*.84,(W-x)*.8),Y=min(h,y*.86);if(R<1||Y<1) continue;
        tuft(g,x,y,R,Y,pal,63);
        for(let k=0;k<4;k++){
          const dx=between(-.62,.62),dy=between(-.66,.62);
          tuft(g,x+dx*R,y+dy*Y,R*.37,Y*.36,pal,16);
        }
      }
    }
    function conifer(g,W,H,thin){
      const cx=W/2;
      poly(g,'#403829',[cx-W*.036,H,cx,H*.015,cx+W*.031,H]);
      stroke(g,'#826d59',4,cx-5,H,cx,H*.45);
      const n=thin?85:112;
      for(let j=0;j<n;j++){
        const t=j/n,side=(j%2?1:-1), y=H*((thin?.91:.85)-t*(thin?.89:.83));
        const reach=W*.457*(1-t)**.81*between(.48,1);
        const X=cx+side*reach, Y=y+H*(1-t)*between(.001,.075)-between(5,12);
        const L=(1-t)*between(.025,.076)*H+4;
        stroke(g,fir[0],4,cx,y,X,Y);
        for(let i=0;i<=12;i++){
          const a=i/12,dx=(X-cx)*a, dy=(Y-y)*a+sin(a*PI)*H*.018;
          const tx=cx+dx,ty=y+dy, down=L*between(.55,1.4)*(1.1-a*.76);
          poly(g,pick([fir[1],fir[0],fir[2]]),[tx-6,ty-3,tx+side*down*.28,ty+down,tx+7,ty+4]);
          tuft(g,tx,ty,between(4,11),between(5,11),fir,9);
          if(winter) stroke(g,pick([fir[4],fir[3],fir[2]]),between(4,10),tx-6,ty-4,tx+6,ty-2);
          else stroke(g,pick(fir),between(1,4),tx,ty,tx+side*8,ty-between(4,11));
        }
      }
    }
    tile(foliage,'oak',0,0,512,768,(g,w,h)=>crown(g,w,h,false));
    tile(foliage,'poplar',512,0,512,768,(g,w,h)=>crown(g,w,h,true));
    tile(foliage,'pine',1024,0,512,1024,(g,w,h)=>conifer(g,w,h,false));
    tile(foliage,'fir',1536,0,512,1024,(g,w,h)=>conifer(g,w,h,true));
    function roundBush(g,w,h,bush){
      const pal=bush?(winter?fir:fall?other:leaves):leaves;
      if(winter&&!bush){
        for(let i=0;i<25;i++){
          const x=w*between(.12,.88),y=h*between(.2,.7);
          stroke(g,'#51483d',between(1,3),w*.5,h*.84,x,y);
          for(let j=0;j<5;j++){
            const X=x+w*between(-.11,.11),Y=y-h*rand()*.18;
            stroke(g,'#705f4e',1.25,x,y,X,Y);
            if(rand()<.18) stroke(g,'#e4e7ed',2.1,x,y-2,X,Y-2);
          }
        }
        return;
      }
      for(let i=0;i<95;i++){
        const a=rand()*TAU, r=sqrt(rand());
        const x=w*(.48+.33*r*cos(a));
        const y=h*((bush?.71:.5)+(bush?.47:.33)*r*sin(a));
        const R=w*between(.055,.145), Y=h*between(.05,bush?.22:.145);
        tuft(g,x,y,R,Y,pal,86);
        for(let j=0;j<6;j++){
          const dx=between(-.8,.75),dy=between(-.8,.65);
          tuft(g,x+R*dx,y+Y*dy,R*.35,Y*.35,pal,26);
        }
      }
    }
    // The branch impostors have transparent gaps between individual twigs.
    // Their roots line up with the tapered branches of the roadside trees.
    tile(foliage,'leaf',0,768,512,512,(g,w,h)=>{
      const points=[];
      const bark='#46392b';
      function stem(x,y,angle,l,thick,depth){
        const X=x+l*cos(angle),Y=y+l*sin(angle);
        const off=between(-.16,.16)*l,xm=(x+X)*.5+off,ym=(y+Y)*.5;
        stroke(g,bark,thick,x,y,xm,ym);
        stroke(g,bark,thick*.68,xm,ym,X,Y);
        if(winter&&depth>1)stroke(g,'#c0bdb5',thick*.28,xm,ym-1,X,Y-1);
        if(depth>0){
          stem(X,Y,angle+between(-.63,.63),l*between(.53,.76),thick*.63,depth-1);
          stem(xm,ym,angle+between(.38,1.36),l*.66,thick*.54,depth-1);
          stem(xm,ym,angle-between(.38,1.36),l*.66,thick*.54,depth-1);
        }
        if(depth<=1&&!winter)points.push([X,Y,l]);
      }
      for(let j=-2;j<=2;j++)stem(w*.5,h*.88,-PI*.5+j*.433,between(128,151),between(4.4,8.2),4);
      for(const [x,y,l] of points){
        if(x<21||y<22||x>w-21||y>h-18)continue;
        const factor=1-y/h;
        for(let i=0;i<44;i++){
          const a=TAU*rand(),m=sqrt(rand())*between(8,31),u=cos(a),v=sin(a);
          const X=x+m*u,Y=y+m*v;
          const size=between(3.2,8.4);
          g.fillStyle=leaves[max(0,min(4,floor(.7+factor*2.35+between(-1.1,1.38)-v*1.0)))];
          g.beginPath();g.moveTo(X-u*size,Y-v*size);
          g.quadraticCurveTo(X-v*size*.89,Y+u*size*.95,X+u*size,Y+v*size);
          g.quadraticCurveTo(X+v*size*.76,Y-u*size*.73,X-u*size,Y-v*size);g.fill();
        }
      }
    });
    tile(foliage,'bush',512,768,512,376,(g,w,h)=>roundBush(g,w,h,true));
    tile(foliage,'geranium',512,1144,512,136,(g,w,h)=>{
      if(winter){
        for(let i=0;i<96;i++){
          const x=between(27,w-27),y=between(.65,.94)*h;
          g.fillStyle=pick(['#dce2df','#fafafe','#b7c3c7']);
          g.beginPath();g.ellipse(x,y,between(9,25),between(8,21),0,0,TAU);g.fill();
        }
        return;
      }
      for(let i=0;i<260;i++){
        const x=between(13,w-13),y=between(.35,.91)*h;
        stroke(g,'#4b5122',2,x,h,x+4,y);
        tuft(g,x,y,between(8,18),between(6,14),['#243119','#465926','#627039','#95a640'],8);
      }
      for(let i=0;i<30;i++){
        const x=between(28,w-28),y=between(20,h*.79),amp=between(6,17);
        for(let j=0;j<29;j++){
          const X=x+amp*between(-1,1),Y=y+amp*between(-1,1);
          g.fillStyle=pick(fall?['#bf4714','#c6291a','#f99027','#eca14c']:['#821222','#c0212f','#df3642','#ef515a','#ff8d8c']);
          g.beginPath();g.arc(X,Y,between(2,6),0,TAU);g.fill();
        }
      }
    });
    tile(foliage,'bough',1024,1024,512,512,(g,w,h)=>{
      const x=w*.5,stem=between(-18,18);
      const spruce=winter?['#1f3027','#41574c','#8f9d95','#bac8c2','#edf4f3']:['#1c3229','#324935','#4a6747','#647d50','#90a775'];
      const centre=t=>x+stem*t+6*sin(t*6.3);
      for(let j=0;j<13;j++){
        const t=j/13;
        stroke(g,'#4d4032',9-7*t,centre(t),h*t*.92,centre(t+.078),h*(t+.078)*.92);
      }
      // Each lateral spray branches into needles at different angles. Preserve
      // the transparent outline at the tip so the support mesh stays hidden.
      for(let j=0;j<45;j++){
        const f=(j+rand()*.83)/45, y=h*(.048+.835*f), side=j%2?1:-1;
        const width=Math.pow(1-f,.47)*between(.53,1.04);
        const reach=w*.425*width, downsweep=h*between(.072,.245)*(1-.77*f);
        let prevX=centre(f),prevY=y;
        const count=11+floor(rand()*8);
        for(let i=0;i<count;i++){
          const u=(i+.8)/count;
          const tx=centre(f)+side*u*reach,ty=y+u*downsweep-sin(u*PI)*between(2,11);
          stroke(g,spruce[0],4*(1-u)+1.8,prevX,prevY,tx,ty);
          prevX=tx;prevY=ty;
          for(let sign of [-1,1]){
            const len=between(19,82)*(.33+.69*width)*(1.13-u*.57);
            const ang=between(-.15,.82)+sign*between(.36,1.25),dx=cos(ang)*side*len,dy=sin(ang)*len;
            stroke(g,pick([spruce[1],spruce[0]]),2.3,tx,ty,tx+dx,ty+dy);
            const snowy=winter&&sign<0&&rand()<.62;
            for(let m=0;m<12;m++){
              const q=m/12,X=tx+q*dx,Y=ty+q*dy;
              const shade=pick(spruce.slice(0,3)),t=between(3,10)*(1.2-q*.35);
              const a=ang+(m%2?1:-1)*between(.16,1.37);
              stroke(g,snowy?pick(spruce.slice(2)):shade,snowy?between(5,11):between(1.26,3.87),X,Y,X+side*t*cos(a),Y+t*sin(a));
              if(!winter&&rand()<.47)stroke(g,pick(spruce.slice(2)),1.65,X+4*side*cos(a),Y+4*sin(a),X+(t+6)*side*cos(a),Y+(t+6)*sin(a));
            }
          }
        }
      }
    });
    const grass=[
      ['#3d5823','#719737','#9abc52','#c5cd65'],
      ['#394821','#576f34','#7c9044','#b2b966'],
      ['#675029','#9a7333','#c1984b','#eed48f'],
      ['#817864','#aaa387','#d7d4c1','#ecf1f1']
    ][s];
    for(let f=0;f<4;f++)tile(foliage,'grass'+f,f<2?f*512:1536,f<2?1280:1024+(f-2)*256,512,256,(g,w,h)=>{
      // Self-shading tufts with sparse outer shoots. The texture fades into
      // asymmetric seed heads at both ends rather than leaving square edges.
      for(let i=0;i<(winter?25:246);i++){
        const x=w*between(.11,.89), t=sin(PI*x/w);
        const H=between(.15,.97)*h*(.5+.5*t*t)*(winter?.55:1);
        const y=h-H,X=x+between(-.32,.39)*H,k=between(-11,11);
        const q=pick(grass),width=between(1.1,4.1);
        g.fillStyle=q;g.beginPath();g.moveTo(x,h);g.quadraticCurveTo(x+k,h-H*.8,X,y);
        g.quadraticCurveTo(x+width+k,h-H*.77,x+width,h);g.fill();
        if(f===1&&i%3===0){
          for(let j=0;j<6;j++)stroke(g,grass[3],1.7,X,y-j*2,X+(j%2?4:-4),y-j*2-5);
        }
        if(f>=2&&!winter && i%14===0){
          const petal=f===2?pick(['#ffd255','#ffec9d','#fff9df']):fall?pick(['#dd9d4a','#ffd367']):pick(['#9274d7','#cda4e1','#ffefe8']);
          const R=between(1.6,4.6);
          if(f===2){
            for(let j=0;j<9;j++){
              const a=j*TAU/9;
              stroke(g,petal,2.4,X,y,X+cos(a)*R*1.7,y+sin(a)*R*1.5);
            }
            fill(g,'#e79713',X-R*.47,y-R*.45,R,R);
          }else{
            stroke(g,pick(grass),1.6,X,y,X+3,y-26);
            for(let j=0;j<8;j++){
              const px=X+(j%2?-.38:1.1)*R,py=y-j*3.2;
              g.fillStyle=petal;g.beginPath();g.arc(px,py,R*.79,0,TAU);g.fill();
            }
          }
        }
      }
      const shade=g.createLinearGradient(0,0,0,h);
      shade.addColorStop(0,'#ffffff08');shade.addColorStop(.48,'#604d0505');shade.addColorStop(1,'#463a1e59');
      g.globalCompositeOperation='source-atop';fill(g,shade,0,0,w,h);
    });
    foliage.tex.needsUpdate=true;
  }
  function paintHouse(s){
    seed=687;
    // Multi-scale mineral grain and age streaks. A shared noise stamp keeps
    // the plaster, hand-laid stone and timber from reading as flat colours.
    const stamp=document.createElement('canvas');stamp.width=stamp.height=512;
    const sc=stamp.getContext('2d'),data=sc.createImageData(512,512);
    const ns=new Float32Array(512*512);
    for(const size of [64,16,4,1]){
      const side=512/size+1,src=Float32Array.from({length:side*side},rand);
      for(let y=0;y<512;y++)for(let x=0;x<512;x++){
        const u=x/size,v=y/size,i=floor(u),j=floor(v),a=u-i,b=v-j,q=j*side+i;
        const hi=src[q]*(1-a)+src[q+1]*a,lo=src[q+side]*(1-a)+src[q+side+1]*a;
        ns[x+y*512]+=((hi*(1-b)+lo*b)-.5)*(size===1?1.62:size===64?1.29:1);
      }
    }
    for(let i=0;i<ns.length;i++){
      const value=128+ns[i]*79;
      data.data.set([value,value,value,255],i*4);
    }
    sc.putImageData(data,0,0);
    const box=(n,key,fn)=>tile(building,key,n%4*512,floor(n/4)*512,512,512,(g,w,h)=>{
      g.save();g.scale(w/256,h/256);fn(g);
      if(n!==0&&n!==10){
        g.globalCompositeOperation='overlay';g.globalAlpha=n===1||n===15?.58:n===6?.18:.28;
        g.drawImage(stamp,0,0,256,256);
      }
      g.restore();
    });
    function surface(g,c){fill(g,c,-6,-6,268,268)}
    function grit(g,n=1800){
      for(let i=0;i<n;i++)fill(g,rand()<.55?'#16121118':'#fff5d524',between(-4,260),between(-4,260),between(.25,2),between(.5,2.5));
    }
    box(0,'solid',g=>surface(g,'#ffffff'));
    function masonry(g,rubble){
      surface(g,rubble?'#756f61':'#918673');
      for(let y=-8;y<259;){
        const h=between(rubble?18:8,rubble?30:13);
        for(let x=-between(10,40);x<260;){
          const w=rubble?between(11,42):between(9,27);
          const c=rubble?pick(['#b1a68e','#8c806b','#ad9e86','#b5aa90','#c5bb9f','#a1917b','#968d77']):pick(['#b3a691','#af9e87','#a79785','#bdad95','#b0a18b','#bcb19e','#c4b69e']);
          const X=x+w,Y=y+h,F=rubble?2.63:.85;
          if(rubble){
            const u=between(0,6),v=between(0,7);
            poly(g,c,[x+2,y+F+v,x+3+u,y+F*.57,X-F-u,y+.44,X-.9,y+F,X-1.5,Y-F-v,X-2-u,Y-.79,x+F,Y-1.3,x+.73,Y-F]);
          }else poly(g,c,[x+F,y+F*.45,X-F,y+.44,X-.51,y+F,X-.8,Y-F,X-1.6,Y-.65,x+F,Y-.8,x+.29,Y-F,x+.42,y+F]);
          stroke(g,'#f8e6bc6b',.8,x+F,y+.88,X-1.55,y+.95);
          stroke(g,'#3a322f60',.78,x+.49,Y-.55,X-1,Y-1.05);
          x+=w;
        }
        y+=h;
      }
      grit(g,2800);
      if(!rubble){
        const shadow=g.createLinearGradient(0,0,0,256);
        shadow.addColorStop(0,'#281e1891');shadow.addColorStop(.09,'#2b1d1403');
        shadow.addColorStop(.83,'#1d1b1405');shadow.addColorStop(1,'#382c1d73');
        fill(g,shadow,0,0,256,256);
      }else for(let j=0;j<220;j++){
        const x=rand()*256,y=rand()**3*242;
        fill(g,pick(['#535d2a50','#4a471f55','#60542137']),x,y,between(2,13),between(2,7));
      }
    }
    box(1,'stone',g=>masonry(g,false));box(15,'fieldstone',g=>masonry(g,true));
    for(let n=2;n<=3;n++)box(n,n===2?'slate':'tile',g=>{
      const snowy=s===3;
      surface(g,snowy?'#adb1b5':'#302d28');
      for(let y=-4;y<260;y+=9){
        for(let x=-rand()*9;x<260;x+=9){
          const c=pick(snowy?['#d8dce2','#e4ebed','#d3dce1','#ecf0f6']:n===2?
            ['#68655c','#565550','#635e58','#756c62','#514e4c','#57534e']:['#8a4930','#9d583a','#a75a37','#b96942']);
          fill(g,c,x,y,9.2,8.84);
          fill(g,'#160c0b55',x,y,1.12,8.3);fill(g,'#ffffff2e',x+1.07,y,.75,8.6);
          fill(g,'#160c0b45',x,y+8,9,.95);
        }
      }
      grit(g);
    });
    box(4,'wood',g=>{
      surface(g,'#422a1f');
      for(let y=-3;y<260;y+=14){
        fill(g,pick(['#77503b','#70422a','#885a3e','#92624a','#734732']),-6,y,268,12);
        fill(g,'#fedc9744',-6,y,268,1.3);
        for(let i=0;i<12;i++)fill(g,'#33160827',rand()*256,y+rand()*11,rand()*60,1.5);
      }
      grit(g);
    });
    box(5,'bark',g=>{
      surface(g,'#655545');
      for(let i=0;i<560;i++){
        const x=rand()*256,y=between(-50,245);
        stroke(g,pick(['#36271d88','#d7d2bb35','#695d44','#30291c66']),between(1,6),x,y,x+between(-8,8),y+rand()*100);
      }
      grit(g);
    });
    box(6,'plaster',g=>{
      surface(g,'#efdcbf');
      for(let i=0;i<80;i++)fill(g,'#5346380b',rand()*256,rand()*16,rand()*18,rand()*45);
      grit(g);
    });
    box(7,'window',g=>{
      surface(g,'#282725');fill(g,'#e3dbc7',8,12,240,238);
      for(let u=0;u<2;u++)for(let v=0;v<3;v++){
        const x=18+u*113,y=21+v*75;
        fill(g,'#211e19',x-2,y-3,107,71);
        const glass=g.createLinearGradient(0,15,0,238);
        glass.addColorStop(0,'#7d8b90');glass.addColorStop(.53,'#46535a');glass.addColorStop(.68,'#2f363b');glass.addColorStop(1,'#111414');
        fill(g,glass,x+2,y+2,104,65);
        const L=u?x+104:x+2,sign=u?-1:1;
        for(let k=0;k<4;k++)fill(g,k%2?'#dec9ab37':'#dcd5ba52',L+9*k*sign,y+3,sign*9,64);
        if(v===1)for(let i=0;i<104;i+=4)fill(g,'#1d242358',x+i,y+between(44,67),3,6);
        fill(g,'#0c0e1154',x+1,y+1,105,6);
      }
      fill(g,'#d9c9a8',0,239,256,17);
    });
    box(8,'door',g=>{
      surface(g,'#473426');fill(g,'#254239',10,4,236,253);
      for(let x=23;x<=146;x+=110)for(let y=15;y<227;y+=112){
        fill(g,'#1b2b23',x,y,97,101);fill(g,y===15?'#59727f':'#354d3b',x+6,y+5,90,97);
      }
      fill(g,'#bc944d',203,125,18,10);
    });
    box(9,'hay',g=>{
      surface(g,s===3?'#bdbdb1':'#ac8544');
      for(let i=0;i<2200;i++){
        const x=rand()*256,y=rand()*266;
        stroke(g,pick(s===3?['#efefeebb','#e9e3ca55','#70685944']:['#e2b76099','#f2da9388','#66442288']),1.6,x,y,x+rand()*12,y-rand()*24);
      }
    });
    box(10,'flag',g=>{
      surface(g,'#ee2428');fill(g,'#ffffff',100,47,56,162);fill(g,'#ffffff',47,100,162,56);
    });
    box(11,'shutter',g=>{
      surface(g,'#45453a');
      for(let i=0;i<18;i++)fill(g,'#60765a',21,15+13*i,214,10);
    });
    box(12,'flowers',g=>{
      surface(g,'#486025');
      for(let i=0;i<280;i++)tuft(g,256*rand(),256*rand(),13,19,['#650a19','#d92145','#fe6571','#96b650'],8);
    });
    box(13,'rail',g=>{
      surface(g,'#886a53');
      for(let j=0;j<300;j++){
        const x=between(-50,255),y=rand()*256;
        stroke(g,pick(['#392e2949','#4c332447','#f3e0bf43']),between(1.5,5.8),x,y,x+between(15,158),y+between(-6,6));
      }
      for(let i=0;i<10;i++){
        const x=rand()*256,y=rand()*256;
        for(let j=3;j>0;j--){
          g.fillStyle=pick(['#5134215a','#64412d49','#321d1448']);g.beginPath();g.ellipse(x,y,5*j,2.6*j,0,0,TAU);g.fill();
        }
      }
      grit(g,2400);
    });
    box(14,'moss',g=>{
      surface(g,s===3?'#c0c6c1':'#555738');grit(g);
    });
    building.tex.needsUpdate=true;
  }
  const tuftColor=new T.Color();
  const grassHeight={value:1};
  function setSeason(index){
    if(index===season)return;
    season=index;
    tuftColor.set([0x7fa64b,0x7c8a3e,0x9f824a,0xd6d8cc][index]);
    grassHeight.value=[1,1.06,.83,.3][index];
    const old=seed;
    paintFoliage(index);
    if(!building.tiles.solid||building.snow!==(index===3)){
      paintHouse(index);building.snow=index===3;
    }
    seed=old;
  }
  setSeason(1);
  const windTime={value:0}, dusk={value:0};
  const canopyLight=scene.children.find(q=>q.isHemisphereLight);
  const leavesMat=new T.MeshLambertMaterial({map:foliage.tex,side:T.DoubleSide,alphaTest:.35,vertexColors:true});
  leavesMat.onBeforeCompile=shader=>{
    shader.uniforms.windTime=windTime;
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float phase=windTime*1.51+position.x*.49+position.z*.37;
      float breeze=sin(phase)*.029+sin(phase*.61+windTime*1.76)*.012;
      float foliageDetail=step(.48,uv.y)+.43;
      transformed.xz+=breeze*vec2(.94,.51)*foliageDetail;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
  };
  const houseMat=new T.MeshStandardMaterial({map:building.tex,side:T.DoubleSide,vertexColors:true,bumpMap:building.tex,bumpScale:.013,envMapIntensity:.23,roughness:.86});
  houseMat.onBeforeCompile=s=>{
    s.uniforms.warmLights=dusk;
    s.fragmentShader='uniform float warmLights;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      if(vMapUv.x>.762 && vMapUv.y>.519 && vMapUv.y<.733 && warmLights>.001){
        vec2 glass=(vMapUv-vec2(.75244,.50244))/.24512*256.;
        vec2 inner=mod(vec2(glass.x-20.,233.-glass.y),vec2(113.,75.));
        float glow=step(inner.x,103.)*step(inner.y,64.)*step(glass.x,238.);
        totalEmissiveRadiance+=warmLights*vec3(1.,.51,.159)*glow*(.35+.31*glass.y/255.);
      }`);
  };
  const shade=sheet(64,64),ctx=shade.ctx,grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(26,21,14,.58)');grad.addColorStop(.48,'rgba(29,23,15,.32)');grad.addColorStop(1,'rgba(34,27,18,0)');fill(ctx,grad,0,0,64,64);
  const shadowMat=new T.MeshBasicMaterial({map:shade.tex,side:T.DoubleSide,transparent:true,depthWrite:false,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const mats=[houseMat,leavesMat,leavesMat,leavesMat,shadowMat];
  const visibleTo=[560,380,680,115,170];
  function batch(p,k){
    const key=floor(p.x/155)+','+floor(p.z/155)+','+k;
    let buf=chunks.get(key);
    if(!buf){buf={k,xyz:[],norm:[],uv:[],col:[],ind:[]};chunks.set(key,buf)}
    return buf;
  }
  function quad(b,a,c,d,e,t,color=white,n=null,flip=false){
    const i=b.xyz.length/3,uv=(b.k===0?building.tiles[t]:foliage.tiles[t])||[0,0,1,1];
    if(!n){
      const dx=c[0]-a[0],dy=c[1]-a[1],dz=c[2]-a[2],ax=d[0]-a[0],ay=d[1]-a[1],az=d[2]-a[2];
      let x=dy*az-dz*ay,y=dz*ax-dx*az,z=dx*ay-dy*ax;
      const l=sqrt(x*x+y*y+z*z)||1;n=[x/l,y/l,z/l];
    }
    const col=rgb(color),left=flip?uv[2]:uv[0],right=flip?uv[0]:uv[2];
    b.ind.push(i,i+1,i+2,i,i+2,i+3);
    b.xyz.push(...a,...c,...d,...e);
    b.uv.push(left,uv[1],right,uv[1],right,uv[3],left,uv[3]);
    for(let j=0;j<4;j++){b.norm.push(...n);b.col.push(...col)}
  }
  function billboard(b,x,y,z,w,h,r,t,c,n=[0,1,0],skew=0){
    const a=cos(r)*w*.5,d=sin(r)*w*.5;
    quad(b,[x-a,y,z-d],[x+a,y,z+d],[x+a-skew*sin(r),y+h,z+d+skew*cos(r)],[x-a-skew*sin(r),y+h,z-d+skew*cos(r)],t,c,n,rand()<.5);
  }
  function frame(p,yaw){
    const u=cos(yaw),v=sin(yaw);
    return (x,y,z)=>[p.x+x*u+z*v,p.y+y,p.z-x*v+z*u];
  }
  function cube(b,P,x,y,z,w,h,d,t='solid',c=white,base=false){
    const X=x+w/2,Z=z+d/2,Y=y+h;x-=w/2;z-=d/2;
    const a=P(x,y,z),aa=P(x,Y,z),u=P(X,y,z),uu=P(X,Y,z),v=P(x,y,Z),vv=P(x,Y,Z),q=P(X,y,Z),qq=P(X,Y,Z);
    quad(b,v,q,qq,vv,t,c);quad(b,u,a,aa,uu,t,c);quad(b,a,v,vv,aa,t,c);quad(b,q,u,uu,qq,t,c);
    quad(b,vv,qq,uu,aa,t,c);
    if(base)quad(b,a,u,q,v,t,c);
  }
  function tube(b,p,q,r,R,sides,t,c=white){
    const h=q[1]-p[1],x=q[0]-p[0],z=q[2]-p[2],ll=Math.hypot(x,z)||1;
    const u=x/ll,v=z/ll,bend=ll/Math.hypot(h,ll);
    let a,d;
    for(let i=0;i<=sides;i++){
      const ang=i/sides*TAU,dx=cos(ang),dz=sin(ang),dy=-bend*(u*dx+v*dz);
      const A=[p[0]+r*dx,p[1]+r*dy,p[2]+r*dz],D=[q[0]+R*dx,q[1]+R*dy,q[2]+R*dz];
      if(i)quad(b,A,a,d,D,t,c);
      a=A;d=D;
    }
  }
  function shadow(p,w,d=w){
    const y=(x,z)=>world.height(x,z)+.053;
    const c=(x,z)=>[x,y(x,z),z];
    const b=batch(p,4),n=w>10?3:w>5?2:1;
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const x=p.x+w*(i/n-.5),X=x+w/n,z=p.z+d*(j/n-.5),Z=z+d/n;
      quad(b,c(x,Z),c(X,Z),c(X,z),c(x,z),null);
      const u=i/n,v=j/n,U=(i+1)/n,V=(j+1)/n;
      b.uv.length-=8;b.uv.push(u,V,U,V,U,v,u,v);
    }
  }
  const forbidden=(p,r=0)=>(world.spurDistance && world.spurDistance(p.x,p.z)<5.5+r)||(world.isWater&&world.isWater(p.x,p.z));
  function empty(p,r){
    if(forbidden(p,r))return false;
    for(const q of boxes)if(abs(q.x-p.x)<q.r+r&&abs(q.z-p.z)<q.r+r)return false;
    return true;
  }
  function collider(p,r){colliders.push({x:p.x,z:p.z,r})}
  // Village layouts use the local road tangent. Each house gets a masonry plinth
  // so its uphill side can sit in the slope without lifting the downhill side.
  function cottage(s,d,type='house',turn=0,path=world){
    const p=path.at(s,d), barn=type==='barn', church=type==='church';
    const yaw=p.yaw+(d<0?PI/2:-PI/2)+turn, P=frame(p,yaw);
    const w=church?12:barn?between(10,14):between(7.1,10.5),z=church?6.8:barn?between(7,10):between(6,8.6);
    const h=church?7:barn?4.65:between(5.2,6.2), g=church?3:swiss?2.36:2.68;
    const x=w/2,v=z/2,r=Math.hypot(x,v)+.6;
    if(!empty(p,r)||abs(world.nearest(p.x,p.z).d)<r+5.15)return;
    let high=-Infinity,low=Infinity;
    for(let i of [-1,1])for(let j of [-1,1]){
      const [X,_,Z]=P(i*x,0,j*v),ht=world.height(X,Z);
      if(world.isWater&&world.isWater(X,Z))return;
      high=max(high,ht);low=min(low,ht);
    }
    if(high-low>3.35)return;
    boxes.push({x:p.x,z:p.z,r:r+.35});
    const b=batch(p,0),base=min(1.25,(high-p.y)*.48),sill=base+h,mid=base+h*.47,bot=low-p.y-.54;
    const wallTone=pick(['#fff8ee','#f9e8d8','#fffefc','#f2f2e4']);
    const walls=church?(swiss?'plaster':'stone'):barn?'wood':swiss?'plaster':pick(['stone','stone','plaster']);
    const roof=swiss?(church?'slate':pick(['tile','tile','slate'])):pick(['slate','slate','slate','tile']);
    const wood=swiss?'#734932':'#514338', trim=swiss?'#4b3123':'#574738';
    const topMat=swiss&&!church?'wood':walls;
    cube(b,P,0,bot,0,w,mid-bot,z,walls,wallTone);
    cube(b,P,0,mid,0,w,sill-mid,z,topMat,wallTone);
    const gable=swiss&&!church;
    // Stepped footings, weathered course band and the shadow under the eaves.
    cube(b,P,0,bot-.03,0,w+.13,base-bot+.29,z+.13,'fieldstone','#b9af99');
    cube(b,P,0,mid-.13,0,w+.07,.13,z+.07,'solid',swiss?'#432d20':'#948777');
    cube(b,P,0,sill-.16,0,w+.13,.18,z+.13,'solid',trim);
    const S=gable?((a,b,c)=>P(c,b,-a)):P;
    const X=gable?v:x,Z=gable?x:v;
    const e=swiss?.76:.38,eave=sill-.12, peak=sill+g;
    for(let side of [1,-1]){
      const edge=Z*side;
      const A=S(-X*side,sill-.01,-Z),B=S(-X*side,sill-.01,Z),C=S(-X*side,peak,0);
      quad(b,A,B,C,C,topMat,wallTone);
      const l=X+e,up=peak+.09,outer=(Z+e)*side;
      quad(b,S(-l,eave,outer),S(l,eave,outer),S(l,up,0),S(-l,up,0),roof);
      quad(b,S(-l,eave-.18,outer),S(l,eave-.18,outer),S(l,eave,outer),S(-l,eave,outer),'solid',trim);
      for(let sign of [1,-1]){
        const end=sign*l;
        quad(b,S(end,eave-.18,outer),S(end,up-.18,0),S(end,up,0),S(end,eave,outer),'solid',trim);
      }
    }
    cube(b,S,0,peak-.01,0,X*2+e*2+.04,.23,.21,roof,'#dcd6c6');
    const pale=swiss?'#e1d4b9':'#d6c7a8';
    const shutterShade=pick(['#c5cdb2','#cda1a0','#bbc8a6','#c8ba89']);
    function windowAt(F,x,y,z,w,h,door=false,shutters=false){
      const rect=(l,r,D,T,t,col=white)=>quad(b,F(l,D,z),F(r,D,z),F(r,T,z),F(l,T,z),t,col);
      rect(x-w*.565,x+w*.565,y-.081,y+h+.11,'solid','#322a25');
      z+=.018;
      rect(x-w/2,x+w/2,y,y+h,door?'door':'window');
      cube(b,F,x,y-.095,z+.012,w+.29,.107,.24,'solid',swiss?wood:pale);
      cube(b,F,x,y+h+.027,z+.014,w+.33,.123,.17,'solid',swiss?wood:'#b9ae93');
      for(let sign of [-1,1]){
        const L=x+sign*(w/2+.023);
        quad(b,F(L,y-.04,z),F(L+sign*.057,y-.04,z+.057),F(L+sign*.057,y+h+.035,z+.057),F(L,y+h+.035,z),'solid',swiss?wood:pale);
        if(shutters){
          z+=.032;rect(x+sign*w*.59,x+sign*w*.94,y,y+h,'shutter',shutterShade);z-=.032;
        }
      }
    }
    if(barn){
      cube(b,P,0,base-.12,v+.045,3.85,4.2,.11,'wood','#ad8b73');
      for(let side of [-1,1]) {
        cube(b,P,side*2,base,v+.12,.12,4.25,.12,'solid',wood);
        quad(b,P(0,base,v+.125),P(0,base+.15,v+.125),P(1.9*side,base+4,v+.125),P(1.9*side,base+3.85,v+.125),'solid',wood);
      }
    }else{
      for(let sign of [1,-1]){
        const F=(a,b,c)=>P(a*sign,b,c*sign);
        for(let i=-1;i<=1;i++){
          if(church){
            windowAt(F,i*w*.29,base+2.3,v+.04,1.05,3.5);
            continue;
          }
          windowAt(F,i*w*.31,base+(i?.76:.04),v+.04,i?1.12:1.32,i?1.41:2.2,!i,swiss&&!!i);
          windowAt(F,i*w*.31,mid+.54,v+.04,1.23,1.43,false,swiss);
        }
        const end=(a,b,c)=>P(c*sign,b,-a*sign);
        for(let i of [-1,1]){
          windowAt(end,i*z*.225,base+1,x+.04,1,1.28,false,swiss);
          if(!church)windowAt(end,i*z*.225,mid+.57,x+.04,1,1.33,false,swiss);
        }
      }
      if(!church&&!swiss){
        for(let side of [-1,1]){
          const end=(a,b,c)=>P(c*side,b,-a*side);
          windowAt(end,0,sill+.25,x+.04,.78,.91);
          // A small timber porch and slate pitched roof above the entrance.
          cube(b,P,side*.87,base,v+1.12,.14,2.47,.15,'solid','#6d5441');
          cube(b,P,side*.87,base+2.39,v+.58,.16,.145,1.45,'solid','#493c31');
          const edge=side*1.18;
          quad(b,P(edge,base+2.52,v),P(edge,base+2.52,v+1.5),P(0,base+3.22,v+1.5),P(0,base+3.22,v),'slate');
          quad(b,P(edge,base+2.39,v+1.5),P(edge,base+2.52,v+1.5),P(0,base+3.22,v+1.5),P(0,base+3.09,v+1.5),'solid',trim);
          const junction=[P(side*(x-.27),base,v-.17),P(side*(x-.27),sill,v-.17)];
          tube(b,junction[0],junction[1],.075,.075,6,'solid','#493b30');
        }
        cube(b,P,0,base+2.38,v+1.18,1.96,.15,.18,'solid',trim);
        const up=P(0,base+3.1,v+1.27);
        quad(b,P(-.91,base+2.48,v+1.27),P(.91,base+2.48,v+1.27),up,up,'wood');
        if(w>8.3){
          for(const i of [-1,1]){
            const ix=x*i*.46,edge=sill+.31,front=v-.37;
            cube(b,P,ix,edge,front-.51,1.48,1.01,1.29,'wood','#cecabe');
            windowAt(P,ix,edge+.12,front+.172,.74,.81);
            quad(b,P(ix-.91,edge+1.1,front+.32),P(ix+.91,edge+1.1,front+.32),P(ix+.91,edge+1.59,front-1.48),P(ix-.91,edge+1.59,front-1.48),'slate');
          }
        }
      }
      if(swiss&&!church){
        // Projecting purlins and half timbering break up the gable.
        for(let dir of [-1,1]){
          const F=(a,b,c)=>P(a*dir,b,c*dir);
          for(let i=0;i<=8;i++){
            const L=-x+i*w/8;
            cube(b,F,L,sill-.365+(1-abs(L)/(x+e))*(g+.11),v+.27,.14,.225,1.04,'solid',trim,true);
          }
          for(let side of [-1,1]){
            const ix=side*(x-.24);
            cube(b,F,ix,mid,v+.054,.19,h*.57,.23,'solid',trim);
            cube(b,F,side*(x+.17),mid+.115,v-.18,.62,.19,.19,'wood');
          }
          cube(b,F,0,sill-.06,v+.044,w+.25,.16,.22,'solid',trim);
        }
        for(let i=0;i<9;i++)cube(b,P,-x+i*w/8,mid-.32,v+.59,.18,.21,1.64,'solid',trim,true);
        windowAt(P,0,sill+.36,v+.04,1,1.06);
        cube(b,P,0,mid-.15,v+.52,w+.33,.19,1.34,'solid',trim,true);
        cube(b,P,0,mid+.88,v+1.14,w+.37,.13,.12,'solid',wood);
        const posts=floor(w/.31);
        for(let i=0;i<=posts;i++) cube(b,P,-x+w*i/posts,mid,v+1.14,.15,.91,.085,'solid',wood);
        for(let sign of [-1,1]){
          cube(b,P,sign*x*.84,base,v+.93,.2,mid-base,.19,'solid',wood);
          const centre=sign*x*.5,edge=v+1.26;
          cube(b,P,centre,mid+.59,edge,2.4,.213,.31,'wood','#d2aa80',true);
          cube(b,P,centre,mid+.772,edge,2.49,.043,.375,'solid','#8c6041',true);
          const petal=batch(p,1);
          for(let k=0;k<2;k++){
            const z0=edge+k*.11;
            quad(petal,P(centre-1.32,mid+.758,z0),P(centre+1.32,mid+.758,z0),P(centre+1.32,mid+1.28,z0+.12),P(centre-1.32,mid+1.28,z0+.12),'geranium',white,[.3,.87,.295],k===0);
          }
        }
        if(rand()<.52){
          cube(b,P,x+.85,base,v,.073,h+2,.073,'solid','#cccac2');
          quad(b,P(x+.85,sill,v),P(x+2.32,sill-.23,v+.25),P(x+2.32,sill+1.2,v+.25),P(x+.85,sill+1.42,v),'flag');
        }
      }
      if(!church){
        cube(b,P,0,base-.28,v+.31,1.84,.34,.66,'stone','#cebeab');
        cube(b,P,0,base-.52,v+.77,2.04,.38,.45,'stone','#cebeab');
        cube(b,P,0,base-.8,v+1.23,2.26,.47,.47,'stone','#cebeab');
        cube(b,P,x*.65,sill-1,.86,.86,4.12,.85,swiss?'plaster':'stone');
        cube(b,P,x*.65,sill+3.12,.86,.98,.23,1.01,'solid',trim);
        if(!swiss)for(const Z of [-.21,.22])cube(b,P,x*.65,sill+3.35,Z+.86,.29,.58,.29,'tile');
        for(const i of [-1,1]){
          cube(b,P,i*(x-.18),base,v+.07,.1,h,.1,'solid',trim);
        }
      }
    }
    if(church){
      const t=sill+6.1,wall=swiss?'plaster':'stone';
      cube(b,P,-x+1.7,bot,0,4.36,t-bot,4.56,wall);
      cube(b,P,-x+1.7,t-.38,0,4.69,.38,4.91,'solid','#a4967c');
      windowAt(P,-x+1.7,t-3.8,2.33,1.16,2.68);
      if(swiss){
        const tip=P(-x+1.7,t+9.5,0);
        for(let i=0;i<4;i++){
          const corner=j=>P(-x+1.7+3.66*cos(PI/4+PI/2*j),t,3.66*sin(PI/4+PI/2*j));
          quad(b,corner(i),corner(i+1),tip,tip,'slate','#7b979a');
        }
      }else for(let sign of [-1,1])for(let j=-2;j<=2;j++){
        cube(b,P,-x+1.7+j*1.01,t,2.1*sign,.58,.64,.51,'stone');
        if(abs(j)<2)cube(b,P,-x+1.7+2*sign,t,j*1.04,.5,.64,.58,'stone');
      }
    }
    for(let i of [-.6,0,.6]){
      const q=P(x*i,0,0);
      collider({x:q[0],z:q[2]},v*.99);
    }
    shadow(p,w*1.89,z*1.98);
    // Garden planting at both corners extends into the slope below the sill.
    const saved=seed;
    for(const side of [-1,1]){
      for(let j=0;j<(barn?2:5);j++){
        const [X,_,Z]=j<3?P(side*(x+between(.35,1.1)),0,-v*.63+j*v*.68):P(side*(x-between(.35,1.91)),0,v+between(.89,1.66));
        const root={x:X,z:Z,y:world.height(X,Z)};
        if(!forbidden(root,.3)&&abs(world.nearest(X,Z).d)>6.4){
          shrub(root,between(.76,1.78));
          shadow(root,2.6);
        }
      }
    }
    seed=saved;
  }
  function bale(p,yaw){
    if(!empty(p,1.1)||abs(world.nearest(p.x,p.z).d)<9)return;
    const b=batch(p,0),P=frame(p,yaw),r=.84,d=.78;
    for(let i=0;i<12;i++){
      const A=i*TAU/12,B=(i+1)*TAU/12;
      const edge=(a,z)=>P(r*cos(a),r*(.88+sin(a)),z);
      quad(b,edge(A,-d),edge(A,d),edge(B,d),edge(B,-d),'hay');
      for(const end of [-d,d]){
        const center=P(0,r*.88,end);
        quad(b,edge(A,end),edge(B,end),center,center,'hay','#e6dbb4');
      }
    }
    shadow(p,3.6,3.5);collider(p,.91);
  }

  function tree(p,near,kind,size,detailed=false){
    const pine=kind==='pine'||kind==='fir', pop=kind==='poplar';
    const h=size,w=h*(pine?between(.39,.56):pop?between(.38,.56):between(.78,1.18));
    const b=batch(p,near?1:2), c=tint(pick(['#edf0dc','#fbf4dd','#fffcee','#ffedda','#dae6cf','#e2f2dd']),between(.84,1.24));
    const yaw=rand()*PI,x=p.x,z=p.z,y=p.y-.25;
    const r=h*between(.015,.026);
    if(!near){
      for(let j=0;j<2;j++){
        const a=yaw+PI*j/2;
        billboard(b,x,y,z,w*between(.88,1.07),h,a,kind,c,[.18*cos(a),.98,.18*sin(a)]);
      }
      if(!detailed)return;
    }
    const b0=batch(p,0),xx=cos(yaw)*h*.036,zz=sin(yaw)*h*.036;
    const root=[x,y-.14,z],knee=[x+xx*.21,y+h*.17,z+zz*.18],fork=[x+xx*.45,y+h*.34,z+zz*.45],top=[x+xx,y+h*.82,z+zz];
    tube(b0,root,knee,r*(pine?1.1:1.47),r,8,'bark');
    tube(b0,knee,fork,r,r*.72,7,'bark');
    if(near){
      tube(b0,fork,top,r*.72,r*.09,6,'bark');
      shadow(p,w,w*.97);shadow(p,r*8.5,r*8.5);
      const originalSeed=seed;
      if(near){
        for(let j=0;j<7;j++){
          const a=yaw+j*TAU/7+between(-.12,.12),R=r*between(1.3,2.44);
          const X=x+cos(a)*R,Z=z+sin(a)*R,Y=world.height(X,Z);
          tube(b0,[X,Y-.12,Z],[x+cos(a)*r*.77,y+h*.076,z+sin(a)*r*.77],r*.32,r*.49,3,'bark','#d5cebc');
          if(j<4)billboard(b,X,Y-.091,Z,between(.56,1.38),between(.24,.51),a+1.34,'grass1',tint(c,.66),[0,1,0],.16);
        }
      }
      seed=originalSeed;
    }
    if(r>.145)collider(p,r);
    // Radial, sagging spruce boughs. Two faces meet along each broad rib.
    if(pine){
      if(!near)return;
      const tiers=kind==='fir'?14:13,base=h*between(.14,.23);
      const twigs=world.closest(p.x,p.z).dist<14.1;
      for(let layer=0;layer<tiers;layer++){
        const a=(layer+.32)/tiers, Y=y+base+(h-base)*a;
        const n=layer<8?7:5;
        const levelX=x+xx*a,levelZ=z+zz*a;
        const phase=layer*2.4+yaw;
        const size=w*(1-a)**.72;
        for(let j=0;j<n;j++){
          const angle=phase+TAU*j/n+between(-.11,.11),dx=cos(angle),dz=sin(angle);
          const L=size*between(.34,.613),R=L*between(.51,.85),drop=L*between(.18,.68)+.175;
          const origin=Y+h/tiers*between(-.43,.48),hump=between(-.26,.09)*L;
          const sag=Math.min(1,(origin-y-.61)/(drop+L*.53));
          const q=(long,lateral,low)=>[levelX+dx*long*L-dz*lateral*R,origin-sag*low,levelZ+dz*long*L+dx*lateral*R];
          const A=q(.02,-.86,L*.267),B=q(.02,.88,L*.26),C=q(-.03,0,0);
          const D=q(.89,-.59,drop+.31*L),E=q(1.036,.59,drop+.245*L),F=q(1.085,0,drop+hump);
          const tintA=tint(c,(.89+.46*a)*between(.89,1.21));
          const normal=[dx*.51+dz*.28,.81,dz*.51-dx*.28],normal2=[dx*.47-dz*.39,.76,dz*.47+dx*.39],uv=foliage.tiles.bough;
          const half=(uv[0]+uv[2])*.5;
          quad(b,D,F,C,A,'bough',tintA,normal);b.uv[b.uv.length-6]=half;b.uv[b.uv.length-4]=half;
          quad(b,F,E,B,C,'bough',tintA,normal2);b.uv[b.uv.length-8]=half;b.uv[b.uv.length-2]=half;
          // Hanging secondary twigs are canted across the branch instead of
          // extending the flat planes in the same direction as the main rib.
          if(twigs&&a<.89){
            const keep=seed;
            for(let t=0;t<3;t++){
              const side=t===2?0:t===0?1:-1;
              const reach=side?between(.34,.69):between(.64,.92);
              const depth=side?between(.115,.29):0,span=between(.115,.27);
              const down=reach*(drop+hump)+depth*L*.4;
              const skew=between(.09,.33),fall=between(.22,.47)*L;
              const P=q(reach-span,side*depth-.06,down-.08*L);
              const Q=q(reach+span,side*depth+.06,down+.057*L);
              const U=q(reach+span+skew,side*(depth+.28)+.13,down+fall*.89);
              const V=q(reach-span+skew,side*(depth+.27)-.13,down+fall);
              const N=[dx*.5-dz*side*.55,.74,dz*.5+dx*side*.55];
              quad(b,V,U,Q,P,'bough',tint(tintA,between(.71,1.17)),N,t===1);
            }
            seed=keep;
          }
        }
      }
      // A narrow shaded core fills holes between whorls and forms the terminal shoot.
      for(let j=0;j<3;j++)billboard(b,x+xx*.43,y+h*.094,z+zz*.43,w*.69,h*.914,yaw+j*PI/3,kind,tint(c,1.04));
    }else{
      const count=near?15:4;
      const lean=between(-.035,.035)*h;
      for(let i=0;i<count;i++){
        const u=i/count,a=yaw+i*2.4+between(-.22,.22),dx=cos(a),dz=sin(a);
        const reach=w*(.37-.21*u)*between(.57,1.11);
        const Y=y+h*(.324+.485*u)+between(-.084,.084)*h;
        const X=x+xx*u+reach*dx,Z=z+zz*u+reach*dz;
        const n=[dx*.72,.69,dz*.72];
        const ax=x+xx*(.32+.45*u),az=z+zz*(.32+.45*u);
        const joint=[ax,y+h*(.24+.38*u),az],elbow=[ax+reach*dx*.46,Y-.049*h,az+reach*dz*.46];
        if(near){
          tube(b0,joint,elbow,r*(.58-.28*u),r*.225,4,'bark');
          tube(b0,elbow,[X,Y,Z],r*.225,.018,3,'bark');
        }
        const size=between(.265,.396)*h;
        const shade=tint(c,(.64+u*.69)*between(.89,1.18));
        const rays=near?4:1;
        for(let j=0;j<rays;j++){
          const azimuth=a+j*2.4+between(-.12,.12),U=cos(azimuth),V=sin(azimuth);
          const W=between(.307,.52)*w;
          const H=size*between(.53,1.24);
          const X0=j===0?elbow[0]:X,Z0=j===0?elbow[2]:Z,y0=j===0?elbow[1]:Y;
          const outward=H*between(.16,.72);
          const W0=W*between(.27,.46),W1=W*between(.31,.58);
          const A=[X0-V*W0,y0-H*.116,Z0+U*W0],B=[X0+V*W0,y0-H*.116,Z0-U*W0];
          const C=[X0+U*outward+V*W1+lean,Y+H*(.69+.14*sin(a+j)),Z0+V*outward-U*W1],D=[X0+U*outward-V*W1+lean,Y+H*(.685+.138*cos(j*2.3+u)),Z0+V*outward+U*W1];
          quad(b,A,B,C,D,'leaf',shade,n,rand()<.5);
        }
      }
    }
  }
  function shrub(p,size){
    const b=batch(p,1),yaw=rand()*PI,c=tint(pick(['#e6f4e2','#d2d897','#deeda9']),between(.55,1));
    for(let i=0;i<5;i++){
      const a=yaw+TAU*i/5,x=cos(a),z=sin(a);
      billboard(b,p.x+x*size*.27,p.y-.22,p.z+z*size*.27,size*1.71,size*between(.83,1.36),a+PI/2,'bush',c,[.52*x,.86,.52*z],size*.31);
    }
  }
  // Gaps in the field boundary alternate views into pasture with close passes.
  function boundary(start,end,d,kind){
    const stone=kind==='stone',hedge=kind==='hedge',post=!stone&&!hedge;
    const stride=hedge?1.34:post?3.45:2.54,w=post?.135:.48,h=stone?.98:1.03;
    let prev;
    for(let s=start;s<end;s+=stride){
      const p=world.at(s,d);
      if(!empty(p,.76)){prev=null;continue}
      const b=batch(p,0),P=frame(p,p.yaw);
      if(hedge){
        shrub(p,between(1.55,2.06));
        if(rand()<.3)shadow(p,3.45,3.45);
      }else if(post){
        cube(b,P,0,-.12,0,w,1.38,w,'bark','#e4d7bb');
        cube(b,P,0,1.238,0,w+.008,.04,w+.008,'moss','#dcd5c8');
        if(prev){
          const saved=seed;
          for(const y of [.44,.968]){
            const pat=pick(['#eaceb7','#e6dfc9','#e9d9bd','#cbc0b1','#e1d0bc']);
            const H=y+between(.118,.146);
            for(const side of [-1,1]){
              const t=.048*side;
              quad(b,prev(t,y,0),P(t,y,0),P(t,H,0),prev(t,H,0),'rail',pat,null,side<0);
            }
            quad(b,prev(-.048,H,0),prev(.048,H,0),P(.048,H,0),P(-.048,H,0),'rail',pat);
          }
          seed=saved;
        }
      }else if(prev){
        const save=seed,stoneWall=pick(['#dad2bd','#d4caba','#e9dec8','#e7ddce']);
        for(const i of [-1,1]){
          const t=.235*i;
          quad(b,prev(t*1.25,-.22,0),P(t*1.25,-.22,0),P(t,h-.06,0),prev(t,h-.06,0),'fieldstone',stoneWall,null,rand()<.5);
        }
        quad(b,prev(-.24,h-.06,0),prev(.24,h-.06,0),P(.24,h-.06,0),P(-.24,h-.06,0),'moss');
        // Individual coping stones sit on top of the mortar and follow the local grade.
        const join=(f,x,y)=>{
          const A=prev(x,y,0),B=P(x,y,0);
          return A.map((v,k)=>v+(B[k]-v)*f);
        };
        const count=5+floor(rand()*3);
        for(let j=0;j<count;j++){
          const u=(j+.013)/count,U=(j+.986)/count;
          const d=between(.212,.267),H=h+between(.006,.092);
          const tone=pick(['#a5987d','#837965','#998a71','#aba086','#988d73']);
          for(const i of [-1,1]){
            const x=d*i;
            quad(b,join(u,x,h-.06),join(U,x,h-.06),join(U,x,H),join(u,x,H),'solid',tone);
          }
          quad(b,join(u,-d,H),join(U,-d,H),join(U,d,H),join(u,d,H),'moss',white);
        }
        seed=save;
      }
      const radius=hedge?.68:stone?.35:.18;
      collider(p,radius);
      if(prev&&!hedge){
        const A=prev(0,0,0),B=P(0,0,0),n=Math.ceil(Math.hypot(A[0]-B[0],A[2]-B[2])/1.39);
        for(let j=1;j<n;j++)collider({x:A[0]+j/n*(B[0]-A[0]),z:A[2]+j/n*(B[2]-A[2])},radius);
      }
      prev=P;
    }
  }
  // Close blades are individual bent strips. Sparse 28m patches use a
  // common instanced mesh and a distance fade to keep camera motion smooth.
  const grassCells=new Map(),patches=[];
  const bladeGeo=new T.BufferGeometry(), bladeMat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const pos=[],norm=[],colour=[],index=[];
  seed=7878;
  for(let j=0;j<13;j++){
    const r=between(0,.7),a=j*2.4+rand(),dx=cos(a),dz=sin(a);
    const x=dx*r,z=dz*r,h=between(.4,1.24)*(1-.26*r),k=between(.16,.54);
    const w=between(.005,.013),i=pos.length/3;
    const green=rand()>.73?[1.16,1.04,.95]:[.9,1,.8];
    const rot=a+between(-1.05,1.05),wx=sin(rot)*w,wz=-cos(rot)*w;
    for(const [t,u] of [[-.1,-1],[-.1,1],[.52,-.64],[.52,.64],[1,0]]){
      const bend=t*t*k*h, high=max(t,0);
      pos.push(x+bend*dx+u*wx+.107*t,h*t,z+bend*dz+u*wz);
      norm.push(dx*.46,.89,dz*.46);
      const f=.41+high*(j%4===0?.98:.65);
      colour.push(green[0]*f,green[1]*f,green[2]*f);
    }
    index.push(i,i+1,i+2,i+2,i+1,i+3,i+2,i+3,i+4);
  }
  for(const [name,arr] of [['position',pos],['normal',norm],['color',colour]])bladeGeo.setAttribute(name,new T.Float32BufferAttribute(arr,3));
  bladeGeo.setIndex(index);
  bladeMat.color=tuftColor;
  bladeMat.onBeforeCompile=s=>{
    s.uniforms.grassHeight=grassHeight;s.uniforms.windTime=windTime;
    s.vertexShader='uniform float grassHeight,windTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 centre=(modelMatrix * instanceMatrix[3]).xyz;
      float fade=1.0-smoothstep(22.0,48.0,distance(centre,cameraPosition));
      float phase=windTime*2.5+centre.x*.7+centre.z*.44;
      transformed.x+=transformed.y*transformed.y*(.047*sin(phase)+.032*sin(phase*1.64))*grassHeight;
      transformed.y=transformed.y*grassHeight*fade-.045*(1.0-fade);`);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
  };
  function placeTuft(p,scale){
    const k=floor(p.x/28)+','+floor(p.z/28);
    if(!grassCells.has(k))grassCells.set(k,[]);
    grassCells.get(k).push(p.x,p.y-.03,p.z,scale,between(.43,.95),TAU*rand(),between(.54,1.18));
  }
  function bakeGrass(){
    const m=new T.Matrix4(),col=new T.Color();
    for(const a of grassCells.values()){
      const mesh=new T.InstancedMesh(bladeGeo,bladeMat,a.length/7);
      for(let i=0;i<a.length;i+=7){
        const w=a[i+4],v=a[i+6];
        m.makeRotationY(a[i+5]).scale(new T.Vector3(w,a[i+3],w));m.setPosition(a[i],a[i+1],a[i+2]);
        mesh.setMatrixAt(i/7,m);mesh.setColorAt(i/7,col.setRGB(v,v,v));
      }
      mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.name='Meadow blades';
      const sphere=mesh.boundingSphere;
      meshes.push({mesh,center:sphere.center,reach:sphere.radius+49});
      patches.push(mesh);group.add(mesh);
    }
    grassCells.clear();
  }
  seed=swiss?1879:912;
  cottage(45,-17);
  cottage(75,-22,'house',-.15);
  cottage(98,-48,'barn',-.24);
  cottage(160,swiss?-17:19,'church',.02);
  cottage(190,-22,'house',.21);
  for(let s=295;s<length-160;s+=between(300,590)){
    const count=rand()<.67?floor(between(3,8)):1,side=rand()<.5?1:-1;
    for(let j=0;j<count;j++){
      const D=(j%3===1?-side:side)*between(14.5,29);
      cottage(s+j*24,D,j===0&&count===1?'barn':'house',between(-.16,.16));
      if(rand()<.41)cottage(s+j*25,D*2.47,j===1&&count>4?'church':rand()<.38?'barn':'house',between(-.65,.65));
    }
  }
  // Farms and open pastures on the shorter valley road.
  const beforeFarms=seed;
  for(const [i,path] of (world.paths||[world]).entries()){
    if(i>0){
      for(let s=134;s<path.length-105;s+=between(235,330)){
        const side=rand()<.5?1:-1;
        cottage(s,side*17,'house',.07,path);
        cottage(s+32,side*31,'barn',-.13,path);
        cottage(s+55,side*20,'house',-.09,path);
        if(rand()<.35)cottage(s+48,-side*25,'church',.03,path);
      }
    }
    for(let s=50;s<path.length-85;s+=between(485,790)){
      const side=s===50?1:rand()<.5?1:-1;
      for(let row=0;row<2;row++){
        const pos=s+row*11;
        for(let j=0;j<3;j++)
          bale(path.at(pos+j*23+between(-4,6),side*(31+row*17+between(-4,6))),between(.29,1.19));
      }
    }
  }
  seed=beforeFarms;
  const large=()=>swiss?(rand()<.79?pick(['pine','fir']):'oak'):rand()<.79?'oak':rand()<.8?'poplar':'pine';
  boundary(-32,83,-6.65,swiss?'post':'stone');
  boundary(-22,67,7.1,swiss?'post':'stone');
  for(let side of [-1,1]){
    for(let s=113;s<length-44;s+=between(102,210)){
      const distance=between(5.85,8.4),kind=swiss?pick(['post','post','post','stone']):pick(['hedge','stone','post','stone']);
      boundary(s,min(length-48,s+between(46,95)),side*distance,kind);
    }
  }
  for(let [s,d,h] of [[-14,-12,11],[7,12,13],[29,9,14],[55,14,12.7],[75,12,15],[12,-10,13.3],[60,-14,10.8],[108,-10.5,13]]){
    const p=world.at(s,d);
    if(empty(p,1))tree(p,true,swiss?(d>0?'pine':'fir'):'oak',h);
  }
  // Tree groups have gaps rather than lining every metre of the route.
  const nearPoints=new Set();
  for(let path of world.paths||[world]){
    const primary=path===(world.paths||[world])[0];
    for(let side of [-1,1]){
      for(let s=primary?82:25;s<path.length-15;s+=between(5.8,13.5)){
        const d=between(7.45,23);
        const p=path.at(s,side*d);
        if(!empty(p,.67)||abs(world.nearest(p.x,p.z).d)<6.6)continue;
        const density=.47+.31*sin(.017*s+side)+.25*cos(.012*s+side);
        if(rand()<density){
          const key=floor(p.x/5)+','+floor(p.z/5);
          if(nearPoints.has(key))continue;
          nearPoints.add(key);
          const kind=large();
          tree(p,true,kind,kind==='oak'?between(8.4,14.9):between(10,19.1));
        }else if(rand()<.45)shrub(p,between(1.5,3.2));
      }
      const grassSeed=seed;
      for(let s=0;s<path.length;s+=between(.42,.86)){
        const d=path.width+between(.40,1.25), p=path.at(s,side*d);
        if((primary?world.spurDistance(p.x,p.z)<4.1:abs(world.nearest(p.x,p.z).d)<4.51)||world.isWater(p.x,p.z))continue;
        const bloom=sin(s*.185+side*1.23)+.55*cos(s*.34)>.5;
        const h=between(.134,.292),axis=PI/2-p.yaw;
        const c=tint('#f2f5df',between(.85,1.22));
        function blades(p,a,w,h,t){
          const u=cos(a)*w*.5,v=sin(a)*w*.5,dx=sin(a)*.29*h,dz=cos(a)*.29*h;
          const X=p.x+u,x=p.x-u,Z=p.z+v,z=p.z-v;
          const Y=world.height(X,Z)-.036,y=world.height(x,z)-.036;
          quad(batch(p,3),[x,y,z],[X,Y,Z],[X+dx,Y+h,Z-dz],[x+dx,y+h,z-dz],t,c,[0,1,0],rand()<.5);
        }
        blades(p,axis+between(-.42,.42),between(1.28,2.05),h*1.12,rand()<.68?'grass0':'grass1');
        for(let j=0;j<3;j++){
          const offset=j===0?between(.35,.83):between(.7,2.98);
          const q=path.at(s+between(-.28,.29),side*(path.width+offset));
          if(world.isWater(q.x,q.z))continue;
          placeTuft(q,between(.155,.46)*(j===0?.74:1));
          if(j===2){
            const t=bloom?'grass'+(sin(s*.063)<0?2:3):'grass1';
            blades(q,axis+between(-1,1),between(1.42,2.19),h*(bloom?1.85:1.46),t);
          }
        }
      }
      seed=grassSeed;
    }
  }
  bakeGrass();
  // A single world-space sampling grid also covers the winding secondary roads.
  const road=world.paths&&world.paths[0],samples=road?road.samples:Array.from({length:200},(_,i)=>world.at(length*i/200));
  const xs=samples.map(p=>p.x),zs=samples.map(p=>p.z);
  for(let X=min(...xs)-245;X<max(...xs)+245;X+=10.2){
    for(let Z=min(...zs)-245;Z<max(...zs)+245;Z+=10.2){
      const x=X+between(-4,4),z=Z+between(-4,4);
      const noise=sin(.015*x+.014*z)+cos(.031*z-.002*x)*.74+sin(.052*x+.029*z)*.62;
      if(noise+between(-.9,.9)<(swiss?.51:.84)&&rand()>.029)continue;
      const p={x,z,y:world.height(x,z)};
      if(!empty(p,1.2))continue;
      const dist=world.closest?world.closest(x,z).dist:abs(world.nearest(x,z).d);
      if(dist<23||dist>282)continue;
      const kind=swiss?large():noise>.75&&sin(z*.03)>.67?'poplar':large();
      tree(p,false,kind,between(8.5,swiss?20:15),dist<48);
      const stable=seed;
      if(dist<110&&noise>.88&&rand()<.56) {
        for(let j=0;j<3;j++){
          const ax=x+between(-4.6,4.6),az=z+between(-4.1,4.1);
          const shrubRoot={x:ax,y:world.height(ax,az),z:az};
          if(!empty(shrubRoot,.85))continue;
          shrub(shrubRoot,between(1.04,2.12));shadow(shrubRoot,3.9);
        }
      }
      seed=stable;
    }
  }
  // Merge each spatial cell once. Movement never allocates or regenerates terrain.
  for(const [key,b] of chunks){
    if(b.k===1){
      for(let i=0;i<b.xyz.length;i+=3){
        const x=b.xyz[i],z=b.xyz[i+2];
        const high=b.xyz[i+1]-world.height(x,z);
        if(high>4.2)continue;
        const r=world.closest(x,z),clear=r.dist-r.width;
        if(clear>1.48)continue;
        const ramp=max(0,min(1,(4.2-high)/.94));
        const lift=max(0,1.48-clear)*ramp*Math.sign(r.d);
        b.xyz[i]+=cos(r.yaw)*lift;b.xyz[i+2]-=sin(r.yaw)*lift;
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(b.norm,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(b.col,3));
    g.setIndex(b.ind);
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,mats[b.k]);
    mesh.castShadow=b.k===0||b.k===1;
    mesh.receiveShadow=b.k!==4;
    mesh.name='Rural '+key;
    meshes.push({mesh,center:g.boundingSphere.center,reach:g.boundingSphere.radius+visibleTo[b.k]});
    group.add(mesh);
    chunks.delete(key);
  }
  let lastX=Infinity,lastZ=Infinity;
  function update(p){
    windTime.value=performance.now()*.001;
    if(canopyLight)dusk.value=max(0,min(1,(.835-canopyLight.intensity)*1.74));
    if((p.x-lastX)**2+(p.z-lastZ)**2<36)return;
    lastX=p.x;lastZ=p.z;
    for(const q of meshes)q.mesh.visible=(q.center.x-p.x)**2+(q.center.z-p.z)**2<q.reach*q.reach;
  }
  function dispose(){
    scene.remove(group);
    for(const mesh of patches)mesh.dispose();
    bladeMat.dispose();
    for(const q of meshes)q.mesh.geometry.dispose();
    for(const m of [leavesMat,houseMat,shadowMat]){m.map.dispose();m.dispose()}
  }
  return {setSeason,colliders,update,dispose,group};
}
