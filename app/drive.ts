// Wheel angles in degrees. Both the renderer and the engine sample this motion.
export const approach=2.48
const settle=1.44
export const duration=approach+settle

export function launchRoll(t:number){
  const u=t/approach
  const progress=t<=approach
    ? (.64*u+.18*u*u)*approach
    : .82*approach+(t-approach)*(1-.5*(t-approach)/settle)
  return -1620*(1-progress/(.82*approach+.5*settle))
}

export function departureRoll(exit:number){
  const progress=Math.max(0,Math.min(1,(exit-.58)/.54))
  return -720*progress*progress
}
