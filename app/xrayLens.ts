import { DepthTexture, DoubleSide, FramebufferTexture, Matrix4, Mesh, MeshDepthMaterial,
  NoBlending, PlaneGeometry, ShaderMaterial, Vector2, Vector4, WebGLRenderTarget } from 'three'
import type { Camera, Object3D, Scene, WebGLRenderer } from 'three'

// Both passes use the same camera and output color space. Copy only the
// square around the lens, then blend their premultiplied color and alpha.
export function createLens(){
  const origin=new Vector2(),center=new Vector2(),saved=new Vector4()
  const plain=new FramebufferTexture(1,1),scan=new FramebufferTexture(1,1)
  const surface=new WebGLRenderTarget(1,1,{depthTexture:new DepthTexture(1,1)})
  const depthMaterial=new MeshDepthMaterial({side:DoubleSide,colorWrite:false})
  const frame=new Vector2(),inverse=new Matrix4()
  const radius={value:0},amount={value:0}
  const quad=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    uniforms:{plain:{value:plain},scan:{value:scan},origin:{value:origin},center:{value:center},radius,amount,
      surface:{value:surface.depthTexture},frame:{value:frame},invProjection:{value:inverse}},
    depthTest:false,depthWrite:false,blending:NoBlending,toneMapped:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D plain,scan,surface;
      uniform vec2 origin,center,frame;
      uniform mat4 invProjection;
      uniform float radius,amount;
      vec3 positionAt(vec2 pixel,float depth){
        vec4 p=invProjection*vec4(pixel/frame*2.-1.,depth*2.-1.,1.);
        return p.xyz/p.w;
      }
      void main(){
        vec2 size=vec2(textureSize(plain,0));
        vec2 uv=(gl_FragCoord.xy-origin)/size;
        float z=texture2D(surface,uv).r;
        float anchorZ=texture2D(surface,(center-origin)/size).r;
        vec4 base=texture2D(plain,uv);
        if(z>=1. || anchorZ>=1.){gl_FragColor=base;return;}
        // Intersect the visible bodywork with a sphere centered on the surface.
        vec3 anchor=positionAt(center,anchorZ);
        float scale=distance(anchor,positionAt(center+vec2(radius,0.),anchorZ));
        float d=distance(positionAt(gl_FragCoord.xy,z),anchor)/scale;
        float limit=1.-smoothstep(.91,1.,distance(gl_FragCoord.xy,center)/radius);
        float mask=(1.-smoothstep(.72,1.,d))*limit;
        vec4 reveal=texture2D(scan,uv);
        float rim=1.-smoothstep(.0,.045,abs(d-.85));
        reveal=mix(reveal,vec4(1.,.94,.94,1.),.75*rim);
        gl_FragColor=mix(base,reveal,amount*mask);
      }`
  }))
  quad.frustumCulled=false
  return {
    x:0,y:0,value:0,
    render(gl:WebGLRenderer,scene:Scene,camera:Camera,mode:(enabled:boolean)=>void,shadow?:Object3D|null){
      gl.render(scene,camera)
      if(!this.value)return
      const {width,height}=gl.domElement
      const ratio=gl.getPixelRatio()
      const side=Math.min(width,height,Math.ceil(2*ratio*Math.min(175,Math.max(82,Math.min(width,height)/ratio*.19))))
      if(side<2)return
      if(plain.image.width!==side){
        for(const texture of [plain,scan]){
          texture.dispose()
          texture.image={width:side,height:side}
          texture.needsUpdate=true
        }
      }
      center.set(this.x*width,this.y*height)
      frame.set(width,height)
      inverse.copy(camera.projectionMatrixInverse)
      radius.value=side/2
      amount.value=this.value
      origin.copy(center).subScalar(side/2).floor().clampScalar(0,Infinity)
      origin.x=Math.min(width-side,origin.x)
      origin.y=Math.min(height-side,origin.y)
      // Capture the front surface, including the glass, before switching to X-ray.
      surface.setSize(side,side)
      surface.viewport.set(-origin.x,-origin.y,width,height)
      const previous=gl.getRenderTarget(),override=scene.overrideMaterial
      const visible=shadow?.visible
      try{
        if(shadow)shadow.visible=false
        scene.overrideMaterial=depthMaterial
        gl.setRenderTarget(surface)
        gl.render(scene,camera)
      }finally{
        gl.setRenderTarget(previous)
        scene.overrideMaterial=override
        if(shadow)shadow.visible=visible!
      }
      const clear=gl.autoClear,test=gl.getScissorTest()
      gl.getScissor(saved)
      gl.copyFramebufferToTexture(plain,origin)
      gl.setScissor(origin.x/ratio,origin.y/ratio,side/ratio,side/ratio)
      gl.setScissorTest(true)
      try{
        mode(true)
        gl.render(scene,camera)
        gl.copyFramebufferToTexture(scan,origin)
        gl.autoClear=false
        gl.render(quad,camera)
      }finally{
        mode(false)
        gl.autoClear=clear
        gl.setScissor(saved)
        gl.setScissorTest(test)
      }
    },
    dispose(){
      surface.dispose()
      depthMaterial.dispose()
      plain.dispose()
      scan.dispose()
      quad.geometry.dispose()
      quad.material.dispose()
    }
  }
}
