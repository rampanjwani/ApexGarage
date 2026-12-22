export function RacingArt(){
  return <svg className="ink" viewBox="0 0 1100 800" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="dot" x="0" y="0" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(21)">
        <circle cx="4" cy="4" r="2.75"/>
      </pattern>
      <pattern id="flag" width="94" height="94" patternUnits="userSpaceOnUse" patternTransform="matrix(1 -.29 -.53 .85 0 0)">
        <path d="M0 0h47v47H0zM47 47h47v47H47z"/>
      </pattern>
      <clipPath id="slant"><path d="M80 609 1100 75V510L342 590Z"/></clipPath>
      {/* Cut all ink layers along the same staggered edge, including the dots. */}
      <clipPath id="ink-tips">
        <path d="M0 0H900L784 150
          1052 26 849 142 982 80 765 202
          1089 75 894 178 1014 133 856 220
          1063 151 778 296 1004 223 907 280
          1082 224 816 350 969 309 885 358
          1041 316 740 451 1088 356 948 422
          1010 410 809 488 1069 436 911 497
          987 482 841 541 1091 505 783 593
          1028 561 884 612 1074 589 838 659
          962 650 720 750 720 800H0Z"/>
      </clipPath>
    </defs>
    <g clipPath="url(#ink-tips)">
    <g>
      <path fill="url(#dot)" opacity=".24" d="M280 308 1100 10v615L490 774Z"/>
      <path fill="#ddd" d="M50 506 840 129 704 209 1100 38 458 435Z"/>
      <path fill="url(#dot)" opacity=".24" d="M90 498 910 129 807 326 0 591Z"/>
    </g>
    <g fill="var(--red)">
      <path d="M10 640 1084 88 937 178 1100 112V580L250 649 374 598 58 647 342 552Z"/>
      <path d="M562 305 1100 39v17Zm320-171L1100 4v19ZM114 580l556-312-62 50ZM10 686l417-102-91 53Zm730-18 360-78v15Z"/>
      <path d="m649 217 150-90-16 20Zm236-113 25-28 28-5Zm-47 18 11-11 10 1ZM208 409l122-74-36 32Zm145-94 30-29 16 2Z"/>
    </g>
    <path d="M580 329 1100 64v22ZM265 631l835-324v245L572 665l89-44-467 74 161-54L6 674Z"/>
    <path d="M495 503 1100 217v28ZM601 608l499-100v32ZM720 654l380-99v14ZM11 712l443-76-32 11Z" fill="white"/>
    <g clipPath="url(#slant)">
      <path d="M526 278 1100 30v263L569 490Z" fill="url(#flag)" opacity=".8"/>
      <path d="M391 347 940 142 751 418 492 465Z" fill="url(#dot)" opacity=".55"/>
    </g>
    <path fill="var(--red)" d="M802 310 1100 166v29Zm66 5 232-56v3Zm-82 234 314-107v29ZM80 661l372-87-28 17Z"/>
    {Array.from({length:50},(_,i)=>{
      const x=(i*113)%478, y=(i*313)%63, l=i%9===0?85:5+(i%6)*4
      return <path key={i} transform={'translate('+(x+21)+' '+(679-x*.146+y)+') rotate(-12)'} d={'M0 0l'+l+' -2 -'+(l*.65)+' '+(i%5+2)+'Z'} fill={i%3?'black':'var(--red)'}/>
    })}
    </g>
  </svg>
}

const symbols=[
  'M7 4h9m-5 0v4M2 10v8m0-4h3V8h11l2 3h2l2-2v10l-2-2h-2v3H9l-3-3H5v-4',
  'M2 4h20v14H2zM8 21h8m-4-3v3M5 11h3l2-4 4 8 2-4h3',
  'M14 3a9.5 9.5 0 1 0 7 9h-5a5 5 0 0 0-3-5zm0 1 1-2q6 1 7 8l-2 1M14 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0M6 12h.1M12 18h.1M8 8h.1m0 8h.1',
  'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 5v7l-6-2m6 2 6-2m-6 2-4 5m4-5 4 5',
  'M4 10 1 6h4l3 4h8l2 2 4-3-6 10H7l-3-3ZM9 6h6m-3 0v4m9 6q-2 4 0 4t0-4Z',
  'M2 7h20v13H2zM5 7V4h4v3m6 0V4h4v3M5 12h4m-2-2v4m8-2h4',
  'M14 10a6 6 0 0 1 7-8l-4 4 1 2 2 1 3-3a6 6 0 0 1-8 7l-9 9-4-4ZM3 3l3 1 4 4-2 2-4-4Zm10 13 6 6 3-3-6-6',
  'M16 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 7 7M6 10l2 2 4-4',
  'M12 2 3 6v5q0 7 9 11 9-4 9-11V6Zm-4 9 3 3 5-6'
]
export function ServiceIcon({index}:{index:number}){
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round"><path d={symbols[index]}/></svg>
}
