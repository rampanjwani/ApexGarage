import {readFileSync,existsSync} from 'node:fs'
import {Vector3} from 'three'
import {services} from '../app/services.ts'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import {chooseTier,frameBudget} from '../app/quality.ts'
import {createBelAir} from '../app/belAir.ts'
const {files}=JSON.parse(readFileSync('app/bel-air-assets.json'))
globalThis.self=globalThis
globalThis.ProgressEvent=class{}
let pixels=0,images=0
globalThis.createImageBitmap=async blob=>{
  const {info}=await sharp(Buffer.from(await blob.arrayBuffer())).raw().toBuffer({resolveWithObject:true})
  pixels+=info.width*info.height
  images++
  return {width:info.width,height:info.height}
}

async function load(path){
  const b=readFileSync(path)
  images=pixels=0
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.manager.setURLModifier(url=>url.endsWith('.bin')
    ?'data:application/octet-stream;base64,'+readFileSync('public/bel-air/'+url).toString('base64'):url)
  const {scene}=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
  const rig=createBelAir(scene,()=>{})
  assert.equal(images,2)
  assert.equal(rig.parts.size,206)
  console.log(path,b.length,'bytes, RGBA MiB',pixels*4/1048576)
  return rig
}
const original=await load('models/Bel Air/Bel-Air.glb')
const targets=['light','balanced','high'].map(tier=>'public'+files[tier])
if(existsSync('.bench/bel-air-lossless.glb'))targets.push('.bench/bel-air-lossless.glb')
for(const file of targets){
  const rig=await load(file)
  assert.deepEqual(rig.catalog.map(p=>p.label),original.catalog.map(p=>p.label))
  const exact=file.endsWith('lossless.glb')
  let count=0
  for(const [name,part] of rig.parts){
    const src=original.parts.get(name).children[0],dst=part.children[0]
    const id=src.userData.part
    assert.equal(dst.userData.part,id)
    assert.ok(rig.bounds(id).min.distanceTo(original.bounds(id).min)<.0001,id)
    assert.ok(rig.bounds(id).max.distanceTo(original.bounds(id).max)<.0001,id)
    assert.equal(dst.material.name,src.material.name)
    assert.equal(dst.material.opacity,src.material.opacity)
    if(dst.material.name==='TiresBlack')assert(dst.material.map)
    if(dst.material.name==='GlassHead')assert(dst.material.normalMap)
    for(const key of ['map','normalMap','roughnessMap','metalnessMap','bumpMap']){
      assert.equal(dst.material[key]?.colorSpace,src.material[key]?.colorSpace)
    }
    const a=src.geometry.index.array,b=dst.geometry.index.array
    assert.equal(a.length,b.length)
    count+=a.length/3
    // Meshopt can rotate a triangle's vertices while preserving its winding.
    for(let i=0;i<a.length;i+=3){
      let same=false
      for(let j=0;j<3;j++)if(a[i]===b[i+j]&&a[i+1]===b[i+(j+1)%3]&&a[i+2]===b[i+(j+2)%3])same=true
      assert(same,name)
    }
    for(const [key,v] of Object.entries(src.geometry.attributes)){
      const w=dst.geometry.getAttribute(key)
      assert.equal(v.count,w.count)
      const limit=exact||file==='public'+files.high||key!=='normal'?0:.006
      for(let i=0;i<v.count;i++)for(let j=0;j<v.itemSize;j++)
        assert(Math.abs(v.getComponent(i,j)-w.getComponent(i,j))<=limit,name+' '+key)
    }
  }
  assert.equal(count,74844)
  for(const {marker} of services)assert(!rig.bounds(marker.part).isEmpty())
  const rest={hood:0,door:0,hatch:0,steer:0,roll:0,lights:0,wipers:0}
  for(const pose of [{...rest,hood:100,door:82,hatch:90,wipers:80},{...rest,steer:88,roll:-1224,lights:82},rest]){
    for(const r of [original,rig]){
      r.poseCar(pose)
      r.scene.updateMatrixWorld(true)
    }
    for(const [name,p] of rig.parts){
      const ref=original.parts.get(name).matrixWorld.elements
      assert(p.matrixWorld.elements.every((n,j)=>Math.abs(n-ref[j])<.0001),name)
    }
    for(const pos of ['FL','FR','RL','RR']){
      const hub=rig.bounds(pos+'Tires').getCenter(new Vector3())
      const drum=rig.bounds(pos+'Brake').getCenter(new Vector3())
      assert(hub.distanceTo(drum)<.06,'Brake detached at '+pos)
    }
    assert.equal(rig.bounds('Hood').max.y>1,!!pose.hood)
    assert.equal(rig.bounds('DoorL').max.x>1,!!pose.door)
    assert.equal(rig.bounds('Trunk').max.y>1,!!pose.hatch)
    assert.equal(rig.bounds('DoorR').max.x<0,true)
  }
  rig.dispose()
}
assert.equal(chooseTier({connection:{saveData:true}},false),'light')
assert.equal(chooseTier({},false),'balanced')
assert.equal(chooseTier({hardwareConcurrency:12,connection:{downlink:10}},false),'high')
const adjust=frameBudget()
let dpr=2
for(let i=0;i<20;i++)dpr=adjust(32,dpr,2)
assert.equal(dpr,1.75)
assert.equal(adjust(500,dpr,2),1.75)
for(let i=0;i<90;i++)dpr=adjust(16,dpr,2)
assert.equal(dpr,2)
console.log('Verified textures, connectivity, attributes, pivots, mounted poses and adaptive quality')
