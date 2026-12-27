// Procedural vehicle and environmental Foley, without samples or network access.
(() => {
  'use strict';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const TAU=2*Math.PI;
  let seed=314129;
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }

  // Reference speed 3000 rpm. Each 720-degree crank cycle contains six firings.
  // Small cylinder-specific variations, reflections and cycle jitter keep the
  // exhaust from sounding like a single oscillator. Wrap tails across the seam.
  function pulseTrain(ctx,model,intake) {
    const cycles=32, stride=Math.round(ctx.sampleRate/25), period=stride/6;
    const buf=ctx.createBuffer(1,cycles*stride,ctx.sampleRate);
    const data=buf.getChannelData(0), count=data.length;
    const balance=model?[1,.89,.955,1.04,.875,.90]:[1,.74,.96,.81,1.05,.78];
    const waveform=new Float32Array(Math.ceil(period*2.5));
    const reflection=Math.round(period*(model?.38:.28));
    for(let k=0;k<waveform.length;k++) {
      const t=k/period;
      const rise=1-Math.exp(-t*(model?33:51));
      const body=intake?
        Math.exp(-t*4.8)*Math.sin(TAU*(4.7-.54*t)*t)+.3*Math.exp(-t*3)*Math.sin(TAU*7.9*t):
        Math.exp(-t*5.8)-.465*Math.exp(-t*2.13)+
        .23*Math.sin(TAU*(model?1.54:1.78)*t)*Math.exp(-t*3.36);
      waveform[k]=rise*body;
    }
    for(let i=0;i<6*cycles;i++) {
      const bank=i%2===0?-1:1;
      const offset=.22+bank*(model?.011:.037)+(random()-.5)*.026;
      const pos=Math.round(period*(i+offset));
      const strength=balance[i%6]*(.91+.18*random());
      for(let k=0;k<waveform.length;k++) {
        const pressure=strength*waveform[k];
        data[(pos+k)%count]+=pressure;
        data[(pos+k+reflection)%count]-=pressure*(model?.21:.34);
      }
    }
    let mean=0,peak=.01;
    for(let i=0;i<count;i++) mean+=data[i]/count;
    for(let i=0;i<count;i++) {
      data[i]=Math.tanh((data[i]-mean)*(intake?1.55:2.63));
      peak=Math.max(peak,Math.abs(data[i]));
    }
    for(let i=0;i<count;i++) data[i]/=peak;
    return buf;
  }

  function noiseBed(ctx,rain=false) {
    const length=Math.round(ctx.sampleRate*3.7);
    const b=ctx.createBuffer(2,length,ctx.sampleRate);
    const drops=[];
    if(rain) for(let j=0;j<23;j++) {
      const f=780+random()*3460, decay=105+random()*250;
      const wave=new Float32Array(Math.round(ctx.sampleRate*.035));
      for(let k=0;k<wave.length;k++) {
        const t=k/ctx.sampleRate;
        wave[k]=Math.exp(-t*decay)*(.58*Math.sin(TAU*f*t)+.95*(random()-.5));
      }
      drops.push(wave);
    }
    for(let ch=0;ch<2;ch++) {
      const d=b.getChannelData(ch);
      for(let i=0;i<length;i++) d[i]=(random()*2-1)*(rain?.28:1);
      if(rain) {
        // Close droplets against the car roof, with a continuous diffuse bed.
        for(let j=0;j<365;j++) {
          const start=Math.floor(random()*length), intensity=.15+.78*random();
          const wave=drops[Math.floor(random()*drops.length)];
          for(let k=0;k<wave.length;k++) d[(start+k)%length]+=intensity*wave[k];
        }
      }
    }
    return b;
  }

  class DriveAudio {
    constructor() {
      this.ctx=null;
      this.active=false;
      this.disabled=false;
      this.lastGear=0;
      this.lastGas=0;
      this.lastHit=-2;
      this.lastModel=-1;
      this.boost=0;
    }
    unlock() {
      if(this.disabled) return;
      try {
        if(!this.ctx) {
          const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
          if(!Context) {this.disabled=true; return;}
          this.ctx=new Context({latencyHint:'interactive'});
          this.build();
        }
        if(this.ctx.state!=='running') this.ctx.resume().catch(()=>{});
      } catch(error) {
        this.disabled=true;
        if(this.ctx) this.ctx.close().catch(()=>{});
        this.ctx=null;
        console.warn('Audio unavailable',error);
      }
    }
    build() {
      const c=this.ctx;
      const dynamics=c.createDynamicsCompressor();
      dynamics.threshold.value=-12;
      dynamics.knee.value=8;
      dynamics.ratio.value=5;
      dynamics.attack.value=.004;
      dynamics.release.value=.18;
      this.mix=c.createGain();
      this.master=c.createGain();
      this.master.gain.value=0;
      this.mix.connect(dynamics);
      dynamics.connect(this.master);
      this.master.connect(c.destination);
      this.noise=noiseBed(c);
      const voice=(buffer,type='lowpass',frequency=1800,q=.707,rate=1)=>{
        const src=buffer?c.createBufferSource():c.createOscillator();
        if(buffer) {
          src.buffer=buffer;
          src.loop=true;
          src.playbackRate.value=rate;
        } else {
          src.type='sine';
          src.frequency.value=360;
        }
        const filter=c.createBiquadFilter(), volume=c.createGain();
        filter.type=type;
        filter.frequency.value=frequency;
        filter.Q.value=q;
        volume.gain.value=0;
        src.connect(filter); filter.connect(volume); volume.connect(this.mix);
        src.start();
        return {pitch:buffer?src.playbackRate:src.frequency,tone:filter.frequency,vol:volume.gain};
      };
      this.engines=[0,1].map(model=>({
        exhaust:voice(pulseTrain(c,model,false),'lowpass',980),
        induction:voice(pulseTrain(c,model,true),'bandpass',1650,.73)
      }));
      this.intake=voice(this.noise,'bandpass',1120,.74,1.23);
      this.transmission=voice(null,'highpass',220);
      this.turbo=voice(null,'highpass',510);
      this.wind=voice(this.noise,'lowpass',480,.37,.83);
      this.road=voice(this.noise,'bandpass',470,.65,.736);
      this.gravel=voice(this.noise,'lowpass',190,.7,.483);
      this.rain=voice(noiseBed(c,true),'highpass',380);
      this.scrub=voice(this.noise,'bandpass',970,2.3,1.125);
      this.squeal=voice(null,'highpass',380);
    }
    // Short pressure releases, transmission knocks and impacts. All sources
    // end themselves and release the graph following the amplitude envelope.
    transient(level,frequency,length,tone=false) {
      const c=this.ctx,t=c.currentTime;
      const source=tone?c.createOscillator():c.createBufferSource();
      const gain=c.createGain();
      if(tone) {
        source.frequency.setValueAtTime(frequency,t);
        source.frequency.exponentialRampToValueAtTime(frequency*.39,t+length);
        source.connect(gain);
      } else {
        const f=c.createBiquadFilter();
        f.type='bandpass'; f.frequency.value=frequency; f.Q.value=.53;
        source.buffer=this.noise;
        source.playbackRate.value=.8+random()*.4;
        source.connect(f); f.connect(gain);
      }
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.linearRampToValueAtTime(level,t+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,t+length);
      gain.connect(this.mix);
      if(tone) source.start(t);
      else source.start(t,random()*2);
      source.stop(t+length+.01);
    }
    hit(impactSpeed=0) {
      if(!this.ctx||!this.active||this.ctx.currentTime-this.lastHit<.135) return;
      const strength=clamp(Math.abs(impactSpeed)/16);
      if(strength<.037) return;
      this.lastHit=this.ctx.currentTime;
      this.transient(.45*strength,128,.24+strength*.17,true);
      this.transient(1.25*strength,485,.16+strength*.34);
      this.transient(.44*strength,2280,.12+strength*.14);
    }
    update(dt,carIndex,physics,env={}) {
      if(!this.ctx) return;
      const t=this.ctx.currentTime;
      const set=(param,value,tau=.037)=>param.setTargetAtTime(value,t,tau);
      const active=!!env.active&&!!physics;
      if(active!==this.active) {
        this.active=active;
        set(this.master.gain,active?.47:0,active?.085:.023);
        this.lastGear=0;
        this.lastGas=0;
      }
      if(!active) return;
      const model=carIndex===1?1:0;
      const v=Math.abs(physics.speed||0), gas=clamp(physics.throttle||0);
      const gear=physics.gear||1,rpm=physics.rpm||(model?790:940);
      const high=clamp(rpm/(model?7200:9000));
      const off=clamp(env.offroad||0), snow=clamp(env.snow||0), rain=clamp(env.rain||0);
      const speed=clamp(v/54), drift=clamp(physics.slip||0);
      if(this.lastModel!==model) {
        const old=this.engines[1-model];
        set(old.exhaust.vol,0); set(old.induction.vol,0);
        this.lastModel=model; this.lastGear=0; this.lastGas=0; this.boost=0;
      }
      if(this.lastGear>0&&gear>0&&gear!==this.lastGear&&v>4) {
        this.transient(.026+.059*gas,120,.14,true);
        this.transient(.11+.22*gas,model?620:990,.123);
        if(model&&gas>.5) this.transient(.13,2350,.26);
      }
      if(this.lastGas>.54&&gas<.54&&high>.48) {
        if(model) this.transient(.19*high,2250,.42);
        else {
          this.transient(.34*high,570,.185);
          this.transient(.09*high,142,.134,true);
        }
      }
      this.lastGear=gear; this.lastGas=gas;
      const base=rpm/3000*(1+(1-high)*.006*Math.sin(t*23.1));
      const load=gas*(physics._shift>0?.30:1);
      const engine=this.engines[model];
      set(engine.exhaust.pitch,base,.026);
      set(engine.induction.pitch,base,.026);
      set(engine.exhaust.tone,(model?394:536)+(model?860:1350)*high+820*load);
      set(engine.exhaust.vol,.14+.103*high+.182*load,.029);
      set(engine.induction.tone,(model?790:1170)+high*1280);
      set(engine.induction.vol,(model?.059:.135)*(.13+high)*(.12+load));
      set(this.intake.tone,630+high*1260);
      set(this.intake.vol,(.024+load*.103)*high);
      set(this.transmission.pitch,rpm*(model?.1463:.1787),.02);
      set(this.transmission.vol,(gear<0?.012:.003)*high*(.49+load));
      this.boost+=(gas*high-this.boost)*(1-Math.exp(-Math.max(0,dt)/.27));
      set(this.turbo.pitch,680+this.boost*1560);
      set(this.turbo.vol,model?.010*this.boost:0);
      set(this.wind.tone,240+speed*660);
      set(this.wind.vol,.016+.241*speed*speed+.083*clamp(env.wind||0)+.044*snow);
      set(this.road.tone,330+speed*490+rain*490);
      set(this.road.vol,Math.sqrt(speed)*(.155+rain*.109)*(1-.54*snow));
      set(this.gravel.tone,138+speed*193);
      set(this.gravel.vol,off*clamp(v/11)*(.32+.119*Math.sin(t*34.1)*Math.sin(t*12.8)));
      set(this.rain.vol,.254*rain);
      const squeal=drift*(1-.83*off)*(1-.63*snow)*(1-.42*rain);
      const f=615+275*drift+85*speed+47*Math.sin(t*27)+31*Math.sin(t*66);
      set(this.scrub.tone,f*1.26);
      set(this.scrub.vol,.388*squeal+.161*off*drift);
      set(this.squeal.pitch,f,.019);
      set(this.squeal.vol,.031*squeal*squeal*(.68+.25*Math.sin(t*38)));
    }
  }
  globalThis.DriveAudio=DriveAudio;
})();
