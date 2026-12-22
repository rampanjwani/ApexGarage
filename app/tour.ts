import { services } from './services'

export const driveStart=-1
export const focusAt=.63
export const servicesEnd=services.length-1+.73
// Allow a separate scroll beat for the contact details after the car clears the screen.
const finishDuration=1.84
export const end=servicesEnd+finishDuration
export function closing(time:number,reduced:boolean){
  const t=Math.max(0,Math.min(finishDuration,time-servicesEnd))
  return reduced?(t>=.35?finishDuration:0):t
}

// Keep the wheel and the ink on the same path. The ink outlasts the car.
export function departure(exit:number){
  const ramp=(start:number,stop:number)=>Math.max(0,Math.min(1,(exit-start)/(stop-start)))
  const smooth=(x:number)=>x*x*(3-2*x)
  const travel=ramp(.72,1.12)**2
  const trail=smooth(ramp(.57,.86))*(1-smooth(ramp(1,1.32)))
  // Bring red behind the body first, then track its acceleration to the left.
  const sweep=smooth(ramp(.29,.59))
  return {travel,trail,sweep}
}
type Shot=ReturnType<typeof pose> & {wipers:number}
export type Tour={
  time:number,render?:()=>void,snapshot?:()=>Shot,
  move?:{start?:Shot,progress:number,target:number,displayTime:number},right?:number,visibility?:number
}

// Blend actual camera and rig states, including a partly opened door or hood
// when a second click redirects a move. Keep the orbit clear of the body.
export function serviceShot(start:Shot,target:Shot,progress:number){
  const t=.5-.5*Math.cos(Math.PI*progress)
  const arc=Math.sin(Math.PI*t)**2
  const mix=(key:keyof Shot,wide?:number)=>{
    const value=start[key]+(target[key]-start[key])*t
    return wide===undefined?value:value+(wide-value)*arc
  }
  return {
    angle:mix('angle'),tilt:mix('tilt',17),width:mix('width',6.15),
    distance:mix('distance',8.6),x:mix('x',0),y:mix('y',0),z:mix('z',0),focus:mix('focus',0),
    hood:mix('hood',0),door:mix('door',0),hatch:mix('hatch',0),lights:mix('lights',0),
    steer:mix('steer',0),cutaway:mix('cutaway',0),wipers:mix('wipers',0),
  }
}

// Center the side exchange on the service handoff, during the wide shot.
const handoff=.945
// Leave a hidden interval around the text swap. All navigation targets land on the hold.
export function cardProgress(time:number,index:number,reduced:boolean){
  if(reduced)return Number(time>=-.15 && closing(time,true)===0)
  const phase=time-index
  const enter=index===0?(time+.22)/.22:(phase+1-handoff-.015)/.20
  const leave=index===services.length-1?(servicesEnd+.23-time)/.23:(handoff-.015-phase)/.23
  return Math.max(0,Math.min(1,enter,leave))
}
export function composition(time:number,reduced:boolean){
  const boundary=Math.round(time+1-handoff)
  const side=(i:number)=>Number(services[i].placement==='right')
  if(reduced||boundary<1||boundary>=services.length)
    return {right:side(frame(time).index),cross:0}
  // Start the lateral move after the pullback begins and finish during the push in.
  const progress=Math.min(1,Math.max(0,.5+(time-boundary)/.60))
  const mix=.5-.5*Math.cos(Math.PI*progress)
  return {
    right:side(boundary-1)*(1-mix)+side(boundary)*mix,
    cross:Math.sin(Math.PI*progress)**2
  }
}

// Two equal-length orbit segments share a velocity at the wide shot.
// The harmonic mean keeps a short turn from overshooting a longer one.
export function orbitEase(start:number,wide:number,finish:number){
  const a=wide-start,b=finish-wide
  const velocity=a*b>0?2*a*b/(a+b):0
  const arrive=a?velocity/a:0
  const depart=b?velocity/b:0
  return {
    out:(t:number)=>t*t*(3-2*t+arrive*(t-1)),
    in:(t:number)=>t*t*(3-2*t)+depart*t*(1-t)*(1-t),
  }
}

export function frame(time:number){
  const index=Math.min(services.length-1,Math.max(0,Math.floor(time+1-handoff)))
  const phase=time-index
  return {index,detail:phase>=.35&&phase<.88&&time<=servicesEnd}
}

export function pose(index:number,close:boolean){
  const s=services[index]
  const [angle,tilt,width,x,y,z,distance=7.9]=close?s.close:s.view
  const active=(action:string)=>close&&s.action===action
  return {angle,tilt,width,x,y,z,distance,focus:Number(close),
    hood:active('hood')?100:0,door:active('door')?82:0,hatch:active('hatch')?90:0,
    lights:s.action==='lights'?(close?82:48):0,steer:s.action==='steer'?(close?88:40):0,
    cutaway:active('brakes')?1:0}
}
