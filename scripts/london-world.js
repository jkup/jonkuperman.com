import { makeMesh } from "./london-geometry.js"
import { appendClockHands, buildCity } from "./london-city.js"

export function generateWorld() {
  // The static city has about 165k triangles. Reserve its mesh in one allocation.
  const city = makeMesh(170000)
  const { wheel, routes, lamps } = buildCity(city, makeMesh)
  // Keep all eight hands contiguous so a minute change only uploads 48 vertices.
  const clockOffset = city.toFloat32Array().length
  const clockMinute = Math.floor(Date.now() / 60000)
  appendClockHands(city, clockMinute)
  return {
    city: city.toFloat32Array(),
    clockOffset, clockMinute,
    wheel: { center: wheel.center, yaw: wheel.yaw || 0, cableStart: wheel.cableStart, vertices: wheel.mesh.toFloat32Array() },
    routes,
    lamps,
  }
}

export function clockVertices(minute) {
  const hands = makeMesh()
  appendClockHands(hands, minute)
  return hands.toFloat32Array()
}

// Transfer the generated vertex data directly to the renderer, without copying it.
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope && self.name === "London city geometry") {
  self.onmessage = () => {
    const world = generateWorld()
    const buffers = [world.city.buffer, world.wheel.vertices.buffer]
    self.postMessage(world, buffers)
    self.close()
  }
}
