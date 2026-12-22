// Build one model per tier. No Blender or network access required.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {headlamp,studioMaps} from './bel-air-optics.mjs'
import sharp from 'sharp'
import {MeshoptEncoder as encoder,MeshoptDecoder as decoder} from 'meshoptimizer'

const root='models/Bel Air/'
const bytes=readFileSync(root+'Bel-Air.glb')
const profile=readFileSync(root+'launch-profile.png')
const digest=(...inputs)=>inputs.reduce((h,input)=>h.update(input),createHash('sha256')).digest('hex')
const hdr=readFileSync(root+'studio_small_08_1k.hdr')
const signature=digest(bytes,profile,hdr,readFileSync('tools/bel-air-optics.mjs'),readFileSync(import.meta.filename),readFileSync('app/belAir.ts'),readFileSync('package-lock.json'))
const manifest='app/bel-air-assets.json'
const previous=existsSync(manifest)?JSON.parse(readFileSync(manifest)):null
const exact=process.argv.includes('--lossless')
if(!exact&&previous?.signature===signature&&[...Object.values(previous.files),...Object.values(previous.textures).flat()].every(path=>existsSync('public'+path))){
  console.log('Bel Air assets up to date')
  process.exit(0)
}
mkdirSync('public/bel-air',{recursive:true})
const files={}
const lens=await headlamp()
const textures={light:[],balanced:[],high:[]}
function publish(key,ext,content){
  const path='/bel-air/'+key+'-'+digest(content).slice(0,16)+'.'+ext
  writeFileSync('public'+path,content)
  files[key]=path
}
await Promise.all([encoder.ready,decoder.ready])
const end=20+bytes.readUInt32LE(12)
const original=JSON.parse(bytes.subarray(20,end))
original.asset.generator='Apex 47 Garage'
function view(i){
  const {byteOffset=0,byteLength}=original.bufferViews[i]
  return bytes.subarray(end+8+byteOffset,end+8+byteOffset+byteLength)
}
const indexBuffers=new Map()
for(const mesh of original.meshes){
  const index=mesh.primitives[0].indices
  indexBuffers.set(index,view(original.accessors[index].bufferView))
}

function pack(doc,binary){
  const json=Buffer.from(JSON.stringify(doc))
  const size=(json.length+3)&~3
  const header=Buffer.alloc(size+28,32)
  const data=Buffer.concat(binary)
  header.write('glTF')
  header.writeUInt32LE(2,4)
  header.writeUInt32LE(header.length+data.length,8)
  header.writeUInt32LE(size,12)
  header.write('JSON',16)
  json.copy(header,20)
  header.writeUInt32LE(data.length,20+size)
  header.write('BIN\0',24+size)
  return Buffer.concat([header,data])
}
async function texture(image,tier){
  const input=image.name==='headlamp'?lens:view(image.bufferView)
  if(tier==='lossless'){
    const png=await sharp(input).png({compressionLevel:9,adaptiveFiltering:true}).toBuffer()
    if(png.length>=input.length)return input
    assert.deepEqual(await sharp(png).ensureAlpha().raw().toBuffer(),await sharp(input).ensureAlpha().raw().toBuffer())
    return png
  }
  if(tier==='high')return sharp(input).webp({lossless:true,effort:5}).toBuffer()
  const cap={high:512,balanced:384,light:256}[tier]
  return sharp(input).resize({width:cap,height:cap,fit:'inside',withoutEnlargement:true})
    .webp({quality:90,alphaQuality:100,smartSubsample:true,effort:4}).toBuffer()
}
async function build(tier){
  const doc=structuredClone(original)
  const binary=[]
  let offset=0,fallback=0
  function append(data){
    const ref={buffer:0,byteOffset:offset,byteLength:data.length}
    const pad=(-data.length)&3
    binary.push(data,Buffer.alloc(pad))
    offset+=data.length+pad
    return ref
  }
  const lossless=tier==='lossless'
  const compressed='EXT_meshopt_compression'
  const required=[compressed]
  const compactNormals=tier==='light'||tier==='balanced'
  if(!lossless)required.push('EXT_texture_webp')
  if(compactNormals)required.push('KHR_mesh_quantization')
  doc.extensionsRequired=required
  doc.extensionsUsed.push(...required)
  const roles=new Map()
  for(const m of doc.meshes)for(const [key,i] of Object.entries(m.primitives[0].attributes))roles.set(i,key)
  for(const [i,a] of doc.accessors.entries()){
    const role=roles.get(i)
    const indices=indexBuffers.has(i)
    const raw=indexBuffers.get(i)??view(a.bufferView)
    const count=a.count
    let stride=raw.length/count,source=raw,filter
    const mode=indices?(lossless?'INDICES':'TRIANGLES'):'ATTRIBUTES'
    // Position quantization collapses tiny dashboard faces. Use reversible
    // compression for all positions and UVs, with optional compact normals.
    if(compactNormals&&role==='NORMAL'){
      const floats=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4)
      const vectors=new Float32Array(count*4)
      for(let v=0;v<count;v++)vectors.set(floats.subarray(v*3,v*3+3),v*4)
      filter='OCTAHEDRAL'
      stride=8
      source=encoder.encodeFilterOct(vectors,count,stride,tier==='light'?10:13)
      a.normalized=true
      a.componentType=5122
    }
    const encoded=encoder.encodeGltfBuffer(source,count,stride,mode)
    const decoded=new Uint8Array(count*stride)
    decoder.decodeGltfBuffer(decoded,count,stride,encoded,mode,filter)
    if(lossless||(!indices&&!filter))assert(Buffer.from(decoded).equals(raw))
    doc.bufferViews[a.bufferView]={buffer:1,byteOffset:fallback,byteLength:decoded.length,
      byteStride:indices?undefined:stride,target:indices?34963:34962,
      extensions:{[compressed]:{...append(encoded),byteStride:stride,count,mode,filter}}}
    fallback+=(decoded.length+3)&~3
  }
  const geometry=offset
  // Private browsing caches may reject large entries. Keep each texture pack
  // small enough to reuse, and request it alongside the geometry.
  const packs=[]
  let chunks=[],length=0
  function flush(){
    if(!length)return
    const data=Buffer.concat(chunks)
    const uri='maps-'+digest(data).slice(0,16)+'.bin'
    writeFileSync('public/bel-air/'+uri,data)
    packs.push({uri,byteLength:length})
    textures[tier].push('/bel-air/'+uri)
    chunks=[]
    length=0
  }
  for(const image of doc.images){
    const data=await texture(image,tier)
    if(lossless||tier==='light')doc.bufferViews[image.bufferView]=append(data)
    else{
      if(length+data.length>3800000)flush()
      doc.bufferViews[image.bufferView]={buffer:2+packs.length,byteOffset:length,byteLength:data.length}
      const pad=(-data.length)&3
      chunks.push(data,Buffer.alloc(pad))
      length+=data.length+pad
    }
    if(!lossless)image.mimeType='image/webp'
  }
  flush()
  if(!lossless)for(const t of doc.textures){
    t.extensions={EXT_texture_webp:{source:t.source}}
    delete t.source
  }
  doc.buffers=[{byteLength:offset},{byteLength:fallback,extensions:{[compressed]:{fallback:true}}},...packs]
  const glb=pack(doc,binary)
  const external=packs.reduce((sum,p)=>sum+p.byteLength,0)
  console.log(tier,{bytes:glb.length+external,geometry,textures:offset-geometry+external})
  if(lossless){
    mkdirSync('.bench',{recursive:true})
    writeFileSync('.bench/bel-air-lossless.glb',glb)
  }else publish(tier,'glb',glb)
}
if(exact)await build('lossless')
else{
  publish('profile','png',profile)
  const studio=studioMaps(hdr)
  for(const tier of ['light','balanced','high']){
    publish('studio-'+tier,'webp',await studio(tier))
    await build(tier)
  }
  writeFileSync(manifest,JSON.stringify({signature,files,textures},null,2)+'\n')
}
