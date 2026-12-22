import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, type RefObject } from 'react'
import { DoubleSide, FramebufferTexture, LinearFilter, Mesh, NoBlending, Scene, ShaderMaterial, Vector3 } from 'three'
import type { BelAirRig } from './belAir'

// The axle runs along X. Project the radius and tangent separately so each
// shutter sample follows the wheel in perspective, even at an oblique angle.
const vertexShader = `
uniform vec3 hub;
varying vec4 current;
varying vec4 radial;
varying vec4 tangentArc;
varying float radius;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  vec2 r = (modelMatrix * vec4(position, 1.0)).yz - hub.yz;
  mat4 vp = projectionMatrix * viewMatrix;
  current = gl_Position;
  radial = vp * vec4(0.0, r.x, r.y, 0.0);
  tangentArc = vp * vec4(0.0, -r.y, r.x, 0.0);
  radius = length(r);
}
`

const fragmentShader = `
uniform sampler2D frame;
uniform float shutter;
uniform float tireRadius;
varying vec4 current;
varying vec4 radial;
varying vec4 tangentArc;
varying float radius;

vec4 sampleArc(float angle) {
  vec4 projected = current + (cos(angle)-1.0)*radial + sin(angle)*tangentArc;
  return texture2D(frame, 0.5 + 0.5 * projected.xy / projected.w);
}

void main() {
  // Shorten the exposure near the tread where the tire curves out of sight.
  float edge = smoothstep(.74,1.0,radius/tireRadius);
  float arc = shutter * mix(1.0,.28,edge);
  vec4 center = sampleArc(0.0);
  vec3 sum = center.rgb;
  float count = 1.0;
  for(int i=1;i<=12;i++){
    float u = float(i)/12.0;
    float weight = 1.0 - 0.42*u*u;
    vec4 a = sampleArc(u*arc);
    vec4 b = sampleArc(-u*arc);
    // Ignore clear pixels and the bright bodywork beyond the dark tire.
    float limit = mix(1.1, max(.42,center.r+.18), edge);
    float wa = weight * step(.97,a.a) * step(a.r,limit);
    float wb = weight * step(.97,b.a) * step(b.r,limit);
    sum += wa*a.rgb + wb*b.rgb;
    count += wa+wb;
  }
  gl_FragColor = vec4(sum/count,center.a);
}
`

function createPass(rig:BelAirRig,width:number,height:number){
  const frame=new FramebufferTexture(width,height)
  frame.minFilter=frame.magFilter=LinearFilter
  const shutter={value:0}
  const overlay=new Scene()
  const materials=new Map<string,ShaderMaterial>()
  const copies:{source:Mesh,copy:Mesh}[]=[]
  for(const part of rig.parts.values()){
    const id=part.userData.part
    if(!/^[FR][LR](Tires|Wheels)$/.test(id))continue
    const tire=id.slice(0,2)+'Tires'
    let material=materials.get(tire)
    if(!material){
      const bounds=rig.bounds(tire)
      material=new ShaderMaterial({
        vertexShader,fragmentShader,depthWrite:false,side:DoubleSide,
        blending:NoBlending,toneMapped:false,
        uniforms:{frame:{value:frame},shutter,hub:{value:bounds.getCenter(new Vector3())},
          tireRadius:{value:(bounds.max.y-bounds.min.y)/2}}
      })
      materials.set(tire,material)
    }
    const source=part.children[0] as Mesh
    const copy=new Mesh(source.geometry,material)
    copy.matrixAutoUpdate=false
    overlay.add(copy)
    copies.push({source,copy})
  }
  return {frame,shutter,overlay,copies,dispose(){
    frame.dispose()
    materials.forEach(m=>m.dispose())
  }}
}

type Props = {rig:BelAirRig, shot:RefObject<{speed:number}>}

export default function WheelBlur({rig,shot}:Props){
  const {gl,size,viewport}=useThree()
  const pass=useMemo(()=>createPass(rig,gl.domElement.width,gl.domElement.height),
    [rig,gl,size.width,size.height,viewport.dpr])
  useEffect(()=>()=>pass.dispose(),[pass])

  // Preserve the normal render and its depth buffer. Only fragments of the
  // rotating geometry visible through the arches receive the second pass.
  useFrame(({gl,scene,camera})=>{
    gl.render(scene,camera)
    if(shot.current.speed<.01)return
    gl.copyFramebufferToTexture(pass.frame)
    pass.shutter.value=.58*shot.current.speed
    for(const {copy,source} of pass.copies)copy.matrix.copy(source.matrixWorld)
    const clear=gl.autoClear
    gl.autoClear=false
    try{gl.render(pass.overlay,camera)}
    finally{gl.autoClear=clear}
  },1)
  return null
}
