// Verify which model the running site actually requests, including external texture packs.
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {services} from '../app/services.ts'
const origin=process.argv[2]??'http://127.0.0.1:3000'
const manifest=JSON.parse(readFileSync('app/bel-air-assets.json'))
const dir='.bench/bel-audit'
mkdirSync(dir,{recursive:true})
const hash=b=>createHash('sha256').update(b).digest('hex')
const b=await chromium.launch({channel:'chrome'})
const results=[]
try{
  for(const [tier,width,height,cores] of [['light',390,844,4],['balanced',1024,768,6],['high',1440,840,12]]){
    const p=await b.newPage({viewport:{width,height},hasTouch:width<800,isMobile:width<800})
    const errors=[],responses=[],markers=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
    p.on('response',r=>{
      const path=new URL(r.url()).pathname
      if(/\.(glb|bin|png|webp)$/.test(path))responses.push({path,r})
    })
    await p.addInitScript(cores=>{
      Object.defineProperty(navigator,'hardwareConcurrency',{value:cores})
      Object.defineProperty(navigator,'deviceMemory',{value:8})
      Object.defineProperty(navigator,'connection',{value:{downlink:20}})
    },cores)
    await p.goto(origin,{waitUntil:'domcontentloaded'})
    await p.waitForFunction(()=>performance.getEntriesByName('bel-air-first-frame').length>0)
    for(const [i,s] of services.entries()){
      await p.evaluate(i=>window.scrollTo(0,(i+1.63)*innerHeight),i)
      await p.waitForFunction(expected=>document.querySelector('.marker:not([hidden]) b')?.textContent===expected,s.marker.label,{timeout:5000})
      await p.waitForTimeout(730)
      assert.equal(await p.locator('.marker:not([hidden]) b').textContent(),s.marker.label)
      markers.push(s.marker.label)
      await p.screenshot({path:dir+'/'+tier+'-'+i+'.png'})
    }
    const assets={}
    for(const {path,r} of responses){
      assert.equal(r.status(),200)
      const data=await r.body()
      assert.equal(hash(data),hash(readFileSync('public'+path)))
      assets[path]=hash(data)
    }
    assert.deepEqual(Object.keys(assets).sort(),[manifest.files.profile,manifest.files['studio-'+tier],manifest.files[tier],...manifest.textures[tier]].sort())
    assert.deepEqual(errors,[])
    assert.equal(await p.locator('.stage canvas:not(.speedLines)').count(),1)
    assert.equal(await p.locator('.profileRun').count(),0)
    results.push({tier,width,height,markers,assets,errors})
    console.log(tier,markers.length,'service markers, verified',Object.keys(assets))
    await p.close()
  }
  writeFileSync(dir+'/browser.json',JSON.stringify(results,null,2))
}finally{await b.close()}
