import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const origin=process.argv[2]??'http://127.0.0.1:3000'
const browser=await chromium.launch({channel:'chrome'})
try{
  const notices=await fetch(origin+'/third-party-notices.txt')
  assert.equal(notices.status,200)
  const text=await notices.text()
  for(const credit of ['kxlexk','Poly Haven','@fontsource/permanent-marker','@fontsource/anton','@fontsource/barlow-condensed','@react-three/fiber','lucide-react','Copyright 2008-2026, GreenSock','meshoptimizer','Three.js','Apache License','SIL Open Font License'])assert(text.includes(credit),credit)
  assert.equal(text.match(/https:\/\/freesound.org\/people\//g).length,17)
  for(const [width,height] of [[400,864],[360,640],[1440,840]]){
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:width<800})
    const requests=[]
    page.on('request',r=>requests.push(r))
    const home=await page.goto(origin)
    assert.match(home.headers()['content-security-policy'],/form-action 'none'/)
    await page.locator('.skip').click()
    await page.locator('.menu').click()
    await page.locator('.menuLegal').waitFor()
    for(const area of ['.menuLegal','.enquiry']){
      if(area==='.enquiry'){
        await page.locator('dialog [aria-label="Close menu"]').click()
        await page.locator('header .contactLink').click()
        await page.waitForSelector('[data-contact-ready]')
        await page.waitForTimeout(400)
        const overflow=await page.locator('.contactArea').evaluate(el=>el.scrollHeight-el.clientHeight)
        console.log(width,height,'footer overflow',overflow)
        assert(overflow<=1)
        await page.fill('[name=name]','Demo')
        await page.fill('[name=email]','sample@example.com')
        await page.fill('[name=message]','demo-test-message')
        await page.click('.enquiry [type=submit]')
        await page.locator('output').waitFor()
        await page.click('.enquiry [type=reset]')
        assert.equal(await page.locator('[name=email]').inputValue(),'')
      }
      assert.equal(await page.locator(area+' a[href="/third-party-notices.txt"]').count(),1)
      const [policy]=await Promise.all([page.waitForEvent('popup'),page.locator(area+' a[href="/privacy"]').click()])
      await policy.waitForSelector('h1')
      assert.match(await policy.locator('main').innerText(),/General Motors/)
      assert(await policy.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await policy.close()
    }
    assert(requests.every(r=>r.method()==='GET'&&!r.url().includes('demo-test-message')))
    assert(!requests.some(r=>r.url().endsWith('third-party-notices.txt')))
    await page.close()
  }
}finally{await browser.close()}
