// Four contact patches, SI units. Body axes are forward / left, yaw is left positive.
// The wheel model is integrated implicitly so even a stopped, braked wheel is stable.
(() => {
  'use strict';
  const G=9.80665, rpmPerRad=30/Math.PI;
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const follow=(a,b,dt,t)=>a+(b-a)*(-Math.expm1(-dt/t));
  // Approximate road-ready setups. Torque curves are Nm at the crank.
  const setups=[
    {
      mass:1507, inertia:2135, front:.393, wb:2.457, track:[1.66,1.55], h:.457, rollBalance:.445,
      radius:.352, wheelMass:16.8, mu:1.245, stiffness:1.23, gripBias:1.0, longGrip:1.084,
      idle:940, redline:9000, launch:4750, final:4.19, reverse:3.55, efficiency:.927,
      ratios:[0,3.75,2.38,1.72,1.344,1.114,.962,.84], shiftTime:.093,
      curve:[[0,195],[1000,270],[2200,330],[3700,369],[4750,414],[6100,455],[6350,465],[7250,451],[8400,438],[8850,405],[9100,350]],
      awd:false, top:82.5, cd:1.065, down:1.31, rollGain:.034, pitchGain:.024, spring:13.2
    },
    {
      mass:1938, inertia:3170, front:.535, wb:2.857, track:[1.62,1.605], h:.539, rollBalance:.56,
      radius:.341, wheelMass:18.9, mu:1.075, stiffness:1.12, gripBias:.992, longGrip:1.048,
      idle:790, redline:7200, launch:3070, final:3.15, reverse:3.456, efficiency:.899,
      ratios:[0,5,3.2,2.143,1.72,1.313,1,.823,.64], shiftTime:.149,
      curve:[[0,185],[850,255],[1700,430],[2550,612],[2750,650],[5500,650],[6200,578],[6900,507],[7400,398]],
      awd:true, top:77.78, cd:.852, down:.083, rollGain:.054, pitchGain:.041, spring:10.6
    }
  ];

  function interpolate(curve,x) {
    for(let i=1;i<curve.length;i++) {
      const [b,y]=curve[i];
      if(x<=b) {
        const [a,z]=curve[i-1];
        return z+(y-z)*clamp((x-a)/(b-a));
      }
    }
    return curve[curve.length-1][1];
  }

  // Friction ellipse with a smooth shoulder. Longitudinal and lateral slip
  // share the same force budget even when the handbrake locks a rear wheel.
  function gain(k,y2) {
    const q=k*k+y2;
    return 1/Math.sqrt(Math.sqrt(1+q*q));
  }

  class DrivePhysics {
    constructor(index=0) {
      this.index=index===1?1:0;
      this.config=setups[this.index];
      this.reset(0,0,0);
    }
    reset(x=0,z=0,yaw=0) {
      this.x=x; this.z=z; this.yaw=yaw;
      this.vx=this.vz=this.speed=this.yawRate=0;
      this.pitch=this.roll=this.heave=0;
      this._dp=this._dr=this._dh=0;
      this._ax=this._ay=this._handle=this.steer=0;
      this.spin=this.slip=this.throttle=this.braking=0;
      this._change=this._shift=this._hold=0;
      this._abs=this._tc=this._esc=0;
      this.absActive=this.tcActive=this.escActive=this.drs=false;
      this.gear=1; this.rpm=this.config.idle; this.redline=this.config.redline;
      this.wheels=Array.from({length:4},()=>({
        velocity:0, spin:0, steer:0, slip:0, load:0, ratio:0, angle:0, fx:0, fy:0
      }));
    }
    step(dt,input={},env={}) {
      if(!(dt>0)) return;
      // Safe if called from a lower-frequency outer loop.
      if(dt>.008334) {
        const n=Math.ceil(dt*120);
        for(let i=0;i<n;i++) this.step(dt/n,input,env);
        return;
      }
      const c=this.config,m=c.mass,L=c.wb,R=c.radius, r=this.yawRate;
      const sn=Math.sin(this.yaw),cs=Math.cos(this.yaw);
      const u=-sn*this.vx-cs*this.vz,v=-cs*this.vx+sn*this.vz;
      const speed=Math.hypot(u,v),absU=Math.abs(u),v2=speed*speed;
      const off=clamp(env.offroad||0),surface=clamp(env.grip??1,.14,1.4);
      const grade=clamp(env.grade||0,-.85,.85),bank=clamp(env.bank||0,-.85,.85);
      const normalG=G/Math.sqrt(1+grade*grade+bank*bank);
      const friction=surface*(1-.49*off), mu=c.mu*friction;
      const assist=input.assist!==false, hand=clamp(input.handbrake||0);
      const pedal=clamp(input.gas||0),foot=clamp(input.brake||0);
      const stick=clamp(input.steer||0,-1,1);
      this._abs=Math.max(0,this._abs-dt);
      this._tc=Math.max(0,this._tc-dt);
      this._esc=Math.max(0,this._esc-dt);

      // Brake to a stop before the opposite pedal can select the other direction.
      const reverse=this.gear<0;
      const wantsChange=reverse?pedal>.06&&foot<.06:foot>.06&&pedal<.06;
      this._change=wantsChange&&absU<.40&&hand<.35 ? this._change+dt : 0;
      if(this._change>=(reverse?.10:.29)) {
        this.gear=reverse?1:-1;
        this._change=this._shift=this._hold=this.throttle=0;
      }
      const dir=this.gear<0?-1:1;
      let gas=dir>0?pedal:foot, brake=dir>0?foot:pedal;
      if(brake>.06) gas*=1-clamp(brake*2.2);
      const hillHold=absU<.30&&gas<.02&&hand<.10;
      this.throttle=follow(this.throttle,gas,dt,gas>this.throttle?.083:.037);
      this.braking=follow(this.braking,brake,dt,.038);

      // The input corresponds to a steering wheel with a speed-sensitive ratio.
      // Cap the full-lock curvature at road speed, but retain parking lock.
      const accel=G*mu*(assist?.97:1.12);
      const deltaMax=Math.atan(1/(1.52+u*u/(L*accel)));
      const easing=stick*this._handle<0||Math.abs(stick)<Math.abs(this._handle);
      this._handle=follow(this._handle,stick,dt,easing?.078:.142);
      const angular=deltaMax*this._handle;
      const targetYaw=u*Math.tan(angular)/L;
      // With the keyboard assist enabled, apply a short countersteer on release
      // and during oversteer, emulating a driver's correction at the wheel.
      const atSpeed=clamp((absU-4)/10);
      const rearSlide=Math.atan2(v-r*L*c.front,Math.max(3,absU));
      const slideTolerance=(.018+.033*Math.abs(this._handle))*Math.pow(friction,.29);
      const slipCorrection=Math.sign(rearSlide)*Math.max(0,Math.abs(rearSlide)-slideTolerance);
      const feedback=assist?clamp(((targetYaw-r)*.122+.62*slipCorrection)*Math.sign(u),-.135,.135):0;
      const desired=angular+atSpeed*(feedback+this._handle*(c.awd?.005:.001));
      const rate=2.32*dt;
      this.steer+=clamp(desired-this.steer,-rate,rate);
      const tan=Math.tan(this.steer)/L;
      const esc=assist?(1-hand)*clamp((absU-3)/6)*
        clamp(Math.max((Math.abs(rearSlide)-.074)/.14,
          (Math.abs(r-targetYaw)-.12)/.31)):0;
      if(esc>.11) this._esc=.15;

      // Crank speed follows driven tires once the launch clutch is locked.
      const wheels=this.wheels;
      const rearSpeed=(wheels[2].velocity+wheels[3].velocity)*.5;
      const driven=c.awd?.65*rearSpeed+.175*(wheels[0].velocity+wheels[1].velocity):rearSpeed;
      const shaft=Math.max(0,dir*driven)*c.final*rpmPerRad/R;
      const demand=this.throttle;
      this._shift=Math.max(0,this._shift-dt);
      this._hold=Math.max(0,this._hold-dt);
      const ratios=c.ratios;
      if(dir>0&&!this._hold) {
        const gear=this.gear,now=shaft*ratios[gear];
        const up=c.redline*(.36+.617*Math.pow(demand,1.42));
        const down=c.redline*(.14+.41*demand);
        if(gear<ratios.length-1&&now>up&&this.braking<.04&&demand>.06) {
          this.gear++;
        } else if(gear>1&&now<down&&shaft*ratios[gear-1]<c.redline*.89) {
          this.gear--;
        }
        if(this.gear!==gear) {
          this._hold=c.shiftTime+.18;
          this._shift=c.shiftTime;
        }
      }
      if(dir>0&&absU<1.5) this.gear=1;
      const ratio=dir>0?ratios[this.gear]:c.reverse;
      const coupled=shaft*ratio, floor=c.idle+(c.launch-c.idle)*demand;
      const rpmTarget=Math.max(coupled,floor);
      this.rpm=follow(this.rpm,Math.min(c.redline+100,rpmTarget),dt,coupled<floor?.129:.049);
      const limit=clamp((c.redline+145-coupled)/210)*clamp(((dir<0?14:c.top)-absU)*1.8);
      const shiftPower=this._shift>0?(c.awd?.31:.44):1;
      const torque=interpolate(c.curve,this.rpm)*demand*shiftPower*limit*(1-.86*esc);
      const force=torque*c.final*ratio*c.efficiency/R*(dir<0?.59:1);
      const engineBrake=(1-demand)*(18+this.rpm*.0045)*c.final*ratio/R*
        clamp((coupled-c.idle*.97)/750);
      const drive=(force-engineBrake)*dir;

      // Aerodynamic load and longitudinal / lateral weight transfer.
      this.drs=!c.awd&&u>29&&demand>.81&&this.braking<.04&&Math.abs(this._ay)<4.3;
      const aero=c.down*u*u*(this.drs?.65:1);
      const base=m*normalG+aero;
      const frontLoad=clamp(m*normalG*c.front-m*c.h*this._ax/L+
        aero*(this.drs?.433:.35),base*.13,base*.84);
      const rearLoad=base-frontLoad;
      const frontDrive=c.awd?clamp(frontLoad/base-.028,.23,.50):0;
      const brakePedal=Math.max(this.braking,hillHold?.51:0);
      const brakeForce=m*G*(c.awd?1.43:1.66)*brakePedal;
      const brakeBias=clamp(frontLoad/base+.035,.49,.79);
      const fade=clamp((absU-.5)/2.5);
      const escTorque=esc*c.inertia*(4.1*(targetYaw-r)+6.2*rearSlide*dir);
      let Fx=0,Fy=0,Mz=0,peak=0;
      for(let i=0;i<4;i++) {
        const wheel=wheels[i],front=i<2,side=i%2===0?1:-1;
        const track=c.track[front?0:1],x=L*((front?1:0)-c.front),y=side*track*.5;
        const axle=front?frontLoad:rearLoad;
        const transfer=m*c.h*this._ay*(front?c.rollBalance:1-c.rollBalance)/track;
        const load=clamp(.5*axle-side*transfer,.025*axle,.975*axle);
        wheel.load=load;
        const steer=front?Math.atan(L*tan/(1-y*tan)):0;
        wheel.steer=steer;
        const co=Math.cos(steer),si=Math.sin(steer);
        const along=co*(u-r*y)+si*(v+r*x);
        const across=-si*(u-r*y)+co*(v+r*x);
        const angle=Math.atan2(across,Math.hypot(3.1,along));
        const sigma=Math.hypot(3.5,along);
        const patchMu=mu*Math.pow(load/(m*G*.25),-.087)*(front?c.gripBias:1);
        const lat=angle*c.stiffness/(.075*Math.pow(friction,.29));
        const lat2=lat*lat;
        // Gradual transition from static grip to sliding friction.
        const excess=Math.max(0,Math.max(Math.abs(wheel.ratio)/.061,Math.abs(lat))-1.66);
        const cap=load*patchMu*(1-(.159+.064*off)*excess/(excess+1.6));
        const longCap=cap*c.longGrip;
        const bias=front?frontDrive:1-frontDrive;
        // A limited slip differential transmits more torque to the loaded tire.
        const split=.5-side*transfer/axle*.77;
        let tractive=drive*bias*clamp(split,.21,.79);
        if(assist&&tractive*dir>0) {
          const limit=longCap*clamp(.981-.163*lat2,.46,.981);
          if(tractive*dir>limit) {
            if(demand>.08) this._tc=.105;
            tractive=limit*dir;
          }
        }
        let braking=brakeForce*(front?brakeBias:1-brakeBias)*.5;
        // ESC controls the yaw moment by pulsing an individual wheel brake.
        if(escTorque*side*dir>0) braking+=Math.min(cap*.58,Math.abs(escTorque)/track);
        if(fade>0&&braking>0) {
          const limit=longCap*clamp(.974-.10*lat2,.56,.974)+tractive*dir;
          if(braking>limit) {
            if(this.braking>.07) this._abs=.11;
            braking+=(Math.max(0,limit)-braking)*fade;
          }
        }
        if(!front) braking+=m*G*.48*hand;
        // Solve implicit Euler for wheel speed. The brake is static when it
        // can hold the wheel exactly at zero, including at a standstill.
        const wheelDt=dt/c.wheelMass;
        const free=wheel.velocity+wheelDt*tractive;
        const scale=sigma*.061, strength=wheelDt*longCap/scale;
        let locked=false,after=free;
        if(braking>0) {
          const k0=-along/scale;
          const tendency=free-wheelDt*longCap*k0*gain(k0,lat2);
          const budget=braking*wheelDt;
          locked=Math.abs(tendency)<=budget;
          after=free-Math.sign(tendency)*budget;
        }
        let k=-along/scale;
        if(!locked) {
          // Newton iteration on k + strength * k * gain(k) = free slip.
          const raw=(after-along)/scale, mag=Math.abs(raw);
          k=Math.max(mag/(1+strength*gain(0,lat2)),mag-strength);
          for(let j=0;j<5;j++) {
            const ss=k*k+lat2, a=1+ss*ss, b=strength/Math.sqrt(Math.sqrt(a));
            const diff=(mag-k*(1+b))/(1+b*(1+lat2*ss)/a);
            k+=diff;
            if(diff<.00001) break;
          }
          k*=Math.sign(raw);
        }
        const grip=cap*gain(k,lat2);
        const fx=k*grip*c.longGrip,fy=-lat*grip;
        const bodyX=co*fx-si*fy,bodyY=si*fx+co*fy;
        Fx+=bodyX; Fy+=bodyY; Mz+=x*bodyY-y*bodyX;
        wheel.velocity=locked?0:along+k*scale;
        wheel.spin-=dt*wheel.velocity/R;
        wheel.angle=angle; wheel.ratio=k*.061;
        wheel.fx=fx; wheel.fy=fy;
        wheel.slip=clamp((Math.hypot(k,lat)-1.05)/1.56)*
          clamp((speed+Math.abs(wheel.velocity-along))*.18);
        peak=Math.max(peak,wheel.slip);
      }

      // Rolling resistance, vegetation drag, air drag, and gravity in road axes.
      const drag=.6125*c.cd*(this.drs?.816:1)*speed;
      const roll=base*(.0124+.046*off)+off*m*.0021*v2;
      Fx-=u*drag+roll*Math.tanh(u*1.7);
      Fy-=v*(drag+off*m*.61);
      this._ax=follow(this._ax,clamp(Fx/m,-21,18),dt,.073);
      this._ay=follow(this._ay,clamp(Fy/m,-22,22),dt,.082);
      const ax=Fx/m-normalG*grade,ay=Fy/m+normalG*bank;
      this.vx+=(-sn*ax-cs*ay)*dt;
      this.vz+=(-cs*ax+sn*ay)*dt;
      this.yawRate+=Mz/c.inertia*dt;
      if((hillHold||brakePedal>.18||hand>.3)&&speed<.055&&gas<.02&&Math.abs(r)<.07&&
          Math.hypot(bank,grade)<mu*.76) {
        this.vx=this.vz=this.yawRate=0;
        for(const w of wheels) w.velocity=0;
      }
      this.x+=this.vx*dt; this.z+=this.vz*dt;
      this.yaw+=this.yawRate*dt;
      this.speed=-Math.sin(this.yaw)*this.vx-Math.cos(this.yaw)*this.vz;
      this.slip=follow(this.slip,peak,dt,peak>this.slip?.034:.118);
      this.spin=(wheels[0].spin+wheels[1].spin+wheels[2].spin+wheels[3].spin)*.25;
      this.absActive=this._abs>0; this.tcActive=this._tc>0; this.escActive=this._esc>0;

      // Damped sprung-body motion, including aerodynamic compression and rough ground.
      const rough=off*clamp(speed/10);
      const undulation=rough*(.018*Math.sin(this.x*.91+this.z*.23)+.021*Math.cos(this.z*1.78-this.x*.55));
      const w=c.spring;
      const pitch=c.pitchGain*this._ax/G+undulation*.34;
      const rollAngle=-c.rollGain*this._ay/G+undulation*.51;
      const heave=-aero/(m*w*w)+undulation;
      this._dp+=dt*(w*w*(pitch-this.pitch)-1.48*w*this._dp);
      this._dr+=dt*(w*w*(rollAngle-this.roll)-1.35*w*this._dr);
      this._dh+=dt*(w*w*(heave-this.heave)-1.14*w*this._dh);
      this.pitch+=dt*this._dp; this.roll+=dt*this._dr; this.heave+=dt*this._dh;
    }
  }
  globalThis.DrivePhysics=DrivePhysics;
})();
