import sharp from 'sharp'
import {FloatType} from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'

// Filter in linear light before encoding. 12 stops above 1/32 covers the
// studio's brightest softboxes. The virtual light stage reverses this curve.
export function studioMaps(bytes){
  const {width,height,data}=new HDRLoader().setDataType(FloatType).parse(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  return async tier=>{
    const step={light:4,balanced:2,high:1}[tier]
    const raw={width:width/step,height:height/step,channels:3}
    const rgb=Buffer.alloc(raw.width*raw.height*3)
    let offset=0
    for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
      for(let c=0;c<3;c++){
        let sum=0
        for(let j=0;j<step;j++)for(let i=0;i<step;i++)sum+=data[4*((y+j)*width+x+i)+c]
        rgb[offset++]=Math.min(255,Math.round(255*Math.log2(1+32*sum/(step*step))/12))
      }
    }
    return sharp(rgb,{raw}).webp({quality:95,smartSubsample:true,effort:5}).toBuffer()
  }
}

// Pressed glass on a round sealed-beam lamp. Alternating prism widths
// steer the highlights across the face as the camera moves.
export async function headlamp(){
  const size=512, pixels=Buffer.alloc(size*size*3)
  const tau=2*Math.PI
  const smooth=x=>{const a=Math.max(0,Math.min(x,1));return a*a*(3-2*a)}
  function height(x,y){
    const r=Math.hypot(x,y)
    const row=Math.floor(y*10+.5), t=y*10-row
    const edge=smooth((Math.abs(t)-.415)/.085)
    const center=Math.abs(row)<=1&&Math.abs(x)<.2
    const pitch=center?20:Math.abs(row)>=3?32:26
    const flute=Math.cos(tau*(x*pitch+.14*(row%2)))
    const prism=(.84*flute-.13*flute*flute+.21*Math.cos(tau*t))*(1-edge)-.18*edge
    const rim=.63*Math.cos(tau*56*(r-.43))
    return (1-smooth((r-.465)/.009))*(prism*(1-smooth((r-.405)/.012))+rim*smooth((r-.41)/.012))
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=(i+.5)/size-.5,y=(j+.5)/size-.5,d=1/size
    const u=height(x-d,y)-height(x+d,y)
    const v=height(x,y+d)-height(x,y-d)
    const f=127/Math.hypot(u,v,1),at=3*(j*size+i)
    pixels[at]=Math.round(128+u*f)
    pixels[at+1]=Math.round(128+v*f)
    pixels[at+2]=Math.round(128+f)
  }
  return sharp(pixels,{raw:{width:size,height:size,channels:3}}).png().toBuffer()
}
