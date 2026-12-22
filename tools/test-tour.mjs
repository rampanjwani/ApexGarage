import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const origin=process.argv[2]??'http://127.0.0.1:3000'
const browser=await chromium.launch({channel:'chrome'})
const model=/\/bel-air\/[^/]+\.glb$/
try{
  for(const mode of ['skip','studio','offline','maps','no-webgl','reduced','loss']){
    if(process.argv[3]&&process.argv[3]!==mode)continue
    const touch=mode==='reduced'
    const page=await browser.newPage({
      viewport:touch?{width:390,height:844}:{width:1366,height:768},
      isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1,
      reducedMotion:touch?'reduce':'no-preference'
    })
    const errors=[],requests=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('request',r=>requests.push(r.url()))
    let release
    const hold=new Promise(resolve=>{release=resolve})
    if(mode==='skip')await page.route(model,async route=>{await hold;await route.continue()})
    if(mode==='offline')await page.route(model,route=>route.abort())
    if(mode==='studio')await page.route('**/bel-air/studio-*.webp',route=>route.abort())
    if(mode==='maps'){
      await page.addInitScript(()=>{
        Object.defineProperty(navigator,'hardwareConcurrency',{value:6})
        Object.defineProperty(navigator,'deviceMemory',{value:8})
        Object.defineProperty(navigator,'connection',{value:{downlink:20}})
      })
      await page.route(/\/bel-air\/maps-.*\.bin$/,route=>route.abort())
    }
    if(mode==='no-webgl')await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:get.call(this,type,...args)
      }
    })
    await page.goto(origin,{waitUntil:'domcontentloaded'})
    const ready=()=>page.waitForSelector('[data-intro=race]')
    if(mode==='skip'){
      await page.waitForTimeout(8500)
      assert(await page.locator('[data-intro=loading] .profile').isVisible())
      await page.locator('.skip').click()
      await page.waitForSelector('main:not([data-intro])')
      await page.keyboard.press('ArrowRight')
      await page.waitForSelector('[data-service="1"]')
      release()
      await page.waitForFunction(()=>performance.getEntriesByName('bel-air-first-frame').length>0)
      assert.equal(await page.locator('main').getAttribute('data-service'),'1')
      assert.equal(requests.filter(u=>u.endsWith('.mp3')).length,0)
      await page.locator('.sound').click()
      await page.waitForFunction(()=>performance.getEntriesByType('resource').filter(e=>e.name.endsWith('.mp3')).length===17)
      await page.locator('.sound').click()
    }else{
      await ready()
      if(mode==='studio'){
        assert(requests.some(url=>url.includes('/bel-air/studio-')))
        await page.waitForFunction(()=>performance.getEntriesByName('bel-air-first-frame').length>0)
        assert.equal(await page.locator('.profileRun').count(),0)
      }
      if(mode==='loss'){
        await page.evaluate(()=>document.querySelector('.stage canvas:not(.speedLines)').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
      }
      if(['offline','maps','loss','no-webgl'].includes(mode))await page.waitForSelector('.profileRun')
      if(touch)await page.locator('.skip').tap()
      else await page.locator('.skip').click()
      await page.waitForSelector('main:not([data-intro])')
    }
    if(mode==='skip'){
      await page.locator('.track button').nth(2).click()
      await page.waitForTimeout(1850)
      await page.mouse.move(820,380)
      await page.waitForSelector('.xrayName:not([hidden])')
      await page.mouse.move(0,0)
    }
    if(touch){
      await page.locator('.arrows button').last().tap()
      await page.waitForSelector('[data-service="1"]')
      const session=await page.context().newCDPSession(page)
      const heaps=[]
      for(let lap=0;lap<3;lap++){
        for(const i of [2,3,4,5,6,7,8,0,1]){
          await page.locator('.track button').nth(i).evaluate(button=>button.click())
          await page.waitForSelector('[data-service="'+i+'"]')
        }
        await session.send('HeapProfiler.collectGarbage')
        heaps.push(Math.round((await session.send('Runtime.getHeapUsage')).usedSize/1048576))
      }
      console.log('JS heap MiB after three reduced-motion tours',heaps)
      assert.equal(await page.locator('.stage canvas:not(.speedLines)').count(),1)
    }
    await page.locator('header .contactLink').click()
    await page.waitForSelector('[data-contact-ready]')
    await page.fill('[name=name]','Tour test')
    await page.fill('[name=email]','test@example.com')
    await page.fill('[name=message]','Brake inspection')
    await page.locator('.enquiry [type=submit]').click()
    assert.match(await page.locator('.requestReview').innerText(),/Brake inspection/)
    assert.equal(requests.filter(url=>model.test(url)).length,mode==='no-webgl'?0:1)
    // The renderer reports the intentionally aborted model to the error boundary.
    if(mode==='offline')assert(errors.every(message=>message.includes('Could not load /bel-air/')))
    else if(mode==='maps')assert(errors.every(message=>message.includes('Incomplete Bel Air textures')))
    else assert.deepEqual(errors,[])
    console.log(mode,'passed')
    await page.close()
  }
}finally{await browser.close()}
