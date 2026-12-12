import { quayWalkAt, quayWalkers } from "./london-promenade.js"
import { clockVertices, generateWorld } from "./london-world.js"
import { sunrise } from "./london-atmosphere.js"
import { makeMesh } from "./london-geometry.js"
import { ferryBerth, riverLaunch } from "./london-transport.js"

function project(matrix, x, y, z) {
  return [
    matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
    matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
    matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14],
    matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15],
  ]
}

function planeDistance(point, plane) {
  const coordinate = point[plane >> 1]
  return point[3] + (plane % 2 ? -coordinate : coordinate)
}

function outside(point) {
  let mask = 0
  for (let plane = 0; plane < 6; plane++) {
    if (planeDistance(point, plane) < 0) mask |= 1 << plane
  }
  return mask
}

// Clip before the perspective divide. Geometry crossing the eye or near plane
// remains finite, and the visible part of a long bridge or river face survives.
function clipPlane(polygon, plane) {
  const clipped = []
  let previous = polygon[polygon.length - 1]
  let previousDistance = planeDistance(previous, plane)
  for (const point of polygon) {
    const distance = planeDistance(point, plane)
    if ((previousDistance < 0) !== (distance < 0)) {
      const t = previousDistance / (previousDistance - distance)
      clipped.push(previous.map((value, i) => value + t * (point[i] - value)))
    }
    if (distance >= 0) clipped.push(point)
    previous = point
    previousDistance = distance
  }
  return clipped
}

const windowTones = [[28, 45, 58], [62, 78, 92], [169, 121, 83], [225, 177, 120], [200, 208, 196]]

// A low-frequency dawn reflection shared by all the panes on one face.
const glassSky = Array.from({ length: 64 }, (_, i) => {
  const t = i / 63
  return [32 + 93 * t, 52 + 49 * t, 73 + 24 * t]
})

function windowColor(horizontal, vertical, family, salt, reflectedLight) {
  const u = horizontal / (family === 111 ? 1.45 : 2.45)
  const v = (vertical - 0.85) / (family === 111 ? 2.4 : 2.7)
  if (v < 0.20) return null
  const col = Math.floor(u), floor = Math.floor(v)
  const x = Math.abs(u - col - 0.5), y = Math.abs(v - floor - 0.52)
  if (x > (family === 111 ? 0.42 : 0.215) || y > (family === 111 ? 0.35 : 0.24)) return null
  if (family === 111) {
    const floorSeed = Math.imul(floor + 31, 19349663) ^ Math.imul(salt, 83492791)
    if ((floorSeed & 3) !== 0) {
      // Suites share a fixture colour across neighboring bays; some floors are dark throughout.
      const suite = Math.floor((col + (floorSeed & 3)) / 4)
      const hash = Math.imul(suite ^ 0x2f35, 73856093) ^ floorSeed
      const occupied = (hash ^ (hash >>> 15)) >>> 0
      if (occupied % 100 < 30) return windowTones[occupied & 1 ? 2 : 4]
    }
    const horizon = reflectedLight + Math.min(vertical * 0.65, 16)
    return glassSky[Math.min(63, Math.max(0, Math.round(horizon)))]
  }
  const hash = Math.imul(col ^ 0x2f35, 73856093) ^ Math.imul(floor + 31, 19349663) ^ Math.imul(salt, 83492791)
  const choice = ((hash ^ (hash >>> 15)) >>> 0) % 100
  if (choice < 45) return windowTones[0]
  if (choice < 60) return windowTones[1]
  if (choice < 79) return windowTones[2]
  return windowTones[choice < 96 ? 3 : 4]
}

function rasterize(a, b, c, color, family, salt, reflectedLight, image, depth, savePixel) {
  const { width, height, data } = image
  const dx1 = b[0] - a[0], dx2 = c[0] - a[0]
  const dy1 = b[1] - a[1], dy2 = c[1] - a[1]
  const area = dx1 * dy2 - dx2 * dy1
  if (Math.abs(area) < 0.015) return
  const left = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5))
  const right = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0]) - 0.5))
  const top = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5))
  const bottom = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5))
  const bx = dy2 / area, by = -dx2 / area, cx = -dy1 / area, cy = dx1 / area
  const dzB = b[2] - a[2], dzC = c[2] - a[2]
  const dwB = b[3] - a[3], dwC = c[3] - a[3]
  const duB = b[4] - a[4], duC = c[4] - a[4]
  const dvB = b[5] - a[5], dvC = c[5] - a[5]

  for (let y = top; y <= bottom; y++) {
    let u = (left + 0.5 - a[0]) * bx + (y + 0.5 - a[1]) * by
    let v = (left + 0.5 - a[0]) * cx + (y + 0.5 - a[1]) * cy
    let p = y * width + left
    for (let x = left; x <= right; x++, p++, u += bx, v += cx) {
      if (u < 0 || v < 0 || u + v > 1) continue
      // Z/W is affine in screen space. Recover eye distance separately for fog.
      const z = a[2] + u * dzB + v * dzC
      if (z >= depth[p]) continue
      if (savePixel) savePixel(p)
      depth[p] = z
      const distance = 1 / (a[3] + u * dwB + v * dwC)
      const haze = Math.max(0, Math.min(0.83, (distance - 50) * 0.0031))
      let surface = color
      if (family) {
        const horizontal = (a[4] + u * duB + v * duC) * distance
        const vertical = (a[5] + u * dvB + v * dvC) * distance
        surface = windowColor(horizontal, vertical, family, salt, reflectedLight) || color
      }
      data[p * 4] = surface[0] + (111 - surface[0]) * haze
      data[p * 4 + 1] = surface[1] + (120 - surface[1]) * haze
      data[p * 4 + 2] = surface[2] + (151 - surface[2]) * haze
      data[p * 4 + 3] = 255
    }
  }
}

function nightColor(vertices, i, kind, offset) {
  const r = vertices[i + 6], g = vertices[i + 7], b = vertices[i + 8]
  if (kind === "lamp" || kind === "water") return [255 * r, 255 * g, 255 * b]
  // Explicit light cores in the city mesh retain their emission in the static view.
  const rgb = (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255)
  if (rgb === 0x26383d) return [190, 101, 42]
  if (rgb === 0xffd394 || rgb === 0xffdba1 || rgb === 0xd5eff3) return [255 * r, 255 * g, 255 * b]
  const nx = vertices[i + 3], ny = vertices[i + 4], nz = vertices[i + 5]
  const moon = Math.max(0, -0.48 * nx + 0.69 * ny + 0.54 * nz)
  if (kind === "wheel") return [24 + r * (112 + 49 * moon), 38 + g * (120 + 47 * moon), 57 + b * (138 + 42 * moon)]

  const x = (vertices[i] + vertices[i + 9] + vertices[i + 18]) / 3 + offset[0]
  const y = (vertices[i + 1] + vertices[i + 10] + vertices[i + 19]) / 3 + offset[1]
  const z = (vertices[i + 2] + vertices[i + 11] + vertices[i + 20]) / 3 + offset[2]
  const clock = Math.abs(x - 12) < 3.25 && Math.abs(z + 2) < 3.25 && Math.abs(y - 21.2) < 2.2
  if (clock && r > 0.95 && g > 0.80 && b < 0.75) return [255, 222, 153]
  // The Palace and Elizabeth Tower are floodlit from the quay after dusk.
  const palace = x > -34 && x < 16 && z > -18 && z < 2 && y > 1.8
  const warm = palace ? Math.max(0, 0.27 + 0.46 * nz + 0.28 * Math.abs(nx) - 0.16 * ny) : 0
  const roof = Math.max(0, ny)
  return [
    10 + r * (40 + 42 * moon + 14 * roof + 158 * warm),
    19 + g * (47 + 45 * moon + 13 * roof + 108 * warm),
    34 + b * (60 + 47 * moon + 19 * roof + 46 * warm),
  ]
}

function drawMesh(vertices, offset, kind, matrix, image, depth, savePixel) {
  for (let i = 0; i < vertices.length; i += 27) {
    const nx = vertices[i + 3], ny = vertices[i + 4], nz = vertices[i + 5]
    const material = Math.round(255 * vertices[i + 8])
    const family = kind === "city" && Math.abs(ny) < (material === 111 ? 0.35 : 0.20) &&
      (material === 77 || material === 129 || material === 111) ? material : 0
    const salt = family ? Math.round(2 * (vertices[i] * nx + vertices[i + 2] * nz + (family === 111 ? vertices[i + 1] * ny : 0))) : 0
    const points = []
    let shared = 63, combined = 0
    for (let j = i; j < i + 27; j += 9) {
      const point = project(matrix, vertices[j] + offset[0], vertices[j + 1] + offset[1], vertices[j + 2] + offset[2])
      point.push(vertices[j] * nz - vertices[j + 2] * nx, vertices[j + 1] + offset[1])
      const mask = outside(point)
      shared &= mask
      combined |= mask
      points.push(point)
    }
    if (shared) continue
    let polygon = points
    for (let plane = 0; combined && plane < 6 && polygon.length; plane++) {
      if (combined & (1 << plane)) polygon = clipPlane(polygon, plane)
    }
    if (polygon.length < 3 || polygon.some(p => p[3] < 1e-8)) continue
    for (const point of polygon) {
      const w = 1 / point[3]
      point[0] = (point[0] * w + 1) * 0.5 * image.width
      point[1] = (1 - point[1] * w) * 0.5 * image.height
      point[2] *= w
      point[3] = w
      point[4] *= w
      point[5] *= w
    }
    const color = nightColor(vertices, i, kind, offset)
    let reflectedLight = 0
    if (family === 111) {
      // The fourth matrix row is the view direction. Reflect it toward the sunrise.
      const twiceDot = 2 * (matrix[3] * nx + matrix[7] * ny + matrix[11] * nz)
      const east = (matrix[3] - twiceDot * nx) * sunrise[0] + (matrix[11] - twiceDot * nz) * sunrise[2]
      reflectedLight = 7 + Math.max(0, east) * 49
    }
    for (let j = 1; j + 1 < polygon.length; j++) rasterize(polygon[0], polygon[j], polygon[j + 1], color, family, salt, reflectedLight, image, depth, savePixel)
  }
}

// A cable can be less than half a pixel across in the still view. Trace
// its centreline and share coverage between the two nearest pixel centres.
function drawCables(vertices, center, matrix, { width, height, data }, depth) {
  function point(i) {
    const p = center.map((v, k) => v + vertices[i + k])
    const [x, y, z, w] = project(matrix, ...p)
    return [(1 + x/w) * width * 0.5 - 0.5, (1 - y/w) * height * 0.5 - 0.5, z/w]
  }
  const midpoint = (a, b) => a.map((v, k) => (v + b[k]) * 0.5)
  const steel = [76, 90, 117]
  // Each pair of triangles is one ribbon, ordered p,s,t and p,t,q.
  for (let i = 0; i < vertices.length; i += 54) {
    const left = point(i + 9), right = point(i + 18)
    const a = midpoint(point(i), point(i + 45)), b = midpoint(left, right)
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const axis = Math.abs(dx) > Math.abs(dy) ? 0 : 1
    const span = b[axis] - a[axis]
    if (Math.abs(span) < 1) continue
    const area = dx * (right[1] - left[1]) - dy * (right[0] - left[0])
    const alpha = Math.min(0.94, Math.abs(area / span))
    const end = Math.max(a[axis], b[axis])
    for (let u = Math.ceil(Math.min(a[axis], b[axis])); u <= end; u++) {
      const t = (u - a[axis]) / span
      const v = a[1-axis] + t * (b[1-axis] - a[1-axis])
      for (let j = Math.floor(v); j <= Math.floor(v) + 1; j++) {
        const x = axis ? j : u, y = axis ? u : j
        if (x < 0 || x >= width || y < 0 || y >= height) continue
        const p = y * width + x
        if (a[2] + t * (b[2] - a[2]) >= depth[p]) continue
        const coverage = alpha * (1 - Math.abs(j - v))
        for (let k = 0; k < 3; k++) data[4*p+k] += (steel[k] - data[4*p+k]) * coverage
      }
    }
  }
}

function riverLights() {
  const river = makeMesh()
  river.quad([-400, 0, 2], [-400, 0, 30], [400, 0, 30], [400, 0, 2], "#183349")
  const reflections = [[-29, 2.5, "#bc885d"], [-14, 2.5, "#957154"], [1, 2.5, "#b18a61"], [12, 2.5, "#d1a26f"],
    [32, 5, "#b8a57e"], [32, 14, "#a79b79"], [32, 22, "#b7a67e"], [49, 29, "#9bacc5"]]
  let seed = 8159
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  for (let i = 0; i < 1500; i++) {
    const reflected = i % 3 !== 0
    const [sourceX, sourceZ, light] = reflections[Math.floor(random() * reflections.length)]
    const reach = random()
    // Glints stretch from each light towards the downstream camera. The short
    // wave crests run across the sightline, breaking the light into fine bands.
    const x = reflected ? sourceX - reach * 28 + (random() - 0.5) * (1 + 3 * reach) : -100 + 350 * random()
    const z = reflected ? sourceZ + (26 - sourceZ) * reach * 0.37 + (random() - 0.5) * (0.4 + 3 * reach) : 2.3 + random() * 27.3
    const halfWidth = 0.07 + random() * 0.38
    const halfDepth = 0.025 + random() * 0.065
    river.quad([x, 0.018, z - halfWidth], [x - halfDepth, 0.018, z],
      [x, 0.018, z + halfWidth], [x + halfDepth, 0.018, z], reflected ? light : "#476276")
  }
  return river.toFloat32Array()
}

function litWindows(lamps) {
  const mesh = makeMesh()
  const tones = ["#e3a66c", "#ffd096", "#c09577", "#f6b577", "#bdc5bf"]
  for (const lamp of lamps) {
    const { x, y, z, w = 0.48, h = 0.65, phase = 0 } = lamp
    const color = lamp.color === "#aee0dc" ? lamp.color : tones[Math.min(tones.length - 1, Math.floor(phase * tones.length))]
    const left = -w / 2, right = w / 2, sill = y - h / 2, head = y + h / 2
    const point = lamp.facing === "east"
      ? (u, v) => [x + 0.017, v, z - u]
      : (u, v) => [x + u, v, z + 0.017]
    mesh.quad(point(left, sill), point(right, sill), point(right, head), point(left, head), color)
  }
  return mesh.toFloat32Array()
}

// Bake the world heading into positions and normals once for the static view.
function orientMesh(vertices, yaw) {
  if (!yaw) return vertices
  const oriented = vertices.slice()
  const cosine = Math.cos(yaw), sine = Math.sin(yaw)
  for (let i = 0; i < vertices.length; i += 9) {
    for (const j of [i, i + 3]) {
      oriented[j] = cosine * vertices[j] + sine * vertices[j + 2]
      oriented[j + 2] = -sine * vertices[j] + cosine * vertices[j + 2]
    }
  }
  return oriented
}

export function createFallback(canvas, prepared) {
  const ctx = canvas.getContext("2d", { alpha: false })
  if (!ctx) return null
  const { city, wheel, lamps, clockOffset } = prepared || generateWorld()
  const origin = [0, 0, 0]
  const ferry = orientMesh(riverLaunch().toFloat32Array(), ferryBerth.yaw)
  const walk = quayWalkAt({x:ferryBerth.x, dx:1})
  const walkers = orientMesh(quayWalkers(walk.step).toFloat32Array(), walk.yaw)
  const eye = orientMesh(wheel.vertices, wheel.yaw)
  const cables = eye.subarray(wheel.cableStart * 9)
  const layers = [[riverLights(), origin, "water"], [city.subarray(0, clockOffset), origin, "city"],
    [walkers, walk.position, "city"],
    [eye.subarray(0, wheel.cableStart * 9), wheel.center, "wheel"],
    [ferry, [ferryBerth.x, ferryBerth.y, ferryBerth.z], "ferry"], [litWindows(lamps), origin, "lamp"]]
  let drawnMatrix, drawnMinute, image, depth, rgba
  // Only the handful of pixels under the hands need their colour and depth restored.
  const covered = []
  return ({matrix, sunUV, focalRatio}) => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, 1280 / w, Math.sqrt(800000 / (w * h)))
    const width = Math.max(1, Math.round(w * scale))
    const height = Math.max(1, Math.round(h * scale))
    const minute = Math.floor(Date.now() / 60000)
    const sameView = width === canvas.width && height === canvas.height && drawnMatrix &&
      matrix.every((n, i) => n === drawnMatrix[i])
    if (sameView && drawnMinute === minute) return
    let first = width * height, last = -1
    if (sameView) {
      for (let i = covered.length - 3; i >= 0; i -= 3) {
        const p = covered[i]
        rgba[p] = covered[i + 1]
        depth[p] = covered[i + 2]
        first = Math.min(first, p)
        last = Math.max(last, p)
      }
    } else {
      canvas.width = width
      canvas.height = height
      const sky = ctx.createLinearGradient(0, 0, 0, height)
      sky.addColorStop(0, "#121d36")
      sky.addColorStop(0.21, "#464e6d")
      sky.addColorStop(0.38, "#908099")
      sky.addColorStop(0.50, "#d69a87")
      sky.addColorStop(1, "#253953")
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, width, height)
      const x = width * sunUV[0], y = height * (1 - sunUV[1])
      const radius = height * focalRatio * .024
      const sun = ctx.createRadialGradient(x, y, 0, x, y, 14 * radius)
      sun.addColorStop(0, "#f7dfc8")
      sun.addColorStop(.038, "#f6d9bc")
      sun.addColorStop(.11, "#f2bc98")
      sun.addColorStop(.28, "#ffbe95a8")
      sun.addColorStop(1, "#f9a29000")
      ctx.fillStyle = sun
      ctx.fillRect(0, 0, width, height)
      image = ctx.getImageData(0, 0, width, height)
      rgba = new Uint32Array(image.data.buffer)
      depth = new Float32Array(width * height).fill(Infinity)
      for (const [vertices, offset, kind] of layers) drawMesh(vertices, offset, kind, matrix, image, depth)
      drawCables(cables, wheel.center, matrix, image, depth)
      drawnMatrix = matrix.slice()
    }
    covered.length = 0
    drawMesh(clockVertices(minute), origin, "city", matrix, image, depth, p => {
      covered.push(p, rgba[p], depth[p])
      first = Math.min(first, p)
      last = Math.max(last, p)
    })
    if (!sameView) ctx.putImageData(image, 0, 0)
    else if (last >= first) {
      const top = Math.floor(first / width)
      ctx.putImageData(image, 0, 0, 0, top, width, Math.floor(last / width) - top + 1)
    }
    drawnMinute = minute
  }
}
