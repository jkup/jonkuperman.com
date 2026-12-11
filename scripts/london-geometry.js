function subtract(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function normalize(v) {
  const length = Math.hypot(...v)
  return length ? v.map(component => component / length) : [0, 0, 0]
}

const palette = new Map()
function rgb(hex) {
  let color = palette.get(hex)
  if (!color) {
    const value = Number.parseInt(hex.slice(1), 16)
    color = [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
    palette.set(hex, color)
  }
  return color
}

const circles = new Map()
function circle(sides) {
  if (!circles.has(sides)) {
    circles.set(sides, Array.from({ length: sides }, (_, i) => {
      const angle = (2 * Math.PI * i) / sides
      return [Math.cos(angle), Math.sin(angle)]
    }))
  }
  return circles.get(sides)
}

// Flat-shaded triangles. Vertex layout is XYZ, normal XYZ, sRGB, all float32.
// For two-sided surfaces authored with tri/quad, use gl_FrontFacing to orient
// the normal toward the camera. The solid primitives wind counterclockwise outside.
export function makeMesh(initialTriangles = 32) {
  let vertices = new Float32Array(27 * initialTriangles)
  let used = 0

  function writeVertex(point, nx, ny, nz, tint) {
    vertices[used] = point[0]
    vertices[used + 1] = point[1]
    vertices[used + 2] = point[2]
    vertices[used + 3] = nx
    vertices[used + 4] = ny
    vertices[used + 5] = nz
    vertices[used + 6] = tint[0]
    vertices[used + 7] = tint[1]
    vertices[used + 8] = tint[2]
    used += 9
  }

  function tri(a, b, c, color, normals) {
    const abX = b[0] - a[0], abY = b[1] - a[1], abZ = b[2] - a[2]
    const acX = c[0] - a[0], acY = c[1] - a[1], acZ = c[2] - a[2]
    let nx = abY * acZ - abZ * acY
    let ny = abZ * acX - abX * acZ
    let nz = abX * acY - abY * acX
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz)
    if (length < 1e-9) return
    const tint = rgb(color)
    if (used + 27 > vertices.length) {
      const larger = new Float32Array(vertices.length * 2)
      larger.set(vertices)
      vertices = larger
    }
    if (normals) {
      const [na, nb, nc] = normals
      writeVertex(a, na[0], na[1], na[2], tint)
      writeVertex(b, nb[0], nb[1], nb[2], tint)
      writeVertex(c, nc[0], nc[1], nc[2], tint)
    } else {
      nx /= length
      ny /= length
      nz /= length
      writeVertex(a, nx, ny, nz, tint)
      writeVertex(b, nx, ny, nz, tint)
      writeVertex(c, nx, ny, nz, tint)
    }
  }

  function quad(a, b, c, d, color) {
    tri(a, b, c, color)
    tri(a, c, d, color)
  }

  function sides(bottom, top, color) {
    for (let i = 0; i < bottom.length; i++) {
      const next = (i + 1) % bottom.length
      quad(bottom[i], top[i], top[next], bottom[next], color)
    }
  }

  function prism(bottom, top, color) {
    sides(bottom, top, color)
    quad(bottom[0], bottom[1], bottom[2], bottom[3], color)
    quad(top[3], top[2], top[1], top[0], color)
  }

  function box(x, y, z, w, h, d, color) {
    const ring = elevation => [
      [x - w / 2, elevation, z - d / 2], [x + w / 2, elevation, z - d / 2],
      [x + w / 2, elevation, z + d / 2], [x - w / 2, elevation, z + d / 2],
    ]
    prism(ring(y - h / 2), ring(y + h / 2), color)
  }

  // Gable ends face east and west. The roof ridge runs parallel to X.
  function roof(x, baseY, z, w, h, d, color) {
    const x0 = x - w / 2, x1 = x + w / 2
    const backL = [x0, baseY, z - d / 2], backR = [x1, baseY, z - d / 2]
    const frontL = [x0, baseY, z + d / 2], frontR = [x1, baseY, z + d / 2]
    const ridgeL = [x0, baseY + h, z], ridgeR = [x1, baseY + h, z]
    tri(backL, frontL, ridgeL, color)
    tri(frontR, backR, ridgeR, color)
    quad(frontL, frontR, ridgeR, ridgeL, color)
    quad(backR, backL, ridgeL, ridgeR, color)
    quad(backL, backR, frontR, frontL, color)
  }

  function cylinder(x, baseY, z, rBottom, rTop, height, count, color) {
    const ring = (y, radius) => circle(count).map(([cx, cz]) => [x + radius * cx, y, z + radius * cz])
    const bottom = ring(baseY, rBottom), top = ring(baseY + height, rTop)
    sides(bottom, top, color)
    const bottomCenter = [x, baseY, z], topCenter = [x, baseY + height, z]
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count
      if (rBottom > 0) tri(bottomCenter, bottom[i], bottom[next], color)
      if (rTop > 0) tri(topCenter, top[next], top[i], color)
    }
  }

  function sphere(x, y, z, rx, ry, rz, color) {
    let previous = Array(10).fill([x, y - ry, z])
    for (let i = 1; i <= 5; i++) {
      const latitude = Math.PI * (i / 5 - 0.5)
      const radius = i === 5 ? 0 : Math.cos(latitude)
      const elevation = y + ry * Math.sin(latitude)
      const ring = circle(10).map(([cx, cz]) => [x + rx * radius * cx, elevation, z + rz * radius * cz])
      sides(previous, ring, color)
      previous = ring
    }
  }

  function beam(a, b, width, color) {
    const axis = normalize(subtract(b, a))
    if (!dot(axis, axis)) return
    const reference = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    const u = normalize(cross(axis, reference))
    const v = cross(u, axis)
    const ring = center => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([du, dv]) =>
      center.map((value, i) => value + (du * u[i] + dv * v[i]) * width / 2))
    prism(ring(a), ring(b), color)
  }

  return { tri, quad, box, roof, cylinder, sphere, beam, toFloat32Array: () => vertices.subarray(0, used) }
}

// Column-major orthographic projection × view, with +Y up in world space.
export function cameraMatrix(eye, target, width, height, near = 0.1, far = 1200) {
  const back = normalize(subtract(eye, target))
  const reference = Math.abs(back[1]) > 0.999 ? [0, 0, -1] : [0, 1, 0]
  const right = normalize(cross(reference, back))
  const up = cross(back, right)
  const sx = 2 / width, sy = 2 / height, sz = -2 / (far - near)
  return new Float32Array([
    right[0] * sx, up[0] * sy, back[0] * sz, 0,
    right[1] * sx, up[1] * sy, back[1] * sz, 0,
    right[2] * sx, up[2] * sy, back[2] * sz, 0,
    -dot(right, eye) * sx, -dot(up, eye) * sy,
    -dot(back, eye) * sz - (far + near) / (far - near), 1,
  ])
}
