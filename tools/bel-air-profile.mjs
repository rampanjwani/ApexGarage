// Render only the coverage of the first camera pose for the loading screen.
// This uses the same rig and projection as BelAirStage, without texture decoding.
import {readFileSync} from 'node:fs'
import {PerspectiveCamera, Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import sharp from 'sharp'
const {createBelAir,ground}=await import('../app/belAir.ts')
const root='models/Bel Air/'
const bytes=readFileSync(root+'Bel-Air.glb')
const end=20+bytes.readUInt32LE(12)
const doc=JSON.parse(bytes.subarray(20,end))
for(const mesh of doc.meshes)for(const prim of mesh.primitives)delete prim.material
delete doc.images
delete doc.textures
delete doc.materials
doc.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(end+8).toString('base64')
global.ProgressEvent=class{}
const {scene}=await new GLTFLoader().parseAsync(JSON.stringify(doc),'')
const rig=createBelAir(scene,()=>{})
rig.poseCar({roll:-1620,steer:0,hood:0,door:0,hatch:0,lights:0,wipers:0})
rig.scene.updateMatrixWorld(true)
const width=4096,height=2048
const h=89*Math.PI/180,v=2*Math.PI/180,d=17.9
const cam=new PerspectiveCamera(360/Math.PI*Math.atan(4/d),2,.03,100)
cam.position.set(Math.sin(h)*Math.cos(v),Math.sin(v),Math.cos(h)*Math.cos(v)).multiplyScalar(d)
cam.setViewOffset(width,height,-width*Math.sin(h*2)*.072,0,width,height)
cam.lookAt(0,0,0)
cam.updateMatrixWorld()
const pixels=Buffer.alloc(width*height)
function triangle(a,b,c){
  const left=Math.floor(Math.min(a.x,b.x,c.x)),right=Math.ceil(Math.max(a.x,b.x,c.x))
  const top=Math.floor(Math.min(a.y,b.y,c.y)),bottom=Math.ceil(Math.max(a.y,b.y,c.y))
  const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y
  const area=dx*ey-ex*dy
  if(!area)return
  for(let y=top;y<=bottom;y++){
    for(let x=left;x<=right;x++){
      const u=((x-a.x)*ey-(y-a.y)*ex)/area
      const v=((y-a.y)*dx-(x-a.x)*dy)/area
      if(u>=0&&v>=0&&u+v<=1)pixels[y*width+x]=255
    }
  }
}
rig.scene.traverse(mesh=>{
  if(!mesh.isMesh)return
  const {attributes:{position},index}=mesh.geometry
  const verts=Array.from({length:position.count},(_,i)=>{
    const p=new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).project(cam)
    return {x:(p.x+1)*width/2,y:(1-p.y)*height/2}
  })
  for(let i=0;i<index.count;i+=3)triangle(verts[index.array[i]],verts[index.array[i+1]],verts[index.array[i+2]])
})
const rgba=Buffer.alloc(width*height*4)
for(let i=0;i<pixels.length;i++)if(pixels[i])rgba.writeUInt32BE(0xc20313ff,4*i)
await sharp(rgba,{raw:{width,height,channels:4}}).resize(width/2)
  .png({palette:true}).toFile(root+'launch-profile.png')
const point=rig.bounds('RLTires').getCenter(new Vector3())
point.y=ground
point.project(cam)
console.log('Rear tire origin in vw relative to center:',point.x*50,-point.y*25)

