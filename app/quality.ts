export type Tier='light'|'balanced'|'high'

type Hints={
  hardwareConcurrency?:number
  deviceMemory?:number
  connection?:{saveData?:boolean,effectiveType?:string,downlink?:number}
}

// Pick a single download. A missing network API (e.g. Safari) isn't evidence
// of a fast connection. Actual frame times govern render scale independently.
export function chooseTier({hardwareConcurrency:cores,deviceMemory:ram,connection:net}:Hints,compact:boolean):Tier{
  if(net?.saveData||['slow-2g','2g','3g'].includes(net?.effectiveType??'')||
    (ram&&ram<=4)||(cores&&cores<=4)||(net?.downlink&&net.downlink<8))return 'light'
  if(compact&&(!net?.downlink||net.downlink<=10))return 'light'
  if((cores??0)>=8&&(ram??8)>=8&&!compact&&(net?.downlink??0)>=10)return 'high'
  return 'balanced'
}

export function maxRatio(tier:Tier,dpr:number,pixels:number){
  const cap={light:1.25,balanced:1.5,high:2}[tier]
  // Keep high-DPI displays from allocating an unbounded canvas.
  const budget={light:1200000,balanced:2400000,high:4800000}[tier]
  return Math.max(.75,Math.min(cap,dpr,Math.sqrt(budget/pixels)))
}

// Accumulate only sustained motion. Demand-rendered pauses and background
// tabs must not be interpreted as slow frames.
export function frameBudget(){
  let elapsed=0,frames=0,fast=0
  return (ms:number,ratio:number,ceiling:number)=>{
    if(ms<=0||ms>150){
      elapsed=frames=fast=0
      return ratio
    }
    elapsed+=ms
    frames++
    if(elapsed<400)return ratio
    const average=elapsed/frames
    frames=elapsed=0
    fast=average<18?fast+1:0
    if(average>21)return Math.max(.75,ratio-.25)
    if(fast>=3){
      fast=0
      return Math.min(ceiling,ratio+.25)
    }
    return ratio
  }
}
