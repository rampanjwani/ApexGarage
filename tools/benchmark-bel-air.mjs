// Run against a production build. Separate browser contexts isolate cold visits.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const [origin='http://127.0.0.1:3000',folder='.bench/run',profile='desktop',runs='5']=process.argv.slice(2)
const [width,height,mbps,cores]={
  desktop:[1366,768,50,12],tablet:[1024,768,50,6],mobile:[390,844,10,6],low:[360,740,5,4],local:[1366,768,0,12]
}[profile]
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const samples=[]
async function visit(page){
  await page.goto(origin,{waitUntil:'domcontentloaded',timeout:120000})
  await page.waitForSelector('[data-intro=race]',{timeout:150000})
  return page.evaluate(()=>{
    const canvas=document.querySelector('.stage canvas:not(.speedLines)')
    const gl=canvas?.getContext('webgl2')
    const ext=gl?.getExtension('WEBGL_debug_renderer_info')
    const entries=performance.getEntriesByType('resource')
    const files=entries.filter(e=>/\.(glb|bin)(\?|$)/.test(e.name)&&!e.name.includes('profile='))
    return {
      first3d:gl?Math.round(window.firstRace??performance.now()):null,
      gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,
      fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      marks:Object.fromEntries(performance.getEntriesByType('mark').filter(e=>e.name.startsWith('bel-air')).map(e=>[e.name,Math.round(e.startTime)])),
      kb:Math.round(entries.reduce((s,e)=>s+e.transferSize,0)/1000),
      files:files.map(e=>[new URL(e.name).pathname,e.transferSize,Math.round(e.startTime),Math.round(e.responseEnd)]),
      heap:Math.round(performance.memory?.usedJSHeapSize/1048576)
    }
  })
}
async function tour(page){
  const snap=name=>page.screenshot({path:folder+'/'+name+'.png',timeout:15000})
  await snap('opening')
  await page.locator('.skip').click()
  await page.waitForTimeout(1300)
  await snap('intro')
  const nav=page.locator('.track button')
  assert.equal(await nav.count(),9)
  const times=[]
  for(let i=0;i<9;i++){
    await nav.nth(i).evaluate(b=>b.click())
    const frames=await page.evaluate(()=>new Promise(resolve=>{
      const start=performance.now(),t=[]
      let last=window.draws
      function tick(now){
        if(last!==window.draws){t.push(now);last=window.draws}
        if(now-start<1150)requestAnimationFrame(tick)
        else resolve(t.slice(1).map((n,i)=>n-t[i]))
      }
      requestAnimationFrame(tick)
    }))
    times.push(...frames)
    await page.waitForTimeout(500)
    assert.equal(await nav.nth(i).getAttribute('aria-current'),'true')
    await snap('service-'+i)
    if(i===2&&width>800){
      await page.mouse.move(width*.61,height*.5)
      await page.waitForTimeout(600)
      await snap('lens')
      await page.mouse.move(0,0)
    }
  }
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
  await page.waitForSelector('[data-contact-ready]')
  await snap('footer')
  const fps=1000*times.length/times.reduce((s,t)=>s+t,0)
  return {drawFPS:Math.round(fps),p95ms:Math.round(times.sort((a,b)=>a-b)[Math.floor(times.length*.95)])}
}
try{
  for(let i=0;i<Number(runs);i++){
    const ctx=await browser.newContext({viewport:{width,height},isMobile:width<800,hasTouch:width<800,deviceScaleFactor:width<800?2:1})
    await ctx.addInitScript(({mbps,cores})=>{
      // Count animation frames that actually rendered WebGL, ignoring idle RAF ticks.
      window.draws=0
      const clear=WebGL2RenderingContext.prototype.clear
      WebGL2RenderingContext.prototype.clear=function(mask){
        window.draws++
        return clear.call(this,mask)
      }
      Object.defineProperty(navigator,'hardwareConcurrency',{value:cores})
      Object.defineProperty(navigator,'deviceMemory',{value:cores<=4?4:8})
      Object.defineProperty(navigator,'connection',{value:{downlink:mbps||50,effectiveType:'4g'}})
      new MutationObserver(()=>{
        if(document.querySelector('[data-intro=race]'))window.firstRace??=performance.now()
      }).observe(document,{attributes:true,subtree:true,attributeFilter:['data-intro']})
    },{mbps,cores})
    const page=await ctx.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
    if(mbps){
      const cdp=await ctx.newCDPSession(page)
      await cdp.send('Network.enable')
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:mbps*125000,uploadThroughput:1250000})
    }
    const cold=await visit(page)
    console.log('cold',i,cold,errors)
    assert(cold.first3d,'Expected a 3D canvas')
    const frames=i===0&&!process.env.LOAD_ONLY?await tour(page):undefined
    const warm=await visit(page)
    console.log('warm',i,warm.first3d,warm.files,frames,errors)
    samples.push({cold,warm,frames,errors})
    await writeFile(folder+'/results.json',JSON.stringify(samples,null,2))
    await ctx.close()
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
