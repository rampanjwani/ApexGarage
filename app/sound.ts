import { departureRoll, duration, launchRoll } from './drive'
import { services } from './services'
import { frame, servicesEnd, type Tour } from './tour'

const clips=[
  'approach','departure','click','rev','door','door-shut','hood','hood-shut',
  'brakes','wrench','pour','switch','current','ratchet','hatch','hatch-shut','wipers',
] as const
type Clip=typeof clips[number]
type Panel='hood'|'door'|'hatch'
type Shot=ReturnType<NonNullable<Tour['snapshot']>>

// All sounds are recorded excerpts. See public/sounds/credits.txt.
export function garageSound(ctx:AudioContext,initialTime:number){
  const output=ctx.createGain()
  output.gain.value=.52
  output.connect(ctx.destination)
  const controller=new AbortController()
  const buffers=new Map<Clip,AudioBuffer>()
  const detailGain=ctx.createGain()
  detailGain.connect(output)
  type Voice={name:Clip,source:AudioBufferSourceNode,release:GainNode,start:number,end:number}
  let voices:Voice[]=[]
  let quietAt=0
  let loaded=false

  // Reserve a single timeline for the one-shots. A redirect drops any pending
  // cues and waits for the audible clip to reach zero before starting another.
  function releaseVoices(fade=.11,keepHood=false){
    const now=ctx.currentTime
    for(const voice of voices){
      if(voice.end<=now)continue
      const keep=keepHood&&voice.name==='hood'
      if(voice.start>=now&&!keep){
        voice.source.stop(now)
        continue
      }
      const start=keep?Math.max(now,voice.start+.22):now
      const end=Math.min(voice.end,start+fade)
      // Use a separate gain so interrupting an attack never jumps to full level.
      voice.release.gain.setValueAtTime(1,start).linearRampToValueAtTime(0,end)
      voice.source.stop(end)
      quietAt=Math.max(quietAt,end)
    }
    voices=[]
  }
  function schedule(name:Clip,level:number,start:number,bus:GainNode){
    const buffer=buffers.get(name)
    if(!buffer||document.hidden||controller.signal.aborted)return
    const source=ctx.createBufferSource()
    const gain=ctx.createGain()
    const release=ctx.createGain()
    source.buffer=buffer
    const end=start+buffer.duration
    const attack=Math.min(name==='click' ? .006 : .045,buffer.duration*.18)
    const tail=Math.min(.16,buffer.duration*.28)
    gain.gain.setValueAtTime(0,start).linearRampToValueAtTime(level,start+attack)
      .setValueAtTime(level,end-tail).linearRampToValueAtTime(0,end)
    source.connect(gain).connect(release).connect(bus)
    source.start(start)
    voices.push({name,source,release,start,end})
    return end
  }
  function play(name:Clip,level:number,bus=output){
    stopDrive(.075)
    releaseVoices(name==='click' ? .055 : .11,name==='rev'||name==='pour'||name==='ratchet')
    const end=schedule(name,level,Math.max(ctx.currentTime,quietAt),bus)
    if(name==='switch'&&end)schedule('current',.48,end,bus)
  }
  function click(){play('click',.45)}

  type Pass='approach'|'departure'
  type Motor={clip:Pass,source:AudioBufferSourceNode,volume:AudioParam,position:number,last:number}
  let motor:Motor|undefined
  let previous=initialTime,lastMotion=ctx.currentTime
  function stopDrive(fade:number){
    if(!motor)return
    const now=ctx.currentTime
    const {source,volume}=motor
    volume.cancelScheduledValues(now)
    volume.setTargetAtTime(0,now,fade/5)
    source.stop(now+fade)
    quietAt=Math.max(quietAt,now+fade)
    motor=undefined
  }
  function wheelAngle(time:number){
    return time<0?launchRoll((time+1)*duration):departureRoll(time-servicesEnd)
  }
  let angle=wheelAngle(initialTime)

  function startPass(clip:Pass,offset:number,rate:number){
    const source=ctx.createBufferSource()
    source.buffer=buffers.get(clip)!
    source.playbackRate.value=rate
    const gain=ctx.createGain()
    gain.gain.value=0
    source.connect(gain).connect(output)
    const start=Math.max(ctx.currentTime,quietAt)
    source.start(start,offset)
    source.onended=()=>{if(motor?.source===source)motor=undefined}
    return {clip,source,position:offset,last:start,volume:gain.gain}
  }

  function drive(time:number){
    const t=ctx.currentTime,dt=t-lastMotion
    if(dt<.008)return
    const next=wheelAngle(time)
    const turns=Math.abs(next-angle)/360
    angle=next
    lastMotion=t
    if(turns<.0001||turns>1.5||time>=0&&time<=servicesEnd)return
    const clip=time<0?'approach':'departure'
    const leaving=clip==='departure'
    // Keep the pass-by peak near the camera and leave room after the
    // gear change for the real exhaust tail to carry past the screen edge.
    const phase=leaving?Math.sqrt(Math.abs(angle)/720):1+time
    const offset=phase*(leaving?1.12:1.59)
    const load=Math.tanh(turns/dt/6)
    const rate=(leaving ? .92 : .85)+.45*load
    if(motor){
      motor.position+=Math.max(0,t-motor.last)*motor.source.playbackRate.value
      motor.last=Math.max(motor.last,t)
      // Re-anchor on a scroll reversal or pause, not on every animation frame.
      if(motor.clip!==clip||motor.position-offset>.48||dt>.32)stopDrive(.035)
    }
    if(!motor){
      releaseVoices(.06)
      motor=startPass(clip,offset,rate)
    }
    const {source,volume}=motor
    const start=Math.max(t,quietAt)
    const correction=Math.max(-.16,Math.min(.16,offset-motor.position))
    source.playbackRate.setTargetAtTime(rate+correction,start,.075)
    volume.cancelScheduledValues(start)
    const proximity=leaving?1-.32*phase**2:.5+.5*Math.sin(Math.PI*phase)
    volume.setTargetAtTime((.72+.53*load)*proximity,start,.036)
    const tail=leaving&&phase>.8
    volume.setTargetAtTime(0,start+(tail ? .42 : .08),tail ? .22 : .095)
  }

  const opened=new Set<Panel>()
  const effects:Record<string,Clip>={
    Engine:'rev',Brakes:'brakes',Tires:'wrench','Oil change':'pour',
    Electrical:'switch',Maintenance:'ratchet',Safety:'wipers',
  }
  let sounding=-1
  function update(time:number,shot?:Shot,visibility=1){
    previous=time
    if(!loaded||document.hidden||ctx.state!=='running')return
    drive(time)
    const {index,detail}=frame(time)
    const service=services[index]
    const inTour=time>=0&&time<=servicesEnd
    const focused=inTour&&visibility>.25
    const electrical=service.action==='lights'
    const focus=shot?.focus??Number(detail||electrical)
    // The headlight shot also has a wide view. Keep its switch audible there.
    const proximity=electrical?1:Math.max(0,Math.min(1,(focus-.22)/.65))
    const level=proximity*proximity*(3-2*proximity)*visibility
    detailGain.gain.setTargetAtTime(inTour?level:0,ctx.currentTime,.04)
    const engaged=electrical?time-index>=.12&&time-index<.87:focus>.58
    const released=electrical?!engaged:focus<.32
    if(sounding!==-1&&(!focused||sounding!==index||released)){
      releaseVoices(.14)
      sounding=-1
    }
    // Hysteresis keeps small scroll corrections from repeating latch sounds.
    for(const panel of ['hood','door','hatch'] as const){
      const amount=shot?.[panel]??(focused&&detail&&service.action===panel?100:0)
      if(amount>12&&!opened.has(panel)){
        opened.add(panel)
        play(panel,.83)
      }else if(amount<5&&opened.delete(panel)){
        play(`${panel}-shut`,.68)
      }
    }
    if(focused&&engaged&&sounding===-1){
      sounding=index
      const effect=effects[service.label]
      if(effect)play(effect,.85,detailGain)
    }
  }

  const ready=Promise.all(clips.map(async name=>{
    const response=await fetch('/sounds/'+name+'.mp3',{signal:controller.signal})
    if(!response.ok)throw new Error('Sound unavailable: '+name)
    buffers.set(name,await ctx.decodeAudioData(await response.arrayBuffer()))
  })).then(()=>{
    if(controller.signal.aborted)return
    loaded=true
    angle=wheelAngle(previous)
    lastMotion=ctx.currentTime
    if(previous<0)play('rev',.62)
    else click()
  })
  function close(){
    controller.abort()
    output.gain.setTargetAtTime(0,ctx.currentTime,.006)
    window.setTimeout(()=>void ctx.close(),40)
  }
  return {ready,update,click,close}
}
