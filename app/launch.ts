import { MathUtils, PerspectiveCamera, Vector3 } from 'three'

import { approach, duration, launchRoll } from './drive'
export { duration } from './drive'
const { smoothstep, lerp } = MathUtils

// One clock drives the dolly, camera roll, tires, ink and shader. The
// camera starts at the exact projection used by tools/bel-air-profile.mjs.
export function launchPose(t:number, view:number[], screenScale:number) {
  const u=Math.min(1,t/approach)
  const turn=smoothstep(u,0,.89)
  const blend=smoothstep(t,approach,duration)
  const distance=4.54+13.36*(1-u)**2*(1+.9*u)
  const width=distance*16/17.9*(1+.21*smoothstep(u,.6,1))
  const roll=launchRoll(t)
  const speed=(.64+.36*u)*(1-blend)
  // Wind up on the approach and damp out just after the closest pass.
  const rush=smoothstep(u,.42,.94)*(1-smoothstep(t,approach,approach+.69))
  return {
    angle:lerp(89-65*turn,view[0],blend),
    tilt:lerp(2+3*turn,view[1],blend),
    width:lerp(width,view[2],blend),
    distance:lerp(distance,view[6]??7.9,blend),
    // Counter the lateral shift of the near bumper as perspective increases.
    offset:lerp(.0025+.112*smoothstep(u,.26,1),Math.sin(view[0]*Math.PI/90)*.072,blend),
    bank:.14*turn*(1-blend),
    travel:(.06-.084*smoothstep(u,0,.82))*(1-blend),
    zoom:lerp(screenScale*(1+.035*turn),1,blend),
    blend,roll,speed,rush
  }
}

// The road marks travel towards the lens in world space. The streaks in
// the air flow the other way, from the rear tire towards the vanishing point.
export function speedLines(canvas:HTMLCanvasElement){
  const context=canvas.getContext('2d')
  if(!context)return
  const c=context
  const w=canvas.clientWidth,h=canvas.clientHeight
  const viewW=canvas.parentElement!.clientWidth
  const viewH=canvas.parentElement!.clientHeight
  const dpr=Math.min(devicePixelRatio,1.5)
  canvas.width=w*dpr
  canvas.height=h*dpr
  c.scale(dpr,dpr)
  const a=new Vector3(),b=new Vector3(),rear=new Vector3()
  const lines=Array.from({length:72},(_,i)=>({
    x:(i%2?-1:1)*(1.08+((i*29)%43)*.083),
    shift:(i*13.735)%24,
    length:.84+(i%8)*.43,
    weight:.75+(i%5)*.55
  }))

  function project(cam:PerspectiveCamera,point:Vector3,x:number,y:number,z:number){
    point.set(x,y,z).project(cam)
    point.x=(w+point.x*viewW)*.5
    point.y=(h-point.y*viewH)*.5
  }
  function slash(x:number,y:number,x2:number,y2:number,thickness:number){
    const dx=x2-x,dy=y2-y
    const k=thickness/Math.max(1,Math.hypot(dx,dy))
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x2,y2)
    c.lineTo(x+.71*dx-dy*k,y+.71*dy+dx*k)
    c.fill()
  }
  // Paired strokes fan from the car toward the edges of the visible screen.
  // Stagger their distances so they never read as a pulsing ring.
  const rays=Array.from({length:42},(_,i)=>{
    const angle=i*2.39996
    const x=Math.cos(angle),y=Math.sin(angle)
    const edge=.5/Math.max(Math.abs(x),Math.abs(y))
    return {x:x*edge,y:y*edge,start:(i*.41421)%1,length:.21+i%6*.047,
      weight:i%5===0?3.2:1+i%3*.55,red:i%3!==0}
  })
  return (cam:PerspectiveCamera,travel:number,strength:number,rush:number,zoom:number,dx:number,dy:number)=>{
    c.clearRect(0,0,w,h)
    if(strength<=0)return
    c.fillStyle='#c20316'
    for(const line of lines){
      const z=(travel+line.shift)%24-18
      // Cull at the near plane before projecting long streaks.
      if(line.x*cam.position.x+z*cam.position.z>cam.position.lengthSq()*.87)continue
      project(cam,a,line.x,-.855,z-line.length)
      project(cam,b,line.x,-.855,z)
      const depth=Math.min(1,Math.abs(b.y-a.y)/45)
      c.globalAlpha=strength*(.22+.64*depth)
      slash(a.x,a.y,b.x,b.y,line.weight*(.3+depth))
    }
    project(cam,rear,.92,-.63,-1.66)
    const reach=viewW*.85
    for(let i=0;i<36;i++){
      const phase=(travel*.105+i*.618)%1
      const length=(.05+.012*(i%9))*viewW
      const x=rear.x+reach*phase
      const y=rear.y-((i*13)%37)/37*viewH*.47-(x-rear.x)*.31
      c.globalAlpha=strength*(1-phase)*(.28+.22*(i%4))
      slash(x,y,x+length,y-length*(.18+.027*(i%6)),.7+(i%5)*.48)
    }
    if(!rush)return
    const width=window.innerWidth/zoom,height=window.innerHeight/zoom
    const scale=Math.min(1.25,width/920)
    c.save()
    c.translate(w/2-dx/zoom,h/2-dy/zoom)
    for(const ray of rays){
      const f=(travel*.125+ray.start)%1
      const near=.49+.64*f*f
      const far=near+ray.length*(.45+f)
      const x=ray.x*width,y=ray.y*height
      c.fillStyle=ray.red?'#cc071a':'#161616'
      c.globalAlpha=rush*Math.sin(f*Math.PI)*(ray.red?.76:.43)
      slash(x*near,y*near,x*far,y*far,ray.weight*scale)
      if(ray.weight>3){
        const gap=7*scale
        slash(x*(near+.1)-ray.y*gap,y*(near+.1)+ray.x*gap,
          x*far-ray.y*gap,y*far+ray.x*gap,scale)
      }
    }
    c.restore()
  }
}
