import { makeMesh } from "./london-geometry.js"
import { ferryBerth } from "./london-transport.js"

function person(m, x, z, height, coat, trousers, carryingBag, yaw, floor, stride = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  function p(u, v, w) {
    return [x + height * (u * c + w * s), floor + v * height, z + height * (-u * s + w * c)]
  }
  const shoe = "#383439", skin = carryingBag ? "#aa8069" : "#bc9478"
  for (const side of [-1, 1]) {
    const shift = (side === 1 ? 0.035 : -0.027) + side * stride * 0.096
    const ankle = p(side * 0.069, 0.058, shift)
    m.beam(ankle, p(side * 0.055, 0.42, 0), 0.081 * height, trousers)
    m.beam(p(side * 0.069, 0.030, shift - 0.04), p(side * 0.069, 0.030, shift + 0.062), 0.057 * height, shoe)
  }
  const hem = carryingBag ? 0.32 : 0.45
  const coatRing = (v, width, depth) => [
    p(-width * 0.7, v, -depth), p(-width, v, -depth * 0.35), p(-width, v, depth * 0.52),
    p(-width * 0.65, v, depth), p(width * 0.65, v, depth), p(width, v, depth * 0.52),
    p(width, v, -depth * 0.35), p(width * 0.7, v, -depth),
  ]
  const rings = [coatRing(hem, 0.124, 0.081), coatRing(0.59, 0.105, 0.075),
    coatRing(0.79, 0.132, 0.077), coatRing(0.83, 0.055, 0.045)]
  for (let i = 1; i < rings.length; i++) {
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8
      m.quad(rings[i - 1][j], rings[i - 1][k], rings[i][k], rings[i][j], coat)
    }
  }
  for (const side of [-1, 1]) {
    const shoulder = p(side * 0.114, 0.767, 0)
    const elbow = p(side * 0.146, 0.614, 0.007)
    const hand = p(side * 0.137, carryingBag && side === 1 ? 0.46 : 0.54, 0.065 - (side === 1 ? stride * 0.055 : 0))
    m.beam(shoulder, elbow, 0.061 * height, coat)
    m.beam(elbow, hand, 0.052 * height, coat)
    if (carryingBag && side === 1) {
      m.beam(hand, p(0.143, 0.409, 0.061), 0.018 * height, "#765940")
      m.beam(p(0.145, 0.374, -0.012), p(0.145, 0.374, 0.136), 0.080 * height, "#855f44")
    }
  }
  m.cylinder(...p(0, 0.805, 0.006), 0.034 * height, 0.035 * height, 0.060 * height, 8, skin)
  m.sphere(...p(0, 0.905, 0.014), 0.057 * height, 0.079 * height, 0.061 * height, skin)
  m.sphere(...p(0, 0.945, 0.001), 0.063 * height, 0.055 * height, 0.065 * height,
    carryingBag ? "#483837" : "#63544d")
}

export function waitingPassenger(m, x, z, height, coat, trousers, carryingBag) {
  person(m, x, z, height, coat, trousers, carryingBag, carryingBag ? -1.07 : -0.63, 0.70)
}

export function quayWalkers(step) {
  const m = makeMesh(900)
  const stride = step / 2
  person(m, 0, 0, 1.86, "#a57a56", "#434955", false, 0, 0, stride)

  // Freya is a small Boston terrier. Keep the short white muzzle, blaze, chest
  // and pointed ears in silhouette against the paving, even at phone scale.
  const x = -0.58, z = 0.89, dark = "#39363b", white = "#f0e9da"
  m.sphere(x, 0.205, z, 0.104, 0.116, 0.215, dark)
  m.sphere(x, 0.225, z + 0.143, 0.094, 0.105, 0.082, white)
  m.sphere(x, 0.328, z + 0.173, 0.102, 0.096, 0.089, dark)
  m.sphere(x, 0.320, z + 0.243, 0.068, 0.049, 0.042, white)
  m.sphere(x, 0.337, z + 0.275, 0.036, 0.020, 0.020, dark)
  m.quad([x - .027, .35, z + .26], [x + .027, .35, z + .26],
    [x + .016, .425, z + .18], [x - .016, .425, z + .18], white)
  for (const side of [-1, 1]) {
    const tip = [x + side * .095, .505, z + .132]
    const outer = [x + side * .101, .370, z + .160]
    const inner = [x + side * .041, .393, z + .179]
    const back = [x + side * .078, .366, z + .105]
    m.tri(outer, inner, tip, dark)
    m.tri(back, outer, tip, dark)
    m.tri(inner, back, tip, dark)
    for (const fore of [-1, 1]) {
      const legZ = z + fore * .138, legX = x + side * .070
      const pawZ = legZ + side * fore * stride * .066
      m.beam([legX, .181, legZ], [legX, .043, pawZ], .040, fore > 0 ? white : dark)
      m.box(legX, .024, pawZ + .012, .046, .046, .067, white)
    }
  }
  // Two short sections give the lead a little slack between the hand and harness.
  const sag = [-.43, .46, .56], hand = [-.255, 1.003, .12]
  m.beam(hand, sag, .019, "#b59c7b")
  m.beam(sag, [x, .292, z + .10], .019, "#b59c7b")
  return m
}

export function quayWalkAt(ferry) {
  // Approach along the near footpath, turn to the mooring as the boat coasts
  // in, and walk back when it leaves. Boat position keeps the still view and
  // later arrivals in step without introducing another animation clock.
  const arriving = Math.max(0, ferryBerth.x - ferry.x - 1)
  const departing = Math.max(0, ferry.x - ferryBerth.x - 4)
  const distance = .76 * (arriving + departing)
  if (ferry.dx < 0 || distance > 42) return null
  const ease = d => {
    const t = Math.min(1, d / 6)
    return t * t * (3 - 2 * t)
  }
  const watching = .64, headingHome = ease(departing)
  return {
    position: [-43.5 - distance, .885, -1.75 + .17 * headingHome],
    yaw: watching + (Math.PI / 2 - watching) * ease(arriving) - (Math.PI / 2 + watching) * headingHome,
    step: Math.round(2 * Math.sin(distance * 6.7) * Math.min(1, distance / .9)),
  }
}
