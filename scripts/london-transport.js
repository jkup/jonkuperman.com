import { makeMesh } from "./london-geometry.js"

const headlight = "#d5eff3"
const cabinLight = "#ffd394"
const tailLight = "#ff4b34"

// A small flock crosses from the South Bank during the descent. Offsets are
// in world space so the birds and their reflections share the camera's parallax.
const flock = [
  [0, 0, 0], [4, -1.3, 2.3], [-6, 1.4, 3.7], [1, -.7, 7.8],
  [6, -2.1, 10], [2, .3, 13], [-2, 1.1, 16.2],
]

export function gullsAt(t) {
  if (t >= 16) return null
  const mesh = makeMesh(flock.length * 18)
  const ink = "#1b2038"
  for (const [dx, dy, dz] of flock) {
    const phase = t + dx * 2.7
    // Cross the sun at 7.5s, far enough downriver that the last birds
    // glide past the tower without rushing the lens as the camera settles.
    const x = 40 + dx - 8.4*t, z = 76.5 + dz - 7*t
    const y = 31 + dy - 1.15*t + .5*Math.sin(phase*.75)
    // Alternate glides with short bursts of wingbeats. The primaries trail
    // the wrist on each downstroke and flex back up during recovery.
    const beat = phase*13.8
    const effort = Math.max(0, Math.sin(phase*1.35)) ** 2
    const wrist = .185 + effort*.15*Math.sin(beat)
    const tip = .012 + effort*.37*Math.sin(beat-.64)
    const bank = .17*Math.sin(.91*phase)
    const point = (span, up, aft) => [x + span*.64 + aft*.77, y + up + bank*span, z - span*.77 + aft*.64]
    // The keel and dropped trailing edges keep a silhouette even edge-on.
    const beak = point(0, .015, -.295), tail = point(0, .01, .325)
    const keel = point(0, -.115, -.03)
    for (const side of [-1, 1]) {
      const root = point(side*.075, -.045, 0)
      const elbow = point(side*.34, wrist, -.095)
      const trailing = point(side*.34, wrist-.135, .129)
      const knuckle = point(side*.57, .74*wrist+.26*tip, -.03)
      const feather = point(side*.56, .68*wrist+.32*tip-.125, .142)
      const end = point(side*.88, tip, .20)
      mesh.tri(beak, root, tail, ink)
      mesh.quad(root, beak, keel, tail, ink)
      mesh.tri(beak, elbow, root, ink)
      mesh.tri(root, elbow, trailing, ink)
      mesh.tri(root, trailing, tail, ink)
      mesh.quad(elbow, knuckle, feather, trailing, ink)
      mesh.tri(knuckle, end, feather, ink)
    }
  }
  return mesh.toFloat32Array()
}

function ring(y, halfWidth, stern, nose, cornerX, cornerZ) {
  return [
    [-halfWidth + cornerX, y, stern], [halfWidth - cornerX, y, stern],
    [halfWidth, y, stern + cornerZ], [halfWidth, y, nose - cornerZ],
    [halfWidth - cornerX, y, nose], [-halfWidth + cornerX, y, nose],
    [-halfWidth, y, nose - cornerZ], [-halfWidth, y, stern + cornerZ],
  ]
}

function band(mesh, lower, upper, color) {
  lower.forEach((a, i) => {
    const next = (i + 1) % lower.length
    mesh.quad(a, upper[i], upper[next], lower[next], color)
  })
}

function lid(mesh, rim, color, bottom = false) {
  const points = bottom ? rim : rim.slice().reverse()
  for (let i = 1; i < points.length - 1; i++) mesh.tri(points[0], points[i], points[i + 1], color)
}

function wheel(mesh, x, z, radius, width) {
  const sign = Math.sign(x)
  const inner = [], face = [], hub = []
  for (let i = 0; i < 12; i++) {
    const angle = sign * i * Math.PI / 6
    const y = Math.cos(angle), dz = Math.sin(angle)
    inner.push([x - sign * width / 2, radius + radius * y, z + radius * dz])
    face.push([x + sign * width / 2, radius + radius * y, z + radius * dz])
    hub.push([x + sign * (width / 2 + .008), radius + radius * .49 * y, z + radius * .49 * dz])
  }
  for (let i = 0; i < 12; i++) {
    const j = (i + 1) % 12
    mesh.quad(inner[i], inner[j], face[j], face[i], "#242a30")
    mesh.quad(face[i], face[j], hub[j], hub[i], "#303239")
    mesh.tri([hub[i][0], radius, z], hub[i], hub[j], "#718086")
  }
}

function sidePane(mesh, side, x, back, front, low, high, color) {
  const pts = [[x, low, back], [x, high, back], [x, high, front], [x, low, front]]
  const face = pts.map(([dx, y, z]) => [side * dx, y, z])
  if (side < 0) face.reverse()
  mesh.quad(...face, color)
}

function carriageLights(mesh, x, y, nose, stern, width) {
  for (const side of [-1, 1]) {
    mesh.box(side * x, y, nose, width * 1.28, .102, .033, "#66767a")
    mesh.box(side * x, y + .005, nose + .018, width, .064, .014, headlight)
    mesh.box(side * x, y + .012, stern, width, .086, .033, tailLight)
  }
}

function bus(mesh, color) {
  const skirt = ring(.27, .626, -2.25, 2.24, .09, .15)
  const sill = ring(.48, .678, -2.34, 2.34, .108, .182)
  const shoulder = ring(1.77, .678, -2.34, 2.34, .108, .182)
  const roofEdge = ring(1.91, .644, -2.31, 2.30, .106, .17)
  const roof = ring(2.00, .495, -2.20, 2.19, .084, .13)
  lid(mesh, skirt, "#33323a", true)
  band(mesh, skirt, sill, color)
  band(mesh, sill, shoulder, color)
  band(mesh, shoulder, roofEdge, color)
  band(mesh, roofEdge, roof, color)
  lid(mesh, roof, color)
  mesh.box(0, 2.015, -.77, .56, .055, .53, "#805550")
  for (const side of [-1, 1]) {
    for (const z of [-1.46, 1.4]) wheel(mesh, side * .64, z, .281, .153)
    for (const y of [.64, 1.32]) {
      sidePane(mesh, side, .682, -2.145, 2.15, y, y + .395, "#33454c")
      const palette = ["#4b5c60", "#967b59", "#6b6a62", "#56696e", "#a28a62", "#677778"]
      for (let i = 0; i < palette.length; i++) {
        const back = -2.10 + .70 * i
        const color = palette[(i + (y > 1 ? 3 : 0) + (side < 0 ? 1 : 0)) % palette.length]
        sidePane(mesh, side, .689, back, back + .615, y + .045, y + .352, color)
        if ((i + (y > 1 ? 2 : 0)) % 4 === 0) {
          sidePane(mesh, side, .692, back + .04, back + .54, y + .313, y + .34, cabinLight)
        }
      }
    }
    sidePane(mesh, side, .685, -2.14, 2.15, 1.21, 1.242, "#c78c6c")
    // The nearside passenger doors break the lower saloon's continuous glazing.
    if (side < 0) {
      for (const z of [-.48, 1.87]) {
        sidePane(mesh, side, .696, z - .214, z + .214, .34, 1.13, "#37464b")
        mesh.box(side * .701, .73, z, .012, .79, .026, "#86655b")
      }
    }
  }
  mesh.box(0, .885, 2.347, 1.111, .476, .023, "#4e646d")
  mesh.box(.15, .893, 2.364, .034, .479, .011, "#695152")
  mesh.box(0, 1.526, 2.347, 1.11, .348, .023, "#586b72")
  mesh.box(0, 1.198, 2.347, .81, .117, .031, "#282d32")
  mesh.box(.13, 1.20, 2.366, .36, .038, .012, cabinLight)
  mesh.box(0, 1.57, -2.347, .95, .285, .021, "#596b71")
  carriageLights(mesh, .47, .52, 2.348, -2.341, .164)
}

function motorcar(mesh, color) {
  const sill = ring(.16, .441, -1.03, 1.03, .10, .12)
  const haunch = ring(.37, .516, -1.15, 1.15, .11, .16)
  const bonnet = ring(.56, .483, -1.07, 1.055, .13, .18)
  lid(mesh, sill, "#2b3036", true)
  band(mesh, sill, haunch, color)
  band(mesh, haunch, bonnet, color)
  lid(mesh, bonnet, color)
  const glassBase = ring(.57, .456, -.86, .63, .075, .105)
  const glassTop = ring(.876, .368, -.52, .27, .07, .095)
  band(mesh, glassBase, glassTop, "#536974")
  const roof = ring(.926, .326, -.465, .20, .055, .07)
  band(mesh, glassTop, roof, color)
  lid(mesh, roof, color)
  for (const side of [-1, 1]) {
    mesh.beam([side * .457, .572, -.115], [side * .371, .878, -.17], .040, "#323c42")
    mesh.beam([side * .457, .572, -.755], [side * .371, .878, -.419], .039, color)
    mesh.box(side * .482, .57, .35, .105, .072, .14, color)
    for (const z of [-.698, .665]) wheel(mesh, side * .471, z, .218, .17)
  }
  carriageLights(mesh, .31, .398, 1.143, -1.141, .142)
}

export function vehicle(kind, color) {
  // Reserve the measured triangle counts with a little room for detailing.
  const mesh = makeMesh(kind === "bus" ? 600 : 500)
  if (kind === "bus") bus(mesh, color)
  else motorcar(mesh, color)
  return mesh
}

// A two-car electric unit. Its lit saloons break at the doors and flexible gangway.
export function commuterTrain() {
  const mesh = makeMesh(180)
  for (const car of [-1, 1]) {
    const centre = car * 3.65
    const nose = centre + car * 3.49
    mesh.box(0, 0.80, centre, 1.52, 1.35, 6.99, "#6b7e88")
    mesh.box(0, 1.53, centre, 1.40, 0.20, 6.83, "#a2aab0")
    mesh.box(0, 0.99, nose, 1.48, 0.94, 0.10, "#b1975c")
    mesh.box(0, 1.17, nose + car * 0.058, 1.24, 0.43, 0.03, "#30414b")
    for (const side of [-1, 1]) {
      sidePane(mesh, side, 0.765, centre - 3.28, centre + 3.28, 0.79, 1.41, "#354653")
      for (let bay = 0; bay < 6; bay++) {
        const back = centre - 3.15 + bay * 1.06
        sidePane(mesh, side, 0.775, back, back + 0.85, 0.84, 1.36,
          bay === (car < 0 ? 1 : 4) ? "#9d927d" : cabinLight)
      }
    }
  }
  mesh.box(0, 0.85, 0, 1.22, 1.14, 0.34, "#344049")
  return mesh
}

export const ferryBerth = { x: -23, y: .065, z: 25.78, yaw: Math.PI / 2 }
const firstFerryArrival = 36
export const mooredFerryTime = firstFerryArrival + 4 // After the last propeller wash subsides.

// A continuous circuit turns back above Westminster Bridge and upstream of
// the camera. Each direction passes through the centre of a different arch.
const west = -90, east = 85, lane = 19.5, radius = 7
const straight = east - west, turn = Math.PI * radius
const lap = 2 * (straight + turn)
const cruise = 1.04, easing = 14, dwell = 12
const sailing = lap / cruise + easing
const period = sailing + dwell

function riverCourse(distance) {
  let s = (distance + ferryBerth.x - west) % lap
  if (s < 0) s += lap
  if (s <= straight) {
    const x = west + s
    // Draw alongside parallel to the fenders, then ease out into the channel.
    const arriving = x < ferryBerth.x
    const span = arriving ? 27 : -27
    // Hold the heading until the stern has also cleared the landing.
    const start = arriving ? -57 : 15
    const u = Math.max(0, Math.min(1, (x - start) / span))
    const z = lane + (ferryBerth.z - lane) * u * u * (3 - 2 * u)
    const slope = (ferryBerth.z - lane) * 6 * u * (1 - u) / span
    return { x, z, yaw: Math.atan2(1, slope) }
  }
  s -= straight
  if (s >= turn && s <= turn + straight) {
    return { x: east - (s - turn), z: lane - radius * 2, yaw: -Math.PI / 2 }
  }
  const upstream = s > turn
  const angle = upstream ? Math.PI + (s - turn - straight) / radius : s / radius
  return {
    x: (upstream ? west : east) + radius * Math.sin(angle),
    z: lane - radius + radius * Math.cos(angle),
    yaw: Math.atan2(Math.cos(angle), -Math.sin(angle)),
  }
}

function ferryProgress(seconds) {
  let t = (seconds - firstFerryArrival) % period
  if (t < 0) t += period
  t -= dwell
  if (t <= 0) return { distance: 0, throttle: 0 }
  const remaining = sailing - t
  if (Math.min(t, remaining) >= easing) return { distance: (t - easing / 2) * cruise, throttle: 1 }
  // Integral of smoothstep gives zero acceleration at both ends of the run-in.
  const u = Math.min(t, remaining) / easing
  const run = cruise * easing * u ** 3 * (1 - u / 2)
  return { distance: t < easing ? run : lap - run, throttle: u * u * (3 - 2 * u) }
}

export function ferryAt(seconds) {
  const { distance, throttle } = ferryProgress(seconds)
  const pose = riverCourse(distance)
  const dx = Math.sin(pose.yaw), dz = Math.cos(pose.yaw)
  // Old wash softens over a few seconds as the propellers idle at the pier.
  const wash = .64 * throttle + .36 * ferryProgress(seconds - 3.8).throttle
  const length = 4 + 14 * wash
  const tail = riverCourse(distance - 3.26 - length)
  return {
    ...pose, wash, length, tail,
    sternX: pose.x - 3.26 * dx, sternZ: pose.z - 3.26 * dz, dx, dz,
  }
}

export function riverLaunch() {
  const mesh = makeMesh(340)
  // The hard chine flares from a narrow waterline, then turns in to meet the sheer.
  const plan = [
    [-.75, -3.42], [.75, -3.42], [.97, -3.15], [1.055, -.60],
    [1.025, 1.30], [.84, 2.24], [.48, 2.96], [0, 3.55],
    [-.48, 2.96], [-.84, 2.24], [-1.025, 1.30], [-1.055, -.60], [-.97, -3.15],
  ]
  function hullRing(y, width, length) {
    return plan.map(([x, z]) => [x * width, y + .075 * Math.max(0, (z - 1.15) / 2.4), z * length])
  }
  const keel = hullRing(-.08, .68, .92)
  const chine = hullRing(.13, .93, .982)
  const rubbingStrip = hullRing(.398, 1.018, 1.001)
  const deck = hullRing(.456, 1, 1)
  band(mesh, keel, chine, "#294349")
  band(mesh, chine, rubbingStrip, "#314c56")
  band(mesh, rubbingStrip, deck, "#8d9690")
  lid(mesh, deck, "#696e66")

  const cabin = ring(.455, .828, -2.46, 1.77, .105, .22)
  const windows = ring(.635, .828, -2.43, 1.72, .105, .22)
  const eaves = ring(1.035, .775, -2.36, 1.50, .11, .23)
  const roof = ring(1.092, .718, -2.315, 1.46, .105, .19)
  band(mesh, cabin, windows, "#566567")
  band(mesh, windows, eaves, "#415960")
  band(mesh, eaves, roof, "#9faaa4")
  lid(mesh, roof, "#9aa29a")
  const lit = ["#877a63", "#bb956a", "#4f6367", "#ae8a5f", "#847964", "#596969"]
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = -2.12 + i * .542
      const pane = [[side * .828, .666, z], [side * .786, .991, z + .042],
        [side * .786, .991, z + .469], [side * .828, .666, z + .47]]
      if (side < 0) pane.reverse()
      mesh.quad(...pane, lit[(i + (side < 0 ? 2 : 0)) % lit.length])
      if (i === 1 || i === 4) {
        sidePane(mesh, side, .792, z + .07, z + .43, .965, .99, cabinLight)
      }
    }
    mesh.beam([side * .785, .52, 2.16], [side * .425, .58, 2.93], .037, "#a6b1ac")
    mesh.beam([side * .425, .58, 2.93], [0, .58, 3.41], .037, "#a6b1ac")
  }

  const bridge = ring(1.092, .637, .40, 1.40, .14, .13)
  const bridgeTop = ring(1.365, .563, .46, 1.265, .115, .104)
  band(mesh, bridge, bridgeTop, "#577078")
  lid(mesh, bridgeTop, "#c4bcaa")
  mesh.box(0, 1.21, .01, .29, .26, .4, "#38474b")
  mesh.beam([0, 1.363, .61], [0, 1.79, .55], .043, "#74898b")
  mesh.box(0, 1.72, .57, .37, .044, .062, "#a5b1af")
  mesh.box(0, 1.795, .55, .065, .056, .066, headlight)
  mesh.box(-.598, 1.30, .78, .065, .06, .085, tailLight)
  mesh.box(.598, 1.30, .78, .065, .06, .085, "#9abbab")
  return mesh
}
