// Run after export-bel-air.py. Positions are in metres, +Z forward, +Y up.
import { readFileSync, writeFileSync } from 'node:fs'
import { CylinderGeometry, Color, SRGBColorSpace, LatheGeometry, Vector2 } from 'three'
import sharp from 'sharp'

const source=JSON.parse(readFileSync('.bench/bel-air.json'))
const {materials,loose}=JSON.parse(readFileSync('.bench/bel-air-settings.json'))
const doc={
  extras:{looseGeometry:loose},
  asset:{version:'2.0',copyright:'1956 Chevrolet Bel Air Convertible by kxlexk, CC BY 3.0, https://blendswap.com/blend/4405. Converted and adapted for Apex 47 Garage.'},
  scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],textures:[],images:[],
  accessors:[],bufferViews:[],buffers:[],extensionsUsed:[]
}
const chunks=[]
let offset=0
function append(bytes,target){
  const pad=(-bytes.length)&3
  chunks.push(bytes,Buffer.alloc(pad))
  doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target})
  offset+=bytes.length+pad
  return doc.bufferViews.length-1
}
function accessor(data,n){
  // Each section is well below the WebGL 16-bit primitive restart index.
  if(n===1&&data.some(i=>i<0||i>=65535))throw Error('Index exceeds section limit')
  const typed=n===1?new Uint16Array(data):new Float32Array(data)
  const a={bufferView:append(Buffer.from(typed.buffer),n===1?34963:34962),
    componentType:n===1?5123:5126,count:data.length/n,type:['','SCALAR','VEC2','VEC3'][n]}
  if(n===3){
    a.min=[Infinity,Infinity,Infinity]
    a.max=[-Infinity,-Infinity,-Infinity]
    typed.forEach((v,i)=>{a.min[i%3]=Math.min(a.min[i%3],v);a.max[i%3]=Math.max(a.max[i%3],v)})
  }
  doc.accessors.push(a)
  return doc.accessors.length-1
}
// The original strips_hl image was external. Keep the fluted lens fallback.
async function normalMap(name,height){
  const size=512, pixels=Buffer.alloc(size*size*3)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size,y=j/size
    const u=height(x-1/size,y)-height(x+1/size,y)
    const v=height(x,y+1/size)-height(x,y-1/size)
    const f=127/Math.hypot(u,v,1),at=3*(j*size+i)
    pixels[at]=128+u*f;pixels[at+1]=128+v*f;pixels[at+2]=128+f
  }
  const png=await sharp(pixels,{raw:{width:size,height:size,channels:3}}).png().toBuffer()
  return texture(name,png)
}
function texture(name,png){
  const id=doc.images.length
  doc.images.push({name,mimeType:'image/png',bufferView:append(png)})
  doc.textures.push({source:id})
  return {index:id}
}
const tau=2*Math.PI
const lens=await normalMap('headlamp', (x,y)=>.72*Math.sin(26*tau*x)+.17*Math.sin(9*tau*y))
const rubber=texture('stains1 + noise1',readFileSync('.bench/tires.png'))
// The legacy scene has colour management disabled. Translate display RGB
// to linear glTF factors. The rubber bake already includes its diffuse colour.
for(const [name,m] of Object.entries(materials)){
  const tire=name==='TiresBlack', chrome=name.startsWith('Chrome')
  const rgb=new Color().setRGB(...m.diffuse,SRGBColorSpace).toArray()
  const metallicFactor=chrome?1:m.mirror?m.reflect*.5:0
  // Convert the legacy highlight exponent to microfacet roughness.
  // Blender Internal adds a sharp mirror lobe to the specular highlight.
  const roughnessFactor=Math.pow(2/(m.hardness+2),.25)*(m.mirror?1-m.reflect:1)
  doc.materials.push({name,doubleSided:true,alphaMode:m.alpha<1?'BLEND':'OPAQUE',
    extras:{blender:m},normalTexture:name==='GlassHead'?lens:undefined,
    pbrMetallicRoughness:{baseColorFactor:[...(tire?[1,1,1]:rgb),m.alpha],
      baseColorTexture:tire?rubber:undefined,metallicFactor,roughnessFactor}})
}
for(const [name,color,metallicFactor,roughnessFactor] of [
  ['BrakeSteel',0x999899,.53,.46],['Hub',0xcec9c2,.62,.32]
]){
  doc.materials.push({name,doubleSided:true,
    pbrMetallicRoughness:{baseColorFactor:[...new Color(color).toArray(),1],metallicFactor,roughnessFactor}})
}
// Add drum brakes, backing plates, hubs and five studs at each wheel.
// Keep the cutaway assembly on the steering spindle when the wheel fades.
for(const end of ['F','R'])for(const side of ['L','R']){
  const s=side==='L'?1:-1,z=end==='F'?1.671:-1.25
  const drums=new Map()
  function cylinder(mat,x,radius,width,y=0,dz=0,segments=48){
    const geo=new CylinderGeometry(radius,radius,width,segments).rotateZ(Math.PI/2).translate(x*s,.385+y,z+dz)
    add(mat,geo)
  }
  function add(mat,geo){
    if(!drums.has(mat))drums.set(mat,[end+side+'Brake',mat,[],[],[]])
    const [,,v,n,i]=drums.get(mat)
    for(const j of geo.index.array)i.push(j+v.length/3)
    v.push(...geo.attributes.position.array);n.push(...geo.attributes.normal.array)
  }
  cylinder('gray040',.626,.166,.025)
  // Turn a stepped, bevelled iron casting around the axle.
  const profile=[[.159,.63],[.159,.708],[.158,.715],[.154,.722],[.15,.724],
    [.146,.724],[.143,.72],[.137,.72],[.134,.724],[.115,.724],[.105,.728],
    [.096,.732],[.087,.732],[.084,.735],[.077,.735],[.001,.735]]
  add('BrakeSteel',new LatheGeometry(profile.map(p=>new Vector2(...p)),64)
    .rotateZ(-s*Math.PI/2).translate(0,.385,z))
  for(let i=0;i<5;i++)cylinder('BrakeSteel',.646+.013*i,.163,.005)
  cylinder('Hub',.737,.078,.012)
  cylinder('gray040',.744,.05,.004)
  cylinder('BrakeSteel',.75,.045,.034)
  cylinder('Hub',.766,.035,.008)
  cylinder('Chrome1',.774,.029,.012)
  for(let i=0;i<5;i++)cylinder('gray040',.744,.014,.004,.062*Math.sin(i*tau/5),.062*Math.cos(i*tau/5),20)
  for(let i=0;i<5;i++)cylinder('Hub',.762,.009,.034,.062*Math.sin(i*tau/5),.062*Math.cos(i*tau/5),6)
  source.push(...drums.values())
}
// Reuse the matching front wheel as a spare lying flat on the trunk carpet.
for(const [name,mat,v,n,i,uv] of source.filter(([id])=>/^FL(Tires|Wheels)$/.test(id))){
  const pos=[],normal=[]
  for(let j=0;j<v.length;j+=3){
    pos.push(.385-v[j+1],v[j]-.74+.744,v[j+2]-1.671-1.74)
    normal.push(-n[j+1],n[j],n[j+2])
  }
  source.push(['Spare',mat,pos,normal,i,uv])
}
for(const [part,mat,v,n,indices,uv] of source){
  const material=doc.materials.findIndex(m=>m.name===mat)
  if(material===-1)throw Error(mat)
  const attributes={POSITION:accessor(v,3),NORMAL:accessor(n,3)}
  if(uv?.length){
    if(uv.length*3!==v.length*2)throw Error('UV count '+part)
    attributes.TEXCOORD_0=accessor(uv,2)
  }else if(mat==='GlassHead'){
    // The two smaller signal lenses never had UVs in the source.
    const projected=[]
    for(let j=0;j<v.length;j+=3)projected.push(v[j]*5,v[j+1]*5)
    attributes.TEXCOORD_0=accessor(projected,2)
  }else if(mat==='TiresBlack')throw Error('Missing tire bake UVs')
  const mesh=doc.meshes.length
  doc.meshes.push({primitives:[{attributes,indices:accessor(indices,1),material}]})
  doc.scenes[0].nodes.push(mesh)
  doc.nodes.push({name:part+'_'+mesh,mesh,extras:{part}})
}
doc.buffers.push({byteLength:offset})
const json=Buffer.from(JSON.stringify(doc))
const size=(json.length+3)&~3
const header=Buffer.alloc(size+28,32)
header.write('glTF')
header.writeUInt32LE(2,4)
header.writeUInt32LE(header.length+offset,8)
header.writeUInt32LE(size,12)
header.write('JSON',16)
json.copy(header,20)
header.writeUInt32LE(offset,20+size)
header.write('BIN\0',24+size)
writeFileSync('models/Bel Air/Bel-Air.glb',Buffer.concat([header,...chunks]))
console.log(doc.nodes.length,'mesh sections',source.reduce((n,row)=>n+row[4].length/3,0),'triangles')
