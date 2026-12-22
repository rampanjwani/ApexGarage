import { useId } from 'react'

// The rear contact patch is the origin of this brush. The white channels
// and small trailing marks move independently of the solid red core.
export default function Rush(){
  const filterId='trail-'+useId().replace(/:/g,'')
  return <svg className="rush" viewBox="0 -230 1000 300" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <filter id={filterId} filterUnits="userSpaceOnUse" x="-290" y="-245" width="1390" height="330" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation="4.48 0.35"/>
        <feOffset dx="3.23"/>
        <feComposite in2="SourceGraphic" operator="arithmetic" k2=".83" k3=".17"/>
      </filter>
    </defs>
    <g fill="currentColor">
      <path d="M-24 0 Q3-3 23-19 Q51-42 104-48 L77-46 Q202-76 382-69 L281-65 718-76 560-65 1000-74 1000-12 431-11 515-8 121-9 206-5 10-2Z"/>
      <path d="M-8-8 Q43-26 57-70 Q64-53 142-78 L87-65 361-99 161-64 589-89 114-39Z"/>
      <path d="M-26-71 Q18-67 128-94 L85-87 283-114 148-92 549-126 81-73Z"/>
      <path d="M-22-122 Q24-99 121-128 L67-116 248-134 194-128 426-138 155-119 169-123Z"/>
      <path d="M-53-152 213-154 101-150 346-145 60-144 90-147Z M-41-178 83-172 47-171 228-168 14-169Z"/>
      <path d="M-206 2 112-4 492-2 37 0Z M-79 9 198 2 83 6 753 11 96 11 132 7Z"/>
      <g filter={'url(#'+filterId+')'} className="flicks">
        {Array.from({length:56},(_,i)=>{
          const x=(i*53)%94-20
          const y=-(i*83%232)+31
          const length=6+i*29%134
          return <path key={i} transform={'translate('+x+' '+y+') rotate('+(i%9-4)+')'}
            style={{animationDelay:-(i*31%83)/100+'s',animationDuration:(.27+i%5*.064)+'s'}}
            d={'M0 0l'+length+' -'+(1+i%3)+' -'+length*.84+' '+(1.6+i%3)+'Z'}/>
        })}
      </g>
    </g>
    <path fill="white" d="M23-12 219-41 111-23 336-34 92-18Z M74-46 254-68 212-60 377-68Z M126-11 474-25 262-13Z"/>
    <g className="flicks" fill="white">
      {Array.from({length:20},(_,i)=>
        <path key={i} transform={'translate('+(9+i*7%45)+' '+(-10-i*19%57)+')'}
          style={{animationDelay:-(i*11%40)/100+'s',animationDuration:(.34+i%4*.05)+'s'}}
          d={'M0 0 q16 -'+(i%4+1)+' '+(41+i*41%103)+' -'+(i%7)+'Z'}/>
      )}
    </g>
  </svg>
}
