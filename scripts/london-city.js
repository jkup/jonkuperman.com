import { waitingPassenger } from "./london-promenade.js"
// The city, river and traffic share one world coordinate system. The bank is at y = 0.82.
const stone = "#aa967a"
const limestone = "#d0b992"
const shadowStone = "#827461"
const slate = "#38434a"
const copper = "#445b58"
const asphalt = "#323d46"
const pavement = "#646a6b"
const land = "#696a63"
const lawn = "#344b40"
const lampGold = "#ffd394"
const ground = 0.82
const tau = Math.PI * 2
export const hungerfordTrack = { x: 111, deck: 3.5 }
export const landingLight = [-23.85, 3.34, 27.64]

// Four-sided stone or copper roofs, with E/W ridges aligned to the building below.
function taper(m, x, y, z, w, d, topW, topD, height, color) {
  const ring = (level, width, depth) => [
    [x - width / 2, level, z - depth / 2], [x - width / 2, level, z + depth / 2],
    [x + width / 2, level, z + depth / 2], [x + width / 2, level, z - depth / 2],
  ]
  const lo = ring(y, w, d)
  const hi = ring(y + height, topW, topD)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    m.quad(lo[i], lo[j], hi[j], hi[i], color)
  }
  m.quad(...hi, color)
}

const clockFaces = [[0, 1], [1, 0], [0, -1], [-1, 0]]
// Local U points to the viewer's right on every face, V toward twelve.
const clockFace = (nx, nz) => (u, v, depth) =>
  [12 + nz * u + nx * (2.94 + depth), 21.2 + v, -2 - nx * u + nz * (2.94 + depth)]

function clock(m, face) {
  const disc = (radius, depth, color) => {
    const centre = face(0, 0, depth)
    for (let i = 0; i < 48; i++) {
      const a = i * tau / 48
      const b = (i + 1) * tau / 48
      m.tri(centre, face(radius * Math.cos(a), radius * Math.sin(a), depth),
        face(radius * Math.cos(b), radius * Math.sin(b), depth), color)
    }
  }
  disc(2.31, 0, "#b59a66")
  disc(2.18, 0.012, "#313d3e")
  disc(1.96, 0.023, "#ffdba1")
  const tip = (r, a, depth) => face(r * Math.sin(a), r * Math.cos(a), depth)
  for (let i = 0; i < 60; i++) {
    const a = tau * i / 60
    m.quad(tip(1.84, a - 0.008, 0.041), tip(1.84, a + 0.008, 0.041),
      tip(1.91, a + 0.008, 0.041), tip(1.91, a - 0.008, 0.041), "#625749")
  }
  const hours = ["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"]
  for (let i = 0; i < hours.length; i++) {
    const a = i * tau / 12, s = Math.sin(a), c = Math.cos(a)
    const numeral = hours[i]
    const dial = (u, r) => face(u*c + r*s, r*c - u*s, 0.043)
    for (let j = 0; j < numeral.length; j++) {
      const offset = (j - (numeral.length - 1)/2) * 0.176
      const ink = (inner, outer) => m.quad(dial(offset+inner-.029,1.40),dial(offset+inner+.029,1.40),
        dial(offset+outer+.029,1.78),dial(offset+outer-.029,1.78), "#443f3c")
      if (numeral[j] === "I") ink(0,0)
      else if (numeral[j] === "V") { ink(0,-0.081); ink(0,0.081) }
      else { ink(-0.079,0.079); ink(0.079,-0.079) }
    }
    // Fine divisions in the opal-glass dial sit underneath the darker hands.
    m.quad(tip(0.82,a-.010,0.034),tip(0.82,a+.010,0.034),
      tip(1.34,a+.010,0.034),tip(1.34,a-.010,0.034),"#dabe8e")
  }
  disc(0.16, 0.081, "#9d865d")
}

let londonTime
export function appendClockHands(mesh, epochMinute) {
  londonTime ??= new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  })
  const [hours, minutes] = londonTime.format(epochMinute * 60000).split(":").map(Number)
  const hourAngle = (hours % 12 + minutes / 60) * tau / 12
  const minuteAngle = minutes * tau / 60
  for (const [nx, nz] of clockFaces) {
    const face = clockFace(nx, nz)
    const hand = (angle, length, width, depth) => {
      const s = Math.sin(angle), c = Math.cos(angle)
      const point = (across, along) => face(c * across + s * along, c * along - s * across, depth)
      mesh.quad(point(-width, 0), point(width, 0), point(width * 0.55, length),
        point(-width * 0.55, length), "#283339")
    }
    hand(hourAngle, 1.13, 0.13, 0.061)
    hand(minuteAngle, 1.63, 0.115, 0.072)
  }
}

function elizabethTower(m) {
  const x = 12, z = -2
  m.box(x, 1.72, z, 6.5, 1.85, 6.5, stone)
  m.box(x, 10.8, z, 5.02, 16.7, 5.02, stone)
  // The shaft reads as grouped lancets and recessed spandrels. Four discrete
  // string courses keep a sense of floor scale even under raking illumination.
  for (const offset of [-1.62, -0.54, 0.54, 1.62]) {
    for (const base of [4.5, 8.5, 12.5]) {
      windowArch(m, x + offset, base, z + 2.53, 0.58, 2.45)
      gothicWestBay(m, x - 2.535, base, z + offset, 0.60, 2.26)
      m.box(x + 2.54, base + 1.1, z + offset, 0.08, 2.2, 0.42, "#646459")
    }
    m.box(x + offset - 0.42, 11, z + 2.59, 0.13, 13.3, 0.13, limestone)
    m.box(x + 2.59, 11, z + offset - 0.42, 0.13, 13.3, 0.13, limestone)
    m.box(x - 2.60, 10.65, z + offset - 0.43, 0.18, 13.81, 0.14, limestone)
  }
  for (const level of [3.7, 7.7, 11.7, 15.7, 17.53])
    m.box(x, level, z, 5.45, 0.19, 5.45, shadowStone)
  for (const dx of [-2.64, 2.64]) for (const dz of [-2.64, 2.64])
    m.box(x + dx, 10.4, z + dz, 0.44, 17.2, 0.44, limestone)
  m.box(x, 18.15, z, 6.2, 0.68, 6.2, limestone)
  m.box(x, 21.2, z, 5.85, 5.6, 5.85, shadowStone)
  for (const [nx, nz] of clockFaces) clock(m, clockFace(nx, nz))
  for (const dx of [-2.74, 2.74]) for (const dz of [-2.74, 2.74]) {
    m.box(x + dx, 21.14, z + dz, 0.34, 5.55, 0.34, limestone)
    taper(m, x + dx, 24.1, z + dz, 0.65, 0.65, 0.10, 0.10, 2.05, "#867d5d")
    m.cylinder(x + dx, 26.13, z + dz, 0.10, 0.02, 0.75, 6, "#cbb583")
  }
  m.box(x, 23.79, z, 6.19, 0.18, 6.19, "#6d6754")
  m.box(x, 24.06, z, 6.46, 0.40, 6.46, limestone)
  m.box(x, 24.34, z, 6.19, 0.20, 6.19, shadowStone)
  taper(m, x, 24.42, z, 6.12, 6.12, 3.35, 3.35, 3.75, copper)
  for (const dx of [-1,1]) for (const dz of [-1,1]) {
    m.beam([x + dx*3.06,24.43,z + dz*3.06], [x + dx*1.675,28.18,z + dz*1.675],0.10,"#a8956c")
    m.beam([x + dx*1.85,30.13,z + dz*1.85], [x + dx*0.16,34.58,z + dz*0.16],0.069,"#b8a273")
  }
  m.box(x, 28.98, z, 3.16, 1.66, 3.16, "#364744")
  for (const dx of [-1.49, 1.49]) for (const dz of [-1.49, 1.49])
    m.box(x + dx, 29, z + dz, 0.34, 1.7, 0.34, limestone)
  for (const side of [-1, 1]) for (const offset of [-0.74, 0, 0.74]) {
    m.box(x + offset, 29.0, z + side * 1.61, 0.13, 1.39, 0.12, "#ad956d")
    m.box(x + side * 1.61, 29.0, z + offset, 0.12, 1.39, 0.13, "#ad956d")
  }
  m.box(x, 29.94, z, 3.75, 0.34, 3.75, limestone)
  taper(m, x, 30.11, z, 3.7, 3.7, 0.32, 0.32, 4.46, copper)
  m.cylinder(x, 34.55, z, 0.15, 0.03, 1.65, 5, "#a48953")
}

function windowArch(m, x, y, z, w, h) {
  const color = "#344442"
  m.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], color)
  m.tri([x - w / 2, y + h, z], [x + w / 2, y + h, z], [x, y + h + w * 0.65, z], color)
}

function gothicWestBay(m, x, y, z, w, h) {
  const p = (u, v, reveal = 0) => [x - reveal, y + v, z + u]
  const glass = "#35454a"
  m.quad(p(-w/2,0), p(w/2,0), p(w/2,h), p(-w/2,h), glass)
  m.tri(p(-w/2,h), p(w/2,h), p(0,h+w*0.67), glass)
  m.beam(p(-w/2,0,0.04), p(-w/2,h,0.04), 0.12, shadowStone)
  m.beam(p(w/2,0,0.04), p(w/2,h,0.04), 0.12, shadowStone)
  for (const side of [-1,1]) {
    m.beam(p(side*w/2,h,0.06), p(side*w*0.29,h+w*0.40,0.06), 0.14, limestone)
    m.beam(p(side*w*0.29,h+w*0.40,0.06), p(0,h+w*0.67,0.06), 0.14, limestone)
  }
  m.beam(p(0,0,0.04), p(0,h+w*0.30,0.04), 0.079, stone)
  m.beam(p(-w/2,h*0.54,0.05), p(w/2,h*0.54,0.05), 0.093, stone)
  m.box(x-0.11,y-0.02,z,0.28,0.15,w+0.31,limestone)
}

// A splayed stone reveal places the glazing behind the hood mould. The short
// facets follow a two-centred pointed arch, so the bevel catches raking light.
function palaceWindow(m, x, y, z, width, spring, west = false) {
  const point = (u, v, depth) => west ? [x - depth, y + v, z + u] : [x + u, y + v, z + depth]
  const opening = [[-0.5, 0], [-0.5, spring / width]]
  for (let i = 1; i <= 8; i++) {
    const angle = (Math.PI / 3) * Math.min(i, 8 - i) / 4
    const u = Math.cos(angle) - 0.5
    opening.push([i < 4 ? -u : u, spring / width + Math.sin(angle) * 0.66])
  }
  opening.push([0.5, 0])
  const rim = (scale, depth) => opening.map(([u, v]) => point(u * width * scale, v * width * scale, depth))
  const back = rim(0.80, 0.02), bevel = rim(0.96, 0.19), lip = rim(1, 0.23)
  for (let i = 0; i < back.length; i++) {
    const j = (i + 1) % back.length
    m.tri(point(0, spring * 0.50, 0.02), back[i], back[j], "#26383d")
    m.quad(back[i], bevel[i], bevel[j], back[j], i < 5 ? "#716756" : shadowStone)
    m.quad(bevel[i], lip[i], lip[j], bevel[j], stone)
  }
  // Flat-faced mullions and branching tracery read even at a narrow camera angle.
  const bar = (u1, v1, u2, v2, weight) => {
    const length = Math.hypot(u2 - u1, v2 - v1)
    const dx = (v1 - v2) / length * weight / 2, dy = (u2 - u1) / length * weight / 2
    m.quad(point(u1 + dx, v1 + dy, 0.12), point(u2 + dx, v2 + dy, 0.12),
      point(u2 - dx, v2 - dy, 0.12), point(u1 - dx, v1 - dy, 0.12), "#aa9a80")
  }
  const rail = spring * 0.78, crown = (spring + width * 0.57) * 0.80
  for (const side of [-1, 1]) {
    const stem = side * width * 0.135
    bar(stem, 0, stem, rail, width * 0.047)
    bar(stem, rail, side * width * 0.27, rail + width * 0.18, width * 0.039)
    bar(stem, rail, 0, rail + width * 0.23, width * 0.039)
    bar(side * width * 0.27, rail + width * 0.18, side * width * 0.16, crown - width * 0.12, width * 0.036)
    bar(side * width * 0.16, crown - width * 0.12, 0, crown, width * 0.036)
  }
  bar(-width * 0.40, spring * 0.43, width * 0.40, spring * 0.43, width * 0.042)
}

function victoriaTurret(m, x, z) {
  // The corner towers have ribbed octagonal lanterns, weathered stone caps,
  // and small finials. The open stage lets the dusk sky through the silhouette.
  m.box(x, 8.6, z, 0.81, 13.0, 0.81, shadowStone)
  m.cylinder(x, 12.8, z, 0.61, 0.49, 3.63, 8, stone)
  m.cylinder(x, 16.43, z, 0.61, 0.50, 0.28, 8, limestone)
  for (let j = 0; j < 6; j++) {
    const a = j * tau / 6
    m.cylinder(x + 0.36 * Math.cos(a), 16.71, z + 0.36 * Math.sin(a), 0.075, 0.066, 1.14, 5, stone)
  }
  m.cylinder(x, 17.85, z, 0.52, 0.60, 0.20, 8, stone)
  m.cylinder(x, 18.05, z, 0.56, 0.30, 0.67, 8, shadowStone)
  m.cylinder(x, 18.72, z, 0.32, 0.10, 0.60, 8, stone)
  m.cylinder(x, 19.32, z, 0.14, 0.04, 0.41, 6, limestone)
}

function centralSpire(m) {
  // An octagonal ventilation lantern rises from the crossing behind the low
  // riverfront range. Its narrow metal needle recedes behind the clock tower.
  const x = -8.6, z = -13.1
  m.cylinder(x, 13.0, z, 2.12, 1.54, 2.77, 8, stone)
  m.cylinder(x, 15.77, z, 1.68, 1.68, 0.28, 8, limestone)
  m.cylinder(x, 16.05, z, 1.36, 1.23, 2.1, 8, "#514e46")
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8, dx = Math.cos(a), dz = Math.sin(a)
    m.beam([x + 1.40 * dx, 16.06, z + 1.40 * dz], [x + 1.27 * dx, 18.15, z + 1.27 * dz], 0.21, stone)
    m.cylinder(x + 1.35 * dx, 17.67, z + 1.35 * dz, 0.18, 0.04, 1.41, 5, limestone)
  }
  m.cylinder(x, 18.15, z, 1.55, 1.41, 0.32, 8, stone)
  m.cylinder(x, 18.47, z, 1.41, 0.55, 2.60, 8, "#61675f")
  m.cylinder(x, 21.07, z, 0.56, 0.07, 3.18, 8, "#697065")
  m.cylinder(x, 24.25, z, 0.07, 0.015, 0.66, 5, "#b89864")
}

function westminster(m) {
  const x = -8, z = -6.5
  m.box(x, 1.6, z, 40, 1.55, 11.4, shadowStone)
  m.box(x, 4.85, z, 39.4, 5.6, 10.55, stone)
  m.roof(x, 7.65, z, 39.8, 3.7, 10.8, slate)
  m.box(x, 6.83, z + 5.32, 39.65, 0.33, 0.35, limestone)
  for (let i = 0; i < 13; i++) {
    const bx = -26.3 + i * 3.05
    const front = z + 5.3
    palaceWindow(m, bx, 2.99, front, 2.21, 2.85)
    m.box(bx, 2.91, front + 0.14, 2.25, 0.17, 0.50, limestone)
    const pier = bx - 1.43
    m.box(pier, 4.38, front + 0.04, 0.47, 4.15, 0.81, stone)
    taper(m, pier, 6.45, front + 0.04, 0.48, 0.81, 0.32, 0.49, 0.39, shadowStone)
    m.box(pier, 7.27, front + 0.02, 0.32, 0.92, 0.52, stone)
    // A continuous battlement with taller crocketed pinnacles at the divisions.
    const principal = i % 4 === 1
    m.box(pier, 7.78, front, principal ? 0.56 : 0.42, 0.15, 0.66, limestone)
    if (principal) {
      m.cylinder(pier, 7.85, front, 0.25, 0.22, 0.67, 8, stone)
      m.cylinder(pier, 8.52, front, 0.27, 0.042, 0.86, 8, stone)
    }
    m.box(bx, 7.35, front, 2.69, 0.20, 0.35, shadowStone)
    for (const dx of [-0.91, 0, 0.91])
      m.box(bx + dx, 7.60, front, 0.54, 0.36, 0.36, stone)
  }
  for (const bx of [-22.5, -16.5, -10.5, -4.5, 1.5, 7.5]) {
    m.box(bx, 8.75, -3.1, 1.35, 1.26, 1.35, shadowStone)
    m.roof(bx, 9.38, -3.1, 1.52, 0.8, 1.62, slate)
    m.box(bx, 8.77, -2.413, 0.74, 0.71, 0.055, "#384647")
  }
  m.box(x, 1.28, 0.62, 40, 0.28, 2.0, shadowStone)
  m.box(x, 1.85, 0.12, 40, 0.25, 1.25, limestone)
  m.box(-8, 7.3, -13.1, 15, 9.0, 6.6, stone)
  m.roof(-8, 11.8, -13.1, 15.55, 3.8, 7.0, slate)
  centralSpire(m)
  // Victoria Tower anchors the other end of the long riverside facade.
  m.box(-28.6, 7.95, -7.8, 6.25, 14.25, 6.55, stone)
  const west = -31.744
  for (const [base, h] of [[2.17, 2.65], [6.63, 2.42], [10.69, 2.46]]) {
    for (const dz of [-1.70, 0, 1.70]) {
      palaceWindow(m, west, base, -7.8 + dz, 1.45, h, true)
      palaceWindow(m, -28.6 + dz, base, -4.513, 1.42, h)
    }
  }
  for (const dz of [-3.04, -0.87, 0.87, 3.04]) {
    m.box(west - 0.10, 7.77, -7.8 + dz, 0.33, 11.75, 0.19, shadowStone)
    m.box(west - 0.24, 8.47, -7.8 + dz, 0.14, 9.91, 0.13, limestone)
  }
  for (const y of [2.0, 5.93, 7.4, 10.09, 13.8]) m.box(-28.6, y, -7.8, 6.48, 0.24, 6.77, limestone)
  m.box(-28.6, 15.14, -7.8, 6.8, 0.8, 7.1, limestone)
  m.box(-28.6, 15.61, -7.8, 6.29, 0.20, 6.52, slate)
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      m.box(-28.6 + side * 3.17, 15.96, -7.8 + i * 0.80, 0.22, 0.84, 0.15, stone)
      m.box(-28.6 + i * 0.74, 15.96, -7.8 + side * 3.32, 0.15, 0.84, 0.22, stone)
    }
    m.box(-28.6 + side * 3.17, 16.33, -7.8, 0.28, 0.18, 6.62, limestone)
    m.box(-28.6, 16.33, -7.8 + side * 3.32, 6.40, 0.18, 0.28, limestone)
    for (const dz of [-3.20, 3.20]) victoriaTurret(m, -28.6 + side * 3.03, -7.8 + dz)
  }
  m.cylinder(-28.6, 15.7, -7.8, 0.081, 0.042, 5.66, 6, "#a59776")
  // Three folds taper away from the halyard; the slack tip hangs in still air.
  const folds = [[0, 0, 0], [0.38, -0.045, 0.15], [0.61, -0.014, -0.04], [1, -0.20, 0.13]]
  for (let i = 1; i < folds.length; i++) {
    const [a, b] = [folds[i - 1], folds[i]]
    const edge = (u, v, layer) => {
      const t = (u - a[0]) / (b[0] - a[0])
      const y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t
      return [-28.6 + u * 1.88, 20.35 + y + v * 0.87, -7.8 + z + layer * 0.009]
    }
    const strip = (left, right, mid, half, layer, tint) => {
      const l = Math.max(a[0], left), r = Math.min(b[0], right)
      if (r <= l) return
      const low = u => Math.max(0, mid(u) - half), high = u => Math.min(1, mid(u) + half)
      m.quad(edge(l,low(l),layer), edge(r,low(r),layer), edge(r,high(r),layer), edge(l,high(l),layer), tint)
    }
    strip(0,1,()=>0.5,0.5,0,"#354b61")
    for (const mid of [u=>u,u=>1-u]) {
      strip(0,1,mid,0.074,1,"#d4cabb")
      strip(0,1,mid,0.032,2,"#9b4946")
    }
    strip(0,1,()=>0.5,0.14,3,"#d4cabb")
    strip(.42,.58,()=>0.5,0.5,3,"#d4cabb")
    strip(0,1,()=>0.5,0.078,4,"#9b4946")
    strip(.458,.542,()=>0.5,0.5,4,"#9b4946")
  }
  elizabethTower(m)
}

function bridge(m, x, main) {
  const width = main ? 5.85 : 4.5
  const deck = 3.3
  const metal = main ? "#42655c" : "#616568"
  const ramp = (z1, y1, z2, y2) => {
    m.quad([x - width / 2, y1, z1], [x - width / 2, y2, z2], [x + width / 2, y2, z2], [x + width / 2, y1, z1], asphalt)
    for (const side of [-1, 1]) {
      const sx = x + side * width / 2
      m.quad([sx, y1, z1], [sx, y2, z2], [sx, 0.8, z2], [sx, 0.8, z1], shadowStone)
      m.beam([sx, y1 + 0.18, z1], [sx, y2 + 0.18, z2], 0.30, pavement)
    }
  }
  ramp(-12, 0.9, 2, deck)
  ramp(30, deck, 44, 0.9)
  m.box(x, deck - 0.2, 16, width, 0.4, 28, asphalt)
  for (const side of [-1, 1]) {
    const sx = x + side * (width / 2 - 0.06)
    m.box(sx, deck - 0.015, 16, 0.38, 0.37, 28, metal)
    m.box(sx, deck + 0.77, 16, 0.12, 0.11, 28, metal)
    m.box(sx, deck + 0.51, 16, 0.075, 0.055, 28, "#687e70")
    for (let z = 2; z <= 30; z += 0.875)
      m.box(sx, deck + 0.45, z, 0.10, 0.83, 0.095, metal)
    for (let arch = 0; arch < 4; arch++) {
      const base = 2 + arch * 7
      for (let i = 0; i < 8; i++) {
        const archY = s => 0.24 + Math.sin(s * Math.PI) * 2.22
        const u = i / 8, v = (i + 1) / 8
        const p = [sx, archY(u), base + u * 7], q = [sx, archY(v), base + v * 7]
        m.quad(p, q, [sx, 3.16, q[2]], [sx, 3.16, p[2]], metal)
        m.beam(p, q, 0.29, main ? "#779285" : "#838b87")
      }
      if (main) {
        const bz = base + 2
        m.cylinder(sx, deck + 0.3, bz, 0.105, 0.07, 1.52, 5, "#323c3f")
        for (const side of [-1, 0, 1]) {
          const lz = bz + side * 0.29
          if (side) m.beam([sx, deck + 1.39, bz], [sx, deck + 1.76, lz], 0.055, metal)
          const y = deck + 1.75 + (side === 0 ? 0.22 : 0)
          m.cylinder(sx, y, lz, 0.095, 0.15, 0.25, 6, lampGold)
          m.cylinder(sx, y + 0.25, lz, 0.18, 0.042, 0.10, 6, metal)
        }
      }
    }
  }
  for (const z of [2, 9, 16, 23, 30]) {
    m.box(x, 0.9, z, width - 0.25, 2.2, 0.73, "#5f6761")
    m.cylinder(x + width / 2 - 0.2, 0.02, z, 0.65, 0.45, 1.86, 5, "#777b70")
  }
}

function observationPod(m, x, y, lit) {
  const radii = [0.18, 0.50, 0.52, 0.37, 0.25]
  const depths = [-0.97, -0.58, 0.57, 0.79, 0.92]
  const bands = ["#8b9a9e", "#526d78", "#a3aca9", "#667e87"]
  const count = 12
  const rings = radii.map((r, ring) => Array.from({ length: count }, (_, i) => {
    const a = tau * i / count
    return [x + r * Math.cos(a), y + r * Math.sin(a), depths[ring]]
  }))
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    for (let k = 0; k < 4; k++)
      m.quad(rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i], bands[k])
    m.tri([x, y, 0.92], rings[4][i], rings[4][j], lit ? "#d5eff3" : "#93a6a6")
    m.tri([x, y, -0.97], rings[0][j], rings[0][i], "#74858a")
  }
}

function londonEye(m, makeMesh) {
  const x = 48.8, y = 15.6, z = 40.5, r = 12.1, yaw = -1.05
  const supportsStart = m.toFloat32Array().length
  const steel = "#8a9ba2", truss = "#58707b", rimLight = "#d5eff3"
  m.box(x, 1.12, z, 12.4, 0.6, 8.9, "#50585b")
  m.box(x - 3.2, 1.7, z + 1.5, 2.7, 1.3, 2.5, "#667075")
  m.box(x + 4.2, 1.7, z + 1.9, 2.7, 1.3, 2.5, "#667075")
  for (const side of [-1, 1]) {
    const foot = [x + side * 4.0, 1.62, z + 3.6]
    const head = [x, y, z + 1.24]
    m.beam(foot, head, 0.62, steel)
    m.beam([x + side * 5.0, 1.60, z + 3.6], [x, y - 1.02, z + 1.4], 0.24, truss)
    m.beam([x + side * 6.7, 1.38, z + 12.3], head, 0.11, truss)
  }
  m.beam([x, y, z - 1.54], [x, y, z + 1.86], 0.78, "#697980")
  // A low boarding hall and platform ground the wheel on the embankment.
  m.box(x + 4.3, 1.91, z + 3.85, 6.7, 1.24, 2.0, "#415557")
  m.roof(x + 4.3, 2.53, z + 3.85, 7.10, 0.36, 2.20, "#707f83")
  const supports = m.toFloat32Array()
  const cosYaw = Math.cos(yaw), sinYaw = Math.sin(yaw)
  for (let i = supportsStart; i < supports.length; i += 9) {
    const px = supports[i] - x, pz = supports[i + 2] - z
    supports[i] = x + cosYaw * px + sinYaw * pz
    supports[i + 2] = z - sinYaw * px + cosYaw * pz
    const nx = supports[i + 3], nz = supports[i + 5]
    supports[i + 3] = cosYaw * nx + sinYaw * nz
    supports[i + 5] = -sinYaw * nx + cosYaw * nz
  }
  const wheel = makeMesh(7000)
  const at = (a, radius, depth) => [Math.cos(a) * radius, Math.sin(a) * radius, depth]
  for (let i = 0; i < 64; i++) {
    const a = i * tau / 64, b = (i + 1) * tau / 64
    wheel.beam(at(a, r, 0.36), at(b, r, 0.36), 0.17, steel)
    wheel.beam(at(a, r - 0.52, -0.46), at(b, r - 0.52, -0.46), 0.18, truss)
    wheel.beam(at(a, r - 0.46, 0.45), at(b, r - 0.46, 0.45), 0.17, rimLight)
    if (i % 2 === 0) {
      wheel.beam(at(a, r, 0.36), at(b, r - 0.52, -0.46), 0.067, steel)
      const [px, py] = at(a, r + 0.43, 0)
      // Glazed cylindrical capsules have their long axis parallel to the hub.
      // Their nearly circular end elevation reads upright as the wheel turns.
      observationPod(wheel, px, py, i % 10 === 0)
    }
  }
  wheel.sphere(0, 0, 0, 0.82, 0.82, 1.10, "#78888b")

  // Each cable is a ribbon at its physical width for the still renderer.
  // Keep them contiguous so WebGL can feather their edges over the skyline.
  const cableStart = wheel.toFloat32Array().length / 9
  for (let i = 0; i < 64; i++) {
    const a = i * tau / 64, front = i % 2 === 1
    const half = front ? .046 : .058
    const hub = [0, 0, front ? .97 : -.96]
    const rim = at(a, r - (front ? .42 : .34), front ? .26 : -.28)
    // The normal slot holds the in-plane perpendicular and signed distance.
    const l = [-Math.sin(a), Math.cos(a), -half], h = [l[0], l[1], half]
    const edge = ([x,y,z], [dx,dy,d]) => [x + dx*d, y + dy*d, z]
    const p = edge(hub,l), q = edge(hub,h), s = edge(rim,l), t = edge(rim,h)
    const color = front ? steel : truss
    wheel.tri(p, s, t, color, [l, l, h])
    wheel.tri(p, t, q, color, [l, h, h])
  }
  return { mesh: wheel, center: [x, y, z], yaw, cableStart }
}

// Blue byte 77 marks brick, 129 marks stone and 111 marks curtain glass in the facade shader.
const walls = ["#89654d", "#b0a381", "#9e754d", "#9d9981", "#77554d", "#b3a581", "#756d4d"]
const roofs = ["#40504a", "#584b4a", "#39464a", "#4c424a", "#70574a"]
const foliage = ["#38503b", "#47583b", "#53613b", "#30483b", "#41583b", "#495e3b"]

function random(seed) {
  // Deterministic districts keep the same London when a visitor returns.
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const nearCrown = { count: 10, elevations: [-0.97, -0.66, -0.16, 0.32, 0.72, 0.99] }
const farCrown = { count: 7, elevations: [-0.97, -0.60, 0.05, 0.64, 0.99] }
const planeCrown = { count: 8, elevations: [-0.68, 0.05, 0.72], roughness: 1.55 }
const planeTip = { count: 6, elevations: [-0.64, 0.08, 0.70], roughness: 1.4 }

function leafCrown(m, x, y, z, rx, ry, rz, seed, color, profile) {
  // Smooth, softly ragged lobes carry the scale of a mass of leaves. Shared
  // normals across the triangles catch window and sky light continuously.
  const { count, elevations, roughness = 1 } = profile
  const rings = elevations.map((latitude, k) => {
    const radius = Math.sqrt(Math.max(0, 1 - latitude * latitude))
    return Array.from({ length: count }, (_, i) => {
      const a = tau * i / count + seed + 0.14 * (k % 2)
      const noise = roughness * Math.sin(seed * 6.7 + i * 2.71 + k * 1.91)
      const ripple = 1 + 0.11 * noise + 0.095 * Math.sin(a * 3 + k * 0.62 + seed)
      const nx = Math.cos(a) * radius, nz = Math.sin(a) * radius
      const nx1 = nx + 0.17 * noise, ny1 = latitude + 0.19 * Math.sin(seed + i * 1.65 + k), nz1 = nz - noise * 0.12
      const normalLength = Math.hypot(nx1, ny1, nz1)
      return {
        p: [x + (nx * ripple + latitude * 0.09) * rx,
          y + ry * (latitude + 0.10 * roughness * radius * Math.sin(i * 5.67 + k * 1.7 + seed)),
          z + nz * rz * ripple],
        n: [nx1 / normalLength, ny1 / normalLength, nz1 / normalLength],
      }
    })
  })
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    const a = rings[k - 1][i], b = rings[k][i], c = rings[k][j], d = rings[k - 1][j]
    m.tri(a.p, b.p, c.p, color, [a.n, b.n, c.n])
    m.tri(a.p, c.p, d.p, color, [a.n, c.n, d.n])
  }
  // The three-ring crowns have wider caps. Carry their normals to each pole.
  const smoothCaps = elevations.length === 3
  const last = rings.at(-1)
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    m.tri([x, y - ry, z], rings[0][i].p, rings[0][j].p, color,
      smoothCaps && [[0, -1, 0], rings[0][i].n, rings[0][j].n])
    m.tri([x + rx * 0.09, y + ry, z], last[j].p, last[i].p, color,
      smoothCaps && [[0, 1, 0], last[j].n, last[i].n])
  }
}

// London planes along the South Bank. A high leader and four spreading limbs
// leave glimpses of sky between the lower forks. Each limb still uses 120
// foliage triangles, split between a broad crown (48) and two tips (36 each).
function planeBranches(m, base, h, i, seed, timber) {
  const rand = random(Math.floor(seed * 100000))
  const spread = 0.82 + 0.36 * rand()
  for (let k = 0; k < 5; k++) {
    const az = seed + k * tau / 4 + (rand() - 0.5) * 0.62
    const reach = h * (k === 0 ? 0.08 : spread * (0.18 + 0.11 * rand()))
    const dx = Math.cos(az) * reach, dz = Math.sin(az) * reach
    const x = base[0] + dx, z = base[2] + dz
    const y = ground + h * (k === 0 ? 0.82 + 0.12 * rand() : 0.59 + 0.16 * rand())
    const fork = [base[0] + dx * 0.65, base[1] + (y - base[1]) * 0.35, base[2] + dz * 0.65]
    m.beam(base, fork, h * 0.045, timber)
    m.beam(fork, [x, y, z], h * 0.025, timber)
    const r = h * (0.20 + 0.048 * rand())
    const ry = r * (k === 0 ? 1.11 : 0.75 + rand() * 0.32)
    const color = foliage[(i + k) % foliage.length]
    leafCrown(m, x, y, z, r, ry, r * spread, az, color, planeCrown)
    for (const side of [-1, 1]) {
      const turn = az + side * (0.45 + rand() * 0.95)
      const tip = r * (0.34 + 0.25 * rand())
      leafCrown(m, x + Math.cos(turn) * r * 0.76, y + side * ry * (0.26 + 0.36 * rand()),
        z + Math.sin(turn) * r * spread * 0.76, tip, tip * 0.83, tip, turn, color, planeTip)
    }
  }
}

function tree(m, x, z, h, i) {
  const seed = Math.sin(x * 0.57 + z * 0.16) * 190
  const angle = seed * 0.53
  h *= 1.04 + 0.17 * Math.sin(x * 0.9 + z * 0.37)
  const close = Math.abs(x) < 125 && z >= -36 && z < 100
  const boughs = close ? 5 : 3
  const timber = "#625b4d"
  const crownBase = [x + h * 0.038 * Math.sin(seed), ground + h * 0.43, z + h * 0.041 * Math.cos(seed)]
  m.cylinder(x, ground, z, h * 0.068, h * 0.046, h * 0.22, 7, timber)
  m.beam([x, ground + h * 0.18, z], crownBase, h * 0.085, timber)
  if (x > -80 && x < 34 && z >= 36 && z <= 38) return planeBranches(m, crownBase, h, i, seed, timber)
  for (let k = 0; k < boughs; k++) {
    const az = angle + k * 2.39996
    const reach = h * (0.18 + 0.10 * Math.sin(k * 1.81 + seed))
    const cx = crownBase[0] + Math.cos(az) * reach, cz = crownBase[2] + Math.sin(az) * reach
    const cy = ground + h * (0.68 + 0.15 * Math.sin(az * 2.1 + seed))
    const fork = [cx - reach * 0.19, cy - h * 0.22, cz + reach * 0.18]
    m.beam(crownBase, fork, h * 0.045, timber)
    m.beam(fork, [cx, cy, cz], h * 0.025, timber)
    const r = h * (0.245 + 0.048 * Math.cos(az + seed))
    const color = foliage[(i + k) % foliage.length]
    leafCrown(m, cx, cy, cz, r * 1.07, r * (0.87 + k * 0.05), r, az + seed, color, close ? nearCrown : farCrown)
  }
}

function paving(m, x, z, w, d, color, y = ground + 0.03) {
  const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2
  m.quad([a, y, c], [a, y, e], [b, y, e], [b, y, c], color)
}

function roofPlant(m, x, y, z, width, depth, variant) {
  const panel = "#505e64", trim = "#829096"
  const px = x - width * 0.20, pz = z - depth * 0.13
  const w = Math.min(1.84, width * 0.31)
  m.box(px, y + 0.13, pz, w + 0.21, 0.26, 2.24, "#41494c")
  m.box(px, y + 0.55, pz, w, 0.69, 2.02, panel)
  m.cylinder(px, y + 0.90, pz + 0.34, w * 0.32, w * 0.34, 0.13, 10, "#303b41")
  m.cylinder(px, y + 1.03, pz + 0.34, w * 0.24, w * 0.24, 0.035, 10, trim)
  for (const dz of [-0.60, -0.31, -0.02])
    m.box(px - w * 0.51, y + 0.56, pz + dz, 0.055, 0.44, 0.065, "#34464e")
  m.box(px + w * 0.48 + 0.60, y + 0.28, pz - 0.58, 1.22, 0.32, 0.44, "#77838a")
  m.box(px + w * 0.48 + 1.11, y + 0.27, pz - 1.11, 0.30, 0.30, 1.0, "#737c80")
  if (variant % 2 === 0) {
    const gx = x + width * 0.15, gz = z + depth * 0.21
    const long = Math.min(3.5, width * 0.48)
    m.box(gx, y + 0.21, gz, long, 0.40, 1.42, "#59676a")
    m.roof(gx, y + 0.41, gz, long, 0.54, 1.44, "#64828a")
    for (const dx of [-0.26, 0, 0.26])
      m.beam([gx + long * dx, y + 0.95, gz], [gx + long * dx, y + 0.43, gz + 0.73], 0.048, trim)
  } else {
    const ax = x + width * 0.30, az = z + depth * 0.25
    m.cylinder(ax, y, az, 0.075, 0.045, 2.30, 5, "#7d898e")
    m.beam([ax - 0.61, y + 1.94, az + 0.16], [ax + 0.61, y + 2.09, az - 0.16], 0.052, trim)
    for (const dx of [-0.47, -0.07, 0.32])
      m.beam([ax + dx, y + 2.04, az - 0.31], [ax + dx, y + 2.04, az + 0.31], 0.034, trim)
  }
}

function terrace(m, lamps, x, z, width, depth, rand) {
  const count = width > 23 ? 4 : width > 13.5 ? 3 : 2
  const widths = Array.from({ length: count }, () => 0.76 + rand() * 0.51)
  const total = widths.reduce((a, b) => a + b, 0)
  let cursor = x - width / 2
  const family = Math.floor(rand() * roofs.length)
  const baseline = (5.4 + 3.8 * rand()) * (x > 70 && z > 44 ? 0.62 : 1)
  for (let i = 0; i < count; i++) {
    const step = width * widths[i] / total
    const tx = cursor + step / 2
    cursor += step
    const h = baseline + 1.85 * rand()
    const d = depth * (0.86 + rand() * 0.14)
    const w = step - 0.04
    const eave = ground + h
    const facade = walls[Math.floor(rand() * walls.length)]
    const roof = roofs[(family + (rand() > 0.82 ? 1 : 0)) % roofs.length]
    m.box(tx, ground + h / 2, z, w, h, d, facade)
    const cap = "#858480"
    m.box(tx, eave - 0.17, z, w + 0.15, 0.22, d + 0.18, cap)
    const pitched = rand() > 0.39
    if (pitched) {
      if (rand() < 0.52) {
        taper(m, tx, eave, z, w + 0.11, d + 0.15, w - 0.42, d * 0.46, 1.72, roof)
        m.roof(tx, eave + 1.72, z, w - 0.42, 0.56, d * 0.46, roof)
      } else {
        m.roof(tx, eave, z, w + 0.09, 1.95, d + 0.15, roof)
      }
      m.box(tx, eave + 1.96, z, w, 0.105, 0.16, "#596169")
      if (i % 2 === 0 && rand() < 0.63) {
        const dz = z + d * 0.25
        m.box(tx - w * 0.11, eave + 0.74, dz, 1.32, 1.3, 1.8, facade)
        m.roof(tx - w * 0.11, eave + 1.39, dz, 1.45, 0.61, 1.93, slate)
      }
    } else {
      m.box(tx, eave + 0.17, z, w + 0.25, 0.36, d + 0.24, "#44483e")
      m.box(tx, eave + 0.60, z + d * 0.48, w + 0.04, 0.64, 0.27, cap)
      m.box(tx - w * 0.47, eave + 0.60, z, 0.27, 0.64, d, cap)
      m.box(tx, eave + 0.57, z - d * 0.48, w + 0.04, 0.55, 0.23, cap)
      if (Math.abs(tx) < 120 && z < 97) roofPlant(m, tx, eave + 0.36, z, w, d, i)
    }
    if (i === 0 || rand() < 0.45) {
      const stack = eave + (pitched ? 1.54 : 1.02)
      const cx = tx + w * 0.32, cz = z + d * 0.14
      m.box(cx, stack, cz, 0.86, 2.05, 0.74, "#795c50")
      m.box(cx, stack + 1.04, cz, 0.98, 0.17, 0.87, "#8d7160")
      for (const dx of [-0.24, 0.24]) m.cylinder(cx + dx, stack + 1.10, cz, 0.15, 0.13, 0.54, 6, "#986d55")
    }
    const front = z + d / 2 + 0.02
    if (i === 0 && rand() < 0.49) {
      const awning = family === 0 ? "#7e6650" : "#4e6660"
      m.quad([tx - w * 0.38, ground + 2.15, front], [tx + w * 0.38, ground + 2.15, front],
        [tx + w * 0.38, ground + 1.78, front + 0.72], [tx - w * 0.38, ground + 1.78, front + 0.72], awning)
      m.box(tx, ground + 0.93, front, w * 0.60, 1.74, 0.07, "#36494a")
    } else {
      m.box(tx - 0.22 * w, ground + 0.88, front, 0.77, 1.74, 0.06, "#515552")
    }
    // Upper windows are cut by the world-space facade material. Shop glass,
    // fascias and their light strips sit proud of the masonry at street level.
    if (i === 0 && Math.abs(tx) < 97 && rand() < 0.43) {
      const wy = ground + 2.32
      m.box(tx, wy, front + 0.035, w * 0.65, 0.24, 0.13, "#484a45")
      lamps.push({ x: tx, y: wy, z: front + 0.12, w: w * 0.54, h: 0.11, size: 0.6,
        facing: "south", color: rand() > 0.28 ? lampGold : "#aee0dc", phase: rand() })
    }
  }
}

// Rear wings, mansard roofs and enclosed courtyards break up the terraced streets.
function courtyard(m, x, z, w, d, rand) {
  const wall = walls[Math.floor(rand() * walls.length)]
  const roof = roofs[Math.floor(rand() * roofs.length)]
  const h = (6.9 + rand() * 3.45) * (x > 70 && z > 44 ? 0.62 : 1)
  const front = z + d * 0.19
  m.box(x, ground + h * 0.5, front, w, h, d * 0.56, wall)
  taper(m, x, ground + h, front, w + 0.2, d * 0.56 + 0.18, w - 2.1, d * 0.56 - 2.0, 1.6, roof)
  for (const side of [-1, 1]) {
    const wingX = x + side * w * 0.365
    m.box(wingX, ground + h * 0.37, z - d * 0.24, w * 0.27, h * 0.74, d * 0.48, wall)
    m.roof(wingX, ground + h * 0.74, z - d * 0.24, w * 0.28, 0.94, d * 0.5, roof)
  }
  roofPlant(m, x, ground + h + 1.60, front, w * 0.69, d * 0.31, 0)
  const facadeZ = front + d * 0.28
  for (const height of [0.97, h - 0.14]) m.box(x, ground + height, facadeZ, w + 0.18, 0.17, 0.43, "#8b8b80")
  for (const dx of [-0.34, 0.34]) {
    const stackHeight = 2.6
    m.box(x + w * dx, ground + h + 1.7, front - d * 0.14, 1.22, stackHeight, 0.75, "#795c50")
  }
}

function marketHall(m, x, z, w, d) {
  const brick = "#916a54"
  const h = 4.55
  m.box(x, ground + h / 2, z, w, h, d - 0.25, brick)
  for (let i = 0; i < 3; i++) {
    const centre = z + (i - 1) * d / 3
    m.roof(x, ground + h, centre, w + 0.45, 1.75, d / 3, i === 1 ? "#658786" : "#465f62")
    m.box(x - 0.5, ground + h + 1.68, centre, w * 0.65, 0.21, 0.62, "#818e86")
  }
  const fz = z + (d - 0.25) / 2 + 0.02
  for (let i = 0; i < 5; i++) {
    const bx = x + (i - 2) * w * 0.176
    windowArch(m, bx, ground + 0.14, fz, w * 0.12, h * 0.50)
  }
}

function civicSquare(m) {
  // A chapel spire, an open market hall and the abbey close stand apart from
  // the rows of townhouses, just as their rooflines would on an approach to London.
  m.box(-49.2, 3.6, -39, 10.1, 5.5, 6.0, "#958d7a")
  m.roof(-49.2, 6.35, -39, 10.5, 3.7, 6.4, "#53616a")
  m.box(-54.5, 5.65, -39, 3.9, 9.65, 3.9, "#958d7a")
  m.box(-54.5, 10.48, -39, 4.3, 0.58, 4.3, stone)
  taper(m, -54.5, 10.77, -39, 4.03, 4.03, 0.14, 0.14, 6.1, "#404f50")
  for (let i = 0; i < 3; i++) windowArch(m, -51.9 + i * 2.65, 2.3, -35.98, 0.90, 1.9)
  for (const x of [-58, -54.1, -50])
    tree(m, x, -33.9, 3.8, 1)
  paving(m, -11.7, -18.4, 35, 4.30, lawn, ground + 0.06)
  for (let i = 0; i < 8; i++) tree(m, -27 + i * 4.4, -18.2, 2.6, i)
  marketHall(m, 18.6, -39, 13.4, 8.5)
  marketHall(m, -50.2, 52, 14.6, 8.9)
}

function cityBlocks(m, lamps) {
  const rand = random(70193823)
  const streetsX = [-229, -193, -162, -136, -106, -83, -61, -39, -17, 7, 34, 65, 88, 113, 145, 177, 206, 235]
  // Real gaps between blocks form the continuous arterial and quieter side streets.
  const rows = [
    [-153, 21], [-126, 19], [-102, 18], [-79, 17], [-59, 15], [-39, 16.5], [-12, 15.2],
    [52, 15.7], [77, 17.2], [98, 14.1], [122, 17], [147, 15.8],
  ]
  for (const cx of streetsX) {
    for (let z = -190; z < -2; z += 10)
      paving(m, cx, z + 5, cx === 34 ? 5.85 : 2.7, 10, asphalt)
    for (let z = 30; z < 171; z += 10)
      paving(m, cx, z + 5, cx === 34 ? 5.85 : 2.7, 10, asphalt)
  }
  for (const z of [-173, -139.7, -115, -91, -68, -49, -24, 62.5, 88.5, 110, 136.2])
    for (let x = -238; x < 238; x += 14)
      paving(m, x + 7, z, 14, z === -24 ? 4.3 : 2.75, asphalt)
  for (const [z, depth] of rows) {
    for (let c = 0; c < streetsX.length - 1; c++) {
      const left = streetsX[c] + (streetsX[c] === 34 ? 3.73 : 1.92)
      const right = streetsX[c + 1] - (streetsX[c + 1] === 34 ? 3.73 : 1.92)
      const x = (left + right) / 2
      const w = right - left
      if (z === -12 && x > -45 && x < 34) continue
      if (z === 52 && x > -20 && x < 71) continue
      if (z === -59 && x > 34 && x < 113) continue
      if (z === -79 && x >= 65 && x < 145) continue
      const near = Math.abs(x) < 110 && z > -72 && z < 90
      if ((z === -39 && ((x > -61 && x < -39) || (x > 7 && x < 34)))
        || (z === 52 && x > -61 && x < -39)) continue
      const park = rand() < (near ? 0.14 : 0.10)
      paving(m, x, z, w + 2, depth + 1.9, park ? lawn : pavement, ground + 0.045)
      if (park) {
        for (let k = 0; k < (near ? 4 : 1); k++)
          tree(m, left + 2 + rand() * (w - 4), z + (rand() - 0.5) * (depth - 4), 3.5 + rand() * 1.6, k + c)
      } else if (near) {
        if ((c + Math.floor(z / 4)) % 3 === 0) courtyard(m, x, z, w - 1.25, depth - 0.6, rand)
        else terrace(m, lamps, x, z + rand() * 0.5, w - 1, depth - 1, rand)
      } else {
        const parts = w > 20 ? 3 : 2
        let edge = left + 0.35
        for (let part = 0; part < parts; part++) {
          const remaining = right - 0.35 - edge
          const width = part === parts - 1 ? remaining : remaining / (parts - part) * (0.75 + 0.45 * rand())
          const bx = edge + width / 2
          edge += width
          const southBank = x > 100 && (z === 52 || z === 77)
          const h = southBank ? 3.8 + rand() * 4.8 : 5.4 + rand() * 6.6
          const d = depth * (0.78 + rand() * 0.22)
          m.box(bx, ground + h / 2, z, width - 0.06, h, d, walls[Math.floor(rand() * walls.length)])
          const roof = roofs[(c + part) % roofs.length]
          if ((c + part) % 4 === 1) {
            m.box(bx - width * 0.09, ground + h + 0.9, z, width * 0.76, 1.8, d * 0.78, roof)
          } else {
            m.roof(bx, ground + h, z, width + 0.1, 1.55 + rand() * 0.9, d + 0.1, roof)
          }
        }
      }
    }
  }
}

function bendStreets(vertices, start, lamps) {
  // London grew along lanes and property lines. Ease the plotted streets into
  // shallow curves, pinning the two traffic arteries and the bridge abutments.
  const fade = (d, margin) => {
    const k = Math.min(1, Math.max(0, (d - margin) / 18))
    return k * k * (3 - 2 * k)
  }
  // Walls, gables and footpaths reuse the same corners at many elevations.
  const warped = new Map()
  const transform = (x, z) => {
    const key = Math.round((x + 512) * 1000) * 1048576 + Math.round((z + 512) * 1000)
    const cached = warped.get(key)
    if (cached) return cached
    const bank = Math.min(fade(Math.abs(z - 2), 1.5), fade(Math.abs(z - 30), 1.5))
    const cross = Math.min(fade(Math.abs(x - 34), 3.8), fade(Math.abs(x + 106), 3.2))
    const avenue = Math.min(fade(Math.abs(z + 24), 2.6), fade(Math.abs(z - 62.5), 1.9))
    const point = [
      x + cross * bank * (6.4 * Math.sin(z * 0.044 + x * 0.019) + 3.0 * Math.sin(z * 0.068)),
      z + avenue * bank * (4.9 * Math.sin(x * 0.039 + z * 0.016) + 1.95 * Math.sin(x * 0.084)),
    ]
    warped.set(key, point)
    return point
  }
  for (let i = start; i < vertices.length; i += 9) {
    const [x, z] = transform(vertices[i], vertices[i + 2])
    vertices[i] = x
    vertices[i + 2] = z
  }
  for (const lamp of lamps) [lamp.x, lamp.z] = transform(lamp.x, lamp.z)
}

function stPaulsAndCity(m) {
  // A second, smaller silhouette beyond the rooftops gives the eye a destination.
  const x = 66, z = -58.4
  m.box(x, 4.0, z, 17, 6.4, 7.1, "#a99e8c")
  m.roof(x, 7.2, z, 17.5, 2.7, 7.4, slate)
  m.box(x, 3.9, z, 8.7, 6.2, 13.7, "#a99e8c")
  const drum = 18
  m.cylinder(x, 7.5, z, 4.12, 3.9, 3.4, drum, shadowStone)
  for (let i = 0; i < drum; i++) {
    const a = i * tau / drum
    m.cylinder(x + Math.cos(a) * 3.94, 7.7, z + Math.sin(a) * 3.94, 0.14, 0.12, 3.06, 6, limestone)
  }
  m.cylinder(x, 10.9, z, 4.24, 4.0, 0.62, 24, limestone)
  const dome = [[11.52, 4.05], [12.8, 4.00], [14.3, 3.74], [15.8, 3.09], [17.1, 2.27], [18.06, 1.24]]
  for (let k = 1; k < dome.length; k++) {
    const [lowerY, lowerR] = dome[k-1], [upperY, upperR] = dome[k]
    m.cylinder(x, lowerY, z, lowerR, upperR, upperY - lowerY, 24, copper)
    for (let i = 0; i < 12; i++) {
      const a = tau * i / 12
      m.beam([x + Math.cos(a) * lowerR, lowerY, z + Math.sin(a) * lowerR],
        [x + Math.cos(a) * upperR, upperY, z + Math.sin(a) * upperR], 0.09, "#6d7a72")
    }
  }
  m.cylinder(x, 18.06, z, 1.02, 0.89, 0.25, 12, limestone)
  m.cylinder(x, 18.31, z, 0.78, 0.74, 1.06, 12, shadowStone)
  m.cylinder(x, 19.37, z, 1.03, 0.15, 1.35, 12, copper)
  m.cylinder(x, 20.7, z, 0.10, 0.07, 0.94, 6, limestone)
  m.beam([x - 0.32, 21.36, z], [x + 0.32, 21.36, z], 0.1, limestone)

  const glass = "#4e686f", blueGlass = "#42596f", band = "#75838a"
  // St Mary's Axe, its diagonal steel exoskeleton and the neighbouring office towers.
  m.cylinder(83, ground, -80, 3.18, 4.15, 8.4, 9, glass)
  m.cylinder(83, ground + 8.4, -80, 4.15, 3.85, 6.0, 9, blueGlass)
  m.cylinder(83, ground + 14.4, -80, 3.85, 2.7, 4.5, 9, glass)
  m.cylinder(83, ground + 18.9, -80, 2.7, 0.36, 3.18, 9, band)
  const gherkinRings = [[ground, 3.18], [ground + 8.4, 4.15], [ground + 14.4, 3.85],
    [ground + 18.9, 2.7], [ground + 22.08, 0.36]]
  for (let i = 0; i < 9; i++) {
    const at = (level, spoke) => {
      const [height, radius] = gherkinRings[level]
      const phi = tau * spoke / 9
      return [83 + (radius + 0.04) * Math.cos(phi), height, -80 + (radius + 0.04) * Math.sin(phi)]
    }
    for (let j = 0; j < 4; j++) {
      m.beam(at(j, i), at(j + 1, i + 1), 0.10, "#788d91")
      m.beam(at(j, i), at(j + 1, i - 1), 0.065, "#687b80")
    }
  }
  for (let i = 0; i < 3; i++) {
    m.box(103 - i * 0.76, ground + 3.65 + 7.3 * i, -83, 8.7 - 1.6 * i, 7.3, 6.4, i === 1 ? blueGlass : glass)
  }
  m.box(116, 6.2, -79, 7.14, 10.8, 7.6, "#61716f")
  m.box(115.4, 13.4, -79.2, 5.7, 3.8, 6.4, "#54646f")
  m.cylinder(115.4, 15.3, -79.2, 0.14, 0.07, 3.8, 5, band)
}

function distantLondon(m) {
  const rand = random(297133)
  const skylineWall = ["#77664d", "#858381", "#80674d", "#807b81", "#6e6a4d"]
  // The horizon occupies kilometres of real geometry. Deep rows overlap in
  // perspective and dissolve into atmospheric light between taller silhouettes.
  for (let row = 0; row < 8; row++) {
    const z = -180 - row * (28 + row)
    for (let edge = -520; edge < 460;) {
      const w = 5.0 + rand() * (12 + 0.6 * row)
      const d = 7.0 + rand() * 13
      const x = edge + w / 2
      const bz = z + rand() * 9.4
      const h = 3.0 + rand() * 8.2 + 3.0 * Math.max(0, Math.sin(x * 0.022 + row * 0.2))
      const wall = skylineWall[Math.floor(rand() * skylineWall.length)]
      m.box(x, ground + h / 2, bz, w, h, d, wall)
      if (rand() > 0.47) {
        m.box(x - w * 0.1, ground + h + 0.94, bz - 0.5, w * 0.63, 1.88, d * 0.64, roofs[row % roofs.length])
      } else {
        m.roof(x, ground + h, bz, w, 1.8, d, roofs[row % roofs.length])
      }
      edge += w + 1.1 + rand() * 3.1
    }
  }
  // Downriver warehouses and the taller eastern office clusters frame the
  // vanishing point from the river approach. Leave the navigation channel open.
  for (let row = 0; row < 8; row++) {
    const bz = [-12, -42, -75, -109, 44, 70, 105, 142][row]
    let x = 234 + rand() * 4
    while (x < 680) {
      const w = 6.5 + rand() * 11, d = 6.0 + rand() * 8.5
      const z = bz + (rand() - 0.5) * 5.8
      const roof = roofs[Math.floor(rand() * roofs.length)]
      const southBank = row === 4 || row === 5
      const h = (4.9 + rand() * 6.7 + Math.max(0, Math.sin(x * 0.038 + row)) * 3.4) * (southBank ? 0.65 : 1)
      m.box(x, ground + h / 2, z, w, h, d, skylineWall[Math.floor(rand() * skylineWall.length)])
      if (rand() < 0.49) m.roof(x, ground + h, z, w, 1.42, d, roof)
      else m.box(x + 0.42, ground + h + 0.52, z, w * 0.79, 1.04, d * 0.81, "#555c62")
      x += w + 1.5 + rand() * 2.9
    }
  }
  // The low terraces of the Southbank Centre sit just under the wheel's hub.
  // A recessed gallery and a shallow folded roof read across the river.
  m.box(56, 2.4, 57, 19, 3.2, 7.6, "#98948a")
  m.box(56, 4.8, 57, 17.4, 1.65, 6.6, "#445866")
  m.box(56, 5.75, 57, 18.4, 0.35, 7.2, "#a5a39a")
  m.box(57.2, 6.8, 57.2, 12, 1.85, 4.8, "#7d817d")
  m.roof(57.2, 7.73, 57.2, 12.4, 1.15, 5.1, "#8c9490")

  // On the northern bank the City steps up from low shoulders to a handful
  // of distinct crowns. Keep the upper half of the Eye against open sky.
  for (const [x,z,h,w] of [[163,-20,17,10], [180,-31,24,7], [199,-46,22,8],
    [218,-37,19,9], [234,-53,28,7], [335,-30,23,10], [367,-48,20,8]]) {
    m.box(x, ground + h / 2, z, w, h, w * 0.88, "#4b5f6f")
    m.box(x - 0.55, ground + h + 0.7, z, w * 0.77, 1.4, w * 0.70, "#606f78")
  }
  // 20 Fenchurch Street flares out over its narrower base.
  taper(m, 178, ground, -19, 7.3, 7.1, 10.4, 8.8, 22, "#596d6f")
  taper(m, 178, ground + 22, -19, 10.4, 8.8, 9.6, 7.6, 3.1, "#62776f")

  // Looking across Leadenhall's sloping glass face, the narrow service core
  // stays vertical while the western edge retreats through the upper floors.
  const foot = [[189,ground,-45], [202,ground,-45], [202,ground,-36], [189,ground,-36]]
  const crown = [[197,35,-45], [202,35,-45], [202,35,-36], [197,35,-36]]
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4
    m.quad(foot[i], crown[i], crown[next], foot[next], i === 3 ? "#5a706f" : "#43596f")
  }
  m.quad(crown[3], crown[2], crown[1], crown[0], "#839097")
  // The BT Tower breaks the older West End roofscape.
  m.cylinder(-92, ground, -157, 1.26, 1.19, 23.8, 12, "#888982")
  for (let i = 0; i < 5; i++) {
    const y = 14.4 + i * 1.76
    m.cylinder(-92, y, -157, 2.04, 2.04, 0.56, 14, "#5a676c")
  }
  m.cylinder(-92, 23.8, -157, 2.20, 2.20, 3.22, 14, "#43576f")
  m.cylinder(-92, 27.02, -157, 2.26, 1.87, 0.68, 14, "#77858a")
  m.cylinder(-92, 27.7, -157, 0.18, 0.04, 4.1, 8, "#8b928d")
  m.sphere(-92, 31.83, -157, 0.12, 0.12, 0.12, "#ff755c")
  const offices = [[-132,-188,16,8], [-120,-198,22,7.4], [-74,-147,15,7], [-61,-185,19,11],
    [-49,-172,13,8], [-5,-177,15.5,7], [8,-157,18,7], [24,-169,15,11], [40,-154,19,8],
    [61,-166,27,7.7], [69,-167,34,8.6,"terrace"], [77,-157,24,7.4], [86,-136,26,6.6], [92,-142,36,7.8,"plant"],
    [102,-134,22,8.8], [109,-158,27,7.5], [122,-165,30,6.5], [134,-202,19,9]]
  for (const [x,z,h,w,crown] of offices) {
    const d = w * (0.77 + rand() * 0.54)
    const glass = rand() > 0.45 ? "#43576f" : "#485d6f"
    if (crown === "terrace") {
      // Set the top two storeys back from the river-facing corner; one continuous
      // parapet outlines the terrace against the dark tower behind it.
      const terrace = ground + h - 4.8
      m.box(x, (ground + terrace) / 2, z, w, terrace - ground, d, glass)
      m.box(x, terrace + 0.18, z, w, 0.36, d, "#6b7580")
      m.box(x + w * 0.11, terrace + 2.4, z - d * 0.11, w * 0.64, 4.8, d * 0.68, glass)
      continue
    }
    if (crown === "plant") {
      // A brick-coloured acoustic screen encloses the rooftop plant. Its long,
      // narrow cap reads in silhouette, even when the inset louvre band is lost.
      const roof = ground + h - 1.4, screenX = x + w * 0.11
      m.box(x, (ground + roof) / 2, z, w, roof - ground, d, glass)
      m.box(screenX, roof + 1.40, z, w * 0.43, 2.8, d * 0.82, "#69625e")
      m.box(screenX, roof + 1.94, z, w * 0.45, 0.52, d * 0.84, "#464e50")
      m.box(screenX, roof + 2.92, z, w * 0.46, 0.24, d * 0.85, "#878077")
      continue
    }
    m.box(x, ground + h * 0.4, z, w, h * 0.8, d, glass)
    m.box(x - w * 0.05, ground + h * 0.9, z, w * 0.85, h * 0.2, d * 0.94, glass)
    m.box(x, ground + h + 0.43, z, w * 0.62, 0.86, d * 0.65, "#576168")
    if (h > 26) {
      m.cylinder(x, ground + h + 0.85, z, 0.095, 0.045, 3.2, 6, "#7f8b8f")
      m.sphere(x, ground + h + 4.1, z, 0.13, 0.13, 0.13, "#ff755c")
    }
  }
  // London Bridge sits around the bend on the south bank. Each face of the
  // Shard folds separately into the open crown, just to the right of the Eye.
  const bx = 276, bz = 76
  const glassBlades = [[-7.8,-3.6,49,"#536b6f"], [-2,-6.8,46,"#6a808b"], [6,-4.5,51,"#4d636f"],
    [7.3,1.8,47,"#647c88"], [1.2,6.1,50,"#566d6f"], [-5.7,4.3,48,"#77909b"]]
  const edgePoint = ([x,z], y, scale) => [bx + x * scale, y, bz + z * scale]
  for (let i = 0; i < glassBlades.length; i++) {
    const blade = glassBlades[i], next = glassBlades[(i + 1) % glassBlades.length]
    const a = edgePoint(blade, 30, 0.47), b = edgePoint(next, 30, 0.47)
    m.quad(edgePoint(blade, ground, 1), a, b, edgePoint(next, ground, 1), blade[3])
    m.quad(a, edgePoint(blade, blade[2], 0.12), edgePoint(next, blade[2] - 3.2, 0.18), b, blade[3])
  }
  // Thin tower crane in a distant yard, visible against the sky during descent.
  for (const [x,z,h] of [[-63,-103,21], [117,-111,28]]) {
    m.beam([x, ground, z], [x, h, z], 0.24, "#73736a")
    m.beam([x - 3.5, h - 1, z], [x + 11, h - 1, z - 1.5], 0.21, "#837d66")
    m.beam([x - 3.0, h - 1, z], [x, h + 1.9, z], 0.09, "#7c7970")
    m.beam([x, h + 1.9, z], [x + 8, h - 1, z - 1.2], 0.08, "#7c7970")
    m.beam([x + 7, h - 1, z - 1], [x + 7, h - 5.7, z - 1], 0.047, "#596468")
  }
}

function footbridge(m) {
  const { x, deck } = hungerfordTrack
  // Hungerford's railway girder is flanked by the stayed pedestrian decks.
  // The white masts give the long eastern view a second, much finer silhouette.
  m.box(x, deck - 0.35, 16, 3.46, 0.7, 31, "#46565a")
  // The trains run straight onto the approach viaducts tucked into each bank.
  for (const z of [-6.5, 38.5]) m.box(x, (ground + deck) / 2, z, 3.46, deck - ground, 14, "#756d64")
  for (const side of [-1, 1]) {
    const rail = x + side * 1.41
    m.box(rail, 3.91, 16, 0.13, 0.96, 31, "#535e63")
    for (let z = 1; z < 31; z += 1.8)
      m.beam([rail, 3.57, z], [rail, 4.40, z + 1.72], 0.10, "#6d7271")
  }
  for (const z of [6, 16, 26])
    m.cylinder(x, 0.04, z, 1.19, 0.96, 3.0, 8, "#77776f")
  for (const side of [-1, 1]) {
    const path = x + side * 2.88
    m.box(path, 3.20, 16, 1.39, 0.30, 32.5, "#839398")
    m.beam([path + side * 0.59, 3.87, 0], [path + side * 0.59, 3.87, 32], 0.095, "#a3a9a6")
    for (const z of [7.1, 24.9]) {
      const head = [path + side * 1.71, 10.9, z + (z > 16 ? 1 : -1)]
      m.beam([path - side * 0.28, 0.8, z], head, 0.32, "#b1b8b4")
      for (const dz of [-6.0, -4.3, -2.7, 2.7, 4.3, 6.0])
        m.beam(head, [path + side * 0.38, 3.38, z + dz], 0.055, "#b2bbc0")
      m.sphere(path + side * 1.71, 10.96, head[2], 0.09, 0.09, 0.09, "#ffd394")
    }
  }
}

function parkPath(m, points, width, y, color) {
  const sides = points.map(([x,z], i) => {
    const [ax,az] = points[Math.max(0,i-1)], [bx,bz] = points[Math.min(points.length-1,i+1)]
    const scale = width / (2 * Math.hypot(bx-ax,bz-az))
    const px = (az-bz)*scale, pz = (bx-ax)*scale
    return [[x+px,y,z+pz],[x-px,y,z-pz]]
  })
  for (let i=1;i<sides.length;i++) m.quad(sides[i-1][0],sides[i][0],sides[i][1],sides[i-1][1],color)
}

function riversideGardens(m) {
  const path = "#74776b", border = "#777e73"
  parkPath(m,[[-17,39],[-9,41.2],[0,45.1],[6,48],[13,50.2],[24,53.1],[28.3,55]],1.48,0.951,path)
  parkPath(m,[[-16,54],[-10,51.8],[-3,49.1],[4,46.8],[14,44.9],[24,43.7],[28,42.2]],1.12,0.964,path)
  for (let x = -96; x < 117; x += 12.4) {
    if (Math.abs(x-34)<6 || Math.abs(x-49)<5) continue
    const z = 34.6
    for (const dx of [-0.57,0.57]) {
      m.box(x+dx,1.09,z,0.19,0.40,0.44,"#3a4646")
      m.box(x+dx,1.32,z+0.22,0.10,0.68,0.13,"#465456")
    }
    for(const dz of [-0.14,0.06]) m.box(x,1.34,z+dz,1.76,0.09,0.16,"#72665a")
    m.box(x,1.62,z+0.23,1.76,0.18,0.09,"#766958")
    m.cylinder(x+1.35,0.90,z,0.25,0.24,0.68,8,"#465251")
  }
  // Narrow paver expansion strips, stone kerbs and drainage grates.
  for (let x=-124;x<131;x+=2.39) {
    if (Math.abs(x-34) < 3.6) continue
    paving(m,x,33.2,0.043,4.76,"#535e60",0.898)
    if (Math.round(x) % 4 === 0) paving(m,x+0.36,31.20,0.39,0.16,"#475453",0.903)
  }
  for(const z of [30.78,35.57]) m.box(0,0.935,z,248,0.11,0.14,border)
}

function embankmentLight(m, x, y, z) {
  const iron = "#38403f"
  m.cylinder(x, 0.91, z, 0.13, 0.11, 0.58, 6, iron)
  m.cylinder(x, 1.48, z, 0.075, 0.052, y - 1.72, 6, iron)
  m.cylinder(x, y - 0.24, z, 0.085, 0.18, 0.10, 6, iron)
  m.cylinder(x, y - 0.14, z, 0.12, 0.18, 0.28, 6, lampGold)
  m.cylinder(x, y + 0.14, z, 0.22, 0.045, 0.15, 6, iron)
}

function ferryLanding(m) {
  // The river-side fenders define the berth. Their outer faces sit just clear
  // of the launch's rubbing strip when her centre reaches (-23, 25.78).
  const iron = "#475355"
  m.box(-23, 0.25, 27.9, 11.3, 0.68, 1.95, "#4b5352")
  const boards = ["#806f5d", "#766753", "#83715e", "#796854", "#83725f"]
  for (let i = 0; i < 46; i++) {
    const pitch = 11.3 / 46
    m.box(-28.65 + (i + 0.5) * pitch, 0.645, 27.9, pitch - 0.012, 0.11, 1.94, boards[i % boards.length])
  }
  m.box(-23, 0.65, 26.943, 11.3, 0.095, 0.05, "#ab9674")
  for (const x of [-27.8, -25.35, -21.4, -18.4]) {
    m.box(x, 0.39, 26.925, 0.54, 0.37, 0.13, "#323d40")
    m.cylinder(x, 0.7, 27.15, 0.105, 0.09, 0.14, 8, iron)
    m.cylinder(x, 0.84, 27.15, 0.13, 0.12, 0.06, 8, "#686863")
  }
  // Gangway slopes gently from the quay to the deck. Its opening continues
  // through both the quay rail and the short rails along the back of the float.
  for (const x of [-23.72, -22.48]) {
    m.beam([x, 0.65, 28.75], [x, 1.07, 30.88], 0.10, iron)
    for (const [y, z] of [[0.70, 28.75], [1.10, 30.86]])
      m.cylinder(x, y, z, 0.026, 0.026, 0.86, 6, "#88908d")
    m.beam([x, 1.55, 28.75], [x, 1.96, 30.86], 0.056, "#a2a095")
  }
  m.quad([-23.70, 0.708, 28.73], [-23.70, 1.116, 30.90],
    [-22.50, 1.116, 30.90], [-22.50, 0.708, 28.73], "#858379")
  for (const [a, b] of [[-28.4, -23.8], [-22.4, -17.6]]) {
    for (const x of [a, (a + b) / 2, b]) m.cylinder(x, 0.70, 28.72, 0.036, 0.031, 0.79, 6, iron)
    for (const y of [1.05, 1.47]) m.box((a + b) / 2, y, 28.72, b - a, 0.047, 0.047, "#89908a")
  }
  // A shallow enamel shade over the boarding point. Its warm underside stays
  // visible from water level, with a matching point light in the material pass.
  const [lx, ly, lz] = landingLight
  m.cylinder(lx, 0.70, lz + 0.99, 0.10, 0.065, ly - 0.39, 8, iron)
  m.beam([lx, ly + 0.28, lz + 1], [lx, ly + 0.39, lz], 0.076, iron)
  m.beam([lx, ly - 0.05, lz + 0.98], [lx, ly + 0.33, lz + 0.38], 0.047, iron)
  m.cylinder(lx, ly + 0.13, lz, 0.045, 0.045, 0.26, 8, iron)
  m.cylinder(lx, ly + 0.02, lz, 0.285, 0.078, 0.13, 12, "#657172")
  m.cylinder(lx, ly - 0.023, lz, 0.171, 0.235, 0.043, 12, lampGold)

  waitingPassenger(m, -25.2, 27.47, 1.70, "#97785d", "#423f43", true)
  waitingPassenger(m, -22.8, 28.17, 1.78, "#576c71", "#3b4146", false)
}

function waterfrontDetails(m) {
  for (let x = -114; x <= 120; x += 6) {
    if (Math.abs(x - 34) > 3.4 && Math.abs(x + 106) > 3.0) embankmentLight(m, x, 3.35, 1.67)
  }
  for (let x = -111; x <= 121; x += 8) {
    if (Math.abs(x - 34) > 3.4 && Math.abs(x + 106) > 3.0) embankmentLight(m, x, 3.65, 31.6)
  }
  // Cast iron quay rail, expansion joints and the dark tide mark below the coping.
  for (const side of [0, 1]) {
    const z = side ? 30.54 : 1.50
    const face = side ? 29.86 : 2.14
    for (let x = -114; x < 119; x += 3) {
      if (Math.abs(x - 33) < 5 || Math.abs(x + 106) < 4) continue
      m.box(x, 1.47, z, 0.07, 0.74, 0.07, "#4d5350")
      if (side && x === -24) continue
      m.box(x + 1.5, 1.82, z, 3.04, 0.08, 0.09, "#5b5e56")
      if (x % 6 === 0) m.box(x, 0.54, face, 0.055, 0.89, 0.035, "#4c5250")
    }
    m.box(0, 0.16, face, 280, 0.23, 0.031, "#505954")
  }
  ferryLanding(m)
  for (const x of [-120, -44, 19, 80]) {
    m.box(x, 1.13, 29.75, 0.61, 0.20, 0.45, "#8a8b78")
    m.beam([x - 0.22, 1.2, 29.67], [x - 0.22, 0.04, 29.53], 0.07, "#76796e")
    m.beam([x + 0.22, 1.2, 29.67], [x + 0.22, 0.04, 29.53], 0.07, "#76796e")
    for (const y of [0.28, 0.57, 0.86]) m.box(x, y, 29.57, 0.47, 0.055, 0.055, "#777b73")
  }
  // A low covered Thames-side arcade. The stone returns create dark reveals
  // between the bays, while the sawtooth roof catches the last skylight.
  const bx = 78, bz = 41
  m.box(bx, 3.65, bz, 23, 5.7, 7.1, "#9f9b81")
  m.box(bx, 6.59, bz, 23.25, 0.22, 7.32, "#828581")
  m.roof(bx, 6.68, bz, 22.5, 1.65, 7.0, slate)
  for (let i = -3; i <= 3; i++) {
    m.box(bx + i * 3.15, 3.6, bz - 3.62, 0.37, 5.6, 0.46, "#938f7c")
    m.box(bx + i * 3.15, 7.32, bz + 1.5, 1.52, 0.88, 1.20, "#858278")
    m.roof(bx + i * 3.15, 7.75, bz + 1.5, 1.66, 0.48, 1.38, slate)
  }
}

function roadsAndFurniture(m) {
  const deckY = z => z <= -12 || z >= 44 ? 0.91 : z < 2 ? 0.91 + (z + 12) / 14 * 2.39 :
    z <= 30 ? 3.3 : 3.3 - (z - 30) / 14 * 2.39
  const paint = "#aaa798"
  for (let z = -115; z < 130; z += 4.2) {
    if ([-91, -68, -49, -24, 62.5, 88.5, 110].some(cross => Math.abs(cross - z) < 3.2)) continue
    const y = deckY(z) + 0.022, y1 = deckY(z + 1.65) + 0.022
    m.quad([33.95, y, z], [33.95, y1, z + 1.65], [34.05, y1, z + 1.65], [34.05, y, z], paint)
  }
  for (let x = -118; x <= 119; x += 5.4) {
    if ([34, -106].some(cross => Math.abs(cross - x) < 5)) continue
    paving(m, x, -24, 1.65, 0.075, paint, 0.887)
  }
  for (const z of [-13.85, 45.8])
    for (let k = -3; k <= 3; k++) paving(m, 34 + k * 0.65, z, 0.31, 1.28, paint, 0.927)
  // A pair of bus stops: glazed rear panel, steel canopy, and illuminated flag.
  for (const [x, z] of [[29.65,-14.4], [38.05,44.5]]) {
    m.box(x, 1.98, z, 0.11, 2.12, 2.52, "#546b70")
    m.box(x, 3.10, z, 1.38, 0.14, 2.84, "#495457")
    for (const dz of [-1.12, 1.12]) m.box(x + 0.37, 1.98, z + dz, 0.065, 2.12, 0.065, "#87918e")
    m.box(x + 0.29, 1.40, z, 0.40, 0.10, 1.50, "#65615a")
    m.cylinder(x - 0.21, 0.91, z + 1.95, 0.065, 0.059, 2.52, 6, "#757c79")
    m.box(x - 0.21, 3.40, z + 1.95, 0.14, 0.51, 0.49, "#b64940")
  }
}

function riverBend(x) {
  const smooth = (left,right) => {
    const t = Math.max(0,Math.min(1,(x-left)/(right-left)))
    return t*t*(3-2*t)
  }
  return 33*smooth(96,236) - 12*smooth(298,448)
}

function riverfront(m) {
  // Adjacent slabs share end vertices. Once displaced the downriver quays and
  // the street grid follow the same smooth bend as the water mesh.
  for (let x = -900; x < 900; x += 12) {
    m.box(x+6,-3.59,-497.9,12,8.82,999.8,land)
    m.box(x+6,-3.59,429.9,12,8.82,799.8,land)
    if (Math.abs(x)>700) continue
    for (const z of [1.8, 30.2]) {
      m.box(x+6,0.21,z,12,1.68,0.65,"#73746c")
      m.box(x+6,1.07,z,12,0.15,0.86,"#888a80")
    }
    if (Math.abs(x)<330) {
      paving(m,x+6,33.2,12,5.0,pavement,ground+0.065)
      paving(m,x+6,-0.65,12,3.35,pavement,ground+0.065)
    }
  }
  paving(m, 5.4, 47, 47, 17.1, lawn, ground + 0.08)
  paving(m, 53, 48.1, 28.8, 21.9, lawn, ground + 0.08)
  const rand = random(60857)
  for (let i = 0; i < 37; i++) {
    const x = -150 + i * 8.05
    if (Math.abs(x - 34) < 7 || (x > 40 && x < 61) || Math.abs(x + 106) < 5) continue
    tree(m, x + rand() * 1.45, 36.3 + rand() * 1.7, 3.7 + rand() * 1.15, i)
  }
  for (let i = 0; i < 12; i++) {
    const x = -17 + i * 4.0
    tree(m, x + rand() * 1.8, 51 + rand() * 3.8, 4.3 + rand() * 1.3, i)
  }
}

function traffic() {
  const cabs = [
    { x: 32.65, forward: true, kind: "bus", phase: 0.475, speed: 1.8, color: "#a43835" },
    { x: 35.35, forward: false, kind: "car", phase: 0.39, speed: 2.4, color: "#c9bda8" },
    { x: 32.65, forward: true, kind: "car", phase: 0.28, speed: 2.16, color: "#415160" },
  ]
  const routes = cabs.map(({ x, forward, ...vehicle }) => {
    const points = [[x, 0.91, -170], [x, 0.91, -12], [x, 3.3, 2], [x, 3.3, 30], [x, 0.91, 44], [x, 0.91, 168]]
    if (!forward) points.reverse()
    return { ...vehicle, points, from: points[0], to: points[points.length - 1] }
  })
  for (const [z, forward, color, phase] of [
    [-22.99, true, "#855448", 0.47], [-25.01, false, "#849091", 0.63],
    [61.85, true, "#b7a383", 0.57], [63.15, false, "#872e30", 0.42],
  ]) {
    const points = [-226,96,112,128,144,160,176,192,208,226].map(x=>[x,0.91,z+riverBend(x)])
    if (!forward) points.reverse()
    routes.push({ points, from: points[0], to: points[points.length-1], kind: "car", speed: 2.1, color, phase })
  }
  return routes
}

export function buildCity(mesh, makeMesh) {
  const lamps = []
  riverfront(mesh)
  const streetsStart = mesh.toFloat32Array().length
  cityBlocks(mesh, lamps)
  civicSquare(mesh)
  bendStreets(mesh.toFloat32Array(), streetsStart, lamps)
  distantLondon(mesh)
  stPaulsAndCity(mesh)
  westminster(mesh)
  bridge(mesh, 34, true)
  bridge(mesh, -106, false)
  footbridge(mesh)
  bridge(mesh, 189, false)
  waterfrontDetails(mesh)
  riversideGardens(mesh)
  roadsAndFurniture(mesh)
  const wheel = londonEye(mesh, makeMesh)
  const vertices = mesh.toFloat32Array()
  for (let i=0;i<vertices.length;i+=9) {
    if (vertices[i]>96) vertices[i+2] += riverBend(vertices[i])
  }
  for (const lamp of lamps) lamp.z += riverBend(lamp.x)
  return { lamps, routes: traffic(), wheel }
}
