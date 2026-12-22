export const services = [
  {
    placement: 'left', label: 'Engine', title: ['Engine', 'Repair'],
    marker: {part:'Engine',label:'Engine',x:76,y:22},
    detail: 'Hearing a knock on cold starts or losing power uphill? We’ll trace the problem and lay out your repair options before taking the engine apart.',
    work: ['Engine troubleshooting', 'Manifold repairs', 'Rebuilds & replacements'],
    view: [38.4, 19.7, 5.96, 0, 0, 0, 9.6], close: [30, 36, 3.08, 0, 0.04, 1.59], action: 'hood'
  },
  {
    placement: 'right', label: 'Diagnostics', title: ['Vehicle', 'Diagnostics'],
    marker: {part:'SteeringWheel',label:'Cockpit',x:29,y:21},
    detail: 'Tell us when the warning light came on. We’ll read the fault codes and test the affected system to find the cause.',
    work: ['Error code scans', 'Engine diagnostics', 'Electrical fault tracing'],
    view: [72, 3, 6.25, 0, 0, 0], close: [122, 12, 3.15, 0.47, 0.16, 0.44, 6.2], action: 'door'
  },
  {
    placement: 'left', label: 'Brakes', title: ['Brake', 'Service'],
    marker: {part:'FLBrake',label:'Brake drum',x:75,y:73},
    detail: 'If your brakes squeal or the pedal pulses, we’ll check the pads, rotors and calipers and show you what’s worn.',
    work: ['Brake testing', 'Pad & rotor replacement', 'Caliper & drum service'],
    view: [94, -4, 6.25, 0, 0, 0], close: [101, -4, 1.24, 0.71, -0.37, 1.66, 7], action: 'brakes'
  },
  {
    placement: 'right', label: 'Tires', title: ['Tires &', 'Wheels'],
    marker: {part:'FLWheels',label:'Front wheel',x:76,y:27},
    detail: 'Steering wheel shaking at highway speeds? We’ll check wheel balance, tread wear and alignment. We also fit winter tires.',
    work: ['Winter tire service', 'Alignment & balancing', 'Flat repairs & rotation'],
    view: [65, -4, 6.35, 0, 0, 0], close: [54, -5, 2.13, 0.76, -0.35, 1.66, 7], action: 'steer'
  },
  {
    placement: 'left', label: 'Oil change', title: ['Oil &', 'Filter'],
    marker: {part:'Engine',label:'Engine bay',x:28,y:76},
    detail: 'We’ll match the oil and filter to your engine, check fluid levels and mark the mileage for your next change.',
    work: ['Conventional & synthetic oil', 'Oil filter replacement', 'Essential fluid changes'],
    view: [22, 39, 6.25, 0, 0, 0], close: [-4, 73, 2.65, 0, 0.04, 1.65], action: 'hood'
  },
  {
    placement: 'right', label: 'Electrical', title: ['Electrical', 'Systems'], entry:.16,
    marker: {part:'HeadLightGR',label:'Right headlamp',x:25,y:24},
    detail: 'From a slow start to a flickering headlight, we’ll test the battery, charging system and wiring to track down the fault.',
    work: ['Battery & starter checks', 'Headlights & signals', 'Door locks, radios & wipers'],
    view: [-71, 1, 6.35, 0, 0, 0], close: [-26, -7, 2.45, -0.66, 0.08, 2.28, 7], action: 'lights'
  },
  {
    placement: 'left', label: 'Maintenance', title: ['Scheduled', 'Maintenance'],
    marker: {part:'AirCleaner',label:'Air cleaner',x:73,y:68},
    detail: 'Bring your mileage and service history. We’ll check the manufacturer’s schedule and flag what’s due now and what can wait.',
    work: ['Mileage-based service', 'Lubricants & fluids', 'Preventive engine care'],
    view: [0, 2, 5.9, 0, 0, 0], close: [56, 38, 3.55, 0.12, 0.15, 1.44], action: 'hood'
  },
  {
    placement: 'right', label: 'Inspection', title: ['Vehicle', 'Inspection'],
    marker: {part:'Spare',label:'Spare tire',x:77,y:41},
    detail: 'Considering a used car? We’ll check it on the lift and give you a written list of repairs to consider before you buy.',
    work: ['Vehicle condition review', 'Tires & alignment', 'Exhaust inspection'],
    view: [143, -3, 6.15, 0, 0, 0], close: [166, 40, 3.15, 0, 0.06, -1.76], action: 'hatch'
  },
  {
    placement: 'left', label: 'Safety', title: ['Safety', 'Check'],
    marker: {part:'WindShield',label:'Windshield',x:71,y:78},
    detail: 'Planning a road trip? We’ll check the brakes, steering, tires and lights and walk you through anything that needs attention.',
    work: ['Steering & suspension checks', 'Brake & engine checks', 'Lights & wipers'],
    view: [81, 31, 6.25, 0, 0, 0], close: [0, 10, 2.68, 0, 0.42, 0.93], action: 'wipers'
  }
]
export type Service = typeof services[number]
export const number = (i:number)=>String(i+1).padStart(2,'0')
