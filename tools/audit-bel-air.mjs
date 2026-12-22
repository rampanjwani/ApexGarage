// Compare Blender render faces to the base GLB, then follow each index through
// Meshopt. Do not rely on the exporter’s part classifier or on totals alone.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {Color,SRGBColorSpace} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import {headlamp} from './bel-air-optics.mjs'
import sharp from 'sharp'
import {createBelAir} from '../app/belAir.ts'

const dir='models/Bel Air/'
const source=JSON.parse(readFileSync('.bench/bel-air-source.json'))
const browser=JSON.parse(readFileSync('.bench/bel-audit/browser.json'))
const digest=data=>createHash('sha256').update(data).digest('hex')
assert.equal(source.source,digest(readFileSync(dir+readdirSync(dir).find(f=>f.endsWith('.blend')))))
const csv=(file,rows)=>writeFileSync(dir+file+'.csv',rows.map(row=>row.map(cell=>'"'+String(cell??'').replaceAll('"','""')+'"').join(',')).join('\n')+'\n')
globalThis.self=globalThis
globalThis.ProgressEvent=class{}
globalThis.createImageBitmap=async blob=>{
  const {info,data}=await sharp(Buffer.from(await blob.arrayBuffer())).removeAlpha().raw().toBuffer({resolveWithObject:true})
  return {width:info.width,height:info.height,pixels:digest(data)}
}
async function read(path,assets){
  const data=readFileSync(path)
  if(assets)assert.equal(digest(data),assets[path.slice(6)])
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.manager.setURLModifier(url=>{
    if(!url.endsWith('.bin'))return url
    const buf=readFileSync('public/bel-air/'+url)
    assert.equal(digest(buf),assets['/bel-air/'+url])
    return 'data:application/octet-stream;base64,'+buf.toString('base64')
  })
  const {scene,parser}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  const rig=createBelAir(scene,()=>{})
  rig.poseCar({steer:0,hood:0,roll:0,wipers:0,hatch:0,lights:0,door:0})
  rig.scene.updateMatrixWorld(true)
  const meshes=new Map(),maps=new Map(),pixels={}
  rig.scene.traverseVisible(m=>{
    if(!m.isMesh)return
    assert(m.material.visible&&m.material.opacity>0)
    assert(maxDiff(m.matrixWorld.elements,rig.scene.matrixWorld.elements)<1e-12,m.name+' displaced at rest')
    assert.equal(m.geometry.drawRange.start,0)
    assert(m.geometry.drawRange.count>=m.geometry.index.count)
    meshes.set(m.name,m)
    const texture=m.material.normalMap??m.material.map
    if(texture){
      const {width,height}=texture.image
      pixels[m.material.name]=texture.image.pixels
      maps.set(m.material.name,width+'x'+height)
    }
  })
  assert.equal(meshes.size,parser.json.meshes.length)
  return {meshes,pixels,loose:parser.json.extras.looseGeometry,materials:parser.json.materials,targets:new Set(rig.catalog.map(p=>p.highlightId)).size,maps:Object.fromEntries(maps)}
}

const base=await read(dir+'Bel-Air.glb')
const lensPixels=digest(await sharp(await headlamp()).raw().toBuffer())
const tireBake=await sharp('.bench/tires.png').removeAlpha().raw().toBuffer()
assert.equal(base.pixels.TiresBlack,digest(tireBake))
for(const m of source.materials){
  if(m.name==='floor1')continue
  const web=base.materials.find(w=>w.name===m.name)
  for(const [key,value] of Object.entries(web.extras.blender))assert.deepEqual(value,m[key],m.name+' '+key)
  const color=web.pbrMetallicRoughness.baseColorFactor
  assert.equal(color[3],m.alpha)
  if(m.name!=='TiresBlack'){
    const rgb=new Color().fromArray(color).getRGB({},SRGBColorSpace)
    assert(maxDiff([rgb.r,rgb.g,rgb.b],m.diffuse)<.00001,m.name)
  }
}
const sources=new Map(),matches=[],matCounts=new Map()
const key=(mat,a,b,c)=>mat+'|'+[a+';'+b+';'+c,b+';'+c+';'+a,c+';'+a+';'+b].sort()[0]
for(const o of source.objects){
  const {positions,corners}=o.render
  o.parts=new Set()
  o.matched=0
  assert.equal(corners.length,o.render.triangles)
  assert.equal(o.preview.geometryHash,o.render.geometryHash)
  const extra=base.loose[o.name]
  assert.deepEqual(extra?.edges.map(edge=>edge.map(i=>extra.positions[i]))??[],o.render.looseLines)
  assert.deepEqual(extra?.points.map(i=>extra.positions[i])??[],o.render.loosePoints)
  for(const [face,[slot,idx,normals]] of corners.entries()){
    const mat=o.materials[slot]
    matCounts.set(mat,(matCounts.get(mat)??0)+1)
    const v=idx.map(i=>positions[i].join())
    const k=key(mat,...v)
    if(!sources.has(k))sources.set(k,[])
    sources.get(k).push({o,v,normals,uv:o.render.triangleUV?.[face]})
  }
}
function xyz(attr,i){return [attr.getX(i),attr.getY(i),attr.getZ(i)]}
function maxDiff(v,w){return Math.max(...v.map((n,i)=>Math.abs(n-w[i])))}
const add={},webCounts=new Map(),byPart=new Map(),uv=new Set()
let unmatched=0,maxBaseNormal=0,baseVertices=0,total=0
for(const [name,m] of base.meshes){
  const id=m.userData.part, mat=m.material.name
  const {attributes:{position,normal,uv:tex},index}=m.geometry
  const added=/^(Spare|[FR][LR]Brake)$/.test(id)
  if(!byPart.has(id))byPart.set(id,{triangles:0,materials:new Set(),sources:new Set()})
  const part=byPart.get(id)
  part.triangles+=index.count/3
  part.materials.add(mat)
  total+=index.count/3
  baseVertices+=position.count
  if(added){add[id]=(add[id]??0)+index.count/3; continue}
  webCounts.set(mat,(webCounts.get(mat)??0)+index.count/3)
  if(id.startsWith('HeadLightG'))for(let j=0;j<tex.count;j++)uv.add([tex.getX(j),tex.getY(j)].join())
  for(let i=0;i<index.count;i+=3){
    const ids=Array.from(index.array.subarray(i,i+3))
    const pos=ids.map(j=>xyz(position,j).join())
    const bucket=sources.get(key(mat,...pos))
    if(!bucket?.length){unmatched++;continue}
    // Resolve duplicate or degenerate faces using split corner normals.
    let best=Infinity,choice,srcNormals,rotation
    for(const [n,candidate] of bucket.entries())for(let shift=0;shift<3;shift++){
      if(!pos.every((p,j)=>candidate.v[(j+shift)%3]===p))continue
      const ns=ids.map((_,j)=>candidate.normals[(j+shift)%3])
      const err=Math.max(...ids.map((v,j)=>maxDiff(xyz(normal,v),ns[j])))
      if(err<best){best=err;choice=n;srcNormals=ns;rotation=shift}
    }
    const {o,uv:coords}=bucket.splice(choice,1)[0]
    if(coords)ids.forEach((v,j)=>assert.deepEqual([tex.getX(v),tex.getY(v)],coords[(j+rotation)%3]))
    maxBaseNormal=Math.max(maxBaseNormal,best)
    o.parts.add(id)
    o.matched++
    part.sources.add(o.name)
    matches.push({name,ids,srcNormals,object:o.name})
  }
}
const missing=source.objects.filter(o=>o.matched!==o.render.triangles)
console.log({total,baseVertices,sourceMatched:matches.length,unmatched,maxBaseNormal,missing:missing.map(o=>[o.name,o.render.triangles-o.matched]),add,assemblies:byPart.size,hover:base.targets,baseMaps:base.maps})
assert.equal(missing.length+unmatched,0)
assert.equal(maxBaseNormal,0)
function flat(attr,ids){
  const [a,b,c]=ids.map(i=>xyz(attr,i))
  const [x,y,z]=b.map((v,i)=>v-a[i])
  const [u,v,w]=c.map((n,i)=>n-a[i])
  return y*w===z*v&&z*u===x*w&&x*v===y*u
}
assert.deepEqual(matCounts,webCounts)
assert.deepEqual(browser.map(b=>b.tier),['light','balanced','high'])
const metrics=[]
for(const {tier,assets} of browser){
  const file=Object.keys(assets).find(p=>p.endsWith('.glb'))
  const web=await read('public'+file,assets)
  assert.deepEqual(web.materials,base.materials)
  assert.deepEqual(web.loose,base.loose)
  if(tier==='high')assert.deepEqual(web.pixels,{...base.pixels,GlassHead:lensPixels})
  assert.equal(web.meshes.size,base.meshes.size)
  let maxNormal=0,maxPosition=0,changed=0,triangles=0
  for(const [name,m] of web.meshes){
    const ref=base.meshes.get(name)
    assert.equal(m.userData.part,ref.userData.part)
    assert.equal(m.material.name,ref.material.name)
    assert.deepEqual(m.geometry.attributes.uv?.array,ref.geometry.attributes.uv?.array)
    const a=ref.geometry.index.array,b=m.geometry.index.array
    assert.equal(a.length,b.length)
    triangles+=a.length/3
    for(let j=0;j<a.length;j+=3){
      assert([0,1,2].some(s=>[0,1,2].every(t=>a[j+t]===b[j+(t+s)%3])),name+' lost topology')
    }
  }
  const collapsed={},originalFlat={},reopened={}
  for(const {name,ids,srcNormals,object} of matches){
    const mesh=web.meshes.get(name)
    const {normal,position}=mesh.geometry.attributes
    const original=base.meshes.get(name).geometry.attributes.position
    const before=flat(original,ids),after=flat(position,ids)
    if(before)originalFlat[object]=(originalFlat[object]??0)+1
    if(before&&!after)reopened[object]=(reopened[object]??0)+1
    if(!before&&after)collapsed[object]=(collapsed[object]??0)+1
    let delta=0
    for(const [j,v] of ids.entries()){
      delta=Math.max(delta,maxDiff(xyz(position,v),xyz(original,v)))
      maxNormal=Math.max(maxNormal,maxDiff(xyz(normal,v),srcNormals[j]))
    }
    if(delta>0)changed++
    maxPosition=Math.max(maxPosition,delta)
  }
  assert.equal(maxPosition,0)
  if(tier==='high')assert.equal(maxNormal,0)
  assert.deepEqual(collapsed,{})
  metrics.push({tier,triangles,changed,originalFlat,collapsed,reopened,maxPosition,maxNormal,maps:web.maps})
}
const head=source.objects.find(o=>o.name.endsWith(' HeadLightG'))
const sourceUV=new Set(head.render.sourceUVs.map(uv=>uv.join()))
console.log(metrics,{sourceUV:sourceUV.size,webUV:uv.size,shared:[...sourceUV].filter(t=>uv.has(t)).length})
const list=s=>[...s].sort().join(' | ')
csv('Bel-Air-objects',[
  ['Blender object','Source type','Source data','Raw mesh vertices','Raw faces','Render vertices','Render faces','Loose edges','Vertices outside faces','Render triangles','Matched triangles in each tier','Missing index triangles',...metrics.map(t=>t.tier+' newly collapsed triangles'),'Zero-area in source','Web assembly IDs','Modifiers baked','UV layers'],
  ...source.objects.map(o=>[o.name,o.kind,o.mesh,o.raw?.vertices,o.raw?.faces,o.render.vertices,o.render.faces,o.render.looseEdges,o.render.vertices-o.render.faceVertices,o.render.triangles,o.matched,o.render.triangles-o.matched,...metrics.map(t=>t.collapsed[o.name]??0),o.render.degenerate,list(o.parts),list(o.modifiers),list(o.render.uvs)])])
csv('Bel-Air-assemblies',[
  ['Assembly','Web triangles','Materials','Blender objects supplying faces'],
  ...Array.from(byPart,([id,p])=>[id,p.triangles,list(p.materials),p.sources.size?list(p.sources):id==='Spare'?'Extra copy of FL wheel and tire':'Added brake geometry'])])
csv('Bel-Air-materials',[
  ['Blender material','Source car triangles','Matched web triangles','Source diffuse RGB','Source alpha','Legacy texture slots','Web base color RGBA','Web metallic','Web roughness','Web detail map','Status'],
  ...source.materials.map(m=>{
    const web=base.materials.find(w=>w.name===m.name)
    const p=web?.pbrMetallicRoughness
    return [m.name,matCounts.get(m.name)??0,webCounts.get(m.name)??0,m.diffuse.map(n=>n.toFixed(4)).join(' '),m.alpha.toFixed(3),
      m.textures.map(t=>t.name+' '+(t.image??t.type)).join(' | '),p?.baseColorFactor.map(n=>n.toFixed(4)).join(' '),p?.metallicFactor,p?.roughnessFactor,
      web?.normalTexture?'Pressed glass (procedural)':p?.baseColorTexture?'Blender stains1 + noise1 bake':'',web?'Legacy to PBR':'Scene floor omitted']
  }),
  ...base.materials.filter(w=>!source.materials.some(m=>m.name===w.name)).map(w=>[w.name,0,0,'','','',w.pbrMetallicRoughness.baseColorFactor.map(n=>n.toFixed(4)).join(' '),w.pbrMetallicRoughness.metallicFactor,w.pbrMetallicRoughness.roughnessFactor,'','Added for brakes'])])
csv('Bel-Air-tiers',[
  ['Tier','Browser viewport','GLB SHA256','Total triangles','Source index triangles','Original zero-area','New zero-area','Maximum position component error (m)','Maximum normal component error','Lens map','Tire map','Service markers'],
  ...metrics.map((m,i)=>{
    const {width,height,assets,markers}=browser[i]
    return [m.tier,width+'x'+height,assets[Object.keys(assets).find(f=>f.endsWith('.glb'))],m.triangles,matches.length,
      Object.values(m.originalFlat).reduce((a,b)=>a+b,0),Object.values(m.collapsed).reduce((a,b)=>a+b,0),m.maxPosition,m.maxNormal,
      m.maps.GlassHead,m.maps.TiresBlack,markers.length]
  })])
console.log('Zero-use materials',source.materials.filter(m=>!matCounts.get(m.name)).map(m=>m.name))
console.log('Face counts',Object.fromEntries(matCounts))
