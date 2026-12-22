// Generate a standalone text file, never part of the page's JS or asset preload.
import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
const read=file=>readFileSync(file,'utf8').trim()
const packages=JSON.parse(read('package-lock.json')).packages
const sections=['Apex 47 Garage — third-party notices',
  'Includes dependencies of the production project. Some components are used only during preparation or on the server. Each license applies to its respective work.',
  '1956 Chevrolet Bel Air Convertible by kxlexk\nhttps://blendswap.com/blend/4405\nCC BY 3.0 Unported · https://creativecommons.org/licenses/by/3.0/\nConverted, regrouped, animated and compressed for the web. Adapted materials, added brake assemblies and a spare wheel, and derived a loading silhouette.',
  'Studio Small 08 · Poly Haven · https://polyhaven.com/a/studio_small_08\nCC0 1.0 · https://creativecommons.org/publicdomain/zero/1.0/\nFiltered and encoded for adaptive lighting.',
  read('public/sounds/credits.txt')]
const licenseFiles=dir=>readdirSync(dir,{withFileTypes:true})
  .filter(entry=>entry.isFile()&&/^(licen[sc]e|copying|notice)([.-]|$)/i.test(entry.name))
  .map(entry=>read(join(dir,entry.name))).filter(Boolean)
const mit=read('node_modules/react/LICENSE')
const apache=read('node_modules/@fontsource/permanent-marker/LICENSE')
// These npm packages omit a standalone license file. Keep upstream notices
// offline so that production builds never depend on GitHub being reachable.
const extra={
  '@react-three/fiber':read('tools/notices/react-three-fiber.txt'),
  maath:read('tools/notices/maath.txt'),
  'client-only':mit,
  'stats-gl':mit.replace(/Copyright[^\n]+/,'Copyright (c) Renaud Rohlinger and stats-gl contributors'),
  draco3d:apache,
  '@mediapipe/tasks-vision':apache,
  gsap:['gsap-core','ScrollTrigger'].map(name=>read('node_modules/gsap/'+name+'.js').match(/\/\*![^]*?@license[^]*?\*\//)[0]).join('\n')
}
for(const [dir,entry] of Object.entries(packages)){
  if(!dir||entry.optional||entry.dev||dir.includes('node_modules/@types/'))continue
  const name=dir.split('node_modules/').pop()
  const notices=licenseFiles(dir)
  if(!notices.length&&extra[name])notices.push(extra[name])
  if(!notices.length)throw Error('Review missing license for '+name)
  sections.push([name+' '+entry.version,...notices].join('\n\n'))
}
// Next.js bundles additional components outside the npm dependency tree.
const compiled='node_modules/next/dist/compiled'
for(const file of readdirSync(compiled,{recursive:true}).sort()){
  if(!/(^|[/\\])(LICENSE|NOTICE)(\.|$)/i.test(file))continue
  sections.push('Next.js · '+file.replaceAll('\\','/')+'\n\n'+read(join(compiled,file)))
}
const decoder=read('node_modules/three/examples/jsm/libs/meshopt_decoder.module.js')
sections.push('Meshopt decoder embedded in Three.js\n'+decoder.split('\n').slice(0,2).join('\n')+'\n'+read('node_modules/meshoptimizer/LICENSE.md'))
writeFileSync('public/third-party-notices.txt',sections.join('\n\n'+'='.repeat(72)+'\n\n')+'\n')
console.log('Prepared third-party notices')
