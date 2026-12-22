'use client'

import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { memo, Suspense, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import assets from './bel-air-assets.json'
import { frameBudget, maxRatio, type Tier } from './quality'
import { BackSide, TextureLoader, type Texture, Group, MathUtils, Mesh, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three'
import { gsap } from 'gsap'
import { createBelAir, ground } from './belAir'
import { createLens } from './xrayLens'
import { createPartPicker, inkClock } from './belAirInk'
import { duration, launchPose, speedLines } from './launch'
import { departureRoll } from './drive'
import WheelBlur from './WheelBlur'
import { closing, composition, departure, end, orbitEase, pose, serviceShot, servicesEnd, driveStart, type Tour } from './tour'
import { services, type Service } from './services'

type Props = {tier:Tier,onFailure:()=>void,service:Service, detail:boolean, ready:()=>void, reduced:boolean,
  tour:Tour, intro:boolean}

function RenderQuality({tier,onFailure,setDpr}:Pick<Props,'tier'|'onFailure'>&{setDpr:(value:number)=>void}){
  const {size,gl,invalidate}=useThree()
  const ceiling=maxRatio(tier,window.devicePixelRatio,size.width*size.height)
  const measure=useMemo(frameBudget,[ceiling])
  const restore=useRef<number>(0)
  useLayoutEffect(()=>{
    setDpr(ceiling)
    const canvas=gl.domElement
    const resume=()=>{if(!document.hidden)invalidate()}
    canvas.addEventListener('webglcontextlost',onFailure)
    document.addEventListener('visibilitychange',resume)
    return ()=>{
      clearTimeout(restore.current)
      canvas.removeEventListener('webglcontextlost',onFailure)
      document.removeEventListener('visibilitychange',resume)
    }
  },[gl,setDpr,ceiling,invalidate,onFailure])
  useFrame(({viewport},delta)=>{
    if(document.hidden)return
    const next=measure(delta*1000,viewport.dpr,ceiling)
    if(next!==viewport.dpr)setDpr(next)
    if(restore.current)clearTimeout(restore.current)
    restore.current=next<ceiling?window.setTimeout(()=>setDpr(ceiling),350):0
  })
  return null
}

function Model({tier,service,detail,ready,reduced,marker,caption,tour,intro}:Props & {caption:RefObject<HTMLSpanElement|null>,marker:RefObject<HTMLDivElement|null>}){
  const {scene}=useLoader(GLTFLoader,assets.files[tier],loader=>loader.setMeshoptDecoder(MeshoptDecoder))
  const camera=useThree(s=>s.camera)
  const size=useThree(s=>s.size)
  const invalidate=useThree(s=>s.invalidate)
  const gl=useThree(s=>s.gl)
  const {rig,ink}=useMemo(()=>{
    performance.mark('bel-air-decoded')
    // GLTFLoader can resolve a scene with null maps when an external pack
    // fails. Let the page show the illustration instead of unpainted meshes.
    scene.traverse(object=>{
      if(!(object instanceof Mesh))return
      const material=object.material as MeshStandardMaterial
      if((material.name==='GlassHead'&&!material.normalMap)||(material.name==='TiresBlack'&&!material.map)){
        throw new Error('Incomplete Bel Air textures')
      }
    })
    const rig=createBelAir(scene,invalidate)
    const filtering=Math.min(tier==='light'?4:8,gl.capabilities.getMaxAnisotropy())
    for(const group of rig.parts.values()){
      const m=(group.children[0] as Mesh).material as MeshStandardMaterial
      for(const map of [m.map,m.normalMap,m.roughnessMap,m.metalnessMap,m.aoMap]){
        if(map&&filtering>map.anisotropy){
          map.anisotropy=filtering
          map.needsUpdate=true
        }
      }
    }
    const ink=inkClock(rig)
    performance.mark('bel-air-rig-ready')
    return {rig,ink}
  },[scene,invalidate,gl,tier])
  const shadow=useRef<Group>(null)
  const shot=useRef({angle:51,tilt:12,width:5.96,x:0,y:0,z:0,hood:0,door:0,hatch:0,lights:0,steer:0,roll:0,wipers:0,cutaway:0,
    focus:0,bank:0,travel:0,zoom:1,blend:1,distance:7.9,offset:0,speed:0,rush:0})
  // The brake cutaway affects only the cloned front wheel materials.
  const wheel=useMemo(()=>[...rig.parts.values()].filter(g=>/^FL(Tires|Wheels)$/.test(g.userData.part)).map(group=>{
    const mesh=group.children[0] as Mesh
    const material=mesh.material as MeshStandardMaterial
    const {transparent,opacity,depthWrite}=material
    return (fade:number)=>{
      mesh.visible=fade<1
      material.transparent=fade>0||ink.xray.value>0||transparent
      material.opacity=opacity*(1-fade)
      material.depthWrite=fade===0&&ink.xray.value===0&&depthWrite
    }
  }),[rig,ink])
  const lens=useMemo(createLens,[])
  const checkHover=useRef<null|(()=>void)>(null)
  useLayoutEffect(()=>()=>lens.dispose(),[lens])
  useFrame(({gl,scene,camera})=>{
    if(intro)return
    lens.render(gl,scene,camera,enabled=>{
      ink.xray.value=Number(enabled)
      ink.updateShell()
      for(const fade of wheel)fade(shot.current.cutaway)
    },shadow.current)
  },intro?0:1)
  useLayoutEffect(()=>{
    if(intro)return
    const ray=new Raycaster(),point=new Vector2()
    const pick=createPartPicker(rig)
    const tag=caption.current!
    const card=gl.domElement.closest('.show')?.querySelector('article')
    const names=Array.from(tag.querySelectorAll('b'))
    let width=0,height=0,current=0,selected=-1
    const fade=(uniform:{value:number},value:number)=>{
      gsap.to(uniform,{value,duration:reduced?0:.2,ease:'sine.inOut',overwrite:true,onUpdate:()=>invalidate()})
    }
    const select=(id:number,label:string)=>{
      if(id===selected)return
      if(selected!==-1)fade(ink.highlights.get(selected)!,0)
      selected=id
      fade(ink.highlights.get(id)!,1)
      const old=names[current]
      if(active&&old.textContent===label)return
      current=1-current
      const next=names[current]
      next.textContent=label
      tag.hidden=false
      width=next.offsetWidth
      height=next.offsetHeight
      const duration=reduced?0:.18
      gsap.to(old,{opacity:0,y:reduced?0:-6,duration:duration*.65,overwrite:true})
      gsap.fromTo(next,{opacity:0,y:reduced?0:6},{opacity:1,y:0,duration,overwrite:true,ease:'power2.out'})
      gsap.to(tag,{width,height,duration:active?duration:0,overwrite:'auto',ease:'power2.out'})
    }
    let pointer:PointerEvent|null=null, pending=0, active=false
    let candidate=-1,since=0
    let targetX=0,targetY=0
    const update=()=>invalidate()
    const toggle=(hover:boolean)=>{
      if(active===hover)return
      active=hover
      fade(ink.focus,Number(hover))
      if(!hover){
        candidate=-1
        fade(ink.highlights.get(selected)!,0)
        selected=-1
      }
      gsap.to(tag,{opacity:Number(hover),duration:reduced?0:.16,overwrite:'auto',
        onComplete:()=>{tag.hidden=!active}})
      gsap.to(lens,{value:Number(hover),duration:reduced?0:.22,
        ease:'power2.out',overwrite:'auto',onUpdate:update})
    }
    const check=()=>{
      pending=0
      if(!pointer||document.hidden)return
      if(tour.time>servicesEnd)return toggle(false)
      const {clientX:x,clientY:y}=pointer
      const rect=gl.domElement.getBoundingClientRect()
      const over=document.elementFromPoint(x,y)
      if(!over?.closest('.show')||over.closest('article,button,a,dialog')||
        x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return toggle(false)
      point.set(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height)
      camera.updateMatrixWorld()
      rig.scene.updateMatrixWorld()
      ray.setFromCamera(point,camera)
      const part=pick(ray)
      if(!part)return toggle(false)
      // Ignore very brief crossings over small fasteners and mesh seams.
      if(candidate!==part.id){
        candidate=part.id
        since=performance.now()
      }
      if(active&&!reduced&&selected!==part.id&&performance.now()-since<42){
        pending=requestAnimationFrame(check)
      }else select(part.id,part.label)
      const panel=card?.getBoundingClientRect()
      const right=x+22+width
      const overlaps=panel&&y>=panel.top-20&&y<=panel.bottom+20&&right>=panel.left&&x<panel.left
      const left=right>window.innerWidth-12||overlaps?x-width-22:x+22
      const top=MathUtils.clamp(y-height/2,10,window.innerHeight-height-10)
      tag.style.translate=`${Math.max(10,left)-rect.left}px ${top-rect.top}px`
      const u=(point.x+1)/2,v=(point.y+1)/2
      if(!active||u!==targetX||v!==targetY){
        targetX=u
        targetY=v
        gsap.to(lens,{x:u,y:v,duration:reduced||!active?0:.14,
          ease:'power2.out',overwrite:'auto',onUpdate:update})
      }
      toggle(true)
    }
    const schedule=()=>{if(pointer&&!pending&&!document.hidden)pending=requestAnimationFrame(check)}
    const leave=()=>{pointer=null;toggle(false)}
    const move=(e:PointerEvent)=>{
      if(e.pointerType==='touch')return leave()
      pointer=e
      schedule()
    }
    checkHover.current=schedule
    window.addEventListener('pointermove',move,{passive:true})
    document.documentElement.addEventListener('pointerleave',leave)
    window.addEventListener('blur',leave)
    window.addEventListener('pointercancel',leave)
    return ()=>{
      gsap.killTweensOf([tag,...names,ink.focus,...ink.highlights.values()])
      ink.focus.value=0
      for(const weight of ink.highlights.values())weight.value=0
      tag.hidden=true
      checkHover.current=null
      window.removeEventListener('pointermove',move)
      document.documentElement.removeEventListener('pointerleave',leave)
      window.removeEventListener('blur',leave)
      window.removeEventListener('pointercancel',leave)
      cancelAnimationFrame(pending)
      gsap.killTweensOf(lens)
      lens.value=0
      update()
    }
  },[camera,caption,gl,ink,intro,invalidate,lens,reduced,rig,tour])
  const firstFrame=useRef<number|null>(null)
  useFrame(()=>{
    if(firstFrame.current===null)firstFrame.current=requestAnimationFrame(()=>{
      performance.mark('bel-air-first-frame')
      ready()
    })
  })
  useLayoutEffect(()=>()=>{
    if(firstFrame.current!==null)cancelAnimationFrame(firstFrame.current)
    firstFrame.current=null
    rig.dispose()
  },[rig])
  useLayoutEffect(()=>{
    const p=shot.current
    const index=services.indexOf(service)
    const cam=camera as PerspectiveCamera
    const stage=gl.domElement.closest<HTMLElement>('.stage')!
    const trail=stage.querySelector<SVGSVGElement>(':scope > .rush')
    const smear=trail?.querySelector('feGaussianBlur')
    const drift=trail?.querySelector('feOffset')
    const opening=intro&&!reduced&&!!trail
    // Keep the original shot as a subregion of the full desktop canvas.
    const wide=matchMedia('(min-width:801px) and (min-aspect-ratio:10/11)').matches
    const frameWidth=size.width*(wide ? .728:1)
    const frameHeight=size.height*(wide ? .8352:1)
    let centerY=size.height/2
    let centerX=size.width/2
    // Measure the untransformed layout even when reversing or resizing mid-shot.
    const rect=stage.parentElement!.getBoundingClientRect()
    const cx=wide?0:window.innerWidth/2-rect.left-stage.offsetLeft-size.width/2
    const road=stage.querySelector<HTMLCanvasElement>('.speedLines')
    const lines=opening&&road?speedLines(road):undefined
    const screenScale=window.innerWidth/frameWidth
    const rear=rig.bounds('RLTires').getCenter(new Vector3())
    rear.y=ground
    const anchor=new Vector3()
    const shade=shadow.current?.children.find(child=>child instanceof Mesh) as Mesh|undefined
    const floor=shade?.material as MeshStandardMaterial|undefined
    const drawCamera=()=>{
      const exit=closing(tour.time,reduced)
      const run=departure(exit)
      const speed=reduced?0:MathUtils.smoothstep(exit,.57,.86)
      const away=reduced?0:MathUtils.smoothstep(exit,.58,1)
      const h=p.angle*Math.PI/180, v=p.tilt*Math.PI/180
      const distance=opening?p.distance:p.distance*Math.min(1,p.width/5.9)+Math.max(0,p.width-6)
      const aspect=frameWidth/frameHeight
      const minHeight=MathUtils.lerp(3.7+.24*p.blend,p.width*.68,p.focus)
      const widthFit=p.width/aspect
      // Smooth the change from horizontal to vertical framing on wide displays.
      const margin=opening?.68*(1-p.blend):0
      const overlap=Math.max(0,margin-Math.abs(widthFit-minHeight))
      const height=(Math.max(widthFit,minHeight)+(margin?overlap*overlap/(4*margin):0))
        *(1+away*.53)
      cam.fov=360/Math.PI*Math.atan(height/(2*distance))
      // A three-quarter perspective pushes the nose toward the headline.
      const offset=opening?p.offset:(1-p.focus)*Math.sin(h*2)*.072
      const drop=(1-p.focus)*Math.max(0,.034-(p.tilt-12)*.004)
      const lift=opening?.044*MathUtils.smoothstep(ink.value,.95,2.43)*(1-p.blend):0
      // Sample vibration by timeline time so dropped frames never compound it.
      const t=ink.value
      const shake=opening?p.rush*Math.min(2.6,size.width*.003,size.height*.005):0
      const jitterX=shake*(.63*Math.sin(39*t)+.37*Math.sin(67*t))
      const jitterY=shake*(Math.sin(52*t)+.42*Math.sin(81*t))
      if(wide){
        const side=tour.right??composition(tour.time,reduced).right
        centerX=size.width*MathUtils.lerp(.5,.643-.33*side+.035*MathUtils.smoothstep(exit,0,.72),p.blend)
        centerY=size.height*MathUtils.lerp(.5,.47,p.blend)
      }
      const travelX=frameWidth*away*(wide?.115:.17)+size.width*run.travel
      const travelY=frameHeight*away*.045
      cam.setViewOffset(frameWidth,frameHeight,
        frameWidth*(.5-offset)-centerX+jitterX+travelX,
        frameHeight*(.5+lift-drop*p.blend)-centerY+jitterY+travelY,size.width,size.height)
      cam.position.set(Math.sin(h)*Math.cos(v),Math.sin(v),Math.cos(h)*Math.cos(v))
        .multiplyScalar(distance)
      cam.position.x+=p.x
      cam.position.y+=p.y
      cam.position.z+=p.z
      cam.lookAt(p.x,p.y,p.z)
      const bank=p.bank-.045*away
      cam.rotateZ(-bank)
      const showTrail=opening||run.trail>0
      if(trail)trail.style.display=showTrail?'block':'none'
      if(showTrail&&trail){
        cam.updateMatrixWorld()
        anchor.copy(rear).project(cam)
        const scale=frameHeight/height
        const pull=opening?1-p.blend:run.trail
        const velocity=opening?p.speed:speed
        const flow=opening?p.speed*gsap.utils.clamp(0,1,t*1.5):speed
        // Filter in the trail's local coordinates, before camera banking.
        const blur=7*velocity+19*flow
        smear?.setAttribute('stdDeviation',blur.toFixed(2)+' '+(.55*velocity).toFixed(2))
        drift?.setAttribute('dx',(blur*.72).toFixed(2))
        const tailHeight=scale*2*(1+flow*(.24+.033*Math.sin(21*t)))
        const left=(1+anchor.x)*size.width/2
        const top=(1-anchor.y)*size.height/2
        trail.style.left=left+'px'
        trail.style.top=(top-tailHeight*23/30)+'px'
        trail.style.height=tailHeight+'px'
        const length=opening?frameWidth*1.2*(1+flow*.24):frameWidth*(.18+.6*speed)+size.width*run.travel
        trail.style.width=length+'px'
        trail.style.transform='rotate('+(-bank*57.3-(90-p.angle)*.17)+'deg)'
        trail.style.opacity=String(pull)
        if(!opening)return
        // Reserve space beside the silhouette until the shop copy fades.
        const copy=1-MathUtils.smoothstep(t/duration,.28,.51)
        const dx=cx*pull+window.innerWidth*(p.travel+(wide?.12*copy:0))
        const dy=-window.innerHeight*.006*flow
        lines?.(cam,(p.roll+1620)*.025,flow,p.rush,p.zoom,dx,dy)
        stage.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale('+p.zoom+')'
      }
    }
    const draw=()=>{
      drawCamera()
      if(floor)floor.opacity=.92*MathUtils.smoothstep(ink.value,.72,3.39)
      rig.poseCar(p)
      for(const fade of wheel)fade(p.cutaway)
      checkHover.current?.()
    }
    function annotate(target:Service['marker'],progress:number){
      const tag=marker.current
      if(!tag)return
      if(progress<=0){tag.hidden=true;return}
      // Draw from the moving part toward the label, then retract along the same path.
      tag.style.setProperty('--dot',String(MathUtils.smoothstep(progress,0,.28)))
      tag.style.setProperty('--leader',String(MathUtils.smoothstep(progress,.12,.78)))
      tag.style.setProperty('--label',String(MathUtils.smoothstep(progress,.62,1)))
      cam.updateMatrixWorld()
      const {part,x,y}=target
      const point=rig.bounds(part).getCenter(new Vector3())
      point.project(cam)
      const left=centerX+(x/100-.5)*frameWidth
      const top=centerY+(y/100-.5)*frameHeight
      tag.style.left=left+'px'
      tag.style.top=top+'px'
      const dx=(point.x+1)/2*size.width-left
      const dy=(1-point.y)/2*size.height-top
      const line=tag.firstElementChild as HTMLElement
      line.style.width=Math.hypot(dx,dy)+'px'
      line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
      tag.hidden=false
    }
    if(marker.current)marker.current.hidden=true
    const base={...p}
    const poseKeys=Object.keys(base) as (keyof typeof base)[]
    const path=gsap.timeline({paused:true})
    if(!opening){
      ink.value=duration
      Object.assign(base,{bank:0,blend:1,roll:0,speed:0,rush:0,travel:0,zoom:1,wipers:0},pose(0,false))
      services.forEach((s,i)=>{
        const close=pose(i,true)
        if(i===0){
          path.to(base,{...close,duration:.44,ease:'sine.inOut'},.09)
        }else{
          const previous=pose(i-1,true)
          const {angle,tilt,...widePose}=pose(i,false)
          const {angle:closeAngle,tilt:closeTilt,...detailPose}=close
          const yaw=orbitEase(previous.angle,angle,closeAngle)
          const pitch=orbitEase(previous.tilt,tilt,closeTilt)
          const duration=.44, midpoint=i+.08
          // Pull back, arc through the wide view and settle before the label finishes drawing.
          path.to(base,{...widePose,duration,ease:'sine.inOut'},midpoint-duration)
            .to(base,{angle,duration,ease:yaw.out},midpoint-duration)
            .to(base,{tilt,duration,ease:pitch.out},midpoint-duration)
            .to(base,{...detailPose,duration,ease:'sine.inOut'},midpoint)
            .to(base,{angle:closeAngle,duration,ease:yaw.in},midpoint)
            .to(base,{tilt:closeTilt,duration,ease:pitch.in},midpoint)
        }
        if(s.action==='wipers'){
          path.to(base,{wipers:80,duration:.18,yoyo:true,repeat:1,ease:'sine.inOut'},i+.35)
        }
      })
      // Pull back from the inspection, then flatten the same car into its opening profile.
      path.to(base,{...pose(services.length-1,false),angle:90,tilt:1,width:6.45,distance:14,
        duration:.72,ease:'power2.inOut'},servicesEnd)
    }
    const render=()=>{
      ink.closingInk.value=Number(tour.time>servicesEnd)
      if(opening){
        ink.value=duration*MathUtils.clamp(tour.time-driveStart,0,1)
        Object.assign(p,pose(0,false),launchPose(ink.value,services[0].view,screenScale))
      }else{
        const exit=closing(tour.time,reduced)
        ink.value=duration*(1-MathUtils.smoothstep(exit,.16,.8))
        const step=exit?end:index+(detail||tour.time>=servicesEnd ? .63 : .08)
        const move=tour.move
        path.time(reduced?step:Math.max(0,move?.target??tour.time))
        for(const key of poseKeys)p[key]=base[key]
        if(!reduced)p.roll=departureRoll(exit)
        if(move?.start)Object.assign(p,serviceShot(move.start,base,move.progress))
      }
      draw()
      if(detail){
        const phase=tour.time-index
        const last=index===services.length-1
        const enter=(phase-.35)/.18
        const leave=last?(servicesEnd-tour.time)/.09:(.88-phase)/.18
        annotate(service.marker,reduced?1:Math.min(enter,leave,tour.visibility??1))
      }
      else if(marker.current)marker.current.hidden=true
    }
    tour.snapshot=()=>({...p})
    tour.render=render
    render()
    return ()=>{
      path.kill()
      delete tour.snapshot
      delete tour.render
      if(opening)stage.style.removeProperty('transform')
    }
  },[service,detail,rig,camera,size.width,size.height,reduced,marker,wheel,intro,tour,gl,ink])
  return <>
    <primitive object={rig.scene}/>
    {intro&&!reduced&&<WheelBlur rig={rig} shot={shot}/>}
    <ContactShadows ref={shadow} frames={1} position={[0,ground-.005,0]} scale={10} resolution={512}
      far={1.65} blur={1.45} opacity={.92}/>
  </>
}

// Only the reflection capture sees the panorama. Decode the logarithmic
// WebP once in the half-float cube, outside the car's rendering loop.
const studioVertex=`
  varying vec3 ray;
  void main(){
    ray=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const studioFragment=`
  #include <common>
  uniform sampler2D studio;
  varying vec3 ray;
  void main(){
    vec3 encoded=texture2D(studio,equirectUv(normalize(ray))).rgb;
    vec3 light=(exp2(12.*encoded)-1.)/32.;
    gl_FragColor=vec4(light*.23,1.);
  }`

const Studio=memo(function Studio({tier}:{tier:Tier}){
  const [map,setMap]=useState<Texture|null>(null)
  const invalidate=useThree(s=>s.invalidate)
  useLayoutEffect(()=>{
    let active=true
    const texture=new TextureLoader().load(assets.files[`studio-${tier}`],loaded=>{
      if(!active)return
      setMap(loaded)
      invalidate()
    },undefined,()=>{if(active)setMap(null)})
    return ()=>{active=false;texture.dispose()}
  },[tier,invalidate])
  // The existing softboxes also provide a complete fallback if the sky fails.
  return (
    <Environment key={map?.uuid??'fallback'} frames={1} resolution={tier==='light'?128:tier==='balanced'?256:512}>
      <color attach="background" args={['#515151']}/>
      {map&&<mesh>
        <sphereGeometry args={[50,32,16]}/>
        <shaderMaterial side={BackSide} depthWrite={false} uniforms={{studio:{value:map}}}
          vertexShader={studioVertex} fragmentShader={studioFragment}/>
      </mesh>}
      <Lightformer position={[0,5,-1]} rotation-x={Math.PI/2} scale={[10,2,1]} intensity={1.2}/>
      <Lightformer position={[0,2,6]} scale={[8,.65,1]} intensity={1.2}/>
      <Lightformer position={[3,3,1]} scale={[6,.8,1]} intensity={.85}/>
      <Lightformer position={[-3.45,2.15,-2.85]} scale={[3.1,1.3,1]} intensity={4.7}/>
      <Lightformer position={[-3.1,1.32,-3.85]} scale={[2.25,.76,1]} intensity={9}/>
      <Lightformer position={[-4,3,-.14]} scale={[.11,1.15,1]} intensity={6}/>
      <Lightformer position={[2.6,.83,-4.1]} scale={[.09,.35,1]} intensity={4}/>
      <Lightformer position={[3.45,1.75,-1.25]} scale={[.38,2.5,1]} intensity={3}/>
      <Lightformer position={[.8,3.5,0]} rotation-x={Math.PI/2} scale={[4,3,1]} intensity={2.25}/>
    </Environment>
  )
})

export default function BelAirStage(props:Props){
  const [dpr,setDpr]=useState(1)
  const marker=useRef<HTMLDivElement>(null)
  const caption=useRef<HTMLSpanElement>(null)
  const {x,y,label}=props.service.marker
  // Explicit aspect keeps Fiber from replacing the tour's setViewOffset
  // projection with the full canvas aspect when only pixel density changes.
  return <><Canvas resize={{offsetSize:true}} frameloop="demand" dpr={dpr}
    camera={{aspect:1,fov:34,near:.03,far:100}} gl={{antialias:true,alpha:true}}>
    <RenderQuality tier={props.tier} onFailure={props.onFailure} setDpr={setDpr}/>
    <Studio tier={props.tier}/>
    <directionalLight position={[4,6,3]} intensity={.38}/>
    <Suspense fallback={null}><Model {...props} marker={marker} caption={caption}/></Suspense>
  </Canvas>
    <span ref={caption} hidden className="xrayName"><b/><b/></span>
    {props.detail&&<div ref={marker} hidden className="marker" style={{left:x+'%',top:y+'%'}}><i/><b>{label}</b></div>}
  </>
}
