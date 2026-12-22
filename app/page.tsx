'use client'

import dynamic from 'next/dynamic'
import { Component, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { cardProgress, closing, composition, departure, end, focusAt, frame, driveStart, servicesEnd, type Tour } from './tour'
import { gsap } from 'gsap'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Check, Mail, MapPin, Phone, Volume2, VolumeX, X } from 'lucide-react'
import { garageSound } from './sound'
import Rush from './Rush'
import Enquiry from './Enquiry'
import { services, number } from './services'
import { RacingArt, ServiceIcon } from './Artwork'
import { chooseTier, type Tier } from './quality'
import assets from './bel-air-assets.json'
const {files}=assets
function Silhouette(){return <div className="runner" aria-hidden="true" style={{maskImage:'url('+files.profile+')'}}/>}

const address='47 Paddock Lane, Redbank Heights, ON'
const phone='905-555-0147'
const email='service@apex47.example'

const Stage = dynamic(()=>import('./BelAirStage'),{ssr:false})
function Illustration({ready}:{ready:()=>void}){
  useEffect(()=>ready(),[ready])
  return <div className="illustration"><div className="profileRun"><Rush/><Silhouette/></div></div>
}

class Boundary extends Component<{children:ReactNode, fallback:ReactNode}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?this.props.fallback:this.props.children}
}

export default function Page(){
  const [tier,setTier]=useState<Tier>()
  const [reduced,setReduced]=useState(false)
  const [loaded,setLoaded]=useState(false)
  const [intro,setIntro]=useState(true)
  const [welcome,setWelcome]=useState(true)
  const [footer,setFooter]=useState(false)
  const [index,setIndex]=useState(0)
  const [detail,setDetail]=useState(false)
  const [requested,setRequested]=useState('')
  const [menu,setMenu]=useState(false)
  const page=useRef<HTMLElement>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const tabs=useRef<HTMLDivElement>(null)
  const tour=useRef<Tour>({time:driveStart})
  const audio=useRef<ReturnType<typeof garageSound>|null>(null)
  const [audible,setAudible]=useState(false)
  const [audioError,setAudioError]=useState(false)
  function mute(){
    audio.current?.close()
    audio.current=null
    setAudible(false)
  }
  async function toggleSound(){
    if(audio.current)return mute()
    let ctx:AudioContext|undefined
    let sound:ReturnType<typeof garageSound>|undefined
    try{
      ctx=new AudioContext()
      sound=garageSound(ctx,tour.current.time)
      audio.current=sound
      setAudible(true)
      setAudioError(false)
      await Promise.all([ctx.resume(),sound.ready])
      const cursor=tour.current
      if(audio.current===sound)sound.update(cursor.time,cursor.snapshot?.(),cursor.visibility)
    }catch{
      if(sound&&audio.current!==sound)return
      if(audio.current)mute()
      else void ctx?.close()
      setAudioError(true)
    }
  }
  useEffect(()=>{
    window.addEventListener('pagehide',mute)
    return ()=>{
      window.removeEventListener('pagehide',mute)
      audio.current?.close()
      audio.current=null
    }
  },[])
  const seek=useRef<(position:number)=>void>(()=>{})
  const [illustrated,setIllustrated]=useState(false)
  const start=useRef([0,0])
  const service=services[index]
  const ready=useCallback(()=>setLoaded(true),[])
  const finish=useCallback(()=>seek.current(0),[])
  const showIllustration=useCallback(()=>{ready();setIllustrated(true)},[ready])
  const fallback=<Illustration ready={showIllustration}/>

  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    const motion=()=>setReduced(media.matches)
    motion()
    media.addEventListener('change',motion)
    const probe=document.createElement('canvas').getContext('webgl2')
    if(!probe||typeof WebAssembly==='undefined'){
      showIllustration()
    }else{
      const limit=probe.getParameter(probe.MAX_TEXTURE_SIZE)
      probe.getExtension('WEBGL_lose_context')?.loseContext()
      const compact=matchMedia('(max-width: 700px), (pointer: coarse) and (max-height: 500px)').matches
      setTier(limit<4096?'light':chooseTier(navigator,compact))
    }
    return ()=>{media.removeEventListener('change',motion)}
  },[showIllustration])

  useLayoutEffect(()=>{
    gsap.registerPlugin(ScrollTrigger)
    const cursor=tour.current
    const from=driveStart
    const root=page.current!
    const entrance=gsap.timeline({paused:true,defaults:{ease:'power2.out'}})
    const elements=(selector:string)=>root.querySelectorAll(selector)
    const handoff=gsap.timeline({paused:true,defaults:{ease:'power2.out'}})
      .fromTo(elements('.ink'),{clipPath:'inset(0 0 0 100%)'},
        {clipPath:'inset(0 0 0 0%)',duration:.25},.75)
    // Clear the copy before the approaching car reaches it. The illustration stays to the side longer.
    const copyEnd=illustrated?.77:.43
    const copyDuration=.22
    const copyStagger=.07
    entrance
      .to(elements('.welcome > *'),{
        opacity:0,x:-30,duration:copyDuration,ease:'power1.inOut',
        stagger:{each:copyStagger,from:'end'},
      },copyEnd-copyDuration-2*copyStagger)
    // Scrub the same layers backwards on exit, keeping the title readable longest.
    const card=gsap.timeline({paused:true,defaults:{ease:'power2.out'}})
      .fromTo(elements('.cardBody > .eyebrow,.cardBody > .cover,.cardBody > .caption'),
        {autoAlpha:0,x:-34,scale:.94,transformOrigin:'left center'},
        {autoAlpha:1,x:0,scale:1,duration:.4,stagger:.15},0)
      .fromTo(elements('.cardBody .line'),
        {clipPath:'inset(-20% 105% -20% -5%)',opacity:0},
        {clipPath:'inset(-20% -10% -20% -5%)',opacity:1,duration:.38,stagger:.08},.18)
      .fromTo(elements('.cardBody p,.cardBody li,.cardBody .actions'),
        {autoAlpha:0,x:-18},{autoAlpha:1,x:0,stagger:.09,duration:.26},.38)
    // Keep navigation steady between services and reverse its entrance on the way to the footer.
    const controls=gsap.timeline({paused:true,defaults:{ease:'power2.out'}})
      .fromTo(elements('header > *'),{autoAlpha:0,'--lift':'-18px'},
        {autoAlpha:1,'--lift':'0px',duration:.42,stagger:.08},0)
      .fromTo(elements('.track button,.arrows button'),{autoAlpha:0,'--lift':'16px'},
        {autoAlpha:1,'--lift':'0px',duration:.36,stagger:.04},.24)
    const finishLine=gsap.timeline({paused:true,defaults:{ease:'power2.out'}})
      .fromTo(elements('.shopFooter'),{autoAlpha:0},{autoAlpha:1,duration:.16},1.1)
      .fromTo(elements('.visit > .shopLine,.visit > h2,.visit address > *'),
        {x:-32,autoAlpha:0},{x:0,autoAlpha:1,stagger:.045,duration:.2},1.1)
      .fromTo(elements('.enquiry'),
        {x:-30,scale:.94,transformOrigin:'left center',autoAlpha:0},
        {x:0,scale:1,autoAlpha:1,duration:.26},1.22)
      .fromTo(elements('.enquiry > :not(output)'),
        {x:-18,autoAlpha:0},{x:0,autoAlpha:1,stagger:.045,duration:.16},1.27)
      .fromTo(elements('.hours'),{yPercent:105,autoAlpha:0},
        {yPercent:0,autoAlpha:1,duration:.24},1.38)
      .fromTo(elements('.hours h3,.hours dl > div,.hours button'),
        {autoAlpha:0},{autoAlpha:1,stagger:.035,duration:.14},1.46)
    let last=''
    function update(){
      const {index,detail}=frame(cursor.time)
      const {right,cross}=composition(cursor.time,reduced)
      root.style.setProperty('--right',String(cursor.right??right))
      root.style.setProperty('--cross',String(cross))
      const opening=cursor.time<-.001
      const drive=reduced?Number(cursor.time>=-.15):gsap.utils.clamp(0,1,cursor.time-driveStart)
      const rise=gsap.utils.clamp(0,1,(drive-(illustrated?.67:.63))/(illustrated?.15:.37))
      root.style.setProperty('--intro-position',String(1-rise*rise*(3-2*rise)))
      entrance.time(drive)
      const progress=Math.min(cardProgress(cursor.time,index,reduced),cursor.visibility??1)
      card.progress(progress)
      root.style.setProperty('--stripes',String(progress))
      handoff.progress(gsap.utils.clamp(0,1,(drive-.73)/.27))
      root.style.setProperty('--hint',String(1-gsap.utils.clamp(0,1,(drive-.72)/.14)))
      const showWelcome=drive<copyEnd
      const exit=closing(cursor.time,reduced)
      controls.progress(gsap.utils.clamp(0,1,Math.min((drive-.74)/.26,1-exit/.25)))
      finishLine.time(exit)
      const run=departure(exit)
      root.style.setProperty('--away',String(run.travel))
      root.style.setProperty('--sweep',String(run.sweep))
      if(illustrated)root.style.setProperty('--trail',String(run.trail))
      root.style.setProperty('--exit',String(Math.min(1,exit/.25)))
      const showFooter=exit>=.25
      root.toggleAttribute('data-filled',run.travel>=.91)
      root.toggleAttribute('data-contact-ready',exit>=1.68)
      const key=[index,detail,opening,showWelcome,showFooter,exit>0].join()
      if(last!==key){
        last=key
        setIndex(index)
        setDetail(detail)
        setIntro(opening)
        setWelcome(showWelcome)
        setFooter(showFooter)
        root.toggleAttribute('data-ending',exit>0)
      }
      root.style.setProperty('--progress',String(((cursor.move?.displayTime??cursor.time)-from)/(end-from)))
      cursor.render?.()
      audio.current?.update(cursor.time,cursor.snapshot?.(),cursor.visibility)
    }
    // The scrollbar can point at the destination while the car takes a direct route.
    const scroll={time:from}
    let flight:gsap.core.Tween|undefined
    function followScroll(){
      if(cursor.move){
        if(flight&&Math.abs(scroll.time-cursor.move.target)>.005)flight.timeScale(4)
        return
      }
      cursor.time=scroll.time
      update()
    }
    function clearFlight(){
      flight?.kill()
      flight=undefined
      delete cursor.move
      delete cursor.right
      delete cursor.visibility
    }
    const animation=gsap.fromTo(scroll,{time:from},{time:end,ease:'none',onUpdate:followScroll,
      scrollTrigger:{trigger:root,start:'top top',end:'bottom bottom',scrub:reduced?true:.65}})
    const trigger=animation.scrollTrigger!
    seek.current=position=>{
      const origin=cursor.time
      const startSide=cursor.right??composition(origin,reduced).right
      const visibility=cursor.visibility??1
      const direct=!reduced&&origin>=0&&origin<=servicesEnd&&position>=0&&position<=servicesEnd
        &&(!!cursor.move||frame(origin).index!==frame(position).index)
      const start=direct?cursor.snapshot?.():undefined
      clearFlight()
      const move={start,progress:0,target:position,displayTime:origin}
      if(direct)cursor.move=move
      const fraction=(position-from)/(end-from)
      window.scrollTo({top:Math.ceil(trigger.start+fraction*(trigger.end-trigger.start)),behavior:'instant'})
      ScrollTrigger.update()
      if(direct){
        trigger.getTween()?.progress(1)
        animation.progress(fraction)
        const targetSide=composition(position,false).right
        flight=gsap.to(move,{
          progress:1,duration:1.15+.035*Math.abs(position-origin),ease:'none',
          onUpdate:()=>{
            const t=move.progress
            cursor.time=t<.5?origin:position
            const mix=.5-.5*Math.cos(Math.PI*t)
            move.displayTime=origin+(position-origin)*mix
            cursor.right=startSide+(targetSide-startSide)*mix
            cursor.visibility=t<.5?visibility*Math.max(0,1-t/.42):Math.min(1,(t-.5)*2.5)
            update()
          },
          onComplete:()=>{clearFlight();followScroll()},
        })
        return
      }
      const finalStep=Math.min(cursor.time,position)>=services.length-1
      if(!finalStep&&Math.abs(position-cursor.time)>1.15)animation.progress(fraction)
    }
    update()
    return ()=>{
      clearFlight()
      trigger.kill()
      animation.kill()
      entrance.revert()
      card.revert()
      handoff.revert()
      controls.revert()
      finishLine.revert()
      root.removeAttribute('data-ending')
      root.removeAttribute('data-filled')
      root.removeAttribute('data-contact-ready')
      root.style.removeProperty('--exit')
      root.style.removeProperty('--away')
      root.style.removeProperty('--sweep')
      root.style.removeProperty('--trail')
      root.style.removeProperty('--hint')
      root.style.removeProperty('--intro-position')
      root.style.removeProperty('--stripes')
    }
  },[reduced,illustrated])

  const change=useCallback((to:number)=>{
    if(dialog.current?.open)dialog.current.close()
    if(to===services.length){seek.current(end);return}
    const target=(to+services.length)%services.length
    seek.current(target+(services[target].entry??focusAt))
  },[])

  function enquire(topic=''){
    dialog.current?.close()
    setRequested(topic)
    seek.current(end)
  }

  useEffect(()=>{
    function onKey(e:KeyboardEvent){
      if(e.target instanceof Element&&e.target.closest('form'))return
      if(menu||e.metaKey||e.altKey||e.ctrlKey)return
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault()
        if(intro){seek.current(0);return}
        if(footer){change(e.key==='ArrowLeft'?services.length-1:0);return}
        change(index+(e.key==='ArrowRight'?1:-1))
      }
      if(e.key==='Escape'&&detail)seek.current(index)
    }
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  },[index,change,detail,menu,intro,footer])

  useLayoutEffect(()=>{
    const track=tabs.current!
    const tab=track.children[index] as HTMLButtonElement
    track.scrollTo({left:tab.offsetLeft-(track.clientWidth-tab.clientWidth)/2,behavior:reduced?'instant':'smooth'})
  },[index,intro,reduced])

  return <main ref={page} data-placement={service.placement} style={{height:(1+end-driveStart)*100+'svh'}} data-detail={detail} data-service={index} data-intro={intro?(loaded?'race':'loading'):undefined}
    onClickCapture={event=>{
      if(event.target instanceof Element&&event.target.closest('button:not(.sound)'))audio.current?.click()
    }}>
    {tier&&!illustrated&&<link rel="preload" as="fetch" href={files[tier]} crossOrigin="anonymous"/>}
    {tier&&!illustrated&&<link rel="preload" as="image" href={files[`studio-${tier}`]} crossOrigin="anonymous"/>}
    {tier&&!illustrated&&assets.textures[tier].map(url=><link key={url} rel="preload" as="fetch" href={url} crossOrigin="anonymous"/>)}
    <div className="screen">
    <div className="progress"/>
    <button className="sound layer" aria-label="Sound effects" aria-pressed={audible}
      title={audioError?'Audio unavailable. Try again':audible?'Mute sound':'Enable sound'} onClick={toggleSound}>
      {audible?<Volume2 size={20}/>:<VolumeX size={20}/>}
      <span>{audioError?'Retry':audible?'Sound on':'Sound off'}</span>
    </button>
    {intro&&<>
      {!loaded&&<div className="priming" role="status" aria-label="Loading the Bel Air">
        <Rush/>
        <div className="profile" style={{backgroundImage:'url('+files.profile+')'}}/>
      </div>}
      <button className="scrollHint" onClick={finish}>Scroll to drive <ArrowDown size={18}/></button>
      <button className="skip" onClick={finish}>Skip intro <ArrowRight size={16}/></button>
    </>}
    <div className="site">
      <header inert={intro||footer}>
        <a className="wordmark" href="/" aria-label="Apex 47 Garage home">
          <svg viewBox="0 0 44 30" aria-hidden="true"><path d="M0 27 13 3h8L8 27zm12 0L25 3h8L20 27zm12 0L37 3h7L31 27z"/></svg>
          <span>Apex <b>47</b> Garage</span>
        </a>
        <span className="edition"><MapPin size={18}/>{address}</span>
        <button className="contactLink layer" onClick={()=>enquire()}><Mail size={17}/><span>Request service</span></button>
        <button className="menu" aria-label="Open service menu" aria-expanded={menu} onClick={()=>{dialog.current?.showModal();setMenu(true)}}><i/><i/><i/></button>
      </header>
          <RacingArt/>

      <section className="show" aria-label={welcome?'About Apex 47 Garage':'Our services'}
        onTouchStart={e=>{start.current=[e.touches[0].clientX,e.touches[0].clientY]}}
        onTouchEnd={e=>{
          const dx=e.changedTouches[0].clientX-start.current[0]
          if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-start.current[1])){
            if(intro)seek.current(0)
            else change(index-Math.sign(dx))
          }
        }}>
        <div className="visual" aria-hidden="true">
          <div className="stage">
            {intro&&<canvas className="speedLines"/>}
            {tier&&!illustrated&&!reduced&&<Rush/>}
            {!intro&&!loaded&&<div className="illustration"><Silhouette/></div>}
            {illustrated?fallback:tier&&<Boundary fallback={fallback}>
              <Stage tier={tier} onFailure={showIllustration} service={service} detail={detail} reduced={reduced} ready={ready} intro={intro} tour={tour.current}/>
            </Boundary>}
          </div>
        </div>
        <article className="welcome" inert={!welcome}>
          <div className="shopLine"><i aria-hidden="true"/>Portfolio demo · Fictional garage</div>
          <h1>Apex <span><em>47</em> Garage</span></h1>
          <p>Independent auto repair in Redbank Heights. From a winter tire swap to a stubborn check engine light, we’ll show you what we find and quote the work before we start.</p>
        </article>
        <article className="serviceCard" inert={intro||footer} aria-live="polite" aria-atomic="true">
          <div className="cardBody">
          <div className="eyebrow reveal"><i/>Our services <span/> <strong>{number(index)}</strong><b>/ {number(services.length-1)}</b></div>
          <div className="cover"><h1>{service.title.map((line,i)=><span className="reveal line" key={i} style={{fontSize:Math.min(1,6.4/line.length)+'em'}}>{line}{' '}</span>)}

          </h1></div>
          <div className="caption">
          <p className="reveal">{service.detail}</p>
          <ul>{service.work.map((item,i)=><li className="reveal" key={i}><Check size={17}/>{item}</li>)}</ul>
          </div>
          <div className="reveal actions">
            <button className="layer book" onClick={()=>enquire(service.title.join(' '))}><Mail size={17}/>Request service</button>
          </div>
          </div>
        </article>
      </section>
      <nav inert={intro||footer} aria-label="Select a service">
        <div className="track" ref={tabs}>
          {services.map((s,i)=><button key={s.label} onClick={()=>change(i)}
            aria-label={s.title.join(' ')} aria-current={i===index?'true':undefined}>
            <span><ServiceIcon index={i}/>{s.label}</span>
          </button>)}
        </div>
        <div className="arrows">
          <button className="layer" aria-label="Previous service" onClick={()=>change(index-1)}><ArrowLeft/></button>
          <button className="layer" aria-label={index===services.length-1?'Contact the shop':'Next service'} onClick={()=>change(index+1)}><ArrowRight/></button>
        </div>
      </nav>
      <footer className="shopFooter" inert={!footer} aria-label="Contact and service requests">
        <div className="contactArea">
          <div className="visit">
            <div className="shopLine"><i/>Apex 47 Garage · Demo</div>
            <h2>Visit the <span>shop</span></h2>
            <address>
              <span><MapPin/>{address}</span>
              <span><Mail/>{email}</span>
              <strong><Phone/>{phone}</strong>
            </address>
          </div>
          <Enquiry requested={requested} onService={setRequested}/>
        </div>
        <div className="hours">
          <h3>Shop hours</h3>
          <dl>
            <div><dt>Mon–Fri</dt><dd>8 am – 6 pm</dd></div>
            <div><dt>Saturday</dt><dd>9 am – 3 pm</dd></div>
            <div><dt>Sunday</dt><dd>Closed</dd></div>
          </dl>
          <button className="layer" onClick={()=>seek.current(driveStart)}>Back to top <ArrowUp/></button>
        </div>
      </footer>
    </div>
    <dialog ref={dialog} onClose={()=>setMenu(false)} aria-labelledby="menuName" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      <div className="sheet">
        <div><h2 id="menuName">Our services</h2><button aria-label="Close menu" onClick={()=>dialog.current?.close()}><X/></button></div>
        {services.map((s,i)=><button key={s.label} aria-current={index===i?'true':undefined} onClick={()=>change(i)}>
          <b>{number(i)}</b>{s.title.join(' ')}<ArrowUpRight size={20}/>
        </button>)}
        <button onClick={()=>enquire()}>Contact the shop<ArrowUpRight size={20}/></button>
        <p className="menuLegal">Fictional garage · Portfolio demo<br/>
          <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy &amp; credits ↗</a>
          <a href="/third-party-notices.txt" target="_blank" rel="noopener noreferrer">Licenses ↗</a>
        </p>
        <small>Adapted for animation from <a href="https://blendswap.com/blend/4405">1956 Chevrolet Bel Air Convertible by kxlexk</a> · <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a></small>
      </div>
    </dialog>
    </div>
  </main>
}
