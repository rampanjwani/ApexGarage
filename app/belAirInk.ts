import { Mesh, MeshStandardMaterial } from 'three'
import type { Raycaster } from 'three'
import {layer as partLayer, type BelAirRig} from './belAir'

// All parts share one clock. The sweep is in car space, so a single
// edge crosses the bonnet, glass, tires and decals even as the camera turns.
const ink = `
if (uInkTime < 3.35) {
  float t = uInkTime;
  vec3 n = normalize(normal);
  vec3 eye = normalize(vViewPosition);
  float rim = pow(1.0 - abs(dot(n, eye)), 2.0);
  float face = dot(reflect(-eye, n), normalize(vec3(-0.4, 0.84, 0.36)));
  float stripe = smoothstep(0.65, 0.77, face) + smoothstep(0.86, 0.95, rim);
  float light = dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1));
  float ridge = smoothstep(0.76, 0.95, light) * (0.32 + 0.68 * abs(n.y));
  // Advance one continuous front from the grille to the rear hatch.
  // The shaded shape appears first, then reflections, colour and decals.
  float track = clamp(.5 - vInkPos.z*.182 - vInkPos.y*.052 + vInkPos.x*.027, 0.0, 1.0);
  float localTime = t - 1.14*track;
  float relief = smoothstep(.32,1.47,localTime);
  float gloss = smoothstep(.61,1.35,localTime);
  float reveal = smoothstep(1.02,2.21,localTime);
  float glint = 1.0-smoothstep(.02,.37,abs(localTime-1.14));
  float silver = 1.0-smoothstep(.0,.18,abs(localTime-1.57));
  vec3 silhouette = mix(vec3(.76,.012,.075), vec3(1.), uClosing);
  vec3 base = vec3(.044,.023,.025) + light * vec3(.26,.18,.18);
  vec3 paint = mix(silhouette,base,relief);
  paint += vec3(1.0) * (stripe + ridge + .58*rim) * gloss * (.26+.89*glint+.54*silver);
  if (uWindshield > 0.0) {
    float band = vInkPos.x + vInkPos.y * 1.55 - .82 + .54*sin(2.65*t);
    float reflection = 1.0-smoothstep(.105,.21,abs(band)) +
                       .7*(1.0-smoothstep(.01,.028,abs(band-.25)));
    paint = mix(paint,vec3(1.0),reflection*smoothstep(.56,1.23,t));
  }
  gl_FragColor = mix(vec4(paint, 1.0), gl_FragColor, reveal);
}
if (uXray > 0.0) {
  float edge = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
  float shade = dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722));
  vec3 scan = vec3(.09 + .68 * shade) + vec3(.7) * edge;
  if (uLayer == 1.0) {
    scan = mix(vec3(.06,.07,.08), vec3(.98), edge);
    gl_FragColor.a *= mix(1.0, .085 + .68 * edge, uXray);
  } else if (uLayer == 2.0) {
    scan = vec3(.52 + .48 * shade, .035 + .14 * shade, .08 + .14 * shade) + edge * .76;
  }
  vec3 grey = vec3(dot(scan, vec3(.2126, .7152, .0722)));
  scan = mix(scan, mix(scan, grey, .62) * .72, uFocus);
  if (uLayer == 1.0) gl_FragColor.a *= 1. - .65 * uFocus;
  if (uHighlight > 0.) {
    // Preserve surface shading and give even transparent panels a visible rim.
    vec3 lightUp = mix(vec3(1., .16 + .38 * shade, .2 + .36 * shade), vec3(1.), smoothstep(.04, .48, edge));
    scan = mix(scan, lightUp, uHighlight);
    if (uLayer == 1.0) gl_FragColor.a = mix(gl_FragColor.a, max(gl_FragColor.a, .48 + .5 * edge), uHighlight);
  }
  gl_FragColor.rgb = mix(gl_FragColor.rgb, scan, uXray);
}
`


export function createPartPicker(rig:BelAirRig){
  const inside:Mesh[]=[],outside:Mesh[]=[]
  const labels=new Map<Mesh,{id:number,label:string}>()
  for(const {name,label,highlightId} of rig.catalog){
    const mesh=rig.parts.get(name)!.children[0] as Mesh
    const layer=partLayer(mesh.userData.part)===1?outside:inside
    layer.push(mesh)
    labels.set(mesh,{id:highlightId,label})
  }
  // Ignore the translucent skin unless the ray passes through a gap in the internals.
  const nearest=(ray:Raycaster,meshes:Mesh[])=>{
    const hit=ray.intersectObjects(meshes,false).find(({object})=>object.visible&&object.parent?.visible)
    return hit&&labels.get(hit.object as Mesh)
  }
  return (ray:Raycaster)=>nearest(ray,inside)??nearest(ray,outside)
}

export function inkClock(rig:BelAirRig) {
  const time={value:4}
  const closingInk={value:0}
  const xray={value:0}
  const focus={value:0}
  const highlights=new Map<number,{value:number}>()
  const shell: Array<()=>void>=[]
  for(const {name,highlightId} of rig.catalog){
    const group=rig.parts.get(name)!
    const material=(group.children[0] as Mesh).material as MeshStandardMaterial
    const highlight=highlights.get(highlightId)??{value:0}
    highlights.set(highlightId,highlight)
    const previous=material.onBeforeCompile
    const key=material.customProgramCacheKey()
    const glazing=material.name==='Glass'
    const layer={value:partLayer(group.userData.part)}
    const outer=layer.value===1
    if(outer){
      const {transparent,depthWrite,forceSinglePass}=material
      shell.push(()=>{
        material.forceSinglePass=(!transparent&&xray.value>0)||forceSinglePass
        material.transparent=xray.value>0||transparent
        material.depthWrite=xray.value===0&&depthWrite
      })
    }
    material.customProgramCacheKey=()=>key+(glazing?'-bel-air-glass-4':'-bel-air-ink-4')
    material.onBeforeCompile=(shader,renderer)=>{
      previous.call(material,shader,renderer)
      // Apply Blender Internal's material response before tone mapping.
      // Keep lamp emission independent of the surface reflectance.
      const legacy=material.userData.blender
      shader.uniforms.uDiffuseGain={value:legacy?.diffuseIntensity??1}
      shader.uniforms.uSpecularGain={value:legacy?.specular??1}
      shader.fragmentShader='uniform float uDiffuseGain, uSpecularGain;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>', `
        outgoingLight = totalDiffuse * uDiffuseGain + totalSpecular * uSpecularGain + totalEmissiveRadiance;
        #include <opaque_fragment>`)
      // Preserve the source tint and opacity in shade. Let reflected light
      // obscure the interior only where a bright softbox meets the pane.
      if(glazing)shader.fragmentShader=shader.fragmentShader.replace(
        '#include <opaque_fragment>', `
        float highlight = dot(totalSpecular, vec3(.2126, .7152, .0722));
        diffuseColor.a = mix(diffuseColor.a, 1.0, .88 * smoothstep(.45, 3.6, highlight));
        #include <opaque_fragment>`)
      shader.uniforms.uInkTime=time
      shader.uniforms.uClosing=closingInk
      shader.uniforms.uXray=xray
      shader.uniforms.uFocus=focus
      shader.uniforms.uHighlight=highlight
      shader.uniforms.uLayer=layer
      shader.uniforms.uWindshield={value:group.userData.part==='WindShield'?1:0}
      shader.vertexShader='varying vec3 vInkPos;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvInkPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      )
      shader.fragmentShader='varying vec3 vInkPos;\nuniform float uInkTime, uClosing, uWindshield, uXray, uLayer, uFocus, uHighlight;\n'+shader.fragmentShader.replace(
        '#include <dithering_fragment>', '#include <dithering_fragment>\n'+ink
      )
    }
  }
  return Object.assign(time,{closingInk,xray,focus,highlights,updateShell:()=>{for(const update of shell)update()}})
}
