'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import { services } from './services'

export default function Enquiry({requested,onService}:{requested:string,onService:(topic:string)=>void}){
  const [review,setReview]=useState('')
  useEffect(()=>setReview(''),[requested])
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    const data=new FormData(event.currentTarget)
    const field=(key:string)=>String(data.get(key)??'').trim()
    if(!field('name')||!field('message')){
      setReview('Please enter your name and a description of the work.')
      return
    }
    setReview([field('service'),field('vehicle'),field('name')+' · '+field('email'),field('message')].filter(Boolean).join('\n'))
  }
  return <form autoComplete="off" className="enquiry" aria-labelledby="enquiry-title" onSubmit={submit} onInput={()=>setReview('')} onReset={()=>{setReview('');onService('')}}>
    <h3 id="enquiry-title">Service request</h3>
    <div className="replyTo">
      <label>Name<input name="name" placeholder="Alex Morgan" required maxLength={70}/></label>
      <label>Email<input name="email" type="email" placeholder="alex@example.com" required maxLength={120}/></label>
    </div>
    <div className="replyTo">
      <label>Service<select name="service" value={requested||'General enquiry'} onChange={e=>onService(e.target.value)}>
        <option>General enquiry</option>
        {services.map(s=><option key={s.label}>{s.title.join(' ')}</option>)}
      </select></label>
      <label>Vehicle (optional)<input name="vehicle" placeholder="Year, make and model" maxLength={80}/></label>
    </div>
    <label>How can we help?<textarea name="message" rows={3} required maxLength={600} placeholder="What have you noticed, and when did it start?"/></label>
    <div className="draftActions">
      <button type="submit" className="layer">Review request <ArrowRight size={19}/></button>
      <button type="reset">Reset</button>
    </div>
    {review&&<output className="requestReview">{review}</output>}
    <p>Demo only. Use sample details. Nothing is sent.<br/>
      <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy &amp; credits ↗</a> · <a href="/third-party-notices.txt" target="_blank" rel="noopener noreferrer">Licenses ↗</a></p>
  </form>
}
