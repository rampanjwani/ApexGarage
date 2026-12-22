import {Box3, Group, Mesh, MeshStandardMaterial, Object3D, Vector3} from 'three'

const labels:Record<string,string>={
  BumperF:'Front bumper', BumperR:'Rear bumper', CabinTrim:'Cabin trim', Carpet1:'Carpet',
  Chassis:'Chassis', Dashboard:'Dashboard', DashClock:'Clock', DashGlass:'Instrument glass',
  DashLogo:'Dashboard emblem', DashVelM:'Speedometer', DoorL:'Driver’s door', DoorR:'Passenger door',
  DoorHint:'Window crank', DoorSol:'Door sill', Engine:'Engine', Differential:'Rear differential',
  DriveShaft:'Driveshaft', Battery:'Battery', AirCleaner:'Air cleaner', Engine3:'Radiator',
  EngineDi:'Exhaust manifold', EngineDisch:'Exhaust system', FenderF:'Front fender',
  'FenderF-i':'Inner fender', FenderR:'Rear fender', FenderSkirt:'Fender skirt',
  FireWall:'Firewall', FloorExt:'Floor pan', FloorInt:'Cabin floor', Grill:'Grille', GrillTrim:'Grille trim',
  Hood:'Hood', HoodDecF:'Hood ornament', HoodDecR:'Trunk emblem', HoodTrim:'Hood seal',
  IntRear:'Rear trim', LicencR:'License plate', MirrorInt:'Rearview mirror', RadioAnt:'Antenna',
  RoofTrim:'Convertible top cover', SeatF:'Front seat', SeatF2:'Front cushion', SeatR:'Rear seat',
  SeatR2:'Rear cushion', Steering:'Steering column', SteeringWheel:'Steering wheel',
  SuspensionF:'Front suspension', SuspensionR:'Rear suspension', Tail1:'Rear quarter panel',
  TailLogo:'Bel Air emblem', Tank:'Fuel tank', TrimS:'Side trim', Trunk:'Trunk lid',
  TrunkCarp:'Trunk carpet', TrunkInt:'Trunk lining', TrunkInt2:'Trunk frame', TrunkSeals:'Trunk seal',
  WindShFrame:'Windshield frame', WindShield:'Windshield', WindShS:'Sun visor', Spare:'Spare tire'
}
function label(id:string){
  const wheel=id.match(/^([FR])([LR])(Tires|Wheels|Brake)$/)
  if(wheel)return (wheel[1]==='F'?'Front':'Rear')+(wheel[2]==='L'?' left':' right')+
    (wheel[3]==='Brake'?' brake drum':wheel[3]==='Tires'?' tire':' rim')
  const side=id.endsWith('L')?'Left ':'Right '
  if(id.startsWith('HeadLigh'))return side+'headlamp'
  if(id.startsWith('Lant'))return side+(id.startsWith('LantR')?'tail lamp':'parking lamp')
  if(id.startsWith('WindShWipers'))return side+'wiper'
  if(id.startsWith('DashVel'))return 'Instrument cluster'
  return labels[id]??id
}
const internal=/^(Engine|Suspension|Battery|AirCleaner|Chassis|Tank|DriveShaft|Differential|[FR][LR]Brake)/
const cabin=/^(Steering|Seat|Dash|Spare|MirrorInt|IntRear|Carpet|WindShS|TrunkCarp)/
export function layer(id:string){return internal.test(id)?2:cabin.test(id)?0:1}
export const ground=-.708
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0)
const column=new Vector3(0,-.43,1).normalize()
const wiper=new Vector3(0,.48,1).normalize()
export type CarPose={hood:number,door:number,hatch:number,lights:number,steer:number,roll:number,wipers:number}

// Geometry is already in vehicle space. One transform per assembly keeps
// multi-material panels together and lets the brake stay on the steering axis.
export function createBelAir(source:Object3D,invalidate:()=>void){
  const scene=new Group()
  scene.position.set(0,ground-.062,-.008)
  const parts=new Map<string,Group>(),boxes=new Map<string,Box3>()
  const catalog:{name:string,label:string,highlightId:number}[]=[]
  const targets=new Map<string,number>()
  const assemblies=new Map<string,Group>()
  const materials:MeshStandardMaterial[]=[],lights:MeshStandardMaterial[]=[]
  source.traverse(original=>{
    if(!(original instanceof Mesh))return
    const id:string=original.userData.part
    const mesh=original.clone()
    const material=(original.material as MeshStandardMaterial).clone()
    mesh.material=material
    materials.push(material)
    if((id.startsWith('HeadLigh')&&['GlassHead','Chrome2'].includes(material.name))||
       (id.startsWith('LantFB')&&material.name==='lights170'))lights.push(material)
    if(!assemblies.has(id)){
      const assembly=new Group()
      assembly.name=id
      assemblies.set(id,assembly)
      boxes.set(id,new Box3())
      scene.add(assembly)
    }
    const group=new Group()
    group.name=original.name
    group.userData.part=id
    group.add(mesh)
    assemblies.get(id)!.add(group)
    parts.set(group.name,group)
    // Group a part's material sections under one hover target.
    const vent=material.name==='Glass'&&id.startsWith('Door')
    const key=vent?id+'Vent':id
    if(!targets.has(key))targets.set(key,mesh.id)
    catalog.push({name:group.name,label:vent?'Vent window':label(id),highlightId:targets.get(key)!})
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
    boxes.get(id)!.union(mesh.geometry.boundingBox!)
  })
  function mountParts(ids:string[],pivot:Vector3){
    const mount=new Group()
    mount.position.copy(pivot)
    scene.add(mount)
    for(const id of ids){
      const piece=assemblies.get(id)!
      piece.position.copy(pivot).negate()
      mount.add(piece)
    }
    return mount
  }
  function hinge(ids:string[],pivot:Vector3,axis:Vector3,degrees:number){
    const mount=mountParts(ids,pivot)
    return (value:number)=>mount.quaternion.setFromAxisAngle(axis,degrees*value*Math.PI/18000)
  }
  const hood=hinge(['Hood','HoodDecF','HoodTrim'],new Vector3(0,1.063,1.044),X,-66)
  const door=hinge(['DoorL'],new Vector3(.869,.75,.92),Y,-64)
  const trunk=hinge(['Trunk','HoodDecR','LicencR'],new Vector3(0,1.048,-1.344),X,73)
  const steering=hinge(['SteeringWheel'],new Vector3(.458,1.003,.521),column,135)
  const wipeLeft=hinge(['WindShWipersL'],new Vector3(.437,1.089,1.098),wiper,-61)
  const wipeRight=hinge(['WindShWipersR'],new Vector3(-.431,1.09,1.098),wiper,61)
  const wheels=['FL','FR','RL','RR'].map(id=>{
    const pivot=boxes.get(id+'Tires')!.getCenter(new Vector3())
    const axle=mountParts([id+'Tires',id+'Wheels',id+'Brake'],pivot)
    return {axle,front:id[0]==='F'}
  })
  const last:Partial<CarPose>={}
  const keys=['hood','door','hatch','lights','steer','roll','wipers'] as const
  function poseCar(p:CarPose){
    if(last.hood!==p.hood)hood(p.hood)
    if(last.door!==p.door)door(p.door)
    if(last.hatch!==p.hatch)trunk(p.hatch)
    if(last.steer!==p.steer)steering(p.steer)
    if(last.wipers!==p.wipers){wipeLeft(p.wipers);wipeRight(p.wipers)}
    if(last.lights!==p.lights)for(const m of lights){
      m.emissive.setHex(0xffefc5)
      m.emissiveIntensity=p.lights*.035
    }
    if(last.roll!==p.roll||last.steer!==p.steer)for(const wheel of wheels){
      wheel.axle.quaternion.setFromAxisAngle(X,p.roll*Math.PI/180)
      if(wheel.front)wheel.axle.rotateOnWorldAxis(Y,p.steer*.0031)
    }
    for(const key of keys)last[key]=p[key]
    invalidate()
  }
  function bounds(id:string){
    const assembly=assemblies.get(id)!
    assembly.updateWorldMatrix(true,false)
    return boxes.get(id)!.clone().applyMatrix4(assembly.matrixWorld)
  }
  return {scene,parts,catalog,bounds,poseCar,dispose(){for(const m of materials)m.dispose()}}
}
export type BelAirRig=ReturnType<typeof createBelAir>
